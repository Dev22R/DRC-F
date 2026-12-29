import { useState } from 'react';
import { X, Search, ShieldCheck, Loader2, MessageSquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { usersApi, conversationsApi } from '../../api/endpoints.js';
import { getInitials } from '../../utils/cn.js';

export default function NewChatModal({ open, onClose, onCreated }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [startingId, setStartingId] = useState(null);

  if (!open) return null;

  const handleSearch = async (val) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const users = await usersApi.search(val.trim());
      setResults(users);
    } catch {
      toast.error('Search failed');
    } finally {
      setLoading(false);
    }
  };

  const startChat = async (targetUser) => {
    setStartingId(targetUser.id);
    try {
      const conv = await conversationsApi.createDirect(targetUser.id);
      onCreated(conv);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not start chat');
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className="safe-top fixed inset-0 z-50 flex items-start justify-center bg-pink-950/30 p-4 pt-5 backdrop-blur-sm sm:pt-12">
      <div className="glass-strong flex max-h-[82dvh] w-full max-w-md flex-col rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#2a1824]">Start a New Chat</h2>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-pink-500 transition hover:bg-pink-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mb-4">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search username or name..."
            className="w-full rounded-2xl border border-pink-200 bg-white py-2.5 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
          />
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto">
          {loading && (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
            </div>
          )}
          {!loading && query.length >= 2 && results.length === 0 && (
            <p className="py-6 text-center text-xs text-[#8e6e80]">No users found.</p>
          )}
          {results.map((u) => (
            <button
              key={u.id}
              onClick={() => startChat(u)}
              disabled={startingId === u.id}
              className="flex w-full items-center justify-between rounded-2xl border border-pink-100 bg-pink-50/50 px-3 py-2.5 text-left transition hover:bg-pink-100/70"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-xs font-bold text-white">
                  {getInitials(u.displayName || u.username)}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#2a1824]">
                    {u.displayName || u.username}
                    {u.hasE2eeKeys && (
                      <ShieldCheck title="Private chat ready" className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                  </div>
                  <p className="text-xs text-[#7a586b]">@{u.username}</p>
                </div>
              </div>
              {startingId === u.id ? (
                <Loader2 className="h-4 w-4 animate-spin text-pink-500" />
              ) : (
                <MessageSquarePlus className="h-4 w-4 text-pink-500" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
