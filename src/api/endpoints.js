import { api, API_URL, getAccessToken } from './client.js';

const originBase = API_URL.replace(/\/api\/?$/, '');

export const authApi = {
  register: (phone, password) =>
    api.post('/auth/register', { phone, password }).then((r) => r.data.data),
  login: (phone, password) =>
    api.post('/auth/login', { phone, password }).then((r) => r.data.data),
  requestEmailOtp: (email) =>
    api.post('/auth/email/request-otp', { email }).then((r) => r.data.data),
  verifyEmailOtp: (email, otp) =>
    api.post('/auth/email/verify-otp', { email, otp }).then((r) => r.data.data),
  forgotRequestOtp: (email) =>
    api.post('/auth/forgot-password/request-otp', { email }).then((r) => r.data.data),
  forgotResetPassword: (email, otp, newPassword) =>
    api.post('/auth/forgot-password/reset', { email, otp, newPassword }).then((r) => r.data.data),
  refresh: (refreshToken) =>
    api.post('/auth/refresh', refreshToken ? { refreshToken } : {}).then((r) => r.data.data),
  logout: (refreshToken) =>
    api.post('/auth/logout', refreshToken ? { refreshToken } : {}).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data.data.user),
  updateAvatar: (payload) => api.put('/auth/avatar', payload).then((r) => r.data.data.user),
  deleteAvatar: () => api.delete('/auth/avatar').then((r) => r.data.data.user),
  saveKeyBackup: (encryptedKeyBackup) =>
    api.put('/auth/key-backup', { encryptedKeyBackup }).then((r) => r.data.data),
  getKeyBackup: () => api.get('/auth/key-backup').then((r) => r.data.data),
  updateMood: (moodEmoji, moodText) =>
    api.put('/auth/mood', { moodEmoji, moodText }).then((r) => r.data.data.mood),
  updatePreferences: (payload) =>
    api.put('/auth/preferences', payload).then((r) => r.data.data.preferences),
  getSessions: () => api.get('/auth/sessions').then((r) => r.data.data.sessions),
  revokeSession: (sessionId) =>
    api.delete(`/auth/sessions/${sessionId}`).then((r) => r.data.data),
};

export const usersApi = {
  search: (q, limit = 15) =>
    api.get('/users/search', { params: { q, limit } }).then((r) => r.data.data.users),
  getByUsername: (username) =>
    api.get(`/users/${encodeURIComponent(username)}`).then((r) => r.data.data.user),
  getSharedMedia: (userId, params = {}) =>
    api.get(`/users/${userId}/shared-media`, { params }).then((r) => r.data.data),
};

export const keysApi = {
  registerDevice: (payload) => api.post('/keys/device', payload).then((r) => r.data.data.device),
  uploadPreKeys: (preKeys) => api.post('/keys/prekeys', { preKeys }).then((r) => r.data.data),
  getBundle: (userId) => api.get(`/keys/${userId}`).then((r) => r.data.data.bundle),
};

export const conversationsApi = {
  list: () => api.get('/conversations').then((r) => r.data.data.conversations),
  createDirect: (targetUserId) =>
    api.post('/conversations/direct', { targetUserId }).then((r) => r.data.data.conversation),
  getMessages: (id, params = {}) =>
    api.get(`/conversations/${id}/messages`, { params }).then((r) => r.data.data),
  sendMessage: (id, payload) =>
    api.post(`/conversations/${id}/messages`, payload).then((r) => r.data.data.message),
  markRead: (id) => api.patch(`/conversations/${id}/read`).then((r) => r.data.data),
  updateTheme: (id, themeKey) =>
    api.patch(`/conversations/${id}/theme`, { themeKey }).then((r) => r.data.data),
  deleteMessage: (conversationId, messageId) =>
    api.delete(`/conversations/${conversationId}/messages/${messageId}`).then((r) => r.data.data),
  reactMessage: (conversationId, messageId, emoji) =>
    api
      .post(`/conversations/${conversationId}/messages/${messageId}/react`, { emoji })
      .then((r) => r.data.data),
  editMessage: (conversationId, messageId, payload) =>
    api
      .patch(`/conversations/${conversationId}/messages/${messageId}`, payload)
      .then((r) => r.data.data.message),
  starMessage: (conversationId, messageId) =>
    api
      .post(`/conversations/${conversationId}/messages/${messageId}/star`)
      .then((r) => r.data.data),
  pinMessage: (conversationId, messageId) =>
    api.patch(`/conversations/${conversationId}/pin`, { messageId }).then((r) => r.data.data),
  updateSettings: (conversationId, payload) =>
    api.patch(`/conversations/${conversationId}/settings`, payload).then((r) => r.data.data),
  getLoveNotes: (conversationId) =>
    api.get(`/conversations/${conversationId}/love-notes`).then((r) => r.data.data.notes),
  saveLoveNote: (conversationId, payload) =>
    api.post(`/conversations/${conversationId}/love-notes`, payload).then((r) => r.data.data.note),
};

