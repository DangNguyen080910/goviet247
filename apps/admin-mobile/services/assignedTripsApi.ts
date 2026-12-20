import type {AdminTripPageMeta} from "./adminTripPaging";
import { mapTripVehicle, type TripVehicleBinding } from "../utils/tripVehicle";
import { tripDirection } from '../../api/src/shared/tripRoute.js';
// Path: goviet247/apps/admin-mobile/services/assignedTripsApi.ts
import { adminRequest } from "./adminRequest";

export type AssignedTripsTabStatus =
  | "ACCEPTED"
  | "CONTACTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type AssignedTripItem = TripVehicleBinding & {
  id: string;
  status: AssignedTripsTabStatus | string;
  partnerCompanyId?: string | null;
  partnerDriverFinishedAt?: string | null;

  carType?: string | null;
  fuelPreference?: string | null;
  distanceKm?: number | null;
  totalDriveMinutes?: number | null;
  estimatedDurationMinutes?: number | null;

  pickupAddress: string;
  dropoffAddress: string;
  direction?: string;
  pickupTime: string | null;
  updatedAt: string | null;
  returnTime: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  riderName: string | null;
  riderPhone: string | null;
  vehicleColor: string | null;
  driverName: string | null;
  driverPhone: string | null;
  driverReceive?: number | null;
  driverReceiveEstimated?: boolean;
  holidaySurcharge?: any;
  destinationService?: any;
  totalPrice: number | null;

  stops: Array<{
    id?: string;
    seq?: number;
    address?: string;
  }>;
};

export type AssignedTripDetail = TripVehicleBinding & {
  destinationService?: any;
  id: string;
  status: string | null;
  partnerCompanyId?: string | null;
  partnerDriverFinishedAt?: string | null;

  carType?: string | null;
  fuelPreference?: string | null;
  distanceKm?: number | null;
  totalDriveMinutes?: number | null;
  estimatedDurationMinutes?: number | null;

  pickupAddress: string;
  dropoffAddress: string;
  direction?: string;
  pickupTime: string | null;
  returnTime: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;

  riderName: string | null;
  riderPhone: string | null;

  vehicleColor: string | null;
  driverName: string | null;
  driverPhone: string | null;

  driverReceive?: number | null;
  driverReceiveEstimated?: boolean;
  holidaySurcharge?: any;
  totalPrice: number | null;
  tripType: string | null;
  note: string | null;

  stops: Array<{
    id?: string;
    seq?: number;
    address?: string;
  }>;
};

