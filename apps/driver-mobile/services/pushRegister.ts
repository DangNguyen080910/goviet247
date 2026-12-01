// Path: goviet247/apps/driver-mobile/services/pushRegister.ts
import { requestNotificationPermission, showPermissionSettings } from "../../mobile-chat/permissionHelp";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { prepareNotificationUx } from "../services/notify";
import { API_BASE_URL } from "../constants/api";

let notificationSettingsPromptShown = false;

function resolveExpoProjectId() {
  const fromEasConfig = String(Constants?.easConfig?.projectId || "").trim();
  const fromExpoConfig = String(
    Constants?.expoConfig?.extra?.eas?.projectId || "",
  ).trim();

  return fromEasConfig || fromExpoConfig || "";
}

async function registerPushToken(token: string) {
  if (Platform.OS === "ios") {
    await Notifications.setBadgeCountAsync(0).catch(() => {});
  }

  const projectId = resolveExpoProjectId();

  if (!projectId) {
    throw new Error("Thiếu Expo projectId để lấy push token.");
  }

  const expoToken = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  const pushToken = String(expoToken?.data || "").trim();

  if (!pushToken) {
    throw new Error("Không lấy được Expo push token.");
  }

  const res = await fetch(`${API_BASE_URL}/api/devices`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      platform: Platform.OS,
      pushToken,
      role: "DRIVER",
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data?.message || "Không lưu được push token.");
  }

  return data;
}

export async function refreshPushNotifications(token: string) {
  if (Platform.OS === "web" || !Device.isDevice) return false;
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    if (!permission.canAskAgain) {
      if (!notificationSettingsPromptShown) {
        notificationSettingsPromptShown = true;
        showPermissionSettings("Thông báo", "Bật quyền Thông báo cho GoViet247 trong Cài đặt để nhận chuyến mới.");
      }
      return false;
    }
    if (!(await requestNotificationPermission())) return false;
    permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return false;
  }
  await prepareNotificationUx();
  await registerPushToken(token);
  return true;
}
