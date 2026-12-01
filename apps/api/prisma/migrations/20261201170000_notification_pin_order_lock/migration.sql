ALTER TABLE "SystemNotification"
  ADD COLUMN "isPinRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "pinOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "SystemNotification_isPinnedByDefault_pinOrder_createdAt_idx"
  ON "SystemNotification"("isPinnedByDefault", "pinOrder", "createdAt");
