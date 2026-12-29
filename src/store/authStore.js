import { create } from 'zustand';
import { authApi, keysApi } from '../api/endpoints.js';
import {
  setAccessToken,
  setStoredRefreshToken,
  getStoredRefreshToken,
  registerAuthFailureHandler,
} from '../api/client.js';
import { connectSocket, disconnectSocket } from '../services/socket.js';
import { getOrCreateLocalKeyBundle, generateOneTimePreKeys } from '../crypto/keyManager.js';
import { useChatStore } from './chatStore.js';

export const useAuthStore = create((set, get) => ({
  user: null,
  keyBundle: null,
  isBootstrapping: true,
  isAuthenticated: false,

  async bootstrap() {
    registerAuthFailureHandler(() => {
      get().clearSession();
    });

    try {
      const rt = getStoredRefreshToken();
      const data = await authApi.refresh(rt);
      setAccessToken(data.accessToken);
      if (data.refreshToken) setStoredRefreshToken(data.refreshToken);
      const bundle = await getOrCreateLocalKeyBundle(data.user.id);
      set({
        user: data.user,
        keyBundle: bundle,
        isAuthenticated: true,
        isBootstrapping: false,
      });
      connectSocket();
      // Ensure device public key is published silently
      keysApi
        .registerDevice({
          deviceName: bundle.deviceName,
          identityPublicKey: bundle.identityPublicKey,
          signedPreKey: bundle.signedPrePublicKey,
        })
        .catch(() => {});
    } catch {
      setAccessToken(null);
      setStoredRefreshToken(null);
      set({
        user: null,
        keyBundle: null,
        isAuthenticated: false,
        isBootstrapping: false,
      });
    }
  },

  async completeLogin(accessToken, user, refreshToken) {
    setAccessToken(accessToken);
    if (refreshToken) setStoredRefreshToken(refreshToken);
    const bundle = await getOrCreateLocalKeyBundle(user.id);
    set({
      user,
      keyBundle: bundle,
      isAuthenticated: true,
      isBootstrapping: false,
    });
    connectSocket();

    // Publish device public key + initial one-time prekey batch
    try {
      await keysApi.registerDevice({
        deviceName: bundle.deviceName,
        identityPublicKey: bundle.identityPublicKey,
        signedPreKey: bundle.signedPrePublicKey,
      });
      const preKeys = generateOneTimePreKeys(10, 1).map(({ keyId, publicKey }) => ({
        keyId,
        publicKey,
      }));
      await keysApi.uploadPreKeys(preKeys);
    } catch {
      // Non-fatal; will retry on next session
    }
  },

  setUser(user) {
    set({ user });
  },

  clearSession() {
    setAccessToken(null);
    setStoredRefreshToken(null);
    sessionStorage.clear();
    disconnectSocket();
    useChatStore.getState().resetCache();
    set({
      user: null,
      keyBundle: null,
      isAuthenticated: false,
      isBootstrapping: false,
    });
  },

  async logout() {
    try {
      const rt = getStoredRefreshToken();
      await authApi.logout(rt);
    } catch {
      // Ignore network errors on logout
    }
    get().clearSession();
  },
}));
