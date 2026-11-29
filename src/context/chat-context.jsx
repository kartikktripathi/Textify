import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import {
  fetchRemoteContacts,
  loadPersistedChatState,
  persistConversations,
  persistDrafts,
  persistLastOpenedConversationId,
  persistMessages,
  uploadMediaAttachment,
} from '@/services/chat-api';
import chatData from '@/services/chat-data.json';
import {
  notifyIncomingMessage,
  requestNotificationPermission,
} from '@/services/notifications';

const ChatContext = createContext(null);
const POLL_INTERVAL_MS = 20000;

/**
 * Provides backend-ready chat state, AsyncStorage persistence, remote fetch,
 * AppState-aware polling, and local notification triggers.
 */
export function ChatProvider({ children }) {
  const [currentUser] = useState(chatData.currentUser);
  const [contacts, setContacts] = useState(chatData.contacts);
  const [conversations, setConversations] = useState(chatData.conversations);
  const [messagesByConversation, setMessagesByConversation] = useState(
    chatData.messagesByConversation
  );
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [lastOpenedConversationId, setLastOpenedConversationId] = useState(null);
  const [draftsByConversation, setDraftsByConversation] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'unread'

  // Network, lifecycle & permission states
  const [connectionStatus, setConnectionStatus] = useState('connected'); // 'connected' | 'disconnected'
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [error, setError] = useState(null);
  const [appState, setAppState] = useState(AppState.currentState || 'active');
  const [notificationPermission, setNotificationPermission] = useState('undetermined');

  const activeConversationIdRef = useRef(activeConversationId);
  const appStateRef = useRef(appState);
  const connectionStatusRef = useRef(connectionStatus);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  useEffect(() => {
    connectionStatusRef.current = connectionStatus;
  }, [connectionStatus]);

  // Fetch remote contacts & merge new remote users without duplicating existing conversations
  const refreshConversations = useCallback(async ({ silent = false } = {}) => {
    if (connectionStatusRef.current === 'disconnected') {
      setError('You are offline. Reconnect to sync conversations.');
      setIsLoadingConversations(false);
      return;
    }

    if (!silent) {
      setIsLoadingConversations(true);
    }
    setError(null);

    try {
      const remoteContacts = await fetchRemoteContacts();
      setContacts((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const merged = [...prev];
        for (const remote of remoteContacts) {
          if (!existingIds.has(remote.id)) {
            merged.push(remote);
          }
        }
        return merged;
      });
    } catch (err) {
      setError(err?.message || 'Unable to sync remote conversations.');
    } finally {
      setIsLoadingConversations(false);
    }
  }, []);

  // Hydrate persisted state from AsyncStorage on startup, then fetch remote data & request notifications
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const persisted = await loadPersistedChatState();
      if (cancelled) return;

      if (persisted.conversations) {
        setConversations(persisted.conversations);
      }
      if (persisted.messagesByConversation) {
        setMessagesByConversation(persisted.messagesByConversation);
      }
      if (persisted.draftsByConversation) {
        setDraftsByConversation(persisted.draftsByConversation);
      }
      if (persisted.lastOpenedConversationId) {
        setLastOpenedConversationId(persisted.lastOpenedConversationId);
      }

      setIsHydrated(true);
      await refreshConversations();

      const perm = await requestNotificationPermission();
      if (!cancelled) {
        setNotificationPermission(perm.status);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [refreshConversations]);

  // Persist conversations, messages, and drafts whenever they change after hydration
  useEffect(() => {
    if (!isHydrated) return;
    persistConversations(conversations);
  }, [conversations, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    persistMessages(messagesByConversation);
  }, [messagesByConversation, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    persistDrafts(draftsByConversation);
  }, [draftsByConversation, isHydrated]);

  // AppState listener: re-sync when returning to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasBackground = /inactive|background/.test(appStateRef.current);
      setAppState(nextState);

      if (wasBackground && nextState === 'active') {
        refreshConversations({ silent: true });
      }
    });

    return () => subscription.remove();
  }, [refreshConversations]);

  // Pull-based polling fallback while app is active and connected.
  // A production backend would push incoming messages over WebSockets; polling
  // keeps conversations synced when no socket is open and pauses in the background.
  useEffect(() => {
    if (appState !== 'active' || connectionStatus !== 'connected') return;

    const interval = setInterval(() => {
      refreshConversations({ silent: true });
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [appState, connectionStatus, refreshConversations]);

  const markAsRead = useCallback((conversationId) => {
    setConversations((prev) =>
      prev.map((conv) => (conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv))
    );
  }, []);

  const selectConversation = useCallback(
    (conversationId) => {
      setActiveConversationId(conversationId);
      if (conversationId) {
        setLastOpenedConversationId(conversationId);
        persistLastOpenedConversationId(conversationId);
        markAsRead(conversationId);
      }
    },
    [markAsRead]
  );

  const setDraft = useCallback((conversationId, text) => {
    setDraftsByConversation((prev) => ({
      ...prev,
      [conversationId]: text,
    }));
  }, []);

  const appendMessageDeduplicated = useCallback((conversationId, incomingMessage) => {
    setMessagesByConversation((prev) => {
      const existing = prev[conversationId] ?? [];
      if (existing.some((m) => m.id === incomingMessage.id)) {
        return prev;
      }
      return {
        ...prev,
        [conversationId]: [...existing, incomingMessage],
      };
    });
  }, []);

  const simulateIncomingReply = useCallback(
    (conversationId, participantName) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, isTyping: true } : c))
      );

      setTimeout(async () => {
        const replyId = `msg-reply-${Date.now()}`;
        const replyText = `Got your message! Synced at ${new Date().toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })}.`;
        const replyMessage = {
          id: replyId,
          conversationId,
          senderId: `participant-${conversationId}`,
          text: replyText,
          createdAt: new Date().toISOString(),
          status: 'delivered',
        };

        appendMessageDeduplicated(conversationId, replyMessage);

        const isViewing =
          appStateRef.current === 'active' &&
          activeConversationIdRef.current === conversationId;

        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  isTyping: false,
                  updatedAt: replyMessage.createdAt,
                  unreadCount: isViewing ? 0 : (c.unreadCount ?? 0) + 1,
                }
              : c
          )
        );

        await notifyIncomingMessage({
          conversationId,
          senderName: participantName,
          text: replyText,
          activeConversationId: activeConversationIdRef.current,
          appState: appStateRef.current,
        });
      }, 2200);
    },
    [appendMessageDeduplicated]
  );

  const deliverMessage = useCallback(
    async (conversationId, messageId, mediaLocalUri, participantName) => {
      if (connectionStatusRef.current === 'disconnected') {
        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] ?? []).map((msg) =>
            msg.id === messageId
              ? {
                  ...msg,
                  status: 'failed',
                  media: msg.media ? { ...msg.media, uploadStatus: 'failed' } : null,
                }
              : msg
          ),
        }));
        return;
      }

      let uploadedMedia = null;
      if (mediaLocalUri) {
        uploadedMedia = await uploadMediaAttachment(mediaLocalUri);
      }

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] ?? []).map((msg) =>
          msg.id === messageId
            ? {
                ...msg,
                status: 'sent',
                media: msg.media
                  ? {
                      ...msg.media,
                      remoteUrl: uploadedMedia?.remoteUrl ?? msg.media.remoteUrl,
                      uploadStatus: 'uploaded',
                    }
                  : null,
              }
            : msg
        ),
      }));

      setTimeout(() => {
        setMessagesByConversation((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] ?? []).map((msg) =>
            msg.id === messageId && msg.status === 'sent'
              ? { ...msg, status: 'delivered' }
              : msg
          ),
        }));
      }, 500);

      if (participantName) {
        simulateIncomingReply(conversationId, participantName);
      }
    },
    [simulateIncomingReply]
  );

  const sendMessage = useCallback(
    async (conversationId, rawText, mediaAttachment = null) => {
      const text = rawText.trim();
      if ((!text && !mediaAttachment) || !conversationId) return null;

      const tempId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timestamp = new Date().toISOString();

      const optimisticMessage = {
        id: tempId,
        conversationId,
        senderId: currentUser.id,
        text,
        media: mediaAttachment
          ? {
              localUri: mediaAttachment.localUri,
              remoteUrl: null,
              uploadStatus: 'uploading',
            }
          : null,
        createdAt: timestamp,
        status: 'sending',
      };

      appendMessageDeduplicated(conversationId, optimisticMessage);
      setDraftsByConversation((prev) => ({ ...prev, [conversationId]: '' }));
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId ? { ...conv, updatedAt: timestamp } : conv
        )
      );

      const targetConv = conversations.find((c) => c.id === conversationId);
      await deliverMessage(
        conversationId,
        tempId,
        mediaAttachment?.localUri ?? null,
        targetConv?.participant?.name
      );

      return optimisticMessage;
    },
    [appendMessageDeduplicated, conversations, currentUser.id, deliverMessage]
  );

  const retryMessage = useCallback(
    async (conversationId, messageId) => {
      const targetMsg = (messagesByConversation[conversationId] ?? []).find(
        (m) => m.id === messageId
      );
      if (!targetMsg) return;

      setMessagesByConversation((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] ?? []).map((msg) =>
          msg.id === messageId
            ? {
                ...msg,
                status: 'sending',
                media: msg.media ? { ...msg.media, uploadStatus: 'uploading' } : null,
              }
            : msg
        ),
      }));

      const targetConv = conversations.find((c) => c.id === conversationId);
      await deliverMessage(
        conversationId,
        messageId,
        targetMsg.media?.localUri ?? null,
        targetConv?.participant?.name
      );
    },
    [conversations, deliverMessage, messagesByConversation]
  );

  const toggleConnectionStatus = useCallback(() => {
    setConnectionStatus((prev) => {
      const next = prev === 'connected' ? 'disconnected' : 'connected';
      connectionStatusRef.current = next;
      if (next === 'connected') {
        refreshConversations({ silent: true });
      }
      return next;
    });
  }, [refreshConversations]);

  const createConversation = useCallback(
    (participantInput) => {
      const existing = conversations.find(
        (c) =>
          c.participant.id === participantInput.id ||
          c.participant.name.toLowerCase() === participantInput.name.trim().toLowerCase()
      );
      if (existing) {
        selectConversation(existing.id);
        return existing;
      }

      const name = participantInput.name.trim();
      const parts = name.split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : name.slice(0, 2).toUpperCase();

      const palette = ['#0EA5E9', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'];
      const avatarColor =
        participantInput.avatarColor ?? palette[name.length % palette.length];

      const newConv = {
        id: `conv-${Date.now()}`,
        participant: {
          id: participantInput.id ?? `user-${Date.now()}`,
          name,
          handle:
            participantInput.handle ?? `@${name.toLowerCase().replace(/\s+/g, '')}`,
          initials,
          avatarColor,
          status: participantInput.status ?? 'online',
          lastSeen: participantInput.lastSeen ?? 'Active now',
        },
        unreadCount: 0,
        isPinned: false,
        isTyping: false,
        updatedAt: new Date().toISOString(),
      };

      setConversations((prev) => [newConv, ...prev]);
      setMessagesByConversation((prev) => ({ ...prev, [newConv.id]: [] }));
      selectConversation(newConv.id);
      return newConv;
    },
    [conversations, selectConversation]
  );

  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...conversations]
      .filter((conv) => {
        if (filterMode === 'unread' && conv.unreadCount === 0) return false;
        if (!query) return true;
        const messages = messagesByConversation[conv.id] ?? [];
        const lastMessage = messages[messages.length - 1];
        return (
          conv.participant.name.toLowerCase().includes(query) ||
          conv.participant.handle.toLowerCase().includes(query) ||
          (lastMessage?.text.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [conversations, filterMode, messagesByConversation, searchQuery]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const value = useMemo(
    () => ({
      currentUser,
      contacts,
      conversations,
      filteredConversations,
      messagesByConversation,
      activeConversationId,
      activeConversation,
      lastOpenedConversationId,
      draftsByConversation,
      searchQuery,
      filterMode,
      connectionStatus,
      isLoadingConversations,
      isLoadingMessages,
      isHydrated,
      error,
      appState,
      notificationPermission,
      setSearchQuery,
      setFilterMode,
      toggleConnectionStatus,
      refreshConversations,
      selectConversation,
      markAsRead,
      setDraft,
      sendMessage,
      retryMessage,
      createConversation,
    }),
    [
      currentUser,
      contacts,
      conversations,
      filteredConversations,
      messagesByConversation,
      activeConversationId,
      activeConversation,
      lastOpenedConversationId,
      draftsByConversation,
      searchQuery,
      filterMode,
      connectionStatus,
      isLoadingConversations,
      isLoadingMessages,
      isHydrated,
      error,
      appState,
      notificationPermission,
      toggleConnectionStatus,
      refreshConversations,
      selectConversation,
      markAsRead,
      setDraft,
      sendMessage,
      retryMessage,
      createConversation,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return ctx;
}
