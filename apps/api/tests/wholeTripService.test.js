import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildDestinationSnapshot,destinationSignature} from '../src/services/destinationService.js';
import {quotePrice} from '../src/services/pricingService.js';
import {createBookingQuoteService,quoteRequestHash} from '../src/services/bookingQuotes.js';
import {destinationConfig,destinationSummary,destinationQuoteSummary,destinationPackageLabel} from '../src/shared/destinationService.js';
import {driverTourSummary,driverTripServiceLines} from '../src/shared/driverTourSummary.js';
import {riderPackageLines,riderTripServiceLines} from '../src/shared/riderTripPricing.js';

const c=destinationConfig({charterDailyFee:600000,charterName:'Bao xe'});
const request={pickupAddress:'A',dropoffAddress:'B',stops:['B'],carType:'CAR_5',direction:'ROUND_TRIP',fuelPreference:'ANY',
 pickupTime:'2099-01-01T07:00:00+07:00',returnTime:'2099-01-03T15:00:00+07:00',outboundDriveMinutes:99,driveMinutes:199,distanceKm:174.6,destinationAnchorAddress:'B'};
const pricing={baseFare:50000,pricePerKm:5000,pricePerHour:10000,minFare:100000,overnightFee:200000,overnightTriggerKm:600,overnightTriggerHours:12,gasolineSurchargePercent:20,
 roundTripWaitingConfig:{freeWaitingMinutes:60,nightStartHour:22,nightEndHour:6,nightMinWaitHours:5,overnightPricePerHour:20000}};
const db={pricingConfig:{findFirst:async()=>pricing},tripConfig:{findFirst:async()=>({destinationServiceConfig:c,regionalPricingConfig:{NORTH:0,CENTRAL:0,SOUTH:0}})}};

test('whole-trip charter derives every service date and ignores stale/partial client date selections',()=>{
 const snapshot=buildDestinationSnapshot(c,{...request,destinationServiceMode:'CHARTER',destinationServiceDates:['2099-01-02']});
 assert.equal(snapshot.version,5);assert.equal(snapshot.selectionMode,'CHARTER');
 assert.deepEqual(snapshot.sessions.map(s=>s.date),['2099-01-01','2099-01-02','2099-01-03']);
 assert.equal(snapshot.fee, 1472143);
 const longer=buildDestinationSnapshot(c,{...request,returnTime:'2099-01-04T15:00:00+07:00',destinationServiceMode:'CHARTER'});
 assert.equal(longer.sessions.length,4);
 assert.equal(longer.sessions.at(-1).date,'2099-01-04');
 assert.equal(longer.fee - snapshot.fee, 600000);
 const standard=buildDestinationSnapshot(c,{...request,destinationServiceMode:'STANDARD',destinationServiceDates:['2099-01-02']});
 assert.equal(standard.sessions.length,0);assert.equal(standard.fee,0);
});

test('Bao xe caps the first 24 hours and keeps overnight costs separate', async () => {
 const input = { ...request, pickupTime: '2099-01-01T14:00:00+07:00',
   returnTime: '2099-01-02T19:00:00+07:00', outboundDriveMinutes: 60,
   returnDriveMinutes: 60, driveMinutes: 120 };
 const standard = await quotePrice({...input,destinationServiceMode:'STANDARD'},db);
 const charter = await quotePrice({...input,destinationServiceMode:'CHARTER'},db);
 for (const result of [standard,charter]) {
   assert.equal(result.ok,true);
   assert.equal(result.data.waitCost,0);
   assert.equal(result.data.overnightCount,1);
   assert.equal(result.data.overnightCost,200000);
 }
 assert.equal(standard.data.destinationService.fee,0);
 assert.equal(charter.data.destinationService.fee,771429);
 assert.equal(charter.data.rawTotal-standard.data.rawTotal,771429);
});

