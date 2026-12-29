import { motion } from 'framer-motion';
import { Loader2, CheckCircle2 } from 'lucide-react';

/**
 * Reusable light-pink animated upload progress bar.
 * Shows friendly stage label + live 0-100% percentage.
 */
export default function UploadProgressBar({ progress = 0, label = 'Uploading...', className = '' }) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const isDone = pct >= 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className={`glass rounded-2xl px-4 py-3 ${className}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#5b3d4e]">
          {isDone ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-pink-500" />
          )}
          {label}
        </span>
        <span className="font-mono font-bold text-pink-600">{pct}%</span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-pink-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-pink-400 via-rose-500 to-pink-500 shadow-[0_0_12px_rgba(236,72,153,0.45)]"
        />
      </div>
    </motion.div>
  );
}
