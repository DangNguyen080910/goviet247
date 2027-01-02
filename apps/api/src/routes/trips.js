import {driverReceipt} from "../services/driverReceipt.js";
import { createRequestRateLimit } from "../middleware/requestRateLimit.js";
import { bookingQuotes } from "../services/bookingQuotes.js";
import {getBookingResult} from '../controllers/bookingResultController.js';
import { bookingRequestKey } from "../services/bookingIdentity.js";
import {recordTripEvent} from "../services/tripHistory.js";
import { assertRegionalQuote } from "../services/regionalPricing.js";
import { riderBookingCompanies, resolveRiderCompanyBooking } from '../services/partnerRiderBooking.js';
import { assertNoContactNumber } from '../shared/tripChat.js';
import { getVerifiedRiderPhoneVariants } from "../services/riderTripAccess.js";
import { getPartnerRiderContext, partnerRiderAccessWhere } from "../services/partnerRiderAccess.js";
import { canSelfCancelTrip } from "../shared/tripSelfService.js";
import { assertDestinationQuote } from "../services/destinationService.js";
import { createBookableTrip } from "../services/carAvailability.js";
import { linkQuoteToTrip } from "../services/quoteHistoryService.js";
import { listTripAudienceCandidates } from '../controllers/tripAudienceController.js';
import { emitDriverTripEvent } from '../services/tripAudience.js';
// Path: goviet247/apps/api/src/routes/trips.js
// ======================================================
// Routes cho Trip (bao gồm cả Rider và Driver)
// ======================================================

import { Router } from "express";
import { parseTripTime } from "../utils/tripTime.js";
import { emitRiderTripUpdate } from "../services/riderTripAccess.js";
import {
  createRiderTripNotification,
  estimateTrip,
  getTripById,
  listAvailableTrips,
  acceptTrip,
  listMyTrips,
  listMyCustomerTrips,
  confirmPartnerTripFromRider,
  changeTripStatus,
  getAssignedTrips,
  adminChangeTripStatus,
  adminListUnverifiedTrips,
  adminVerifyTrip,
  adminResendPendingTrip,
  getDriverWallet,
  getMyDriverWalletTransactions,
  createWithdrawRequest,
  cancelDriverTrip,
  getDriverCancelHistory,
} from "../controllers/tripController.js";

import {
  sendTripStatusChangedToRider,
  sendNewTripToDrivers,
  sendAdminPushNotification,
} from "../services/notificationService.js";
import { calculateTripPrice } from "../services/pricingService.js";
import {
  getEffectiveTripConfig,
  validateTripDistance,
} from "../services/tripConfigService.js";
import {
  requireAdminOrStaff,
  verifyToken,
} from "../middleware/authMiddleware.js";

import pkg from "@prisma/client";
const { PrismaClient } = pkg;
const prisma = new PrismaClient();
const router = Router();

// ======================================================
// Optional auth cho customer public route
// - Không có Authorization header -> đi tiếp như guest
// - Có Authorization header -> verifyToken
// ======================================================
function optionalVerifyToken(req, res, next) {
  const authHeader = req.headers.authorization || "";

  if (!authHeader.startsWith("Bearer ")) {
    return next();
  }

  return verifyToken(req, res, next);
}

// ======================================================
// 🧭 RIDER ROUTES
// ======================================================

/**
 * 1️⃣ Ước tính giá chuyến đi
 * POST /api/trips/estimate
 */
router.post("/estimate", estimateTrip);

/**
 * 2️⃣ Tạo chuyến đi mới (Rider tạo cuốc)
 * POST /api/trips
 */
