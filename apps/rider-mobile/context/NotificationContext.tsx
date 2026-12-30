import { sortNotifications } from "../../api/src/shared/notificationPresentation.js";
import { updateNotificationPreference } from "../services/notificationApi";
// Path: oviet247/apps/rider-mobile/context/NotificationContext.tsx
import { AppState } from "react-native";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  getNotificationPage,
  type RiderSystemNotificationItem,
} from "../services/notificationApi";
import { onRiderSocketEvent } from "../services/riderSocket";
import {
  getRiderNotificationReadIds,
  getRiderNotificationUserId,
  saveRiderNotificationReadIds,
  setRiderNotificationUserId,
} from "../services/storage";

type NotificationContextValue = {
  items: RiderSystemNotificationItem[];
  unreadCount: number;
  loading: boolean;
  refreshing: boolean;
  refresh: (options?: { silent?: boolean }) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  markAsRead: (id:string) => Promise<void>;
  loadMore:()=>Promise<void>;hasMore:boolean;moreLoading:boolean;
  updatePreference: (id: string, changes: { isPinned?: boolean; isCollapsed?: boolean }) => Promise<void>;
};

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

type NotificationProviderProps = {
  children: ReactNode;
  userId: string;
};

export function NotificationProvider({
  children,
  userId,
}: NotificationProviderProps) {
  const normalizedUserId = String(userId || "").trim();

  const [items, setItems] = useState<RiderSystemNotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [cursor,setCursor]=useState<string|null>(null),[moreLoading,setMoreLoading]=useState(false);
  const page=useRef({version:0,busy:false,cursor:null as string|null});
  const loadMore=useCallback(async()=>{const p=page.current;if(p.busy||!p.cursor)return;const version=p.version;p.busy=true;setMoreLoading(true);
    try{const data=await getNotificationPage("RIDER",p.cursor);if(version!==p.version)return;setItems(old=>sortNotifications([...new Map([...old,...data.items].map(x=>[x.id,x])).values()]));p.cursor=data.nextCursor;setCursor(p.cursor);}
    catch(e){console.warn("load older notifications",e);}
    finally{if(version===p.version){p.busy=false;setMoreLoading(false);}}
  },[]);
  const loadReadState = useCallback(async () => {
    if (!normalizedUserId) {
      setReadIds([]);
      return;
    }

    try {
      await setRiderNotificationUserId(normalizedUserId);
      const savedIds = await getRiderNotificationReadIds(normalizedUserId);
      setReadIds(Array.isArray(savedIds) ? savedIds : []);
    } catch (error) {
      console.error("load rider notification read state error:", error);
      setReadIds([]);
    }
  }, [normalizedUserId]);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    const p=page.current;const version=++p.version;p.busy=true;setMoreLoading(false);

    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const data = await getNotificationPage("RIDER",null);
      if(version!==p.version)return;
      setItems(data.items);p.cursor=data.nextCursor;setCursor(p.cursor);
    } catch (error) {
      if(version!==p.version)return;
      if(!silent){p.cursor=null;setCursor(null);}
      console.error("refresh rider notifications error:", error);

      if (!silent) {
        setItems([]);
      }
    } finally {
      if(version!==p.version)return;p.busy=false;setRefreshing(false);setLoading(false);
      if (silent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    page.current.version++;page.current.cursor=null;page.current.busy=false;setCursor(null);setItems([]);setReadIds([]);
    void loadReadState();
    if(normalizedUserId)void refresh({ silent: false });else setLoading(false);
  }, [loadReadState, refresh,normalizedUserId]);

  useEffect(() => {
    const offNotificationChanged = onRiderSocketEvent(
      "rider:notification_changed",
      () => {
        void refresh({ silent: true });
      },
    );

    return () => {
      offNotificationChanged?.();
    };
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refresh({ silent: true });
      }
    });

    return () => {
      subscription.remove();
    };
  }, [refresh]);

  const markAllAsRead = useCallback(async () => {
    if (!normalizedUserId) return;

    const nextReadIds = [...new Set([...readIds,...items
      .map((item) => String(item.id || "").trim())
      .filter(Boolean)])];

    try {
      await saveRiderNotificationReadIds(normalizedUserId, nextReadIds);
      setReadIds(nextReadIds);
    } catch (error) {
      console.error("mark rider notifications read error:", error);
      throw error;
    }
  }, [items, normalizedUserId,readIds]);

  const markAsRead=useCallback(async(id:string)=>{
    if(!normalizedUserId||!id)return;
    const next=[...new Set([...readIds,id])];
    await saveRiderNotificationReadIds(normalizedUserId,next);setReadIds(next);
  },[normalizedUserId,readIds]);
  const unreadCount = useMemo(() => {
    const readIdSet = new Set(readIds);

    return items.reduce((count, item) => {
      const id = String(item.id || "").trim();
      if (!id) return count;
      return readIdSet.has(id) ? count : count + 1;
    }, 0);
  }, [items, readIds]);

  const updatePreference = useCallback(async (id: string, changes: { isPinned?: boolean; isCollapsed?: boolean }) => {
    const preference = await updateNotificationPreference(id, changes);
    setItems(current => sortNotifications(current.map(item => item.id === id ? { ...item, ...preference } : item)));
  }, []);

  const value = useMemo(
    () => ({
      items,
      unreadCount,
      loading,
      refreshing,
      refresh,
      loadMore,hasMore:!!cursor,moreLoading,
      markAllAsRead,markAsRead,
      updatePreference,
    }),
    [items, unreadCount, loading, refreshing, refresh, markAllAsRead, markAsRead, updatePreference,loadMore,cursor,moreLoading],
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