for(const mode of [null,'all','',true,{},['CHARTER']])test(`reject invalid mode ${JSON.stringify(mode)}`,()=>{
 assert.throws(()=>buildDestinationSnapshot(c,{...request,destinationServiceMode:mode}),{status:400});
});
test('same-day Bao xe can extend past 21:00; one-way and disabled service reject the package',()=>{
 const sameDay = {...request, pickupTime:'2099-01-01T14:00:00+07:00',returnTime:'2099-01-01T22:00:00+07:00',
   outboundDriveMinutes:60,returnDriveMinutes:60,driveMinutes:120,destinationServiceMode:'CHARTER'};
 assert.equal(buildDestinationSnapshot(c,sameDay).fee,300000);
 assert.throws(()=>buildDestinationSnapshot(c,{...sameDay,direction:'ONE_WAY',returnTime:null}),{status:400});
 assert.throws(()=>buildDestinationSnapshot({...c,enabled:false},sameDay),{status:400});
});

test('charter uses the configured divisor and excludes the outbound and return legs', () => {
 const input = {...request, pickupTime:'2099-01-01T06:00:00+07:00', returnTime:'2099-01-01T12:00:00+07:00',
   outboundDriveMinutes:60, destinationServiceMode:'CHARTER'};
 const snapshot = buildDestinationSnapshot(c, input);
 assert.equal(snapshot.eligible, true);
 assert.equal(snapshot.fee, 214286);
 assert.equal(buildDestinationSnapshot({...c, charterStartHour:8, charterEndHour:20}, input).fee, 250000);
 const explicitCap = {...c, charterStartHour:8, charterEndHour:20, charterFeeCapHours:10};
 assert.equal(buildDestinationSnapshot(explicitCap, input).fee, 300000);
 assert.equal(buildDestinationSnapshot(explicitCap, {...input, returnTime:'2099-01-01T18:00:00+07:00'}).fee, 600000);
 assert.equal(buildDestinationSnapshot({...c, charterHoursPerDay:2}, input).fee, snapshot.fee);
 assert.equal(buildDestinationSnapshot(c, {...input, returnDriveMinutes:180}).fee, snapshot.fee);
 assert.throws(() => buildDestinationSnapshot({...c, charterStartHour:21, charterEndHour:21}, input), /Khung giờ Bao xe/);

 const outside = {...input, pickupTime:'2099-01-01T01:00:00+07:00', returnTime:'2099-01-01T04:00:00+07:00'};
 assert.equal(buildDestinationSnapshot(c, outside).fee, 85714);
});

test('30/11 at 05:00 to 01/12 at 16:00 bills one capped day and 9 hours 45 minutes', async () => {
 const result = await quotePrice({...request,
   pickupTime:'2026-11-30T05:00:00+07:00', returnTime:'2026-12-01T16:00:00+07:00',
   outboundDriveMinutes:75, returnDriveMinutes:47, driveMinutes:122, distanceKm:73.4, carType:'CAR_7',
   destinationServiceMode:'CHARTER'}, db);
 assert.equal(result.ok, true);
 assert.equal(result.data.destinationService.fee, 1017857);
 assert.equal(result.data.overnightCount, 1);
 assert.equal(result.data.overnightCost, 200000);
});

test('nighttime arrival and early return still have charter service dates',()=>{
 const snapshot=buildDestinationSnapshot(c,{...request,pickupTime:'2099-01-01T22:00:00+07:00',outboundDriveMinutes:60,returnTime:'2099-01-03T06:00:00+07:00',destinationServiceMode:'CHARTER'});
 assert.deepEqual(snapshot.days.map(d=>d.date),['2099-01-01','2099-01-02','2099-01-03']);
 assert.deepEqual(snapshot.sessions.map(s=>s.date),['2099-01-01','2099-01-02','2099-01-03']);
 assert.equal(snapshot.fee,900000);
 assert.equal(destinationPackageLabel(snapshot),'Bao xe');
});

