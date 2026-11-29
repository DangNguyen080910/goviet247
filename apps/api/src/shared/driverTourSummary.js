import { destinationChargeLines, destinationSummary, INCLUDED_CHARGES_LABEL } from './destinationService.js';
export const DRIVER_INCLUDED_CHARGES_LABEL = "Giá chuyến đã bao gồm";

export function driverTripServiceLines(snapshot) {
  return driverTourSummary(snapshot, {
    hidePaymentAndScope: true,
    showTitle: false,
    chargesOnly: snapshot?.eligible !== true,
  }).map(line => line === INCLUDED_CHARGES_LABEL ? DRIVER_INCLUDED_CHARGES_LABEL : line);
}

export function driverTourSummary(snapshot, { hidePaymentAndScope = false, chargesOnly = false, showTitle = true } = {}) {
  const summary = chargesOnly ? [] : destinationSummary(snapshot, { showTitle });
  const result = chargesOnly || !hidePaymentAndScope ? summary : summary.slice(0, -2);
  if (snapshot?.version === 5) {
    const charges = destinationChargeLines(snapshot, { combineCharterAndOvernight: true });
    return charges.length ? [...result, INCLUDED_CHARGES_LABEL, ...charges] : result;
  }
  if (chargesOnly) return result;
  const display = snapshot?.tourDisplay;
  if (display && Number.isFinite(display.total) && display.total > 0) {
    result.push(INCLUDED_CHARGES_LABEL, `Phụ phí phục vụ tour: ${display.total.toLocaleString('vi-VN')}đ`);
  } else if (!display && Number(snapshot?.fee) > 0) {
    // Only the charter amount is known on legacy snapshots, never invent a
    // combined waiting/overnight/service amount for those trips.
    result.push(INCLUDED_CHARGES_LABEL, `Phí Bao xe tại điểm đến đã xác nhận: ${Number(snapshot.fee).toLocaleString('vi-VN')}đ`);
  }
  return result;
}