export async function createTripHandler(req, res) {
  try {
    let riderId = req.user?.uid || req.user?.id || null;
    if (!req.partnerTripData && req.body.bookingCompanyId) {
      if(!riderId) return res.status(401).json({success:false,message:'Vui lòng đăng nhập lại.'});
      const {company,member,assigned}=await resolveRiderCompanyBooking(prisma,riderId,String(req.body.bookingCompanyId));
      try {assertNoContactNumber(req.body.note);} catch(error) {error.status=400;throw error;}
      req.partnerTripData={partnerCompanyId:company.id,partnerCompanyName:company.name,
        partnerGreeting:company.greeting || `Em là tài xế đón khách của ${company.name}.`,
        partnerCreatedById:member?.id || null,partnerAssignedToId:assigned.id,
        partnerRiderBookingUserId:riderId,
        partnerStops:Array.isArray(req.body.stops)?req.body.stops.map(s=>String(s || '').trim()).filter(Boolean):[],
        partnerAuditData:{companyId:company.id,actorId:riderId,actorLabel:'Rider · '+(member?.displayName || company.managementName),action:'CREATE_TRIP'}};
      req.body={...req.body,riderName:'',riderPhone:''};
      riderId=null;
    }

    const {
      pickupAddress,
      pickupLat,
      pickupLng,
      dropoffAddress,
      dropoffLat,
      dropoffLng,
      distanceKm: distanceKmRaw,
      fareEstimate,
      note,
      pickupTime: pickupTimeRaw,
      returnTime: returnTimeRaw,
      direction: directionRaw,
      carType: carTypeRaw,
      fuelPreference: fuelPreferenceRaw,
      riderName,
      riderPhone,
      stops: stopsRaw,
      driveMinutes: driveMinutesRaw,
      outboundDriveMinutes: outboundDriveMinutesRaw,
      returnDriveMinutes: returnDriveMinutesRaw,
      totalDriveMinutes: totalDriveMinutesRaw,
      estimatedDurationMinutes: estimatedDurationMinutesRaw,
    } = req.body;

    const stops = Array.isArray(stopsRaw)
      ? stopsRaw.map((s) => String(s || "").trim()).filter(Boolean)
      : [];

    if (!pickupAddress || !dropoffAddress) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "pickupAddress và dropoffAddress là bắt buộc.",
      });
    }

    if (stops.length === 0) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "Cần ít nhất 1 điểm đến.",
      });
    }

    const pickupTime = parseTripTime(pickupTimeRaw);
    const returnTime = parseTripTime(returnTimeRaw);
    if (!Number.isFinite(pickupTime?.getTime()) || pickupTime.getTime() <= Date.now()) return res.status(400).json({success:false,message:"Giờ đón khách phải sau thời điểm hiện tại."});

    if (!pickupTime || Number.isNaN(pickupTime.getTime())) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "pickupTime (ISO 8601) là bắt buộc.",
      });
    }

    if (returnTimeRaw && Number.isNaN(returnTime?.getTime?.())) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "returnTime không hợp lệ.",
      });
    }

    const direction = directionRaw || "ONE_WAY";
    const carType = carTypeRaw || "CAR_5";
    const fuelPreference = fuelPreferenceRaw || "ANY";
    const allowedFuelPreferences = ["ANY", "ELECTRIC", "GASOLINE"];

    if (!allowedFuelPreferences.includes(fuelPreference)) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "Loại nhiên liệu không hợp lệ.",
      });
    }

    function haversineKm(aLat, aLng, bLat, bLng) {
      const R = 6371;
      const dLat = (Math.PI / 180) * (bLat - aLat);
      const dLng = (Math.PI / 180) * (bLng - aLng);
      const s1 = Math.sin(dLat / 2) ** 2;
      const s2 =
        Math.cos((Math.PI / 180) * aLat) *
        Math.cos((Math.PI / 180) * bLat) *
        Math.sin(dLng / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(s1 + s2));
    }

    let distanceKm = distanceKmRaw != null ? Number(distanceKmRaw) : null;

    if (distanceKm == null) {
      if (
        typeof pickupLat === "number" &&
        typeof pickupLng === "number" &&
        typeof dropoffLat === "number" &&
        typeof dropoffLng === "number"
      ) {
        distanceKm = Math.max(
          0.1,
          Number(
            haversineKm(pickupLat, pickupLng, dropoffLat, dropoffLng).toFixed(
              1,
            ),
          ),
        );
      } else {
        return res.status(400).json({
          success: false,
          error: "VALIDATION_ERROR",
          message: "Thiếu distanceKm hoặc toạ độ để tính distanceKm.",
        });
      }
    }

    if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "distanceKm không hợp lệ.",
      });
    }


    const distanceValidation = await validateTripDistance(distanceKm);
    if (!distanceValidation.ok) {
      return res.status(400).json({
        success: false,
        error: "DISTANCE_OUT_OF_RANGE",
        message: distanceValidation.message,
      });
    }

    const tripConfig = await getEffectiveTripConfig();
    if (stops.length > Number(tripConfig.maxStops)) {
      return res.status(400).json({
        success: false,
        error: "TOO_MANY_STOPS",
        message: `Chuyến đi chỉ được có tối đa ${tripConfig.maxStops} điểm đến.`,
      });
    }

    let driveMinutes =
      driveMinutesRaw != null && driveMinutesRaw !== ""
        ? Number(driveMinutesRaw)
        : null;

    if (
      driveMinutes != null &&
      (!Number.isFinite(driveMinutes) || driveMinutes < 0)
    ) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "driveMinutes không hợp lệ.",
      });
    }

    let totalDriveMinutes =
      totalDriveMinutesRaw != null && totalDriveMinutesRaw !== ""
        ? Number(totalDriveMinutesRaw)
        : null;

    if (
      totalDriveMinutes != null &&
      (!Number.isFinite(totalDriveMinutes) || totalDriveMinutes < 0)
    ) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "totalDriveMinutes không hợp lệ.",
      });
    }

    let outboundDriveMinutes =
      outboundDriveMinutesRaw != null && outboundDriveMinutesRaw !== ""
        ? Number(outboundDriveMinutesRaw)
        : null;

    if (
      outboundDriveMinutes != null &&
      (!Number.isFinite(outboundDriveMinutes) || outboundDriveMinutes < 0)
    ) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "outboundDriveMinutes không hợp lệ.",
      });
    }

    let returnDriveMinutes =
      returnDriveMinutesRaw != null && returnDriveMinutesRaw !== ""
        ? Number(returnDriveMinutesRaw)
        : null;

    if (
      returnDriveMinutes != null &&
      (!Number.isFinite(returnDriveMinutes) || returnDriveMinutes < 0)
    ) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "returnDriveMinutes không hợp lệ.",
      });
    }

    let estimatedDurationMinutes =
      estimatedDurationMinutesRaw != null && estimatedDurationMinutesRaw !== ""
        ? Number(estimatedDurationMinutesRaw)
        : null;

    if (
      estimatedDurationMinutes != null &&
      (!Number.isFinite(estimatedDurationMinutes) ||
        estimatedDurationMinutes < 0)
    ) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "estimatedDurationMinutes không hợp lệ.",
      });
    }

    if (direction === "ROUND_TRIP" && driveMinutes == null) {
      driveMinutes = 0;
    }

    if (totalDriveMinutes == null) {
      totalDriveMinutes = driveMinutes;
    }

    if (outboundDriveMinutes == null) {
      outboundDriveMinutes = direction === "ROUND_TRIP" ? null : driveMinutes;
    }

    if (returnDriveMinutes == null) {
      returnDriveMinutes = direction === "ROUND_TRIP" ? 0 : 0;
    }

    if (estimatedDurationMinutes == null) {
      estimatedDurationMinutes = driveMinutes;
    }

    const trusted = await bookingQuotes.booking(req.body);
    const pricing = trusted.pricing;
    const trustedDistance = await validateTripDistance(trusted.route.distanceKm);
    if (!trustedDistance.ok) return res.status(400).json({success:false,message:trustedDistance.message});
    distanceKm = trusted.route.distanceKm;
    driveMinutes = trusted.route.driveMinutes;
    outboundDriveMinutes = trusted.route.outboundDriveMinutes;
    returnDriveMinutes = trusted.route.returnDriveMinutes;
    totalDriveMinutes = trusted.route.driveMinutes;
    estimatedDurationMinutes = trusted.route.estimatedDurationMinutes;

    assertDestinationQuote(req.body, pricing.destinationService, pricing.destinationServiceSignature);
    assertRegionalQuote(req.body, pricing.regionalSurcharge, pricing.regionalPricingSignature);
    const totalPrice = Number(pricing.totalPrice);
    if (req.body.fareEstimate != null && Number(req.body.fareEstimate) !== totalPrice) return res.status(409).json({success:false,message:"Giá chuyến đã thay đổi. Vui lòng tính giá lại."});
    const basePricePerKm = Number(pricing.basePricePerKm);
    const holidayFactor = Number(pricing.holidayFactor || 1);
    const directionFactor = Number(pricing.directionFactor || 1);

    const trip = await createBookableTrip(prisma, {
      bookingRequestKey: bookingRequestKey(req),
      bookingStops: req.partnerTripData ? undefined : stops,
      bookingPickups: trusted.route.additionalPickups,
      riderId,
      ...(req.partnerTripData || {}),
      pickupAddress,
      pickupLat: trusted.route.pickupLat ?? null,
      pickupLng: trusted.route.pickupLng ?? null,
      dropoffAddress,
      dropoffLat: trusted.route.dropoffLat ?? null,
      dropoffLng: trusted.route.dropoffLng ?? null,
      distanceKm,
      totalDriveMinutes,
      outboundDriveMinutes,
      returnDriveMinutes,
      estimatedDurationMinutes,
      fareEstimate:
        fareEstimate != null && fareEstimate !== ""
          ? Number(fareEstimate)
          : totalPrice,
      note: note || null,
      status: "PENDING",
      pickupTime,
      returnTime: returnTimeRaw ? returnTime : null,
      direction,
      carType,
      fuelPreference,
      basePricePerKm,
      holidayFactor,
      holidaySurcharge: pricing.holidaySurcharge,
      destinationService: pricing.destinationService,
      directionFactor,
      totalPrice,
      riderName: riderName || "",
      riderPhone: riderPhone || "",
      isVerified: false,
    });

    if (trip.__bookingReplay) return res.status(200).json({success:true,trip,replayed:true});
    await linkQuoteToTrip(req.body?.quoteHistoryToken, trip);
    try {
      const io = req.app?.get?.("io");

      if (io) {
        const adminPayload = {
          source: "create_trip",
          partnerCompanyName: trip.partnerCompanyName || null,
          tripId: trip.id,
          status: trip.status,
          fromStatus: null,
          toStatus: trip.status,
          createdAt: trip.createdAt,
          updatedAt: trip.updatedAt || trip.createdAt,
        };

        await emitRiderTripUpdate(io, prisma, trip, { reason: "create_trip" });
        if (!trip.__autoApprovalQueued) io.to("admins").emit("admin:new_trip", adminPayload);
        io.to("admins").emit("admin:dashboard_changed", adminPayload);

        console.log(
          "[Socket] Emit admin:new_trip + admin:dashboard_changed -> admins",
          JSON.stringify(adminPayload),
        );
      } else {
        console.log("[Socket] io not found on app (skip admin emit)");
      }
    } catch (socketError) {
      console.error("[Trip] booking saved; realtime delivery failed:", socketError);
    }

    try {
      if (!trip.__autoApprovalQueued) await sendAdminPushNotification({
        title: "🚨 Có chuyến mới chờ duyệt",
        body: `${req.partnerTripData?.partnerCompanyName ? "Đối tác " + req.partnerTripData.partnerCompanyName : riderName || "Khách hàng"} vừa đặt chuyến mới.`,
        data: {
          source: "create_trip",
          tripId: trip.id,
          status: trip.status,
        },
      });
    } catch (pushError) {
      console.error("[AdminPush] create trip push error:", pushError);
    }

    return res.status(201).json({
      success: true,
      trip,
      message:
        "Đã ghi nhận chuyến. Vui lòng bật thông báo và mở mục Liên hệ chuyến trên GoViet247 để tài xế liên hệ sau khi nhận chuyến.",
    });
  } catch (err) {
    if ([400, 401, 403, 409, 503].includes(err.status)) return res.status(err.status).json({ success: false, message: err.message });
    console.error("[Trip] create error:", err);

    return res.status(500).json({
      success: false,
      error: "INTERNAL_ERROR",
      message: err.message || "Không thể tạo chuyến đi.",
    });
  }
}
router.get('/booking-companies',verifyToken,async(req,res,next)=>{
  try {res.json({success:true,companies:await riderBookingCompanies(prisma,req.user?.uid || req.user?.id)});} catch(error){next(error);}
});
router.post("/", verifyToken, createRequestRateLimit({max:60,windowMs:60000,key:req=>req.user.uid || req.user.id}), createTripHandler);

