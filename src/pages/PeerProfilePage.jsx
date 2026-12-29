import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  Loader2,
  FileText,
  Download,
  Music,
  X,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { usersApi, mediaApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';
import { localDb } from '../db/localDb.js';
import { decryptFromSender } from '../crypto/messageCipher.js';
import { decryptMediaBlob } from '../crypto/mediaCipher.js';
import UserAvatar from '../components/ui/UserAvatar.jsx';
import { cn, formatDateLabel } from '../utils/cn.js';

const TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'IMAGE', label: 'Photos' },
  { key: 'VIDEO', label: 'Videos' },
  { key: 'VOICE', label: 'Audio' },
  { key: 'FILE', label: 'Files' },
];

function SharedMediaTile({ item, myPrivKey, onOpenLightbox }) {
  const [meta, setMeta] = useState(null);
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let createdUrl = null;
    (async () => {
      try {
        let jsonStr = null;
        const cached = await localDb.messages.get(item.id);
        if (cached?.plaintext) {
          jsonStr = cached.plaintext;
        } else if (item.senderEphKey && myPrivKey) {
          jsonStr = await decryptFromSender(item.ciphertext, item.iv, item.senderEphKey, myPrivKey);
        }
        if (!jsonStr) {
          if (active) setLoading(false);
          return;
        }
        const parsed = JSON.parse(jsonStr);
        if (active) setMeta(parsed);

        const signed = await mediaApi.presignDownload(parsed.objectKey);
        const encBuf = await mediaApi.downloadEncryptedBlob(signed);
        createdUrl = await decryptMediaBlob(encBuf, parsed.mediaKey, parsed.iv, parsed.mimeType);
        if (active) setBlobUrl(createdUrl);
      } catch {
        // leave graceful placeholder
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item, myPrivKey]);

  if (loading) {
    return <div className="aspect-square animate-pulse rounded-2xl bg-pink-200/50" />;
  }

  if (!blobUrl || !meta) {
    return (
      <div className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-pink-100 bg-white/80 p-2 text-center text-[10px] text-[#9b7a8c]">
        <Lock className="mb-1 h-4 w-4 text-pink-300" />
        <span>Saved on sender device</span>
      </div>
    );
  }

  if (item.messageType === 'IMAGE') {
    return (
      <button
        onClick={() => onOpenLightbox({ url: blobUrl, fileName: meta.fileName || 'photo.jpg' })}
        className="aspect-square overflow-hidden rounded-2xl bg-pink-100 shadow-sm transition hover:opacity-95"
      >
        <img src={blobUrl} alt="Shared" className="h-full w-full object-cover" />
      </button>
    );
  }

  if (item.messageType === 'VIDEO') {
    return (
      <div className="aspect-square overflow-hidden rounded-2xl bg-black shadow-sm">
        <video src={blobUrl} controls className="h-full w-full object-cover" />
      </div>
    );
  }

  if (item.messageType === 'VOICE') {
    return (
      <div className="col-span-2 flex flex-col gap-1.5 rounded-2xl border border-pink-100 bg-white p-3 shadow-sm sm:col-span-3">
        <div className="flex items-center justify-between text-xs font-medium text-[#5b3d4e]">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Music className="h-4 w-4 text-pink-500" />
            {meta.fileName || 'Voice message'}
          </span>
          <span className="text-[10px] text-[#9b7a8c]">{formatDateLabel(item.createdAt)}</span>
        </div>
        <audio src={blobUrl} controls className="h-9 w-full" />
      </div>
    );
  }

  return (
    <a
      href={blobUrl}
      download={meta.fileName || 'document.pdf'}
      target="_blank"
      rel="noreferrer"
      className="col-span-2 flex items-center gap-3 rounded-2xl border border-pink-100 bg-white p-3 shadow-sm transition hover:bg-pink-50 sm:col-span-3"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-500">
        <FileText className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[#2a1824]">
          {meta.fileName || 'Document.pdf'}
        </p>
        <p className="text-[10px] text-[#9b7a8c]">{formatDateLabel(item.createdAt)}</p>
      </div>
      <Download className="h-4 w-4 shrink-0 text-pink-500" />
    </a>
  );
}

export default function PeerProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const keyBundle = useAuthStore((s) => s.keyBundle);

  const [peer, setPeer] = useState(null);
  const [tab, setTab] = useState('ALL');
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const fetchMedia = useCallback(
    async (selectedTab, cursor = null, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const res = await usersApi.getSharedMedia(userId, {
          type: selectedTab,
          limit: 18,
          ...(cursor ? { cursor } : {}),
        });
        setPeer(res.user);
        setItems((prev) => (append ? [...prev, ...res.media] : res.media));
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
      } catch {
        toast.error('Could not load user profile');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    fetchMedia(tab, null, false);
  }, [tab, fetchMedia]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#fff5f8] to-[#ffedf3]">
      <header className="safe-top shrink-0 border-b border-pink-200/60 bg-white/95 px-4 py-3 shadow-[0_4px_20px_-12px_rgba(219,39,119,0.2)] backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-50 text-pink-600 hover:bg-pink-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-base font-bold text-[#2a1824]">Shared Media &amp; Info</h1>
            <p className="text-[11px] text-[#8e6e80]">Private items shared between you two</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 pb-28 sm:p-8 md:pb-8">
        <div className="mx-auto w-full max-w-3xl space-y-5">
          {/* Minimal Peer Card (username / displayName / avatar ONLY!) */}
          <div className="glass flex flex-col items-center rounded-3xl p-6 text-center">
            <UserAvatar
              objectKey={peer?.avatarObjectKey}
              name={peer?.displayName || peer?.username}
              size="xl"
              showOnline={Boolean(peer?.isOnline)}
            />
            <h2 className="mt-3 text-lg font-bold text-[#2a1824]">
              {peer?.displayName || peer?.username || 'Loading...'}
            </h2>
            {peer?.username && (
              <p className="text-sm font-medium text-pink-600">@{peer.username}</p>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  'shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition',
                  tab === t.key
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-300/60'
                    : 'border border-pink-200 bg-white text-[#6b4d5d] hover:bg-pink-50'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Media Grid */}
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-pink-500" />
            </div>
          ) : items.length === 0 ? (
            <div className="glass rounded-3xl p-10 text-center text-xs text-[#8e6e80]">
              No shared items here yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((item) => (
                <SharedMediaTile
                  key={item.id}
                  item={item}
                  myPrivKey={keyBundle?.identityPrivateKey}
                  onOpenLightbox={setLightbox}
                />
              ))}
            </div>
          )}

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                disabled={loadingMore}
                onClick={() => fetchMedia(tab, nextCursor, true)}
                className="inline-flex items-center gap-2 rounded-2xl border border-pink-200 bg-white px-6 py-2.5 text-xs font-bold text-pink-600 shadow-sm transition hover:bg-pink-50 disabled:opacity-50"
              >
                {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                Load More
              </button>
            </div>
          )}
        </div>
      </div>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
        >
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <a
              href={lightbox.url}
              download={lightbox.fileName}
              onClick={(e) => e.stopPropagation()}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <Download className="h-5 w-5" />
            </a>
            <button
              onClick={() => setLightbox(null)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <img
            src={lightbox.url}
            alt="Full preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86dvh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
