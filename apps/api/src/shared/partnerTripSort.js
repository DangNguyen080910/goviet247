import { isAwaitingPartnerCompletion, PARTNER_COMPLETION_LABEL } from "./partnerTripCompletion.js";
import { tripDirection, tripRoutePoints } from "./tripRoute.js";

export const partnerTripStatuses = {
  PENDING: "Tất cả chuyến đang chờ",
  PENDING_REVIEW: "Chờ duyệt",
  PENDING_DRIVER: "Chờ tài xế",
  ACCEPTED: "Đã nhận",
  CONTACTED: "Đã xác nhận",
  IN_PROGRESS: "Đang thực hiện",
  AWAITING_PARTNER_COMPLETION: PARTNER_COMPLETION_LABEL,
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export function partnerTripStatusLabel(trip) {
  if (trip.awaitingPartnerCompletion || isAwaitingPartnerCompletion(trip)) return PARTNER_COMPLETION_LABEL;
  if (trip.status === "PENDING") {
    return trip.isVerified || trip.verifiedAt ? partnerTripStatuses.PENDING_DRIVER : partnerTripStatuses.PENDING_REVIEW;
  }
  return partnerTripStatuses[trip.status];
}

export const partnerTripSortFields = {
  created: { orderBy: direction => ({createdAt:direction}) },
  updated: { orderBy: direction => ({updatedAt:direction}) },
  distance: { orderBy: direction => ({distanceKm:direction}) },
  code: { value: trip => trip.id.slice(-8) },
  pickupTime: { orderBy: direction => ({ pickupTime: direction }) },
  returnTime: { orderBy: direction => ({ returnTime: { sort: direction, nulls: "last" } }) },
  direction: {
    select: { direction: true },
    value: trip => tripDirection(trip) === "ROUND_TRIP" ? "Khứ hồi" : "Một chiều",
  },
  route: {
    select: { pickupAddress: true, dropoffAddress: true, direction: true, stops: { select: { address: true, seq: true } } },
    value: trip => tripRoutePoints(trip).map(point => point.address).join(" → "),
  },
  carType: { orderBy: direction => ({ carType: direction }) },
  booker: {
    select: {
      partnerCreatedBy: { select: { displayName: true } },
      partnerAssignedTo: { select: { displayName: true } },
    },
    value: trip => [trip.partnerCreatedBy?.displayName || "GoViet247", trip.partnerAssignedTo?.displayName].filter(Boolean).join(" · "),
  },
  vehicle: {
    select: {
      status: true,
      driver: { select: { driverProfile: { select: { vehicleBrand: true, vehicleModel: true, plateNumber: true } } } },
    },
    value(trip) {
      const profile = trip.driver?.driverProfile;
      if (!profile || !["ACCEPTED", "CONTACTED", "IN_PROGRESS"].includes(trip.status)) return null;
      return [profile.vehicleBrand, profile.vehicleModel, profile.plateNumber].filter(Boolean).join(" ");
    },
  },
  status: {
    select: { status: true, isVerified: true, verifiedAt: true, partnerCompanyId: true, partnerDriverFinishedAt: true },
    value: partnerTripStatusLabel,
  },
  price: { orderBy: direction => ({ totalPrice: direction }) },
};
