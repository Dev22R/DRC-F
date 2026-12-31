import { create } from 'zustand';
import { clearMediaCache } from '../utils/mediaCache.js';

const DEFAULT_STALE_MS = 30 * 1000;
const CONVS_STORAGE_KEY = 'love_space_convs_v1';

function readCachedConvs() {
  try {
    const raw = localStorage.getItem(CONVS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeCachedConvs(convs) {
  try {
    localStorage.setItem(CONVS_STORAGE_KEY, JSON.stringify(convs));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Centralized client cache store (persisted conversations + instant media cache).
 */
export const useChatStore = create((set, get) => ({
  conversations: readCachedConvs(),
  conversationsFetchedAt: 0,

  messagesByConv: {}, // { conversationId: Message[] }
  messagesFetchedAt: {}, // { conversationId: timestamp }

  storiesFeed: [],
  storiesFetchedAt: 0,

  snapInbox: { received: [], sent: [] },
  streaks: [],
  snapsFetchedAt: 0,

  activeConversationId: null,
  onlineMap: {},
  typingMap: {},
  decryptedCache: {},
  storyBadge: 0,
  snapBadge: 0,

  isStale(key, subKey = null, staleMs = DEFAULT_STALE_MS) {
    const state = get();
    const ts = subKey ? state[key]?.[subKey] || 0 : state[key] || 0;
    return Date.now() - ts > staleMs;
  },

  setConversations(conversations) {
    const activeId = get().activeConversationId;
    const normalized = activeId
      ? conversations.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c))
      : conversations;
    writeCachedConvs(normalized);
    set({ conversations: normalized, conversationsFetchedAt: Date.now() });
  },

  clearUnreadCount(conversationId) {
    if (!conversationId) return;
    set((s) => {
      const target = s.conversations.find((c) => c.id === conversationId);
      if (!target || target.unreadCount === 0) return s;
      const next = s.conversations.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      );
      writeCachedConvs(next);
      return { conversations: next };
    });
  },

  upsertConversation(conv) {
    set((s) => {
      const exists = s.conversations.some((c) => c.id === conv.id);
      const next = exists
        ? s.conversations.map((c) => (c.id === conv.id ? { ...c, ...conv } : c))
        : [conv, ...s.conversations];
      writeCachedConvs(next);
      return { conversations: next };
    });
  },

  updateConversationThemeLocal(conversationId, themeKey) {
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === conversationId ? { ...c, themeKey } : c
      ),
    }));
  },

  updateConversationMetaLocal(conversationId, patch) {
    set((s) => {
      const next = s.conversations.map((c) =>
        c.id === conversationId ? { ...c, ...patch } : c
      );
      writeCachedConvs(next);
      return { conversations: next };
    });
  },

  updateMessageEditedLocal(conversationId, messageId, patch) {
    set((s) => {
      const existing = s.messagesByConv[conversationId];
      if (!existing) return s;
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: existing.map((m) =>
            m.id === messageId ? { ...m, ...patch } : m
          ),
        },
      };
    });
  },

  setConversationMessages(conversationId, messages) {
    set((s) => ({
      messagesByConv: { ...s.messagesByConv, [conversationId]: messages },
      messagesFetchedAt: { ...s.messagesFetchedAt, [conversationId]: Date.now() },
    }));
  },

  appendMessage(conversationId, msg) {
    set((s) => {
      const existing = s.messagesByConv[conversationId] || [];
      if (existing.some((m) => m.id === msg.id)) return s;
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: [...existing, msg],
        },
      };
    });
  },

  updateMessageStatusLocal(conversationId, messageId, status) {
    set((s) => {
      const existing = s.messagesByConv[conversationId];
      if (!existing) return s;
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: existing.map((m) =>
            m.id === messageId ? { ...m, status } : m
          ),
        },
      };
    });
  },

  markMessageDeletedLocal(conversationId, messageId) {
    set((s) => {
      const existing = s.messagesByConv[conversationId];
      if (!existing) return s;
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: existing.map((m) =>
            m.id === messageId ? { ...m, isDeleted: true, ciphertext: '' } : m
          ),
        },
      };
    });
  },

  updateMessageReactionsLocal(conversationId, messageId, reactions) {
    set((s) => {
      const existing = s.messagesByConv[conversationId];
      if (!existing) return s;
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: existing.map((m) =>
            m.id === messageId ? { ...m, reactions } : m
          ),
        },
      };
    });
  },

  replaceTempMessage(conversationId, tempId, realMsg) {
    set((s) => {
      const existing = s.messagesByConv[conversationId] || [];
      const filtered = existing.filter((m) => m.id !== realMsg.id);
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: filtered.map((m) => (m.id === tempId ? realMsg : m)),
        },
      };
    });
  },

  removeMessageLocal(conversationId, messageId) {
    set((s) => {
      const existing = s.messagesByConv[conversationId];
      if (!existing) return s;
      return {
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: existing.filter((m) => m.id !== messageId),
        },
      };
    });
  },

  setStoriesFeed(storiesFeed) {
    set({ storiesFeed, storiesFetchedAt: Date.now() });
  },

  setSnapData(snapInbox, streaks) {
    set({ snapInbox, streaks, snapsFetchedAt: Date.now() });
  },

  setActiveConversation(id) {
    set({ activeConversationId: id });
  },

  setOnline(userId, isOnline) {
    set((s) => ({
      onlineMap: { ...s.onlineMap, [userId]: isOnline },
    }));
  },

  setTyping(conversationId, isTyping) {
    set((s) => ({
      typingMap: { ...s.typingMap, [conversationId]: isTyping },
    }));
  },

  cacheDecrypted(messageId, content) {
    set((s) => ({
      decryptedCache: { ...s.decryptedCache, [messageId]: content },
    }));
  },

  bumpStoryBadge() {
    set((s) => ({ storyBadge: s.storyBadge + 1 }));
  },

  clearStoryBadge() {
    set({ storyBadge: 0 });
  },

  bumpSnapBadge() {
    set((s) => ({ snapBadge: s.snapBadge + 1 }));
  },

  clearSnapBadge() {
    set({ snapBadge: 0 });
  },

  resetCache() {
    try {
      localStorage.removeItem(CONVS_STORAGE_KEY);
    } catch {
      // ignore
    }
    clearMediaCache();
    set({
      conversations: [],
      conversationsFetchedAt: 0,
      messagesByConv: {},
      messagesFetchedAt: {},
      storiesFeed: [],
      storiesFetchedAt: 0,
      snapInbox: { received: [], sent: [] },
      streaks: [],
      snapsFetchedAt: 0,
      activeConversationId: null,
      typingMap: {},
      decryptedCache: {},
      storyBadge: 0,
      snapBadge: 0,
    });
  },
}));
