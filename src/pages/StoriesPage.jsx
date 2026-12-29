import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus, X, Trash2, Eye, Loader2, Lock, Camera } from 'lucide-react';
import { toast } from 'sonner';
import { storiesApi, mediaApi, conversationsApi, keysApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { compressImage, encryptMediaBlob, decryptMediaBlob } from '../crypto/mediaCipher.js';
import { encryptForRecipient, decryptFromSender } from '../crypto/messageCipher.js';
import UploadProgressBar from '../components/ui/UploadProgressBar.jsx';
import ConfirmModal from '../components/ui/ConfirmModal.jsx';
import { StoriesGridSkeleton } from '../components/ui/Skeletons.jsx';
import { cn, formatRelativeTime, getInitials } from '../utils/cn.js';

export default function StoriesPage() {
  const user = useAuthStore((s) => s.user);
  const keyBundle = useAuthStore((s) => s.keyBundle);
  const {
    storiesFeed: feed,
    setStoriesFeed,
    isStale,
    clearStoryBadge,
    snapBadge,
  } = useChatStore();

  const [loading, setLoading] = useState(() => feed.length === 0);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadLabel, setUploadLabel] = useState('');
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mediaUrl, setMediaUrl] = useState(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [deleteId, setDeleteId] = useState(null);
  const [viewersSheet, setViewersSheet] = useState(null); // null | array of viewers
  const [loadingViewers, setLoadingViewers] = useState(false);

  const fileRef = useRef(null);

  const loadFeed = async (force = false) => {
    if (!force && !isStale('storiesFetchedAt') && feed.length > 0) {
      setLoading(false);
      return;
    }
    try {
      const data = await storiesApi.feed();
      setStoriesFeed(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    clearStoryBadge();
    loadFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearStoryBadge]);

  useEffect(() => {
    if (!activeGroup) return;
    const story = activeGroup.stories[activeIndex];
    if (!story) return;

    let cancelled = false;
    let createdUrl = null;

    (async () => {
      setMediaLoading(true);
      setMediaUrl(null);
      try {
        const wrapped = JSON.parse(story.wrappedStoryKey);
        const keyPayloadJson = await decryptFromSender(
          wrapped.ciphertext,
          wrapped.iv,
          wrapped.senderEphKey,
          keyBundle.identityPrivateKey
        );
        const { mediaKey, mimeType } = JSON.parse(keyPayloadJson);
        const signed = await mediaApi.presignDownload(story.objectKey);
        const encBuf = await mediaApi.downloadEncryptedBlob(signed);
        createdUrl = await decryptMediaBlob(encBuf, mediaKey, story.iv, mimeType);
        if (!cancelled) setMediaUrl(createdUrl);

        if (!activeGroup.isOwn) {
          storiesApi.markViewed(story.id).catch(() => {});
        }
      } catch {
        toast.error('Couldn\'t open this status');
      } finally {
        if (!cancelled) setMediaLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeGroup, activeIndex, keyBundle?.identityPrivateKey]);

  const handleUploadStory = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !keyBundle) return;
    e.target.value = '';
    setUploading(true);
    setUploadProgress(5);
    setUploadLabel('Preparing your status...');

    try {
      const prepared = file.type.startsWith('image/') ? await compressImage(file) : file;
      setUploadProgress(15);
      setUploadLabel('Locking privately...');
      const { encryptedBlob, mediaKey, iv, mimeType } = await encryptMediaBlob(prepared);
      const signed = await mediaApi.presignUpload('story', encryptedBlob.size);
      setUploadLabel('Uploading status...');
      const objectKey = await mediaApi.uploadEncryptedBlob(signed, encryptedBlob, (pct) => {
        setUploadProgress(Math.max(18, Math.round(18 + pct * 0.7)));
      });
      setUploadProgress(92);
      setUploadLabel('Sharing with friends...');

      const convs = await conversationsApi.list().catch(() => []);
      const viewerMap = new Map();
      viewerMap.set(user.id, keyBundle.identityPublicKey);

      for (const c of convs) {
        const peer = c.peers?.[0];
        if (!peer) continue;
        try {
          const bundle = await keysApi.getBundle(peer.id);
          viewerMap.set(peer.id, bundle.identityPublicKey);
        } catch {
          // peer has no published E2EE key yet
        }
      }

      const keyPayload = JSON.stringify({ mediaKey, mimeType });
      const wrappedKeys = await Promise.all(
        Array.from(viewerMap.entries()).map(async ([viewerId, pubKey]) => {
          const wrapped = await encryptForRecipient(keyPayload, pubKey);
          return { viewerId, wrappedStoryKey: JSON.stringify(wrapped) };
        })
      );

      await storiesApi.create({
        objectKey,
        mediaType: file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE',
        iv,
        visibility: 'ALL',
        wrappedKeys,
      });

      setUploadProgress(100);
      toast.success('Status posted! Disappears in 24h 💗');
      loadFeed(true);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to upload status');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadLabel('');
    }
  };

  const currentStory = activeGroup?.stories[activeIndex];

  // 5-second auto-advance timer for image statuses (pauses on hold or viewer sheet)
  useEffect(() => {
    if (!activeGroup || !currentStory || mediaLoading || paused || viewersSheet || currentStory.mediaType === 'VIDEO') {
      return;
    }
    const tick = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          if (activeIndex < activeGroup.stories.length - 1) {
            setActiveIndex((i) => i + 1);
          } else {
            setActiveGroup(null);
          }
          return 0;
        }
        return p + 2; // 50 ticks * 100ms = 5s
      });
    }, 100);
    return () => clearInterval(tick);
  }, [activeGroup, currentStory, mediaLoading, paused, viewersSheet, activeIndex]);

  useEffect(() => {
    setProgress(0);
  }, [activeIndex, activeGroup]);

  const openViewers = async (storyId) => {
    setLoadingViewers(true);
    setViewersSheet([]);
    try {
      const views = await storiesApi.getViews(storyId);
      setViewersSheet(views);
    } catch {
      toast.error('Could not load viewers');
      setViewersSheet(null);
    } finally {
      setLoadingViewers(false);
    }
  };

  const handleDeleteStory = async (storyId) => {
    setDeleteId(null);
    try {
      await storiesApi.remove(storyId);
      toast.success('Status deleted');
      setActiveGroup(null);
      loadFeed(true);
    } catch {
      toast.error('Failed to delete status');
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#fff5f8] to-[#ffedf3]">
      {/* Polished Sticky Header */}
      <header className="safe-top shrink-0 border-b border-pink-200/60 bg-white/90 px-4 py-3.5 shadow-[0_4px_20px_-12px_rgba(219,39,119,0.2)] backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl leading-none font-bold text-[#2a1824] sm:text-2xl">
              Status
            </h1>
            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#7a586b]">
              <Lock className="h-3 w-3 text-emerald-600" />
              Disappears after 24 hours
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/snaps"
              className="relative inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-pink-50/70 px-3 py-2 text-xs font-semibold text-pink-600 transition hover:bg-pink-100"
            >
              <Camera className="h-4 w-4" />
              <span className="hidden sm:inline">Daily Snaps</span>
              <span className="sm:hidden">Snaps</span>
              {snapBadge > 0 && (
                <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {snapBadge}
                </span>
              )}
            </Link>

            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleUploadStory}
            />
            <button
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-pink-300/60 transition hover:brightness-105 active:scale-95 disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 pb-28 sm:p-8 md:pb-8">
      <div className="mx-auto w-full max-w-4xl">
        {uploading && (
          <UploadProgressBar
            progress={uploadProgress}
            label={uploadLabel}
            className="mb-5"
          />
        )}

        {loading && <StoriesGridSkeleton />}

        {!loading && feed.length === 0 && (
          <div className="glass rounded-3xl p-12 text-center">
            <p className="text-sm font-semibold text-[#5b3d4e]">No active status updates yet</p>
            <p className="mt-1 text-xs text-[#8e6e80]">
              Share a photo or video — only your friends can see it for 24 hours.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {feed.map((group) => (
            <button
              key={group.author.id}
              onClick={() => {
                setActiveGroup(group);
                setActiveIndex(0);
              }}
              className="glass flex flex-col items-center rounded-3xl p-5 transition hover:-translate-y-0.5 hover:bg-white"
            >
              <div
                className={cn(
                  'mb-3 rounded-full p-[3px]',
                  group.hasUnviewed || group.isOwn ? 'story-ring' : 'bg-pink-200'
                )}
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-pink-50 text-lg font-bold text-pink-700">
                  {getInitials(group.author.displayName || group.author.username)}
                </div>
              </div>
              <span className="truncate text-sm font-semibold text-[#2a1824]">
                {group.isOwn ? 'Your Status' : group.author.displayName || group.author.username}
              </span>
              <span className="mt-0.5 text-[11px] text-[#8e6e80]">
                {group.stories.length} update{group.stories.length > 1 ? 's' : ''}
              </span>
            </button>
          ))}
        </div>
      </div>
      </div>

      {/* Fullscreen Viewer */}
      {activeGroup && currentStory && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-pink-950/85 p-4 backdrop-blur-md">
          <div className="relative flex h-full max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-black shadow-2xl">
            <div className="absolute top-3 right-3 left-3 z-20 flex gap-1.5">
              {activeGroup.stories.map((s, idx) => (
                <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                  <div
                    className="h-full rounded-full bg-pink-300 transition-[width] duration-100 ease-linear"
                    style={{
                      width:
                        idx < activeIndex
                          ? '100%'
                          : idx === activeIndex
                          ? currentStory.mediaType === 'VIDEO'
                            ? '100%'
                            : `${progress}%`
                          : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="absolute top-7 right-3 left-3 z-20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-pink-500 text-xs font-bold text-white">
                  {getInitials(activeGroup.author.displayName || activeGroup.author.username)}
                </div>
                <div>
                  <p className="text-xs font-bold text-white">
                    {activeGroup.isOwn ? 'Your Status' : activeGroup.author.displayName}
                  </p>
                  <p className="text-[10px] text-pink-100">
                    {formatRelativeTime(currentStory.createdAt)} ago
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {activeGroup.isOwn && (
                  <button
                    onClick={() => setDeleteId(currentStory.id)}
                    className="rounded-full bg-black/50 p-2 text-rose-300 hover:bg-rose-500/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={() => setActiveGroup(null)}
                  className="rounded-full bg-black/50 p-2 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className="flex flex-1 items-center justify-center bg-black"
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              onPointerLeave={() => setPaused(false)}
            >
              {mediaLoading && <Loader2 className="h-7 w-7 animate-spin text-pink-400" />}
              {!mediaLoading && mediaUrl && currentStory.mediaType === 'VIDEO' && (
                <video src={mediaUrl} autoPlay controls className="max-h-full w-full object-contain" />
              )}
              {!mediaLoading && mediaUrl && currentStory.mediaType === 'IMAGE' && (
                <img src={mediaUrl} alt="Status" className="max-h-full w-full object-contain" />
              )}
            </div>

            <button
              aria-label="Previous"
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="absolute inset-y-20 left-0 w-1/3"
            />
            <button
              aria-label="Next"
              onClick={() => {
                if (activeIndex < activeGroup.stories.length - 1) {
                  setActiveIndex((i) => i + 1);
                } else {
                  setActiveGroup(null);
                }
              }}
              className="absolute inset-y-20 right-0 w-1/3"
            />

            {activeGroup.isOwn && (
              <button
                onClick={() => openViewers(currentStory.id)}
                className="flex items-center justify-center gap-1.5 bg-pink-950/90 py-3 text-xs font-medium text-pink-100 transition hover:bg-pink-900"
              >
                <Eye className="h-4 w-4 text-pink-300" />
                {currentStory.viewCount ?? 0} views · Tap to see who
              </button>
            )}

            {/* Viewer List Bottom Sheet */}
            {viewersSheet !== null && (
              <div className="absolute inset-x-0 bottom-0 z-30 max-h-[60%] overflow-y-auto rounded-t-3xl bg-white p-5 text-[#2a1824] shadow-2xl">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold">Viewed by</h3>
                  <button
                    onClick={() => setViewersSheet(null)}
                    className="rounded-lg p-1 text-pink-500 hover:bg-pink-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {loadingViewers ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
                  </div>
                ) : viewersSheet.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#8e6e80]">No views yet</p>
                ) : (
                  <div className="space-y-2">
                    {viewersSheet.map((v, i) => (
                      <div key={i} className="flex items-center justify-between rounded-xl bg-pink-50/70 px-3 py-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-200 text-xs font-bold text-pink-800">
                            {getInitials(v.viewer?.displayName || v.viewer?.username)}
                          </div>
                          <div>
                            <p className="text-xs font-semibold">{v.viewer?.displayName || v.viewer?.username}</p>
                            <p className="text-[10px] text-[#8e6e80]">@{v.viewer?.username}</p>
                          </div>
                        </div>
                        <span className="text-[10px] text-[#9b7a8c]">{formatRelativeTime(v.viewedAt)} ago</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteId)}
        title="Delete this status?"
        message="This status will be permanently removed right now."
        confirmLabel="Delete"
        onConfirm={() => handleDeleteStory(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