test('legacy date contracts and golden request hash stay byte-compatible',()=>{
 const snapshot=buildDestinationSnapshot(c,{...request,destinationServiceDates:['2099-01-02']});
 assert.equal(snapshot.version,3);assert.equal(snapshot.selectionMode,undefined);
 assert.deepEqual(snapshot.sessions.map(s=>s.date),['2099-01-02']);
 assert.equal(quoteRequestHash({...request,destinationServiceDates:['2099-01-02']}),'a874ed1af0d8458302d72b20179a81c0a8565733ec5065bd2ab0ba75bc79c850');
});

test('new held quotes bind to package mode and schedule; ignored client dates cannot lower the package',async()=>{
 const records=new Map();const fake={...db,bookingQuote:{create:async({data})=>records.set(data.tokenHash,data),findUnique:async({where})=>records.get(where.tokenHash)}};
 const service=createBookingQuoteService({db:fake,price:()=>{throw Error('held quote must not reprice');}});
 const input={...request,destinationServiceMode:'CHARTER'};
 const priced=await quotePrice(input,db);assert.equal(priced.ok,true);
 const held=await service.issue(input,priced.data,{distanceKm:174.6});
 assert.equal((await service.booking({...input,...held,destinationServiceDates:[]})).pricing.totalPrice,priced.data.finalPrice);
 for(const change of [{destinationServiceMode:'STANDARD'},{returnTime:'2099-01-04T15:00:00+07:00'},{carType:'CAR_7'}]){
  await assert.rejects(service.booking({...input,...held,...change}),{status:409});
 }
});

for (const previousFee of [1441667, 2471429]) test(`unexpired whole-trip quote preserves its previous fee of ${previousFee}`, async () => {
 const records = new Map();
 const fake = {...db, bookingQuote:{
  create: async ({data}) => records.set(data.tokenHash, data),
  findUnique: async ({where}) => records.get(where.tokenHash),
 }};
 const service = createBookingQuoteService({db:fake, price:() => {throw Error('held quote must not reprice');}});
 const input = {...request, destinationServiceMode:'CHARTER'};
 const fresh = (await quotePrice(input, db)).data;
 const previousSnapshot = {...fresh.destinationService, fee:previousFee};
 const previousPrice = Math.round((fresh.rawTotal - fresh.destinationService.fee + previousFee) / 10000) * 10000;
 const token = await service.issue(input, {...fresh, finalPrice:previousPrice,
  destinationService:previousSnapshot, destinationServiceSignature:destinationSignature(previousSnapshot)}, {distanceKm:174.6});
 const booked = await service.booking({...input, ...token});
 assert.notEqual(previousPrice, fresh.finalPrice);
 assert.equal(booked.pricing.totalPrice, previousPrice);
 assert.equal(booked.pricing.destinationService.fee, previousFee);
});

test('old held partial-day quotes still book without silently expanding their contract',async()=>{
 const records=new Map();const fake={...db,bookingQuote:{create:async({data})=>records.set(data.tokenHash,data),findUnique:async({where})=>records.get(where.tokenHash)}};
 const service=createBookingQuoteService({db:fake,price:()=>{throw Error('old held quote must not reprice');}});
 const input={...request,destinationServiceDates:['2099-01-02']};
 const priced=await quotePrice(input,db);const token=await service.issue(input,priced.data,{distanceKm:174.6});
 const saved=await service.booking({...input,...token});
 assert.equal(saved.pricing.totalPrice,priced.data.finalPrice);
 assert.deepEqual(saved.pricing.destinationService.sessions.map(s=>s.date),['2099-01-02']);
 assert.equal(saved.pricing.destinationService.selectionMode,undefined);
});

