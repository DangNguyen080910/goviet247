
import { mapTripVehicle, type TripVehicleBinding } from "../utils/tripVehicle";
// Path: goviet247/apps/admin-mobile/services/pendingTripsApi.ts
import { adminRequest } from "./adminRequest";

export type PendingTripItem = {
  autoApprovalReviewReason?: string|null;
  id: string;
  creatorName?: string | null;
  creatorPhone?: string | null;
  riderName: string | null;
  riderPhone: string | null;

  pickupAddress: string;
  dropoffAddress: string;

  carType?: string | null;
  fuelPreference?: string | null;

  direction?: string | null;
  returnTime?: string | null;

  distanceKm?: number | null;

  totalDriveMinutes?: number | null;

  estimatedDurationMinutes?: number | null;

  stops?: Array<{
    seq?: number;
    address?: string;
  }>;

  pickupTime: string | null;

  driverReceive?: number | null;
  driverReceiveEstimated?: boolean;
  holidaySurcharge?: any;
  destinationService?: any;
  totalPrice: number | null;

  cancelReason?: string | null;
  cancelledAt?: string | null;

  isVerified?: boolean;
  status?: string | null;
  createdAt?: string | null;
};

function mapTripItem(raw: any): PendingTripItem {
  return {
    id: String(raw?.id || raw?.tripId || ""),
    autoApprovalReviewReason:raw?.autoApprovalReviewReason || null,
    creatorName: raw?.creatorName || null,
    creatorPhone: raw?.creatorPhone || null,
    riderName: raw?.riderName || null,
    riderPhone: raw?.riderPhone || null,
    pickupAddress: String(raw?.pickupAddress || ""),
    dropoffAddress: String(raw?.dropoffAddress || ""),
    carType: raw?.carType || null,
    fuelPreference: raw?.fuelPreference || "ANY",
    direction: raw?.direction || raw?.tripType || null,
    returnTime: raw?.returnTime || null,

    distanceKm:
      typeof raw?.distanceKm === "number"
        ? raw.distanceKm
        : Number(raw?.distanceKm || 0),

    totalDriveMinutes:
      typeof raw?.totalDriveMinutes === "number"
        ? raw.totalDriveMinutes
        : Number(raw?.totalDriveMinutes || 0),

    estimatedDurationMinutes:
      typeof raw?.estimatedDurationMinutes === "number"
        ? raw.estimatedDurationMinutes
        : Number(raw?.estimatedDurationMinutes || 0),
    stops: Array.isArray(raw?.stops) ? raw.stops : [],
    pickupTime: raw?.pickupTime || null,
    driverReceive: raw?.driverReceive == null ? null : Number(raw.driverReceive),
    driverReceiveEstimated: Boolean(raw?.driverReceiveEstimated),
    holidaySurcharge: raw?.holidaySurcharge ?? null,
    destinationService: raw?.destinationService ?? null,
    totalPrice:
      typeof raw?.totalPrice === "number"
        ? raw.totalPrice
        : Number(raw?.totalPrice || 0),
    cancelReason: raw?.cancelReason || null,
    cancelledAt: raw?.cancelledAt || null,
    isVerified: Boolean(raw?.isVerified),
    status: raw?.status || null,
    createdAt: raw?.createdAt || null,
  };
}

export async function fetchPendingVerifyTrips() {
  const data = await adminRequest("/api/trips/admin/trips/unverified", {
    method: "GET",
  });

  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map(mapTripItem);
}

export async function fetchPendingVerifyTripsPage(query: string) {
  const data = await adminRequest(`/api/trips/admin/trips/unverified?${query}`, {
    method: "GET",
  });

  const items = Array.isArray(data?.items) ? data.items : [];
  return {items:items.map(mapTripItem),meta:data?.meta};
}

export async function fetchPendingVerifyCancelledTrips() {
  const data = await adminRequest("/api/admin/trips/unverified-cancelled", {
    method: "GET",
  });

  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map(mapTripItem);
}

export async function fetchPendingVerifyCancelledTripsPage(query: string) {
  const data = await adminRequest(`/api/admin/trips/unverified-cancelled?${query}`, {
    method: "GET",
  });

  const items = Array.isArray(data?.items) ? data.items : [];
  return {items:items.map(mapTripItem),meta:data?.meta};
}

export type PendingTripDetail = TripVehicleBinding & {
  updatedAt?:string|null;fareEstimate?:number|null;outboundDriveMinutes?:number|null;returnDriveMinutes?:number|null;
  autoApprovalReviewReason?: string|null;
  id: string;

  creatorName?: string | null;
  creatorPhone?: string | null;

  riderName: string | null;
  riderPhone: string | null;

  pickupAddress: string;
  dropoffAddress: string;

  carType?: string | null;
  fuelPreference?: string | null;

  direction?: string | null;

  distanceKm?: number | null;

  totalDriveMinutes?: number | null;

  estimatedDurationMinutes?: number | null;

  stops: Array<{
    seq?: number;
    address?: string;
  }>;

  pickupTime: string | null;
  returnTime: string | null;

  driverReceive?: number | null;
  driverReceiveEstimated?: boolean;
  holidaySurcharge?: any;
  destinationService?: any;
  totalPrice: number | null;

  tripType: string | null;
  status: string | null;

  isVerified: boolean;
  verifiedAt: string | null;

  cancelledAt: string | null;
  cancelReason: string | null;

  note: string | null;
  createdAt: string | null;

  driverName: string | null;
  driverPhone: string | null;
};

