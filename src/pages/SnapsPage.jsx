import { useEffect, useState, useRef } from 'react';
import { Flame, Camera, Clock, Loader2, X, Lock, Send } from 'lucide-react';
import { toast } from 'sonner';
import { snapsApi, mediaApi, conversationsApi, keysApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { compressImage, encryptMediaBlob, decryptMediaBlob } from '../crypto/mediaCipher.js';
import { encryptForRecipient, decryptFromSender } from '../crypto/messageCipher.js';
import SnapCameraModal from '../components/snaps/SnapCameraModal.jsx';
import UploadProgressBar from '../components/ui/UploadProgressBar.jsx';
import { cn, formatRelativeTime, getInitials } from '../utils/cn.js';

export default function SnapsPage() {
  const user = useAuthStore((s) => s.user);
  const keyBundle = useAuthStore((s) => s.keyBundle);
  const {
    snapInbox: inbox,
    streaks,
    conversations: cachedConvs,
    setSnapData,
    isStale,
    clearSnapBadge,
  } = useChatStore();

  const [contacts, setContacts] = useState(() => cachedConvs.map((c) => c.peers?.[0]).filter(Boolean));
  const [selectedReceiver, setSelectedReceiver] = useState(
    () => cachedConvs.map((c) => c.peers?.[0]).filter(Boolean)[0]?.id || ''
  );
  const [timerSec, setTimerSec] = useState(5);
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadLabel, setUploadLabel] = useState('');

  const [viewing, setViewing] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileRef = useRef(null);

  const loadData = async (force = false) => {
    if (!force && !isStale('snapsFetchedAt') && cachedConvs.length > 0) {
      return;
    }
    try {
      const [inboxRes, streakRes, convRes] = await Promise.all([
        snapsApi.inbox(),
        snapsApi.streaks(),
        conversationsApi.list(),
      ]);
      setSnapData(inboxRes, streakRes);
      const peers = convRes.map((c) => c.peers?.[0]).filter(Boolean);
      setContacts(peers);
      if (peers[0] && !selectedReceiver) setSelectedReceiver(peers[0].id);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    clearSnapBadge();
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearSnapBadge]);

  useEffect(() => {
    if (!viewing || viewing.remaining <= 0) return;
    const t = setInterval(() => {
      setViewing((prev) => {
        if (!prev) return null;
        if (prev.remaining <= 1) {
          URL.revokeObjectURL(prev.url);
          snapsApi.wipe(prev.snapId).catch(() => {});
          loadData(true);
          return null;
        }
        return { ...prev, remaining: prev.remaining - 1 };
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewing?.snapId]);

  const sendSnapFile = async (file) => {
    if (!file || !selectedReceiver) return;
    setSending(true);
    setUploadProgress(5);
    setUploadLabel('Preparing snap...');
    try {
      const bundle = await keysApi.getBundle(selectedReceiver);
      const prepared = file.type.startsWith('image/') ? await compressImage(file) : file;
      setUploadProgress(15);
      setUploadLabel('Locking snap...');
      const { encryptedBlob, mediaKey, iv, mimeType } = await encryptMediaBlob(prepared);
      const signed = await mediaApi.presignUpload('snap', encryptedBlob.size);
      setUploadLabel('Sending snap...');
      const objectKey = await mediaApi.uploadEncryptedBlob(signed, encryptedBlob, (pct) => {
        setUploadProgress(Math.max(18, Math.round(18 + pct * 0.74)));
      });
      setUploadProgress(95);
      setUploadLabel('Finishing...');

      const metaPlain = JSON.stringify({ mediaKey, mimeType });
      const encryptedMeta = JSON.stringify(
        await encryptForRecipient(metaPlain, bundle.identityPublicKey)
      );

      const res = await snapsApi.send({
        receiverId: selectedReceiver,
        objectKey,
        iv,
        encryptedMeta,
        viewTimerSec: timerSec,
      });

      setUploadProgress(100);
      toast.success(`Snap sent! 🔥 Streak: ${res.streakCount}`);
      loadData(true);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not send snap');
    } finally {
      setSending(false);
      setUploadProgress(0);
      setUploadLabel('');
    }
  };

  const handleSendSnap = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await sendSnapFile(file);
  };

  const handleOpenSnap = async (snapSummary) => {
    try {
      const opened = await snapsApi.open(snapSummary.id);
      const wrapped = JSON.parse(opened.encryptedMeta);
      const metaJson = await decryptFromSender(
        wrapped.ciphertext,
        wrapped.iv,
        wrapped.senderEphKey,
        keyBundle.identityPrivateKey
      );
      const { mediaKey, mimeType } = JSON.parse(metaJson);
      const encBuf = await mediaApi.downloadEncryptedBlob(opened.download);
      const url = await decryptMediaBlob(encBuf, mediaKey, opened.iv, mimeType);

      setViewing({
        snapId: opened.id,
        url,
        mimeType,
        remaining: opened.viewTimerSec > 0 ? opened.viewTimerSec : 15,
      });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not open snap');
    }
  };

  const closeAndWipe = () => {
    if (!viewing) return;
    URL.revokeObjectURL(viewing.url);
    snapsApi.wipe(viewing.snapId).catch(() => {});
    setViewing(null);
    loadData(true);
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#fff5f8] to-[#ffedf3]">
      {/* Polished Sticky Header */}
      <header className="safe-top shrink-0 border-b border-pink-200/60 bg-white/90 px-4 py-3.5 shadow-[0_4px_20px_-12px_rgba(219,39,119,0.2)] backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
          <div>
            <h1 className="font-display text-xl leading-none font-bold text-[#2a1824] sm:text-2xl">
              Daily Snaps
            </h1>
            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#7a586b]">
              <Lock className="h-3 w-3 text-emerald-600" />
              Vanishes right after viewing
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 pb-28 sm:p-8 md:pb-8">
      <div className="mx-auto w-full max-w-4xl space-y-6">

        <div className="glass rounded-3xl p-5">
          <h2 className="mb-3 text-sm font-bold text-[#2a1824]">Send a Daily Snap</h2>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedReceiver}
              onChange={(e) => setSelectedReceiver(e.target.value)}
              className="flex-1 rounded-2xl border border-pink-200 bg-white px-3 py-2.5 text-sm text-[#2a1824] outline-none focus:border-pink-500"
            >
              {contacts.length === 0 && <option value="">Start a chat first</option>}
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName || c.username} (@{c.username})
                </option>
              ))}
            </select>

            <select
              value={timerSec}
              onChange={(e) => setTimerSec(Number(e.target.value))}
              className="rounded-2xl border border-pink-200 bg-white px-3 py-2.5 text-sm text-[#2a1824] outline-none"
            >
              <option value={3}>3s timer</option>
              <option value={5}>5s timer</option>
              <option value={10}>10s timer</option>
              <option value={0}>View once</option>
            </select>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleSendSnap}
            />
            <button
              disabled={sending || !selectedReceiver}
              onClick={() => setCameraOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              Open Camera
            </button>
          </div>
          {sending && (
            <UploadProgressBar
              progress={uploadProgress}
              label={uploadLabel}
              className="mt-4"
            />
          )}
        </div>

        {streaks.length > 0 && (
          <div>
            <h2 className="mb-3 text-sm font-bold text-[#2a1824]">Active Streaks</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {streaks.map((st) => (
                <div
                  key={st.id}
                  className="glass flex items-center justify-between rounded-2xl px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-pink-100 text-xs font-bold text-pink-700">
                      {getInitials(st.friend.displayName || st.friend.username)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#2a1824]">
                        {st.friend.displayName || st.friend.username}
                      </p>
                      <p className="text-[11px] text-[#8e6e80]">@{st.friend.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {st.streakCount >= 365 ? (
                      <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700">👑 1 Year</span>
                    ) : st.streakCount >= 100 ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">💯 100d</span>
                    ) : st.streakCount >= 30 ? (
                      <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-pink-700">💖 30d</span>
                    ) : st.streakCount >= 7 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">⭐ 7d</span>
                    ) : null}
                    {st.isAtRisk && <Clock className="h-4 w-4 text-amber-500" />}
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-600 ring-1 ring-amber-200">
                      <Flame className="h-4 w-4 fill-amber-500 text-amber-500" />
                      {st.streakCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="mb-3 text-sm font-bold text-[#2a1824]">Inbox</h2>
          {inbox.received.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center text-xs text-[#8e6e80]">
              No unopened snaps right now.
            </div>
          ) : (
            <div className="space-y-2">
              {inbox.received.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleOpenSnap(s)}
                  className="glass flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition hover:bg-pink-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-500">
                      <Send className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#2a1824]">
                        {s.sender.displayName || s.sender.username}
                      </p>
                      <p className="text-xs font-medium text-rose-500">
                        New Snap · Tap to view ({s.viewTimerSec || '1x'}s)
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#9b7a8c]">{formatRelativeTime(s.createdAt)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      </div>

      <SnapCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={sendSnapFile}
        onPickGallery={() => fileRef.current?.click()}
      />

      {viewing && (
        <div
          className="snap-protected fixed inset-0 z-50 flex flex-col items-center justify-center bg-pink-950/95 p-4"
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-black">
            <div className="absolute top-4 right-4 left-4 z-20 flex items-center justify-between">
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-bold text-white',
                  viewing.remaining <= 3 ? 'bg-rose-600' : 'bg-black/60 backdrop-blur'
                )}
              >
                {viewing.remaining}s
              </span>
              <button
                onClick={closeAndWipe}
                className="rounded-full bg-black/60 p-2 text-white backdrop-blur hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden opacity-15">
              <span className="-rotate-24 text-2xl font-bold tracking-widest text-white">
                @{user?.username} · {user?.username}
              </span>
            </div>

            <img
              src={viewing.url}
              alt="Protected Snap"
              draggable={false}
              className="max-h-[88dvh] w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
