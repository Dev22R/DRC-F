import { useState, useRef, useEffect } from 'react';
import {
  LogOut,
  KeyRound,
  ShieldCheck,
  Copy,
  Loader2,
  Heart,
  Mail,
  CheckCircle2,
  Camera,
  Trash2,
  Bell,
  Palette,
  Lock,
  Smartphone,
  Smile,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../store/authStore.js';
import { authApi, mediaApi } from '../api/endpoints.js';
import { encryptKeyBackup, decryptKeyBackup } from '../crypto/keyManager.js';
import { compressImage } from '../crypto/mediaCipher.js';
import { localDb } from '../db/localDb.js';
import ConfirmModal from '../components/ui/ConfirmModal.jsx';
import UploadProgressBar from '../components/ui/UploadProgressBar.jsx';
import UserAvatar, { invalidateAvatarCache } from '../components/ui/UserAvatar.jsx';
import { getAppPin, setAppPin } from '../components/ui/AppLockGate.jsx';
import { APP_THEMES, applyAppTheme, getSavedAppTheme } from '../utils/appThemes.js';
import {
  isPushSupported,
  isPushSubscribed,
  subscribeToPush,
  unsubscribeFromPush,
} from '../utils/pushNotifications.js';

const MOOD_PRESETS = [
  { emoji: '😊', text: 'Happy' },
  { emoji: '🥺', text: 'Missing you' },
  { emoji: '❤️', text: 'In love' },
  { emoji: '💻', text: 'Busy' },
  { emoji: '😴', text: 'Sleepy' },
];

export default function SettingsPage() {
  const { user, keyBundle, setUser, logout } = useAuthStore();
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  // Avatar upload state
  const avatarRef = useRef(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);

  // Email verification state
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [emailStep, setEmailStep] = useState('input');
  const [emailCode, setEmailCode] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);

  // Background push notifications state
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  // Mood Pill, Theme, App Lock, Sessions & Privacy state
  const [moodEmoji, setMoodEmoji] = useState(user?.moodEmoji || '');
  const [moodText, setMoodText] = useState(user?.moodText || '');
  const [moodBusy, setMoodBusy] = useState(false);
  const [appTheme, setAppTheme] = useState(() => getSavedAppTheme());
  const [appPinInput, setAppPinInput] = useState('');
  const [hasAppPin, setHasAppPin] = useState(() => Boolean(getAppPin()));
  const [showSenderNotif, setShowSenderNotif] = useState(user?.notifShowSender ?? true);
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  useEffect(() => {
    isPushSubscribed().then(setPushOn);
    setLoadingSessions(true);
    authApi
      .getSessions()
      .then((list) => setSessions(list || []))
      .catch(() => {})
      .finally(() => setLoadingSessions(false));
  }, []);

  const handleSaveMood = async (emoji, text) => {
    setMoodBusy(true);
    try {
      const mood = await authApi.updateMood(emoji, text);
      setMoodEmoji(mood.moodEmoji || '');
      setMoodText(mood.moodText || '');
      setUser({ ...user, ...mood });
      toast.success(mood.moodEmoji ? `Mood updated: ${mood.moodEmoji} ${mood.moodText || ''}` : 'Mood cleared');
    } catch {
      toast.error('Could not update mood');
    } finally {
      setMoodBusy(false);
    }
  };

  const handleThemeChange = (themeId) => {
    const applied = applyAppTheme(themeId);
    setAppTheme(applied);
    toast.success('App theme updated ✨');
  };

  const handleSaveAppPin = (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(appPinInput)) {
      toast.error('Enter exactly 4 digits');
      return;
    }
    setAppPin(appPinInput);
    setHasAppPin(true);
    setAppPinInput('');
    toast.success('App Lock PIN enabled! 🔒');
  };

  const handleRemoveAppPin = () => {
    setAppPin('');
    setHasAppPin(false);
    toast.success('App Lock removed');
  };

  const handleToggleNotifPrivacy = async () => {
    const next = !showSenderNotif;
    setShowSenderNotif(next);
    try {
      await authApi.updatePreferences({ notifShowSender: next });
      setUser({ ...user, notifShowSender: next });
      toast.success(next ? 'Sender name will show in alerts' : 'Alerts will stay private');
    } catch {
      setShowSenderNotif(!next);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await authApi.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success('Device logged out');
    } catch {
      toast.error('Could not remove device');
    }
  };

  const handleExportLocalBackup = async () => {
    try {
      const msgs = await localDb.messages.toArray();
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), count: msgs.length, messages: msgs }, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `love-space-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${msgs.length} messages`);
    } catch {
      toast.error('Could not export backup');
    }
  };

  const handleTogglePush = async () => {
    setPushBusy(true);
    try {
      if (pushOn) {
        await unsubscribeFromPush();
        setPushOn(false);
        toast.success('Notifications turned off');
      } else {
        await subscribeToPush();
        setPushOn(true);
        toast.success('Notifications enabled! You\'ll get alerts even when closed 💗');
      }
    } catch (err) {
      toast.error(err.message || 'Could not update notifications');
    } finally {
      setPushBusy(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    setAvatarBusy(true);
    setAvatarProgress(10);
    try {
      const compressed = await compressImage(file, 512, 0.85);
      setAvatarProgress(25);
      const signed = await mediaApi.presignUpload('avatar', compressed.size);
      const objectKey = await mediaApi.uploadEncryptedBlob(signed, compressed, (pct) => {
        setAvatarProgress(Math.max(25, Math.round(25 + pct * 0.7)));
      });

      const oldKey = user?.avatarObjectKey;
      const updatedUser = await authApi.updateAvatar({
        avatarObjectKey: objectKey,
        avatarIv: 'plain',
      });
      if (oldKey) invalidateAvatarCache(oldKey);
      setUser(updatedUser);
      setAvatarProgress(100);
      toast.success('Profile photo updated! 💗');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not upload photo');
    } finally {
      setAvatarBusy(false);
      setAvatarProgress(0);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    try {
      const oldKey = user?.avatarObjectKey;
      const updatedUser = await authApi.deleteAvatar();
      if (oldKey) invalidateAvatarCache(oldKey);
      setUser(updatedUser);
      toast.success('Profile photo removed');
    } catch {
      toast.error('Could not remove photo');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSendEmailCode = async (e) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setEmailBusy(true);
    try {
      await authApi.requestEmailOtp(emailInput.trim().toLowerCase());
      setEmailStep('verify');
      toast.success('6-digit code sent to your email! 💌');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Could not send email code');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleVerifyEmailCode = async (e) => {
    e.preventDefault();
    if (emailCode.length !== 6) return;
    setEmailBusy(true);
    try {
      const updatedUser = await authApi.verifyEmailOtp(
        emailInput.trim().toLowerCase(),
        emailCode
      );
      setUser(updatedUser);
      setEmailStep('input');
      setEmailCode('');
      toast.success('Email verified! You can now reset password if ever needed 💗');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Wrong code');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleSaveBackup = async (e) => {
    e.preventDefault();
    if (pin.length < 6) {
      toast.error('Backup PIN must be at least 6 characters');
      return;
    }
    setSaving(true);
    try {
      const encrypted = await encryptKeyBackup(keyBundle, pin);
      await authApi.saveKeyBackup(encrypted);
      setUser({ ...user, hasKeyBackup: true });
      setPin('');
      toast.success('Backup PIN saved! 💗');
    } catch {
      toast.error('Failed to save backup');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (pin.length < 6) {
      toast.error('Enter your Backup PIN first');
      return;
    }
    setRestoring(true);
    try {
      const { encryptedKeyBackup } = await authApi.getKeyBackup();
      if (!encryptedKeyBackup) {
        toast.error('No backup found for this account');
        return;
      }
      const restored = await decryptKeyBackup(encryptedKeyBackup, pin);
      await localDb.keys.put({ ...restored, userId: user.id });
      setPin('');
      toast.success('Chats backup restored! Please refresh once 💗');
    } catch {
      toast.error('Wrong PIN — could not unlock backup');
    } finally {
      setRestoring(false);
    }
  };

  const copyPubKey = () => {
    if (!keyBundle?.identityPublicKey) return;
    navigator.clipboard.writeText(keyBundle.identityPublicKey);
    toast.success('Private code copied');
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#fff5f8] to-[#ffedf3]">
      <header className="safe-top shrink-0 border-b border-pink-200/60 bg-white/90 px-4 py-3.5 shadow-[0_4px_20px_-12px_rgba(219,39,119,0.2)] backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between">
          <div>
            <h1 className="font-display text-xl leading-none font-bold text-[#2a1824] sm:text-2xl">
              Profile
            </h1>
            <p className="mt-1 text-[11px] font-medium text-[#7a586b]">
              Your account &amp; privacy settings
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-3 py-1 text-xs font-semibold text-pink-700">
            <Heart className="h-3 w-3 fill-pink-500 text-pink-500" />
            Love-Space
          </span>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 pb-28 sm:p-8 md:pb-8">
        <div className="mx-auto w-full max-w-2xl space-y-5">
          {/* Profile Hero Card with Avatar Upload (NO logout button in center!) */}
          <div className="glass flex flex-col items-center rounded-3xl p-6 text-center">
            <div className="relative mb-3">
              <UserAvatar
                objectKey={user?.avatarObjectKey}
                name={user?.displayName || user?.username}
                size="xl"
              />
              <input
                ref={avatarRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => avatarRef.current?.click()}
                title="Upload profile photo"
                className="absolute -right-1 -bottom-1 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-lg ring-2 ring-white transition hover:brightness-105 disabled:opacity-60"
              >
                {avatarBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
              </button>
            </div>

            <h2 className="truncate text-lg font-bold text-[#2a1824]">
              {user?.displayName || user?.username}
            </h2>
            <p className="text-sm font-medium text-pink-600">@{user?.username}</p>
            {user?.phone && <p className="mt-0.5 text-xs text-[#8e6e80]">📱 {user.phone}</p>}

            {user?.avatarObjectKey && (
              <button
                type="button"
                disabled={avatarBusy}
                onClick={handleRemoveAvatar}
                className="mt-2.5 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-rose-500 transition hover:bg-rose-50"
              >
                <Trash2 className="h-3 w-3" /> Remove photo
              </button>
            )}

            {avatarBusy && avatarProgress > 0 && (
              <UploadProgressBar
                progress={avatarProgress}
                label="Uploading profile photo..."
                className="mt-4 w-full max-w-xs"
              />
            )}
          </div>

          {/* Background Push Notifications Toggle */}
          {isPushSupported() && (
            <div className="glass flex items-center justify-between gap-3 rounded-3xl p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink-100 text-pink-600">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#2a1824]">Message Notifications</h3>
                  <p className="mt-0.5 text-xs text-[#7a586b]">
                    Get alerts with sender name &amp; unread count even when Love-Space is closed.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleTogglePush}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-50 ${
                  pushOn
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                    : 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-300/60 hover:brightness-105'
                }`}
              >
                {pushBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : pushOn ? 'On' : 'Enable'}
              </button>
            </div>
          )}

          {/* Recovery Email Verification Card */}
          <div className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-pink-500" />
                <h3 className="text-sm font-bold text-[#2a1824]">Recovery Email</h3>
              </div>
              {user?.isEmailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                  Not verified
                </span>
              )}
            </div>
            <p className="text-xs text-[#7a586b]">
              Verify your email so you can easily reset your password if you ever forget it.
            </p>

            {user?.isEmailVerified ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                {user.email}
              </div>
            ) : emailStep === 'input' ? (
              <form onSubmit={handleSendEmailCode} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="your.email@gmail.com"
                  className="flex-1 rounded-2xl border border-pink-200 bg-white px-3.5 py-2.5 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500"
                />
                <button
                  type="submit"
                  disabled={emailBusy}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-pink-300/60 disabled:opacity-50"
                >
                  {emailBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyEmailCode} className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit code"
                    className="flex-1 rounded-2xl border border-pink-200 bg-white px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-widest text-pink-600 outline-none focus:border-pink-500"
                  />
                  <button
                    type="submit"
                    disabled={emailBusy || emailCode.length !== 6}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {emailBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setEmailStep('input')}
                  className="text-[11px] font-medium text-pink-600 hover:underline"
                >
                  ← Change email
                </button>
              </form>
            )}
          </div>

          {/* Privacy Code */}
          <div className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center gap-2 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-sm font-bold text-[#2a1824]">Your Privacy Code</h3>
            </div>
            <p className="text-xs text-[#7a586b]">
              Saved safely on this phone so nobody else can read your chats.
            </p>
            <div className="flex items-center gap-2 rounded-2xl border border-pink-200 bg-[#fff5f8] px-3 py-2.5">
              <code className="flex-1 truncate font-mono text-xs text-pink-700">
                {keyBundle?.identityPublicKey || 'Not generated'}
              </code>
              <button
                onClick={copyPubKey}
                className="rounded-lg p-1.5 text-pink-500 hover:bg-pink-100"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Chat Backup PIN */}
          <form onSubmit={handleSaveBackup} className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-pink-500" />
                <h3 className="text-sm font-bold text-[#2a1824]">Chat Backup PIN</h3>
              </div>
              <span
                className={
                  user?.hasKeyBackup
                    ? 'rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200'
                    : 'rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-medium text-pink-600'
                }
              >
                {user?.hasKeyBackup ? 'Saved' : 'Not set'}
              </span>
            </div>
            <p className="text-xs text-[#7a586b]">
              Set a secret PIN so you can restore your private chats if you switch phones.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter secret PIN (6+ chars)"
                className="min-w-[160px] flex-1 rounded-2xl border border-pink-200 bg-white px-3.5 py-2.5 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={saving || pin.length < 6}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
              </button>
              {user?.hasKeyBackup && (
                <button
                  type="button"
                  onClick={handleRestoreBackup}
                  disabled={restoring || pin.length < 6}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-200 bg-pink-50 px-4 py-2.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100 disabled:opacity-50"
                >
                  {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Restore'}
                </button>
              )}
            </div>
          </form>

          {/* Shared Mood Pill */}
          <div className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smile className="h-5 w-5 text-pink-500" />
                <h3 className="text-sm font-bold text-[#2a1824]">Your Mood</h3>
              </div>
              {moodEmoji && (
                <button
                  type="button"
                  onClick={() => handleSaveMood('', '')}
                  className="text-[11px] font-semibold text-pink-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {MOOD_PRESETS.map((m) => (
                <button
                  key={m.text}
                  type="button"
                  disabled={moodBusy}
                  onClick={() => handleSaveMood(m.emoji, m.text)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    moodText === m.text
                      ? 'bg-pink-500 text-white shadow-sm'
                      : 'border border-pink-200 bg-white text-[#5b3d4e] hover:bg-pink-50'
                  }`}
                >
                  <span>{m.emoji}</span>
                  <span>{m.text}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Global App Themes */}
          <div className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-pink-500" />
              <h3 className="text-sm font-bold text-[#2a1824]">App Theme</h3>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {APP_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleThemeChange(t.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition ${
                    appTheme === t.id
                      ? 'border-pink-500 bg-pink-50 ring-2 ring-pink-200'
                      : 'border-pink-100 bg-white hover:bg-pink-50/50'
                  }`}
                >
                  <span
                    style={{ background: t.swatch }}
                    className="h-7 w-full rounded-xl shadow-inner"
                  />
                  <span className="text-[11px] font-semibold text-[#2a1824]">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* App Lock (4-Digit PIN) & Notification Privacy */}
          <div className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-pink-500" />
                <h3 className="text-sm font-bold text-[#2a1824]">App Lock (4-Digit PIN)</h3>
              </div>
              {hasAppPin && (
                <button
                  type="button"
                  onClick={handleRemoveAppPin}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Turn off
                </button>
              )}
            </div>
            <form onSubmit={handleSaveAppPin} className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={appPinInput}
                onChange={(e) => setAppPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={hasAppPin ? 'Change 4-digit PIN' : 'Set 4-digit PIN'}
                className="flex-1 rounded-2xl border border-pink-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={appPinInput.length !== 4}
                className="rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-4 text-xs font-bold text-white disabled:opacity-50"
              >
                {hasAppPin ? 'Update' : 'Enable'}
              </button>
            </form>
            <div className="flex items-center justify-between border-t border-pink-100 pt-3">
              <div>
                <p className="text-xs font-semibold text-[#2a1824]">Hide Sender Name in Alerts</p>
                <p className="text-[11px] text-[#8e6e80]">Show &quot;New private message&quot; only</p>
              </div>
              <button
                type="button"
                onClick={handleToggleNotifPrivacy}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  !showSenderNotif ? 'bg-pink-500 text-white' : 'bg-pink-100 text-pink-700'
                }`}
              >
                {!showSenderNotif ? 'Hidden' : 'Visible'}
              </button>
            </div>
          </div>

          {/* Active Devices & Export Backup */}
          <div className="glass space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-pink-500" />
                <h3 className="text-sm font-bold text-[#2a1824]">Active Devices</h3>
              </div>
              <button
                type="button"
                onClick={handleExportLocalBackup}
                className="inline-flex items-center gap-1 rounded-xl bg-pink-50 px-2.5 py-1 text-[11px] font-semibold text-pink-700 hover:bg-pink-100"
              >
                <Download className="h-3.5 w-3.5" /> Export Chats
              </button>
            </div>
            {loadingSessions ? (
              <p className="text-xs text-[#8e6e80]">Checking devices...</p>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-[#8e6e80]">Only this session is active.</p>
            ) : (
              <div className="space-y-2">
                {sessions.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-pink-100 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#2a1824]">
                        {s.userAgent?.slice(0, 38) || 'Web Device'}
                      </p>
                      <p className="text-[10px] text-[#8e6e80]">{s.ipAddress || 'Active session'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="shrink-0 rounded-xl bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-100"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Logout Button pinned cleanly at the VERY BOTTOM */}
          <div className="pt-2">
            <button
              onClick={() => setConfirmLogout(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white py-3.5 text-sm font-bold text-rose-600 shadow-sm transition hover:bg-rose-50 active:scale-[0.99]"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmLogout}
        title="Log out of Love-Space?"
        message="You can sign right back in anytime with your mobile number & password."
        confirmLabel="Log out"
        onConfirm={() => {
          setConfirmLogout(false);
          logout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
