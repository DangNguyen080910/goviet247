import {tripListOrder} from "../shared/tripListSort.js";
import {userHistoryDates} from "../services/userHistoryDates.js";
import {adminTripPage, adminTripPageMeta} from "../services/adminTripPage.js";
import { isAwaitingPartnerCompletion, PARTNER_COMPLETION_LABEL } from "../shared/partnerTripCompletion.js";
import {assertVehicleServesTrip,driverTripVehicleWhere} from '../services/tripVehiclePolicy.js';
import {enqueueTripAutoApproval} from '../services/tripAutoApproval.js';
import { tripPagination, tripPage } from "../services/tripPagination.js";
import {recordTripEvent,makeTripEvent} from "../services/tripHistory.js";
import { parseAudienceRegions, matchesAudienceFilters } from '../shared/audienceFilters.js';
import { audienceRegionsForApproval, tripAudienceLabel } from '../shared/tripAudienceLabel.js';
import { dropoffIsRepresented, tripRoutePoints } from '../shared/tripRoute.js';
import { containsContactNumber } from '../shared/tripChat.js';
import {tripNotificationContent} from '../shared/tripNotificationContent.js';
import { getPartnerRiderContext, partnerRiderCompletionWhere } from "../services/partnerRiderAccess.js";
import { createAcceptanceChatNotices } from "../services/tripAcceptanceChat.js";
import { hasActiveTripContact } from "../shared/tripContact.js";
import { lockTripMilestones, recordTripMilestone } from "../services/tripMilestoneService.js";
import { adminTripMoney } from "../services/adminTripMoney.js";
import { audienceWhere, canDriverSeeTrip, parseAudience, audienceCarType } from '../services/tripAudiencePolicy.js';
import { emitDriverTripEvent } from '../services/tripAudience.js';
// Path: goviet247/apps/api/src/controllers/tripController.js
/// ======================================================
// Controller xử lý toàn bộ logic Trip cho cả Rider và Driver
// ======================================================

import { lockDriverProfile, lockTrip, assertTripAcceptanceAllowed, availableTripWhere } from "../services/tripAcceptancePolicy.js";
import { notifyBlockedTripAttempt } from "../services/blockedTripAttemptNotification.js";
import { loadDriverWalletHistory } from "../services/driverWalletHistory.js";
import { createMyDriverWithdrawRequest } from "./driverProfileController.js";
import { prisma } from "../utils/db.js";
import { estimateFareFromCoordinates } from "../services/fareService.js";
import {
  sendSms,
  sendNewTripToDrivers,
  sendTripStatusChangedToRider,
  sendSystemNotificationToDriver,
  sendAdminPushNotification,
} from "../services/notificationService.js";
import { calculateDriverFinanceSnapshot } from "../services/driverFinanceService.js";
import {
  emitRiderTripUpdate,
  getVerifiedRiderPhoneVariants,
  getTripRiderRecipientUserIds,
  phoneVariants,
  riderTripAccessWhere,
} from "../services/riderTripAccess.js";

// ======================================================
// Helpers
// ======================================================

const ACTIVE_DRIVER_TRIP_STATUSES = ["ACCEPTED", "CONTACTED", "IN_PROGRESS"];

/**
 * Việt: Lấy số giây delay mở nhận chuyến mới từ DriverConfig
 */
async function getNewTripAcceptDelaySeconds() {
  const config = await prisma.driverConfig.findFirst({
    orderBy: { id: "asc" },
    select: {
      newTripAcceptDelaySeconds: true,
    },
  });

  const seconds = Number(config?.newTripAcceptDelaySeconds ?? 10);

  if (!Number.isFinite(seconds) || seconds < 0) {
    return 10;
  }

  return Math.floor(seconds);
}

/**
 * Việt: Lấy config tài xế cần dùng ở driver app / accept trip
 */
async function getDriverConfigSnapshot() {
  const cfg = await prisma.driverConfig.findFirst({
    orderBy: { id: "asc" },
    select: {
      commissionPercent: true,
      driverVatPercent: true,
      driverPitPercent: true,
      driverVatBaseMode: true,
      driverPitBaseMode: true,
      maxActiveTrips: true,
      newTripAcceptDelaySeconds: true,
    },
  });

  return {
    commissionPercent: Number(cfg?.commissionPercent ?? 0),
    driverVatPercent: Number(cfg?.driverVatPercent ?? 0),
    driverPitPercent: Number(cfg?.driverPitPercent ?? 0),
    driverVatBaseMode: cfg?.driverVatBaseMode || "GROSS_TRIP_AMOUNT",
    driverPitBaseMode: cfg?.driverPitBaseMode || "GROSS_TRIP_AMOUNT",
    maxActiveTrips: Number(cfg?.maxActiveTrips ?? 1),
    newTripAcceptDelaySeconds: Number(cfg?.newTripAcceptDelaySeconds ?? 0),
  };
}

/**
 * Việt: Đếm số chuyến active hiện tại của 1 tài xế
 */
async function countDriverActiveTrips(driverId, tx = prisma) {
  if (!driverId) {
    return 0;
  }

  return tx.trip.count({
    where: {
      driverId,
      status: {
        in: ACTIVE_DRIVER_TRIP_STATUSES,
      },
      cancelledAt: null,
      partnerDriverFinishedAt: null,
    },
  });
}

/**
 * Việt: Tính thời điểm mở nhận chuyến cho driver
 */
async function buildDriverAcceptOpenAt() {
  const delaySeconds = await getNewTripAcceptDelaySeconds();

  if (delaySeconds <= 0) {
    return new Date();
  }

  return new Date(Date.now() + delaySeconds * 1000);
}

/**
 * Việt: Chuẩn hoá địa chỉ để hiển thị masked cho tab "Chưa tài xế"
 *
 * Mục tiêu:
 * - Không lộ số nhà / địa chỉ quá chi tiết trước khi tài xế nhận chuyến
 * - Vẫn đủ thông tin để tài xế quyết định có muốn nhận không
 *
 * Ví dụ:
 * - "33/4 Đặng Văn Ngữ, Phường 10, Quận Phú Nhuận, Hồ Chí Minh"
 *   -> "Quận Phú Nhuận, Hồ Chí Minh"
 * - "12 Nguyễn Huệ Quận 1 HCM"
 *   -> "Quận 1, Hồ Chí Minh"
 * - "Khách Sạn Đà Lạt 02 Trần Phú Đà Lạt"
 *   -> fallback lấy phần cuối phù hợp như "Đà Lạt"
 */
function normalizeDisplayAddress(address) {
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

function maskAddress(address) {
  const normalized = normalizeDisplayAddress(address);

  if (!normalized) {
    return "";
  }

  const parts = normalized
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (!parts.length) {
    return normalized;
  }

  const wardRegex =
    /\b(phường\s+[a-zà-ỹ0-9\s]+|xã\s+[a-zà-ỹ0-9\s]+|thị trấn\s+[a-zà-ỹ0-9\s]+)\b/i;

  const districtRegex =
    /\b(quận\s*\d+|quận\s+[a-zà-ỹ0-9\s]+|huyện\s+[a-zà-ỹ0-9\s]+|thị xã\s+[a-zà-ỹ0-9\s]+|thành phố\s+[a-zà-ỹ0-9\s]+)\b/i;

  let wardPart = "";
  let districtPart = "";
  let provincePart = parts[parts.length - 1] || "";

  // Phần cuối là tỉnh/thành, không xét lại như quận/huyện để tránh
  // "Thành phố Hồ Chí Minh" bị nhận nhầm thành districtPart.
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    const part = parts[i];

    if (!districtPart && districtRegex.test(part)) {
      districtPart = part.replace(/\s+/g, " ").trim();
      continue;
    }

    if (!wardPart && wardRegex.test(part)) {
      wardPart = part.replace(/\s+/g, " ").trim();
    }
  }

  provincePart = String(provincePart || "")
    .replace(/\s+/g, " ")
    .trim();

  // Fallback: nếu không bắt được quận/huyện bằng regex,
  // ưu tiên lấy phần ngay trước tỉnh/thành ở cuối địa chỉ
  // Ví dụ:
  // "499/11/33 Quang Trung, Phường 10, Gò Vấp, Hồ Chí Minh"
  // -> districtPart = "Gò Vấp"
  if (!districtPart && parts.length >= 3) {
    const fallbackDistrict = String(parts[parts.length - 2] || "")
      .replace(/\s+/g, " ")
      .trim();

    if (
      fallbackDistrict &&
      fallbackDistrict.toLowerCase() !== provincePart.toLowerCase() &&
      fallbackDistrict.toLowerCase() !== wardPart.toLowerCase()
    ) {
      districtPart = fallbackDistrict;
    }
  }

  if (wardPart && provincePart) {
    if (wardPart.toLowerCase() === provincePart.toLowerCase()) {
      return wardPart;
    }
    return `${wardPart}, ${provincePart}`;
  }

  // Địa chỉ hành chính mới không còn quận/huyện ở nhiều khu vực.
  // Chỉ dùng quận/huyện làm fallback cho dữ liệu địa chỉ cũ không có phường/xã.
  if (districtPart && provincePart) {
    if (districtPart.toLowerCase() === provincePart.toLowerCase()) {
      return districtPart;
    }
    return `${districtPart}, ${provincePart}`;
  }

  if (wardPart) {
    return wardPart;
  }

  if (districtPart) {
    return districtPart;
  }

  if (provincePart) {
    return provincePart;
  }

  if (parts.length >= 2) {
    return parts.slice(-2).join(", ");
  }

  return normalized;
}

/**
 * Việt: Không hiện lại bất kỳ thông tin cá nhân nào của khách trong lịch sử chuyến
 */
function maskRiderName() {
  return "Khách hàng";
}

/**
 * Việt: Không hiện lại số điện thoại khách trong lịch sử chuyến
 */
function maskRiderPhone() {
  return "";
}

/**
 * Việt: Serialize trip cho driver app theo từng scope
 *
 * scope:
 * - available: chuyến đang chờ nhận -> masked địa chỉ, không lộ thông tin khách
 * - active: chuyến tài xế đang xử lý -> full thông tin
 * - history: lịch sử chuyến -> masked lại địa chỉ, ẩn thông tin khách
 */
function serializeDriverTrip(trip, scope = "active", extra = {}) {
  const stops = Array.isArray(trip?.stops) ? trip.stops : [];

  const {partnerCompanyId, partnerCreatedById, partnerAssignedToId, partnerCompany, partnerCreatedBy, partnerAssignedTo, partnerCompanyName, partnerGreeting, partnerManagerName, partnerManagerPhone, partnerBookerName, partnerBookerPhone, ...safeTrip} = trip;
  const base = {
    ...safeTrip, ...extra,
    // Partner trips use in-app contact. Never use the booker as a passenger fallback.
    ...(partnerCompanyId ? { riderName: "", riderPhone: "" } : {}),
    dropoffAlreadyInRoute: dropoffIsRepresented(trip),
    isPartnerTrip:Boolean(partnerCompanyId),
    awaitingPartnerCompletion: isAwaitingPartnerCompletion(trip),
    // Keep partner identity private from drivers; the partner-trip badge remains visible.
    partnerCompanyName:scope === "active" && partnerCompanyId ? "Đối Tác" : null,
    partnerGreeting:scope === "active" ? partnerGreeting || null : null,
  };

  if (scope === "available") {
    const customerNote = String(trip?.note || "")
      .trim()
      .slice(0, 500);

    if (base.destinationService?.anchorAddress) base.destinationService = { ...base.destinationService, anchorAddress: maskAddress(base.destinationService.anchorAddress) };
    const maskedPickupAddress = maskAddress(trip.pickupAddress);
    const maskedDropoffAddress = maskAddress(trip.dropoffAddress);

    const buildAddressWithNote = (address) => {
      if (!customerNote) {
        return address;
      }

      return `${address}\n📝 Ghi chú khách: ${customerNote}`;
    };

    const mappedStops = stops.map((stop, index) => {
      const maskedAddress = maskAddress(stop.address);
      const isLastStop = index === stops.length - 1;

      const displayAddress =
        isLastStop && base.dropoffAlreadyInRoute && customerNote
          ? buildAddressWithNote(maskedAddress)
          : maskedAddress;

      return {
        ...stop,
        address: displayAddress,
        addressMasked: displayAddress,
      };
    });

    return {
      ...base,

      pickupAddress: maskedPickupAddress,
      pickupAddressMasked: maskedPickupAddress,

      dropoffAddress: buildAddressWithNote(maskedDropoffAddress),
      dropoffAddressMasked: buildAddressWithNote(maskedDropoffAddress),

      // App hiện tại có thể đang lấy điểm đến từ stops
      stops: mappedStops,

      riderName: "",
      riderPhone: "",
      riderNameMasked: maskRiderName(),
      riderPhoneMasked: maskRiderPhone(),

      note: customerNote || null,
    };
  }

  if (scope === "history") {
    if (base.destinationService?.anchorAddress) base.destinationService = { ...base.destinationService, anchorAddress: maskAddress(base.destinationService.anchorAddress) };
    return {
      ...base,
      pickupAddress: maskAddress(trip.pickupAddress),
      pickupAddressMasked: maskAddress(trip.pickupAddress),
      dropoffAddress: maskAddress(trip.dropoffAddress),
      dropoffAddressMasked: maskAddress(trip.dropoffAddress),
      stops: stops.map((stop) => ({
        ...stop,
        address: maskAddress(stop.address),
        addressMasked: maskAddress(stop.address),
      })),
      riderName: "",
      riderPhone: "",
      riderNameMasked: maskRiderName(),
      riderPhoneMasked: maskRiderPhone(),
    };
  }

  return {
    ...base,
    ...(stops.some(stop => Number(stop.seq) < 0) ? {
      dispatcherNoteOriginal: trip.dispatcherNote || null,
      dispatcherNote: [trip.dispatcherNote, tripRoutePoints(trip).map(point => `${point.label}: ${point.address}`).join("\n")].filter(Boolean).join("\n\n"),
    } : {}),
    partnerDispatcherName: hasActiveTripContact(trip.status) && partnerCompanyId &&
      partnerAssignedTo?.isActive && partnerAssignedTo.companyId === partnerCompanyId
      ? (containsContactNumber(partnerAssignedTo.displayName) ? null : String(partnerAssignedTo.displayName || "").trim() || null)
      : null,
    riderPhone: !partnerCompanyId && hasActiveTripContact(trip.status) ? trip.riderPhone || "" : "",
    pickupAddress: normalizeDisplayAddress(trip.pickupAddress),
    pickupAddressMasked: maskAddress(trip.pickupAddress),
    dropoffAddress: normalizeDisplayAddress(trip.dropoffAddress),
    dropoffAddressMasked: maskAddress(trip.dropoffAddress),
    stops: stops.map((stop) => ({
      ...stop,
      address: normalizeDisplayAddress(stop.address),
      addressMasked: maskAddress(stop.address),
    })),
    riderNameMasked: maskRiderName(),
    riderPhoneMasked: maskRiderPhone(),
  };
}

