import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Copy,
  Download,
  Image as ImageIcon,
  MessageCircle,
  Mic,
  Phone,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldAlert,
  Smile,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../../firebase';
import { QuickWhatsAppModal } from '../QuickWhatsAppModal';
import type {
  AppSettings,
  CallType,
  ChatMessageType,
  CreativeAttachmentPayload,
  DirectChatMessage,
  DirectChatReplyRef,
  DirectChatThread,
  MessageStatus,
  RegisteredUser,
} from '../../types';
import { UserAvatar } from '../Artwork';
import { compressImageFile } from '../../utils/mediaStorage';
import { generateSmartReplySuggestions } from '../../utils/chatReplySuggestions';
import {
  enqueueOfflineAction,
  loadCachedChatMessages,
  loadCachedChatMessagesDeep,
  mergeMessagesWithLocalPending,
  saveCachedChatMessages,
} from '../../utils/offlinePersistence';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { ChatAudioMessage } from './ChatAudioMessage';
import { WritingSuggestionsModal } from './WritingSuggestionsModal';

interface ChatPanelProps {
  currentUser: {
    uid: string;
    displayName: string;
    photoUrl?: string;
  } | null;
  registeredUsers: RegisteredUser[];
  chatThreads: DirectChatThread[];
  selectedPeerId: string | null;
  onSelectPeer: (peerId: string | null) => void;
  onStartCall: (peer: RegisteredUser, callType: CallType) => void;
  settings: AppSettings;
  onToast: (msg: string) => void;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  pendingAttachment?: CreativeAttachmentPayload | null;
  onConsumePendingAttachment?: () => void;
}

