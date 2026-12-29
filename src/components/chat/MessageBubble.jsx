import { useEffect, useState } from 'react';
import { Check, CheckCheck, Lock, Loader2, Image as ImageIcon } from 'lucide-react';
import { mediaApi } from '../../api/endpoints.js';
import { decryptMediaBlob } from '../../crypto/mediaCipher.js';
import { cn, formatTime } from '../../utils/cn.js';

function EncryptedMediaView({ meta }) {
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
      <div className="flex h-44 w-56 items-center justify-center rounded-xl bg-pink-50">
        <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className="flex h-28 w-52 items-center justify-center gap-2 rounded-xl bg-pink-50 text-xs text-pink-700">
        <ImageIcon className="h-4 w-4" />
        Couldn&apos;t load photo
      </div>
    );
  }

  if (meta.mimeType?.startsWith('video/')) {
    return <video src={blobUrl} controls className="max-h-72 w-full rounded-xl object-cover" />;
  }

  return (
    <img src={blobUrl} alt="Encrypted attachment" className="max-h-72 w-full rounded-xl object-cover" />
  );
}

export default function MessageBubble({ message, isMine, decryptedContent }) {
  const isMedia = message.messageType === 'IMAGE' || message.messageType === 'VIDEO';

  let mediaMeta = null;
  if (isMedia && typeof decryptedContent === 'string') {
    try {
      mediaMeta = JSON.parse(decryptedContent);
    } catch {
      mediaMeta = null;
    }
  }

  return (
    <div className={cn('flex w-full', isMine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[82%] rounded-2xl px-3.5 py-2 shadow-sm sm:max-w-[68%]',
          isMine
            ? 'rounded-br-sm bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-pink-200'
            : 'rounded-bl-sm border border-pink-100 bg-white text-[#2a1824]'
        )}
      >
        {isMedia && mediaMeta?.objectKey ? (
          <div className="mb-1 overflow-hidden rounded-xl">
            <EncryptedMediaView meta={mediaMeta} />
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
            isMine ? 'text-pink-100' : 'text-[#9b7a8c]'
          )}
        >
          <span>{formatTime(message.createdAt)}</span>
          {isMine &&
            (message.status === 'READ' ? (
              <CheckCheck className="h-3.5 w-3.5 text-white" />
            ) : message.status === 'DELIVERED' ? (
              <CheckCheck className="h-3.5 w-3.5 opacity-80" />
            ) : (
              <Check className="h-3.5 w-3.5 opacity-80" />
            ))}
        </div>
      </div>
    </div>
  );
}
