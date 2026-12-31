import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Search,
  MessageSquarePlus,
  Lock,
  Send,
  Paperclip,
  Camera,
  Mic,
  Square,
  Trash2,
  X,
  Download,
  Palette,
  Check,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Heart,
  Phone,
  Video,
  Sparkles,
  Tv,
  MapPin,
  Timer,
  Star,
  Pin,
  Archive,
  CalendarHeart,
} from 'lucide-react';
import { toast } from 'sonner';
import { conversationsApi, keysApi, mediaApi } from '../api/endpoints.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { getSocket } from '../services/socket.js';
import { encryptForRecipient, decryptFromSender } from '../crypto/messageCipher.js';
import { compressImage, encryptMediaBlob } from '../crypto/mediaCipher.js';
import { localDb } from '../db/localDb.js';
import { enqueueOutbox, readOutbox, removeOutboxItem } from '../utils/offlineOutbox.js';
import { hapticTap } from '../utils/haptics.js';
import MessageBubble from '../components/chat/MessageBubble.jsx';
import NewChatModal from '../components/chat/NewChatModal.jsx';
import SafetyNumberModal from '../components/chat/SafetyNumberModal.jsx';
import SnapCameraModal from '../components/snaps/SnapCameraModal.jsx';
import ChatLightbox from '../components/chat/ChatLightbox.jsx';
import CallModal from '../components/chat/CallModal.jsx';
import WatchTogetherModal from '../components/chat/WatchTogetherModal.jsx';
import LoveNoteModal from '../components/chat/LoveNoteModal.jsx';
import UploadProgressBar from '../components/ui/UploadProgressBar.jsx';
import ConfirmModal from '../components/ui/ConfirmModal.jsx';
import { ChatListSkeleton } from '../components/ui/Skeletons.jsx';
import { CHAT_THEMES, getChatTheme } from '../utils/chatThemes.js';
import { cn, formatRelativeTime, formatDateLabel, formatDuration, getInitials } from '../utils/cn.js';

