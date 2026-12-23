import { randomUUID } from "node:crypto";
import { driverAudienceRegion, matchesAudienceFilters } from "../shared/audienceFilters.js";
import { OPERATIONAL_REGION_SCHEME, driverOperationalRegion } from "../shared/operationalRegions.js";
import { audienceCarType } from "./tripAudiencePolicy.js";
import { canVehicleServeTrip } from "./tripVehiclePolicy.js";

export function matchesNewDriverTrip(trip, profile) {
  if (profile.status !== "VERIFIED" || !canVehicleServeTrip(trip, profile)) return false;

  const rules = trip.audienceRules;
  const carType = audienceCarType(profile.vehicleType);
  if (rules?.kind === "MANUAL_FILTER") {
    return matchesAudienceFilters(
      { ...profile, carType }, rules.carType, rules.fuelType, trip.audienceRegions,
    );
  }
  if (rules?.kind === "AUTO") {
    return trip.audienceRegions.includes(rules.regionScheme === OPERATIONAL_REGION_SCHEME ? driverOperationalRegion(profile) : driverAudienceRegion(profile)) &&
      (rules.seatMode !== "EXACT" || carType === trip.carType);
  }
  return false;
}

export async function addApprovedDriverToPendingTrips(tx, profile, now) {
  const candidates = await tx.$queryRaw`
    SELECT "id", "verifiedAt", "carType", "fuelPreference", "audienceRegions", "audienceRules"
    FROM "Trip"
    WHERE "status" = 'PENDING' AND "isVerified" AND "verifiedAt" IS NOT NULL
      AND "driverId" IS NULL AND "cancelledAt" IS NULL AND "pickupTime" > ${now}
      AND "audienceRules" ? 'kind' AND cardinality("audienceDriverIds") > 0
      AND NOT ("audienceDriverIds" @> ARRAY[${profile.userId}]::text[])
      AND NOT ("hiddenDriverIds" @> ARRAY[${profile.userId}]::text[])
  `;
  let added = 0;
  for (const trip of candidates.sort((a, b) => a.id.localeCompare(b.id))) {
    if (!matchesNewDriverTrip(trip, profile)) continue;
    const result = await tx.trip.updateMany({
      where: {
        id: trip.id, status: "PENDING", isVerified: true,
        verifiedAt: trip.verifiedAt, driverId: null, cancelledAt: null,
        pickupTime: { gt: new Date() },
        audienceRegions: { equals: trip.audienceRegions },
        audienceRules: { equals: trip.audienceRules },
        carType: trip.carType, fuelPreference: trip.fuelPreference,
        NOT: [{ audienceDriverIds: { has: profile.userId } }, { hiddenDriverIds: { has: profile.userId } }],
      },
      data: { audienceDriverIds: { push: profile.userId } },
    });
    if (!result.count) continue;
    const notificationTrip = await tx.trip.findUniqueOrThrow({
      where: { id: trip.id },
      select: {
        id: true, verifiedAt: true, pickupAddress: true, dropoffAddress: true,
        totalPrice: true, fareEstimate: true, carType: true, direction: true, pickupTime: true,
      },
    });
    await tx.notificationJob.create({
      data: {
        id: randomUUID(),
        kind: "sendNewTripToDrivers",
        payload: [JSON.parse(JSON.stringify(notificationTrip)), [profile.userId]],
        expiresAt: new Date(Math.min(notificationTrip.pickupTime.getTime(), now.getTime() + 86400000)),
      },
    });
    added++;
  }
  return added;
}