for(const destinationServiceMode of ['STANDARD','CHARTER'])test(`${destinationServiceMode}: customer and driver show the selected package with the appropriate fee display`,async()=>{
 const result=await quotePrice({...request,destinationServiceMode},db);assert.equal(result.ok,true);
 const snapshot=result.data.destinationService,before=JSON.stringify(snapshot);
 const customer=destinationQuoteSummary(snapshot,c),driver=driverTourSummary(snapshot,{hidePaymentAndScope:true});
 const label=destinationServiceMode==='CHARTER'?c.charterName:c.standardName;
 assert.deepEqual(riderPackageLines(snapshot),[label]);assert.equal(customer[0],label);assert.ok(!customer.includes(snapshot.title));
 assert.equal(driver[0],snapshot.title);assert.ok(driver.includes(label));
 const riderApp = riderTripServiceLines(snapshot), driverApp = driverTripServiceLines(snapshot);
 assert.equal(riderApp[0], label);
 assert.equal(driverApp[0], label);
 assert.ok(riderApp.includes(snapshot.paymentNotice));
 assert.ok(!driverApp.includes(snapshot.paymentNotice));
 assert.ok(driverApp.includes('Giá chuyến đã bao gồm'));
 assert.ok(!riderApp.includes(snapshot.title));
 assert.ok(!driverApp.includes(snapshot.title));
 assert.doesNotMatch(customer.join('\n'),/Phụ phí|600[.,]000|\+\d|Đã bao gồm trong giá|2099-|ngày chọn Bao xe/);
 assert.doesNotMatch(driver.join('\n'),/Lịch phục vụ:|2099-|Đã bao gồm trong giá/);
 assert.equal(customer.filter(line=>line.startsWith('Phí Ăn nghỉ tài xế')).length,1);
 const charter = destinationServiceMode === 'CHARTER';
 assert.equal(customer.filter(line=>line.startsWith('Phí Bao xe tại điểm đến')).length,charter?1:0);
 assert.equal(driver.filter(line=>line.startsWith('Phí Ăn nghỉ tài xế')).length,charter?0:1);
 assert.equal(driver.filter(line=>line.startsWith('Phí Bao xe tại điểm đến và Ăn nghỉ tài xế')).length,charter?1:0);
 assert.ok(customer.includes(destinationServiceMode==='CHARTER'?snapshot.charterDescription:snapshot.standardDescription));
 assert.equal(JSON.stringify(snapshot),before);
 const edited=structuredClone(snapshot);edited.tourDisplay.total+=1;
 assert.equal(destinationSignature(edited),destinationSignature(snapshot));
});

test('historical mixed schedules are compact without claiming all dates are chartered or changing stored data',()=>{
 const snapshot=buildDestinationSnapshot(c,{...request,destinationServiceDates:['2099-01-02']});const before=JSON.stringify(snapshot);
 assert.deepEqual(riderPackageLines(snapshot),['Bao xe theo lịch đã xác nhận']);
 assert.ok(destinationSummary(snapshot).includes(snapshot.standardDescription));
 assert.ok(destinationSummary(snapshot).includes(snapshot.charterDescription));
 assert.equal(JSON.stringify(snapshot),before);
});

