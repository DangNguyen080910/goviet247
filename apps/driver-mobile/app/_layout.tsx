import { DriverRulesProvider } from '../context/DriverRulesContext';
import {driverPushRoute} from '../../api/src/shared/chatNotificationNavigation.js';
import {usePushNavigation} from '../../mobile-chat/usePushNavigation';
import {TripCallOverlay} from '../../mobile-chat/TripCalls';
import { ChatInboxBadge, isChatVisible, chatPushShouldPlaySound } from "../services/tripChat";
// Path: goviet247/apps/driver-mobile/app/_layout.tsx
import { Stack, router, useRootNavigationState, usePathname } from "expo-router";
import * as Notifications from "expo-notifications";
import Toast, { ErrorToast } from "react-native-toast-message";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NotificationProvider } from "../context/NotificationContext";
import { getDriverToken } from "../services/storage";
import AppUpdatePrompt from "../components/AppUpdatePrompt";
import DriverContractGate from "../components/DriverContractGate";
import DriverPermissionGate from "../components/DriverPermissionGate";

Notifications.setNotificationHandler({
  handleNotification: async notification => {
    if (isChatVisible(notification.request.content.data)) return { shouldShowBanner:false,shouldShowList:false,shouldPlaySound:await chatPushShouldPlaySound(notification.request.content.data),shouldSetBadge:false };
    const signedIn = Boolean(await getDriverToken());
    return { shouldShowBanner: signedIn, shouldShowList: signedIn, shouldPlaySound: signedIn && await chatPushShouldPlaySound(notification.request.content.data), shouldSetBadge: signedIn };
  },
});

export default function RootLayout() {
  const navigation=useRootNavigationState();
  const pathname=usePathname();
  const ready=Boolean(navigation?.key && ["/dashboard","/trip-history","/trip-chat","/wallet","/support","/feedback","/security"].includes(pathname));
  usePushNavigation(ready,async response=>{
    if(!await getDriverToken())return false;
    const route=driverPushRoute(response.notification.request.content.data,response.notification.request.identifier+"_"+Date.now());
    if(route)router.push(route as any);
    return true;
  });

  return (
    <SafeAreaProvider>
      <DriverPermissionGate>
      <NotificationProvider>
      <DriverRulesProvider>
        <DriverContractGate>
          <Stack
            screenOptions={{
              headerShown: false,
            }}
          />
          <ChatInboxBadge />
        </DriverContractGate>
        <Toast config={{ tripAcceptError: props => <ErrorToast {...props} text2NumberOfLines={4}
          style={{ height: "auto", minHeight: 78, maxWidth: "95%" }}
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}
          text1Style={{ fontSize: 14 }} text2Style={{ fontSize: 13, lineHeight: 18, color: "#374151" }} /> }} />
        <TripCallOverlay />
        <AppUpdatePrompt />
      </DriverRulesProvider>
      </NotificationProvider>
      </DriverPermissionGate>
    </SafeAreaProvider>
  );
}
