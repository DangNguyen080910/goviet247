import { getDriverCancellationStats } from "../services/driverCancellationStats.js";
import { addApprovedDriverToPendingTrips } from "../services/newDriverTripAudience.js";
import {adminTripPage, adminTripPageMeta} from "../services/adminTripPage.js";
import { ACCOUNT_EXIT_FILTERS, matchesAccountExit, compareAccountExitDates } from "../shared/accountExitAdmin.js";
import { getCommissionPeriod } from "../services/commissionInvoiceTracking.js";
import { buildCommissionInvoiceExcel, invoiceIssues } from "../services/commissionInvoice.js";
import { buildAccountingExcel } from "../services/accountingExcel.js";
function accountingDateBound(value, end = false) {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T${end ? "23:59:59.999" : "00:00:00.000"}+07:00` : value);
}

import { adminTripMoney } from "../services/adminTripMoney.js";
import { getDriverAccountingIdentityRows } from "../services/driverAccountingIdentity.js";
import { isProvinceCode, driverProvinceSummary } from "../services/driverOperatingProvince.js";
import { getPenaltyRefundQuote, mutateAdminWallet } from "../services/adminWalletMutation.js";
import { normalizeDriverWalletItemsForAccounting } from "../services/walletAccounting.js";
import { getQuarterDateRange, getAccountingPeriod } from "../services/accountingQuarter.js";
import { buildAccountingPdf } from "../services/accountingPdf.js";
import { summarizeApprovedPenaltyRefunds } from "../services/penaltyRefundAccounting.js";
// Path: goviet247/apps/api/src/controllers/adminController.js
// Controller admin cho alert log / pending trips / trip detail / driver wallet / settlement
import {
  sendSystemNotificationToDrivers,
  sendSystemNotificationToDriver,
  sendSystemNotificationToRiders,
} from "../services/notificationService.js";
import fs from "node:fs";
import path from "node:path";
import archiver from "archiver";
import {
  buildS3Key,
  uploadBufferToS3,
  getObjectStreamFromS3,
  deleteObjectFromS3,
} from "../utils/s3.js";
import {
  extractS3KeyFromUrlOrKey,
  getSignedViewUrl,
} from "../services/s3Service.js";

export function makeAdminController(prisma) {
  async function mapDriverDocumentsForAdmin(documents = []) {
    return Promise.all(
      (Array.isArray(documents) ? documents : []).map(async (doc) => {
        const fileKey = extractS3KeyFromUrlOrKey(doc.fileUrl);
        const viewUrl = fileKey ? await getSignedViewUrl(fileKey, 300) : null;

        return {
          ...doc,
          fileKey,
          viewUrl,
        };
      }),
    );
  }

  function normalizeStops(stops = []) {
    if (!Array.isArray(stops)) return [];

    return stops.map((s) => ({
      ...s,
      order: s?.order ?? s?.seq ?? 0,
    }));
  }

  function toPositiveInt(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  function parseMoneyAmount(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    if (!Number.isInteger(n)) return null;
    if (n <= 0) return null;
    return n;
  }

  function normalizeSmartSearch(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9+]+/g, " ")
      .trim();
  }

  function matchesDriverSmartSearch(driver, keyword) {
    const normalizedKeyword = normalizeSmartSearch(keyword);
    if (!normalizedKeyword) return true;

    const phones = (driver?.user?.phones || []).flatMap((item) => {
      const phone = String(item?.e164 || "").trim();
      const localPhone = phone.startsWith("+84") ? `0${phone.slice(3)}` : phone;
      return [phone, localPhone];
    });

    const haystack = normalizeSmartSearch(
      [
        driver?.fullName,
        driver?.user?.displayName,
        driver?.plateNumber,
        driver?.vehicleType,
        driver?.vehicleBrand,
        driver?.vehicleModel,
        ...phones,
      ]
        .filter(Boolean)
        .join(" "),
    );
    const compactHaystack = haystack.replace(/\s+/g, "");

    return normalizedKeyword.split(/\s+/).every((token) => {
      const compactToken = token.replace(/\s+/g, "");
      return haystack.includes(token) || compactHaystack.includes(compactToken);
    });
  }

  async function findSmartDriverIds(keyword) {
    const drivers = await prisma.driverProfile.findMany({
      select: {
        id: true, fullName: true,
        user: { select: { displayName: true, phones: { select: { e164: true } } } },
      },
    });
    return drivers.filter((driver) => matchesDriverSmartSearch(driver, keyword)).map((driver) => driver.id);
  }

  function mapTripAccountingCarType(value) {
    const normalized = String(value || "").toUpperCase();

    if (normalized === "CAR_5") return "Xe 5 chỗ";
    if (normalized === "CAR_7") return "Xe 7 chỗ";
    if (normalized === "CAR_16") return "Xe 16 chỗ";

    return normalized || "";
  }

  function mapTripAccountingDirection(value) {
    const normalized = String(value || "").toUpperCase();

    if (normalized === "ONE_WAY") return "Một chiều";
    if (normalized === "ROUND_TRIP") return "Khứ hồi";

    return normalized || "";
  }

  const COMMISSION_OUTPUT_VAT_RATE = 8;

  function splitVatIncludedAmount(grossAmount, vatRate = COMMISSION_OUTPUT_VAT_RATE) {
    const gross = Math.max(0, Number(grossAmount || 0));
    const net = Math.round(gross / (1 + Number(vatRate || 0) / 100));
    return { gross, net, vat: gross - net, vatRate: Number(vatRate || 0) };
  }

  function buildCompletedTripAccountingRow(trip) {
    const driverName =
      trip?.driver?.driverProfile?.fullName ||
      trip?.driver?.displayName ||
      trip?.driver?.phones?.[0]?.e164 ||
      "";

    const driverPhone = trip?.driver?.phones?.[0]?.e164 || "";

    const riderName =
      trip?.riderName ||
      trip?.rider?.riderProfile?.fullName ||
      trip?.rider?.displayName ||
      trip?.riderPhone ||
      "";

    const commission = splitVatIncludedAmount(trip.commissionAmountSnapshot);

    return {
      rowType: "COMPLETED_TRIP",
      rowTypeLabel: "Chuyến hoàn thành",

      tripId: trip.id,
      eventAt: trip.updatedAt,
      status: trip.status || "COMPLETED",

      driverName,
      driverPhone,
      riderName,

      carType: trip.carType || "",
      direction: trip.direction || "",

      totalPrice: Number(trip.totalPrice || 0),
      commissionAmount: commission.gross,
      commissionNetAmount: commission.net,
      commissionOutputVatAmount: commission.vat,
      commissionOutputVatRate: commission.vatRate,
      driverVatAmount: Number(trip.driverVatAmountSnapshot || 0),
      driverPitAmount: Number(trip.driverPitAmountSnapshot || 0),

      totalDeduction:
        Number(trip.requiredWalletAmountSnapshot || 0) ||
        Number(trip.driverTaxTotalSnapshot || 0),

      driverReceive: Number(trip.driverReceiveSnapshot || 0),

      penaltyAmount: null,
      note: "",
    };
  }

  function buildPenaltyTripAccountingRow(penalty) {
    const fallbackDriverName =
      penalty?.trip?.driver?.driverProfile?.fullName ||
      penalty?.trip?.driver?.displayName ||
      penalty?.trip?.driver?.phones?.[0]?.e164 ||
      "";

    const fallbackDriverPhone = penalty?.trip?.driver?.phones?.[0]?.e164 || "";

    return {
      rowType: "CANCEL_PENALTY",
      rowTypeLabel: "Phạt huỷ chuyến",

      tripId: penalty.tripId,
      eventAt: penalty.approvedAt || penalty.createdAt,
      status: penalty.tripStatusSnapshot || "CANCELLED",

      driverName: penalty.driverNameSnapshot || fallbackDriverName,
      driverPhone: penalty.driverPhoneSnapshot || fallbackDriverPhone,

      carType: penalty?.trip?.carType || "",
      carTypeLabel: mapTripAccountingCarType(penalty?.trip?.carType),
      direction: penalty?.trip?.direction || "",
      directionLabel: mapTripAccountingDirection(penalty?.trip?.direction),

      totalPrice: null,
      commissionAmount: null,
      driverVatAmount: null,
      driverPitAmount: null,
      totalDeduction: null,
      driverReceive: null,

      penaltyAmount: Number(penalty.penaltyAmount || 0),
      note: `Phạt huỷ chuyến ${penalty.tripId}`,
    };
  }

  function normalizeSystemNotificationAudience(value) {
    const normalized = String(value || "")
      .trim()
      .toUpperCase();

    if (normalized === "DRIVER" || normalized === "RIDER") {
      return normalized;
    }

    return "";
  }

  function sanitizeSystemNotificationText(value) {
    return String(value || "").trim();
  }

  function mapSystemNotificationItem(item) {
    return {
      id: item.id,
      audience: item.audience,
      title: item.title,
      message: item.message,
      isActive: Boolean(item.isActive),
      isPinnedByDefault: Boolean(item.isPinnedByDefault),
      isPinRequired: Boolean(item.isPinRequired),
      pinOrder: Number(item.pinOrder) || 0,
      createdByAdminId: item.createdByAdminId ?? null,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      createdBy: item.createdBy
        ? {
            id: item.createdBy.id,
            username: item.createdBy.username,
            role: item.createdBy.role,
          }
        : null,
    };
  }

  function getWeekRange(fromRaw, toRaw) {
    if (fromRaw && toRaw) {
      const from = new Date(fromRaw);
      const to = new Date(toRaw);

      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        return null;
      }

      from.setHours(0, 0, 0, 0);
      to.setHours(23, 59, 59, 999);

      return { from, to };
    }

    const now = new Date();
    const day = now.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;

    const from = new Date(now);
    from.setDate(now.getDate() + diffToMonday);
    from.setHours(0, 0, 0, 0);

    const to = new Date(from);
    to.setDate(from.getDate() + 6);
    to.setHours(23, 59, 59, 999);

    return { from, to };
  }

  function getSettlementWeekKey(date = new Date()) {
    const d = new Date(date);
    const day = d.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;

    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);

    const yyyy = monday.getFullYear();
    const mm = String(monday.getMonth() + 1).padStart(2, "0");
    const dd = String(monday.getDate()).padStart(2, "0");

    return `${yyyy}-${mm}-${dd}`;
  }

  function getStartOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function getTwentyFourHoursAgo() {
    return new Date(Date.now() - 24 * 60 * 60 * 1000);
  }

  function queueDriverWalletNotification(params) {
    void createDriverWalletNotification(params).catch((error) => {
      console.error("[wallet] Post-commit notification failed", error);
    });
  }

  async function createDriverWalletNotification({
    req,
    userId,
    title,
    message,
  }) {
    if (!userId || !title || !message) {
      return null;
    }

    const notification = await prisma.systemNotification.create({
      data: {
        audience: "DRIVER",
        targetType: "USER",
        targetUserId: userId,
        title: String(title).trim(),
        message: String(message).trim(),
        isActive: true,
      },
    });

    emitDriverNotificationChanged(req, {
      source: "driver_wallet_notification_created",
      audience: "DRIVER",
      targetUserId: userId,
      notificationId: notification.id,
      updatedAt: notification.updatedAt || notification.createdAt,
    });

    try {
      await sendSystemNotificationToDriver(userId, notification);
    } catch (pushError) {
      console.error("createDriverWalletNotification push error:", pushError);
    }

    return notification;
  }

  function emitAdminDashboardChanged(req, payload = {}) {
    try {
    const io = req.app?.get?.("io");

    if (!io) return;

    const eventPayload = {
      source: payload.source || "admin_ledger_changed",
      withdrawRequestId: payload.withdrawRequestId || null,
      driverProfileId: payload.driverProfileId || null,
      status: payload.status || null,
      updatedAt: payload.updatedAt || new Date().toISOString(),
    };

    io.to("admins").emit("admin:dashboard_changed", eventPayload);

    console.log(
      "[Socket] Emit admin:dashboard_changed -> admins",
      JSON.stringify(eventPayload),
    );
    } catch (error) {
      console.error("[admin] Post-commit dashboard event failed", error);
    }
  }

  function emitDriverNotificationChanged(req, payload = {}) {
    const io = req.app?.get?.("io");

    if (!io) return;

    const audience = String(payload.audience || "DRIVER")
      .trim()
      .toUpperCase();

    const targetUserId = payload.targetUserId
      ? String(payload.targetUserId).trim()
      : "";

    const eventPayload = {
      source: payload.source || "driver_notification_changed",
      audience,
      targetUserId: targetUserId || null,
      notificationId: payload.notificationId || null,
      updatedAt: payload.updatedAt || new Date().toISOString(),
    };

    if (audience !== "DRIVER") {
      return;
    }

    if (targetUserId) {
      io.to(`driver:${targetUserId}`).emit(
        "driver:notification_changed",
        eventPayload,
      );

      console.log(
        `[Socket] Emit driver:notification_changed -> driver:${targetUserId}`,
        JSON.stringify(eventPayload),
      );

      return;
    }

    io.to("drivers").emit("driver:notification_changed", eventPayload);

    console.log(
      '[Socket] Emit driver:notification_changed -> room "drivers"',
      JSON.stringify(eventPayload),
    );
  }

  function emitRiderNotificationChanged(req, payload = {}) {
    const io = req.app?.get?.("io");

    if (!io) return;

    const audience = String(payload.audience || "RIDER")
      .trim()
      .toUpperCase();

    const targetUserId = payload.targetUserId
      ? String(payload.targetUserId).trim()
      : "";

    const eventPayload = {
      source: payload.source || "rider_notification_changed",
      audience,
      targetUserId: targetUserId || null,
      notificationId: payload.notificationId || null,
      updatedAt: payload.updatedAt || new Date().toISOString(),
    };

    if (audience !== "RIDER") {
      return;
    }

    if (targetUserId) {
      io.to(`rider:${targetUserId}`).emit(
        "rider:notification_changed",
        eventPayload,
      );

      console.log(
        `[Socket] Emit rider:notification_changed -> rider:${targetUserId}`,
        JSON.stringify(eventPayload),
      );

      return;
    }

    io.to("riders").emit("rider:notification_changed", eventPayload);

    console.log(
      '[Socket] Emit rider:notification_changed -> room "riders"',
      JSON.stringify(eventPayload),
    );
  }

  async function buildWeeklySettlementSnapshot(from, to) {
    const [
      commissionHoldAgg,
      commissionRefundAgg,
      walletBalanceAgg,
      approvedWithdraws,
      paidWithdraws,
      pendingWithdraws,
    ] = await Promise.all([
      prisma.driverWalletTransaction.aggregate({
        where: {
          type: "COMMISSION_HOLD",
          createdAt: {
            gte: from,
            lte: to,
          },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.driverWalletTransaction.aggregate({
        where: {
          type: "COMMISSION_REFUND",
          createdAt: {
            gte: from,
            lte: to,
          },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.driverProfile.aggregate({
        _sum: { balance: true },
        _count: { id: true },
      }),
      prisma.driverWithdrawRequest.findMany({
        where: {
          status: "APPROVED",
          approvedAt: {
            gte: from,
            lte: to,
          },
        },
        orderBy: { approvedAt: "asc" },
        include: {
          bankAccount: true,
          driverProfile: {
            include: {
              user: {
                select: {
                  id: true,
                  displayName: true,
                  phones: {
                    select: {
                      e164: true,
                      isVerified: true,
                      createdAt: true,
                    },
                    orderBy: { createdAt: "desc" },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      }),
      prisma.driverWithdrawRequest.aggregate({
        where: {
          status: "PAID",
          paidAt: {
            gte: from,
            lte: to,
          },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.driverWithdrawRequest.aggregate({
        where: {
          status: "PENDING",
          createdAt: {
            gte: from,
            lte: to,
          },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const commissionHold = Number(commissionHoldAgg._sum.amount || 0);
    const commissionRefund = Number(commissionRefundAgg._sum.amount || 0);
    const commissionNet = commissionHold - commissionRefund;

    const withdrawApprovedTotal = approvedWithdraws.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0,
    );

    const withdrawApprovedCount = approvedWithdraws.length;
    const withdrawPaidTotal = Number(paidWithdraws._sum.amount || 0);
    const withdrawPaidCount = Number(paidWithdraws._count.id || 0);

    const withdrawPendingTotal = Number(pendingWithdraws._sum.amount || 0);
    const withdrawPendingCount = Number(pendingWithdraws._count.id || 0);

    const walletBalanceTotal = Number(walletBalanceAgg._sum.balance || 0);
    const activeDriverCount = Number(walletBalanceAgg._count.id || 0);

    return {
      summary: {
        commissionHold,
        commissionRefund,
        commissionNet,

        withdrawApprovedTotal,
        withdrawApprovedCount,

        withdrawPaidTotal,
        withdrawPaidCount,

        withdrawPendingTotal,
        withdrawPendingCount,

        walletBalanceTotal,
        activeDriverCount,
      },
      withdrawRequests: approvedWithdraws,
    };
  }

  async function buildCommissionPayoutSummary() {
    const [holdAgg, refundAgg, payoutAgg] = await Promise.all([
      prisma.driverWalletTransaction.aggregate({
        where: { type: "COMMISSION_HOLD" },
        _sum: { amount: true },
      }),
      prisma.driverWalletTransaction.aggregate({
        where: { type: "COMMISSION_REFUND" },
        _sum: { amount: true },
      }),
      prisma.commissionPayout.aggregate({
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const commissionHoldTotal = Number(holdAgg._sum.amount || 0);
    const commissionRefundTotal = Number(refundAgg._sum.amount || 0);
    const commissionTransferredTotal = Number(payoutAgg._sum.amount || 0);
    const commissionNeedTransfer =
      commissionHoldTotal - commissionRefundTotal - commissionTransferredTotal;

    return {
      commissionHoldTotal,
      commissionRefundTotal,
      commissionTransferredTotal,
      commissionNeedTransfer: Math.max(0, commissionNeedTransfer),
      payoutCount: Number(payoutAgg._count.id || 0),
    };
  }

  async function buildDashboardData(currentAdmin) {
    const now = new Date();
    const todayStart = getStartOfToday();
    const last24h = getTwentyFourHoursAgo();
    const isAdmin =
      String(currentAdmin?.role || "")
        .trim()
        .toUpperCase() === "ADMIN";

    const [
      pendingVerifyCount,
      unassignedCount,
      assignedCount,
      recentAlertsCount,
      driverKycPendingCount,
      feedbackNewCount,

      urgentPendingTrips,
      urgentUnassignedTrips,
      urgentDriverKycs,
      urgentFeedbacks,

      todayCreatedCount,
      todayVerifiedCount,
      todayCompletedCount,
      todayCancelledCount,
      totalCompletedTrips,

      walletAgg,
      withdrawPendingAgg,
      withdrawApprovedAgg,
      commissionSummary,
      settlementPendingCount,
      driverConfig,
      systemConfig,
      feedbackInReviewCount,
      driverTripPenaltyPendingCount,
    ] = await Promise.all([
      prisma.trip.count({
        where: {
          status: "PENDING",
          isVerified: false,
          cancelledAt: null,
        },
      }),
      prisma.trip.count({
        where: {
          status: "PENDING",
          isVerified: true,
          cancelledAt: null,
        },
      }),
      prisma.trip.count({
        where: {
          status: {
            in: ["ACCEPTED", "CONTACTED", "IN_PROGRESS"],
          },
        },
      }),
      prisma.adminAlertLog.count({
        where: {
          readAt: null,
          sentAt: {
            gte: last24h,
          },
        },
      }),
      prisma.driverProfile.count({
        where: {
          status: "PENDING",
        },
      }),
      prisma.feedback.count({
        where: {
          status: "NEW",
        },
      }),

      prisma.trip.findMany({
        where: {
          status: "PENDING",
          isVerified: false,
          cancelledAt: null,
        },
        orderBy: { createdAt: "asc" },
        take: 5,
        select: {
          id: true,
          riderName: true,
          riderPhone: true,
          pickupAddress: true,
          dropoffAddress: true,
          totalPrice: true,
          createdAt: true,
        },
      }),
      prisma.trip.findMany({
        where: {
          status: "PENDING",
          isVerified: true,
          cancelledAt: null,
        },
        orderBy: { createdAt: "asc" },
        take: 5,
        select: {
          id: true,
          riderName: true,
          riderPhone: true,
          pickupAddress: true,
          dropoffAddress: true,
          totalPrice: true,
          createdAt: true,
          unassignedTripAlertCount: true,
          unassignedTripAlertAt: true,
        },
      }),
      prisma.driverProfile.findMany({
        where: {
          status: "PENDING",
        },
        orderBy: { createdAt: "asc" },
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          vehicleType: true,
          plateNumber: true,
          user: {
            select: {
              id: true,
              displayName: true,
              phones: {
                select: {
                  e164: true,
                  isVerified: true,
                  createdAt: true,
                },
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
        },
      }),
      prisma.feedback.findMany({
        where: {
          status: "NEW",
        },
        orderBy: { createdAt: "asc" },
        take: 5,
        select: {
          id: true,
          actorRole: true,
          source: true,
          subject: true,
          message: true,
          senderName: true,
          senderPhone: true,
          createdAt: true,
        },
      }),

      prisma.trip.count({
        where: {
          createdAt: {
            gte: todayStart,
          },
        },
      }),
      prisma.trip.count({
        where: {
          isVerified: true,
          verifiedAt: {
            gte: todayStart,
          },
        },
      }),
      prisma.trip.count({
        where: {
          status: "COMPLETED",
          updatedAt: {
            gte: todayStart,
          },
        },
      }),
      prisma.trip.count({
        where: {
          status: "CANCELLED",
          cancelledAt: {
            gte: todayStart,
          },
        },
      }),

      prisma.trip.count({ where: { status: "COMPLETED" } }),

      prisma.driverProfile.aggregate({
        _sum: { balance: true },
        _count: { id: true },
      }),
      prisma.driverWithdrawRequest.aggregate({
        where: { status: "PENDING" },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.driverWithdrawRequest.aggregate({
        where: { status: "APPROVED" },
        _sum: { amount: true },
        _count: { id: true },
      }),
      buildCommissionPayoutSummary(),
      prisma.weeklyCommissionSettlement.count({
        where: { status: "PENDING" },
      }),
      prisma.driverConfig.findFirst({
        orderBy: { id: "desc" },
      }),
      prisma.systemConfig.findFirst({
        orderBy: { id: "desc" },
      }),
      prisma.feedback.count({
        where: {
          status: "IN_REVIEW",
        },
      }),
      prisma.driverTripPenaltyLog.count({
        where: {
          status: "PENDING",
        },
      }),
    ]);

    const dashboard = {
      stats: {
        pendingVerifyCount,
        unassignedCount,
        assignedCount,
        recentAlertsCount,
        driverKycPendingCount,
        feedbackNewCount,
        totalCompletedTrips,
      },
      urgent: {
        pendingTrips: urgentPendingTrips.map((item) => ({
          ...item,
          waitingMinutes: Math.floor(
            (now.getTime() - new Date(item.createdAt).getTime()) / 60000,
          ),
        })),
        unassignedTrips: urgentUnassignedTrips.map((item) => ({
          ...item,
          waitingMinutes: Math.floor(
            (now.getTime() - new Date(item.createdAt).getTime()) / 60000,
          ),
        })),
        driverKycs: urgentDriverKycs,
        feedbacks: urgentFeedbacks,
      },
      today: {
        createdCount: todayCreatedCount,
        verifiedCount: todayVerifiedCount,
        completedCount: todayCompletedCount,
        cancelledCount: todayCancelledCount,
      },
    };

    if (isAdmin) {
      const pendingVerifyTooLongCount = await prisma.trip.count({
        where: {
          status: "PENDING",
          isVerified: false,
          cancelledAt: null,
          createdAt: {
            lte: new Date(now.getTime() - 30 * 60 * 1000),
          },
        },
      });

      const unassignedTooLongCount = await prisma.trip.count({
        where: {
          status: "PENDING",
          isVerified: true,
          cancelledAt: null,
          createdAt: {
            lte: new Date(now.getTime() - 30 * 60 * 1000),
          },
        },
      });

      dashboard.adminOnly = {
        finance: {
          walletBalanceTotal: Number(walletAgg._sum.balance || 0),
          driverCount: Number(walletAgg._count.id || 0),

          // Việt: Trang chủ phần tài chính cần phản ánh số tiền/yêu cầu
          // đang chờ CHUYỂN thực tế cho tài xế, tức là status APPROVED.
          withdrawPendingTotal: Number(withdrawApprovedAgg._sum.amount || 0),
          withdrawPendingCount: Number(withdrawApprovedAgg._count.id || 0),

          commissionNeedTransfer: Number(
            commissionSummary.commissionNeedTransfer || 0,
          ),
          settlementPendingCount,
        },
        system: {
          commissionPercent: Number(driverConfig?.commissionPercent || 0),
          driverDepositAmount: Number(driverConfig?.driverDepositAmount || 0),
          supportPhoneDriver: systemConfig?.supportPhoneDriver || "",
          supportPhoneRider: systemConfig?.supportPhoneRider || "",
          timezone: systemConfig?.timezone || "Asia/Ho_Chi_Minh",
        },
        risks: {
          pendingVerifyTooLongCount,
          unassignedTooLongCount,

          // Việt: Phần rủi ro vẫn giữ số yêu cầu PENDING
          // để admin biết còn bao nhiêu yêu cầu chưa được duyệt.
          withdrawPendingCount: Number(withdrawPendingAgg._count.id || 0),

          feedbackBacklogCount:
            Number(feedbackNewCount || 0) + Number(feedbackInReviewCount || 0),
          driverTripPenaltyPendingCount: Number(
            driverTripPenaltyPendingCount || 0,
          ),
        },
      };
    }

    dashboard.milestones = await prisma.adminAlertLog.findMany({
      where: { alertType: "TRIP_MILESTONE", success: true },
      orderBy: { sentAt: "asc" },
      select: { id: true, level: true, message: true, sentAt: true },
    });
    return dashboard;
  }

  const ACCOUNTING_EXPORT_GROUPS = [
    { key: "COMMISSION_DETAIL_EXPORT", label: "Chi tiết hoa hồng", kind: "commission_detail" },
    { key: "DRIVER_IDENTITY_EXPORT", label: "Thông tin tài xế kê khai thuế", kind: "driver_identity" },
    {
      key: "BANK_STATEMENT",
      label: "Sao kê ngân hàng",
      kind: "document",
      documentType: "BANK_STATEMENT",
    },
    {
      key: "INPUT_INVOICE",
      label: "HĐ đầu vào",
      kind: "document",
      documentType: "INPUT_INVOICE",
    },
    {
      key: "OUTPUT_INVOICE",
      label: "HĐ đầu ra",
      kind: "document",
      documentType: "OUTPUT_INVOICE",
    },
    {
      key: "COMPANY_CASH_EXPORT",
      label: "Thu chi công ty",
      kind: "company_cash",
    },
    {
      key: "DRIVER_WALLET_EXPORT",
      label: "Ví tài xế",
      kind: "driver_wallet",
    },
    {
      key: "TRIP_EXPORT",
      label: "Chuyến đi",
      kind: "trip_accounting",
    },
    {
      key: "DRIVER_WITHDRAW_EXPORT",
      label: "Tài xế rút ví",
      kind: "driver_withdraw",
    },
    {
      key: "PAYROLL_HR",
      label: "Lương & nhân sự",
      kind: "document",
      documentType: "PAYROLL_HR",
    },
    {
      key: "LEGAL_CONTRACT",
      label: "Hợp đồng pháp lý",
      kind: "document",
      documentType: "LEGAL_CONTRACT",
    },
    {
      key: "REVENUE_REPORT_EXPORT",
      label: "Báo cáo doanh thu lợi nhuận",
      kind: "revenue_report",
    },
    {
      key: "ACCOUNTING_NOTE",
      label: "Ghi chú kế toán",
      kind: "accounting_note",
    },
    {
      key: "WALLET_TRIP_RECONCILIATION_EXPORT",
      label: "Đối chiếu ví và chuyến đi",
      kind: "wallet_trip_reconciliation",
    },
  ];

  function formatDateOnly(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      return "";
    }

    return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  async function getCommissionDetailItems({ start, end }, pendingOnly = false) {
    const trips = await prisma.trip.findMany({
      where: { status: "COMPLETED", commissionInvoiceState: { recognizedAt: { gte: start, lte: end }, ...(pendingOnly ? { issuedAt: null } : {}) } },
      orderBy: [{ commissionInvoiceState: { recognizedAt: "asc" } }, { id: "asc" }],
      select: { id: true, updatedAt: true, commissionInvoiceState: true, acceptedAt: true, driverId: true, totalPrice: true,
        commissionAmountSnapshot: true, commissionPercentSnapshot: true,
        driver: { select: { displayName: true, phones: { select: { e164: true }, orderBy: { createdAt: "asc" }, take: 1 },
          driverProfile: { select: { id: true, fullName: true, citizenId: true, residentialAddress: true } } } } },
    });
    return trips.map(trip => {
      const fee = splitVatIncludedAmount(trip.commissionAmountSnapshot);
      return { tripId: trip.id, eventAt: trip.commissionInvoiceState?.recognizedAt || trip.updatedAt, recognitionEstimated: trip.commissionInvoiceState?.legacyTimestamp ?? true, invoice: trip.commissionInvoiceState?.issuedAt ? { issuedAt: trip.commissionInvoiceState.issuedAt, invoiceNumber: trip.commissionInvoiceState.invoiceNumber, confirmedBy: trip.commissionInvoiceState.confirmedBy } : null, acceptedAt: trip.acceptedAt,
        driverId: trip.driverId, driverName: trip.driver?.driverProfile?.fullName || trip.driver?.displayName || "Chưa cập nhật",
        driverPhone: trip.driver?.phones?.[0]?.e164 || "", citizenId: trip.driver?.driverProfile?.citizenId || "", residentialAddress: trip.driver?.driverProfile?.residentialAddress || "",
        totalPrice: trip.totalPrice, commissionPercent: trip.commissionPercentSnapshot == null ? null : Number(trip.commissionPercentSnapshot),
        commissionGross: fee.gross, commissionNet: fee.net, commissionVat: fee.vat, vatRate: fee.vatRate,
        note: trip.commissionAmountSnapshot == null ? "Thiếu phí chụp tại chuyến; cần đối chiếu" : "" };
    });
  }

  function buildCommissionDetailCsv(items) {
    return buildCsvString([
      ["Ngày ghi nhận (giờ VN)", "Mã chuyến", "Mã tài xế", "Tài xế", "SĐT", "CCCD / số định danh", "Địa chỉ cư trú", "Giá chuyến", "Tỷ lệ hoa hồng (%)", "Phí hoa hồng gồm VAT", "Phí trước VAT (tham khảo)", "VAT (tham khảo)", "Thuế suất VAT tham khảo (%)", "Ghi chú"],
      ...items.map(i => [formatDateTimeExport(i.eventAt), i.tripId, i.driverId, i.driverName, i.driverPhone, i.citizenId, i.residentialAddress,
        i.totalPrice, i.commissionPercent, i.commissionGross, i.commissionNet, i.commissionVat, i.vatRate, i.note]),
    ]);
  }

  async function getAccountingExportPreviewGroups({ quarter, year, month }) {
    const {
      start,
      end,
      quarter: safeQuarter,
      year: safeYear,
    } = getAccountingPeriod(year, quarter, month);

    const [
      bankStatementCount,
      inputInvoiceCount,
      outputInvoiceCount,
      payrollHrCount,
      legalContractCount,
      accountingNoteCount,
      companyCashCount,
      driverWalletCount,
      walletTripReconciliationCount,
      driverWithdrawCount,
      completedTripCount,
      approvedPenaltyCount,
    ] = await Promise.all([
      prisma.accountingDocument.count({
        where: {
          documentType: "BANK_STATEMENT",
          quarter: safeQuarter,
          year: safeYear,
          ...(month ? { month: Number(month) } : {}),
        },
      }),
      prisma.accountingDocument.count({
        where: {
          documentType: "INPUT_INVOICE",
          quarter: safeQuarter,
          year: safeYear,
          ...(month ? { month: Number(month) } : {}),
        },
      }),
      prisma.accountingDocument.count({
        where: {
          documentType: "OUTPUT_INVOICE",
          quarter: safeQuarter,
          year: safeYear,
          ...(month ? { month: Number(month) } : {}),
        },
      }),
      prisma.accountingDocument.count({
        where: {
          documentType: "PAYROLL_HR",
          quarter: safeQuarter,
          year: safeYear,
          ...(month ? { month: Number(month) } : {}),
        },
      }),
      prisma.accountingDocument.count({
        where: {
          documentType: "LEGAL_CONTRACT",
          quarter: safeQuarter,
          year: safeYear,
          ...(month ? { month: Number(month) } : {}),
        },
      }),
      prisma.accountingNote.count({
        where: {
          quarter: safeQuarter,
          year: safeYear,
          ...(month ? { createdAt: { gte: start, lte: end } } : {}),
        },
      }),
      prisma.companyCashTransaction.count({
        where: {
          txnDate: {
            gte: start,
            lte: end,
          },
        },
      }),
      getDriverWalletExportItemsForQuarter({ start, end }).then(
        (items) => items.length,
      ),
      getWalletTripReconciliationItemsForQuarter({ start, end }).then(
        (items) => items.length,
      ),
      prisma.driverWithdrawRequest.count({
        where: {
          createdAt: {
            gte: start,
            lte: end,
          },
        },
      }),
      prisma.trip.count({
        where: {
          status: "COMPLETED",
          updatedAt: {
            gte: start,
            lte: end,
          },
        },
      }),
      prisma.driverTripPenaltyLog.count({
        where: {
          status: "APPROVED",
          approvedAt: {
            gte: start,
            lte: end,
          },
        },
      }),
    ]);

    const commissionItems = await getCommissionDetailItems({ start, end });
    const unassignedDocumentCount = month ? await prisma.accountingDocument.count({ where: { quarter: safeQuarter, year: safeYear, month: null } }) : 0;
    const identityRows = await getDriverAccountingIdentityRows(prisma, { start, end });
    const countMap = {
      DRIVER_IDENTITY_EXPORT: identityRows.length - 1,
      COMMISSION_DETAIL_EXPORT: commissionItems.length,
      BANK_STATEMENT: bankStatementCount,
      INPUT_INVOICE: inputInvoiceCount,
      OUTPUT_INVOICE: outputInvoiceCount,
      COMPANY_CASH_EXPORT: companyCashCount,
      DRIVER_WALLET_EXPORT: driverWalletCount,
      WALLET_TRIP_RECONCILIATION_EXPORT: walletTripReconciliationCount,
      TRIP_EXPORT: completedTripCount + approvedPenaltyCount,
      DRIVER_WITHDRAW_EXPORT: driverWithdrawCount,
      PAYROLL_HR: payrollHrCount,
      LEGAL_CONTRACT: legalContractCount,
      REVENUE_REPORT_EXPORT: 1,
      ACCOUNTING_NOTE: accountingNoteCount,
    };

    const groups = ACCOUNTING_EXPORT_GROUPS.map((group) => {
      const count = countMap[group.key] || 0;

      return {
        key: group.key,
        label: group.label,
        count,
        hasData: count > 0,
      };
    });

    const totalItems = groups.reduce((sum, item) => sum + item.count, 0);

    return {
      quarter: safeQuarter,
      month: month ? Number(month) : null,
      unassignedDocumentCount,
      year: safeYear,
      fromDate: formatDateOnly(start),
      toDate: formatDateOnly(end),
      groups,
      totalItems,
    };
  }

  async function getAccountingExportPackageData({ quarter, year, month }) {
    const period = getAccountingPeriod(year, quarter, month);
    const preview = await getAccountingExportPreviewGroups({ quarter: period.quarter, year, month });

    const groups = preview.groups.map((group) => {
      switch (group.key) {
        case "COMMISSION_DETAIL_EXPORT":
          return { ...group, type: "csv_pdf", folderName: "14-chi-tiet-hoa-hong", fileName: `chi_tiet_hoa_hong_${period.periodKey}.csv` };
        case "DRIVER_IDENTITY_EXPORT":
          return { ...group, type: "pdf", folderName: "13-thong-tin-tai-xe", fileName: `thong_tin_tai_xe_${period.periodKey}.pdf` };

        case "BANK_STATEMENT":
          return {
            ...group,
            type: "documents",
            folderName: "01-sao-ke-ngan-hang",
          };

        case "INPUT_INVOICE":
          return {
            ...group,
            type: "documents",
            folderName: "02-hoa-don-dau-vao",
          };

        case "OUTPUT_INVOICE":
          return {
            ...group,
            type: "documents",
            folderName: "03-hoa-don-dau-ra",
          };

        case "COMPANY_CASH_EXPORT":
          return {
            ...group,
            type: "pdf",
            folderName: "04-thu-chi-cong-ty",
            fileName: `thu_chi_cong_ty_${period.periodKey}.pdf`,
          };

        case "DRIVER_WALLET_EXPORT":
          return {
            ...group,
            type: "pdf",
            folderName: "05-vi-tai-xe",
            fileName: `vi_tai_xe_${period.periodKey}.pdf`,
          };

        case "WALLET_TRIP_RECONCILIATION_EXPORT":
          return {
            ...group,
            type: "pdf",
            folderName: "12-doi-chieu-vi-va-chuyen-di",
            fileName: `doi_chieu_vi_va_chuyen_di_${period.periodKey}.pdf`,
          };

        case "TRIP_EXPORT":
          return {
            ...group,
            type: "pdf",
            folderName: "06-chuyen-di",
            fileName: `chuyen_di_${period.periodKey}.pdf`,
          };

        case "DRIVER_WITHDRAW_EXPORT":
          return {
            ...group,
            type: "pdf",
            folderName: "07-tai-xe-rut-vi",
            fileName: `tai_xe_rut_vi_${period.periodKey}.pdf`,
          };

        case "PAYROLL_HR":
          return {
            ...group,
            type: "documents",
            folderName: "08-luong-nhan-su",
          };

        case "LEGAL_CONTRACT":
          return {
            ...group,
            type: "documents",
            folderName: "09-hop-dong-phap-ly",
          };

        case "REVENUE_REPORT_EXPORT":
          return {
            ...group,
            type: "pdf",
            folderName: "10-bao-cao-doanh-thu-loi-nhuan",
            fileName: `bao_cao_doanh_thu_loi_nhuan_${period.periodKey}.pdf`,
          };

        case "ACCOUNTING_NOTE":
          return {
            ...group,
            type: "pdf",
            folderName: "11-ghi-chu-ke-toan",
            fileName: `ghi_chu_ke_toan_${period.periodKey}.pdf`,
          };

        default:
          return {
            ...group,
            type: "unknown",
          };
      }
    });

    return {
      quarter: period.quarter,
      month: period.month,
      unassignedDocumentCount: preview.unassignedDocumentCount,
      year,
      fromDate: preview.fromDate,
      toDate: preview.toDate,
      zipFileName: `ViNaLighthouse_goviet247_ke_toan_${period.periodKey}.zip`,
      readmeFileName: "README.txt",
      groups,
      totalItems: preview.totalItems,
    };
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  }

  function buildCsvString(rows = []) {
    return (
      "\uFEFF" + rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n")
    );
  }

  function parseCsvRows(csvText = "") {
    const text = String(csvText).replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char === '"') {
        if (quoted && text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (char === "," && !quoted) {
        row.push(cell);
        cell = "";
      } else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        row.push(cell);
        if (row.some((value) => value !== "")) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += char;
      }
    }

    if (cell !== "" || row.length) {
      row.push(cell);
      if (row.some((value) => value !== "")) rows.push(row);
    }
    return rows;
  }

  function buildDriverIncomeSummaryRows(tripRows) {
    if (tripRows.length < 2) {
      return { summaryRows: [[
        "Tài xế",
        "SĐT",
        "Số chuyến hoàn thành",
        "Tổng giá trị chuyến",
        "Phí môi giới đã thu",
        "VAT tài xế",
        "PIT tài xế",
        "Tổng khấu trừ",
        "Tài xế thực nhận",
      ]] };
    }
    const headers = tripRows[0];
    const getIndex = (label) => headers.indexOf(label);
    const indices = {
      rowType: getIndex("Mã loại dòng"),
      name: getIndex("Tài xế"),
      phone: getIndex("SĐT"),
      total: getIndex("Giá chuyến"),
      commission: getIndex("Phí môi giới đã thu (đã gồm VAT)"),
      vat: getIndex("VAT tài xế"),
      pit: getIndex("PIT tài xế"),
      deduction: getIndex("Tổng khấu trừ"),
      received: getIndex("Tài xế thực nhận"),
    };
    const amount = (row, index) =>
      index < 0 ? 0 : Number(String(row[index] || "0").replace(/[^\d-]/g, "")) || 0;
    const summary = new Map();

    for (const row of tripRows.slice(1)) {
      if (row[indices.rowType] !== "COMPLETED_TRIP") continue;
      const name = row[indices.name] || "Chưa có tên";
      const phone = row[indices.phone] || "Chưa có SĐT";
      const key = `${name}\u0000${phone}`;
      const item = summary.get(key) || {
        name,
        phone,
        trips: 0,
        total: 0,
        commission: 0,
        vat: 0,
        pit: 0,
        deduction: 0,
        received: 0,
      };
      item.trips += 1;
      item.total += amount(row, indices.total);
      item.commission += amount(row, indices.commission);
      item.vat += amount(row, indices.vat);
      item.pit += amount(row, indices.pit);
      item.deduction += amount(row, indices.deduction);
      item.received += amount(row, indices.received);
      summary.set(key, item);
    }

    const money = (value) => Number(value || 0).toLocaleString("vi-VN");
    const result = [[
      "Tài xế",
      "SĐT",
      "Số chuyến hoàn thành",
      "Tổng giá trị chuyến",
      "Phí môi giới đã thu",
      "VAT tài xế",
      "PIT tài xế",
      "Tổng khấu trừ",
      "Tài xế thực nhận",
    ]];
    for (const item of summary.values()) {
      result.push([
        item.name,
        item.phone,
        String(item.trips),
        money(item.total),
        money(item.commission),
        money(item.vat),
        money(item.pit),
        money(item.deduction),
        money(item.received),
      ]);
    }
    return { summaryRows: result };
  }

  function formatDateTimeExport(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("vi-VN", {timeZone:"Asia/Ho_Chi_Minh",hour12:false, hour: "2-digit", minute: "2-digit",day:"2-digit",month:"2-digit",year:"numeric"});
  }

  function formatDateOnlyExport(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toISOString().slice(0, 10);
  }

  function getPhoneValue(user) {
    return user?.phones?.[0]?.e164 || "";
  }

  function getDriverDisplayName(driverProfile) {
    return (
      driverProfile?.fullName ||
      driverProfile?.user?.displayName ||
      driverProfile?.user?.phones?.[0]?.e164 ||
      ""
    );
  }

  function resolveStoredFileAbsolutePath(filePath) {
    const cleanPath = String(filePath || "").trim();
    if (!cleanPath) return null;

    return cleanPath;
  }

  function buildAccountingExportReadme({
    month,
    unassignedDocumentCount = 0,
    quarter,
    year,
    fromDate,
    toDate,
    groups = [],
    totalItems = 0,
    adminUsername = "",
  }) {
    const lines = [
      "GO VIET 247 - BO HO SO KE TOAN",
      "=================================",
      month ? `Tháng: ${month}` : `Quý: Q${quarter}`,
      `Năm: ${year}`,
      `Phạm vi: ${fromDate} -> ${toDate}`,
      `Người xuất: ${adminUsername || "admin"}`,
      `Thời gian xuất: ${formatDateTimeExport(new Date())}`,
      `Tổng số mục dữ liệu theo nhóm: ${totalItems}`,
      "",
      "CÁC NHÓM TÀI LIỆU:",
      ...groups.map(
        (group) =>
          `- (${group.folderName || "-"}) ${group.label}: ${group.count} mục`,
      ),
      "",
      "GIẢI THÍCH NGHIỆP VỤ:",
      "- Thư mục 14: chi tiết hoa hồng chuyến hoàn thành theo updatedAt (cùng mốc với báo cáo doanh thu); chưa có mốc hoàn thành bất biến. Không tính giữ ví của chuyến chưa hoàn thành hoặc đã huỷ. CCCD/liên hệ là dữ liệu hiện tại, không phải thông tin người mua đã xác minh. VAT tham khảo theo cấu hình báo cáo hiện tại, không phải hoá đơn đã phát hành; kế toán xác nhận thuế suất và bên mua trước khi lập hoá đơn. Làm tròn VAT từng dòng có thể lệch vài đồng với báo cáo tổng hợp.",
      ...(month ? [`- Hồ sơ tải lên chỉ lấy tháng đã gắn. Có ${unassignedDocumentCount} hồ sơ trong quý chưa gắn tháng, không đưa vào gói này. Ghi chú kế toán lấy theo ngày tạo trong tháng.`] : []),
      "- Khách hàng thanh toán trực tiếp cho tài xế; công ty không trả lương tài xế.",
      "- Bảng kê thu nhập tài xế tổng hợp theo chuyến hoàn thành, gồm giá chuyến, phí môi giới, VAT/PIT tài xế, tổng khấu trừ và số thực nhận. Đây là bảng kê đối soát thu nhập, không phải bảng lương.",
      "- Thư mục 13: mỗi tài xế có chuyến hoàn thành trong kỳ một dòng (cùng mốc updatedAt với bảng kê thu nhập). Có mã tài khoản/hồ sơ, họ tên, CCCD/số định danh và SĐT hiện tại lúc xuất; không phải dữ liệu chụp tại thời điểm chuyến. Thiếu CCCD vẫn được liệt kê để bổ sung. Số định danh dùng đối chiếu MST, chưa xác minh khớp đăng ký thuế. Chưa thu thập ngày cấp, nơi cấp, địa chỉ; kế toán xác nhận và bổ sung theo hồ sơ thực tế.",
      "- Doanh thu chính của công ty là phí môi giới; tổng giá trị chuyến không phải doanh thu công ty.",
      "- Tài xế nạp ví/rút ví là dòng tiền ví tài xế, không phải doanh thu công ty.",
      "- Thu nhập khác có thể gồm phạt huỷ chuyến sau khi trừ các khoản hoàn phạt cho tài xế.",
      "- Lãi tiền gửi ngân hàng được cộng riêng vào doanh thu tài chính, tổng thu và lợi nhuận tạm tính. Hệ thống nhận diện giao dịch Thu > Thu khác có nguồn BANK_INTEREST hoặc diễn giải bắt đầu bằng Lãi tiền gửi/Lãi ngân hàng (có thể có tiền tố Thu). Khi nhập có thể giữ nguồn là tên ngân hàng và ghi rõ diễn giải này.",
      "- Chi phí công ty gồm các khoản chi thực tế như Marketing, AWS, Server, lương nhân sự, vận hành, chủ sở hữu rút tiền, chi khác và hoàn tiền nếu được ghi nhận là chi phí.",
      "- Hoàn phí Google Ads/TikTok Ads được nhập Thu > Thu khác với nguồn GOOGLE_ADS_REFUND/TIKTOK_ADS_REFUND, kèm chứng từ/ mã hoàn và giao dịch chi gốc. Báo cáo trừ khoản hoàn khỏi chi phí Marketing trong kỳ nhận hoàn, không tính là doanh thu mới.",
      "",
      "CÁCH MỞ VÀ PHẠM VI:",
      "- Các bảng dữ liệu hệ thống là PDF khổ A4/A3 ngang, lặp tiêu đề cột và đánh số Trang x/y. Mỗi giao dịch giữ các thông tin chính trên cùng một dòng; mã tham chiếu và diễn giải phụ nằm ngay dưới dòng đó.",
      "- STT được đánh liên tục trong từng báo cáo. Người tạo dữ liệu giống nhau được ghi ở chân trang; các cột mã kỹ thuật trùng ý với nhãn hiển thị không chiếm cột riêng.",
      "- Tổng số mục theo nhóm có dữ liệu liên quan hoặc chồng chéo giữa các bảng; không phải số tệp hay số giao dịch ngân hàng độc lập.",
      "- Tài liệu kế toán tải lên (sao kê, hoá đơn, hợp đồng, hồ sơ nhân sự) được giữ theo định dạng gốc; không có dữ liệu thì thư mục có thể trống.",
      "- Thư mục 06-chuyen-di có bảng tổng hợp thu nhập theo từng tài xế và một file riêng chứa chi tiết chuyến hoàn thành/phạt huỷ trong kỳ.",
      "- Các bảng hệ thống che số tài khoản, kể cả số ghi trong diễn giải sau nhãn STK/số tài khoản, chỉ giữ 4 số cuối. Dòng ghi chú có mật khẩu được ẩn; các dòng giải trình khác được giữ lại.",
      "- File Ví tài xế liệt kê biến động số dư. Yêu cầu rút tiền có ở file Tài xế rút ví; khoản phạt cũ đã quy về khoản giữ gốc không xuất lặp.",
      "- File Đối chiếu ví và chuyến đi liệt kê các khoản giữ trong ví chưa nằm trong file Chuyến đi; đây là dữ liệu đối chiếu, không phải doanh thu bổ sung.",
      "",
    ];

    return lines.join("\n");
  }

  async function buildAccountingNotesCsvForQuarter({ quarter, year, month }) {
    const {
      start,
      end,
      quarter: safeQuarter,
      year: safeYear,
    } = getAccountingPeriod(year, quarter, month);

    const completedAgg = await prisma.trip.aggregate({
      where: {
        status: "COMPLETED",
        updatedAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        totalPrice: true,
        commissionAmountSnapshot: true,
        driverVatAmountSnapshot: true,
        driverPitAmountSnapshot: true,
        requiredWalletAmountSnapshot: true,
        driverReceiveSnapshot: true,
      },
      _count: { id: true },
    });

    const penaltyAgg = await prisma.driverTripPenaltyLog.aggregate({
      where: {
        status: "APPROVED",
        approvedAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        penaltyAmount: true,
      },
      _count: { id: true },
    });

    const penaltyRefundSummary = await getPenaltyRefundSummary({
      start,
      end,
    });
    const awsRefund = await getAwsExpenseRefundTotal({ start, end });
    const marketingRefund = await getMarketingExpenseRefundTotal({ start, end });
    const [walletRawCount, walletExportItems] = await Promise.all([
      prisma.driverWalletTransaction.count({
        where: { createdAt: { gte: start, lte: end } },
      }),
      getDriverWalletExportItemsForQuarter({ start, end }),
    ]);
    const mistakenTopupReversals = walletExportItems.filter(
      (item) =>
        item.type === "ADJUST_SUBTRACT" &&
        /cộng lộn|nap nham|nạp nhầm/i.test(String(item.note || "")),
    );
    const mistakenTopupReversalTotal = mistakenTopupReversals.reduce(
      (sum, item) => sum + Math.abs(Number(item.amount || 0)),
      0,
    );

    const penaltyGross = Number(penaltyAgg._sum.penaltyAmount || 0);
    const penaltyRefund = Number(penaltyRefundSummary.amount || 0);
    const penaltyNet = penaltyGross - penaltyRefund;

    const cashItems = await prisma.companyCashTransaction.findMany({
      where: {
        txnDate: {
          gte: start,
          lte: end,
        },
      },
      select: {
        type: true,
        category: true,
        amount: true,
      },
    });

    const noteItems = await prisma.accountingNote.findMany({
      where: {
        quarter: safeQuarter,
        year: safeYear,
        ...(month ? { createdAt: { gte: start, lte: end } } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    let totalIn = 0;
    let totalOut = 0;
    let driverTopupTotal = 0;
    let driverWithdrawPaidTotal = 0;

    cashItems.forEach((i) => {
      const amount = Number(i.amount || 0);

      if (i.type === "IN") totalIn += amount;
      if (i.type === "OUT") totalOut += amount;
      if (i.category === "DRIVER_TOPUP") driverTopupTotal += amount;
      if (i.category === "DRIVER_WITHDRAW") driverWithdrawPaidTotal += amount;
    });

    const commission = splitVatIncludedAmount(
      completedAgg._sum.commissionAmountSnapshot,
    );

    const summaryItems = [
      {
        code: "COMPLETED_TRIP_TOTAL",
        label: "Tổng giá trị chuyến hoàn thành",
        value: Number(completedAgg._sum.totalPrice || 0),
      },
      {
        code: "COMMISSION_TOTAL",
        label: "Tổng phí môi giới đã thu (đã gồm VAT)",
        value: commission.gross,
      },
      {
        code: "COMMISSION_REVENUE_BEFORE_VAT",
        label: "Doanh thu phí môi giới chưa VAT",
        value: commission.net,
      },
      {
        code: "COMMISSION_OUTPUT_VAT_TOTAL",
        label: `VAT đầu ra phí môi giới (${COMMISSION_OUTPUT_VAT_RATE}%)`,
        value: commission.vat,
      },
      {
        code: "DRIVER_VAT_TOTAL",
        label: "Tổng VAT tài xế",
        value: Number(completedAgg._sum.driverVatAmountSnapshot || 0),
      },
      {
        code: "DRIVER_PIT_TOTAL",
        label: "Tổng PIT tài xế",
        value: Number(completedAgg._sum.driverPitAmountSnapshot || 0),
      },
      {
        code: "DRIVER_DEDUCTION_TOTAL",
        label: "Tổng khấu trừ ví tài xế",
        value: Number(completedAgg._sum.requiredWalletAmountSnapshot || 0),
      },
      {
        code: "DRIVER_RECEIVE_TOTAL",
        label: "Tổng tiền tài xế thực nhận",
        value: Number(completedAgg._sum.driverReceiveSnapshot || 0),
      },
      {
        code: "CANCEL_PENALTY_GROSS",
        label: "Tổng phạt huỷ chuyến trước hoàn",
        value: penaltyGross,
      },
      {
        code: "CANCEL_PENALTY_REFUND",
        label: "Tổng hoàn phạt huỷ chuyến cho tài xế",
        value: penaltyRefund,
      },
      {
        code: "CANCEL_PENALTY_TOTAL",
        label: "Thu nhập khác từ phạt huỷ chuyến sau hoàn",
        value: penaltyNet,
      },
      {
        code: "CANCEL_PENALTY_COUNT",
        label: "Số lượt phạt huỷ chuyến",
        value: Number(penaltyAgg._count.id || 0),
      },
      {
        code: "CANCEL_PENALTY_REFUND_COUNT",
        label: "Số lượt hoàn phạt huỷ chuyến",
        value: Number(penaltyRefundSummary.count || 0),
      },
      {
        code: "LEGACY_HELD_AMOUNT_REFUND_TOTAL",
        label: "Hoàn khoản giữ cho chuyến khách huỷ/chuyến thử (ghi chú ví cũ ghi nhầm là hoàn phạt)",
        value: Number(penaltyRefundSummary.otherHoldRefundAmount || 0),
      },
      {
        code: "LEGACY_HELD_AMOUNT_REFUND_COUNT",
        label: "Số lượt hoàn khoản giữ được phân loại lại",
        value: Number(penaltyRefundSummary.otherHoldRefundCount || 0),
      },
      {
        code: "WALLET_RAW_EVENT_COUNT",
        label: "Số giao dịch ví gốc trong kỳ",
        value: walletRawCount,
      },
      {
        code: "WALLET_EXPORT_ROW_COUNT",
        label: "Số dòng ví thực xuất sau khi loại dòng trùng vòng đời",
        value: walletExportItems.length,
      },
      {
        code: "WALLET_OMITTED_DUPLICATE_COUNT",
        label: "Dòng ví không xuất riêng vì đã được gộp/đối chiếu ở file khác",
        value: walletRawCount - walletExportItems.length,
      },
      {
        code: "MISTAKEN_TOPUP_REVERSAL_TOTAL",
        label: "Khoản cộng nhầm vào ví đã điều chỉnh trừ trong kỳ",
        value: mistakenTopupReversalTotal,
      },
      {
        code: "MISTAKEN_TOPUP_REVERSAL_COUNT",
        label: "Số lượt cộng nhầm đã điều chỉnh trừ",
        value: mistakenTopupReversals.length,
      },
      {
        code: "AWS_EXPENSE_REFUND_TOTAL",
        label: "AWS hoàn chi phí (giảm chi phí AWS, đã nằm trong dòng tiền vào)",
        value: awsRefund,
      },
      {
        code: "MARKETING_EXPENSE_REFUND_TOTAL",
        label: "Google Ads/TikTok Ads hoàn phí (giảm chi phí Marketing, đã nằm trong dòng tiền vào)",
        value: marketingRefund,
      },
      {
        code: "DRIVER_TOPUP_TOTAL",
        label: "Tổng tiền tài xế nạp ví",
        value: driverTopupTotal,
      },
      {
        code: "DRIVER_WITHDRAW_PAID_TOTAL",
        label: "Tổng tiền tài xế rút ví đã chi",
        value: driverWithdrawPaidTotal,
      },
      {
        code: "COMPANY_CASH_IN_TOTAL",
        label: "Tổng dòng tiền vào công ty",
        value: totalIn,
      },
      {
        code: "COMPANY_CASH_OUT_TOTAL",
        label: "Tổng chi công ty",
        value: totalOut,
      },
      {
        code: "COMPANY_CASH_BALANCE",
        label: "Chênh lệch thu chi công ty",
        value: totalIn - totalOut,
      },
    ];

    const rows = [
      [
        "Nhóm",
        "Mã nhóm",
        "Hạng mục",
        "Mã hạng mục",
        "Giá trị",
        "Ghi chú",
        "Người tạo",
        "Ngày tạo",
      ],
      [
        getAccountingNoteGroupLabel("SUMMARY"),
        "SUMMARY",
        `Q${safeQuarter}/${safeYear}`,
        "",
        "",
        "",
        "",
        "",
      ],
      ...summaryItems.map((item) => [
        getAccountingNoteGroupLabel("SUMMARY"),
        "SUMMARY",
        item.label,
        item.code,
        formatMoneyExport(item.value ?? 0),
        "",
        "",
        "",
      ]),
      ["", "", "", "", "", "", "", ""],
      [
        getAccountingNoteGroupLabel("NOTE"),
        "NOTE",
        `Q${safeQuarter}/${safeYear}`,
        "",
        "",
        "",
        "",
        "",
      ],
      ...noteItems.map((item) => [
        getAccountingNoteGroupLabel("NOTE"),
        "NOTE",
        item.title || "",
        "ACCOUNTING_NOTE",
        "",
        item.content || "",
        item.createdByUsername || "",
        formatDateTimeExport(item.createdAt),
      ]),
    ];

    return buildCsvString(rows);
  }

  async function buildCompanyCashCsvForQuarter({ start, end }) {
    const items = await prisma.companyCashTransaction.findMany({
      where: {
        txnDate: {
          gte: start,
          lte: end,
        },
      },
      orderBy: { txnDate: "asc" },
    });

    const rows = [
      [
        "Ngày",
        "Loại",
        "Mã loại",
        "Nhóm",
        "Mã nhóm",
        "Số tiền",
        "Ghi chú",
        "Nguồn",
        "Mã nguồn",
        "Mã tham chiếu",
        "Người tạo",
      ],
      ...items.map((item) => [
        formatDateTimeExport(item.txnDate),
        getCompanyCashTypeLabel(item.type),
        item.type || "",
        getCompanyCashCategoryLabel(item.category),
        item.category || "",
        formatMoneyExport(item.amount || 0),
        item.note || "",
        getCompanyCashSourceLabel(item.source),
        item.source || "",
        item.referenceCode || "",
        item.createdByUsername || "",
      ]),
    ];

    return buildCsvString(rows);
  }

  const DRIVER_WALLET_EXPORT_TYPE_LABELS = {
    TOPUP: "Tài xế nạp ví",
    COMMISSION_HOLD: "Phí môi giới",
    COMMISSION_REFUND: "Hoàn phí môi giới",
    TRIP_CANCEL_PENALTY: "Phạt huỷ chuyến",
    DRIVER_VAT_HOLD: "VAT tài xế",
    DRIVER_VAT_REFUND: "Hoàn VAT tài xế",
    DRIVER_PIT_HOLD: "PIT tài xế",
    DRIVER_PIT_REFUND: "Hoàn PIT tài xế",
    WITHDRAW_REQUEST: "Yêu cầu rút tiền",
    WITHDRAW_REJECT_REFUND: "Hoàn tiền từ chối rút",
    WITHDRAW_PAID: "Đã chuyển khoản rút ví",
    ADJUST_ADD: "Điều chỉnh cộng",
    ADJUST_SUBTRACT: "Điều chỉnh trừ",
  };

  const COMPANY_CASH_TYPE_LABELS = {
    IN: "Thu",
    OUT: "Chi",
  };

  const COMPANY_CASH_CATEGORY_LABELS = {
    OWNER_CAPITAL: "Chủ sở hữu góp vốn",
    OWNER_LOAN_IN: "Chủ sở hữu cho công ty vay (không lãi)",
    DRIVER_TOPUP: "Tài xế nạp ví",
    COMMISSION_IN: "Phí môi giới",
    OTHER_IN: "Thu khác",
    MARKETING: "Marketing",
    AWS: "AWS",
    SERVER: "Máy chủ",
    SOFTWARE_API: "Phần mềm, API và dịch vụ số",
    BANK_FEES: "Phí ngân hàng và thanh toán",
    TAXES_FEES: "Thuế và phí công ty",
    INTEREST_EXPENSE: "Lãi vay",
    SALARY: "Lương",
    OPERATIONS: "Vận hành",
    DRIVER_WITHDRAW: "Tài xế rút ví",
    OWNER_WITHDRAW: "Chủ sở hữu rút tiền",
    OWNER_LOAN_REPAYMENT: "Công ty trả gốc vay chủ sở hữu (không lãi)",
    REFUND: "Chi hoàn tiền",
    OTHER_OUT: "Chi khác",
    DRIVER_CANCEL_PENALTY: "Phạt hủy chuyến tài xế",
  };

  const COMPANY_CASH_CATEGORIES_BY_TYPE = {
    IN: new Set([
      "OWNER_CAPITAL",
      "OWNER_LOAN_IN",
      "DRIVER_TOPUP",
      "COMMISSION_IN",
      "OTHER_IN",
    ]),
    OUT: new Set([
      "MARKETING",
      "AWS",
      "SERVER",
      "SOFTWARE_API",
      "BANK_FEES",
      "TAXES_FEES",
      "INTEREST_EXPENSE",
      "SALARY",
      "OPERATIONS",
      "DRIVER_WITHDRAW",
      "OWNER_WITHDRAW",
      "OWNER_LOAN_REPAYMENT",
      "REFUND",
      "OTHER_OUT",
    ]),
  };

  const COMPANY_CASH_SOURCE_LABELS = {
    DRIVER_WALLET_TOPUP: "Tài xế nạp ví",
    DRIVER_WITHDRAW_PAID: "Chi trả tài xế rút ví",
    MANUAL: "Thủ công",
  };

  const DRIVER_WITHDRAW_STATUS_LABELS = {
    PENDING: "Chờ duyệt",
    APPROVED: "Đã duyệt",
    PAID: "Đã chi trả",
    REJECTED: "Đã từ chối",
  };

  const ACCOUNTING_NOTE_GROUP_LABELS = {
    SUMMARY: "TỔNG HỢP",
    NOTE: "GHI CHÚ",
  };

  function getCompanyCashTypeLabel(type) {
    return COMPANY_CASH_TYPE_LABELS[type] || type || "";
  }

  function getCompanyCashCategoryLabel(category) {
    return COMPANY_CASH_CATEGORY_LABELS[category] || category || "";
  }

  function getCompanyCashSourceLabel(source) {
    return COMPANY_CASH_SOURCE_LABELS[source] || source || "";
  }

  function getDriverWalletTypeLabel(type, note = "") {
    if (type === "ADJUST_ADD" && /hoàn.*phạt.*huỷ/i.test(note || "")) return "Hoàn tiền phạt chuyến";
    return DRIVER_WALLET_EXPORT_TYPE_LABELS[type] || type || "";
  }

  function getDriverWithdrawStatusLabel(status) {
    return DRIVER_WITHDRAW_STATUS_LABELS[status] || status || "";
  }

  function getAccountingNoteGroupLabel(code) {
    return ACCOUNTING_NOTE_GROUP_LABELS[code] || code || "";
  }

  async function buildRevenueReportCsvForQuarter({ start, end }) {
    const completedAgg = await prisma.trip.aggregate({
      where: {
        status: "COMPLETED",
        updatedAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        commissionAmountSnapshot: true,
        totalPrice: true,
      },
      _count: { id: true },
    });

    const penaltyAgg = await prisma.driverTripPenaltyLog.aggregate({
      where: {
        status: "APPROVED",
        approvedAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        penaltyAmount: true,
      },
      _count: { id: true },
    });

    const penaltyRefundSummary = await getPenaltyRefundSummary({
      start,
      end,
    });

    const EXPENSE_CATEGORIES = [
      "MARKETING",
      "AWS",
      "SERVER",
      "SALARY",
      "OPERATIONS",
        "SOFTWARE_API",
        "BANK_FEES",
        "TAXES_FEES",
        "INTEREST_EXPENSE",
      "OTHER_OUT",
      "REFUND",
    ];

    const cashItems = await prisma.companyCashTransaction.findMany({
      where: {
        type: "OUT",
        category: {
          in: EXPENSE_CATEGORIES,
        },
        txnDate: {
          gte: start,
          lte: end,
        },
      },
      select: {
        category: true,
        amount: true,
      },
    });
    const awsRefund = await getAwsExpenseRefundTotal({ start, end });
    const marketingRefund = await getMarketingExpenseRefundTotal({ start, end });

    const commission = splitVatIncludedAmount(
      completedAgg._sum.commissionAmountSnapshot,
    );
    const penaltyGross = Number(penaltyAgg._sum.penaltyAmount || 0);
    const penaltyRefund = Number(penaltyRefundSummary.amount || 0);
    const penaltyNet = penaltyGross - penaltyRefund;
    const bankInterest = await getBankInterestIncomeTotal({ start, end });
    const totalIncome = commission.net + penaltyNet + bankInterest;

    let expenseTotal = 0;
    const expenseByCategory = {};

    cashItems.forEach((item) => {
      const category = String(item.category || "").trim();
      const amount = Number(item.amount || 0);

      expenseTotal += amount;

      if (!expenseByCategory[category]) {
        expenseByCategory[category] = 0;
      }

      expenseByCategory[category] += amount;
    });
    if (awsRefund) {
      expenseTotal -= awsRefund;
      expenseByCategory.AWS = (expenseByCategory.AWS || 0) - awsRefund;
    }
    if (marketingRefund) {
      expenseTotal -= marketingRefund;
      expenseByCategory.MARKETING =
        (expenseByCategory.MARKETING || 0) - marketingRefund;
    }

    const profitAmount = totalIncome - expenseTotal;

    const expenseRows =
      Object.keys(expenseByCategory).length > 0
        ? Object.entries(expenseByCategory).map(([category, value]) => [
            "CHI_PHI",
            getCompanyCashCategoryLabel(category),
            formatMoneyExport(value || 0),
          ])
        : [["CHI_PHI", "Chưa ghi nhận chi phí vận hành trong kỳ này", "0"]];

    const rows = [
      ["Nhóm", "Hạng mục", "Giá trị"],

      [
        "DOANH_THU_CHINH",
        "Doanh thu phí môi giới chưa VAT",
        formatMoneyExport(commission.net),
      ],
      [
        "THUE_GTGT_DAU_RA",
        `VAT đầu ra nằm trong phí môi giới (${COMMISSION_OUTPUT_VAT_RATE}%)`,
        formatMoneyExport(commission.vat),
      ],
      [
        "THAM_CHIEU",
        "Tổng phí môi giới đã thu (đã gồm VAT)",
        formatMoneyExport(commission.gross),
      ],

      ["", "", ""],

      [
        "THU_NHAP_KHAC",
        "Phạt huỷ chuyến trước hoàn",
        formatMoneyExport(penaltyGross),
      ],
      [
        "THU_NHAP_KHAC",
        "Hoàn phạt huỷ chuyến cho tài xế",
        formatMoneyExport(penaltyRefund),
      ],
      [
        "THU_NHAP_KHAC",
        "Thu nhập khác từ phạt huỷ sau hoàn",
        formatMoneyExport(penaltyNet),
      ],

      ["", "", ""],

      ["DOANH_THU_TAI_CHINH", "Lãi tiền gửi ngân hàng", formatMoneyExport(bankInterest)],
      ["TONG_THU", "Tổng thu", formatMoneyExport(totalIncome)],

      ["", "", ""],

      ...expenseRows,
      ["CHI_PHI", "Tổng chi phí", formatMoneyExport(expenseTotal)],

      ["", "", ""],

      ["LOI_NHUAN", "Lợi nhuận tạm tính", formatMoneyExport(profitAmount)],

      ["", "", ""],

      [
        "THAM_CHIEU",
        "Tổng giá trị chuyến hoàn thành",
        formatMoneyExport(Number(completedAgg._sum.totalPrice || 0)),
      ],
      [
        "THAM_CHIEU",
        "Số chuyến hoàn thành",
        formatMoneyExport(Number(completedAgg._count.id || 0)),
      ],
      [
        "THAM_CHIEU",
        "Số lượt phạt huỷ chuyến",
        formatMoneyExport(Number(penaltyAgg._count.id || 0)),
      ],
      [
        "THAM_CHIEU",
        "Số lượt hoàn phạt huỷ chuyến",
        formatMoneyExport(Number(penaltyRefundSummary.count || 0)),
      ],
      [
        "THAM_CHIEU",
        "Hoàn khoản giữ đã ghi chú nhầm hoàn phạt (không trừ doanh thu phạt)",
        formatMoneyExport(Number(penaltyRefundSummary.otherHoldRefundAmount || 0)),
      ],
      ["THAM_CHIEU", "AWS hoàn phí đã trừ chi phí AWS", formatMoneyExport(awsRefund)],
      [
        "THAM_CHIEU",
        "Google Ads/TikTok Ads hoàn phí đã trừ chi phí Marketing",
        formatMoneyExport(marketingRefund),
      ],
    ];

    return buildCsvString(rows);
  }

  async function getPenaltyRefundSummary({ start, end }) {
    const items = await prisma.driverWalletTransaction.findMany({
      where: {
        type: "ADJUST_ADD",
        createdAt: {
          gte: start,
          lte: end,
        },
        AND: [
          { note: { contains: "hoàn", mode: "insensitive" } },
          { note: { contains: "phạt", mode: "insensitive" } },
          { note: { contains: "huỷ", mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        amount: true,
        driverProfileId: true,
        tripId: true,
        note: true,
      },
    });

    const tripIds = [...new Set(items.map((item) =>
      item.tripId || item.note?.match(/TripID:\s*([a-z0-9]+)/i)?.[1]
    ).filter(Boolean))];
    const penalties = tripIds.length ? await prisma.driverTripPenaltyLog.findMany({
      where: { status: "APPROVED", tripId: { in: tripIds } },
      select: { tripId: true, driverProfileId: true, penaltyAmount: true },
    }) : [];
    return summarizeApprovedPenaltyRefunds(items, penalties);
  }

  async function getBankInterestIncomeTotal({ start, end }) {
    const items = await prisma.companyCashTransaction.findMany({
      where: {
        type: "IN",
        category: "OTHER_IN",
        txnDate: { gte: start, lte: end },
      },
      select: { amount: true, note: true, source: true },
    });
    return items.reduce((total, item) => {
      const source = String(item.source || "").trim().toUpperCase();
      if (["AWS_REFUND", "GOOGLE_ADS_REFUND", "TIKTOK_ADS_REFUND"].includes(source)) {
        return total;
      }
      const note = String(item.note || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, " ");
      // Recognize the interest notes used by the cash ledger; do not treat
      // every miscellaneous receipt as income (refunds and capital differ).
      const isInterest = source === "BANK_INTEREST" ||
        /^(?:thu\s+)?lai\s+(?:tien gui|ngan hang)\b/.test(note);
      return total + (isInterest ? Number(item.amount || 0) : 0);
    }, 0);
  }

  async function getAwsExpenseRefundTotal({ start, end }) {
    const result = await prisma.companyCashTransaction.aggregate({
      where: {
        type: "IN",
        source: "AWS_REFUND",
        txnDate: { gte: start, lte: end },
      },
      _sum: { amount: true },
    });
    return Number(result._sum.amount || 0);
  }

  async function getMarketingExpenseRefundTotal({ start, end }) {
    const result = await prisma.companyCashTransaction.aggregate({
      where: {
        type: "IN",
        source: { in: ["GOOGLE_ADS_REFUND", "TIKTOK_ADS_REFUND"] },
        txnDate: { gte: start, lte: end },
      },
      _sum: { amount: true },
    });
    return Number(result._sum.amount || 0);
  }

  function formatMoneyExport(value) {
    return Number(value || 0).toLocaleString("vi-VN");
  }

  async function getDriverWalletExportItemsForQuarter({ start, end }) {
    const rawItems = await prisma.driverWalletTransaction.findMany({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
      include: {
        driverProfile: {
          select: {
            fullName: true,
            user: {
              select: {
                displayName: true,
                phones: {
                  select: {
                    e164: true,
                    createdAt: true,
                  },
                  orderBy: { createdAt: "asc" },
                  take: 1,
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const penaltyTripIds = [...new Set(rawItems.filter((item) => item.type === "TRIP_CANCEL_PENALTY" && item.tripId)
      .map((item) => item.tripId))];
    const holdReferences = penaltyTripIds.length ? await prisma.driverWalletTransaction.findMany({
      where: {
        tripId: { in: penaltyTripIds },
        type: { in: ["COMMISSION_HOLD", "DRIVER_VAT_HOLD", "DRIVER_PIT_HOLD", "COMMISSION_REFUND", "DRIVER_VAT_REFUND", "DRIVER_PIT_REFUND"] },
        createdAt: { lte: end },
      },
      select: { id: true, driverProfileId: true, tripId: true, walletHoldId: true, type: true, amount: true, createdAt: true },
    }) : [];
    return normalizeDriverWalletItemsForAccounting(rawItems, holdReferences);
  }

  async function buildDriverWalletCsvForQuarter({ start, end }) {
    const items = await getDriverWalletExportItemsForQuarter({ start, end });

    const rows = [
      [
        "Ngày giờ",
        "Mã giao dịch",
        "Tài xế",
        "SĐT",
        "Loại giao dịch",
        "Mã loại giao dịch",
        "Số tiền",
        "Số dư trước",
        "Số dư sau",
        "Liên quan",
        "Mã chuyến",
        "Mã yêu cầu rút",
        "Ghi chú",
      ],
      ...items.map((item) => {
        const relatedRef = item.tripId
          ? `Chuyến: ${item.tripId}`
          : item.withdrawRequestId
            ? `Rút tiền: ${item.withdrawRequestId}`
            : "-";

        return [
          formatDateTimeExport(item.createdAt),
          item.id,
          getDriverDisplayName(item.driverProfile),
          getPhoneValue(item.driverProfile?.user),
          getDriverWalletTypeLabel(item.type, item.note),
          item.type || "",
          formatMoneyExport(item.amount || 0),
          formatMoneyExport(item.balanceBefore || 0),
          formatMoneyExport(item.balanceAfter || 0),
          relatedRef,
          item.tripId || "",
          item.withdrawRequestId || "",
          item.note || "",
        ];
      }),
    ];

    return buildCsvString(rows);
  }

  const WALLET_TRIP_HOLD_TYPES = new Set([
    "COMMISSION_HOLD",
    "DRIVER_VAT_HOLD",
    "DRIVER_PIT_HOLD",
  ]);

  async function getWalletTripReconciliationItemsForQuarter({ start, end }) {
    const walletItems = await getDriverWalletExportItemsForQuarter({ start, end });
    const [completedTrips, penaltyLogs] = await Promise.all([
      prisma.trip.findMany({
        where: { status: "COMPLETED", updatedAt: { gte: start, lte: end } },
        select: { id: true },
      }),
      prisma.driverTripPenaltyLog.findMany({
        where: { status: "APPROVED", approvedAt: { gte: start, lte: end } },
        select: { tripId: true },
      }),
    ]);

    const reportedTripIds = new Set([
      ...completedTrips.map((item) => item.id),
      ...penaltyLogs.map((item) => item.tripId),
    ]);
    const unmatchedWalletItems = walletItems.filter(
      (item) =>
        WALLET_TRIP_HOLD_TYPES.has(item.type) &&
        item.tripId &&
        !reportedTripIds.has(item.tripId),
    );
    const tripIds = [...new Set(unmatchedWalletItems.map((item) => item.tripId))];

    const trips = tripIds.length
      ? await prisma.trip.findMany({
          where: { id: { in: tripIds } },
          select: {
            id: true,
            status: true,
            updatedAt: true,
            totalPrice: true,
            cancelReason: true,
          },
        })
      : [];
    const tripById = new Map(trips.map((trip) => [trip.id, trip]));
    const reconciliationByTripId = new Map();

    for (const item of unmatchedWalletItems) {
      const current = reconciliationByTripId.get(item.tripId) || {
        tripId: item.tripId,
        driverProfile: item.driverProfile,
        commissionHold: 0,
        driverVatHold: 0,
        driverPitHold: 0,
      };
      const amount = Math.abs(Number(item.amount || 0));

      if (item.type === "COMMISSION_HOLD") current.commissionHold += amount;
      if (item.type === "DRIVER_VAT_HOLD") current.driverVatHold += amount;
      if (item.type === "DRIVER_PIT_HOLD") current.driverPitHold += amount;

      reconciliationByTripId.set(item.tripId, current);
    }

    return [...reconciliationByTripId.values()]
      .map((item) => {
        const trip = tripById.get(item.tripId);
        return {
          ...item,
          trip,
          totalHold: item.commissionHold + item.driverVatHold + item.driverPitHold,
        };
      })
      .sort((a, b) => String(a.tripId).localeCompare(String(b.tripId)));
  }

  async function buildWalletTripReconciliationCsvForQuarter({ start, end }) {
    const items = await getWalletTripReconciliationItemsForQuarter({ start, end });
    const rows = [
      [
        "Mã chuyến",
        "Trạng thái hiện tại",
        "Ngày cập nhật",
        "Giá chuyến",
        "Tài xế",
        "SĐT",
        "Phí môi giới đã giữ",
        "VAT tài xế đã giữ",
        "PIT tài xế đã giữ",
        "Tổng đã giữ",
        "Lý do / giải trình",
      ],
      ...items.map((item) => [
        item.tripId,
        item.trip?.status || "Không tìm thấy chuyến",
        formatDateTimeExport(item.trip?.updatedAt),
        item.trip?.totalPrice == null ? "" : formatMoneyExport(item.trip.totalPrice),
        getDriverDisplayName(item.driverProfile),
        getPhoneValue(item.driverProfile?.user),
        formatMoneyExport(item.commissionHold),
        formatMoneyExport(item.driverVatHold),
        formatMoneyExport(item.driverPitHold),
        formatMoneyExport(item.totalHold),
        item.trip?.cancelReason
          ? `Chuyến chưa nằm trong file Chuyến đi: ${item.trip.cancelReason}`
          : "Chuyến chưa nằm trong file Chuyến đi; dùng file này để đối chiếu khoản giữ trong ví.",
      ]),
    ];

    return buildCsvString(rows);
  }

  async function buildDriverWithdrawCsvForQuarter({ start, end }) {
    const items = await prisma.driverWithdrawRequest.findMany({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
      include: {
        driverProfile: {
          select: {
            fullName: true,
            user: {
              select: {
                displayName: true,
                phones: {
                  select: {
                    e164: true,
                    createdAt: true,
                  },
                  orderBy: { createdAt: "asc" },
                  take: 1,
                },
              },
            },
          },
        },
        bankAccount: true,
      },
      orderBy: { createdAt: "asc" },
    });

    const rows = [
      [
        "Ngày tạo",
        "Mã yêu cầu",
        "Tài xế",
        "SĐT",
        "Số tiền",
        "Trạng thái",
        "Mã trạng thái",
        "Ngân hàng",
        "Số tài khoản",
        "Chủ tài khoản",
        "Ghi chú",
        "Lý do từ chối",
        "Ngày duyệt",
        "Ngày chi trả",
      ],
      ...items.map((item) => [
        formatDateTimeExport(item.createdAt),
        item.id,
        getDriverDisplayName(item.driverProfile),
        getPhoneValue(item.driverProfile?.user),
        formatMoneyExport(item.amount || 0),
        getDriverWithdrawStatusLabel(item.status),
        item.status || "",
        item.bankAccount?.bankName || "",
        item.bankAccount?.accountNumber || "",
        item.bankAccount?.accountHolderName || "",
        item.note || "",
        item.rejectReason || "",
        formatDateTimeExport(item.approvedAt),
        formatDateTimeExport(item.paidAt),
      ]),
    ];

    return buildCsvString(rows);
  }

  async function buildTripAccountingCsvForQuarter({ start, end }) {
    const [completedTrips, approvedPenaltyLogs] = await Promise.all([
      prisma.trip.findMany({
        where: {
          status: "COMPLETED",
          updatedAt: {
            gte: start,
            lte: end,
          },
        },
        select: {
          id: true,
          updatedAt: true,
          status: true,
          totalPrice: true,
          carType: true,
          direction: true,
          commissionAmountSnapshot: true,
          driverVatAmountSnapshot: true,
          driverPitAmountSnapshot: true,
          driverTaxTotalSnapshot: true,
          requiredWalletAmountSnapshot: true,
          driverReceiveSnapshot: true,

          driver: {
            select: {
              displayName: true,
              phones: {
                select: {
                  e164: true,
                  createdAt: true,
                },
                orderBy: { createdAt: "asc" },
                take: 1,
              },
              driverProfile: {
                select: {
                  fullName: true,
                },
              },
            },
          },

          rider: {
            select: {
              displayName: true,
              phones: {
                select: {
                  e164: true,
                  createdAt: true,
                },
                orderBy: { createdAt: "asc" },
                take: 1,
              },
              riderProfile: {
                select: {
                  fullName: true,
                },
              },
            },
          },

          riderName: true,
          riderPhone: true,
        },
        orderBy: { updatedAt: "desc" },
      }),

      prisma.driverTripPenaltyLog.findMany({
        where: {
          status: "APPROVED",
          approvedAt: {
            gte: start,
            lte: end,
          },
        },
        select: {
          id: true,
          tripId: true,
          penaltyAmount: true,
          status: true,
          createdAt: true,
          approvedAt: true,
          driverNameSnapshot: true,
          driverPhoneSnapshot: true,
          tripStatusSnapshot: true,
          trip: {
            select: {
              id: true,
              carType: true,
              direction: true,
            },
          },
        },
        orderBy: { approvedAt: "desc" },
      }),
    ]);

    const completedRows = completedTrips.map(buildCompletedTripAccountingRow);
    const penaltyRows = approvedPenaltyLogs.map(buildPenaltyTripAccountingRow);

    const items = [...completedRows, ...penaltyRows].sort((a, b) => {
      const timeA = new Date(a.eventAt || 0).getTime();
      const timeB = new Date(b.eventAt || 0).getTime();
      return timeA - timeB;
    });

    const rows = [
      [
        "Loại dòng",
        "Mã loại dòng",
        "Mã chuyến",
        "Ngày sự kiện",
        "Trạng thái",
        "Mã trạng thái",
        "Tài xế",
        "SĐT",
        "Loại xe",
        "Mã loại xe",
        "Chiều chuyến",
        "Mã chiều chuyến",
        "Giá chuyến",
        "Phí môi giới đã thu (đã gồm VAT)",
        "Doanh thu phí chưa VAT",
        "VAT đầu ra phí môi giới",
        "Thuế suất VAT phí môi giới",
        "VAT tài xế",
        "PIT tài xế",
        "Tổng khấu trừ",
        "Tài xế thực nhận",
        "Phạt huỷ chuyến",
        "Ghi chú",
      ],
      ...items.map((item) => {
        const rowTypeCode =
          item.penaltyAmount != null && Number(item.penaltyAmount || 0) !== 0
            ? "TRIP_CANCEL_PENALTY"
            : "COMPLETED_TRIP";

        const rowTypeLabel =
          rowTypeCode === "TRIP_CANCEL_PENALTY"
            ? "Phạt huỷ chuyến"
            : "Chuyến hoàn thành";

        return [
          rowTypeLabel,
          rowTypeCode,
          item.tripId || "",
          formatDateTimeExport(item.eventAt),
          item.statusLabel || item.status || "",
          item.status || "",
          item.driverName || "",
          item.driverPhone || "",
          item.carTypeLabel || item.carType || "",
          item.carType || "",
          item.directionLabel || item.direction || "",
          item.direction || "",
          item.totalPrice == null
            ? ""
            : formatMoneyExport(item.totalPrice || 0),
          item.commissionAmount == null
            ? ""
            : formatMoneyExport(item.commissionAmount || 0),
          item.commissionNetAmount == null
            ? ""
            : formatMoneyExport(item.commissionNetAmount || 0),
          item.commissionOutputVatAmount == null
            ? ""
            : formatMoneyExport(item.commissionOutputVatAmount || 0),
          item.commissionOutputVatRate == null
            ? ""
            : `${item.commissionOutputVatRate}%`,
          item.driverVatAmount == null
            ? ""
            : formatMoneyExport(item.driverVatAmount || 0),
          item.driverPitAmount == null
            ? ""
            : formatMoneyExport(item.driverPitAmount || 0),
          item.totalDeduction == null
            ? ""
            : formatMoneyExport(item.totalDeduction || 0),
          item.driverReceive == null
            ? ""
            : formatMoneyExport(item.driverReceive || 0),
          item.penaltyAmount == null
            ? ""
            : formatMoneyExport(item.penaltyAmount || 0),
          item.note || "",
        ];
      }),
    ];

    return buildCsvString(rows);
  }

  async function appendAccountingDocumentsToArchive({
    month,
    archive,
    quarter,
    year,
    documentType,
    folderName,
  }) {
    const items = await prisma.accountingDocument.findMany({
      where: {
        documentType,
        quarter,
        year,
        ...(month ? { month: Number(month) } : {}),
      },
      orderBy: { createdAt: "asc" },
    });

    for (const [index, item] of items.entries()) {
      const s3Key = resolveStoredFileAbsolutePath(item.filePath);

      if (!s3Key) {
        continue;
      }

      try {
        const objectStream = await getObjectStreamFromS3(s3Key);

        const originalName = String(item.fileName || "").trim();
        const safeFileName =
          originalName || `${String(index + 1).padStart(2, "0")}_${item.id}`;

        archive.append(objectStream, {
          name: `${folderName}/${safeFileName}`,
        });
      } catch (error) {
        console.error(
          "appendAccountingDocumentsToArchive getObjectStreamFromS3 error:",
          {
            documentId: item.id,
            s3Key,
            error,
          },
        );
      }
    }

    return items.length;
  }

  return {
    async getDashboard(req, res) {
      try {
        const data = await buildDashboardData(req.admin);

        return res.json({
          success: true,
          data,
        });
      } catch (e) {
        console.error("[Admin] getDashboard error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy dữ liệu trang chủ.",
        });
      }
    },

    async listAlerts(req, res) {
      try {
        const limit = Math.max(1, Math.min(parseInt(req.query.limit || "50", 10) || 50, 200));
        const read = String(req.query.read || "all");
        if (!["all", "unread", "read"].includes(read)) return res.status(400).json({ success: false, message: "Bộ lọc đã xem không hợp lệ." });

        const rows = await prisma.adminAlertLog.findMany({
          where: {...(read === "unread" ? { readAt: null } : read === "read" ? { readAt: { not: null } } : {}),...(typeof req.query.alertId==="string"&&req.query.alertId?{id:req.query.alertId}:{})},
          orderBy: { sentAt: "desc" },
          take: limit,
        });

        res.json({ success: true, alerts: rows });
      } catch (e) {
        console.error("[Admin] listAlerts error:", e);
        res.status(500).json({ success: false, error: "INTERNAL_ERROR" });
      }
    },

    async markAlertRead(req, res) {
      const id = String(req.params.id || "").trim();
      if (!id || id.length > 128) return res.status(400).json({ success: false, message: "Mã cảnh báo không hợp lệ." });
      try {
        // Conditional write preserves the first acknowledgement if two admins click together.
        const changed = await prisma.adminAlertLog.updateMany({
          where: { id, readAt: null },
          data: { readAt: new Date(), readBy: String(req.admin?.username || req.admin?.id || "ADMIN") },
        });
        const alert = await prisma.adminAlertLog.findUnique({ where: { id } });
        if (!alert) return res.status(404).json({ success: false, message: "Không tìm thấy cảnh báo." });
        if (changed.count) {
          req.app?.get?.("io")?.to("admins").emit("admin:alerts_read", { alertId: alert.id, readAt: alert.readAt });
        }
        return res.json({ success: true, alert });
      } catch (error) {
        console.error("[Admin] markAlertRead error:", error?.code || "ERROR");
        return res.status(500).json({ success: false, message: "Chưa đánh dấu được cảnh báo. Vui lòng thử lại." });
      }
    },

    async listAlertsByTrip(req, res) {
      try {
        const { tripId } = req.params;

        const rows = await prisma.adminAlertLog.findMany({
          where: { tripId },
          orderBy: { sentAt: "asc" },
        });

        res.json({ success: true, alerts: rows });
      } catch (e) {
        console.error("[Admin] listAlertsByTrip error:", e);
        res.status(500).json({ success: false, error: "INTERNAL_ERROR" });
      }
    },

    async listSystemNotifications(req, res) {
      try {
        const audience = normalizeSystemNotificationAudience(
          req.query.audience,
        );
        const activeRaw = String(req.query.active || "")
          .trim()
          .toLowerCase();
        const limit = Math.min(toPositiveInt(req.query.limit, 50), 200);

        const where = {
          targetType: "ALL",
        };

        if (audience) {
          where.audience = audience;
        }

        if (activeRaw === "true") {
          where.isActive = true;
        }

        if (activeRaw === "false") {
          where.isActive = false;
        }

        const items = await prisma.systemNotification.findMany({
          where,
          orderBy: [{ isPinnedByDefault: "desc" }, { pinOrder: "desc" }, { createdAt: "desc" }],
          take: limit,
          include: {
            createdBy: {
              select: {
                id: true,
                username: true,
                role: true,
              },
            },
          },
        });

        return res.json({
          success: true,
          items: items.map(mapSystemNotificationItem),
        });
      } catch (e) {
        console.error("[Admin] listSystemNotifications error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy danh sách thông báo hệ thống.",
        });
      }
    },

    async createSystemNotification(req, res) {
      try {
        const title = String(req.body?.title || "").trim();
        const message = String(req.body?.message || "").trim();
        const audience = String(req.body?.audience || "")
          .trim()
          .toUpperCase();

        if (!title) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng nhập tiêu đề thông báo.",
          });
        }

        if (!message) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng nhập nội dung thông báo.",
          });
        }

        if (!["DRIVER", "RIDER"].includes(audience)) {
          return res.status(400).json({
            success: false,
            message: "Đối tượng thông báo không hợp lệ.",
          });
        }

        if (req.body?.isActive !== undefined && typeof req.body.isActive !== "boolean") {
          return res.status(400).json({ success: false, message: "isActive phải là true hoặc false." });
        }
        if (req.body?.isPinnedByDefault !== undefined && typeof req.body.isPinnedByDefault !== "boolean") {
          return res.status(400).json({ success: false, message: "Trạng thái ghim mặc định phải là true hoặc false." });
        }
        if (req.body?.isPinRequired !== undefined && typeof req.body.isPinRequired !== "boolean") {
          return res.status(400).json({ success: false, message: "Trạng thái ghim bắt buộc phải là true hoặc false." });
        }
        const pinOrder = req.body?.pinOrder === undefined ? 0 : Number(req.body.pinOrder);
        if (!Number.isInteger(pinOrder) || pinOrder < 0 || pinOrder > 9999) {
          return res.status(400).json({ success: false, message: "Thứ tự ưu tiên ghim phải là số nguyên từ 0 đến 9999." });
        }
        const isPinRequired = req.body?.isPinRequired ?? false;
        const notification = await prisma.systemNotification.create({
          data: {
            title,
            message,
            audience,
            targetType: "ALL",
            isActive: req.body?.isActive ?? true,
            isPinnedByDefault: isPinRequired || (req.body?.isPinnedByDefault ?? false),
            isPinRequired,
            pinOrder,
            createdByAdminId: req.admin?.id ?? null,
          },
        });

        if (notification.isActive && audience === "DRIVER") {
          emitDriverNotificationChanged(req, {
            source: "admin_system_notification_created",
            audience: "DRIVER",
            notificationId: notification.id,
            updatedAt: notification.updatedAt || notification.createdAt,
          });

          try {
            await sendSystemNotificationToDrivers(notification);
          } catch (pushError) {
            console.error(
              "[Admin] createSystemNotification push error:",
              pushError,
            );
          }
        }

        if (notification.isActive && audience === "RIDER") {
          emitRiderNotificationChanged(req, {
            source: "admin_system_notification_created",
            audience: "RIDER",
            notificationId: notification.id,
            updatedAt: notification.updatedAt || notification.createdAt,
          });

          try {
            await sendSystemNotificationToRiders(notification);
          } catch (pushError) {
            console.error(
              "[Admin] createSystemNotification push error for rider:",
              pushError,
            );
          }
        }

        return res.json({
          success: true,
          message: "Tạo thông báo hệ thống thành công.",
          item: notification,
        });
      } catch (err) {
        console.error("[Admin] createSystemNotification error:", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi tạo thông báo hệ thống.",
        });
      }
    },

    async updateSystemNotification(req, res) {
      try {
        const { id } = req.params;
        const changes = {};
        for (const key of ["isActive", "isPinnedByDefault", "isPinRequired"]) {
          if (!Object.prototype.hasOwnProperty.call(req.body || {}, key)) continue;
          if (typeof req.body[key] !== "boolean") return res.status(400).json({ success: false, message: "Trạng thái thông báo phải là true hoặc false." });
          changes[key] = req.body[key];
        }
        if (Object.prototype.hasOwnProperty.call(req.body || {}, "pinOrder")) {
          const pinOrder = Number(req.body.pinOrder);
          if (!Number.isInteger(pinOrder) || pinOrder < 0 || pinOrder > 9999) return res.status(400).json({ success: false, message: "Thứ tự ưu tiên ghim phải là số nguyên từ 0 đến 9999." });
          changes.pinOrder = pinOrder;
        }
        if (!Object.keys(changes).length) return res.status(400).json({ success: false, message: "Chưa có thay đổi cần lưu." });

        const existed = await prisma.systemNotification.findUnique({
          where: { id },
          select: { id: true, isPinRequired: true },
        });

        if (!existed) {
          return res.status(404).json({
            success: false,
            message: "Không tìm thấy thông báo hệ thống.",
          });
        }

        const nextRequired = changes.isPinRequired ?? existed.isPinRequired;
        if (nextRequired && changes.isPinnedByDefault === false) return res.status(400).json({ success: false, message: "Ghim bắt buộc cần bật Ghim mặc định." });
        if (changes.isPinRequired === true) changes.isPinnedByDefault = true;

        const item = await prisma.systemNotification.update({
          where: { id },
          data: changes,
          include: {
            createdBy: {
              select: {
                id: true,
                username: true,
                role: true,
              },
            },
          },
        });

        if (String(item.audience || "").toUpperCase() === "DRIVER") {
          emitDriverNotificationChanged(req, {
            source: "admin_system_notification_updated",
            audience: "DRIVER",
            notificationId: item.id,
            updatedAt: item.updatedAt || new Date().toISOString(),
          });
        }

        if (String(item.audience || "").toUpperCase() === "RIDER") {
          emitRiderNotificationChanged(req, {
            source: "admin_system_notification_updated",
            audience: "RIDER", notificationId: item.id,
            updatedAt: item.updatedAt || new Date().toISOString(),
          });
        }

        return res.json({
          success: true,
          message: "Đã cập nhật trạng thái thông báo.",
          item: mapSystemNotificationItem(item),
        });
      } catch (e) {
        console.error("[Admin] updateSystemNotification error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi cập nhật trạng thái thông báo.",
        });
      }
    },

    async deleteSystemNotification(req, res) {
      try {
        const item = await prisma.systemNotification.delete({ where: { id: req.params.id } });
        const payload = { source: "admin_system_notification_deleted", audience: item.audience,
          notificationId: item.id, updatedAt: new Date().toISOString() };
        if (item.audience === "DRIVER") emitDriverNotificationChanged(req, payload);
        if (item.audience === "RIDER") emitRiderNotificationChanged(req, payload);
        return res.json({ success: true, message: "Đã xoá thông báo." });
      } catch (e) {
        if (e.code === "P2025") return res.status(404).json({ success: false, message: "Không tìm thấy thông báo." });
        console.error("[Admin] deleteSystemNotification error:", e);
        return res.status(500).json({ success: false, message: "Không xoá được thông báo. Vui lòng thử lại." });
      }
    },

    async listPendingTrips(req, res) {
      try {
        const moneyConfig = await prisma.tripConfig.findFirst();
        const now = new Date();

        const verified = String(req.query.verified || "1");
        const cancelled = String(req.query.cancelled || "0");

        const where = {};

        if (cancelled === "1") {
          where.status = "CANCELLED";
          where.cancelledAt = { not: null };
        } else {
          where.status = "PENDING";
          where.cancelledAt = null;
        }

        if (verified === "1") where.isVerified = true;
        if (verified === "0") where.isVerified = false;

        const page=adminTripPage(req.query,where,{createdAt:"desc"},200);
        const trips = await prisma.trip.findMany({
          where:page.where,
          ...page.args,
          include: {
            rider: {
              include: {
                riderProfile: true,
                phones: true,
              },
            },

            alertLogs: true,

            stops: {
              orderBy: { seq: "asc" },
            },
          },
        });

        const mapped = trips.map((t) => {
          const pendingMinutes = Math.floor(
            (now.getTime() - t.createdAt.getTime()) / 60000,
          );

          const isVerifiedTrip = Boolean(t.isVerified);

          const alertCount = isVerifiedTrip
            ? Number(t.unassignedTripAlertCount || 0)
            : Number(t.pendingTripAlertCount || 0);

          const lastAlertAt = isVerifiedTrip
            ? t.unassignedTripAlertAt
            : t.pendingTripAlertAt;

          return {
            ...adminTripMoney(t, moneyConfig),
            tripId: t.id,
            id: t.id,
            carType: t.carType,
            fuelPreference: t.fuelPreference,

            distanceKm: Number(t.distanceKm || 0),

            totalDriveMinutes: Number(t.totalDriveMinutes || 0),

            estimatedDurationMinutes: Number(t.estimatedDurationMinutes || 0),

            // 👤 Người đặt (account tạo chuyến)
            creatorName:
              t.partnerManagerName || t.partnerCompanyName || t.rider?.displayName || t.rider?.phones?.[0]?.e164 || "",

            creatorPhone: t.partnerCompanyId ? t.partnerManagerPhone || "" : t.rider?.phones?.[0]?.e164 || "",

            // 🚕 Hành khách thực tế
            riderName: t.partnerCompanyName ? `${t.partnerBookerName || t.partnerCompanyName} · Đối tác` : t.riderName || "Khách",
            riderPhone: t.riderPhone || "",

            pickupAddress: t.pickupAddress,
            dropoffAddress: t.dropoffAddress,

            stops: normalizeStops(t.stops),

            pickupTime: t.pickupTime,
            returnTime: t.returnTime,
            direction: t.direction,
            tripType: t.direction,

            totalPrice: Number(t.totalPrice || 0),

            createdAt: t.createdAt,

            pendingMinutes,

            alertCount,
            lastAlertAt,

            status: t.status,
            isVerified: t.isVerified,

            cancelledAt: t.cancelledAt,
            cancelReason: t.cancelReason,
          };
        });

        return res.json({ success: true, trips: mapped, ...await adminTripPageMeta(prisma,page) });
      } catch (e) {
        console.error("[Admin] listPendingTrips error:", e);

        return res
          .status(e?.status || 500)
          .json({ success: false, error: e?.status === 400 ? e.message : "INTERNAL_ERROR" });
      }
    },

    async getTripDetail(req, res) {
      try {
        const moneyConfig = await prisma.tripConfig.findFirst();
        const { id } = req.params;

        const trip = await prisma.trip.findUnique({
          where: { id },
          include: {
            alertLogs: { orderBy: { sentAt: "asc" } },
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
                    vehicleFuelType: true,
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
            stops: {
              orderBy: { seq: "asc" },
            },
          },
        });

        if (!trip) {
          return res.status(404).json({
            success: false,
            error: "TRIP_NOT_FOUND",
          });
        }

        const driverProfile = trip?.driver?.driverProfile || null;
        const driverPhone = trip?.driver?.phones?.[0]?.e164 || "";
        const creatorPhone = trip?.partnerCompanyId ? trip.partnerManagerPhone || "" : trip?.rider?.phones?.[0]?.e164 || "";
        const creatorName =
          trip?.partnerCompanyName || trip?.rider?.displayName || creatorPhone || "Chưa có người đặt";

        res.json({
          success: true,
          trip: {
            ...trip,
            ...adminTripMoney(trip, moneyConfig),
            creatorName,
            creatorPhone,
            riderName:trip.partnerCompanyId ? trip.partnerBookerName || trip.partnerCompanyName : trip.riderName,
            riderPhone:trip.partnerCompanyId ? trip.partnerBookerPhone || "" : trip.riderPhone,
            stops: normalizeStops(trip.stops),
            vehicleColor: driverProfile?.vehicleColor ?? null,
            driverName:
              driverProfile?.fullName ||
              trip?.driver?.displayName ||
              driverPhone ||
              "Tài xế",
            driverPhone,
          },
        });
      } catch (e) {
        console.error("[Admin] getTripDetail error:", e);
        res.status(500).json({ success: false, error: "INTERNAL_ERROR" });
      }
    },

    async getDrivers(req, res) {
      try {
        const exitStatus = String(req.query.exitStatus || "all");
        if (!ACCOUNT_EXIT_FILTERS.includes(exitStatus)) return res.status(400).json({ success: false, message: "Bộ lọc yêu cầu xóa không hợp lệ." });
        const q = String(req.query.q || "").trim();
        const status = String(req.query.status || "ALL");
        const phoneVerified = String(req.query.phoneVerified || "all");
        const tripAcceptBlocked = String(req.query.tripAcceptBlocked || "all");
        const operatingProvinceCode = String(req.query.operatingProvinceCode || "all");
        if (operatingProvinceCode !== "all" && !isProvinceCode(operatingProvinceCode)) return res.status(400).json({ success: false, message: "Tỉnh/thành không hợp lệ." });
        const provinceConfirmed = String(req.query.provinceConfirmed || "all");
        if (!["all", "true", "false"].includes(provinceConfirmed)) return res.status(400).json({ success: false, message: "Bộ lọc xác nhận khu vực không hợp lệ." });
        const sort = String(req.query.sort || "createdAt_desc");

        const page = Math.max(1, parseInt(req.query.page || "1", 10));
        const pageSizeRaw = parseInt(req.query.pageSize || "20", 10);
        const pageSize = Math.min(
          100,
          Math.max(1, isNaN(pageSizeRaw) ? 20 : pageSizeRaw),
        );

        const where = {};

        if (status && status !== "ALL") {
          where.status = status;
        }
        if (tripAcceptBlocked === "true") where.tripAcceptBlocked = true;
        if (tripAcceptBlocked === "false") where.tripAcceptBlocked = false;

        if (phoneVerified === "true") {
          where.user = {
            ...(where.user || {}),
            phones: { some: { isVerified: true } },
          };
        }
        if (phoneVerified === "false") {
          where.user = {
            ...(where.user || {}),
            phones: { some: { isVerified: false } },
          };
        }

        const skip = (page - 1) * pageSize;
        const take = pageSize;

        const include = {
          user: {
            select: {
              accountExitRequests: { where: { appRole: "DRIVER" } },
              id: true,
              displayName: true,
              phones: {
                select: { e164: true, isVerified: true, createdAt: true },
                orderBy: { createdAt: "desc" },
              },
            },
          },
        };

        const candidates = (await prisma.driverProfile.findMany({ where, include })).filter(item => matchesAccountExit(item.user?.accountExitRequests, exitStatus));
        const searched = q
          ? candidates.filter((item) => matchesDriverSmartSearch(item, q))
          : candidates;
        const provinceSummary = driverProvinceSummary(searched);
        const matched = searched.filter(item => (operatingProvinceCode === "all" || (item.operatingProvinceCode || "79") === operatingProvinceCode) && (provinceConfirmed === "all" || (provinceConfirmed === "true" ? Boolean(item.operatingProvinceConfirmedAt) : !item.operatingProvinceConfirmedAt)));
        const total = matched.length;

        const driverUserIds = matched.map((item) => item.userId).filter(Boolean);
        const driverProfileIds = matched.map((item) => item.id).filter(Boolean);

        const [completedTripGroups, cancelledTripGroups, cancellationStats] = await Promise.all([
          prisma.trip.groupBy({
            by: ["driverId"],
            where: {
              driverId: {
                in: driverUserIds,
              },
              status: "COMPLETED",
            },
            _count: {
              id: true,
            },
          }),
          prisma.driverTripPenaltyLog.groupBy({
            by: ["driverProfileId"],
            where: {
              driverProfileId: {
                in: driverProfileIds,
              },
            },
            _count: {
              id: true,
            },
          }),
          getDriverCancellationStats(prisma,driverUserIds),
        ]);

        const completedTripCountMap = new Map(
          completedTripGroups.map((item) => [item.driverId, item._count.id]),
        );

        const cancelledTripCountMap = new Map(
          cancelledTripGroups.map((item) => [
            item.driverProfileId,
            item._count.id,
          ]),
        );

        const mappedItems = matched.map((item) => ({
          ...item,
          completedTripCount: completedTripCountMap.get(item.userId) || 0,
          cancelledTripCount: cancelledTripCountMap.get(item.id) || 0, // legacy clients: penalty records
          ...(cancellationStats.get(item.userId) || {driverCancelledTripCount:0,customerCancelledTripCount:0}),
        }));

        const sortMatch = sort.match(/^(.*)_(asc|desc)$/);
        const driverSortColumns = {
          balance: "balance",
          name: "name",
          phone: "phone",
          vehicletype: "vehicleType",
          vehiclebrand: "vehicleBrand",
          vehiclemodel: "vehicleModel",
          vehiclecolor: "vehicleColor",
          vehiclefueltype: "vehicleFuelType",
          vehicleyear: "vehicleYear",
          platenumber: "plateNumber",
          completedtripcount: "completedTripCount",
          cancelledtripcount: "cancelledTripCount",
          drivercancelledtripcount: "driverCancelledTripCount",
          customercancelledtripcount: "customerCancelledTripCount",
          status: "status",
          createdat: "createdAt",
          exitrequestedat: "exitRequestedAt",
          exitreturnedat: "exitReturnedAt",
        };
        const sortColumn = driverSortColumns[String(sortMatch?.[1] || "createdAt").toLowerCase()] || "createdAt";
        const sortDirection = sortMatch?.[2] === "asc" ? 1 : -1;
        const collator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });
        const sortValue = (item) => {
          if (sortColumn === "balance") return Number(item.balance || 0);
          if (sortColumn === "name") return getDriverDisplayName(item);
          if (sortColumn === "phone") return item.user?.phones?.[0]?.e164 || "";
          if (sortColumn === "vehicleType") return item.vehicleType || "";
          if (sortColumn === "vehicleBrand") return item.vehicleBrand || "";
          if (sortColumn === "vehicleModel") return item.vehicleModel || "";
          if (sortColumn === "vehicleColor") return item.vehicleColor || "";
          if (sortColumn === "vehicleFuelType") return item.vehicleFuelType || "";
          if (sortColumn === "vehicleYear") return Number(item.vehicleYear || 0);
          if (sortColumn === "plateNumber") return item.plateNumber || "";
          if (sortColumn === "completedTripCount") return Number(item.completedTripCount || 0);
          if (sortColumn === "cancelledTripCount") return Number(item.cancelledTripCount || 0);
          if (sortColumn === "driverCancelledTripCount") return item.driverCancelledTripCount;
          if (sortColumn === "customerCancelledTripCount") return item.customerCancelledTripCount;
          if (sortColumn === "status") return item.status || "";
          return new Date(item.createdAt || 0).getTime();
        };

        mappedItems.sort((a, b) => {
          if (sortColumn === "exitRequestedAt" || sortColumn === "exitReturnedAt") {
            return compareAccountExitDates(a.user?.accountExitRequests, b.user?.accountExitRequests, sortColumn, sortDirection)
              || collator.compare(String(a.id), String(b.id));
          }
          const valueA = sortValue(a);
          const valueB = sortValue(b);
          const compared = typeof valueA === "number" && typeof valueB === "number"
            ? valueA - valueB
            : collator.compare(String(valueA), String(valueB));
          return (compared || collator.compare(String(a.id), String(b.id))) * sortDirection;
        });

        const items = mappedItems.slice(skip, skip + take);

        const totalPages = Math.max(1, Math.ceil(total / pageSize));

        return res.json({
          success: true,
          items,
          drivers: items,
          meta: { page, pageSize, total, totalPages, provinceSummary },
        });
      } catch (e) {
        console.error("getDrivers error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy danh sách tài xế.",
        });
      }
    },

    async getDriverWalletSummary(req, res) {
      try {
        const [totalDrivers, verifiedDrivers, walletBalanceAgg] =
          await Promise.all([
            prisma.driverProfile.count(),
            prisma.driverProfile.count({ where: { status: "VERIFIED" } }),
            prisma.driverProfile.aggregate({ _sum: { balance: true } }),
          ]);

        return res.json({
          success: true,
          summary: {
            totalDrivers: Number(totalDrivers || 0),
            verifiedDrivers: Number(verifiedDrivers || 0),
            totalWalletBalance: Number(walletBalanceAgg._sum.balance || 0),
          },
        });
      } catch (e) {
        console.error("getDriverWalletSummary error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy thống kê ví tài xế.",
        });
      }
    },

    async getDriverDetail(req, res) {
      try {
        const { id } = req.params;

        const driver = await prisma.driverProfile.findUnique({
          where: { id },
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                phones: {
                  select: { id: true, e164: true, isVerified: true, createdAt: true },
                  orderBy: { createdAt: "desc" },
                  take: 1,
                },
              },
            },
            documents: true,
            bankAccounts: {
              where: { archivedAt: null },
              orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
            },
          },
        });

        if (!driver) {
          return res.status(404).json({ message: "Không tìm thấy tài xế" });
        }

        const documents = await mapDriverDocumentsForAdmin(driver.documents);
        const authSecurity = req.admin?.role === "ADMIN" ? await (async () => {
          const [credential, activeSessions] = await Promise.all([
            prisma.driverCredential.findUnique({ where: { userId: driver.userId }, select: { passwordChangedAt: true } }),
            prisma.driverSession.count({ where: { userId: driver.userId, revokedAt: null, expiresAt: { gt: new Date() } } }),
          ]);
          return { hasPassword: Boolean(credential), passwordChangedAt: credential?.passwordChangedAt || null, activeSessions };
        })() : undefined;

        const [completedTripCount, cancelledTripCount, cancellationStats] = await Promise.all([
          prisma.trip.count({
            where: {
              driverId: driver.userId,
              status: "COMPLETED",
            },
          }),
          prisma.driverTripPenaltyLog.count({
            where: {
              driverProfileId: driver.id,
            },
          }),
          getDriverCancellationStats(prisma,[driver.userId]),
        ]);

        return res.json({
          ...driver,
          documents,
          ...(authSecurity ? { authSecurity } : {}),
          completedTripCount,
          cancelledTripCount, // legacy clients: penalty records
          ...(cancellationStats.get(driver.userId) || {driverCancelledTripCount:0,customerCancelledTripCount:0}),
        });
      } catch (error) {
        console.error("Lỗi getDriverDetail:", error);
        return res.status(500).json({ message: "Lỗi server" });
      }
    },

    async updateDriverKyc(req, res) {
      try {
        const { id } = req.params;
        const { action, reason } = req.body;

        if (!action || !["APPROVE", "REJECT"].includes(action)) {
          return res.status(400).json({
            message: "Action không hợp lệ. Chỉ nhận APPROVE hoặc REJECT.",
          });
        }

        if (action === "REJECT") {
          const r = (reason || "").trim();
          if (!r) {
            return res
              .status(400)
              .json({ message: "Vui lòng nhập lý do từ chối (bắt buộc)." });
          }
        }

        const actorId = req.admin?.id ?? null;
        const actorUsername = req.admin?.username ?? "admin";

        const profile = await prisma.driverProfile.findUnique({
          where: { id },
          select: { id: true, status: true },
        });

        if (!profile) {
          return res
            .status(404)
            .json({ message: "Không tìm thấy hồ sơ tài xế." });
        }

        const now = new Date();

        const data =
          action === "APPROVE"
            ? {
                status: "VERIFIED",
                verifiedAt: now,
                verifiedById: actorId,
                rejectReason: null,
                suspendReason: null,
              }
            : {
                status: "REJECTED",
                verifiedAt: now,
                verifiedById: actorId,
                rejectReason: reason.trim(),
                suspendReason: null,
              };

        const { updated, addedTrips } = await prisma.$transaction(async (tx) => {
          const updated = await tx.driverProfile.update({
            where: { id },
            data,
            include: {
              user: { select: { id: true, displayName: true } },
              documents: true,
            },
          });
          await tx.adminDriverActionLog.create({
            data: {
              driverProfileId: id,
              actorId,
              actorUsername,
              action: action === "APPROVE" ? "APPROVE_KYC" : "REJECT_KYC",
              fromStatus: profile.status,
              toStatus: updated.status,
              note: action === "REJECT" ? reason.trim() : null,
            },
          });
          const addedTrips = action === "APPROVE"
            ? await addApprovedDriverToPendingTrips(tx, updated, now)
            : 0;
          return { updated, addedTrips };
        });

        if (addedTrips) {
          try {
            req.app?.get?.("io")?.to(`driver:${updated.userId}`).emit("trip:changed", {
              silent: true,
              reason: "audience_refresh",
            });
          } catch (socketError) {
            console.error("updateDriverKyc trip refresh error:", socketError);
          }
        }

        // Gửi notification đúng tài xế vừa được duyệt / từ chối
        try {
          const driverUserId = updated?.user?.id;

          if (driverUserId) {
            let notification = null;

            if (action === "APPROVE") {
              notification = await prisma.systemNotification.create({
                data: {
                  title: "🎉 Hồ sơ đã được duyệt",
                  message:
                    "Chúc mừng! Hồ sơ tài xế của bạn đã được duyệt. Vui lòng đọc Quy định & Quy tắc trước khi nhận chuyến.",
                  audience: "DRIVER",
                  targetType: "USER",
                  targetUserId: driverUserId,
                  isActive: true,
                },
              });
            }

            if (action === "REJECT") {
              notification = await prisma.systemNotification.create({
                data: {
                  title: "❌ Hồ sơ bị từ chối",
                  message:
                    reason.trim() ||
                    "Hồ sơ tài xế của bạn đã bị từ chối. Vui lòng liên hệ hỗ trợ để biết thêm chi tiết.",
                  audience: "DRIVER",
                  targetType: "USER",
                  targetUserId: driverUserId,
                  isActive: true,
                },
              });
            }

            if (notification) {
              emitDriverNotificationChanged(req, {
                source: "driver_kyc_notification_created",
                audience: "DRIVER",
                targetUserId: driverUserId,
                notificationId: notification.id,
                updatedAt: notification.updatedAt || notification.createdAt,
              });

              await sendSystemNotificationToDriver(driverUserId, notification);
            }
          }
        } catch (notifyError) {
          console.error("updateDriverKyc notify error:", notifyError);
        }

        emitAdminDashboardChanged(req, {
          source: "driver_kyc_updated",
          driverProfileId: updated.id,
          driverId: updated.user?.id || null,
          fromStatus: profile.status,
          toStatus: updated.status,
          status: updated.status,
          updatedAt: updated.updatedAt || now,
        });

        return res.json({
          message:
            action === "APPROVE"
              ? "Đã duyệt KYC tài xế."
              : "Đã từ chối KYC tài xế.",
          data: updated,
        });
      } catch (err) {
        console.error("updateDriverKyc error:", err);
        return res
          .status(500)
          .json({ message: "Lỗi server khi cập nhật KYC tài xế." });
      }
    },

    async updateDriverTripAcceptance(req, res) {
      try {
        const { blocked, reason } = req.body || {};
        if (typeof blocked !== "boolean" || typeof reason !== "string" || !reason.trim() || reason.length > 500) {
          return res.status(400).json({ success: false, message: "Cần trạng thái khoá và lý do từ 1 đến 500 ký tự." });
        }
        const result = await prisma.$transaction(async (tx) => {
          const id = req.params.id;
          await tx.$queryRaw`SELECT "id" FROM "DriverProfile" WHERE "id" = ${id} FOR UPDATE`;
          const profile = await tx.driverProfile.findUnique({ where: { id } });
          if (!profile) throw Object.assign(new Error("Không tìm thấy tài xế."), { statusCode: 404 });
          if (profile.tripAcceptBlocked === blocked) return profile;
          const updated = await tx.driverProfile.update({ where: { id }, data: { tripAcceptBlocked: blocked } });
          await tx.adminDriverActionLog.create({ data: {
            driverProfileId: id, actorId: req.admin?.id ?? null,
            actorUsername: req.admin?.username || "ADMIN",
            action: blocked ? "BLOCK_TRIP_ACCEPT" : "UNBLOCK_TRIP_ACCEPT",
            fromStatus: profile.status, toStatus: profile.status, note: reason.trim(),
          } });
          return updated;
        });
        emitAdminDashboardChanged(req, { source: "driver_trip_acceptance_updated", driverProfileId: result.id });
        return res.json({ success: true, driver: { id: result.id, tripAcceptBlocked: result.tripAcceptBlocked } });
      } catch (error) {
        return res.status(error.statusCode || 500).json({ success: false, message: error.message || "Không cập nhật được quyền nhận chuyến." });
      }
    },

    async updateDriverAccount(req, res) {
      try {
        const { id } = req.params;
        const { action, reason } = req.body;

        if (!action || !["SUSPEND", "UNSUSPEND"].includes(action)) {
          return res.status(400).json({
            message: "Action không hợp lệ. Chỉ nhận SUSPEND hoặc UNSUSPEND.",
          });
        }

        if (action === "SUSPEND" || action === "UNSUSPEND") {
          const r = (reason || "").trim();
          if (!r) {
            return res
              .status(400)
              .json({ message: "Vui lòng nhập lý do (bắt buộc)." });
          }
        }

        const actorId = req.admin?.id ?? req.user?.id ?? null;
        const actorUsername =
          req.admin?.username ?? req.user?.username ?? "ADMIN";

        const profile = await prisma.driverProfile.findUnique({
          where: { id },
          select: { id: true, status: true },
        });

        if (!profile) {
          return res
            .status(404)
            .json({ message: "Không tìm thấy hồ sơ tài xế." });
        }

        const data =
          action === "SUSPEND"
            ? {
                status: "SUSPENDED",
                suspendReason: reason.trim(),
                rejectReason: null,
                verifiedById: actorId,
              }
            : {
                status: "VERIFIED",
                suspendReason: null,
                rejectReason: null,
                verifiedById: actorId,
              };

        const updated = await prisma.driverProfile.update({
          where: { id },
          data,
          include: {
            user: { select: { id: true, displayName: true } },
            documents: true,
          },
        });

        await prisma.adminDriverActionLog.create({
          data: {
            driverProfileId: id,
            actorId,
            actorUsername,
            action: action === "SUSPEND" ? "SUSPEND" : "UNSUSPEND",
            fromStatus: profile.status,
            toStatus: updated.status,
            note: reason.trim(),
          },
        });

        // Gửi notification đúng tài xế bị khoá / mở khoá
        try {
          const driverUserId = updated?.user?.id;

          if (driverUserId) {
            let notification = null;

            if (action === "SUSPEND") {
              notification = await prisma.systemNotification.create({
                data: {
                  title: "⛔ Tài khoản bị tạm khóa",
                  message:
                    reason.trim() ||
                    "Tài khoản tài xế của bạn đang bị tạm khóa. Vui lòng liên hệ hỗ trợ để biết thêm chi tiết.",
                  audience: "DRIVER",
                  targetType: "USER",
                  targetUserId: driverUserId,
                  isActive: true,
                },
              });
            }

            if (action === "UNSUSPEND") {
              notification = await prisma.systemNotification.create({
                data: {
                  title: "✅ Tài khoản đã hoạt động lại",
                  message:
                    reason.trim() ||
                    "Tài khoản tài xế của bạn đã được mở lại. Bạn có thể tiếp tục sử dụng ứng dụng và nhận chuyến.",
                  audience: "DRIVER",
                  targetType: "USER",
                  targetUserId: driverUserId,
                  isActive: true,
                },
              });
            }

            if (notification) {
              emitDriverNotificationChanged(req, {
                source: "driver_account_notification_created",
                audience: "DRIVER",
                targetUserId: driverUserId,
                notificationId: notification.id,
                updatedAt: notification.updatedAt || notification.createdAt,
              });

              await sendSystemNotificationToDriver(driverUserId, notification);
            }
          }
        } catch (notifyError) {
          console.error("updateDriverAccount notify error:", notifyError);
        }

        emitAdminDashboardChanged(req, {
          source: "driver_account_updated",
          driverProfileId: updated.id,
          driverId: updated.user?.id || null,
          fromStatus: profile.status,
          toStatus: updated.status,
          status: updated.status,
          updatedAt: updated.updatedAt || new Date().toISOString(),
        });

        return res.json({
          message:
            action === "SUSPEND"
              ? "Đã khoá tài khoản tài xế."
              : "Đã mở khoá tài khoản tài xế.",
          data: updated,
        });
      } catch (err) {
        console.error("updateDriverAccount error:", err);
        return res
          .status(500)
          .json({ message: "Lỗi server khi cập nhật trạng thái tài xế." });
      }
    },

    async getDriverLogs(req, res) {
      try {
        const { id } = req.params;

        const logs = await prisma.adminDriverActionLog.findMany({
          where: { driverProfileId: id },
          orderBy: { createdAt: "desc" },
        });

        return res.json({ success: true, logs });
      } catch (e) {
        console.error("getDriverLogs error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy lịch sử tài xế.",
        });
      }
    },

    async getDriverWalletTransactions(req, res) {
      try {
        const { id } = req.params;
        const limit = Math.min(toPositiveInt(req.query.limit, 50), 200);

        const profile = await prisma.driverProfile.findUnique({
          where: { id },
          select: { id: true },
        });

        if (!profile) {
          return res.status(404).json({
            success: false,
            message: "Không tìm thấy hồ sơ tài xế.",
          });
        }

        const items = await prisma.driverWalletTransaction.findMany({
          where: { driverProfileId: id },
          orderBy: { createdAt: "desc" },
          take: limit,
          include: {
            trip: {
              select: {
                id: true,
                pickupAddress: true,
                dropoffAddress: true,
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
          },
        });

        return res.json({
          success: true,
          items,
        });
      } catch (e) {
        console.error("getDriverWalletTransactions error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy lịch sử ví tài xế.",
        });
      }
    },

    async topupDriverWallet(req, res) {
      try {
        const result = await mutateAdminWallet(prisma, {
          driverId: req.params.id, type: "TOPUP", amount: Number(req.body?.amount),
          note: String(req.body?.note || "").trim(), actorId: req.admin?.id ?? null,
          actorUsername: req.admin?.username || "admin", key: req.get("Idempotency-Key") || null,
        });
        if (!result.replayed) {
          emitAdminDashboardChanged(req, { source: "driver_wallet_topup", driverProfileId: req.params.id, status: "TOPUP" });
          queueDriverWalletNotification({
            req, userId: result.driverUserId, title: "💰 Ví được cộng tiền",
            message: `Ví của bạn đã được cộng ${result.amount.toLocaleString("vi-VN")}đ. Số dư sau giao dịch: ${result.balanceAfter.toLocaleString("vi-VN")}đ.`,
          });
        }
        return res.json({ success: true, message: "Đã nạp tiền vào ví tài xế và ghi nhận vào thu chi công ty.", item: result, walletOperationVersion: 1 });
      } catch (error) {
        console.error("topupDriverWallet error:", error);
        return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Chưa xác định được kết quả giao dịch. Hãy kiểm tra lại cùng mã giao dịch." });
      }
    },

    async adjustAddDriverWallet(req, res) {
      try {
        const result = await mutateAdminWallet(prisma, {
          driverId: req.params.id, type: "ADJUST_ADD", amount: Number(req.body?.amount),
          note: String(req.body?.note || "").trim(), actorId: req.admin?.id ?? null,
          actorUsername: req.admin?.username || "admin", key: req.get("Idempotency-Key") || null,
        });
        if (!result.replayed) {
          emitAdminDashboardChanged(req, { source: "driver_wallet_adjust_add", driverProfileId: req.params.id, status: "ADJUST_ADD" });
          queueDriverWalletNotification({
            req, userId: result.driverUserId, title: "➕ Ví được điều chỉnh cộng",
            message: `Ví của bạn đã được cộng ${result.amount.toLocaleString("vi-VN")}đ. Số dư sau giao dịch: ${result.balanceAfter.toLocaleString("vi-VN")}đ.`,
          });
        }
        return res.json({ success: true, message: "Đã điều chỉnh cộng ví tài xế.", item: result, walletOperationVersion: 1 });
      } catch (error) {
        console.error("adjustAddDriverWallet error:", error);
        return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Chưa xác định được kết quả giao dịch. Hãy kiểm tra lại cùng mã giao dịch." });
      }
    },

    async getDriverPenaltyRefundQuote(req, res) {
      try {
        const driverId = String(req.params.id || "").trim();
        const tripId = String(req.query.tripId || "").trim();
        if (!driverId || !tripId) return res.status(400).json({ success: false, message: "Cần tài xế và TripID." });
        const quote = await getPenaltyRefundQuote(prisma, driverId, tripId);
        return res.json({ success: true, ...quote });
      } catch (error) {
        return res.status(error.statusCode || 500).json({ success: false,
          message: error.statusCode ? error.message : "Không kiểm tra được khoản phạt chuyến." });
      }
    },

    async subtractDriverWallet(req, res) {
      try {
        const result = await mutateAdminWallet(prisma, {
          driverId: req.params.id, type: "ADJUST_SUBTRACT", amount: Number(req.body?.amount),
          note: String(req.body?.note || "").trim(), actorId: req.admin?.id ?? null,
          actorUsername: req.admin?.username || "admin", key: req.get("Idempotency-Key") || null,
        });
        if (!result.replayed) {
          emitAdminDashboardChanged(req, { source: "driver_wallet_adjust_subtract", driverProfileId: req.params.id, status: "ADJUST_SUBTRACT" });
          queueDriverWalletNotification({
            req, userId: result.driverUserId, title: "➖ Ví bị điều chỉnh trừ",
            message: `Ví của bạn đã được trừ ${result.amount.toLocaleString("vi-VN")}đ. Số dư sau giao dịch: ${result.balanceAfter.toLocaleString("vi-VN")}đ.`,
          });
        }
        return res.json({ success: true, message: "Đã điều chỉnh trừ ví tài xế.", item: result, walletOperationVersion: 1 });
      } catch (error) {
        console.error("subtractDriverWallet error:", error);
        return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Chưa xác định được kết quả giao dịch. Hãy kiểm tra lại cùng mã giao dịch." });
      }
    },

    async listDriverWithdrawRequests(req, res) {
      try {
        const status = String(req.query.status || "ALL").toUpperCase();
        const q = String(req.query.q || "").trim();

        const fromDateRaw = String(req.query.fromDate || "").trim();
        const toDateRaw = String(req.query.toDate || "").trim();

        const page = Math.max(1, parseInt(req.query.page || "1", 10));
        const pageSize = Math.min(
          100,
          Math.max(1, parseInt(req.query.pageSize || "20", 10) || 20),
        );

        const where = {};

        if (status !== "ALL") {
          where.status = status;
        }

        if (fromDateRaw || toDateRaw) {
          where.createdAt = {};

          if (fromDateRaw) {
            const fromDate = accountingDateBound(fromDateRaw);
            if (!Number.isNaN(fromDate.getTime())) {
              where.createdAt.gte = fromDate;
            }
          }

          if (toDateRaw) {
            const toDate = accountingDateBound(toDateRaw, true);
            if (!Number.isNaN(toDate.getTime())) {
              where.createdAt.lte = toDate;
            }
          }
        }

        if (q) {
          const driverIds = await findSmartDriverIds(q);
          where.OR = [
            { driverProfileId: { in: driverIds } },
            { id: { equals: q } },
            {
              bankAccount: {
                bankName: { contains: q, mode: "insensitive" },
              },
            },
            {
              bankAccount: {
                accountNumber: { contains: q },
              },
            },
            {
              bankAccount: {
                accountHolderName: { contains: q, mode: "insensitive" },
              },
            },
            {
              driverProfile: {
                fullName: { contains: q, mode: "insensitive" },
              },
            },
            {
              driverProfile: {
                user: {
                  displayName: { contains: q, mode: "insensitive" },
                },
              },
            },
            {
              driverProfile: {
                user: {
                  phones: {
                    some: {
                      e164: { contains: q },
                    },
                  },
                },
              },
            },
          ];
        }

        const [items, total] = await Promise.all([
          prisma.driverWithdrawRequest.findMany({
            where,
            // PostgreSQL enum order puts open requests ahead of paid and rejected ones.
            orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
            skip: (page - 1) * pageSize,
            take: pageSize,
            include: {
              bankAccount: true,
              driverProfile: {
                select: {
                  id: true,
                  fullName: true,
                  vehicleType: true,
                  vehicleBrand: true,
                  vehicleModel: true,
                  vehicleFuelType: true,
                  vehicleColor: true,
                  plateNumber: true,
                  balance: true,
                  user: {
                    select: {
                      id: true,
                      displayName: true,
                      phones: {
                        select: {
                          e164: true,
                          isVerified: true,
                          createdAt: true,
                        },
                        orderBy: { createdAt: "desc" },
                        take: 1,
                      },
                    },
                  },
                },
              },
            },
          }),
          prisma.driverWithdrawRequest.count({ where }),
        ]);

        return res.json({
          success: true,
          items,
          meta: {
            page,
            pageSize,
            total,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
          },
        });
      } catch (e) {
        console.error("listDriverWithdrawRequests error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy danh sách yêu cầu rút tiền.",
        });
      }
    },

    async approveDriverWithdrawRequest(req, res) {
      try {
        const { id } = req.params;
        const actorId = req.admin?.id ?? null;

        const request = await prisma.driverWithdrawRequest.findUnique({
          where: { id },
          select: {
            id: true,
            status: true,
            driverProfileId: true,
          },
        });

        if (!request) {
          return res.status(404).json({
            success: false,
            message: "Không tìm thấy yêu cầu rút tiền.",
          });
        }

        if (request.status === "APPROVED" || request.status === "PAID") {
          return res.json({ success: true, item: request, message: "Yêu cầu đã được duyệt trước đó." });
        }
        if (request.status !== "PENDING") {
          return res.status(400).json({
            success: false,
            message: "Chỉ có thể duyệt yêu cầu đang PENDING.",
          });
        }

        const updated = await prisma.driverWithdrawRequest.update({
          where: { id, status: "PENDING" },
          data: {
            status: "APPROVED",
            approvedAt: new Date(),
            approvedByAdminId: actorId,
            settlementWeek: getSettlementWeekKey(new Date()),
          },
          include: {
            bankAccount: true,
            driverProfile: {
              include: {
                user: {
                  select: {
                    id: true,
                    displayName: true,
                    phones: {
                      select: {
                        e164: true,
                        isVerified: true,
                        createdAt: true,
                      },
                      orderBy: { createdAt: "desc" },
                      take: 1,
                    },
                  },
                },
              },
            },
          },
        });

        emitAdminDashboardChanged(req, {
          source: "admin_withdraw_request_approved",
          withdrawRequestId: updated.id,
          driverProfileId: updated.driverProfileId,
          status: updated.status,
          updatedAt: updated.approvedAt || updated.createdAt,
        });

        return res.json({
          success: true,
          message: "Đã duyệt yêu cầu rút tiền.",
          item: updated,
        });
      } catch (e) {
        console.error("approveDriverWithdrawRequest error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi duyệt yêu cầu rút tiền.",
        });
      }
    },

    async rejectDriverWithdrawRequest(req, res) {
      try {
        const { id } = req.params;
        const rejectReason = String(req.body?.reason || "").trim();

        if (!rejectReason) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng nhập lý do từ chối.",
          });
        }

        const request = await prisma.driverWithdrawRequest.findUnique({
          where: { id },
          include: {
            driverProfile: {
              select: {
                id: true,
                balance: true,
              },
            },
          },
        });

        if (!request) {
          return res.status(404).json({
            success: false,
            message: "Không tìm thấy yêu cầu rút tiền.",
          });
        }

        if (request.status === "REJECTED") {
          return res.json({ success: true, item: request, message: "Yêu cầu đã được từ chối và hoàn ví trước đó." });
        }
        if (request.status !== "PENDING") {
          return res.status(400).json({
            success: false,
            message: "Chỉ có thể từ chối yêu cầu đang PENDING.",
          });
        }

        const result = await prisma.$transaction(async (tx) => {
          const claimed = await tx.driverWithdrawRequest.updateMany({
            where: { id, status: "PENDING" }, data: { status: "REJECTED", rejectReason },
          });
          if (!claimed.count) throw Object.assign(new Error("Yêu cầu đã được xử lý. Vui lòng tải lại."), { statusCode: 409 });
          const latestProfile = await tx.driverProfile.update({
            where: { id: request.driverProfileId },
            data: { balance: { increment: request.amount } },
            select: {
              id: true,
              balance: true,
            },
          });

          if (!latestProfile) {
            const err = new Error("Không tìm thấy hồ sơ tài xế.");
            err.statusCode = 404;
            throw err;
          }

          const balanceAfter = latestProfile.balance;
          const balanceBefore = balanceAfter - request.amount;

          const updatedRequest = await tx.driverWithdrawRequest.update({
            where: { id },
            data: {
              status: "REJECTED",
              rejectReason,
            },
          });

          await tx.driverWalletTransaction.create({
            data: {
              driverProfileId: latestProfile.id,
              type: "WITHDRAW_REJECT_REFUND",
              amount: request.amount,
              balanceBefore,
              balanceAfter,
              withdrawRequestId: request.id,
              note: `Hoàn ví do từ chối yêu cầu rút tiền ${request.id}`,
            },
          });

          return updatedRequest;
        });

        emitAdminDashboardChanged(req, {
          source: "admin_withdraw_request_rejected",
          withdrawRequestId: result.id,
          driverProfileId: result.driverProfileId,
          status: result.status,
          updatedAt: new Date().toISOString(),
        });

        return res.json({
          success: true,
          message: "Đã từ chối yêu cầu rút tiền và hoàn lại ví.",
          item: result,
        });
      } catch (e) {
        console.error("rejectDriverWithdrawRequest error:", e);
        return res.status(e.statusCode || 500).json({
          success: false,
          message: e.message || "Lỗi server khi từ chối yêu cầu rút tiền.",
        });
      }
    },

    async markDriverWithdrawRequestPaid(req, res) {
      try {
        const { id } = req.params;
        const actorId = req.admin?.id ?? null;
        const actorUsername = req.admin?.username ?? "admin";

        const request = await prisma.driverWithdrawRequest.findUnique({
          where: { id },
          include: {
            bankAccount: true,
            driverProfile: {
              include: {
                user: {
                  select: {
                    id: true,
                    displayName: true,
                    phones: {
                      select: {
                        e164: true,
                        isVerified: true,
                        createdAt: true,
                      },
                      orderBy: { createdAt: "desc" },
                      take: 1,
                    },
                  },
                },
              },
            },
          },
        });

        if (!request) {
          return res.status(404).json({
            success: false,
            message: "Không tìm thấy yêu cầu rút tiền.",
          });
        }

        if (request.status === "PAID") {
          return res.json({ success: true, item: request, message: "Yêu cầu đã được ghi nhận chuyển khoản trước đó." });
        }
        if (request.status !== "APPROVED") {
          return res.status(400).json({
            success: false,
            message: "Chỉ có thể đánh dấu PAID cho yêu cầu đã APPROVED.",
          });
        }

        const updated = await prisma.$transaction(async (tx) => {
          const claimed = await tx.driverWithdrawRequest.updateMany({
            where: { id, status: "APPROVED" }, data: { status: "PAID" },
          });
          if (!claimed.count) throw Object.assign(new Error("Yêu cầu đã được xử lý. Vui lòng tải lại."), { statusCode: 409 });
          const latestProfile = await tx.driverProfile.findUnique({
            where: { id: request.driverProfileId },
            select: {
              id: true,
              balance: true,
            },
          });

          if (!latestProfile) {
            const err = new Error("Không tìm thấy hồ sơ tài xế.");
            err.statusCode = 404;
            throw err;
          }

          const existedCashTxn = await tx.companyCashTransaction.findFirst({
            where: {
              source: "DRIVER_WITHDRAW_PAID",
              referenceCode: request.id,
            },
            select: { id: true },
          });

          if (existedCashTxn) {
            const err = new Error(
              "Yêu cầu rút tiền này đã được ghi nhận vào thu chi công ty trước đó.",
            );
            err.statusCode = 400;
            throw err;
          }

          const paidAt = new Date();

          const updatedRequest = await tx.driverWithdrawRequest.update({
            where: { id },
            data: {
              status: "PAID",
              paidAt,
              paidByAdminId: actorId,
            },
          });

          await tx.driverWalletTransaction.create({
            data: {
              driverProfileId: latestProfile.id,
              type: "WITHDRAW_PAID",
              amount: request.amount,
              balanceBefore: latestProfile.balance,
              balanceAfter: latestProfile.balance,
              withdrawRequestId: request.id,
              note: `Đã chuyển khoản payout cho yêu cầu rút tiền ${request.id}`,
            },
          });

          const driverName =
            getDriverDisplayName(request.driverProfile) ||
            request.bankAccount?.accountHolderName ||
            "Tài xế";

          const bankName = request.bankAccount?.bankName || "";
          const accountNumber = request.bankAccount?.accountNumber || "";

          const cashTxn = await tx.companyCashTransaction.create({
            data: {
              txnDate: paidAt,
              type: "OUT",
              category: "DRIVER_WITHDRAW",
              amount: Number(request.amount || 0),
              note: `Chi chuyển khoản rút ví cho tài xế ${driverName}${
                bankName ? ` - ${bankName}` : ""
              }${accountNumber ? ` - STK ${accountNumber}` : ""}`,
              source: "DRIVER_WITHDRAW_PAID",
              referenceCode: request.id,
              createdByAdminId: actorId,
              createdByUsername: actorUsername,
            },
          });

          return {
            updatedRequest,
            cashTxn,
            driverUserId: request.driverProfile?.user?.id || null,
            amount: Number(request.amount || 0),
          };
        });

        emitAdminDashboardChanged(req, {
          source: "admin_withdraw_request_paid",
          withdrawRequestId: updated.updatedRequest.id,
          driverProfileId: updated.updatedRequest.driverProfileId,
          status: updated.updatedRequest.status,
          updatedAt: updated.updatedRequest.paidAt || new Date().toISOString(),
        });

        queueDriverWalletNotification({
          req,
          userId: updated.driverUserId,
          title: "🏦 Đã chuyển tiền rút ví",
          message: `Yêu cầu rút ${Number(updated.amount || 0).toLocaleString(
            "vi-VN",
          )}đ của bạn đã được chuyển. Vui lòng kiểm tra tài khoản ngân hàng.`,
        });

        return res.json({
          success: true,
          message:
            "Đã đánh dấu yêu cầu rút tiền là PAID và ghi nhận vào thu chi công ty.",
          item: updated.updatedRequest,
          cashTransaction: updated.cashTxn,
        });
      } catch (e) {
        console.error("markDriverWithdrawRequestPaid error:", e);
        return res.status(e.statusCode || 500).json({
          success: false,
          message:
            e.message || "Lỗi server khi cập nhật trạng thái thanh toán.",
        });
      }
    },

    async getWeeklySettlementSummary(req, res) {
      try {
        const range = getWeekRange(req.query.from, req.query.to);

        if (!range) {
          return res.status(400).json({
            success: false,
            message: "from/to không hợp lệ.",
          });
        }

        const { from, to } = range;
        const weekKey = getSettlementWeekKey(from);
        const snapshot = await buildWeeklySettlementSnapshot(from, to);

        const settlement = await prisma.weeklyCommissionSettlement.findUnique({
          where: { weekKey },
        });

        return res.json({
          success: true,
          range: {
            from,
            to,
          },
          weekKey,
          summary: snapshot.summary,
          withdrawRequests: snapshot.withdrawRequests,
          settlement,
        });
      } catch (e) {
        console.error("getWeeklySettlementSummary error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy dữ liệu tất toán tuần.",
        });
      }
    },

    async markWeeklyCommissionSettlementTransferred(req, res) {
      try {
        const range = getWeekRange(req.body?.from, req.body?.to);

        if (!range) {
          return res.status(400).json({
            success: false,
            message: "from/to không hợp lệ.",
          });
        }

        const { from, to } = range;
        const weekKey = getSettlementWeekKey(from);
        const actorId = req.admin?.id ?? null;
        const actorUsername = req.admin?.username ?? "admin";
        const note = String(req.body?.note || "").trim() || null;

        const snapshot = await buildWeeklySettlementSnapshot(from, to);

        const existed = await prisma.weeklyCommissionSettlement.findUnique({
          where: { weekKey },
        });

        if (existed?.status === "TRANSFERRED") {
          return res.status(400).json({
            success: false,
            message: "Tuần này đã được đánh dấu chuyển phí môi giới rồi.",
          });
        }

        const item = await prisma.weeklyCommissionSettlement.upsert({
          where: { weekKey },
          create: {
            weekKey,
            fromDate: from,
            toDate: to,
            commissionHoldTotal: snapshot.summary.commissionHold,
            commissionRefundTotal: snapshot.summary.commissionRefund,
            commissionNetTotal: snapshot.summary.commissionNet,
            status: "TRANSFERRED",
            transferredAt: new Date(),
            transferredByAdminId: actorId,
            transferredByAdminUsername: actorUsername,
            note,
          },
          update: {
            fromDate: from,
            toDate: to,
            commissionHoldTotal: snapshot.summary.commissionHold,
            commissionRefundTotal: snapshot.summary.commissionRefund,
            commissionNetTotal: snapshot.summary.commissionNet,
            status: "TRANSFERRED",
            transferredAt: new Date(),
            transferredByAdminId: actorId,
            transferredByAdminUsername: actorUsername,
            note,
          },
        });

        return res.json({
          success: true,
          message: "Đã đánh dấu chuyển phí môi giới tuần này.",
          item,
        });
      } catch (e) {
        console.error("markWeeklyCommissionSettlementTransferred error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi đánh dấu chuyển phí môi giới tuần.",
        });
      }
    },

    async getCommissionPayoutSummary(req, res) {
      try {
        const summary = await buildCommissionPayoutSummary();
        return res.json({
          success: true,
          summary,
        });
      } catch (e) {
        console.error("getCommissionPayoutSummary error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy tổng quan phí môi giới.",
        });
      }
    },

    async listCommissionPayouts(req, res) {
      try {
        const q = String(req.query.q || "").trim();
        const page = Math.max(1, parseInt(req.query.page || "1", 10));
        const pageSize = Math.min(
          100,
          Math.max(1, parseInt(req.query.pageSize || "20", 10) || 20),
        );

        const where = {};

        if (q) {
          where.OR = [
            { id: { equals: q } },
            { paidByUsername: { contains: q, mode: "insensitive" } },
            { note: { contains: q, mode: "insensitive" } },
          ];
        }

        const [items, total] = await Promise.all([
          prisma.commissionPayout.findMany({
            where,
            orderBy: { paidAt: "desc" },
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          prisma.commissionPayout.count({ where }),
        ]);

        return res.json({
          success: true,
          items,
          meta: {
            page,
            pageSize,
            total,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
          },
        });
      } catch (e) {
        console.error("listCommissionPayouts error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy lịch sử chuyển phí môi giới.",
        });
      }
    },

    async createCommissionPayout(req, res) {
      try {
        const amount = parseMoneyAmount(req.body?.amount);
        const note = String(req.body?.note || "").trim() || null;
        const actorId = req.admin?.id ?? null;
        const actorUsername = req.admin?.username ?? "admin";

        if (!amount) {
          return res.status(400).json({
            success: false,
            message: "Số tiền chuyển phí môi giới không hợp lệ.",
          });
        }

        const summary = await buildCommissionPayoutSummary();

        if (amount > Number(summary.commissionNeedTransfer || 0)) {
          return res.status(400).json({
            success: false,
            message: "Số tiền nhập lớn hơn số phí môi giới còn cần chuyển.",
          });
        }

        const item = await prisma.commissionPayout.create({
          data: {
            amount,
            note,
            status: "PAID",
            paidAt: new Date(),
            paidByAdminId: actorId,
            paidByUsername: actorUsername,
          },
        });

        return res.json({
          success: true,
          message: "Đã ghi nhận chuyển phí môi giới ngoài đời thật.",
          item,
        });
      } catch (e) {
        console.error("createCommissionPayout error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi ghi nhận chuyển phí môi giới.",
        });
      }
    },

    async listUnverifiedCancelledTrips(req, res) {
      try {
        const moneyConfig = await prisma.tripConfig.findFirst();
        const page=adminTripPage(req.query,{status:"CANCELLED",isVerified:false},{createdAt:"desc"},200);
        const trips = await prisma.trip.findMany({
          where:page.where,
          ...page.args,
          include: {
            stops: {
              orderBy: { seq: "asc" },
            },
          },
        });

        const items = trips.map((t) => ({
          ...adminTripMoney(t, moneyConfig),
          id: t.id,
          riderName: t.partnerCompanyName ? `${t.partnerBookerName || t.partnerCompanyName} · Đối tác` : t.riderName,
          riderPhone: t.partnerCompanyId ? t.partnerBookerPhone || "" : t.riderPhone,
          pickupAddress: t.pickupAddress,
          dropoffAddress: t.dropoffAddress,
          carType: t.carType,
          fuelPreference: t.fuelPreference,
          stops: normalizeStops(t.stops),
          pickupTime: t.pickupTime,
          returnTime: t.returnTime,
          direction: t.direction,
          totalPrice: t.totalPrice,
          cancelReason: t.cancelReason,
          cancelledAt: t.cancelledAt,
          isVerified: t.isVerified,
          status: t.status,
          createdAt: t.createdAt,
        }));

        return res.json({ success: true, items, ...await adminTripPageMeta(prisma,page) });
      } catch (e) {
        console.error("[Admin] listUnverifiedCancelledTrips error:", e);
        return res.status(e?.status || 500).json({ success: false, message: e?.status === 400 ? e.message : "Lỗi server" });
      }
    },

    async listPendingCancelledTrips(req, res) {
      try {
        const moneyConfig = await prisma.tripConfig.findFirst();
        const page=adminTripPage(req.query,{status:"CANCELLED",isVerified:true},{createdAt:"desc"},200);
        const trips = await prisma.trip.findMany({
          where:page.where,
          ...page.args,
          include: {
            stops: {
              orderBy: { seq: "asc" },
            },
          },
        });

        const items = trips.map((t) => ({
          ...adminTripMoney(t, moneyConfig),
          id: t.id,
          riderName: t.partnerCompanyName ? `${t.partnerBookerName || t.partnerCompanyName} · Đối tác` : t.riderName,
          riderPhone: t.partnerCompanyId ? t.partnerBookerPhone || "" : t.riderPhone,
          pickupAddress: t.pickupAddress,
          dropoffAddress: t.dropoffAddress,
          carType: t.carType,
          fuelPreference: t.fuelPreference,
          stops: normalizeStops(t.stops),
          pickupTime: t.pickupTime,
          returnTime: t.returnTime,
          direction: t.direction,
          totalPrice: t.totalPrice,
          cancelReason: t.cancelReason,
          cancelledAt: t.cancelledAt,
          isVerified: t.isVerified,
          status: t.status,
          createdAt: t.createdAt,
        }));

        return res.json({ success: true, items, ...await adminTripPageMeta(prisma,page) });
      } catch (e) {
        console.error("[Admin] listPendingCancelledTrips error:", e);
        return res.status(e?.status || 500).json({ success: false, message: e?.status === 400 ? e.message : "Lỗi server" });
      }
    },

    async listDriverTripPenaltyLogs(req, res) {
      try {
        const status = String(req.query.status || "ALL")
          .trim()
          .toUpperCase();
        const q = String(req.query.q || "").trim();

        const page = Math.max(1, parseInt(req.query.page || "1", 10));
        const pageSize = Math.min(
          100,
          Math.max(1, parseInt(req.query.pageSize || "20", 10) || 20),
        );

        const where = {};

        if (status !== "ALL") {
          where.status = status;
        }

        if (q) {
          where.OR = [
            { id: { equals: q } },
            { tripId: { equals: q } },
            {
              driverNameSnapshot: {
                contains: q,
                mode: "insensitive",
              },
            },
            {
              driverPhoneSnapshot: {
                contains: q,
              },
            },
            {
              tripStatusSnapshot: {
                contains: q,
                mode: "insensitive",
              },
            },
          ];
        }

        const [items, total] = await Promise.all([
          prisma.driverTripPenaltyLog.findMany({
            where,
            orderBy: [{ createdAt: "desc" }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          prisma.driverTripPenaltyLog.count({ where }),
        ]);

        return res.json({
          success: true,
          items,
          meta: {
            page,
            pageSize,
            total,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
          },
        });
      } catch (e) {
        console.error("listDriverTripPenaltyLogs error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy danh sách phạt huỷ chuyến.",
        });
      }
    },

    async approveDriverTripPenaltyLog(req, res) {
      try {
        const { id } = req.params;
        const actorId = req.admin?.id ?? null;

        const result = await prisma.$transaction(async (tx) => {
          const penalty = await tx.driverTripPenaltyLog.findUnique({
            where: { id },
            include: {
              driverProfile: {
                select: {
                  id: true,
                  userId: true,
                  balance: true,
                  fullName: true,
                  user: {
                    select: {
                      id: true,
                      displayName: true,
                      phones: {
                        select: {
                          e164: true,
                          isVerified: true,
                          createdAt: true,
                        },
                        orderBy: { createdAt: "desc" },
                        take: 1,
                      },
                    },
                  },
                },
              },
            },
          });

          if (!penalty) {
            const err = new Error("Không tìm thấy log phạt huỷ chuyến.");
            err.statusCode = 404;
            throw err;
          }

          if (String(penalty.status || "").toUpperCase() !== "PENDING") {
            const err = new Error("Chỉ có thể duyệt log phạt đang PENDING.");
            err.statusCode = 400;
            throw err;
          }

          if (!penalty.driverProfile) {
            const err = new Error(
              "Không tìm thấy hồ sơ tài xế cho log phạt này.",
            );
            err.statusCode = 400;
            throw err;
          }

          const penaltyAmount = Number(penalty.penaltyAmount || 0);
          const balanceAfter = Number(penalty.driverProfile.balance || 0);
          const balanceBefore = balanceAfter + penaltyAmount;
          const approvedAt = new Date();

          const approvedPenalty = await tx.driverTripPenaltyLog.update({
            where: { id: penalty.id },
            data: {
              status: "APPROVED",
              approvedAt,
              approvedByAdminId: actorId,
            },
          });

          let walletTxn = null;

          if (penaltyAmount > 0) {
            walletTxn = await tx.driverWalletTransaction.create({
              data: {
                driverProfileId: penalty.driverProfile.id,
                type: "TRIP_CANCEL_PENALTY",
                amount: -penaltyAmount,
                balanceBefore,
                balanceAfter,
                note: `Phạt huỷ chuyến ${penalty.tripId}`,
                tripId: penalty.tripId,
              },
            });
          }

          return {
            penalty: approvedPenalty,
            walletTxn,
            driverUserId: penalty.driverProfile.userId || null,
            penaltyAmount,
            balanceAfter,
            tripId: penalty.tripId,
          };
        });

        if (result.driverUserId) {
          queueDriverWalletNotification({
            req,
            userId: result.driverUserId,
            title: "Phạt huỷ chuyến đã được duyệt",
            message: `Admin đã duyệt khoản phạt huỷ chuyến ${String(
              result.tripId || "",
            ).slice(-8)}. Hệ thống ghi nhận giữ lại ${Number(
              result.penaltyAmount || 0,
            ).toLocaleString("vi-VN")}đ.`,
          });
        }

        emitAdminDashboardChanged(req, {
          source: "driver_trip_penalty_approved",
          driverProfileId: result.penalty.driverProfileId || null,
          updatedAt: new Date().toISOString(),
          status: result.penalty.status,
        });

        return res.json({
          success: true,
          message: "Đã duyệt phạt huỷ chuyến.",
          item: result.penalty,
          walletTxn: result.walletTxn,
        });
      } catch (e) {
        console.error("approveDriverTripPenaltyLog error:", e);
        return res.status(e.statusCode || 500).json({
          success: false,
          message: e.message || "Lỗi server khi duyệt phạt huỷ chuyến.",
        });
      }
    },

    async listLedgerTransactions(req, res) {
      try {
        const q = String(req.query.q || "").trim();
        const type = String(req.query.type || "ALL").toUpperCase();

        const page = Math.max(1, parseInt(req.query.page || "1", 10));
        const pageSize = Math.min(
          100,
          Math.max(1, parseInt(req.query.pageSize || "20", 10) || 20),
        );

        const where = {};

        if (type !== "ALL") {
          where.type = type;
        }

        if (req.query.dateFrom || req.query.dateTo) {
          where.createdAt = {};

          if (req.query.dateFrom) {
            where.createdAt.gte = accountingDateBound(req.query.dateFrom);
          }

          if (req.query.dateTo) {
            where.createdAt.lte = accountingDateBound(req.query.dateTo, true);
          }
        }

        if (q) {
          const driverIds = await findSmartDriverIds(q);
          where.OR = [
            { driverProfileId: { in: driverIds } },
            {
              driverProfile: {
                fullName: {
                  contains: q,
                  mode: "insensitive",
                },
              },
            },
            {
              driverProfile: {
                user: {
                  displayName: {
                    contains: q,
                    mode: "insensitive",
                  },
                },
              },
            },
            {
              driverProfile: {
                user: {
                  phones: {
                    some: {
                      e164: {
                        contains: q,
                      },
                    },
                  },
                },
              },
            },
            {
              note: {
                contains: q,
                mode: "insensitive",
              },
            },
            {
              tripId: {
                equals: q,
              },
            },
            {
              withdrawRequestId: {
                equals: q,
              },
            },
          ];
        }

        const items = await prisma.driverWalletTransaction.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: {
            trip: {
              select: {
                id: true,
                pickupAddress: true,
                dropoffAddress: true,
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
            driverProfile: {
              select: {
                id: true,
                fullName: true,
                vehicleType: true,
                vehicleBrand: true,
                vehicleModel: true,
                vehicleFuelType: true,
                vehicleColor: true,
                plateNumber: true,
                user: {
                  select: {
                    displayName: true,
                    phones: {
                      select: {
                        e164: true,
                        isVerified: true,
                        createdAt: true,
                      },
                      orderBy: { createdAt: "desc" },
                      take: 1,
                    },
                  },
                },
              },
            },
          },
        });

        const total = await prisma.driverWalletTransaction.count({ where });

        return res.json({
          success: true,
          items,
          meta: {
            page,
            pageSize,
            total,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
          },
        });
      } catch (e) {
        console.error("listLedgerTransactions error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy sổ giao dịch ví.",
        });
      }
    },

    async getLedgerSummary(req, res) {
      try {
        const [
          walletAgg,
          commissionHold,
          commissionRefund,
          withdrawPending,
          withdrawApproved,
          withdrawPaid,
        ] = await Promise.all([
          prisma.driverProfile.aggregate({
            _sum: { balance: true },
            _count: { id: true },
          }),
          prisma.driverWalletTransaction.aggregate({
            where: { type: "COMMISSION_HOLD" },
            _sum: { amount: true },
          }),
          prisma.driverWalletTransaction.aggregate({
            where: { type: "COMMISSION_REFUND" },
            _sum: { amount: true },
          }),
          prisma.driverWithdrawRequest.aggregate({
            where: { status: "PENDING" },
            _sum: { amount: true },
            _count: { id: true },
          }),
          prisma.driverWithdrawRequest.aggregate({
            where: { status: "APPROVED" },
            _sum: { amount: true },
            _count: { id: true },
          }),
          prisma.driverWithdrawRequest.aggregate({
            where: { status: "PAID" },
            _sum: { amount: true },
            _count: { id: true },
          }),
        ]);

        return res.json({
          success: true,
          summary: {
            walletBalanceTotal: Number(walletAgg._sum.balance || 0),
            driverCount: Number(walletAgg._count.id || 0),

            commissionHold: Number(commissionHold._sum.amount || 0),
            commissionRefund: Number(commissionRefund._sum.amount || 0),

            withdrawPendingTotal: Number(withdrawPending._sum.amount || 0),
            withdrawPendingCount: Number(withdrawPending._count.id || 0),

            withdrawApprovedTotal: Number(withdrawApproved._sum.amount || 0),
            withdrawApprovedCount: Number(withdrawApproved._count.id || 0),

            withdrawPaidTotal: Number(withdrawPaid._sum.amount || 0),
            withdrawPaidCount: Number(withdrawPaid._count.id || 0),
          },
        });
      } catch (e) {
        console.error("getLedgerSummary error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy tổng quan sổ sách.",
        });
      }
    },

    async listTripAccountingRows(req, res) {
      try {
        const quarter = Number(req.query?.quarter || 1);
        const year = Number(req.query?.year || new Date().getFullYear());

        const {
          start,
          end,
          quarter: safeQuarter,
          year: safeYear,
        } = getAccountingPeriod(year, quarter, req.query?.month);

        const [completedTrips, approvedPenaltyLogs] = await Promise.all([
          prisma.trip.findMany({
            where: {
              status: "COMPLETED",
              updatedAt: {
                gte: start,
                lte: end,
              },
            },
            select: {
              id: true,
              updatedAt: true,
              status: true,
              totalPrice: true,
              carType: true,
              direction: true,

              commissionAmountSnapshot: true,
              driverVatAmountSnapshot: true,
              driverPitAmountSnapshot: true,
              driverTaxTotalSnapshot: true,
              requiredWalletAmountSnapshot: true,
              driverReceiveSnapshot: true,

              // ✅ FIX ĐÚNG CHỖ NÀY
              driver: {
                select: {
                  displayName: true,
                  phones: {
                    select: { e164: true },
                    orderBy: { createdAt: "asc" },
                    take: 1,
                  },
                  driverProfile: {
                    select: {
                      fullName: true,
                    },
                  },
                },
              },

              // rider để chuẩn luôn
              rider: {
                select: {
                  displayName: true,
                  phones: {
                    select: { e164: true },
                    orderBy: { createdAt: "asc" },
                    take: 1,
                  },
                  riderProfile: {
                    select: {
                      fullName: true,
                    },
                  },
                },
              },

              riderName: true,
              riderPhone: true,
            },
            orderBy: {
              updatedAt: "desc",
            },
          }),

          prisma.driverTripPenaltyLog.findMany({
            where: {
              status: "APPROVED",
              approvedAt: {
                gte: start,
                lte: end,
              },
            },
            select: {
              id: true,
              tripId: true,
              penaltyAmount: true,
              status: true,
              createdAt: true,
              approvedAt: true,
              driverNameSnapshot: true,
              driverPhoneSnapshot: true,
              tripStatusSnapshot: true,
              trip: {
                select: {
                  id: true,
                  carType: true,
                  direction: true,
                  driver: {
                    select: {
                      displayName: true,
                      phones: {
                        select: {
                          e164: true,
                          createdAt: true,
                        },
                        orderBy: { createdAt: "asc" },
                        take: 1,
                      },
                      driverProfile: {
                        select: {
                          fullName: true,
                        },
                      },
                    },
                  },
                },
              },
            },
            orderBy: {
              approvedAt: "desc",
            },
          }),
        ]);

        const completedRows = completedTrips.map(
          buildCompletedTripAccountingRow,
        );
        const penaltyRows = approvedPenaltyLogs.map(
          buildPenaltyTripAccountingRow,
        );

        const items = [...completedRows, ...penaltyRows].sort((a, b) => {
          const timeA = new Date(a.eventAt || 0).getTime();
          const timeB = new Date(b.eventAt || 0).getTime();
          return timeB - timeA;
        });

        return res.json({
          success: true,
          items,
          meta: {
            quarter: safeQuarter,
            year: safeYear,
            start,
            end,
            completedCount: completedRows.length,
            penaltyCount: penaltyRows.length,
            total: items.length,
          },
        });
      } catch (e) {
        console.error("listTripAccountingRows error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy dữ liệu tab Chuyến đi.",
        });
      }
    },

    async getAccountingSummary(req, res) {
      try {
        const quarter = Number(req.query?.quarter || 1);
        const year = Number(req.query?.year || new Date().getFullYear());

        const {
          start,
          end,
          quarter: safeQuarter,
          year: safeYear,
        } = getAccountingPeriod(year, quarter, req.query?.month);

        // ===============================
        // 1. COMPLETED TRIPS
        // ===============================
        const completedAgg = await prisma.trip.aggregate({
          where: {
            status: "COMPLETED",
            updatedAt: {
              gte: start,
              lte: end,
            },
          },
          _sum: {
            totalPrice: true,
            commissionAmountSnapshot: true,
            driverVatAmountSnapshot: true,
            driverPitAmountSnapshot: true,
            requiredWalletAmountSnapshot: true,
            driverReceiveSnapshot: true,
          },
          _count: { id: true },
        });

        // ===============================
        // 2. PENALTY
        // ===============================
        const penaltyAgg = await prisma.driverTripPenaltyLog.aggregate({
          where: {
            status: "APPROVED",
            approvedAt: {
              gte: start,
              lte: end,
            },
          },
          _sum: {
            penaltyAmount: true,
          },
          _count: { id: true },
        });

        const penaltyRefundSummary = await getPenaltyRefundSummary({
          start,
          end,
        });
        const penaltyGross = Number(penaltyAgg._sum.penaltyAmount || 0);
        const penaltyRefund = Number(penaltyRefundSummary.amount || 0);
        const penaltyNet = penaltyGross - penaltyRefund;

        // ===============================
        // 3. COMPANY CASH
        // ===============================
        const cashItems = await prisma.companyCashTransaction.findMany({
          where: {
            txnDate: {
              gte: start,
              lte: end,
            },
          },
          select: {
            type: true,
            category: true,
            amount: true,
          },
        });

        let totalIn = 0;
        let totalOut = 0;
        let driverTopupTotal = 0;
        let driverWithdrawPaidTotal = 0;

        cashItems.forEach((i) => {
          const amount = Number(i.amount || 0);

          if (i.type === "IN") totalIn += amount;
          if (i.type === "OUT") totalOut += amount;

          if (i.category === "DRIVER_TOPUP") {
            driverTopupTotal += amount;
          }

          if (i.category === "DRIVER_WITHDRAW") {
            driverWithdrawPaidTotal += amount;
          }
        });

        const commission = splitVatIncludedAmount(
          completedAgg._sum.commissionAmountSnapshot,
        );

        // ===============================
        // FINAL SUMMARY
        // ===============================
        const summary = {
          quarter: safeQuarter,
          year: safeYear,
          items: [
            {
              key: "completed_trip_total",
              label: "Tổng giá trị chuyến hoàn thành",
              value: Number(completedAgg._sum.totalPrice || 0),
            },
            {
              code: "COMMISSION_TOTAL",
              label: "Tổng phí môi giới đã thu (đã gồm VAT)",
              value: commission.gross,
            },
            {
              key: "commission_revenue_before_vat",
              label: "Doanh thu phí môi giới chưa VAT",
              value: commission.net,
            },
            {
              key: "commission_output_vat_total",
              label: `VAT đầu ra phí môi giới (${COMMISSION_OUTPUT_VAT_RATE}%)`,
              value: commission.vat,
            },
            {
              key: "driver_vat_total",
              label: "Tổng VAT tài xế",
              value: Number(completedAgg._sum.driverVatAmountSnapshot || 0),
            },
            {
              key: "driver_pit_total",
              label: "Tổng PIT tài xế",
              value: Number(completedAgg._sum.driverPitAmountSnapshot || 0),
            },
            {
              key: "driver_deduction_total",
              label: "Tổng khấu trừ ví tài xế",
              value: Number(
                completedAgg._sum.requiredWalletAmountSnapshot || 0,
              ),
            },
            {
              key: "driver_receive_total",
              label: "Tổng tiền tài xế thực nhận",
              value: Number(completedAgg._sum.driverReceiveSnapshot || 0),
            },
            {
              key: "cancel_penalty_gross",
              label: "Tổng phạt huỷ chuyến trước hoàn",
              value: penaltyGross,
            },
            {
              key: "cancel_penalty_refund",
              label: "Tổng hoàn phạt huỷ chuyến cho tài xế",
              value: penaltyRefund,
            },
            {
              code: "CANCEL_PENALTY_TOTAL",
              label: "Thu nhập khác từ phạt huỷ chuyến sau hoàn",
              value: penaltyNet,
            },
            {
              key: "cancel_penalty_count",
              label: "Số lượt phạt huỷ chuyến",
              value: Number(penaltyAgg._count.id || 0),
            },
            {
              key: "cancel_penalty_refund_count",
              label: "Số lượt hoàn phạt huỷ chuyến",
              value: Number(penaltyRefundSummary.count || 0),
            },
            {
              key: "driver_topup_total",
              label: "Tổng tiền tài xế nạp ví",
              value: driverTopupTotal,
            },
            {
              key: "driver_withdraw_paid_total",
              label: "Tổng tiền tài xế rút ví đã chi",
              value: driverWithdrawPaidTotal,
            },
            {
              key: "company_cash_in_total",
              label: "Tổng thu công ty",
              value: totalIn,
            },
            {
              key: "company_cash_out_total",
              label: "Tổng chi công ty",
              value: totalOut,
            },
            {
              key: "company_cash_balance",
              label: "Chênh lệch thu chi công ty",
              value: totalIn - totalOut,
            },
          ],
        };

        return res.json({
          success: true,
          summary,
        });
      } catch (e) {
        console.error("getAccountingSummary error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy summary kế toán.",
        });
      }
    },

    async exportAccountingReportPdf(req, res) {
      try {
        const { year, quarter, month, reportType, documentType } = req.query;
        if (reportType !== "commission" && (!Number.isInteger(Number(year)) || Number(year) < 2000 || Number(year) > 2100 ||
          (month == null && ![1,2,3,4].includes(Number(quarter))) ||
          (month != null && (!Number.isInteger(Number(month)) || Number(month) < 1 || Number(month) > 12))))
          return res.status(400).json({ success: false, message: "Kỳ kế toán không hợp lệ." });
        let period;
        try { period = reportType === "commission" ? getCommissionPeriod(req.query) : getAccountingPeriod(year, quarter, month); }
        catch(error) { return res.status(400).json({success:false,message:error.message}); }
        if (reportType === "cash" && req.query.fromDate && req.query.toDate) {
          period.start = accountingDateBound(req.query.fromDate);
          period.end = accountingDateBound(req.query.toDate, true);
          if (!Number.isFinite(+period.start) || !Number.isFinite(+period.end) || period.start > period.end)
            return res.status(400).json({ success: false, message: "Khoảng ngày không hợp lệ." });
        }
        const builders = {
          cash: ["Thu chi công ty", buildCompanyCashCsvForQuarter],
          wallet: ["Biến động ví tài xế", buildDriverWalletCsvForQuarter],
          trips: ["Chi tiết kế toán chuyến đi", buildTripAccountingCsvForQuarter],
          withdraw: ["Tài xế rút ví", buildDriverWithdrawCsvForQuarter],
          revenue: ["Báo cáo doanh thu và lợi nhuận", buildRevenueReportCsvForQuarter],
          notes: ["Ghi chú kế toán", buildAccountingNotesCsvForQuarter],
        };
        let title, rows;
        if (reportType === "commission") {
          title = "Chi tiết hoa hồng";
          rows = parseCsvRows(buildCommissionDetailCsv(await getCommissionDetailItems(period, req.query.pendingOnly === "true")));
        } else if (reportType === "documents") {
          const allowed = { BANK_STATEMENT: "Sao kê ngân hàng", INPUT_INVOICE: "Hoá đơn đầu vào", OUTPUT_INVOICE: "Hoá đơn đầu ra", PAYROLL_HR: "Lương và nhân sự", LEGAL_CONTRACT: "Hợp đồng pháp lý" };
          if (!allowed[documentType]) return res.status(400).json({ success: false, message: "Loại hồ sơ không hợp lệ." });
          title = `Bảng kê ${allowed[documentType]}`;
          const items = await prisma.accountingDocument.findMany({ where: { documentType, quarter: period.quarter, year: period.year, ...(period.month ? { month: period.month } : {}) }, orderBy: { createdAt: "asc" } });
          rows = [["Tiêu đề", "Tháng", "Tên file", "Mô tả", "Ngày tạo"], ...items.map(i => [i.title, i.month || "Chưa gắn tháng", i.fileName, i.description, formatDateTimeExport(i.createdAt)])];
        } else if (builders[reportType]) {
          title = builders[reportType][0];
          rows = parseCsvRows(await builders[reportType][1](period));
        } else return res.status(400).json({ success: false, message: "Loại báo cáo không hợp lệ." });
        if (req.query.format === "xlsx") {
          const excel = await buildAccountingExcel(rows, {title, numberLocale: reportType === "commission" ? "raw" : "vi-VN"});
          res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
          res.setHeader("Content-Disposition", `attachment; filename="${reportType}_${period.periodKey}.xlsx"`);
          return res.send(excel);
        }
        const pdf = await buildAccountingPdf(rows, { ...period, title, reportType,
          subtitle: reportType === "cash" && req.query.fromDate ? `Từ ${req.query.fromDate} đến ${req.query.toDate} (giờ Việt Nam).` : reportType === "commission" ? "Ngày ghi nhận cố định khi hoàn thành (chuyến cũ cần đối chiếu); VAT tham khảo, kế toán đối chiếu trước khi lập hoá đơn. Hồ sơ tài xế là dữ liệu hiện tại." : reportType === "documents" ? "Bảng kê hồ sơ. File chứng từ gốc nằm trong gói Export ZIP." : reportType === "notes" && period.month ? "Ghi chú được lọc theo ngày tạo trong tháng." : "" });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${reportType}_${period.periodKey}.pdf"`);
        return res.send(pdf);
      } catch (err) {
        console.error("exportAccountingReportPdf", err);
        return res.status(500).json({ success: false, message: "Không xuất được PDF kế toán." });
      }
    },

    async getCommissionDetails(req, res) {
      try {
        let period;
        try { period = getCommissionPeriod(req.query); }
        catch(error) { return res.status(400).json({success:false,message:error.message}); }
        let items = await getCommissionDetailItems(period, req.query.format === "invoice-xlsx" || req.query.pendingOnly === "true");
        if (req.query.format === "invoice-xlsx") items = items.filter(i => i.commissionGross > 0 || i.note);
        if (req.query.format === "invoice-xlsx") {
          const issues = invoiceIssues(items);
          if (issues.length) return res.status(422).json({ success: false,
            message: `${issues.length} chuyến thiếu thông tin lập hóa đơn. Bổ sung hồ sơ tài xế hoặc đối chiếu phí rồi xuất lại.`, issues });
          if (!items.length) return res.status(422).json({ success: false, message: "Không có hoa hồng trong kỳ để lập hóa đơn." });
          res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
          res.setHeader("Content-Disposition", `attachment; filename="hoa_don_hoa_hong_${period.periodKey}.xlsx"`);
          return res.send(await buildCommissionInvoiceExcel(items));
        }
        if (req.query.format === "csv") {
          res.setHeader("Content-Type", "text/csv; charset=utf-8");
          res.setHeader("Content-Disposition", `attachment; filename="chi_tiet_hoa_hong_${period.periodKey}.csv"`);
          return res.send(buildCommissionDetailCsv(items));
        }
        const totals = items.reduce((acc, i) => ({ gross: acc.gross + i.commissionGross, net: acc.net + i.commissionNet, vat: acc.vat + i.commissionVat }), { gross: 0, net: 0, vat: 0 });
        return res.json({ success: true, items, totals, periodKey: period.periodKey });
      } catch (err) {
        console.error("getCommissionDetails", err);
        return res.status(500).json({ success: false, message: "Không tải được chi tiết hoa hồng." });
      }
    },

    async getAccountingExportPreview(req, res) {
      try {
        const month = req.query?.month == null || req.query.month === "" ? null : Number(req.query.month);
        if (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) return res.status(400).json({ success: false, message: "Tháng không hợp lệ." });
        const quarter = month ? Math.ceil(month / 3) : Number(req.query?.quarter || 0);
        const year = Number(req.query?.year || 0);

        if (![1, 2, 3, 4].includes(quarter)) {
          return res.status(400).json({
            success: false,
            message: "Quý không hợp lệ. Vui lòng chọn từ 1 đến 4.",
          });
        }

        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
          return res.status(400).json({
            success: false,
            message: "Năm không hợp lệ.",
          });
        }

        const data = await getAccountingExportPreviewGroups({
          quarter,
          year,
          month,
        });

        return res.json({
          success: true,
          data,
        });
      } catch (err) {
        console.error("getAccountingExportPreview error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi lấy dữ liệu xem trước export kế toán.",
        });
      }
    },

    async getAccountingExportPackage(req, res) {
      try {
        const month = req.query?.month == null || req.query.month === "" ? null : Number(req.query.month);
        if (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) return res.status(400).json({ success: false, message: "Tháng không hợp lệ." });
        const quarter = month ? Math.ceil(month / 3) : Number(req.query?.quarter || 0);
        const year = Number(req.query?.year || 0);

        if (![1, 2, 3, 4].includes(quarter)) {
          return res.status(400).json({
            success: false,
            message: "Quý không hợp lệ. Vui lòng chọn từ 1 đến 4.",
          });
        }

        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
          return res.status(400).json({
            success: false,
            message: "Năm không hợp lệ.",
          });
        }

        const data = await getAccountingExportPackageData({
          quarter,
          year,
          month,
        });

        return res.json({
          success: true,
          data,
        });
      } catch (err) {
        console.error("getAccountingExportPackage error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi chuẩn bị dữ liệu export kế toán.",
        });
      }
    },

    async exportAccountingZip(req, res) {
      try {
        const excelMode = req.query.format === "xlsx";
        if (req.query.format && !["xlsx", "pdf"].includes(req.query.format)) return res.status(400).json({success:false,message:"Định dạng không hợp lệ."});
        const month = req.query?.month == null || req.query.month === "" ? null : Number(req.query.month);
        if (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) return res.status(400).json({ success: false, message: "Tháng không hợp lệ." });
        const quarter = month ? Math.ceil(month / 3) : Number(req.query?.quarter || 0);
        const year = Number(req.query?.year || 0);

        if (![1, 2, 3, 4].includes(quarter)) {
          return res.status(400).json({
            success: false,
            message: "Quý không hợp lệ. Vui lòng chọn từ 1 đến 4.",
          });
        }

        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
          return res.status(400).json({
            success: false,
            message: "Năm không hợp lệ.",
          });
        }

        const {
          start,
          end,
          quarter: safeQuarter,
          year: safeYear,
        } = getAccountingPeriod(year, quarter, month);
        const periodKey = getAccountingPeriod(year, quarter, month).periodKey;

        const packageData = await getAccountingExportPackageData({
          quarter: safeQuarter,
          year: safeYear,
          month,
        });

        const zipFileName =
          packageData?.zipFileName ||
          `ViNaLighthouse_goviet247_ke_toan_${periodKey}.zip`;

        // Build hết nội dung trước, tránh đang stream mới lỗi giữa chừng làm ZIP bị corrupt
        const readmeText = buildAccountingExportReadme({
          ...packageData,
          adminUsername: req.admin?.username || req.user?.username || "admin",
        });

        const companyCashCsv = await buildCompanyCashCsvForQuarter({
          start,
          end,
        });

        const driverWalletCsv = await buildDriverWalletCsvForQuarter({
          start,
          end,
        });

        const walletTripReconciliationCsv =
          await buildWalletTripReconciliationCsvForQuarter({ start, end });

        const tripAccountingCsv = await buildTripAccountingCsvForQuarter({
          start,
          end,
        });

        const driverWithdrawCsv = await buildDriverWithdrawCsvForQuarter({
          start,
          end,
        });

        const revenueReportCsv = await buildRevenueReportCsvForQuarter({
          start,
          end,
        });

        const accountingNotesCsv = await buildAccountingNotesCsvForQuarter({
          quarter: safeQuarter,
          year: safeYear,
          month,
        });

        const commissionCsv = buildCommissionDetailCsv(await getCommissionDetailItems({ start, end }));
        const commissionPdf = await buildAccountingPdf(parseCsvRows(commissionCsv), { quarter: safeQuarter, year: safeYear, month, title: "Chi tiết hoa hồng", reportType: "commission", subtitle: "VAT tham khảo; kế toán xác nhận thuế suất và bên mua trước khi lập hoá đơn. Ngày ghi nhận được lưu riêng khi hoàn thành; chuyến cũ dùng mốc cập nhật trước khi chuyển đổi, cần đối chiếu." });
        const pdfMeta = {
          quarter: safeQuarter,
          year: safeYear,
          month,
        };
        const [
          companyCashPdf,
          driverWalletPdf,
          walletTripReconciliationPdf,
          tripAccountingPdf,
          driverWithdrawPdf,
          revenueReportPdf,
          accountingNotesPdf,
        ] = await Promise.all([
          buildAccountingPdf(parseCsvRows(companyCashCsv), {
            ...pdfMeta,
            title: "Thu chi công ty",
            reportType: "cash",
          }),
          buildAccountingPdf(parseCsvRows(driverWalletCsv), {
            ...pdfMeta,
            title: "Biến động ví tài xế",
            reportType: "wallet",
          }),
          buildAccountingPdf(parseCsvRows(walletTripReconciliationCsv), {
            ...pdfMeta,
            title: "Đối chiếu ví và chuyến đi",
            reportType: "reconciliation",
          }),
          buildAccountingPdf(parseCsvRows(tripAccountingCsv), {
            ...pdfMeta,
            title: "Chi tiết kế toán chuyến đi",
            reportType: "trips",
            subtitle: "Chỉ gồm chuyến hoàn thành và các khoản phạt huỷ chuyến được duyệt.",
          }),
          buildAccountingPdf(parseCsvRows(driverWithdrawCsv), {
            ...pdfMeta,
            title: "Tài xế rút ví",
            reportType: "withdraw",
          }),
          buildAccountingPdf(parseCsvRows(revenueReportCsv), {
            ...pdfMeta,
            title: "Báo cáo doanh thu và lợi nhuận",
            reportType: "revenue",
          }),
          buildAccountingPdf(parseCsvRows(accountingNotesCsv), {
            ...pdfMeta,
            title: "Ghi chú kế toán",
            reportType: "notes",
          }),
        ]);
        const driverIncome = buildDriverIncomeSummaryRows(
          parseCsvRows(tripAccountingCsv),
        );
        const driverIncomePdf = await buildAccountingPdf(
          driverIncome.summaryRows,
          {
            ...pdfMeta,
            title: "Bảng kê thu nhập tài xế",
            reportType: "driverIncome",
            subtitle:
              "Tổng hợp theo tài xế từ các chuyến hoàn thành. Khách hàng thanh toán trực tiếp cho tài xế; đây là bảng kê đối soát, không phải bảng lương. Thông tin CCCD và liên hệ nằm trong thư mục 13.",
          },
        );

        const driverIdentityPdf = await buildAccountingPdf(
          await getDriverAccountingIdentityRows(prisma, { start, end }),
          { ...pdfMeta, title: "Thông tin tài xế đối chiếu kê khai thuế", reportType: "driverIdentity" },
        );

        res.setHeader("Content-Type", "application/zip");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${zipFileName}"`,
        );

        const archive = archiver("zip", {
          zlib: { level: 9 },
        });

        const streamDonePromise = new Promise((resolve, reject) => {
          archive.on("warning", (err) => {
            console.warn("exportAccountingZip warning:", err);
          });

          archive.on("error", (err) => {
            console.error("exportAccountingZip archive error:", err);
            reject(err);
          });

          archive.on("end", () => {
            console.log(
              "exportAccountingZip archive end, bytes:",
              archive.pointer(),
            );
          });

          res.on("finish", () => {
            console.log("exportAccountingZip finish");
            resolve();
          });

          res.on("close", () => {
            console.log("exportAccountingZip close");
          });

          res.on("error", (err) => {
            console.error("exportAccountingZip response error:", err);
            reject(err);
          });
        });

        archive.pipe(res);

        async function appendReport(pdf, rows, options) {
          archive.append(excelMode ? await buildAccountingExcel(rows, {numberLocale: options.numberLocale || "vi-VN"}) : pdf, {name: options.name.replace(/\.pdf$/, excelMode ? ".xlsx" : ".pdf")});
        }
        archive.append((excelMode ? "ĐỊNH DẠNG BẢNG: Excel (.xlsx). Các hướng dẫn bố cục PDF dưới đây chỉ áp dụng khi chọn Export PDF.\n\n" : "ĐỊNH DẠNG BẢNG: PDF.\n\n") + readmeText.replace(/CSV\/PDF|CSV và PDF/g, excelMode ? "Excel" : "PDF"), { name: "README.txt" });
        await appendReport(commissionPdf, parseCsvRows(commissionCsv), { name: `14-chi-tiet-hoa-hong/chi_tiet_hoa_hong_${periodKey}.pdf`, numberLocale: "raw" });
        await appendReport(driverIdentityPdf, await getDriverAccountingIdentityRows(prisma, {start,end}), { name: `13-thong-tin-tai-xe/thong_tin_tai_xe_${periodKey}.pdf` });

        await appendAccountingDocumentsToArchive({
          archive,
          quarter: safeQuarter,
          year: safeYear,
          month,
          documentType: "BANK_STATEMENT",
          folderName: "01-sao-ke-ngan-hang",
        });

        await appendAccountingDocumentsToArchive({
          archive,
          quarter: safeQuarter,
          year: safeYear,
          month,
          documentType: "INPUT_INVOICE",
          folderName: "02-hoa-don-dau-vao",
        });

        await appendAccountingDocumentsToArchive({
          archive,
          quarter: safeQuarter,
          year: safeYear,
          month,
          documentType: "OUTPUT_INVOICE",
          folderName: "03-hoa-don-dau-ra",
        });

        await appendReport(companyCashPdf, parseCsvRows(companyCashCsv), {
          name: `04-thu-chi-cong-ty/thu_chi_cong_ty_${periodKey}.pdf`,
        });

        await appendReport(driverWalletPdf, parseCsvRows(driverWalletCsv), {
          name: `05-vi-tai-xe/vi_tai_xe_${periodKey}.pdf`,
        });

        await appendReport(tripAccountingPdf, parseCsvRows(tripAccountingCsv), {
          name: `06-chuyen-di/chuyen_di_${periodKey}.pdf`,
        });

        await appendReport(driverIncomePdf, driverIncome.summaryRows, {
          name: `06-chuyen-di/bang_ke_thu_nhap_tai_xe_${periodKey}.pdf`,
        });

        await appendReport(driverWithdrawPdf, parseCsvRows(driverWithdrawCsv), {
          name: `07-tai-xe-rut-vi/tai_xe_rut_vi_${periodKey}.pdf`,
        });

        await appendAccountingDocumentsToArchive({
          archive,
          quarter: safeQuarter,
          year: safeYear,
          month,
          documentType: "PAYROLL_HR",
          folderName: "08-luong-nhan-su",
        });

        await appendAccountingDocumentsToArchive({
          archive,
          quarter: safeQuarter,
          year: safeYear,
          month,
          documentType: "LEGAL_CONTRACT",
          folderName: "09-hop-dong-phap-ly",
        });

        await appendReport(revenueReportPdf, parseCsvRows(revenueReportCsv), {
          name: `10-bao-cao-doanh-thu-loi-nhuan/bao_cao_doanh_thu_loi_nhuan_${periodKey}.pdf`,
        });

        await appendReport(accountingNotesPdf, parseCsvRows(accountingNotesCsv), {
          name: `11-ghi-chu-ke-toan/ghi_chu_ke_toan_${periodKey}.pdf`,
        });

        await appendReport(walletTripReconciliationPdf, parseCsvRows(walletTripReconciliationCsv), {
          name: `12-doi-chieu-vi-va-chuyen-di/doi_chieu_vi_va_chuyen_di_${periodKey}.pdf`,
        });

        await archive.finalize();
        await streamDonePromise;
      } catch (err) {
        console.error("exportAccountingZip error", err);

        if (!res.headersSent) {
          return res.status(500).json({
            success: false,
            message: "Lỗi export file ZIP kế toán.",
          });
        }

        try {
          res.destroy(err);
        } catch {
          // ignore
        }
      }
    },

    async listAccountingDocuments(req, res) {
      try {
        const documentType = String(req.query.documentType || "").trim();
        const period = getAccountingPeriod(req.query.year, req.query.quarter, req.query.month);
        const quarter = period.quarter;
        const year = parseInt(req.query.year || "0", 10);

        if (!documentType || !quarter || !year) {
          return res.status(400).json({
            success: false,
            message: "Thiếu documentType / quarter / year.",
          });
        }

        const items = await prisma.accountingDocument.findMany({
          where: {
            documentType,
            quarter,
            year,
            ...(period.month ? { month: period.month } : {}),
          },
          orderBy: { createdAt: "desc" },
        });

        return res.json({
          success: true,
          items,
        });
      } catch (err) {
        console.error("listAccountingDocuments error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi lấy danh sách tài liệu kế toán.",
        });
      }
    },

    async createAccountingDocument(req, res) {
      try {
        const { documentType, title, description, quarter, year, month } =
          req.body;

        if (!documentType || !title || !quarter || !year) {
          return res.status(400).json({
            success: false,
            message: "Thiếu dữ liệu bắt buộc.",
          });
        }

        if (!req.file) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng chọn file upload.",
          });
        }

        if (!req.file.buffer) {
          return res.status(400).json({
            success: false,
            message: "File upload không hợp lệ.",
          });
        }

        const admin = req.admin || {};
        const safeQuarter = Number(quarter);
        const safeYear = Number(year);

        const uploadedByAdminId =
          admin.id === undefined || admin.id === null ? null : String(admin.id);

        const s3Key = buildS3Key({
          year: safeYear,
          quarter: safeQuarter,
          fileName: req.file.originalname,
        });

        await uploadBufferToS3({
          buffer: req.file.buffer,
          key: s3Key,
          contentType: req.file.mimetype,
        });

        const item = await prisma.accountingDocument.create({
          data: {
            documentType,
            title,
            description: description || null,
            quarter: safeQuarter,
            year: safeYear,
            month: month ? Number(month) : null,
            fileName: req.file.originalname,
            filePath: s3Key,
            mimeType: req.file.mimetype,
            fileSize: req.file.size,
            uploadedByAdminId,
            uploadedByUsername: admin.username || null,
          },
        });

        return res.json({
          success: true,
          item,
        });
      } catch (err) {
        console.error("createAccountingDocument error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi upload tài liệu kế toán.",
        });
      }
    },

    async deleteAccountingDocument(req, res) {
      try {
        const { id } = req.params;

        const existed = await prisma.accountingDocument.findUnique({
          where: { id },
          select: {
            id: true,
            filePath: true,
          },
        });

        if (!existed) {
          return res.status(404).json({
            success: false,
            message: "Không tìm thấy tài liệu kế toán.",
          });
        }

        const s3Key = String(existed.filePath || "").trim();

        await prisma.accountingDocument.delete({
          where: { id },
        });

        if (s3Key) {
          try {
            await deleteObjectFromS3(s3Key);
          } catch (s3Error) {
            console.error(
              "deleteAccountingDocument deleteObjectFromS3 error:",
              {
                id,
                s3Key,
                error: s3Error,
              },
            );
          }
        }

        return res.json({
          success: true,
        });
      } catch (err) {
        console.error("deleteAccountingDocument error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi xoá tài liệu kế toán.",
        });
      }
    },

    async listAccountingNotes(req, res) {
      try {
        const period = getAccountingPeriod(req.query.year, req.query.quarter, req.query.month);
        const quarter = period.quarter;
        const year = Number(req.query?.year || new Date().getFullYear());

        const items = await prisma.accountingNote.findMany({
          where: {
            quarter,
            year,
            ...(period.month ? { createdAt: { gte: period.start, lte: period.end } } : {}),
          },
          orderBy: { createdAt: "desc" },
        });

        return res.json({
          success: true,
          items,
        });
      } catch (err) {
        console.error("listAccountingNotes error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi lấy ghi chú kế toán.",
        });
      }
    },

    async createAccountingNote(req, res) {
      try {
        const { title, content, quarter, year } = req.body;

        if (!title || !content || !quarter || !year) {
          return res.status(400).json({
            success: false,
            message: "Thiếu dữ liệu bắt buộc.",
          });
        }

        const admin = req.admin || {};

        const item = await prisma.accountingNote.create({
          data: {
            title,
            content,
            quarter: Number(quarter),
            year: Number(year),
            createdByAdminId: admin.id || null,
            createdByUsername: admin.username || null,
          },
        });

        return res.json({
          success: true,
          item,
        });
      } catch (err) {
        console.error("createAccountingNote error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi tạo ghi chú kế toán.",
        });
      }
    },

    async deleteAccountingNote(req, res) {
      try {
        const { id } = req.params;

        await prisma.accountingNote.delete({
          where: { id },
        });

        return res.json({
          success: true,
        });
      } catch (err) {
        console.error("deleteAccountingNote error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi xoá ghi chú kế toán.",
        });
      }
    },

    async exportAccountingNotesCsv(req, res) {
      try {
        const quarter = Number(req.query?.quarter || 1);
        const year = Number(req.query?.year || new Date().getFullYear());

        const { quarter: safeQuarter, year: safeYear } = getAccountingPeriod(year, quarter, req.query.month);

        const csv = await buildAccountingNotesCsvForQuarter({
          quarter: safeQuarter,
          year: safeYear,
          month: req.query.month,
        });

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="ghi_chu_ke_toan_${getAccountingPeriod(year, quarter, req.query.month).periodKey}.csv"`,
        );

        return res.send(csv);
      } catch (err) {
        console.error("exportAccountingNotesCsv error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi export CSV ghi chú kế toán.",
        });
      }
    },

    async listCompanyCashTransactions(req, res) {
      try {
        const { fromDate, toDate, type, category } = req.query;

        const where = {};

        if (fromDate || toDate) {
          where.txnDate = {};
          if (fromDate) where.txnDate.gte = accountingDateBound(fromDate);
          if (toDate) where.txnDate.lte = accountingDateBound(toDate, true);
        }

        if (type) where.type = type;
        if (category) where.category = category;

        const items = await prisma.companyCashTransaction.findMany({
          where,
          orderBy: { txnDate: "desc" },
        });

        return res.json({
          success: true,
          items,
        });
      } catch (err) {
        console.error("listCompanyCashTransactions error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi lấy danh sách thu chi công ty.",
        });
      }
    },

    async createCompanyCashTransaction(req, res) {
      try {
        const { txnDate, type, category, amount, note, source, referenceCode } =
          req.body;

        if (!txnDate || !type || !category || !amount) {
          return res.status(400).json({
            success: false,
            message: "Thiếu dữ liệu bắt buộc.",
          });
        }

        const validCategories = Object.hasOwn(COMPANY_CASH_CATEGORIES_BY_TYPE, type)
          ? COMPANY_CASH_CATEGORIES_BY_TYPE[type]
          : undefined;
        if (!validCategories?.has(category)) {
          return res.status(400).json({
            success: false,
            message: "Nhóm giao dịch không phù hợp với loại thu hoặc chi.",
          });
        }

        const cashAmount = typeof amount === "number" || typeof amount === "string"
          ? Number(amount)
          : NaN;
        const cashDate = accountingDateBound(txnDate);
        if (!Number.isInteger(cashAmount) || cashAmount <= 0 || cashAmount > 2147483647 ||
            Number.isNaN(cashDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Ngày hoặc số tiền giao dịch không hợp lệ. Số tiền phải là số nguyên VND dương.",
          });
        }

        const normalizedSource = String(source || "").trim();
        const refundSource = normalizedSource.toUpperCase();
        const isExpenseRefund = [
          "AWS_REFUND",
          "GOOGLE_ADS_REFUND",
          "TIKTOK_ADS_REFUND",
        ].includes(refundSource);
        if (isExpenseRefund && (type !== "IN" || category !== "OTHER_IN")) {
          return res.status(400).json({
            success: false,
            message: "Hoàn phí AWS hoặc quảng cáo phải nhập Loại Thu, Nhóm Thu khác.",
          });
        }
        if (isExpenseRefund && !String(note || "").trim()) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng ghi mã giao dịch hoàn tiền và ngày hoặc mã tham chiếu khoản chi gốc.",
          });
        }

        const admin = req.admin || {};

        const item = await prisma.companyCashTransaction.create({
          data: {
            txnDate: cashDate,
            type,
            category,
            amount: cashAmount,
            note: note || null,
            source: isExpenseRefund ? refundSource : normalizedSource || null,
            referenceCode: referenceCode || null,
            createdByAdminId: admin.id || null,
            createdByUsername: admin.username || null,
          },
        });

        return res.json({
          success: true,
          item,
        });
      } catch (err) {
        console.error("createCompanyCashTransaction error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi tạo thu chi công ty.",
        });
      }
    },

    async deleteCompanyCashTransaction(req, res) {
      try {
        const { id } = req.params;

        await prisma.companyCashTransaction.delete({
          where: { id },
        });

        return res.json({
          success: true,
        });
      } catch (err) {
        console.error("deleteCompanyCashTransaction error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi xoá thu chi.",
        });
      }
    },

    async getCompanyCashSummary(req, res) {
      try {
        const { fromDate, toDate } = req.query;

        const where = {};

        if (fromDate || toDate) {
          where.txnDate = {};
          if (fromDate) where.txnDate.gte = accountingDateBound(fromDate);
          if (toDate) where.txnDate.lte = accountingDateBound(toDate, true);
        }

        const items = await prisma.companyCashTransaction.findMany({
          where,
        });

        let totalIn = 0;
        let totalOut = 0;

        items.forEach((i) => {
          if (i.type === "IN") totalIn += i.amount;
          else totalOut += i.amount;
        });

        return res.json({
          success: true,
          summary: {
            totalIn,
            totalOut,
            balance: totalIn - totalOut,
          },
        });
      } catch (err) {
        console.error("getCompanyCashSummary error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi tổng hợp thu chi.",
        });
      }
    },

    async exportCompanyCashTransactions(req, res) {
      try {
        const { fromDate, toDate } = req.query;

        const where = {};

        if (fromDate || toDate) {
          where.txnDate = {};
          if (fromDate) where.txnDate.gte = accountingDateBound(fromDate);
          if (toDate) where.txnDate.lte = accountingDateBound(toDate, true);
        }

        const items = await prisma.companyCashTransaction.findMany({
          where,
          orderBy: { txnDate: "asc" },
        });

        const header = [
          "Ngày",
          "Loại",
          "Nhóm",
          "Số tiền",
          "Ghi chú",
          "Nguồn",
          "Mã tham chiếu",
          "Người tạo",
        ];

        const rows = items.map((i) => [
          new Date(i.txnDate).toISOString(),
          i.type,
          i.category,
          i.amount,
          i.note || "",
          i.source || "",
          i.referenceCode || "",
          i.createdByUsername || "",
        ]);

        const csv = [header, ...rows].map((row) => row.join(",")).join("\n");

        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="cash_transactions.csv"`,
        );

        return res.send(csv);
      } catch (err) {
        console.error("exportCompanyCashTransactions error", err);
        return res.status(500).json({
          success: false,
          message: "Lỗi export CSV.",
        });
      }
    },

    async getRevenueReport(req, res) {
      try {
        const quarter = Number(req.query?.quarter || 1);
        const year = Number(req.query?.year || new Date().getFullYear());

        const { start, end } = getAccountingPeriod(year, quarter, req.query?.month);

        const completedAgg = await prisma.trip.aggregate({
          where: {
            status: "COMPLETED",
            updatedAt: { gte: start, lte: end },
          },
          _sum: {
            commissionAmountSnapshot: true,
            totalPrice: true,
          },
          _count: { id: true },
        });

        const penaltyAgg = await prisma.driverTripPenaltyLog.aggregate({
          where: {
            status: "APPROVED",
            approvedAt: { gte: start, lte: end },
          },
          _sum: { penaltyAmount: true },
          _count: { id: true },
        });

        const penaltyRefundSummary = await getPenaltyRefundSummary({
          start,
          end,
        });

        const commission = splitVatIncludedAmount(
          completedAgg._sum.commissionAmountSnapshot,
        );

        const penaltyGross = Number(penaltyAgg._sum.penaltyAmount || 0);
        const penaltyRefund = Number(penaltyRefundSummary.amount || 0);
        const penalty = penaltyGross - penaltyRefund;

        const bankInterest = await getBankInterestIncomeTotal({ start, end });
        const revenueTotal = commission.net + penalty + bankInterest;
        const awsRefund = await getAwsExpenseRefundTotal({ start, end });
        const marketingRefund = await getMarketingExpenseRefundTotal({ start, end });

        const EXPENSE_CATEGORIES = [
          "MARKETING",
          "AWS",
          "SERVER",
          "SALARY",
          "OPERATIONS",
        "SOFTWARE_API",
        "BANK_FEES",
        "TAXES_FEES",
        "INTEREST_EXPENSE",
          "OTHER_OUT",
          "REFUND",
        ];

        const cashItems = await prisma.companyCashTransaction.findMany({
          where: {
            type: "OUT",
            category: {
              in: EXPENSE_CATEGORIES,
            },
            txnDate: { gte: start, lte: end },
          },
          select: {
            category: true,
            amount: true,
          },
        });

        let expenseTotal = 0;
        const byCategory = {};

        cashItems.forEach((i) => {
          const amount = Number(i.amount || 0);
          expenseTotal += amount;

          if (!byCategory[i.category]) {
            byCategory[i.category] = 0;
          }

          byCategory[i.category] += amount;
        });
        if (awsRefund) {
          expenseTotal -= awsRefund;
          byCategory.AWS = (byCategory.AWS || 0) - awsRefund;
        }
        if (marketingRefund) {
          expenseTotal -= marketingRefund;
          byCategory.MARKETING = (byCategory.MARKETING || 0) - marketingRefund;
        }

        const profit = revenueTotal - expenseTotal;

        return res.json({
          success: true,
          data: {
            revenue: {
              commission: commission.net,
              commissionGross: commission.gross,
              commissionOutputVat: commission.vat,
              commissionOutputVatRate: commission.vatRate,
              penalty,
              penaltyGross,
              penaltyRefund,
              bankInterest,
              total: revenueTotal,
            },
            expense: {
              total: expenseTotal,
              byCategory,
            },
            profit: {
              amount: profit,
            },
            meta: {
              totalCompletedTrips: Number(completedAgg._count.id || 0),
              totalTripValue: Number(completedAgg._sum.totalPrice || 0),
              totalPenalties: Number(penaltyAgg._count.id || 0),
              totalPenaltyRefunds: Number(penaltyRefundSummary.count || 0),
            },
          },
        });
      } catch (e) {
        console.error("getRevenueReport error:", e);
        return res.status(500).json({
          success: false,
          message: "Lỗi server khi lấy báo cáo doanh thu.",
        });
      }
    },
  };
}
