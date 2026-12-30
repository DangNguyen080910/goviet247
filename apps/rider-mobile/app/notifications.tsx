import {getNotificationPage,type RiderSystemNotificationItem} from "../services/notificationApi";
import NotificationContent from "../../mobile-chat/NotificationContent";
import CopyTripIdButton from "../../mobile-chat/CopyTripIdButton";
// Path: goviet247/apps/rider-mobile/app/notifications.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect, router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import AppBrandHeader from "../components/AppBrandHeader";
import { useNotifications } from "../context/NotificationContext";

function formatDateTime(value: string | null | undefined) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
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

export default function RiderNotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { items, loading, refreshing, refresh, markAllAsRead, markAsRead, updatePreference,loadMore,hasMore,moreLoading } =
    useNotifications();
  const [errorText, setErrorText] = useState("");
  const params=useLocalSearchParams<{notificationId?:string;focusRequest?:string}>();
  const targetId=String(params.notificationId||"");
  const [target,setTarget]=useState<RiderSystemNotificationItem|null>(null);
  const markRef=useRef(markAsRead);markRef.current=markAsRead;
  useEffect(()=>{
    let active=true;setTarget(null);
    if(targetId)void getNotificationPage("RIDER",undefined,targetId).then(async result=>{
      if(!active)return;
      const item=result.items.find(x=>x.id===targetId);
      if(!item){setErrorText("Thông báo không còn khả dụng.");return;}
      setTarget(item);await markRef.current(item.id);
    }).catch(()=>{if(active)setErrorText("Chưa tải được thông báo. Vui lòng thử lại.");});
    return()=>{active=false;};
  },[targetId,params.focusRequest]);
  const displayItems=target?[target,...items.filter(item=>item.id!==target.id)]:items;

  const loadNotifications = useCallback(
    async (options?: { silent?: boolean }) => {
      try {
        setErrorText("");
        await refresh(options);
      } catch (error: any) {
        console.error("load rider notifications error:", error);
        setErrorText(error?.message || "Không tải được danh sách thông báo.");
      }
    },
    [refresh],
  );

  useFocusEffect(
    useCallback(() => {
      void loadNotifications({ silent: false });
    }, [loadNotifications]),
  );

  useEffect(() => {
    if (loading || targetId) return;
    if (!items.length) return;

    const timer = setTimeout(() => {
      void markAllAsRead();
    }, 1000);

    return () => clearTimeout(timer);
  }, [loading, items.length, markAllAsRead,targetId]);

  const hasItems = useMemo(() => displayItems.length > 0, [displayItems]);

  return (
    <SafeAreaView edges={[]} style={styles.safeArea}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingTop: Math.max(insets.top, 10),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <AppBrandHeader title="Thông báo" />
        <View style={styles.topActions}>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => {
              void loadNotifications({ silent: true });
            }}
            disabled={refreshing}
          >
            <Text style={styles.secondaryButtonText}>
              {refreshing ? "Đang tải..." : "Làm mới"}
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Đang tải thông báo...</Text>
          </View>
        ) : errorText ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Không tải được thông báo</Text>
            <Text style={styles.cardText}>{errorText}</Text>

            <Pressable
              style={styles.retryButton}
              onPress={() => {
                void loadNotifications({ silent: false });
              }}
            >
              <Text style={styles.retryButtonText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : !hasItems ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Chưa có thông báo nào</Text>
            <Text style={styles.cardText}>
              Khi hệ thống có thông báo mới cho rider, danh sách sẽ hiển thị tại
              đây.
            </Text>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {displayItems.map((item, index) => {
              const notificationData = item as any;
              const tripId = String(
                notificationData?.data?.tripId ||
                  notificationData?.meta?.tripId ||
                  notificationData?.tripId ||
                  "",
              ).trim();

              const bodyText = String(item?.body || item?.message || "").trim();

              const isNewest = index === 0;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.notificationCard,
                    isNewest ? styles.notificationCardNewest : null,
                    item.id===targetId?{borderColor:"#f97316",borderWidth:2}:null,
                  ]}

                >
                  <View style={styles.notificationHeader}>
                    <Text style={styles.notificationTitle}>{item.title}</Text>
                    <Text style={styles.notificationTime}>
                      {formatDateTime(item.createdAt)}
                    </Text>
                  </View>

                  <NotificationContent item={item} message={bodyText} onChange={updatePreference} />

                  <CopyTripIdButton tripId={tripId}/>
                  {tripId ? (
                    <Pressable accessibilityRole="button" onPress={() => router.push(`/trip-history?focusTripId=${encodeURIComponent(tripId)}`)} style={{ minHeight: 44, justifyContent: "center" }}>
                      <Text style={styles.notificationHint}>Xem chuyến liên quan</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
        {hasMore?<Pressable disabled={moreLoading} onPress={loadMore}><Text style={{textAlign:"center",padding:16,color:"#2563EB"}}>{moreLoading?"Đang tải...":"Xem thêm thông báo"}</Text></Pressable>:null}
      </ScrollView>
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
    marginBottom: 16,
  },
  secondaryButton: {
    minHeight: 48,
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
  notificationCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  notificationCardNewest: {
    borderColor: "#F97316",
    backgroundColor: "#FFF7ED",
  },
  notificationHeader: {
    gap: 6,
    marginBottom: 10,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  notificationTime: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
  },
  notificationBody: {
    fontSize: 15,
    lineHeight: 23,
    color: "#374151",
  },
  notificationHint: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: "800",
    color: "#F97316",
  },
});