export default function ChatsPage() {
  const navigate = useNavigate();
  const { conversationId: routeConversationId } = useParams();
  const user = useAuthStore((s) => s.user);
  const keyBundle = useAuthStore((s) => s.keyBundle);
  const {
    conversations,
    setConversations,
    upsertConversation,
    messagesByConv,
    setConversationMessages,
    appendMessage,
    replaceTempMessage,
    removeMessageLocal,
    updateMessageStatusLocal,
    markMessageDeletedLocal,
    updateMessageReactionsLocal,
    updateConversationThemeLocal,
    updateConversationMetaLocal,
    updateMessageEditedLocal,
    isStale,
    setActiveConversation,
    clearUnreadCount,
    onlineMap,
    typingMap,
    decryptedCache,
    cacheDecrypted,
  } = useChatStore();

  const activeConversationId = routeConversationId || null;

  // Keep store in sync with URL param
  useEffect(() => {
    setActiveConversation(activeConversationId);
  }, [activeConversationId, setActiveConversation]);

  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(() => conversations.length === 0);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadLabel, setUploadLabel] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [replyToMsg, setReplyToMsg] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [showWatch, setShowWatch] = useState(false);
  const [showLoveNote, setShowLoveNote] = useState(false);
  const [activeCall, setActiveCall] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [peerPubKey, setPeerPubKey] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [lightboxMsgId, setLightboxMsgId] = useState(null);

  // Live voice note recorder
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const cancelRecordRef = useRef(false);

  const fileRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);
  const justOpenedRef = useRef(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  // Track mobile software keyboard (especially iOS Safari) so input stays cleanly above keyboard
  useEffect(() => {
    if (!activeConversationId || typeof window === 'undefined' || !window.visualViewport) {
      return;
    }
    const vv = window.visualViewport;
    const handleResize = () => {
      const diff = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(diff > 60 ? diff : 0);
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    vv.addEventListener('resize', handleResize);
    vv.addEventListener('scroll', handleResize);
    return () => {
      vv.removeEventListener('resize', handleResize);
      vv.removeEventListener('scroll', handleResize);
      setKeyboardOffset(0);
    };
  }, [activeConversationId]);

  const messages = activeConversationId ? messagesByConv[activeConversationId] || [] : [];
  const activeConv = conversations.find((c) => c.id === activeConversationId) || null;
  const activePeer = activeConv?.peers?.[0] || null;
  const activeTheme = getChatTheme(activeConv?.themeKey);
  const isActiveTyping = Boolean(typingMap[activeConversationId]);

  const loadConversations = useCallback(
    async (force = false) => {
      if (!force && !isStale('conversationsFetchedAt') && conversations.length > 0) {
        setLoadingList(false);
        return;
      }
      try {
        const list = await conversationsApi.list();
        setConversations(list);
      } catch {
        // ignore initial error
      } finally {
        setLoadingList(false);
      }
    },
    [setConversations, isStale, conversations.length]
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const myPrivKey = keyBundle?.identityPrivateKey;
  const decryptOne = useCallback(
    async (msg) => {
      if (decryptedCache[msg.id]) return decryptedCache[msg.id];
      const cached = await localDb.messages.get(msg.id);
      if (cached?.plaintext) {
        cacheDecrypted(msg.id, cached.plaintext);
        return cached.plaintext;
      }
      if (msg.senderId === user?.id) return null;
      if (msg.senderEphKey && myPrivKey) {
        try {
          const plain = await decryptFromSender(
            msg.ciphertext,
            msg.iv,
            msg.senderEphKey,
            myPrivKey
          );
          await localDb.messages.put({
            id: msg.id,
            conversationId: msg.conversationId,
            plaintext: plain,
            createdAt: msg.createdAt,
          });
          cacheDecrypted(msg.id, plain);
          return plain;
        } catch {
          return null;
        }
      }
      return null;
    },
    [decryptedCache, cacheDecrypted, user?.id, myPrivKey]
  );

  useEffect(() => {
    if (!activeConversationId) return;
    justOpenedRef.current = true;
    clearUnreadCount(activeConversationId);
    const socket = getSocket();
    const joinRoom = () => socket?.emit('conversation:join', { conversationId: activeConversationId });
    joinRoom();
    socket?.on('connect', joinRoom);

    let cancelled = false;
    const hasCached = Boolean(messagesByConv[activeConversationId]?.length);
    const stale = isStale('messagesFetchedAt', activeConversationId);

    (async () => {
      // Always mark read on backend even when messages are served from cache
      conversationsApi.markRead(activeConversationId).catch(() => {});
      if (!hasCached) setLoadingMsgs(true);
      if (hasCached && !stale) {
        setLoadingMsgs(false);
        return;
      }
      try {
        const res = await conversationsApi.getMessages(activeConversationId, { limit: 60 });
        const chronological = [...res.messages].reverse();
        if (!cancelled) setConversationMessages(activeConversationId, chronological);
        for (const m of chronological) {
          decryptOne(m);
        }
      } catch {
        if (!hasCached) toast.error('Failed to load messages');
      } finally {
        if (!cancelled) setLoadingMsgs(false);
      }
    })();

    return () => {
      cancelled = true;
      socket?.off('connect', joinRoom);
      socket?.emit('conversation:leave', { conversationId: activeConversationId });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversationId, decryptOne, clearUnreadCount]);

  useEffect(() => {
    if (!activePeer?.id) return;
    let active = true;
    keysApi
      .getBundle(activePeer.id)
      .then((bundle) => {
        if (active) setPeerPubKey(bundle.identityPublicKey);
        localDb.peerKeys.put({
          userId: activePeer.id,
          identityPublicKey: bundle.identityPublicKey,
        });
      })
      .catch(async () => {
        const cached = await localDb.peerKeys.get(activePeer.id);
        if (active && cached) setPeerPubKey(cached.identityPublicKey);
      });
    return () => {
      active = false;
    };
  }, [activePeer?.id]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNew = async (msg) => {
      appendMessage(msg.conversationId, msg);
      if (msg.conversationId === activeConversationId) {
        clearUnreadCount(activeConversationId);
        await decryptOne(msg);
        if (msg.senderId !== user?.id) {
          socket.emit('message:ack', { messageId: msg.id, status: 'READ' });
          conversationsApi.markRead(activeConversationId).catch(() => {});
        }
      } else if (msg.senderId !== user?.id) {
        socket.emit('message:ack', { messageId: msg.id, status: 'DELIVERED' });
      }
      loadConversations(true);
    };

    const handleStatus = ({ messageId, conversationId, status }) => {
      updateMessageStatusLocal(conversationId || activeConversationId, messageId, status);
    };

    const handleDeleted = ({ messageId, conversationId }) => {
      markMessageDeletedLocal(conversationId || activeConversationId, messageId);
    };

    const handleReaction = ({ messageId, conversationId, reactions }) => {
      updateMessageReactionsLocal(conversationId || activeConversationId, messageId, reactions);
    };

    const handleTheme = ({ conversationId, themeKey, changedBy }) => {
      updateConversationThemeLocal(conversationId, themeKey);
      if (conversationId === activeConversationId && changedBy !== user?.id) {
        toast.success(`Theme changed to ${getChatTheme(themeKey).name} ✨`);
      }
    };

    const handleEdited = async (msg) => {
      updateMessageEditedLocal(msg.conversationId, msg.id, {
        ciphertext: msg.ciphertext,
        iv: msg.iv,
        senderEphKey: msg.senderEphKey,
        editedAt: msg.editedAt,
      });
      await decryptOne(msg);
    };

    const handleStarred = ({ conversationId, messageId, isStarred }) => {
      updateMessageEditedLocal(conversationId, messageId, { isStarred });
    };

    const handlePin = ({ conversationId, pinnedMessageId }) => {
      updateConversationMetaLocal(conversationId, { pinnedMessageId });
    };

    const handleSettings = ({ conversationId, ...rest }) => {
      updateConversationMetaLocal(conversationId, rest);
    };

    const handleIncomingCall = (payload) => {
      setActiveCall({
        incoming: true,
        peerId: payload.fromUserId,
        peerName: payload.fromName || 'Partner',
        conversationId: payload.conversationId,
        callType: payload.callType || 'audio',
        offer: payload.offer,
      });
    };

    socket.on('message:new', handleNew);
    socket.on('message:status', handleStatus);
    socket.on('message:deleted', handleDeleted);
    socket.on('message:reaction', handleReaction);
    socket.on('conversation:theme', handleTheme);
    socket.on('message:edited', handleEdited);
    socket.on('message:starred', handleStarred);
    socket.on('conversation:pin', handlePin);
    socket.on('conversation:settings', handleSettings);
    socket.on('call:offer', handleIncomingCall);
    return () => {
      socket.off('message:new', handleNew);
      socket.off('message:status', handleStatus);
      socket.off('message:deleted', handleDeleted);
      socket.off('message:reaction', handleReaction);
      socket.off('conversation:theme', handleTheme);
      socket.off('message:edited', handleEdited);
      socket.off('message:starred', handleStarred);
      socket.off('conversation:pin', handlePin);
      socket.off('conversation:settings', handleSettings);
      socket.off('call:offer', handleIncomingCall);
    };
  }, [activeConversationId, appendMessage, updateMessageStatusLocal, markMessageDeletedLocal, updateMessageReactionsLocal, updateConversationThemeLocal, updateConversationMetaLocal, updateMessageEditedLocal, decryptOne, loadConversations, clearUnreadCount, user?.id]);

  useEffect(() => {
    if (!activeConversationId) return;
    bottomRef.current?.scrollIntoView({
      behavior: justOpenedRef.current ? 'auto' : 'smooth',
    });
    if (messages.length > 0) justOpenedRef.current = false;
  }, [activeConversationId, messages.length, isActiveTyping]);

  // Safety decrypt pass: if any incoming/offline message is still undecrypted when
  // myPrivKey becomes ready, automatically unlock it instead of staying "Locked message".
  useEffect(() => {
    if (!activeConversationId || !myPrivKey || messages.length === 0) return;
    for (const m of messages) {
      if (!m.isDeleted && m.senderId !== user?.id && !decryptedCache[m.id] && m.senderEphKey) {
        decryptOne(m);
      }
    }
  }, [activeConversationId, myPrivKey, messages, decryptedCache, decryptOne, user?.id]);

  const ensurePeerKey = async () => {
    if (peerPubKey) return peerPubKey;
    if (!activePeer?.id) return null;
    try {
      const bundle = await keysApi.getBundle(activePeer.id);
      setPeerPubKey(bundle.identityPublicKey);
      return bundle.identityPublicKey;
    } catch {
      toast.error('Your friend is not ready for private chat yet');
      return null;
    }
  };

  const sendEncryptedPayload = async (messageType, plaintext, tempId = null, replyToId = null) => {
    const pubKey = await ensurePeerKey();
    if (!pubKey) {
      if (tempId) removeMessageLocal(activeConversationId, tempId);
      return;
    }

    const enc = await encryptForRecipient(plaintext, pubKey);
    const socket = getSocket();

    const saveLocal = async (savedMsg) => {
      await localDb.messages.put({
        id: savedMsg.id,
        conversationId: savedMsg.conversationId,
        plaintext,
        createdAt: savedMsg.createdAt,
      });
      cacheDecrypted(savedMsg.id, plaintext);
      if (tempId) {
        replaceTempMessage(savedMsg.conversationId, tempId, savedMsg);
      } else {
        appendMessage(savedMsg.conversationId, savedMsg);
      }
      loadConversations(true);
    };

    if (!navigator.onLine) {
      enqueueOutbox({
        tempId,
        conversationId: activeConversationId,
        messageType,
        enc,
        plaintext,
        replyToId,
      });
      toast.info('Offline — message queued & will send automatically when online');
      return;
    }

    if (socket?.connected) {
      socket.emit('message:send', { conversationId: activeConversationId, messageType, replyToId, ...enc }, (ack) => {
        if (ack?.ok && ack.message) {
          saveLocal(ack.message);
        } else {
          if (tempId) removeMessageLocal(activeConversationId, tempId);
          toast.error(ack?.error || 'Failed to send');
        }
      });
    } else {
      const saved = await conversationsApi.sendMessage(activeConversationId, { messageType, replyToId, ...enc });
      await saveLocal(saved);
    }
  };

  // Auto-flush offline outbox when browser reconnects
  useEffect(() => {
    const flushOutbox = async () => {
      const queue = readOutbox();
      if (queue.length === 0) return;
      for (const item of queue) {
        try {
          const saved = await conversationsApi.sendMessage(item.conversationId, {
            messageType: item.messageType,
            replyToId: item.replyToId || null,
            ...item.enc,
          });
          await localDb.messages.put({
            id: saved.id,
            conversationId: saved.conversationId,
            plaintext: item.plaintext,
            createdAt: saved.createdAt,
          });
          cacheDecrypted(saved.id, item.plaintext);
          replaceTempMessage(item.conversationId, item.tempId, saved);
          removeOutboxItem(item.tempId);
        } catch {
          break;
        }
      }
    };
    window.addEventListener('online', flushOutbox);
    return () => window.removeEventListener('online', flushOutbox);
  }, [cacheDecrypted, replaceTempMessage]);

  const handleSendText = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !activeConversationId || sending) return;
    hapticTap();
    setSending(true);
    setText('');
    clearUnreadCount(activeConversationId);

    // Edit existing message flow
    if (editingMsg) {
      try {
        const pubKey = await ensurePeerKey();
        if (!pubKey) return;
        const enc = await encryptForRecipient(trimmed, pubKey);
        const updated = await conversationsApi.editMessage(activeConversationId, editingMsg.id, enc);
        cacheDecrypted(editingMsg.id, trimmed);
        updateMessageEditedLocal(activeConversationId, editingMsg.id, { editedAt: updated.editedAt || new Date().toISOString() });
        setEditingMsg(null);
        toast.success('Message edited');
      } catch (err) {
        toast.error(err?.response?.data?.error?.message || 'Could not edit message');
      } finally {
        setSending(false);
      }
      return;
    }

    const currentReplyId = replyToMsg?.id || null;
    setReplyToMsg(null);

    // Optimistic instant bubble (clock -> tick on server ack)
    const tempId = `temp-${Date.now()}`;
    cacheDecrypted(tempId, trimmed);
    appendMessage(activeConversationId, {
      id: tempId,
      conversationId: activeConversationId,
      senderId: user?.id,
      messageType: 'TEXT',
      replyToId: currentReplyId,
      status: 'SENT',
      createdAt: new Date().toISOString(),
      _optimistic: true,
    });

    try {
      await sendEncryptedPayload('TEXT', trimmed, tempId, currentReplyId);
      getSocket()?.emit('typing:stop', { conversationId: activeConversationId });
    } catch {
      removeMessageLocal(activeConversationId, tempId);
      setText(trimmed);
      toast.error('Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleStarToggle = async (msg) => {
    try {
      const res = await conversationsApi.starMessage(activeConversationId, msg.id);
      updateMessageEditedLocal(activeConversationId, msg.id, { isStarred: res.isStarred });
      toast.success(res.isStarred ? 'Saved to Memories ⭐' : 'Removed from Memories');
    } catch {
      toast.error('Could not update memory');
    }
  };

  const handlePinToggle = async (msg) => {
    const nextPinId = activeConv?.pinnedMessageId === msg?.id ? null : msg?.id || null;
    try {
      await conversationsApi.pinMessage(activeConversationId, nextPinId);
      updateConversationMetaLocal(activeConversationId, { pinnedMessageId: nextPinId });
      toast.success(nextPinId ? 'Message pinned 📌' : 'Message unpinned');
    } catch {
      toast.error('Could not update pin');
    }
  };

  const handleCycleDisappear = async () => {
    const curr = activeConv?.disappearAfterSec || 0;
    const next = curr === 0 ? 3600 : curr === 3600 ? 86400 : 0;
    try {
      await conversationsApi.updateSettings(activeConversationId, { disappearAfterSec: next });
      updateConversationMetaLocal(activeConversationId, { disappearAfterSec: next });
      toast.success(next === 0 ? 'Disappearing messages off' : next === 3600 ? 'Messages vanish in 1 hour' : 'Messages vanish in 24 hours');
    } catch {
      toast.error('Could not update timer');
    }
  };

  const handleSetSpecialDate = async () => {
    const title = window.prompt('Special occasion name (e.g. Anniversary, Birthday):', activeConv?.specialDateTitle || '');
    if (!title) return;
    const dateStr = window.prompt('Date (YYYY-MM-DD):', activeConv?.specialDateAt ? activeConv.specialDateAt.slice(0, 10) : '');
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
    try {
      const iso = new Date(`${dateStr}T00:00:00.000Z`).toISOString();
      await conversationsApi.updateSettings(activeConversationId, { specialDateTitle: title, specialDateAt: iso });
      updateConversationMetaLocal(activeConversationId, { specialDateTitle: title, specialDateAt: iso });
      toast.success('Special date countdown saved! 💕');
    } catch {
      toast.error('Could not save special date');
    }
  };

  const handleToggleArchive = async () => {
    const next = !activeConv?.isArchived;
    try {
      await conversationsApi.updateSettings(activeConversationId, { isArchived: next });
      updateConversationMetaLocal(activeConversationId, { isArchived: next });
      toast.success(next ? 'Chat hidden in Archive' : 'Chat restored');
      if (next) navigate('/chats');
    } catch {
      toast.error('Could not update chat');
    }
  };

  const handleShareLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location not supported on this device');
      return;
    }
    setShowExtras(false);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const link = `📍 My live location: https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
        const tempId = `temp-loc-${Date.now()}`;
        cacheDecrypted(tempId, link);
        appendMessage(activeConversationId, {
          id: tempId,
          conversationId: activeConversationId,
          senderId: user?.id,
          messageType: 'TEXT',
          status: 'SENT',
          createdAt: new Date().toISOString(),
          _optimistic: true,
        });
        await sendEncryptedPayload('TEXT', link, tempId);
      },
      () => toast.error('Location permission denied')
    );
  };

  const handleSelectTheme = async (themeKey) => {
    if (!activeConversationId) return;
    setShowThemes(false);
    updateConversationThemeLocal(activeConversationId, themeKey);
    try {
      await conversationsApi.updateTheme(activeConversationId, themeKey);
      toast.success(`${getChatTheme(themeKey).name} applied for both of you! ✨`);
    } catch {
      toast.error('Could not change chat theme');
    }
  };

  const handleReact = async (messageId, emoji) => {
    if (!activeConversationId) return;
    const targetMsg = messages.find((m) => m.id === messageId);
    const prevReactions = targetMsg?.reactions || [];

    // Instant 0ms optimistic reaction update!
    const existingMine = prevReactions.find((r) => r.userId === user?.id);
    let nextReactions;
    if (existingMine && existingMine.emoji === emoji) {
      nextReactions = prevReactions.filter((r) => r.userId !== user?.id);
    } else if (existingMine) {
      nextReactions = prevReactions.map((r) =>
        r.userId === user?.id ? { ...r, emoji } : r
      );
    } else {
      nextReactions = [...prevReactions, { userId: user?.id, emoji }];
    }
    updateMessageReactionsLocal(activeConversationId, messageId, nextReactions);

    // Sync quietly with backend in the background
    try {
      const res = await conversationsApi.reactMessage(activeConversationId, messageId, emoji);
      updateMessageReactionsLocal(activeConversationId, messageId, res.reactions);
    } catch {
      updateMessageReactionsLocal(activeConversationId, messageId, prevReactions);
      toast.error('Could not save reaction');
    }
  };

  // Build ordered slide gallery of all decrypted chat images
  const galleryItems = [];
  for (const m of messages) {
    if (m.isDeleted || m.messageType !== 'IMAGE' || m._optimistic) continue;
    const raw = decryptedCache[m.id];
    if (!raw) continue;
    try {
      const meta = JSON.parse(raw);
      if (meta?.objectKey) {
        galleryItems.push({ messageId: m.id, ...meta });
      }
    } catch {
      // skip invalid json
    }
  }
  const activeLightboxIndex = lightboxMsgId
    ? galleryItems.findIndex((g) => g.messageId === lightboxMsgId)
    : -1;

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !activeConversationId) return;
    const msgId = deleteTarget.id;
    setDeleteTarget(null);
    markMessageDeletedLocal(activeConversationId, msgId);
    try {
      await conversationsApi.deleteMessage(activeConversationId, msgId);
      toast.success('Message deleted');
    } catch {
      toast.error('Could not delete message');
    }
  };

  const startVoiceRecord = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported here');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      chunksRef.current = [];
      cancelRecordRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(recordTimerRef.current);
        setIsRecording(false);
        setRecordSec(0);
        if (cancelRecordRef.current || chunksRef.current.length === 0) return;
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
        const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: mimeType });
        await sendChatFile(file);
      };

      recorder.start();
      setIsRecording(true);
      setRecordSec(0);
      recordTimerRef.current = setInterval(() => setRecordSec((s) => s + 1), 1000);
    } catch {
      toast.error('Microphone permission denied');
    }
  };

  const stopVoiceRecord = (cancel = false) => {
    cancelRecordRef.current = cancel;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleTyping = (val) => {
    setText(val);
    const socket = getSocket();
    if (!socket || !activeConversationId) return;
    socket.emit('typing:start', { conversationId: activeConversationId });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('typing:stop', { conversationId: activeConversationId });
    }, 1500);
  };

  const sendChatFile = async (file, batchInfo = '') => {
    if (!file || !activeConversationId) return;

    let msgType = 'FILE';
    if (file.type.startsWith('image/')) msgType = 'IMAGE';
    else if (file.type.startsWith('video/')) msgType = 'VIDEO';
    else if (file.type.startsWith('audio/')) msgType = 'VOICE';

    // Show optimistic media preview bubble IMMEDIATELY (0ms lag!)
    const tempId = `temp-media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const previewUrl = URL.createObjectURL(file);
    const tempMeta = JSON.stringify({
      fileName: file.name || undefined,
      fileSize: file.size || undefined,
      mimeType: file.type || 'application/octet-stream',
    });
    cacheDecrypted(tempId, tempMeta);
    appendMessage(activeConversationId, {
      id: tempId,
      conversationId: activeConversationId,
      senderId: user?.id,
      messageType: msgType,
      status: 'SENT',
      createdAt: new Date().toISOString(),
      _optimistic: true,
      _localPreviewUrl: previewUrl,
    });

    const prefix = batchInfo ? `${batchInfo} · ` : '';
    setUploading(true);
    setUploadProgress(5);
    setUploadLabel(`${prefix}Preparing file...`);
    try {
      const isCameraSnap = file.name?.startsWith('snap-') && file.size > 0 && file.size < 2 * 1024 * 1024;
      const compressed =
        !isCameraSnap && file.type?.startsWith('image/') ? await compressImage(file) : file;
      const prepared = compressed && compressed.size > 0 ? compressed : file;
      if (!prepared || prepared.size === 0) {
        throw new Error('Captured photo is empty');
      }
      setUploadProgress(15);
      setUploadLabel(`${prefix}Locking privately...`);
      const { encryptedBlob, mediaKey, iv, mimeType } = await encryptMediaBlob(prepared);
      const signed = await mediaApi.presignUpload('media', encryptedBlob.size);
      setUploadLabel(`${prefix}Uploading...`);
      const objectKey = await mediaApi.uploadEncryptedBlob(signed, encryptedBlob, (pct) => {
        setUploadProgress(Math.max(18, Math.round(18 + pct * 0.78)));
      });
      setUploadProgress(98);
      setUploadLabel(`${prefix}Sending...`);

      const metaJson = JSON.stringify({
        objectKey,
        mediaKey,
        iv,
        mimeType: mimeType || file.type || 'image/jpeg',
        fileName: file.name || undefined,
        fileSize: prepared.size || file.size || undefined,
      });
      await sendEncryptedPayload(msgType, metaJson, tempId);
      setUploadProgress(100);
    } catch (err) {
      console.error('[sendChatFile] failed:', err);
      removeMessageLocal(activeConversationId, tempId);
      const reason = err?.response?.data?.error?.message || err?.message || '';
      toast.error(reason ? `Failed: ${reason}` : `Could not send ${file.name || 'file'}`);
    } finally {
      URL.revokeObjectURL(previewUrl);
    }
  };

  const handleFileSelect = async (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 10);
    e.target.value = '';
    if (selected.length === 0) return;

    if (e.target.files?.length > 10) {
      toast.info('Sending first 10 files at a time');
    }

    try {
      for (let i = 0; i < selected.length; i++) {
        const batchInfo = selected.length > 1 ? `${i + 1} of ${selected.length}` : '';
        await sendChatFile(selected[i], batchInfo);
      }
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadLabel('');
    }
  };

  const filteredConvs = conversations.filter((c) => {
    if (Boolean(c.isArchived) !== showArchived) return false;
    const peer = c.peers?.[0];
    const target = `${peer?.displayName || ''} ${peer?.username || ''}`.toLowerCase();
    return target.includes(search.toLowerCase());
  });

  const archivedCount = conversations.filter((c) => c.isArchived).length;
  const visibleMessages = messages.filter((m) => {
    if (onlyStarred && !m.isStarred) return false;
    if (chatSearchQuery.trim()) {
      const plain = String(decryptedCache[m.id] || '').toLowerCase();
      return plain.includes(chatSearchQuery.trim().toLowerCase());
    }
    return true;
  });

  const pinnedMsg = activeConv?.pinnedMessageId
    ? messages.find((m) => m.id === activeConv.pinnedMessageId && !m.isDeleted)
    : null;

  const specialDaysLeft = activeConv?.specialDateAt
    ? Math.ceil((new Date(activeConv.specialDateAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const isPeerOnline = activePeer ? onlineMap[activePeer.id] ?? activePeer.isOnline : false;

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Left Sidebar: Chat List */}
      <section
        className={cn(
          'flex w-full shrink-0 flex-col border-r border-pink-200/60 bg-white/75 backdrop-blur-xl md:w-80 lg:w-96',
          activeConversationId ? 'hidden md:flex' : 'flex pb-24 md:pb-0'
        )}
      >
        {/* Polished Sticky Chat List Header */}
        <header className="safe-top flex items-center justify-between border-b border-pink-200/60 bg-white/90 px-4 py-3.5 shadow-[0_4px_20px_-12px_rgba(219,39,119,0.2)] backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-sm shadow-pink-300/60">
              <Heart className="h-4 w-4 fill-white text-white" />
            </div>
            <div>
              <h1 className="font-display text-xl leading-none font-bold text-[#2a1824]">
                Love-Space
              </h1>
              <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <Lock className="h-3 w-3" /> Private chats
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowNewChat(true)}
            title="Start a New Chat"
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-300/60 transition hover:brightness-105 active:scale-95"
          >
            <MessageSquarePlus className="h-5 w-5" />
          </button>
        </header>

        <div className="px-4 pt-3 pb-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pink-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats..."
              className="w-full rounded-2xl border border-pink-200/80 bg-[#fff5f8] py-2.5 pr-4 pl-10 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-400"
            />
          </div>
          {archivedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-3 py-1 text-[11px] font-semibold text-pink-700 hover:bg-pink-100"
            >
              <Archive className="h-3.5 w-3.5" />
              {showArchived ? 'Back to Chats' : `Hidden Archive (${archivedCount})`}
            </button>
          )}
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
          {loadingList && <ChatListSkeleton />}
          {!loadingList && filteredConvs.length === 0 && (
            <div className="px-6 py-14 text-center">
              <Heart className="mx-auto mb-2 h-8 w-8 text-pink-300" />
              <p className="text-sm font-semibold text-[#5b3d4e]">No chats yet</p>
              <p className="mt-1 text-xs text-[#8e6e80]">
                Tap the pink button above to start chatting privately.
              </p>
            </div>
          )}
          {filteredConvs.map((conv) => {
            const peer = conv.peers?.[0];
            const online = peer ? onlineMap[peer.id] ?? peer.isOnline : false;
            const active = conv.id === activeConversationId;
            return (
              <button
                key={conv.id}
                onClick={() => navigate(`/chats/${conv.id}`)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition',
                  active
                    ? 'bg-pink-100/90 ring-1 ring-pink-300/70'
                    : 'hover:bg-pink-50/80'
                )}
              >
                <div className="relative shrink-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-sm font-bold text-white shadow-sm">
                    {getInitials(peer?.displayName || peer?.username)}
                  </div>
                  {online && (
                    <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[#2a1824]">
                      {peer?.displayName || peer?.username || 'Unknown'}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9b7a8c]">
                      {formatRelativeTime(conv.lastMessage?.createdAt || conv.updatedAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-[#7a586b]">
                      {typingMap[conv.id]
                        ? 'typing...'
                        : conv.lastMessage
                        ? '💗 New private message'
                        : 'Say hello!'}
                    </span>
                    {conv.unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-500 px-1.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right Panel: Active Chat Window (Fixed top header + fixed bottom input + middle scroll on mobile) */}
      <section
        style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : undefined}
        className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#fff5f8] to-[#ffedf3]',
          activeConversationId
            ? 'fixed inset-0 z-40 h-dvh w-full md:static md:z-auto md:h-full'
            : 'hidden md:flex'
        )}
      >
        {!activeConv ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white shadow-lg shadow-pink-200/70 ring-1 ring-pink-100">
              <Heart className="h-8 w-8 fill-pink-400 text-pink-400" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#2a1824]">Welcome to Love-Space</h2>
            <p className="mt-1.5 max-w-sm text-sm text-[#7a586b]">
              Pick a chat or start a new one. Only you two can read what you share here.
            </p>
          </div>
        ) : (
          <>
            <header className="safe-top flex shrink-0 items-center justify-between border-b border-pink-200/60 bg-white/95 px-3 py-3 shadow-[0_4px_20px_-14px_rgba(219,39,119,0.25)] backdrop-blur-xl sm:px-5">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate('/chats')}
                  className="rounded-xl p-1.5 text-pink-600 hover:bg-pink-50 md:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => activePeer?.id && navigate(`/user/${activePeer.id}`)}
                  className="flex items-center gap-3 rounded-xl text-left transition hover:opacity-85"
                >
                  <div className="relative">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-rose-400 text-xs font-bold text-white">
                      {getInitials(activePeer?.displayName || activePeer?.username)}
                    </div>
                    {isPeerOnline && (
                      <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
                    )}
                  </div>
                  <div>
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#2a1824]">
                      <span>{activePeer?.displayName || activePeer?.username}</span>
                      {activePeer?.moodEmoji && (
                        <span
                          title={activePeer.moodText || ''}
                          className="rounded-full bg-pink-100 px-1.5 py-0.5 text-[10px] font-medium"
                        >
                          {activePeer.moodEmoji} {activePeer.moodText}
                        </span>
                      )}
                    </h2>
                    <p className="text-[11px] text-[#7a586b]">
                      {isActiveTyping
                        ? 'typing...'
                        : isPeerOnline
                        ? 'Online · Tap for info'
                        : 'Offline · Tap for info'}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    activePeer?.id &&
                    setActiveCall({
                      incoming: false,
                      peerId: activePeer.id,
                      peerName: activePeer.displayName || activePeer.username,
                      conversationId: activeConversationId,
                      callType: 'audio',
                    })
                  }
                  title="Voice Call"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-pink-200 bg-pink-50 text-pink-600 transition hover:bg-pink-100"
                >
                  <Phone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    activePeer?.id &&
                    setActiveCall({
                      incoming: false,
                      peerId: activePeer.id,
                      peerName: activePeer.displayName || activePeer.username,
                      conversationId: activeConversationId,
                      callType: 'video',
                    })
                  }
                  title="Video Call"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-pink-200 bg-pink-50 text-pink-600 transition hover:bg-pink-100"
                >
                  <Video className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowExtras((v) => !v)}
                  title="More Love-Space Features"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-pink-200 bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-sm transition hover:brightness-105"
                >
                  <Sparkles className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Special Date Countdown / Pinned Message Strip */}
            {(specialDaysLeft !== null || pinnedMsg) && (
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-pink-200/60 bg-white/90 px-3 py-1.5 text-[11px] sm:px-5">
                {specialDaysLeft !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2.5 py-0.5 font-semibold text-pink-700">
                    <CalendarHeart className="h-3 w-3" />
                    {activeConv.specialDateTitle}: {specialDaysLeft >= 0 ? `${specialDaysLeft}d left` : 'Today! 🎉'}
                  </span>
                )}
                {pinnedMsg && (
                  <button
                    type="button"
                    onClick={() => handlePinToggle(pinnedMsg)}
                    className="inline-flex max-w-full items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 font-medium text-purple-700"
                  >
                    <Pin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{decryptedCache[pinnedMsg.id] || 'Pinned message'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Quick Features Strip */}
            {showExtras && (
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-pink-200/70 bg-white/95 px-3 py-2.5 backdrop-blur-xl sm:px-5">
                <button
                  type="button"
                  onClick={() => { setShowExtras(false); setShowLoveNote(true); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-pink-50 px-2.5 py-1.5 text-[11px] font-semibold text-pink-700"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Love Note
                </button>
                <button
                  type="button"
                  onClick={() => { setShowExtras(false); setShowWatch(true); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700"
                >
                  <Tv className="h-3.5 w-3.5" /> Watch Together
                </button>
                <button
                  type="button"
                  onClick={() => { setShowExtras(false); setShowThemes((v) => !v); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-purple-50 px-2.5 py-1.5 text-[11px] font-semibold text-purple-700"
                >
                  <Palette className="h-3.5 w-3.5" /> Theme
                </button>
                <button
                  type="button"
                  onClick={() => { setShowExtras(false); setShowChatSearch((v) => !v); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700"
                >
                  <Search className="h-3.5 w-3.5" /> Search
                </button>
                <button
                  type="button"
                  onClick={() => { setShowExtras(false); setOnlyStarred((v) => !v); }}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold',
                    onlyStarred ? 'bg-amber-400 text-white' : 'bg-amber-50 text-amber-700'
                  )}
                >
                  <Star className="h-3.5 w-3.5" /> Memories
                </button>
                <button
                  type="button"
                  onClick={handleShareLocation}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700"
                >
                  <MapPin className="h-3.5 w-3.5" /> Location
                </button>
                <button
                  type="button"
                  onClick={handleCycleDisappear}
                  className="inline-flex items-center gap-1 rounded-xl bg-orange-50 px-2.5 py-1.5 text-[11px] font-semibold text-orange-700"
                >
                  <Timer className="h-3.5 w-3.5" />
                  {activeConv?.disappearAfterSec === 3600 ? 'Vanish 1h' : activeConv?.disappearAfterSec === 86400 ? 'Vanish 24h' : 'Vanish Off'}
                </button>
                <button
                  type="button"
                  onClick={handleSetSpecialDate}
                  className="inline-flex items-center gap-1 rounded-xl bg-pink-50 px-2.5 py-1.5 text-[11px] font-semibold text-pink-700"
                >
                  <CalendarHeart className="h-3.5 w-3.5" /> Countdown
                </button>
                <button
                  type="button"
                  onClick={handleToggleArchive}
                  className="inline-flex items-center gap-1 rounded-xl bg-zinc-100 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700"
                >
                  <Archive className="h-3.5 w-3.5" /> {activeConv?.isArchived ? 'Unhide' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowExtras(false); setShowSafety(true); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Verify
                </button>
              </div>
            )}

            {/* In-Chat Search Strip */}
            {showChatSearch && (
              <div className="flex shrink-0 items-center gap-2 border-b border-pink-200/70 bg-white/95 px-3 py-2 sm:px-5">
                <Search className="h-4 w-4 text-pink-400" />
                <input
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder="Search messages in this chat..."
                  className="flex-1 bg-transparent text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => { setChatSearchQuery(''); setShowChatSearch(false); }}
                  className="rounded-lg p-1 text-pink-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* 5 Shared Chat Wallpaper / Theme Picker Strip */}
            {showThemes && (
              <div className="shrink-0 border-b border-pink-200/70 bg-white/95 px-4 py-3 backdrop-blur-xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2a1824]">
                    Chat Theme <span className="font-normal text-[#8e6e80]">(changes for both of you)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowThemes(false)}
                    className="rounded-lg p-1 text-pink-500 hover:bg-pink-50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-0.5">
                  {CHAT_THEMES.map((t) => {
                    const selected = activeTheme.key === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => handleSelectTheme(t.key)}
                        className={cn(
                          'flex shrink-0 flex-col items-center gap-1 rounded-2xl p-1.5 transition',
                          selected ? 'bg-pink-100 ring-2 ring-pink-500' : 'hover:bg-pink-50'
                        )}
                      >
                        <div
                          className={cn(
                            'flex h-10 w-14 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm',
                            t.swatch
                          )}
                        >
                          {selected && (
                            <Check className={cn('h-4 w-4', t.dark ? 'text-white' : 'text-pink-700')} />
                          )}
                        </div>
                        <span className="text-[10px] font-semibold text-[#5b3d4e]">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-3 py-4 transition-all duration-300 sm:px-6"
              style={{
                backgroundColor: activeTheme.bgColor,
                backgroundImage: `${activeTheme.pattern}, ${activeTheme.bgGradient}`,
                backgroundSize: `${activeTheme.patternSize}, 100% 100%`,
              }}
            >
              {loadingMsgs && (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-pink-500" />
                </div>
              )}
              {visibleMessages.map((msg, idx) => {
                const prevDate = idx > 0 ? formatDateLabel(visibleMessages[idx - 1].createdAt) : '';
                const currDate = formatDateLabel(msg.createdAt);
                const showDate = currDate && currDate !== prevDate;
                const replyTarget = msg.replyToId ? messages.find((m) => m.id === msg.replyToId) : null;
                const replyPreviewText = replyTarget ? decryptedCache[replyTarget.id] || 'Message' : null;
                return (
                  <div key={msg.id} className="space-y-2.5">
                    {showDate && (
                      <div className="flex justify-center py-1">
                        <span className="rounded-full bg-white/80 px-3 py-0.5 text-[10px] font-semibold text-[#8e6e80] shadow-xs ring-1 ring-pink-100">
                          {currDate}
                        </span>
                      </div>
                    )}
                    <MessageBubble
                      message={msg}
                      isMine={msg.senderId === user?.id}
                      currentUserId={user?.id}
                      decryptedContent={decryptedCache[msg.id]}
                      replyPreviewText={replyPreviewText}
                      onDeleteRequest={setDeleteTarget}
                      onReplyRequest={(m) => { setEditingMsg(null); setReplyToMsg(m); }}
                      onEditRequest={(m) => { setReplyToMsg(null); setEditingMsg(m); setText(String(decryptedCache[m.id] || '')); }}
                      onStarToggle={handleStarToggle}
                      onPinToggle={handlePinToggle}
                      onOpenLightbox={(msgId) => setLightboxMsgId(msgId)}
                      onReact={handleReact}
                    />
                  </div>
                );
              })}
              {isActiveTyping && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm border border-pink-100 bg-white px-4 py-2.5 shadow-sm">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-pink-400 [animation-delay:-0.2s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-pink-400 [animation-delay:-0.1s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-pink-400" />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {uploading && (
              <div className="shrink-0 bg-[#ffedf3] px-3 pb-2 sm:px-5">
                <UploadProgressBar progress={uploadProgress} label={uploadLabel} />
              </div>
            )}

            {isRecording ? (
              <div className="safe-bottom flex shrink-0 items-center justify-between gap-3 border-t border-pink-200/60 bg-white/95 px-4 py-3 backdrop-blur-xl sm:px-5">
                <button
                  type="button"
                  onClick={() => stopVoiceRecord(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-600">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                  Recording {formatDuration(recordSec)}
                </div>
                <button
                  type="button"
                  onClick={() => stopVoiceRecord(false)}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-4 text-xs font-bold text-white shadow-md shadow-pink-300/60"
                >
                  <Square className="h-3.5 w-3.5 fill-white" />
                  Send
                </button>
              </div>
            ) : (
            <>
            {(replyToMsg || editingMsg) && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-pink-200/70 bg-pink-50/90 px-4 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-pink-600">
                    {editingMsg ? 'Editing message: ' : 'Replying to: '}
                  </span>
                  <span className="truncate text-[#5b3d4e]">
                    {decryptedCache[(editingMsg || replyToMsg).id] || 'Message'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => { setReplyToMsg(null); setEditingMsg(null); }}
                  className="rounded-lg p-1 text-pink-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleSendText}
              className="safe-bottom flex shrink-0 items-center gap-2 border-t border-pink-200/60 bg-white/95 px-3 py-3 shadow-[0_-4px_20px_-14px_rgba(219,39,119,0.2)] backdrop-blur-xl sm:px-5"
            >
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/*,video/*,audio/*,application/pdf,.pdf"
                className="hidden"
                onChange={handleFileSelect}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                title="Send Photo, Video, Audio or PDF"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600 transition hover:bg-pink-100 disabled:opacity-50"
              >
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Paperclip className="h-5 w-5" />}
              </button>

              <button
                type="button"
                disabled={uploading}
                onClick={() => setCameraOpen(true)}
                title="Take Photo with Camera"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600 transition hover:bg-pink-100 disabled:opacity-50"
              >
                <Camera className="h-5 w-5" />
              </button>

              <input
                value={text}
                onChange={(e) => handleTyping(e.target.value)}
                placeholder="Write something sweet..."
                className="min-w-0 flex-1 rounded-2xl border border-pink-200 bg-[#fff5f8] px-4 py-2.5 text-sm text-[#2a1824] placeholder-pink-300 outline-none focus:border-pink-400"
              />

              {text.trim() ? (
                <button
                  type="submit"
                  disabled={sending}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-40"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={startVoiceRecord}
                  title="Record Voice Note"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-300/60 transition hover:brightness-105 disabled:opacity-40"
                >
                  <Mic className="h-4 w-4" />
                </button>
              )}
            </form>
            </>
            )}
          </>
        )}
      </section>

      <NewChatModal
        open={showNewChat}
        onClose={() => setShowNewChat(false)}
        onCreated={(conv) => {
          // Format and store immediately so navigation is INSTANT (no 2-3s chat list flash!)
          const peers = (conv.members || [])
            .map((m) => m.user)
            .filter((u) => u && u.id !== user?.id);
          upsertConversation({
            id: conv.id,
            type: conv.type || 'DIRECT',
            groupName: conv.groupName || null,
            themeKey: conv.themeKey || 'blush',
            updatedAt: conv.updatedAt || new Date().toISOString(),
            unreadCount: 0,
            peers,
            lastMessage: null,
          });
          navigate(`/chats/${conv.id}`);
          loadConversations(true);
        }}
      />

      <SafetyNumberModal
        open={showSafety}
        onClose={() => setShowSafety(false)}
        peer={activePeer}
        myPubKey={keyBundle?.identityPublicKey}
        peerPubKey={peerPubKey}
      />

      <WatchTogetherModal
        open={showWatch}
        conversationId={activeConversationId}
        onClose={() => setShowWatch(false)}
      />

      <LoveNoteModal
        open={showLoveNote}
        conversationId={activeConversationId}
        userId={user?.id}
        peerName={activePeer?.displayName || activePeer?.username}
        onClose={() => setShowLoveNote(false)}
      />

      <CallModal call={activeCall} onClose={() => setActiveCall(null)} />

      <SnapCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={async (file) => {
          try {
            await sendChatFile(file);
          } finally {
            setUploading(false);
            setUploadProgress(0);
            setUploadLabel('');
          }
        }}
        onPickGallery={() => fileRef.current?.click()}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this message?"
        message="This message will be removed for both of you."
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Swipeable Image Gallery Lightbox */}
      {activeLightboxIndex >= 0 && (
        <ChatLightbox
          items={galleryItems}
          initialIndex={activeLightboxIndex}
          onClose={() => setLightboxMsgId(null)}
        />
      )}
    </div>
  );
}
