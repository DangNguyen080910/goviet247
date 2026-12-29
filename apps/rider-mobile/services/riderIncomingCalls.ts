import { AppState, Platform } from "react-native";
import { Audio } from "expo-av";
import * as Notifications from "expo-notifications";
import { registerRiderIncomingCalls, suspendRiderIncomingCalls, supportsIncomingCalls } from "../../mobile-chat/TripCalls";
import { showPermissionSettings } from "../../mobile-chat/permissionHelp";
import { ensureRiderNotificationPermission, refreshPushNotifications } from "./pushRegister";
import { getRiderToken } from "./storage";

const RETRY_MS = 20000;
const REFRESH_MS = 300000;

// Called only after the root navigator verifies an authenticated Rider.
// No navigation or booking action waits on optional permissions or call setup.
export function startRiderIncomingCallSync() {
  if (!supportsIncomingCalls || Platform.OS === "web") return () => {};
  let active = true, pending = false, askedMicrophone = false, explainedMicrophone = false;
  let lastRegisteredAt = 0, registeredToken = "", pushToken = "";
  async function sync() {
    if (!active || pending || AppState.currentState !== "active") return;
    pending = true;
    try {
      const token = await getRiderToken();
      if (!token || !active) return;
      const sameSession = async () => active && await getRiderToken() === token && active;
      // Wait for the startup notification prompt, if one is in progress, before
      // showing a microphone prompt. Never repeatedly prompt for denied rights.
      let notification = await Notifications.getPermissionsAsync();
      if (!await sameSession()) return;
      if (notification.status === "undetermined" && notification.canAskAgain) {
        await ensureRiderNotificationPermission();
        notification = await Notifications.getPermissionsAsync();
      }
      if (!await sameSession()) return;
      let microphone = await Audio.getPermissionsAsync();
      if (!await sameSession()) return;
      if (!microphone.granted && microphone.status === "undetermined" && microphone.canAskAgain && !askedMicrophone && AppState.currentState === "active") {
        askedMicrophone = true;
        microphone = await Audio.requestPermissionsAsync();
      }
      if (!await sameSession()) return;
      if (notification.granted && pushToken !== token) {
        // Also recover ordinary notifications after the customer enables them in Settings.
        try {
          await refreshPushNotifications(token);
          if (await sameSession()) pushToken = token;
        } catch (error) {
          console.warn("[RiderPush] recovery error:", error);
        }
      }
      if (!await sameSession()) return;
      if (!microphone.granted) {
        lastRegisteredAt = 0;
        await suspendRiderIncomingCalls(token);
        if (!await sameSession()) return;
        if (!explainedMicrophone && AppState.currentState === "active") {
          explainedMicrophone = true;
          showPermissionSettings("Nhận cuộc gọi từ tài xế", "Bật quyền Micro để gọi và nghe máy qua GoViet247. Bạn vẫn có thể đặt xe nếu chưa cấp quyền.");
        }
        return;
      }
      // Android delivery depends on an allowed notification channel; iOS VoIP
      // uses PushKit separately from the ordinary notification permission.
      if (Platform.OS === "android" && !notification.granted) {
        lastRegisteredAt = 0;
        pushToken = "";
        await suspendRiderIncomingCalls(token);
        return;
      }
      if (AppState.currentState !== "active" || !await sameSession()) return;
      if (registeredToken === token && lastRegisteredAt && Date.now() - lastRegisteredAt < REFRESH_MS) return;
      if (await registerRiderIncomingCalls(token, true) && await sameSession()) {
        registeredToken = token;
        lastRegisteredAt = Date.now();
      }
    } catch (error) {
      // Transient API/token/permission failures must not block booking.
      console.warn("[RiderCall] incoming setup error:", error);
    } finally {
      pending = false;
    }
  }
  void sync();
  const timer = setInterval(() => void sync(), RETRY_MS);
  const subscription = AppState.addEventListener("change", state => {
    if (state === "active") {
      // Revalidate registration on returning from Settings or background.
      lastRegisteredAt = 0;
      void sync();
    }
  });
  return () => {
    active = false;
    clearInterval(timer);
    subscription.remove();
  };
}
