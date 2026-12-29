import test from "node:test";
import assert from "node:assert/strict";
import { walletVehicleLabel } from "../src/shared/walletVehicle.js";

test("wallet vehicle label handles both list and nested transaction profiles", () => {
  const driver = { vehicleType: "CAR_7", vehicleBrand: "Toyota", vehicleModel: "Innova", vehicleFuelType: "GASOLINE", plateNumber: "51A-12345" };
  assert.equal(walletVehicleLabel(driver), "7 chỗ · Toyota Innova · Xe xăng · 51A-12345");
  assert.equal(walletVehicleLabel({ driverProfile: driver }), walletVehicleLabel(driver));
  assert.equal(walletVehicleLabel({ licensePlate: "51A" }), "51A");
  assert.equal(walletVehicleLabel({ driverProfile: null }), "Chưa cập nhật xe");
});
