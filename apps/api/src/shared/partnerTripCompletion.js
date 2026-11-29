export const PARTNER_COMPLETION_LABEL = "Chờ đối tác xác nhận";
export const PARTNER_COMPLETION_CONFIRMATION = "Tài xế đã trả khách. Nếu có tiền chênh lệch, hãy kiểm tra đã nhận đủ trước khi xác nhận hoàn thành.";

export function isAwaitingPartnerCompletion(trip) {
  return Boolean(trip.partnerCompanyId && trip.status === "IN_PROGRESS" && trip.partnerDriverFinishedAt);
}

export function canAdminCompleteTrip(trip, isAdmin) {
  return trip?.status === "IN_PROGRESS" &&
    (!trip.partnerCompanyId || (isAdmin && isAwaitingPartnerCompletion(trip)));
}
