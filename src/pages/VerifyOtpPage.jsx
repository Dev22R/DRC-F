import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import { ShieldCheck, Loader2, RefreshCw, ChevronLeft, KeyRound } from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { authApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';
import { PENDING_EMAIL_KEY } from './LoginPage.jsx';

const otpSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');

export default function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const completeLogin = useAuthStore((s) => s.completeLogin);

  const email = location.state?.email || sessionStorage.getItem(PENDING_EMAIL_KEY) || '';
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(location.state?.sentAt ? 60 : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  if (!email) {
    return <Navigate to="/login" replace />;
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const parsed = otpSchema.safeParse(otp);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);
    try {
      const data = await authApi.verifyOtp(email, parsed.data);
      sessionStorage.removeItem(PENDING_EMAIL_KEY);
      await completeLogin(data.accessToken, data.user, data.refreshToken);
      toast.success(data.isNewUser ? 'Verified! Now set up your profile 💗' : 'Welcome back! 💗');
      navigate(data.user.isProfileComplete ? '/chats' : '/setup-profile', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Wrong code, please try again');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      await authApi.requestOtp(email);
      setCooldown(60);
      toast.success('New code sent! 💌');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not resend code');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#fff5f8] via-[#ffedf3] to-[#fff9fb] px-4 py-10">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-pink-300/35 blur-[100px]" />
      <div className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-rose-200/45 blur-[90px]" />

      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35 }}
        className="glass-strong relative z-10 w-full max-w-md rounded-3xl p-7 sm:p-9"
      >
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-pink-600 transition hover:bg-pink-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Change email
          </button>
          <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-semibold text-pink-700">
            Step 2 of 3
          </span>
        </div>

        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-pink-500 shadow-lg shadow-pink-300/60">
            <KeyRound className="h-7 w-7 text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2a1824]">
            Verify Email Code
          </h1>
          <p className="mt-1.5 text-sm text-[#7a586b]">
            Enter the 6-digit code sent to
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1 text-xs font-semibold text-pink-700">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            {email}
          </div>
        </div>

        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">
              6-Digit Code
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              autoFocus
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-2xl border border-pink-200 bg-white py-3.5 text-center font-mono text-2xl font-bold tracking-[0.5em] text-pink-600 placeholder-pink-200 outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-300/60 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & Continue'}
          </button>

          <div className="flex items-center justify-center pt-1">
            <button
              type="button"
              disabled={cooldown > 0 || resending}
              onClick={handleResend}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-pink-600 transition hover:bg-pink-50 disabled:text-pink-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
