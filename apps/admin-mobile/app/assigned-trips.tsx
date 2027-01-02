import { AddressRow } from "../components/CopyAddress";
import TripSortPicker from "../../mobile-chat/TripSortPicker";
import AdminTripLoadMore, {AdminTripDateFilter} from "../components/AdminTripLoadMore";
import {useAdminTripPaging} from "../services/adminTripPaging";
import Modal from "../../mobile-chat/SafeAreaModal";
import { connectAdminSocket } from "../services/adminSocket";
import { canAdminCompleteTrip, isAwaitingPartnerCompletion, PARTNER_COMPLETION_CONFIRMATION, PARTNER_COMPLETION_LABEL } from "../../api/src/shared/partnerTripCompletion.js";
import { driverVehicleSummary } from "../../api/src/shared/driverVehicleSummary.js";
import TripVehicleInfo from "../components/TripVehicleInfo";
import TripVehicleButton from "../components/TripVehicleButton";
import TripHistoryButton from "../components/TripHistoryButton";
import { tripDestinationPoints } from '../../api/src/shared/tripRoute.js';
import ClearableSearchInput from "../../mobile-chat/ClearableSearchInput";
import { getAdminUser } from "../services/storage";
import {flushDriverNoteDraft} from "../../mobile-chat/driverNoteDrafts.js";
import { useTripChatNavigation } from '../services/useTripChatNavigation';
import { TripChatButton } from "../services/tripChat";
import TripDriverNoteEditor from "../components/TripDriverNoteEditor";
import TripMoney from "../components/TripMoney";
import TourServiceSummary from "../components/TourServiceSummary";
// Path: goviet247/apps/admin-mobile/app/assigned-trips.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import TripCode from "../components/TripCode";
import { formatScheduleInput, scheduleInputToIso } from "../utils/tripTime";
import {
  AssignedTripDetail,
  AssignedTripItem,
  AssignedTripsTabStatus,
  cancelAssignedTrip,
  changeAssignedTripStatus,
  fetchAssignedTripDetail,
  fetchAssignedTripsPage,
  updateAssignedTripSchedule,
} from "../services/assignedTripsApi";

type TabItem = {
  key: AssignedTripsTabStatus;
  label: string;
};

const TABS: TabItem[] = [
  { key: "ACCEPTED", label: "Chưa liên hệ khách" },
  { key: "CONTACTED", label: "Chưa đón khách" },
  { key: "IN_PROGRESS", label: "Đang trên hành trình" },
  { key: "COMPLETED", label: "Đã hoàn thành" },
  { key: "CANCELLED", label: "Đã huỷ" },
];

