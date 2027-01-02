import {markAllDriverNotificationsAsRead} from "../services/notificationApi";
import {sortTripList} from "../../api/src/shared/tripListSort.js";
import Constants from "expo-constants";
import {useIsFocused} from "@react-navigation/native";
import SwipeAccept from "../components/SwipeAccept";
import {reportReceipt} from "../services/tripApi";
import {driverSessionGeneration} from "../services/storage";
import {recoverAcceptedTrip} from "../../api/src/shared/acceptRecovery.js";
import { SwipePresentation } from "../../api/src/shared/availableTripPresentation.js";
import { PARTNER_COMPLETION_LABEL } from "../../api/src/shared/partnerTripCompletion.js";
import NotificationContent from "../../mobile-chat/NotificationContent";
import { sortNotifications } from "../../api/src/shared/notificationPresentation.js";
import { driverServerClock } from "../services/serverClock";
import { acceptCountdownSeconds } from "../../mobile-chat/serverClock.js";
import CopyTripIdButton from "../../mobile-chat/CopyTripIdButton";
import { useDriverRules } from '../context/DriverRulesContext';
import {fetchDriverNotifications, type DriverNotificationItem} from "../services/notificationApi";
import { AvailableTripState, confirmsTripUnavailable } from "../../api/src/shared/availableTripState.js";
import { TripChatButton } from "../services/tripChat";
import { driverTripRoutePoints, driverTripTitle } from "../utils/tripPresentation";
import TripNotes from "../components/TripNotes";
import { phoneCallUrl } from "../../api/src/shared/tripContact.js";
import TripSurcharges from "../components/TripSurcharges";
// Path: goviet247/apps/driver-mobile/app/dashboard.tsx
import { ServiceSummary } from "../components/DestinationService";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { io, type Socket } from "socket.io-client";
import * as Clipboard from "expo-clipboard";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert, TextInput,
  Modal,
  Linking,
  Image,
  AppState,
  Platform,
  type AppStateStatus,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { API_BASE_URL } from "../constants/api";
import { ApiError, getMe, logoutSession } from "../services/authApi";
import { getDriverToken, removeDriverToken } from "../services/storage";
import {
  acceptDriverTrip,
  cancelDriverTrip,
  changeDriverTripStatus,
  getAvailableTrips,
  getDriverSupportConfig,
  getMyTrips,
  type AvailableTripItem,
  type MyTripItem,
} from "../services/tripApi";
import { playTripChangedNotify } from "../services/notify";
import { getMyDriverProfile } from "../services/driverProfileApi";
import { useNotifications } from "../context/NotificationContext";
import { showSuccess, showError, showTripAcceptError } from "../services/toast";
import { tripAcceptFeedback } from "../../api/src/shared/tripAcceptFeedback.js";

type DashboardTab = "AVAILABLE" | "MY_TRIPS";

type DriverMenuKey =
  | "HOME"
  | "PROFILE"
  | "SECURITY"
  | "HISTORY"
  | "WALLET"
  | "NOTIFICATIONS"
  | "BOOKING"
  | "RULES"
  | "SUPPORT"
  | "FEEDBACK"
  | "LOGOUT";

const CUSTOMER_BOOKING_URL = "https://goviet247.com/dat-xe";

function formatVietnamesePhone(phone?: string | null) {
  const raw = String(phone || "").trim();

  if (!raw) {
    return "";
  }

  if (raw.startsWith("+84")) {
    return `0${raw.slice(3)}`;
  }

  if (raw.startsWith("84")) {
    return `0${raw.slice(2)}`;
  }

  return raw;
}

function getDriverDisplayName(profile: any) {
  return (
    profile?.fullName?.trim?.() ||
    profile?.displayName?.trim?.() ||
    profile?.phone?.trim?.() ||
    "Tài xế GoViet247"
  );
}

