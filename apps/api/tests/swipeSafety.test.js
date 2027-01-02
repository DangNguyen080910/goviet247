import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {SwipePresentation,completedSwipe} from "../src/shared/availableTripPresentation.js";
import {recoverAcceptedTrip} from "../src/shared/acceptRecovery.js";
import {driverReceipt} from "../src/services/driverReceipt.js";
import {cancellationHistory} from "../src/services/cancellationHistory.js";
import {recordTripEvent,mergeTripHistory} from "../src/services/tripHistory.js";

const a={id:"a",updatedAt:"2027-01-01T00:00:00.000Z",pickupTime:"2027-01-02T00:00:00.000Z",totalPrice:800000};
const b={...a,id:"b"};
function setup(){
  const timers=[];
  const p=new SwipePresentation(()=>{},(fn,ms)=>{assert.equal(ms,5000);timers.push(fn);return timers.length;},()=>{});
  p.publish([a,b]);
  return {p,timers};
}
test("tap, short swipe, vertical scroll and zero width cannot submit",()=>{
  assert.equal(completedSwipe(0,0,100),false);
  assert.equal(completedSwipe(79,0,100),false);
  assert.equal(completedSwipe(80,49,100),false);
  assert.equal(completedSwipe(80,0,0),false);
  assert.equal(completedSwipe(80,0,100),true);
});
test("reorder pins gesture, retaining the exact trip at release",()=>{
  const {p}=setup();
  assert.ok(p.begin(a));assert.equal(p.begin(b),false);
  p.publish([b,a]);assert.deepEqual(p.visible,[a,b]);
  assert.equal(p.finish(a.id).id,"a");assert.deepEqual(p.visible,[b,a]);
  assert.equal(p.finish(a.id),null);
});
test("taken trip stays inert for five seconds and expiry cannot move another swipe",()=>{
  const {p,timers}=setup();
  p.remove("a");p.remove("a");
  assert.equal(timers.length,1);assert.equal(p.canAccept("a"),false);
  assert.ok(p.begin(b));timers[0]();assert.deepEqual(p.visible,[a,b]);
  assert.equal(p.finish("b").id,"b");assert.deepEqual(p.visible,[b]);
});
for(const update of [null,{totalPrice:1},{pickupTime:"later"},{updatedAt:"next"}]){
  test("invalidate even if restored during gesture "+JSON.stringify(update),()=>{
    const {p}=setup();p.begin(a);
    p.publish(update?[{...a,...update},b]:[b]);p.publish([a,b]);
    assert.equal(p.finish("a"),null);
  });
}
test("uncertain POST reads at 1,3,5 seconds, ignores other trips and never resends",async()=>{
  let ms=0;
  const reads=[];
  const found=await recoverAcceptedTrip("a",async()=>{
    reads.push(ms);
    if(ms===1000)throw Error("offline");
    return [{id:"b",status:"ACCEPTED"},{id:"a",status:ms===5000?"ACCEPTED":"CANCELLED"}];
  },()=>true,async delay=>{ms+=delay;},()=>ms);
  assert.deepEqual(reads,[1000,3000,5000]);assert.equal(found.id,"a");
});
test("stale sessions cannot recover another account",async()=>{
  let reads=0;await recoverAcceptedTrip("a",()=>reads++,()=>false,async()=>{});
  assert.equal(reads,0);
});
const response=()=>({status(code){this.code=code;return this;},sendStatus(code){this.code=code;},json(data){this.data=data;},set(){}});
test("one receipt per stage and assignment, no receipt on mismatched ownership",async()=>{
  const logs=new Map();
  const acceptedAt=a.updatedAt;
  const db={trip:{findFirst:async({where})=>where.driverId==="d" && +where.acceptedAt===Date.parse(acceptedAt)?{walletHoldId:"a:1",status:"ACCEPTED"}:null},
    adminTripActionLog:{findFirst:async()=>({id:"log",actorUsername:"d",eventData:{acceptedAt}}),create:async({data})=>{
      if(logs.has(data.id))throw {code:"P2002"};logs.set(data.id,data);
    }}};
  for(const [id,stage,code] of [["d","APP_RECEIVED",204],["d","APP_RECEIVED",204],["x","APP_RENDERED",409],["d","APP_RENDERED",204],["d","ACCEPTED",400]]){
    const res=response();await driverReceipt(db)({user:{id},body:{tripId:"a",acceptedAt,stage}},res,assert.fail);assert.equal(res.code,code);
  }
  assert.equal(logs.size,2);
});
test("admin counts deduplicate archives, retain prior driver reasons, separate customers",async()=>{
  const event={createdAt:new Date(),tripId:"a",fromStatus:"ACCEPTED",toStatus:"PENDING",eventData:{version:1,driverId:"d",kind:"DRIVER_CANCELLED",reason:"Hỏng xe"}};
  const db={adminTripActionLog:{findMany:async()=>[event,{...event,toStatus:"CANCELLED",eventData:{...event.eventData,kind:"CUSTOMER_CANCELLED",reason:"Đổi lịch"}}]},
    tripChatMessage:{findMany:async()=>[{...event,text:"Kết thúc lượt tài xế d. Hội thoại phía trên được lưu riêng cho Admin. Lý do: Tài xế huỷ chuyến"}]},
    trip:{findMany:async()=>[{id:"a"}]}};
  for(const [kind,reason] of [["DRIVER","Hỏng xe"],["CUSTOMER","Đổi lịch"]]){
    const res=response();await cancellationHistory(db)({params:{kind,id:"d"},query:{}},res);
    assert.equal(res.data.total,1);assert.equal(res.data.items[0].reason,reason);
  }
});
test("customer scope matches cancelled count and paginates; missing reasons remain unknown",async()=>{
  const db={trip:{count:async()=>42,findMany:async({where,skip,take})=>{
    assert.deepEqual(where,{riderId:"r",status:"CANCELLED"});assert.equal(skip,20);assert.equal(take,20);return [{id:"a"}];
  }}};
  const res=response();await cancellationHistory(db)({params:{kind:"RIDER",id:"r"},query:{page:2}},res);
  assert.ok(res.data.hasNext);assert.match(res.data.items[0].reason,/Chưa ghi nhận/);
});
test("two simulated drivers, one locked assignment, one debit, no fallback to B",async()=>{
  const source=readFileSync(new URL("../src/controllers/tripController.js",import.meta.url),"utf8");
  const run=source.slice(source.indexOf("export async function acceptTrip("),source.indexOf("export async function cancelDriverTrip(")).replace("export ","");
  let queue=Promise.resolve(),debited=0;
  const logs=[];
  let current={...a,status:"PENDING",isVerified:true,verifiedAt:new Date()};
  const tx={
    driverProfile:{findUnique:async()=>({status:"VERIFIED",balance:500000}),update:async()=>{}},
    driverWalletTransaction:{create:async()=>{debited++;}},
    trip:{findUnique:async({where})=>{assert.equal(where.id,"a");return current;},update:async({data})=>current={...current,...data}},
    adminTripActionLog:{create:async({data})=>logs.push({...data,createdAt:new Date()})}
  };
  const noop=()=>{};
  const deps={console:{log:noop,error:noop},getDriverConfigSnapshot:()=>({maxActiveTrips:2}),
    prisma:{$transaction:fn=>queue=queue.catch(noop).then(()=>fn(tx))},lockDriverProfile:noop,lockTrip:noop,
    canDriverSeeTrip:()=>true,assertTripAcceptanceAllowed:noop,assertVehicleServesTrip:noop,countDriverActiveTrips:()=>0,
    calculateDriverFinanceSnapshot:()=>({commissionAmount:1000,requiredWalletAmount:1000}),availableTripWhere:()=>({id:"a"}),
    recordTripEvent,createAcceptanceChatNotices:noop,createRiderTripNotification:noop,serializeDriverTrip:t=>t,
    sendAdminPushNotification:noop,sendTripStatusChangedToRider:noop};
  const accept=new Function(...Object.keys(deps),run+";return acceptTrip;")(...Object.values(deps));
  const call=async(id,patch={})=>{
    const res=response();
    await accept({user:{id},body:{tripId:"a",expectedUpdatedAt:a.updatedAt,swipe:{id:"a",price:a.totalPrice,pickup:a.pickupTime,appVersion:"2.3.6",os:"ios",...patch}}},res);
    return res.data;
  };
  for(const patch of [{id:"b"},{price:1},{pickup:b.updatedAt}])assert.equal((await call("d1",patch)).code,"TRIP_CHANGED");
  assert.equal(debited,0);
  const [one,two]=await Promise.all([call("d1"),call("d2")]);
  assert.equal(one.trip?.id,"a",JSON.stringify(one));assert.equal(two.code,"TRIP_ALREADY_ACCEPTED");
  assert.equal(debited,1);assert.equal(logs.length,1);
  const item=mergeTripHistory({trip:current,logs}).find(x=>x.kind==="ACCEPTED");
  assert.match(item.reason,/2.3.6 · ios/);
});
