import { bytesToBase64, base64ToBytes, randomBytes } from './encoding.js';

/**
 * Encrypt any File/Blob (image, video, snap, story) client-side with a fresh
 * one-time 256-bit AES-GCM key. Returns an unreadable `.enc` Blob for upload.
 */
export async function encryptMediaBlob(blob) {
  const rawKey = randomBytes(32);
  const iv = randomBytes(12);

  const aesKey = await crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const buffer = await blob.arrayBuffer();
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, buffer);

  return {
    encryptedBlob: new Blob([cipherBuf], { type: 'application/octet-stream' }),
    mediaKey: bytesToBase64(rawKey),
    iv: bytesToBase64(iv),
    mimeType: blob.type || 'application/octet-stream',
    size: blob.size,
  };
}

/**
 * Decrypt a downloaded `.enc` Blob back into a playable/displayable Blob URL.
 */
export async function decryptMediaBlob(encryptedArrayBuffer, mediaKeyB64, ivB64, mimeType) {
  const aesKey = await crypto.subtle.importKey(
    'raw',
    base64ToBytes(mediaKeyB64),
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivB64) },
    aesKey,
    encryptedArrayBuffer
  );

  const blob = new Blob([plainBuf], { type: mimeType || 'image/jpeg' });
  return URL.createObjectURL(blob);
}

/** Compress image client-side before encryption for faster E2EE upload. */
export async function compressImage(file, maxWidth = 1280, quality = 0.82) {
  if (!file.type.startsWith('image/')) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
