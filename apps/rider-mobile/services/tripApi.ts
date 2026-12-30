import {reconcileBooking} from "../../mobile-chat/reconcileBooking.js";
import {fetchWithTimeout} from "../../mobile-chat/fetchWithTimeout.js";
import { readTripPages } from "../../api/src/shared/tripPages.js";
// Path: goviet247/apps/rider-mobile/services/tripApi.ts
import { API_BASE_URL } from "../constants/api";
import { getRiderToken } from "./storage";

type CreateTripPayload = {
  bookingRequestId?: string;
  quoteToken?: string;
  bookingCompanyId?: string;
  pickupAddress: string;
  additionalPickups?: string[];
  dropoffAddress: string;
  stops: string[];
  pickupTime: string;
  returnTime: string | null;
  direction: "ONE_WAY" | "ROUND_TRIP";
  destinationServiceDates?: string[];
  destinationServiceMode?: "STANDARD" | "CHARTER";
  destinationAnchorAddress?: string;
  destinationServiceSignature?: string;
  routePricingPoints?: Array<{ placeId: string; address: string }>;
  regionalPricingSignature?: string;
  carType: string;
  fuelPreference: "ANY" | "ELECTRIC" | "GASOLINE";
  distanceKm: number;
  fareEstimate: number;
  quoteHistoryToken?: string;
  riderName: string;
  riderPhone: string;
  note: string | null;
};

type CreateTripResponse = {
  success: boolean;
  message?: string;
  trip?: {
    id: string;
    [key: string]: any;
  };
  [key: string]: any;
};

type ErrorResponse = {
  success?: false;
  message?: string;
};

export type RiderPublicTripConfig = {
  carTypes: { value: string; label: string }[];
  maxStops: number;
  minDistanceKm: number;
  maxDistanceKm: number;
  quoteExpireSeconds: number;
  wholeTripBooking?: boolean;
  riderBookingNotePlaceholder?: string | null;
};

export async function getRiderPublicTripConfig(): Promise<RiderPublicTripConfig> {
  const res = await fetchWithTimeout(`${API_BASE_URL}/api/public/trips/config`, {
    method: "GET",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
  });
  const data = (await res.json().catch(() => ({}))) as any;

  if (!res.ok || !data?.success || !data?.data?.tripConfig) {
    throw new Error(data?.message || "Không tải được cấu hình chuyến đi.");
  }

  if (!Array.isArray(data.data.carTypes)) throw new Error("Không tải được loại xe nhận đặt.");
  return { ...data.data.tripConfig, carTypes: data.data.carTypes.filter((item: any) => ["CAR_5", "CAR_7", "CAR_16"].includes(item?.value) && typeof item?.label === "string") } as RiderPublicTripConfig;
}

export async function createTrip(payload: CreateTripPayload): Promise<CreateTripResponse> {
  const token = await getRiderToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
  const res = await fetchWithTimeout(`${API_BASE_URL}/api/trips`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as
    | CreateTripResponse
    | ErrorResponse;

  if (!res.ok || !(data as CreateTripResponse)?.success) {
    throw Object.assign(new Error((data as ErrorResponse)?.message || "Tạo chuyến thất bại."),{status:res.status});
  }

  return data as CreateTripResponse;
  } catch (error: any) {
    if(error?.code==='REQUEST_UNCONFIRMED'){
      const confirmed=await reconcileBooking(API_BASE_URL,headers,payload.bookingRequestId || payload.quoteHistoryToken);
      if(confirmed)return confirmed;
    }
    throw error;
  }
}

type RiderTripItem = {
  id: string;
  pickupAddress: string;
  dropoffAddress: string;
  pickupTime: string;
  returnTime?: string | null;
  createdAt: string;
  updatedAt?: string;
  totalPrice?: number | string | null;
  fareEstimate?: number | string | null;
  status: string;
  direction?: "ONE_WAY" | "ROUND_TRIP" | string | null;
  carType?: string | null;
  fuelPreference?: "ANY" | "ELECTRIC" | "GASOLINE" | string | null;
  riderName?: string | null;
  riderPhone?: string | null;
  canManage?: boolean;
  awaitingPartnerCompletion?: boolean;
  canConfirmPartnerCompletion?: boolean;
  note?: string | null;
  driverVehicle?: {
    vehicleBrand?: string | null;
    vehicleColor?: string | null;
    vehicleModel?: string | null;
    vehicleYear?: number | null;
    plateNumber?: string | null;
  } | null;
  stops?: Array<{
    id: string;
    seq: number;
    address: string;
  }>;
};

type ListMyTripsResponse = {
  success: boolean;
  items?: RiderTripItem[];
  message?: string;
};

