import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { User, AtSign, KeyRound, Loader2, Heart, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';
import { encryptKeyBackup } from '../crypto/keyManager.js';

export default function OnboardingPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const keyBundle = useAuthStore((s) => s.keyBundle);
  const setUser = useAuthStore((s) => s.setUser);

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (pin && pin.length < 6) {
      toast.error('Backup PIN must be at least 6 characters (or leave blank)');
      return;
    }

    setLoading(true);
    try {
      const updated = await authApi.updateProfile({
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
      });

      if (pin.length >= 6 && keyBundle) {
        const encryptedBackup = await encryptKeyBackup(keyBundle, pin);
        await authApi.saveKeyBackup(encryptedBackup);
        updated.hasKeyBackup = true;
      }

      setUser(updated);
      toast.success('Profile ready! Welcome to Love-Space 💗');
      navigate('/chats', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-gradient-to-b from-[#fff5f8] via-[#ffeef4] to-[#fff9fb] px-4 py-10">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-pink-300/35 blur-[100px]" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="glass-strong relative z-10 w-full max-w-md rounded-3xl p-7 sm:p-8"
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Email verified
          </span>
          <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-semibold text-pink-700">
            Step 3 of 3
          </span>
        </div>

        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
            <Heart className="h-6 w-6 fill-white text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#2a1824]">Set Up Your Profile</h1>
          <p className="mt-1 text-sm text-[#7a586b]">
            Add your name, username & an optional secret backup PIN.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">Display Name</label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                required
                autoFocus
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Riya"
                className="w-full rounded-2xl border border-pink-200 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">Username</label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                required
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                }
                placeholder="riya_love"
                minLength={3}
                maxLength={24}
                className="w-full rounded-2xl border border-pink-200 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">
              Backup PIN <span className="font-normal text-[#8e6e80]">(optional, 6+ chars)</span>
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Helps restore chats on a new phone"
                className="w-full rounded-2xl border border-pink-200 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#8e6e80]">
              Only you know this PIN — we keep your backup completely locked.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || username.length < 3 || !displayName.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save & Enter Love-Space'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
