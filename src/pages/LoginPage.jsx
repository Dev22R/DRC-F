import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Heart, Mail, ArrowRight, ShieldCheck, Loader2, ChevronLeft } from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { authApi } from '../api/endpoints.js';

const emailSchema = z.string().trim().email('Please enter a valid email address');
export const PENDING_EMAIL_KEY = 'love_space_pending_email';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => sessionStorage.getItem(PENDING_EMAIL_KEY) || '');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    const cleanEmail = parsed.data.toLowerCase();
    setLoading(true);
    try {
      await authApi.requestOtp(cleanEmail);
      sessionStorage.setItem(PENDING_EMAIL_KEY, cleanEmail);
      toast.success('6-digit code sent to your email! 💌');
      navigate('/verify-otp', {
        state: { email: cleanEmail, sentAt: Date.now() },
      });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Failed to send code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#fff5f8] via-[#ffedf3] to-[#fff9fb] px-4 py-10">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-pink-300/35 blur-[100px]" />
      <div className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-rose-200/45 blur-[90px]" />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="glass-strong relative z-10 w-full max-w-md rounded-3xl p-7 sm:p-9"
      >
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/welcome/1')}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-pink-600 transition hover:bg-pink-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Intro
          </button>
          <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-semibold text-pink-700">
            Step 1 of 3
          </span>
        </div>

        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
            <Heart className="h-7 w-7 fill-white text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2a1824]">
            Love-Space
          </h1>
          <p className="mt-1.5 text-sm text-[#7a586b]">
            Enter your email to receive a one-time login code
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Private & safe space
          </div>
        </div>

        <form onSubmit={handleRequestOtp} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-2xl border border-pink-200/90 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-300/60 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Send Login Code
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