test('Web package control has exactly two radio choices and no per-day/price UI',()=>{
 const require=createRequire(new URL('../../web/package.json',import.meta.url));
 const ts=require('typescript');
 const source=readFileSync(new URL('../../web/src/components/customer/DestinationService.jsx',import.meta.url),'utf8');
 const context={exports:{},require:name=>name==='@mui/material'?require(name):name==='react/jsx-runtime'?require(name):name.includes('driverTourSummary')?{driverTourSummary,driverTripServiceLines}:name.includes('riderTripPricing')?{riderTripServiceLines}:name.includes('destinationService')?{destinationConfig,destinationSummary,destinationQuoteSummary,...require('../api/src/shared/destinationService.js')}:require(name)};
 vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
 const standardOvernightNotice='Hướng dẫn qua đêm sửa từ Admin';
 for(const mode of ['STANDARD','CHARTER']){
  let changed;
  const tree=context.exports.default({config:{...c,standardOvernightNotice},direction:'ROUND_TRIP',pickup:request.pickupTime,returnTime:request.returnTime,outboundMinutes:99,mode,onMode:value=>{changed=value;}});
  const nodes=[],texts=[];
  function visit(value){if(Array.isArray(value)){value.forEach(visit);return;}if(typeof value==='string'){texts.push(value);return;}if(!value?.props)return;nodes.push(value);visit(value.props.children);}
  visit(tree);
  const group=nodes.find(node=>node.props.name==='destination-service-mode');
  assert.equal(group.props.value,mode);
  const options=nodes.filter(node=>node.props.control&&['STANDARD','CHARTER'].includes(node.props.value));
  assert.equal(options.length,2);
  assert.ok(texts.includes(c.title));
  const packageCards=group.props.children;
  assert.ok(packageCards[0].props.children.some(child=>child?.props?.children===standardOvernightNotice));
  assert.equal(texts.filter(text=>text===standardOvernightNotice).length,1);
  assert.ok(packageCards[1].props.children.some(child=>child?.props?.children===c.outsideNotice));
  assert.equal(texts.filter(text=>text===c.outsideNotice).length,1);
  group.props.onChange({target:{value:mode==='STANDARD'?'CHARTER':'STANDARD'}});
  assert.equal(changed,mode==='STANDARD'?'CHARTER':'STANDARD');
  assert.doesNotMatch(texts.join(' '),/Phụ phí Bao xe|600[.,]000|Đã bao gồm trong giá|Chọn ngày|01\/01\/2099/);
 }
});

test('the whole-trip fee accrues up to 14 hours in each 24-hour cycle from arrival', () => {
 const pickupTime = '2026-11-30T14:51:00+07:00';
 const arrival = Date.parse('2026-11-30T15:51:00+07:00');
 for (const [minutes, fee] of [
   [1, 714], [429, 306429], [840, 600000], [1439, 600000], [1440, 600000],
   [1441, 600714], [2280, 1200000], [2880, 1200000], [2910, 1221429],
 ]) {
   const returnTime = new Date(arrival + minutes * 60000).toISOString();
   const snapshot = buildDestinationSnapshot(c, {
     ...request, pickupTime, returnTime, outboundDriveMinutes: 60, destinationServiceMode: 'CHARTER',
   });
   assert.equal(snapshot.fee, fee, `${minutes} minutes`);
 }
});

test('23:00 return quote charges 306,429 for Bao xe and does not add an hourly waiting fee', async () => {
 const input = { ...request, pickupTime: '2026-11-30T15:00:00+07:00',
   returnTime: '2026-11-30T23:00:00+07:00', outboundDriveMinutes: 51,
   returnDriveMinutes: 46, driveMinutes: 97, distanceKm: 76, carType: 'CAR_7',
   destinationServiceMode: 'CHARTER' };
 const result = await quotePrice(input, db);
 assert.equal(result.ok, true, result.message);
 assert.equal(result.data.waitCost, 0);
 assert.equal(result.data.overnightCost, 0);
 assert.equal(result.data.destinationService.fee, 306429);
 assert.ok(driverTourSummary(result.data.destinationService).some(line => line.endsWith('306.429đ')));
});

test('whole-trip quote copy preserves configured terms without promising a clock restriction', () => {
 for (const range of ['{start}–{end}', '07:00–21:00', '07:00 đến 21:00']) {
   const config = { ...c, charterDescription: `Xe phục vụ bán kính {radius} km, tối đa {hours} giờ mỗi ngày trong khung ${range}. Vui lòng thống nhất trước lịch sử dụng xe với tài xế.` };
   const snapshot = buildDestinationSnapshot(config, { ...request, destinationServiceMode: 'CHARTER' });
   assert.equal(snapshot.charterDescription, 'Xe phục vụ bán kính 30 km, tối đa 8 giờ mỗi ngày.');
   const legacy = buildDestinationSnapshot(config, { ...request, destinationServiceDates: ['2099-01-02'] });
   assert.match(legacy.charterDescription, /trong khung/);
 }
});
