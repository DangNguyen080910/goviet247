import TripSortPicker from "../../mobile-chat/TripSortPicker";
import {sortTripList} from "../../api/src/shared/tripListSort.js";
import HistoryDateFilter,{type HistoryDates} from "../../mobile-chat/HistoryDateFilter";
import {mergeCursorRows} from "../../mobile-chat/useCursorList";
import { PARTNER_COMPLETION_CONFIRMATION, PARTNER_COMPLETION_LABEL } from "../../api/src/shared/partnerTripCompletion.js";
import CopyTripIdButton from "../../mobile-chat/CopyTripIdButton";
import { canSelfCancelTrip } from "../../api/src/shared/tripSelfService.js";
import { TripChatButton } from "../services/tripChat";
import { hasActiveTripContact } from "../../api/src/shared/tripContact.js";
import TripRoute from "../components/TripRoute";
// Path: goviet247/apps/rider-mobile/app/trip-history.tsx
import TripPricingSummary from "../components/TripPricingSummary";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import AppBrandHeader from "../components/AppBrandHeader";
import { cancelTripByRider, confirmPartnerTripCompletion, getRiderTripPage } from "../services/tripApi";
import { onRiderSocketEvent } from "../services/riderSocket";
import { useTripActivity } from "../context/TripActivityContext";

type TripItem = {
  destinationService?: any;
  id: string;
  pickupAddress: string;
  dropoffAddress: string;
  pickupTime: string;
  returnTime?: string | null;
  createdAt: string;
  updatedAt?: string;
  totalPrice?: number | string | null;
  fareEstimate?: number | string | null;
  status: string;
  isVerified?: boolean;
  verifiedAt?: string | null;
  direction?: "ONE_WAY" | "ROUND_TRIP" | string | null;
  carType?: string | null;
  partnerCompanyName?: string | null;
  riderName?: string | null;
  riderPhone?: string | null;
  canManage?: boolean;
  awaitingPartnerCompletion?: boolean;
  canConfirmPartnerCompletion?: boolean;
  driverId?: string | null;
  cancelledAt?: string | null;
  note?: string | null;
  driverVehicle?: {
    vehicleBrand?: string | null;
    vehicleColor?: string | null;
    vehicleModel?: string | null;
    vehicleYear?: number | null;
    plateNumber?: string | null;
  } | null;
  stops?: Array<{
    id: string;
    seq: number;
    address: string;
  }>;
};

function formatMoney(value: number | string | null | undefined) {
  const amount = Number(value || 0);

  if (!Number.isFinite(amount) || amount <= 0) {
    return "Chưa có giá";
  }

  return `${amount.toLocaleString("vi-VN")}đ`;
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "Chưa có thời gian";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Chưa có thời gian";
  }

  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function getTripStatusMeta(item: TripItem) {
  const status = String(item?.status || "")
    .trim()
    .toUpperCase();

  if (item.awaitingPartnerCompletion) return { label: PARTNER_COMPLETION_LABEL, bg: "#FEF3C7", text: "#92400E" };

  const isVerified = Boolean(item?.isVerified);
  const hasVerifiedAt = Boolean(item?.verifiedAt);

  if (status === "PENDING" && (isVerified || hasVerifiedAt)) {
    return {
      label: "Đã duyệt - chờ tài xế",
      bg: "#DBEAFE",
      text: "#1D4ED8",
    };
  }

  switch (status) {
    case "PENDING":
      return {
        label: "Chờ duyệt",
        bg: "#FEF3C7",
        text: "#92400E",
      };
    case "ACCEPTED":
      return {
        label: "Tài xế đã nhận",
        bg: "#DBEAFE",
        text: "#1D4ED8",
      };
    case "CONTACTED":
      return {
        label: "Đã liên hệ",
        bg: "#E0E7FF",
        text: "#4338CA",
      };
    case "IN_PROGRESS":
      return {
        label: "Đang đi",
        bg: "#DCFCE7",
        text: "#166534",
      };
    case "COMPLETED":
      return {
        label: "Hoàn thành",
        bg: "#ECFCCB",
        text: "#3F6212",
      };
    case "CANCELLED":
      return {
        label: "Đã huỷ",
        bg: "#FEE2E2",
        text: "#B91C1C",
      };
    default:
      return {
        label: status || "Không rõ",
        bg: "#E5E7EB",
        text: "#374151",
      };
  }
}

function getDirectionLabel(directionRaw: string | null | undefined) {
  const direction = String(directionRaw || "")
    .trim()
    .toUpperCase();

  if (direction === "ROUND_TRIP") {
    return "Khứ hồi";
  }

  return "Một chiều";
}