function toNumber(value: unknown, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function mapStops(raw: unknown) {
  if (!Array.isArray(raw)) return [];

  return raw.map((stop) => {
    const item = stop as {
      id?: unknown;
      seq?: unknown;
      address?: unknown;
    };

    return {
      id: typeof item?.id === "string" ? item.id : undefined,
      seq: typeof item?.seq === "number" ? item.seq : toNumber(item?.seq, 0),
      address: typeof item?.address === "string" ? item.address : "",
    };
  });
}

function pickPhone(user: unknown) {
  const item = user as
    | {
        phones?: Array<{
          e164?: unknown;
        }>;
      }
    | null
    | undefined;

  const phone = Array.isArray(item?.phones) ? item?.phones?.[0]?.e164 : null;
  return typeof phone === "string" ? phone : null;
}

function mapAssignedTripItem(raw: unknown): AssignedTripItem {
  const item = raw as {
    id?: unknown;
    status?: unknown;
    partnerCompanyId?: unknown;
    partnerDriverFinishedAt?: unknown;

    carType?: unknown;
    fuelPreference?: unknown;
    distanceKm?: unknown;
    totalDriveMinutes?: unknown;
    estimatedDurationMinutes?: unknown;

    pickupAddress?: unknown;
    dropoffAddress?: unknown;
    direction?: unknown;
    pickupTime?: unknown;
    driverReceive?: unknown;
    driverReceiveEstimated?: unknown;
    holidaySurcharge?: any;
    destinationService?: any;
    totalPrice?: unknown;
    updatedAt?: unknown;
    returnTime?: unknown;
    cancelReason?: unknown;
    cancelledAt?: unknown;

    riderName?: unknown;
    riderPhone?: unknown;

    vehicleColor?: unknown;
    driverName?: unknown;
    driverPhone?: unknown;

    rider?: {
      displayName?: unknown;
      phones?: Array<{ e164?: unknown }>;
    } | null;

    driver?: {
      displayName?: unknown;
      phones?: Array<{ e164?: unknown }>;
    } | null;

    stops?: unknown;
  };

  return {
    ...mapTripVehicle(raw),
    id: typeof item?.id === "string" ? item.id : "",
    status: typeof item?.status === "string" ? item.status : "",
    partnerCompanyId: typeof item?.partnerCompanyId === "string" ? item.partnerCompanyId : null,
    partnerDriverFinishedAt: typeof item?.partnerDriverFinishedAt === "string" ? item.partnerDriverFinishedAt : null,
    carType: typeof item?.carType === "string" ? item.carType : null,
    fuelPreference:
      typeof item?.fuelPreference === "string" ? item.fuelPreference : "ANY",

    distanceKm: item?.distanceKm == null ? null : toNumber(item.distanceKm, 0),

    totalDriveMinutes:
      item?.totalDriveMinutes == null
        ? null
        : toNumber(item.totalDriveMinutes, 0),

    estimatedDurationMinutes:
      item?.estimatedDurationMinutes == null
        ? null
        : toNumber(item.estimatedDurationMinutes, 0),
    pickupAddress:
      typeof item?.pickupAddress === "string" ? item.pickupAddress : "",
    direction: tripDirection(item),
    dropoffAddress:
      typeof item?.dropoffAddress === "string" ? item.dropoffAddress : "",
    pickupTime:
      typeof item?.pickupTime === "string" ? item.pickupTime : null,
    driverReceive: item?.driverReceive == null ? null : Number(item.driverReceive),
    driverReceiveEstimated: Boolean(item?.driverReceiveEstimated),
    holidaySurcharge: item?.holidaySurcharge ?? null,
    destinationService: item?.destinationService ?? null,
    totalPrice:
      item?.totalPrice == null ? null : toNumber(item.totalPrice, 0),
    updatedAt: typeof item?.updatedAt === "string" ? item.updatedAt : null,
    returnTime: typeof item?.returnTime === "string" ? item.returnTime : null,
    cancelReason:
      typeof item?.cancelReason === "string" ? item.cancelReason : null,
    cancelledAt:
      typeof item?.cancelledAt === "string" ? item.cancelledAt : null,
    riderName:
      typeof item?.riderName === "string"
        ? item.riderName
        : typeof item?.rider?.displayName === "string"
          ? item.rider.displayName
          : null,
    riderPhone:
      typeof item?.riderPhone === "string"
        ? item.riderPhone
        : pickPhone(item?.rider),
    vehicleColor: typeof item?.vehicleColor === "string" ? item.vehicleColor : null,
    driverName:
      typeof item?.driverName === "string"
        ? item.driverName
        : typeof item?.driver?.displayName === "string"
          ? item.driver.displayName
          : null,
    driverPhone:
      typeof item?.driverPhone === "string"
        ? item.driverPhone
        : pickPhone(item?.driver),
    stops: mapStops(item?.stops),
  };
}

function mapAssignedTripDetail(raw: unknown): AssignedTripDetail {
  const item = raw as {
    id?: unknown;
    status?: unknown;
    partnerCompanyId?: unknown;
    partnerDriverFinishedAt?: unknown;

    carType?: unknown;
    fuelPreference?: unknown;
    distanceKm?: unknown;
    totalDriveMinutes?: unknown;
    estimatedDurationMinutes?: unknown;

    pickupAddress?: unknown;
    dropoffAddress?: unknown;
    direction?: unknown;
    pickupTime?: unknown;
    returnTime?: unknown;
    createdAt?: unknown;
    updatedAt?: unknown;
    cancelledAt?: unknown;
    cancelReason?: unknown;

    riderName?: unknown;
    riderPhone?: unknown;

    vehicleColor?: unknown;
    driverName?: unknown;
    driverPhone?: unknown;

    driverReceive?: unknown;
    driverReceiveEstimated?: unknown;
    holidaySurcharge?: any;
    destinationService?: any;
    totalPrice?: unknown;
    tripType?: unknown;
    note?: unknown;
    adminNote?: unknown;

    rider?: {
      displayName?: unknown;
      phone?: unknown;
      phones?: Array<{ e164?: unknown }>;
    } | null;

    driver?: {
      displayName?: unknown;
      phone?: unknown;
      phones?: Array<{ e164?: unknown }>;
    } | null;

    stops?: unknown;
  };

  const riderPhone =
    typeof item?.riderPhone === "string"
      ? item.riderPhone
      : typeof item?.rider?.phone === "string"
        ? item.rider.phone
        : pickPhone(item?.rider);

  const driverPhone =
    typeof item?.driverPhone === "string"
      ? item.driverPhone
      : typeof item?.driver?.phone === "string"
        ? item.driver.phone
        : pickPhone(item?.driver);

  return {
    ...mapTripVehicle(raw),
    id: typeof item?.id === "string" ? item.id : "",
    status: typeof item?.status === "string" ? item.status : null,
    partnerCompanyId: typeof item?.partnerCompanyId === "string" ? item.partnerCompanyId : null,
    partnerDriverFinishedAt: typeof item?.partnerDriverFinishedAt === "string" ? item.partnerDriverFinishedAt : null,
    carType: typeof item?.carType === "string" ? item.carType : null,
    fuelPreference:
      typeof item?.fuelPreference === "string" ? item.fuelPreference : "ANY",

    distanceKm: item?.distanceKm == null ? null : toNumber(item.distanceKm, 0),

    totalDriveMinutes:
      item?.totalDriveMinutes == null
        ? null
        : toNumber(item.totalDriveMinutes, 0),

    estimatedDurationMinutes:
      item?.estimatedDurationMinutes == null
        ? null
        : toNumber(item.estimatedDurationMinutes, 0),
    pickupAddress:
      typeof item?.pickupAddress === "string" ? item.pickupAddress : "",
    direction: tripDirection(item),
    dropoffAddress:
      typeof item?.dropoffAddress === "string" ? item.dropoffAddress : "",
    pickupTime: typeof item?.pickupTime === "string" ? item.pickupTime : null,
    returnTime: typeof item?.returnTime === "string" ? item.returnTime : null,
    createdAt: typeof item?.createdAt === "string" ? item.createdAt : null,
    updatedAt: typeof item?.updatedAt === "string" ? item.updatedAt : null,
    cancelledAt:
      typeof item?.cancelledAt === "string" ? item.cancelledAt : null,
    cancelReason:
      typeof item?.cancelReason === "string" ? item.cancelReason : null,
    riderName:
      typeof item?.riderName === "string"
        ? item.riderName
        : typeof item?.rider?.displayName === "string"
          ? item.rider.displayName
          : null,
    riderPhone,
    vehicleColor: typeof item?.vehicleColor === "string" ? item.vehicleColor : null,
    driverName:
      typeof item?.driverName === "string"
        ? item.driverName
        : typeof item?.driver?.displayName === "string"
          ? item.driver.displayName
          : null,
    driverPhone,
    driverReceive: item?.driverReceive == null ? null : Number(item.driverReceive),
    driverReceiveEstimated: Boolean(item?.driverReceiveEstimated),
    holidaySurcharge: item?.holidaySurcharge ?? null,
    destinationService: item?.destinationService ?? null,
    totalPrice: item?.totalPrice == null ? null : toNumber(item?.totalPrice, 0),
    tripType: tripDirection(item),
    note:
      typeof item?.note === "string"
        ? item.note
        : typeof item?.adminNote === "string"
          ? item.adminNote
          : null,
    stops: mapStops(item?.stops),
  };
}

export async function fetchAssignedTrips(status: AssignedTripsTabStatus) {
  const qs = new URLSearchParams({ status }).toString();

  const data = (await adminRequest(`/api/trips/admin/trips/assigned?${qs}`, {
    method: "GET",
  })) as {
    trips?: unknown[];
    items?: unknown[];
  };

  const items = Array.isArray(data?.trips)
    ? data.trips
    : Array.isArray(data?.items)
      ? data.items
      : [];

  return items.map(mapAssignedTripItem);
}

export async function fetchAssignedTripsPage(status: AssignedTripsTabStatus, query: string) {
  const qs = new URLSearchParams(query); qs.set("status",status);

  const data = (await adminRequest(`/api/trips/admin/trips/assigned?${qs}`, {
    method: "GET",
  })) as {
    meta?: AdminTripPageMeta;
    trips?: unknown[];
    items?: unknown[];
  };

  const items = Array.isArray(data?.trips)
    ? data.trips
    : Array.isArray(data?.items)
      ? data.items
      : [];

  return {items:items.map(mapAssignedTripItem),meta:data.meta};
}

export async function fetchAssignedTripDetail(tripId: string) {
  const data = (await adminRequest(`/api/admin/trips/${encodeURIComponent(tripId)}`, {
    method: "GET",
    cache: "no-store",
  })) as {
    item?: unknown;
    trip?: unknown;
    data?: unknown;
  };

  return mapAssignedTripDetail(data?.item || data?.trip || data?.data || data);
}

export async function changeAssignedTripStatus(
  tripId: string,
  toStatus: "ACCEPTED" | "CONTACTED" | "IN_PROGRESS" | "COMPLETED",
  note: string,
) {
  return adminRequest(`/api/trips/admin/trips/${tripId}/change-status`, {
    method: "POST",
    body: JSON.stringify({
      toStatus,
      note,
    }),
  });
}

export async function cancelAssignedTrip(
  tripId: string,
  reason: string,
  origin: "CUSTOMER" | "DRIVER",
  resolution?: "PENALTY_AND_CANCEL" | "REFUND_AND_REVIEW",
  hidePreviousDriver?: boolean,
) {
  return adminRequest(`/api/admin/trips/${tripId}/cancel`, {
    method: "POST",
    body: JSON.stringify({
      cancel_reason: reason,
      cancel_origin: origin,
      ...(resolution ? { cancel_resolution: resolution } : {}),
      ...(hidePreviousDriver !== undefined ? { hidePreviousDriver } : {}),
    }),
  });
}

export async function returnAssignedTripToReview(tripId: string, reason: string) {
  return adminRequest(`/api/admin/trips/${tripId}/driver-cancel-to-review`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function updateAssignedTripSchedule(
  tripId: string,
  pickupTime: string,
  returnTime: string | null,
) {
  return adminRequest(`/api/admin/trips/${tripId}/schedule`, {
    method: "PATCH",
    body: JSON.stringify({ pickupTime, returnTime }),
  });
}
