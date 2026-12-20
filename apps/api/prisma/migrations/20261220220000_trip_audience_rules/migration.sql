ALTER TABLE "Trip" ADD COLUMN "audienceRules" JSONB;

CREATE INDEX "Trip_pending_audience_rules_pickup_idx" ON "Trip" ("pickupTime", "id")
WHERE "status" = 'PENDING' AND "isVerified" AND "driverId" IS NULL
  AND "cancelledAt" IS NULL AND "audienceRules" ? 'kind';
