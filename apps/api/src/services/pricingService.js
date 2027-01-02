import { buildRegionalSurcharge, regionalPricingSignature } from "./regionalPricing.js";
import { buildDestinationSnapshot, destinationSignature } from "./destinationService.js";
import { CAR_TYPE_UNAVAILABLE_MESSAGE } from "./carAvailability.js";
// Path: goviet247/apps/api/src/services/pricingService.js
import pkg from "@prisma/client";
import { parseTripTime } from "../utils/tripTime.js";
import { calculateHolidaySurcharge, roundTripHoliday, getHolidayPeriods } from "./holidaySurcharge.js";
import { calculateWaitingTime, DEFAULT_WAITING_RULES, calculateTieredWaitingCost, validateOvernightWaitingPrice } from "./waitingPricing.js";
import { calculateCharterWaitingCredit } from "./charterWaitingCredit.js";
const { PrismaClient } = pkg;

const prisma = new PrismaClient();

function roundTo10k(vnd) {
  return Math.round(vnd / 10000) * 10000;
}

function normalizeKmTiers(rawKmTiers) {
  if (!Array.isArray(rawKmTiers)) return [];

  return rawKmTiers
    .map((item) => {
      const from = Number(item?.from);
      const to = item?.to == null || item?.to === "" ? null : Number(item?.to);
      const tierPricePerKm = Number(item?.pricePerKm);

      if (!Number.isFinite(from) || from < 0) return null;
      if (to !== null && (!Number.isFinite(to) || to <= from)) return null;
      if (!Number.isFinite(tierPricePerKm) || tierPricePerKm < 0) return null;

      return {
        from,
        to,
        pricePerKm: tierPricePerKm,
        pricePerWaitHour: item?.pricePerWaitHour ?? null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.from - b.from);
}

function calculateTieredDistanceCost(distanceKm, rawKmTiers) {
  const km = Number(distanceKm);
  if (!Number.isFinite(km) || km <= 0) {
    return {
      distanceCost: 0,
      appliedKmTiers: [],
      usedTierPricing: false,
    };
  }

  const kmTiers = normalizeKmTiers(rawKmTiers);
  if (!kmTiers.length) {
    return {
      distanceCost: 0,
      appliedKmTiers: [],
      usedTierPricing: false,
    };
  }

  let totalCost = 0;
  const appliedKmTiers = [];

  for (const tier of kmTiers) {
    const tierStart = tier.from;
    const tierEnd = tier.to == null ? Infinity : tier.to;

    if (km <= tierStart) {
      continue;
    }

    const usedKm = Math.max(0, Math.min(km, tierEnd) - tierStart);
    if (usedKm <= 0) {
      continue;
    }

    const tierCost = Math.round(usedKm * tier.pricePerKm);
    totalCost += tierCost;

    appliedKmTiers.push({
      from: tier.from,
      to: tier.to,
      pricePerKm: tier.pricePerKm,
      usedKm,
      tierCost,
    });
  }

  return {
    distanceCost: totalCost,
    appliedKmTiers,
    usedTierPricing: appliedKmTiers.length > 0,
  };
}

/**
 * Quote giá theo PricingConfig (DB là nguồn sự thật)
 * - ONE_WAY: base + km*perKm + overnight theo số ngưỡng km/giờ lái hoàn thành lớn hơn
 * - ROUND_TRIP: mileage, qualifying nights and optional charter for the whole trip.
 */
export async function quotePrice(input, db = prisma) {
  const {
    carType,
    direction,
    pickupTime,
    returnTime,
    distanceKm,
    driveMinutes,
    outboundDriveMinutes,
    fuelPreference = "ANY",
  } = input;

  const config = await db.pricingConfig.findFirst({
    where: { carType, isActive: true },
  });

  if (!config) {
    return {
      ok: false,
      message: CAR_TYPE_UNAVAILABLE_MESSAGE,
      status: 409,
    };
  }

  const pickup = parseTripTime(pickupTime);
  if (!pickup || Number.isNaN(pickup.getTime())) {
    return { ok: false, message: "pickupTime không hợp lệ." };
  }

  const km = Number(distanceKm);
  if (!Number.isFinite(km) || km < 0) {
    return { ok: false, message: "distanceKm không hợp lệ." };
  }

  const baseFare = Number(config.baseFare);
  const pricePerKm = Number(config.pricePerKm);
  const legacyPricing = input.destinationServiceMode === undefined;
  let pricePerHour = legacyPricing ? Number(config.pricePerHour) : 0;
  const minFare = Number(config.minFare);
  const overnightFee = Number(config.overnightFee);
  const gasolineSurchargePercent = Number(
    config.gasolineSurchargePercent || 0,
  );
  const triggerKm = Number(config.overnightTriggerKm);
  const triggerHours = Number(config.overnightTriggerHours);

  const { distanceCost, appliedKmTiers, usedTierPricing } =
    calculateTieredDistanceCost(km, config.kmTiers);

  const finalDistanceCost = usedTierPricing
    ? distanceCost
    : Math.round(km * pricePerKm);

  const serviceConfig = db.tripConfig ? await db.tripConfig.findFirst({ orderBy:{id:"asc"} }) : null;
  const returnStart = parseTripTime(returnTime);
  let destinationService;
  try {
    destinationService = buildDestinationSnapshot(serviceConfig?.destinationServiceConfig, {
      ...input, pickupTime: pickup, returnTime: returnStart,
    });
  }
  catch (error) { return {ok:false, message:error.message, status:error.status || 400}; }
  let overnightCount = 0;
  let overnightCost = 0;

  let totalMinutes = 0;
  let waitMinutes = 0;
  let waitCost = 0;
  let freeWaitingMinutes = 0;
  let billableWaitMinutes = 0;
  let waitingDetails = {};
  const allocation = {nightStarts:[],waitIntervals:[]};
  let charterWaitingBase = null;
  let overnightCoveredMinutes = 0;

  if (direction === "ROUND_TRIP") {
    const rt = returnStart;
    if (!rt || Number.isNaN(rt.getTime())) {
      return {
        ok: false,
        message: "returnTime không hợp lệ cho chuyến khứ hồi.",
      };
    }
    if (rt.getTime() <= pickup.getTime()) {
      return { ok: false, message: "returnTime phải lớn hơn pickupTime." };
    }

    const outboundMinutes = Number(outboundDriveMinutes);
    if (!Number.isFinite(outboundMinutes) || outboundMinutes < 0) {
      return {
        ok: false,
        message: "outboundDriveMinutes không hợp lệ cho chuyến khứ hồi.",
      };
    }

    const totalDriveMinutes = Number(driveMinutes);
    if (!Number.isFinite(totalDriveMinutes) || totalDriveMinutes < 0) {
      return {
        ok: false,
        message: "driveMinutes không hợp lệ cho chuyến khứ hồi.",
      };
    }

    const estimatedArrivalAtDestinationMs =
      pickup.getTime() + outboundMinutes * 60000;

    if (rt.getTime() < estimatedArrivalAtDestinationMs) {
      return {
        ok: false,
        message:
          "Giờ quay về không hợp lệ. Vui lòng chọn giờ quay về sau khi xe dự kiến đã tới điểm cuối.",
      };
    }

    totalMinutes = Math.round((rt.getTime() - pickup.getTime()) / 60000);
    if (legacyPricing) {
      const waitingTime = calculateWaitingTime(
        new Date(estimatedArrivalAtDestinationMs), rt, config.roundTripWaitingConfig, destinationService.sessions, allocation,
      );
      const useStandardCharterBase = ["CAR_5", "CAR_7", "CAR_16"].includes(carType) && destinationService.sessions.length > 0;
      const pricingWaitingTime = useStandardCharterBase
        ? calculateWaitingTime(new Date(estimatedArrivalAtDestinationMs), rt, config.roundTripWaitingConfig)
        : waitingTime;
      const overnightPriceError = validateOvernightWaitingPrice(waitingTime.waitingRules, overnightFee);
      if (overnightPriceError) return { ok: false, status: 409, message: overnightPriceError };
      const overnightPricePerHour = waitingTime.waitingRules.overnightPricePerHour;
      const beforeNightHours = pricingWaitingTime.firstOvernightAt && overnightPricePerHour != null
        ? calculateWaitingTime(new Date(estimatedArrivalAtDestinationMs),
            new Date(new Date(pricingWaitingTime.firstOvernightAt).getTime() - 1),
            config.roundTripWaitingConfig, useStandardCharterBase ? [] : destinationService.sessions).billableWaitHours
        : 0;
      const waitingPrice = calculateTieredWaitingCost(
        km, pricingWaitingTime.billableWaitHours, normalizeKmTiers(config.kmTiers), pricePerHour,
        distance => {
          const result = calculateTieredDistanceCost(distance, config.kmTiers);
          return result.usedTierPricing ? result.distanceCost : Math.round(distance * pricePerKm);
        },
        { count: waitingTime.overnightCount, pricePerHour: overnightPricePerHour, fee: overnightFee, beforeNightHours },
      );
      ({ waitMinutes, freeWaitingMinutes, billableWaitMinutes, overnightCount } = waitingTime);
      ({ waitCost, pricePerHour } = waitingPrice);
      overnightCost = overnightCount * overnightFee;
      waitingDetails = { ...waitingTime, ...waitingPrice };
      if (useStandardCharterBase) {
        charterWaitingBase = {
          hourlyWaitCost: waitingPrice.hourlyWaitCost,
          waitCost: waitingPrice.waitCost,
          sessions: destinationService.sessions.map(session => ({ date: session.date, fee: session.fee,
            coveredMinutes: calculateWaitingTime(new Date(estimatedArrivalAtDestinationMs), rt,
              config.roundTripWaitingConfig, [session]).serviceCoveredMinutes })),
        };
      }
      overnightCoveredMinutes = waitingTime.overnightCoveredMinutes;
    } else {
      const overnight = calculateWaitingTime(new Date(estimatedArrivalAtDestinationMs), rt, {
        ...(config.roundTripWaitingConfig || DEFAULT_WAITING_RULES),
        freeWaitingMinutes: 0,
        overnightPricePerHour: null,
      }, [], allocation);
      ({ waitMinutes, overnightCount, overnightCoveredMinutes } = overnight);
      overnightCost = overnightCount * overnightFee;
    }
  } else if (direction === "ONE_WAY") {
    const dm = driveMinutes == null ? 0 : Number(driveMinutes);
    const validDriveMinutes = Number.isFinite(dm) && dm >= 0 ? dm : 0;

    // Count completed thresholds; choose the greater count, never add them.
    // Preserve existing zero-threshold behavior (one fixed overnight), rather
    // than divide by zero or silently change existing configurations.
    const countThresholds = (value, threshold) =>
      threshold === 0 ? 1 : Number.isFinite(threshold) && threshold > 0
        ? Math.floor(value / threshold) : 0;
    const nightsByDistance = countThresholds(km, triggerKm);
    const nightsByDuration = countThresholds(validDriveMinutes, triggerHours * 60);

    overnightCount = Math.max(nightsByDistance, nightsByDuration);
    overnightCost = overnightCount * overnightFee;
  } else {
    return { ok: false, message: "direction không hợp lệ." };
  }

  let rawTotal = baseFare + finalDistanceCost + waitCost + (direction === "ONE_WAY" || legacyPricing ? overnightCost : 0);

  let minApplied = false;
  if (rawTotal < minFare) {
    rawTotal = minFare;
    minApplied = true;
  }

  if (direction === "ROUND_TRIP" && !legacyPricing) rawTotal += overnightCost;
  let priceBeforeFuelSurcharge = rawTotal;
  let regionalSurcharge;
  try { regionalSurcharge = await buildRegionalSurcharge(input, serviceConfig?.regionalPricingConfig, priceBeforeFuelSurcharge); }
  catch (error) { return { ok: false, status: error.status || 400, message: error.message }; }
  const fuelSurchargePercent =
    fuelPreference === "GASOLINE" ? gasolineSurchargePercent : 0;
  if (charterWaitingBase) {
    // Upper bound for the legacy waiting credit only, never a rate on the entire trip.
    const maxRate=getHolidayPeriods(config).reduce((rate,p)=>p?.enabled &&
      Date.parse(p.holidayStartDate+"T00:00:00+07:00")<=returnStart.getTime() &&
      Date.parse(p.holidayEndDate+"T23:59:59.999+07:00")>=pickup.getTime()
        ? Math.max(rate,Number(p.holidaySurchargePercent)||0) : rate,0);
    const credit = calculateCharterWaitingCredit(charterWaitingBase.hourlyWaitCost, pricePerHour,
      charterWaitingBase.sessions, [fuelSurchargePercent, maxRate, regionalSurcharge.percent]);
    waitCost = charterWaitingBase.waitCost - credit.credit;
    waitingDetails = { ...waitingDetails, waitCost,
      hourlyWaitCost: charterWaitingBase.hourlyWaitCost - credit.credit,
      standardHourlyWaitCost: charterWaitingBase.hourlyWaitCost,
      standardWaitCost: charterWaitingBase.waitCost,
      charterWaitingCredit: credit.credit, charterWaitingCredits: credit.days,
      charterPricingVersion: 1 };
    const discountedFare = baseFare + finalDistanceCost + waitCost + overnightCost;
    minApplied = discountedFare < minFare;
    priceBeforeFuelSurcharge = Math.max(minFare, discountedFare);
    regionalSurcharge = { ...regionalSurcharge, baseAmount: priceBeforeFuelSurcharge,
      amount: Math.round(priceBeforeFuelSurcharge * regionalSurcharge.percent / 100) };
  }
  const fuelSurchargeAmount = Math.round(priceBeforeFuelSurcharge * (fuelSurchargePercent / 100));
  const holidaySurcharge = direction === "ROUND_TRIP"
    ? roundTripHoliday(config,{pickup,returnStart,fare:priceBeforeFuelSurcharge,service:destinationService,
        overnightFee,waitCost,...allocation})
    : calculateHolidaySurcharge(config,pickup,priceBeforeFuelSurcharge);
  const holidaySurchargePercent = holidaySurcharge?.percent || 0;
  const holidaySurchargeAmount = holidaySurcharge?.amount || 0;
  rawTotal = priceBeforeFuelSurcharge + fuelSurchargeAmount + holidaySurchargeAmount + regionalSurcharge.amount;

  // Round once after all charges, including prorated charter service fees.
  rawTotal += destinationService.fee;
  const roundedTotal = roundTo10k(rawTotal);
  if (!Number.isSafeInteger(roundedTotal) || roundedTotal > 2147483647) return {ok:false,status:400,message:"Giá chuyến vượt giới hạn cho phép. Vui lòng liên hệ GoViet247."};

  // Display-only snapshot: retain the quoted amounts; never reprice old trips.
  destinationService.tourDisplay = {
    waitCost, overnightCost, overnightCount,
    ...(legacyPricing && direction === "ROUND_TRIP" ? {
      waitingPricingMode: waitingDetails.waitingPricingMode,
      pricePerHour, hourlyWaitCost: waitingDetails.hourlyWaitCost,
      waitingTierAdjustment: waitingDetails.waitingTierAdjustment,
      nightTransitionAdjustment: waitingDetails.nightTransitionAdjustment,
      ...(charterWaitingBase ? {
        charterPricingVersion: waitingDetails.charterPricingVersion,
        standardHourlyWaitCost: waitingDetails.standardHourlyWaitCost,
        standardWaitCost: waitingDetails.standardWaitCost,
        charterWaitingCredit: waitingDetails.charterWaitingCredit,
        charterWaitingCredits: waitingDetails.charterWaitingCredits,
      } : {}),
    } : {}),
    fuelSurchargePercent, fuelSurchargeAmount, holidaySurcharge,
    regionalSurcharge,
    charterCost: destinationService.fee,
    total: waitCost + overnightCost + destinationService.fee,
    arrival: direction === "ROUND_TRIP"
      ? new Date(pickup.getTime() + Number(outboundDriveMinutes) * 60000).toISOString() : null,
    returnTime: direction === "ROUND_TRIP" ? returnStart.toISOString() : null,
  };


  return {
    ok: true,
    message: "Tính giá thành công.",
    data: {
      destinationService,
      destinationServiceSignature: destinationSignature(destinationService),
      carType,
      fuelPreference,
      direction,
      distanceKm: km,

      totalMinutes,
      ...waitingDetails,
      waitMinutes,
      overnightCoveredMinutes,
      freeWaitingMinutes,
      billableWaitMinutes,

      overnightCount,

      baseFare,
      pricePerKm,
      pricePerHour,
      minFare,
      overnightFee,
      triggerKm,
      triggerHours,

      distanceCost: finalDistanceCost,
      appliedKmTiers,
      usedTierPricing,
      waitCost,
      overnightCost,
      priceBeforeFuelSurcharge,
      regionalSurcharge,
      regionalPricingSignature: regionalPricingSignature(regionalSurcharge),
      gasolineSurchargePercent,
      fuelSurchargePercent,
      fuelSurchargeAmount,
      holidaySurcharge,
      holidaySurchargePercent,
      holidaySurchargeAmount,
      holidaySurchargeDescription: holidaySurcharge?.description || "",

      minApplied,
      roundingApplied: roundedTotal !== rawTotal,

      rawTotal,
      finalPrice: roundedTotal,
    },
  };
}

/**
 * ✅ Wrapper tương thích cho flow cũ (tripPublicController.js)
 * Giờ calculateTripPrice sẽ dựa trên quotePrice (engine mới).
 *
 * Trả về đúng shape mà tripPublicController đang cần:
 * - totalPrice
 * - basePricePerKm
 * - holidayFactor
 * - directionFactor
 */
export async function calculateTripPrice({
  carType,
  direction,
  distanceKm,
  pickupTime,
  returnTime,
  driveMinutes,
  outboundDriveMinutes,
  returnDriveMinutes,
  fuelPreference = "ANY",
  destinationServiceDates, destinationServiceMode, destinationAnchorAddress,
  routePricingPoints, pickupAddress, additionalPickups, dropoffAddress, stops,
}) {
  const pickupIso =
    pickupTime instanceof Date ? pickupTime.toISOString() : pickupTime;

  const returnIso =
    returnTime instanceof Date ? returnTime.toISOString() : returnTime;

  const result = await quotePrice({
    destinationServiceDates, destinationServiceMode, destinationAnchorAddress,
    routePricingPoints, pickupAddress, additionalPickups, dropoffAddress, stops,
    carType,
    direction,
    pickupTime: pickupIso,
    returnTime: returnIso,
    distanceKm,
    driveMinutes,
    outboundDriveMinutes,
    returnDriveMinutes,
    fuelPreference,
  });

  if (!result.ok) {
    throw Object.assign(new Error(result.message), { status: result.status || 400 });
  }

  const d = result.data;

  return {
    regionalSurcharge: d.regionalSurcharge,
    regionalPricingSignature: d.regionalPricingSignature,
    destinationService: d.destinationService,
    destinationServiceSignature: d.destinationServiceSignature,
    distanceKm: d.distanceKm,
    basePricePerKm: d.pricePerKm,
    holidayFactor: 1 + d.holidaySurchargePercent / 100,
    holidaySurcharge: d.holidaySurcharge || undefined,
    directionFactor: 1,
    totalPrice: d.finalPrice,
  };
}
