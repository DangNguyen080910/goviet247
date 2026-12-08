// Path: goviet247/apps/api/src/controllers/authController.js
import { recordAccountReturn } from "../services/accountExitRequest.js";
import { prisma } from "../utils/db.js";
import { requestOtp, verifyOtp, respondToOtpLock } from "../services/otpService.js";
import { issueUserToken, userSessions, persistentEnabled, supportsPersistent } from "../services/userSessions.js";
import { getOtpProviderUnavailablePayload } from "../utils/otpProviderMessage.js";

function normalizeAppRole(input) {
  const value = String(input || "")
    .trim()
    .toUpperCase();

  if (value === "DRIVER") return "DRIVER";
  return "RIDER";
}

function normalizeVietnamesePhoneToE164(input) {
  const raw = String(input || "").trim();

  if (!raw) return "";

  const digits = raw.replace(/\D/g, "");

  if (/^0\d{9}$/.test(digits)) {
    return `+84${digits.slice(1)}`;
  }

  if (/^84\d{9}$/.test(digits)) {
    return `+${digits}`;
  }

  if (/^\+84\d{9}$/.test(raw)) {
    return raw;
  }

  return raw;
}

function resolvePhone(user) {
  return user?.phones?.[0]?.e164 || null;
}

function resolveRiderName(user) {
  const riderProfileName = String(user?.riderProfile?.fullName || "").trim();

  if (riderProfileName) {
    return riderProfileName;
  }

  const displayName = String(user?.displayName || "").trim();

  if (displayName && displayName.toLowerCase() !== "test rider") {
    return displayName;
  }

  return resolvePhone(user) || null;
}

function resolveDriverName(user) {
  const driverProfileName = String(user?.driverProfile?.fullName || "").trim();

  if (driverProfileName) {
    return driverProfileName;
  }

  const displayName = String(user?.displayName || "").trim();

  if (displayName && displayName.toLowerCase() !== "test driver") {
    return displayName;
  }

  return resolvePhone(user) || null;
}

function buildAuthUserPayload(user, appRole) {
  const normalizedRole = normalizeAppRole(appRole);
  const phone = resolvePhone(user);
  const riderName = resolveRiderName(user);
  const driverName = resolveDriverName(user);

  return {
    id: user.id,
    displayName:
      normalizedRole === "DRIVER"
        ? driverName || riderName || phone
        : riderName || driverName || phone,
    riderName,
    driverName,
    phone,
    role: normalizedRole,
    primaryRole: user.primaryRole,
    hasDriverProfile: Boolean(user.driverProfile),
    hasRiderProfile: Boolean(user.riderProfile),

    // 👇 thêm dòng này
    createdAt: user.createdAt,
  };
}

// POST /api/auth/request-otp
export async function requestOtpHandler(req, res) {
  try {
    const rawPhone = String(req.body?.phone || "").trim();
    const phone = normalizeVietnamesePhoneToE164(rawPhone);
    const appRole = normalizeAppRole(req.body?.appRole || req.body?.role);

    if (!rawPhone) {
      return res.status(400).json({
        success: false,
        message: "Thiếu số điện thoại.",
      });
    }

    if (!/^\+84\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message:
          "Số điện thoại không hợp lệ. Vui lòng nhập số Việt Nam hợp lệ.",
      });
    }

    if (appRole === "DRIVER") {
      const phoneRecord = await prisma.phone.findUnique({
        where: { e164: phone },
        include: { user: { select: { driverCredential: { select: { userId: true } } } } },
      });
      if (phoneRecord?.user?.driverCredential) {
        return res.status(409).json({
          success: false,
          code: "PASSWORD_LOGIN",
          message: "Tài khoản này đã dùng mật khẩu. Vui lòng đăng nhập bằng số điện thoại và mật khẩu.",
        });
      }
    }

    const result = await requestOtp(phone, appRole);

    // 🔥 TEST MODE
    const isTestMode = process.env.NODE_ENV !== "production" && process.env.OTP_TEST_MODE === "true";

    return res.json({
      success: true,
      session_id: result.sessionId,
      resend_after: result.resendAfter,
      expires_at: result.expiresAt,

      // 👇 chỉ hiện khi test mode
      ...(isTestMode && { debug_otp: result.otp }),
    });
  } catch (error) {
    if (respondToOtpLock(res, error)) return;
    const message = String(error?.message || "").trim();

    if (message === "GUI_OTP_THAT_BAI") {
      return res.status(503).json({
        success: false,
        ...getOtpProviderUnavailablePayload(),
      });
    }

    console.error("POST /api/auth/request-otp error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal error",
    });
  }
}

