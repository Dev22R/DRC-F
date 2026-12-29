import { api, API_URL, getAccessToken } from './client.js';

const originBase = API_URL.replace(/\/api\/?$/, '');

export const authApi = {
  requestOtp: (email) => api.post('/auth/request-otp', { email }).then((r) => r.data.data),
  verifyOtp: (email, otp) => api.post('/auth/verify-otp', { email, otp }).then((r) => r.data.data),
  refresh: (refreshToken) =>
    api.post('/auth/refresh', refreshToken ? { refreshToken } : {}).then((r) => r.data.data),
  logout: (refreshToken) =>
    api.post('/auth/logout', refreshToken ? { refreshToken } : {}).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data.data.user),
  saveKeyBackup: (encryptedKeyBackup) =>
    api.put('/auth/key-backup', { encryptedKeyBackup }).then((r) => r.data.data),
};

export const usersApi = {
  search: (q, limit = 15) =>
    api.get('/users/search', { params: { q, limit } }).then((r) => r.data.data.users),
  getByUsername: (username) =>
    api.get(`/users/${encodeURIComponent(username)}`).then((r) => r.data.data.user),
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
};

export const mediaApi = {
  presignUpload: (kind = 'media', sizeBytes) =>
    api.post('/media/presign-upload', { kind, sizeBytes }).then((r) => r.data.data),
  presignDownload: (objectKey) =>
    api.post('/media/presign-download', { objectKey }).then((r) => r.data.data),

  /** Upload encrypted `.enc` blob to either Local adapter or Cloudflare R2 */
  async uploadEncryptedBlob(signed, encryptedBlob) {
    const isLocal = signed.provider === 'local' || signed.url.startsWith('/');
    const targetUrl = isLocal ? `${originBase}${signed.url}` : signed.url;
    const headers = { 'Content-Type': 'application/octet-stream' };
    if (isLocal && getAccessToken()) {
      headers.Authorization = `Bearer ${getAccessToken()}`;
    }
    const res = await fetch(targetUrl, {
      method: signed.method || 'PUT',
      headers,
      body: encryptedBlob,
    });
    if (!res.ok) throw new Error('Encrypted media upload failed');
    return signed.objectKey;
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
  streaks: () => api.get('/streaks').then((r) => r.data.data.streaks),
};
