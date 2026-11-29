import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  CONVERSATIONS: 'textify:conversations:v1',
  MESSAGES: 'textify:messages:v1',
  DRAFTS: 'textify:drafts:v1',
  LAST_OPENED_ID: 'textify:last_opened_id:v1',
};

const REMOTE_USERS_URL = 'https://jsonplaceholder.typicode.com/users';
const AVATAR_PALETTE = ['#0EA5E9', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'];

function getInitials(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

/**
 * Fetches remote contacts from JSONPlaceholder with a timeout.
 * Maps API users into the app's contact shape.
 */
export async function fetchRemoteContacts({ timeoutMs = 6000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(REMOTE_USERS_URL, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Failed to fetch contacts (HTTP ${response.status})`);
    }

    const users = await response.json();
    return users.slice(0, 6).map((user, index) => ({
      id: `remote-${user.id}`,
      name: user.name,
      handle: `@${user.username.toLowerCase()}`,
      initials: getInitials(user.name),
      avatarColor: AVATAR_PALETTE[index % AVATAR_PALETTE.length],
      status: index % 2 === 0 ? 'online' : 'offline',
      lastSeen: index % 2 === 0 ? 'Active now' : 'Last seen recently',
    }));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Simulates uploading a temporary local media URI to a persisted/shareable remote URL.
 * Distinguishes the device's temporary local file reference from the shareable reference.
 */
export async function uploadMediaAttachment(localUri) {
  await new Promise((resolve) => setTimeout(resolve, 450));
  const filename = localUri.split('/').pop() || `photo-${Date.now()}.jpg`;
  return {
    localUri,
    remoteUrl: `https://cdn.textify.example/uploads/${encodeURIComponent(filename)}`,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Loads persisted chat state from AsyncStorage using JSON.parse.
 */
export async function loadPersistedChatState() {
  try {
    const [rawConversations, rawMessages, rawDrafts, rawLastOpenedId] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.CONVERSATIONS),
      AsyncStorage.getItem(STORAGE_KEYS.MESSAGES),
      AsyncStorage.getItem(STORAGE_KEYS.DRAFTS),
      AsyncStorage.getItem(STORAGE_KEYS.LAST_OPENED_ID),
    ]);

    return {
      conversations: rawConversations ? JSON.parse(rawConversations) : null,
      messagesByConversation: rawMessages ? JSON.parse(rawMessages) : null,
      draftsByConversation: rawDrafts ? JSON.parse(rawDrafts) : null,
      lastOpenedConversationId: rawLastOpenedId ? JSON.parse(rawLastOpenedId) : null,
    };
  } catch (err) {
    console.warn('Failed to load persisted chat state:', err);
    return {
      conversations: null,
      messagesByConversation: null,
      draftsByConversation: null,
      lastOpenedConversationId: null,
    };
  }
}

export async function persistConversations(conversations) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
  } catch (err) {
    console.warn('Failed to persist conversations:', err);
  }
}

export async function persistMessages(messagesByConversation) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(messagesByConversation));
  } catch (err) {
    console.warn('Failed to persist messages:', err);
  }
}

export async function persistDrafts(draftsByConversation) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(draftsByConversation));
  } catch (err) {
    console.warn('Failed to persist drafts:', err);
  }
}

export async function persistLastOpenedConversationId(conversationId) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_OPENED_ID, JSON.stringify(conversationId));
  } catch (err) {
    console.warn('Failed to persist last opened conversation:', err);
  }
}
