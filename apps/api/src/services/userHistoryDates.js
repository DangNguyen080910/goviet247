export function userHistoryDates(query,field="pickupTime"){
 const parse=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Object.assign(new Error("Ngày không hợp lệ."),{status:400});
  const d=new Date(value+"T00:00:00+07:00");
  if(!Number.isFinite(+d)||new Date(+d+25200000).toISOString().slice(0,10)!==value)throw Object.assign(new Error("Ngày không hợp lệ."),{status:400});
  return d;
 };
 const from=query.dateFrom?parse(query.dateFrom):null,to=query.dateTo?new Date(+parse(query.dateTo)+86400000):null;
 if(from&&to&&from>=to)throw Object.assign(new Error("Khoảng ngày không hợp lệ."),{status:400});
 return from||to?{[field]:{...(from?{gte:from}:{}),...(to?{lt:to}:{})}}:{};
}
