import {canVehicleServeTrip} from './tripVehiclePolicy.js';
import {audienceCarType} from './tripAudiencePolicy.js';
import {AUDIENCE_REGIONS,driverAudienceRegion} from '../shared/audienceFilters.js';
import {OPERATIONAL_REGION_SCHEME, OPERATIONAL_REGION_KEYS, operationalRegionForProvince, driverOperationalRegion} from '../shared/operationalRegions.js';

export const AUTO_APPROVAL_FIELDS = ['autoApproveNewTrips', 'autoApproveRequeuedTrips'];
export const autoApprovalField = source => source === 'NEW' ? AUTO_APPROVAL_FIELDS[0] : source === 'REQUEUE' ? AUTO_APPROVAL_FIELDS[1] : null;
const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim();
export const approvalRegion = provinceCode => AUDIENCE_REGIONS.find(region => region.provinceCodes.includes(provinceCode)) || null;

// Match complete categories first so "Trường tiểu học" alone is not a name.
const landmark = /\b(?:truong(?: mam non| mau giao| tieu hoc| trung hoc co so| trung hoc pho thong| dai hoc| cao dang| thcs| thpt)?|thcs|thpt|mam non|tieu hoc|dai hoc|cao dang|benh vien|phong kham|tram y te|nha thuoc|khach san|nha nghi|resort|homestay|hotel|san bay|ben xe|ben tau|ben pha|nha ga|chua|nha tho|dinh|mieu|cong ty|nha may|xi nghiep|khu cong nghiep|kcn|cho|sieu thi|trung tam thuong mai|tttm|(?:tiem |cua hang )?tap hoa|cua hang|cay xang|tram xang|tram dung chan|tram thu phi|ngan hang|buu dien|uy ban nhan dan|uy ban|ubnd|toa nha|chung cu|nha hang|quan an|quan nuoc|quan ca phe|quan cafe|ca phe|cafe|coffee|cong vien|khu du lich|cau|nga ba|nga tu|vong xoay)\b/;
const poiTypes = new Set(['poi','point_of_interest','establishment','store','school','lodging','hotel','cafe','restaurant','supermarket','convenience_store','hospital','bank','pharmacy','shopping_mall','gas_station']);
const hasName = value => /[a-z0-9]/.test(value) && !/^(?:gan day|khong ten|gan nhat|tnhh|co phan)$/.test(value);

