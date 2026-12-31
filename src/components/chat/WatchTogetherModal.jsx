import { useState, useEffect } from 'react';
import { X, Play, Pause, Tv } from 'lucide-react';
import { getSocket } from '../../services/socket.js';

function extractYouTubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function WatchTogetherModal({ open, conversationId, onClose }) {
  const [urlInput, setUrlInput] = useState('');
  const [activeUrl, setActiveUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open || !conversationId) return;
    const socket = getSocket();
    if (!socket) return;

    const handleSync = (payload) => {
      if (payload.conversationId !== conversationId) return;
      if (payload.url) {
        setActiveUrl(payload.url);
        setUrlInput(payload.url);
      }
      if (payload.action === 'play') setStatusMsg('Partner pressed Play ▶');
      if (payload.action === 'pause') setStatusMsg('Partner paused ⏸');
    };

    socket.on('media:sync', handleSync);
    return () => socket.off('media:sync', handleSync);
  }, [open, conversationId]);

  if (!open) return null;

  const videoId = extractYouTubeId(activeUrl);

  const shareLink = (e) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setActiveUrl(trimmed);
    setStatusMsg('Shared with your partner!');
    getSocket()?.emit('media:sync', {
      conversationId,
      url: trimmed,
      action: 'load',
      timeSec: 0,
    });
  };

  const sendAction = (action) => {
    setStatusMsg(action === 'play' ? 'Synced Play ▶' : 'Synced Pause ⏸');
    getSocket()?.emit('media:sync', { conversationId, url: activeUrl, action, timeSec: 0 });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/35 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-pink-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#2a1824]">
            <Tv className="h-5 w-5 text-rose-500" />
            Watch Together
          </h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-50 text-pink-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={shareLink} className="flex gap-2">
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste YouTube link..."
            className="min-w-0 flex-1 rounded-2xl border border-pink-200 bg-[#fff5f8] px-3.5 py-2.5 text-sm outline-none focus:border-pink-400"
          />
          <button
            type="submit"
            className="rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-4 text-xs font-bold text-white"
          >
            Load
          </button>
        </form>

        {videoId ? (
          <div className="overflow-hidden rounded-2xl bg-black">
            <iframe
              title="Watch Together Player"
              src={`https://www.youtube.com/embed/${videoId}?rel=0`}
              className="aspect-video w-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-2xl bg-pink-50 text-center text-xs text-[#8e6e80]">
            Paste a YouTube link above to watch together 💗
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-pink-600">{statusMsg}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => sendAction('play')}
              className="inline-flex items-center gap-1 rounded-xl bg-pink-100 px-3 py-1.5 text-xs font-semibold text-pink-700"
            >
              <Play className="h-3.5 w-3.5" /> Sync Play
            </button>
            <button
              type="button"
              onClick={() => sendAction('pause')}
              className="inline-flex items-center gap-1 rounded-xl bg-pink-50 px-3 py-1.5 text-xs font-semibold text-[#6b485b]"
            >
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