// Lịch sử chuyến của customer đang đăng nhập
router.get('/booking-result',verifyToken,getBookingResult);
router.get("/my", verifyToken, listMyCustomerTrips);
router.post("/:id/confirm-partner-completion", verifyToken, confirmPartnerTripFromRider);

// Rider tự huỷ chuyến chỉ khi PENDING và chưa được Admin duyệt.
router.post("/:id/cancel-by-rider", verifyToken, async (req, res) => {
  try {
    const tripId = String(req.params?.id || "").trim();
    const riderId = req.user?.uid || req.user?.id || null;
    const cancelReason = String(req.body?.cancelReason || "").trim();

    if (!tripId) {
      return res.status(400).json({
        success: false,
        message: "Thiếu mã chuyến.",
      });
    }

    if (!riderId) {
      return res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để huỷ chuyến.",
      });
    }

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        riderId: true,
        partnerCompanyId: true,
        status: true,
        isVerified: true,
        verifiedAt: true,
        driverId: true,
        cancelledAt: true,
      },
    });

    if (!trip) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy chuyến.",
      });
    }

    const verifiedPhones=trip.partnerCompanyId ? await getVerifiedRiderPhoneVariants(prisma,riderId) : [];
    const partnerContext=await getPartnerRiderContext(prisma,trip,verifiedPhones);
    if (trip.partnerCompanyId ? !partnerContext : trip.riderId !== riderId) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền huỷ chuyến này.",
      });
    }

    if (trip.cancelledAt || trip.status === "CANCELLED") {
      return res.status(400).json({
        success: false,
        message: "Chuyến này đã được huỷ trước đó.",
      });
    }

    if (!canSelfCancelTrip(trip)) {
      return res.status(400).json({
        success: false,
        message:
          "Bạn chỉ có thể tự huỷ chuyến khi chuyến đang ở trạng thái Chờ duyệt.",
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.trip.update({
        where: { id: tripId, status: "PENDING", isVerified: false, verifiedAt: null, driverId: null, cancelledAt: null, ...(trip.partnerCompanyId ? partnerRiderAccessWhere(verifiedPhones) : {riderId,partnerCompanyId:null}) },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: cancelReason || "Rider tự huỷ khi còn chờ duyệt",
        },
      });
      await recordTripEvent(tx, changed, {kind:"CUSTOMER_CANCELLED",fromStatus:trip.status,toStatus:"CANCELLED",
        actorRole:"RIDER",actorId:riderId,actorName:riderId,reason:changed.cancelReason});
      await createRiderTripNotification(tx, changed, { reason: "rider_cancel_trip" });
      return changed;
    });

    const io = req.app?.get?.("io");

    try {
      if (io) {
        const realtimePayload = {
          tripId: updated.id,
          fromStatus: trip.status,
          toStatus: updated.status,
          driverId: null,
          previousDriverId: null,
          updatedAt: updated.updatedAt,
          reason: "rider_cancel_trip",
        };

        // Báo toàn bộ app tài xế reload danh sách chuyến đang chờ
        emitDriverTripEvent(io, "trip:changed", realtimePayload);

        // Báo admin reload dashboard / badge
        io.to("admins").emit("admin:trip_status_changed", realtimePayload);

        io.to("admins").emit("admin:dashboard_changed", {
          source: "rider_cancel_trip",
          tripId: updated.id,
          status: updated.status,
          fromStatus: trip.status,
          toStatus: updated.status,
          updatedAt: updated.updatedAt,
        });

        // Báo cho Rider app cập nhật chính chuyến vừa huỷ
        await emitRiderTripUpdate(io, prisma, updated, {
          fromStatus: trip.status, toStatus: updated.status, reason: "rider_cancel_trip",
        });

        console.log(
          `[Socket] Rider cancelled trip ${updated.id} → emitted trip:changed`,
        );
      }
    } catch (socketError) {
      console.error("[riderCancelTrip] saved; realtime delivery failed:", socketError);
    }

    try {
      await sendTripStatusChangedToRider(updated, { reason: "rider_cancel_trip" });
    } catch (error) {
      console.error("[RiderPush] rider cancellation error:", error);
    }

    try {
      await sendAdminPushNotification({
        title: "⚠️ Khách vừa huỷ chuyến",
        body: `Chuyến #${String(updated.id || "")
          .slice(-8)
          .toUpperCase()} đã bị khách huỷ.`,
        data: {
          type: "ADMIN_TRIP_STATUS_CHANGED",
          source: "rider_cancel_trip",
          tripId: updated.id,
          fromStatus: trip.status,
          toStatus: updated.status,
          status: updated.status,
        },
      });
    } catch (pushError) {
      console.error("[AdminPush] rider cancel trip error:", pushError);
    }

    return res.json({
      success: true,
      trip: updated,
      message: "Đã huỷ chuyến thành công.",
    });
  } catch (error) {
    console.error("[Trip] cancel-by-rider error:", error);
    if (error.code === "P2025") {
      return res.status(409).json({ success: false, message: "Chuyến vừa thay đổi. Vui lòng tải lại." });
    }
    return res.status(500).json({
      success: false,
      message: "Không thể huỷ chuyến lúc này.",
    });
  }
});

