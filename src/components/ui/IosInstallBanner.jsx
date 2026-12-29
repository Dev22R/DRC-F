import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Share, PlusSquare, X } from 'lucide-react';

const DISMISS_KEY = 'love_space_ios_banner_dismissed';

function shouldShowIosBanner() {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem(DISMISS_KEY) === 'true') return false;

  const ua = window.navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isStandalone =
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

  return isIos && isSafari && !isStandalone;
}

export default function IosInstallBanner() {
  const [visible, setVisible] = useState(() => shouldShowIosBanner());

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, 'true');
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.3 }}
          className="fixed right-3 bottom-24 left-3 z-50 mx-auto max-w-sm md:hidden"
        >
          <div className="glass-strong relative flex items-center gap-3 rounded-2xl p-3.5 pr-9">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-md shadow-pink-300/60">
              <Heart className="h-5 w-5 fill-white text-white" />
            </div>

            <div className="min-w-0 flex-1 text-xs">
              <p className="font-bold text-[#2a1824]">Install Love-Space</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] leading-snug text-[#7a586b]">
                <span>Tap</span>
                <Share className="inline h-3.5 w-3.5 text-pink-600" />
                <strong className="text-pink-700">Share</strong>
                <span>then</span>
                <PlusSquare className="inline h-3.5 w-3.5 text-pink-600" />
                <strong className="text-pink-700">Add to Home Screen</strong>
              </p>
            </div>

            <button
              onClick={handleDismiss}
              aria-label="Dismiss install hint"
              className="absolute top-2.5 right-2.5 rounded-full p-1 text-pink-400 transition hover:bg-pink-50 hover:text-pink-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