/**
 * Việt: Emit realtime cho driver app
 *
 * Mục tiêu:
 * - Nếu có driverId cụ thể -> báo cho room riêng driver:{userId}
 * - Đồng thời có thể báo room "drivers" để mọi tài xế refresh list available
 */
function emitTripChangedToDrivers(io, payload = {}) {
  if (!io) {
    return;
  }

  const {
    tripId,
    fromStatus = null,
    toStatus = null,
    driverId = null,
    previousDriverId = null,
    updatedAt = null,
    reason = null,
    refreshAvailable = true,
  } = payload;

  const eventPayload = {
    tripId: tripId || null,
    fromStatus,
    toStatus,
    driverId,
    previousDriverId,
    updatedAt,
    reason,
  };

  if (refreshAvailable) {
    emitDriverTripEvent(io, "trip:changed", eventPayload);
  }

  if (driverId) {
    io.to(`driver:${driverId}`).emit("trip:changed", eventPayload);
  }

  if (previousDriverId && previousDriverId !== driverId) {
    io.to(`driver:${previousDriverId}`).emit("trip:changed", eventPayload);
  }

  console.log(
    "[Socket] Emit trip:changed -> drivers",
    JSON.stringify(eventPayload),
  );
}

function buildRiderTripNotificationContent(trip, reason = "") {
  return tripNotificationContent(trip, reason);
}

function buildAdminTripStatusPushContent(trip, fromStatus, source) {
  const status = String(trip?.status || "").toUpperCase();
  const shortTripId = String(trip?.id || "").slice(-8).toUpperCase();
  const labels = {
    ACCEPTED: "Chưa liên hệ khách",
    CONTACTED: "Chưa đón khách",
    IN_PROGRESS: "Đang trên hành trình",
    COMPLETED: "Đã hoàn thành",
    CANCELLED: "Đã huỷ",
  };
  const label = isAwaitingPartnerCompletion(trip) ? PARTNER_COMPLETION_LABEL : labels[status] || status || "trạng thái mới";

  return {
    title: "🚘 Trạng thái chuyến thay đổi",
    body: `Chuyến #${shortTripId} đã chuyển sang ${label}.`,
    data: {
      type: "ADMIN_TRIP_STATUS_CHANGED",
      source,
      tripId: trip?.id || null,
      fromStatus: fromStatus || null,
      toStatus: status || null,
      status: status || null,
    },
  };
}

export async function createRiderTripNotification(tx, trip, options = {}) {
  const riderId = String(trip?.riderId || "").trim() || null;

  const reason = String(options?.reason || "").trim();
  const actorAdminId = options?.createdByAdminId || null;
  const content = buildRiderTripNotificationContent(trip, reason);

  if(trip.partnerCompanyId) {
    const ids=await getTripRiderRecipientUserIds(tx,trip);let first=null;
    for(const id of ids) {const notice=await tx.systemNotification.create({data:{audience:'RIDER',targetType:'USER',targetUserId:id,title:content.title,message:`${content.message} [tripId:${trip.id}]`,isActive:true,createdByAdminId:actorAdminId}});first ||= notice;}
    return first;
  }
  return tx.systemNotification.create({
    data: {
      audience: "RIDER",
      targetType: "USER",
      targetUserId: riderId,
      title: content.title,
      message: `${content.message} [tripId:${trip.id}]`,
      isActive: true,
      createdByAdminId: actorAdminId,
    },
  });
}

async function emitTripChangedToRider(io, payload = {}) {
  if (!io || !payload.tripId) return;
  try {
    const trip = await prisma.trip.findUnique({
      where: { id: payload.tripId },
      select: { id: true, riderId: true, riderPhone: true, status: true, updatedAt: true, partnerCompanyId:true,partnerCreatedById:true,partnerAssignedToId:true },
    });
    await emitRiderTripUpdate(io, prisma, trip, payload);
  } catch (error) {
    console.error("[RiderSocket] trip update error:", error);
  }
}

/**
 * Việt: Emit event chung để admin web reload toàn bộ badge / dashboard
 *
 * Dùng cho mọi thay đổi có thể ảnh hưởng sidebar badge:
 * - trip mới
 * - verify trip
 * - driver accept trip
 * - đổi status trip
 * - withdraw request mới
 */
function emitAdminDashboardChanged(io, payload = {}) {
  if (!io) return;

  const eventPayload = {
    source: payload.source || "unknown",
    tripId: payload.tripId || null,
    driverId: payload.driverId || null,
    status: payload.status || null,
    fromStatus: payload.fromStatus || null,
    toStatus: payload.toStatus || null,
    updatedAt: payload.updatedAt || new Date().toISOString(),
  };

  io.to("admins").emit("admin:dashboard_changed", eventPayload);

  console.log(
    "[Socket] Emit admin:dashboard_changed -> admins",
    JSON.stringify(eventPayload),
  );
}

// ======================================================
// 🧭 RIDER ACTIONS
// ======================================================

/**
 * POST /api/trips/estimate
 * Body: { pickupLat, pickupLng, dropoffLat, dropoffLng }
 * -> Trả về distanceKm + fare (không lưu vào DB)
 */
