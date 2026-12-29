import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Phone, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Loader2, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const completeLogin = useAuthStore((s) => s.completeLogin);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      toast.error('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!password) {
      toast.error('Please enter your password');
      return;
    }

    setLoading(true);
    try {
      const data = await authApi.login(phone.trim(), password);
      await completeLogin(data.accessToken, data.user, data.refreshToken);
      toast.success('Welcome back to Love-Space! 💗');
      navigate(data.user.isProfileComplete ? '/chats' : '/setup-profile', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Wrong mobile number or password');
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
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3 w-3" /> Private &amp; safe
          </span>
        </div>

        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
            <Heart className="h-7 w-7 fill-white text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2a1824]">
            Welcome Back
          </h1>
          <p className="mt-1.5 text-sm text-[#7a586b]">
            Log in with your mobile number &amp; password
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">
              Mobile Number
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type="tel"
                inputMode="tel"
                required
                autoFocus
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98765 43210"
                autoComplete="tel"
                className="w-full rounded-2xl border border-pink-200/90 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#5b3d4e]">Password</label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-pink-600 transition hover:text-pink-700"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="w-full rounded-2xl border border-pink-200/90 bg-white py-3 pr-11 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label="Toggle password"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-pink-400 hover:bg-pink-50"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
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
                Log In
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#7a586b]">
          New to Love-Space?{' '}
          <Link to="/register" className="font-bold text-pink-600 hover:text-pink-700">
            Create an account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
