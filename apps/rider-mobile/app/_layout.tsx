import {riderPushRoute} from '../../api/src/shared/chatNotificationNavigation.js';
import {usePushNavigation} from '../../mobile-chat/usePushNavigation';
import {TripCallOverlay} from '../../mobile-chat/TripCalls';
import { isChatVisible } from "../services/tripChat";
// Path: goviet247/apps/rider-mobile/app/_layout.tsx
import { useEffect, useRef, useState } from "react";
import { Tabs, router, usePathname, useRootNavigationState } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { StatusBar } from "react-native";
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { ApiError, getMe } from "../services/authApi";
import { getRiderToken } from "../services/storage";
import {
  connectRiderSocket,
  disconnectRiderSocket,
} from "../services/riderSocket";
import {
  NotificationProvider,
  useNotifications,
} from "../context/NotificationContext";
import {
  TripActivityProvider,
  useTripActivity,
} from "../context/TripActivityContext";
import {
  configureRiderNotificationHandler,
  configureRiderAudioMode,
  triggerRiderForegroundPushHaptic,
} from "../services/notify";
import GlobalSupportButton from "../components/GlobalSupportButton";
import AppUpdatePrompt from "../components/AppUpdatePrompt";
import { ensureRiderNotificationPermission } from "../services/pushRegister";
import { startRiderIncomingCallSync } from "../services/riderIncomingCalls";

configureRiderNotificationHandler();

