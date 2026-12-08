-- Indexes for Admin historical trip pages; no data changes.
CREATE INDEX IF NOT EXISTS "idx_trip_status_updated_id" ON "Trip"("status", "updatedAt", "id");
CREATE INDEX IF NOT EXISTS "idx_trip_status_verified_cancelled_id" ON "Trip"("status", "isVerified", "cancelledAt", "id");
