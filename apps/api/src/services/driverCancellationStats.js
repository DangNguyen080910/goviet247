// Audit snapshots identify the driver at cancellation, not the current assignment.
const assignedStatuses = new Set(["ACCEPTED","CONTACTED","IN_PROGRESS"]);
const kinds = new Set(["DRIVER_CANCELLED","CUSTOMER_CANCELLED"]);
const archivePattern = /^Kết thúc lượt tài xế ([^\s.]+)\. Hội thoại phía trên được lưu riêng cho Admin\. Lý do: Tài xế huỷ chuyến$/;
const millis = v => v == null ? NaN : new Date(v).getTime();
const close = (a,b) => Math.abs(millis(a)-millis(b)) <= 2000;

// Only classify explicit causes; a penalty alone does not identify the cancelling party.
export function countDriverCancellations(driverIds, logs, archives = [], collect) {
  const counts = new Map(driverIds.map(id=>[id,{driverCancelledTripCount:0,customerCancelledTripCount:0}]));
  const seenAssignments = new Set();
  const seenEvents = new Map();
  const add = (entry) => {
    const {tripId,driverId,kind,assignmentId,acceptedAt,createdAt}=entry;
    if(!counts.has(driverId) || !kinds.has(kind))return;
    const group=JSON.stringify([tripId,driverId,kind]);
    const assignment=assignmentId || acceptedAt;
    const key=assignment ? JSON.stringify([group,assignment]) : null;
    if(key && seenAssignments.has(key))return;
    const prior=seenEvents.get(group)||[];
    // Audit + legacy system archive of the same cancellation must count only once.
    if(prior.some(event=>close(event.createdAt,createdAt) && (!event.assignment || !assignment || event.assignment===assignment)))return;
    if(key)seenAssignments.add(key);
    prior.push({createdAt,assignment});seenEvents.set(group,prior);
    collect?.(entry);
    const value=counts.get(driverId);
    value[kind==="DRIVER_CANCELLED"?"driverCancelledTripCount":"customerCancelledTripCount"]++;
  };
  // Process immutable structured evidence first.
  for(const log of logs) {
    const e=log.eventData;
    if(e?.version===1 && kinds.has(e.kind) && assignedStatuses.has(log.fromStatus) &&
      (log.toStatus==="CANCELLED" || (e.kind==="DRIVER_CANCELLED"&&log.toStatus==="PENDING"))) {
      add({tripId:log.tripId,driverId:e.driverId,kind:e.kind,reason:e.reason || log.note,assignmentId:e.assignmentId,acceptedAt:e.acceptedAt,createdAt:log.createdAt});
    }
  }
  // Older explicit Admin origin tags are safe only for the final cancelled assignment,
  // when that original driver is still retained and the cancellation timestamp matches.
  for(const log of logs) {
    if(log.eventData || !["ADMIN","STAFF"].includes(log.actorRole) || !assignedStatuses.has(log.fromStatus) || log.toStatus!=="CANCELLED")continue;
    const match=/^\[(CUSTOMER|DRIVER)(?::PENALTY_AND_CANCEL)?\] /.exec(log.note||"");
    const trip=log.trip;
    if(!match || trip?.status!=="CANCELLED" || !trip.driverId || !close(trip.cancelledAt,log.createdAt))continue;
    if(trip.acceptedAt && millis(trip.acceptedAt)>millis(log.createdAt))continue;
    add({tripId:log.tripId,driverId:trip.driverId,kind:match[1]==="CUSTOMER"?"CUSTOMER_CANCELLED":"DRIVER_CANCELLED",
      reason:log.note.slice(match[0].length),assignmentId:trip.walletHoldId,acceptedAt:trip.acceptedAt,createdAt:log.createdAt});
  }
  // The exact system-generated driver self-cancel archive predates structured events.
  // Do not infer a cause from arbitrary free-text notes, customer messages or penalties.
  for(const archive of archives) {
    const driverId=archivePattern.exec(archive.text||"")?.[1];
    if(driverId)add({tripId:archive.tripId,driverId,kind:"DRIVER_CANCELLED",createdAt:archive.createdAt});
  }
  return counts;
}

export async function getDriverCancellationStats(db, driverIds, collect) {
  const ids=[...new Set(driverIds.filter(Boolean))];
  if(!ids.length)return new Map();
  // Two bounded-shape queries for the whole filtered driver set, before pagination.
  // The JSON audit snapshot remains authoritative even if Trip.driverId later changes.
  const [logs,archives]=await Promise.all([
    db.adminTripActionLog.findMany({
      where:{
        ...(collect ? {AND:[{OR:[
          {eventData:{path:["driverId"],equals:ids[0]}},
          {trip:{is:{driverId:ids[0]}}}
        ]}]} : {}),
        fromStatus:{in:[...assignedStatuses]},toStatus:{in:["CANCELLED","PENDING"]},OR:[
        {eventData:{path:["kind"],equals:"DRIVER_CANCELLED"}},
        {eventData:{path:["kind"],equals:"CUSTOMER_CANCELLED"}},
        ...["[CUSTOMER] ","[CUSTOMER:PENALTY_AND_CANCEL] ","[DRIVER] ","[DRIVER:PENALTY_AND_CANCEL] "].map(prefix=>({
          actorRole:{in:["ADMIN","STAFF"]},toStatus:"CANCELLED",note:{startsWith:prefix},trip:{is:{driverId:{in:ids},status:"CANCELLED"}}
        })),
      ]},
      select:{tripId:true,fromStatus:true,toStatus:true,actorRole:true,note:true,eventData:true,createdAt:true,
        trip:{select:{driverId:true,status:true,cancelledAt:true,acceptedAt:true,walletHoldId:true}}},
    }),
    db.tripChatMessage.findMany({
      where:{senderId:"system-assignment",senderRole:"SYSTEM",audience:"ADMIN",kind:"TEXT",
        text:{startsWith:collect ? "Kết thúc lượt tài xế "+ids[0]+"." : "Kết thúc lượt tài xế ",endsWith:". Hội thoại phía trên được lưu riêng cho Admin. Lý do: Tài xế huỷ chuyến"}},
      select:{tripId:true,text:true,createdAt:true},
    }),
  ]);
  return countDriverCancellations(ids,logs,archives,collect);
}
