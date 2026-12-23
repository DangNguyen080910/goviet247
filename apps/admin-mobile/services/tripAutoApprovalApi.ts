import {adminRequest} from './adminRequest';
export type DispatchConfig={mode:"LOCAL"|"ALL"|"EXPAND"|"CUSTOM";expandAfterMinutes:number;regions:string[];regionScheme?:"OPERATIONAL_V1";seatMode:"MINIMUM"|"EXACT";filterFuel:true;fallbackAll:boolean;includeUnconfirmed:boolean};
export type AutoApprovalConfig = {autoApproveNewTrips:boolean;autoApproveRequeuedTrips:boolean;updatedAt:string;dispatchConfig:DispatchConfig};
export type AutoApprovalField = 'autoApproveNewTrips' | 'autoApproveRequeuedTrips';
const endpoint='/api/admin/trip-config/auto-approval';
export async function getAutoApprovalConfig():Promise<AutoApprovalConfig> {
  const data=await adminRequest(endpoint);return data.item;
}
export async function setAutoApprovalConfig(field:AutoApprovalField|"dispatchConfig",value:boolean|DispatchConfig,expectedUpdatedAt:string):Promise<AutoApprovalConfig> {
  const data=await adminRequest(endpoint,{method:'PATCH',body:JSON.stringify({[field]:value,expectedUpdatedAt})});return data.item;
}
