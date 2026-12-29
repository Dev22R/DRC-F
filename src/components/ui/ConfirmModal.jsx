import { motion, AnimatePresence } from 'framer-motion';

export default function ConfirmModal({
  open,
  title = 'Are you sure?',
  message = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-pink-950/35 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            className="glass-strong w-full max-w-xs rounded-3xl p-6 text-center"
          >
            <h3 className="text-base font-bold text-[#2a1824]">{title}</h3>
            {message && <p className="mt-2 text-xs leading-relaxed text-[#7a586b]">{message}</p>}
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={onCancel}
                className="flex-1 rounded-2xl border border-pink-200 bg-white py-2.5 text-xs font-semibold text-[#5b3d4e] transition hover:bg-pink-50"
              >
                {cancelLabel}
              </button>
              <button
                onClick={onConfirm}
                className={`flex-1 rounded-2xl py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-105 ${
                  danger
                    ? 'bg-gradient-to-r from-rose-500 to-pink-600 shadow-rose-300/60'
                    : 'bg-gradient-to-r from-pink-500 to-rose-500 shadow-pink-300/60'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
