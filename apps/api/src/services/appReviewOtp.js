// Auth-only exception for the explicitly enabled store review account.
export function isAppReviewPhone(e164) {
  const phone = process.env.APP_REVIEW_PHONE_E164 || "";
  const otp = process.env.APP_REVIEW_OTP || "";
  return process.env.APP_REVIEW_LOGIN_ENABLED === "true" &&
    /^\+84\d{9}$/.test(phone) && /^\d{6}$/.test(otp) &&
    String(e164 || "").trim() === phone;
}

export function isUnlimitedAppReviewPhone(e164) {
  return e164 === "+84901234567" && isAppReviewPhone(e164);
}

export function normalizeReviewPhone(input) {
  const digits = String(input || "").trim().replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return "+84" + digits.slice(1);
  if (/^84\d{9}$/.test(digits)) return "+" + digits;
  return "";
}
