import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import argon2 from "argon2";
import { recordAccountReturn } from "./accountExitRequest.js";
import { prisma } from "../utils/db.js";

const hashToken = (value) => createHash("sha256").update(value).digest("hex");
const ACCESS_TTL_SEC = 30 * 60;
const REFRESH_IDLE_MS = 365 * 24 * 60 * 60 * 1000;
const RECOVERY_TTL_MS = 30 * 60 * 1000;
const MAX_PASSWORD_BYTES = 256;
const denied = (code = "AUTH_INVALID", status = 401) => Object.assign(new Error(code), { code, status });
const commonPasswords = new Set(["passwordpassword", "123456789012345", "qwertyuiopasdfg", "letmeinletmein", "iloveyouiloveyou"]);

export function normalizeDriverPhone(input) {
  const raw = String(input || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `+84${digits.slice(1)}`;
  if (/^84\d{9}$/.test(digits)) return `+${digits}`;
  if (/^\+84\d{9}$/.test(raw)) return raw;
  return "";
}
export function validateDriverPassword(input) {
  if (typeof input !== "string") throw denied("PASSWORD_INVALID", 400);
  const length = Array.from(input).length;
  if (length < 6 || Buffer.byteLength(input, "utf8") > MAX_PASSWORD_BYTES || commonPasswords.has(input.toLowerCase())) {
    throw denied("PASSWORD_POLICY", 400);
  }
  return input;
}
export async function hashDriverPassword(value) {
  return argon2.hash(validateDriverPassword(value), {
    type: argon2.argon2id,
    memoryCost: 19 * 1024,
    timeCost: 2,
    parallelism: 1,
  });
}
async function verifyPassword(encoded, candidate) {
  try { return await argon2.verify(encoded, candidate); } catch { return false; }
}
function jwtSecret() {
  if (!process.env.JWT_SECRET) throw new Error("Missing JWT_SECRET");
  return process.env.JWT_SECRET;
}
function signAccess(userId, sessionId, issuedAt) {
  return jwt.sign({
    uid: userId, id: userId, role: "DRIVER", appRole: "DRIVER",
    sid: sessionId, driverSid: sessionId, tokenType: "driver-access", ...(issuedAt === undefined ? {} : {iat: issuedAt}),
  }, jwtSecret(), { algorithm: "HS256", expiresIn: ACCESS_TTL_SEC, issuer: "goviet247", audience: "goviet247-driver" });
}
function signRefresh(sessionId, generation, retryKey, issuedAt) {
  return jwt.sign({ sessionId, generation, tokenType: "driver-refresh", jti: retryKey || randomUUID(), ...(issuedAt === undefined ? {} : {iat: issuedAt}) }, jwtSecret(), {
    algorithm: "HS256", expiresIn: 365 * 24 * 60 * 60, issuer: "goviet247", audience: "goviet247-driver-refresh",
  });
}
export async function createDriverSession(userId, req, db = prisma) {
  const id = randomUUID();
  const accessToken = signAccess(userId, id);
  const refreshToken = signRefresh(id, 0);
  const now = new Date();
  await db.driverSession.create({ data: {
    id, userId, accessTokenHash: hashToken(accessToken), refreshTokenHash: hashToken(refreshToken), refreshGeneration: 0,
    createdAt: now, lastUsedAt: now, expiresAt: new Date(now.getTime() + REFRESH_IDLE_MS),
    deviceInfo: String(req?.headers?.["user-agent"] || "").slice(0, 500) || null,
  }});
  return { access_token: accessToken, refresh_token: refreshToken, expires_in: ACCESS_TTL_SEC };
}
export async function rotateDriverSessionTokens(sessionId, userId, db = prisma) {
  const current = await db.driverSession.findUnique({ where: { id: sessionId } });
  if (!current || current.userId !== userId || current.revokedAt || current.expiresAt <= new Date()) throw denied();
  const nextRefresh = signRefresh(current.id, current.refreshGeneration + 1);
  const accessToken = signAccess(userId, current.id);
  const now = new Date();
  await db.driverSession.update({ where: { id: current.id }, data: {
    refreshGeneration: { increment: 1 }, refreshTokenHash: hashToken(nextRefresh),
    accessTokenHash: hashToken(accessToken), lastUsedAt: now, expiresAt: new Date(now.getTime() + REFRESH_IDLE_MS),
  }});
  return { access_token: accessToken, refresh_token: nextRefresh, expires_in: ACCESS_TTL_SEC };
}
export async function verifyDriverAccess(token, db = prisma) {
  let claims;
  try { claims = jwt.verify(token, jwtSecret(), { algorithms: ["HS256"], issuer: "goviet247", audience: "goviet247-driver" }); }
  catch { throw denied(); }
  if (claims?.tokenType !== "driver-access" || claims?.role !== "DRIVER" || !claims?.driverSid || !claims?.uid) throw denied();
  const session = await db.driverSession.findUnique({ where: { id: claims.driverSid } });
  if (!session || session.userId !== claims.uid || session.revokedAt || session.expiresAt <= new Date() ||
      !timingSafeEqual(Buffer.from(session.accessTokenHash), Buffer.from(hashToken(token)))) throw denied();
  return claims;
}
export async function refreshDriverSession(rawToken, db = prisma, previousAccess = "") {
  if (typeof rawToken !== "string" || rawToken.length < 80 || rawToken.length > 2048) throw denied();
  let claims;
  try { claims = jwt.verify(rawToken, jwtSecret(), { algorithms: ["HS256"], issuer: "goviet247", audience: "goviet247-driver-refresh" }); }
  catch { throw denied(); }
  if (claims?.tokenType !== "driver-refresh" || typeof claims.sessionId !== "string" || !Number.isInteger(claims.generation)) throw denied();
  // A retry must present the same previous access token and refresh token.
  // Derive the next refresh identity without storing plaintext credentials.
  let retryIdentity = null;
  if (typeof previousAccess === "string" && previousAccess.length <= 2048 && previousAccess) {
    try {
      const prior = jwt.verify(previousAccess, jwtSecret(), { algorithms:["HS256"], issuer:"goviet247", audience:"goviet247-driver", ignoreExpiration:true });
      if (prior.driverSid === claims.sessionId && prior.tokenType === "driver-access") retryIdentity = createHmac("sha256", jwtSecret()).update(rawToken).update("\0").update(previousAccess).digest("hex");
    } catch {}
  }
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRawUnsafe('SELECT "id" FROM "DriverSession" WHERE "id" = $1 FOR UPDATE', claims.sessionId);
    const current = await tx.driverSession.findUnique({ where: { id: claims.sessionId } });
    if (!current || current.revokedAt || current.expiresAt <= new Date()) return { error: true };
    if (claims.generation < current.refreshGeneration) {
      if (retryIdentity && claims.generation + 1 === current.refreshGeneration && Date.now() - current.lastUsedAt.getTime() <= 120000) {
        const issuedAt = Math.floor(current.lastUsedAt.getTime()/1000);
        const retry = signRefresh(current.id, current.refreshGeneration, retryIdentity, issuedAt);
        const access = signAccess(current.userId, current.id, issuedAt);
        if (current.refreshTokenHash === hashToken(retry) && current.accessTokenHash === hashToken(access)) {
          return { access_token:access, refresh_token:retry, expires_in:ACCESS_TTL_SEC };
        }
      }
      await tx.driverSession.update({ where: { id: current.id }, data: { revokedAt: new Date() } });
      return { reused: true };
    }
    if (claims.generation !== current.refreshGeneration || current.refreshTokenHash !== hashToken(rawToken)) return { error: true };
    const now = new Date();
    const issuedAt = Math.floor(now.getTime()/1000);
    const boundIdentity = retryIdentity && current.accessTokenHash === hashToken(previousAccess) ? retryIdentity : null;
    const nextRefresh = signRefresh(current.id, current.refreshGeneration + 1, boundIdentity, issuedAt);
    const accessToken = signAccess(current.userId, current.id, issuedAt);
    await tx.driverSession.update({ where: { id: current.id }, data: {
      refreshGeneration: { increment: 1 },
      refreshTokenHash: hashToken(nextRefresh),
      accessTokenHash: hashToken(accessToken),
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + REFRESH_IDLE_MS),
    }});
    return { access_token: accessToken, refresh_token: nextRefresh, expires_in: ACCESS_TTL_SEC };
  });
  if (result.reused || result.error) throw denied();
  return result;
}
export async function revokeDriverSession(id) {
  if (!id) return;
  await prisma.driverSession.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
}
export async function revokeAllDriverSessions(userId, exceptId = null) {
  await prisma.driverSession.updateMany({
    where: { userId, revokedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
    data: { revokedAt: new Date() },
  });
}
export async function loginDriver(phoneInput, password, req) {
  const phone = normalizeDriverPhone(phoneInput);
  if (!phone || typeof password !== "string" || password.length > MAX_PASSWORD_BYTES) throw denied();
  const record = await prisma.phone.findUnique({ where: { e164: phone }, include: {
    user: { include: { roles: true, driverProfile: true, driverCredential: true } },
  }});
  const user = record?.user;
  const credential = user?.driverCredential;
  if (!user || !record.isVerified || !credential || !(user.driverProfile || user.roles.some((x) => x.role === "DRIVER"))) throw denied();
  const result = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "userId" FROM "DriverCredential" WHERE "userId" = ${user.id} FOR UPDATE`;
    const current = await tx.driverCredential.findUnique({ where: { userId: user.id } });
    if (!current) return { error: "AUTH_INVALID", status: 401 };
    if (current.lockedUntil && current.lockedUntil > new Date()) return { error: "LOGIN_THROTTLED", status: 429 };
    if (!await verifyPassword(current.passwordHash, password)) {
      const attempts = current.lockedUntil ? 1 : current.failedAttempts + 1;
      await tx.driverCredential.update({ where: { userId: user.id }, data: {
        failedAttempts: attempts, lockedUntil: attempts >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null,
      }});
      return { error: attempts >= 5 ? "LOGIN_THROTTLED" : "AUTH_INVALID", status: attempts >= 5 ? 429 : 401 };
    }
    if (["SUSPENDED", "REJECTED"].includes(user.driverProfile?.status)) return { error: "DRIVER_UNAVAILABLE", status: 403 };
    await tx.driverCredential.update({ where: { userId: user.id }, data: { failedAttempts: 0, lockedUntil: null } });
    await recordAccountReturn(tx, user.id, "DRIVER");
    return createDriverSession(user.id, req, tx);
  });
  if (result.error) throw denied(result.error, result.status);
  return { ...result, user: { id: user.id, displayName: user.driverProfile?.fullName || user.displayName || phone, phone, role: "DRIVER", hasDriverProfile: Boolean(user.driverProfile), createdAt: user.createdAt } };
}

export async function changeDriverPassword(userId, currentPassword, newPassword, sessionId, req) {
  const credential = await prisma.driverCredential.findUnique({ where: { userId } });
  if (!credential || !await verifyPassword(credential.passwordHash, String(currentPassword || ""))) throw denied("AUTH_INVALID", 401);
  const passwordHash = await hashDriverPassword(newPassword);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.driverCredential.updateMany({ where: { userId, passwordHash: credential.passwordHash }, data: { passwordHash, passwordChangedAt: new Date(), failedAttempts: 0, lockedUntil: null } });
    if (!updated.count) throw denied("AUTH_INVALID", 409);
    await tx.driverSession.updateMany({ where: { userId, revokedAt: null, ...(sessionId ? { id: { not: sessionId } } : {}) }, data: { revokedAt: new Date() } });
    await tx.driverRecoveryCode.updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: new Date() } });
    await tx.driverAuthAuditLog.create({ data: { userId, actorId: userId, actorRole: "DRIVER", action: "PASSWORD_CHANGE" } });
    return sessionId ? rotateDriverSessionTokens(sessionId, userId, tx) : createDriverSession(userId, req, tx);
  });
}

export async function resetDriverPasswordWithCode(phoneInput, codeInput, newPassword, req) {
  const phone = normalizeDriverPhone(phoneInput);
  const code = String(codeInput || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  if (!phone || code.length < 16 || code.length > 64) throw denied("RECOVERY_INVALID", 400);
  const phoneRecord = await prisma.phone.findUnique({ where: { e164: phone }, include: { user: { include: { driverCredential: true, driverProfile: true, roles: true } } } });
  const user = phoneRecord?.user;
  if (!phoneRecord?.isVerified || !user?.driverCredential || !(user.driverProfile || user.roles.some((r) => r.role === "DRIVER"))) throw denied("RECOVERY_INVALID", 400);
  if (["SUSPENDED", "REJECTED"].includes(user.driverProfile?.status)) throw denied("DRIVER_UNAVAILABLE", 403);
  const recovery = await prisma.driverRecoveryCode.findFirst({ where: { userId: user.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, orderBy: { createdAt: "desc" } });
  if (!recovery) throw denied("RECOVERY_INVALID", 400);
  const incomingHash = hashToken(code);
  const codeIsValid = await prisma.$transaction(async (tx) => {
    await tx.$queryRawUnsafe('SELECT "id" FROM "DriverRecoveryCode" WHERE "id" = $1 FOR UPDATE', recovery.id);
    const current = await tx.driverRecoveryCode.findUnique({ where: { id: recovery.id } });
    if (!current || current.consumedAt || current.expiresAt <= new Date() || current.attempts >= 5) return false;
    const matches = timingSafeEqual(Buffer.from(incomingHash), Buffer.from(current.codeHash));
    if (!matches) await tx.driverRecoveryCode.update({ where: { id: current.id }, data: { attempts: { increment: 1 } } });
    return matches;
  });
  if (!codeIsValid) throw denied("RECOVERY_INVALID", 400);
  const passwordHash = await hashDriverPassword(newPassword);
  const tokens = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "DriverCredential" WHERE "userId" = ${user.id} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "DriverRecoveryCode" WHERE "id" = ${recovery.id} FOR UPDATE`;
    const current = await tx.driverRecoveryCode.findUnique({ where: { id: recovery.id } });
    if (!current || current.consumedAt || current.expiresAt <= new Date() || current.attempts >= 5 || current.codeHash !== incomingHash) throw denied("RECOVERY_INVALID", 400);
    await tx.driverRecoveryCode.update({ where: { id: recovery.id }, data: { consumedAt: new Date() } });
    await tx.driverCredential.update({ where: { userId: user.id }, data: { passwordHash, passwordChangedAt: new Date(), failedAttempts: 0, lockedUntil: null } });
    await tx.driverRecoveryCode.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
    await tx.driverSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.driverAuthAuditLog.create({ data: { userId: user.id, actorId: user.id, actorRole: "DRIVER", action: "PASSWORD_RECOVERY" } });
    await recordAccountReturn(tx, user.id, "DRIVER");
    return createDriverSession(user.id, req, tx);
  });
  return { ...tokens, user: { id: user.id, displayName: user.driverProfile?.fullName || user.displayName || phone, phone, role: "DRIVER", hasDriverProfile: Boolean(user.driverProfile) } };
}
export { hashToken as hashDriverToken, RECOVERY_TTL_MS };
