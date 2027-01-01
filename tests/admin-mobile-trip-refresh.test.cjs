const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../apps/admin-mobile/services/adminTripPaging.ts"),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
function fixture(){
 let rows=[],loading=true,error="",fail=false,requests=[],wait=null;
 const react={useState(initial){let state=initial;return [state,value=>{state=typeof value==="function"?value(state):value;}];},useRef:value=>({current:value}),useCallback:fn=>fn,useEffect:()=>{}};
 const ctx={exports:{},require:id=>{assert.equal(id,"react");return react;},URLSearchParams,Map};
 vm.runInNewContext(js,ctx);
 const pager=ctx.exports.useAdminTripPaging("ACTIVE","",async query=>{
  const page=Number(new URLSearchParams(query).get("page"));
  requests.push(page);
  if(wait)await wait;
  if(fail)throw Error("offline");
  return {items:[{id:String(page)}],meta:{page,pageSize:1,total:3,totalPages:3,hasMore:page<3}};
 },{setItems:value=>{rows=typeof value==="function"?value(rows):value;},setLoading:value=>loading=value,setRefreshing:()=>{},setError:value=>error=value});
 return {pager,rows:()=>Array.from(rows,x=>x.id),loading:()=>loading,error:()=>error,requests,fail:()=>fail=true,wait:p=>wait=p};
}
test("same-filter Admin refresh preserves mounted list and all loaded pages",async()=>{
 const f=fixture();await f.pager.reload();await f.pager.loadMore();
 assert.deepEqual(f.rows(),["1","2"]);
 let finish;f.wait(new Promise(resolve=>finish=resolve));
 const reload=f.pager.reload(false);assert.equal(f.loading(),false);assert.deepEqual(f.rows(),["1","2"]);finish();
 await reload;assert.deepEqual(f.rows(),["1","2"]);assert.deepEqual(f.requests,[1,2,1,2]);
});
test("transient Admin refresh failure does not discard rows or remount list",async()=>{
 const f=fixture();await f.pager.reload();await f.pager.loadMore();f.fail();await f.pager.reload();
 assert.deepEqual(f.rows(),["1","2"]);assert.equal(f.loading(),false);assert.equal(f.error(),"");
});
