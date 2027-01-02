import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text } from "react-native";

export default function CopyValue({ value, label }: { value?: string | null; label: string }) {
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
      accessibilityLabel={`Sao chép ${label} ${value}`}
      style={{ minHeight: 40, minWidth: 54, alignSelf: "flex-start", alignItems: "center",
        justifyContent: "center", borderRadius: 8, backgroundColor: "#e6efff" }}
      onPress={async event => {
        event.stopPropagation();
        try {
          if (await Clipboard.setStringAsync(value) === false) throw new Error();
          setCopied(value);
        } catch {
          setCopied(null);
          Alert.alert(`Không thể sao chép ${label}`, "Vui lòng thử lại.");
        }
      }}
    >
      <Text style={{ fontWeight: "700", color: "#174bad", fontSize: 13 }}>{copied === value ? "Copy ✓" : "Copy"}</Text>
    </Pressable>
  );
}
