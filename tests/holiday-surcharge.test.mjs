import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import { calculateHolidaySurcharge, validateHolidayConfig, isCalendarDate } from "../apps/api/src/services/holidaySurcharge.js";
import { quotePrice } from "../apps/api/src/services/pricingService.js";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const config = {
  baseFare: 0, pricePerKm: 5000, pricePerHour: 10000, minFare: 350000,
  overnightFee: 100000, overnightTriggerKm: 600, overnightTriggerHours: 12,
  gasolineSurchargePercent: 20, holidaySurchargePercent: 20,
  holidayStartDate: "2026-09-01", holidayEndDate: "2026-09-02",
  holidayName: "Quốc khánh", holidayNote: "Hỗ trợ tài xế phục vụ ngày lễ.",
};
const db = c => ({pricingConfig:{findFirst:async()=>c}});
const input = {
  carType:"CAR_5", direction:"ONE_WAY", distanceKm:100, driveMinutes:120,
  pickupTime:"2026-09-01T08:00:00+07:00", fuelPreference:"ANY",
};
for (const [time,applied] of [
  ["2026-08-31T16:59:59.999Z", false],
  ["2026-08-31T17:00:00.000Z", true],
  ["2026-09-02T16:59:59.999Z", true],
  ["2026-09-02T17:00:00.000Z", false],
]) test(`Vietnam calendar boundary ${time}`,()=>{
  assert.equal(Boolean(calculateHolidaySurcharge(config,new Date(time),500000)),applied);
});
test("0% hides surcharge even on a holiday; legacy config stays unchanged",async()=>{
  assert.equal(calculateHolidaySurcharge({...config,holidaySurchargePercent:0},new Date(input.pickupTime),500000),null);
  const legacy={...config};for(const k of Object.keys(legacy))if(k.startsWith("holiday"))delete legacy[k];
  const result=await quotePrice(input,db(legacy));assert.equal(result.data.finalPrice,500000);assert.equal(result.data.holidaySurchargePercent,0);
});
for(const fuel of ["ANY","ELECTRIC","GASOLINE"]) test(`holiday and ${fuel} are additive on the same fare base`,async()=>{
  const {data}=await quotePrice({...input,fuelPreference:fuel},db(config));
  assert.equal(data.holidaySurchargeAmount,100000);
  assert.equal(data.fuelSurchargeAmount,fuel==="GASOLINE"?100000:0);
  assert.equal(data.finalPrice,fuel==="GASOLINE"?700000:600000);
});
test("minimum fare is applied before surcharges; final rounding happens once",async()=>{
  const {data}=await quotePrice({...input,distanceKm:1,fuelPreference:"GASOLINE"},db({...config,minFare:351234}));
  assert.equal(data.holidaySurchargeAmount,70247);assert.equal(data.fuelSurchargeAmount,70247);
  assert.equal(data.rawTotal,491728);assert.equal(data.finalPrice,490000);
});
test("round trip charges only matching dates including return",async()=>{
  const round={...input,direction:"ROUND_TRIP",pickupTime:"2026-08-31T08:00:00+07:00",returnTime:"2026-09-01T08:00:00+07:00",outboundDriveMinutes:60};
  const back=(await quotePrice(round,db(config))).data;
  assert.equal(back.holidaySurcharge.breakdown[0].parts["Chiều về"],250000);
  assert.equal(back.holidaySurcharge.breakdown[0].parts["Chiều đi"],undefined);
  assert.equal(back.holidaySurchargeAmount,54000);
  round.pickupTime="2026-09-02T08:00:00+07:00";round.returnTime="2026-09-03T08:00:00+07:00";
  assert.ok((await quotePrice(round,db(config))).data.holidaySurchargeAmount>0);
});
test("single-day and cross-year ranges work, dates do not recur every year",()=>{
  const single={...config,holidayEndDate:"2026-09-01"};
  assert.ok(calculateHolidaySurcharge(single,new Date("2026-09-01T23:59:59+07:00"),1));
  const cross={...config,holidayStartDate:"2026-12-31",holidayEndDate:"2027-01-02"};
  assert.ok(calculateHolidaySurcharge(cross,new Date("2027-01-01T12:00:00+07:00"),1));
  assert.equal(calculateHolidaySurcharge(cross,new Date("2028-01-01T12:00:00+07:00"),1),null);
});
test("description follows configured dates; quote snapshot is independent of later edits",()=>{
  const copy={...config}; const result=calculateHolidaySurcharge(copy,new Date(input.pickupTime),500000);
  assert.match(result.description,/01\/09\/2026 đến hết 02\/09\/2026 nhân dịp Quốc khánh/);
  assert.match(result.description,/Hỗ trợ tài xế/);
  copy.holidayName="Tết";copy.holidaySurchargePercent=30;
  assert.equal(result.percent,20);assert.equal(result.name,"Quốc khánh");
});
for(const patch of [
  {holidayStartDate:"2026-02-30"},{holidayStartDate:0},{holidayStartDate:null},
  {holidayEndDate:"2026-08-31"},{holidaySurchargePercent:-1},
  {holidaySurchargePercent:101},{holidaySurchargePercent:NaN},{holidaySurchargePercent:0.001},
  {holidayName:"x".repeat(101)},{holidayNote:42},
]) test(`invalid config rejected: ${JSON.stringify(patch)}`,()=>assert.ok(validateHolidayConfig({...config,...patch})));
test("calendar validates leap dates and allows disabling without any dates",()=>{
  assert.equal(isCalendarDate("2028-02-29"),true);assert.equal(isCalendarDate("2026-02-29"),false);
  assert.equal(validateHolidayConfig({holidaySurchargePercent:0}),"");
});
function adminController(existing) {
  let written;
  const fakePrisma={pricingConfig:{findUnique:async()=>existing, update:async({data})=>{written=data;return {...existing,...data};}}};
  const mocks={"@prisma/client":{default:{PrismaClient:function(){return fakePrisma;}}},
    "../services/holidaySurcharge.js":{validateHolidayConfig},
    "../services/pricingService.js":{quotePrice},"../services/tripConfigService.js":{}};
  const source=readFileSync(new URL("../apps/api/src/controllers/pricingController.js",import.meta.url),"utf8");
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,allowJs:true}}).outputText;
  const ctx={exports:{},console,require:key=>mocks[key]};vm.runInNewContext(js,ctx);
  return {async update(body){const res={code:200,status(code){this.code=code;return this;},json(value){this.body=value;return this;}};
    await ctx.exports.updatePricingConfig({params:{carType:"CAR_5"},body},res);return res;},get written(){return written;}};
}
test("admin PATCH validates merged config and preserves holiday values on old-client edits",async()=>{
  const api=adminController(config);assert.equal((await api.update({baseFare:1000})).code,200);
  assert.equal(api.written.holidaySurchargePercent,undefined);
  assert.equal((await api.update({holidayStartDate:"2026-09-03"})).code,400);
});
test("admin saves decimal percentage, calendar dates, and editable text",async()=>{
  const api=adminController(config);assert.equal((await api.update({holidaySurchargePercent:12.5,holidayName:"  Tết  ",holidayNote:"Ghi chú mới"})).code,200);
  assert.equal(api.written.holidayName,"Tết");assert.equal(api.written.holidaySurchargePercent,12.5);
});

