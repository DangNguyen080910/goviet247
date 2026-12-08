const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const driver = "apps/driver-mobile/";
function load(file, modules) {
  const code = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  const React = modules.react;
  new Function("require", "exports", "React", code)((id) => {
    if (!(id in modules)) throw new Error("Unexpected import: " + id);
    return modules[id];
  }, exports, React);
  return exports;
}
test("driver footer uses configured text, including company name", () => {
  const { formatDriverFooterCopyright } = load(driver + "services/systemConfigApi.ts", {"../constants/api": { API_BASE_URL: "" }});
  assert.equal(formatDriverFooterCopyright("© 2023-2026 GoViet247 - Công ty TNHH ViNa LightHouse Technology."), "© 2023-2026 GoViet247\nCông ty TNHH ViNa LightHouse Technology.");
  assert.equal(formatDriverFooterCopyright("Custom footer"), "Custom footer");
  assert.match(formatDriverFooterCopyright(null), /GoViet247/);
});
test("registration and first-time setup send OTP only after explicit confirmation", async () => {
  const values = [], refs = [], calls = [], routes = [];
  let i = 0, r = 0;
  const react = {
    useState(initial) { const k = i++; if (!(k in values)) values[k] = initial; return [values[k], v => { values[k] = typeof v === "function" ? v(values[k]) : v; }]; },
    useRef(initial) { const k = r++; return refs[k] ||= {current: initial}; },
    useEffect() {},
    createElement(type, props, ...children) { return {type, props: props || {}, children: children.flat(Infinity)}; },
    Fragment: "Fragment"
  };
  const native = Object.fromEntries(["SafeAreaView","View","Text","TextInput","TouchableOpacity","StatusBar","ActivityIndicator","Image","KeyboardAvoidingView","ScrollView"].map(x => [x,x]));
  native.StyleSheet = {create: x => x}; native.Platform = {OS: "android"};
  const Screen = load(driver + "app/index.tsx", {
    react, "react-native": native,
    "expo-router": {router: {push: value => routes.push(value), replace: value => routes.push(value)}},
    "../services/authApi": {requestDriverSetupOtp: async phone => {calls.push(phone); return {session_id:"test",resend_after:"test"};}, loginDriver: async () => {}},
    "../services/storage": {},
    "../services/systemConfigApi": {formatDriverFooterCopyright: () => "Footer"}
  }).default;
  function render() { i=0;r=0; return Screen(); }
  function walk(x) { return x && typeof x === "object" ? [x,...(x.children || []).flatMap(walk)] : []; }
  function string(x) { return typeof x === "string" ? x : x && typeof x === "object" ? (x.children || []).map(string).join("") : ""; }
  function button(tree, label) { return walk(tree).find(x => x.type === "TouchableOpacity" && string(x) === label); }
  render(); values[7] = false; // initial checkingToken state
  let tree = render();
  assert.ok(button(tree, "ĐĂNG KÝ TÀI XẾ MỚI"));
  button(tree,"ĐĂNG KÝ TÀI XẾ MỚI").props.onPress();
  tree=render();
  assert.equal(calls.length,0);
  assert.equal(walk(tree).filter(x=>x.type==="TextInput").length,1);
  walk(tree).find(x=>x.type==="TextInput").props.onChangeText("0901234567");
  await button(render(),"Gửi mã OTP").props.onPress();
  assert.deepEqual(calls,["0901234567"]);
  assert.equal(routes[0].params.setup,"true");
  button(render(),"Quay lại đăng nhập").props.onPress();
  button(render(),"Thiết lập mật khẩu lần đầu").props.onPress();
  assert.equal(calls.length,1);
  await button(render(),"Gửi mã OTP").props.onPress();
  assert.equal(calls.length,2);
});
test("all mobile password input screens use explicit dark text", () => {
  for (const f of ["index","otp","forgot-password","security"]) {
    const src=read(driver+"app/"+f+".tsx");
    assert.match(src,/input:\s*\{[^}]*color:\s*"#111827"/s);
    assert.match(src,/secureTextEntry=\{!showPassword\}/);
  }
  assert.match(read("apps/admin-mobile/app/login.tsx"),/input:\s*\{[^}]*color:\s*"#111827"/s);
});
