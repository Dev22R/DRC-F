/**
 * In-memory decrypted media Blob URL cache.
 * Reopening a chat renders previously viewed photos/videos/audio in 0ms
 * without re-downloading or re-decrypting from Supabase/R2.
 */
const decryptedMediaCache = new Map();

export function getCachedMediaUrl(objectKey) {
  if (!objectKey) return null;
  return decryptedMediaCache.get(objectKey) || null;
}

export function setCachedMediaUrl(objectKey, blobUrl) {
  if (!objectKey || !blobUrl) return;
  decryptedMediaCache.set(objectKey, blobUrl);
}

export function clearMediaCache() {
  for (const url of decryptedMediaCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
  decryptedMediaCache.clear();
}