import {driverSurchargeLines} from "../apps/api/src/shared/driverSurcharges.js";
const period=(id,start,end,rate)=>({id,enabled:true,holidayName:id,holidayStartDate:start,holidayEndDate:end,holidaySurchargePercent:rate});
const tet=period("Tết","2027-02-01","2027-02-04",25);
const visit={...input,carType:"CAR_7",direction:"ROUND_TRIP",distanceKm:689.7,driveMinutes:780,
  outboundDriveMinutes:390,returnDriveMinutes:390,pickupTime:"2027-01-31T23:00:00+07:00",
  returnTime:"2027-02-02T23:00:00+07:00",destinationServiceMode:"CHARTER",destinationAnchorAddress:"Đà Lạt"};
async function sample(holidayPeriods,change={},pricing={}){
  const fixture={...db({...config,baseFare:4150000,pricePerKm:0,pricePerHour:0,overnightFee:300000,holidayPeriods,...pricing}),
    tripConfig:{findFirst:async()=>({destinationServiceConfig:{charterDailyFee:600000}})}};
  const r=await quotePrice({...visit,...change},fixture);
  assert.ok(r.ok,r.message);
  return r.data;
}
test("Cu Chi to Da Lat, Jan 31 to Feb 2: no holiday charge on outbound",async()=>{
  const d=await sample([tet]);
  assert.equal(d.destinationService.fee,1200000);
  assert.equal(d.overnightCost,300000);
  assert.deepEqual(d.holidaySurcharge.breakdown[0].parts,{"Chiều về":2075000,"Bao xe":1200000,"Ăn nghỉ":300000});
  assert.equal(d.holidaySurchargeAmount,893750);
  assert.equal(d.finalPrice,6540000);
  const standard=await sample([tet],{destinationServiceMode:"STANDARD"});
  assert.equal(standard.holidaySurchargeAmount,593750);
  const one=await sample([tet],{direction:"ONE_WAY",returnTime:null,destinationServiceMode:"STANDARD"});
  assert.equal(one.holidaySurchargeAmount,0);
});
test("one holiday in ten days only affects one charter day and night",async()=>{
  const d=await sample([period("Tết","2027-02-05","2027-02-05",25)],{returnTime:"2027-02-10T23:00:00+07:00"});
  assert.equal(d.destinationService.fee,6000000);
  assert.equal(d.overnightCount,9);
  assert.deepEqual(d.holidaySurcharge.breakdown[0].parts,{"Bao xe":600000,"Ăn nghỉ":300000});
  assert.equal(d.holidaySurchargeAmount,225000);
});
test("two holidays split one 24-hour cycle at Vietnam midnight and list amounts by date",async()=>{
  const periods=[period("B","2027-02-02","2027-02-02",50),period("A","2027-02-01","2027-02-01",25)];
  const d=await sample(periods,{pickupTime:"2027-01-31T23:00:00+07:00",outboundDriveMinutes:780,returnTime:"2027-02-02T12:00:00+07:00"});
  const [a,b]=d.holidaySurcharge.breakdown;
  assert.equal(d.destinationService.fee,600000);
  assert.deepEqual(a.parts,{"Bao xe":300000,"Ăn nghỉ":300000});
  assert.deepEqual(b.parts,{"Chiều về":2075000,"Bao xe":300000});
  assert.equal(a.amount,150000);assert.equal(b.amount,1187500);
  assert.equal(d.holidaySurchargeAmount,1337500);
  const lines=driverSurchargeLines(d);
  assert.equal(lines.length,3);
  assert.doesNotMatch(lines[0],/%/);
  assert.match(lines[1],/01\/02\/2027.*25%: 150.000/);
  assert.match(lines[2],/02\/02\/2027.*50%: 1.187.500/);
});
test("return exactly at midnight only charges return; disabled periods stay off",async()=>{
  const d=await sample([tet],{pickupTime:"2027-01-31T08:00:00+07:00",returnTime:"2027-01-31T17:00:00Z"});
  assert.deepEqual(d.holidaySurcharge.breakdown[0].parts,{"Chiều về":2075000});
  assert.equal((await sample([{...tet,enabled:false}])).holidaySurcharge,null);
});
