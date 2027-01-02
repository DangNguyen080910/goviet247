import * as Clipboard from "expo-clipboard";
import { useEffect, useState, type ReactNode } from "react";
import { Alert, Pressable, Text, View } from "react-native";

type Props = { address?: string | null };

export function CopyAddress({ address }: Props) {
  const value = address?.trim();
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!value || /^[-–—]+$/.test(value)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sao chép địa chỉ ${value}`}
      style={{ minHeight: 40, minWidth: 54, alignSelf: "flex-start", alignItems: "center",
        justifyContent: "center", borderRadius: 8, backgroundColor: "#e6efff" }}
      onPress={async event => {
        event.stopPropagation();
        try {
          if (await Clipboard.setStringAsync(value) === false) throw new Error();
          setCopied(value);
        } catch {
          setCopied(null);
          Alert.alert("Không thể sao chép địa chỉ", "Vui lòng thử lại.");
        }
      }}
    >
      <Text style={{ fontWeight: "700", color: "#174bad", fontSize: 13 }}>{copied === value ? "Copy ✓" : "Copy"}</Text>
    </Pressable>
  );
}

export function AddressRow({ address, children }: Props & { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 2 }}>
      <View style={{ flex: 1 }}>{children}</View>
      <CopyAddress address={address} />
    </View>
  );
}
