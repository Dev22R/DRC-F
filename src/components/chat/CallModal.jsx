import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, X } from 'lucide-react';
import { getSocket } from '../../services/socket.js';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function CallModal({ call, onClose }) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const streamRef = useRef(null);

  const [status, setStatus] = useState(call?.incoming ? 'Incoming call...' : 'Calling...');
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(call?.callType !== 'video');
  const [answered, setAnswered] = useState(false);

  const cleanup = () => {
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      pcRef.current?.close();
      pcRef.current = null;
    } catch {
      // ignore
    }
  };

  const endCall = (notify = true) => {
    if (notify && call?.peerId) {
      getSocket()?.emit('call:end', { toUserId: call.peerId });
    }
    cleanup();
    onClose?.();
  };

  const createPeerConnection = () => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pc.onicecandidate = (e) => {
      if (e.candidate && call?.peerId) {
        getSocket()?.emit('call:ice', { toUserId: call.peerId, candidate: e.candidate });
      }
    };
    pc.ontrack = (e) => {
      if (remoteVideoRef.current && e.streams[0]) {
        remoteVideoRef.current.srcObject = e.streams[0];
      }
      setStatus('Connected');
    };
    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        endCall(false);
      }
    };
    pcRef.current = pc;
    return pc;
  };

  const startLocalMedia = async () => {
    const isVideo = call?.callType === 'video';
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo });
    streamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    return stream;
  };

  useEffect(() => {
    if (!call) return;
    const socket = getSocket();
    if (!socket) return;

    const onAnswer = async ({ answer }) => {
      if (pcRef.current && answer) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        setStatus('Connected');
      }
    };

    const onIce = async ({ candidate }) => {
      if (pcRef.current && candidate) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
    };

    const onEnd = () => {
      cleanup();
      onClose?.();
    };

    socket.on('call:answer', onAnswer);
    socket.on('call:ice', onIce);
    socket.on('call:reject', onEnd);
    socket.on('call:end', onEnd);

    if (!call.incoming) {
      (async () => {
        try {
          const stream = await startLocalMedia();
          const pc = createPeerConnection();
          stream.getTracks().forEach((t) => pc.addTrack(t, stream));
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('call:offer', {
            toUserId: call.peerId,
            conversationId: call.conversationId,
            callType: call.callType,
            offer,
          });
        } catch {
          setStatus('Microphone/Camera permission denied');
        }
      })();
    }

    return () => {
      socket.off('call:answer', onAnswer);
      socket.off('call:ice', onIce);
      socket.off('call:reject', onEnd);
      socket.off('call:end', onEnd);
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.peerId]);

  if (!call) return null;

  const acceptCall = async () => {
    try {
      setAnswered(true);
      setStatus('Connecting...');
      const stream = await startLocalMedia();
      const pc = createPeerConnection();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      getSocket()?.emit('call:answer', { toUserId: call.peerId, answer });
      setStatus('Connected');
    } catch {
      setStatus('Could not start media');
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-between bg-gradient-to-b from-[#2b1021] via-[#1f0c18] to-[#12070e] p-6 text-white">
      <div className="safe-top flex w-full items-center justify-between">
        <div>
          <p className="text-lg font-bold">{call.peerName || 'Private Call'}</p>
          <p className="text-xs text-pink-200/80">{status}</p>
        </div>
        <button
          onClick={() => endCall(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Video Area */}
      <div className="relative my-6 flex w-full max-w-md flex-1 items-center justify-center overflow-hidden rounded-3xl border border-pink-400/20 bg-black/40">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={call.callType === 'video' ? 'h-full w-full object-cover' : 'hidden'}
        />
        {call.callType !== 'video' && (
          <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-3xl font-bold shadow-2xl shadow-pink-500/40">
            {(call.peerName || 'L').slice(0, 2).toUpperCase()}
          </div>
        )}
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted
          className={
            call.callType === 'video'
              ? 'absolute right-3 bottom-3 h-32 w-24 rounded-2xl border border-white/30 object-cover shadow-xl'
              : 'hidden'
          }
        />
      </div>

      {/* Controls */}
      <div className="safe-bottom flex items-center gap-5">
        {call.incoming && !answered ? (
          <>
            <button
              onClick={() => {
                getSocket()?.emit('call:reject', { toUserId: call.peerId });
                endCall(false);
              }}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 shadow-lg"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
            <button
              onClick={acceptCall}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-lg"
            >
              <Phone className="h-6 w-6" />
            </button>
          </>
        ) : (
          <>
            <button
              onClick={toggleMute}
              className={`flex h-14 w-14 items-center justify-center rounded-full ${muted ? 'bg-rose-500/80' : 'bg-white/15'}`}
            >
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            {call.callType === 'video' && (
              <button
                onClick={toggleCam}
                className={`flex h-14 w-14 items-center justify-center rounded-full ${camOff ? 'bg-rose-500/80' : 'bg-white/15'}`}
              >
                {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </button>
            )}
            <button
              onClick={() => endCall(true)}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 shadow-lg"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
