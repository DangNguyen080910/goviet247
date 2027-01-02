const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const app=file=>fs.readFileSync(path.join(__dirname,"../apps/driver-mobile/app",file),"utf8");
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function hooks(source,deps){
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
  new Function(...Object.keys(deps),js)(...Object.values(deps));
}
test("pending approval stops on blur/background, checks on foreground and manual press, redirects once",async()=>{
  const source=app("driver-profile/pending.tsx");
  let status="PENDING",reads=0,tick,change,cleanup,cleared=false;
  const routes=[],check={},AppState={currentState:"active",addEventListener:(_,fn)=>{change=fn;return {remove:()=>{}};}};
  hooks(source.slice(source.indexOf("  useFocusEffect("),source.indexOf("  const [supportPhone")),{
    AppState,check,getDriverToken:async()=>"token",driverSessionGeneration:()=>1,
    getMyDriverProfile:async()=>{reads++;return {hasDriverProfile:true,profile:{status}};},
    router:{replace:value=>routes.push(value)},setFeedback:()=>{},useCallback:fn=>fn,useFocusEffect:fn=>{cleanup=fn();},
    setInterval:(fn,ms)=>{assert.equal(ms,15000);tick=fn;return 1;},clearInterval:()=>{cleared=true;}
  });
  await flush();assert.equal(reads,1);
  check.current();await flush();assert.equal(reads,2);
  AppState.currentState="background";await tick();assert.equal(reads,2);
  AppState.currentState="active";change("active");await flush();assert.equal(reads,3);
  status="VERIFIED";await tick();await tick();assert.deepEqual(routes,["/bootstrap"]);
  cleanup();assert.ok(cleared);
});
for(const activeTab of ["MY_TRIPS","AVAILABLE"])test("foreground sync without overlapping loads on "+activeTab,async()=>{
  const source=app("dashboard.tsx"),index=source.indexOf("    const timer=setInterval(tick,activeTab");
  const refreshMineOnReconnect={};
  let tick,loads=0,finish;
  const AppState={currentState:"active"};
  hooks(source.slice(source.lastIndexOf("  useEffect(",index),source.indexOf("  const loadDashboardData",index)),{
    AppState,activeTab,refreshMineOnReconnect,acceptingTripRef:{current:null},isFocused:true,useEffect:fn=>fn(),
    setInterval:(fn,ms)=>{assert.equal(ms,activeTab==="MY_TRIPS"?10000:30000);tick=fn;},
    loadMyTrips:()=>{loads++;return new Promise(resolve=>{finish=resolve;});}
  });
  tick();tick();assert.equal(loads,1);finish();await flush();
  AppState.currentState="background";tick();refreshMineOnReconnect.current();assert.equal(loads,1);
  AppState.currentState="active";refreshMineOnReconnect.current();assert.equal(loads,2);finish();
});
