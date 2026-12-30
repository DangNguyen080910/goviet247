import test from "node:test";
import assert from "node:assert/strict";
import {countDriverCancellations,getDriverCancellationStats} from "../apps/api/src/services/driverCancellationStats.js";
const at="2026-12-30T06:00:00.000Z";
const event=(tripId,kind,driverId,assignmentId,extra={})=>({tripId,fromStatus:"ACCEPTED",toStatus:kind==="DRIVER_CANCELLED"?"PENDING":"CANCELLED",createdAt:at,eventData:{version:1,kind,driverId,assignmentId},...extra});
const archive=(tripId,driverId,createdAt=at)=>({tripId,createdAt,text:`Kết thúc lượt tài xế ${driverId}. Hội thoại phía trên được lưu riêng cho Admin. Lý do: Tài xế huỷ chuyến`});
test("driver cancellation, reassign, then customer cancellation belong to the correct drivers",()=>{
 const result=countDriverCancellations(["a","b"],[event("trip","DRIVER_CANCELLED","a","1"),event("trip","CUSTOMER_CANCELLED","b","2")],[archive("trip","a")]);
 assert.deepEqual(result.get("a"),{driverCancelledTripCount:1,customerCancelledTripCount:0});
 assert.deepEqual(result.get("b"),{driverCancelledTripCount:0,customerCancelledTripCount:1});
});
test("count each assignment once, keep repeat assignments, exclude unassigned and unspecified admin cancellations",()=>{
 const a=event("trip","DRIVER_CANCELLED","a","1");const b=event("trip","DRIVER_CANCELLED","a","2");
 const result=countDriverCancellations(["a"],[a,a,b,event("trip2","CUSTOMER_CANCELLED",null,null),event("trip3","ADMIN_CANCELLED","a","3"),event("trip4","CUSTOMER_CANCELLED","a","4",{fromStatus:"PENDING"})]);
 assert.deepEqual(result.get("a"),{driverCancelledTripCount:2,customerCancelledTripCount:0});
});
test("legacy final tagged cancellation and exact system archive, no speculation from free text",()=>{
 const legacy={tripId:"old",actorRole:"ADMIN",fromStatus:"CONTACTED",toStatus:"CANCELLED",createdAt:at,note:"[CUSTOMER] khách đổi kế hoạch",trip:{driverId:"b",status:"CANCELLED",cancelledAt:at}};
 const result=countDriverCancellations(["a","b"],[legacy,{...legacy,tripId:"other",note:"khách hủy"},{...legacy,tripId:"reassigned",trip:{...legacy.trip,status:"COMPLETED"}}],[archive("old2","a"),archive("old2","a"),{...archive("wrong","a"),text:"Tài xế huỷ chuyến"}]);
 assert.deepEqual(result.get("a"),{driverCancelledTripCount:1,customerCancelledTripCount:0});
 assert.deepEqual(result.get("b"),{driverCancelledTripCount:0,customerCancelledTripCount:1});
});
test("whole filtered set gets one shared result, no query for empty set",async()=>{
 let calls=0;const db={adminTripActionLog:{findMany:async()=>{calls++;return [event("trip","CUSTOMER_CANCELLED","b","x")]}},tripChatMessage:{findMany:async()=>{calls++;return []}}};
 const result=await getDriverCancellationStats(db,["a","b"]);
 assert.equal(calls,2);assert.equal(result.get("b").customerCancelledTripCount,1);assert.equal(result.get("a").customerCancelledTripCount,0);
 assert.equal((await getDriverCancellationStats(db,[])).size,0);assert.equal(calls,2);
});

test("Admin driver endpoint sorts the entire filtered list before pagination",async()=>{
 const {readFileSync}=await import("node:fs");
 const {runInNewContext}=await import("node:vm");
 const source=readFileSync(new URL("../apps/api/src/controllers/adminController.js",import.meta.url),"utf8");
 const start=source.indexOf("    async getDrivers(req, res) {");
 const end=source.indexOf("\n    },",start);
 assert.ok(start>=0&&end>start);
 const profiles=[{id:"p1",userId:"a",createdAt:"2026-12-30"},{id:"p2",userId:"b",createdAt:"2026-12-29"},{id:"p3",userId:"c",createdAt:"2026-12-28"}];
 const prisma={driverProfile:{findMany:async()=>profiles},trip:{groupBy:async()=>[]},driverTripPenaltyLog:{groupBy:async()=>[{driverProfileId:"p1",_count:{id:9}}]},adminTripActionLog:{findMany:async()=>[event("t1","CUSTOMER_CANCELLED","b","1"),event("t2","CUSTOMER_CANCELLED","b","2"),event("t3","DRIVER_CANCELLED","a","3")]},tripChatMessage:{findMany:async()=>[]}};
 const context={prisma,getDriverCancellationStats,ACCOUNT_EXIT_FILTERS:["all"],matchesAccountExit:()=>true,driverProvinceSummary:()=>[],console};
 const fn=runInNewContext("({"+source.slice(start,end)+"}}).getDrivers",context);
 async function request(sort){let output;await fn({query:{sort,pageSize:"1"}},{json(v){output=v;return this;},status(){return this;}});assert.equal(output.success,true);return output;}
 const byCustomer=await request("customerCancelledTripCount_desc");
 assert.equal(byCustomer.items[0].userId,"b");assert.equal(byCustomer.items[0].customerCancelledTripCount,2);assert.equal(byCustomer.meta.total,3);
 const byDriver=await request("driverCancelledTripCount_desc");
 assert.equal(byDriver.items[0].userId,"a");assert.equal(byDriver.items[0].driverCancelledTripCount,1);assert.equal(byDriver.items[0].cancelledTripCount,9);
});
