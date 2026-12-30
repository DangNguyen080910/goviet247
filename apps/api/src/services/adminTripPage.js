// Opt-in pagination keeps existing Admin app contracts compatible.
const fail = () => Object.assign(new Error("Tham số phân trang không hợp lệ."), {status:400});
const scalarSort = {
  distance:"distanceKm", accepted:"acceptedAt", verified:"verifiedAt", id:"id", pickup:"pickupAddress", dropoff:"dropoffAddress", car:"carType", fuel:"fuelPreference",
  pickupTime:"pickupTime", returnTime:"returnTime", price:"totalPrice", cancelReason:"cancelReason",
  cancelledAt:"cancelledAt", rider:"riderName", created:"createdAt", updated:"updatedAt", route:"pickupAddress",
  waiting:"createdAt", alerts:"unassignedTripAlertCount", status:"status", kind:"verifiedNote",
};
function day(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw fail();
  const d = new Date(value+"T00:00:00+07:00");
  if (!Number.isFinite(+d) || new Date(+d+7*3600000).toISOString().slice(0,10)!==value) throw fail();
  return d;
}
export function adminTripPage(query, baseWhere, defaultOrder, legacyLimit) {
  if (query.page == null && query.pageSize == null) return {where:baseWhere, args:{orderBy:defaultOrder,...(legacyLimit ? {take:legacyLimit}: {})}, paged:false};
  const page=Number(query.page ?? 1), pageSize=Number(query.pageSize ?? 20);
  if (!Number.isSafeInteger(page) || page<1 || !Number.isInteger(pageSize) || pageSize<1 || pageSize>100 || !Number.isSafeInteger((page-1)*pageSize) || (page-1)*pageSize>2147483647) throw fail();
  const clauses=[baseWhere];
  if (query.q != null && typeof query.q!=="string") throw fail();
  const q=String(query.q||"").trim();
  if (q.length>150) throw fail();
  if(q){
    const contains={contains:q,mode:"insensitive"};
    const fields=["id","riderName","riderPhone","pickupAddress","dropoffAddress","cancelReason","partnerCompanyName","partnerBookerName","partnerBookerPhone","partnerManagerName","partnerManagerPhone"];
    const phones=[q];
    if(/^0\d{9}$/.test(q)) phones.push("+84"+q.slice(1));
    if(/^\+84\d{9}$/.test(q)) phones.push("0"+q.slice(3));
    const phoneOr=phones.map(v=>({e164:{contains:v,mode:"insensitive"}}));
    clauses.push({OR:[...fields.map(f=>({[f]:contains})), ...phones.map(v=>({riderPhone:{contains:v,mode:"insensitive"}})),
      {stops:{some:{address:contains}}},{rider:{is:{OR:[{displayName:contains},{riderProfile:{is:{fullName:contains}}},{phones:{some:{OR:phoneOr}}}]}}},
      {driver:{is:{OR:[{displayName:contains},{driverProfile:{is:{fullName:contains}}},{phones:{some:{OR:phoneOr}}}]}}}]});
  }
  if(query.dateFrom || query.dateTo){
    const from=query.dateFrom?day(query.dateFrom):null, to=query.dateTo?new Date(+day(query.dateTo)+86400000):null;
    if(from&&to&&from>=to)throw fail();
    clauses.push({pickupTime:{...(from?{gte:from}:{}),...(to?{lt:to}:{})}});
  }
  const column=String(query.sortBy||""), direction=query.sortDirection==="desc"?"desc":"asc";
  let order=defaultOrder;
  if(column==="status") order=[{status:direction},{partnerDriverFinishedAt:direction}];
  else if(column==="driver") order={driver:{driverProfile:{fullName:direction}}};
  else if(column==="creator") order={rider:{displayName:direction}};
  else if(Object.hasOwn(scalarSort,column)) order={[scalarSort[column]]:column==="waiting"?(direction==="asc"?"desc":"asc"):direction};
  const orderBy=[...(Array.isArray(order)?order:[order]),...(Object.hasOwn(order,"id")?[]:[{id:column?direction:Object.values(defaultOrder)[0]}])];
  return {where:{AND:clauses},args:{orderBy,skip:(page-1)*pageSize,take:pageSize},paged:true,page,pageSize};
}
export async function adminTripPageMeta(db, p) {
  if(!p.paged)return {};
  const total=await db.trip.count({where:p.where});
  return {meta:{page:p.page,pageSize:p.pageSize,total,totalPages:Math.max(1,Math.ceil(total/p.pageSize)),hasMore:p.page*p.pageSize<total}};
}
