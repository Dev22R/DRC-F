import { useEffect, useRef, useState, useCallback } from 'react';
import { X, RefreshCw, Send, RotateCcw, ImagePlus, AlertCircle } from 'lucide-react';

export default function SnapCameraModal({ open, onClose, onCapture, onPickGallery }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('user'); // 'user' | 'environment'
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [caption, setCaption] = useState('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode) => {
      stopCamera();
      setCameraError('');

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera needs a secure connection (HTTPS) or you can pick from gallery.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1080 }, height: { ideal: 1440 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraError('Camera permission denied or unavailable. Please allow camera access or choose a photo.');
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!open || capturedBlob) return;
    startCamera(facingMode);
    return () => stopCamera();
  }, [open, facingMode, capturedBlob, startCamera, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCapturedBlob(null);
      setPreviewUrl(null);
      setCameraError('');
      setCaption('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const maxDim = 1280;
    let targetW = video.videoWidth;
    let targetH = video.videoHeight;
    if (targetW > maxDim || targetH > maxDim) {
      const scale = maxDim / Math.max(targetW, targetH);
      targetW = Math.round(targetW * scale);
      targetH = Math.round(targetH * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror selfie camera naturally
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size === 0) return;
        stopCamera();
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setPreviewUrl(url);
      },
      'image/jpeg',
      0.84
    );
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedBlob(null);
    setPreviewUrl(null);
  };

  const handleSend = async () => {
    if (!capturedBlob || capturedBlob.size === 0) return;
    let finalBlob = capturedBlob;

    // Burn optional caption neatly onto the image before encrypting & sending
    if (caption.trim()) {
      try {
        const img = new Image();
        await new Promise((res, rej) => {
          img.onload = res;
          img.onerror = rej;
          img.src = previewUrl;
        });
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        const barH = Math.max(48, Math.round(c.height * 0.08));
        ctx.fillRect(0, c.height * 0.72, c.width, barH);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(20, Math.round(barH * 0.45))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(caption.trim(), c.width / 2, c.height * 0.72 + barH / 2);
        const captioned = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.84));
        if (captioned && captioned.size > 0) finalBlob = captioned;
      } catch {
        // fallback to uncaptioned photo
      }
    }

    const fileName = `snap-${Date.now()}.jpg`;
    let file;
    try {
      file = new File([finalBlob], fileName, { type: 'image/jpeg' });
    } catch {
      file = finalBlob;
      file.name = fileName;
    }
    onCapture(file);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black sm:p-4">
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-black sm:max-h-[88dvh] sm:max-w-md sm:rounded-3xl sm:border sm:border-white/10">
        {/* Top Bar */}
        <div className="safe-top absolute top-3 right-3 left-3 z-20 flex items-center justify-between">
          <button
            onClick={onClose}
            aria-label="Close camera"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/70"
          >
            <X className="h-5 w-5" />
          </button>

          {!capturedBlob && (
            <button
              onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
              aria-label="Switch camera"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/70"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Viewport */}
        <div className="flex flex-1 items-center justify-center overflow-hidden bg-black">
          {cameraError ? (
            <div className="flex max-w-xs flex-col items-center px-6 text-center text-white">
              <AlertCircle className="mb-3 h-10 w-10 text-pink-400" />
              <p className="text-sm leading-relaxed text-zinc-200">{cameraError}</p>
              <button
                onClick={() => {
                  onClose();
                  onPickGallery();
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-5 py-2.5 text-sm font-bold text-white"
              >
                <ImagePlus className="h-4 w-4" />
                Pick from Gallery
              </button>
            </div>
          ) : previewUrl ? (
            <div className="relative h-full w-full">
              <img src={previewUrl} alt="Snap preview" className="h-full w-full object-cover" />
              <div className="absolute right-0 bottom-28 left-0 px-4">
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={80}
                  placeholder="Add a caption..."
                  className="w-full rounded-full bg-black/55 px-4 py-2 text-center text-sm text-white placeholder-white/70 backdrop-blur-md outline-none focus:bg-black/75"
                />
              </div>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
            />
          )}
        </div>

        {/* Bottom Controls */}
        {!cameraError && (
          <div className="safe-bottom absolute right-0 bottom-0 left-0 z-20 flex items-center justify-center gap-8 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-10 pb-8">
            {capturedBlob ? (
              <>
                <button
                  onClick={handleRetake}
                  className="inline-flex items-center gap-2 rounded-full bg-white/20 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/30"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retake
                </button>
                <button
                  onClick={handleSend}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-pink-500/40 hover:brightness-110"
                >
                  <Send className="h-4 w-4" />
                  Send Snap
                </button>
              </>
            ) : (
              <div className="flex w-full items-center justify-around px-8">
                <button
                  onClick={() => {
                    onClose();
                    onPickGallery();
                  }}
                  aria-label="Gallery"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-md hover:bg-white/30"
                >
                  <ImagePlus className="h-5 w-5" />
                </button>

                <button
                  onClick={takePhoto}
                  aria-label="Capture Snap"
                  className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-pink-500/20 p-1.5 shadow-xl transition active:scale-90"
                >
                  <span className="h-full w-full rounded-full bg-gradient-to-br from-pink-400 to-rose-500" />
                </button>

                <div className="h-12 w-12" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
