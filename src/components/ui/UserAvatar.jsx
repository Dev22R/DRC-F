import { useEffect, useState } from 'react';
import { mediaApi } from '../../api/endpoints.js';
import { cn, getInitials } from '../../utils/cn.js';

// In-memory cache of fetched avatar Blob URLs so tabs never flicker or re-download
const avatarUrlCache = new Map();

export function invalidateAvatarCache(objectKey) {
  if (!objectKey) return;
  const old = avatarUrlCache.get(objectKey);
  if (old) URL.revokeObjectURL(old);
  avatarUrlCache.delete(objectKey);
}

export default function UserAvatar({
  objectKey,
  name,
  size = 'md',
  className = '',
  showOnline = false,
}) {
  const [url, setUrl] = useState(() => (objectKey ? avatarUrlCache.get(objectKey) || null : null));

  useEffect(() => {
    if (!objectKey) {
      setUrl(null);
      return;
    }
    const cached = avatarUrlCache.get(objectKey);
    if (cached) {
      setUrl(cached);
      return;
    }

    let active = true;
    (async () => {
      try {
        const signed = await mediaApi.presignDownload(objectKey);
        const buf = await mediaApi.downloadEncryptedBlob(signed);
        const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
        avatarUrlCache.set(objectKey, blobUrl);
        if (active) setUrl(blobUrl);
      } catch {
        if (active) setUrl(null);
      }
    })();

    return () => {
      active = false;
    };
  }, [objectKey]);

  const sizeClass =
    size === 'xl'
      ? 'h-24 w-24 text-2xl'
      : size === 'lg'
      ? 'h-20 w-20 text-2xl'
      : size === 'sm'
      ? 'h-10 w-10 text-xs'
      : 'h-12 w-12 text-sm';

  return (
    <div className={cn('relative shrink-0', className)}>
      {url ? (
        <img
          src={url}
          alt={name || 'Profile'}
          className={cn(sizeClass, 'rounded-full object-cover shadow-md ring-2 ring-pink-200/80')}
        />
      ) : (
        <div
          className={cn(
            sizeClass,
            'flex items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-500 font-bold text-white shadow-md shadow-pink-300/50'
          )}
        >
          {getInitials(name)}
        </div>
      )}
      {showOnline && (
        <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
      )}
    </div>
  );
}
