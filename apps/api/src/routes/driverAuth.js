import { recordAccountReturn } from "../services/accountExitRequest.js";
import { Router } from "express";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../utils/db.js";
import { otpAuthIpRateLimit } from "../middleware/otpIpRateLimit.js";
import { createRequestRateLimit } from "../middleware/requestRateLimit.js";
import { requestOtp, verifyDriverSetupOtp } from "../services/otpService.js";
import { verifyToken, requireAdmin } from "../middleware/authMiddleware.js";
import { userSessions } from "../services/userSessions.js";
import {
  createDriverSession, loginDriver, normalizeDriverPhone, refreshDriverSession,
  changeDriverPassword, resetDriverPasswordWithCode, rotateDriverSessionTokens,
  hashDriverPassword, hashDriverToken, RECOVERY_TTL_MS, validateDriverPassword,
} from "../services/driverAuth.js";

const router = Router();
const otpBody = z.object({ phone: z.string().min(1).max(40) });
const passSchema = z.string().min(6).max(256);
const loginIpLimit = createRequestRateLimit({ max: 30, windowMs: 15 * 60 * 1000 });
const passwordSetupLimit = createRequestRateLimit({ max: 5, windowMs: 60 * 60 * 1000, key: (req) => `${req.user?.uid || "anonymous"}:${req.ip}` });
const changeLimit = createRequestRateLimit({ max: 5, windowMs: 30 * 60 * 1000, key: req => req.user.uid });
const recoveryIpLimit = createRequestRateLimit({ max: 20, windowMs: 15 * 60 * 1000 });
const adminRecoveryLimit = createRequestRateLimit({ max: 5, windowMs: 60 * 60 * 1000, key: (req) => `${req.admin?.id || "admin"}:${req.params.id}` });
function requireDriver(req, res, next) {
  if (req.user?.appRole !== "DRIVER" || !req.user?.uid) return res.status(403).json({success:false,message:"Phiên đăng nhập không thuộc tài khoản tài xế."});
  next();
}
function disconnectDriverSessions(req, ids) {
  const io = req.app.get("io");
  if (!io) return;
  for (const id of ids) io.in(`session:${id}`).disconnectSockets(true);
}
function fail(res, error) {
  const status = error?.status || 500;
  const code = error?.code || "INTERNAL_ERROR";
  const message = {
    AUTH_INVALID: "Số điện thoại hoặc mật khẩu chưa đúng.",
    LOGIN_THROTTLED: "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 30 phút.",
    PASSWORD_POLICY: "Mật khẩu cần ít nhất 6 ký tự, tối đa 256 byte. Hãy dùng một cụm từ dễ nhớ.",
    DRIVER_UNAVAILABLE: "Tài khoản tài xế hiện chưa thể đăng nhập. Vui lòng liên hệ hỗ trợ.",
    RECOVERY_INVALID: "Mã khôi phục không hợp lệ hoặc đã hết hạn.",
    OTP_INVALID: "Mã xác minh không hợp lệ hoặc đã hết hạn.",
  }[code] || "Không thể xử lý yêu cầu lúc này.";
  return res.status(status).json({ success: false, code, message });
}
function webOriginAllowed(req) {
  const origin = String(req.headers.origin || "");
  if (!origin) return false;
  const allowed = String(process.env.CORS_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (allowed.includes(origin)) return true;
  if (process.env.NODE_ENV !== "production") {
    try { const url = new URL(origin); return ["localhost", "127.0.0.1"].includes(url.hostname); } catch {}
  }
  return false;
}
function issueSessionResponse(req, res, data) {
  if (req.headers["x-driver-client"] !== "web") return res.json({ success: true, ...data });
  if (!webOriginAllowed(req)) return res.status(403).json({ success: false, message: "Nguồn đăng nhập không hợp lệ." });
  const secure = req.secure || String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
  const sameSite = "Strict";
  res.append("Set-Cookie", `gv247_driver_refresh=${encodeURIComponent(data.refresh_token)}; HttpOnly; SameSite=${sameSite}; Path=/api/driver-auth/refresh; Max-Age=31536000${secure ? "; Secure" : ""}`);
  const { refresh_token, ...safe } = data;
  return res.json({ success: true, ...safe, refresh_cookie: true });
}
function clearRefreshCookie(req, res) {
  const secure = req.secure || String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
  res.append("Set-Cookie", `gv247_driver_refresh=; HttpOnly; SameSite=Strict; Path=/api/driver-auth/refresh; Max-Age=0${secure ? "; Secure" : ""}`);
}
function refreshTokenFromRequest(req) {
  if (typeof req.body?.refresh_token === "string") return req.body.refresh_token;
  const raw = String(req.headers.cookie || "").split(";").map((item) => item.trim()).find((item) => item.startsWith("gv247_driver_refresh="));
  try { return raw ? decodeURIComponent(raw.slice("gv247_driver_refresh=".length)) : ""; } catch { return ""; }
}
function phoneForUser(user) { return user?.phones?.find((p) => p.isVerified)?.e164 || user?.phones?.[0]?.e164 || null; }

router.post("/login", loginIpLimit, async (req, res) => {
  try {
    const body = z.object({ phone: z.string().min(1).max(40), password: z.string().max(256) }).parse(req.body || {});
    const data = await loginDriver(body.phone, body.password, req);
    return issueSessionResponse(req, res, data);
  } catch (error) {
    if (error?.name === "ZodError") return res.status(400).json({ success: false, message: "Thông tin đăng nhập không hợp lệ." });
    return fail(res, error);
  }
});

// OTP remains available only for first setup. A password account must use password or support recovery.
router.post("/setup-otp", otpAuthIpRateLimit, async (req, res) => {
  try {
    const { phone: rawPhone } = otpBody.parse(req.body || {});
    const phone = normalizeDriverPhone(rawPhone);
    if (!phone) return res.status(400).json({ success: false, message: "Số điện thoại không hợp lệ." });
    const existing = await prisma.phone.findUnique({ where: { e164: phone }, include: { user: { select: { driverCredential: { select: { userId: true } } } } } });
    if (existing?.user?.driverCredential) return res.status(409).json({ success: false, code: "PASSWORD_LOGIN", message: "Nếu bạn đã có mật khẩu, hãy đăng nhập bằng số điện thoại và mật khẩu hoặc liên hệ hỗ trợ." });
    const result = await requestOtp(phone, "DRIVER");
    return res.json({ success: true, session_id: result.sessionId, resend_after: result.resendAfter, expires_at: result.expiresAt });
  } catch (error) {
    if (error?.name === "ZodError") return res.status(400).json({ success: false, message: "Số điện thoại không hợp lệ." });
    if (error?.code === "OTP_PHONE_LOCKED" || error?.code === "OTP_SEND_LIMIT" || error?.code === "OTP_RESEND_COOLDOWN") {
      const seconds = Math.max(1, Math.ceil((error.lockedUntil.getTime() - Date.now()) / 1000));
      return res.set("Retry-After", String(seconds)).status(429).json({ success: false, code: error.code, message: error.message });
    }
    if (error?.message === "GUI_OTP_THAT_BAI") return res.status(503).json({ success: false, message: "Chưa gửi được mã xác minh. Vui lòng thử lại sau." });
    console.error("Driver setup OTP failed:", error?.code || error?.name);
    return res.status(500).json({ success: false, message: "Không thể gửi mã xác minh." });
  }
});

router.post("/setup-password", loginIpLimit, async (req, res) => {
  try {
    const body = z.object({ session_id: z.string().min(1), otp: z.string().length(6), password: passSchema }).parse(req.body || {});
    const session = await prisma.otpSession.findUnique({ where: { id: body.session_id }, include: { phone: { include: { user: { select: { driverCredential: true } } } } } });
    let payload;
    try { payload = session?.payloadJson ? JSON.parse(session.payloadJson) : null; } catch { payload = null; }
    if (!session || session.purpose !== "AUTH" || payload?.appRole !== "DRIVER" || session.phone?.user?.driverCredential) {
      return fail(res, Object.assign(new Error("OTP_INVALID"), { status: 400, code: "OTP_INVALID" }));
    }
    validateDriverPassword(body.password);
    const passwordHash = await hashDriverPassword(body.password);
    const result = await verifyDriverSetupOtp(body.session_id, body.otp, async (tx, result) => {
      if (!result?.user?.id || result.appRole !== "DRIVER") throw Object.assign(new Error("OTP_INVALID"), { status: 400, code: "OTP_INVALID" });
      if (["SUSPENDED", "REJECTED"].includes(result.user.driverProfile?.status)) throw Object.assign(new Error("DRIVER_UNAVAILABLE"), {status:403,code:"DRIVER_UNAVAILABLE"});
      await tx.driverCredential.create({ data: { userId: result.user.id, passwordHash, passwordChangedAt: new Date() } });
      await tx.driverAuthAuditLog.create({ data: { userId: result.user.id, actorId: result.user.id, actorRole: "DRIVER", action: "PASSWORD_SETUP" } });
      await recordAccountReturn(tx, result.user.id, "DRIVER");
      return { ...result, tokens: await createDriverSession(result.user.id, req, tx) };
    });
    const tokens = result.tokens;
    return issueSessionResponse(req, res, { ...tokens, user: {
      id: result.user.id, displayName: result.user.driverProfile?.fullName || result.user.displayName || phoneForUser(result.user),
      phone: phoneForUser(result.user), role: "DRIVER", hasDriverProfile: Boolean(result.user.driverProfile), createdAt: result.user.createdAt,
    } });
  } catch (error) {
    if (error?.name === "ZodError") return fail(res, Object.assign(new Error("PASSWORD_POLICY"), { status: 400, code: "PASSWORD_POLICY" }));
    if (error?.code === "P2002") return fail(res, Object.assign(new Error("AUTH_INVALID"), { status: 409, code: "AUTH_INVALID" }));
    if (["MA_SAI", "MA_HET_HAN", "PHIEN_KHONG_TON_TAI", "PHIEN_KHONG_HOP_LE", "PHIEN_KHONG_DUNG_MUC_DICH", "VUOT_QUA_SO_LAN_THU"].includes(error?.message)) return fail(res, Object.assign(new Error("OTP_INVALID"), { status: 400, code: "OTP_INVALID" }));
    if (["OTP_PHONE_LOCKED", "OTP_SEND_LIMIT", "OTP_RESEND_COOLDOWN"].includes(error?.code)) return res.status(429).json({success:false,code:error.code,message:error.message});
    console.error("Driver password setup failed:", error?.code || error?.name);
    return fail(res, error);
  }
});

// A currently authenticated driver may enroll a password without another SMS.
// Logged-out first-time enrollment continues to use the OTP route above.
router.post("/password/setup-session", verifyToken, passwordSetupLimit, async (req, res) => {
  try {
    const claims = req.user || {};
    if (claims.appRole !== "DRIVER" || !claims.uid) {
      return res.status(403).json({ success: false, message: "Phiên đăng nhập không thuộc tài khoản tài xế." });
    }
    const body = z.object({ password: passSchema }).parse(req.body || {});
    validateDriverPassword(body.password);

    const user = await prisma.user.findUnique({
      where: { id: claims.uid },
      include: { roles: true, driverProfile: true, phones: { where: { isVerified: true }, take: 1 } },
    });
    if (!user || !(user.driverProfile || user.roles.some((role) => role.role === "DRIVER")) || !user.phones.length) {
      return res.status(403).json({ success: false, message: "Không thể thiết lập mật khẩu cho tài khoản này. Vui lòng liên hệ hỗ trợ." });
    }

    const passwordHash = await hashDriverPassword(body.password);
    const tokens = await prisma.$transaction(async (tx) => {
      await tx.driverCredential.create({ data: { userId: user.id, passwordHash, passwordChangedAt: new Date() } });
      await tx.driverAuthAuditLog.create({ data: { userId: user.id, actorId: user.id, actorRole: "DRIVER", action: "PASSWORD_SETUP" } });

      if (claims.driverSid) {
        return rotateDriverSessionTokens(claims.driverSid, user.id, tx);
      }

      // Replace the legacy authenticated token with a revocable DriverSession.
      if (claims.sid) await tx.session.updateMany({ where: { id: claims.sid, userId: user.id }, data: { expiresAt: new Date() } });
      return createDriverSession(user.id, req, tx);
    });
    return issueSessionResponse(req, res, { ...tokens, user: {
      id: user.id, displayName: user.driverProfile?.fullName || user.displayName || phoneForUser(user),
      phone: phoneForUser(user), role: "DRIVER", hasDriverProfile: Boolean(user.driverProfile), createdAt: user.createdAt,
    } });
  } catch (error) {
    if (error?.name === "ZodError") return fail(res, Object.assign(new Error("PASSWORD_POLICY"), { status: 400, code: "PASSWORD_POLICY" }));
    if (error?.code === "P2002") return res.status(409).json({ success: false, code: "PASSWORD_EXISTS", message: "Tài khoản đã có mật khẩu. Hãy dùng chức năng đổi mật khẩu." });
    console.error("Driver session password setup failed:", error?.code || error?.name);
    return fail(res, error);
  }
});

router.post("/migrate-legacy", verifyToken, async (req, res) => {
  try {
    const claims = req.user || {};
    if (claims.appRole !== "DRIVER" || !claims.uid) return res.status(403).json({ success: false, message: "Phiên cũ không thuộc ứng dụng tài xế." });
    const user = await prisma.user.findUnique({ where: { id: claims.uid }, include: { roles: true, driverProfile: true } });
    if (!user || !(user.driverProfile || user.roles.some((r) => r.role === "DRIVER"))) return res.status(403).json({ success: false, message: "Tài khoản không phải tài xế." });
    return issueSessionResponse(req, res, await createDriverSession(user.id, req));
  } catch (error) {
    return res.status(error?.status || 503).json({ success: false, message: "Chưa thể chuyển phiên đăng nhập. Vui lòng thử lại." });
  }
});

router.post("/refresh", async (req, res) => {
  if (req.headers["x-driver-client"] === "web" && !webOriginAllowed(req)) return res.status(403).json({ success: false, message: "Nguồn làm mới phiên không hợp lệ." });
  try {
    const result = await refreshDriverSession(refreshTokenFromRequest(req), prisma, req.body?.previous_access);
    return issueSessionResponse(req, res, result);
  } catch (error) {
    if (error?.status !== 401) return res.status(503).json({success:false,message:"Chưa thể làm mới phiên. Vui lòng thử lại."});
    return res.status(401).json({ success: false, code: "SESSION_INVALID", message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });
  }
});
router.get("/security", verifyToken, requireDriver, async (req, res) => {
  try {
    const [credential, activeSessions] = await Promise.all([
      prisma.driverCredential.findUnique({ where: { userId: req.user.uid }, select: { passwordChangedAt: true } }),
      prisma.driverSession.count({ where: { userId: req.user.uid, revokedAt: null, expiresAt: { gt: new Date() } } }),
    ]);
    const user = await prisma.user.findUnique({ where: { id: req.user.uid }, include: { phones: { orderBy: { createdAt: "desc" }, take: 1 } } });
    return res.json({ success: true, hasPassword: Boolean(credential), passwordChangedAt: credential?.passwordChangedAt || null, activeSessions, phone: phoneForUser(user) });
  } catch { return res.status(503).json({ success: false, message: "Không tải được cài đặt bảo mật." }); }
});

router.post("/logout", verifyToken, requireDriver, async (req, res) => {
  try {
    if (req.user?.driverSid) {
      await prisma.driverSession.updateMany({ where: { id: req.user.driverSid, userId: req.user.uid, revokedAt: null }, data: { revokedAt: new Date() } });
      req.app.get("io")?.in(`session:${req.user.driverSid}`).disconnectSockets(true);
    }
    else await userSessions.revoke(req.authToken, req.user);
    clearRefreshCookie(req, res);
    return res.json({ success: true });
  } catch { return res.status(503).json({ success: false, message: "Chưa thể đăng xuất. Vui lòng thử lại." }); }
});
router.post("/password/change", verifyToken, requireDriver, changeLimit, async (req, res) => {
  try {
    const body = z.object({ current_password: z.string().min(1).max(256), new_password: passSchema }).parse(req.body || {});
    const toDisconnect = await prisma.driverSession.findMany({ where: { userId: req.user.uid, revokedAt: null, id: { not: req.user.driverSid } }, select: { id: true } });
    const tokens = await changeDriverPassword(req.user.uid, body.current_password, body.new_password, req.user.driverSid, req);
    disconnectDriverSessions(req, toDisconnect.map((item) => item.id));
    return issueSessionResponse(req, res, tokens);
  } catch (error) {
    if (error?.name === "ZodError") return fail(res, Object.assign(new Error("PASSWORD_POLICY"), { status: 400, code: "PASSWORD_POLICY" }));
    return fail(res, error);
  }
});
router.post("/password/recover", recoveryIpLimit, async (req, res) => {
  try {
    const body = z.object({ phone: z.string().min(1).max(40), code: z.string().min(16).max(64), new_password: passSchema }).parse(req.body || {});
    const phone = normalizeDriverPhone(body.phone);
    const before = phone ? await prisma.phone.findUnique({ where: { e164: phone }, select: { userId: true } }) : null;
    const toDisconnect = before?.userId ? await prisma.driverSession.findMany({ where: { userId: before.userId, revokedAt: null }, select: { id: true } }) : [];
    const result = await resetDriverPasswordWithCode(body.phone, body.code, body.new_password, req);
    disconnectDriverSessions(req, toDisconnect.map((item) => item.id));
    return issueSessionResponse(req, res, result);
  } catch (error) {
    if (error?.name === "ZodError") return res.status(400).json({success:false,message:"Kiểm tra lại số điện thoại, mã khôi phục và mật khẩu mới."});
    return fail(res, error);
  }
});

router.post("/admin/drivers/:id/recovery-code", requireAdmin, adminRecoveryLimit, async (req, res) => {
  try {
    const driver = await prisma.driverProfile.findUnique({ where: { id: req.params.id }, select: { userId: true } });
    if (!driver?.userId) return res.status(404).json({ success: false, message: "Không tìm thấy tài xế." });
    const credential = await prisma.driverCredential.findUnique({ where: { userId: driver.userId }, select: { userId: true } });
    if (!credential) return res.status(409).json({ success: false, message: "Tài xế chưa thiết lập mật khẩu." });
    const rawCode = randomBytes(12).toString("hex").toUpperCase();
    const code = rawCode.match(/.{1,4}/g).join("-");
    await prisma.$transaction([
      prisma.driverRecoveryCode.updateMany({ where: { userId: driver.userId, consumedAt: null }, data: { consumedAt: new Date() } }),
      prisma.driverRecoveryCode.create({ data: { userId: driver.userId, codeHash: hashDriverToken(rawCode), issuedBy: String(req.admin.id), expiresAt: new Date(Date.now() + RECOVERY_TTL_MS) } }),
      prisma.driverAuthAuditLog.create({ data: { userId: driver.userId, actorId: String(req.admin.id), actorRole: "ADMIN", action: "RECOVERY_CODE_ISSUED" } }),
    ]);
    return res.json({ success: true, code, expires_at: new Date(Date.now() + RECOVERY_TTL_MS).toISOString() });
  } catch (error) { console.error("Issue driver recovery code failed:", error?.code || error?.name); return res.status(500).json({ success: false, message: "Không thể cấp mã khôi phục." }); }
});
router.post("/admin/drivers/:id/revoke-sessions", requireAdmin, async (req, res) => {
  try {
    const driver = await prisma.driverProfile.findUnique({ where: { id: req.params.id }, select: { userId: true } });
    if (!driver?.userId) return res.status(404).json({ success: false, message: "Không tìm thấy tài xế." });
    const sessions = await prisma.driverSession.findMany({ where: { userId: driver.userId, revokedAt: null }, select: { id: true } });
    const result = await prisma.$transaction([
      prisma.driverSession.updateMany({ where: { userId: driver.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
      prisma.driverAuthAuditLog.create({ data: { userId: driver.userId, actorId: String(req.admin.id), actorRole: "ADMIN", action: "SESSIONS_REVOKED" } }),
    ]);
    disconnectDriverSessions(req, sessions.map((item) => item.id));
    return res.json({ success: true, revoked: result[0].count });
  } catch { return res.status(500).json({ success: false, message: "Không thể thu hồi phiên đăng nhập." }); }
});
export default router;
