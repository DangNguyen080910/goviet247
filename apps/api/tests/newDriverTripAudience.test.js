import test from "node:test";
import assert from "node:assert/strict";
import { addApprovedDriverToPendingTrips, matchesNewDriverTrip } from "../src/services/newDriverTripAudience.js";

const driver = {
  status: "VERIFIED", userId: "driver-new", vehicleType: "CAR_7",
  vehicleFuelType: "GASOLINE", operatingProvinceCode: "79",
  operatingProvinceConfirmedAt: new Date(),
};
const trip = {
  id: "trip", verifiedAt: new Date(), carType: "CAR_5", fuelPreference: "GASOLINE",
  audienceRegions: ["SOUTH"], audienceRules: { kind: "MANUAL_FILTER", carType: "CAR_7" },
};

test("new drivers match the stored manual filters and customer vehicle requirements", () => {
  assert.equal(matchesNewDriverTrip(trip, driver), true);
  assert.equal(matchesNewDriverTrip(trip, { ...driver, operatingProvinceCode: "01" }), false);
  assert.equal(matchesNewDriverTrip(trip, { ...driver, operatingProvinceConfirmedAt: null }), false);
  assert.equal(matchesNewDriverTrip(trip, { ...driver, vehicleFuelType: "ELECTRIC" }), false);
  assert.equal(matchesNewDriverTrip(trip, { ...driver, vehicleType: "CAR_5" }), false);
  assert.equal(matchesNewDriverTrip(trip, { ...driver, status: "PENDING" }), false);
  assert.equal(matchesNewDriverTrip({ ...trip, audienceRules: null }, driver), false);
});

test("auto approvals use their original seating policy and current dispatch regions", () => {
  const autoTrip = { ...trip, audienceRules: { kind: "AUTO", seatMode: "MINIMUM" } };
  assert.equal(matchesNewDriverTrip(autoTrip, driver), true);
  assert.equal(matchesNewDriverTrip({ ...autoTrip, audienceRegions: ["NORTH"] }, driver), false);
  assert.equal(matchesNewDriverTrip({ ...autoTrip, audienceRules: { kind: "AUTO", seatMode: "EXACT" } }, driver), false);
});

test("a concurrent claim or prior addition suppresses the push; successful addition targets one driver", async () => {
  const jobs = [];
  let available = true;
  const tx = {
    $queryRaw: async () => [trip],
    trip: {
      updateMany: async ({ where, data }) => {
        assert.equal(where.driverId, null);
        assert.equal(where.status, "PENDING");
        assert.equal(where.NOT[0].audienceDriverIds.has, driver.userId);
        assert.equal(where.NOT[1].hiddenDriverIds.has, driver.userId);
        assert.equal(data.audienceDriverIds.push, driver.userId);
        const count = Number(available);
        available = false;
        return { count };
      },
      findUniqueOrThrow: async () => ({ ...trip, totalPrice: 500000, pickupTime: new Date(Date.now() + 3600000) }),
    },
    notificationJob: { create: async ({ data }) => jobs.push(data) },
  };
  assert.equal(await addApprovedDriverToPendingTrips(tx, driver, new Date()), 1);
  assert.equal(await addApprovedDriverToPendingTrips(tx, driver, new Date()), 0);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].payload[0].totalPrice, 500000);
  assert.deepEqual(jobs[0].payload[1], [driver.userId]);
});

test("new driver approval uses the persisted operational scheme, legacy approvals remain geographic", () => {
  const linked = { ...driver, operatingProvinceCode:"68" };
  const legacy = { ...trip, audienceRegions:["CENTRAL"], audienceRules:{kind:"AUTO",seatMode:"MINIMUM"} };
  assert.equal(matchesNewDriverTrip(legacy, linked), true);
  const operational = {...legacy,audienceRules:{...legacy.audienceRules,regionScheme:"OPERATIONAL_V1"}};
  assert.equal(matchesNewDriverTrip(operational, linked), false);
  assert.equal(matchesNewDriverTrip({...operational,audienceRegions:["SOUTH_LINK","SOUTH"]}, linked), true);
  assert.equal(matchesNewDriverTrip({...operational,audienceRegions:["SOUTH_LINK","SOUTH"]}, {...linked,operatingProvinceCode:"46"}), false);
});
