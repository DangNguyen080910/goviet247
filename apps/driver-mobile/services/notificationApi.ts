import { fetchWithTimeout } from "../../mobile-chat/fetchWithTimeout.js";
// Path: goviet247/apps/driver-mobile/services/notificationApi.ts
import { API_BASE_URL } from "../constants/api";
import { getDriverToken } from "./storage";

export type DriverNotificationItem = {
  id: string;
  isPinnedByDefault?: boolean;
  isPinned?: boolean;
  isPinRequired?: boolean;
  pinOrder?: number;
  isCollapsed?: boolean;
  title: string;
  message: string;
  createdAt: string;
  updatedAt?: string | null;
  isActive: boolean;
  audience: "DRIVER" | "RIDER";
  isRead: boolean;
  readAt?: string | null;
};

export type DriverNotificationResponse = {
  items: DriverNotificationItem[];
  unreadCount: number;
  nextCursor?: string|null;
};

function buildDriverNotificationUrl(path = "") {
  const base = String(API_BASE_URL || "").replace(/\/+$/, "");

  if (base.endsWith("/api")) {
    return `${base}/driver/profile/notifications${path}`;
  }

  return `${base}/api/driver/profile/notifications${path}`;
}

function normalizeItem(item: any): DriverNotificationItem {
  return {
    id: String(item?.id || ""),
    title: String(item?.title || ""),
    message: String(item?.message || ""),
    createdAt: String(item?.createdAt || ""),
    updatedAt: item?.updatedAt ? String(item.updatedAt) : null,
    isActive: Boolean(item?.isActive),
    audience: item?.audience === "RIDER" ? "RIDER" : "DRIVER",
    isRead: Boolean(item?.isRead),
    isPinnedByDefault: Boolean(item?.isPinnedByDefault),
    isPinned: Boolean(item?.isPinned),
    isPinRequired: Boolean(item?.isPinRequired),
    pinOrder: Number(item?.pinOrder) || 0,
    isCollapsed: item?.isCollapsed ?? true,
    readAt: item?.readAt ? String(item.readAt) : null,
  };
}

export async function fetchDriverNotifications(notificationId?: string, cursor?: string|null): Promise<DriverNotificationResponse> {
  const token = await getDriverToken();

  if (!token) {
    throw new Error("Thiếu token tài xế");
  }

  const url = buildDriverNotificationUrl(notificationId ? `?notificationId=${encodeURIComponent(notificationId)}` : cursor!==undefined ? "?"+new URLSearchParams({pageSize:cursor?"20":"50",...(cursor?{cursor}:{})}).toString() : "");
  const res = await fetch(url, {
    method: "GET",
    headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
  });

  const data = await res.json();

  if (!res.ok || !data?.success) {
    throw new Error(data?.message || "Không lấy được thông báo");
  }

  const items = Array.isArray(data?.items) ? data.items : [];

  return {
    items: items.map(normalizeItem),
    unreadCount: Number(data?.unreadCount || 0),
    nextCursor:data.nextCursor||null,
  };
}

export async function markAllDriverNotificationsAsRead(notificationId?:string): Promise<{
  unreadCount: number;
}> {
  const token = await getDriverToken();

  if (!token) {
    throw new Error("Thiếu token tài xế");
  }

  const url = buildDriverNotificationUrl("/mark-all-read");
  const res = await fetch(url, {
    method: "POST",
    ...(notificationId?{body:JSON.stringify({notificationId})}:{}),
     headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
  });

  const data = await res.json();

  if (!res.ok || !data?.success) {
    throw new Error(data?.message || "Không thể đánh dấu đã đọc");
  }

  return {
    unreadCount: Number(data?.unreadCount || 0),
  };
}
export async function updateNotificationPreference(id: string, changes: { isPinned?: boolean; isCollapsed?: boolean }) {
  const token = await getDriverToken();
  if (!token) throw new Error("Bạn cần đăng nhập.");
  const response = await fetchWithTimeout(`${API_BASE_URL.replace(/\/+$/, "").replace(/\/api$/, "")}/api/public/system-notifications/${encodeURIComponent(id)}/preferences`, {
    method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...changes, audience: "DRIVER" }),
  });
  const data = await response.json();
  if (!response.ok || !data?.success) throw new Error(data?.message || "Chưa lưu được lựa chọn thông báo.");
  return data.item as { id: string; isPinned: boolean; isCollapsed: boolean; isPinnedByDefault: boolean };
}
