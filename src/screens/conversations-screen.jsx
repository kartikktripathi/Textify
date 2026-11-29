import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatRoom } from '@/components/chat/chat-room';
import { ConversationList } from '@/components/chat/conversation-list';
import { NewChatModal } from '@/components/chat/new-chat-modal';
import { ThemedView } from '@/components/themed-view';
import { useChat } from '@/context/chat-context';
import { useTheme } from '@/hooks/use-theme';

const SPLIT_BREAKPOINT = 768;

export function ConversationsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const {
    activeConversationId,
    lastOpenedConversationId,
    isHydrated,
    selectConversation,
  } = useChat();
  const [newChatVisible, setNewChatVisible] = useState(false);
  const restoredRef = useRef(false);

  const isWide = width >= SPLIT_BREAKPOINT;

  // Restore last-opened conversation on wide screens once AsyncStorage hydrates
  useEffect(() => {
    if (isHydrated && !restoredRef.current && isWide && lastOpenedConversationId) {
      restoredRef.current = true;
      selectConversation(lastOpenedConversationId);
    }
  }, [isHydrated, isWide, lastOpenedConversationId, selectConversation]);

  const handleSelectConversation = (conversation) => {
    selectConversation(conversation.id);
    if (!isWide) {
      router.push({
        pathname: '/chat/[id]',
        params: {
          id: conversation.id,
          name: conversation.participant.name,
        },
      });
    }
  };

  const handleCreatedConversation = (conversationId) => {
    selectConversation(conversationId);
    if (!isWide) {
      router.push({
        pathname: '/chat/[id]',
        params: { id: conversationId },
      });
    }
  };

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        {isWide ? (
          <View style={styles.splitContainer}>
            <View style={[styles.sidebar, { borderRightColor: theme.border }]}>
              <ConversationList
                onSelectConversation={handleSelectConversation}
                onOpenNewChat={() => setNewChatVisible(true)}
              />
            </View>
            <View style={styles.mainPane}>
              <ChatRoom conversationId={activeConversationId} />
            </View>
          </View>
        ) : (
          <ConversationList
            onSelectConversation={handleSelectConversation}
            onOpenNewChat={() => setNewChatVisible(true)}
          />
        )}

        <NewChatModal
          visible={newChatVisible}
          onClose={() => setNewChatVisible(false)}
          onCreated={handleCreatedConversation}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 340,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  mainPane: {
    flex: 1,
  },
});
