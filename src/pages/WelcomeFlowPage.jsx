import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, ShieldCheck, Sparkles, ArrowRight, ChevronLeft } from 'lucide-react';

const SLIDES = [
  {
    step: 1,
    badge: 'Welcome to Love-Space',
    title: 'Your Soft, Private Little World',
    subtitle:
      'A calm, clutter-free space designed for heartfelt conversations with the people who matter most.',
    icon: Heart,
    accent: 'from-pink-400 via-rose-400 to-pink-500',
    glow: 'bg-pink-300/40',
    highlight: 'Made with love · Built for privacy',
  },
  {
    step: 2,
    badge: 'Just for You Two',
    title: 'Locked Strictly Between You Two',
    subtitle:
      'Every message, photo, and video stays completely private on your phone. Nobody else can ever read or see it.',
    icon: ShieldCheck,
    accent: 'from-rose-400 via-pink-500 to-fuchsia-400',
    glow: 'bg-rose-300/40',
    highlight: 'Only you & your friend can see it',
  },
  {
    step: 3,
    badge: 'Moments & Daily Snaps',
    title: 'Share Status & Keep Streaks Alive',
    subtitle:
      'Post 24-hour status updates, send one-time daily snaps, and keep your daily streak going together.',
    icon: Sparkles,
    accent: 'from-pink-500 via-rose-400 to-amber-300',
    glow: 'bg-fuchsia-200/50',
    highlight: 'Memories that vanish on time',
  },
];

export default function WelcomeFlowPage() {
  const { step } = useParams();
  const navigate = useNavigate();

  const currentIdx = Math.min(Math.max((Number(step) || 1) - 1, 0), SLIDES.length - 1);
  const slide = SLIDES[currentIdx];
  const Icon = slide.icon;
  const isLast = currentIdx === SLIDES.length - 1;

  const finishWelcome = () => {
    localStorage.setItem('love_space_welcomed', 'true');
    navigate('/login', { replace: true });
  };

  const handleNext = () => {
    if (isLast) {
      finishWelcome();
    } else {
      navigate(`/welcome/${currentIdx + 2}`);
    }
  };

  const handleBack = () => {
    if (currentIdx > 0) {
      navigate(`/welcome/${currentIdx}`);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#fff5f8] via-[#ffeef4] to-[#fff8fa] px-6 py-6">
      {/* Ambient blush blobs */}
      <div className={`pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full ${slide.glow} blur-[90px] transition-colors duration-500`} />
      <div className="pointer-events-none absolute -right-20 -bottom-24 h-80 w-80 rounded-full bg-pink-200/50 blur-[100px]" />

      {/* Top Bar */}
      <header className="safe-top relative z-10 mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2">
          {currentIdx > 0 ? (
            <button
              onClick={handleBack}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-pink-700 shadow-sm ring-1 ring-pink-200/70 transition hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-500 shadow-md shadow-pink-300/60">
              <Heart className="h-4 w-4 fill-white text-white" />
            </div>
          )}
          <span className="text-base font-bold tracking-tight text-pink-950">Love-Space</span>
        </div>

        <button
          onClick={finishWelcome}
          className="rounded-full px-3 py-1.5 text-xs font-semibold text-pink-600 transition hover:bg-pink-100/70"
        >
          Skip
        </button>
      </header>

      {/* Animated Slide Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.step}
            initial={{ opacity: 0, x: 32, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -32, scale: 0.96 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="flex flex-col items-center"
          >
            {/* Visual Emblem Card */}
            <div className="relative mb-9 flex h-44 w-44 items-center justify-center">
              <div className={`absolute inset-0 rounded-[44px] bg-gradient-to-br ${slide.accent} opacity-20 blur-2xl`} />
              <div className="glass-strong relative flex h-36 w-36 items-center justify-center rounded-[38px] rotate-3">
                <div className={`flex h-20 w-20 -rotate-3 items-center justify-center rounded-3xl bg-gradient-to-br ${slide.accent} shadow-xl shadow-pink-300/60`}>
                  <Icon className="h-10 w-10 text-white" />
                </div>
              </div>
              <span className="absolute -right-1 bottom-2 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-pink-600 shadow-md ring-1 ring-pink-100">
                {currentIdx + 1} / 3
              </span>
            </div>

            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-pink-100/90 px-3.5 py-1 text-xs font-semibold text-pink-700 ring-1 ring-pink-200/80">
              {slide.badge}
            </span>

            <h1 className="font-display text-3xl leading-tight font-bold text-[#2a1824] sm:text-4xl">
              {slide.title}
            </h1>

            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#6b4d5d]">
              {slide.subtitle}
            </p>

            <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3.5 py-1.5 text-[11px] font-medium text-rose-600 ring-1 ring-pink-200/60">
              <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
              {slide.highlight}
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Controls */}
      <footer className="safe-bottom relative z-10 mx-auto w-full max-w-md space-y-5 pb-2">
        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2">
          {SLIDES.map((s, idx) => (
            <button
              key={s.step}
              onClick={() => navigate(`/welcome/${s.step}`)}
              aria-label={`Slide ${s.step}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === currentIdx
                  ? 'w-7 bg-gradient-to-r from-pink-500 to-rose-500'
                  : 'w-2 bg-pink-200 hover:bg-pink-300'
              }`}
            />
          ))}
        </div>

        <button
          onClick={handleNext}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-pink-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-300/60 transition hover:brightness-105 active:scale-[0.98]"
        >
          {isLast ? 'Get Started' : 'Continue'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </footer>
    </div>
  );
}
