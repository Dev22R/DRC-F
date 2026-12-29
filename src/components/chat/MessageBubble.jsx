import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { mediaApi } from '../../api/endpoints.js';
import { decryptMediaBlob } from '../../crypto/mediaCipher.js';
import { cn, formatTime } from '../../utils/cn.js';

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function EncryptedMediaView({ meta, messageType, isMine, onOpenLightbox }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl = null;
    (async () => {
      try {
        const signed = await mediaApi.presignDownload(meta.objectKey);
        const encBuf = await mediaApi.downloadEncryptedBlob(signed);
        createdUrl = await decryptMediaBlob(encBuf, meta.mediaKey, meta.iv, meta.mimeType);
        if (active) setBlobUrl(createdUrl);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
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
    return (
      <div className="flex w-60 flex-col gap-1.5 py-0.5 sm:w-64">
        <div className="flex items-center gap-1.5 text-[11px] font-medium opacity-90">
          <Music className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{meta.fileName || 'Voice message'}</span>
        </div>
        <audio src={blobUrl} controls className="h-9 w-full" />
      </div>
    );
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
      onClick={() => onOpenLightbox?.({ url: blobUrl, fileName: meta.fileName || 'photo.jpg' })}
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
  decryptedContent,
  onDeleteRequest,
  onOpenLightbox,
}) {
  const isDeleted = Boolean(message.isDeleted);
  const isPending = Boolean(message._optimistic);
  const localPreviewUrl = message._localPreviewUrl || null;
  const isMedia = ['IMAGE', 'VIDEO', 'VOICE', 'FILE'].includes(message.messageType);

  let mediaMeta = null;
  if (!isDeleted && isMedia && typeof decryptedContent === 'string') {
    try {
      mediaMeta = JSON.parse(decryptedContent);
    } catch {
      mediaMeta = null;
    }
  }

  return (
    <div className={cn('group flex w-full items-center gap-1.5', isMine ? 'justify-end' : 'justify-start')}>
      {isMine && !isDeleted && !isPending && onDeleteRequest && (
        <button
          type="button"
          onClick={() => onDeleteRequest(message)}
          title="Delete message"
          className="rounded-full p-1.5 text-pink-300 opacity-0 transition group-hover:opacity-100 hover:bg-pink-100 hover:text-rose-600 focus:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}

      <div
        className={cn(
          'max-w-[82%] rounded-2xl px-3.5 py-2 shadow-sm sm:max-w-[68%]',
          isDeleted
            ? 'border border-pink-200/70 bg-white/60 text-[#9b7a8c]'
            : isMine
            ? 'rounded-br-sm bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-pink-200'
            : 'rounded-bl-sm border border-pink-100 bg-white text-[#2a1824]'
        )}
      >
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
              isMine={isMine}
              onOpenLightbox={onOpenLightbox}
            />
            {mediaMeta.caption && <p className="mt-1.5 text-sm leading-relaxed">{mediaMeta.caption}</p>}
          </div>
        ) : (
          <p className="break-words whitespace-pre-wrap text-sm leading-relaxed">
            {decryptedContent ?? (
              <span className="inline-flex items-center gap-1 text-xs italic opacity-75">
                <Lock className="h-3 w-3" /> Locked message
              </span>
            )}
          </p>
        )}

        <div
          className={cn(
            'mt-1 flex items-center justify-end gap-1 text-[10px]',
            isDeleted ? 'text-[#a58697]' : isMine ? 'text-pink-100' : 'text-[#9b7a8c]'
          )}
        >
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
    </div>
  );
}
