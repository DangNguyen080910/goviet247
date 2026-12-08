const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');

test('permission gate keeps the same navigator subtree on gallery resume, and still blocks revoked permissions',async()=>{
 const source=fs.readFileSync('apps/driver-mobile/components/DriverPermissionGate.tsx','utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 let cursor=0, effect, listener, granted=true, delayed=null;
 const state=[],refs=[];
 const react={useState(initial){const i=cursor++;if(!(i in state))state[i]=initial;return [state[i],v=>state[i]=v];},useRef(initial){const i=cursor++;return refs[i]??=( {current:initial} );},useCallback:fn=>fn,useEffect:fn=>{effect=fn;}};
 const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
 const read=async()=>{if(delayed)await delayed;return {granted,canAskAgain:true};};
 const mocks={react,'react/jsx-runtime':jsx,'react-native':{View:'View',Text:'Text',ActivityIndicator:'Spinner',Pressable:'Pressable',Platform:{OS:'android'},StyleSheet:{absoluteFillObject:{}},AppState:{addEventListener:(_,fn)=>{listener=fn;return {remove(){}};}}},'react-native-safe-area-context':{SafeAreaView:'Cover'},'expo-notifications':{getPermissionsAsync:read},'expo-image-picker':{getCameraPermissionsAsync:read,getMediaLibraryPermissionsAsync:read},'expo-location':{getForegroundPermissionsAsync:read},'expo-av':{Audio:{getPermissionsAsync:read}},'../../mobile-chat/permissionHelp':{requestNotificationPermission:async()=>{}}};
 const ctx={exports:{},require:id=>mocks[id]};vm.runInNewContext(js,ctx);
 const child={type:'Navigator',props:{draft:'registration'}};
 function render(){cursor=0;return ctx.exports.default({children:child});}
 const flush=()=>new Promise(r=>setImmediate(r));
 let tree=render();assert.equal(tree.props.children[0],false);
 effect();await flush();tree=render();assert.equal(tree.props.children[0].props.children,child);assert.equal(tree.props.children[1],false);
 let resolve;delayed=new Promise(r=>resolve=r);listener('active');tree=render();
 assert.equal(tree.props.children[0].props.children,child);assert.equal(tree.props.children[0].props.pointerEvents,'none');assert.equal(tree.props.children[1].type,'Cover');
 resolve();delayed=null;await flush();tree=render();assert.equal(tree.props.children[0].props.children,child);assert.equal(tree.props.children[0].props.pointerEvents,'auto');
 granted=false;listener('active');await flush();tree=render();assert.equal(tree.props.children[0].props.children,child);assert.equal(tree.props.children[0].props.pointerEvents,'none');assert.equal(tree.props.children[1].type,'Cover');
});
test('Android chooses raw image export without native cropping, iOS retains editing',()=>{
 const src=fs.readFileSync('apps/driver-mobile/app/driver-profile/create.tsx','utf8');
 assert.match(src,/quality: Platform\.OS === "android" \? 1 : 0\.8/);
 assert.match(src,/allowsEditing: Platform\.OS !== "android"/);
 assert.match(src,/await handlePickerResult\(docType, result, currentToken\)/);
});
