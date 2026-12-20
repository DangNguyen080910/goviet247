import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as policy from '../src/services/tripAudiencePolicy.js';
import {parseAudienceRegions,matchesAudienceFilters} from '../src/shared/audienceFilters.js';
import {audienceRegionsForApproval} from '../src/shared/tripAudienceLabel.js';

function fixture(initial={}, race=false) {
  const trip={id:'test',status:'PENDING',isVerified:true,driverId:null,cancelledAt:null,
    version:1,verifiedAt:new Date(0),audienceDriverIds:['old'],audienceRegions:['NORTH'],
    verifiedById:1,verifiedNote:'original approval',pickupTime:new Date(1000),totalPrice:900000,...initial};
  const writes=[],events=[],logs=[],pushes=[];
  const profiles=[{userId:'new',vehicleType:'CAR_5',vehicleFuelType:'ELECTRIC',operatingProvinceCode:'79',operatingProvinceConfirmedAt:new Date()}];
  const tx={trip:{update:async({where,data})=>{
    if(race||Object.entries(where).some(([key,value])=>trip[key]!==value)) throw Object.assign(new Error('changed'),{code:'P2025'});
    writes.push(data);Object.assign(trip,data);return {...trip};
  }}};
  const prisma={trip:{findUnique:async()=>({...trip})},driverProfile:{findMany:async({where})=>profiles.filter(p=>where.userId.in.includes(p.userId))},$transaction:fn=>fn(tx)};
  const deps={prisma,...policy,parseAudienceRegions,matchesAudienceFilters,audienceRegionsForApproval,
    recordTripEvent:async(_tx,_trip,event)=>logs.push(event),
    emitDriverTripEvent:async(_io,event,payload)=>events.push({rooms:trip.audienceDriverIds.length?trip.audienceDriverIds.map(id=>'driver:'+id):['drivers'],event,payload}),
    emitAdminDashboardChanged:()=>{},maskAddress:v=>v,
    sendNewTripToDrivers:async value=>pushes.push(value),console:{error(){},log(){}}};
  const source=readFileSync(new URL('../src/controllers/tripController.js',import.meta.url),'utf8');
  const fn=source.slice(source.indexOf('export async function adminResendPendingTrip(')).replaceAll('export ','');
  const run=new Function(...Object.keys(deps),fn+';return adminResendPendingTrip;')(...Object.values(deps));
  const io={to:rooms=>({emit:(event,payload)=>events.push({rooms,event,payload})})};
  const submit=async(body)=>{const res={statusCode:200,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};
    await run({params:{id:trip.id},body,admin:{id:2,role:'ADMIN'},app:{get:()=>io}},res);return res;};
  return {trip,writes,events,logs,pushes,submit};
}
test('resend replaces region and driver audience atomically; only new audience receives trip details',async()=>{
  const f=fixture();
  const res=await f.submit({audienceMode:'AUDIENCE_FILTER',regions:['SOUTH'],carType:'CAR_5',fuelType:'ELECTRIC',driverIds:['new']});
  assert.equal(res.statusCode,200);assert.deepEqual(f.trip.audienceDriverIds,['new']);assert.deepEqual(f.trip.audienceRegions,['SOUTH']);
  assert.equal(f.trip.status,'PENDING');assert.equal(f.trip.isVerified,true);assert.equal(f.trip.driverId,null);assert.equal(f.trip.verifiedById,1);assert.equal(f.trip.verifiedNote,'original approval');
  assert.equal(f.trip.totalPrice,900000);assert.equal(f.trip.pickupTime.getTime(),1000);
  assert.equal(policy.canDriverSeeTrip(f.trip,'old'),false);assert.equal(policy.canDriverSeeTrip(f.trip,'new'),true);
  assert.deepEqual(f.events[0],{rooms:'drivers',event:'trip:changed',payload:{silent:true,reason:'audience_refresh'}});
  assert.deepEqual(f.events[1].rooms,['driver:new']);assert.equal(f.events[1].event,'trip:new');
  assert.deepEqual(f.pushes[0].audienceDriverIds,['new']);assert.equal(f.logs[0].kind,'RESENT');
  assert.deepEqual(f.logs[0].changes[0].before,['old']);assert.deepEqual(f.logs[0].changes[0].after,['new']);
});
test('empty resend keeps existing scope; explicit ALL clears restrictions',async()=>{
  const f=fixture();assert.equal((await f.submit({})).statusCode,200);assert.deepEqual(f.trip.audienceDriverIds,['old']);assert.deepEqual(f.trip.audienceRegions,['NORTH']);
  const g=fixture();assert.equal((await g.submit({audienceMode:'ALL'})).statusCode,200);assert.deepEqual(g.trip.audienceDriverIds,[]);assert.equal(policy.canDriverSeeTrip(g.trip,'other'),true);
});
test('invalid audience, wrong region, concurrent acceptance and ineligible status never send',async()=>{
  for(const [initial,body,race] of [
    [{},{audienceMode:'SELECTED',driverIds:[]},false],
    [{},{audienceMode:'ALL',carType:'CAR_5'},false],
    [{},{audienceMode:'AUDIENCE_FILTER',regions:['NORTH'],driverIds:['new']},false],
    [{},{audienceMode:'SELECTED',driverIds:['new']},true],
    [{status:'ACCEPTED',driverId:'old'},{audienceMode:'ALL'},false],
    [{isVerified:false},{audienceMode:'ALL'},false],
    [{cancelledAt:new Date()},{audienceMode:'ALL'},false],
  ]) {
    const f=fixture(initial,race);
    assert.ok((await f.submit(body)).statusCode>=400);assert.equal(f.writes.length,0);assert.equal(f.events.length,0);assert.equal(f.pushes.length,0);
  }
});

test('a hidden former driver stays excluded on public and filtered resend', async () => {
  const f = fixture({ hiddenDriverIds: ['new'] });
  const filtered = await f.submit({ audienceMode:'AUDIENCE_FILTER', regions:['SOUTH'], driverIds:['new'] });
  assert.equal(filtered.statusCode, 409);
  assert.deepEqual(f.trip.audienceDriverIds, ['old']);
  assert.equal((await f.submit({ audienceMode:'ALL' })).statusCode, 200);
  assert.equal(policy.canDriverSeeTrip(f.trip, 'new'), false);
  assert.equal(policy.canDriverSeeTrip(f.trip, 'another'), true);
  assert.deepEqual(policy.audienceWhere('new').NOT, { hiddenDriverIds: { has: 'new' } });
});

test('admin can explicitly reinvite one hidden driver without exposing the trip to others', async () => {
  const f = fixture({ hiddenDriverIds: ['new', 'another'] });
  assert.equal((await f.submit({ audienceMode:'SELECTED', driverIds:['new'] })).statusCode, 409);
  assert.equal((await f.submit({ audienceMode:'SELECTED', driverIds:['new', 'another'], reinviteDriverId:'new' })).statusCode, 400);
  assert.equal((await f.submit({ audienceMode:'SELECTED', driverIds:['new'], reinviteDriverId:'new' })).statusCode, 200);
  assert.equal(policy.canDriverSeeTrip(f.trip, 'new'), true);
  assert.equal(policy.canDriverSeeTrip(f.trip, 'another'), false);
  assert.deepEqual(f.trip.hiddenDriverIds, ['another']);
  assert.deepEqual(f.trip.audienceDriverIds, ['new']);
});
