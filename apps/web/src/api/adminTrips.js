import {fetchWithTimeout} from "../../../mobile-chat/fetchWithTimeout.js";
// Path: goviet247/apps/web/src/api/adminTrips.js
import {flushDriverNoteDraft} from "../../../mobile-chat/driverNoteDrafts.js";
import { getAdminToken } from "../utils/adminAuth";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5050";

async function request(path, options = {}) {
  const tripMutation=path.match(/^\/api\/(?:admin\/trips|trips\/admin\/trips)\/([^/]+)\//);
  if(tripMutation && !["GET","HEAD"].includes(String(options.method||"GET").toUpperCase()))await flushDriverNoteDraft(decodeURIComponent(tripMutation[1]));
  const token = getAdminToken();

  const res = await fetchWithTimeout(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // ignore
  }

  if (!res.ok) {
    const msg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

export async function fetchAdminDashboard() {
  const data = await request("/api/admin/dashboard", { method: "GET" });
  return data?.data || null;
}

// ✅ Danh sách chuyến chờ duyệt (PENDING + isVerified=false)
export async function fetchUnverifiedTrips(query = "") {
  const data = await request(`/api/trips/admin/trips/unverified?${query}`, {
    method: "GET",
  });
  return query ? data : data?.items || [];
}

// ✅ Duyệt chuyến (set isVerified=true)
export async function verifyTrip(tripId, note, driverIds, carType, fuelType, regions = [], resend = false, reinviteDriverId) {
  await flushDriverNoteDraft(tripId);
  const data = await request(`/api/trips/admin/trips/${tripId}/${resend ? "resend" : "verify"}`, {
    method: "POST",
    body: JSON.stringify({
      note,
      ...(regions.length ? { regions } : {}),
      ...(reinviteDriverId ? { reinviteDriverId } : {}),
      audienceMode: regions.length ? "AUDIENCE_FILTER" : fuelType ? "VEHICLE_FILTER" : ["ELECTRIC", "GASOLINE"].includes(carType) ? "FUEL_TYPE" : carType ? (driverIds === undefined ? "QUICK_CAR_TYPE" : "CAR_TYPE") : driverIds !== undefined ? "SELECTED" : "ALL",
      ...(["ELECTRIC", "GASOLINE"].includes(carType) ? { fuelType: carType } : carType ? { carType } : {}),
      ...(fuelType ? { fuelType } : {}),
      ...(driverIds !== undefined ? { driverIds } : {}),
    }),
  });
  return data?.trip;
}

// Resend without audience fields keeps the existing scope.
export function resendTripCurrentAudience(tripId) {
  return request(`/api/trips/admin/trips/${tripId}/resend`, { method: "POST", body: JSON.stringify({}) });
}

// ✅ Assigned trips (ACCEPTED / IN_PROGRESS / COMPLETED)
export async function fetchAssignedTrips(status, query = "") {
  const qs = new URLSearchParams(query); qs.set("status",status);
  const data = await request(`/api/trips/admin/trips/assigned?${qs}`, {
    method: "GET",
  });
  return query ? data : data?.trips || [];
}

export async function changeAssignedTripStatus(tripId, toStatus, note) {
  const data = await request(`/api/trips/admin/trips/${tripId}/change-status`, {
    method: "POST",
    body: JSON.stringify({ toStatus, note }),
  });
  return data;
}

export async function returnAssignedTripToReview(tripId, reason) {
  return request(`/api/admin/trips/${tripId}/driver-cancel-to-review`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function normalizeDisplayAddress(address) {
  if (!address || typeof address !== "string") {
    return "";
  }

  let raw = address.trim();
  if (!raw) {
    return "";
  }

  raw = raw
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\bTP\.\s*HCM\b/gi, "Hồ Chí Minh")
    .replace(/\bTP HCM\b/gi, "Hồ Chí Minh")
    .replace(/\bTP\.?\s*Hồ Chí Minh\b/gi, "Hồ Chí Minh")
    .replace(/\bHCM\b/gi, "Hồ Chí Minh")
    .replace(/\bTP\.\s*/gi, "Thành phố ")
    .trim();

  // Ví dụ: "4 Hẻm 33 Đặng Văn Ngữ" -> "33/4 Đặng Văn Ngữ"
  raw = raw.replace(
    /\b(\d+)\s*hẻm\s+(\d+(?:\/\d+)?)\b/gi,
    (_, hemSo, duongSo) => `${duongSo}/${hemSo}`,
  );

  return raw;
}

export async function fetchPendingCancelledTrips() {
  const data = await request("/api/admin/pending-trips/cancelled", {
    method: "GET",
  });
  return data?.items || data?.trips || [];
}

export async function manualAdjustTrip(tripId, payload) {
  const data = await request(`/api/admin/trips/${tripId}/manual-adjust`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  return data;
}

export async function updateAssignedTripSchedule(tripId, payload) {
  return request(`/api/admin/trips/${tripId}/schedule`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchAudienceCandidates(tripId) { return request(`/api/trips/admin/trips/${tripId}/audience-candidates`); }
