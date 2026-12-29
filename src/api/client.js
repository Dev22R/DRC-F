import axios from 'axios';

function resolveBaseUrl(envUrl, fallbackPath = '') {
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    if (envUrl && (envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
      return `http://${window.location.hostname}:5000${fallbackPath}`;
    }
  }
  return envUrl || `http://localhost:5000${fallbackPath}`;
}

export const API_URL = resolveBaseUrl(import.meta.env.VITE_API_URL, '/api');
export const SOCKET_URL = resolveBaseUrl(import.meta.env.VITE_SOCKET_URL, '');

export const REFRESH_TOKEN_KEY = 'love_space_rt';

let accessToken = null;
let onAuthFailure = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setStoredRefreshToken(token) {
  if (token) {
    localStorage.setItem(REFRESH_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}

export function getStoredRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function registerAuthFailureHandler(fn) {
  onAuthFailure = fn;
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthRoute =
      original?.url?.includes('/auth/refresh') ||
      original?.url?.includes('/auth/verify-otp') ||
      original?.url?.includes('/auth/request-otp');

    if (error.response?.status === 401 && !original._retry && !isAuthRoute) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          const rt = getStoredRefreshToken();
          refreshPromise = axios
            .post(`${API_URL}/auth/refresh`, rt ? { refreshToken: rt } : {}, {
              withCredentials: true,
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const { data } = await refreshPromise;
        const newToken = data?.data?.accessToken;
        const newRefresh = data?.data?.refreshToken;
        if (newRefresh) setStoredRefreshToken(newRefresh);
        if (newToken) {
          setAccessToken(newToken);
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        }
      } catch {
        setAccessToken(null);
        setStoredRefreshToken(null);
        onAuthFailure?.();
      }
    }

    return Promise.reject(error);
  }
);
