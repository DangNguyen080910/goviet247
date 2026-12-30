import { notificationFeed, driverNotificationScope } from "../services/notificationPreferences.js";
// Path: goviet247/apps/api/src/controllers/driverNotificationController.js
import { prisma } from "../utils/db.js";

function getUserIdFromRequest(req) {
  return req?.user?.uid || req?.user?.id || req?.user?.userId || req?.user?.sub || null;
}

function mapNotificationItem(item) {
  const read =
    Array.isArray(item.reads) && item.reads.length > 0 ? item.reads[0] : null;

  return {
    id: item.id,
    title: item.title,
    message: item.message,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    isActive: Boolean(item.isActive),
    audience: item.audience,
    isRead: Boolean(read),
    isPinnedByDefault: Boolean(item.isPinnedByDefault),
    isPinRequired: Boolean(item.isPinRequired),
    pinOrder: Number(item.pinOrder) || 0,
    isPinned: Boolean(item.isPinned),
    isCollapsed: item.isCollapsed ?? true,
    readAt: read?.readAt || null,
  };
}

export async function getMyDriverNotifications(req, res) {
  res.set?.("Cache-Control", "no-store");
  try {
    const userId = getUserIdFromRequest(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được tài khoản tài xế.",
      });
    }

    const notificationId = String(req.query?.notificationId || "").trim();
    const feed = await notificationFeed(prisma, driverNotificationScope(userId), userId, notificationId,req.query);
    const items=Array.isArray(feed)?feed:feed.items;

    const mappedItems = items.map(mapNotificationItem);
    const unreadCount = mappedItems.filter((item) => !item.isRead).length;

    return res.json({
      success: true,
      items: mappedItems,
      unreadCount,
      ...(!Array.isArray(feed)?{nextCursor:feed.nextCursor,hasMore:feed.hasMore}:{}),
    });
  } catch (err) {
    if(err.status===400)return res.status(400).json({success:false,message:err.message});
    console.error("[DriverNotifications] getMyDriverNotifications error:", err);
    return res.status(500).json({
      success: false,
      message: "Không lấy được danh sách thông báo tài xế.",
    });
  }
}

export async function markAllDriverNotificationsAsRead(req, res) {
  try {
    const userId = getUserIdFromRequest(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được tài khoản tài xế.",
      });
    }

    const targetId=typeof req.body?.notificationId==="string"?req.body.notificationId.trim():"";
    const unreadItems = await prisma.systemNotification.findMany({
      where: {
        ...(targetId?{id:targetId}:{}),
        audience: "DRIVER",
        isActive: true,
        OR: [
          {
            targetType: "ALL",
          },
          {
            targetType: "USER",
            targetUserId: userId,
          },
        ],
        reads: {
          none: {
            userId,
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (unreadItems.length > 0) {
      const readAt = new Date();

      await prisma.systemNotificationRead.createMany({
        data: unreadItems.map((item) => ({
          notificationId: item.id,
          userId,
          readAt,
        })),
        skipDuplicates: true,
      });
    }

    return res.json({
      success: true,
      message: "Đã đánh dấu đọc tất cả thông báo tài xế.",
      unreadCount: targetId ? await prisma.systemNotification.count({where:{...driverNotificationScope(userId),reads:{none:{userId}}}}) : 0,
    });
  } catch (err) {
    console.error(
      "[DriverNotifications] markAllDriverNotificationsAsRead error:",
      err,
    );
    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật trạng thái đã đọc.",
    });
  }
}
