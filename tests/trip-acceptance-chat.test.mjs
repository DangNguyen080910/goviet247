import {test} from 'node:test';
import {chatMessageAlertsAdmin,chatAlertMessageWhere} from '../apps/api/src/shared/chatAlerts.js';
import {chatMessageInCurrentHistory} from '../apps/api/src/shared/chatAssignmentHistory.js';
import assert from 'node:assert/strict';
import {createAcceptanceChatNotices,chatPushRecipientIds,ACCEPTANCE_CHAT_TEXT} from '../apps/api/src/services/tripAcceptanceChat.js';
import {chatAudienceVisible,chatAudienceWhere,chatAudienceLabel} from '../apps/api/src/shared/tripChatVisibility.js';
import {validateChatPayload} from '../apps/api/src/shared/tripChat.js';
const acceptedAt=new Date('2026-11-02T09:00:00Z');
const trip={id:'trip1',version:1,status:'ACCEPTED',acceptedAt,driverId:'driver1',riderId:'rider1'};
function storage(){
 const rows=new Map();
 return {rows,tx:{tripChatMessage:{createMany:async({data,skipDuplicates})=>{
  assert.equal(skipDuplicates,true);let count=0;
  for(const m of data){const key=[m.tripId,m.senderId,m.clientId].join('/');if(!rows.has(key)){rows.set(key,m);count++;}}return {count};
 }}}};
}
test('acceptance creates private notices and a shared Admin reminder',async()=>{
 const {rows,tx}=storage();await createAcceptanceChatNotices(tx,trip);
 const messages=[...rows.values()];assert.equal(messages.length,3);
 const rider=messages.find(m=>m.audience==='RIDER'),driver=messages.find(m=>m.audience==='DRIVER');
 assert.equal(rider.text,ACCEPTANCE_CHAT_TEXT.RIDER);assert.equal(driver.text,ACCEPTANCE_CHAT_TEXT.DRIVER_RIDER);
 assert.equal(driver.recipientId,'driver1');assert.equal(rider.kind,'TEXT');assert.equal(rider.senderRole,'SYSTEM');
 assert.equal(rider.senderLabel,'Hệ thống GoViet247');assert.equal(driver.createdAt.getTime(),acceptedAt.getTime());
});
test('partner acceptance addresses dispatchers and tells the driver to contact dispatch, not passengers',async()=>{
 const {rows,tx}=storage();await createAcceptanceChatNotices(tx,{...trip,partnerCompanyId:'company1'});
 const messages=[...rows.values()];assert.equal(messages.find(m=>m.audience==='PARTNER').text,ACCEPTANCE_CHAT_TEXT.PARTNER);
 assert.equal(messages.find(m=>m.audience==='DRIVER').text,ACCEPTANCE_CHAT_TEXT.DRIVER_PARTNER);
 assert.equal(messages.some(m=>m.audience==='RIDER' || m.senderRole==='ADMIN'),false);
});
test('acceptance retry is idempotent; a later acceptance creates fresh notices',async()=>{
 const {rows,tx}=storage();await createAcceptanceChatNotices(tx,trip);await createAcceptanceChatNotices(tx,trip);assert.equal(rows.size,3);
 await createAcceptanceChatNotices(tx,{...trip,version:4,acceptedAt:new Date(acceptedAt.getTime()+1000),driverId:'driver2'});
 assert.equal(rows.size,6);assert.equal([...rows.values()].filter(m=>m.recipientId==='driver2').length,1);
});
test('failed or unassigned acceptance cannot generate notices',async()=>{
 const {rows,tx}=storage();
 for(const bad of [{...trip,status:'PENDING'},{...trip,driverId:null},{...trip,acceptedAt:null}])await assert.rejects(createAcceptanceChatNotices(tx,bad));
 assert.equal(rows.size,0);
});
test('audience visibility excludes the opposite side, other drivers and unknown audiences',()=>{
 const rider={role:'RIDER',id:'rider1'},driver={role:'DRIVER',id:'driver1'},other={role:'DRIVER',id:'driver2'},partner={role:'PARTNER',id:'partner-m1'},admin={role:'ADMIN',id:'admin-1'};
 for(const [message,allowed] of [[{audience:'ALL'},[rider,driver,other,partner,admin]],
  [{audience:'RIDER'},[rider,admin]],[{audience:'PARTNER'},[partner,admin]],
  [{audience:'DRIVER',recipientId:'driver1'},[driver,admin]],[{audience:'UNKNOWN'},[admin]]]){
  for(const actor of [rider,driver,other,partner,admin])assert.equal(chatAudienceVisible(message,actor),allowed.includes(actor));
 }
 assert.deepEqual(chatAudienceWhere(admin),{});
 assert.deepEqual(chatAudienceWhere(driver),{OR:[{audience:'ALL'},{audience:'DRIVER',recipientId:'driver1'}]});
 assert.match(chatAudienceLabel('PARTNER'),/đối tác/);
});
function recipientDb(){return {partnerCompany:{findUnique:async()=>({id:'company1',isActive:true,managementPhone:null})},phone:{findMany:async()=>[]},admin_users:{findMany:async()=>[{id:1}]},partnerMember:{findUnique:async()=>null,findMany:async()=>[{id:'m1'},{id:'m2'}]}};}
const notice=audience=>({senderId:'goviet247-system',senderRole:'SYSTEM',clientId:'accept_1_123_DRIVER',audience,recipientId:'driver1',createdAt:acceptedAt});
test('acceptance rider chat does not duplicate the status push',async()=>{
 assert.deepEqual((await chatPushRecipientIds(recipientDb(),trip,notice('RIDER'))).sort(),[]);
});
test('acceptance driver chat only alerts the accepting driver',async()=>{
 assert.deepEqual((await chatPushRecipientIds(recipientDb(),trip,notice('DRIVER'))).sort(),['driver1']);
});
test('partner acceptance does not duplicate Admin or Rider status pushes',async()=>{
 const ids=await chatPushRecipientIds(recipientDb(),{...trip,partnerCompanyId:'company1',partnerAssignedToId:'m1'},notice('PARTNER'));
 assert.deepEqual(ids.sort(),['partner-m1','partner-m2']);
});
test('late acceptance pushes are discarded after reassignment, return to pool or completion',async()=>{
 for(const changed of [{...trip,acceptedAt:new Date(acceptedAt.getTime()+1),driverId:'driver2'},
  {...trip,status:'PENDING',driverId:null,acceptedAt:null},{...trip,status:'COMPLETED'},{...trip,status:'CANCELLED'}]){
  assert.deepEqual(await chatPushRecipientIds(recipientDb(),changed,notice('RIDER')),[]);
 }
});
test('ordinary shared messages still notify both sides, excluding the sender',async()=>{
 const ids=await chatPushRecipientIds(recipientDb(),trip,{senderId:'rider1',senderRole:'RIDER',audience:'ALL',createdAt:acceptedAt});
 assert.deepEqual(ids.sort(),['admin-1','driver1']);
});
test('clients cannot forge system notices or private audience through message payloads',()=>{
 const payload=validateChatPayload({clientId:'test-message-001',kind:'TEXT',text:'Xin chào',audience:'DRIVER',recipientId:'driver1',senderRole:'SYSTEM'});
 assert.equal(payload.audience,undefined);assert.equal(payload.recipientId,undefined);assert.equal(payload.senderRole,undefined);
 assert.throws(()=>validateChatPayload({clientId:'test-message-001',kind:'SYSTEM',text:'fake'}));
});