function formatDateTime(value?: string | null) {
  if (!value) return "--";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatCarType(value?: string | null) {
  const type = String(value || "").toUpperCase();

  switch (type) {
    case "CAR_4":
      return "4 chỗ";

    case "CAR_5":
      return "5 chỗ";

    case "CAR_7":
      return "7 chỗ";

    case "CAR_16":
      return "16 chỗ";

    default:
      return value || "--";
  }
}

function formatFuelPreference(value?: string | null) {
  switch (String(value || "ANY").toUpperCase()) {
    case "ELECTRIC":
      return "Xe điện";
    case "GASOLINE":
      return "Xe xăng";
    case "ANY":
    default:
      return "Không yêu cầu";
  }
}

function formatDistanceKm(value?: number | null) {
  if (value == null) return "--";

  return `${Number(value).toLocaleString("vi-VN")} km`;
}

function formatMinutesToHours(minutes?: number | null) {
  if (minutes == null) return "--";

  const totalMinutes = Number(minutes);

  const hours = Math.floor(totalMinutes / 60);
  const remainMinutes = totalMinutes % 60;

  if (hours <= 0) {
    return `${remainMinutes} phút`;
  }

  if (remainMinutes <= 0) {
    return `${hours} giờ`;
  }

  return `${hours} giờ ${remainMinutes} phút`;
}

function getReturnTimeStatusText(returnTime?: string | null) {
  if (!returnTime) return null;

  const returnDate = new Date(returnTime);

  if (Number.isNaN(returnDate.getTime())) {
    return null;
  }

  const now = new Date();

  const diffMs = returnDate.getTime() - now.getTime();

  const isOverdue = diffMs < 0;

  const absMinutes = Math.floor(Math.abs(diffMs) / (1000 * 60));

  const days = Math.floor(absMinutes / (60 * 24));
  const hours = Math.floor((absMinutes % (60 * 24)) / 60);
  const minutes = absMinutes % 60;

  const parts: string[] = [];

  if (days > 0) {
    parts.push(`${days} ngày`);
  }

  if (hours > 0) {
    parts.push(`${hours} giờ`);
  }

  if (minutes > 0 || parts.length === 0) {
    parts.push(`${minutes} phút`);
  }

  const timeText = parts.join(" ");

  if (isOverdue) {
    return `⚠️ Quá giờ về ${timeText}`;
  }

  return `Còn ~${timeText} tới giờ về`;
}

function getStatusLabel(status?: string | null) {
  switch (String(status || "").toUpperCase()) {
    case "ACCEPTED":
      return "CHƯA LIÊN HỆ";
    case "CONTACTED":
      return "CHƯA ĐÓN KHÁCH";
    case "IN_PROGRESS":
      return "ĐANG HÀNH TRÌNH";
    case "COMPLETED":
      return "HOÀN THÀNH";
    case "CANCELLED":
      return "ĐÃ HUỶ";
    default:
      return status || "--";
  }
}

function getTripTypeLabel(
  tripType: string | null | undefined,
  returnTime?: string | null,
) {
  const type = String(tripType || "").toUpperCase();

  if (type === "ROUND_TRIP") return "Khứ hồi";
  if (type === "ONE_WAY") return "Một chiều";

  return returnTime ? "Khứ hồi" : "Một chiều";
}

function getAssignedTripOriginLabel(cancelReason?: string | null) {
  const reason = String(cancelReason || "")
    .trim()
    .toLowerCase();

  if (reason.includes("driver") || reason.includes("tài xế")) {
    return "Tài xế huỷ";
  }

  return "Mới";
}


function getNextActionConfig(tab: AssignedTripsTabStatus) {
  switch (tab) {
    case "ACCEPTED":
      return {
        toStatus: "CONTACTED" as const,
        buttonLabel: 'Chuyển qua "Chưa đón khách"',
        modalTitle: "Xác nhận chuyển trạng thái",
        placeholder: "Nhập ghi chú, ví dụ: tài xế đã liên hệ khách.",
      };

    case "CONTACTED":
      return {
        toStatus: "IN_PROGRESS" as const,
        buttonLabel: 'Chuyển qua "Đang trên hành trình"',
        modalTitle: "Xác nhận chuyển trạng thái",
        placeholder: "Nhập ghi chú, ví dụ: đã đón khách và bắt đầu đi.",
      };

    case "IN_PROGRESS":
      return {
        toStatus: "COMPLETED" as const,
        buttonLabel: 'Chuyển qua "Đã hoàn thành"',
        modalTitle: "Xác nhận hoàn thành chuyến",
        placeholder: "Nhập ghi chú, ví dụ: đã trả khách thành công.",
      };

    default:
      return null;
  }
}

function canCancelTrip(tab: AssignedTripsTabStatus) {
  return tab === "ACCEPTED" || tab === "CONTACTED";
}

function removeTripFromList(
  list: AssignedTripItem[],
  tripId: string,
): AssignedTripItem[] {
  return list.filter((item) => item.id !== tripId);
}

async function copyPhoneToClipboard(phone?: string | null) {
  const value = String(phone || "").trim();

  if (!value || value === "-") {
    Alert.alert("Không có số điện thoại", "Không có số điện thoại để copy.");
    return;
  }

  await Clipboard.setStringAsync(value);
  Alert.alert("Đã copy", `Đã copy số điện thoại: ${value}`);
}

export default function AssignedTripsScreen() {
  const detailScrollRef = useRef<ScrollView>(null);
  const params = useLocalSearchParams<{ tab?: string; tripId?: string; focusRequest?: string }>();
  const requestedTab = String(params.tab || "").toUpperCase();
  const initialTab = TABS.some((item) => item.key === requestedTab)
    ? (requestedTab as AssignedTripsTabStatus)
    : "ACCEPTED";
  const [tab, setTab] = useState<AssignedTripsTabStatus>(initialTab);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [items, setItems] = useState<AssignedTripItem[]>([]);
  const [errorText, setErrorText] = useState("");
  const detailLoadVersion = useRef(0);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [lastOpenedTripId,setLastOpenedTripId]=useState("");
  const [selectedTripId, setSelectedTripId] = useState("");
  const [selectedTripDetail, setSelectedTripDetail] =
    useState<AssignedTripDetail | null>(null);

  const [canRollback, setCanRollback] = useState(false);
  const [rollbackTarget, setRollbackTarget] = useState<"ACCEPTED" | "CONTACTED" | null>(null);

  useEffect(() => {
    let active = true;
    getAdminUser().then((user) => {
      if (active) setCanRollback(user?.role === "ADMIN");
    }).catch(() => {
      if (active) setCanRollback(false);
    });
    return () => { active = false; };
  }, []);

  const [changeStatusSubmitting, setChangeStatusSubmitting] = useState(false);
  const [statusNote, setStatusNote] = useState("");

  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [hidePreviousDriver, setHidePreviousDriver] = useState(true);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelOrigin, setCancelOrigin] = useState<"CUSTOMER" | "DRIVER" | "">("");
  const [cancelResolution, setCancelResolution] = useState<
    "REFUND_AND_CANCEL" | "REFUND_AND_REVIEW" | "PENALTY_AND_REVIEW" | "PENALTY_AND_CANCEL" | ""
  >("");
  const [scheduleEditing, setScheduleEditing] = useState(false);
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [pickupTimeInput, setPickupTimeInput] = useState("");
  const [returnTimeInput, setReturnTimeInput] = useState("");

  function keepDetailActionsVisible() {
    setTimeout(() => detailScrollRef.current?.scrollToEnd({ animated: true }), 250);
  }

  const pager=useAdminTripPaging(tab,searchText,query=>fetchAssignedTripsPage(tab,query),{setItems,setLoading,setRefreshing,setError:setErrorText});
  const loadData=useCallback((_status:AssignedTripsTabStatus,refresh=false)=>pager.reload(refresh),[pager.reload]);
  useEffect(()=>{void loadData(tab);},[tab,loadData]);

  useEffect(() => {
    if (TABS.some((item) => item.key === requestedTab)) {
      setTab(requestedTab as AssignedTripsTabStatus);
    }
  }, [requestedTab]);

  useEffect(() => {
    let active = true;
    let refreshVersion = 0;
    let timer:ReturnType<typeof setTimeout>|undefined;

    function refresh(payload?: { tripId?: string; fromStatus?:string;toStatus?:string;status?:string }) {
      if (!active) return;
      const known=[payload?.fromStatus,payload?.toStatus,payload?.status].filter(Boolean);
      if(!known.length||known.includes(tab)){clearTimeout(timer);timer=setTimeout(()=>void loadData(tab,true),200);}
      if (!detailOpen || !selectedTripId || (payload?.tripId && payload.tripId !== selectedTripId)) return;

      const request = ++refreshVersion;
      void fetchAssignedTripDetail(selectedTripId).then(detail => {
        if (active && request === refreshVersion) setSelectedTripDetail(detail);
      }).catch(error => console.warn("Không thể làm mới trạng thái chuyến.", error));
    }

    let socket: Awaited<ReturnType<typeof connectAdminSocket>> | undefined;
    void connectAdminSocket().then(connection => {
      if (!active) return;
      socket = connection;
      socket.on("admin:trip_status_changed", refresh);
      socket.on("admin:trip_cancelled", refresh);
      socket.on("admin:trip_manual_adjusted", refresh);
      socket.on("connect", refresh);
      if (socket.connected && detailOpen) refresh({ tripId: selectedTripId });
    }).catch(error => console.warn("Không thể nhận trạng thái chuyến theo thời gian thực.", error));

    return () => {
      active = false;clearTimeout(timer);
      socket?.off("admin:trip_status_changed", refresh);
      socket?.off("admin:trip_cancelled", refresh);
      socket?.off("admin:trip_manual_adjusted", refresh);
      socket?.off("connect", refresh);
    };
  }, [tab, loadData, detailOpen, selectedTripId]);

  async function openTripDetail(tripId: string) {
    const request = ++detailLoadVersion.current;
    try {
      setCancelOrigin("");
      setCancelReason("");
      setCancelResolution("");
      setHidePreviousDriver(true);
      setLastOpenedTripId(tripId);
      setSelectedTripId(tripId);
      setDetailOpen(true);
      setDetailLoading(true);
      setSelectedTripDetail(null);
      setRollbackTarget(null);
      setStatusNote("");

      const detail = await fetchAssignedTripDetail(tripId);
      if (request !== detailLoadVersion.current) return;
      setSelectedTripDetail(current => current?.id === detail.id && current.updatedAt &&
        (!detail.updatedAt || current.updatedAt >= detail.updatedAt) ? current : detail);
      setScheduleEditing(false);
      setPickupTimeInput(formatScheduleInput(detail.pickupTime));
      setReturnTimeInput(formatScheduleInput(detail.returnTime));
    } catch (error) {
      if (request !== detailLoadVersion.current) return;
      console.error("fetchAssignedTripDetail error:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Không tải được chi tiết chuyến.";

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(message);
      } else {
        Alert.alert("Lỗi", message);
      }
    } finally {
      if (request === detailLoadVersion.current) setDetailLoading(false);
    }
  }

  useEffect(()=>{if(params.tripId)void openTripDetail(String(params.tripId));},[params.tripId,params.focusRequest]);

  async function submitScheduleUpdate() {
    const pickupTime = scheduleInputToIso(pickupTimeInput, selectedTripDetail?.pickupTime);
    const isRoundTrip = getTripTypeLabel(
      selectedTripDetail?.tripType,
      selectedTripDetail?.returnTime,
    ) === "Khứ hồi";
    const returnTime = returnTimeInput.trim()
      ? scheduleInputToIso(returnTimeInput, selectedTripDetail?.returnTime)
      : null;

    if (!pickupTime) {
      Alert.alert("Giờ đón không hợp lệ", "Nhập theo định dạng DD/MM/YYYY HH:mm.");
      return;
    }
    if (isRoundTrip && !returnTime) {
      Alert.alert("Giờ về không hợp lệ", "Chuyến khứ hồi cần giờ về theo định dạng DD/MM/YYYY HH:mm.");
      return;
    }
    if (returnTime && new Date(returnTime) <= new Date(pickupTime)) {
      Alert.alert("Giờ về không hợp lệ", "Giờ về phải sau giờ đón.");
      return;
    }

    try {
      setScheduleSubmitting(true);
      await updateAssignedTripSchedule(selectedTripId, pickupTime, returnTime);
      setSelectedTripDetail((current) =>
        current
          ? { ...current, pickupTime, returnTime, updatedAt: new Date().toISOString() }
          : current,
      );
      setScheduleEditing(false);
      Alert.alert("Thành công", "Đã cập nhật giờ đón, giờ về.");
      void loadData(tab, true);
    } catch (error) {
      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể cập nhật giờ chuyến.",
      );
    } finally {
      setScheduleSubmitting(false);
    }
  }

  async function closeTripDetail() {
    try{await flushDriverNoteDraft(selectedTripId);}catch(error:any){Alert.alert("Chưa lưu được ghi chú",error.message);return false;}
    setCancelOrigin("");
    setCancelReason("");
    setCancelResolution("");
    setHidePreviousDriver(true);
    detailLoadVersion.current++;
    setDetailOpen(false);
    setDetailLoading(false);
    setSelectedTripId("");
    setSelectedTripDetail(null);
  }

  async function submitChangeStatus() {
    const action = actionConfig;
    if (!action) return;

    const trimmedNote = statusNote.trim();
    if (!trimmedNote) {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert("Vui lòng nhập ghi chú.");
      } else {
        Alert.alert("Thiếu ghi chú", "Vui lòng nhập ghi chú.");
      }
      return;
    }

    try {
      setChangeStatusSubmitting(true);

      const currentTripId = selectedTripId;

      await changeAssignedTripStatus(
        currentTripId,
        action.toStatus,
        trimmedNote,
      );

      setItems((prev) => removeTripFromList(prev, currentTripId));

      setSelectedTripId("");
      setStatusNote("");

      if (detailOpen && currentTripId) {
        closeTripDetail();
      }

      loadData(tab, true).catch((error) => {
        console.error(
          "reload assigned trips after change status error:",
          error,
        );
      });

      const successMessage = "Cập nhật trạng thái chuyến thành công.";

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(successMessage);
      } else {
        Alert.alert("Thành công", successMessage);
      }
    } catch (error) {
      console.error("changeAssignedTripStatus error:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Không thể cập nhật trạng thái chuyến.";

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(message);
      } else {
        Alert.alert("Lỗi", message);
      }
    } finally {
      setChangeStatusSubmitting(false);
    }
  }

  async function submitCancelTrip() {
    const trimmedReason = cancelReason.trim();

    if (!cancelOrigin) {
      Alert.alert("Thiếu thông tin", "Chọn khách huỷ hay tài xế huỷ để Sổ Sách ghi đúng.");
      return;
    }

    if (!cancelResolution) {
      Alert.alert("Thiếu thông tin", "Chọn cách xử lý huỷ chuyến.");
      return;
    }

    if (!trimmedReason) {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert("Vui lòng nhập lý do huỷ chuyến.");
      } else {
        Alert.alert("Thiếu lý do", "Vui lòng nhập lý do huỷ chuyến.");
      }
      return;
    }

    try {
      setCancelSubmitting(true);

      const currentTripId = selectedTripId;
      const currentCancelOrigin = cancelOrigin;
      const currentCancelResolution = cancelResolution;

      const result = await cancelAssignedTrip(
        currentTripId,
        trimmedReason,
        currentCancelOrigin,
        currentCancelResolution === "PENALTY_AND_CANCEL" || currentCancelResolution === "REFUND_AND_REVIEW"
          ? currentCancelResolution
          : undefined,
        currentCancelResolution === "PENALTY_AND_REVIEW" || currentCancelResolution === "REFUND_AND_REVIEW"
          ? hidePreviousDriver
          : undefined,
      );

      setItems((prev) => removeTripFromList(prev, currentTripId));

      setSelectedTripId("");
      setCancelReason("");
      setCancelOrigin("");
      setCancelResolution("");
      setHidePreviousDriver(true);

      if (detailOpen && currentTripId) {
        closeTripDetail();
      }

      loadData(tab, true).catch((error) => {
        console.error("reload assigned trips after cancel trip error:", error);
      });

      const successMessage =
        currentCancelResolution === "PENALTY_AND_REVIEW"
          ? "Đã gỡ tài xế, ghi nhận phạt từ khoản đã giữ và đưa chuyến về Chờ duyệt tìm tài xế khác. Ví không bị trừ thêm."
          : result?.message || "Đã huỷ chuyến.";

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(successMessage);
      } else {
        Alert.alert("Thành công", successMessage);
      }
    } catch (error) {
      console.error("cancelAssignedTrip error:", error);

      const message =
        error instanceof Error ? error.message : "Không thể huỷ chuyến.";

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(message);
      } else {
        Alert.alert("Lỗi", message);
      }
    } finally {
      setCancelSubmitting(false);
    }
  }

  const detailStatus = (selectedTripDetail?.status || tab) as AssignedTripsTabStatus;
  const actionConfig = useMemo(() => {
    if (canRollback && rollbackTarget) {
      return {
        toStatus: rollbackTarget,
        buttonLabel: rollbackTarget === "CONTACTED"
          ? 'Trở về "Chưa đón khách"'
          : 'Trở về "Chưa liên hệ khách"',
        modalTitle: "Xác nhận đưa chuyến về trạng thái trước",
        placeholder: "Nhập lý do, ví dụ: tài xế bấm nhầm trạng thái.",
      };
    }
    if (detailStatus === "IN_PROGRESS" && !canAdminCompleteTrip(selectedTripDetail, canRollback)) return null;
    return getNextActionConfig(detailStatus);
  }, [canRollback, rollbackTarget, detailStatus, selectedTripDetail]);
  const listActionConfig = getNextActionConfig(tab);

  const filteredItems=items;

  const {openChatFromDetail, onChatDetailDismiss} = useTripChatNavigation(closeTripDetail);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.replace("/home")}
          >
            <Text style={styles.backButtonText}>←</Text>
          </Pressable>

          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>Chuyến Tài Xế Đã Nhận</Text>
            <Text style={styles.subtitle}>
              Quản lý các chuyến theo trạng thái
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          style={styles.tabsScroll}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {TABS.map((item) => {
            const active = item.key === tab;

            return (
              <Pressable
                key={item.key}
                style={[styles.tabButton, active && styles.tabButtonActive]}
                onPress={() => setTab(item.key)}
              >
                <Text
                  style={[
                    styles.tabButtonText,
                    active && styles.tabButtonTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.searchWrap}>
          <ClearableSearchInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Tìm mã chuyến, khách hàng, tài xế..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
        <AdminTripDateFilter onApply={pager.setDates}/>
        <TripSortPicker value={pager.sort} onChange={pager.setSort} extra={[["accepted:desc","Nhận chuyến gần nhất"],["cancelled:desc","Hủy gần nhất"],["verified:desc","Duyệt gần nhất"]]}/>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#f97316" />
            <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
          </View>
        ) : (
          <FlatList
            key={pager.key}
            maintainVisibleContentPosition={{minIndexForVisible: 0}}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            data={filteredItems}
            keyExtractor={item=>item.id}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>loadData(tab,true)}/>}
            onEndReached={()=>{if(!pager.pageError)void pager.loadMore();}}
            onEndReachedThreshold={0.35}
            ListEmptyComponent={<View style={styles.messageCard}><Text style={styles.emptyText}>{errorText||"Không có chuyến nào."}</Text></View>}
            ListFooterComponent={<AdminTripLoadMore meta={pager.meta} loading={pager.moreLoading} error={pager.pageError} count={items.length} onMore={()=>void pager.loadMore()} onRetry={()=>void pager.retry()}/>}
            renderItem={({item})=>(

              <View key={item.id} style={[styles.card,lastOpenedTripId===item.id&&{borderColor:"#2563eb",backgroundColor:"#eff6ff"}]}>
                <View style={styles.cardHeader}>

                  <TripCode tripId={item.id} />
                  <TripHistoryButton tripId={item.id} /><TripVehicleButton tripId={item.id}/>
                  <View style={styles.statusChip}>
                    <Text style={styles.statusChipText}>
                      {isAwaitingPartnerCompletion(item) ? PARTNER_COMPLETION_LABEL : getStatusLabel(item.status)}
                    </Text>
                  </View>
                </View>
                <TripChatButton tripId={item.id} onOpen={()=>{setLastOpenedTripId(item.id);router.push(`/trip-chat?tripId=${encodeURIComponent(item.id)}` as any);}} />

                <View style={styles.infoBlock}>
                  <Text style={styles.label}>Khách hàng</Text>
                  <View style={styles.phoneValueRow}>
                    <Text style={[styles.value, styles.phoneValueText]}>
                      {item.riderName || "--"}
                      {item.riderPhone ? ` • ${item.riderPhone}` : ""}
                    </Text>

                    {item.riderPhone ? (
                      <Pressable
                        style={styles.copyPhoneButton}
                        onPress={() => copyPhoneToClipboard(item.riderPhone)}
                      >
                        <Text style={styles.copyPhoneButtonText}>Copy</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <View style={styles.infoBlock}>
                  <Text style={styles.label}>Tài xế</Text>
                  <View style={styles.phoneValueRow}>
                    <Text style={[styles.value, styles.phoneValueText]}>
                      {item.driverName || "--"}
                      {item.driverPhone ? ` • ${item.driverPhone}` : ""}
                    </Text>

                    {item.driverPhone ? (
                      <Pressable
                        style={styles.copyPhoneButton}
                        onPress={() => copyPhoneToClipboard(item.driverPhone)}
                      >
                        <Text style={styles.copyPhoneButtonText}>Copy</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={styles.vehicleSummary}>{driverVehicleSummary(item)}</Text>
                </View>

                <TripVehicleInfo trip={item} />

                <View style={styles.infoBlock}>
                  <Text style={styles.label}>Điểm đón</Text>
                  <AddressRow address={item.pickupAddress}>
                    <Text style={styles.value}>{item.pickupAddress || "--"}</Text>
                  </AddressRow>
                </View>

                <View style={styles.infoBlock}>
                  <Text style={styles.label}>Điểm đến</Text>

                  {tripDestinationPoints(item)
                    .length > 0 ? (
                    tripDestinationPoints(item).map(
                      (point, index) => (
                        <AddressRow key={`${index}-${point.label}`} address={point.address}>
                          <Text style={styles.destinationItem}>{point.label}: {point.address}</Text>
                        </AddressRow>
                      ),
                    )
                  ) : (
                    <Text style={styles.value}>--</Text>
                  )}
                </View>

                <View style={styles.tripMetaGrid}>
                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Loại xe</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatCarType(item.carType)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Loại nhiên liệu</Text>
                    <Text style={styles.tripMetaValue}>
                      {formatFuelPreference(item.fuelPreference)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Quãng đường</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatDistanceKm(item.distanceKm)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>TG tài xế lái</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatMinutesToHours(item.totalDriveMinutes)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Tổng TG chuyến</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatMinutesToHours(item.estimatedDurationMinutes)}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoRow}>
                  <View style={styles.infoColumn}>
                    <Text style={styles.label}>Giờ đón</Text>
                    <Text style={styles.value}>
                      {formatDateTime(item.pickupTime)}
                    </Text>
                  </View>

                  <View style={styles.infoColumn}><TripMoney trip={item} /></View>
                </View>

                <View style={styles.infoRow}>
                  <View style={styles.infoColumn}>
                    <Text style={styles.label}>Giờ về</Text>

                    <Text style={styles.value}>
                      {formatDateTime(item.returnTime)}
                    </Text>

                    {item.returnTime ? (
                      <Text style={styles.returnTimeHint}>
                        {getReturnTimeStatusText(item.returnTime)}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.infoColumn}>
                    <Text style={styles.label}>Cập nhật</Text>

                    <Text style={styles.value}>
                      {formatDateTime(item.updatedAt)}
                    </Text>
                  </View>

                  {tab === "CANCELLED" ? (
                    <View style={styles.infoColumn}>
                      <Text style={styles.label}>Lý do huỷ</Text>

                      <Text style={styles.value}>
                        {item.cancelReason || "--"}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.cardActions}>
                  <Pressable
                    style={styles.detailButton}
                    onPress={() => openTripDetail(item.id)}
                  >
                    <Text style={styles.detailButtonText}>Xem chi tiết</Text>
                  </Pressable>

                  {listActionConfig && (listActionConfig.toStatus !== "COMPLETED" || canAdminCompleteTrip(item, canRollback)) ? (
                    <Pressable
                      style={styles.primaryActionButton}
                      onPress={() => {
                        setSelectedTripId(item.id);
                        setDetailOpen(true);
                        void openTripDetail(item.id);
                      }}
                    >
                      <Text style={styles.primaryActionButtonText}>
                        {listActionConfig.buttonLabel}
                      </Text>
                    </Pressable>
                  ) : null}

                  {canCancelTrip(tab) ? (
                    <Pressable
                      style={styles.dangerActionButton}
                      onPress={() => {
                        setSelectedTripId(item.id);
                        setDetailOpen(true);
                        void openTripDetail(item.id);
                      }}
                    >
                      <Text style={styles.dangerActionButtonText}>
                        Huỷ chuyến
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            )}
          />
        )}
      </View>
      <Modal
        visible={detailOpen}
        transparent
        animationType="fade"
        onRequestClose={closeTripDetail}
        onDismiss={onChatDetailDismiss}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "rgba(15, 23, 42, 0.45)" }}>
        <KeyboardAvoidingView
          style={[styles.modalOverlayCenter, { backgroundColor: "transparent" }]}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalSheetCentered}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chuyến #{selectedTripId.slice(-8)}</Text>
              <TripChatButton tripId={selectedTripId} label="Liên hệ" onOpen={() => openChatFromDetail(selectedTripId)} />
              <Pressable
                style={styles.modalCloseButton}
                onPress={closeTripDetail}
              >
                <Text style={styles.modalCloseButtonText}>Đóng</Text>
              </Pressable>
            </View>

            {detailLoading ? (
              <View style={styles.modalLoadingBox}>
                <ActivityIndicator size="large" color="#f97316" />
                <Text style={styles.loadingText}>Đang tải chi tiết...</Text>
              </View>
            ) : (
              <ScrollView
                ref={detailScrollRef}
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
              >
                <TourServiceSummary snapshot={selectedTripDetail?.destinationService} />
                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Mã chuyến</Text>

                  <TripCode tripId={selectedTripDetail?.id || selectedTripId} />
                  <TripHistoryButton tripId={selectedTripDetail?.id || selectedTripId} /><TripVehicleButton tripId={selectedTripDetail?.id || selectedTripId}/>
                </View>

                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Trạng thái</Text>
                  <Text style={styles.value}>
                    {selectedTripDetail && isAwaitingPartnerCompletion(selectedTripDetail) ? PARTNER_COMPLETION_LABEL : getStatusLabel(selectedTripDetail?.status)}
                  </Text>
                </View>

                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Khách hàng</Text>
                  <View style={styles.phoneValueRow}>
                    <Text style={[styles.value, styles.phoneValueText]}>
                      {selectedTripDetail?.riderName || "--"}
                      {selectedTripDetail?.riderPhone
                        ? ` • ${selectedTripDetail.riderPhone}`
                        : ""}
                    </Text>

                    {selectedTripDetail?.riderPhone ? (
                      <Pressable
                        style={styles.copyPhoneButton}
                        onPress={() =>
                          copyPhoneToClipboard(selectedTripDetail.riderPhone)
                        }
                      >
                        <Text style={styles.copyPhoneButtonText}>Copy</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Tài xế</Text>
                  <View style={styles.phoneValueRow}>
                    <Text style={[styles.value, styles.phoneValueText]}>
                      {selectedTripDetail?.driverName || "--"}
                      {selectedTripDetail?.driverPhone
                        ? ` • ${selectedTripDetail.driverPhone}`
                        : ""}
                    </Text>

                    {selectedTripDetail?.driverPhone ? (
                      <Pressable
                        style={styles.copyPhoneButton}
                        onPress={() =>
                          copyPhoneToClipboard(selectedTripDetail.driverPhone)
                        }
                      >
                        <Text style={styles.copyPhoneButtonText}>Copy</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={styles.vehicleSummary}>{driverVehicleSummary(selectedTripDetail)}</Text>
                </View>

                <TripVehicleInfo trip={selectedTripDetail} />

                <View style={[styles.modalInfoBlock, styles.highlightInfoBlock]}>
                  <Text style={styles.label}>Điểm đón</Text>
                  <AddressRow address={selectedTripDetail?.pickupAddress}>
                    <Text style={styles.value}>{selectedTripDetail?.pickupAddress || "--"}</Text>
                  </AddressRow>
                </View>

                <View style={[styles.modalInfoBlock, styles.highlightInfoBlock]}>
                  <Text style={styles.label}>Điểm đến</Text>

                  {tripDestinationPoints(selectedTripDetail).length > 0 ? (
                    tripDestinationPoints(selectedTripDetail).map((point, index) => (
                      <AddressRow key={`${index}-${point.label}`} address={point.address}>
                        <Text style={styles.destinationItem}>{point.label}: {point.address}</Text>
                      </AddressRow>
                    ))
                  ) : (
                    <Text style={styles.value}>--</Text>
                  )}
                </View>
                <View style={styles.tripMetaGrid}>
                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Loại xe</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatCarType(selectedTripDetail?.carType)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Loại nhiên liệu</Text>
                    <Text style={styles.tripMetaValue}>
                      {formatFuelPreference(selectedTripDetail?.fuelPreference)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Quãng đường</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatDistanceKm(selectedTripDetail?.distanceKm)}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>TG tài xế lái</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatMinutesToHours(
                        selectedTripDetail?.totalDriveMinutes,
                      )}
                    </Text>
                  </View>

                  <View style={styles.tripMetaCard}>
                    <Text style={styles.tripMetaLabel}>Tổng TG chuyến</Text>

                    <Text style={styles.tripMetaValue}>
                      {formatMinutesToHours(
                        selectedTripDetail?.estimatedDurationMinutes,
                      )}
                    </Text>
                  </View>
                </View>
                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Loại chuyến</Text>
                  <Text style={styles.value}>
                    {getTripTypeLabel(
                      selectedTripDetail?.tripType,
                      selectedTripDetail?.returnTime,
                    )}
                  </Text>
                </View>

                {["ACCEPTED", "CONTACTED"].includes(
                  String(selectedTripDetail?.status || ""),
                ) ? (
                  <View style={styles.actionInlineCard}>
                    <Text style={styles.inlineCardTitle}>Cập nhật giờ đón, giờ về</Text>
                    {scheduleEditing ? (
                      <>
                        <Text style={styles.scheduleHint}>Giờ Việt Nam · DD/MM/YYYY HH:mm (24 giờ)</Text>
                        <Text style={styles.label}>Giờ đón</Text>
                        <TextInput
                          value={pickupTimeInput}
                          onChangeText={setPickupTimeInput}
                          placeholder="29/08/2026 08:00"
                          placeholderTextColor="#94a3b8"
                          style={styles.scheduleInput}
                          editable={!scheduleSubmitting}
                          onFocus={keepDetailActionsVisible}
                        />
                        {getTripTypeLabel(
                          selectedTripDetail?.tripType,
                          selectedTripDetail?.returnTime,
                        ) === "Khứ hồi" ? (
                          <>
                            <Text style={styles.label}>Giờ về</Text>
                            <TextInput
                              value={returnTimeInput}
                              onChangeText={setReturnTimeInput}
                              placeholder="30/08/2026 17:00"
                              placeholderTextColor="#94a3b8"
                              style={styles.scheduleInput}
                              editable={!scheduleSubmitting}
                              onFocus={keepDetailActionsVisible}
                            />
                          </>
                        ) : null}
                        <View style={styles.confirmActions}>
                          <Pressable
                            style={styles.cancelButton}
                            onPress={() => setScheduleEditing(false)}
                            disabled={scheduleSubmitting}
                          >
                            <Text style={styles.cancelButtonText}>Huỷ</Text>
                          </Pressable>
                          <Pressable
                            style={[styles.submitButton, scheduleSubmitting && styles.submitButtonDisabled]}
                            onPress={submitScheduleUpdate}
                            disabled={scheduleSubmitting}
                          >
                            <Text style={styles.submitButtonText}>
                              {scheduleSubmitting ? "Đang lưu..." : "Lưu giờ mới"}
                            </Text>
                          </Pressable>
                        </View>
                      </>
                    ) : (
                      <Pressable style={styles.submitButton} onPress={() => setScheduleEditing(true)}>
                        <Text style={styles.submitButtonText}>Sửa giờ chuyến</Text>
                      </Pressable>
                    )}
                  </View>
                ) : null}

                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Loại</Text>
                  <Text style={styles.value}>
                    {getAssignedTripOriginLabel(
                      selectedTripDetail?.cancelReason,
                    )}
                  </Text>
                </View>

                <View style={[styles.modalInfoBlock, styles.highlightInfoBlock]}>
                  <Text style={styles.label}>Giờ đón</Text>
                  <Text style={styles.value}>
                    {formatDateTime(selectedTripDetail?.pickupTime)}
                  </Text>
                </View>

                <View style={[styles.modalInfoBlock, styles.highlightInfoBlock]}>
                  <Text style={styles.label}>Giờ về</Text>

                  <Text style={styles.value}>
                    {formatDateTime(selectedTripDetail?.returnTime)}
                  </Text>

                  {selectedTripDetail?.returnTime ? (
                    <Text style={styles.returnTimeHint}>
                      {getReturnTimeStatusText(selectedTripDetail.returnTime)}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.modalInfoBlock}>
                  <Text style={styles.label}>Cập nhật</Text>
                  <Text style={styles.value}>
                    {formatDateTime(selectedTripDetail?.updatedAt)}
                  </Text>
                </View>

                <TripMoney trip={selectedTripDetail} />

                <View style={[styles.modalInfoBlock, styles.highlightInfoBlock]}>
                  <TripDriverNoteEditor key={selectedTripDetail?.id || selectedTripId} tripId={selectedTripDetail?.id || selectedTripId} visible={detailOpen} />
                  <Text style={styles.label}>Ghi chú của khách</Text>
                  <Text style={styles.value}>
                    {selectedTripDetail?.note || "--"}
                  </Text>
                </View>
                {canRollback && ["CONTACTED", "IN_PROGRESS"].includes(detailStatus) ? (
                  <View style={styles.actionInlineCard}>
                    <Text style={styles.inlineCardTitle}>Sửa trạng thái do thao tác nhầm</Text>
                    {(detailStatus === "IN_PROGRESS"
                      ? ["CONTACTED", "ACCEPTED"] as const
                      : ["ACCEPTED"] as const).map((target) => (
                      <Pressable
                        key={target}
                        style={styles.detailButton}
                        disabled={changeStatusSubmitting}
                        onPress={() => {
                          setRollbackTarget(target);
                          setStatusNote("");
                        }}
                      >
                        <Text style={styles.detailButtonText}>
                          {target === "CONTACTED"
                            ? 'Trở về "Chưa đón khách"'
                            : 'Trở về "Chưa liên hệ khách"'}
                        </Text>
                      </Pressable>
                    ))}
                    {rollbackTarget ? (
                      <Pressable
                        disabled={changeStatusSubmitting}
                        onPress={() => {
                          setRollbackTarget(null);
                          setStatusNote("");
                        }}
                      >
                        <Text>Hủy sửa trạng thái</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {actionConfig ? (
                  <View style={styles.actionInlineCard}>
                    <Text style={styles.inlineCardTitle}>
                      Chuyển trạng thái chuyến
                    </Text>

                    {actionConfig.toStatus === "COMPLETED" && selectedTripDetail?.partnerCompanyId && (
                      <Text>{PARTNER_COMPLETION_CONFIRMATION}</Text>
                    )}

                    <TextInput
                      value={statusNote}
                      onChangeText={setStatusNote}
                      placeholder={actionConfig.placeholder}
                      placeholderTextColor="#94a3b8"
                      multiline
                      textAlignVertical="top"
                      style={styles.noteInput}
                      editable={!changeStatusSubmitting}
                      onFocus={keepDetailActionsVisible}
                    />

                    <Pressable
                      style={[
                        styles.submitButton,
                        changeStatusSubmitting && styles.submitButtonDisabled,
                      ]}
                      onPress={() => void submitChangeStatus()}
                      disabled={changeStatusSubmitting}
                    >
                      <Text style={styles.submitButtonText}>
                        {changeStatusSubmitting
                          ? "Đang xử lý..."
                          : actionConfig.buttonLabel}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {canCancelTrip(tab) ? (
                  <View style={styles.actionInlineCard}>
                    <Text style={styles.inlineCardTitle}>Huỷ chuyến</Text>
                    <Text style={styles.inlineCardTitle}>Cách xử lý huỷ chuyến</Text>
                    <Pressable
                      onPress={() => {
                        setCancelOrigin("CUSTOMER");
                        setCancelResolution("REFUND_AND_CANCEL");
                      }}
                      disabled={cancelSubmitting}
                    >
                      <Text style={styles.inlineCardTitle}>
                        {cancelOrigin === "CUSTOMER" && cancelResolution === "REFUND_AND_CANCEL" ? "●" : "○"} Khách huỷ — tự hoàn khoản giữ vào ví tài xế
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setCancelOrigin("CUSTOMER");
                        setCancelResolution("PENALTY_AND_CANCEL");
                      }}
                      disabled={cancelSubmitting}
                    >
                      <Text style={styles.inlineCardTitle}>
                        {cancelOrigin === "CUSTOMER" && cancelResolution === "PENALTY_AND_CANCEL" ? "●" : "○"} Khách huỷ — ghi phạt và huỷ chuyến
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setCancelOrigin("DRIVER");
                        setCancelResolution("REFUND_AND_REVIEW");
                      }}
                      disabled={cancelSubmitting}
                    >
                      <Text style={styles.inlineCardTitle}>
                        {cancelOrigin === "DRIVER" && cancelResolution === "REFUND_AND_REVIEW" ? "●" : "○"} Tài xế huỷ — hoàn ví, về Chờ duyệt tìm tài xế khác (không phạt)
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setCancelOrigin("DRIVER");
                        setCancelResolution("PENALTY_AND_REVIEW");
                      }}
                      disabled={cancelSubmitting}
                    >
                      <Text style={styles.inlineCardTitle}>
                        {cancelOrigin === "DRIVER" && cancelResolution === "PENALTY_AND_REVIEW" ? "●" : "○"} Tài xế huỷ — ghi phạt và tìm tài xế khác
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setCancelOrigin("DRIVER");
                        setCancelResolution("PENALTY_AND_CANCEL");
                      }}
                      disabled={cancelSubmitting}
                    >
                      <Text style={styles.inlineCardTitle}>
                        {cancelOrigin === "DRIVER" && cancelResolution === "PENALTY_AND_CANCEL" ? "●" : "○"} Tài xế huỷ — ghi phạt và huỷ chuyến
                      </Text>
                    </Pressable>
                    {(cancelResolution === "PENALTY_AND_REVIEW" || cancelResolution === "REFUND_AND_REVIEW") &&
                      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: hidePreviousDriver }}
                        disabled={cancelSubmitting} onPress={() => setHidePreviousDriver(value => !value)}>
                        <Text>{hidePreviousDriver ? "☑" : "☐"} Ẩn chuyến với tài xế vừa gỡ khi duyệt lại</Text>
                      </Pressable>}
                    <TextInput
                      value={cancelReason}
                      onChangeText={setCancelReason}
                      placeholder="Ví dụ: khách đổi kế hoạch..."
                      placeholderTextColor="#94a3b8"
                      multiline
                      textAlignVertical="top"
                      style={styles.noteInput}
                      editable={!cancelSubmitting}
                      onFocus={keepDetailActionsVisible}
                    />

                    <Pressable
                      style={[
                        styles.dangerSubmitButton,
                        cancelSubmitting && styles.submitButtonDisabled,
                      ]}
                      onPress={submitCancelTrip}
                      disabled={cancelSubmitting}
                    >
                      <Text style={styles.submitButtonText}>
                        {cancelSubmitting
                          ? "Đang xử lý..."
                          : (cancelResolution === "PENALTY_AND_REVIEW" || cancelResolution === "REFUND_AND_REVIEW")
                            ? "Gỡ tài xế, tìm người khác"
                            : "Xác nhận huỷ chuyến"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  vehicleSummary: { fontSize: 13, lineHeight: 20, color: "#475569", marginTop: 4 },
  safeArea: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginRight: 10,
  },
  backButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#64748b",
  },
  tabsScroll: {
    maxHeight: 52,
    flexGrow: 0,
  },

  tabsContainer: {
    paddingBottom: 4,
    gap: 8,
    alignItems: "center",
  },

  tabButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  tabButtonActive: {
    backgroundColor: "#fff7ed",
    borderColor: "#f97316",
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
  tabButtonTextActive: {
    color: "#ea580c",
  },
  searchWrap: {
    marginTop: 12,
    marginBottom: 12,
  },
  searchInput: {
    height: 46,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#0f172a",
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: "#64748b",
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 34,
    gap: 12,
  },
  messageCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
  },
  errorText: {
    fontSize: 14,
    color: "#dc2626",
    fontWeight: "600",
  },
  emptyText: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  tripId: {
    flex: 1,
    minWidth: 120,
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#f1f5f9",
    alignSelf: "flex-start",
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#334155",
    textAlign: "center",
  },
  infoBlock: {
    gap: 4,
  },
  infoRow: {
    flexDirection: "row",
    gap: 12,
  },
  infoColumn: {
    flex: 1,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
  },
  value: {
    fontSize: 14,
    lineHeight: 20,
    color: "#0f172a",
    fontWeight: "600",
  },
  returnTimeHint: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "700",
    color: "#ea580c",
  },
  tripMetaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  tripMetaCard: {
    width: "47%",
    backgroundColor: "#eff6ff",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  tripMetaLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#64748b",
    marginBottom: 4,
    textTransform: "uppercase",
  },

  tripMetaValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
    lineHeight: 20,
  },
  destinationItem: {
    fontSize: 14,
    lineHeight: 20,
    color: "#0f172a",
    fontWeight: "600",
    marginBottom: 4,
  },
  detailButton: {
    marginTop: 2,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#eff6ff",
    borderWidth: 1,
    borderColor: "#bfdbfe",
    alignItems: "center",
    justifyContent: "center",
  },
  cardActions: {
    marginTop: 2,
    gap: 10,
  },

  primaryActionButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#2563eb",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  primaryActionButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
    textAlign: "center",
  },

  dangerActionButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#fca5a5",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  dangerActionButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#dc2626",
    textAlign: "center",
  },

  dangerSubmitButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },

  modalOverlayCenter: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 20,
  },

  modalSheet: {
    maxHeight: "84%",
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },

  modalSheetCentered: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "92%",
    backgroundColor: "#ffffff",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },

  modalHeader: {
    flexWrap: "wrap",
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },

  modalCloseButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },

  modalCloseButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
  },

  modalLoadingBox: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  modalScroll: {
    flexGrow: 0,
  },

  modalScrollContent: {
    paddingBottom: 120,
    gap: 12,
  },

  modalInfoBlock: {
    gap: 4,
  },
  highlightInfoBlock: {
    backgroundColor: "#fff8df",
    borderColor: "#f3c969",
    borderLeftColor: "#e6a700",
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 12,
  },

  phoneValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  phoneValueText: {
    flex: 1,
  },
  copyPhoneButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#bfdbfe",
    backgroundColor: "#eff6ff",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  copyPhoneButtonText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#2563eb",
  },

  confirmModalCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },

  confirmModalSubtitle: {
    marginTop: 6,
    fontSize: 14,
    color: "#64748b",
  },

  noteInput: {
    marginTop: 14,
    minHeight: 110,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#0f172a",
  },

  confirmActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },

  cancelButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
  },

  cancelButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
  },

  submitButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#2563eb",
    alignItems: "center",
    justifyContent: "center",
  },

  submitButtonDisabled: {
    opacity: 0.7,
  },

  submitButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
  },
  detailButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#2563eb",
  },
  actionInlineCard: {
    marginTop: 10,
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    gap: 12,
  },

  inlineCardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
  },
  scheduleHint: {
    fontSize: 12,
    color: "#64748b",
  },
  scheduleInput: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 12,
    fontSize: 15,
    color: "#0f172a",
  },
});
