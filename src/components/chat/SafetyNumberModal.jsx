import { X, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { computeSafetyNumber } from '../../crypto/keyManager.js';

export default function SafetyNumberModal({ open, onClose, peer, myPubKey, peerPubKey }) {
  if (!open || !peer) return null;

  const safetyNumber = computeSafetyNumber(myPubKey, peerPubKey);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/35 p-4 backdrop-blur-sm">
      <div className="glass-strong w-full max-w-sm rounded-3xl p-6 text-center">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-sm font-bold">Chat Privacy Code</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1 text-pink-500 hover:bg-pink-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-5 text-xs text-[#7a586b]">
          Match this code or scan the QR with{' '}
          <span className="font-semibold text-[#2a1824]">@{peer.username}</span> to make sure only
          you two can see this chat.
        </p>

        <div className="mx-auto mb-5 inline-flex rounded-2xl border border-pink-100 bg-white p-3.5 shadow-md">
          <QRCodeSVG value={safetyNumber} size={160} level="M" fgColor="#831843" />
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 font-mono text-xs leading-relaxed tracking-widest text-emerald-800">
          {safetyNumber}
        </div>
      </div>
    </div>
  );
}