export async function estimateTrip(req, res) {
  try {
    const { pickupLat, pickupLng, dropoffLat, dropoffLng } = req.body;

    if (
      pickupLat == null ||
      pickupLng == null ||
      dropoffLat == null ||
      dropoffLng == null
    ) {
      return res.status(400).json({
        error: "pickupLat, pickupLng, dropoffLat, dropoffLng are required",
      });
    }

    const result = await estimateFareFromCoordinates(
      Number(pickupLat),
      Number(pickupLng),
      Number(dropoffLat),
      Number(dropoffLng),
    );

    return res.json({ success: true, data: result });
  } catch (err) {
    console.error("[Trip] estimateTrip error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

/**
 * POST /api/trips
 * Rider tạo trip mới.
 *
 * ⚠️ Lưu ý:
 * - Hiện tại route POST /api/trips đang handle create trực tiếp trong routes/trips.js (Day 21).
 * - Hàm này có thể là legacy. Tạm thời giữ để không phá code cũ.
 *
 * ✅ Nhưng để tránh “quên emit” trong trường hợp ai đó gọi nhầm vào controller,
 * mình thêm luôn emit admin:new_trip ở đây (an toàn).
 */
export async function createTrip(req, res) {
  try {
    const {
      pickupAddress,
      pickupLat,
      pickupLng,
      dropoffAddress,
      dropoffLat,
      dropoffLng,
      riderId: riderIdFromBody,
    } = req.body;

    const riderIdFromToken = req.user?.id;
    const riderId = riderIdFromToken || riderIdFromBody;

    if (!riderId) {
      return res.status(401).json({
        error: "riderId is required (either from token or body)",
      });
    }

    if (
      !pickupAddress ||
      pickupLat == null ||
      pickupLng == null ||
      !dropoffAddress ||
      dropoffLat == null ||
      dropoffLng == null
    ) {
      return res.status(400).json({
        error:
          "pickupAddress, pickupLat, pickupLng, dropoffAddress, dropoffLat, dropoffLng are required",
      });
    }

    const estimate = await estimateFareFromCoordinates(
      Number(pickupLat),
      Number(pickupLng),
      Number(dropoffLat),
      Number(dropoffLng),
    );

    const trip = await prisma.trip.create({
      data: {
        riderId,
        pickupAddress,
        pickupLat: Number(pickupLat),
        pickupLng: Number(pickupLng),
        dropoffAddress,
        dropoffLat: Number(dropoffLat),
        dropoffLng: Number(dropoffLng),
        distanceKm: estimate.distanceKm,
        fareEstimate: estimate.fare,
        status: "PENDING",
        isVerified: false,
      },
    });

    const io = req.app?.get?.("io");
    if (io) {
      io.to("admins").emit("admin:new_trip", {
        tripId: trip.id,
        status: trip.status,
        createdAt: trip.createdAt,
      });

      emitAdminDashboardChanged(io, {
        source: "create_trip",
        tripId: trip.id,
        status: trip.status,
        updatedAt: trip.createdAt,
      });

      await emitTripChangedToRider(io, {
        riderId: trip.riderId || null,
        tripId: trip.id,
        fromStatus: null,
        toStatus: trip.status,
        updatedAt: trip.createdAt,
        reason: "create_trip",
      });

      console.log("[Socket] emitted admin:new_trip (controller):", trip.id);
    }

    return res.status(201).json({
      success: true,
      data: { trip, estimate },
    });
  } catch (err) {
    console.error("[Trip] createTrip error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

/**
 * GET /api/trips/my
 * -> Customer xem lịch sử chuyến đi của chính mình
 */
export async function listMyCustomerTrips(req, res) {
  try {
    const riderId = req.user?.uid || req.user?.id;

    if (!riderId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const phoneNumbers = await getVerifiedRiderPhoneVariants(prisma, riderId);
    const pagination = tripPagination(req.query);
    const scope = req.query.scope;
    const terminal = ["COMPLETED", "CANCELLED"];
    if(typeof req.query.activitySince==="string"){
      const since=new Date(req.query.activitySince);
      if(!Number.isFinite(+since))return res.status(400).json({success:false,message:"Thời gian không hợp lệ."});
      const unreadCount=await prisma.trip.count({where:{AND:[riderTripAccessWhere(riderId,phoneNumbers),{updatedAt:{gt:since}},{OR:[{status:{in:["ACCEPTED","CONTACTED","IN_PROGRESS","COMPLETED","CANCELLED"]}},{status:"PENDING",OR:[{isVerified:true},{verifiedAt:{not:null}}]}]}]}});
      return res.json({success:true,unreadCount});
    }
    const where = { AND: [riderTripAccessWhere(riderId, phoneNumbers),
      ...(scope === "history" ? [{status:{in:terminal}},userHistoryDates(req.query)] : scope === "active" ? [{status:{notIn:terminal}}] : scope === "all" && !req.query.tripId ? [{OR:[{status:{notIn:terminal}},{status:{in:terminal},...userHistoryDates(req.query)}]}] : []),
      ...(typeof req.query.tripId === "string" ? [{id:req.query.tripId}] : [])] };
    const rows = await prisma.trip.findMany({
      where,
      orderBy: req.query.sort ? tripListOrder(req.query,{allowed:["created","pickupTime","price","distance","updated","cancelled"]}) : [{createdAt:"desc"},{id:"desc"}],
      include: {
        driver: {
          select: {
            driverProfile: {
              select: {
                vehicleBrand: true,
                vehicleColor: true,
                vehicleModel: true,
                vehicleYear: true,
                plateNumber: true,
              },
            },
          },
        },
        stops: {
          orderBy: { seq: "asc" },
          select: {
            id: true,
            seq: true,
            address: true,
          },
        },
      },
      ...(pagination?.args || {}),
    });
    const page = tripPage(rows, pagination);
    const trips = page.items;
    const awaitingIds = trips.filter(isAwaitingPartnerCompletion).map(trip => trip.id);
    const canConfirmIds = new Set();
    if (awaitingIds.length) {
      const allowed = await prisma.trip.findMany({
        where: { AND: [{ id: { in: awaitingIds } }, partnerRiderCompletionWhere(phoneNumbers)] },
        select: { id: true },
      });
      for (const trip of allowed) canConfirmIds.add(trip.id);
    }

    return res.json({
      success: true,
      nextCursor:page.nextCursor, hasMore:page.hasMore,
    items: trips.map(({ driver, dispatcherNote, verifiedNote, autoApprovalReviewReason, ...trip }) => ({
        ...trip,
        canManage: Boolean(trip.partnerCompanyId) || trip.riderId === riderId,
        awaitingPartnerCompletion: isAwaitingPartnerCompletion(trip),
        canConfirmPartnerCompletion: canConfirmIds.has(trip.id),
        creatorName:trip.partnerCompanyId ? trip.partnerManagerName : undefined,
        creatorPhone:trip.partnerCompanyId ? trip.partnerManagerPhone : undefined,
        riderName:trip.partnerCompanyId ? trip.partnerBookerName : trip.riderName,
        riderPhone:trip.partnerCompanyId ? trip.partnerBookerPhone : trip.riderPhone,
        driverVehicle: hasActiveTripContact(trip.status) && driver?.driverProfile
          ? {
              vehicleBrand: driver.driverProfile.vehicleBrand,
              vehicleColor: driver.driverProfile.vehicleColor,
              vehicleModel: driver.driverProfile.vehicleModel,
              vehicleYear: driver.driverProfile.vehicleYear,
              plateNumber: driver.driverProfile.plateNumber,
            }
          : null,
      })),
    });
  } catch (e) {
    if (e.status === 400) return res.status(400).json({success:false,message:e.message});
    console.error("[Trip] listMyCustomerTrips error:", e);
    return res.status(500).json({
      success: false,
      message: "Failed to list customer trips",
    });
  }
}

/**
 * GET /api/trips/:id
 * -> Rider xem chi tiết chuyến đi
 */
export async function getTripById(req, res) {
  try {
    const { id } = req.params;
    const trip = await prisma.trip.findUnique({
      where: { id },
      include: { stops: { orderBy: { seq: "asc" } }, partnerAssignedTo: { select: { displayName: true, phone: true, isActive: true, companyId: true } } },
    });
    const userId = req.user?.id || req.user?.uid;
    const phoneNumbers = await getVerifiedRiderPhoneVariants(prisma, userId);
    const tripPhoneNumbers = phoneVariants(trip?.riderPhone);
    const canViewAsPassenger = !trip?.partnerCompanyId && tripPhoneNumbers.some((phone) => phoneNumbers.includes(phone));

    const partnerContext=await getPartnerRiderContext(prisma,trip,phoneNumbers);
    if (!trip || (trip.riderId !== userId && !canViewAsPassenger && !partnerContext && trip.driverId !== userId)) return res.status(404).json({ error: "Trip not found" });
    const { dispatcherNote, verifiedNote, autoApprovalReviewReason, partnerAssignedTo, hiddenDriverIds, ...publicTrip } = trip;
    const data = trip.driverId === userId ? serializeDriverTrip({ ...publicTrip, dispatcherNote, partnerAssignedTo }, ["COMPLETED", "CANCELLED"].includes(trip.status) ? "history" : "active") : {...publicTrip,...(partnerContext ? {riderName:trip.partnerBookerName,riderPhone:trip.partnerBookerPhone,creatorName:trip.partnerManagerName,creatorPhone:trip.partnerManagerPhone,canManage:true}: {})};
    return res.json({ success: true, data });
  } catch (err) {
    console.error("[Trip] getTripById error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

// ======================================================
// 🚗 DRIVER ACTIONS
// ======================================================

/**
 * GET /api/trips/driver/available
 * -> Driver xem danh sách các chuyến đang chờ nhận
 */
export async function listAvailableTrips(req, res) {
  const serverReceivedAt = new Date().toISOString();
  // Availability must never be served from an old HTTP cache.
  res.set?.("Cache-Control", "no-store");
  try {
    const config = await getDriverConfigSnapshot();
    const now = new Date();

    const driverId=req.user.id || req.user.uid;
    const vehicle=await prisma.driverProfile.findUnique({where:{userId:driverId},select:{vehicleType:true,vehicleFuelType:true}});
    const pagination = tripPagination(req.query);
    const rows = await prisma.trip.findMany({
      where: {
        status: "PENDING",
        isVerified: true,
        verifiedAt: { not: null },
        ...audienceWhere(driverId),
        ...driverTripVehicleWhere(vehicle),
        driverId: null,
        cancelledAt: null,
      },
      orderBy: [{ verifiedAt: "desc" }, {id:"desc"}],
      ...(pagination?.args || {}),
      include: {
        stops: {
          orderBy: { seq: "asc" },
          select: {
            id: true,
            seq: true,
            address: true,
          },
        },
      },
    });
    const page = tripPage(rows, pagination);
    const trips = page.items;

    const data = trips.map((t) => {
      const openAt = t.driverAcceptOpenAt
        ? new Date(t.driverAcceptOpenAt)
        : new Date(
            new Date(t.verifiedAt).getTime() +
              config.newTripAcceptDelaySeconds * 1000,
          );

      const locked = now < openAt;

      const finance = calculateDriverFinanceSnapshot({
        totalPrice: t.totalPrice,
        commissionPercent: config.commissionPercent,
        driverVatPercent: config.driverVatPercent,
        driverPitPercent: config.driverPitPercent,
        driverVatBaseMode: config.driverVatBaseMode,
        driverPitBaseMode: config.driverPitBaseMode,
      });

      return serializeDriverTrip(
        {
          id: t.id,
          partnerCompanyId: t.partnerCompanyId,
          audienceLabel: tripAudienceLabel(t),
          pickupAddress: t.pickupAddress,
          dropoffAddress: t.dropoffAddress,
          stops: t.stops || [],
          distanceKm: Number(t.distanceKm || 0),
          pickupTime: t.pickupTime,
          returnTime: t.returnTime || null,
          destinationService: t.destinationService,
          holidaySurcharge: t.holidaySurcharge,
          totalPrice: t.totalPrice,
          carType: t.carType,
          fuelPreference: t.fuelPreference,
          direction: t.direction,
          note: t.note || null,
          dispatcherNote: t.dispatcherNote || null,
          status: t.status,
          createdAt: t.createdAt,
          verifiedAt: t.verifiedAt,
          updatedAt: t.updatedAt,
          driverAcceptOpenAt: openAt,

          commissionAmount:
            t.commissionAmountSnapshot ?? finance.commissionAmount,
          driverVatAmount: t.driverVatAmountSnapshot ?? finance.driverVatAmount,
          driverPitAmount: t.driverPitAmountSnapshot ?? finance.driverPitAmount,
          driverTaxTotal: t.driverTaxTotalSnapshot ?? finance.driverTaxTotal,
          requiredWalletAmount:
            t.requiredWalletAmountSnapshot ?? finance.requiredWalletAmount,
          driverReceive: t.driverReceiveSnapshot ?? finance.driverReceiveAmount,

          locked,
          unlockAt: openAt,
        },
        "available",
      );
    });

    return res.json({
      success: true,
      nextCursor:page.nextCursor, hasMore:page.hasMore,
      serverReceivedAt,
      serverTime: new Date().toISOString(),
      items: data,
    });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({success:false,message:err.message});
    console.error("listAvailableTrips error:", err);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy danh sách chuyến",
    });
  }
}

/**
 * POST /api/trips/driver/accept
 * Body: { tripId }
 * -> Driver nhận chuyến
 * -> Driver huỷ chuyến
 */
export async function acceptTrip(req, res) {
  try {
    const tripId = String(req.body?.tripId || "").trim();
    const driverId = req.user?.id || req.user?.uid || null;

    const swipe=req.body?.swipe;
    if(swipe && (swipe.id!==tripId || !req.body.expectedUpdatedAt)){
      return res.status(409).json({success:false,code:"TRIP_CHANGED",message:"Vui lòng xem lại chuyến trước khi nhận."});
    }
    console.log("[acceptTrip] tripId =", tripId);
    console.log("[acceptTrip] req.user =", req.user);
    console.log("[acceptTrip] driverId =", driverId);

    if (!tripId) {
      return res.status(400).json({
        success: false,
        message: "Thiếu mã chuyến",
      });
    }

    if (!driverId) {
      return res.status(401).json({
        success: false,
        code: "AUTH_REQUIRED", message: "Phiên đăng nhập đã hết hạn. Anh/chị vui lòng đăng nhập lại để nhận chuyến.",
      });
    }

    const config = await getDriverConfigSnapshot();

    const result = await prisma.$transaction(async (tx) => {
      await lockDriverProfile(tx, driverId);
      const driverProfile = await tx.driverProfile.findUnique({
        where: { userId: driverId },
        select: {
          id: true,
          userId: true,
          status: true,
          balance: true,
          tripAcceptBlocked: true,
          vehicleFuelType: true,
          vehicleType: true,
          fullName: true,
          user: { select: { displayName: true, phones: { orderBy: { createdAt: "desc" }, take: 1, select: { e164: true } } } },
        },
      });

      if (!driverProfile) {
        throw Object.assign(new Error("Chưa tìm thấy hồ sơ tài xế. Vui lòng kiểm tra mục Hồ sơ tài xế hoặc liên hệ GoViet247."), { code: "DRIVER_PROFILE_MISSING", statusCode: 409 });
      }

      assertTripAcceptanceAllowed(driverProfile);

      if (driverProfile.status !== "VERIFIED") {
        throw Object.assign(new Error("Hồ sơ tài xế chưa ở trạng thái được phép nhận chuyến. Vui lòng kiểm tra mục Hồ sơ tài xế hoặc liên hệ GoViet247."), { code: "DRIVER_NOT_VERIFIED", statusCode: 409 });
      }

      await lockTrip(tx, tripId);
      const trip = await tx.trip.findUnique({
        where: { id: tripId },
      });

      if (!trip) {
        throw Object.assign(new Error("Chuyến này không còn trong danh sách. Anh/chị vui lòng chọn chuyến khác."), { code: "TRIP_NOT_FOUND", statusCode: 409 });
      }

      if (!canDriverSeeTrip(trip, driverId)) throw Object.assign(new Error("Chuyến này hiện không còn mở nhận cho tài khoản của anh/chị. Vui lòng tải lại danh sách hoặc chọn chuyến khác."), { code: "TRIP_NOT_AVAILABLE", statusCode: 409 });
      if (trip.status === "CANCELLED" || trip.cancelledAt) {
        throw Object.assign(new Error("Chuyến này đã bị huỷ nên không thể nhận. Danh sách chuyến sẽ được cập nhật lại."), { code: "TRIP_CANCELLED", statusCode: 409 });
      }
      if (trip.driverId) {
        const own = trip.driverId === driverId;
        throw Object.assign(new Error(own
          ? "Anh/chị đã nhận chuyến này. Vui lòng xem trong Đơn của tôi."
          : "Chuyến này đã được tài xế khác nhận trước. Anh/chị vui lòng chọn chuyến khác."), { code: own ? "TRIP_ALREADY_YOURS" : "TRIP_ALREADY_ACCEPTED", statusCode: 409 });
      }
      if (trip.status !== "PENDING") {
        throw Object.assign(new Error("Chuyến này hiện không còn mở nhận. Anh/chị vui lòng chọn chuyến khác."), { code: "TRIP_NOT_AVAILABLE", statusCode: 409 });
      }
      if (!trip.isVerified || !trip.verifiedAt) {
        throw Object.assign(new Error("Chuyến này chưa được Admin duyệt mở nhận. Anh/chị vui lòng chọn chuyến khác hoặc chờ cập nhật."), { code: "TRIP_NOT_APPROVED", statusCode: 409 });
      }

      if ((swipe && (Number(swipe.price)!==Number(trip.totalPrice) || Date.parse(swipe.pickup)!==new Date(trip.pickupTime).getTime())) ||
          (req.body?.expectedUpdatedAt && new Date(req.body.expectedUpdatedAt).getTime() !== new Date(trip.updatedAt).getTime())) {
        throw Object.assign(new Error("Thông tin chuyến vừa thay đổi. Vui lòng xem lại giá và lộ trình trước khi nhận."), {code:"TRIP_CHANGED", statusCode:409});
      }
      if (trip.driverAcceptOpenAt) {
        const now = new Date();
        const openAt = new Date(trip.driverAcceptOpenAt);

        if (now < openAt) {
          throw Object.assign(new Error("Chuyến chưa mở nhận. Anh/chị vui lòng chờ hết thời gian đếm ngược rồi bấm nhận."), { code: "TRIP_NOT_OPEN", statusCode: 409 });
        }
      }

      assertVehicleServesTrip(trip,driverProfile);

      const activeTripCount = await countDriverActiveTrips(driverId, tx);
      if (activeTripCount >= config.maxActiveTrips) {
        throw Object.assign(new Error(
          `Anh/chị đang có đủ ${config.maxActiveTrips} chuyến chưa hoàn thành. Vui lòng hoàn thành chuyến đang nhận trước khi nhận thêm.`,
        ), { code: "ACTIVE_TRIP_LIMIT", statusCode: 409 });
      }

      const finance = calculateDriverFinanceSnapshot({
        totalPrice: trip.totalPrice,
        commissionPercent: config.commissionPercent,
        driverVatPercent: config.driverVatPercent,
        driverPitPercent: config.driverPitPercent,
        driverVatBaseMode: config.driverVatBaseMode,
        driverPitBaseMode: config.driverPitBaseMode,
      });

      if (driverProfile.balance < finance.requiredWalletAmount) {
        const currentBalance = Number(driverProfile.balance || 0);
        const requiredWalletAmount = Number(finance.requiredWalletAmount || 0);
        const missingAmount = Math.max(
          0,
          requiredWalletAmount - currentBalance,
        );

        const err = new Error(`Ví còn ${currentBalance.toLocaleString("vi-VN")}đ, chuyến này cần ${requiredWalletAmount.toLocaleString("vi-VN")}đ. Anh/chị cần nạp thêm ${missingAmount.toLocaleString("vi-VN")}đ để nhận chuyến.`);
        err.code = "INSUFFICIENT_BALANCE";
        err.statusCode = 400;
        err.data = {
          currentBalance,
          requiredWalletAmount,
          missingAmount,
        };

        throw err;
      }

      const commissionAmount = Number(finance.commissionAmount || 0);
      const vatAmount = Number(finance.driverVatAmount || 0);
      const pitAmount = Number(finance.driverPitAmount || 0);
      const totalHoldAmount = commissionAmount + vatAmount + pitAmount;

      if (totalHoldAmount !== Number(finance.requiredWalletAmount || 0)) {
        throw new Error("Snapshot tài chính không hợp lệ");
      }

      const walletHoldId = `${tripId}:${Number(trip.version || 0) + 1}`;
      const balanceBefore = Number(driverProfile.balance || 0);
      const balanceAfterCommission = balanceBefore - commissionAmount;
      const balanceAfterVat = balanceAfterCommission - vatAmount;
      const balanceAfterPit = balanceAfterVat - pitAmount;

      await tx.driverProfile.update({
        where: { id: driverProfile.id },
        data: {
          balance: balanceAfterPit,
        },
      });

      if (commissionAmount > 0) {
        await tx.driverWalletTransaction.create({
          data: {
            driverProfileId: driverProfile.id,
            type: "COMMISSION_HOLD",
            amount: -commissionAmount,
            balanceBefore,
            balanceAfter: balanceAfterCommission,
            note: `Phí môi giới cho chuyến ${tripId}`,
            tripId,
            walletHoldId,
          },
        });
      }

      if (vatAmount > 0) {
        await tx.driverWalletTransaction.create({
          data: {
            driverProfileId: driverProfile.id,
            type: "DRIVER_VAT_HOLD",
            amount: -vatAmount,
            balanceBefore: balanceAfterCommission,
            balanceAfter: balanceAfterVat,
            note: `VAT tài xế cho chuyến ${tripId}`,
            tripId,
            walletHoldId,
          },
        });
      }

      if (pitAmount > 0) {
        await tx.driverWalletTransaction.create({
          data: {
            driverProfileId: driverProfile.id,
            type: "DRIVER_PIT_HOLD",
            amount: -pitAmount,
            balanceBefore: balanceAfterVat,
            balanceAfter: balanceAfterPit,
            note: `PIT tài xế cho chuyến ${tripId}`,
            tripId,
            walletHoldId,
          },
        });
      }

      const acceptedAt = new Date();

      const updated = await tx.trip.update({
        where: availableTripWhere(tripId, acceptedAt),
        data: {
          version: { increment: 1 },
          status: "ACCEPTED",
          driverId,
          acceptedAt,
          walletHoldId,

          commissionPercentSnapshot: finance.commissionPercent,
          commissionAmountSnapshot: finance.commissionAmount,

          driverVatPercentSnapshot: finance.driverVatPercent,
          driverVatBaseModeSnapshot: finance.driverVatBaseMode,
          driverVatAmountSnapshot: finance.driverVatAmount,

          driverPitPercentSnapshot: finance.driverPitPercent,
          driverPitBaseModeSnapshot: finance.driverPitBaseMode,
          driverPitAmountSnapshot: finance.driverPitAmount,

          driverTaxTotalSnapshot: finance.driverTaxTotal,
          requiredWalletAmountSnapshot: finance.requiredWalletAmount,
          driverReceiveSnapshot: finance.driverReceiveAmount,
        },
      });

      await recordTripEvent(tx, updated, {
        kind: "ACCEPTED", fromStatus: trip.status, toStatus: "ACCEPTED",
        ...(swipe ? {deviceReport:{
          startedId:swipe.id, requestedId:tripId,
          startedAt:typeof swipe.startedAt==="string" && Number.isFinite(Date.parse(swipe.startedAt)) ? new Date(swipe.startedAt).toISOString():null,
          sentAt:typeof swipe.sentAt==="string" && Number.isFinite(Date.parse(swipe.sentAt)) ? new Date(swipe.sentAt).toISOString():null,
          os:["ios","android","web"].includes(swipe.os)?swipe.os:"—",
          appVersion:String(swipe.appVersion || "").replace(/[^0-9a-z.-]/gi,"").slice(0,32),
          charged:totalHoldAmount,
        }} : {}),
        actorRole: "DRIVER", actorId: driverId,
        driver: { ...driverProfile.user, driverProfile },
      });
      await createAcceptanceChatNotices(tx, updated);

      const riderNotification = await createRiderTripNotification(tx, updated, {
        reason: "driver_accept_trip",
      });

      return {
        trip: updated,
        riderNotification,
        wallet: {
          balanceBefore,
          balanceAfter: balanceAfterPit,
          commissionAmount,
          driverVatAmount: vatAmount,
          driverPitAmount: pitAmount,
          requiredWalletAmount: totalHoldAmount,
          driverReceive: Number(finance.driverReceiveAmount || 0),
        },
        realtime: {
          tripId: updated.id,
          driverId,
          fromStatus: trip.status,
          toStatus: updated.status,
          updatedAt: updated.updatedAt || acceptedAt,
        },
      };
    });

    // Return the committed assignment without waiting for external push delivery.
    const response = res.json({
      success: true,
      trip: serializeDriverTrip(result.trip, "active"),
      wallet: result.wallet,
      message: "Nhận chuyến thành công",
    });

    try {
      const io = req.app?.get?.("io");
      if (io) {
        io.to("admins").emit("admin:trip_accepted", {
          tripId: result.realtime.tripId,
          driverId: result.realtime.driverId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
        });

        emitAdminDashboardChanged(io, {
          source: "driver_accept_trip",
          tripId: result.realtime.tripId,
          driverId: result.realtime.driverId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          status: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
        });

        emitTripChangedToDrivers(io, {
          tripId: result.realtime.tripId,
          driverId: result.realtime.driverId,
          previousDriverId: null,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
          reason: "driver_accept_trip",
          refreshAvailable: true,
        });

        await emitTripChangedToRider(io, {
          riderId: result.trip?.riderId || null,
          tripId: result.realtime.tripId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
          reason: "driver_accept_trip",
        });

        if (result.riderNotification && result.trip?.riderId) {
          io.to(`rider:${result.trip.riderId}`).emit(
            "rider:notification_changed",
            {
              source: "driver_accept_trip",
              audience: "RIDER",
              targetUserId: result.trip.riderId,
              notificationId: result.riderNotification.id,
              tripId: result.trip.id,
              updatedAt:
                result.riderNotification.updatedAt ||
                result.riderNotification.createdAt,
            },
          );
        }

        console.log(
          `[Socket] Emit admin:trip_accepted + admin:dashboard_changed + trip:changed (${result.realtime.tripId})`,
        );
      }

    } catch (socketError) {
      console.error("[acceptTrip] post-commit socket error:", socketError);
    }

    try {
      await sendAdminPushNotification({
        title: "✅ Tài xế đã nhận chuyến",
        body: `Chuyến #${String(result.trip?.id || "")
          .slice(-8)
          .toUpperCase()} vừa có tài xế nhận.`,
        data: {
          source: "driver_accept_trip",
          tripId: result.trip?.id || null,
          status: result.trip?.status || null,
        },
      });
    } catch (pushError) {
      console.error("[acceptTrip] push admin error:", pushError);
    }

    try {
      await sendTripStatusChangedToRider(result.trip, {
        reason: "driver_accept_trip",
      });
    } catch (pushError) {
      console.error("[acceptTrip] push rider error:", pushError);
    }

    return response;
  } catch (err) {
    console.error("acceptTrip error:", err);
    if (err.code === "TRIP_ACCEPT_UNAVAILABLE") {
      await notifyBlockedTripAttempt({
        io: req.app?.get?.("io"),
        driverId: req.user?.id || req.user?.uid,
        tripId: String(req.body?.tripId || "").trim(),
      });
    }
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code === "P2025" ? "TRIP_CHANGED" : err.code,
      message: err.code === "P2025" ? "Chuyến vừa thay đổi. Vui lòng kiểm tra Đơn của tôi và tải lại danh sách trước khi thử lại." : err.message || "Nhận chuyến thất bại",
      data: err.data || null,
    });
  }
}

export async function cancelDriverTrip(req, res) {
  try {
    const tripId = String(req.body?.tripId || "").trim();
    const driverUserId = req.user?.id || req.user?.uid || null;

    const cancelNote=typeof req.body?.reason==="string" ? req.body.reason.trim().slice(0,300) : "";
    console.log("[cancelDriverTrip] tripId =", tripId);
    console.log("[cancelDriverTrip] req.user =", req.user);
    console.log("[cancelDriverTrip] driverUserId =", driverUserId);

    if (!tripId) {
      return res.status(400).json({
        success: false,
        message: "Thiếu mã chuyến",
      });
    }

    if (!driverUserId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const config = await getDriverConfigSnapshot();

    const result = await prisma.$transaction(async (tx) => {
      await lockDriverProfile(tx, driverUserId);
      await lockTrip(tx, tripId);
      const trip = await tx.trip.findUnique({
        where: { id: tripId },
        include: {
          driver: {
            include: {
              phones: {
                orderBy: { createdAt: "desc" },
                take: 1,
              },
              driverProfile: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          },
        },
      });

      if (!trip) {
        throw new Error("Không tìm thấy chuyến");
      }

      if (!trip.driverId || trip.driverId !== driverUserId) {
        throw new Error("Bạn không phải tài xế đang giữ chuyến này");
      }

      if (!["ACCEPTED", "CONTACTED"].includes(trip.status)) {
        throw new Error(
          "Chỉ được huỷ chuyến khi đang ở trạng thái đã nhận hoặc đã liên hệ",
        );
      }

      const driverProfile = await tx.driverProfile.findUnique({
        where: { userId: driverUserId },
        select: {
          id: true,
          userId: true,
          balance: true,
          status: true,
          fullName: true,
        },
      });

      if (!driverProfile) {
        throw new Error("Không tìm thấy hồ sơ tài xế");
      }

      const commissionAmount = Number(trip.commissionAmountSnapshot || 0);
      const vatAmount = Number(trip.driverVatAmountSnapshot || 0);
      const pitAmount = Number(trip.driverPitAmountSnapshot || 0);

      const penaltyAmount =
        Number(trip.requiredWalletAmountSnapshot || 0) ||
        commissionAmount + vatAmount + pitAmount;

      const balanceAfterPenalty = Number(driverProfile.balance || 0);
      const balanceBeforePenalty = balanceAfterPenalty + penaltyAmount;

      const now = new Date();
      const reopenAt = new Date(
        now.getTime() + Number(config.newTripAcceptDelaySeconds || 0) * 1000,
      );

      const driverNameSnapshot =
        trip.driver?.driverProfile?.fullName ||
        trip.driver?.displayName ||
        trip.driver?.phones?.[0]?.e164 ||
        null;

      const driverPhoneSnapshot = trip.driver?.phones?.[0]?.e164 || null;

      let penaltyLog = null;
      let penaltyWalletTxn = null;

      if (penaltyAmount > 0) {
        penaltyLog = await tx.driverTripPenaltyLog.create({
          data: {
            tripId: trip.id,
            driverId: driverUserId,
            driverProfileId: driverProfile.id,
            driverNameSnapshot,
            driverPhoneSnapshot,
            tripStatusSnapshot: trip.status,
            verifiedByIdSnapshot: trip.verifiedById || null,
            verifiedAtSnapshot: trip.verifiedAt || null,
            penaltyAmount,
            status: "APPROVED",
            approvedAt: now,
            approvedByAdminId: null,
          },
        });

        penaltyWalletTxn = await tx.driverWalletTransaction.create({
          data: {
            driverProfileId: driverProfile.id,
            type: "TRIP_CANCEL_PENALTY",
            walletHoldId: trip.walletHoldId || null,
            amount: -penaltyAmount,
            balanceBefore: balanceBeforePenalty,
            balanceAfter: balanceAfterPenalty,
            note: `Phạt huỷ chuyến ${trip.id}`,
            tripId: trip.id,
          },
        });
      }

      await recordTripEvent(tx, trip, {
        kind: "DRIVER_CANCELLED", fromStatus: trip.status, toStatus: "PENDING",
        actorRole: "DRIVER", actorId: driverUserId, reason: cancelNote || "Tài xế huỷ chuyến",
        resolution: "PENALTY_AND_REVIEW",
      });
      const updatedTrip = await tx.trip.update({
        where: { id: trip.id, driverId: driverUserId, status: trip.status },
        data: {
          version: { increment: 1 },
          status: "PENDING",
          driverId: null,
          hiddenDriverIds: [...new Set([...(trip.hiddenDriverIds || []), driverUserId])],
          chatVisibleFrom: new Date(),
          acceptedAt: null, walletHoldId: null,

          isVerified: false,
          verifiedAt: null,
          verifiedById: null,
          verifiedNote: "Driver huỷ chuyến",
          autoApprovalReviewReason: null,

          driverAcceptOpenAt: null,

          cancelledAt: null,
          cancelReason: "Driver huỷ chuyến",

          commissionPercentSnapshot: null,
          commissionAmountSnapshot: null,

          driverVatPercentSnapshot: null,
          driverPitPercentSnapshot: null,
          driverVatBaseModeSnapshot: null,
          driverPitBaseModeSnapshot: null,
          driverVatAmountSnapshot: null,
          driverPitAmountSnapshot: null,
          driverTaxTotalSnapshot: null,
          requiredWalletAmountSnapshot: null,
          driverReceiveSnapshot: null,
        },
      });

      await enqueueTripAutoApproval(tx, updatedTrip, 'REQUEUE');

      await tx.tripChatMessage.create({data:{tripId:trip.id,senderId:'system-assignment',senderRole:'SYSTEM',senderLabel:'Lịch sử phân công',clientId:`release_${trip.id}_${trip.version}`,kind:'TEXT',audience:'ADMIN',pushDoneAt:new Date(),text:`Kết thúc lượt tài xế ${driverUserId}. Hội thoại phía trên được lưu riêng cho Admin. Lý do: ${"Tài xế huỷ chuyến"}`}});
      const riderNotification = await createRiderTripNotification(
        tx,
        updatedTrip,
        {
          reason: "driver_cancel_trip",
        },
      );

      const driverNotification = await tx.systemNotification.create({
        data: {
          audience: "DRIVER",
          targetType: "USER",
          targetUserId: driverUserId,
          title: "Đã hủy chuyến",
          message: penaltyAmount > 0
            ? `Chuyến #${trip.id.slice(-8).toUpperCase()}. Phạt hủy chuyến: ${penaltyAmount.toLocaleString("vi-VN")}đ, giữ từ phí nhận chuyến.`
            : `Chuyến #${trip.id.slice(-8).toUpperCase()} đã hủy.`,
          isActive: true,
          createdByAdminId: null,
        },
      });

      return {
        trip: updatedTrip,
        penaltyLog,
        penaltyWalletTxn,
        penalty: {
          amount: penaltyAmount,
          balanceBefore: balanceBeforePenalty,
          balanceAfter: balanceAfterPenalty,
          reopenAt,
        },
        driverNotification,
        riderNotification,
        realtime: {
          tripId: updatedTrip.id,
          driverId: null,
          previousDriverId: driverUserId,
          fromStatus: trip.status,
          toStatus: updatedTrip.status,
          updatedAt: updatedTrip.updatedAt || now,
          reason: "driver_cancel_trip",
        },
      };
    });

    const io = req.app?.get?.("io");
    try {
      if (io) {
        io.to("admins").emit("admin:trip_status_changed", {
          tripId: result.realtime.tripId,
          driverId: result.realtime.driverId,
          previousDriverId: result.realtime.previousDriverId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
          reason: result.realtime.reason,
        });

        emitAdminDashboardChanged(io, {
          source: "driver_cancel_trip",
          tripId: result.realtime.tripId,
          driverId: result.realtime.driverId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          status: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
        });

        emitTripChangedToDrivers(io, {
          tripId: result.realtime.tripId,
          driverId: result.realtime.driverId,
          previousDriverId: result.realtime.previousDriverId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
          reason: result.realtime.reason,
          refreshAvailable: true,
        });

        await emitTripChangedToRider(io, {
          riderId: result.trip?.riderId || null,
          tripId: result.realtime.tripId,
          fromStatus: result.realtime.fromStatus,
          toStatus: result.realtime.toStatus,
          updatedAt: result.realtime.updatedAt,
          reason: result.realtime.reason,
        });

        if (result.riderNotification && result.trip?.riderId) {
          io.to(`rider:${result.trip.riderId}`).emit(
            "rider:notification_changed",
            {
              source: "driver_cancel_trip",
              audience: "RIDER",
              targetUserId: result.trip.riderId,
              notificationId: result.riderNotification.id,
              updatedAt:
                result.riderNotification.updatedAt ||
                result.riderNotification.createdAt,
            },
          );
        }

        if (result.driverNotification) {
          io.to(`driver:${result.realtime.previousDriverId}`).emit(
            "driver:notification_changed",
            {
              source: "driver_cancel_trip",
              audience: "DRIVER",
              targetUserId: result.realtime.previousDriverId,
              notificationId: result.driverNotification.id,
              updatedAt:
                result.driverNotification.updatedAt ||
                result.driverNotification.createdAt,
            },
          );
        }
      }
    } catch (socketError) {
      console.error("[cancelDriverTrip] saved; realtime delivery failed:", socketError);
    }

    try {
      await sendAdminPushNotification({
        title: "⚠️ Tài xế vừa huỷ chuyến",
        body: `Chuyến #${String(result.trip?.id || "")
          .slice(-8)
          .toUpperCase()} ${result.trip?.__autoApprovalQueued ? "đang được kiểm tra để tự duyệt lại tìm tài xế mới" : "đã được đưa về chờ duyệt"}.`,
        data: {
          source: "driver_cancel_trip",
          tripId: result.trip?.id || null,
          status: result.trip?.status || null,
        },
      });
    } catch (pushError) {
      console.error("[cancelDriverTrip] push admin error:", pushError);
    }

    try {
      await sendTripStatusChangedToRider(result.trip, {
        reason: "driver_cancel_trip",
      });
    } catch (pushError) {
      console.error("[cancelDriverTrip] push rider error:", pushError);
    }

    try {
      if (result.driverNotification && result.realtime.previousDriverId) {
        await sendSystemNotificationToDriver(
          result.realtime.previousDriverId,
          result.driverNotification,
        );
      }
    } catch (pushError) {
      console.error("[cancelDriverTrip] push driver error:", pushError);
    }

    return res.json({
      success: true,
      trip: serializeDriverTrip(result.trip, "history"),
      penaltyLog: result.penaltyLog,
      penaltyWalletTxn: result.penaltyWalletTxn,
      penalty: result.penalty,
      message: "Huỷ chuyến thành công",
    });
  } catch (err) {
    console.error("cancelDriverTrip error:", err);
    return res.status(400).json({
      success: false,
      message: err.message || "Huỷ chuyến thất bại",
    });
  }
}

/**
 * GET /api/trips/driver/my
 * -> Driver xem danh sách chuyến của mình
 *
 * Query:
 * - scope=active | history
 * - status=COMPLETED | CANCELLED
 */
export async function listMyTrips(req, res) {
  try {
    const driverId = req.user?.uid || req.user?.id;

    if (!driverId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const scopeRaw = String(req.query?.scope || "active")
      .trim()
      .toLowerCase();

    const statusRaw = String(req.query?.status || "")
      .trim()
      .toUpperCase();

    const scope = ["active", "history"].includes(scopeRaw)
      ? scopeRaw
      : "active";

    const where = {
      driverId,
    };

    if (scope === "active") {
      where.status = {
        in: ACTIVE_DRIVER_TRIP_STATUSES,
      };
    } else {
      const historyStatuses = ["COMPLETED", "CANCELLED"];

      where.status =
        statusRaw && historyStatuses.includes(statusRaw)
          ? statusRaw
          : { in: historyStatuses };
    }

    if(scope==="history")Object.assign(where,userHistoryDates(req.query));
    const pagination = tripPagination(req.query);
    const rows = await prisma.trip.findMany({
      where,
      orderBy: req.query.sort ? tripListOrder(req.query,{allowed:["created","pickupTime","price","distance","updated","accepted"]}) : [{updatedAt:"desc"},{id:"desc"}],
      ...(pagination?.args || {}),
      include: {
        partnerAssignedTo: { select: { displayName: true, phone: true, isActive: true, companyId: true } },
        stops: {
          orderBy: { seq: "asc" },
          select: {
            id: true,
            seq: true,
            address: true,
          },
        },
        driver: {
          select: {
            id: true,
            displayName: true,
            phones: {
              where: { isVerified: true },
              orderBy: { createdAt: "desc" },
              take: 1,
              select: {
                e164: true,
              },
            },
            driverProfile: {
              select: {
                fullName: true,
                vehicleColor: true,
              },
            },
          },
        },
      },
    });
    const page = tripPage(rows, pagination);
    const trips = page.items;

    const items = trips.map((trip) =>
      serializeDriverTrip(trip, scope, {
        driverName:
          trip.driver?.driverProfile?.fullName ||
          trip.driver?.displayName ||
          trip.driver?.phones?.[0]?.e164 ||
          "Tài xế",
        vehicleColor: trip.driver?.driverProfile?.vehicleColor ?? null,
        driverPhone: trip.driver?.phones?.[0]?.e164 || "",
      }),
    );

    return res.json({ success: true, items, nextCursor:page.nextCursor, hasMore:page.hasMore });
  } catch (e) {
    if (e.status === 400) return res.status(400).json({success:false,message:e.message});
    console.error("[Trip] listMyTrips error:", e);
    return res.status(500).json({ message: "Failed to list my trips" });
  }
}

/**
 * GET /api/trips/driver/wallet
 * -> Driver xem số dư ví của mình
 */
export async function getDriverWallet(req, res) {
  try {
    const driverUserId = req.user?.uid || req.user?.id;

    if (!driverUserId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const profile = await prisma.driverProfile.findUnique({
      where: { userId: driverUserId },
      select: {
        id: true,
        status: true,
        balance: true,
        updatedAt: true,
      },
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy hồ sơ tài xế.",
      });
    }

    return res.json({
      success: true,
      item: {
        driverProfileId: profile.id,
        status: profile.status,
        balance: profile.balance,
        updatedAt: profile.updatedAt,
      },
    });
  } catch (e) {
    console.error("[DriverWallet] getDriverWallet error:", e);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy ví tài xế.",
    });
  }
}

/**
 * GET /api/trips/driver/cancel-history
 * -> Driver xem lịch sử các chuyến mình đã huỷ
 * Source of truth: DriverTripPenaltyLog
 */
export async function getDriverCancelHistory(req, res) {
  try {
    const driverUserId = req.user?.uid || req.user?.id;

    if (!driverUserId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const pagination = tripPagination(req.query);
    const rows = await prisma.driverTripPenaltyLog.findMany({
      where: {
        driverId: driverUserId,
        ...((req.query.dateFrom||req.query.dateTo)?{trip:{is:userHistoryDates(req.query)}}:{}),
      },
      orderBy: req.query.sort ? tripListOrder(req.query,{cancelHistory:true,allowed:["created","pickupTime","price","distance","updated","cancelled"]}) : [{ createdAt: "desc" }, {id:"desc"}],
      ...(pagination?.args || {take:100}),
      include: {
        trip: {
          select: {
            id: true,
            pickupAddress: true,
            dropoffAddress: true,
            pickupTime: true,
            createdAt: true,
            updatedAt: true,
            distanceKm: true,
            carType: true,
            direction: true,
            destinationService: true,
            holidaySurcharge: true,
            totalPrice: true,
            cancelReason: true,
            stops: {
              orderBy: { seq: "asc" },
              select: {
                id: true,
                seq: true,
                address: true,
              },
            },
          },
        },
      },
    });

    const page = tripPage(rows,pagination);
    const data = page.items.map((item) => {
      const trip = item.trip;

      return {
        id: item.id,
        tripId: item.tripId,
        penaltyAmount: Number(item.penaltyAmount || 0),
        status: item.status,
        cancelledAt: item.approvedAt || item.createdAt,
        createdAt: item.createdAt,
        tripCreatedAt: trip?.createdAt || item.createdAt,
        updatedAt: trip?.updatedAt || item.createdAt,
        distanceKm: Number(trip?.distanceKm || 0),
        approvedAt: item.approvedAt,
        tripStatusSnapshot: item.tripStatusSnapshot || null,

        pickupAddress: trip?.pickupAddress
          ? maskAddress(trip.pickupAddress)
          : "",
        dropoffAddress: trip?.dropoffAddress
          ? maskAddress(trip.dropoffAddress)
          : "",
        dropoffAlreadyInRoute: dropoffIsRepresented(trip),
        pickupTime: trip?.pickupTime || null,
        carType: trip?.carType || null,
        direction: trip?.direction || null,
        destinationService: trip?.destinationService ? { ...trip.destinationService, anchorAddress: maskAddress(trip.destinationService.anchorAddress) } : null,
        holidaySurcharge: trip?.holidaySurcharge || null,
        totalPrice: Number(trip?.totalPrice || 0),
        cancelReason: "Đã hủy chuyến",
        stops: Array.isArray(trip?.stops)
          ? trip.stops.map((stop) => ({
              id: stop.id,
              seq: stop.seq,
              address: maskAddress(stop.address),
            }))
          : [],
      };
    });

    return res.json({
      success: true,
      items: data,
      ...(pagination ? {nextCursor:page.nextCursor,hasMore:page.hasMore} : {}),
    });
  } catch (e) {
    if(e.status===400)return res.status(400).json({success:false,message:e.message});
    console.error("[Trip] getDriverCancelHistory error:", e);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy lịch sử huỷ chuyến.",
    });
  }
}

/**
 * GET /api/trips/driver/wallet-transactions
 * -> Driver xem lịch sử biến động ví của mình
 */
export async function getMyDriverWalletTransactions(req, res) {
  try {
    const driverUserId = req.user?.uid || req.user?.id;

    if (!driverUserId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const paging=tripPagination(req.query);
    const limit = paging?.size || Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));

    const profile = await prisma.driverProfile.findUnique({
      where: { userId: driverUserId },
      select: { id: true },
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy hồ sơ tài xế.",
      });
    }

    const result = await loadDriverWalletHistory(prisma, profile.id, limit, {
      trip: {
        select: {
          id: true,
          pickupAddress: true,
          dropoffAddress: true,
          destinationService: true,
          holidaySurcharge: true,
          totalPrice: true,
        },
      },
      withdrawRequest: {
        select: {
          id: true,
          amount: true,
          status: true,
          createdAt: true,
          paidAt: true,
        },
      },
    },paging?{cursor:req.query.cursor}:null);

    return res.json({
      success: true,
      ...(paging?result:{items:result}),
    });
  } catch (e) {
    if(e.status===400)return res.status(400).json({success:false,message:e.message});
    console.error("[DriverWallet] getMyDriverWalletTransactions error:", e);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy lịch sử ví tài xế.",
    });
  }
}

/**
 * POST /api/trips/driver/withdraw
 * -> Driver gửi yêu cầu rút tiền
 */
export async function createWithdrawRequest(req, res) {
  // Keep the old endpoint response alias while applying bank checks and wallet hold.
  req.user = { ...req.user, uid: req.user?.uid || req.user?.id };
  const response = {
    status(code) { res.status(code); return response; },
    json(payload) { return res.json(payload.success ? { ...payload, request: payload.item } : payload); },
  };
  try {
    const userId = req.user.uid;
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });
    const profile = await prisma.driverProfile.findUnique({ where: { userId }, select: { status: true } });
    if (!profile) return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ tài xế." });
    if (profile.status !== "VERIFIED") return res.status(403).json({ success: false, message: "Tài khoản tài xế của bạn chưa đủ điều kiện rút tiền." });
    return await createMyDriverWithdrawRequest(req, response);
  } catch (error) {
    console.error("[DriverWithdraw] createWithdrawRequest error:", error);
    return res.status(500).json({ success: false, message: "Không thể tạo yêu cầu rút tiền." });
  }
}

