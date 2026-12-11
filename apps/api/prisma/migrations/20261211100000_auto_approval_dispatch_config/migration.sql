ALTER TABLE "TripConfig" ADD COLUMN "autoApprovalDispatchConfig" JSONB;
-- Preserve the existing on/off switches; apply the dispatch preset selected by Admin.
UPDATE "TripConfig" SET "autoApprovalDispatchConfig" = '{"mode":"ALL","expandAfterMinutes":10,"regions":["NORTH","CENTRAL","SOUTH"],"seatMode":"MINIMUM","filterFuel":true,"fallbackAll":true,"includeUnconfirmed":true}'::jsonb, "updatedAt"=now();