function getCarTypeLabel(carTypeRaw: string | null | undefined) {
  const carType = String(carTypeRaw || "").trim().toUpperCase();

  if (carType === "CAR_5") return "Xe 5 chỗ";
  if (carType === "CAR_7") return "Xe 7 chỗ";
  if (carType === "CAR_16") return "Xe 16 chỗ";

  return carTypeRaw || "Chưa xác định";
}

function getShortTripId(id: string | null | undefined) {
  const raw = String(id || "").trim();

  if (!raw) return "---";

  if (raw.length <= 8) return raw.toUpperCase();

  return raw.slice(raw.length - 8).toUpperCase();
}

export default function RiderTripHistoryScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    focusTripId?: string;
    focusRequest?: string;
    justCreated?: string;
  }>();

  const focusTripId = String(params?.focusTripId || "").trim();
  const justCreated = String(params?.justCreated || "").trim() === "1";

  const { markAllAsSeen } = useTripActivity();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [items, setItems] = useState<TripItem[]>([]);
  const [errorText, setErrorText] = useState("");
  const [completingTripId, setCompletingTripId] = useState("");
  const [lastTouchedTripId,setLastTouchedTripId]=useState("");
  const [cancellingTripId, setCancellingTripId] = useState("");

  const scrollViewRef = useRef<FlatList<TripItem> | null>(null);
  const focusRetry=useRef(0);
  const focusRef=useRef(focusTripId);focusRef.current=focusTripId;
  const onViewable=useRef(({viewableItems}:any)=>{if(viewableItems.some((v:any)=>v.item?.id===focusRef.current))setDidAutoFocus(true);});
  const [didAutoFocus, setDidAutoFocus] = useState(false);

  const [tripSort,setTripSort]=useState("created:desc");
  const [dates,setDates]=useState<HistoryDates>({dateFrom:"",dateTo:""});
  const [cursor,setCursor]=useState<string|null>(null);
  const [moreLoading,setMoreLoading]=useState(false);
  const pageState=useRef({version:0,busy:false,cursor:null as string|null,depth:0,key:""});
  useEffect(()=>()=>{pageState.current.version++;},[]);
  async function loadMore(){
    const state=pageState.current;if(state.busy||!state.cursor)return;
    const version=state.version;state.busy=true;setMoreLoading(true);
    try{const page=await getRiderTripPage(state.cursor,"all",undefined,dates,tripSort);if(version!==state.version)return;
      setItems(old=>mergeCursorRows(old,page.items));state.depth++;state.cursor=page.nextCursor;setCursor(page.nextCursor);
    }catch(e:any){if(version===state.version)Alert.alert("Không tải được chuyến",e.message);}
    finally{if(version===state.version){state.busy=false;setMoreLoading(false);}}
  }
  async function loadTrips(options?: { silent?: boolean }) {
    const key=JSON.stringify([dates,tripSort]);
    const silent = pageState.current.key===key && Boolean(options?.silent);
    const state=pageState.current;state.key=key;const version=++state.version;state.busy=true;setMoreLoading(false);
    if(!silent){state.cursor=null;setCursor(null);state.depth=0;setItems([]);}

    try {
      setErrorText("");

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [history,focused]=await Promise.all([getRiderTripPage(null,"all",undefined,dates,tripSort),focusTripId?getRiderTripPage(null,"all",focusTripId):Promise.resolve({items:[]})]);
      if(version!==state.version)return;
      let rows=history.items;let cursor=history.nextCursor;let depth=1;
      const targetDepth=silent?Math.max(1,state.depth):1;
      while(depth<targetDepth&&cursor){
        const page=await getRiderTripPage(cursor,"all",undefined,dates,tripSort);
        if(version!==state.version)return;
        if(page.nextCursor===cursor)throw new Error("Danh sách đã thay đổi. Vui lòng làm mới.");
        rows=mergeCursorRows(rows,page.items);cursor=page.nextCursor;depth++;
      }
      setItems(mergeCursorRows(rows,focused.items));
      state.depth=depth;state.cursor=cursor;setCursor(cursor);
    } catch (error: any) {
      if(version!==state.version)return;
      console.error("load rider trips error:", error);
      setErrorText(error?.message || "Không tải được hoạt động.");
    } finally {
      if(version!==state.version)return;state.busy=false;setRefreshing(false);setLoading(false);
      if (silent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }

  function handleCompleteTrip(item: TripItem) {
    if (!item.canConfirmPartnerCompletion || completingTripId) return;
    setLastTouchedTripId(item.id);
    async function complete() {
      setCompletingTripId(item.id);
      try {
        await confirmPartnerTripCompletion(item.id);
        setItems(current => current.map(trip => trip.id === item.id ? {
          ...trip, status: "COMPLETED", awaitingPartnerCompletion: false,
          canConfirmPartnerCompletion: false, driverVehicle: null,
        } : trip));
        await loadTrips({ silent: true });
      } catch (error) {
        Alert.alert("Lỗi", error instanceof Error ? error.message : "Không thể xác nhận hoàn thành chuyến.");
      } finally {
        setCompletingTripId("");
      }
    }

    if (Platform.OS === "web") {
      if (window.confirm(PARTNER_COMPLETION_CONFIRMATION)) void complete();
      return;
    }

    Alert.alert("Xác nhận hoàn thành #"+item.id.slice(-8), PARTNER_COMPLETION_CONFIRMATION, [
      { text: "Để sau", style: "cancel" },
      { text: "Xác nhận hoàn thành", onPress: () => void complete() },
    ]);
  }

  async function doCancelTrip(item: TripItem) {
    try {
      setCancellingTripId(item.id);

      await cancelTripByRider(item.id, {
        cancelReason: "Khách hàng tự huỷ trên app rider",
      });

      await loadTrips({ silent: true });

      Alert.alert("Thành công", "Đã huỷ chuyến thành công.");
    } catch (error: any) {
      console.error("cancel trip by rider error:", error);
      Alert.alert("Lỗi", error?.message || "Không thể huỷ chuyến lúc này.");
    } finally {
      setCancellingTripId("");
    }
  }

  function handleCancelTrip(item: TripItem) {
    if (item.canManage === false || !canSelfCancelTrip(item)) return;
    setLastTouchedTripId(item.id);
    const message =
      "Bạn chỉ có thể tự huỷ chuyến khi chuyến đang ở trạng thái Chờ duyệt.";

    if (Platform.OS === "web") {
      const confirmed =
        typeof window !== "undefined"
          ? window.confirm(
              `${message}\n\nBạn có chắc muốn huỷ chuyến này không?`,
            )
          : false;

      if (!confirmed) {
        return;
      }

      void doCancelTrip(item);
      return;
    }

    Alert.alert("Huỷ chuyến #"+item.id.slice(-8)+"?", message, [
      {
        text: "Không",
        style: "cancel",
      },
      {
        text: "Huỷ chuyến",
        style: "destructive",
        onPress: () => {
          void doCancelTrip(item);
        },
      },
    ]);
  }

  useFocusEffect(
    useCallback(() => {
      void loadTrips({ silent: true });
      void markAllAsSeen();
    }, [markAllAsSeen, focusTripId,dates,tripSort,params.focusRequest]),
  );

  useEffect(() => {
    const offTripChanged = onRiderSocketEvent("rider:trip_changed", () => {
      void loadTrips({ silent: true });
    });

    return () => {
      offTripChanged?.();
    };
  }, [dates,focusTripId,tripSort]);

  useEffect(() => {
    if (!focusTripId) return;
    setDidAutoFocus(false);
  }, [focusTripId,params.focusRequest]);

  const sortedItems = useMemo(()=>sortTripList(items,tripSort),[items,tripSort]);

  useEffect(()=>{
    if(!focusTripId||didAutoFocus||loading)return;
    const index=sortedItems.findIndex(x=>x.id===focusTripId);if(index<0)return;
    focusRetry.current=0;
    const timer=setTimeout(()=>scrollViewRef.current?.scrollToIndex({index,animated:true,viewPosition:0.1}),100);
    return()=>clearTimeout(timer);
  },[focusTripId,sortedItems,didAutoFocus,loading]);

  return (
    <SafeAreaView edges={[]} style={styles.safeArea}>
      <FlatList<TripItem>
        ref={scrollViewRef}
        data={sortedItems}
        maintainVisibleContentPosition={{minIndexForVisible: 1}}
        keyExtractor={item=>item.id}
        style={styles.flex}
        contentContainerStyle={[styles.contentContainer,{paddingTop:Math.max(insets.top,10)}]}
        showsVerticalScrollIndicator={false}
        onEndReached={()=>void loadMore()}
        onEndReachedThreshold={0.3}
        onScrollToIndexFailed={info=>{
          if(focusRetry.current++>=5)return;
          scrollViewRef.current?.scrollToOffset({offset:info.averageItemLength*info.index,animated:false});
          setTimeout(()=>scrollViewRef.current?.scrollToIndex({index:info.index,animated:true,viewPosition:0.1}),200);
        }}
        onViewableItemsChanged={onViewable.current}
        ListHeaderComponent={<View>
        <AppBrandHeader title="Hoạt động" />
        <HistoryDateFilter onChange={setDates}/>
        <TripSortPicker value={tripSort} onChange={setTripSort} extra={[["cancelled:desc","Hủy gần nhất"]]}/>

        {justCreated ? (
          <View style={styles.successBox}>
            <Text style={styles.successBoxText}>Đặt chuyến thành công.</Text>
            <Text style={styles.successBoxText}>
              GoViet247 đã ghi nhận chuyến của bạn. Mở Liên hệ chuyến để nhắn GoViet247; tài xế tham gia sau khi nhận chuyến. Vui lòng bật chuông và thông báo để nhận phản hồi.
            </Text>
          </View>
        ) : null}

        <View style={styles.topActions}>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => {
              loadTrips({ silent: true });
            }}
            disabled={refreshing}
          >
            <Text style={styles.secondaryButtonText}>
              {refreshing ? "Đang tải..." : "Làm mới"}
            </Text>
          </Pressable>

          <Pressable
            style={styles.primaryButton}
            onPress={() => {
              router.navigate("/booking");
            }}
          >
            <Text style={styles.primaryButtonText}>🚗 Đặt chuyến mới</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Đang tải hoạt động...</Text>
          </View>
        ) : errorText ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Không tải được hoạt động</Text>
            <Text style={styles.cardText}>{errorText}</Text>

            <Pressable
              style={styles.retryButton}
              onPress={() => {
                loadTrips({silent:true});
              }}
            >
              <Text style={styles.retryButtonText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : sortedItems.length===0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Chưa có chuyến nào</Text>
            <Text style={styles.cardText}>
              Khi rider đặt chuyến thành công, danh sách chuyến sẽ hiện tại đây
              và chuyến mới nhất sẽ nằm ở trên cùng.
            </Text>
          </View>
        ) : null}
        </View>}
        renderItem={({item})=>{
              const statusMeta = getTripStatusMeta(item);
              const completed = String(item.status || "").trim().toUpperCase() === "COMPLETED";
              const displayPrice =
                item?.totalPrice ?? item?.fareEstimate ?? null;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.tripCard,
                    item.id === focusTripId || item.id === lastTouchedTripId ? styles.tripCardFocused : null,
                  ]}
                >
                  <View style={styles.tripCardHeader}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: statusMeta.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: statusMeta.text },
                        ]}
                      >
                        {statusMeta.label}
                      </Text>
                    </View>

                    <Text style={styles.tripIdText}>
                      #{getShortTripId(item.id)}
                    </Text><CopyTripIdButton tripId={item.id}/>
                  </View>

                  <TripRoute trip={item} />

                  <View style={styles.metaGroup}>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Loại chuyến</Text>
                      <Text style={styles.metaValue}>
                        {getDirectionLabel(item?.direction)}
                      </Text>
                    </View>

                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Loại xe</Text>
                      <Text style={styles.metaValue}>
                        {getCarTypeLabel(item?.carType)}
                      </Text>
                    </View>


                    {hasActiveTripContact(item.status) && item?.driverVehicle ? (
                      <>
                        <View style={styles.metaRow}>
                          <Text style={styles.metaLabel}>Hãng xe</Text>
                          <Text style={styles.metaValue}>
                            {item.driverVehicle.vehicleBrand || "Chưa cập nhật"}
                          </Text>
                        </View>
                        <View style={styles.metaRow}>
                          <Text style={styles.metaLabel}>Dòng xe</Text>
                          <Text style={styles.metaValue}>
                            {item.driverVehicle.vehicleModel || "Chưa cập nhật"}
                          </Text>
                        </View>
                        <View style={styles.metaRow}>
                          <Text style={styles.metaLabel}>Đời xe</Text>
                          <Text style={styles.metaValue}>
                            {item.driverVehicle.vehicleYear || "Chưa cập nhật"}
                          </Text>
                        </View>
                        <View style={styles.metaRow}>
                          <Text style={styles.metaLabel}>Màu xe</Text>
                          <Text style={styles.metaValue}>{item.driverVehicle.vehicleColor || "Chưa cập nhật"}</Text>
                        </View>
                        <View style={styles.metaRow}>
                          <Text style={styles.metaLabel}>Biển số xe</Text>
                          <Text style={styles.metaValue}>
                            {item.driverVehicle.plateNumber || "Chưa cập nhật"}
                          </Text>
                        </View>
                      </>
                    ) : null}
                    {!completed && (
                      <TripChatButton tripId={item.id} onOpen={()=>{setLastTouchedTripId(item.id);router.push(`/trip-chat?tripId=${encodeURIComponent(item.id)}` as any);}} status={item.status} label={item.status === "PENDING" ? "Nhắn GoViet247" : "Liên hệ tài xế / GoViet247"} />
                    )}

                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Giờ đón</Text>
                      <Text style={styles.metaValue}>
                        {formatDateTime(item?.pickupTime)}
                      </Text>
                    </View>

                    {String(item?.direction || "").toUpperCase() ===
                    "ROUND_TRIP" ? (
                      <View style={styles.metaRow}>
                        <Text style={styles.metaLabel}>Giờ về</Text>
                        <Text style={styles.metaValue}>
                          {formatDateTime(item?.returnTime)}
                        </Text>
                      </View>
                    ) : null}

                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Giá chuyến</Text>
                      <Text style={styles.priceValue}>
                        {formatMoney(displayPrice)}
                      </Text>
                    </View>
                  <TripPricingSummary trip={item} />
                  </View>

                  {item?.note ? (
                    <View style={styles.noteBox}>
                      <Text style={styles.noteLabel}>Ghi chú</Text>
                      <Text style={styles.noteValue}>{item.note}</Text>
                    </View>
                  ) : null}

                  {item.canConfirmPartnerCompletion && (
                    <Pressable
                      style={styles.primaryButton}
                      disabled={Boolean(completingTripId)}
                      onPress={() => handleCompleteTrip(item)}
                    >
                      <Text style={styles.primaryButtonText}>
                        {completingTripId === item.id ? "Đang xác nhận..." : "Xác nhận hoàn thành"}
                      </Text>
                    </Pressable>
                  )}

                  {item.canManage !== false && canSelfCancelTrip(item) ? (
                    <Pressable
                      style={[
                        styles.cancelButton,
                        cancellingTripId === item.id
                          ? styles.cancelButtonDisabled
                          : null,
                      ]}
                      onPress={() => {
                        if (cancellingTripId) return;
                        handleCancelTrip(item);
                      }}
                      disabled={Boolean(cancellingTripId)}
                    >
                      <Text style={styles.cancelButtonText}>
                        {cancellingTripId === item.id
                          ? "Đang huỷ..."
                          : "Huỷ chuyến"}
                      </Text>
                    </Pressable>
                  ) : null}

                  {item.canManage !== false && completed ? (
                    <Pressable
                      style={styles.feedbackButton}
                      onPress={() => {
                        setLastTouchedTripId(item.id);router.push(`/feedback?tripId=${item.id}`);
                      }}
                    >
                      <Text style={styles.feedbackButtonText}>Góp ý</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
        }}
        ListFooterComponent={cursor?<Pressable style={styles.secondaryButton} disabled={moreLoading} onPress={loadMore}><Text style={styles.secondaryButtonText}>{moreLoading?"Đang tải...":"Tải thêm chuyến"}</Text></Pressable>:null}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: "#F4F7FB",
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  topActions: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  successBox: {
    marginBottom: 16,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FDBA74",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  successBoxText: {
    color: "#C2410C",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 22,
  },
  secondaryButton: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#374151",
  },
  primaryButton: {
    flex: 1,
    minHeight: 50,
    backgroundColor: "#F97316",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  loadingCard: {
    minHeight: 220,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  cardText: {
    fontSize: 14,
    lineHeight: 22,
    color: "#6B7280",
  },
  retryButton: {
    marginTop: 16,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  listWrap: {
    gap: 12,
  },
  tripCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tripCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 10,
  },
  tripCardFocused: {
    borderColor: "#F97316",
    backgroundColor: "#FFF7ED",
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "800",
  },
  tripIdText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6B7280",
  },
  routeText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    lineHeight: 24,
    marginBottom: 14,
  },
  metaGroup: {
    gap: 10,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
  },
  metaLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
  },
  metaValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    textAlign: "right",
  },
  priceValue: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    color: "#F97316",
    textAlign: "right",
  },
  noteBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  noteLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6B7280",
    marginBottom: 4,
  },
  noteValue: {
    fontSize: 14,
    lineHeight: 22,
    color: "#374151",
  },
  cancelButton: {
    marginTop: 14,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  feedbackButton: {
    marginTop: 12,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#93C5FD",
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  feedbackButtonText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "800",
  },
  cancelButtonDisabled: {
    opacity: 0.6,
  },
  cancelButtonText: {
    color: "#DC2626",
    fontSize: 14,
    fontWeight: "800",
  },
});
