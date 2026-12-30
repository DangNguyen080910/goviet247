import test from "node:test";
import assert from "node:assert/strict";
import {sortTripList,tripListOrder} from "../apps/api/src/shared/tripListSort.js";
import {riderPushRoute,driverPushRoute} from "../apps/api/src/shared/chatNotificationNavigation.js";
const rows=[{id:"a",createdAt:"2026-01-02",totalPrice:500,distanceKm:70},{id:"b",createdAt:"2026-01-02",totalPrice:100,distanceKm:10},{id:"c",createdAt:"2026-01-03",totalPrice:300,distanceKm:40}];
test("default newest and stable tie break, numerical sort without mutating input",()=>{
 assert.deepEqual(sortTripList(rows).map(x=>x.id),["c","b","a"]);
 assert.deepEqual(sortTripList(rows,"price:asc").map(x=>x.id),["b","c","a"]);
 assert.deepEqual(sortTripList(rows,"distance:desc").map(x=>x.id),["a","c","b"]);
 assert.deepEqual(rows.map(x=>x.id),["a","b","c"]);
});
test("allowlisted database sorts and optional null ordering",()=>{
 assert.deepEqual(tripListOrder({sort:"DROP:asc"}),[{createdAt:"desc"},{id:"desc"}]);
 assert.deepEqual(tripListOrder({sort:"price:asc"},{cancelHistory:true}),[{trip:{totalPrice:"asc"}},{id:"desc"}]);
 assert.deepEqual(tripListOrder({sort:"cancelled:desc"}),[{cancelledAt:{sort:"desc",nulls:"last"}},{id:"desc"}]);
});
test("rider and driver tap routes keep their exact identifiers",()=>{
 const decode=path=>new URL(path,"https://example.test");
 assert.equal(decode(riderPushRoute({type:"TRIP_STATUS_CHANGED",tripId:"trip/a"},"tap2")).searchParams.get("focusTripId"),"trip/a");
 assert.equal(decode(driverPushRoute({type:"NEW_TRIP",tripId:"trip/a"},"tap2")).searchParams.get("focusRequest"),"tap2");
 assert.equal(decode(riderPushRoute({type:"SYSTEM_NOTIFICATION",notificationId:"n+7"})).searchParams.get("notificationId"),"n+7");
 assert.equal(decode(driverPushRoute({type:"TRIP_CALL_MISSED",tripId:"trip1",messageId:"m1",callId:"c1"})).searchParams.get("callId"),"c1");
 assert.equal(driverPushRoute({type:"UNKNOWN"}),null);
});
