import test from 'node:test';
import assert from 'node:assert/strict';
import {createAcceptanceChatNotices} from '../src/services/tripAcceptanceChat.js';

test('direct trips remind drivers to confirm successful contact and send vehicle photos, partner trips retain dispatch instructions',async()=>{
  const tx={tripChatMessage:{createMany:({data})=>data}};
  const trip={id:'t',version:1,status:'ACCEPTED',acceptedAt:new Date(),driverId:'driver'};
  const messages=await createAcceptanceChatNotices(tx,trip);
  const reminders=messages.filter(m=>m.senderRole==='ADMIN');
  assert.equal(reminders.length,1);
  assert.match(reminders[0].text,/ngay sau khi nhận chuyến.*Sau khi trao đổi được với khách.*“Đã liên hệ khách”.*đón và trả khách.*định vị.*đúng xe đã đăng ký/s);
  const partner=await createAcceptanceChatNotices(tx,{...trip,partnerCompanyId:'partner'});
  assert.ok(!partner.some(m=>m.senderRole==='ADMIN'));
  assert.match(partner.find(m=>m.audience==='DRIVER').text,/Liên hệ điều phối viên/);
});
