import { useEffect, useState } from 'react';
import { X, Sparkles, Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { conversationsApi } from '../../api/endpoints.js';
import { getSocket } from '../../services/socket.js';

const DAILY_PROMPTS = [
  'Aaj sabse achha kya laga?',
  'What made you smile today?',
  'One place you want to visit together next?',
  'Your favorite memory of us?',
  'One song that reminds you of me?',
  'What are you grateful for today?',
  'A small thing I did that you loved?',
];

export default function LoveNoteModal({ open, conversationId, userId, peerName, onClose }) {
  const [notes, setNotes] = useState([]);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayKey = new Date().toISOString().slice(0, 10);
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % DAILY_PROMPTS.length;
  const todayPrompt = DAILY_PROMPTS[dayIndex];

  useEffect(() => {
    if (!open || !conversationId) return;
    setLoading(true);
    conversationsApi
      .getLoveNotes(conversationId)
      .then((list) => setNotes(list || []))
      .catch(() => {})
      .finally(() => setLoading(false));

    const socket = getSocket();
    const handleUpdate = ({ conversationId: cid, note }) => {
      if (cid !== conversationId || !note) return;
      setNotes((prev) => {
        const filtered = prev.filter((n) => n.id !== note.id);
        return [note, ...filtered];
      });
    };
    socket?.on('love-note:updated', handleUpdate);
    return () => socket?.off('love-note:updated', handleUpdate);
  }, [open, conversationId]);

  if (!open) return null;

  const todayNotes = notes.filter((n) => n.dateKey === todayKey);
  const myNote = todayNotes.find((n) => n.authorId === userId);
  const peerNote = todayNotes.find((n) => n.authorId !== userId);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return;
    setSaving(true);
    try {
      const saved = await conversationsApi.saveLoveNote(conversationId, {
        prompt: todayPrompt,
        answer: answer.trim(),
        dateKey: todayKey,
      });
      setNotes((prev) => [saved, ...prev.filter((n) => n.id !== saved.id)]);
      setAnswer('');
      toast.success('Love note saved! 💌');
    } catch {
      toast.error('Could not save note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/35 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-pink-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#2a1824]">
            <Sparkles className="h-5 w-5 text-pink-500" />
            Daily Love Note
          </h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-50 text-pink-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 p-4 text-white shadow-md shadow-pink-300/50">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-100">
            Today&apos;s Question
          </p>
          <p className="mt-1 text-base font-bold">{todayPrompt}</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-pink-100 bg-[#fff5f8] p-3">
              <p className="text-[10px] font-bold uppercase text-pink-500">Your Answer</p>
              <p className="mt-1 text-sm text-[#2a1824]">
                {myNote ? myNote.answer : 'Not answered yet — write something sweet!'}
              </p>
            </div>
            <div className="rounded-2xl border border-pink-100 bg-white p-3">
              <p className="text-[10px] font-bold uppercase text-rose-500">
                {peerName || 'Partner'}&apos;s Answer
              </p>
              <p className="mt-1 text-sm text-[#2a1824]">
                {peerNote ? peerNote.answer : 'Waiting for their answer... 💭'}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="flex gap-2">
          <input
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={myNote ? 'Update your answer...' : 'Write your answer...'}
            className="min-w-0 flex-1 rounded-2xl border border-pink-200 bg-[#fff5f8] px-3.5 py-2.5 text-sm outline-none focus:border-pink-400"
          />
          <button
            type="submit"
            disabled={saving || !answer.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}
