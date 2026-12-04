import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { adminRequest } from "../services/adminRequest";
import { getAdminUser } from "../services/storage";

type Notice = { id: string; title: string; message: string; createdAt: string; isActive: boolean; isPinnedByDefault: boolean; isPinRequired: boolean; pinOrder: number };
export default function SystemNotificationsScreen() {
  const [audience, setAudience] = useState<"DRIVER" | "RIDER">("DRIVER");
  const [items, setItems] = useState<Notice[]>([]);
  const [title, setTitle] = useState(""); const [message, setMessage] = useState("");
  const [active, setActive] = useState(true); const [pinned, setPinned] = useState(false);
  const [pinRequired, setPinRequired] = useState(false); const [pinOrder, setPinOrder] = useState("0");
  const [priorityDraft, setPriorityDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const inFlight = useRef(false); const generation = useRef(0);
  const scrollRef = useRef<ScrollView | null>(null);
  function scrollFocusedInputIntoView(event: any) {
    requestAnimationFrame(() => scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(event.nativeEvent.target, 120, true));
  }
  const load = useCallback(async () => {
    const request = ++generation.current; setLoading(true); setError("");
    try {
      const user = await getAdminUser();
      if (user?.role?.toUpperCase() !== "ADMIN") { router.replace("/home"); return; }
      const data = await adminRequest(`/api/admin/system-notifications?audience=${audience}&limit=200`);
      if (generation.current === request) setItems(data.items || []);
    } catch (e: any) { if (generation.current === request) setError(e.message); }
    finally { if (generation.current === request) setLoading(false); }
  }, [audience]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  async function mutate(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError("");
    try { await action(); await load(); }
    catch (e: any) { setError(e.message || "Chưa lưu được thông báo."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  function create() {
    if (!title.trim() || !message.trim()) { setError("Vui lòng nhập tiêu đề và nội dung."); return; }
    void mutate(async () => {
      const order = Number(pinOrder || 0);
      if (!Number.isInteger(order) || order < 0 || order > 9999) throw new Error("Thứ tự ghim phải là số nguyên từ 0 đến 9999.");
      await adminRequest("/api/admin/system-notifications", { method: "POST", body: JSON.stringify({ audience, title: title.trim(), message: message.trim(), isActive: active, isPinnedByDefault: pinned || pinRequired, isPinRequired: pinRequired, pinOrder: order }) });
      Alert.alert("Đã lưu", active ? "Đã gửi thông báo." : "Đã lưu thông báo ở trạng thái tắt.");
      setTitle(""); setMessage(""); setActive(true); setPinned(false); setPinRequired(false); setPinOrder("0");
    });
  }
  function update(item: Notice, changes: { isActive?: boolean; isPinnedByDefault?: boolean; isPinRequired?: boolean; pinOrder?: number }) {
    void mutate(async () => { await adminRequest(`/api/admin/system-notifications/${encodeURIComponent(item.id)}`, { method: "PATCH", body: JSON.stringify(changes) }); });
  }
  function savePriority(item: Notice) {
    const value = Number(priorityDraft[item.id] ?? item.pinOrder ?? 0);
    if (!Number.isInteger(value) || value < 0 || value > 9999) { setError("Thứ tự ghim phải là số nguyên từ 0 đến 9999."); return; }
    update(item, { pinOrder: value });
    setPriorityDraft(current => ({ ...current, [item.id]: String(value) }));
  }
  const button = (label: string, onPress: () => void, disabled = busy) => <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: "center", padding: 10, opacity: disabled ? 0.5 : 1 }}><Text style={{ color: "#1565c0", fontWeight: "700" }}>{label}</Text></Pressable>;
  const toggle = (label: string, value: boolean, onValueChange: (value: boolean) => void, disabled = false) => <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}><Text style={{ flex: 1 }}>{label}</Text><Switch accessibilityLabel={label} disabled={busy || disabled} value={value} onValueChange={onValueChange} /></View>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: "#f3f4f6" }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      {button("← Trang chủ", () => router.back())}
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Thông báo hệ thống</Text>
      <View style={{ flexDirection: "row", gap: 12 }}>{button(audience === "DRIVER" ? "✓ Tài xế" : "Tài xế", () => setAudience("DRIVER"))}{button(audience === "RIDER" ? "✓ Khách hàng" : "Khách hàng", () => setAudience("RIDER"))}</View>
      <View style={{ padding: 16, backgroundColor: "white", borderRadius: 12, gap: 12 }}>
        <Text style={{ fontSize: 18, fontWeight: "700" }}>Tạo thông báo mới</Text>
        <TextInput accessibilityLabel="Tiêu đề" placeholder="Tiêu đề" value={title} onChangeText={setTitle} onFocus={scrollFocusedInputIntoView} editable={!busy} style={{ borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 12 }} />
        <TextInput accessibilityLabel="Nội dung" placeholder="Nội dung" multiline value={message} onChangeText={setMessage} onFocus={scrollFocusedInputIntoView} editable={!busy} style={{ borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 12, minHeight: 120, textAlignVertical: "top" }} />
        {toggle("Kích hoạt ngay", active, setActive)}
        {toggle("Ghim mặc định cho người nhận", pinned, setPinned)}
        {toggle("Ghim bắt buộc (không thể bỏ ghim)", pinRequired, value => { setPinRequired(value); if (value) setPinned(true); })}
        <Text>Ưu tiên ghim (số lớn hơn hiển thị trước)</Text>
        <TextInput accessibilityLabel="Ưu tiên ghim" keyboardType="number-pad" value={pinOrder} onChangeText={setPinOrder} onFocus={scrollFocusedInputIntoView} editable={!busy} style={{ borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 12 }} />
        <Text style={{ color: "#6b7280" }}>Có thể bật ghim mặc định để người nhận tự bỏ ghim, hoặc bật ghim bắt buộc để giữ thông báo luôn được ghim. Đổi ghim không gửi lại thông báo push.</Text>
        {button(active ? "Gửi thông báo" : "Lưu thông báo", create)}
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: "#b91c1c" }}>{error}</Text>}
      {button("Làm mới", () => void load(), busy || loading)}
      {loading ? <ActivityIndicator /> : !items.length ? <Text>Chưa có thông báo.</Text> : items.map(item => <View key={item.id} style={{ padding: 16, gap: 8, backgroundColor: "white", borderRadius: 12 }}>
        <Text style={{ fontWeight: "800", fontSize: 16 }}>{item.isPinnedByDefault ? "📌 " : ""}{item.title}</Text>
        <Text style={{ color: "#6b7280" }}>{new Date(item.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}</Text>
        <Text numberOfLines={expanded[item.id] ? undefined : 3} style={{ lineHeight: 23 }}>{item.message}</Text>
        {button(expanded[item.id] ? "Thu gọn" : "Xem thêm", () => setExpanded(current => ({ ...current, [item.id]: !current[item.id] })))}
        {toggle("Kích hoạt thông báo", item.isActive, value => update(item, { isActive: value }))}
        {toggle("Ghim mặc định", item.isPinnedByDefault, value => update(item, { isPinnedByDefault: value }), item.isPinRequired)}
        {toggle("Ghim bắt buộc", item.isPinRequired, value => update(item, { isPinRequired: value }))}
        <Text>Ưu tiên ghim (số lớn hơn hiển thị trước)</Text>
        <TextInput accessibilityLabel="Ưu tiên ghim thông báo" keyboardType="number-pad" value={priorityDraft[item.id] ?? String(item.pinOrder ?? 0)} onChangeText={value => setPriorityDraft(current => ({ ...current, [item.id]: value }))} onFocus={scrollFocusedInputIntoView} editable={!busy} style={{ borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 12 }} />
        {button("Lưu thứ tự ghim", () => savePriority(item))}
      </View>)}
    </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