test('terminal chat never pushes to Rider, Partner or Driver',async()=>{
 for(const status of ['COMPLETED','CANCELLED']) {
  const ids=await chatPushRecipientIds(recipientDb(),{...trip,status},{senderId:'admin-1',senderRole:'ADMIN',audience:'ALL',createdAt:acceptedAt});
  assert.deepEqual(ids,[]);
 }
});

test('Admin recipients are restored without changing staff inbox/read permissions', async () => {
 const db=recipientDb();let queried=false;
 db.admin_users.findMany=async({where})=>{queried=true;assert.equal(where.is_active,true);assert.deepEqual(where.role.in,['ADMIN','STAFF']);return [{id:1},{id:2}];};
 const message={senderId:'driver1',senderRole:'DRIVER',audience:'ALL',createdAt:acceptedAt};
 assert.deepEqual((await chatPushRecipientIds(db,trip,message)).sort(),['admin-1','admin-2','rider1']);
 assert.equal(queried,true);
 const admin={role:'ADMIN',id:'admin-1'};
 assert.equal(chatAudienceVisible(message,admin),true);assert.deepEqual(chatAudienceWhere(admin),{});
});
test('an Admin sender never receives their own push but other Admins and participants do', async () => {
 const db=recipientDb();db.admin_users.findMany=async()=>[{id:1},{id:2}];
 const ids=await chatPushRecipientIds(db,trip,{senderId:'admin-1',senderRole:'ADMIN',audience:'ALL',createdAt:acceptedAt});
 assert.deepEqual(ids.sort(),['admin-2','driver1','rider1']);
});