/**
 * POST /api/trips/driver/change-status
 * Body: { tripId, newStatus }
 * -> Driver cập nhật trạng thái chuyến
 */
async function notifyTripMilestone(req, milestone) {
  if (!milestone) return;
  try {
    req.app?.get?.("io")?.to("admins").emit("admin:dashboard_changed", {
      source: "trip_milestone", milestoneId: milestone.id,
    });
    await sendAdminPushNotification({
      title: "🎉 GoViet247 sắp đạt mốc mới!", body: milestone.message,
      data: { type: "TRIP_MILESTONE", milestoneId: milestone.id, target: milestone.level },
    });
  } catch (error) { console.error("[TripMilestone] notification failed", error); }
}

export async function changeTripStatus(req, res) {
  return applyTripStatus(req, res, {
    tripId: req.body?.tripId,
    newStatus: req.body?.newStatus,
    actorId: req.user?.id || req.user?.uid,
  });
}

export async function confirmPartnerTripFromRider(req, res) {
  const actorId = req.user?.uid || req.user?.id;
  return applyTripStatus(req, res, {
    tripId: req.params.id, newStatus: "COMPLETED", actorId, partnerOrigin: "RIDER",
    async partnerAccess(tx, trip) {
      const phones = await getVerifiedRiderPhoneVariants(tx, actorId);
      if (!trip.partnerCompanyId) return false;
      return Boolean(await tx.trip.findFirst({
        where: { AND: [{ id: trip.id }, partnerRiderCompletionWhere(phones)] },
        select: { id: true },
      }));
    },
  });
}

