import { useEffect, useRef, useState } from 'react';
import { X, Download, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { mediaApi } from '../../api/endpoints.js';
import { decryptMediaBlob } from '../../crypto/mediaCipher.js';
import { getCachedMediaUrl, setCachedMediaUrl } from '../../utils/mediaCache.js';

/**
 * Fullscreen swipeable image gallery lightbox for chat photos.
 * Supports touch swipe left/right, arrow buttons, and keyboard ArrowLeft/ArrowRight/Escape.
 */
export default function ChatLightbox({ items = [], initialIndex = 0, onClose }) {
  const [index, setIndex] = useState(initialIndex);
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const touchStartX = useRef(null);

  const current = items[index] || null;
  const hasPrev = index > 0;
  const hasNext = index < items.length - 1;

  // Load & decrypt active photo (0ms from memory cache when available!)
  useEffect(() => {
    if (!current) return;
    const cached = current.cachedUrl || getCachedMediaUrl(current.objectKey);
    if (cached) {
      setBlobUrl(cached);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setBlobUrl(null);

    (async () => {
      try {
        const signed = await mediaApi.presignDownload(current.objectKey);
        const encBuf = await mediaApi.downloadEncryptedBlob(signed);
        const createdUrl = await decryptMediaBlob(encBuf, current.mediaKey, current.iv, current.mimeType);
        setCachedMediaUrl(current.objectKey, createdUrl);
        if (active) setBlobUrl(createdUrl);
      } catch {
        if (active) setBlobUrl(null);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [current]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && hasPrev) setIndex((i) => i - 1);
      else if (e.key === 'ArrowRight' && hasNext) setIndex((i) => i + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasPrev, hasNext, onClose]);

  if (!current) return null;

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0]?.clientX - touchStartX.current;
    touchStartX.current = null;
    if (deltaX > 50 && hasPrev) setIndex((i) => i - 1);
    else if (deltaX < -50 && hasNext) setIndex((i) => i + 1);
  };

  return (
    <div
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-black/94 p-4 backdrop-blur-sm select-none"
    >
      {/* Top Bar */}
      <div className="safe-top absolute top-4 right-4 left-4 flex items-center justify-between">
        <span className="rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur">
          {index + 1} / {items.length}
        </span>

        <div className="flex items-center gap-2">
          {blobUrl && (
            <a
              href={blobUrl}
              download={current.fileName || 'photo.jpg'}
              onClick={(e) => e.stopPropagation()}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25"
            >
              <Download className="h-5 w-5" />
            </a>
          )}
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Prev Button */}
      {hasPrev && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIndex((i) => i - 1);
          }}
          aria-label="Previous photo"
          className="absolute left-3 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/30"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {/* Active Photo */}
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[82dvh] max-w-full items-center justify-center">
        {loading ? (
          <Loader2 className="h-8 w-8 animate-spin text-pink-400" />
        ) : blobUrl ? (
          <img
            src={blobUrl}
            alt="Chat photo"
            className="max-h-[82dvh] max-w-[92vw] rounded-2xl object-contain"
          />
        ) : (
          <p className="text-sm text-zinc-400">Could not load photo</p>
        )}
      </div>

      {/* Next Button */}
      {hasNext && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIndex((i) => i + 1);
          }}
          aria-label="Next photo"
          className="absolute right-3 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/30"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
