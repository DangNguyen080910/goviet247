const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
test("contract checks run only during pending login; no route, foreground, polling, or acceptance gate",()=>{
 const layout=read("apps/driver-mobile/app/_layout.tsx"),dash=read("apps/driver-mobile/app/dashboard.tsx"),bootstrap=read("apps/driver-mobile/app/bootstrap.tsx"),api=read("apps/api/src/controllers/tripController.js");
 assert.doesNotMatch(layout,/DriverContractGate|getDriverContract/);
 assert.doesNotMatch(dash,/ContractReminder|getDriverContract|CONTRACT_ACCEPTANCE_REQUIRED/);
 assert.match(bootstrap,/if \(await needsLoginContractCheck\(\)\) \{/);
 assert.match(bootstrap,/getDriverContract\(currentToken,true\)/);
 assert.doesNotMatch(api,/assertCurrentContractForNewTrip/);
});
test("authenticated session renewal does not request a fresh contract check",()=>{
 const storage=read("apps/driver-mobile/services/storage.ts");
 assert.match(storage,/if \(checkContract\) await write\(DRIVER_CONTRACT_PENDING_KEY/);
 assert.match(storage,/if \(generation !== expectedGeneration\) return false/);
 const auth=read("apps/driver-mobile/services/authApi.ts");
 assert.match(auth,/loginDriver[\s\S]*?setDriverSession\(data.access_token, data.refresh_token \|\| "", true\)/);
});
