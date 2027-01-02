import type { ReactNode } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { adminPhoneLinks } from "../../api/src/shared/adminPhoneLinks.js";
import CopyValue from "./CopyValue";

type Props = { phone?: string | null };

async function openCall(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Không thể mở ứng dụng", "Anh/chị có thể sao chép số điện thoại và thử lại.");
  }
}

export default function PhoneActions({ phone }: Props) {
  const links = adminPhoneLinks(phone);
  if (!links) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <CopyValue value={links.value} label="số điện thoại" />
      {!!links.tel && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Gọi ${links.value}`}
          style={{ minHeight: 40, minWidth: 46, alignItems: "center", justifyContent: "center",
            borderRadius: 8, backgroundColor: "#dcfce7" }}
          onPress={event => {
            event.stopPropagation();
            Alert.alert(`Gọi ${links.value}`, "Nếu chọn Zalo, hãy bấm biểu tượng gọi trong Zalo.", [
              { text: "Gọi Zalo", onPress: () => void openCall(links.zalo) },
              { text: "Gọi thường", onPress: () => void openCall(links.tel) },
              { text: "Hủy", style: "cancel" },
            ], { cancelable: true });
          }}>
          <Text style={{ fontWeight: "700", color: "#046441", fontSize: 13 }}>Gọi</Text>
        </Pressable>
      )}
    </View>
  );
}

export function PhoneRow({ phone, children }: Props & { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 122 }}>{children}</View>
      <PhoneActions phone={phone} />
    </View>
  );
}