// POST /api/auth/verify-otp
export async function verifyOtpHandler(req, res) {
  try {
    const sessionId = String(
      req.body?.session_id || req.body?.sessionId || "",
    ).trim();
    const otp = String(req.body?.otp || "").trim();
    const appRole = normalizeAppRole(req.body?.appRole || req.body?.role);

    if (!sessionId || !otp) {
      return res.status(400).json({
        success: false,
        message: "Thiếu session_id hoặc otp.",
      });
    }

    const otpSession = await prisma.otpSession.findUnique({
      where: { id: sessionId },
      include: { phone: { include: { user: { select: { driverCredential: { select: { userId: true } } } } } } },
    });
    let sessionAppRole = "RIDER";
    try { sessionAppRole = JSON.parse(otpSession?.payloadJson || "{}").appRole || "RIDER"; } catch {}
    if (sessionAppRole === "DRIVER" && otpSession?.phone?.user?.driverCredential) {
      return res.status(409).json({
        success: false,
        code: "PASSWORD_LOGIN",
        message: "Tài khoản này đã dùng mật khẩu. Vui lòng đăng nhập bằng số điện thoại và mật khẩu.",
      });
    }

    const result = await verifyOtp(sessionId, otp, appRole);
    const user = result.user;

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng.",
      });
    }

    const token = await issueUserToken({
      uid: user.id,
      id: user.id,
      role: result.appRole,
      appRole: result.appRole,
      phone: resolvePhone(user),
    }, req);

    await recordAccountReturn(prisma, user.id, result.appRole);

    return res.json({
      success: true,
      access_token: token,
      user: buildAuthUserPayload(user, result.appRole),
    });
  } catch (error) {
    if (respondToOtpLock(res, error)) return;
    const message = String(error?.message || "").trim();

    if (
      message === "PHIEN_KHONG_TON_TAI" ||
      message === "PHIEN_KHONG_HOP_LE" ||
      message === "PHIEN_KHONG_DUNG_MUC_DICH"
    ) {
      return res.status(400).json({
        success: false,
        message: "Phiên OTP không hợp lệ.",
      });
    }

    if (message === "MA_HET_HAN") {
      return res.status(400).json({
        success: false,
        message: "Mã OTP đã hết hạn.",
      });
    }

    if (message === "MA_SAI") {
      return res.status(400).json({
        success: false,
        message: "Mã OTP không đúng.",
      });
    }

    if (message === "VUOT_QUA_SO_LAN_THU") {
      return res.status(400).json({
        success: false,
        message: "Bạn đã nhập sai quá số lần cho phép.",
      });
    }

    console.error("POST /api/auth/verify-otp error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal error",
    });
  }
}

// GET /api/auth/me
export async function getMe(req, res) {
  try {
    const uid = req.user?.uid || req.user?.id;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: uid },
      include: {
        phones: {
          orderBy: { createdAt: "desc" },
        },
        roles: {
          orderBy: { role: "asc" },
        },
        riderProfile: true,
        driverProfile: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User không tồn tại.",
      });
    }

    const appRole = normalizeAppRole(
      req.user?.appRole ||
        user?.primaryRole ||
        user?.roles?.find((item) => item?.role === "DRIVER")?.role ||
        "RIDER",
    );

    const access_token = persistentEnabled() && supportsPersistent(req) && !req.user.sid
      ? await userSessions.issue(req.user, req.authToken) : undefined;
    return res.json({
      success: true,
      access_token,
      user: buildAuthUserPayload(user, appRole),
    });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal error",
    });
  }
}
