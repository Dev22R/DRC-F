import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, KeyRound, ChevronLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '../api/endpoints.js';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState('email'); // 'email' | 'reset'
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotRequestOtp(email.trim().toLowerCase());
      setStep('reset');
      toast.success('Reset code sent to your verified email! 💌');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not send reset code');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (code.length !== 6) {
      toast.error('Enter the 6-digit code');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await authApi.forgotResetPassword(email.trim().toLowerCase(), code, newPassword);
      toast.success('Password updated! Please log in now 💗');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#fff5f8] via-[#ffedf3] to-[#fff9fb] px-4 py-10">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-pink-300/35 blur-[100px]" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-strong relative z-10 w-full max-w-md rounded-3xl p-7 sm:p-9"
      >
        <Link
          to="/login"
          className="mb-4 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-pink-600 hover:bg-pink-50"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Back to login
        </Link>

        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-pink-500 shadow-lg shadow-pink-300/60">
            <KeyRound className="h-6 w-6 text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#2a1824]">Reset Password</h1>
          <p className="mt-1 text-sm text-[#7a586b]">
            {step === 'email'
              ? 'Enter the verified email linked to your profile.'
              : `Enter the 6-digit code sent to ${email}`}
          </p>
        </div>

        {step === 'email' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.verified@email.com"
                className="w-full rounded-2xl border border-pink-200 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500 focus:ring-4 focus:ring-pink-200/40"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Reset Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-2xl border border-pink-200 bg-white py-3 text-center font-mono text-2xl font-bold tracking-[0.5em] text-pink-600 placeholder-pink-200 outline-none focus:border-pink-500"
            />

            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (6+ chars)"
                className="w-full rounded-2xl border border-pink-200 bg-white py-3 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save New Password'}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