export async function getMyTrips(): Promise<RiderTripItem[]> {
  const token = await getRiderToken();
  if (!token) throw new Error("Bạn cần đăng nhập để xem hoạt động.");
  return readTripPages(async (cursor: string | null) => {
    const qs = new URLSearchParams({pageSize:"100",...(cursor ? {cursor} : {})});
    const res = await fetchWithTimeout(`${API_BASE_URL}/api/trips/my?${qs}`, {headers:{Authorization:`Bearer ${token}`}});
    const data = await res.json().catch(()=>({}));
    if (!res.ok) throw Object.assign(new Error(data.message || "Không tải được danh sách chuyến."),{status:res.status});
    return data;
  });
}

export async function confirmPartnerTripCompletion(tripId: string) {
  const token = await getRiderToken();
  if (!token) throw new Error("Bạn cần đăng nhập để xác nhận hoàn thành.");

  const res = await fetchWithTimeout(
    `${API_BASE_URL}/api/trips/${encodeURIComponent(tripId)}/confirm-partner-completion`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` } },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Không thể xác nhận hoàn thành chuyến.");
  }
}

export async function cancelTripByRider(
  tripId: string,
  payload?: { cancelReason?: string }
) {
  const token = await getRiderToken();

  if (!token) {
    throw new Error("Bạn cần đăng nhập để huỷ chuyến.");
  }

  const res = await fetchWithTimeout(`${API_BASE_URL}/api/trips/${tripId}/cancel-by-rider`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      cancelReason:
        payload?.cancelReason || "Khách hàng tự huỷ khi còn chờ duyệt",
    }),
  });

  const data = (await res.json().catch(() => ({}))) as
    | {
        success?: boolean;
        message?: string;
        trip?: any;
      }
    | ErrorResponse;

  if (!res.ok || !data?.success) {
    throw new Error(data?.message || "Không thể huỷ chuyến lúc này.");
  }

  return data;
}

export type RiderPublicSystemConfig = {
  supportPhoneRider?: string | null;
  supportEmailRider?: string | null;
  brandName?: string | null;
  brandLogoUrl?: string | null;
  riderMobileBackgroundImageUrl?: string | null;
};

export async function getRiderPublicSystemConfig(): Promise<RiderPublicSystemConfig> {
  const res = await fetchWithTimeout(`${API_BASE_URL}/api/public/system-config`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  const data = (await res.json().catch(() => ({}))) as
    | {
        success?: boolean;
        data?: RiderPublicSystemConfig;
        message?: string;
      }
    | ErrorResponse;

  if (!res.ok || !data?.success) {
    throw new Error(
      data?.message || "Không tải được cấu hình public hệ thống."
    );
  }

  return data?.data || {};
}

export type RiderSupportConfig = {
  supportPhoneRider?: string | null;
  supportEmailRider?: string | null;
};

export async function getRiderSupportConfig(): Promise<RiderSupportConfig> {
  const data = await getRiderPublicSystemConfig();

  return {
    supportPhoneRider: data?.supportPhoneRider || "",
    supportEmailRider: data?.supportEmailRider || "",
  };
}

export type BookingCompany = {id:string;name:string};
export async function getBookingCompanies(): Promise<BookingCompany[]> {
  const token=await getRiderToken();
  if(!token) return [];
  const res=await fetchWithTimeout(`${API_BASE_URL}/api/trips/booking-companies`,{headers:{Authorization:`Bearer ${token}`}});
  const data=await res.json();
  if(!res.ok || !data.success || !Array.isArray(data.companies)) throw new Error(data.message || 'Không tải được quyền đặt chuyến.');
  return data.companies;
}

export async function getRiderTripPage(cursor: string | null = null, scope: "history" | "active" | "all" = "history", tripId?: string,dates?:{dateFrom:string;dateTo:string},sort="created:desc"): Promise<{items:RiderTripItem[];nextCursor:string|null}> {
 const token=await getRiderToken(); if(!token)throw new Error("Bạn cần đăng nhập.");
 const qs=new URLSearchParams({scope,sort,...((scope==="history"||scope==="all"&&!tripId)?{pageSize:"20"}:{}),...(cursor?{cursor}:{}),...(tripId?{tripId}:{}),...(dates?.dateFrom?{dateFrom:dates.dateFrom}:{}),...(dates?.dateTo?{dateTo:dates.dateTo}:{})});
 const res=await fetchWithTimeout(`${API_BASE_URL}/api/trips/my?${qs}`,{headers:{Authorization:`Bearer ${token}`}});
 const data=await res.json(); if(!res.ok||!data.success)throw new Error(data.message||"Không tải được chuyến.");
 return {items:data.items||[],nextCursor:data.nextCursor||null};
}

export async function getRiderActivityCount(seenAt:number):Promise<number|null>{
 const token=await getRiderToken();if(!token)return 0;
 const qs=new URLSearchParams({activitySince:new Date(seenAt).toISOString()});
 const res=await fetchWithTimeout(`${API_BASE_URL}/api/trips/my?${qs}`,{headers:{Authorization:`Bearer ${token}`}});
 const data=await res.json();if(!res.ok||!data.success)throw new Error(data.message||"Không tải được hoạt động.");
 return typeof data.unreadCount==="number"?data.unreadCount:null;
}
