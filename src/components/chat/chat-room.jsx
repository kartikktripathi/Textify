import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/components/chat/avatar';
import { ConnectionStatusPill } from '@/components/chat/connection-status-pill';
import { MessageBubble } from '@/components/chat/message-bubble';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useChat } from '@/context/chat-context';
import { useTheme } from '@/hooks/use-theme';

export function ChatRoom({ conversationId, initialName, onBack }) {
  const theme = useTheme();
  const listRef = useRef(null);
  const {
    currentUser,
    conversations,
    messagesByConversation,
    draftsByConversation,
    isLoadingMessages,
    connectionStatus,
    toggleConnectionStatus,
    setDraft,
    sendMessage,
    retryMessage,
  } = useChat();

  const [pendingMedia, setPendingMedia] = useState(null);
  const [permissionNotice, setPermissionNotice] = useState(null);

  const conversation = conversations.find((c) => c.id === conversationId) ?? null;
  const messages = messagesByConversation[conversationId] ?? [];
  const draft = draftsByConversation[conversationId] ?? '';

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => clearTimeout(timer);
  }, [messages.length, conversationId]);

  if (!conversation) {
    return (
      <ThemedView style={styles.emptyState}>
        <ThemedText type="subtitle" style={styles.emptyTitle}>
          {initialName ? `Loading ${initialName}...` : 'Select a conversation'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Choose a chat from the list or start a new one.
        </ThemedText>
      </ThemedView>
    );
  }

  const pickMedia = async (source) => {
    setPermissionNotice(null);

    try {
      const isCamera = source === 'camera';
      const permission = isCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setPermissionNotice({
          message: isCamera
            ? 'Camera permission is required to take photos. You can enable it in Settings.'
            : 'Photo library permission is required to attach images. You can enable it in Settings.',
        });
        return;
      }

      const launcher = isCamera
        ? ImagePicker.launchCameraAsync
        : ImagePicker.launchImageLibraryAsync;

      const result = await launcher({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length > 0) {
        const asset = result.assets[0];
        setPendingMedia({
          localUri: asset.uri,
          width: asset.width,
          height: asset.height,
        });
      }
    } catch (err) {
      setPermissionNotice({
        message: err?.message || 'Unable to open media picker on this device.',
      });
    }
  };

  const handleSend = () => {
    if (!draft.trim() && !pendingMedia) return;
    const mediaToSend = pendingMedia;
    setPendingMedia(null);
    sendMessage(conversation.id, draft, mediaToSend);
  };

  const canSend = Boolean(draft.trim() || pendingMedia);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
      <ThemedView style={styles.flex}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          {onBack && (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back to conversations"
              style={styles.backButton}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                size={20}
                tintColor={theme.text}
              />
            </Pressable>
          )}

          <Avatar
            initials={conversation.participant.initials}
            color={conversation.participant.avatarColor}
            status={conversation.participant.status}
            size={40}
          />

          <View style={styles.headerInfo}>
            <ThemedText type="default" numberOfLines={1} style={styles.headerName}>
              {conversation.participant.name}
            </ThemedText>
            <ThemedText
              type="small"
              themeColor={conversation.isTyping ? 'primary' : 'textSecondary'}
              style={styles.headerStatus}>
              {conversation.isTyping
                ? 'typing...'
                : conversation.participant.lastSeen}
            </ThemedText>
          </View>

          <ConnectionStatusPill
            connectionStatus={connectionStatus}
            onToggle={toggleConnectionStatus}
          />
        </View>

        {permissionNotice && (
          <View
            style={[
              styles.noticeBanner,
              {
                backgroundColor: theme.backgroundElement,
                borderBottomColor: theme.border,
              },
            ]}>
            <ThemedText
              type="small"
              style={[styles.noticeText, { color: theme.danger }]}>
              {permissionNotice.message}
            </ThemedText>
            <View style={styles.noticeActions}>
              {Platform.OS !== 'web' && (
                <Pressable
                  onPress={() => Linking.openSettings()}
                  accessibilityRole="button"
                  style={[styles.noticeBtn, { backgroundColor: theme.primary }]}>
                  <ThemedText
                    type="small"
                    style={[styles.noticeBtnText, { color: theme.primaryText }]}>
                    Settings
                  </ThemedText>
                </Pressable>
              )}
              <Pressable
                onPress={() => setPermissionNotice(null)}
                accessibilityRole="button"
                style={styles.noticeDismiss}>
                <ThemedText type="small" themeColor="textSecondary">
                  Dismiss
                </ThemedText>
              </Pressable>
            </View>
          </View>
        )}

        {isLoadingMessages ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                isMine={item.senderId === currentUser.id}
                onRetry={() => retryMessage(conversation.id, item.id)}
              />
            )}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={
              messages.length === 0 ? styles.emptyList : styles.messagesContent
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <ThemedText type="small" themeColor="textSecondary">
                  Say hello to {conversation.participant.name}!
                </ThemedText>
              </View>
            }
          />
        )}

        {pendingMedia && (
          <View
            style={[
              styles.previewBar,
              {
                backgroundColor: theme.backgroundElement,
                borderTopColor: theme.border,
              },
            ]}>
            <Image
              source={{ uri: pendingMedia.localUri }}
              style={styles.previewThumb}
              contentFit="cover"
            />
            <View style={styles.previewInfo}>
              <ThemedText type="small" style={styles.previewTitle}>
                Photo ready to send
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.previewSub}>
                Local preview · will sync on send
              </ThemedText>
            </View>
            <Pressable
              onPress={() => setPendingMedia(null)}
              accessibilityRole="button"
              accessibilityLabel="Remove attached photo"
              style={styles.removePreviewBtn}>
              <SymbolView
                name={{ ios: 'xmark.circle.fill', android: 'close', web: 'close' }}
                size={20}
                tintColor={theme.textSecondary}
              />
            </Pressable>
          </View>
        )}

        <View
          style={[
            styles.composer,
            {
              borderTopColor: theme.border,
              backgroundColor: theme.background,
            },
          ]}>
          <Pressable
            onPress={() => pickMedia('library')}
            accessibilityRole="button"
            accessibilityLabel="Attach photo from library"
            style={[
              styles.mediaButton,
              { backgroundColor: theme.backgroundElement },
            ]}>
            <SymbolView
              name={{ ios: 'photo', android: 'photo', web: 'photo' }}
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>

          <Pressable
            onPress={() => pickMedia('camera')}
            accessibilityRole="button"
            accessibilityLabel="Take a photo with camera"
            style={[
              styles.mediaButton,
              { backgroundColor: theme.backgroundElement },
            ]}>
            <SymbolView
              name={{ ios: 'camera', android: 'camera_alt', web: 'camera_alt' }}
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>

          <View
            style={[
              styles.inputWrapper,
              { backgroundColor: theme.backgroundElement },
            ]}>
            <TextInput
              value={draft}
              onChangeText={(text) => setDraft(conversation.id, text)}
              placeholder={`Message ${conversation.participant.name}...`}
              placeholderTextColor={theme.textSecondary}
              multiline
              maxLength={2000}
              onKeyPress={(e) => {
                if (
                  Platform.OS === 'web' &&
                  e.nativeEvent.key === 'Enter' &&
                  !e.nativeEvent.shiftKey
                ) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              style={[styles.input, { color: theme.text }]}
            />
          </View>

          <Pressable
            onPress={handleSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={({ pressed }) => [
              styles.sendButton,
              {
                backgroundColor: canSend ? theme.primary : theme.backgroundElement,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <SymbolView
              name={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
              size={18}
              tintColor={canSend ? theme.primaryText : theme.textSecondary}
            />
          </Pressable>
        </View>
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    padding: 6,
    marginLeft: -4,
  },
  headerInfo: {
    flex: 1,
    gap: 1,
  },
  headerName: {
    fontWeight: '600',
  },
  headerStatus: {
    fontSize: 12,
    lineHeight: 16,
  },
  noticeBanner: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.two,
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 16,
  },
  noticeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  noticeBtn: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: 8,
  },
  noticeBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  noticeDismiss: {
    paddingHorizontal: Spacing.one,
    paddingVertical: 4,
  },
  messagesContent: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  emptyList: {
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.one,
  },
  emptyTitle: {
    fontSize: 20,
    lineHeight: 26,
  },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  previewThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  previewTitle: {
    fontWeight: '600',
    fontSize: 13,
  },
  previewSub: {
    fontSize: 11,
  },
  removePreviewBtn: {
    padding: 4,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  mediaButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    maxHeight: 120,
  },
  input: {
    fontSize: 15,
    lineHeight: 20,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
