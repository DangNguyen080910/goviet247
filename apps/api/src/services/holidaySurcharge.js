// Date-only strings deliberately avoid converting an admin calendar date to UTC.
export function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateHolidayConfig(config) {
  const percent = Number(config.holidaySurchargePercent ?? 0);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100 || Math.abs(percent * 100 - Math.round(percent * 100)) > 0.000001) {
    return "Phụ thu lễ, Tết phải từ 0 đến 100%, tối đa 2 chữ số thập phân.";
  }
  const start = config.holidayStartDate;
  const end = config.holidayEndDate;
  if ((start != null && !isCalendarDate(start)) || (end != null && !isCalendarDate(end))) return "Ngày áp dụng phụ thu lễ, Tết không hợp lệ.";
  if ((start && !end) || (!start && end) || (percent > 0 && (!start || !end))) return "Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc phụ thu lễ, Tết.";
  if (start && end && start > end) return "Ngày kết thúc phải từ ngày bắt đầu trở đi.";
  for (const [field, max] of [["holidayName", 100], ["holidayNote", 500]]) {
    if (config[field] != null && (typeof config[field] !== "string" || config[field].length > max)) return `Nội dung lễ, Tết không hợp lệ (giới hạn ${max} ký tự).`;
  }
  return "";
}

export function getHolidayPeriods(config) {
  if (Array.isArray(config.holidayPeriods)) return config.holidayPeriods;
  return config.holidayStartDate && config.holidayEndDate ? [{ ...config, id: "legacy", enabled: true }] : [];
}

export function validateHolidayPeriods(periods) {
  if (!Array.isArray(periods) || periods.length > 100) return "Danh sách phụ thu không hợp lệ (tối đa 100 đợt cho mỗi loại xe).";
  const ids = new Set();
  for (const item of periods) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id || item.id.length > 100 || ids.has(item.id) || typeof item.enabled !== "boolean") return "Đợt phụ thu không hợp lệ.";
    ids.add(item.id);
    if (item.holidaySurchargePercent === null || item.holidaySurchargePercent === "" || !["number", "string"].includes(typeof item.holidaySurchargePercent)) return "Phần trăm phụ thu không hợp lệ.";
    const error = validateHolidayConfig(item);
    if (error) return error;
    if (!item.holidayStartDate || !item.holidayEndDate) return "Vui lòng chọn đủ ngày bắt đầu và kết thúc.";
  }
  const active = periods.filter(p => p.enabled && Number(p.holidaySurchargePercent) > 0).sort((a,b) => a.holidayStartDate.localeCompare(b.holidayStartDate));
  for (let i = 1; i < active.length; i++) {
    if (active[i].holidayStartDate <= active[i-1].holidayEndDate) return "Các đợt phụ thu đang bật của cùng loại xe không được trùng ngày.";
  }
  return "";
}