export default function DashboardScreen() {
  const { status: rulesStatus, refresh: refreshRules } = useDriverRules();
  const [activeTab, setActiveTab] = useState<DashboardTab>("AVAILABLE");

  const isFocused=useIsFocused();
  const mounted=useRef(true);
  const [swiping,setSwiping]=useState(false);
  const [checking,setChecking]=useState(false);
  const recoveringConnection=useRef(false);
  const refreshMineOnReconnect=useRef<()=>void>(()=>{});
  const [justAccepted,setJustAccepted]=useState("");
  const taken=useRef(new Set<string>());
  const swipeRef=useRef<ReturnType<SwipePresentation["finish"]>>(null);
  const rendered=useRef(new Set<string>());
  const [availableTrips, setAvailableTrips] = useState<AvailableTripItem[]>([]);
  const [availableCount, setAvailableCount] = useState(0);
  const presentationRef = useRef(new SwipePresentation(
    (items: AvailableTripItem[], blocked: boolean, count: number) => {
      setAvailableTrips(items);
      setAvailableCount(count);
    },
  ));
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false;presentationRef.current.dispose();};
  },[]);
  useEffect(()=>{
    if(!isFocused || activeTab!=="AVAILABLE"){
      const p=presentationRef.current;
      if(p.gesture)p.finish(p.gesture.id);
      setSwiping(false);
    }
  },[isFocused,activeTab]);
  const [myTrips, setMyTrips] = useState<MyTripItem[]>([]);

  const [loadingAvailable, setLoadingAvailable] = useState(true);
  const [loadingMyTrips, setLoadingMyTrips] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingTripId, setAcceptingTripId] = useState<string | null>(null);
  const [changingTripId, setChangingTripId] = useState<string | null>(null);
  const statusAtConfirmation=useRef("");
  const [statusConfirmTripId, setStatusConfirmTripId] = useState<string | null>(
    null,
  );
  const [cancelingTripId, setCancelingTripId] = useState<string | null>(null);
  const [cancelNote,setCancelNote]=useState("");
  const [cancelTripId, setCancelTripId] = useState<string | null>(null);
  const [inProgressBlockedTripId, setInProgressBlockedTripId] = useState<
    string | null
  >(null);
  const [menuVisible, setMenuVisible] = useState(false);
  useEffect(() => { if (menuVisible) void refreshRules(); }, [menuVisible, refreshRules]);
  const [targetNotification,setTargetNotification] = useState<DriverNotificationItem | null>(null);
  const focusedTripScroll=useRef<ScrollView|null>(null);
  const scrollByTab=useRef<Record<DashboardTab,number>>({AVAILABLE:0,MY_TRIPS:0});
  const requestedTabOffset=useRef<number|null>(null);
  const [lastTouchedTripId,setLastTouchedTripId]=useState("");
  const switchTab=(next:DashboardTab)=>{
    if(next==="MY_TRIPS" && next===activeTab)void loadMyTrips();
    if(next===activeTab)return;
    requestedTabOffset.current=scrollByTab.current[next];
    setActiveTab(next);
  };
  useEffect(()=>{
    if(requestedTabOffset.current===null)return;
    const offset=requestedTabOffset.current;requestedTabOffset.current=null;
    const frame=requestAnimationFrame(()=>focusedTripScroll.current?.scrollTo({y:offset,animated:false}));
    return()=>cancelAnimationFrame(frame);
  },[activeTab]);
  const focusedTripScrolled=useRef(false);
  const focusedTripY=useRef<Record<string,number>>({});
  const [focusedTripId,setFocusedTripId]=useState("");
  const notificationParams = useLocalSearchParams<{notificationId?: string; openNotifications?: string; focusRequest?: string; focusTripId?: string}>();
  const [notificationModalVisible, setNotificationModalVisible] =
    useState(false);

  const [availableError, setAvailableError] = useState("");
  const [myTripsError, setMyTripsError] = useState("");
  const [supportPhone, setSupportPhone] = useState("0977100917");
  const [brandName, setBrandName] = useState("GoViet247");
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | null>(null);

  const [driverMenuName, setDriverMenuName] = useState("Tài xế GoViet247");
  const [driverMenuPhone, setDriverMenuPhone] = useState(
    "Chưa có số điện thoại",
  );
  const [driverMenuAvatar, setDriverMenuAvatar] = useState<string | null>(null);

  const [currentTimeMs, setCurrentTimeMs] = useState(() => driverServerClock.now());
  const [expandedIncomeTripId, setExpandedIncomeTripId] = useState<
    string | null
  >(null);

  const socketRef = useRef<Socket | null>(null);
  const socketUserIdRef = useRef<string | null>(null);
  const availableTripStateRef = useRef(new AvailableTripState());
  const acceptingTripRef = useRef<string | null>(null);
  const realtimeLoadingRef = useRef(false);
  const realtimeReloadPendingRef = useRef(false);
  const runtimeBlockHandledRef = useRef(false);

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const prevUnreadCountRef = useRef(0);

  const {
    items: notifications,
    unreadCount,
    loading: loadingNotifications,
    refresh: refreshNotifications,
    loadMore:loadOlderNotifications,hasMore:hasOlderNotifications,moreLoading:loadingOlderNotifications,
    markAllAsRead,
    updatePreference,
  } = useNotifications();

  const insets = useSafeAreaInsets();
  const topInset = insets.top;
  const bottomInset = Math.max(insets.bottom, 12);


  const visibleMyTrips = useMemo(() => {
    return myTrips.filter((trip) =>
      ["ACCEPTED", "CONTACTED", "IN_PROGRESS"].includes(trip.status),
    );
  }, [myTrips]);

  const myTripsCount = useMemo(() => visibleMyTrips.length, [visibleMyTrips]);

  const cancelTrip = useMemo(() => {
    return visibleMyTrips.find((trip) => trip.id === cancelTripId) ?? null;
  }, [cancelTripId, visibleMyTrips]);

  const statusConfirmTrip = useMemo(() => {
    return (
      visibleMyTrips.find((trip) => trip.id === statusConfirmTripId) ?? null
    );
  }, [statusConfirmTripId, visibleMyTrips]);

  const cancelPenaltyPreview = useMemo(() => {
    if (!cancelTrip) {
      return 0;
    }
    return Number(cancelTrip.requiredWalletAmountSnapshot || 0) ||
      Number(cancelTrip.commissionAmountSnapshot || 0) +
      Number(cancelTrip.driverVatAmountSnapshot || 0) +
      Number(cancelTrip.driverPitAmountSnapshot || 0);
  }, [cancelTrip]);

  const formatMoney = useCallback((value?: number | null) => {
    const amount = Number(value ?? 0);
    return `${amount.toLocaleString("vi-VN")}đ`;
  }, []);

  const formatDateTime = useCallback((iso?: string | null) => {
    if (!iso) {
      return "--";
    }

    const date = new Date(iso);

    if (Number.isNaN(date.getTime())) {
      return "--";
    }

    const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    const hh = String(vn.getUTCHours()).padStart(2, "0");
    const mm = String(vn.getUTCMinutes()).padStart(2, "0");
    const dd = String(vn.getUTCDate()).padStart(2, "0");
    const mmMonth = String(vn.getUTCMonth() + 1).padStart(2, "0");
    const yy = String(vn.getUTCFullYear()).slice(-2);

    return `${hh}:${mm} ${dd}/${mmMonth}/${yy}`;
  }, []);

  const getFuelPreferenceLabel = useCallback((fuelPreference?: string) => {
    switch (fuelPreference) {
      case "ELECTRIC":
        return "Xe điện";
      case "GASOLINE":
        return "Xe xăng";
      case "ANY":
      default:
        return "Không yêu cầu";
    }
  }, []);

  const getStatusLabel = useCallback((status?: string) => {
    switch (status) {
      case "ACCEPTED":
        return "Đã nhận";
      case "CONTACTED":
        return "Đã liên hệ khách";
      case "IN_PROGRESS":
        return "Đang trên hành trình";
      case "COMPLETED":
        return "Đã hoàn thành";
      case "CANCELLED":
        return "Đã huỷ";
      case "PENDING":
      default:
        return "Chờ nhận";
    }
  }, []);

  const getTripIncomeBreakdown = useCallback((trip: MyTripItem) => {
    const totalPrice = Number(trip.totalPrice ?? 0);
    const commissionAmount = Number(trip.commissionAmountSnapshot ?? 0);
    const driverVatAmount = Number(trip.driverVatAmountSnapshot ?? 0);
    const driverPitAmount = Number(trip.driverPitAmountSnapshot ?? 0);
    const driverTaxTotal = Number(
      trip.driverTaxTotalSnapshot ?? driverVatAmount + driverPitAmount,
    );
    const requiredWalletAmount = Number(
      trip.requiredWalletAmountSnapshot ?? commissionAmount + driverTaxTotal,
    );
    const driverReceive = Number(
      trip.driverReceiveSnapshot ??
        Math.max(0, totalPrice - requiredWalletAmount),
    );

    return {
      totalPrice,
      commissionAmount,
      driverVatAmount,
      driverPitAmount,
      driverTaxTotal,
      requiredWalletAmount,
      driverReceive,
    };
  }, []);

  const normalizeImageUrl = useCallback((fileUrl?: string | null) => {
    const raw = String(fileUrl || "").trim();

    if (!raw) {
      return null;
    }

    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      return raw;
    }

    if (raw.startsWith("/")) {
      return `${API_BASE_URL}${raw}`;
    }

    return `${API_BASE_URL}/${raw}`;
  }, []);

  const getAcceptLockRemainingSeconds = useCallback(
    (trip: AvailableTripItem, live = false) =>
      acceptCountdownSeconds(
        trip.driverAcceptOpenAt,
        live ? driverServerClock.now() : currentTimeMs,
      ),
    [currentTimeMs],
  );

  const loadDriverMenuProfile = useCallback(async () => {
    try {
      const token = await getDriverToken();

      if (!token) {
        return;
      }

      const data = await getMyDriverProfile(token);
      const profile = data?.profile;

      const documents = Array.isArray(profile?.documents)
        ? profile.documents
        : [];

      const portraitDoc = documents.find((doc: any) => {
        const docType = String(
          doc?.type || doc?.documentType || doc?.docType || "",
        ).toUpperCase();

        return docType === "PORTRAIT";
      });

      const portraitAny = portraitDoc as any;

      const portraitUrl =
        portraitAny?.viewUrl ||
        portraitAny?.signedUrl ||
        portraitAny?.fileUrl ||
        portraitAny?.file_url ||
        portraitAny?.url ||
        portraitAny?.publicUrl ||
        portraitAny?.s3Url ||
        null;

      setDriverMenuName(getDriverDisplayName(profile));
      setDriverMenuPhone(
        formatVietnamesePhone(profile?.phone) || "Chưa có số điện thoại",
      );
      setDriverMenuAvatar(normalizeImageUrl(portraitUrl));
    } catch {
      setDriverMenuName("Tài xế GoViet247");
      setDriverMenuPhone("Chưa có số điện thoại");
      setDriverMenuAvatar(null);
    }
  }, [normalizeImageUrl]);

  const loadSupportConfig = useCallback(async () => {
    try {
      const base = String(API_BASE_URL || "").replace(/\/+$/, "");
      const url = base.endsWith("/api")
        ? `${base}/public/system-config`
        : `${base}/api/public/system-config`;

      const res = await fetch(url);
      const json = await res.json().catch(() => ({}));

      const data = json?.data || {};

      // 🔥 support phone (giữ logic cũ)
      if (data?.supportPhoneDriver) {
        setSupportPhone(data.supportPhoneDriver);
      }

      // 🔥 branding
      if (data?.brandName) {
        setBrandName(data.brandName);
      }

      if (data?.brandLogoUrl) {
        setBrandLogoUrl(data.brandLogoUrl);
      }
    } catch (err) {
      console.warn("loadSupportConfig error:", err);
    }
  }, []);

  const forceLogoutWithBlockedStatus = useCallback(
    async (status?: string | null, reason?: string | null) => {
      if (runtimeBlockHandledRef.current) {
        return;
      }

      runtimeBlockHandledRef.current = true;

      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      await removeDriverToken();

      const normalizedStatus = String(status || "").toUpperCase();

      let title = "Thông báo";
      let message =
        "Tài khoản của bạn hiện không thể tiếp tục sử dụng ứng dụng.";

      if (normalizedStatus === "REJECTED") {
        title = "Hồ sơ bị từ chối";
        message =
          reason?.trim() ||
          "Hồ sơ tài xế của bạn đã bị từ chối. Vui lòng liên hệ hỗ trợ để biết thêm chi tiết.";
      }

      if (normalizedStatus === "SUSPENDED") {
        title = "Tài khoản bị tạm khóa";
        message =
          reason?.trim() ||
          "Tài khoản tài xế của bạn đang bị tạm khóa. Vui lòng liên hệ hỗ trợ để biết thêm chi tiết.";
      }

      // Web: dùng window.alert rồi replace ngay cho chắc
      if (Platform.OS === "web") {
        window.alert(`${title}\n\n${message}`);
        router.replace("/");
        return;
      }

      // Native: giữ Alert chuẩn
      Alert.alert(title, message, [
        {
          text: "OK",
          onPress: () => {
            router.replace("/");
          },
        },
      ]);
    },
    [],
  );

  const enforceDriverAccessGuard = useCallback(async () => {
    const token = await getDriverToken();

    if (!token) {
      router.replace("/");
      return false;
    }

    try {
      const data = await getMyDriverProfile(token);

      if (!data?.hasDriverProfile) {
        router.replace("/driver-profile/create");
        return false;
      }

      const profile = data?.profile;
      const status = String(profile?.status || "").toUpperCase();

      if (status === "REJECTED") {
        await forceLogoutWithBlockedStatus(
          status,
          profile?.rejectReason || "Hồ sơ tài xế của bạn đã bị từ chối.",
        );
        return false;
      }

      if (status === "SUSPENDED") {
        await forceLogoutWithBlockedStatus(
          status,
          profile?.suspendReason ||
            "Tài khoản tài xế của bạn đang bị tạm khóa.",
        );
        return false;
      }

      return true;
    } catch (error: any) {
      // A profile/network error is not proof that authentication expired.
      if (error instanceof ApiError && error.status === 401) {
        await removeDriverToken();
        router.replace("/");
        return false;
      }

      setAvailableError("Chưa thể kiểm tra tài khoản. Vui lòng kéo xuống để thử lại.");
      setMyTripsError("Chưa thể tải dữ liệu. Vui lòng thử lại.");
      setLoadingAvailable(false);
      setLoadingMyTrips(false);
      return false;
    }
  }, [forceLogoutWithBlockedStatus]);

  const myTripsVersion=useRef(0);
  const availableFetchRef=useRef<{promise:Promise<void>|null;pending:boolean}>({promise:null,pending:false});
  const loadAvailableTrips = useCallback(async () => {
    const queue=availableFetchRef.current;queue.pending=true;
    if(queue.promise)return queue.promise;
    queue.promise=(async()=>{
    do{
    queue.pending=false;
    const request = availableTripStateRef.current.beginRequest();
    try {
      setAvailableError("");
      // Order the complete list before the position guard sees it, including re-approved trips.
      const items = sortTripList(await getAvailableTrips(), "updated:desc");
      setCurrentTimeMs(driverServerClock.now());
      const snapshot = availableTripStateRef.current.applySnapshot(request, items);
      if(recoveringConnection.current){
        recoveringConnection.current=false;
        refreshMineOnReconnect.current();
      }
      if (snapshot) {
        for(const t of snapshot)taken.current.delete(t.id);
        presentationRef.current.publish(snapshot);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Không thể tải danh sách chuyến.";
      recoveringConnection.current=true;
      setAvailableError(message);
    } finally {
      setLoadingAvailable(false);
    }
    }while(queue.pending);
    })();
    try{await queue.promise;}finally{queue.promise=null;}
  }, []);

  const loadMyTrips = useCallback(async () => {
    const version=++myTripsVersion.current;
    try {
      const items = await getMyTrips({ scope: "active" });
      if(version===myTripsVersion.current){setMyTripsError("");setMyTrips(items);}
    } catch (error) {
      if(version!==myTripsVersion.current)return;
      const message =
        error instanceof Error ? error.message : "Không thể tải đơn của tôi.";
      setMyTripsError(message);
    } finally {
      if(version===myTripsVersion.current)setLoadingMyTrips(false);
    }
  }, []);

  useEffect(()=>{
    if(!isFocused)return;
    let busy=false;
    const tick=async()=>{
      if(busy || AppState.currentState!=="active")return;
      busy=true;
      try{await loadMyTrips();}finally{busy=false;}
    };
    if(activeTab==="MY_TRIPS" && !acceptingTripRef.current)void tick();
    const timer=setInterval(tick,activeTab==="MY_TRIPS"?10000:30000);
    return ()=>clearInterval(timer);
  },[isFocused,activeTab,loadMyTrips]);

  useEffect(()=>{
    refreshMineOnReconnect.current=()=>{if(isFocused && AppState.currentState==="active")void loadMyTrips();};
  },[isFocused,loadMyTrips]);

  const loadDashboardData = useCallback(async () => {
    const canContinue = await enforceDriverAccessGuard();

    if (!canContinue) {
      return;
    }

    await Promise.all([
      loadAvailableTrips(),
      loadMyTrips(),
      loadSupportConfig(),
      loadDriverMenuProfile(),
      refreshNotifications(),
    ]);
  }, [
    enforceDriverAccessGuard,
    loadAvailableTrips,
    loadMyTrips,
    loadSupportConfig,
    loadDriverMenuProfile,
    refreshNotifications,
  ]);

  const reloadTripsFromRealtime = useCallback(async () => {
    realtimeReloadPendingRef.current = true;
    if (realtimeLoadingRef.current) return;
    realtimeLoadingRef.current = true;
    try {
      do {
        realtimeReloadPendingRef.current = false;
        await Promise.allSettled([loadAvailableTrips(), loadMyTrips()]);
      } while (realtimeReloadPendingRef.current);
    } finally {
      realtimeLoadingRef.current = false;
    }
  }, [loadAvailableTrips, loadMyTrips]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    let disposed = false;
    let inFlight = false;

    async function reconcileAvailableTrips() {
      if (disposed || inFlight || AppState.currentState !== "active" || !isFocused) return;
      inFlight = true;
      try {
        // Recover missed socket events independently of My Trips or notification requests.
        await loadAvailableTrips();
      } finally {
        inFlight = false;
      }
    }

    const timer = setInterval(() => void reconcileAvailableTrips(), 5000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reconcileAvailableTrips();
    });
    return () => {
      disposed = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [loadAvailableTrips,isFocused]);

  useEffect(() => {
    const refreshClock = (force = false) => {
      if (AppState.currentState !== "active") return;
      const now = driverServerClock.now();
      // Check frequently, but render only when a displayed second actually changes.
      setCurrentTimeMs((previous) => force || availableTrips.some((trip) =>
        acceptCountdownSeconds(trip.driverAcceptOpenAt, previous) !==
        acceptCountdownSeconds(trip.driverAcceptOpenAt, now),
      ) ? now : previous);
    };
    // Recompute from elapsed time; never decrement a counter that can drift in the background.
    const timer = setInterval(() => refreshClock(), 250);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshClock(true);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [availableTrips]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        const prevState = appStateRef.current;
        appStateRef.current = nextState;

        console.log("[DriverAppState] change:", prevState, "->", nextState);

        if (nextState === "active") {
          console.log(
            "[DriverAppState] app active, socket connected =",
            socketRef.current?.connected ?? false,
          );

          if (socketRef.current) {
            if (socketRef.current.connected) {
              if (socketUserIdRef.current) {
                console.log(
                  "[DriverAppState] socket already connected, registerDriver again:",
                  socketUserIdRef.current,
                );
                socketRef.current.emit("registerDriver", {
                  userId: socketUserIdRef.current,
                });
              }
            } else {
              console.log(
                "[DriverAppState] socket disconnected, reconnect now",
              );
              socketRef.current.connect();
            }
          } else {
            console.log("[DriverAppState] socket not ready yet");
          }

          void loadDashboardData();
        }
      },
    );

    return () => {
      subscription.remove();
    };
  }, [loadDashboardData]);

  useEffect(() => {
    const prevUnread = prevUnreadCountRef.current;
    const hasNewUnread = unreadCount > prevUnread;

    if (
      hasNewUnread &&
      appStateRef.current === "active" &&
      !notificationModalVisible
    ) {
      void playTripChangedNotify();
    }

    prevUnreadCountRef.current = unreadCount;
  }, [notificationModalVisible, unreadCount]);

  useEffect(() => {
    let mounted = true;
    let socket: Socket | null = null;

    async function setupRealtime() {
      try {
        const token = await getDriverToken();

        if (!token || !mounted) {
          console.log("[DriverSocket] skip setup: missing token or unmounted");
          return;
        }

        const meData = await getMe(token);
        const userId = meData?.user?.id;

        if (!userId || !mounted) {
          console.log("[DriverSocket] skip setup: missing userId or unmounted");
          return;
        }

        socketUserIdRef.current = userId;

        console.log("[DriverSocket] setup with API_BASE_URL =", API_BASE_URL);
        console.log("[DriverSocket] setup with userId =", userId);

        socket = io(API_BASE_URL, {
          auth: async (cb) => cb({ token: await getDriverToken() }),
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          timeout: 20000,
          transports: ["websocket", "polling"],
        });

        socketRef.current = socket;

        socket.on("connect", () => {
          console.log("[DriverSocket] connected:", socket?.id);
          console.log(
            "[DriverSocket] emit registerDriver with userId =",
            userId,
          );
          socket?.emit("registerDriver", { userId });
          // Recover changes missed while disconnected, including cancellations.
          void reloadTripsFromRealtime();
        });

        socket.on("disconnect", (reason) => {
          console.log("[DriverSocket] disconnected:", reason);
        });

        socket.on("connect_error", (error) => {
          console.log("[DriverSocket] connect_error:", error?.message || error);
        });

        socket.io.on("reconnect_attempt", (attempt) => {
          console.log("[DriverSocket] reconnect_attempt:", attempt);
        });

        socket.io.on("reconnect", (attempt) => {
          console.log("[DriverSocket] reconnected after attempt:", attempt);
          console.log(
            "[DriverSocket] emit registerDriver again after reconnect, userId =",
            userId,
          );
          socket?.emit("registerDriver", { userId });
        });

        socket.io.on("reconnect_error", (error) => {
          console.log(
            "[DriverSocket] reconnect_error:",
            error?.message || error,
          );
        });

        socket.io.on("reconnect_failed", () => {
          console.log("[DriverSocket] reconnect_failed");
        });

        socket.on("trip:new", async (payload) => {
          console.log("[DriverSocket] trip:new", payload);

          const removedId = availableTripStateRef.current.handleEvent(payload);
          if (removedId) {
            if((payload.toStatus || payload.status)==="ACCEPTED")taken.current.add(removedId);
            presentationRef.current.remove(removedId);
          }
          await reloadTripsFromRealtime();
        });

        socket.on("trip:changed", async (payload) => {
          console.log("[DriverSocket] trip:changed", payload);

          const removedId = availableTripStateRef.current.handleEvent(payload);
          if (removedId) {
            if((payload.toStatus || payload.status)==="ACCEPTED")taken.current.add(removedId);
            presentationRef.current.remove(removedId);
          }

          // Invalidate immediately; keep the card position briefly while refreshing.
          const refresh = reloadTripsFromRealtime();
          if (appStateRef.current === "active" && !payload?.silent) {
            void playTripChangedNotify();
          }
          await refresh;
        });

        socket.on("admin:dashboard_changed", async (payload) => {
          console.log("[DriverSocket] admin:dashboard_changed", payload);
        });

        socket.on("driver:notification_changed", async (payload) => {
          console.log("[DriverSocket] driver:notification_changed", payload);
          await refreshNotifications();
        });
      } catch (error) {
        console.error("[DriverSocket] setup error:", error);
      }
    }

    setupRealtime();

    return () => {
      mounted = false;

      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      socketUserIdRef.current = null;
    };
  }, [reloadTripsFromRealtime, refreshNotifications]);

  const handleRefresh = useCallback(async () => {
    try {
      setRefreshing(true);

      const canContinue = await enforceDriverAccessGuard();

      if (!canContinue) {
        return;
      }

      await loadDashboardData();
    } finally {
      setRefreshing(false);
    }
  }, [enforceDriverAccessGuard, loadDashboardData]);

  const handleCloseMenu = useCallback(() => {
    setMenuVisible(false);
  }, []);

  const handleOpenMenu = useCallback(() => {
    setMenuVisible(true);
  }, []);

  const handleOpenNotifications = useCallback(async () => {
    setNotificationModalVisible(true);

    if (unreadCount > 0) {
      try {
        await markAllAsRead();
      } catch (error: any) {
        console.error("mark notifications as read error", error);
      }
    }
  }, [markAllAsRead, unreadCount]);

  useEffect(()=>{
    const id=String(notificationParams.focusTripId||"");
    if(!id)return;
    let active=true;setFocusedTripId("");focusedTripY.current={};focusedTripScrolled.current=false;
    async function openTarget(){
      try{
        const [available,mine]=await Promise.all([getAvailableTrips(),getMyTrips({scope:"active"})]);
        if(!active)return;
        if(mine.some(item=>item.id===id)){
          setActiveTab("MY_TRIPS");await loadMyTrips();
        }else if(available.some(item=>item.id===id)){
          setActiveTab("AVAILABLE");await loadAvailableTrips();
        }else{
          Alert.alert("Chuyến không còn khả dụng","Chuyến có thể đã được nhận, hủy hoặc không còn trong danh sách của bạn.");
          setActiveTab("AVAILABLE");await loadAvailableTrips();return;
        }
        if(active)setFocusedTripId(id);
      }catch{if(active)Alert.alert("Chưa mở được chuyến","Vui lòng kiểm tra kết nối rồi bấm lại thông báo.");}
    }
    void openTarget();
    return()=>{active=false;};
  },[notificationParams.focusTripId,notificationParams.focusRequest,loadAvailableTrips,loadMyTrips]);
  useEffect(()=>{
    if(!focusedTripId)return;
    const y=focusedTripY.current[focusedTripId];
    if(y!==undefined&&!focusedTripScrolled.current&&focusedTripScroll.current){focusedTripScrolled.current=true;focusedTripScroll.current.scrollTo({y:Math.max(0,y-12),animated:true});}
  },[focusedTripId,activeTab,availableTrips,myTrips]);
  useEffect(() => {
    let active=true;
    setTargetNotification(null);
    if(notificationParams.openNotifications === "1") {
      if(notificationParams.notificationId)setNotificationModalVisible(true);else void handleOpenNotifications();
      void refreshNotifications();
      if(notificationParams.notificationId) void fetchDriverNotifications(String(notificationParams.notificationId)).then(data=>{
        if(!active)return;
        setTargetNotification(data.items[0] || null);
        if(data.items[0])void markAllDriverNotificationsAsRead(data.items[0].id).then(()=>refreshNotifications()).catch(()=>{});
        if(!data.items.length) Alert.alert("Thông báo không còn khả dụng","Thông báo đã được gỡ hoặc không thuộc tài khoản đang đăng nhập.");
      }).catch(()=>{if(active)Alert.alert("Chưa tải được thông báo","Vui lòng kiểm tra kết nối rồi mở lại thông báo.");});
    }
    return ()=>{active=false;};
  }, [notificationParams.notificationId, notificationParams.focusRequest, notificationParams.openNotifications]);

  const handleCloseNotifications = useCallback(() => {
    setNotificationModalVisible(false);
  }, []);

  const handleLogout = async () => {
    try { await logoutSession(); } catch {
      Alert.alert("Chưa thể đăng xuất", "Vui lòng kiểm tra kết nối và thử lại.");
      return;
    }
    handleCloseMenu();

    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    await removeDriverToken();
    router.replace("/");
  };

  const handleOpenCustomerBooking = useCallback(async () => {
    try {
      const supported = await Linking.canOpenURL(CUSTOMER_BOOKING_URL);

      if (!supported) {
        Alert.alert(
          "Không thể mở trang đặt xe",
          "Thiết bị hiện không mở được đường dẫn đặt xe.",
        );
        return;
      }

      await Linking.openURL(CUSTOMER_BOOKING_URL);
    } catch {
      Alert.alert(
        "Không thể mở trang đặt xe",
        "Có lỗi xảy ra khi mở trang đặt xe.",
      );
    }
  }, []);

  const handleMenuPress = useCallback(
    async (key: DriverMenuKey) => {
      handleCloseMenu();

      switch (key) {
        case "HOME":
          setActiveTab("AVAILABLE");
          return;

        case "PROFILE":
          try {
            const token = await getDriverToken();

            if (!token) {
              throw new Error("Phiên đăng nhập đã hết hạn.");
            }

            const data = await getMyDriverProfile(token);

            if (!data?.hasDriverProfile) {
              router.push("/driver-profile/create");
              return;
            }

            const status = data.profile?.status;

            if (status === "PENDING") {
              router.push("/driver-profile/pending");
              return;
            }

            if (status === "REJECTED") {
              router.push("/driver-profile/rejected");
              return;
            }

            if (status === "SUSPENDED") {
              router.push("/driver-profile/suspended");
              return;
            }

            if (status === "VERIFIED") {
              router.push("/driver-profile");
              return;
            }

            router.push("/driver-profile/create");
          } catch (error: any) {
            Alert.alert(
              "Không mở được hồ sơ",
              error?.message || "Không thể tải hồ sơ tài xế.",
            );
          }
          return;

        case "SECURITY":
          router.push("/security" as Href);
          return;

        case "HISTORY":
          router.push("/trip-history");
          return;

        case "WALLET":
          router.push("/wallet");
          return;

        case "NOTIFICATIONS":
          await handleOpenNotifications();
          return;

        case "BOOKING":
          await handleOpenCustomerBooking();
          return;

        case "RULES":
          router.push("/rules");
          return;

        case "SUPPORT":
          router.push("/support");
          return;

        case "FEEDBACK":
          router.push("/feedback");
          return;

        case "LOGOUT":
          await handleLogout();
          return;

        default:
          return;
      }
    },
    [
      handleCloseMenu,
      handleLogout,
      handleOpenCustomerBooking,
      handleOpenNotifications,
    ],
  );

  const handleAcceptTrip = useCallback(
    async (tripId: string) => {
      if (acceptingTripRef.current || !availableTripStateRef.current.canAccept(tripId) || !presentationRef.current.canAccept(tripId)) return;
      const trip = availableTrips.find((t) => t.id === tripId);
      if (!trip) return;
      const remainingSeconds = getAcceptLockRemainingSeconds(trip, true);

      if (remainingSeconds > 0) {
        return;
      }

      try {
        setLastTouchedTripId(tripId);
        acceptingTripRef.current = tripId;
        setAcceptingTripId(tripId);
        const generation=driverSessionGeneration();
        const live=()=>mounted.current && generation===driverSessionGeneration();
        const swipe=swipeRef.current;
        swipeRef.current=null;
        if(!swipe || swipe.id!==tripId || swipe.updatedAt!==trip.updatedAt)return;
        let result;
        try{
          result=await acceptDriverTrip(tripId,trip.updatedAt,{...swipe,sentAt:new Date().toISOString(),os:Platform.OS,appVersion:Constants.expoConfig?.version});
          if(!live())return;
          if(result?.trip)void reportReceipt(result.trip,"APP_RECEIVED");
        }catch(err:any){
          if(!live())return;
          if(err.code!=="NETWORK_UNCONFIRMED" && err.code!=="TRIP_ALREADY_YOURS" && !(err.status>=500))throw err;
          setChecking(true);
          const found=await recoverAcceptedTrip(tripId,()=>getMyTrips({scope:"active",recovery:true}),live);
          if(!live())return;
          if(!found){
            if(taken.current.has(tripId))throw {code:"TRIP_NOT_AVAILABLE",message:"Chuyến đã có tài xế nhận. Hãy kiểm tra Đơn của tôi."};
            throw {code:"NETWORK_UNCONFIRMED"};
          }
          result={trip:found,wallet:undefined};
          void reportReceipt(found,"APP_RECOVERED");
        }
        setJustAccepted(tripId);
        requestedTabOffset.current=null;
        availableTripStateRef.current.markUnavailable(tripId);
        presentationRef.current.remove(tripId);

        // The committed response contains the trip; render immediately.
        ++myTripsVersion.current;
        if(result?.trip?.id===tripId)setMyTrips(old=>[result.trip!,...old.filter(item=>item.id!==tripId)]);
        void Promise.allSettled([loadAvailableTrips(), loadMyTrips()]);
        focusedTripY.current={};focusedTripScrolled.current=false;
        setFocusedTripId(tripId);setActiveTab("MY_TRIPS");

        const fee = result?.wallet?.requiredWalletAmount;
        showSuccess(typeof fee === "number"
          ? `Nhận chuyến thành công. Phí nhận chuyến: ${formatMoney(fee)}.`
          : "Nhận chuyến thành công.");
      } catch (error: any) {
        if(error.code==="TRIP_ALREADY_ACCEPTED")taken.current.add(tripId);
        if (confirmsTripUnavailable(error)) {
          availableTripStateRef.current.markUnavailable(tripId);
          presentationRef.current.remove(tripId);
        }
        const message = tripAcceptFeedback(error);
        if (message) showTripAcceptError(message);
        // Refreshes must not replace the acceptance error or imply an automatic retry.
        void Promise.allSettled([loadAvailableTrips(), loadMyTrips()]);
      } finally {
        setChecking(false);
        acceptingTripRef.current = null;
        setAcceptingTripId(null);
      }
    },
    [
      availableTrips,
      getAcceptLockRemainingSeconds,
      loadAvailableTrips,
      loadMyTrips,
    ],
  );

  const handleConfirmStatusChange = useCallback(
    async () => {
      if (!statusConfirmTrip) {
        return;
      }

      if(statusAtConfirmation.current!==statusConfirmTrip.status){setStatusConfirmTripId(null);Alert.alert("Trạng thái đã thay đổi","Vui lòng kiểm tra lại chuyến trước khi cập nhật.");return;}
      const nextStatus =
        statusConfirmTrip.status === "ACCEPTED"
          ? "CONTACTED"
          : statusConfirmTrip.status === "CONTACTED"
            ? "IN_PROGRESS"
            : statusConfirmTrip.status === "IN_PROGRESS"
              ? "COMPLETED"
              : null;

      if (!nextStatus) {
        setStatusConfirmTripId(null);
        return;
      }

      try {
        setChangingTripId(statusConfirmTrip.id);
        const result = await changeDriverTripStatus(statusConfirmTrip.id, nextStatus);

        setStatusConfirmTripId(null);

        await Promise.all([loadAvailableTrips(), loadMyTrips()]);

        const successMessages = {
          CONTACTED: "Đã xác nhận liên hệ khách.",
          IN_PROGRESS: "Đã xác nhận đón khách.",
          COMPLETED: "Đã hoàn thành chuyến.",
        };

        showSuccess(result?.trip?.awaitingPartnerCompletion ? "Đã xác nhận trả khách. Chờ đối tác xác nhận hoàn thành." : successMessages[nextStatus]);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Không thể cập nhật trạng thái chuyến.";

        showError(message);
      } finally {
        setChangingTripId(null);
      }
    },
    [loadAvailableTrips, loadMyTrips, statusConfirmTrip],
  );

  const getStatusActionLabel = ({status, isPartnerTrip}: MyTripItem) => {
    if (status === "ACCEPTED") return "Đã liên hệ khách";
    if (status === "CONTACTED") return "Xác nhận đã đón khách";
    if (status === "IN_PROGRESS") return isPartnerTrip ? "Đã chở khách xong" : "Hoàn thành chuyến";
    return "Cập nhật trạng thái";
  };

  const getStatusConfirmationContent = (trip: MyTripItem | null) => {

    if (trip?.status === "ACCEPTED") {
      return {
        title: "Xác nhận đã liên hệ khách",
        message:
          "Bạn xác nhận đã gọi điện và trao đổi thông tin chuyến đi với khách hàng?",
        note: "",
        confirmLabel: "Xác nhận đã liên hệ",
      };
    }

    if (trip?.status === "CONTACTED") {
      return {
        title: "Xác nhận đã đón khách",
        message: `Bạn xác nhận khách đã lên xe và bạn đã gửi hình ảnh kèm định vị điểm đón trong Liên hệ chuyến để Admin kiểm tra?`,
        note: "Chuyến đi sẽ được chuyển sang trạng thái Đang trên hành trình.",
        confirmLabel: "Xác nhận đã đón",
      };
    }

    if (trip?.isPartnerTrip && trip.status === "IN_PROGRESS") {
      return {
        title: "Xác nhận đã chở khách xong",
        message: "Bạn xác nhận đã trả khách an toàn và đã gửi ảnh, định vị điểm trả trong Liên hệ chuyến?",
        note: "Chat vẫn mở để đối soát. Đối tác sẽ xác nhận hoàn thành chuyến sau.",
        confirmLabel: "Xác nhận đã trả khách",
      };
    }
    return {
      title: "Xác nhận hoàn thành chuyến",
      message: `Bạn xác nhận đã trả khách an toàn và đã gửi hình ảnh kèm định vị điểm trả trong Liên hệ chuyến để Admin kiểm tra?`,
      note: "Vui lòng kiểm tra kỹ trước khi hoàn thành chuyến.",
      confirmLabel: "Xác nhận hoàn thành",
    };
  };

  const handlePressCancel = useCallback((trip: MyTripItem) => {
    if (trip.status === "IN_PROGRESS") {
      setInProgressBlockedTripId(trip.id);
      return;
    }

    setCancelNote("");setCancelTripId(trip.id);
  }, []);

  const handleConfirmCancel = useCallback(async () => {
    if (!cancelTripId) {
      return;
    }

    try {
      setCancelingTripId(cancelTripId);
      const result = await cancelDriverTrip(cancelTripId,cancelNote.trim());

      setCancelTripId(null);

      await Promise.all([loadAvailableTrips(), loadMyTrips()]);

      const penalty = Number(result?.penalty?.amount || 0);
      showSuccess(penalty > 0
        ? `Đã hủy chuyến. Phạt hủy chuyến: ${formatMoney(penalty)}.`
        : "Đã hủy chuyến.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể huỷ chuyến.";

      showError(message);
    } finally {
      setCancelingTripId(null);
    }
  }, [cancelNote, cancelTripId, loadAvailableTrips, loadMyTrips]);

  const copyTripValue = useCallback(async (value: string, label: string) => {
    const text = String(value || "").trim();

    if (!text) {
      showError(`Không có ${label.toLowerCase()} để sao chép.`);
      return;
    }

    try {
      await Clipboard.setStringAsync(text);
      showSuccess(`Đã sao chép ${label.toLowerCase()}.`);
    } catch {
      showError("Không thể sao chép. Vui lòng thử lại.");
    }
  }, []);

  const callCustomer = useCallback(async (phone: string) => {
    const url = phoneCallUrl(phone);
    if (!url) { showError("Số điện thoại khách chưa hợp lệ. Vui lòng liên hệ GoViet247."); return; }
    try { await Linking.openURL(url); }
    catch { showError("Không mở được cuộc gọi. Anh/chị vui lòng gọi trực tiếp số khách hiển thị trên chuyến."); }
  }, []);

  const renderCopyableTripRow = useCallback(
    (icon: string, label: string, value: string) => (
      <View style={styles.infoRow}>
        <Text style={styles.infoIcon}>{icon}</Text>
        <Text style={styles.infoText}>
          {label}: {value}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Sao chép ${label}`}
          accessibilityHint="Sao chép nội dung để dán vào ứng dụng khác"
          style={styles.copyButton}
          activeOpacity={0.75}
          onPress={() => void copyTripValue(value, label)}
        >
          <Ionicons name="copy-outline" size={20} color="#1D4ED8" />
        </TouchableOpacity>
      </View>
    ),
    [copyTripValue],
  );

  const renderTripStops = useCallback(
    (
      trip: AvailableTripItem | MyTripItem,
      mode: "masked" | "full" = "full",
    ) => {
      const stops = Array.isArray(trip?.stops) ? trip.stops : [];

      if (!stops.length) {
        return null;
      }

      return stops.map((stop, index) => (
        <View
          key={stop.id || `${trip.id}-stop-${index}`}
          style={styles.infoRow}
        >
          <Text style={styles.infoIcon}>🛑</Text>
          <Text style={styles.infoText}>
            Điểm dừng {index + 1}:{" "}
            {mode === "masked"
              ? stop.addressMasked || stop.address || ""
              : stop.address || stop.addressMasked || ""}
          </Text>
        </View>
      ));
    },
    [],
  );

  const getTripRouteDisplay = useCallback(
    (
      trip: AvailableTripItem | MyTripItem,
      mode: "masked" | "full" = "full",
    ) => {
      const points = driverTripRoutePoints(trip, { masked: mode === "masked" });
      const pickupLabel = points[0]?.label === "Điểm đón 1" ? "Điểm đón 1" : "Điểm đón";
      const destinations = points.filter(point => point.label !== "Điểm đón" && point.label !== "Điểm đón 1")
        .map((point, index) => ({ ...point, key: `${trip.id}-route-${index}` }));
      return { pickupLabel, destinations };
    },
    [],
  );

  const renderTripSchedule = (trip: AvailableTripItem | MyTripItem) => (
    <>
      <Text style={[styles.tripScheduleNotice, styles.pickupScheduleNotice]}>
        <Text style={styles.tripScheduleLabel}>Ngày giờ đón khách: </Text>
        {formatDateTime(trip.pickupTime)}
      </Text>
      {trip.direction === "ROUND_TRIP" && !!trip.returnTime && (
        <Text style={[styles.tripScheduleNotice, styles.returnScheduleNotice]}>
          <Text style={styles.tripScheduleLabel}>Ngày giờ quay về: </Text>
          {formatDateTime(trip.returnTime)}
        </Text>
      )}
    </>
  );

  const renderAvailableContent = () => {
    if (loadingAvailable) {
      return (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#F97316" />
          <Text style={styles.loadingText}>Đang tải danh sách chuyến...</Text>
        </View>
      );
    }

    if (availableError && !availableTrips.length) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Không thể tải dữ liệu</Text>
          <Text style={styles.emptyText}>{availableError}</Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={loadAvailableTrips}
            activeOpacity={0.85}
          >
            <Text style={styles.retryButtonText}>Tải lại</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (availableTrips.length === 0) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Chưa có chuyến nào</Text>
          <Text style={styles.emptyText}>
            Khi có chuyến đã duyệt và chưa có tài xế, danh sách sẽ hiển thị tại
            đây.
          </Text>
        </View>
      );
    }

    return availableTrips.map((trip) => {
      const isAccepting = acceptingTripId === trip.id;
      const remainingSeconds = getAcceptLockRemainingSeconds(trip);
      const isLocked = remainingSeconds > 0;
      const unavailable = !presentationRef.current.canAccept(trip.id) || !availableTripStateRef.current.canAccept(trip.id);
      const isDisabled = !!acceptingTripId || isLocked || unavailable;
      const routeDisplay = getTripRouteDisplay(trip, "masked");

      return (
        <View key={trip.id} onLayout={event=>{
          const y=event.nativeEvent.layout.y;focusedTripY.current[trip.id]=y;
          if(focusedTripId===trip.id&&!focusedTripScrolled.current&&focusedTripScroll.current){focusedTripScrolled.current=true;focusedTripScroll.current.scrollTo({y:Math.max(0,y-12),animated:true});}
        }} style={[styles.tripCard,unavailable?{backgroundColor:"#e2e8f0",opacity:.68}:undefined,(focusedTripId===trip.id||lastTouchedTripId===trip.id)?{borderColor:"#f97316"}:undefined]}>
          <View style={styles.tripTopRow}>
            <View style={{flexDirection:"row",alignItems:"center",gap:6,flexWrap:"wrap",flexShrink:1}}><Text style={styles.tripIdBadge}>#{trip.id.slice(-8)}</Text><CopyTripIdButton tripId={trip.id}/></View>
            <Text style={styles.tripTime}>
              <Text style={styles.tripScheduleLabel}>Đón: </Text>
              {formatDateTime(trip.pickupTime)}
            </Text>
          </View>

          {!!trip.audienceLabel && (
            <View style={styles.audienceBadge}>
              <Text style={styles.audienceBadgeText}>Mở nhận: {trip.audienceLabel}</Text>
            </View>
          )}
          <Text style={styles.tripTitle}>{driverTripTitle(trip)}{trip.isPartnerTrip ? " · Chuyến đối tác" : ""}</Text>
          {trip.isPartnerTrip && <View style={{padding:12,backgroundColor:'#e6f4f1',borderRadius:8,marginBottom:8}}>
            <Text style={{fontWeight:'700'}}>Chuyến của đối tác</Text>
            <Text>Sau khi nhận chuyến, vui lòng chat hoặc gọi điều phối viên trong app GoViet247 để bảo mật thông tin khách hàng của đối tác.</Text>
          </View>}
          <ServiceSummary snapshot={trip.destinationService} />

          <View style={styles.fuelBadge}>
            <Text style={styles.fuelBadgeText}>
              Nhiên liệu: {getFuelPreferenceLabel(trip.fuelPreference)}
            </Text>
          </View>

          <View style={styles.priceRow}>
            <View style={styles.priceBlock}>
              <Text style={styles.priceLabel}>Giá chuyến</Text>
              <Text style={styles.priceSubLabel}>(tiền thu khách)</Text>
              <Text style={styles.customerPrice}>
                {formatMoney(trip.totalPrice)}
              </Text>
            </View>

            <View style={styles.priceBlockRight}>
              <Text style={styles.priceLabel}>Thu nhập ròng</Text>
              <Text style={styles.driverIncome}>
                {formatMoney(trip.driverReceive)}
              </Text>

              {/* <Text style={styles.requiredWalletHint}>
                Số dư tối thiểu để nhận chuyến:{" "}
                {formatMoney(trip.requiredWalletAmount)}
              </Text> */}
            </View>
          </View>

          <TripSurcharges trip={trip} />

          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>📍</Text>
            <Text style={styles.infoText}>
              {routeDisplay.pickupLabel}: {trip.pickupAddressMasked || trip.pickupAddress}
            </Text>
          </View>

          {routeDisplay.destinations.map((destination) => (
            <View key={destination.key} style={styles.infoRow}>
              <Text style={styles.infoIcon}>▸</Text>
              <Text style={styles.infoText}>
                {destination.label}: {destination.address}
              </Text>
            </View>
          ))}

          <TripNotes trip={trip} />

          <View style={styles.metaGroup}>
            {renderTripSchedule(trip)}
          </View>

          <View style={styles.cardFooter}>
            <SwipeAccept disabled={isDisabled || !isFocused}
              label={isAccepting ? (checking?"Đang kiểm tra kết quả…":"Đang nhận…") :
                unavailable ? (taken.current.has(trip.id)?"Đã có tài xế nhận":"Không còn khả dụng") :
                isLocked ? "Nhận sau "+remainingSeconds+"s" : "Vuốt sang phải để nhận chuyến"}
              begin={()=>{
                if(isDisabled || acceptingTripRef.current || !availableTripStateRef.current.canAccept(trip.id) ||
                    !presentationRef.current.begin(trip))return false;
                setSwiping(true);
                return true;
              }}
              end={submit=>{
                if(!mounted.current)return;
                const snapshot=presentationRef.current.finish(trip.id);
                setSwiping(false);
                if(!submit || !isFocused || activeTab!=="AVAILABLE")return;
                if(!snapshot || !availableTripStateRef.current.canAccept(trip.id)){
                  showTripAcceptError(taken.current.has(trip.id)?"Chuyến đã có tài xế nhận.":"Chuyến đã thay đổi hoặc không còn khả dụng. Vui lòng kiểm tra lại.");
                  return;
                }
                swipeRef.current=snapshot;
                void handleAcceptTrip(snapshot.id);
              }}/>
          </View>
        </View>
      );
    });
  };

  const renderStatusNotice = (trip: MyTripItem) => {
    if (trip.status === "ACCEPTED") {
      return (
        <View style={[styles.noticeBox, styles.noticeWarningBox]}>
          <Text style={[styles.noticeText, styles.noticeWarningText]}>
            ⚠️ Liên hệ khách ngay sau khi nhận chuyến, chậm nhất trong 15 phút để xác nhận chuyến.
          </Text>
        </View>
      );
    }

    if (trip.status === "CONTACTED") {
      return (
        <View style={[styles.noticeBox, styles.noticeInfoBox]}>
          <Text style={[styles.noticeText, styles.noticeInfoText]}>
            ℹ️ Vui lòng xin phép khách chụp hình như nội quy công ty và gửi định
            vị trong Liên hệ chuyến để Admin kiểm tra khi đón khách.
          </Text>
        </View>
      );
    }

    if (trip.status === "IN_PROGRESS") {
      return (
        <View style={[styles.noticeBox, styles.noticeInfoBox]}>
          <Text style={[styles.noticeText, styles.noticeInfoText]}>
            ℹ️ Vui lòng xin phép khách chụp hình như nội quy công ty và gửi định
            vị trong Liên hệ chuyến để Admin kiểm tra khi trả khách.
          </Text>
        </View>
      );
    }

    return null;
  };

  const renderMyTripsContent = () => {
    if (loadingMyTrips) {
      return (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#F97316" />
          <Text style={styles.loadingText}>Đang tải đơn của tôi...</Text>
        </View>
      );
    }

    if (myTripsError && !visibleMyTrips.length) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Không thể tải dữ liệu</Text>
          <Text style={styles.emptyText}>{myTripsError}</Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={loadMyTrips}
            activeOpacity={0.85}
          >
            <Text style={styles.retryButtonText}>Tải lại</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (visibleMyTrips.length === 0) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Chưa có đơn nào</Text>
          <Text style={styles.emptyText}>
            Khi tài xế nhận chuyến, danh sách sẽ hiển thị tại đây.
          </Text>
        </View>
      );
    }

    return sortTripList(visibleMyTrips).map((trip) => {
      const isChanging = changingTripId === trip.id;
      const isCanceling = cancelingTripId === trip.id;
      const isExpandedIncome = expandedIncomeTripId === trip.id;
      const income = getTripIncomeBreakdown(trip);
      const routeDisplay = getTripRouteDisplay(trip, "full");
      const contactName = trip.isPartnerTrip
        ? trip.partnerDispatcherName?.trim() || "Chưa cập nhật"
        : trip.riderName?.trim() || trip.riderPhone || "Chưa cập nhật";

      return (
        <View key={trip.id} onLayout={event=>{
          const key=trip.id+"_"+trip.acceptedAt;
          if(trip.acceptedAt && !rendered.current.has(key) && AppState.currentState==="active" && isFocused){
            rendered.current.add(key);
            void reportReceipt(trip,"APP_RENDERED");
          }
          const y=event.nativeEvent.layout.y;focusedTripY.current[trip.id]=y;
          if(focusedTripId===trip.id&&!focusedTripScrolled.current&&focusedTripScroll.current){focusedTripScrolled.current=true;focusedTripScroll.current.scrollTo({y:Math.max(0,y-12),animated:true});}
        }} style={[styles.tripCard,(focusedTripId===trip.id||lastTouchedTripId===trip.id)?{borderColor:"#f97316"}:undefined]}>
          {justAccepted===trip.id && <View style={{padding:12,marginBottom:10,backgroundColor:"#dcfce7",borderRadius:10}}>
            <Text style={{fontWeight:"800",color:"#166534"}}>Nhận chuyến thành công · {formatMoney(trip.totalPrice)}</Text>
            <Text>{trip.pickupAddress} → {trip.dropoffAddress}</Text>
            <Text>{formatDateTime(trip.pickupTime)} · {driverTripTitle(trip)}</Text>
            {trip.status==="ACCEPTED" && !trip.isPartnerTrip && <Text>Vui lòng liên hệ khách ngay để xác nhận chuyến.</Text>}
            <View style={{flexDirection:"row",gap:20}}>
              {!trip.isPartnerTrip && !!trip.riderPhone && <TouchableOpacity onPress={()=>callCustomer(trip.riderPhone)}><Text style={{paddingVertical:10,color:"#1455ad",fontWeight:"700"}}>Gọi khách</Text></TouchableOpacity>}
              <TouchableOpacity onPress={()=>setJustAccepted("")}><Text style={{paddingVertical:10,color:"#1455ad",fontWeight:"700"}}>Xem chuyến</Text></TouchableOpacity>
            </View>
          </View>}
          <View style={styles.tripTopRow}>
            <View style={{flexDirection:"row",alignItems:"center",gap:6,flexWrap:"wrap",flexShrink:1}}><Text style={styles.tripIdBadge}>#{trip.id.slice(-8)}</Text><CopyTripIdButton tripId={trip.id}/></View>
            <Text style={styles.tripTime}>
              <Text style={styles.tripScheduleLabel}>Đón: </Text>
              {formatDateTime(trip.pickupTime)}
            </Text>
          </View>

          <Text style={styles.tripTitle}>{driverTripTitle(trip)}{trip.isPartnerTrip ? " · Chuyến đối tác" : ""}</Text>
          {trip.isPartnerTrip && <View style={{padding:12,backgroundColor:'#e6f4f1',borderRadius:8,marginBottom:8}}>
            <Text style={{fontWeight:'700'}}>Chuyến đối tác</Text>
            <Text>{trip.partnerGreeting}</Text>
            <Text>Đây là chuyến của đối tác. Vui lòng chat hoặc gọi trực tiếp với điều phối viên trong app GoViet247 để xác nhận chuyến và bảo mật thông tin khách hàng của đối tác. Điều phối viên sẽ liên hệ khách.</Text>
          </View>}
          <TripChatButton tripId={trip.id} onOpen={()=>{setLastTouchedTripId(trip.id);router.push(`/trip-chat?tripId=${encodeURIComponent(trip.id)}` as Href);}} label={trip.isPartnerTrip ? "Chat / Gọi điều phối viên" : "Liên hệ khách / GoViet247"} prominent />
          <ServiceSummary snapshot={trip.destinationService} />

          <View style={styles.fuelBadge}>
            <Text style={styles.fuelBadgeText}>
              Nhiên liệu: {getFuelPreferenceLabel(trip.fuelPreference)}
            </Text>
          </View>

          {renderStatusNotice(trip)}

          <View style={styles.priceRow}>
            <View style={styles.priceBlock}>
              <Text style={styles.priceLabel}>Giá chuyến</Text>
              <Text style={styles.priceSubLabel}>(tiền thu khách)</Text>
              <Text style={styles.customerPrice}>
                {formatMoney(income.totalPrice)}
              </Text>
            </View>

            <View style={styles.priceBlockRight}>
              <Text style={styles.priceLabel}>Thu nhập ròng</Text>
              <Text style={styles.driverIncome}>
                {formatMoney(income.driverReceive)}
              </Text>
            </View>
          </View>

          <TripSurcharges trip={trip} />

          <TouchableOpacity
            style={styles.incomeToggleButton}
            activeOpacity={0.85}
            onPress={() =>
              setExpandedIncomeTripId((prev) =>
                prev === trip.id ? null : trip.id,
              )
            }
          >
            <Text style={styles.incomeToggleButtonText}>
              {isExpandedIncome
                ? "Ẩn chi tiết thu nhập"
                : "Xem chi tiết thu nhập"}
            </Text>
          </TouchableOpacity>

          {isExpandedIncome ? (
            <View style={styles.incomeBreakdownCard}>
              <View style={styles.incomeBreakdownRow}>
                <Text style={styles.incomeBreakdownLabel}>Giá chuyến</Text>
                <Text style={styles.incomeBreakdownValue}>
                  {formatMoney(income.totalPrice)}
                </Text>
              </View>

              <View style={styles.incomeBreakdownRow}>
                <Text style={styles.incomeBreakdownLabel}>
                  Hoa hồng nền tảng
                </Text>
                <Text style={styles.incomeBreakdownValue}>
                  -{formatMoney(income.commissionAmount)}
                </Text>
              </View>

              <View style={styles.incomeBreakdownRow}>
                <Text style={styles.incomeBreakdownLabel}>Thuế VAT tài xế</Text>
                <Text style={styles.incomeBreakdownValue}>
                  -{formatMoney(income.driverVatAmount)}
                </Text>
              </View>

              <View style={styles.incomeBreakdownRow}>
                <Text style={styles.incomeBreakdownLabel}>
                  Thuế TNCN tài xế
                </Text>
                <Text style={styles.incomeBreakdownValue}>
                  -{formatMoney(income.driverPitAmount)}
                </Text>
              </View>

              <View style={styles.incomeBreakdownDivider} />

              <View style={styles.incomeBreakdownRow}>
                <Text style={styles.incomeBreakdownLabelStrong}>
                  Tổng khấu trừ từ ví
                </Text>
                <Text style={styles.incomeBreakdownValueStrong}>
                  -{formatMoney(income.requiredWalletAmount)}
                </Text>
              </View>

              <View style={styles.incomeBreakdownRow}>
                <Text style={styles.incomeBreakdownLabelStrong}>
                  Thu nhập ròng
                </Text>
                <Text style={styles.incomeBreakdownNetValue}>
                  {formatMoney(income.driverReceive)}
                </Text>
              </View>
            </View>
          ) : null}


          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>👤</Text>
            <Text style={styles.infoText}>
              {trip.isPartnerTrip ? "Tên điều phối viên" : "Tên khách hàng"}: {contactName}
            </Text>
          </View>
          {!trip.isPartnerTrip && !!phoneCallUrl(trip.riderPhone) && <>
            {renderCopyableTripRow("☎", "Số điện thoại khách", trip.riderPhone)}
            <TouchableOpacity accessibilityRole="button" onPress={() => void callCustomer(trip.riderPhone)}>
              <Text style={styles.incomeToggleButtonText}>Gọi trực tiếp khách</Text>
            </TouchableOpacity>
          </>}
          {renderCopyableTripRow("📍", routeDisplay.pickupLabel, trip.pickupAddress)}

          {routeDisplay.destinations.map((destination) => (
            <View key={destination.key}>
              {renderCopyableTripRow("▸", destination.label, destination.address)}
            </View>
          ))}

          <TripNotes trip={trip} />

          <View style={styles.metaGroup}>
            <View style={styles.tripStatusRow}>
              <Text style={styles.metaText}>Trạng thái:</Text>

              <View
                style={[
                  styles.tripStatusBadge,
                  trip.status === "ACCEPTED" && styles.tripStatusBadgeAccepted,
                  trip.status === "CONTACTED" &&
                    styles.tripStatusBadgeContacted,
                  trip.status === "IN_PROGRESS" &&
                    styles.tripStatusBadgeInProgress,
                  trip.status === "COMPLETED" &&
                    styles.tripStatusBadgeCompleted,
                  trip.status === "CANCELLED" &&
                    styles.tripStatusBadgeCancelled,
                ]}
              >
                <Text
                  style={[
                    styles.tripStatusBadgeText,
                    trip.status === "ACCEPTED" &&
                      styles.tripStatusBadgeTextAccepted,
                    trip.status === "CONTACTED" &&
                      styles.tripStatusBadgeTextContacted,
                    trip.status === "IN_PROGRESS" &&
                      styles.tripStatusBadgeTextInProgress,
                    trip.status === "COMPLETED" &&
                      styles.tripStatusBadgeTextCompleted,
                    trip.status === "CANCELLED" &&
                      styles.tripStatusBadgeTextCancelled,
                  ]}
                >
                  {trip.awaitingPartnerCompletion ? PARTNER_COMPLETION_LABEL : getStatusLabel(trip.status)}
                </Text>
              </View>
            </View>

            {renderTripSchedule(trip)}

            {!!trip.acceptedAt && (
              <Text style={styles.metaText}>
                Nhận chuyến lúc: {formatDateTime(trip.acceptedAt)}
              </Text>
            )}
          </View>

          {!trip.awaitingPartnerCompletion && <View style={styles.cardFooterRow}>
            <TouchableOpacity
              style={[
                styles.leftActionButton,
                trip.status === "IN_PROGRESS" &&
                  styles.completeTripActionButton,
                (isChanging || isCanceling) && styles.acceptButtonDisabled,
              ]}
              onPress={() => {setLastTouchedTripId(trip.id);statusAtConfirmation.current=trip.status;setStatusConfirmTripId(trip.id);}}
              activeOpacity={0.85}
              disabled={isChanging || isCanceling}
            >
              <Text style={styles.acceptButtonText}>
                {isChanging
                  ? "Đang cập nhật..."
                  : getStatusActionLabel(trip)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.cancelButton,
                (isChanging || isCanceling) && styles.cancelButtonDisabled,
              ]}
              onPress={() => {setLastTouchedTripId(trip.id);handlePressCancel(trip);}}
              activeOpacity={0.85}
              disabled={isChanging || isCanceling}
            >
              <Text style={styles.cancelButtonText}>
                {isCanceling ? "Đang huỷ..." : "Huỷ chuyến"}
              </Text>
            </TouchableOpacity>
          </View>}
        </View>
      );
    });
  };

  const renderNotificationContent = () => {
    if (loadingNotifications) {
      return (
        <View style={styles.notificationLoadingWrap}>
          <ActivityIndicator size="small" color="#F97316" />
          <Text style={styles.notificationLoadingText}>
            Đang tải thông báo...
          </Text>
        </View>
      );
    }

    if (!notifications.length && !targetNotification) {
      return (
        <View style={styles.notificationEmptyWrap}>
          <Text style={styles.notificationEmptyTitle}>Chưa có thông báo</Text>
          <Text style={styles.notificationEmptyText}>
            Khi admin gửi thông báo hệ thống, nội dung sẽ hiển thị tại đây.
          </Text>
        </View>
      );
    }

    const focusedNotification = notifications.find(item => item.id === targetNotification?.id) || targetNotification;
    return [...(focusedNotification ? [focusedNotification] : []),...sortNotifications(notifications.filter(item=>item.id!==focusedNotification?.id))].map((item) => (
      <View key={item.id} style={[styles.notificationCard,item.id===notificationParams.notificationId ? {borderColor:"#F97316",borderWidth:2} : undefined]}>
        <View style={styles.notificationCardTop}>
          <Text style={styles.notificationBadge}>
            {item.isRead ? "ĐÃ ĐỌC" : "THÔNG BÁO"}
          </Text>
          <Text style={styles.notificationTime}>
            {formatDateTime(item.createdAt)}
          </Text>
        </View>

        <Text style={styles.notificationTitle}>{item.title}</Text>
        <NotificationContent item={item} message={item.message} onChange={async (id, changes) => {
          await updatePreference(id, changes);
          setTargetNotification(current => current?.id === id ? { ...current, ...changes } : current);
        }} />
      </View>
    ));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["left", "right", "bottom"]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.container}>
        <View
          style={[
            styles.header,
            {
              paddingTop: topInset + 4,
              paddingBottom: 4,
            },
          ]}
        >
          <TouchableOpacity
            style={styles.headerIconButton}
            activeOpacity={0.8}
            onPress={handleOpenMenu}
          >
            <Text style={styles.headerIcon}>☰</Text>
            {rulesStatus.needsAcceptance && <View accessibilityLabel="Có quy định mới cần xác nhận" style={{position:'absolute',top:6,right:4,width:8,height:8,borderRadius:4,backgroundColor:'#d32f2f'}} />}
          </TouchableOpacity>

          <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
            {brandLogoUrl ? (
              <Image
                source={{ uri: brandLogoUrl }}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 6,
                  marginRight: 8,
                }}
                resizeMode="contain"
              />
            ) : null}

            <Text style={styles.headerTitle} numberOfLines={1}>
              {brandName || "GoViet247"}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerIconButton}
            activeOpacity={0.8}
            onPress={() => void handleOpenNotifications()}
          >
            <Text style={styles.headerIcon}>🔔</Text>
            {unreadCount > 0 ? <View style={styles.headerBadgeDot} /> : null}
          </TouchableOpacity>
        </View>

        <View style={styles.tabRow}>
          <TouchableOpacity
            style={styles.tabButton}
            activeOpacity={0.8}
            onPress={() => switchTab("AVAILABLE")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "AVAILABLE" && styles.tabTextActive,
              ]}
            >
              Chuyến đang chờ ({availableCount})
            </Text>
            <View
              style={[
                styles.tabUnderline,
                activeTab === "AVAILABLE" && styles.tabUnderlineActive,
              ]}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabButton}
            activeOpacity={0.8}
            onPress={() => switchTab("MY_TRIPS")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "MY_TRIPS" && styles.tabTextActiveMuted,
              ]}
            >
              Đơn của tôi ({myTripsCount})
            </Text>
            <View
              style={[
                styles.tabUnderline,
                activeTab === "MY_TRIPS" && styles.tabUnderlineActive,
              ]}
            />
          </TouchableOpacity>
        </View>

        <ScrollView
          scrollEnabled={!swiping}
          ref={focusedTripScroll}
          maintainVisibleContentPosition={{minIndexForVisible: 1}}
          onScroll={event=>{scrollByTab.current[activeTab]=event.nativeEvent.contentOffset.y;}}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: bottomInset + (activeTab === "MY_TRIPS" ? 96 : 72),
            },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        >
          {checking && <Text accessibilityLiveRegion="polite" style={{padding:12,color:"#92400e",fontWeight:"700"}}>Đang kiểm tra kết quả nhận chuyến #{acceptingTripId?.slice(-8)}…</Text>}
          {activeTab==="MY_TRIPS" && !!myTripsError && !!visibleMyTrips.length && <Text style={{color:"#92400e",padding:8}}>Chưa đồng bộ được. Đang hiển thị dữ liệu lần trước.</Text>}
          {activeTab === "AVAILABLE"
            ? renderAvailableContent()
            : renderMyTripsContent()}

          {activeTab === "AVAILABLE" && !!availableError && <Text style={styles.emptyText}>Kết nối chưa ổn. Kéo xuống để làm mới danh sách.</Text>}
          <View
            style={
              activeTab === "MY_TRIPS"
                ? styles.scrollBottomSpacerMyTrips
                : styles.scrollBottomSpacerAvailable
            }
          />
        </ScrollView>

        <Modal
          transparent
          visible={menuVisible}
          animationType="fade"
          onRequestClose={handleCloseMenu}
        >
          <View style={styles.menuOverlay}>
            <View
              style={[
                styles.menuPanel,
                {
                  paddingTop: topInset + 12,
                  paddingBottom: Math.max(bottomInset, 16),
                },
              ]}
            >
              <View style={styles.menuProfileSection}>
                {driverMenuAvatar ? (
                  <Image
                    source={{ uri: driverMenuAvatar }}
                    style={styles.menuAvatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.menuAvatarFallback}>
                    <Text style={styles.menuAvatarFallbackText}>👨‍✈️</Text>
                  </View>
                )}

                <Text style={styles.menuProfileName} numberOfLines={2}>
                  {driverMenuName}
                </Text>

                <Text style={styles.menuProfilePhone} numberOfLines={1}>
                  {formatVietnamesePhone(driverMenuPhone)}
                </Text>
              </View>

              <ScrollView
                style={styles.menuScroll}
                contentContainerStyle={styles.menuScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.menuItemsGroup}>
                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("HOME")}
                  >
                    <Text style={styles.menuItemIcon}>🏠</Text>
                    <Text style={styles.menuItemText}>Trang chủ</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("PROFILE")}
                  >
                    <Text style={styles.menuItemIcon}>👤</Text>
                    <Text style={styles.menuItemText}>Hồ sơ tài xế</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("SECURITY")}
                  >
                    <Text style={styles.menuItemIcon}>🔐</Text>
                    <Text style={styles.menuItemText}>Bảo mật tài khoản</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("HISTORY")}
                  >
                    <Text style={styles.menuItemIcon}>🧾</Text>
                    <Text style={styles.menuItemText}>Lịch sử chuyến</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("WALLET")}
                  >
                    <Text style={styles.menuItemIcon}>💳</Text>
                    <Text style={styles.menuItemText}>Ví tài xế</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("NOTIFICATIONS")}
                  >
                    <Text style={styles.menuItemIcon}>🔔</Text>
                    <Text style={styles.menuItemText}>Thông báo</Text>
                    {unreadCount > 0 ? (
                      <View style={styles.menuNotificationBadge}>
                        <Text style={styles.menuNotificationBadgeText}>
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("BOOKING")}
                  >
                    <Text style={styles.menuItemIcon}>🚕</Text>
                    <Text style={styles.menuItemText}>Đặt xe</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("RULES")}
                  >
                    <Text style={styles.menuItemIcon}>📘</Text>
                    <Text style={styles.menuItemText}>Quy định & quy tắc</Text>
                    {rulesStatus.needsAcceptance && <View accessibilityLabel="Có quy định mới cần xác nhận" style={{width:10,height:10,borderRadius:5,backgroundColor:'#d32f2f',marginLeft:8}} />}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("SUPPORT")}
                  >
                    <Text style={styles.menuItemIcon}>☎️</Text>
                    <Text style={styles.menuItemText}>Hỗ trợ</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("FEEDBACK")}
                  >
                    <Text style={styles.menuItemIcon}>💬</Text>
                    <Text style={styles.menuItemText}>Góp ý</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.menuBottomGroup}>
                  <TouchableOpacity
                    style={[styles.menuItem, styles.menuLogoutItem]}
                    activeOpacity={0.85}
                    onPress={() => void handleMenuPress("LOGOUT")}
                  >
                    <Text style={styles.menuItemIcon}>🚪</Text>
                    <Text style={styles.menuLogoutText}>Đăng xuất</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>

            <TouchableOpacity
              style={styles.menuBackdrop}
              activeOpacity={1}
              onPress={handleCloseMenu}
            />
          </View>
        </Modal>

        <Modal
          transparent
          visible={notificationModalVisible}
          animationType="fade"
          onRequestClose={handleCloseNotifications}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.notificationModalCard}>
              <View style={styles.notificationModalHeader}>
                <Text style={styles.notificationModalTitle}>Thông báo</Text>

                <TouchableOpacity
                  style={styles.notificationCloseButton}
                  activeOpacity={0.85}
                  onPress={handleCloseNotifications}
                >
                  <Text style={styles.notificationCloseButtonText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.notificationListScroll}
                contentContainerStyle={styles.notificationListContent}
                showsVerticalScrollIndicator={false}
              >
                {renderNotificationContent()}
                {hasOlderNotifications?<TouchableOpacity disabled={loadingOlderNotifications} onPress={loadOlderNotifications}><Text style={styles.notificationModalTitle}>{loadingOlderNotifications?"Đang tải...":"Xem thêm thông báo"}</Text></TouchableOpacity>:null}
              </ScrollView>

              <View style={styles.singleModalActionRow}>
                <TouchableOpacity
                  style={styles.modalPrimaryButton}
                  activeOpacity={0.85}
                  onPress={handleCloseNotifications}
                >
                  <Text style={styles.modalPrimaryButtonText}>Đóng</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          transparent
          visible={!!statusConfirmTrip}
          animationType="fade"
          onRequestClose={() => {
            if (!changingTripId) {
              setStatusConfirmTripId(null);
            }
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.confirmationModalTitle}>
                {getStatusConfirmationContent(statusConfirmTrip).title}
              </Text>

              <Text style={styles.modalText}>
                {statusConfirmTrip ? `#${statusConfirmTrip.id.slice(-8)} · ${driverTripTitle(statusConfirmTrip)}\n` : ""}{getStatusConfirmationContent(statusConfirmTrip).message}
              </Text>

              {!!getStatusConfirmationContent(statusConfirmTrip).note && (
                <Text style={styles.modalTextBold}>
                  {getStatusConfirmationContent(statusConfirmTrip).note}
                </Text>
              )}

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={styles.modalSecondaryButton}
                  activeOpacity={0.85}
                  disabled={!!changingTripId}
                  onPress={() => setStatusConfirmTripId(null)}
                >
                  <Text style={styles.modalSecondaryButtonText}>Quay lại</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalConfirmButton,
                    !!changingTripId && styles.modalDangerButtonDisabled,
                  ]}
                  activeOpacity={0.85}
                  disabled={!!changingTripId}
                  onPress={handleConfirmStatusChange}
                >
                  <Text style={styles.modalDangerButtonText}>
                    {!!changingTripId
                      ? "Đang xử lý..."
                      : getStatusConfirmationContent(statusConfirmTrip)
                          .confirmLabel}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          transparent
          visible={!!cancelTrip}
          animationType="fade"
          onRequestClose={() => {
            if (!cancelingTripId) {
              setCancelTripId(null);
            }
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Cảnh báo huỷ chuyến</Text>
              <TextInput value={cancelNote} onChangeText={setCancelNote} maxLength={300}
                placeholder="Lý do huỷ (không bắt buộc)" placeholderTextColor="#64748b"
                style={{padding:12,color:"#0f172a",backgroundColor:"#fff",borderWidth:1,borderColor:"#cbd5e1",borderRadius:10}}/>
              {cancelTrip && <Text style={styles.modalTextBold}>#{cancelTrip.id.slice(-8)} · {driverTripTitle(cancelTrip)}</Text>}

              <Text style={styles.modalText}>
                {cancelPenaltyPreview > 0
                  ? `Phạt hủy chuyến: ${formatMoney(cancelPenaltyPreview)}. Hệ thống giữ lại khoản đã trừ khi nhận chuyến.`
                  : "Chuyến này không có phí phạt."}
              </Text>

              <Text style={styles.modalTextBold}>
                Bạn có chắc bạn vẫn huỷ chuyến không?
              </Text>

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={styles.modalSecondaryButton}
                  activeOpacity={0.85}
                  disabled={!!cancelingTripId}
                  onPress={() => setCancelTripId(null)}
                >
                  <Text style={styles.modalSecondaryButtonText}>Quay lại</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalDangerButton,
                    !!cancelingTripId && styles.modalDangerButtonDisabled,
                  ]}
                  activeOpacity={0.85}
                  disabled={!!cancelingTripId}
                  onPress={handleConfirmCancel}
                >
                  <Text style={styles.modalDangerButtonText}>
                    {!!cancelingTripId ? "Đang xử lý..." : "Vẫn huỷ chuyến"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          transparent
          visible={!!inProgressBlockedTripId}
          animationType="fade"
          onRequestClose={() => setInProgressBlockedTripId(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Không thể huỷ chuyến</Text>

              <Text style={styles.modalText}>
                Bạn không được huỷ chuyến khi đang trên hành trình.
              </Text>

              <Text style={styles.modalTextBold}>
                Vui lòng liên hệ admin qua số {supportPhone} để được hỗ trợ.
              </Text>

              <View style={styles.singleModalActionRow}>
                <TouchableOpacity
                  style={styles.modalPrimaryButton}
                  activeOpacity={0.85}
                  onPress={() => setInProgressBlockedTripId(null)}
                >
                  <Text style={styles.modalPrimaryButtonText}>Đã hiểu</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    backgroundColor: "#FFFFFF",
  },
  headerIconButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  headerIcon: {
    fontSize: 24,
    color: "#374151",
  },
  headerBadgeDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#DC2626",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  headerTitle: {
    flex: 1,
    marginLeft: 10,
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
  },
  tabRow: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    paddingTop: 10,
  },
  tabText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#9CA3AF",
    marginBottom: 12,
  },
  tabTextActive: {
    color: "#F97316",
  },
  tabTextActiveMuted: {
    color: "#6B7280",
  },
  tabUnderline: {
    height: 3,
    width: "100%",
    backgroundColor: "transparent",
    borderRadius: 999,
  },
  tabUnderlineActive: {
    backgroundColor: "#F97316",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
    gap: 14,
  },
  scrollBottomSpacerAvailable: {
    height: 12,
  },
  scrollBottomSpacerMyTrips: {
    height: 12,
  },
  loadingWrap: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  tripCard: {
    borderWidth:2,borderColor:"transparent",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  tripTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 12,
  },
  tripIdBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#374151",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    overflow: "hidden",
  },
  tripTime: {
    flex: 1,
    textAlign: "right",
    fontSize: 15,
    fontWeight: "800",
    color: "#1d4ed8",
    backgroundColor: "#eff6ff",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: "hidden",
    lineHeight: 22,
  },
  tripScheduleNotice: {
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 22,
  },
  pickupScheduleNotice: {
    color: "#1d4ed8",
    backgroundColor: "#eff6ff",
    borderLeftColor: "#2563eb",
  },
  returnScheduleNotice: {
    color: "#0f766e",
    backgroundColor: "#ecfdf5",
    borderLeftColor: "#0d9488",
  },
  tripScheduleLabel: {
    color: "#334155",
    fontWeight: "600",
  },
  tripTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 14,
    lineHeight: 26,
  },
  audienceBadge: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  audienceBadgeText: {
    color: "#1E40AF",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  fuelBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FFF7ED",
    borderColor: "#F97316",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: -6,
    marginBottom: 14,
  },
  fuelBadgeText: {
    color: "#C2410C",
    fontSize: 13,
    fontWeight: "800",
  },
  noticeBox: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
    borderWidth: 1,
  },
  noticeWarningBox: {
    backgroundColor: "#FFF7ED",
    borderColor: "#FDBA74",
  },
  noticeInfoBox: {
    backgroundColor: "#EFF6FF",
    borderColor: "#93C5FD",
  },
  noticeText: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
  },
  noticeWarningText: {
    color: "#C2410C",
  },
  noticeInfoText: {
    color: "#1D4ED8",
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  priceBlock: {
    flex: 1,
  },
  priceBlockRight: {
    flex: 1,
    alignItems: "flex-end",
  },
  priceLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
    marginBottom: 2,
  },
  priceSubLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#9CA3AF",
    marginBottom: 4,
  },
  customerPrice: {
    fontSize: 16,
    fontWeight: "800",
    color: "#4B5563",
  },
  driverIncome: {
    fontSize: 16,
    fontWeight: "800",
    color: "#F97316",
  },
  requiredWalletHint: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
    textAlign: "right",
  },
  incomeToggleButton: {
    alignSelf: "flex-start",
    marginTop: -2,
    marginBottom: 14,
    paddingVertical: 6,
  },
  incomeToggleButtonText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#F97316",
  },
  incomeBreakdownCard: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    gap: 8,
  },
  incomeBreakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  incomeBreakdownLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: "#6B7280",
  },
  incomeBreakdownValue: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: "#374151",
    textAlign: "right",
  },
  incomeBreakdownDivider: {
    height: 1,
    backgroundColor: "#FED7AA",
    marginVertical: 2,
  },
  incomeBreakdownLabelStrong: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "800",
    color: "#111827",
  },
  incomeBreakdownValueStrong: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "800",
    color: "#111827",
    textAlign: "right",
  },
  incomeBreakdownNetValue: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "800",
    color: "#F97316",
    textAlign: "right",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 10,
    paddingRight: 6,
  },
  infoIcon: {
    width: 24,
    fontSize: 16,
    color: "#6B7280",
    marginTop: 1,
  },
  infoText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: "#6B7280",
  },
  copyButton: {
    width: 34,
    minHeight: 34,
    marginLeft: 8,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  metaGroup: {
    marginTop: 2,
    gap: 6,
  },
  tripStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tripStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  tripStatusBadgeText: {
    fontSize: 12,
    fontWeight: "800",
  },

  tripStatusBadgeAccepted: {
    backgroundColor: "#F3F4F6",
    borderColor: "#D1D5DB",
  },
  tripStatusBadgeTextAccepted: {
    color: "#374151",
  },

  tripStatusBadgeContacted: {
    backgroundColor: "#DBEAFE",
    borderColor: "#93C5FD",
  },
  tripStatusBadgeTextContacted: {
    color: "#1D4ED8",
  },

  tripStatusBadgeInProgress: {
    backgroundColor: "#FFEDD5",
    borderColor: "#FDBA74",
  },
  tripStatusBadgeTextInProgress: {
    color: "#C2410C",
  },

  tripStatusBadgeCompleted: {
    backgroundColor: "#DCFCE7",
    borderColor: "#86EFAC",
  },
  tripStatusBadgeTextCompleted: {
    color: "#15803D",
  },

  tripStatusBadgeCancelled: {
    backgroundColor: "#FEE2E2",
    borderColor: "#FCA5A5",
  },
  tripStatusBadgeTextCancelled: {
    color: "#DC2626",
  },
  metaText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  cardFooter: {
    marginTop: 14,
    alignItems: "flex-end",
  },
  acceptLockHint: {
    marginBottom: 8,
    fontSize: 13,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  cardFooterRow: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  cardFooterRowRightOnly: {
    justifyContent: "flex-end",
  },
  leftActionButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  completeTripActionButton: {
    backgroundColor: "#15803D",
  },
  acceptButton: {
    minWidth: 160,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  acceptButtonLocked: {
    backgroundColor: "#9CA3AF",
  },
  acceptButtonDisabled: {
    opacity: 0.7,
  },
  acceptButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  cancelButton: {
    minWidth: 130,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  cancelButtonDisabled: {
    opacity: 0.7,
  },
  cancelButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 22,
    color: "#6B7280",
  },
  retryButton: {
    alignSelf: "flex-start",
    marginTop: 14,
    minWidth: 110,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  menuOverlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(17, 24, 39, 0.32)",
  },
  menuPanel: {
    width: 290,
    maxWidth: "86%",
    maxHeight: "100%",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 2, height: 0 },
    elevation: 10,
  },
  menuBackdrop: {
    flex: 1,
  },
  menuScroll: {
    flex: 1,
  },

  menuScrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingTop: 8,
    paddingBottom: 40,
  },
  menuProfileSection: {
    alignItems: "center",
    paddingBottom: 20,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  menuAvatarImage: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  menuAvatarFallback: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  menuAvatarFallbackText: {
    fontSize: 46,
  },
  menuProfileName: {
    marginTop: 14,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  menuProfilePhone: {
    marginTop: 6,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
    color: "#6B7280",
    textAlign: "center",
  },
  menuContent: {
    flex: 1,
    justifyContent: "space-between",
    paddingTop: 8,
  },
  menuItemsGroup: {
    gap: 4,
  },
  menuBottomGroup: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginTop: 20,
    marginBottom: 24,
  },
  menuItem: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  menuItemIcon: {
    width: 26,
    fontSize: 17,
  },
  menuItemText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#374151",
  },
  menuNotificationBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  menuNotificationBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  menuLogoutItem: {
    backgroundColor: "#FEF2F2",
  },
  menuLogoutText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    color: "#DC2626",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(17, 24, 39, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
  },
  notificationModalCard: {
    width: "100%",
    maxWidth: 380,
    maxHeight: "80%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
  },
  notificationModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  notificationModalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },
  notificationCloseButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationCloseButtonText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#374151",
  },
  notificationListScroll: {
    maxHeight: 430,
  },
  notificationListContent: {
    paddingBottom: 6,
    gap: 12,
  },
  notificationLoadingWrap: {
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationLoadingText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  notificationEmptyWrap: {
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationEmptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 6,
  },
  notificationEmptyText: {
    fontSize: 14,
    lineHeight: 22,
    color: "#6B7280",
    textAlign: "center",
  },
  notificationCard: {
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  notificationCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 10,
  },
  notificationBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#F97316",
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  notificationTime: {
    flex: 1,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
    lineHeight: 22,
  },
  notificationMessage: {
    fontSize: 14,
    lineHeight: 22,
    color: "#4B5563",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#DC2626",
  },
  confirmationModalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  modalText: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
    color: "#4B5563",
  },
  modalTextBold: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: "#111827",
    fontWeight: "800",
  },
  modalActionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  singleModalActionRow: {
    marginTop: 18,
  },
  modalSecondaryButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  modalSecondaryButtonText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#374151",
  },
  modalDangerButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  modalDangerButtonDisabled: {
    opacity: 0.7,
  },
  modalDangerButtonText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  modalPrimaryButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
  },
  modalPrimaryButtonText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
  },
});
