import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {adminTripPage,adminTripPageMeta} from "../apps/api/src/services/adminTripPage.js";
const base={status:"CANCELLED",isVerified:true};
test("legacy endpoints retain existing array limits and response without pagination metadata",async()=>{
 const p=adminTripPage({},base,{cancelledAt:"desc"},200);
 assert.deepEqual(p.args,{orderBy:{cancelledAt:"desc"},take:200});
 assert.deepEqual(p.where,base);
 assert.deepEqual(await adminTripPageMeta({},p),{});
 assert.deepEqual(adminTripPage({},{status:"COMPLETED"},{updatedAt:"desc"}).args,{orderBy:{updatedAt:"desc"}});
});
test("page size is bounded and query applies before pagination, total uses same predicate",async()=>{
 const p=adminTripPage({page:"3",pageSize:"20",q:"0901234567",sortBy:"price",sortDirection:"asc"},base,{cancelledAt:"desc"},200);
 assert.equal(p.args.skip,40);assert.equal(p.args.take,20);
 assert.deepEqual(p.args.orderBy,[{totalPrice:"asc"},{id:"asc"}]);
 assert.deepEqual(p.where.AND[0],base);
 assert.ok(p.where.AND[1].OR.some(x=>x.riderPhone?.contains==="+84901234567"));
 const result=await adminTripPageMeta({trip:{count:async({where})=>{assert.equal(where,p.where);return 57;}}},p);
 assert.deepEqual(result.meta,{page:3,pageSize:20,total:57,totalPages:3,hasMore:false});
});
test("date filter uses inclusive Vietnam calendar days; invalid dates and pages rejected",()=>{
 const p=adminTripPage({page:1,dateFrom:"2026-12-01",dateTo:"2026-12-08"},base,{updatedAt:"desc"});
 assert.equal(p.where.AND[1].pickupTime.gte.toISOString(),"2026-11-30T17:00:00.000Z");
 assert.equal(p.where.AND[1].pickupTime.lt.toISOString(),"2026-12-08T17:00:00.000Z");
 for(const q of [{page:0},{pageSize:101},{page:1.5},{page:1,dateFrom:"2026-02-30"},{page:1,dateFrom:"2026-12-09",dateTo:"2026-12-08"}])assert.throws(()=>adminTripPage(q,base,{updatedAt:"desc"}),{status:400});
});
test("all five endpoint handlers use the opt-in page and metadata; all nine UI tabs request pages",()=>{
 const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
 const a=read("apps/api/src/controllers/adminController.js"),t=read("apps/api/src/controllers/tripController.js");
 for(const [src,name] of [[a,"listPendingTrips"],[a,"listUnverifiedCancelledTrips"],[a,"listPendingCancelledTrips"],[t,"getAssignedTrips"],[t,"adminListUnverifiedTrips"]]){
  const block=src.slice(src.indexOf(name+"(req, res)"),src.indexOf(name+"(req, res)")+9000);
  assert.match(block,/adminTripPage\(req.query/);assert.match(block,/adminTripPageMeta\(prisma,page\)/);
 }
 for(const f of ["AdminTrips","AdminTripsAssigned"])assert.match(read("apps/web/src/pages/admin/"+f+".jsx"),/paging.query/);
 assert.match(read("apps/web/src/components/admin/PendingTripsTable.jsx"),/paging.query/);
 for(const f of ["assigned-trips","pending-trips","unassigned-trips"]){
  const s=read("apps/admin-mobile/app/"+f+".tsx");assert.match(s,/useAdminTripPaging\(/);assert.match(s,/onEndReached=/);assert.match(s,/<FlatList/);
 }
});
test("empty result has a valid first page with no more records",async()=>{
 const p=adminTripPage({pageSize:20},base,{cancelledAt:"desc"});
 assert.deepEqual((await adminTripPageMeta({trip:{count:async()=>0}},p)).meta,{page:1,pageSize:20,total:0,totalPages:1,hasMore:false});
});