export const mediaApi = {
  presignUpload: (kind = 'media', sizeBytes) =>
    api.post('/media/presign-upload', { kind, sizeBytes }).then((r) => r.data.data),
  presignDownload: (objectKey) =>
    api.post('/media/presign-download', { objectKey }).then((r) => r.data.data),

  /** Upload encrypted `.enc` blob with real byte-level progress callback (0-100). */
  uploadEncryptedBlob(signed, encryptedBlob, onProgress) {
    const isLocal = signed.provider === 'local' || signed.url.startsWith('/');
    const targetUrl = isLocal ? `${originBase}${signed.url}` : signed.url;

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(signed.method || 'PUT', targetUrl, true);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      if (isLocal && getAccessToken()) {
        xhr.setRequestHeader('Authorization', `Bearer ${getAccessToken()}`);
      }

      if (typeof onProgress === 'function') {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
            onProgress(pct);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve(signed.objectKey);
        } else {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.send(encryptedBlob);
    });
  },

  /** Download encrypted `.enc` blob as ArrayBuffer */
  async downloadEncryptedBlob(signed) {
    const isLocal = signed.provider === 'local' || signed.url.startsWith('/');
    const targetUrl = isLocal ? `${originBase}${signed.url}` : signed.url;
    const headers = {};
    if (isLocal && getAccessToken()) {
      headers.Authorization = `Bearer ${getAccessToken()}`;
    }
    const res = await fetch(targetUrl, { method: 'GET', headers });
    if (!res.ok) throw new Error('Encrypted media download failed');
    return res.arrayBuffer();
  },
};

export const storiesApi = {
  create: (payload) => api.post('/stories', payload).then((r) => r.data.data.story),
  feed: () => api.get('/stories/feed').then((r) => r.data.data.feed),
  markViewed: (id) => api.post(`/stories/${id}/view`).then((r) => r.data.data.view),
  getViews: (id) => api.get(`/stories/${id}/views`).then((r) => r.data.data.views),
  remove: (id) => api.delete(`/stories/${id}`).then((r) => r.data.data),
};

export const snapsApi = {
  send: (payload) => api.post('/snaps', payload).then((r) => r.data.data),
  inbox: () => api.get('/snaps/inbox').then((r) => r.data.data),
  open: (id) => api.post(`/snaps/${id}/open`).then((r) => r.data.data.snap),
  wipe: (id) => api.delete(`/snaps/${id}/wipe`).then((r) => r.data.data),
  notifyScreenshot: (id) => api.post(`/snaps/${id}/screenshot`).then((r) => r.data.data),
  streaks: () => api.get('/streaks').then((r) => r.data.data.streaks),
};

export const pushApi = {
  getVapidKey: () => api.get('/push/vapid-key').then((r) => r.data.data),
  subscribe: (subscription) => api.post('/push/subscribe', subscription).then((r) => r.data.data),
  unsubscribe: (endpoint) => api.post('/push/unsubscribe', { endpoint }).then((r) => r.data.data),
};
