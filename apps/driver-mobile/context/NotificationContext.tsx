import { sortNotifications } from "../../api/src/shared/notificationPresentation.js";
import { updateNotificationPreference } from "../services/notificationApi";
// Path: goviet247/apps/driver-mobile/context/NotificationContext.tsx
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import {
  fetchDriverNotifications,
  markAllDriverNotificationsAsRead,
  type DriverNotificationItem,
} from "../services/notificationApi";

type NotificationItem = DriverNotificationItem;

type NotificationContextValue = {
  items: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  loadMore:()=>Promise<void>;hasMore:boolean;moreLoading:boolean;
  markAllAsRead: () => Promise<void>;
  updatePreference: (id: string, changes: { isPinned?: boolean; isCollapsed?: boolean }) => Promise<void>;
};

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

type NotificationProviderProps = {
  children: ReactNode;
};

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [cursor,setCursor]=useState<string|null>(null),[moreLoading,setMoreLoading]=useState(false);
  const page=useRef({version:0,busy:false,cursor:null as string|null});
  const loadMore=useCallback(async()=>{const p=page.current;if(p.busy||!p.cursor)return;const version=p.version;p.busy=true;setMoreLoading(true);
    try{const data=await fetchDriverNotifications(undefined,p.cursor);if(version!==p.version)return;setItems(old=>sortNotifications([...new Map([...old,...data.items].map(x=>[x.id,x])).values()]));p.cursor=data.nextCursor||null;setCursor(p.cursor);}
    catch(e){console.warn("load older notifications",e);}
    finally{if(version===p.version){p.busy=false;setMoreLoading(false);}}
  },[]);
  const load = useCallback(async () => {
    const p=page.current;const version=++p.version;p.busy=true;setMoreLoading(false);
    try {
      setLoading(true);

      const data = await fetchDriverNotifications(undefined,null);
      if(version!==p.version)return;
      p.cursor=data.nextCursor||null;setCursor(p.cursor);

      const nextUnread = Number(data.unreadCount || 0);

      setItems(data.items);
      setUnreadCount(nextUnread);

      // 🔴 SYNC BADGE ICON
      try {
        if (Platform.OS === "ios" || Platform.OS === "android") {
          await Notifications.setBadgeCountAsync(nextUnread);
        }
      } catch (err) {
        console.warn("[Notification] set badge error:", err);
      }
    } catch (err: any) {
      if(version!==p.version)return;p.cursor=null;setCursor(null);
      const message = String(err?.message || "").toLowerCase();

      if (message.includes("thiếu token")) {
        console.log(
          "[NotificationContext] bỏ qua load notifications vì chưa có token tài xế",
        );
        setItems([]);
        setUnreadCount(0);
        return;
      }

      console.error("load notifications error", err);
      setItems([]);
      setUnreadCount(0);
    } finally {
      if(version===p.version){p.busy=false;setLoading(false);}
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    void load();

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (!isMounted) return;

      if (nextState === "active") {
        void load();
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, [load]);

  const markAllAsRead = useCallback(async () => {
    try {
      await markAllDriverNotificationsAsRead();

      setItems((current) =>
        current.map((item) => ({
          ...item,
          isRead: true,
          readAt: item.readAt || new Date().toISOString(),
        })),
      );
      setUnreadCount(0);

      // 🔴 CLEAR BADGE ICON
      try {
        if (Platform.OS === "ios" || Platform.OS === "android") {
          await Notifications.setBadgeCountAsync(0);
        }
      } catch (err) {
        console.warn("[Notification] clear badge error:", err);
      }
    } catch (err) {
      console.error("markAllAsRead notifications error", err);
      throw err;
    }
  }, []);

  const updatePreference = useCallback(async (id: string, changes: { isPinned?: boolean; isCollapsed?: boolean }) => {
    const preference = await updateNotificationPreference(id, changes);
    setItems(current => sortNotifications(current.map(item => item.id === id ? { ...item, ...preference } : item)));
  }, []);

  const value = useMemo(
    () => ({
      items,
      unreadCount,
      loading,
      refresh: load,
      loadMore,hasMore:!!cursor,moreLoading,
      markAllAsRead,
      updatePreference,
    }),
    [items, unreadCount, loading, load, markAllAsRead, updatePreference,loadMore,cursor,moreLoading],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);

  if (!ctx) {
    throw new Error("useNotifications must be inside NotificationProvider");
  }

  return ctx;
}