// ======================================================
// ADMIN VERIFY
// ======================================================

router.patch("/admin/trips/:id/verify", requireAdminOrStaff, adminVerifyTrip);

// ======================================================
// DRIVER ROUTES
// ======================================================

router.get("/driver/wallet", verifyToken, getDriverWallet);

router.get(
  "/driver/wallet-transactions",
  verifyToken,
  getMyDriverWalletTransactions,
);

router.post("/driver/withdraw", verifyToken, createWithdrawRequest);

router.get("/driver/available", verifyToken, listAvailableTrips);
router.post("/driver/accept-receipt", verifyToken, driverReceipt(prisma));
router.post("/driver/accept", verifyToken, acceptTrip);
router.post("/driver/cancel", verifyToken, cancelDriverTrip);
router.get("/driver/my", verifyToken, listMyTrips);
router.get("/driver/cancel-history", verifyToken, getDriverCancelHistory);
router.post("/driver/change-status", verifyToken, changeTripStatus);

router.get("/admin/trips/assigned", requireAdminOrStaff, getAssignedTrips);

router.post(
  "/admin/trips/:id/change-status",
  requireAdminOrStaff,
  adminChangeTripStatus,
);

router.get(
  "/admin/trips/unverified",
  requireAdminOrStaff,
  adminListUnverifiedTrips,
);

router.get("/admin/trips/:id/audience-candidates", requireAdminOrStaff, listTripAudienceCandidates);

router.post("/admin/trips/:id/verify", requireAdminOrStaff, adminVerifyTrip);

router.post(
  "/admin/trips/:id/resend",
  requireAdminOrStaff,
  adminResendPendingTrip,
);

router.get("/:id", verifyToken, getTripById);

export default router;
