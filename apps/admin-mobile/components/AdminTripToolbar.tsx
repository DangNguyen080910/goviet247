import { createContext, useContext, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import ClearableSearchInput from "../../mobile-chat/ClearableSearchInput";
import Modal from "../../mobile-chat/SafeAreaModal";
import TripSortPicker from "../../mobile-chat/TripSortPicker";
import { TRIP_SORT_OPTIONS } from "../../api/src/shared/tripListSort.js";
import { vietnamToday } from "../services/adminCommissionApi";
import { dateRange, displayDate, parseDateRange, type TripDates } from "../utils/tripFilterDates";

export const InboxCount = createContext(0);
const extra: [string, string][] = [
  ["accepted:desc", "Nhận chuyến gần nhất"],
  ["cancelledAt:desc", "Hủy gần nhất"],
  ["verified:desc", "Duyệt gần nhất"],
];

export function TripHeader({ title, back }: { title: string; back: () => void }) {
  const count = useContext(InboxCount);
  return <View style={s.header}>
    <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={s.icon}>
      <Ionicons name="arrow-back" size={24} color="#1d4ed8" />
    </Pressable>
    <Text accessibilityRole="header" style={s.title}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`Tin nhắn chuyến, ${count} chưa đọc`}
      onPress={() => router.push("/trip-chat" as any)} style={s.icon}>
      <Ionicons name="chatbubbles-outline" size={25} color="#1d4ed8" />
      {count > 0 && <Text style={s.badge}>{count > 99 ? "99+" : count}</Text>}
    </Pressable>
  </View>;
}

type Props = {
  search: string; onSearch: (text: string) => void;
  pager: { dates: TripDates; setDates: (range: TripDates) => void; sort: string; setSort: (value: string) => void };
};

export function TripToolbar({ search, onSearch, pager }: Props) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [error, setError] = useState(false);
  const { dateFrom, dateTo } = pager.dates;
  const today = vietnamToday();
  const todayOnly = dateFrom === today && dateTo === today;
  const filtered = !!(dateFrom || dateTo);
  const summary = dateFrom === dateTo ? displayDate(dateFrom)
    : [dateFrom && "Từ " + displayDate(dateFrom), dateTo && "Đến " + displayDate(dateTo)].filter(Boolean).join(" · ");
  const sortLabel = [...TRIP_SORT_OPTIONS, ...extra].find(([key]) => key === pager.sort)?.[1];

  function showDates() {
    Keyboard.dismiss();
    setFrom(displayDate(dateFrom));
    setTo(displayDate(dateTo));
    setError(false);
    setOpen(true);
  }
  function apply(range: TripDates) {
    Keyboard.dismiss();
    setOpen(false);
    if (dateFrom !== range.dateFrom || dateTo !== range.dateTo) pager.setDates(range);
  }
  function submit() {
    const range = parseDateRange(from, to);
    if (range) apply(range);
    else setError(true);
  }
  function action(label: string, press: () => void, selected = false) {
    return <Pressable accessibilityRole="button" accessibilityState={{ selected }}
      style={[s.action, selected && s.selected]} onPress={press}>
      <Text style={[s.blue, selected && s.white]}>{label}</Text>
    </Pressable>;
  }

  return <View style={s.tools}>
    <ClearableSearchInput value={search} onChangeText={onSearch} accessibilityLabel="Tìm chuyến"
      placeholder="Tìm mã chuyến, tên, số điện thoại…" placeholderTextColor="#64748b"
      autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={s.input} />
    <View style={s.row}>
      {action("Hôm nay", () => apply(dateRange(vietnamToday(), "today")), todayOnly)}
      {action("Bộ lọc", showDates, filtered && !todayOnly)}
      <TripSortPicker compact value={pager.sort} onChange={pager.setSort} extra={extra} />
    </View>
    {(filtered || pager.sort !== "created:desc") && <View style={s.row}>
      <Text style={s.summary}>{[summary, pager.sort !== "created:desc" && sortLabel].filter(Boolean).join(" · ")}</Text>
      {filtered && <Pressable accessibilityRole="button" onPress={() => apply({dateFrom:"",dateTo:""})} hitSlop={6}>
        <Text style={s.blue}>Xóa ngày</Text>
      </Pressable>}
    </View>}
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <KeyboardAvoidingView style={s.scrim} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={s.panel}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12}}>
            <Text style={s.heading}>Lọc theo ngày đón</Text>
            <View style={s.row}>
              {action("Hôm nay", () => apply(dateRange(vietnamToday(), "today")))}
              {action("Ngày mai", () => apply(dateRange(vietnamToday(), "tomorrow")))}
              {action("7 ngày tới", () => apply(dateRange(vietnamToday(), "week")))}
            </View>
            <Text style={s.fieldLabel}>Từ ngày</Text>
            <TextInput accessibilityLabel="Từ ngày" style={s.input} value={from} placeholder="DD/MM/YYYY"
              placeholderTextColor="#64748b" onChangeText={v => {setFrom(v);setError(false);}} />
            <Text style={s.fieldLabel}>Đến ngày</Text>
            <TextInput accessibilityLabel="Đến ngày" style={s.input} value={to} placeholder="DD/MM/YYYY"
              placeholderTextColor="#64748b" onChangeText={v => {setTo(v);setError(false);}} onSubmitEditing={submit} />
            {error && <Text style={{color:"#b91c1c"}}>Kiểm tra ngày theo DD/MM/YYYY. Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</Text>}
            <View style={s.row}>
              {action("Hủy", () => setOpen(false))}
              {action("Xóa lọc", () => apply({dateFrom:"",dateTo:""}))}
              {action("Áp dụng", submit, true)}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </View>;
}

const s = StyleSheet.create({
  header:{ flexDirection:"row", alignItems:"center", marginBottom:6, gap:4 },
  icon:{ width:44, height:44, alignItems:"center", justifyContent:"center" },
  title:{ flex:1, fontSize:18, fontWeight:"800", textAlign:"center", color:"#0f172a" },
  badge:{ position:"absolute", top:0, right:0, backgroundColor:"#b91c1c", color:"#fff", fontWeight:"700", fontSize:11, paddingHorizontal:5, borderRadius:10, lineHeight:18, overflow:"hidden" },
  tools:{ gap:8, paddingTop:2 },
  row:{ flexDirection:"row", gap:6, alignItems:"center" },
  action:{ flex:1, minHeight:44, justifyContent:"center", alignItems:"center", padding:4, backgroundColor:"#fff", borderWidth:1, borderColor:"#cbd5e1", borderRadius:10 },
  selected:{ backgroundColor:"#1d4ed8", borderColor:"#1d4ed8" },
  blue:{ color:"#1d4ed8", fontWeight:"700", fontSize:14, textAlign:"center" },
  white:{ color:"#fff" },
  input:{ backgroundColor:"#fff", color:"#0f172a", borderWidth:1, borderColor:"#cbd5e1", borderRadius:12, minHeight:44, paddingHorizontal:12, paddingVertical:8, fontSize:15 },
  fieldLabel:{ color:"#334155", fontWeight:"600" },
  summary:{ flex:1, color:"#334155", fontSize:13 },
  scrim:{ flex:1, justifyContent:"center", padding:16, backgroundColor:"rgba(15,23,42,0.5)" },
  panel:{ backgroundColor:"#fff", borderRadius:18, maxHeight:"88%" },
  heading:{ fontSize:19, fontWeight:"800", color:"#0f172a" },
});
