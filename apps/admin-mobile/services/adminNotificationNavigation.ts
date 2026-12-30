import {chatNotificationRoute} from '../../api/src/shared/chatNotificationNavigation.js';
import type * as Notifications from "expo-notifications";

type NotificationData = Record<string, unknown> | undefined;

function normalize(value: unknown) {
  return String(value || "").trim().toUpperCase();
}

function notificationRoute(data: NotificationData) {
  const type = normalize(data?.type);
  const source = normalize(data?.source);
  const status = normalize(data?.status || data?.toStatus);

  if (type === "COMMISSION_INVOICE_DAILY") return `/commission?day=${encodeURIComponent(String(data?.day || new Date(Date.now()+7*3600000).toISOString().slice(0,10)))}`;

  const chatRoute = chatNotificationRoute(data);
  if (chatRoute) return chatRoute;

  if (type === "CHAT_CONTACT_BLOCKED" || type === "BLOCKED_TRIP_ACCEPT_ATTEMPT") return "/alerts";

  if (type === "DRIVER_WITHDRAW_REQUEST_CREATED") {
    return "/wallets?tab=WITHDRAWS";
  }

  if (type === "FEEDBACK_CREATED" || source === "FEEDBACK_CREATED") {
    return "/feedback";
  }

  if (type === "NEW_DRIVER_PROFILE" || source === "DRIVER_PROFILE_CREATED") {
    return "/drivers";
  }

  if (type === "ADMIN_NEW_TRIP" || source === "CREATE_TRIP") {
    return "/pending-trips?tab=PENDING";
  }

  if(source === "AUTO_VERIFY_TRIP" && status === "PENDING")return "/unassigned-trips";

  if (source === "DRIVER_CANCEL_TRIP") {
    return "/pending-trips?tab=PENDING";
  }

  if (source === "RIDER_CANCEL_TRIP") {
    return "/pending-trips?tab=CANCELLED";
  }

  if (
    type === "ADMIN_TRIP_STATUS_CHANGED" ||
    type === "ADMIN_TRIP_CANCELLED" ||
    source === "DRIVER_ACCEPT_TRIP" ||
    source === "DRIVER_CHANGE_TRIP_STATUS" ||
    source === "ADMIN_CHANGE_TRIP_STATUS"
  ) {
    const resolvedStatus = type === "ADMIN_TRIP_CANCELLED" ? "CANCELLED" : status;
    const tab = [
      "ACCEPTED",
      "CONTACTED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ].includes(resolvedStatus)
      ? resolvedStatus
      : "ACCEPTED";

    return `/assigned-trips?tab=${tab}`;
  }

  return "/home";
}

let focusSequence = 0;
export function getAdminNotificationRoute(data: NotificationData) {
  let route=notificationRoute(data);
  const tripId=String(data?.tripId||'').trim();
  if(tripId && route.startsWith('/assigned-trips') && normalize(data?.status||data?.toStatus)==='PENDING')route='/pending-trips?tab=PENDING';
  return tripId && /^\/(pending-trips|assigned-trips|unassigned-trips)(\?|$)/.test(route) ? `${route}${route.includes('?')?'&':'?'}tripId=${encodeURIComponent(tripId)}&focusRequest=${Date.now()}_${++focusSequence}` : route;
}

export function getAdminNotificationResponseRoute(
  response: Notifications.NotificationResponse | null | undefined,
) {
  return getAdminNotificationRoute(
    response?.notification?.request?.content?.data as NotificationData,
  );
}

export async function resolveAdminPushRoute(data: NotificationData) {
  let original=getAdminNotificationRoute(data);
  const path=original.split("?")[0];
  const keys:Record<string,string>={"/drivers":"driverProfileId","/feedback":"feedbackId","/wallets":"withdrawRequestId","/alerts":"alertId"};
  const key=keys[path];
  if(key&&data?.[key])original+=(original.includes("?")?"&":"?")+key+"="+encodeURIComponent(String(data[key]))+"&focusRequest="+Date.now()+"_"+(++focusSequence);
  if(path==="/trip-chat")original+=(original.includes("?")?"&":"?")+"focusRequest="+Date.now()+"_"+(++focusSequence);
  if(!/^\/(pending-trips|assigned-trips|unassigned-trips)(\?|$)/.test(original) || !data?.tripId)return original;
  const {adminRequest}=await import("./adminRequest");
  const raw=await adminRequest(`/api/admin/trips/${encodeURIComponent(String(data.tripId))}`,{method:"GET",cache:"no-store"});
  const trip=raw.item||raw.trip||raw.data||raw;
  const status=normalize(trip.status);
  let route="/assigned-trips?tab="+encodeURIComponent(status||"ACCEPTED");
  if(status==="PENDING")route=trip.isVerified||trip.verifiedAt?"/unassigned-trips":"/pending-trips?tab=PENDING";
  if(status==="CANCELLED"&&!trip.isVerified&&!trip.verifiedAt)route="/pending-trips?tab=CANCELLED";
  if(status==="CANCELLED"&&(trip.isVerified||trip.verifiedAt)&&!trip.driverId&&!trip.driver?.id)route="/unassigned-trips?tab=CANCELLED";
  return route+(route.includes("?")?"&":"?")+"tripId="+encodeURIComponent(String(data.tripId))+"&focusRequest="+Date.now()+"_"+(++focusSequence);
}
