import { useState, useEffect } from 'react';
import { Lock, Delete, Heart } from 'lucide-react';
import { hapticTap } from '../../utils/haptics.js';

const PIN_KEY = 'love_space_app_pin_v1';

export function getAppPin() {
  try {
    return localStorage.getItem(PIN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAppPin(pin) {
  try {
    if (pin && /^\d{4}$/.test(pin)) {
      localStorage.setItem(PIN_KEY, pin);
    } else {
      localStorage.removeItem(PIN_KEY);
    }
  } catch {
    // ignore
  }
}

export default function AppLockGate({ children }) {
  const [locked, setLocked] = useState(() => Boolean(getAppPin()));
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  // Auto-lock whenever app goes into background
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && getAppPin()) {
        setLocked(true);
        setDigits('');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  if (!locked || !getAppPin()) return children;

  const pushDigit = (d) => {
    hapticTap();
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      if (next === getAppPin()) {
        setLocked(false);
        setDigits('');
      } else {
        setError(true);
        setTimeout(() => setDigits(''), 350);
      }
    }
  };

  const popDigit = () => {
    hapticTap();
    setDigits((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#fff5f8] to-[#ffdfeb] px-6">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
        <Heart className="h-8 w-8 fill-white text-white" />
      </div>
      <div className="mb-1 flex items-center gap-1.5 text-lg font-bold text-[#2a1824]">
        <Lock className="h-4 w-4 text-pink-500" />
        Love-Space Locked
      </div>
      <p className="mb-7 text-xs text-[#7a586b]">
        {error ? 'Wrong PIN, please try again' : 'Enter your 4-digit PIN to unlock'}
      </p>

      {/* PIN Dots */}
      <div className="mb-8 flex items-center gap-4">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 transition-all ${
              error
                ? 'border-rose-500 bg-rose-500'
                : i < digits.length
                ? 'scale-110 border-pink-500 bg-pink-500'
                : 'border-pink-300 bg-white/80'
            }`}
          />
        ))}
      </div>

      {/* Keypad */}
      <div className="grid w-full max-w-[260px] grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => pushDigit(n)}
            className="flex h-16 items-center justify-center rounded-full bg-white/90 text-xl font-bold text-[#2a1824] shadow-sm transition active:scale-95 active:bg-pink-100"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => pushDigit('0')}
          className="flex h-16 items-center justify-center rounded-full bg-white/90 text-xl font-bold text-[#2a1824] shadow-sm transition active:scale-95 active:bg-pink-100"
        >
          0
        </button>
        <button
          type="button"
          onClick={popDigit}
          aria-label="Delete"
          className="flex h-16 items-center justify-center rounded-full bg-pink-100/80 text-pink-700 transition active:scale-95"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
