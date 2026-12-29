import { create } from 'zustand';

export const useChatStore = create((set) => ({
  conversations: [],
  activeConversationId: null,
  onlineMap: {}, // { userId: boolean }
  typingMap: {}, // { conversationId: boolean }
  decryptedCache: {}, // { messageId: string | object }
  storyBadge: 0,
  snapBadge: 0,

  setConversations(conversations) {
    set({ conversations });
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
}));
