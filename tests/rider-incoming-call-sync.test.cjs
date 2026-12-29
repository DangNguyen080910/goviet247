const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const ts=require("typescript");
function harness(options={}){
 const state={token:"session-a",microphone:"undetermined",notification:"granted",platform:"ios",...options};
 const calls={ask:0,info:0,register:0,push:0};
 let tick,listener,removed=false;
 const p=status=>({status,granted:status==="granted",canAskAgain:status!=="denied"});
 const appState={currentState:"active",addEventListener:(_,fn)=>{listener=fn;return{remove:()=>{removed=true;}};}};
 const modules={
  "react-native":{AppState:appState,Platform:{OS:state.platform}},
  "expo-av":{Audio:{getPermissionsAsync:async()=>p(state.microphone),requestPermissionsAsync:async()=>{calls.ask++;if(state.permissionPromise)await state.permissionPromise;state.microphone=state.refuse?"denied":"granted";return p(state.microphone);}}},
  "expo-notifications":{getPermissionsAsync:async()=>p(state.notification)},
  "../../mobile-chat/TripCalls":{supportsIncomingCalls:true,suspendRiderIncomingCalls:async()=>{calls.suspend=(calls.suspend||0)+1;},registerRiderIncomingCalls:async token=>{assert.equal(token,state.token);calls.register++;return !state.offline;}},
  "../../mobile-chat/permissionHelp":{showPermissionSettings:()=>{calls.info++;}},
  "./pushRegister":{ensureRiderNotificationPermission:async()=>{},refreshPushNotifications:async()=>{calls.push++;}},
  "./storage":{getRiderToken:async()=>state.token},
 };
 const source=ts.transpileModule(fs.readFileSync(path.join(__dirname,"../apps/rider-mobile/services/riderIncomingCalls.ts"),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const context={exports:{},require:n=>{assert.ok(n in modules,n);return modules[n];},console:{warn(){}},Date,setInterval:fn=>{tick=fn;return 1;},clearInterval:()=>{}};
 vm.runInNewContext(source,context);
 const stop=context.exports.startRiderIncomingCallSync();
 return {state,calls,stop,tick:()=>tick(),resume:()=>listener("active"),removed:()=>removed};
}
const flush=()=>new Promise(r=>setImmediate(r));
test("first authenticated Rider startup requests microphone and registers incoming calls",async()=>{
 const h=harness();await flush();assert.equal(h.calls.ask,1);assert.equal(h.calls.register,1);h.stop();
});
test("denial neither blocks booking nor repeats permission prompt; Settings recovery registers",async()=>{
 const h=harness({refuse:true});await flush();h.tick();await flush();
 assert.equal(h.calls.ask,1);assert.equal(h.calls.register,0);assert.equal(h.calls.info,1);assert.ok(h.calls.suspend>=1);
 h.state.microphone="granted";h.resume();await flush();assert.equal(h.calls.register,1);h.stop();
});
test("network failure retries and resume refreshes registration",async()=>{
 const h=harness({microphone:"granted",offline:true});await flush();assert.equal(h.calls.register,1);
 h.state.offline=false;h.tick();await flush();assert.equal(h.calls.register,2);
 h.resume();await flush();assert.equal(h.calls.register,3);h.stop();
});
test("Android waits for notifications but iOS can register VoIP separately",async()=>{
 const android=harness({platform:"android",notification:"denied",microphone:"granted"});await flush();assert.equal(android.calls.register,0);
 android.state.notification="granted";android.resume();await flush();assert.equal(android.calls.register,1);android.stop();
 const ios=harness({notification:"denied",microphone:"granted"});await flush();assert.equal(ios.calls.register,1);ios.stop();
});
test("logout during permission flow never registers old or replacement account",async()=>{
 let release;const permissionPromise=new Promise(r=>release=r);
 const h=harness({permissionPromise});await flush();h.stop();h.state.token="session-b";release();await flush();
 assert.equal(h.calls.register,0);assert.equal(h.removed(),true);
});
