// Notification data contains identifiers only; the API rechecks chat access.
export function chatNotificationRoute(data) {
  if (!['TRIP_CHAT', 'TRIP_CALL_MISSED'].includes(String(data?.type || '').toUpperCase()) || !data?.tripId) return null;
  const query = [`tripId=${encodeURIComponent(String(data.tripId))}`];
  if (data.messageId) query.push(`messageId=${encodeURIComponent(String(data.messageId))}`);
  if (data.callId) query.push(`callId=${encodeURIComponent(String(data.callId))}`);
  return `/trip-chat?${query.join('&')}`;
}
const handled = new Map();
export function claimNotificationResponse(response, now = Date.now()) {
  const id = response?.notification?.request?.identifier;
  if (!id) return false;
  const key = `${id}:${response.actionIdentifier}`;
  const previous = handled.get(key);
  if (previous !== undefined && now - previous < 3000) return false;
  handled.set(key, now);
  if (handled.size > 100) handled.delete(handled.keys().next().value);
  return true;
}

export function riderPushRoute(data, focusRequest="") {
  const chat=chatNotificationRoute(data);
  const suffix=focusRequest?"&focusRequest="+encodeURIComponent(focusRequest):"";
  if(chat)return chat+suffix;
  const type=String(data?.type||"").toUpperCase();
  if(type==="TRIP_STATUS_CHANGED" && data?.tripId)return "/trip-history?focusTripId="+encodeURIComponent(String(data.tripId))+suffix;
  if(type==="SYSTEM_NOTIFICATION")return "/notifications?notificationId="+encodeURIComponent(String(data.notificationId||""))+suffix;
  if(type==="TRIP_STATUS_CHANGED")return "/trip-history";
  return null;
}
export function driverPushRoute(data, focusRequest="") {
  const chat=chatNotificationRoute(data);
  const suffix=focusRequest?"&focusRequest="+encodeURIComponent(focusRequest):"";
  if(chat)return chat+suffix;
  const type=String(data?.type||"").toUpperCase();
  if(type==="NEW_TRIP")return "/dashboard?focusTripId="+encodeURIComponent(String(data.tripId||""))+suffix;
  if(type==="SYSTEM_NOTIFICATION")return "/dashboard?openNotifications=1&notificationId="+encodeURIComponent(String(data.notificationId||""))+suffix;
  return null;
}
