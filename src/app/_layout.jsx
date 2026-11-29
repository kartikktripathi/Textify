import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { ChatProvider, useChat } from '@/context/chat-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

function NotificationNavigationListener() {
  const router = useRouter();
  const { selectConversation } = useChat();

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const navigateFromResponse = (response) => {
      const data = response?.notification?.request?.content?.data;
      const conversationId = data?.conversationId;
      if (!conversationId) return;

      selectConversation(conversationId);
      router.push({
        pathname: '/chat/[id]',
        params: {
          id: conversationId,
          name: data?.senderName ?? '',
        },
      });
    };

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          navigateFromResponse(response);
        }
      })
      .catch(() => {});

    const subscription = Notifications.addNotificationResponseReceivedListener(
      navigateFromResponse
    );

    return () => subscription.remove();
  }, [router, selectConversation]);

  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <ChatProvider>
        <NotificationNavigationListener />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="chat/[id]" />
        </Stack>
      </ChatProvider>
    </ThemeProvider>
  );
}
