import { useEffect, useState, useRef } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Lock,
  Loader2,
  Image as ImageIcon,
  FileText,
  Download,
  Music,
  Trash2,
  Ban,
  Reply,
  Star,
  Pin,
  Pencil,
  ExternalLink,
} from 'lucide-react';
import { mediaApi } from '../../api/endpoints.js';
import { decryptMediaBlob } from '../../crypto/mediaCipher.js';
import { getCachedMediaUrl, setCachedMediaUrl } from '../../utils/mediaCache.js';
import { hapticHold, hapticTap } from '../../utils/haptics.js';
import { cn, formatTime } from '../../utils/cn.js';

const URL_REGEX = /(https?:\/\/[^\s]+)/i;
const WAVE_BARS = [35, 65, 90, 50, 80, 40, 95, 60, 45, 75, 55, 85, 42, 70, 50];

const QUICK_EMOJIS = ['❤️', '😂', '😍', '🔥', '😢', '👍'];

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function VoicePlayer({ blobUrl, fileName }) {
  const audioRef = useRef(null);
  const [speed, setSpeed] = useState(1);

  const cycleSpeed = () => {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return (
    <div className="flex w-60 flex-col gap-1.5 py-0.5 sm:w-64">
      <div className="flex items-center justify-between gap-2 text-[11px] font-medium opacity-90">
        <div className="flex min-w-0 items-center gap-1.5">
          <Music className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{fileName || 'Voice message'}</span>
        </div>
        <button
          type="button"
          onClick={cycleSpeed}
          className="shrink-0 rounded-full bg-black/15 px-2 py-0.5 text-[10px] font-bold"
        >
          {speed}x
        </button>
      </div>
      <div className="flex h-4 items-end gap-0.5 opacity-60">
        {WAVE_BARS.map((h, i) => (
          <span
            key={i}
            style={{ height: `${h}%` }}
            className="w-1 flex-1 rounded-full bg-current"
          />
        ))}
      </div>
      <audio ref={audioRef} src={blobUrl} controls className="h-8 w-full" />
    </div>
  );
}

function EncryptedMediaView({ meta, messageType, messageId, isMine, onOpenLightbox }) {
  const [blobUrl, setBlobUrl] = useState(() => getCachedMediaUrl(meta.objectKey));
  const [loading, setLoading] = useState(() => !getCachedMediaUrl(meta.objectKey));
  const [error, setError] = useState(false);

  useEffect(() => {
    const cached = getCachedMediaUrl(meta.objectKey);
    if (cached) {
      setBlobUrl(cached);
      setLoading(false);
      return;
    }

    let active = true;
    (async () => {
      try {
        const signed = await mediaApi.presignDownload(meta.objectKey);
        const encBuf = await mediaApi.downloadEncryptedBlob(signed);
        const createdUrl = await decryptMediaBlob(encBuf, meta.mediaKey, meta.iv, meta.mimeType);
        setCachedMediaUrl(meta.objectKey, createdUrl);
        if (active) setBlobUrl(createdUrl);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [meta.objectKey, meta.mediaKey, meta.iv, meta.mimeType]);

  if (loading) {
    return (
      <div className={cn('flex h-20 w-52 items-center justify-center rounded-xl', isMine ? 'bg-white/15' : 'bg-pink-50')}>
        <Loader2 className={cn('h-5 w-5 animate-spin', isMine ? 'text-white' : 'text-pink-500')} />
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className={cn('flex h-20 w-52 items-center justify-center gap-2 rounded-xl text-xs', isMine ? 'bg-white/15 text-pink-100' : 'bg-pink-50 text-pink-700')}>
        <ImageIcon className="h-4 w-4" />
        Couldn&apos;t load file
      </div>
    );
  }

  if (messageType === 'VOICE' || meta.mimeType?.startsWith('audio/')) {
    return <VoicePlayer blobUrl={blobUrl} fileName={meta.fileName} />;
  }

  if (messageType === 'FILE' || meta.mimeType === 'application/pdf' || meta.mimeType?.startsWith('application/')) {
    return (
      <a
        href={blobUrl}
        download={meta.fileName || 'document.pdf'}
        target="_blank"
        rel="noreferrer"
        className={cn(
          'flex w-60 items-center gap-3 rounded-xl px-3 py-2.5 transition sm:w-64',
          isMine
            ? 'bg-white/15 text-white hover:bg-white/25'
            : 'border border-pink-100 bg-pink-50/70 text-[#2a1824] hover:bg-pink-100/70'
        )}
      >
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', isMine ? 'bg-white/20' : 'bg-rose-100 text-rose-500')}>
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{meta.fileName || 'Document.pdf'}</p>
          <p className={cn('text-[10px]', isMine ? 'text-pink-100' : 'text-[#8e6e80]')}>
            {formatBytes(meta.fileSize) || 'Tap to open'}
          </p>
        </div>
        <Download className="h-4 w-4 shrink-0 opacity-85" />
      </a>
    );
  }

  if (meta.mimeType?.startsWith('video/')) {
    return <video src={blobUrl} controls className="max-h-72 w-full rounded-xl object-cover" />;
  }

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox?.(messageId)}
      className="block w-full overflow-hidden rounded-xl focus:outline-none"
    >
      <img
        src={blobUrl}
        alt="Attachment"
        className="max-h-72 w-full rounded-xl object-cover transition hover:opacity-95"
      />
    </button>
  );
}

export default function MessageBubble({
  message,
  isMine,
  currentUserId,
  decryptedContent,
  replyPreviewText,
  onDeleteRequest,
  onReplyRequest,
  onEditRequest,
  onStarToggle,
  onPinToggle,
  onOpenLightbox,
  onReact,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [customEmoji, setCustomEmoji] = useState('');
  const holdTimerRef = useRef(null);

  const isDeleted = Boolean(message.isDeleted);
  const isPending = Boolean(message._optimistic);
  const localPreviewUrl = message._localPreviewUrl || null;
  const isMedia = ['IMAGE', 'VIDEO', 'VOICE', 'FILE'].includes(message.messageType);
  const canOpenMenu = !isDeleted && !isPending;

  let mediaMeta = null;
  if (!isDeleted && isMedia && typeof decryptedContent === 'string') {
    try {
      mediaMeta = JSON.parse(decryptedContent);
    } catch {
      mediaMeta = null;
    }
  }

  // Group reactions by emoji (supports ANY Unicode emoji from user keyboard!)
  const groupedReactions = [];
  if (Array.isArray(message.reactions) && message.reactions.length > 0) {
    const map = new Map();
    for (const r of message.reactions) {
      if (!map.has(r.emoji)) map.set(r.emoji, { emoji: r.emoji, count: 0, mine: false });
      const entry = map.get(r.emoji);
      entry.count += 1;
      if (r.userId === currentUserId) entry.mine = true;
    }
    groupedReactions.push(...map.values());
  }

  const pickEmoji = (emoji) => {
    hapticTap();
    setMenuOpen(false);
    setCustomEmoji('');
    onReact?.(message.id, emoji);
  };

  const handleCustomInput = (val) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setCustomEmoji('');
      return;
    }
    const segmenter =
      typeof Intl !== 'undefined' && Intl.Segmenter
        ? Array.from(new Intl.Segmenter().segment(trimmed), (s) => s.segment)
        : [...trimmed];
    const picked = segmenter[segmenter.length - 1];
    if (picked) pickEmoji(picked);
  };

  // Click-and-hold (450ms long press) for mobile & desktop
  const startHold = () => {
    if (!canOpenMenu) return;
    clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      hapticHold();
      setMenuOpen(true);
    }, 450);
  };

  const cancelHold = () => {
    clearTimeout(holdTimerRef.current);
  };

  const handleContextMenu = (e) => {
    if (!canOpenMenu) return;
    e.preventDefault();
    setMenuOpen(true);
  };

  useEffect(() => () => clearTimeout(holdTimerRef.current), []);

  const canEdit =
    isMine &&
    !isDeleted &&
    message.messageType === 'TEXT' &&
    Date.now() - new Date(message.createdAt).getTime() < 5 * 60 * 1000;

  const matchedUrl =
    !isDeleted && !isMedia && typeof decryptedContent === 'string'
      ? decryptedContent.match(URL_REGEX)?.[0]
      : null;

  return (
    <div className={cn('relative flex w-full flex-col', isMine ? 'items-end' : 'items-start')}>
      {/* Clean bubble — NO permanent trash/smile buttons cluttering the screen! */}
      <div
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onPointerLeave={cancelHold}
        onContextMenu={handleContextMenu}
        onDoubleClick={() => canOpenMenu && pickEmoji('❤️')}
        className={cn(
          'max-w-[82%] rounded-2xl px-3.5 py-2 shadow-sm transition-transform select-none sm:max-w-[68%]',
          canOpenMenu && 'active:scale-[0.98]',
          isDeleted
            ? 'border border-pink-200/70 bg-white/60 text-[#9b7a8c]'
            : isMine
            ? 'rounded-br-sm bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-pink-200'
            : 'rounded-bl-sm border border-pink-100 bg-white text-[#2a1824]'
        )}
      >
        {!isDeleted && replyPreviewText && (
          <div
            className={cn(
              'mb-1.5 rounded-xl border-l-2 px-2.5 py-1 text-[11px] opacity-90',
              isMine ? 'border-white/70 bg-white/15' : 'border-pink-400 bg-pink-50 text-[#5b3d4e]'
            )}
          >
            <p className="line-clamp-1">{replyPreviewText}</p>
          </div>
        )}
        {isDeleted ? (
          <p className="inline-flex items-center gap-1.5 text-xs italic">
            <Ban className="h-3.5 w-3.5" />
            This message was deleted
          </p>
        ) : isPending && localPreviewUrl ? (
          <div className="relative mb-1 overflow-hidden rounded-xl">
            {message.messageType === 'VIDEO' ? (
              <video src={localPreviewUrl} className="max-h-72 w-full rounded-xl object-cover opacity-80" />
            ) : message.messageType === 'VOICE' ? (
              <div className="flex w-56 items-center gap-2 py-1 text-xs opacity-90">
                <Music className="h-4 w-4 shrink-0" />
                <span className="truncate">{mediaMeta?.fileName || 'Sending voice note...'}</span>
              </div>
            ) : message.messageType === 'FILE' ? (
              <div className="flex w-56 items-center gap-2.5 rounded-xl bg-white/15 px-3 py-2 text-xs">
                <FileText className="h-4 w-4 shrink-0" />
                <span className="truncate">{mediaMeta?.fileName || 'Sending file...'}</span>
              </div>
            ) : (
              <img src={localPreviewUrl} alt="Sending..." className="max-h-72 w-full rounded-xl object-cover opacity-80" />
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/20">
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            </div>
          </div>
        ) : isMedia && mediaMeta?.objectKey ? (
          <div className="mb-1 overflow-hidden rounded-xl">
            <EncryptedMediaView
              meta={mediaMeta}
              messageType={message.messageType}
              messageId={message.id}
              isMine={isMine}
              onOpenLightbox={onOpenLightbox}
            />
            {mediaMeta.caption && <p className="mt-1.5 text-sm leading-relaxed">{mediaMeta.caption}</p>}
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="break-words whitespace-pre-wrap text-sm leading-relaxed">
              {decryptedContent ?? (
                <span className="inline-flex items-center gap-1 text-xs italic opacity-75">
                  <Lock className="h-3 w-3" /> Locked message
                </span>
              )}
            </p>
            {matchedUrl && (
              <a
                href={matchedUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  'flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition',
                  isMine ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-pink-50 text-pink-700 hover:bg-pink-100'
                )}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{matchedUrl.replace(/^https?:\/\//, '')}</span>
              </a>
            )}
          </div>
        )}

        <div
          className={cn(
            'mt-1 flex items-center justify-end gap-1 text-[10px]',
            isDeleted ? 'text-[#a58697]' : isMine ? 'text-pink-100' : 'text-[#9b7a8c]'
          )}
        >
          {message.isStarred && !isDeleted && (
            <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
          )}
          {message.editedAt && !isDeleted && <span className="italic opacity-80">edited</span>}
          <span>{formatTime(message.createdAt)}</span>
          {isMine && !isDeleted && (
            isPending ? (
              <Clock className="h-3 w-3 opacity-80" />
            ) : message.status === 'READ' ? (
              <CheckCheck className="h-3.5 w-3.5 text-white" />
            ) : (
              <Check className="h-3.5 w-3.5 opacity-85" />
            )
          )}
        </div>
      </div>

      {/* Grouped Reaction Pills (tap to toggle instantly) */}
      {groupedReactions.length > 0 && (
        <div className={cn('mt-1 flex flex-wrap gap-1', isMine ? 'justify-end pr-1' : 'justify-start pl-1')}>
          {groupedReactions.map((r) => (
            <button
              key={r.emoji}
              type="button"
              onClick={() => onReact?.(message.id, r.emoji)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs shadow-xs transition hover:scale-105',
                r.mine
                  ? 'border border-pink-300 bg-pink-100 text-pink-800'
                  : 'border border-pink-100 bg-white text-[#2a1824]'
              )}
            >
              <span>{r.emoji}</span>
              {r.count > 1 && <span className="text-[10px] font-bold">{r.count}</span>}
            </button>
          ))}
        </div>
      )}

      {/* Long-Press / Right-Click Action Menu (Reactions + Delete) */}
      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-50 bg-pink-950/15 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <div
            className={cn(
              'fixed top-1/2 left-1/2 z-[60] w-[290px] -translate-x-1/2 -translate-y-1/2 space-y-2.5 rounded-3xl border border-pink-200 bg-white p-3.5 shadow-2xl'
            )}
          >
            {/* Quick Emoji Row + Any Keyboard Emoji Input */}
            <div className="flex items-center justify-between gap-1">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => pickEmoji(em)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xl transition hover:scale-125 hover:bg-pink-50"
                >
                  {em}
                </button>
              ))}
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => handleCustomInput(e.target.value)}
                placeholder="+"
                title="Pick any emoji from your keyboard"
                className="h-9 w-9 rounded-full border border-pink-200 bg-pink-50 text-center text-sm font-bold text-pink-600 outline-none focus:border-pink-500"
              />
            </div>

            {/* Action Buttons Grid */}
            <div className="grid grid-cols-2 gap-2">
              {onReplyRequest && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onReplyRequest(message);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-pink-50 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-100"
                >
                  <Reply className="h-3.5 w-3.5" /> Reply
                </button>
              )}
              {onStarToggle && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onStarToggle(message);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-amber-50 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                >
                  <Star className={cn('h-3.5 w-3.5', message.isStarred && 'fill-amber-500')} />
                  {message.isStarred ? 'Unstar' : 'Memory'}
                </button>
              )}
              {onPinToggle && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onPinToggle(message);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-purple-50 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                >
                  <Pin className="h-3.5 w-3.5" /> Pin
                </button>
              )}
              {canEdit && onEditRequest && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEditRequest(message);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-sky-50 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </div>

            {/* Delete option (only on own messages) */}
            {isMine && onDeleteRequest && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDeleteRequest(message);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-50 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                Delete Message
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