export function buildChatId(uid1: string, uid2: string): string {
  return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function formatArabicTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDurationClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function safePhoto(photo?: string): string | undefined {
  if (!photo) return undefined;
  return photo.length <= 115000 ? photo : undefined;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => {
    try {
      return MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
}

function describeMessagePreview(msg: {
  text?: string;
  messageType?: ChatMessageType;
}): string {
  const trimmed = (msg.text ?? '').trim();
  if (msg.messageType === 'image') {
    return trimmed && trimmed !== '📷 صورة' ? `📷 ${trimmed}` : '📷 صورة';
  }
  if (msg.messageType === 'audio') {
    return '🎤 رسالة صوتية';
  }
  if (msg.messageType === 'video') {
    return trimmed && trimmed !== '🎬 فيديو' ? `🎬 ${trimmed}` : '🎬 مقطع فيديو';
  }
  return trimmed || 'رسالة';
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  currentUser,
  registeredUsers,
  chatThreads,
  selectedPeerId,
  onSelectPeer,
  onStartCall,
  settings,
  onToast,
  variant = 'cosmic',
  pendingAttachment = null,
  onConsumePendingAttachment,
}) => {
  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';
  const [directorySearch, setDirectorySearch] = useState('');
  const [messages, setMessages] = useState<DirectChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingDeleteMsg, setPendingDeleteMsg] =
    useState<DirectChatMessage | null>(null);

  // Rich messaging state
  const [pendingMedia, setPendingMedia] = useState<{
    file: File;
    previewUrl: string;
    kind: 'image' | 'video';
  } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [messageSuggestionsOpen, setMessageSuggestionsOpen] = useState(false);
  const [suggestionVariant, setSuggestionVariant] = useState(0);
  const [replyingTo, setReplyingTo] = useState<DirectChatReplyRef | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [waShareText, setWaShareText] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    name?: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const composerWrapperRef = useRef<HTMLDivElement | null>(null);
  const msgRefsMap = useRef<Record<string, HTMLDivElement | null>>({});

  // Recorder refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordingStartMsRef = useRef<number>(0);
  const cancelRecordRef = useRef<boolean>(false);

  const myUid = auth.currentUser?.uid ?? currentUser?.uid ?? '';

  // Other registered users (excluding self, respecting discoverable preference)
  const visibleUsers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return registeredUsers
      .filter((u) => u.uid !== myUid && u.discoverable !== false)
      .filter((u) => {
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          (u.role ?? '').toLowerCase().includes(q) ||
          (u.bio ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.isOnline) - Number(a.isOnline));
  }, [registeredUsers, myUid, directorySearch]);

  // Unread threads for current user (shown at top of LEFT sidebar)
  const unreadThreads = useMemo(() => {
    if (!myUid) return [];
    return chatThreads
      .map((t) => {
        const isA = t.userA === myUid;
        const unreadCount = isA ? t.unreadForA : t.unreadForB;
        const peerId = isA ? t.userB : t.userA;
        const peerName = (isA ? t.userBName : t.userAName) || 'مستخدم مسجل';
        const peerPhoto = isA ? t.userBPhoto : t.userAPhoto;
        return {
          ...t,
          unreadCount,
          peerId,
          peerName,
          peerPhoto,
        };
      })
      .filter((t) => t.unreadCount > 0)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [chatThreads, myUid]);

  const selectedPeer = useMemo(() => {
    if (!selectedPeerId) return null;
    const fromDir = registeredUsers.find((u) => u.uid === selectedPeerId);
    if (fromDir) return fromDir;
    const thread = chatThreads.find(
      (t) => t.userA === selectedPeerId || t.userB === selectedPeerId
    );
    if (!thread) return null;
    const isPeerA = thread.userA === selectedPeerId;
    return {
      uid: selectedPeerId,
      displayName: (isPeerA ? thread.userAName : thread.userBName) || 'عضو المنصة',
      bio: 'عضو في منصة عاصم',
      role: 'قارئ',
      favoriteGenre: 'الأدب والخيال',
      photoDataUrl: isPeerA ? thread.userAPhoto : thread.userBPhoto,
      showCrown: true,
      onlineStatus: 'مسجل في المنصة',
      isOnline: false,
      discoverable: true,
      allowIncomingCalls: 'all' as const,
      readReceiptsEnabled: true,
    };
  }, [selectedPeerId, registeredUsers, chatThreads]);

  const activeChatId = useMemo(() => {
    if (!myUid || !selectedPeerId || myUid === selectedPeerId) return null;
    return buildChatId(myUid, selectedPeerId);
  }, [myUid, selectedPeerId]);

  const activeThread = useMemo(() => {
    if (!activeChatId) return null;
    return chatThreads.find((t) => t.chatId === activeChatId) ?? null;
  }, [chatThreads, activeChatId]);

  const activeThreadRef = useRef(activeThread);
  activeThreadRef.current = activeThread;
  const readReceiptsEnabledRef = useRef(settings.readReceiptsEnabled);
  readReceiptsEnabledRef.current = settings.readReceiptsEnabled;
  const ackInFlightRef = useRef<Set<string>>(new Set());

  // Latest incoming message for context-aware reply suggestions
  const lastIncomingMsg = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].senderId !== myUid) {
        return messages[i];
      }
    }
    return null;
  }, [messages, myUid]);

  const smartSuggestions = useMemo(() => {
    if (!selectedPeer) return [];
    return generateSmartReplySuggestions(
      lastIncomingMsg,
      selectedPeer.displayName,
      suggestionVariant
    );
  }, [lastIncomingMsg, selectedPeer, suggestionVariant]);

  const stopRecordingTracksOnly = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recordingStreamRef.current) {
      recordingStreamRef.current.getTracks().forEach((t) => t.stop());
      recordingStreamRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  // Close emoji popover when clicking outside composer
  useEffect(() => {
    if (!emojiOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        composerWrapperRef.current &&
        !composerWrapperRef.current.contains(e.target as Node)
      ) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [emojiOpen]);

  // Reset transient composer state when switching peer or unmounting
  useEffect(() => {
    setReplyingTo(null);
    setEmojiOpen(false);
    setSuggestionsOpen(false);
    setSuggestionVariant(0);
    setPendingMedia((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      cancelRecordRef.current = true;
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    stopRecordingTracksOnly();
  }, [activeChatId]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecordRef.current = true;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      stopRecordingTracksOnly();
    };
  }, []);

  // Revoke object URL on pending media change/unmount
  useEffect(() => {
    return () => {
      if (pendingMedia?.previewUrl) {
        URL.revokeObjectURL(pendingMedia.previewUrl);
      }
    };
  }, [pendingMedia]);

  // Consume external creative attachment passed from Creative Studio
  useEffect(() => {
    if (!pendingAttachment) return;
    if (pendingAttachment.targetPeerId && pendingAttachment.targetPeerId !== selectedPeerId) {
      onSelectPeer(pendingAttachment.targetPeerId);
      return;
    }
    if (!selectedPeerId) return;
    const url = URL.createObjectURL(pendingAttachment.file);
    setPendingMedia({
      file: pendingAttachment.file,
      previewUrl: url,
      kind: pendingAttachment.kind === 'video' ? 'video' : 'image',
    });
    if (pendingAttachment.caption) {
      setDraft((prev) => prev.trim() || pendingAttachment.caption);
    }
    onConsumePendingAttachment?.();
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, [pendingAttachment, selectedPeerId, onSelectPeer, onConsumePendingAttachment]);

  // Listen to real-time messages for the active 1-on-1 chat (hydrated from offline cache so nothing ever disappears!)
  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    // Immediately hydrate cached messages so offline users & slow networks see full history with zero flicker
    const cachedSync = loadCachedChatMessages(activeChatId);
    if (cachedSync.length > 0) {
      setMessages(mergeMessagesWithLocalPending(activeChatId, cachedSync));
    }
    void loadCachedChatMessagesDeep(activeChatId).then((deep) => {
      if (cancelled || deep.length === 0) return;
      setMessages((prev) =>
        prev.length >= deep.length
          ? mergeMessagesWithLocalPending(activeChatId, prev)
          : mergeMessagesWithLocalPending(activeChatId, deep)
      );
    });

    if (!myUid || myUid.startsWith('offline_') || !navigator.onLine) {
      setLoadingMsgs(false);
      return () => {
        cancelled = true;
      };
    }

    ackInFlightRef.current.clear();
    setLoadingMsgs(cachedSync.length === 0);
    const msgsRef = collection(db, 'chats', activeChatId, 'messages');
    const q = query(msgsRef, orderBy('createdAt', 'asc'));

    const unsub = onSnapshot(
      q,
      async (snapshot) => {
        const list: DirectChatMessage[] = snapshot.docs.map((d) => {
          const data = d.data();
          const rawType = data.messageType;
          const messageType: ChatMessageType =
            rawType === 'image' || rawType === 'audio' || rawType === 'video'
              ? rawType
              : 'text';
          const rawReply = data.replyTo as Record<string, unknown> | undefined;
          const replyTo: DirectChatReplyRef | undefined =
            rawReply && typeof rawReply.messageId === 'string'
              ? {
                  messageId: String(rawReply.messageId),
                  senderId: String(rawReply.senderId ?? ''),
                  senderName: String(rawReply.senderName ?? ''),
                  text: String(rawReply.text ?? ''),
                  messageType:
                    rawReply.messageType === 'image' ||
                    rawReply.messageType === 'audio' ||
                    rawReply.messageType === 'video'
                      ? rawReply.messageType
                      : 'text',
                }
              : undefined;

          return {
            id: d.id,
            chatId: String(data.chatId ?? activeChatId),
            senderId: String(data.senderId ?? ''),
            recipientId: String(data.recipientId ?? ''),
            senderName: String(data.senderName ?? ''),
            text: String(data.text ?? ''),
            messageType,
            mediaDataUrl:
              typeof data.mediaDataUrl === 'string' ? data.mediaDataUrl : undefined,
            mediaName:
              typeof data.mediaName === 'string' ? data.mediaName : undefined,
            audioDurationSec:
              typeof data.audioDurationSec === 'number'
                ? data.audioDurationSec
                : undefined,
            replyTo,
            status: (data.status as MessageStatus) ?? 'sent',
            createdAtMs: toMs(data.createdAt),
            deliveredAtMs: data.deliveredAt ? toMs(data.deliveredAt) : undefined,
            readAtMs: data.readAt ? toMs(data.readAt) : undefined,
          };
        });
        const merged = mergeMessagesWithLocalPending(activeChatId, list);
        setMessages(merged);
        saveCachedChatMessages(activeChatId, merged);
        setLoadingMsgs(false);

        const targetStatus: MessageStatus = readReceiptsEnabledRef.current
          ? 'read'
          : 'delivered';
        const toUpdate = list.filter(
          (m) =>
            m.recipientId === myUid &&
            !ackInFlightRef.current.has(m.id) &&
            (targetStatus === 'read' ? m.status !== 'read' : m.status === 'sent')
        );

        if (toUpdate.length > 0) {
          await Promise.all(
            toUpdate.map(async (msg) => {
              ackInFlightRef.current.add(msg.id);
              try {
                const msgRef = doc(db, 'chats', activeChatId, 'messages', msg.id);
                const patch: Record<string, unknown> = {
                  status: targetStatus,
                  updatedAt: serverTimestamp(),
                };
                if (!msg.deliveredAtMs) {
                  patch.deliveredAt = serverTimestamp();
                }
                if (targetStatus === 'read') {
                  patch.readAt = serverTimestamp();
                }
                await updateDoc(msgRef, patch);
              } catch {
                ackInFlightRef.current.delete(msg.id);
              }
            })
          );
        }

        const currentThread = activeThreadRef.current;
        if (currentThread) {
          const isA = currentThread.userA === myUid;
          const myUnread = isA ? currentThread.unreadForA : currentThread.unreadForB;
          const lastFromPeer = currentThread.lastMessageSenderId !== myUid;
          const shouldSyncStatus =
            lastFromPeer &&
            currentThread.lastMessageStatus !== targetStatus &&
            (targetStatus === 'read' || currentThread.lastMessageStatus === 'sent');

          if (myUnread > 0 || shouldSyncStatus) {
            try {
              const threadPatch: Record<string, unknown> = {
                updatedAt: serverTimestamp(),
              };
              if (myUnread > 0) {
                if (isA) threadPatch.unreadForA = 0;
                else threadPatch.unreadForB = 0;
              }
              if (shouldSyncStatus) {
                threadPatch.lastMessageStatus = targetStatus;
              }
              await updateDoc(doc(db, 'chats', activeChatId), threadPatch);
            } catch {
              // Ignore non-blocking sync issues
            }
          }
        }
      },
      (err) => {
        setLoadingMsgs(false);
        if (!String(err).includes('permission-denied')) {
          console.error(err);
        }
      }
    );

    return () => unsub();
  }, [activeChatId, myUid]);

  // Smooth scroll to latest message when conversation updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  const sendChatPayload = async (payload: {
    text: string;
    messageType: ChatMessageType;
    mediaDataUrl?: string;
    mediaName?: string;
    audioDurationSec?: number;
  }) => {
    if (!selectedPeer || !myUid) return false;

    const activeUid = auth.currentUser?.uid || myUid;
    const chatId = buildChatId(activeUid, selectedPeer.uid);
    const isMyUserA = activeUid < selectedPeer.uid;
    const userA = isMyUserA ? activeUid : selectedPeer.uid;
    const userB = isMyUserA ? selectedPeer.uid : activeUid;
    const myName = (currentUser?.displayName || settings.userName || 'مستخدم').slice(0, 80);
    const peerName = (selectedPeer.displayName || 'مستخدم').slice(0, 80);
    const myPhoto = safePhoto(currentUser?.photoUrl || settings.photoUrl);
    const peerPhoto = safePhoto(selectedPeer.photoDataUrl);
    const photoA = isMyUserA ? myPhoto : peerPhoto;
    const photoB = isMyUserA ? peerPhoto : myPhoto;

    const lastMessagePreview = describeMessagePreview({
      text: payload.text,
      messageType: payload.messageType,
    }).slice(0, 480);

    const nowMs = Date.now();
    const msgId = `msg_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    const baseMsgDoc: Record<string, unknown> = {
      id: msgId,
      chatId,
      senderId: activeUid,
      recipientId: selectedPeer.uid,
      senderName: myName,
      text: payload.text,
      messageType: payload.messageType,
      status: 'sent',
    };
    if (payload.mediaDataUrl) baseMsgDoc.mediaDataUrl = payload.mediaDataUrl;
    if (payload.mediaName) baseMsgDoc.mediaName = payload.mediaName.slice(0, 140);
    if (typeof payload.audioDurationSec === 'number') {
      baseMsgDoc.audioDurationSec = Math.max(0, Math.round(payload.audioDurationSec));
    }
    if (replyingTo) {
      baseMsgDoc.replyTo = {
        messageId: replyingTo.messageId,
        senderId: replyingTo.senderId,
        senderName: replyingTo.senderName.slice(0, 80),
        text: replyingTo.text.slice(0, 220),
        messageType: replyingTo.messageType ?? 'text',
      };
    }

    const persistMessageLocally = () => {
      const localMsg: DirectChatMessage = {
        id: msgId,
        chatId,
        senderId: activeUid,
        recipientId: selectedPeer.uid,
        senderName: myName,
        text: payload.text,
        messageType: payload.messageType,
        mediaDataUrl: payload.mediaDataUrl,
        mediaName: payload.mediaName?.slice(0, 140),
        audioDurationSec:
          typeof payload.audioDurationSec === 'number'
            ? Math.max(0, Math.round(payload.audioDurationSec))
            : undefined,
        replyTo: replyingTo
          ? {
              messageId: replyingTo.messageId,
              senderId: replyingTo.senderId,
              senderName: replyingTo.senderName.slice(0, 80),
              text: replyingTo.text.slice(0, 220),
              messageType: replyingTo.messageType ?? 'text',
            }
          : undefined,
        status: 'sent',
        createdAtMs: nowMs,
      };
      setMessages((prev) => {
        const next = prev.some((m) => m.id === msgId) ? prev : [...prev, localMsg];
        saveCachedChatMessages(chatId, next);
        return next;
      });
      enqueueOfflineAction({
        kind: 'chat_message',
        id: msgId,
        chatId,
        senderId: activeUid,
        recipientId: selectedPeer.uid,
        userA,
        userB,
        userAName: isMyUserA ? myName : peerName,
        userBName: isMyUserA ? peerName : myName,
        userAPhoto: photoA,
        userBPhoto: photoB,
        isMyUserA,
        lastMessagePreview,
        msgDoc: baseMsgDoc,
        createdAtMs: nowMs,
      });
      setReplyingTo(null);
      onToast('تم حفظ الرسالة بأمان وسيتم إرسالها تلقائياً عند توفر الإنترنت');
    };

    if (!auth.currentUser || !navigator.onLine) {
      persistMessageLocally();
      return true;
    }

    try {
      const chatRef = doc(db, 'chats', chatId);
      const chatPayload: Record<string, unknown> = {
        chatId,
        userA,
        userB,
        userAName: isMyUserA ? myName : peerName,
        userBName: isMyUserA ? peerName : myName,
        lastMessageText: lastMessagePreview,
        lastMessageSenderId: activeUid,
        lastMessageStatus: 'sent',
        unreadForA: isMyUserA ? 0 : increment(1),
        unreadForB: isMyUserA ? increment(1) : 0,
        updatedAt: serverTimestamp(),
      };
      if (!activeThreadRef.current) {
        chatPayload.createdAt = serverTimestamp();
      }
      if (photoA) chatPayload.userAPhoto = photoA;
      if (photoB) chatPayload.userBPhoto = photoB;

      await setDoc(chatRef, chatPayload, { merge: true });
      await setDoc(doc(db, 'chats', chatId, 'messages', msgId), {
        ...baseMsgDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReplyingTo(null);
      return true;
    } catch (err) {
      persistMessageLocally();
      try {
        handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
      } catch {
        // Logged cleanly
      }
      return true;
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanText = draft.trim();
    if ((!cleanText && !pendingMedia) || !selectedPeer || !myUid || sending) return;
    if (cleanText.length > 4000) {
      onToast('الرسالة طويلة جداً (الحد الأقصى 4000 حرف)');
      return;
    }

    setSending(true);
    try {
      if (pendingMedia?.kind === 'image') {
        const compressed = await compressImageFile(pendingMedia.file, 900, 260000);
        const ok = await sendChatPayload({
          text: cleanText,
          messageType: 'image',
          mediaDataUrl: compressed,
          mediaName: pendingMedia.file.name || 'image.jpg',
        });
        if (ok) {
          setDraft('');
          setPendingMedia(null);
          setEmojiOpen(false);
        }
      } else if (pendingMedia?.kind === 'video') {
        const dataUrl = await blobToDataUrl(pendingMedia.file);
        if (dataUrl.length > 640000) {
          onToast('حجم مقطع الفيديو كبير للمراسلة الفورية (استخدم مدة 3 أو 5 ثوانٍ أو شاركه بالمنشورات)');
          return;
        }
        const ok = await sendChatPayload({
          text: cleanText,
          messageType: 'video',
          mediaDataUrl: dataUrl,
          mediaName: pendingMedia.file.name || 'scene.webm',
        });
        if (ok) {
          setDraft('');
          setPendingMedia(null);
          setEmojiOpen(false);
        }
      } else {
        const ok = await sendChatPayload({
          text: cleanText,
          messageType: 'text',
        });
        if (ok) {
          setDraft('');
          setEmojiOpen(false);
        }
      }
    } catch {
      onToast('تعذر تجهيز المرفق للإرسال');
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      onToast('يرجى اختيار ملف صورة أو فيديو صالح');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setPendingMedia({
      file,
      previewUrl,
      kind: file.type.startsWith('video/') ? 'video' : 'image',
    });
    setEmojiOpen(false);
    textareaRef.current?.focus();
  };

  const startVoiceRecording = async () => {
    if (!selectedPeer || !myUid || isRecording || sending) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onToast('المتصفح الحالي لا يدعم تسجيل المقاطع الصوتية');
      return;
    }

    try {
      const audioConstraint: MediaTrackConstraints | boolean = settings.preferredMicId
        ? { deviceId: { exact: settings.preferredMicId } }
        : true;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraint,
      });

      const mimeType = pickAudioMimeType();
      const recorderOptions: MediaRecorderOptions = {
        audioBitsPerSecond: 24000,
      };
      if (mimeType) recorderOptions.mimeType = mimeType;

      const recorder = new MediaRecorder(stream, recorderOptions);
      recordingStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      cancelRecordRef.current = false;
      recordingStartMsRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelRecordRef.current;
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordingStartMsRef.current) / 1000)
        );
        const chunks = [...audioChunksRef.current];
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        stopRecordingTracksOnly();

        if (wasCancelled || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size < 250) {
          onToast('المقطع الصوتي قصير جداً');
          return;
        }

        setSending(true);
        try {
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > 620000) {
            onToast('حجم التسجيل الصوتي كبير جداً، حاول تسجيلاً أقصر');
            return;
          }
          await sendChatPayload({
            text: '',
            messageType: 'audio',
            mediaDataUrl: dataUrl,
            mediaName: `voice_${Date.now()}.webm`,
            audioDurationSec: durationSec,
          });
        } catch {
          onToast('تعذر حفظ المقطع الصوتي وإرساله');
        } finally {
          setSending(false);
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      setEmojiOpen(false);

      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartMsRef.current) / 1000);
        setRecordingSeconds(elapsed);
        if (elapsed >= 90 && mediaRecorderRef.current?.state === 'recording') {
          onToast('تم بلوغ الحد الأقصى للتسجيل (90 ثانية) وإرسال المقطع');
          mediaRecorderRef.current.stop();
        }
      }, 250);
    } catch {
      stopRecordingTracksOnly();
      onToast('تعذر الوصول للميكروفون، يرجى منح الإذن من المتصفح');
    }
  };

  const stopAndSendRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      cancelRecordRef.current = false;
      mediaRecorderRef.current.stop();
    }
  };

  const cancelVoiceRecording = () => {
    cancelRecordRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingTracksOnly();
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraft((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const nextValue = draft.slice(0, start) + emoji + draft.slice(end);
    setDraft(nextValue);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      const caret = start + emoji.length;
      textareaRef.current.setSelectionRange(caret, caret);
    });
  };

  const handleApplySuggestion = (text: string) => {
    setDraft(text);
    setSuggestionsOpen(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleApplyMessageTemplate = (
    text: string,
    insertMode: 'replace' | 'append'
  ) => {
    setDraft((prev) =>
      insertMode === 'append' && prev.trim() ? `${prev.trim()}\n${text}` : text
    );
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleQuoteMessage = (msg: DirectChatMessage) => {
    const senderLabel =
      msg.senderId === myUid
        ? currentUser?.displayName || settings.userName || 'أنت'
        : msg.senderName || selectedPeer?.displayName || 'عضو';

    setReplyingTo({
      messageId: msg.id,
      senderId: msg.senderId,
      senderName: senderLabel,
      text: describeMessagePreview(msg),
      messageType: msg.messageType ?? 'text',
    });
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleCopyMessage = async (msg: DirectChatMessage) => {
    const textToCopy = msg.text.trim() || describeMessagePreview(msg);
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedMsgId(msg.id);
      onToast('تم نسخ محتوى الرسالة');
      window.setTimeout(() => {
        setCopiedMsgId((curr) => (curr === msg.id ? null : curr));
      }, 1500);
    } else {
      onToast('تعذر النسخ إلى الحافظة');
    }
  };

  const scrollToQuotedMessage = (targetId: string) => {
    const node = msgRefsMap.current[targetId];
    if (!node) {
      onToast('الرسالة الأصلية غير موجودة في السجل الحالي');
      return;
    }
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(targetId);
    window.setTimeout(() => {
      setHighlightedMsgId((curr) => (curr === targetId ? null : curr));
    }, 1800);
  };

  const confirmDeleteMessage = async () => {
    if (!pendingDeleteMsg || !activeChatId) return;
    const msgToDelete = pendingDeleteMsg;
    setPendingDeleteMsg(null);
    try {
      await deleteDoc(doc(db, 'chats', activeChatId, 'messages', msgToDelete.id));
      onToast('تم حذف الرسالة بناءً على طلبك');
    } catch (err) {
      onToast('تعذر حذف الرسالة');
      try {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `chats/${activeChatId}/messages/${msgToDelete.id}`
        );
      } catch {
        // Logged
      }
    }
  };

  const renderStatusBadge = (status: MessageStatus) => {
    if (status === 'read') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-300">
          <CheckCheck className="w-3.5 h-3.5 text-cyan-300" />
          <span>مقروءة</span>
        </span>
      );
    }
    if (status === 'delivered') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-200/90">
          <CheckCheck className="w-3.5 h-3.5 text-sky-300" />
          <span>وصلت إليه</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-300/85">
        <Check className="w-3 h-3 text-slate-300" />
        <span>تم الإرسال</span>
      </span>
    );
  };

  return (
    <div className="relative h-full flex flex-col gap-4">
      {/* Lightbox Image Viewer Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full max-h-[88vh] flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-200 truncate">
                {lightboxImage.name || 'صورة من المحادثة'}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxImage.src}
                  download={lightboxImage.name || 'assem-chat-image.jpg'}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-cyan-500/35"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="w-8 h-8 rounded-xl bg-slate-900 border border-white/20 text-white hover:bg-rose-500/30 flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.name || 'صورة المحادثة'}
              className="max-h-[76vh] w-auto max-w-full rounded-2xl border border-white/20 shadow-2xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Custom 3D Confirmation Modal for Explicit Message Deletion */}
      {pendingDeleteMsg && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="cosmic-panel cosmic-panel-purple rounded-2xl max-w-md w-full p-5 space-y-4 text-right">
            <div className="flex items-center gap-2.5 text-rose-300">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h4 className="font-display font-extrabold text-base text-white">
                تأكيد حذف الرسالة نهائياً
              </h4>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              تُحفظ محادثات منصة عاصم بشكل دائم ولا تُحذف تلقائياً أبداً. هل تريد حذف هذه الرسالة من المحادثة؟
            </p>
            <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-xs text-slate-300 line-clamp-3">
              {describeMessagePreview(pendingDeleteMsg)}
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingDeleteMsg(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/20 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDeleteMessage}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white shadow-[0_0_18px_rgba(244,63,94,0.45)] cursor-pointer"
              >
                حذف نهائي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Two-View Private Chat Navigation: Either Registered Users Directory OR Dedicated Private Conversation */}
      <div className="flex-1 min-h-0 flex flex-col">
        {!selectedPeer ? (
          /* VIEW 1: Clean Directory of Unread Threads + Registered Users (No Exposed Chat Pane Below) */
          <div dir="rtl" className="flex-1 min-h-0 flex flex-col gap-3.5 max-w-4xl w-full mx-auto">
            {/* Search Bar */}
            <div
              className={
                isWA
                  ? 'bg-[#111b21] border border-[#2a3942] rounded-xl p-2 shrink-0'
                  : isFB
                  ? 'bg-[#242526] border border-[#3e4042] rounded-xl p-2 shrink-0'
                  : 'cosmic-panel cosmic-panel-cyan rounded-2xl p-2.5 shrink-0'
              }
            >
              <div
                className={
                  isWA
                    ? 'flex items-center gap-2 bg-[#202c33] rounded-lg px-3 py-2'
                    : isFB
                    ? 'flex items-center gap-2 bg-[#3a3b3c] rounded-full px-3.5 py-2'
                    : 'flex items-center gap-2 bg-slate-950/85 border border-cyan-400/40 rounded-xl px-3.5 py-2.5'
                }
              >
                <Search
                  className={`w-4 h-4 shrink-0 ${
                    isWA
                      ? 'text-[#00a884]'
                      : isFB
                      ? 'text-[#b0b3b8]'
                      : 'text-cyan-300'
                  }`}
                />
                <input
                  type="text"
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  placeholder="ابحث عن عضو مسجل لفتح محادثة خاصة..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none"
                />
                {directorySearch && (
                  <button
                    type="button"
                    onClick={() => setDirectorySearch('')}
                    aria-label="مسح البحث"
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 1. Unread Messages Section */}
            {unreadThreads.length > 0 && (
              <div
                className={
                  isWA
                    ? 'bg-[#111b21] border border-[#2a3942] rounded-xl p-3 flex flex-col gap-2 max-h-[210px] shrink-0'
                    : isFB
                    ? 'bg-[#242526] border border-[#3e4042] rounded-xl p-3 flex flex-col gap-2 max-h-[210px] shrink-0'
                    : 'cosmic-panel cosmic-panel-gold rounded-2xl p-3.5 flex flex-col gap-2.5 max-h-[220px] shrink-0'
                }
              >
                <div
                  className={`flex items-center justify-between pb-2 border-b ${
                    isWA
                      ? 'border-[#2a3942]'
                      : isFB
                      ? 'border-[#3e4042]'
                      : 'border-amber-400/25'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MessageCircle
                      className={`w-4 h-4 ${
                        isWA
                          ? 'text-[#00a884]'
                          : isFB
                          ? 'text-[#1877f2]'
                          : 'text-amber-300'
                      }`}
                    />
                    <h3 className="font-display font-extrabold text-sm text-white">
                      الرسائل غير المقروءة
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      isWA
                        ? 'bg-[#00a884] text-[#111b21]'
                        : isFB
                        ? 'bg-[#1877f2] text-white'
                        : 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                    }`}
                  >
                    {unreadThreads.reduce((sum, t) => sum + t.unreadCount, 0)}
                  </span>
                </div>

                <div className="overflow-y-auto cosmic-scroll space-y-1.5 pr-0.5">
                  {unreadThreads.map((t) => (
                    <button
                      key={t.chatId}
                      type="button"
                      onClick={() => onSelectPeer(t.peerId)}
                      className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border bg-slate-950/75 border-amber-400/35 hover:border-amber-300 text-right transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar size="sm" photoUrl={t.peerPhoto} />
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
                            {t.peerName}
                          </p>
                          <p className="text-[11px] text-amber-100/85 truncate">
                            {t.lastMessageText || 'رسالة جديدة'}
                          </p>
                        </div>
                      </div>
                      <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0 shadow">
                        {t.unreadCount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Registered Users Directory Cards (Click any card to enter Private Chat Window) */}
            <div
              className={
                isWA
                  ? 'bg-[#111b21] border border-[#2a3942] rounded-xl p-3.5 flex-1 min-h-[260px] flex flex-col gap-3'
                  : isFB
                  ? 'bg-[#242526] border border-[#3e4042] rounded-xl p-3.5 flex-1 min-h-[260px] flex flex-col gap-3'
                  : 'cosmic-panel cosmic-panel-cyan rounded-2xl p-4 flex-1 min-h-[260px] flex flex-col gap-3'
              }
            >
              <div
                className={`flex items-center justify-between pb-2.5 shrink-0 border-b ${
                  isWA
                    ? 'border-[#2a3942]'
                    : isFB
                    ? 'border-[#3e4042]'
                    : 'border-cyan-400/25'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Users
                    className={`w-4 h-4 ${
                      isWA
                        ? 'text-[#00a884]'
                        : isFB
                        ? 'text-[#1877f2]'
                        : 'text-cyan-300'
                    }`}
                  />
                  <div>
                    <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                      المستخدمون المسجلون
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      اضغط على اسم أي مستخدم لفتح نافذة محادثة خاصة وسرية معه
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold tabular-nums px-2.5 py-1 rounded-full ${
                    isWA
                      ? 'bg-[#00a884]/15 text-[#00a884]'
                      : isFB
                      ? 'bg-[#45bd62]/15 text-[#45bd62]'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                  }`}
                >
                  {visibleUsers.filter((u) => u.isOnline).length} متصل
                </span>
              </div>

              <div className="flex-1 overflow-y-auto cosmic-scroll pr-0.5">
                {visibleUsers.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <UserCheck className="w-10 h-10 text-cyan-400/60 mx-auto" />
                    <p className="text-xs sm:text-sm text-slate-300">
                      لا يوجد مستخدمون آخرون مطابقون حالياً. عند تسجيل أعضاء جدد سيظهرون هنا فوراً.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {visibleUsers.map((user) => {
                      const chatId = myUid ? buildChatId(myUid, user.uid) : '';
                      const thread = chatThreads.find((t) => t.chatId === chatId);
                      const unreadForMe = thread
                        ? thread.userA === myUid
                          ? thread.unreadForA
                          : thread.unreadForB
                        : 0;

                      return (
                        <button
                          key={user.uid}
                          type="button"
                          onClick={() => onSelectPeer(user.uid)}
                          className={`w-full flex items-center justify-between gap-2.5 p-3 rounded-2xl border-2 text-right transition-all cursor-pointer group ${
                            isWA
                              ? 'bg-[#202c33] border-[#2a3942] hover:border-[#00a884]'
                              : isFB
                              ? 'bg-[#3a3b3c]/75 border-[#4e4f50] hover:border-[#1877f2]'
                              : 'bg-slate-950/75 border-cyan-400/25 hover:border-cyan-300/75 hover:bg-slate-900/95'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
                              <UserAvatar
                                size="md"
                                withCrown={user.showCrown}
                                photoUrl={user.photoDataUrl}
                              />
                              <span
                                className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-950 ${
                                  user.isOnline
                                    ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                                    : 'bg-slate-500'
                                }`}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-display font-bold text-sm text-white truncate">
                                {user.displayName}
                              </p>
                              <p className="text-[11px] truncate">
                                {user.isOnline ? (
                                  <span className="text-emerald-300 font-semibold">
                                    {user.onlineStatus || 'متصل الآن'}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">
                                    {user.role || 'عضو مسجل'} • غير متصل
                                  </span>
                                )}
                              </p>
                              {thread?.lastMessageText && (
                                <p className="text-[10.5px] text-slate-400 truncate mt-0.5">
                                  {thread.lastMessageText}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {unreadForMe > 0 && (
                              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                                {unreadForMe}
                              </span>
                            )}
                            <span
                              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors ${
                                isWA
                                  ? 'bg-[#00a884]/20 text-[#00a884] group-hover:bg-[#00a884] group-hover:text-[#111b21]'
                                  : isFB
                                  ? 'bg-[#1877f2]/20 text-[#8bb9fe] group-hover:bg-[#1877f2] group-hover:text-white'
                                  : 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/35 group-hover:bg-cyan-500/30'
                              }`}
                            >
                              مراسلة
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* VIEW 2: Dedicated Private 1-on-1 Conversation Window with Clear Back Button */
          <section
            dir="rtl"
            className={
              isWA
                ? 'flex-1 bg-[#0b141a] border border-[#2a3942] rounded-xl flex flex-col overflow-visible min-h-[460px]'
                : isFB
                ? 'flex-1 bg-[#242526] border border-[#3e4042] rounded-xl flex flex-col overflow-visible min-h-[460px]'
                : 'flex-1 cosmic-panel cosmic-panel-purple rounded-2xl flex flex-col overflow-visible min-h-[460px]'
            }
          >
            {/* Active Conversation Header with Clear Back-to-Users Button */}
            <div
              className={`flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-3 border-b shrink-0 ${
                isWA
                  ? 'bg-[#202c33] border-[#2a3942] rounded-t-xl'
                  : isFB
                  ? 'bg-[#242526] border-[#3e4042] rounded-t-xl'
                  : 'border-purple-400/30 bg-slate-950/75 rounded-t-2xl'
              }`}
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectPeer(null)}
                  title="العودة إلى قائمة المستخدمين"
                  aria-label="العودة إلى قائمة المستخدمين"
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer shrink-0 transition-colors ${
                    isWA
                      ? 'bg-[#111b21] hover:bg-[#2a3942] border-[#2a3942] text-[#00a884]'
                      : isFB
                      ? 'bg-[#3a3b3c] hover:bg-[#4e4f50] border-[#4e4f50] text-white'
                      : 'bg-slate-900 hover:bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  }`}
                >
                  <ArrowRight className="w-4 h-4" />
                  <span className="hidden sm:inline">العودة للقائمة</span>
                </button>

                <div className="relative shrink-0">
                  <UserAvatar
                    size="md"
                    withCrown={selectedPeer.showCrown}
                    photoUrl={selectedPeer.photoDataUrl}
                  />
                  <span
                    className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-950 ${
                      selectedPeer.isOnline
                        ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                        : 'bg-slate-500'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                    {selectedPeer.displayName}
                  </h3>
                  <p className="text-xs truncate">
                    {selectedPeer.isOnline ? (
                      <span className="text-emerald-300 font-semibold">
                        {selectedPeer.onlineStatus || 'متصل الآن'}
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {selectedPeer.lastSeenMs
                          ? `آخر ظهور ${formatArabicTime(selectedPeer.lastSeenMs)}`
                          : 'غير متصل حالياً'}
                      </span>
                    )}
                  </p>
                </div>
              </div>

                {/* Header Actions: Reply Suggestions + Voice & Video Call */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSuggestionsOpen((prev) => {
                        if (!prev) setSuggestionVariant((v) => v + 1);
                        return !prev;
                      })
                    }
                    title="اقتراحات ردود مناسبة لآخر رسالة واردة"
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      suggestionsOpen
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                        : isWA
                        ? 'bg-[#2a3942] border-[#374248] text-[#e9edef] hover:border-[#00a884]'
                        : isFB
                        ? 'bg-[#3a3b3c] border-[#4e4f50] text-white hover:border-[#1877f2]'
                        : 'bg-slate-900/95 hover:bg-amber-500/15 border-amber-400/50 text-amber-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span className="hidden md:inline">اقتراحات ردود</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartCall(selectedPeer, 'audio')}
                    disabled={selectedPeer.allowIncomingCalls === 'none'}
                    title={
                      selectedPeer.allowIncomingCalls === 'none'
                        ? 'هذا العضو لا يستقبل مكالمات حالياً'
                        : 'إجراء مكالمة صوتية حقيقية'
                    }
                    className="btn-3d-cyan flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-900/95 hover:bg-cyan-500/25 border-2 border-cyan-400/60 text-cyan-100 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <Phone className="w-4 h-4 text-cyan-300" />
                    <span className="hidden sm:inline">مكالمة صوتية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartCall(selectedPeer, 'video')}
                    disabled={selectedPeer.allowIncomingCalls === 'none'}
                    title={
                      selectedPeer.allowIncomingCalls === 'none'
                        ? 'هذا العضو لا يستقبل مكالمات حالياً'
                        : 'إجراء مكالمة فيديو حقيقية'
                    }
                    className="btn-3d-purple flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600/80 to-indigo-600/80 hover:from-purple-500 hover:to-indigo-500 border-2 border-purple-300/60 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span className="hidden sm:inline">مكالمة فيديو</span>
                  </button>
                </div>
              </div>

              {/* Chronological Persistent Messages Area */}
              <div
                className={`flex-1 overflow-y-auto cosmic-scroll p-4 space-y-3 ${
                  isWA
                    ? 'bg-[#0b141a]'
                    : isFB
                    ? 'bg-[#18191a]'
                    : 'bg-slate-950/35'
                }`}
              >
                {loadingMsgs ? (
                  <div className="text-center py-8 text-xs text-cyan-200/80">
                    جاري مزامنة سجل المحادثة الدائم...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <p className="font-display font-bold text-sm text-sky-100">
                      ابدأ أول محادثة مع {selectedPeer.displayName}
                    </p>
                    <p className="text-xs text-slate-400">
                      يمكنك إرسال النصوص والصور والرسائل الصوتية، مع حفظ دائم لجميع المحادثات.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === myUid;
                    const isHighlighted = highlightedMsgId === msg.id;
                    const isCopied = copiedMsgId === msg.id;
                    const bubbleClass = isWA
                      ? isMine
                        ? 'bg-[#005c4b] border-[#02735e] text-[#e9edef] rounded-tr-sm'
                        : 'bg-[#202c33] border-[#2a3942] text-[#e9edef] rounded-tl-sm'
                      : isFB
                      ? isMine
                        ? 'bg-[#0084ff] border-[#1877f2] text-white rounded-tr-sm'
                        : 'bg-[#3e4042] border-[#4e4f50] text-[#e4e6eb] rounded-tl-sm'
                      : isMine
                      ? 'bg-gradient-to-br from-cyan-900/75 via-indigo-900/75 to-slate-950/90 border-cyan-400/55 text-white rounded-tr-sm'
                      : 'bg-gradient-to-br from-purple-950/80 via-slate-900/90 to-slate-950/95 border-purple-400/45 text-slate-100 rounded-tl-sm';

                    return (
                      <div
                        key={msg.id}
                        ref={(el) => {
                          msgRefsMap.current[msg.id] = el;
                        }}
                        className={`flex flex-col ${
                          isMine ? 'items-start' : 'items-end'
                        }`}
                      >
                        <div
                          className={`group relative max-w-[85%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 border shadow-lg transition-all duration-300 ${bubbleClass} ${
                            isHighlighted
                              ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.55)] scale-[1.01]'
                              : ''
                          }`}
                        >
                          {/* Quoted Original Message Block */}
                          {msg.replyTo && (
                            <button
                              type="button"
                              onClick={() =>
                                scrollToQuotedMessage(msg.replyTo!.messageId)
                              }
                              className="w-full text-right mb-2 rounded-xl bg-black/25 hover:bg-black/35 border-r-4 border-amber-300 px-2.5 py-1.5 transition-colors cursor-pointer"
                            >
                              <p className="text-[10px] font-extrabold text-amber-300 truncate">
                                {msg.replyTo.senderName}
                              </p>
                              <p className="text-[11px] text-slate-200/90 line-clamp-2 break-words">
                                {msg.replyTo.text}
                              </p>
                            </button>
                          )}

                          {/* Image Attachment */}
                          {msg.messageType === 'image' && msg.mediaDataUrl && (
                            <div className="mb-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    src: msg.mediaDataUrl!,
                                    name: msg.mediaName,
                                  })
                                }
                                className="block rounded-xl overflow-hidden border border-white/15 hover:border-cyan-300/70 transition-all cursor-pointer"
                              >
                                <img
                                  src={msg.mediaDataUrl}
                                  alt={msg.mediaName || 'صورة مرسلة'}
                                  className="max-h-64 w-auto max-w-full object-cover"
                                />
                              </button>
                            </div>
                          )}

                          {/* Audio Voice Note */}
                          {msg.messageType === 'audio' && msg.mediaDataUrl && (
                            <ChatAudioMessage
                              src={msg.mediaDataUrl}
                              durationSec={msg.audioDurationSec}
                              isMine={isMine}
                              variant={variant}
                            />
                          )}

                          {/* Video Clip Attachment */}
                          {msg.messageType === 'video' && msg.mediaDataUrl && (
                            <div className="mb-1.5 rounded-xl overflow-hidden border border-white/15 bg-black">
                              <video
                                src={msg.mediaDataUrl}
                                controls
                                playsInline
                                preload="metadata"
                                className="max-h-64 w-full object-contain"
                              />
                            </div>
                          )}

                          {/* Text / Caption */}
                          {msg.text.trim() !== '' && (
                            <p
                              className="leading-relaxed whitespace-pre-wrap break-words"
                              style={{ fontSize: `${settings.chatFontSize}px` }}
                            >
                              {msg.text}
                            </p>
                          )}

                          {/* Footer: Timestamp, Status Badge & Quick Actions (Reply / Copy / Delete) */}
                          <div className="flex items-center justify-between gap-4 mt-1.5 pt-1 border-t border-white/10">
                            <span className="text-[10px] text-slate-200/80 tabular-nums">
                              {formatArabicTime(msg.createdAtMs)}
                            </span>

                            <div className="flex items-center gap-2">
                              {isMine && renderStatusBadge(msg.status)}

                              <button
                                type="button"
                                onClick={() => handleQuoteMessage(msg)}
                                title="رد مقتبس"
                                aria-label="رد مقتبس"
                                className="opacity-70 group-hover:opacity-100 hover:text-amber-300 text-slate-200 transition-opacity cursor-pointer"
                              >
                                <Reply className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleCopyMessage(msg)}
                                title="نسخ الرسالة"
                                aria-label="نسخ الرسالة"
                                className={`opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer ${
                                  isCopied
                                    ? 'text-emerald-300 opacity-100'
                                    : 'text-slate-200 hover:text-cyan-300'
                                }`}
                              >
                                {isCopied ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setWaShareText(msg.text.trim() || describeMessagePreview(msg))
                                }
                                title="إرسال إلى واتساب"
                                aria-label="إرسال إلى واتساب"
                                className="opacity-65 group-hover:opacity-100 hover:text-emerald-300 text-slate-200 transition-opacity cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setPendingDeleteMsg(msg)}
                                title="حذف الرسالة"
                                aria-label="حذف الرسالة"
                                className="opacity-65 group-hover:opacity-100 hover:text-rose-300 text-slate-200 transition-opacity cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer Area + Floating Popovers */}
              <div
                ref={composerWrapperRef}
                className={`relative border-t shrink-0 ${
                  isWA
                    ? 'bg-[#202c33] border-[#2a3942] rounded-b-xl'
                    : isFB
                    ? 'bg-[#242526] border-[#3e4042] rounded-b-xl'
                    : 'border-purple-400/25 bg-slate-950/85 rounded-b-2xl'
                }`}
              >
                {/* Emoji Picker Popover */}
                <EmojiPickerPopover
                  isOpen={emojiOpen}
                  variant={variant}
                  onSelectEmoji={handleInsertEmoji}
                  onClose={() => setEmojiOpen(false)}
                />

                {/* Smart Reply Suggestions Bar ("اقتراحات ردود") */}
                {suggestionsOpen && (
                  <div
                    className={`px-3 py-2.5 border-b space-y-2 ${
                      isWA
                        ? 'bg-[#111b21] border-[#2a3942]'
                        : isFB
                        ? 'bg-[#18191a] border-[#3e4042]'
                        : 'bg-slate-950/90 border-amber-400/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="text-[11px] font-extrabold text-amber-200 shrink-0">
                          اقتراحات ردود ذكية
                        </span>
                        {lastIncomingMsg && (
                          <span className="text-[10px] text-slate-400 truncate">
                            • بناءً على: «{describeMessagePreview(lastIncomingMsg).slice(0, 42)}»
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSuggestionVariant((v) => v + 1)}
                          title="توليد اقتراحات أخرى"
                          className="px-2 py-1 rounded-lg bg-slate-900/90 border border-white/15 hover:border-amber-300/60 text-[10px] font-bold text-amber-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>تبديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSuggestionsOpen(false)}
                          aria-label="إغلاق الاقتراحات"
                          className="w-6 h-6 rounded-lg bg-slate-900/90 hover:bg-rose-500/25 text-slate-300 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {smartSuggestions.map((suggestion, idx) => (
                        <button
                          key={`${suggestionVariant}-${idx}`}
                          type="button"
                          onClick={() => handleApplySuggestion(suggestion)}
                          className={
                            isWA
                              ? 'px-3 py-1.5 rounded-xl bg-[#202c33] hover:bg-[#00a884]/25 border border-[#2a3942] hover:border-[#00a884] text-xs text-[#e9edef] text-right cursor-pointer transition-colors'
                              : isFB
                              ? 'px-3 py-1.5 rounded-xl bg-[#3a3b3c] hover:bg-[#1877f2]/30 border border-[#4e4f50] hover:border-[#1877f2] text-xs text-white text-right cursor-pointer transition-colors'
                              : 'px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-cyan-500/20 border border-cyan-400/35 hover:border-amber-300/75 text-xs text-sky-100 text-right cursor-pointer transition-colors'
                          }
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quoted Reply Preview Bar */}
                {replyingTo && (
                  <div className="px-3 pt-2.5">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/90 border border-amber-400/45 border-r-4 border-r-amber-300 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-amber-300 flex items-center gap-1">
                          <Reply className="w-3 h-3" />
                          <span>الرد على {replyingTo.senderName}</span>
                        </p>
                        <p className="text-xs text-slate-200 truncate">
                          {replyingTo.text}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(null)}
                        aria-label="إلغاء الاقتباس"
                        className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-500/25 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Pending Media (Image or Video) Preview Bar */}
                {pendingMedia && (
                  <div className="px-3 pt-2.5">
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/90 border border-cyan-400/45 px-3 py-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {pendingMedia.kind === 'video' ? (
                          <video
                            src={pendingMedia.previewUrl}
                            muted
                            playsInline
                            className="w-16 h-12 rounded-lg object-cover border border-white/20 shrink-0 bg-black"
                          />
                        ) : (
                          <img
                            src={pendingMedia.previewUrl}
                            alt="معاينة الصورة المحددة"
                            className="w-12 h-12 rounded-lg object-cover border border-white/20 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-cyan-200 truncate">
                            {pendingMedia.file.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {pendingMedia.kind === 'video'
                              ? 'فيديو إبداعي جاهز للإرسال'
                              : 'جاهزة للإرسال — يمكنك إضافة تعليق نصي أدناه'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingMedia(null)}
                        aria-label="إزالة المرفق"
                        className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-500/25 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Hidden Image/Video File Input */}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={handlePickImage}
                  className="hidden"
                />

                {/* Active Voice Recording Strip OR Text/Media Composer */}
                {isRecording ? (
                  <div className="p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-3 h-3 rounded-full bg-rose-500 animate-pulse shadow-[0_0_12px_#f43f5e] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-rose-200 tabular-nums">
                        جاري التسجيل... {formatDurationClock(recordingSeconds)}
                      </span>
                      <span className="hidden sm:inline text-[11px] text-slate-400">
                        (الحد الأقصى 01:30)
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={cancelVoiceRecording}
                        className="px-3 py-2 rounded-xl bg-slate-900 border border-white/20 hover:border-rose-400/60 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 text-rose-300" />
                        <span>إلغاء</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopAndSendRecording}
                        className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-display font-extrabold text-xs inline-flex items-center gap-1.5 shadow-[0_0_18px_rgba(16,185,129,0.45)] cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>إرسال الصوت</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendMessage}
                    className="p-3 space-y-2"
                  >
                    <WritingSuggestionsModal
                      isOpen={messageSuggestionsOpen}
                      mode="message"
                      variant={variant}
                      onSelectSuggestion={handleApplyMessageTemplate}
                      onClose={() => setMessageSuggestionsOpen(false)}
                    />

                    {/* Toolbar Row: Emoji, Image, Mic, Message Suggestions, Quick Replies */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEmojiOpen((prev) => !prev)}
                        title="لوحة الإيموجي"
                        aria-label="لوحة الإيموجي"
                        className={`h-8 px-2.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
                          emojiOpen
                            ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                            : 'bg-slate-900/90 border-white/15 hover:border-amber-300/60 text-slate-200 hover:text-amber-200'
                        }`}
                      >
                        <Smile className="w-3.5 h-3.5" />
                        <span className="text-[11px] font-bold">إيموجي</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        title="إرسال صورة"
                        aria-label="إرسال صورة"
                        disabled={sending}
                        className="h-8 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-cyan-300/60 text-slate-200 hover:text-cyan-200 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-cyan-300" />
                        <span className="text-[11px] font-bold">صورة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void startVoiceRecording()}
                        title="تسجيل رسالة صوتية"
                        aria-label="تسجيل رسالة صوتية"
                        disabled={sending}
                        className="h-8 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-rose-400/60 text-slate-200 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45"
                      >
                        <Mic className="w-3.5 h-3.5 text-rose-300" />
                        <span className="text-[11px] font-bold">صوت</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMessageSuggestionsOpen(true)}
                        title="اقتراحات رسائل مصنفة"
                        aria-label="اقتراحات رسائل"
                        className={`h-8 px-2.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
                          messageSuggestionsOpen
                            ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100'
                            : 'bg-cyan-500/15 border-cyan-400/45 hover:bg-cyan-500/25 text-cyan-100'
                        }`}
                      >
                        <Wand2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span className="text-[11px] font-bold whitespace-nowrap">
                          اقتراحات رسائل
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSuggestionsOpen((prev) => {
                            if (!prev) setSuggestionVariant((v) => v + 1);
                            return !prev;
                          })
                        }
                        title="اقتراحات ردود"
                        aria-label="اقتراحات ردود"
                        className={`h-8 px-2.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors md:hidden ${
                          suggestionsOpen
                            ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                            : 'bg-slate-900/90 border-white/15 text-amber-200'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span className="text-[11px] font-bold whitespace-nowrap">
                          اقتراحات ردود
                        </span>
                      </button>
                    </div>

                    {/* Input + Send Row */}
                    <div className="flex items-end gap-2">
                      <textarea
                        ref={textareaRef}
                        rows={1}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            settings.enterToSend &&
                            e.key === 'Enter' &&
                            !e.shiftKey
                          ) {
                            e.preventDefault();
                            void handleSendMessage();
                          }
                        }}
                        placeholder={
                          pendingMedia
                            ? pendingMedia.kind === 'video'
                              ? 'أضف تعليقاً على الفيديو (اختياري)...'
                              : 'أضف تعليقاً على الصورة (اختياري)...'
                            : `اكتب رسالة خاصة إلى ${selectedPeer.displayName}...`
                        }
                        className={
                          isWA
                            ? 'flex-1 bg-[#2a3942] border border-[#374248] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none resize-none max-h-28 min-w-0'
                            : isFB
                            ? 'flex-1 bg-[#3a3b3c] border border-[#4e4f50] rounded-full px-4 py-2 text-sm text-white placeholder:text-slate-400 outline-none resize-none max-h-28 min-w-0'
                            : 'flex-1 bg-slate-900/90 border-2 border-cyan-400/40 focus:border-amber-300/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none resize-none max-h-28 min-w-0'
                        }
                      />

                      <button
                        type="submit"
                        disabled={(!draft.trim() && !pendingMedia) || sending}
                        className={
                          isWA
                            ? 'px-4 py-2.5 rounded-xl bg-[#00a884] hover:bg-[#06cf9c] text-[#111b21] font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0'
                            : isFB
                            ? 'px-4 py-2.5 rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0'
                            : 'shimmer-sweep btn-3d-gold px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 text-slate-950 font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0'
                        }
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {sending ? 'جاري الإرسال...' : 'إرسال'}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
          </section>
        )}
      </div>
      <QuickWhatsAppModal
        open={waShareText !== null}
        initialMessage={waShareText || ''}
        title="إرسال الرسالة إلى واتساب"
        onClose={() => setWaShareText(null)}
      />
    </div>
  );
};