const calendarVN = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
});
function dateVN(date) {
  const parts = Object.fromEntries(calendarVN.formatToParts(date).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const displayDate = date => date.split("-").reverse().join("/");

export function calculateHolidaySurcharge(config, pickup, basePrice) {
  if (!Number.isFinite(pickup?.getTime())) return null;
  const periods = getHolidayPeriods(config);
  if (validateHolidayPeriods(periods)) return null;
  const day = dateVN(pickup);
  const selected = periods.find(p => p.enabled && Number(p.holidaySurchargePercent) > 0 && day >= p.holidayStartDate && day <= p.holidayEndDate);
  if (!selected) return null;
  return calculatePeriodSurcharge(selected, pickup, basePrice);
}

function calculatePeriodSurcharge(config, pickup, basePrice) {
  const percent = Number(config.holidaySurchargePercent ?? 0);
  if (validateHolidayConfig(config) || percent <= 0 || !Number.isFinite(pickup?.getTime()) || !Number.isFinite(basePrice) || basePrice < 0) return null;
  const day = dateVN(pickup);
  if (day < config.holidayStartDate || day > config.holidayEndDate) return null;
  const name = (config.holidayName || "").trim();
  const note = (config.holidayNote || "").trim();
  const description = `Áp dụng cho chuyến khởi hành từ ${displayDate(config.holidayStartDate)} đến hết ${displayDate(config.holidayEndDate)}${name ? ` nhân dịp ${name}` : ""}.${note ? ` ${note}` : ""}`;
  return {
    percent, amount: Math.round(basePrice * percent / 100), basePrice,
    startDate: config.holidayStartDate, endDate: config.holidayEndDate,
    name, note, description,
  };
}

// Divide a fixed fee by elapsed time, never by the number of calendar dates.
// Cumulative rounding leaves the full amount allocated exactly once.
function allocateHours(intervals, fee, add) {
  const total = intervals.reduce((sum,[a,b]) => sum + b-a, 0);
  let elapsed = 0, assigned = 0;
  for (const [a,b] of intervals) {
    for (let from=a; from<b;) {
      const day = dateVN(new Date(from));
      const end = Math.min(b, Date.parse(day+"T00:00:00+07:00")+86400000);
      elapsed += end-from;
      const next = Math.round(fee * (elapsed/total));
      add(day,next-assigned);
      assigned = next;
      from = end;
    }
  }
}

function charterComponents(service, add) {
  if (!service.fee || !service.sessions.length) return;
  if (service.version !== 5) {
    for (const session of service.sessions) add(session.date,session.fee);
    return;
  }
  // Mirror charterTripFee: cycles start at arrival, with one capped remainder.
  const end = Date.parse(service.sessions.at(-1).end);
  let remaining = service.fee;
  for (let start=Date.parse(service.sessions[0].start); start<end; start+=86400000) {
    const until=Math.min(end,start+86400000);
    const fee=until===end ? remaining : service.dailyFee;
    allocateHours([[start,until]],fee,add);
    remaining-=fee;
  }
}

export function roundTripHoliday(config, {pickup,returnStart,fare,service,overnightFee,nightStarts,waitCost,waitIntervals}) {
  const periods = getHolidayPeriods(config);
  if (!periods.length || validateHolidayPeriods(periods)) return null;
  const groups = new Map();
  function add(day,label,base) {
    if (!(base>0)) return;
    const p = periods.find(p=>p.enabled && Number(p.holidaySurchargePercent)>0 &&
      day>=p.holidayStartDate && day<=p.holidayEndDate);
    if (!p) return;
    if (!groups.has(p.id)) groups.set(p.id,{
      name:(p.holidayName||"").trim(),note:(p.holidayNote||"").trim(),
      percent:Number(p.holidaySurchargePercent),startDate:p.holidayStartDate,endDate:p.holidayEndDate,
      basePrice:0,parts:{},firstDay:day,lastDay:day,
    });
    const g=groups.get(p.id);
    if(day<g.firstDay)g.firstDay=day;
    if(day>g.lastDay)g.lastDay=day;
    g.parts[label]=(g.parts[label]||0)+base;
    g.basePrice+=base;
  }

  // Keep the original tiered round-trip fare. Split only the transport component.
  const nights=Math.min(fare,nightStarts.length*overnightFee);
  const waiting=Math.min(fare-nights,Math.max(0,waitCost));
  const travel=fare-nights-waiting;
  const outbound=Math.round(travel/2);
  add(dateVN(pickup),"Chiều đi",outbound);
  add(dateVN(returnStart),"Chiều về",travel-outbound);
  charterComponents(service,(day,base)=>add(day,"Bao xe",base));
  for (const start of nightStarts) add(dateVN(new Date(start)),"Ăn nghỉ",overnightFee);
  if (waiting) allocateHours(waitIntervals,waiting,(day,base)=>add(day,"Chờ",base));

  const breakdown=[...groups.values()].sort((a,b)=>a.startDate.localeCompare(b.startDate));
  let amount=0,basePrice=0;
  for(const g of breakdown) {
    g.amount=Math.round(g.basePrice*Math.round(g.percent*100)/10000);
    amount+=g.amount;
    basePrice+=g.basePrice;
  }
  if (!amount) return null;
  const single=breakdown.length===1;
  // Older clients have only one numeric field. Label blended rates explicitly.
  const percent=single ? breakdown[0].percent : Math.max(0.01,Math.round(amount/basePrice*10000)/100);
  const details=breakdown.map(g=>{
    const date=displayDate(g.firstDay)+(g.lastDay!==g.firstDay?" – "+displayDate(g.lastDay):"");
    return [g.name,date,g.percent+"%: "+g.amount.toLocaleString("vi-VN")+" đ",Object.keys(g.parts).join(", ")].filter(Boolean).join(" · ");
  });
  const notes=[...new Set(breakdown.map(g=>g.note).filter(Boolean))];
  const description=[...(!single?["Tỷ lệ trên là mức bình quân phần dịch vụ chịu phụ thu."]:[]),...details,...notes].join("\n");
  return {percent,amount,basePrice,breakdown,details,notes,description,
    startDate:breakdown[0].startDate,endDate:breakdown.at(-1).endDate,
    name:single?breakdown[0].name:"Nhiều đợt",note:notes.join("\n")};
}