// This screens specificity, not whether a house actually exists. Only canonical
// addresses returned by the server's map resolver can reach this policy.
export function addressSpecificity(address, evidence) {
  if (!evidence || normalize(evidence.address) !== normalize(address) || !approvalRegion(evidence.provinceCode) ||
      evidence.lat == null || evidence.lng == null || !Number.isFinite(Number(evidence.lat)) || !Number.isFinite(Number(evidence.lng)) ||
      Math.abs(Number(evidence.lat)) > 90 || Math.abs(Number(evidence.lng)) > 180) return {ok:false,reason:'Chưa xác minh được địa điểm và tỉnh/thành trên bản đồ.'};
  const [first,...parts] = normalize(address).split(/\s*,\s*/);
  const review = reason => ({ok:false,reason});
  if (/^(?:phuong|xa|thi tran|p\.|x\.)(?:\s|$)/.test(first))
    return review('Chỉ có tên phường/xã/thị trấn, cần địa điểm cụ thể hơn.');
  const rawFirst = String(address).normalize('NFC').trim().split(',')[0];
  const shop = /^quán\s/i.test(rawFirst) || /^quan (?:an|nuoc|ca phe|cafe)\b/i.test(rawFirst);
  if (!shop && /^(?:tinh|thanh pho|tp\.?|quan|huyen|thi xa|viet nam)(?:\s|$|\.)/.test(first))
    return review('Chỉ có tên khu vực hành chính, cần địa điểm cụ thể hơn.');
  if (/^(?:duong|quoc lo|tinh lo|cao toc|d\.)(?:\s|$)|^(?:ql|dt)\s*\d|^\d+\s+thang\s+\d+\b/.test(first))
    return review('Chỉ có tên đường, cần số nhà hoặc địa điểm cụ thể.');
  if (/^(?:so\s+)?\d+[a-z]?(?:[/.\-]\d+[a-z]?)*\s+[a-z]/.test(first)) return {ok:true,kind:'NUMBERED_ADDRESS'};
  if (/^(?:hem|ngo)\b/.test(first)) {
    return /^(?:hem|ngo)\s+\d+[a-z]?(?:\/\d+[a-z]?)*\s+(?:duong\s+)?[a-z0-9]/.test(first) && !/\sduong$/.test(first)
      ? {ok:true,kind:'NUMBERED_ALLEY'} : review('Hẻm/ngõ cần có số và tên đường.');
  }
  const area = first.match(/^(ap|thon|ban|buon|lang|xom|soc|khu pho|kp\.?|khom|to dan pho|tdp|khu dan cu|kdc|khu tai dinh cu)(?:\s+|$)(.*)$/);
  if (area) {
    const rural = /^(ap|thon|ban|buon|lang|xom|soc)$/.test(area[1]);
    const parent = rural ? /^xa\s+\w/ : /^(?:xa|phuong|thi tran|p\.|x\.)\s+\w/;
    if (!hasName(area[2])) return review('Thiếu tên hoặc số của ấp, thôn hoặc khu dân cư.');
    if (!parts.some(part=>parent.test(part))) return review(rural ? 'Ấp/thôn cần kèm tên xã.' : 'Khu vực nhỏ cần kèm tên phường, xã hoặc thị trấn.');
    return {ok:true,kind:rural?'RURAL_LOCALITY':'LOCALITY'};
  }
  const name = normalize(evidence.name).split(',')[0].trim();
  const types = Array.isArray(evidence.placeTypes) ? evidence.placeTypes.map(t=>normalize(t).replace(/ /g,'_')) : [];
  if (types.some(t=>['route','street','road','locality','administrative_area_level_1','administrative_area_level_2'].includes(t)))
    return review('Bản đồ chỉ xác định được tuyến đường hoặc khu vực, cần địa điểm cụ thể.');
  const typed = types.some(t=>poiTypes.has(t));
  if (!typed && /^(?:truong chinh|truong son|truong sa|truong dinh|truong cong dinh|truong quoc dung|truong han sieu)$/.test(first))
    return review('Tên có thể là tên đường, cần xác nhận địa điểm cụ thể.');
  const keyword = first.match(landmark);
  if (keyword && !hasName(first.replace(landmark,'').trim()))
    return review('Chỉ có loại địa điểm, chưa có tên riêng.');
  const namedBusiness = name === first && hasName(first) && first !== 'quan' &&
    (typed || /^winmart(?:\+|\s|$)/.test(first));
  if (name && (keyword || namedBusiness))
    return {ok:true,kind:'NAMED_PLACE'};
  return review('Chưa xác định được số nhà, địa điểm có tên riêng hoặc khu vực nhỏ trên bản đồ.');
}

export function assessAutoApproval(trip, evidence, now = new Date()) {
  if (!Number.isFinite(new Date(trip.pickupTime).getTime()) || new Date(trip.pickupTime) <= now) return {ok:false,reason:'Giờ đón đã tới hoặc không hợp lệ; cần điều hành kiểm tra.'};
  const stops = trip.stops?.length ? trip.stops : [trip.dropoffAddress];
  const hasExtraPickups = stops.some(stop => Number(stop?.seq) < 0);
  let pickupNumber = 1;
  let destinationNumber = 0;
  const points = [
    { address: trip.pickupAddress, label: hasExtraPickups ? 'Điểm đón 1' : 'Điểm đón' },
    ...stops.map(stop => ({
      address: typeof stop === 'string' ? stop : stop?.address,
      label: Number(stop?.seq) < 0 ? `Điểm đón ${++pickupNumber}` : `Điểm đến ${++destinationNumber}`,
    })),
  ];
  if (!Array.isArray(evidence) || evidence.length !== points.length) return {ok:false,reason:'Chưa xác minh đầy đủ điểm đón và các điểm đến.'};
  for (const [index, point] of points.entries()) {
    const result = addressSpecificity(point.address, evidence[index]);
    if (!result.ok) return {ok:false,reason:`${point.label}: ${result.reason}`};
  }
  const region = operationalRegionForProvince(evidence[0].provinceCode);
  const routeRegions = [...new Set(evidence.map(point => operationalRegionForProvince(point.provinceCode)))];
  return {ok:true,region,routeRegions,provinceCode:evidence[0].provinceCode};
}

