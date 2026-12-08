const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root=path.join(__dirname,"../apps/api/src");
function load(file, imports={}) {
  const source=fs.readFileSync(path.join(root,file),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  const exports={};
  new Function("require","exports",code)(id=>id in imports ? imports[id] : require(id),exports);
  return exports;
}
test("review exception is exact, config-gated, and only on auth middleware", async()=>{
  process.env.APP_REVIEW_LOGIN_ENABLED="true";
  process.env.APP_REVIEW_PHONE_E164="+84901234567";
  process.env.APP_REVIEW_OTP="123456";
  const review=load("services/appReviewOtp.js");
  const {otpAuthIpRateLimit,otpIpRateLimit}=load("middleware/otpIpRateLimit.js",{"../services/appReviewOtp.js":review});
  const res={set(){return this},status(n){this.code=n;return this},json(){return this}};
  let passed=0;
  const req={socket:{remoteAddress:"192.0.2.1"},headers:{},body:{phone:"0901234567"}};
  for(let i=0;i<30;i++) otpAuthIpRateLimit(req,res,()=>passed++);
  assert.equal(passed,30);
  req.body.phone="+84901234567"; otpAuthIpRateLimit(req,res,()=>passed++);
  assert.equal(passed,31);
  req.body.phone="0901234568";
  for(let i=0;i<11;i++) otpAuthIpRateLimit(req,res,()=>passed++);
  assert.equal(passed,41); assert.equal(res.code,429);
  req.body.phone="0901234567";
  otpIpRateLimit(req,res,()=>passed++); assert.equal(passed,41);
  process.env.APP_REVIEW_LOGIN_ENABLED="false";
  assert.equal(review.isUnlimitedAppReviewPhone("+84901234567"),false);
  otpAuthIpRateLimit(req,res,()=>passed++); assert.equal(passed,41);
});
test("review OTP can be requested despite active lock and cooldown, never sends SMS",async()=>{
  process.env.APP_REVIEW_LOGIN_ENABLED="true";
  process.env.APP_REVIEW_PHONE_E164="+84901234567";
  process.env.APP_REVIEW_OTP="123456";
  const review=load("services/appReviewOtp.js");
  const rows=[]; let sms=0, checked=0, currentPhone;
  const tx={
    $queryRaw:async()=>{},
    phone:{upsert:async({where})=>currentPhone={id:"p",e164:where.e164,otpLockedUntil:new Date(Date.now()+60000)}, findUniqueOrThrow:async()=>currentPhone},
    otpSession:{create:async({data})=>{rows.push(data);return{id:String(rows.length)};},findFirst:async()=>{checked++;return null;},findMany:async()=>[]}
  };
  const svc=load("services/otpService.js",{"../utils/db.js":{prisma:{$transaction:fn=>fn(tx)}},"./smsService.js":{sendSms:async()=>{sms++;return{ok:true};}},"./appReviewOtp.js":review,"bcryptjs":{hash:async code=>code}});
  for(let i=0;i<12;i++) {
    const result=await svc.requestOtp("+84901234567",i%2?"RIDER":"DRIVER");
    assert.equal(result.otp,"123456");
    assert.ok(result.resendAfter.getTime()<=Date.now());
    assert.ok(result.expiresAt>result.resendAfter);
  }
  assert.equal(rows.length,12); assert.equal(sms,0); assert.equal(checked,0);
  await assert.rejects(svc.requestOtp("+84901234568"),{code:"OTP_PHONE_LOCKED"});
  await assert.rejects(svc.requestTripOtp("+84901234567",{}),{code:"OTP_PHONE_LOCKED"});
});
