import { sortNotifications } from "../../../api/src/shared/notificationPresentation.js";
// Path: goviet247/apps/web/src/context/CustomerAuthContext.jsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getMe, logoutSession } from "../api/auth";
import { getPublicNotificationPage, updateNotificationPreference } from "../api/systemNotificationsPublic";

const CustomerAuthContext = createContext(null);

const TOKEN_KEY = "gv247_customer_token";
const USER_KEY = "gv247_customer_user";

function normalizeCustomerUser(user) {
  if (!user) return null;

  const riderName = String(user?.riderName || "").trim() || null;
  const driverName = String(user?.driverName || "").trim() || null;
  const displayName =
    riderName ||
    String(user?.displayName || "").trim() ||
    String(user?.phone || "").trim() ||
    null;

  return {
    ...user,
    riderName,
    driverName,
    displayName,
  };
}

function getNotificationReadStorageKey(userId) {
  return `gv247_customer_notification_read_${userId}`;
}

function readStoredNotificationReadIds(userId) {
  if (!userId) return [];

  try {
    const raw = localStorage.getItem(getNotificationReadStorageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredNotificationReadIds(userId, ids = []) {
  if (!userId) return;

  localStorage.setItem(
    getNotificationReadStorageKey(userId),
    JSON.stringify(Array.from(new Set(ids))),
  );
}

async function playNotificationSound() {
  try {
    const audio = new Audio("/sounds/notification.mp3");
    audio.volume = 0.8;
    await audio.play().catch(() => {});
  } catch (err) {
    console.log("play notification sound error:", err);
  }
}

export function CustomerAuthProvider({ children }) {
  const [token, setToken] = useState(
    () => localStorage.getItem(TOKEN_KEY) || "",
  );

  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? normalizeCustomerUser(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationCursor,setNotificationCursor]=useState(null);
  const [olderNotificationsLoading,setOlderNotificationsLoading]=useState(false);
  const notificationPageRef=useRef({version:0,cursor:null,busy:false,loadedMore:false});
  const loadOlderNotifications=useCallback(async()=>{
    const p=notificationPageRef.current;if(!p.cursor||p.busy||!user?.id)return;
    const version=p.version;p.busy=true;setOlderNotificationsLoading(true);
    try{const data=await getPublicNotificationPage({audience:"RIDER",cursor:p.cursor});if(version!==p.version)return;
      const ids=data.items.map(x=>x.id);saveStoredNotificationReadIds(user.id,[...readStoredNotificationReadIds(user.id),...ids]);
      setNotifications(old=>sortNotifications([...new Map([...old,...data.items.map(x=>({...x,isRead:true}))].map(x=>[x.id,x])).values()]));
      p.loadedMore=true;p.cursor=data.nextCursor;setNotificationCursor(p.cursor);
    }catch(e){console.warn("load older notifications",e);}
    finally{if(version===p.version){p.busy=false;setOlderNotificationsLoading(false);}}
  },[user?.id]);


  const logoutInProgress = useRef(false);
  const lastNotificationIdsRef = useRef(new Set());
  const daKhoiTaoThongBaoRef = useRef(false);

  useEffect(() => {
    let active = true;
    let restoring = false;
    async function restore() {
      if (restoring) return;
      if (!token) {
        setLoading(false);
        return;
      }

      restoring = true;
      try {
        const u = normalizeCustomerUser(await getMe(token, replacement => {
          if (active && !logoutInProgress.current && localStorage.getItem(TOKEN_KEY) === token) {
            localStorage.setItem(TOKEN_KEY, replacement);
            setToken(replacement);
          }
        }));
        if (!active) return;
        setUser(u);
        localStorage.setItem(USER_KEY, JSON.stringify(u));
      } catch (err) {
        console.error("restore session failed", err);

        if (active && err?.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          setToken("");
          setUser(null);
        }
      }

      restoring = false;
      if (active) setLoading(false);
    }

    void restore();
    window.addEventListener("online", restore);
    window.addEventListener("focus", restore);
    return () => {
      active = false;
      window.removeEventListener("online", restore);
      window.removeEventListener("focus", restore);
    };
  }, [token]);

  useEffect(() => {
    if (!token || !user?.id) {
      notificationPageRef.current.version++;notificationPageRef.current.cursor=null;notificationPageRef.current.busy=false;setNotificationCursor(null);setOlderNotificationsLoading(false);
      setNotifications([]);
      setNotificationsLoading(false);
      lastNotificationIdsRef.current = new Set();
      daKhoiTaoThongBaoRef.current = false;
      return;
    }

    let active = true;
    const page=notificationPageRef.current;page.version++;page.cursor=null;page.busy=false;page.loadedMore=false;daKhoiTaoThongBaoRef.current=false;lastNotificationIdsRef.current=new Set();setNotifications([]);setNotificationCursor(null);setOlderNotificationsLoading(false);

    async function syncSystemNotifications(showLoading = false) {
      try {
        if (showLoading) {
          setNotificationsLoading(true);
        }

        if(page.busy)return;
        const data=await getPublicNotificationPage({audience:"RIDER",cursor:null});
        const items=data.items;

        if (!active) return;
        if(!page.loadedMore){page.cursor=data.nextCursor;setNotificationCursor(page.cursor);}

        const safeItems = Array.isArray(items) ? items : [];
        const prevIds = lastNotificationIdsRef.current;
        const nextIds = new Set(safeItems.map((item) => item.id));

        const newItems = safeItems.filter((item) => !prevIds.has(item.id));

        if (daKhoiTaoThongBaoRef.current && newItems.length > 0) {
          await playNotificationSound();
        }

        lastNotificationIdsRef.current = nextIds;
        daKhoiTaoThongBaoRef.current = true;

        const storedReadIds = new Set(readStoredNotificationReadIds(user.id));

        setNotifications((prev) => {
          const prevReadIds = new Set(
            (Array.isArray(prev) ? prev : [])
              .filter((item) => item?.isRead)
              .map((item) => item.id),
          );

          const mergedReadIds = new Set([...storedReadIds, ...prevReadIds]);

          const fresh=safeItems.map(item=>({...item,isRead:mergedReadIds.has(item.id)}));
          const ids=new Set(fresh.map(x=>x.id));
          return sortNotifications([...fresh,...prev.filter(x=>!ids.has(x.id)&&!prevIds.has(x.id))]);
        });
      } catch (err) {
        console.error("sync system notifications failed", err);
      } finally {
        if (active && showLoading) {
          setNotificationsLoading(false);
        }
      }
    }

    syncSystemNotifications(true);

    const timer = window.setInterval(() => {
      if(document.visibilityState==="visible")syncSystemNotifications(false);
    }, 10000);

    return () => {
      active = false;page.version++;
      window.clearInterval(timer);
    };
  }, [token, user?.id]);

  const markAllNotificationsRead = useCallback(() => {
    if (!user?.id) return;

    setNotifications((prev) => {
      const ids = (Array.isArray(prev) ? prev : []).map((item) => item.id);
      const oldIds = readStoredNotificationReadIds(user.id);

      saveStoredNotificationReadIds(user.id, [...oldIds, ...ids]);

      return (Array.isArray(prev) ? prev : []).map((item) => ({
        ...item,
        isRead: true,
      }));
    });
  }, [user?.id]);

  const login = useCallback((newToken, newUser) => {
    const normalizedUser = normalizeCustomerUser(newUser);

    setToken(newToken);
    setUser(normalizedUser);

    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(normalizedUser));
  }, []);

  const logout = useCallback(async () => {
    const current = localStorage.getItem(TOKEN_KEY);
    logoutInProgress.current = true;
    try { await logoutSession(current); } finally { logoutInProgress.current = false; }
    // Do not clear a different login that completed while this request was in flight.
    const latest = localStorage.getItem(TOKEN_KEY);
    if (latest && latest !== current) return;
    setToken("");
    setUser(null);
    setNotifications([]);
    setNotificationsLoading(false);

    lastNotificationIdsRef.current = new Set();
    daKhoiTaoThongBaoRef.current = false;

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }, []);

  const updateNotificationPreferences = useCallback(async (id, changes) => {
    const preference = await updateNotificationPreference(id, changes);
    setNotifications(current => sortNotifications(current.map(item => item.id === id ? { ...item, ...preference } : item)));
  }, []);

  return (
    <CustomerAuthContext.Provider
      value={{
        token,
        user,
        loading,
        login,
        logout,
        notifications,
        notificationsLoading,
        loadOlderNotifications,hasOlderNotifications:!!notificationCursor,olderNotificationsLoading,
        markAllNotificationsRead,
        updateNotificationPreferences,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}
