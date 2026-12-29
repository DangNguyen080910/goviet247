const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ts=require('typescript');
function harness({enabled=true,already=false,mic=true,agree=true,holdConsent=false,platform='ios'}={}){
 let token='session-a',alerts=0,configured=0,cleared=0,microphones=0,release;
 const store=new Map();
 const native={matchesSession:async()=>already,microphone:async()=>{microphones++;if(holdConsent)await new Promise(resolve=>{release=resolve;});return mic;},configure:async()=>{configured++;},clear:async()=>{cleared++;}};
 const react={useState:()=>{},useEffect:()=>{}};
 const modules={'./SafeAreaModal':{},'../api/src/shared/tripCallLabels.js':{tripCallActionLabel:v=>v},react,'react/jsx-runtime':{jsx:()=>{},jsxs:()=>{}},'react-native':{Platform:{OS:platform},Alert:{alert(_title,_message,buttons){alerts++;if(holdConsent)release=()=>buttons[agree?1:0].onPress();else buttons?.[agree?1:0]?.onPress();}}},'react-native-safe-area-context':{},'../api/src/shared/tripCallLabels.js':{tripCallActionLabel:()=>''},'expo':{requireOptionalNativeModule:()=>native},'expo-modules-core':{requireOptionalNativeModule:()=>native},'expo-secure-store':{getItemAsync:async k=>store.get(k)||null,setItemAsync:async(k,v)=>store.set(k,v)},'@expo/vector-icons':{},'expo-notifications':{getExpoPushTokenAsync:async()=>({data:'ExpoPushToken[androidTokenCaseSensitive]'})},'expo-constants':{default:{easConfig:{projectId:'test-project'}}},'./permissionHelp':{showPermissionSettings:()=>{},requestNotificationPermission:async()=>true},'./chatAlerts':{setChatCallActive:()=>{}}};
 const filename=path.join(__dirname,'../apps/mobile-chat/TripCalls.tsx');
 const source=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const context={exports:{},require:name=>{if(!(name in modules))throw Error(name);return modules[name];},__DEV__:false,process:{env:{}},setTimeout,clearTimeout,AbortController,fetch:async()=>({ok:enabled,json:async()=>enabled?{items:[]}:{message:'Chưa mở',code:'CALL_NOT_ENABLED'}})};
 vm.runInNewContext(source+'\nexports.setup=ensureConfigured;exports.device=deviceId;',context,{filename});
 context.exports.configureCalls({base:'https://api.example.test',role:'RIDER',getToken:async()=>token});
 return {...context.exports,stats:()=>({alerts,configured,cleared,microphones}),setToken:v=>{token=v;},release:()=>release(),hasConsent:()=>!!release};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('passive setup on a fresh install does not prompt or register',async()=>{
 const h=harness();
 assert.equal(await h.setup(),false);
 assert.equal(await h.setup(),false);
 assert.deepEqual(h.stats(),{alerts:0,configured:0,cleared:0,microphones:0});
});
test('disabled API never prompts, asks for microphone, or stores a native session',async()=>{const h=harness({enabled:false});await assert.rejects(h.initializeIncomingCalls());assert.deepEqual(h.stats(),{alerts:0,configured:0,cleared:0,microphones:0});});
test('automatic incoming setup requests microphone and registers without recording consent until a call',async()=>{const h=harness();assert.equal(await h.initializeIncomingCalls(),true);assert.deepEqual(h.stats(),{alerts:0,configured:1,cleared:0,microphones:1});});
test('denied microphone does not cause passive setup to prompt again',async()=>{const h=harness({mic:false});assert.equal(await h.initializeIncomingCalls(),false);assert.equal(await h.setup(),false);assert.deepEqual(h.stats(),{alerts:0,configured:0,cleared:0,microphones:1});});
test('microphone refusal never registers incoming calls',async()=>{const h=harness({mic:false});assert.equal(await h.initializeIncomingCalls(),false);assert.equal(h.stats().configured,0);});
test('existing secure native consent restores after restart without asking again',async()=>{const h=harness({already:true});assert.equal(await h.setup(),true);assert.deepEqual(h.stats(),{alerts:0,configured:1,cleared:0,microphones:0});});
test('logout while the microphone request is open cannot resurrect the old call session',async()=>{const h=harness({holdConsent:true});const pending=h.initializeIncomingCalls();await tick();assert(h.hasConsent());h.setToken(null);await h.clearCallSession();h.release();assert.equal(await pending,false);assert.equal(h.stats().configured,0);assert.equal(h.stats().cleared,1);});
test('switching account during permission request cannot register the previous account',async()=>{const h=harness({holdConsent:true});const pending=h.initializeIncomingCalls();await tick();h.setToken('session-b');h.release();assert.equal(await pending,false);assert.equal(h.stats().configured,0);});
test('concurrent setup shares one microphone request and one native registration',async()=>{const h=harness({holdConsent:true});const a=h.initializeIncomingCalls(),b=h.initializeIncomingCalls();await tick();h.release();assert.equal(await a,true);assert.equal(await b,true);assert.equal(h.stats().microphones,1);assert.equal(h.stats().configured,1);});
test('installation identity remains stable across call-session clear',async()=>{const h=harness();const first=await h.device();await h.clearCallSession();assert.equal(await h.device(),first);assert.match(first,/^[a-zA-Z0-9_-]{16,100}$/);});
test('web builds do not enable an unavailable native calling module',async()=>{const h=harness({platform:'web'});assert.equal(await h.setup(),false);assert.equal(h.stats().configured,0);});

test("Android shares consent/setup and registers the native module",async()=>{const h=harness({platform:"android"});assert.equal(await h.initializeIncomingCalls(),true);assert.equal(h.stats().configured,1);});

test('Rider registration with prechecked permissions never opens a second prompt',async()=>{
 const h=harness();assert.equal(await h.registerRiderIncomingCalls('session-a',true),true);
 assert.equal(h.stats().configured,1);assert.equal(h.stats().microphones,0);
 assert.equal(await h.registerRiderIncomingCalls('session-a',true),true);
 assert.equal(h.stats().configured,2);
});
test('stale Rider token cannot register a replacement account',async()=>{
 const h=harness();h.setToken('session-b');
 assert.equal(await h.registerRiderIncomingCalls('session-a',true),false);
 assert.equal(h.stats().configured,0);
});
test('Rider revoking permissions unregisters the matching native session only',async()=>{
 const h=harness({already:true});
 await h.suspendRiderIncomingCalls('session-old');assert.equal(h.stats().cleared,0);
 await h.suspendRiderIncomingCalls('session-a');assert.equal(h.stats().cleared,1);
});
