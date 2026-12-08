import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { Audio } from "expo-av";
import { requestNotificationPermission } from "../../mobile-chat/permissionHelp";

type PermissionResult = { granted: boolean; canAskAgain?: boolean };
type PermissionItem = { label: string; read: () => Promise<PermissionResult>; ask: () => Promise<PermissionResult> };

const requiredPermissions: PermissionItem[] = [
  { label: "Thông báo chuyến và tin nhắn", read: () => Notifications.getPermissionsAsync(), ask: async () => { await requestNotificationPermission({ showSettingsWhenBlocked: false }); return Notifications.getPermissionsAsync(); } },
  { label: "Vị trí khi dùng app và gửi định vị", read: () => Location.getForegroundPermissionsAsync(), ask: () => Location.requestForegroundPermissionsAsync() },
  { label: "Micro để gọi và gửi tin nhắn thoại", read: () => Audio.getPermissionsAsync(), ask: () => Audio.requestPermissionsAsync() },
  { label: "Camera để chụp ảnh trong hội thoại", read: () => ImagePicker.getCameraPermissionsAsync(), ask: () => ImagePicker.requestCameraPermissionsAsync() },
  { label: "Ảnh để gửi hình trong hội thoại", read: () => ImagePicker.getMediaLibraryPermissionsAsync(), ask: () => ImagePicker.requestMediaLibraryPermissionsAsync() },
];

export default function DriverPermissionGate({ children }: { children: React.ReactNode }) {
  const [checking, setChecking] = useState(true);
  const [hasOpened, setHasOpened] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [canAskAgain, setCanAskAgain] = useState(false);
  const inFlight = useRef(false);

  const checkPermissions = useCallback(async (requestMissing: boolean) => {
    if (Platform.OS === "web") { setMissing([]); setHasOpened(true); setChecking(false); return; }
    if (inFlight.current) return;
    inFlight.current = true;
    setChecking(true);
    const missingLabels: string[] = [];
    let mayAskAgain = false;
    try {
      for (const item of requiredPermissions) {
        try {
          let permission = await item.read();
          if (!permission.granted && requestMissing && permission.canAskAgain !== false) {
            permission = await item.ask();
          }
          if (!permission.granted) {
            missingLabels.push(item.label);
            mayAskAgain ||= permission.canAskAgain !== false;
          }
        } catch {
          missingLabels.push(item.label);
          mayAskAgain = true;
        }
      }
    } finally {
      inFlight.current = false;
      setMissing(missingLabels);
      if (!missingLabels.length) setHasOpened(true);
      setCanAskAgain(mayAskAgain);
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkPermissions(true);
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void checkPermissions(false);
    });
    return () => subscription.remove();
  }, [checkPermissions]);

  const blocked = checking || missing.length > 0 || !hasOpened;
  // A camera/gallery Activity backgrounds the app. Never unmount the navigator
  // on resume: the picker promise and the unsaved registration form live in it.
  // Keep the permission requirement, but block interaction with a covering view.
  return (
    <View style={{ flex: 1 }}>
      {hasOpened && (
        <View style={{ flex: 1 }} pointerEvents={blocked ? "none" : "auto"}
          accessibilityElementsHidden={blocked} importantForAccessibility={blocked ? "no-hide-descendants" : "auto"}>
          {children}
        </View>
      )}
      {blocked && <SafeAreaView style={[StyleSheet.absoluteFillObject, { backgroundColor: "#f4f7fb", justifyContent: "center", padding: 24 }]}>
      <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 23, fontWeight: "800", color: "#0f172a" }}>Cần cấp quyền để dùng GoViet247 Driver</Text>
        <Text style={{ color: "#334155", lineHeight: 22 }}>Driver cần các quyền dưới đây để nhận chuyến, liên lạc với khách và gửi thông tin chuyến:</Text>
        {checking ? <ActivityIndicator size="large" color="#2563eb" /> : missing.map(label => <Text key={label} style={{ color: "#b91c1c" }}>• {label}</Text>)}
        {!checking && missing.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => canAskAgain ? void checkPermissions(true) : void Linking.openSettings()} style={{ minHeight: 48, justifyContent: "center", alignItems: "center", backgroundColor: "#2563eb", borderRadius: 10, paddingHorizontal: 16 }}>
            <Text style={{ color: "white", fontWeight: "700" }}>{canAskAgain ? "Yêu cầu quyền còn thiếu" : "Mở Cài đặt"}</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>}
    </View>
  );
}
