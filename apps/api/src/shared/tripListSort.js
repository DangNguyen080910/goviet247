// Public sort keys are allowlisted; always use a deterministic ID tie-break.
export const TRIP_SORT_OPTIONS = [
  ["created:desc", "Mới nhất trước"], ["created:asc", "Cũ nhất trước"],
  ["pickupTime:asc", "Giờ đón sớm nhất"], ["pickupTime:desc", "Giờ đón muộn nhất"],
  ["price:desc", "Giá cao đến thấp"], ["price:asc", "Giá thấp đến cao"],
  ["distance:desc", "Quãng đường dài nhất"], ["distance:asc", "Quãng đường ngắn nhất"],
  ["updated:desc", "Cập nhật gần nhất"],
];
export const DEFAULT_TRIP_SORT = "created:desc";
const fields = {created:"createdAt", pickupTime:"pickupTime", price:"totalPrice", distance:"distanceKm", updated:"updatedAt", accepted:"acceptedAt", verified:"verifiedAt", cancelled:"cancelledAt", receive:"driverReceiveSnapshot"};
export function parseTripSort(value) {
  const [column,direction] = String(value || DEFAULT_TRIP_SORT).split(":");
  return Object.hasOwn(fields,column) && ["asc","desc"].includes(direction) ? {column,direction} : {column:"created",direction:"desc"};
}
export function tripListOrder(query, {cancelHistory=false, allowed = Object.keys(fields)} = {}) {
  const {column,direction}=parseTripSort(query?.sort);
  const key=allowed.includes(column)?column:"created";
  if(cancelHistory && key==="cancelled") return [{createdAt:direction},{id:"desc"}];
  const field=fields[key];
  const orderValue=["accepted","verified","cancelled","receive"].includes(key)?{sort:direction,nulls:"last"}:direction;
  const order = cancelHistory ? {trip:{[field]:orderValue}} : {[field]:orderValue};
  return [order,{id:"desc"}];
}
export function sortTripList(rows, value=DEFAULT_TRIP_SORT) {
  const {column,direction}=parseTripSort(value);
  const field=fields[column];
  const get = row => {
    const raw = column==="created" ? row.tripCreatedAt ?? row.createdAt : column==="receive" ? row.driverReceive ?? row.driverReceiveSnapshot : row[field];
    if(raw==null || raw==="")return null;
    const n=["price","distance","receive"].includes(column)?Number(raw):new Date(raw).getTime();
    return Number.isFinite(n)?n:null;
  };
  return [...rows].sort((a,b)=>{
    const x=get(a),y=get(b);
    if(x==null && y!=null)return 1;
    if(y==null && x!=null)return -1;
    if(x!=null && y!=null && x!==y)return direction==="asc"?x-y:y-x;
    return String(b.id).localeCompare(String(a.id));
  });
}