export const AUTO_DISPATCH_MODES=['LOCAL','ALL','EXPAND','CUSTOM'];
const LEGACY_DISPATCH_REGIONS=['NORTH','CENTRAL','SOUTH'];
export const AUTO_DISPATCH_REGIONS=OPERATIONAL_REGION_KEYS;
export const DEFAULT_AUTO_DISPATCH={mode:'LOCAL',expandAfterMinutes:10,regions:AUTO_DISPATCH_REGIONS,regionScheme:OPERATIONAL_REGION_SCHEME,seatMode:'MINIMUM',filterFuel:true,fallbackAll:false,includeUnconfirmed:false};
export function validateAutoDispatch(value) {
  if(!value || typeof value!=='object' || Array.isArray(value) ||
    Object.keys(value).some(key=>!(key in DEFAULT_AUTO_DISPATCH)) ||
    !AUTO_DISPATCH_MODES.includes(value.mode) ||
    !Number.isInteger(value.expandAfterMinutes) || value.expandAfterMinutes<1 || value.expandAfterMinutes>120 ||
    !Array.isArray(value.regions) || !value.regions.length || value.regions.length>AUTO_DISPATCH_REGIONS.length ||
    (value.regionScheme !== undefined && value.regionScheme !== OPERATIONAL_REGION_SCHEME) ||
    value.regions.some(region=>!(value.regionScheme === OPERATIONAL_REGION_SCHEME ? AUTO_DISPATCH_REGIONS : LEGACY_DISPATCH_REGIONS).includes(region)) ||
    !['MINIMUM','EXACT'].includes(value.seatMode) || value.filterFuel!==true ||
    typeof value.fallbackAll!=='boolean' || typeof value.includeUnconfirmed!=='boolean') throw new Error('Cấu hình phạm vi tự duyệt không hợp lệ. Nhiên liệu phải theo yêu cầu khách.');
  // Legacy CENTRAL meant all of geographic Central, including the two linked provinces.
  const selected = new Set(value.regions);
  if (value.regionScheme === undefined && selected.has('CENTRAL')) selected.add('SOUTH_LINK');
  return {...value,regionScheme:OPERATIONAL_REGION_SCHEME,regions:AUTO_DISPATCH_REGIONS.filter(region=>selected.has(region))};
}
export function autoDispatchConfig(config) {
  if(config?.autoApprovalDispatchConfig==null)return {...DEFAULT_AUTO_DISPATCH};
  return validateAutoDispatch(config.autoApprovalDispatchConfig);
}
export function dispatchRegions(config,pickupRegion,nationwide=false,routeRegions=[pickupRegion]) {
  const operational=config.regionScheme===OPERATIONAL_REGION_SCHEME;
  const all=operational?AUTO_DISPATCH_REGIONS:LEGACY_DISPATCH_REGIONS;
  if(nationwide || config.mode==='ALL')return [...all,...(config.includeUnconfirmed?['UNCONFIRMED']:[])];
  if(config.mode==='CUSTOM')return [...config.regions,...(config.includeUnconfirmed?['UNCONFIRMED']:[])];
  // Only a booked route connecting South and the linked provinces expands the initial pool.
  if(operational && ['SOUTH','SOUTH_LINK'].includes(pickupRegion) && routeRegions.includes('SOUTH') && routeRegions.includes('SOUTH_LINK')) return ['SOUTH_LINK','SOUTH'];
  return [pickupRegion];
}
export function eligibleDispatchIds(trip,profiles,config,regions) {
  return [...new Set(profiles.filter(driver=>!trip.hiddenDriverIds?.includes(driver.userId) && regions.includes(config.regionScheme===OPERATIONAL_REGION_SCHEME?driverOperationalRegion(driver):driverAudienceRegion(driver)) &&
    canVehicleServeTrip(trip,driver) && (config.seatMode!=='EXACT' || audienceCarType(driver.vehicleType)===trip.carType)).map(driver=>driver.userId))];
}