function TabsNavigator() {
  const { unreadCount: notificationUnreadCount } = useNotifications();

  const insets = useSafeAreaInsets();

  return (
    <Tabs
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        lazy: false,
        freezeOnBlur: false,
        tabBarActiveTintColor: "#16A34A",
        tabBarInactiveTintColor: "#737373",
        sceneStyle: {
          backgroundColor: "#F4F7FB",
        },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 58 + Math.max(insets.bottom, 8),
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          borderTopWidth: 1,
          borderTopColor: "#E5E7EB",
          backgroundColor: "#FFFFFF",
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "700",
          marginBottom: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Trang chủ",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="trip-history"
        options={{
          title: "Hoạt động",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "list" : "list-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="notifications"
        options={{
          title: "Thông báo",
          tabBarBadge:
            notificationUnreadCount > 0 ? notificationUnreadCount : undefined,
          tabBarBadgeStyle: {
            minWidth: 18,
            height: 18,
            borderRadius: 999,
            backgroundColor: "#EF4444",
            color: "#FFFFFF",
            fontSize: 10,
            fontWeight: "700",
            top: 4,
          },
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "notifications" : "notifications-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Tài khoản",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="feedback"
        options={{
          href: null,
        }}
      />

      <Tabs.Screen
        name="booking"
        options={{
          href: null,
        }}
      />

      <Tabs.Screen
        name="index"
        options={{
          href: null,
        }}
      />

      <Tabs.Screen
        name="bootstrap"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen name="trip-chat" options={{
        title: "Trip-chat",
        tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? "chatbubbles" : "chatbubbles-outline"} size={size} color={color} />,
        tabBarStyle: { display: "none" },
      }} />
    </Tabs>
  );
}

function GuestTabsNavigator({ userId }: { userId: string }) {
  return (
    <NotificationProvider userId={userId}>
      <TripActivityProvider userId={userId}>
        <Tabs
          detachInactiveScreens={false}
          screenOptions={{
            headerShown: false,
            lazy: true,
            freezeOnBlur: false,
            sceneStyle: {
              backgroundColor: "#F4F7FB",
            },
            tabBarStyle: {
              display: "none",
            },
          }}
        >
          <Tabs.Screen name="index" options={{ href: null }} />
          <Tabs.Screen name="bootstrap" options={{ href: null }} />
          <Tabs.Screen name="home" options={{ href: null }} />
          <Tabs.Screen name="trip-history" options={{ href: null }} />
          <Tabs.Screen name="notifications" options={{ href: null }} />
          <Tabs.Screen name="profile" options={{ href: null }} />
          <Tabs.Screen name="feedback" options={{ href: null }} />
          <Tabs.Screen name="booking" options={{ href: null }} />
          <Tabs.Screen name="trip-chat" options={{ href: null, tabBarStyle: { display: "none" } }} />
        </Tabs>
      </TripActivityProvider>
    </NotificationProvider>
  );
}

function RootLayoutInner() {
  const pathname = usePathname();
  const navigation = useRootNavigationState();
  const connectedUserIdRef = useRef("");
  const [riderUserId, setRiderUserId] = useState("");
  const [ready, setReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  usePushNavigation(Boolean(navigation?.key && ready && isAuthenticated && riderUserId && pathname!=="/bootstrap" && pathname!=="/"),async response=>{
    if(!await getRiderToken())return false;
    const route=riderPushRoute(response.notification.request.content.data, response.notification.request.identifier+"_"+Date.now());
    if(route)router.push(route as any);
    return true;
  });

  useEffect(() => {
    void ensureRiderNotificationPermission().catch(error => {
      console.warn("[RiderPush] startup permission request error:", error);
    });
  }, []);

  useEffect(() => {
    setTimeout(() => {
      void configureRiderAudioMode();
    }, 2500);
  }, []);

  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      async (notification) => {
        try {
          const currentBadge = await Notifications.getBadgeCountAsync();

          await Notifications.setBadgeCountAsync(currentBadge + 1);
        } catch (error) {
          console.warn("[RiderPush] set badge error:", error);
        }

        const data = notification.request.content.data || {};
        const type = String(data?.type || "")
          .trim()
          .toUpperCase();

        void triggerRiderForegroundPushHaptic(type);
      },
    );

    return () => { receivedSubscription.remove(); };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function syncRiderApp() {
      try {
        const token = await getRiderToken();

        try {
          await Notifications.setBadgeCountAsync(0);
        } catch (error) {
          console.warn("[RiderPush] clear badge error:", error);
        }

        if (!token) {
          if (connectedUserIdRef.current) {
            disconnectRiderSocket();
            connectedUserIdRef.current = "";
          }

          if (!isMounted) return;
          setIsAuthenticated(false);
          setRiderUserId("");
          setReady(true);
          return;
        }

        const meData = await getMe(token);
        const userId = String(meData?.user?.id || "").trim();

        if (!userId) {
          if (connectedUserIdRef.current) {
            disconnectRiderSocket();
            connectedUserIdRef.current = "";
          }

          if (!isMounted) return;
          setIsAuthenticated(false);
          setRiderUserId("");
          setReady(true);
          return;
        }

        if (connectedUserIdRef.current !== userId) {
          if (connectedUserIdRef.current) {
            disconnectRiderSocket();
          }

          connectRiderSocket(userId);
          connectedUserIdRef.current = userId;
        }

        if (!isMounted) return;
        setRiderUserId(userId);
        setIsAuthenticated(true);
        setReady(true);
      } catch (error) {
        console.warn("[RiderSocket] sync auth state error:", error);

        if (!isMounted) return;
        if (error instanceof ApiError && error.status === 401) {
          if (connectedUserIdRef.current) {
            disconnectRiderSocket();
            connectedUserIdRef.current = "";
          }
          setIsAuthenticated(false);
          setRiderUserId("");
        }
        // Keep previously verified UI state during a temporary outage.
        setReady(true);
      }
    }

    void syncRiderApp();

    return () => {
      isMounted = false;
    };
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (connectedUserIdRef.current) {
        disconnectRiderSocket();
        connectedUserIdRef.current = "";
      }
    };
  }, []);

  useEffect(() => {
    if (!ready || !isAuthenticated || !riderUserId) return;
    return startRiderIncomingCallSync();
  }, [ready, isAuthenticated, riderUserId]);

  if (!ready) {
    return null;
  }

  if (!isAuthenticated || !riderUserId) {
    return <GuestTabsNavigator userId="" />;
  }

  return (
    <NotificationProvider userId={riderUserId}>
      <TripActivityProvider userId={riderUserId}>
        <TabsNavigator />
      </TripActivityProvider>
    </NotificationProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StatusBar
        barStyle="dark-content"
      />

      <RootLayoutInner />
      <TripCallOverlay />

        <AppUpdatePrompt />

      <GlobalSupportButton />
    </SafeAreaProvider>
  );
}
