// Path: goviet247/apps/driver-mobile/services/systemConfigApi.ts
import { API_BASE_URL } from "../constants/api";

function buildPublicSystemConfigUrl() {
  const base = String(API_BASE_URL || "").replace(/\/+$/, "");

  return base.endsWith("/api")
    ? `${base}/public/system-config`
    : `${base}/api/public/system-config`;
}

export async function getPublicSystemConfig() {
  try {
    const url = buildPublicSystemConfigUrl();

    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const json = await res.json().catch(() => ({}));

    return json?.data || json || {};
  } catch (err) {
    console.warn("getPublicSystemConfig error:", err);
    return {};
  }
}

export async function getDriverSupportPhone() {
  try {
    const data = await getPublicSystemConfig();

    return data?.supportPhoneDriver || "";
  } catch (err) {
    console.warn("getDriverSupportPhone error:", err);
    return "";
  }
}

// Keep the configured company name and copyright intact, wrapping at the existing separator.
export function formatDriverFooterCopyright(value: unknown, brandName = "GoViet247"): string {
  const configured = typeof value === "string" ? value.trim() : "";
  return configured
    ? configured.replace(/\s+[-–—]\s+/, "\n")
    : `© 2023–${new Date().getFullYear()} ${brandName}`;
}
