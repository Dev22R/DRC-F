import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Phone, Lock, Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const completeLogin = useAuthStore((s) => s.completeLogin);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      toast.error('Please enter a valid 10-digit mobile number');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPwd) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const data = await authApi.register(phone.trim(), password);
      await completeLogin(data.accessToken, data.user, data.refreshToken);
      toast.success('Account created! Now set up your profile 💗');
      navigate('/setup-profile', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not create account');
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
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
            <Heart className="h-7 w-7 fill-white text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2a1824]">
            Create Account
          </h1>
          <p className="mt-1.5 text-sm text-[#7a586b]">
            Join Love-Space with your mobile number
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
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
                className="w-full rounded-2xl border border-pink-200/90 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">
              Password <span className="font-normal text-[#8e6e80]">(6+ characters)</span>
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full rounded-2xl border border-pink-200/90 bg-white py-3 pr-11 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none transition focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-pink-400 hover:bg-pink-50"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5b3d4e]">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Type password again"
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
                Create Account
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#7a586b]">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-pink-600 hover:text-pink-700">
            Log in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
