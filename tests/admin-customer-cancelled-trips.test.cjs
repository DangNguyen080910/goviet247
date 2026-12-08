const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root,'apps/api/src/controllers/adminCustomerController.js'),'utf8');
function fixture() {
  const calls=[];
  const customers=[
    {id:'a',createdAt:'2026-12-08',riderAppUsages:[],_count:{riderTrips:5}},
    {id:'b',createdAt:'2026-12-07',riderAppUsages:[],_count:{riderTrips:4}},
    {id:'c',createdAt:'2026-12-06',riderAppUsages:[],_count:{riderTrips:0}},
  ];
  const trips=[{riderId:'a',status:'CANCELLED'},{riderId:'a',status:'PENDING'},{riderId:'b',status:'CANCELLED'},{riderId:'b',status:'CANCELLED'},{riderId:'b',status:'COMPLETED'}];
  const prisma={user:{findMany:async()=>customers},trip:{groupBy:async({by,where,_count})=>{
    calls.push(where.riderId.in);
    assert.equal(by[0],'riderId');assert.equal(where.status,'CANCELLED');assert.equal(_count._all,true);
    const counts=new Map();
    for(const t of trips)if(where.riderId.in.includes(t.riderId)&&t.status===where.status)counts.set(t.riderId,(counts.get(t.riderId)||0)+1);
    return [...counts].map(([riderId,n])=>({riderId,_count:{_all:n}}));
  }}};
  const code=source.slice(source.indexOf('function toInt'),source.indexOf('// PATCH /api/admin/customers')).replace('export async function getCustomers','async function getCustomers');
  const context={prisma,ACCOUNT_EXIT_FILTERS:['all'],matchesAccountExit:()=>true,summarizeRiderAppUsage:()=>({}),console};
  const fn=vm.runInNewContext(code+'\ngetCustomers',context);
  return {calls,async request(query){let output;await fn({query},{json(v){output=v;return this;},status(){return this;}});assert.equal(output.success,true);return JSON.parse(JSON.stringify(output));}};
}
test('counts cancelled trips for current page only, without changing total trips',async()=>{
 const f=fixture();const r=await f.request({pageSize:'1'});
 assert.equal(r.items[0].cancelledTripCount,1);assert.equal(r.items[0]._count.riderTrips,5);
 assert.equal(r.meta.total,3);assert.equal(f.calls.length,1);assert.equal(f.calls[0].join(','),'a');
});
test('sorts by cancelled trips before paginating and returns zero for no cancelled trips',async()=>{
 const f=fixture();const r=await f.request({sort:'cancelledTripCount_desc',pageSize:'3'});
 assert.deepEqual(r.items.map(x=>[x.id,x.cancelledTripCount]),[['b',2],['a',1],['c',0]]);
 assert.equal(f.calls.length,1);
 const asc=await f.request({sort:'cancelledTripCount_asc',pageSize:'1'});
 assert.equal(asc.items[0].id,'c');assert.equal(asc.items[0].cancelledTripCount,0);
});
test('empty result returns no items without a trip query',async()=>{
 const f=fixture();const r=await f.request({page:'9',pageSize:'1'});
 assert.equal(r.items.length,0);assert.equal(f.calls.length,0);
});
test('Admin Web places the new count between total trips and creation date',()=>{
 const ui=fs.readFileSync(path.join(root,'apps/web/src/pages/admin/AdminCustomers.jsx'),'utf8');
 assert.match(ui,/sortableHeader\("tripCount"\)\}[\s\S]*?sortableHeader\("cancelledTripCount"\)\}[\s\S]*?sortableHeader\("createdAt"\)/);
 assert.match(ui,/c\._count\?\.riderTrips[\s\S]*?c\.cancelledTripCount[\s\S]*?formatCustomerCreatedAt\(c\.createdAt\)/);
 assert.match(ui,/colSpan=\{8\}/);
});
