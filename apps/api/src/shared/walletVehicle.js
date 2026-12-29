// Format the current registered vehicle, not a historical transaction snapshot.
export function walletVehicleLabel(item) {
  const vehicle = item?.driverProfile || item || {};
  const type = { CAR_5: "5 chỗ", CAR_7: "7 chỗ", CAR_16: "16 chỗ" }[vehicle.vehicleType] || vehicle.vehicleType;
  const fuel = { ELECTRIC: "Xe điện", GASOLINE: "Xe xăng" }[vehicle.vehicleFuelType];
  const model = [vehicle.vehicleBrand, vehicle.vehicleModel].filter(Boolean).join(" ");
  return [type, model, fuel, vehicle.vehicleColor, vehicle.plateNumber || vehicle.licensePlate].filter(Boolean).join(" · ") || "Chưa cập nhật xe";
}
