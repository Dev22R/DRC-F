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

const USER_STORAGE_KEY = 'love_space_user_v1';

function readCachedUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  try {
    if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export const useAuthStore = create((set, get) => ({
  user: null,
  keyBundle: null,
  isBootstrapping: true,
  isAuthenticated: false,

  async bootstrap() {
    registerAuthFailureHandler(() => {
      get().clearSession();
    });

    const rt = getStoredRefreshToken();
    const cachedUser = readCachedUser();

    // Instant 0ms startup for logged-out visitors (don't block UI on backend!)
    if (!rt) {
      setAccessToken(null);
      writeCachedUser(null);
      set({
        user: null,
        keyBundle: null,
        isAuthenticated: false,
        isBootstrapping: false,
      });
      return;
    }

    // Instant 0ms startup for returning logged-in users using cached profile
    if (cachedUser) {
      set({
        user: cachedUser,
        isAuthenticated: true,
        isBootstrapping: false,
      });
      // Load local key bundle in parallel without blocking UI
      getOrCreateLocalKeyBundle(cachedUser.id)
        .then((bundle) => set({ keyBundle: bundle }))
        .catch(() => {});
    }

    try {
      const data = await authApi.refresh(rt);
      setAccessToken(data.accessToken);
      if (data.refreshToken) setStoredRefreshToken(data.refreshToken);
      writeCachedUser(data.user);
      const bundle = get().keyBundle || (await getOrCreateLocalKeyBundle(data.user.id));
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
    } catch (err) {
      const status = err?.response?.status;
      // Only wipe session if server explicitly rejected the refresh token (401/403)
      if (!cachedUser || status === 401 || status === 403) {
        setAccessToken(null);
        setStoredRefreshToken(null);
        writeCachedUser(null);
        set({
          user: null,
          keyBundle: null,
          isAuthenticated: false,
          isBootstrapping: false,
        });
      }
    }
  },

  async completeLogin(accessToken, user, refreshToken) {
    setAccessToken(accessToken);
    if (refreshToken) setStoredRefreshToken(refreshToken);
    writeCachedUser(user);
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
    writeCachedUser(user);
    set({ user });
  },

  clearSession() {
    setAccessToken(null);
    setStoredRefreshToken(null);
    writeCachedUser(null);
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
