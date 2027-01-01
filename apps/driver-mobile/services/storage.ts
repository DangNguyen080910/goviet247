import { fetchWithTimeout } from "../../mobile-chat/fetchWithTimeout.js";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "../constants/api";
import { clearCallSession } from "../../mobile-chat/TripCalls";

const DRIVER_CONTRACT_PENDING_KEY = "driver_contract_login_pending";
const DRIVER_SESSION_KEY = "driver_session_v2";
const DRIVER_TOKEN_KEY = "driver_access_token";
const DRIVER_REFRESH_KEY = "driver_refresh_token";
const DRIVER_WEB_COOKIE_KEY = "driver_refresh_cookie";
async function read(key: string) {
  if (Platform.OS === "web") return localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}
async function write(key: string, value: string) {
  if (Platform.OS === "web") { localStorage.setItem(key, value); return; }
  await SecureStore.setItemAsync(key, value);
}
async function remove(key: string) {
  if (Platform.OS === "web") { localStorage.removeItem(key); return; }
  await SecureStore.deleteItemAsync(key);
}
let generation = 0;
let mutation: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const result = mutation.then(fn, fn); mutation = result.catch(() => undefined); return result;
}
let renewal: Promise<string | null> | null = null;
function expiry(token: string) {
  try {
    const part = token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
    if (!part || typeof atob !== "function") return 0;
    return Number(JSON.parse(atob(part)).exp || 0) * 1000;
  } catch { return 0; }
}
async function renewSession(access: string, refresh: string | null) {
  if (renewal) return renewal;
  const started = generation;
  renewal = (async () => {
    try {
      const url = String(API_BASE_URL).replace(/\/+$/, "");
      const useCookie = Platform.OS === "web" && refresh === "__COOKIE__";
      const headers: Record<string, string> = { "Content-Type": "application/json", ...(Platform.OS === "web" ? { "X-Driver-Client": "web" } : {}) };
      const res = refresh
        ? await fetchWithTimeout(`${url}/api/driver-auth/refresh`, { method: "POST", headers, credentials: "include", ...(useCookie ? {} : { body: JSON.stringify({ refresh_token: refresh, previous_access: access }) }) })
        : await fetchWithTimeout(`${url}/api/driver-auth/migrate-legacy`, { method: "POST", headers: { ...headers, Authorization: `Bearer ${access}` }, credentials: "include" });
      if (generation !== started) return null;
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.access_token || (!(data?.refresh_token || data?.refresh_cookie) && Platform.OS !== "web")) {
        if (res.status === 401 || res.status === 403) {
          if (generation === started) await removeDriverToken(started);
          return null;
        }
        if (expiry(access) > Date.now()) return access;
        throw new Error("Chưa thể làm mới phiên đăng nhập.");
      }
      return await serialize(async () => {
        if (generation !== started) return null;
        await writeSession(data.access_token, data.refresh_token || "");
        return data.access_token;
      });
    } catch (error) { if (generation !== started) return null; if (expiry(access) > Date.now()) return access; throw error; }
    finally { renewal = null; }
  })();
  return renewal;
}
export async function setDriverSession(accessToken: string, refreshToken: string, checkContract = false) {
  generation++;
  return serialize(async () => {
    if (checkContract) await write(DRIVER_CONTRACT_PENDING_KEY, "1");
    await writeSession(accessToken, refreshToken);
  });
}
async function writeSession(accessToken: string, refreshToken: string) {
  if (Platform.OS !== "web") {
    await write(DRIVER_SESSION_KEY, JSON.stringify({access:accessToken,refresh:refreshToken}));
    await remove(DRIVER_TOKEN_KEY); await remove(DRIVER_REFRESH_KEY);
    return;
  }
  await write(DRIVER_TOKEN_KEY, accessToken);
  if (Platform.OS === "web") {
    if (refreshToken) { await write(DRIVER_REFRESH_KEY, refreshToken); await remove(DRIVER_WEB_COOKIE_KEY); }
    else { await remove(DRIVER_REFRESH_KEY); await write(DRIVER_WEB_COOKIE_KEY, "1"); }
    return;
  }
  await write(DRIVER_REFRESH_KEY, refreshToken);
}
export async function setDriverToken(token: string, checkContract = false) {
  generation++;
  await serialize(async () => { if (checkContract) await write(DRIVER_CONTRACT_PENDING_KEY, "1"); await remove(DRIVER_SESSION_KEY); await write(DRIVER_TOKEN_KEY, token); await remove(DRIVER_REFRESH_KEY); await remove(DRIVER_WEB_COOKIE_KEY); });
}
export async function getDriverToken() {
  await mutation;
  const raw = Platform.OS !== "web" ? await read(DRIVER_SESSION_KEY) : null;
  const pair = raw ? JSON.parse(raw) : null;
  const access = pair?.access || await read(DRIVER_TOKEN_KEY);
  if (!access) return null;
  const [refresh, webCookie] = await Promise.all([pair ? Promise.resolve(pair.refresh) : read(DRIVER_REFRESH_KEY), Platform.OS === "web" ? read(DRIVER_WEB_COOKIE_KEY) : Promise.resolve(null)]);
  const exp = expiry(access);
  if ((!refresh && !webCookie) || !exp || exp <= Date.now() + 60_000) return renewSession(access, webCookie ? "__COOKIE__" : refresh);
  return access;
}
export async function needsLoginContractCheck() {
  await mutation;
  return (await read(DRIVER_CONTRACT_PENDING_KEY)) === "1";
}
export async function completeLoginContractCheck(expectedGeneration: number) {
  return serialize(async () => {
    if (generation !== expectedGeneration) return false;
    await remove(DRIVER_CONTRACT_PENDING_KEY);
    return true;
  });
}
export function driverSessionGeneration() { return generation; }
export async function removeDriverToken(expectedGeneration?: number) {
  if (expectedGeneration !== undefined && generation !== expectedGeneration) return;
  generation++;
  await serialize(async () => { await remove(DRIVER_CONTRACT_PENDING_KEY); await remove(DRIVER_SESSION_KEY); await remove(DRIVER_TOKEN_KEY); await remove(DRIVER_REFRESH_KEY); await remove(DRIVER_WEB_COOKIE_KEY); });
  await clearCallSession();
  const Notifications = await import("expo-notifications");
  await Promise.allSettled([Notifications.setBadgeCountAsync(0), Notifications.dismissAllNotificationsAsync(), Notifications.clearLastNotificationResponseAsync()]);
}
export async function clearDriverToken() { return removeDriverToken(); }
