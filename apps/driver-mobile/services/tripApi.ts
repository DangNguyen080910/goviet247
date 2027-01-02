import { driverServerClock } from "./serverClock";
import {fetchWithTimeout} from "../../mobile-chat/fetchWithTimeout.js";
import { readTripPages } from "../../api/src/shared/tripPages.js";
// Path: goviet247/apps/driver-mobile/services/tripApi.ts
import { API_BASE_URL } from "../constants/api";
import { getDriverToken } from "./storage";

export type DriverTripDirection = "ONE_WAY" | "ROUND_TRIP";
export type DriverCarType = "CAR_5" | "CAR_7" | "CAR_16";
export type DriverFuelPreference = "ANY" | "ELECTRIC" | "GASOLINE";
export type DriverTripStatus =
  | "PENDING"
  | "ACCEPTED"
  | "CONTACTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type DriverTripScope = "active" | "history";

export type DriverSupportConfig = {
  supportPhoneDriver?: string | null;
  supportEmailDriver?: string | null;
  timezone?: string | null;

  driverTopupBankName?: string | null;
  driverTopupAccountNumber?: string | null;
  driverTopupAccountHolderName?: string | null;
  driverTopupTransferPrefix?: string | null;
  driverTopupQrImageUrl?: string | null;
  driverTopupNote?: string | null;
};

export type DriverTripStop = {
  id: string;
  seq: number;
  address: string;
  addressMasked?: string;
};

export type AvailableTripItem = {
  id: string;
  audienceLabel?: string;
  isPartnerTrip?: boolean;
  partnerCompanyName?: string | null;
  partnerGreeting?: string | null;
  pickupAddress: string;
  pickupAddressMasked?: string;
  dropoffAddress: string;
  dropoffAddressMasked?: string;
  stops?: DriverTripStop[];
  distanceKm: number;
  pickupTime: string;
  returnTime?: string | null;
  dispatcherNote?: string | null;
  dispatcherNoteOriginal?: string | null;
  destinationService?: any;
  holidaySurcharge?: any;
  totalPrice: number;
  carType: DriverCarType;
  fuelPreference: DriverFuelPreference;
  direction: DriverTripDirection;
  note?: string | null;
  riderName: string;
  riderPhone: string;
  riderNameMasked?: string;
  riderPhoneMasked?: string;
  status: DriverTripStatus;
  commissionPercent: number;
  commissionAmount: number;
  driverReceive: number;
  driverAcceptOpenAt?: string | null;
  createdAt: string;
  updatedAt: string;
  requiredWalletAmount?: number;
};

