import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

/**
 * Requests local notification permissions gracefully.
 * Returns { granted, status, canAskAgain } without throwing on denial or web.
 */
export async function requestNotificationPermission() {
  if (Platform.OS === 'web') {
    return { granted: false, status: 'unavailable', canAskAgain: false };
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) {
      return { granted: true, status: existing.status, canAskAgain: existing.canAskAgain };
    }

    const requested = await Notifications.requestPermissionsAsync();
    return {
      granted: requested.granted,
      status: requested.status,
      canAskAgain: requested.canAskAgain,
    };
  } catch (err) {
    console.warn('Notification permission request failed:', err);
    return { granted: false, status: 'error', canAskAgain: false };
  }
}

/**
 * Schedules a local notification for an incoming message.
 * Avoids redundant alerts when the user is already viewing that conversation in the foreground.
 */
export async function notifyIncomingMessage({
  conversationId,
  senderName,
  text,
  activeConversationId,
  appState,
}) {
  if (Platform.OS === 'web') return;

  const isViewingConversation =
    appState === 'active' && activeConversationId === conversationId;
  if (isViewingConversation) {
    return;
  }

  try {
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: senderName,
        body: text,
        data: { conversationId, senderName },
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('Failed to schedule local notification:', err);
  }
}
