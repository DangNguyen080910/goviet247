import test from "node:test";
import assert from "node:assert/strict";
import { createTripCallService } from "../src/services/tripCallService.js";

function fixture({ delivered = false, seen = false } = {}) {
 const trip = {id:"trip",driverId:"driver",riderPhone:"0900000001",status:"ACCEPTED"};
 const call = {id:"call",tripId:"trip",callerId:"driver",calleeId:"rider",callerAliases:["driver"],calleeAliases:["rider"],callerLabel:"Tài xế",calleeLabel:"Hành khách",callerDevice:"call_driver_12345678",status:"RINGING",createdAt:new Date(),calleeSeenAt:seen?new Date():null};
 const messages=[];
 const db={
  $queryRaw:async()=>[],
  trip:{findUnique:async()=>trip},
  driverProfile:{findUnique:async()=>({status:"VERIFIED"})},
  phone:{findMany:async()=>[{userId:"rider"}]},
  tripCall:{findUnique:async()=>call,findMany:async()=>[call],update:async({data})=>Object.assign(call,data)},
  tripCallInvite:{findFirst:async({where})=>{assert.deepEqual(where,{callId:call.id,sentAt:{not:null}});return delivered?{id:"invite"}:null;}},
  tripCallReservation:{deleteMany:async()=>{}},
  tripChatMessage:{upsert:async({create})=>{messages.push(create);}},
 };
 db.$transaction=fn=>fn(db);
 const service=createTripCallService(db,{});
 return {call,messages,service,end:()=>service.end(call.id,{id:"driver",role:"DRIVER"},{deviceId:call.callerDevice}),
  incoming:(setup=false)=>service.incoming({id:"rider",role:"RIDER"},"call_rider_123456789",{setup})};
}
test("no delivery or recipient receipt becomes FAILED, not MISSED",async()=>{
 const f=fixture();
 assert.equal((await f.end()).status,"FAILED");
 assert.match(f.messages[0].text,/không kết nối được/);
});
test("provider accepted the invitation: unanswered call is still MISSED",async()=>{
 const f=fixture({delivered:true});
 assert.equal((await f.end()).status,"MISSED");
});
test("browser or native recipient polling allows calls without native delivery",async()=>{
 const f=fixture();
 assert.equal((await f.incoming()).length,1);
 assert.ok(f.call.calleeSeenAt);
 assert.equal((await f.end()).status,"MISSED");
});
test("setup probe cannot mark a recipient as having received the ring",async()=>{
 const f=fixture();
 assert.equal((await f.incoming(true)).length,1);
 assert.equal(f.call.calleeSeenAt,null);
 assert.equal((await f.end()).status,"FAILED");
});