export type MyTripItem = {
  id: string;
  awaitingPartnerCompletion?: boolean;
  isPartnerTrip?: boolean;
  partnerCompanyName?: string | null;
  partnerGreeting?: string | null;
  partnerDispatcherName?: string | null;
  pickupAddress: string;
  pickupAddressMasked?: string;
  dropoffAddress: string;
  dropoffAddressMasked?: string;
  stops?: DriverTripStop[];
  distanceKm: number;
  pickupTime: string;
  returnTime?: string | null;
  dispatcherNote?: string | null;
  dispatcherNoteOriginal?: string | null;
  destinationService?: any;
  holidaySurcharge?: any;
  totalPrice: number;
  carType: DriverCarType;
  fuelPreference: DriverFuelPreference;
  direction: DriverTripDirection;
  note?: string | null;
  riderName: string;
  riderPhone: string;
  riderNameMasked?: string;
  riderPhoneMasked?: string;
  status: DriverTripStatus;
  commissionPercentSnapshot?: number | null;
  commissionAmountSnapshot?: number | null;
  driverVatAmountSnapshot?: number | null;
  driverPitAmountSnapshot?: number | null;
  driverTaxTotalSnapshot?: number | null;
  requiredWalletAmountSnapshot?: number | null;
  driverReceiveSnapshot?: number | null;
  acceptedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DriverCancelledTripItem = {
  id: string;
  tripId: string;
  penaltyAmount: number;
  status: string;
  cancelledAt?: string | null;
  createdAt?: string | null;
  approvedAt?: string | null;
  tripStatusSnapshot?: string | null;

  pickupAddress: string;
  dropoffAddress: string;
  pickupTime?: string | null;
  carType?: DriverCarType | null;
  direction?: DriverTripDirection | null;
  dispatcherNote?: string | null;
  dispatcherNoteOriginal?: string | null;
  destinationService?: any;
  holidaySurcharge?: any;
  totalPrice: number;
  cancelReason?: string | null;
  stops?: DriverTripStop[];
};

type ApiListSuccess<T> = {
  success: true;
  items: T[];
  message?: string;
};

type ApiTripSuccess<T> = {
  success: true;
  trip?: T;
  message?: string;
  wallet?: {
    balanceBefore: number;
    balanceAfter: number;
    requiredWalletAmount?: number;
    driverReceive: number;
  };
};

type ApiSystemConfigSuccess = {
  success: true;
  data?: DriverSupportConfig | null;
  message?: string;
};

type ApiError = {
  success?: false;
  message?: string;
  code?: string;
  data?: unknown;
};

async function buildAuthHeaders() {
  const token = await getDriverToken();

  if (!token) {
    throw new Error("Không tìm thấy token đăng nhập của tài xế.");
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonSafe(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getErrorMessage(payload: ApiError | null, fallback: string) {
  if (payload?.message && String(payload.message).trim()) {
    return String(payload.message);
  }

  return fallback;
}

export async function getAvailableTrips(): Promise<AvailableTripItem[]> {
  const headers = await buildAuthHeaders();
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),10000);
  try {
    return await readTripPages(async (cursor: string | null) => {
      const qs = new URLSearchParams({pageSize:"100",...(cursor ? {cursor} : {})});
      const requestStartedAt = driverServerClock.monotonicNow();
      const response = await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/available?${qs}`,{headers,cache:"no-store",signal:controller.signal});
      const payload = await parseJsonSafe(response);
      if (!response.ok) throw new Error(getErrorMessage(payload as ApiError,"Không thể tải danh sách chuyến."));
      if (payload?.success === true) driverServerClock.sync(payload, requestStartedAt);
      return payload;
    });
  } finally { clearTimeout(timeout); }
}

export async function acceptDriverTrip(tripId: string, expectedUpdatedAt?: string, swipe?: object) {
  const headers = await buildAuthHeaders();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let response: Response;
  let payload: ApiTripSuccess<MyTripItem> | ApiError | null;
  try {
    response = await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/accept`, {
      method: "POST", headers, body: JSON.stringify({ tripId, expectedUpdatedAt, swipe }), signal: controller.signal,
    });
    payload = await parseJsonSafe(response);
  } catch {
    throw Object.assign(new Error("Chưa xác nhận được kết quả nhận chuyến."), { code: "NETWORK_UNCONFIRMED" });
  } finally { clearTimeout(timeout); }

  if (!response.ok) {
    const error = new Error(
      getErrorMessage(payload as ApiError, "Không thể nhận chuyến.")
    ) as Error & {
      code?: string;
      data?: unknown;
    };

    error.code = (payload as ApiError)?.code;
    error.data = (payload as ApiError)?.data;
    (error as any).status = response.status;

    throw error;
  }

  if (!payload || payload.success !== true || payload.trip?.id !== tripId) {
    throw Object.assign(new Error("Chưa xác nhận được kết quả nhận chuyến."), { code: "NETWORK_UNCONFIRMED" });
  }
  return payload as ApiTripSuccess<MyTripItem>;
}

export async function getMyTrips(options?: {
  recovery?:boolean;
  scope?: DriverTripScope;
  status?: DriverTripStatus | "";
}): Promise<MyTripItem[]> {
  const headers = await buildAuthHeaders();

  const params = new URLSearchParams();

  if (options?.scope) {
    params.set("scope", options.scope);
  }

  if (options?.status) {
    params.set("status", options.status);
  }

  return readTripPages(async (cursor: string | null) => {
    const qs = new URLSearchParams(params);
    qs.set("pageSize","100");
    if (cursor) qs.set("cursor",cursor);
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/my?${qs}`,{headers,cache:"no-store"},options?.recovery?2000:25000);
    const payload = await parseJsonSafe(response);
    if (!response.ok) throw new Error(getErrorMessage(payload as ApiError,"Không thể tải đơn của tôi."));
    return payload;
  });
}

export async function getDriverTripHistory(
  status?: Extract<DriverTripStatus, "COMPLETED" | "CANCELLED"> | ""
): Promise<MyTripItem[]> {
  return getMyTrips({
    scope: "history",
    status: status || "",
  });
}

export async function getDriverCancelHistory(): Promise<
  DriverCancelledTripItem[]
> {
  const headers = await buildAuthHeaders();

  const response = await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/cancel-history`, {
    method: "GET",
    headers,
  });

  const payload = (await parseJsonSafe(response)) as
    | ApiListSuccess<DriverCancelledTripItem>
    | ApiError
    | null;

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        payload as ApiError,
        "Không thể tải lịch sử huỷ chuyến.",
      ),
    );
  }

  const successPayload = payload as ApiListSuccess<DriverCancelledTripItem> | null;
  return Array.isArray(successPayload?.items) ? successPayload.items : [];
}

export async function changeDriverTripStatus(
  tripId: string,
  newStatus: DriverTripStatus
) {
  const headers = await buildAuthHeaders();

  const response = await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/change-status`, {
    method: "POST",
    headers,
    body: JSON.stringify({ tripId, newStatus }),
  });

  const payload = (await parseJsonSafe(response)) as
    | ApiTripSuccess<MyTripItem>
    | ApiError
    | null;

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        payload as ApiError,
        "Không thể cập nhật trạng thái chuyến."
      )
    );
  }

  return payload as ApiTripSuccess<MyTripItem> | null;
}

export async function cancelDriverTrip(tripId: string, reason?:string) {
  const token = await getDriverToken();

  const res = await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/cancel`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ tripId, reason }),
  });

  const data = await res.json();

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Huỷ chuyến thất bại");
  }

  return data;
}

