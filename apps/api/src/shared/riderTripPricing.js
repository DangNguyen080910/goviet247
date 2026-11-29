import { destinationPackageLabel, destinationSummary } from './destinationService.js';
export function riderPackageLines(snapshot) {
  return snapshot?.eligible === true ? [destinationPackageLabel(snapshot)] : [];
}

export function riderTripServiceLines(snapshot) {
  return snapshot?.eligible === true ? destinationSummary(snapshot, { showTitle: false }) : [];
}