test('booking chat stays in history without another external new-booking push',async()=>{
 assert.deepEqual(await chatPushRecipientIds(recipientDb(),trip,{senderRole:'SYSTEM',clientId:'booking_created'}),[]);
});
test('missed call alerts only the callee and Admin, never the booker or caller',async()=>{
 const db=recipientDb();db.tripCall={findUnique:async()=>({status:'MISSED',calleeAliases:['rider1']})};
 const log={senderId:'system-call',senderRole:'SYSTEM',clientId:'call_test',audience:'ALL',createdAt:acceptedAt};
 assert.deepEqual((await chatPushRecipientIds(db,trip,log)).sort(),['admin-1','rider1']);
 db.tripCall.findUnique=async()=>({status:'MISSED',calleeAliases:['driver1']});
 assert.deepEqual((await chatPushRecipientIds(db,trip,log)).sort(),['admin-1','driver1']);
 db.tripCall.findUnique=async()=>({status:'ENDED',calleeAliases:['rider1']});
 assert.deepEqual(await chatPushRecipientIds(db,trip,log),['admin-1']);
});

test('system guidance stays visible to Admin but does not push to Admin or Staff',async()=>{
 const db=recipientDb();db.admin_users.findMany=async()=>{assert.fail('automatic guidance must not look up Admin devices');};
 const message={senderId:'goviet247-system',senderRole:'SYSTEM',clientId:'reminder_1',audience:'ALL',createdAt:acceptedAt};
 assert.equal(chatAudienceVisible(message,{role:'ADMIN',id:'admin-1'}),true);
 assert.deepEqual((await chatPushRecipientIds(db,trip,message)).sort(),['driver1','rider1']);
 assert.deepEqual(await chatPushRecipientIds(db,trip,{...message,audience:'ADMIN'}),[]);
});
test('recording-ready notices keep Admin alerts',async()=>{
 const message={senderId:'system-call',senderRole:'SYSTEM',clientId:'record_call1',recordingCallId:'call1',audience:'ADMIN',createdAt:acceptedAt};
 assert.deepEqual(await chatPushRecipientIds(recipientDb(),trip,message),['admin-1']);
});

test('automatic Admin reminder is shared with customer and accepting driver and notifies both', async()=>{
 const {rows,tx}=storage();await createAcceptanceChatNotices(tx,trip);
 const message=[...rows.values()].find(m=>m.senderRole==='ADMIN');
 assert.equal(message.senderLabel,'Hỗ trợ GoViet247 · Admin');
 assert.equal(message.text,ACCEPTANCE_CHAT_TEXT.ADMIN_REMINDER);
 assert.match(message.text,/liên hệ khách ngay[\s\S]*Đã liên hệ khách[\s\S]*định vị và hình ảnh đúng xe/);
 assert.equal(message.audience,'ALL');
 assert.equal(+message.historyAt,+acceptedAt);
 assert.ok(+message.createdAt>+acceptedAt);
 assert.equal(chatMessageAlertsAdmin(message),false);
 const filter=chatAlertMessageWhere({tripId:trip.id},{role:'ADMIN'});
 assert.equal(filter.AND[1].NOT.senderId,message.senderId);
 assert.equal(chatMessageInCurrentHistory({...trip,acceptedAt:new Date(+acceptedAt+10)},{role:'DRIVER'},message),false);
 assert.equal(chatAudienceVisible(message,{role:'DRIVER',id:'driver1'}),true);
 assert.equal(chatAudienceVisible(message,{role:'RIDER',id:'rider1'}),true);
 const db=recipientDb();db.admin_users.findMany=async()=>assert.fail('auto admin message must not alert Admin');
 assert.deepEqual((await chatPushRecipientIds(db,trip,message)).sort(),['driver1','rider1']);
 for(const changed of [{...trip,acceptedAt:new Date(acceptedAt.getTime()+10),driverId:'driver2'}, {...trip,status:'CANCELLED'}, {...trip,status:'PENDING',driverId:null}, {...trip,status:'COMPLETED'}]){
  assert.deepEqual(await chatPushRecipientIds(db,changed,message),[]);
 }
});