export async function getDriverSupportConfig(): Promise<DriverSupportConfig | null> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/public/system-config`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  const payload = (await parseJsonSafe(response)) as
    | ApiSystemConfigSuccess
    | ApiError
    | null;

  if (!response.ok) {
    throw new Error(
      getErrorMessage(payload as ApiError, "Không thể tải cấu hình hệ thống.")
    );
  }

  const successPayload = payload as ApiSystemConfigSuccess | null;
  return successPayload?.data ?? null;
}

export async function getDriverHistoryPage<T extends MyTripItem|DriverCancelledTripItem>(cancelled:boolean,cursor:string|null=null,dates?:{dateFrom:string;dateTo:string},sort="created:desc"):Promise<{items:T[];nextCursor:string|null}>{
 const headers=await buildAuthHeaders();
 const qs=new URLSearchParams({pageSize:"20",sort,...(cursor?{cursor}:{}),...(!cancelled?{scope:"history",status:"COMPLETED"}:{}),...(dates?.dateFrom?{dateFrom:dates.dateFrom}:{}),...(dates?.dateTo?{dateTo:dates.dateTo}:{})});
 const res=await fetchWithTimeout(`${API_BASE_URL}/api/trips/driver/${cancelled?"cancel-history":"my"}?${qs}`,{headers});
 const data=await parseJsonSafe(res); if(!res.ok||!data?.success)throw new Error(data?.message||"Không tải được lịch sử.");
 return {items:data.items||[],nextCursor:data.nextCursor||null};
}

export async function reportReceipt(trip:MyTripItem, stage:"APP_RECEIVED"|"APP_RENDERED"|"APP_RECOVERED"){
  if(!trip.acceptedAt)return;
  try{
    const headers=await buildAuthHeaders();
    await fetchWithTimeout(API_BASE_URL+"/api/trips/driver/accept-receipt",{
      method:"POST",headers,body:JSON.stringify({stage,tripId:trip.id,acceptedAt:trip.acceptedAt})
    },5000);
  }catch{ /* Optional reporting must never block a trip. */ }
}
