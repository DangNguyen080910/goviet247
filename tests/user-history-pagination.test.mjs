import test from 'node:test';
import assert from 'node:assert/strict';
import {userHistoryDates} from '../apps/api/src/services/userHistoryDates.js';
import {loadDriverWalletHistory} from '../apps/api/src/services/driverWalletHistory.js';
import {notificationFeed,driverNotificationScope} from '../apps/api/src/services/notificationPreferences.js';
import {readFileSync} from 'node:fs';
test('history dates are inclusive Vietnam calendar dates and reject invalid intervals',()=>{
 const x=userHistoryDates({dateFrom:'2026-12-08',dateTo:'2026-12-08'});
 assert.equal(x.pickupTime.gte.toISOString(),'2026-12-07T17:00:00.000Z');
 assert.equal(x.pickupTime.lt.toISOString(),'2026-12-08T17:00:00.000Z');
 assert.throws(()=>userHistoryDates({dateFrom:'2026-02-30'}));
 assert.throws(()=>userHistoryDates({dateFrom:'2026-12-09',dateTo:'2026-12-08'}));
});
test('wallet cursor never splits or duplicates VAT/PIT grouped fees across pages',async()=>{
 const types=['DRIVER_PIT_HOLD','DRIVER_VAT_HOLD','COMMISSION_HOLD','TOPUP','COMMISSION_REFUND','DRIVER_PIT_REFUND','DRIVER_VAT_REFUND'];
 const rows=types.map((type,i)=>({id:String(9-i),type,amount:i<3?-10:10,createdAt:new Date(2026,0,i<3?7:i===3?6:5),walletHoldId:i===3?null:'hold',tripId:'trip',driverProfileId:'driver',balanceBefore:100,balanceAfter:90}));
 const db={driverWalletTransaction:{findMany:async(q)=>{assert.equal(q.where.driverProfileId,'driver');if(q.where.OR)return rows.filter(x=>x.walletHoldId);const start=q.cursor?rows.findIndex(x=>x.id===q.cursor.id)+1:0;return rows.slice(start,start+q.take);}}};
 const all=[];let cursor=null;
 for(let i=0;i<10;i++){const p=await loadDriverWalletHistory(db,'driver',1,undefined,{cursor});all.push(...p.items);cursor=p.nextCursor;if(!cursor)break;}
 assert.equal(cursor,null);assert.deepEqual(all.map(x=>[x.type,x.amount]),[['COMMISSION_HOLD',-30],['TOPUP',10],['COMMISSION_REFUND',30]]);
});
test('notification first page retains old pins and older pages follow raw cursor',async()=>{
 const rows=Array.from({length:65},(_,i)=>({id:String(65-i),audience:'DRIVER',targetType:'ALL',isActive:true,createdAt:new Date(2026,0,65-i),isPinnedByDefault:i===64,preferences:[]}));
 const db={systemNotification:{findMany:async(q)=>{if(!q.take)return [rows.at(-1)];const start=q.cursor?rows.findIndex(x=>x.id===q.cursor.id)+1:0;return rows.slice(start,start+q.take);}}};
 const first=await notificationFeed(db,driverNotificationScope('driver'),'driver','',{pageSize:50});
 assert.equal(first.items.length,51);assert.equal(first.nextCursor,'16');assert.equal(first.items[0].id,'1');
 const older=await notificationFeed(db,driverNotificationScope('driver'),'driver','',{pageSize:20,cursor:first.nextCursor});
 assert.equal(older.items.length,15);assert.equal(older.nextCursor,null);
 assert.equal(new Set([...first.items,...older.items].map(x=>x.id)).size,65);
});
test('history screens do not load all pages and activity badge uses a scoped server count',()=>{
 for(const file of ['apps/rider-mobile/app/trip-history.tsx','apps/driver-mobile/app/trip-history.tsx'])assert.match(readFileSync(file,'utf8'),/<FlatList/);
 const api=readFileSync('apps/api/src/controllers/tripController.js','utf8');
 assert.match(api,/activitySince/);assert.match(api,/riderTripAccessWhere\(riderId,phoneNumbers\)/);
 assert.match(readFileSync('apps/web/src/pages/customer/CustomerProfile.jsx','utf8'),/loadOlderTrips/);
});
