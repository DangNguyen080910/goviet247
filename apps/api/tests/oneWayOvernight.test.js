import test from "node:test";
import assert from "node:assert/strict";
import { quotePrice } from "../src/services/pricingService.js";
import { destinationChargeLines } from "../src/shared/destinationService.js";

const config = {
  baseFare: 50000, pricePerKm: 5000, pricePerHour: 15000, minFare: 0,
  overnightFee: 300000, overnightTriggerKm: 800, overnightTriggerHours: 12,
  gasolineSurchargePercent: 20,
};
const base = {
  carType: "CAR_5", direction: "ONE_WAY", pickupTime: "2026-12-29T08:00:00+07:00",
  distanceKm: 0, driveMinutes: 0, fuelPreference: "ANY",
};
async function quote(changes = {}, settings = {}) {
  const result = await quotePrice({ ...base, ...changes }, {
    pricingConfig: { findFirst: async () => ({ ...config, ...settings }) },
  });
  assert.equal(result.ok, true, result.message);
  return result.data;
}

const cases = [
  [0, 0, 0],
  [799.9, 719, 0],
  [800, 719, 1],
  [799.9, 720, 1],
  [800, 720, 1],
  [1599.9, 1439, 1],
  [1600, 900, 2],
  [1000, 1440, 2],
  [1600, 1440, 2],
  [1900, 2160, 3],
  [1600, undefined, 2],
  [100, NaN, 0],
  [100, -1, 0],
];
for (const [distanceKm, driveMinutes, nights] of cases) {
  test(`one way: ${distanceKm} km, ${driveMinutes} min => ${nights} nights`, async () => {
    for (const mode of [undefined, "STANDARD"]) {
      const data = await quote({ distanceKm, driveMinutes, destinationServiceMode: mode });
      assert.equal(data.overnightCount, nights);
      assert.equal(data.overnightCost, nights * config.overnightFee);
      assert.equal(data.rawTotal, config.baseFare + distanceKm * config.pricePerKm + nights * config.overnightFee);
      assert.equal(data.destinationService.tourDisplay.overnightCount, nights);
      assert.equal(data.destinationService.tourDisplay.overnightCost, data.overnightCost);
      assert.equal(data.waitCost, 0);
    }
  });
}

test("different vehicle configuration uses that vehicle's thresholds and fee", async () => {
  const data = await quote({ carType: "CAR_7", distanceKm: 1500, driveMinutes: 900 }, {
    overnightTriggerKm: 500, overnightTriggerHours: 10, overnightFee: 400000,
  });
  assert.equal(data.overnightCount, 3);
  assert.equal(data.overnightCost, 1200000);
});

test("zero threshold retains one fixed overnight as a minimum; no divide by zero", async () => {
  assert.equal((await quote({}, { overnightTriggerKm: 0 })).overnightCount, 1);
  assert.equal((await quote({ driveMinutes: 1440 }, { overnightTriggerKm: 0 })).overnightCount, 2);
  assert.equal((await quote({ distanceKm: 1600 }, { overnightTriggerHours: 0 })).overnightCount, 2);
  assert.equal((await quote({}, { overnightTriggerKm: 0, overnightTriggerHours: 0 })).overnightCount, 1);
  assert.equal((await quote({ distanceKm: 1600 }, { overnightFee: 0 })).overnightCost, 0);
});

test("one-way surcharge and quote display include the new overnight amount once", async () => {
  const data = await quote({ distanceKm: 1600, driveMinutes: 1440, fuelPreference: "GASOLINE", destinationServiceMode: "STANDARD" });
  const baseFare = 50000 + 1600 * 5000 + 600000;
  assert.equal(data.priceBeforeFuelSurcharge, baseFare);
  assert.equal(data.fuelSurchargeAmount, baseFare * 0.2);
  assert.equal(data.rawTotal, baseFare * 1.2);
  assert.deepEqual(destinationChargeLines(data.destinationService), ["Phí Ăn nghỉ tài xế · 2 đêm: 600.000đ"]);
});

test("round trip still counts only qualifying nights at destination, regardless of one-way thresholds", async () => {
  const input = {
    direction: "ROUND_TRIP", distanceKm: 1600, driveMinutes: 1440, outboundDriveMinutes: 720,
    pickupTime: "2026-12-29T08:00:00+07:00", returnTime: "2026-12-30T06:00:00+07:00",
    destinationServiceMode: "STANDARD",
  };
  const a = await quote(input, { roundTripWaitingConfig: { nightStartHour: 22, nightEndHour: 6, nightMinWaitHours: 5, freeWaitingMinutes: 0 } });
  const b = await quote(input, { overnightTriggerKm: 1, overnightTriggerHours: 1, roundTripWaitingConfig: { nightStartHour: 22, nightEndHour: 6, nightMinWaitHours: 5, freeWaitingMinutes: 0 } });
  assert.equal(a.overnightCount, 1);
  assert.equal(b.overnightCount, 1);
  assert.equal(a.finalPrice, b.finalPrice);
});
