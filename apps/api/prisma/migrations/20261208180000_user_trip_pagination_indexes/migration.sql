CREATE INDEX IF NOT EXISTS "idx_trip_driver_status_updated_id" ON "Trip" ("driverId","status","updatedAt","id");
CREATE INDEX IF NOT EXISTS "idx_trip_rider_created_id" ON "Trip" ("riderId","createdAt","id");
CREATE INDEX IF NOT EXISTS "idx_trip_phone_created_id" ON "Trip" ("riderPhone","createdAt","id");
CREATE INDEX IF NOT EXISTS "idx_driver_penalty_history" ON "DriverTripPenaltyLog" ("driverId","createdAt","id");
CREATE INDEX IF NOT EXISTS "idx_driver_wallet_history" ON "DriverWalletTransaction" ("driverProfileId","createdAt","id");
CREATE INDEX IF NOT EXISTS "idx_driver_withdraw_history" ON "DriverWithdrawRequest" ("driverProfileId","createdAt","id");
