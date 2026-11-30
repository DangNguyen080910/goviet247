CREATE TABLE "DriverCredential" (
  "userId" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "passwordChangedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "DriverCredential_pkey" PRIMARY KEY ("userId")
);
CREATE TABLE "DriverSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "accessTokenHash" TEXT NOT NULL,
  "refreshTokenHash" TEXT NOT NULL,
  "refreshGeneration" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "revokedAt" TIMESTAMPTZ(6),
  "deviceInfo" TEXT,
  CONSTRAINT "DriverSession_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DriverRecoveryCode" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "issuedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "consumedAt" TIMESTAMPTZ(6),
  CONSTRAINT "DriverRecoveryCode_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DriverAuthAuditLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "actorId" TEXT,
  "actorRole" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "detail" JSONB,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DriverAuthAuditLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DriverSession_refreshTokenHash_key" ON "DriverSession"("refreshTokenHash");
CREATE UNIQUE INDEX "DriverRecoveryCode_codeHash_key" ON "DriverRecoveryCode"("codeHash");
CREATE INDEX "DriverSession_userId_revokedAt_idx" ON "DriverSession"("userId","revokedAt");
CREATE INDEX "DriverSession_expiresAt_idx" ON "DriverSession"("expiresAt");
CREATE INDEX "DriverRecoveryCode_userId_expiresAt_consumedAt_idx" ON "DriverRecoveryCode"("userId","expiresAt","consumedAt");
CREATE INDEX "DriverAuthAuditLog_userId_createdAt_idx" ON "DriverAuthAuditLog"("userId","createdAt");
ALTER TABLE "DriverCredential" ADD CONSTRAINT "DriverCredential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DriverSession" ADD CONSTRAINT "DriverSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DriverRecoveryCode" ADD CONSTRAINT "DriverRecoveryCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DriverAuthAuditLog" ADD CONSTRAINT "DriverAuthAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