export async function confirmPartnerTripFromWeb(req, res) {
  const actor = req.partnerActor;
  return applyTripStatus(req, res, {
    tripId: req.params.id, newStatus: "COMPLETED", actorId: actor?.member?.id, partnerOrigin: "WEB",
    async partnerAccess(tx, trip) {
      if (!trip.partnerCompanyId || trip.partnerCompanyId !== actor?.companyId) return false;
      const member = await tx.partnerMember.findFirst({
        where: { id: actor.member.id, companyId: actor.companyId, isActive: true,
          mustChangePassword: false, sessionVersion: actor.member.sessionVersion, company: { isActive: true } },
        select: { role: true },
      });
      return Boolean(member && (member.role === "ADMIN" || trip.partnerAssignedToId === actor.member.id));
    },
  });
}

async function applyTripStatus(req, res, { tripId, newStatus, actorId, partnerOrigin, partnerAccess }) {
  try {
    if (!tripId || !newStatus) {
      return res
        .status(400)
        .json({ message: "tripId & newStatus are required" });
    }

    if (!actorId) {
      return res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập lại để tiếp tục.",
      });
    }

    const allowedTransitions = {
      ACCEPTED: "CONTACTED",
      CONTACTED: "IN_PROGRESS",
      IN_PROGRESS: "COMPLETED",
    };

    const result = await prisma.$transaction(async (tx) => {
      if (newStatus === "COMPLETED") await lockTripMilestones(tx);
      await lockTrip(tx, tripId);
      const row = await tx.trip.findUnique({
        where: { id: tripId }, include:{driver:{include:{phones:{orderBy:{createdAt:"desc"},take:1},driverProfile:true}}},
      });

      if (!row) {
        const error = new Error("Không tìm thấy chuyến.");
        error.statusCode = 404;
        throw error;
      }

      const { driver, ...currentTrip } = row;
      const driverFinishesPartnerTrip = !partnerOrigin && currentTrip.partnerCompanyId && newStatus === "COMPLETED";
      if (partnerOrigin) {
        if (!await partnerAccess(tx, currentTrip)) {
          throw Object.assign(new Error("Bạn không có quyền xác nhận hoàn thành chuyến này."), { statusCode: 403 });
        }
        if (currentTrip.status === "COMPLETED" && currentTrip.partnerDriverFinishedAt) {
          return { trip: currentTrip, unchanged: true };
        }
        if (!isAwaitingPartnerCompletion(currentTrip)) {
          throw Object.assign(new Error("Chỉ xác nhận được khi chuyến đang chờ đối tác xác nhận."), { statusCode: 409 });
        }
      } else {
        if (currentTrip.driverId !== actorId) {
          throw Object.assign(new Error("Bạn không phải tài xế đang thực hiện chuyến này."), { statusCode: 403 });
        }
        if (driverFinishesPartnerTrip && currentTrip.partnerDriverFinishedAt &&
            ["IN_PROGRESS", "COMPLETED"].includes(currentTrip.status)) {
          return { trip: currentTrip, unchanged: true };
        }
        if (allowedTransitions[currentTrip.status] !== newStatus) {
          throw Object.assign(new Error(`Không cho phép chuyển ${currentTrip.status} → ${newStatus}`), { statusCode: 400 });
        }
      }

      const trip = await tx.trip.update({
        where: { id: tripId, status: currentTrip.status, version: currentTrip.version },
        data: {
          ...(driverFinishesPartnerTrip ? { partnerDriverFinishedAt: new Date() } : { status: newStatus }),
          version: { increment: 1 },
        },
      });

      const reason = partnerOrigin ? "partner_confirm_completion"
        : driverFinishesPartnerTrip ? "partner_driver_finished" : "driver_change_status";
      const statusNotes = {
        CONTACTED: "Tài xế xác nhận đã liên hệ khách.",
        IN_PROGRESS:
          "Tài xế xác nhận đã đón khách và đã gửi ảnh, định vị điểm đón trong Liên hệ chuyến để Admin kiểm tra.",
        COMPLETED:
          "Tài xế xác nhận đã trả khách và đã gửi ảnh, định vị điểm trả trong Liên hệ chuyến để Admin kiểm tra.",
      };
      const note = partnerOrigin ? "Đối tác xác nhận hoàn thành chuyến."
        : driverFinishesPartnerTrip ? "Tài xế xác nhận đã trả khách. Chờ đối tác xác nhận hoàn thành."
        : statusNotes[newStatus];
      await recordTripEvent(tx, row, {
        kind: "STATUS_CHANGED", fromStatus: currentTrip.status, toStatus: trip.status,
        actorRole: partnerOrigin === "RIDER" ? "RIDER" : partnerOrigin ? "PARTNER" : "DRIVER",
        actorId, actorName: req.partnerActor?.label || actorId, reason: note,
      });
      if (partnerOrigin) {
        await tx.partnerAuditLog.create({ data: {
          companyId: trip.partnerCompanyId, actorId: partnerOrigin === "RIDER" ? `rider-${actorId}` : req.partnerActor.id,
          actorLabel: req.partnerActor?.label || "Đối tác trên Rider", action: "COMPLETE_TRIP", targetId: trip.id,
          detail: { source: partnerOrigin },
        } });
      }

      let riderNotification = null;

      try {
        riderNotification = await createRiderTripNotification(tx, trip, {
          reason,
        });
      } catch (notificationError) {
        console.error(
          "[changeTripStatus] create rider notification error:",
          notificationError,
        );
      }

      const milestone = trip.status === "COMPLETED" ? await recordTripMilestone(tx, trip.id) : null;
      return { trip, currentTrip, riderNotification, milestone, reason };
    });

    const { trip, currentTrip, riderNotification, reason } = result;
    const source = reason === "driver_change_status" ? "driver_change_trip_status" : reason;
    const respond = () => res.json(partnerOrigin
      ? { success: true }
      : { success: true, trip: serializeDriverTrip(trip, trip.status === "COMPLETED" ? "history" : "active") });
    if (result.unchanged) return respond();
    await notifyTripMilestone(req, result.milestone);

    const io = req.app?.get?.("io");
    try {
      if (io && trip) {
        io.to("admins").emit("admin:trip_status_changed", {
          tripId: trip.id,
          fromStatus: currentTrip.status,
          toStatus: trip.status,
          driverId: trip.driverId || currentTrip.driverId || null,
          updatedAt: trip.updatedAt || null,
        });

        emitAdminDashboardChanged(io, {
          source,
          tripId: trip.id,
          driverId: trip.driverId || currentTrip.driverId || null,
          fromStatus: currentTrip.status,
          toStatus: trip.status,
          status: trip.status,
          updatedAt: trip.updatedAt || null,
        });

        emitTripChangedToDrivers(io, {
          tripId: trip.id,
          fromStatus: currentTrip.status,
          toStatus: trip.status,
          driverId: trip.driverId || null,
          previousDriverId: currentTrip.driverId || null,
          updatedAt: trip.updatedAt || null,
          reason,
          refreshAvailable: true,
        });

        await emitTripChangedToRider(io, {
          riderId: trip.riderId || null,
          tripId: trip.id,
          fromStatus: currentTrip.status,
          toStatus: trip.status,
          updatedAt: trip.updatedAt || null,
          reason,
        });

        if (riderNotification && trip.riderId) {
          io.to(`rider:${trip.riderId}`).emit("rider:notification_changed", {
            source: reason,
            audience: "RIDER",
            targetUserId: trip.riderId,
            notificationId: riderNotification.id,
            tripId: trip.id,
            updatedAt: riderNotification.updatedAt || riderNotification.createdAt,
          });
        }

        console.log(
          `[Socket] Emit admin:trip_status_changed -> admins (${tripId}) ${currentTrip.status} -> ${trip.status}`,
        );
      }
    } catch (socketError) {
      console.error("[changeTripStatus] saved; realtime delivery failed:", socketError);
    }

    try {
      await sendAdminPushNotification(
        buildAdminTripStatusPushContent(
          trip,
          currentTrip.status,
          source,
        ),
      );
    } catch (pushError) {
      console.error("[changeTripStatus] push admin error:", pushError);
    }

    try {
      await sendTripStatusChangedToRider(trip, {
        reason,
      });
    } catch (pushError) {
      console.error("[changeTripStatus] push rider error:", pushError);
    }

    return respond();
  } catch (e) {
    console.error("[Trip] changeTripStatus error:", e);
    res.status(e.statusCode || 400).json({
      success: false,
      message: e.message,
    });
  }
}