export type ManualAdjustTripStopPayload = {
  id?: string;
  seq?: number;
  address: string;
};

export type ManualAdjustTripPayload = {
  expectedUpdatedAt?:string;
  pickupAddress: string;
  note: string;
  dropoffAddress: string;
  carType: string;
  direction: string;
  pickupTime: string;
  returnTime: string | null;
  stops: ManualAdjustTripStopPayload[];
  distanceKm: number;
  fareEstimate: number;
  totalPrice: number;
  estimatedDurationMinutes: number;
  outboundDriveMinutes: number;
  returnDriveMinutes: number;
  totalDriveMinutes: number;
  verifiedNote: string;
};

export async function manualAdjustPendingTrip(
  tripId: string,
  payload: ManualAdjustTripPayload,
) {
  const data = await adminRequest(`/api/admin/trips/${tripId}/manual-adjust`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  return data;
}

function mapTripDetail(raw: any): PendingTripDetail {
  const rider =
    raw?.rider || raw?.customer || raw?.user || raw?.tripUser || null;

  const driver = raw?.driver || raw?.driverUser || raw?.assignedDriver || null;

  return {
    ...mapTripVehicle(raw),
    updatedAt:raw?.updatedAt??null,fareEstimate:raw?.fareEstimate==null?null:Number(raw.fareEstimate),
    outboundDriveMinutes:raw?.outboundDriveMinutes==null?null:Number(raw.outboundDriveMinutes),returnDriveMinutes:raw?.returnDriveMinutes==null?null:Number(raw.returnDriveMinutes),
    destinationService: raw?.destinationService ?? null,
    id: String(raw?.id || raw?.tripId || ""),
    autoApprovalReviewReason:raw?.autoApprovalReviewReason || null,
    creatorName: raw?.creatorName || rider?.displayName || null,
    creatorPhone: raw?.creatorPhone || rider?.phone || null,
    riderName: raw?.riderName || rider?.displayName || rider?.name || null,
    riderPhone: raw?.riderPhone || rider?.phone || null,
    pickupAddress: String(raw?.pickupAddress || ""),
    dropoffAddress: String(raw?.dropoffAddress || ""),
    carType: raw?.carType || null,
    fuelPreference: raw?.fuelPreference || "ANY",
    direction: raw?.direction || raw?.tripType || null,

    distanceKm:
      typeof raw?.distanceKm === "number"
        ? raw.distanceKm
        : Number(raw?.distanceKm || 0),

    totalDriveMinutes:
      typeof raw?.totalDriveMinutes === "number"
        ? raw.totalDriveMinutes
        : Number(raw?.totalDriveMinutes || 0),

    estimatedDurationMinutes:
      typeof raw?.estimatedDurationMinutes === "number"
        ? raw.estimatedDurationMinutes
        : Number(raw?.estimatedDurationMinutes || 0),
    stops: Array.isArray(raw?.stops) ? raw.stops : [],
    pickupTime: raw?.pickupTime || null,
    returnTime: raw?.returnTime || null,
    driverReceive: raw?.driverReceive == null ? null : Number(raw.driverReceive),
    driverReceiveEstimated: Boolean(raw?.driverReceiveEstimated),
    holidaySurcharge: raw?.holidaySurcharge ?? null,
    totalPrice:
      typeof raw?.totalPrice === "number"
        ? raw.totalPrice
        : Number(raw?.totalPrice || 0),
    tripType: raw?.tripType || null,
    status: raw?.status || null,
    isVerified: Boolean(raw?.isVerified),
    verifiedAt: raw?.verifiedAt || null,
    cancelledAt: raw?.cancelledAt || null,
    cancelReason: raw?.cancelReason || null,
    note: raw?.note || raw?.adminNote || null,
    createdAt: raw?.createdAt || null,
    driverName: raw?.driverName || driver?.displayName || driver?.name || null,
    driverPhone: raw?.driverPhone || driver?.phone || null,
  };
}

export async function fetchPendingTripDetail(tripId: string) {
  const data = await adminRequest(`/api/admin/trips/${tripId}`, {
    method: "GET",
  });

  return mapTripDetail(data?.item || data?.trip || data?.data || data);
}

export type QuickApprovalCarType = "CAR_5" | "CAR_7" | "CAR_16";

export async function fetchActiveApprovalCarTypes(): Promise<string[]> {
  const result = await adminRequest("/api/public/trips/config", { cache: "no-store" });
  return (result?.data?.carTypes || []).map(({ value }: { value: string }) => value);
}

export async function verifyPendingTrip(tripId: string, carType?: QuickApprovalCarType) {
  const data = await adminRequest(`/api/trips/admin/trips/${tripId}/verify`, {
    method: "POST",
    body: JSON.stringify(carType
      ? { audienceMode: "QUICK_CAR_TYPE", carType }
      : { audienceMode: "ALL" }),
  });

  return data;
}

export async function cancelPendingTrip(tripId: string, reason: string) {
  const data = await adminRequest(`/api/admin/trips/${tripId}/cancel`, {
    method: "POST",
    body: JSON.stringify({
      cancel_reason: reason,
    }),
  });

  return data;
}
