import type { DriverContractResponse } from "./driverProfileApi";
let cached: {generation:number; agreement:DriverContractResponse} | null = null;
export function cacheLoginAgreement(generation:number, agreement:DriverContractResponse) { cached = {generation,agreement}; }
export function takeLoginAgreement(generation:number) {
  const value = cached; cached = null;
  return value?.generation === generation ? value.agreement : null;
}