// ==============================
// Admin: Lấy danh sách AlertLog
// ==============================
export async function adminGetAlerts(req, res) {
  try {
    const alerts = await prisma.adminAlertLog.findMany({
      orderBy: { sentAt: "desc" },
      take: 200,
      include: {
        trip: {
          select: {
            id: true,
            riderName: true,
            riderPhone: true,
            pickupAddress: true,
            dropoffAddress: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    const data = alerts.map((a) => ({
      alertId: a.id,
      tripId: a.tripId,
      level: a.level,
      message: a.message,
      sentTo: a.sentTo,
      sentAt: a.sentAt,
      success: a.success,
      trip: a.trip,
    }));

    return res.json(data);
  } catch (err) {
    console.error("[adminGetAlerts] Error:", err);
    return res.status(500).json({ error: "Failed to fetch alerts" });
  }
}

// =============================================
// Admin: Lấy danh sách trip đang PENDING (Chuyến Chưa Có Tài Xế)
// =============================================
export async function adminGetPendingTrips(req, res) {
  try {
    const now = new Date();

    const trips = await prisma.trip.findMany({
      where: {
        status: "PENDING",
        isVerified: true,
        driverId: null,
        cancelledAt: null,
      },
      orderBy: { createdAt: "asc" },
      include: {
        alertLogs: true,

        rider: {
          select: {
            id: true,
            displayName: true,
            phones: {
              select: {
                e164: true,
              },
              take: 1,
            },
          },
        },

        stops: { orderBy: { seq: "asc" } },
      },
    });

    const data = trips.map((t) => {
      const pendingMinutes = Math.floor(
        (now.getTime() - t.createdAt.getTime()) / 60000,
      );

      const hasL1 = t.alertLogs.some((log) => log.level === 1);
      const hasL2 = t.alertLogs.some((log) => log.level === 2);

      return {
        tripId: t.id,

        riderName: t.partnerCompanyName ? `${t.partnerBookerName || t.partnerCompanyName} · Đối tác` : t.riderName,
        riderPhone: t.partnerCompanyId ? t.partnerBookerPhone || "" : t.riderPhone,

        creatorName: t.partnerManagerName || t.partnerCompanyName || t?.rider?.displayName || t?.riderName || "",

        creatorPhone: t.partnerCompanyId ? t.partnerManagerPhone || "" : t?.rider?.phones?.[0]?.e164 || t?.riderPhone || "",

        pickupAddress: t.pickupAddress,
        dropoffAddress: t.dropoffAddress,
        stops: t.stops,
        status: t.status,
        createdAt: t.createdAt,
        pendingMinutes,
        hasL1,
        hasL2,
      };
    });

    return res.json({ success: true, trips: data });
  } catch (err) {
    console.error("[adminGetPendingTrips] Error:", err);
    return res.status(500).json({ error: "Failed to fetch pending trips" });
  }
}

// =============================================
// Admin: Xem chi tiết 1 trip + alert history
// =============================================
export async function adminGetTripDetail(req, res) {
  try {
    const { id } = req.params;

    const trip = await prisma.trip.findUnique({
      where: { id },
      include: {
        alertLogs: { orderBy: { sentAt: "asc" } },
        rider: { select: { id: true, displayName: true } },
        driver: {
          select: {
            id: true,
            displayName: true,
            phones: {
              select: { e164: true, isVerified: true, createdAt: true },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
            driverProfile: {
              select: {
                id: true,
                fullName: true,
                status: true,
                balance: true,
                vehicleType: true,
                vehicleBrand: true,
                vehicleColor: true,
                vehicleModel: true,
                vehicleYear: true,
                plateNumber: true,
                verifiedAt: true,
                rejectReason: true,
                suspendReason: true,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        },
        stops: { orderBy: { seq: "asc" } },
      },
    });

    if (!trip) {
      return res.status(404).json({ error: "Trip not found" });
    }

    const driverProfile = trip?.driver?.driverProfile || null;
    const driverPhone = trip?.driver?.phones?.[0]?.e164 || "";

    return res.json({
      success: true,
      trip: {
        ...trip,

        // 👤 Người đặt
        creatorName: trip?.partnerManagerName || trip?.rider?.displayName || trip?.riderPhone || "",

        creatorPhone: trip?.partnerCompanyId ? trip.partnerManagerPhone || "" : trip?.riderPhone || "",

        // 🚖 Hành khách
        riderName: trip?.partnerCompanyName ? `${trip.partnerBookerName || trip.partnerCompanyName} · Đối tác` : trip?.riderName || "Khách",

        riderPhone: trip?.partnerCompanyId ? trip.partnerBookerPhone || "" : trip?.riderPhone || "",

        driverName:
          driverProfile?.fullName ||
          trip?.driver?.displayName ||
          driverPhone ||
          "Tài xế",

        vehicleColor: driverProfile?.vehicleColor ?? null,
        driverPhone,
      },
    });
  } catch (err) {
    console.error("[adminGetTripDetail] Error:", err);
    return res.status(500).json({ error: "Failed to fetch trip detail" });
  }
}

// =============================================
// Admin: Lấy danh sách chuyến tài xế đã nhận theo trạng thái
// =============================================
export async function getAssignedTrips(req, res) {
  try {
    const moneyConfig = await prisma.tripConfig.findFirst();
    const { status } = req.query;

    const allowed = [
      "ACCEPTED",
      "CONTACTED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ];

    if (!allowed.includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Trạng thái không hợp lệ" });
    }

    const where =
      status === "CANCELLED"
        ? { status: "CANCELLED", driverId: { not: null } }
        : { status };

    const page = adminTripPage(req.query, where, {createdAt:"desc"});
    const trips = await prisma.trip.findMany({
      where:page.where,
      ...page.args,
      select: {
        id: true,
        status: true,
        partnerCompanyId: true,
        partnerDriverFinishedAt: true,
        carType: true,
        direction: true,
        fuelPreference: true,
        distanceKm: true,
        totalDriveMinutes: true,
        estimatedDurationMinutes: true,

        pickupAddress: true,
        dropoffAddress: true,
        pickupTime: true,
        returnTime: true,
        destinationService: true,
        holidaySurcharge: true,
        driverReceiveSnapshot: true,
        totalPrice: true,
        updatedAt: true,
        cancelReason: true,
        cancelledAt: true,
        riderName: true,
        riderPhone: true,
        stops: {
          orderBy: { seq: "asc" },
          select: {
            id: true,
            seq: true,
            address: true,
          },
        },
        rider: {
          select: {
            id: true,
            displayName: true,
            phones: { select: { e164: true }, take: 1 },
          },
        },
        driver: {
          select: {
            id: true,
            displayName: true,
            phones: { select: { e164: true }, take: 1 },
            driverProfile: {
              select: {
                fullName: true,
                vehicleType: true,
                vehicleBrand: true,
                vehicleModel: true,
                vehicleColor: true,
                vehicleFuelType: true,
                vehicleYear: true,
                plateNumber: true,
              },
            },
          },
        },
      },
    });

    const data = trips.map((trip) => ({
      ...trip,
      ...adminTripMoney(trip, moneyConfig),
      driverName:
        trip.driver?.driverProfile?.fullName ||
        trip.driver?.displayName ||
        trip.driver?.phones?.[0]?.e164 ||
        "Tài xế",
      vehicleColor: trip.driver?.driverProfile?.vehicleColor ?? null,
      driverPhone: trip.driver?.phones?.[0]?.e164 || "",
    }));

    return res.json({ success: true, trips: data, ...await adminTripPageMeta(prisma,page) });
  } catch (error) {
    console.error("getAssignedTrips error:", error);
    return res.status(error?.status || 500).json({ success: false, message: error?.status === 400 ? error.message : "Lỗi server" });
  }
}

// =============================================
// Admin/Staff: Đổi trạng thái trip + ghi action log
// POST /api/trips/admin/trips/:id/change-status
// Body: { toStatus, note? }
// =============================================
export async function adminChangeTripStatus(req, res) {
  try {
    const { id } = req.params;
    const { toStatus, note } = req.body;

    const actor = req.admin;

    if (!id) {
      return res.status(400).json({ success: false, message: "Thiếu trip id" });
    }

    if (!toStatus) {
      return res
        .status(400)
        .json({ success: false, message: "Thiếu toStatus" });
    }

    const allowed = ["ACCEPTED", "CONTACTED", "IN_PROGRESS", "COMPLETED"];
    if (!allowed.includes(toStatus)) {
      return res.status(400).json({
        success: false,
        message: "Trạng thái đích không hợp lệ",
      });
    }

    if (!actor || !["ADMIN", "STAFF"].includes(actor.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Không có quyền" });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (toStatus === "COMPLETED") await lockTripMilestones(tx);
      const trip = await tx.trip.findUnique({ where: { id }, include:{driver:{include:{phones:{orderBy:{createdAt:"desc"},take:1},driverProfile:true}}} });

      if (!trip) {
        const err = new Error("Trip not found");
        err.statusCode = 404;
        throw err;
      }

      const fromStatus = trip.status;
      const isPartnerCompletion = Boolean(trip.partnerCompanyId && toStatus === "COMPLETED");
      if (isPartnerCompletion) {
        if (actor.role !== "ADMIN") {
          throw Object.assign(new Error("Chỉ Admin GoViet247 được hoàn thành thay đối tác."), { statusCode: 403 });
        }
        if (fromStatus === "COMPLETED" && trip.partnerDriverFinishedAt) {
          return { updated: trip, unchanged: true };
        }
        if (!isAwaitingPartnerCompletion(trip)) {
          throw Object.assign(new Error("Chỉ được hoàn thành thay đối tác sau khi tài xế xác nhận đã trả khách."), { statusCode: 409 });
        }
      }

      const isRollback =
        (fromStatus === "IN_PROGRESS" && ["CONTACTED", "ACCEPTED"].includes(toStatus)) ||
        (fromStatus === "CONTACTED" && toStatus === "ACCEPTED");

      if (isRollback && actor.role !== "ADMIN") {
        const error = new Error("Chỉ Admin được đưa chuyến về trạng thái trước.");
        error.statusCode = 403;
        throw error;
      }
      if (isRollback && !String(note || "").trim()) {
        const error = new Error("Vui lòng nhập lý do đưa chuyến về trạng thái trước.");
        error.statusCode = 400;
        throw error;
      }

      const ok = isRollback ||
        (fromStatus === "ACCEPTED" && toStatus === "CONTACTED") ||
        (fromStatus === "CONTACTED" && toStatus === "IN_PROGRESS") ||
        (fromStatus === "IN_PROGRESS" && toStatus === "COMPLETED");

      if (!ok) {
        const err = new Error(
          `Không cho phép chuyển ${fromStatus} → ${toStatus}`,
        );
        err.statusCode = 400;
        throw err;
      }

      const updated = await tx.trip.update({
        where: { id, status: fromStatus, driverId: trip.driverId, version: trip.version },
        data: {
          status: toStatus, version: { increment: 1 },
          ...(isRollback && trip.partnerDriverFinishedAt ? { partnerDriverFinishedAt: null } : {}),
        },
      });

      const actionNote = isPartnerCompletion
        ? ["Admin GoViet247 xác nhận hoàn thành thay đối tác.", String(note || "").trim()].filter(Boolean).join(" ")
        : note;
      const log = await tx.adminTripActionLog.create({
        data: {
          tripId: id,
          fromStatus,
          toStatus,
          actorRole: actor.role,
          actorId: actor.id ?? null,
          actorUsername: actor.username || "unknown",
          eventData:makeTripEvent(trip,{kind:"STATUS_CHANGED",actorId:actor.id}),
          note: actionNote ? String(actionNote).slice(0, 500) : null,
        },
      });

      let driverNotification = null;

      const riderNotification = await createRiderTripNotification(tx, updated, {
        reason: "admin_change_status",
        createdByAdminId: actor.id ?? null,
      });

      if (updated.driverId) {
        let title = "Cập nhật chuyến";
        let message = "Chuyến của bạn vừa được cập nhật trạng thái mới.";

        if (toStatus === "ACCEPTED") {
          title = "Chuyến đã chuyển về Chưa liên hệ khách";
          message = "Admin đã đưa chuyến về trạng thái Chưa liên hệ khách.";
        }

        if (toStatus === "CONTACTED") {
          title = "📞 Chuyến đã chuyển sang Đã liên hệ khách";
          message =
            "Admin đã cập nhật chuyến của bạn sang trạng thái Đã liên hệ khách.";
        }

        if (toStatus === "IN_PROGRESS") {
          title = "🚘 Chuyến đã chuyển sang Đang trên hành trình";
          message =
            "Admin đã cập nhật chuyến của bạn sang trạng thái Đang trên hành trình.";
        }

        if (toStatus === "COMPLETED") {
          title = "✅ Chuyến đã hoàn thành";
          message =
            "Admin đã cập nhật chuyến của bạn sang trạng thái Hoàn thành.";
        }

        driverNotification = await tx.systemNotification.create({
          data: {
            audience: "DRIVER",
            targetType: "USER",
            targetUserId: updated.driverId,
            title,
            message,
            isActive: true,
            createdByAdminId: actor.id ?? null,
          },
        });
      }

      const milestone = toStatus === "COMPLETED" ? await recordTripMilestone(tx, updated.id) : null;
      return {
        milestone,
        updated,
        log,
        fromStatus,
        driverNotification,
        riderNotification,
      };
    });

    if (result.unchanged) return res.json({ success: true, trip: result.updated });
    await notifyTripMilestone(req, result.milestone);

    console.log(
      "[AdminChangeTripStatus] result:",
      JSON.stringify(
        {
          tripId: result.updated?.id || null,
          fromStatus: result.fromStatus || null,
          toStatus: result.updated?.status || null,
          driverId: result.updated?.driverId || null,
          riderId: result.updated?.riderId || null,
          updatedAt: result.updated?.updatedAt || null,
          driverNotificationId: result.driverNotification?.id || null,
        },
        null,
        2,
      ),
    );

    const io = req.app?.get?.("io");

    try {
      if (io) {
        console.log(
          "[AdminChangeTripStatus] emitting realtime:",
          JSON.stringify(
            {
              event: "trip_status_changed_bundle",
              tripId: result.updated?.id || null,
              fromStatus: result.fromStatus || null,
              toStatus: result.updated?.status || null,
              driverId: result.updated?.driverId || null,
              riderId: result.updated?.riderId || null,
              updatedAt: result.updated?.updatedAt || null,
            },
            null,
            2,
          ),
        );
        io.to("admins").emit("admin:trip_status_changed", {
          tripId: result.updated.id,
          fromStatus: result.fromStatus,
          toStatus: result.updated.status,
          driverId: result.updated.driverId || null,
          updatedAt: result.updated.updatedAt,
        });

        emitAdminDashboardChanged(io, {
          source: "admin_change_trip_status",
          tripId: result.updated.id,
          driverId: result.updated.driverId || null,
          fromStatus: result.fromStatus,
          toStatus: result.updated.status,
          status: result.updated.status,
          updatedAt: result.updated.updatedAt || null,
        });

        emitTripChangedToDrivers(io, {
          tripId: result.updated.id,
          fromStatus: result.fromStatus,
          toStatus: result.updated.status,
          driverId: result.updated.driverId || null,
          previousDriverId: result.updated.driverId || null,
          updatedAt: result.updated.updatedAt || null,
          reason: "admin_change_status",
          refreshAvailable: true,
        });

        await emitTripChangedToRider(io, {
          riderId: result.updated?.riderId || null,
          tripId: result.updated.id,
          fromStatus: result.fromStatus,
          toStatus: result.updated.status,
          updatedAt: result.updated.updatedAt || null,
          reason: "admin_change_status",
        });

        if (result.riderNotification && result.updated?.riderId) {
          io.to(`rider:${result.updated.riderId}`).emit(
            "rider:notification_changed",
            {
              source: "admin_change_trip_status",
              audience: "RIDER",
              targetUserId: result.updated.riderId,
              notificationId: result.riderNotification.id,
              tripId: result.updated.id,
              updatedAt:
                result.riderNotification.updatedAt ||
                result.riderNotification.createdAt,
            },
          );
        }

        if (result.driverNotification && result.updated.driverId) {
          io.to(`driver:${result.updated.driverId}`).emit(
            "driver:notification_changed",
            {
              source: "admin_change_trip_status",
              audience: "DRIVER",
              targetUserId: result.updated.driverId,
              notificationId: result.driverNotification.id,
              updatedAt:
                result.driverNotification.updatedAt ||
                result.driverNotification.createdAt,
            },
          );

          console.log(
            `[Socket] Emit driver:notification_changed -> driver:${result.updated.driverId} (${result.updated.id})`,
          );
        }

        console.log(
          `[Socket] Emit admin:trip_status_changed -> admins (${result.updated.id})`,
        );
      }
    } catch (socketError) {
      console.error("[adminChangeTripStatus] saved; realtime delivery failed:", socketError);
    }

    try {
      await sendAdminPushNotification(
        buildAdminTripStatusPushContent(
          result.updated,
          result.fromStatus,
          "admin_change_trip_status",
        ),
      );
    } catch (pushError) {
      console.error("[adminChangeTripStatus] push admin error:", pushError);
    }

    try {
      await sendTripStatusChangedToRider(result.updated, {
        reason: "admin_change_status",
      });
    } catch (pushError) {
      console.error("[adminChangeTripStatus] push rider error:", pushError);
    }

    try {
      if (result.driverNotification && result.updated.driverId) {
        await sendSystemNotificationToDriver(
          result.updated.driverId,
          result.driverNotification,
        );
      }
    } catch (pushError) {
      console.error("[adminChangeTripStatus] push driver error:", pushError);
    }

    return res.json({
      success: true,
      trip: result.updated,
      actionLog: result.log,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    console.error("[adminChangeTripStatus] Error:", err);
    return res.status(status).json({
      success: false,
      message: err.message || "Lỗi server",
    });
  }
}

// GET /api/trips/admin/trips/unverified
export async function adminListUnverifiedTrips(req, res) {
  try {
    const moneyConfig = await prisma.tripConfig.findFirst();
    const page = adminTripPage(req.query,{status:"PENDING",isVerified:false,cancelledAt:null},{createdAt:"desc"},200);
    const items = await prisma.trip.findMany({
      where:page.where,
      ...page.args,
      include: {
        rider: {
          select: {
            id: true,
            displayName: true,
            phones: {
              select: {
                e164: true,
              },
              take: 1,
            },
          },
        },

        stops: {
          orderBy: { seq: "asc" },
        },
      },
    });

    const mapped = items.map((t) => ({
      ...t,
      riderName: t.partnerCompanyName ? `${t.partnerBookerName || t.partnerCompanyName} · Đối tác` : t.riderName,
      ...adminTripMoney(t, moneyConfig),

      creatorName: t.partnerManagerName || t.partnerCompanyName || t?.rider?.displayName || t?.riderName || "",

      creatorPhone: t.partnerCompanyId ? t.partnerManagerPhone || "" : t?.rider?.phones?.[0]?.e164 || t?.riderPhone || "",
    }));

    return res.json({
      success: true,
      items: mapped,
      ...await adminTripPageMeta(prisma,page),
    });
  } catch (e) {
    console.error("[adminListUnverifiedTrips] error:", e);
    return res.status(e?.status || 500).json({
      success: false,
      message: e?.status === 400 ? e.message : "Lỗi server",
    });
  }
}

// POST /api/trips/admin/trips/:id/resend
// A legacy empty request preserves the current audience. Explicit choices
// replace the audience without returning the trip to review.
export async function adminResendPendingTrip(req, res) {
  return approveOrResendTrip(req, res, true);
}

// POST /api/trips/admin/trips/:id/verify
export async function adminVerifyTrip(req, res) {
  return approveOrResendTrip(req, res, false);
}

async function approveOrResendTrip(req, res, resend) {
  try {
    const { id } = req.params;
    const { note } = req.body || {};
    const actor = req.admin;

    const trip = await prisma.trip.findUnique({ where: { id } });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy chuyến" });
    }

    if (trip.status !== "PENDING") {
      return res
        .status(400)
        .json({ success: false, message: "Chỉ duyệt chuyến PENDING" });
    }
    if (resend && (!trip.isVerified || trip.driverId || trip.cancelledAt)) {
      return res.status(409).json({success:false,message:"Chỉ gửi lại chuyến đã duyệt, chưa có tài xế và chưa bị huỷ."});
    }
    const audienceMode = req.body?.audienceMode;
    const preserveAudience = resend && audienceMode === undefined &&
      req.body?.driverIds === undefined && req.body?.regions === undefined &&
      req.body?.carType === undefined && req.body?.fuelType === undefined;
    if (resend && !preserveAudience && audienceMode === undefined) {
      return res.status(400).json({success:false,message:"Vui lòng chọn chế độ gửi lại hợp lệ."});
    }
    if (audienceMode !== undefined && !["ALL", "SELECTED", "CAR_TYPE", "QUICK_CAR_TYPE", "FUEL_TYPE", "VEHICLE_FILTER", "AUDIENCE_FILTER"].includes(audienceMode)) {
      return res.status(400).json({ success: false, message: "Đối tượng nhận chuyến không hợp lệ." });
    }
    const selectedCarType = req.body?.carType;
    const selectedFuelType = req.body?.fuelType;
    const regionFilter = audienceMode === "AUDIENCE_FILTER";
    let selectedRegions = [];
    try { if (regionFilter || req.body?.regions !== undefined) selectedRegions = parseAudienceRegions(req.body?.regions); }
    catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    if (selectedRegions.length && !regionFilter) {
      return res.status(400).json({ success: false, message: "Bộ lọc miền cần dùng chế độ duyệt theo bộ lọc." });
    }
    const combinedFilter = audienceMode === "VEHICLE_FILTER" || regionFilter;
    const quickCarType = audienceMode === "QUICK_CAR_TYPE";
    if (combinedFilter && (!selectedCarType && !selectedFuelType && !selectedRegions.length ||
        selectedCarType !== undefined && !["CAR_5", "CAR_7", "CAR_16"].includes(selectedCarType) ||
        selectedFuelType !== undefined && !["ELECTRIC", "GASOLINE"].includes(selectedFuelType))) {
      return res.status(400).json({success:false,message:"Chọn ít nhất một bộ lọc miền, số chỗ hoặc nhiên liệu hợp lệ."});
    }
    if (audienceMode === "FUEL_TYPE" && !["ELECTRIC", "GASOLINE"].includes(selectedFuelType)) {
      return res.status(400).json({success:false,message:"Chọn nhóm xe điện hoặc xe xăng hợp lệ."});
    }
    if ((audienceMode === "CAR_TYPE" || quickCarType) && !["CAR_5", "CAR_7", "CAR_16"].includes(selectedCarType)) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn xe 5, 7 hoặc 16 chỗ." });
    }
    if (audienceMode === "ALL" && (req.body?.driverIds !== undefined || (resend && (selectedCarType !== undefined || selectedFuelType !== undefined)))) {
      return res.status(400).json({ success: false, message: "Duyệt cho tất cả không được kèm danh sách tài xế chỉ định." });
    }
    // Empty resend preserves audience; empty approval retains legacy public behavior.
    let audienceDriverIds = preserveAudience ? trip.audienceDriverIds : [];
    if (quickCarType) {
      if (req.body?.driverIds !== undefined || selectedFuelType !== undefined) {
        return res.status(400).json({ success: false, message: "Duyệt nhanh theo số chỗ chỉ nhận loại xe." });
      }
      const pricing = await prisma.pricingConfig.findUnique({
        where: { carType: selectedCarType },
        select: { isActive: true },
      });
      if (!pricing?.isActive) {
        return res.status(409).json({ success: false, message: "Loại xe này đang tạm tắt nhận đặt. Vui lòng tải lại danh sách." });
      }
      const drivers = await prisma.driverProfile.findMany({
        where: { status: "VERIFIED" },
        select: { userId: true, vehicleType: true },
      });
      audienceDriverIds = drivers
        .filter(driver => audienceCarType(driver.vehicleType) === selectedCarType)
        .map(driver => driver.userId);
      if (!audienceDriverIds.length) {
        return res.status(409).json({ success: false, message: "Chưa có tài xế đủ điều kiện cho loại xe này." });
      }
    } else if (["SELECTED", "CAR_TYPE", "FUEL_TYPE", "VEHICLE_FILTER", "AUDIENCE_FILTER"].includes(audienceMode) || req.body?.driverIds !== undefined) {
      try { audienceDriverIds = parseAudience(req.body?.driverIds, ["CAR_TYPE", "FUEL_TYPE", "VEHICLE_FILTER", "AUDIENCE_FILTER"].includes(audienceMode) ? 10000 : 100); }
      catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    }
    const hiddenDriverIds = trip.hiddenDriverIds || [];
    const reinviteDriverId = req.body?.reinviteDriverId;
    if (reinviteDriverId !== undefined &&
        (audienceMode !== "SELECTED" || audienceDriverIds.length !== 1 ||
          audienceDriverIds[0] !== reinviteDriverId || !hiddenDriverIds.includes(reinviteDriverId))) {
      return res.status(400).json({ success: false, message: "Chỉ có thể mời lại riêng một tài xế đang bị ẩn chuyến." });
    }
    if (!preserveAudience && audienceDriverIds.length && !reinviteDriverId) {
      audienceDriverIds = audienceDriverIds.filter(driverId => !hiddenDriverIds.includes(driverId));
      if (!audienceDriverIds.length) {
        return res.status(409).json({ success: false, message: "Nhóm đã chọn không còn tài xế được phép thấy chuyến." });
      }
    }
    if (trip.isVerified && !resend) {
      const currentAudience = Array.isArray(trip.audienceDriverIds) ? trip.audienceDriverIds : [];
      if (currentAudience.length !== audienceDriverIds.length ||
          !currentAudience.every(driverId => audienceDriverIds.includes(driverId))) {
        return res.status(409).json({ success: false, message: "Chuyến đã được duyệt cho đối tượng khác. Đưa chuyến về Chờ duyệt trước khi duyệt lại." });
      }
      return res.status(200).json({
        success: true,
        trip,
        message: "Chuyến đã được duyệt trước đó",
      });
    }
    if (trip.cancelledAt) {
      return res
        .status(400)
        .json({ success: false, message: "Chuyến đã bị hủy" });
    }

    if (!preserveAudience && !quickCarType && audienceDriverIds.length > 0) {
      const drivers = await prisma.driverProfile.findMany({
        where: { userId: { in: audienceDriverIds }, status: 'VERIFIED' },
        select: { userId: true, vehicleType: true, vehicleFuelType: true, operatingProvinceCode: true, operatingProvinceConfirmedAt: true },
      });
      if (drivers.length !== audienceDriverIds.length) return res.status(400).json({ success: false, message: 'Có tài xế chưa được duyệt hoặc không còn hợp lệ. Vui lòng tải lại danh sách.' });
      if ((audienceMode === "FUEL_TYPE" || combinedFilter && selectedFuelType) && drivers.some(driver => driver.vehicleFuelType !== selectedFuelType)) {
        return res.status(409).json({success:false,message:"Có tài xế sai loại nhiên liệu hoặc chưa cập nhật nhiên liệu. Vui lòng tải lại danh sách."});
      }
      if ((audienceMode === "CAR_TYPE" || combinedFilter && selectedCarType) && drivers.some(driver => audienceCarType(driver.vehicleType) !== selectedCarType)) {
        return res.status(409).json({ success: false, message: "Có tài xế không còn thuộc nhóm xe đã chọn. Vui lòng tải lại danh sách." });
      }
      if (regionFilter && drivers.some(driver => !matchesAudienceFilters(
        { ...driver, carType: audienceCarType(driver.vehicleType) },
        selectedCarType, selectedFuelType, selectedRegions,
      ))) {
        return res.status(409).json({ success: false, message: "Có tài xế không còn thuộc khu vực đã chọn. Vui lòng tải lại danh sách." });
      }
    }
    const audienceRegions = preserveAudience ? trip.audienceRegions :
      audienceRegionsForApproval(audienceMode, selectedRegions, req.body?.driverIds !== undefined);
    const driverAcceptOpenAt = resend ? new Date() : await buildDriverAcceptOpenAt();

    const audienceRules = quickCarType || combinedFilter || ["CAR_TYPE", "FUEL_TYPE"].includes(audienceMode)
      ? { kind: "MANUAL_FILTER", carType: selectedCarType || null, fuelType: selectedFuelType || null }
      : {};

    const updated = await prisma.$transaction(async tx => {
      const changed = await tx.trip.update({
      where: { id, status: "PENDING", driverId: null, isVerified: resend, cancelledAt: null, version: trip.version, ...(resend ? { verifiedAt: trip.verifiedAt } : {}) },
      data: {
        ...(!preserveAudience ? { audienceDriverIds, audienceRegions, audienceRules } : {}),
        ...(reinviteDriverId ? { hiddenDriverIds: hiddenDriverIds.filter(id => id !== reinviteDriverId) } : {}),
        isVerified: true,
        verifiedAt: new Date(),
        ...(!resend ? {
          verifiedById: actor.id,
          autoApprovalReviewReason: null,
          verifiedNote: note ? String(note).slice(0, 500) : null,
        } : {}),
        driverAcceptOpenAt,
      },
    });
      await recordTripEvent(tx, changed, {kind:resend?"RESENT":"APPROVED",fromStatus:trip.status,toStatus:changed.status,
        actorRole:req.admin?.role || "ADMIN",actorId:req.admin?.id,actorName:req.admin?.username || "Admin",
        reason:reinviteDriverId ? "Admin xác nhận mời lại tài xế đã bị ẩn chuyến." : note || (resend ? "Phát lại thông báo chuyến cho tài xế." : "Duyệt và phát chuyến cho tài xế."), changes:[{label:"Phạm vi tài xế (mã)",before:trip.audienceDriverIds || [],after:changed.audienceDriverIds || []},{label:"Miền nhận chuyến",before:trip.audienceRegions || [],after:changed.audienceRegions || []}]});
      return changed;
    });

    if (resend) {
      const io = req.app?.get?.("io");
      try {
        if (io) {
          // Previously eligible drivers must refresh too; no trip ID or details
          // are broadcast outside the replacement audience, and no sound.
          io.to("drivers").emit("trip:changed", { silent: true, reason: "audience_refresh" });
          await emitDriverTripEvent(io, "trip:new", {
            id: updated.id,
            pickupAddressMasked: maskAddress(updated.pickupAddress),
            dropoffAddressMasked: maskAddress(updated.dropoffAddress),
            pickupTime: updated.pickupTime,
            returnTime: updated.returnTime || null,
            carType: updated.carType,
            direction: updated.direction,
            totalPrice: updated.totalPrice,
            distanceKm: updated.distanceKm,
            driverAcceptOpenAt: updated.driverAcceptOpenAt,
            createdAt: updated.createdAt,
            updatedAt: updated.updatedAt,
            reason: "admin_resend_pending_trip",
          });
          emitAdminDashboardChanged(io, {source:"admin_resend_pending_trip",tripId:updated.id,status:updated.status,fromStatus:updated.status,toStatus:updated.status,updatedAt:updated.updatedAt});
        }
      } catch (socketError) {
        console.error("[adminResendPendingTrip] saved; realtime delivery failed:", socketError);
      }
      res.json({success:true,trip:updated,message:"Đã cập nhật phạm vi và gửi lại chuyến cho tài xế."});
      void Promise.resolve().then(() => sendNewTripToDrivers(updated)).catch(error => {
        console.error("[adminResendPendingTrip] push driver error:", error);
      });
      return;
    }

    let riderNotification = null;

    try {
      riderNotification = await createRiderTripNotification(prisma, updated, {
        reason: "admin_verify_trip",
        createdByAdminId: actor.id,
      });
    } catch (notificationError) {
      console.error(
        "[adminVerifyTrip] create rider notification error:",
        notificationError,
      );
    }

    const io = req.app.get("io");
    try {
      if (io) {
        emitDriverTripEvent(io, "trip:new", {
          id: updated.id,
          pickupAddressMasked: maskAddress(updated.pickupAddress),
          dropoffAddressMasked: maskAddress(updated.dropoffAddress),
          pickupTime: updated.pickupTime,
          carType: updated.carType,
          direction: updated.direction,
          totalPrice: updated.totalPrice,
          distanceKm: updated.distanceKm,
          createdAt: updated.createdAt,
          driverAcceptOpenAt: updated.driverAcceptOpenAt || null,
        });

        emitAdminDashboardChanged(io, {
          source: "admin_verify_trip",
          tripId: updated.id,
          status: updated.status,
          updatedAt: updated.updatedAt || updated.verifiedAt || new Date(),
        });

        await emitTripChangedToRider(io, {
          riderId: updated.riderId || null,
          tripId: updated.id,
          fromStatus: "PENDING",
          toStatus: updated.status,
          updatedAt: updated.updatedAt || updated.verifiedAt || new Date(),
          reason: "admin_verify_trip",
        });

        if (riderNotification && updated.riderId) {
          io.to(`rider:${updated.riderId}`).emit("rider:notification_changed", {
            source: "admin_verify_trip",
            audience: "RIDER",
            targetUserId: updated.riderId,
            notificationId: riderNotification.id,
            tripId: updated.id,
            updatedAt: riderNotification.updatedAt || riderNotification.createdAt,
          });
        }

        console.log(`[Socket] Emit trip:new -> drivers (${updated.id})`);
      }
    } catch (socketError) {
      console.error("[adminVerifyTrip] saved; realtime delivery failed:", socketError);
    }

    // Approval and its history are committed; realtime has been published.
    // Expo delivery/receipt polling must not keep the Admin request pending.
    res.json({ success: true, trip: updated });
    void Promise.resolve().then(() => sendNewTripToDrivers(updated)).catch(pushError => {
      console.error("[adminVerifyTrip] push driver error:", pushError);
    });
    void Promise.resolve().then(() => sendTripStatusChangedToRider(updated, {
      reason: "admin_verify_trip",
    })).catch(pushError => {
      console.error("[adminVerifyTrip] push rider error:", pushError);
    });
    return;
  } catch (e) {
    if (e.code === 'P2025') return res.status(409).json({ success: false, message: 'Chuyến đã thay đổi. Vui lòng tải lại.' });
    console.error("[adminVerifyTrip] error:", e);
    return res.status(500).json({ success: false, message: "Lỗi server" });
  }
}
