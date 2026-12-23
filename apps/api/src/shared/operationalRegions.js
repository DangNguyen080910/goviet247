// Separate service areas from the 34-province geographic catalogue.
// Manual geographic filters and driver registration continue to use AUDIENCE_REGIONS.
import { AUDIENCE_REGIONS, driverAudienceRegion } from './audienceFilters.js';

export const OPERATIONAL_REGION_SCHEME = 'OPERATIONAL_V1';
const connectedCodes = ['56', '68']; // Khánh Hòa, Lâm Đồng (post-merger)
export const OPERATIONAL_REGIONS = AUDIENCE_REGIONS.flatMap(region =>
  region.value === 'CENTRAL' ? [
    { ...region, label: 'Miền Trung (trừ Lâm Đồng, Khánh Hòa)', provinceCodes: region.provinceCodes.filter(code => !connectedCodes.includes(code)) },
    { value: 'SOUTH_LINK', label: 'Nam Trung Bộ kết nối miền Nam', provinceCodes: connectedCodes },
  ] : [region]
);
export const OPERATIONAL_REGION_KEYS = OPERATIONAL_REGIONS.filter(region => region.provinceCodes.length).map(region => region.value);

export function operationalRegionForProvince(code) {
  return OPERATIONAL_REGIONS.find(region => region.provinceCodes.includes(code))?.value || null;
}
export function driverOperationalRegion(driver) {
  if (driverAudienceRegion(driver) === 'UNCONFIRMED') return 'UNCONFIRMED';
  return operationalRegionForProvince(driver.operatingProvinceCode) || 'UNCONFIRMED';
}
export function operationalAudienceLabel(regions) {
  if (OPERATIONAL_REGION_KEYS.every(key => regions.includes(key))) return 'Toàn quốc';
  return OPERATIONAL_REGIONS.filter(region => regions.includes(region.value)).map(region => region.label).join(' · ');
}
