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
  Clock,
  Copy,
  Download,
  Image as ImageIcon,
  Lock,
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
  UserMinus,
  UserPlus,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../../firebase';
import { QuickWhatsAppModal } from '../QuickWhatsAppModal';
import { InviteFriendsModal } from '../InviteFriendsModal';
import {
  fetchFreshRegisteredUsers,
  getPresenceBadge,
  getRequestRecordForPeer,
  loadAllKnownUsersForever,
  loadSocialRequestsMap,
  mergeAllKnownUsers,
  mergeAndPersistKnownUsers,
  resolvePeerChatGate,
  syncRequestsFromChatThreads,
  updateCrossUserRequest,
  type SocialRequestRecord,
} from '../../utils/presenceAndRequests';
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
import { UniversalVideoPlayer } from '../UniversalVideoPlayer';
import {
  MAX_CLOUD_VIDEO_BYTES,
  extractVideoPosterFromBlob,
  isLikelyVideoFile,
  uploadVideoToCloudChunks,
} from '../../utils/cloudVideoSync';
import { saveLocalMediaBlob } from '../../utils/mediaStorage';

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
  const [directoryTab, setDirectoryTab] = useState<'all' | 'friends' | 'requests'>('all');
  const [presenceFilter, setPresenceFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [refreshingUsers, setRefreshingUsers] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(null);
  const [refreshedUsers, setRefreshedUsers] = useState<RegisteredUser[]>([]);
  const [socialRequests, setSocialRequests] = useState<
    Record<string, SocialRequestRecord>
  >(() => loadSocialRequestsMap());

  // Keep friend/message requests 100% synced from real-time Firestore chatThreads
  useEffect(() => {
    if (!myUid) return;
    setSocialRequests(syncRequestsFromChatThreads(myUid, chatThreads));
  }, [myUid, chatThreads]);

  // Automatically discover ALL existing/old registered users (even offline) on mount for new users
  useEffect(() => {
    if (!myUid || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    let active = true;
    void fetchFreshRegisteredUsers()
      .then((fresh) => {
        if (!active || fresh.length === 0) return;
        const persisted = mergeAndPersistKnownUsers(
          [...loadAllKnownUsersForever(), ...registeredUsers],
          fresh
        );
        setRefreshedUsers(persisted);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myUid]);

  // All registered users EVER seen (NEVER hidden! Logged-out/inactive users stay visible forever)
  const allKnownUsers = useMemo(() => {
    return mergeAllKnownUsers(
      [...loadAllKnownUsersForever(), ...registeredUsers, ...refreshedUsers],
      chatThreads,
      myUid
    ).sort(
      (a, b) =>
        Number(getPresenceBadge(b).active) - Number(getPresenceBadge(a).active)
    );
  }, [registeredUsers, refreshedUsers, chatThreads, myUid]);

  // Dedicated mutually accepted Friends List
  const friendsList = useMemo(() => {
    return allKnownUsers.filter(
      (u) => getRequestRecordForPeer(socialRequests, u.uid).friendStatus === 'friends'
    );
  }, [allKnownUsers, socialRequests]);

  // Incoming Friend & Message Requests waiting for MY decision
  const incomingRequests = useMemo(() => {
    const items: Array<{
      user: RegisteredUser;
      friendPending: boolean;
      messagePending: boolean;
    }> = [];
    for (const u of allKnownUsers) {
      const rec = getRequestRecordForPeer(socialRequests, u.uid);
      const friendPending = rec.friendStatus === 'received';
      const messagePending = rec.messageReqStatus === 'received';
      if (friendPending || messagePending) {
        items.push({ user: u, friendPending, messagePending });
      }
    }
    return items;
  }, [allKnownUsers, socialRequests]);

  const incomingRequestsCount = useMemo(
    () =>
      incomingRequests.reduce(
        (acc, it) => acc + (it.friendPending ? 1 : 0) + (it.messagePending ? 1 : 0),
        0
      ),
    [incomingRequests]
  );

  // Filtered directory users for search & presence filter
  const visibleUsers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    let base = directoryTab === 'friends' ? friendsList : allKnownUsers;
    if (directoryTab === 'all' && presenceFilter !== 'all') {
      base = base.filter((u) =>
        presenceFilter === 'online'
          ? getPresenceBadge(u).active
          : !getPresenceBadge(u).active
      );
    }
    if (!q) return base;
    return base.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        (u.role ?? '').toLowerCase().includes(q) ||
        (u.bio ?? '').toLowerCase().includes(q)
    );
  }, [allKnownUsers, friendsList, directoryTab, directorySearch, presenceFilter]);

  const handleRefreshUsersDirectory = async () => {
    setRefreshingUsers(true);
    try {
      const fresh = await fetchFreshRegisteredUsers();
      if (fresh.length > 0) {
        const persisted = mergeAndPersistKnownUsers(registeredUsers, fresh);
        setRefreshedUsers(persisted);
      }
      const merged = mergeAllKnownUsers(
        [...loadAllKnownUsersForever(), ...registeredUsers, ...fresh],
        chatThreads,
        myUid
      );
      const activeCount = merged.filter((u) => getPresenceBadge(u).active).length;
      const inactiveCount = merged.length - activeCount;
      onToast(
        `تم تحديث المستخدمين: ${activeCount} متصل الآن • ${inactiveCount} غير نشط`
      );
    } catch {
      onToast('تعذر الاتصال للتحديث — القائمة المحفوظة معروضة بالكامل');
    } finally {
      setRefreshingUsers(false);
    }
  };

  const handleToggleSocialRequest = async (
    peer: RegisteredUser,
    kind: 'friend' | 'message',
    action: 'send' | 'accept' | 'reject' | 'cancel'
  ) => {
    const updated = await updateCrossUserRequest({
      myUid: myUid || `offline_${settings.userName || 'user'}`,
      myName: currentUser?.displayName || settings.userName || 'عضو عاصم',
      myPhoto: currentUser?.photoUrl || settings.photoUrl,
      peer,
      kind,
      action,
    });
    setSocialRequests((prev) => ({ ...prev, [peer.uid]: updated }));
    if (kind === 'friend') {
      onToast(
        action === 'send'
          ? `تم إرسال طلب صداقة إلى ${peer.displayName} — سيظهر في قائمة الأصدقاء بعد موافقته`
          : action === 'accept'
          ? `أصبحتما أصدقاء الآن! تمت إضافة ${peer.displayName} إلى قائمة الأصدقاء`
          : action === 'reject'
          ? `تم رفض طلب الصداقة من ${peer.displayName}`
          : 'تم إلغاء طلب الصداقة'
      );
    } else {
      onToast(
        action === 'send'
          ? `تم إرسال طلب مراسلة إلى ${peer.displayName} — لن تُرسل أي رسالة حتى يوافق`
          : action === 'accept'
          ? `تم قبول طلب المراسلة مع ${peer.displayName} — يمكنك الآن المراسلة بحرية`
          : action === 'reject'
          ? `تم رفض طلب المراسلة من ${peer.displayName}`
          : 'تم إلغاء طلب المراسلة'
      );
      // Only auto-open the chat freely once accepted (never bypass pending approval!)
      if (action === 'accept') {
        onSelectPeer(peer.uid);
      }
    }
  };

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
    const fromKnown = allKnownUsers.find((u) => u.uid === selectedPeerId);
    if (fromKnown) return fromKnown;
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
  }, [selectedPeerId, allKnownUsers, registeredUsers, chatThreads]);

  const activeChatId = useMemo(() => {
    if (!myUid || !selectedPeerId || myUid === selectedPeerId) return null;
    return buildChatId(myUid, selectedPeerId);
  }, [myUid, selectedPeerId]);

  const activeThread = useMemo(() => {
    if (!activeChatId) return null;
    return chatThreads.find((t) => t.chatId === activeChatId) ?? null;
  }, [chatThreads, activeChatId]);

  const selectedPeerReq = useMemo(
    () =>
      selectedPeer
        ? getRequestRecordForPeer(socialRequests, selectedPeer.uid)
        : getRequestRecordForPeer({}, ''),
    [selectedPeer, socialRequests]
  );

  // Strict real-time approval gate before ANY message can be sent
  const chatGate = useMemo(
    () =>
      selectedPeer
        ? resolvePeerChatGate(
            myUid,
            selectedPeer.uid,
            activeThread,
            selectedPeerReq,
            messages.length
          )
        : { canSend: false, status: 'none' as const },
    [myUid, selectedPeer, activeThread, selectedPeerReq, messages.length]
  );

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
            mediaPosterUrl:
              typeof data.mediaPosterUrl === 'string' ? data.mediaPosterUrl : undefined,
            mediaName:
              typeof data.mediaName === 'string' ? data.mediaName : undefined,
            mediaMimeType:
              typeof data.mediaMimeType === 'string' ? data.mediaMimeType : undefined,
            mediaChunkCount:
              typeof data.mediaChunkCount === 'number' ? data.mediaChunkCount : undefined,
            mediaSizeBytes:
              typeof data.mediaSizeBytes === 'number' ? data.mediaSizeBytes : undefined,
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
            currentThread.messageRequestStatus !== 'pending' &&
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
    msgId?: string;
    text: string;
    messageType: ChatMessageType;
    mediaDataUrl?: string;
    mediaPosterUrl?: string;
    mediaName?: string;
    mediaMimeType?: string;
    mediaChunkCount?: number;
    mediaSizeBytes?: number;
    audioDurationSec?: number;
  }) => {
    if (!selectedPeer || !myUid) return false;
    // STRICT GATE: Block ALL outgoing messages until the OTHER party accepts the message request
    if (!chatGate.canSend) {
      onToast(
        chatGate.status === 'sent_pending'
          ? `لا يمكن الإرسال حتى يوافق ${selectedPeer.displayName} على طلب المراسلة`
          : chatGate.status === 'received_pending'
          ? 'يرجى قبول طلب المراسلة أولاً لبدء المحادثة'
          : 'أرسل طلب مراسلة أولاً وانتظر موافقة الطرف الآخر'
      );
      return false;
    }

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
    const msgId =
      payload.msgId || `msg_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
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
    if (payload.mediaPosterUrl && payload.mediaPosterUrl.length <= 135000) {
      baseMsgDoc.mediaPosterUrl = payload.mediaPosterUrl;
    }
    if (payload.mediaName) baseMsgDoc.mediaName = payload.mediaName.slice(0, 140);
    if (payload.mediaMimeType) baseMsgDoc.mediaMimeType = payload.mediaMimeType;
    if (typeof payload.mediaChunkCount === 'number' && payload.mediaChunkCount > 0) {
      baseMsgDoc.mediaChunkCount = payload.mediaChunkCount;
    }
    if (typeof payload.mediaSizeBytes === 'number' && payload.mediaSizeBytes > 0) {
      baseMsgDoc.mediaSizeBytes = payload.mediaSizeBytes;
    }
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
        mediaPosterUrl: payload.mediaPosterUrl,
        mediaName: payload.mediaName?.slice(0, 140),
        mediaMimeType: payload.mediaMimeType,
        mediaChunkCount: payload.mediaChunkCount,
        mediaSizeBytes: payload.mediaSizeBytes,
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
        if (!chatGate.canSend) {
          onToast(
            chatGate.status === 'sent_pending'
              ? `لا يمكن الإرسال حتى يوافق ${selectedPeer.displayName} على طلب المراسلة`
              : chatGate.status === 'received_pending'
              ? 'يرجى قبول طلب المراسلة أولاً لبدء المحادثة'
              : 'أرسل طلب مراسلة أولاً وانتظر موافقة الطرف الآخر'
          );
          return;
        }
        const videoFile = pendingMedia.file;
        const fileName = videoFile.name || 'video.mp4';
        if (videoFile.size > MAX_CLOUD_VIDEO_BYTES) {
          onToast('الحد الأقصى لإرسال الفيديو في الدردشة هو 20 ميجابايت');
          return;
        }
        const activeUid = auth.currentUser?.uid || myUid;
        const chatId = buildChatId(activeUid, selectedPeer.uid);
        const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        let ok = false;
        if (auth.currentUser && navigator.onLine) {
          setVideoUploadProgress(4);
          onToast('جاري تجهيز ورفع الفيديو ليشتغل بسلاسة عند المستلم…');
          // Ensure parent chat document exists BEFORE uploading chunks so security rules always verify participants
          if (!activeThreadRef.current) {
            try {
              const isMyUserA = activeUid < selectedPeer.uid;
              const senderDisplayName = (currentUser?.displayName || settings.userName || 'مستخدم').slice(0, 80);
              const peerDisplayName = (selectedPeer.displayName || 'مستخدم').slice(0, 80);
              await setDoc(
                doc(db, 'chats', chatId),
                {
                  chatId,
                  userA: isMyUserA ? activeUid : selectedPeer.uid,
                  userB: isMyUserA ? selectedPeer.uid : activeUid,
                  userAName: isMyUserA ? senderDisplayName : peerDisplayName,
                  userBName: isMyUserA ? peerDisplayName : senderDisplayName,
                  unreadForA: 0,
                  unreadForB: 0,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
            } catch {
              // Proceed — chatId split fallback in rules still authorizes upload
            }
          }
          try {
            const meta = await uploadVideoToCloudChunks({
              cacheKey: msgId,
              collectionSegments: ['chats', chatId, 'messages', msgId, 'media_chunks'],
              authorId: auth.currentUser.uid,
              file: videoFile,
              fileName,
              onProgress: (p) => setVideoUploadProgress(p),
            });
            ok = await sendChatPayload({
              msgId,
              text: cleanText,
              messageType: 'video',
              mediaDataUrl: meta.inlineMediaUrl,
              mediaPosterUrl: meta.mediaPosterUrl,
              mediaName: fileName,
              mediaMimeType: meta.mediaMimeType,
              mediaChunkCount: meta.mediaChunkCount,
              mediaSizeBytes: meta.mediaSizeBytes,
            });
          } catch (uploadErr) {
            setVideoUploadProgress(null);
            if (uploadErr instanceof Error && uploadErr.message === 'VIDEO_TOO_LARGE') {
              onToast('حجم الفيديو يتجاوز 20 ميجابايت — يرجى تقصيره أو ضغطه');
            } else {
              onToast('تعذر رفع أجزاء الفيديو للسحابة — تحقق من الإنترنت وحاول مجدداً');
            }
            return;
          } finally {
            setVideoUploadProgress(null);
          }
        } else {
          await saveLocalMediaBlob(msgId, videoFile, fileName);
          const poster = await extractVideoPosterFromBlob(videoFile);
          ok = await sendChatPayload({
            msgId,
            text: cleanText,
            messageType: 'video',
            mediaPosterUrl: poster || undefined,
            mediaName: fileName,
            mediaMimeType: videoFile.type || 'video/mp4',
            mediaSizeBytes: videoFile.size,
          });
        }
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
      setVideoUploadProgress(null);
      setSending(false);
    }
  };

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isVideo = isLikelyVideoFile(file);
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|heic)$/i.test(file.name);
    if (!isImage && !isVideo) {
      onToast('يرجى اختيار ملف صورة أو فيديو صالح');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setPendingMedia({
      file,
      previewUrl,
      kind: isVideo ? 'video' : 'image',
    });
    setEmojiOpen(false);
    textareaRef.current?.focus();
  };

  const startVoiceRecording = async () => {
    if (!selectedPeer || !myUid || isRecording || sending) return;
    if (!chatGate.canSend) {
      onToast('لا يمكن إرسال رسائل صوتية حتى تتم الموافقة على طلب المراسلة');
      return;
    }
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
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 shrink-0 border-b border-cyan-400/25">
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
                      {directoryTab === 'friends'
                        ? `قائمة الأصدقاء (${friendsList.length})`
                        : directoryTab === 'requests'
                        ? `الطلبات الواردة (${incomingRequestsCount})`
                        : `جميع المستخدمين المسجلين (${allKnownUsers.length})`}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      لا يختفي أي مستخدم أبداً — المراسلة لأول مرة تتطلب موافقة الطرف الآخر
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold tabular-nums px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                    ● {allKnownUsers.filter((u) => getPresenceBadge(u).active).length} متصل
                  </span>
                  <span className="text-[11px] font-bold tabular-nums px-2 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/35">
                    ● {allKnownUsers.filter((u) => !getPresenceBadge(u).active).length} غير نشط
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRefreshUsersDirectory()}
                    disabled={refreshingUsers}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-100 text-[11px] font-bold cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshingUsers ? 'animate-spin' : ''}`} />
                    <span>تحديث المستخدمين</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/45 border border-emerald-400/55 text-emerald-100 text-[11px] font-bold cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>دعوة صديق</span>
                  </button>
                </div>
              </div>

              {/* 3 Dedicated Directory Tabs: All Users / Friends List / Incoming Requests */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setDirectoryTab('all')}
                  className={`flex-1 min-w-[95px] py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    directoryTab === 'all'
                      ? 'bg-cyan-500/25 border-cyan-300 text-white shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-cyan-400/40'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>الكل ({allKnownUsers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryTab('friends')}
                  className={`flex-1 min-w-[110px] py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    directoryTab === 'friends'
                      ? 'bg-emerald-500/25 border-emerald-300 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-emerald-400/40'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>الأصدقاء ({friendsList.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryTab('requests')}
                  className={`flex-1 min-w-[125px] py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    directoryTab === 'requests'
                      ? 'bg-amber-500/25 border-amber-300 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-amber-400/40'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>الطلبات الواردة</span>
                  {incomingRequestsCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {incomingRequestsCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Presence filter chips inside the All Users tab (easily inspect offline/old members) */}
              {directoryTab === 'all' && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {([
                    {
                      id: 'all' as const,
                      label: `الكل (${allKnownUsers.length})`,
                      activeCls: 'bg-cyan-500/20 border-cyan-300/70 text-cyan-100',
                    },
                    {
                      id: 'online' as const,
                      label: `● متصل الآن (${allKnownUsers.filter((u) => getPresenceBadge(u).active).length})`,
                      activeCls: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200',
                    },
                    {
                      id: 'offline' as const,
                      label: `● غير متصل (${allKnownUsers.filter((u) => !getPresenceBadge(u).active).length})`,
                      activeCls: 'bg-rose-500/20 border-rose-400/70 text-rose-200',
                    },
                  ]).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setPresenceFilter(chip.id)}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition-all cursor-pointer ${
                        presenceFilter === chip.id
                          ? chip.activeCls
                          : 'bg-slate-950/50 border-white/10 text-slate-400 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex-1 overflow-y-auto cosmic-scroll pr-0.5">
                {directoryTab === 'requests' ? (
                  incomingRequests.length === 0 ? (
                    <div className="text-center py-10 px-4 space-y-2">
                      <Clock className="w-10 h-10 text-amber-300/60 mx-auto" />
                      <p className="text-sm font-bold text-white">
                        لا توجد طلبات واردة حالياً
                      </p>
                      <p className="text-xs text-slate-400">
                        عندما يرسل لك أي عضو طلب صداقة أو طلب مراسلة سيظهر هنا فوراً للموافقة أو الرفض.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {incomingRequests.map(({ user, friendPending, messagePending }) => {
                        const presence = getPresenceBadge(user);
                        return (
                          <div
                            key={user.uid}
                            className="w-full flex flex-col gap-3 p-3.5 rounded-2xl border-2 border-amber-400/45 bg-slate-950/85 text-right"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative shrink-0">
                                <UserAvatar
                                  size="md"
                                  withCrown={user.showCrown}
                                  photoUrl={user.photoDataUrl}
                                />
                                <span
                                  className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-950 ${presence.dotClass}`}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-display font-bold text-sm text-white truncate">
                                  {user.displayName}
                                </p>
                                <p className={`text-[11px] truncate ${presence.textClass}`}>
                                  {presence.active ? '● متصل الآن' : '● غير نشط'}
                                </p>
                              </div>
                            </div>

                            {messagePending && (
                              <div className="rounded-xl bg-cyan-950/60 border border-cyan-400/35 p-2.5 space-y-2">
                                <p className="text-[11px] font-bold text-cyan-200">
                                  طلب مراسلة جديد — لن يتمكن من إرسال أي رسالة حتى توافق
                                </p>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleSocialRequest(user, 'message', 'accept')
                                    }
                                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                                  >
                                    قبول المراسلة
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleSocialRequest(user, 'message', 'reject')
                                    }
                                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-[11px] font-bold cursor-pointer"
                                  >
                                    رفض
                                  </button>
                                </div>
                              </div>
                            )}

                            {friendPending && (
                              <div className="rounded-xl bg-purple-950/60 border border-purple-400/35 p-2.5 space-y-2">
                                <p className="text-[11px] font-bold text-purple-200">
                                  طلب صداقة جديد
                                </p>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleSocialRequest(user, 'friend', 'accept')
                                    }
                                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                                  >
                                    قبول الصداقة
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleSocialRequest(user, 'friend', 'reject')
                                    }
                                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-[11px] font-bold cursor-pointer"
                                  >
                                    رفض
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : visibleUsers.length === 0 ? (
                  <div className="text-center py-10 px-4 space-y-3">
                    <UserCheck className="w-11 h-11 text-cyan-400/70 mx-auto" />
                    <p className="text-sm font-bold text-white">
                      {directoryTab === 'friends'
                        ? 'قائمة الأصدقاء فارغة حالياً'
                        : 'لا يوجد مستخدمون مسجلون غيرك حالياً'}
                    </p>
                    <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                      {directoryTab === 'friends'
                        ? 'عندما يوافق أي شخص على طلب الصداقة (أو توافق أنت على طلبه) سيظهر اسمه هنا في قائمة أصدقائك الدائمة.'
                        : 'اضغط على «دعوة صديق» لعرض جميع الأرقام المسجلة في هاتفك، وعند الضغط على أي رقم سينقلك مباشرة إلى الرسائل النصية لإرسال دعوة فورية.'}
                    </p>
                    {directoryTab === 'friends' ? (
                      <button
                        type="button"
                        onClick={() => setDirectoryTab('all')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500/25 border border-cyan-300/60 text-cyan-100 text-xs font-extrabold cursor-pointer"
                      >
                        <Users className="w-4 h-4" />
                        <span>تصفح جميع المستخدمين</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setInviteOpen(true)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-lg"
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>دعوة صديق من أرقام الهاتف</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRefreshUsersDirectory()}
                          disabled={refreshingUsers}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
                        >
                          <RefreshCw className={`w-4 h-4 ${refreshingUsers ? 'animate-spin' : ''}`} />
                          <span>تحديث المستخدمين</span>
                        </button>
                      </div>
                    )}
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
                      const presence = getPresenceBadge(user);
                      const req = getRequestRecordForPeer(socialRequests, user.uid);
                      const gate = resolvePeerChatGate(
                        myUid,
                        user.uid,
                        thread,
                        req,
                        thread &&
                          thread.lastMessageText &&
                          thread.lastMessageText !== 'طلب مراسلة جديد بانتظار موافقتك' &&
                          thread.lastMessageText !== 'طلب مراسلة جديد'
                          ? 1
                          : 0
                      );

                      return (
                        <div
                          key={user.uid}
                          className={`w-full flex flex-col gap-2.5 p-3 rounded-2xl border-2 text-right transition-all ${
                            isWA
                              ? 'bg-[#202c33] border-[#2a3942] hover:border-[#00a884]'
                              : isFB
                              ? 'bg-[#3a3b3c]/75 border-[#4e4f50] hover:border-[#1877f2]'
                              : 'bg-slate-950/80 border-cyan-400/25 hover:border-cyan-300/75'
                          }`}
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelectPeer(user.uid)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectPeer(user.uid);
                              }
                            }}
                            className="flex items-center justify-between gap-2.5 cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative shrink-0">
                                <UserAvatar
                                  size="md"
                                  withCrown={user.showCrown}
                                  photoUrl={user.photoDataUrl}
                                />
                                <span
                                  title={presence.label}
                                  className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-950 ${presence.dotClass}`}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-display font-bold text-sm text-white truncate">
                                  {user.displayName}
                                </p>
                                <p className={`text-[11px] truncate ${presence.textClass}`}>
                                  {presence.active ? '● متصل الآن' : '● غير نشط'}
                                  {!presence.active && user.lastSeenMs
                                    ? ` • ${formatArabicTime(user.lastSeenMs)}`
                                    : ''}
                                </p>
                                {thread?.lastMessageText && (
                                  <p className="text-[10.5px] text-slate-400 truncate mt-0.5">
                                    {thread.lastMessageText}
                                  </p>
                                )}
                              </div>
                            </div>

                            {unreadForMe > 0 && (
                              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                                {unreadForMe}
                              </span>
                            )}
                          </div>

                          {/* Strict Message Request & Friend Request actions (sender can NEVER self-accept!) */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                            {gate.canSend ? (
                              <button
                                type="button"
                                onClick={() => onSelectPeer(user.uid)}
                                className="flex-1 min-w-[96px] py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold border bg-cyan-500/25 hover:bg-cyan-500/40 border-cyan-300 text-white cursor-pointer transition-colors"
                              >
                                فتح المحادثة
                              </button>
                            ) : gate.status === 'sent_pending' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleSocialRequest(user, 'message', 'cancel')
                                }
                                title="اضغط لإلغاء الطلب المعلق"
                                className="flex-1 min-w-[110px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold border bg-amber-500/15 hover:bg-rose-500/20 border-amber-400/50 text-amber-200 cursor-pointer transition-colors inline-flex items-center justify-center gap-1"
                              >
                                <Clock className="w-3 h-3" />
                                <span>بانتظار الموافقة</span>
                              </button>
                            ) : gate.status === 'received_pending' ? (
                              <div className="flex-1 min-w-[140px] flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleSocialRequest(user, 'message', 'accept')
                                  }
                                  className="flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                                >
                                  قبول المراسلة
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleSocialRequest(user, 'message', 'reject')
                                  }
                                  className="py-1.5 px-2 rounded-xl text-[11px] font-bold bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer"
                                >
                                  رفض
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleSocialRequest(user, 'message', 'send')
                                }
                                className="flex-1 min-w-[96px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold border bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/40 text-cyan-200 cursor-pointer transition-colors"
                              >
                                {gate.status === 'rejected'
                                  ? 'إعادة طلب مراسلة'
                                  : 'طلب مراسلة'}
                              </button>
                            )}

                            {req.friendStatus === 'friends' ? (
                              <div className="flex-1 min-w-[96px] flex items-center gap-1">
                                <span className="flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold border bg-emerald-500/20 border-emerald-400/60 text-emerald-200 text-center">
                                  صديق ✓
                                </span>
                                {directoryTab === 'friends' && (
                                  <button
                                    type="button"
                                    title="إلغاء الصداقة"
                                    onClick={() =>
                                      void handleToggleSocialRequest(user, 'friend', 'cancel')
                                    }
                                    className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 cursor-pointer"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : req.friendStatus === 'received' ? (
                              <div className="flex-1 min-w-[130px] flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleSocialRequest(user, 'friend', 'accept')
                                  }
                                  className="flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                                >
                                  قبول الصداقة
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleSocialRequest(user, 'friend', 'reject')
                                  }
                                  className="py-1.5 px-2 rounded-xl text-[11px] font-bold bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer"
                                >
                                  رفض
                                </button>
                              </div>
                            ) : req.friendStatus === 'sent' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleSocialRequest(user, 'friend', 'cancel')
                                }
                                title="اضغط لإلغاء طلب الصداقة"
                                className="flex-1 min-w-[96px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold border bg-amber-500/20 hover:bg-rose-500/20 border-amber-400/60 text-amber-100 cursor-pointer transition-colors"
                              >
                                تم طلب الصداقة
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleSocialRequest(user, 'friend', 'send')
                                }
                                className="flex-1 min-w-[96px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold border bg-purple-500/15 hover:bg-purple-500/30 border-purple-400/40 text-purple-200 cursor-pointer transition-colors"
                              >
                                طلب صداقة
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <InviteFriendsModal
                isOpen={inviteOpen}
                onClose={() => setInviteOpen(false)}
                onToast={onToast}
                userName={currentUser?.displayName || settings.userName}
              />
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
                    className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-950 ${getPresenceBadge(selectedPeer).dotClass}`}
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                    {selectedPeer.displayName}
                  </h3>
                  <p className={`text-xs truncate ${getPresenceBadge(selectedPeer).textClass}`}>
                    {getPresenceBadge(selectedPeer).active
                      ? `● ${getPresenceBadge(selectedPeer).label}`
                      : selectedPeer.lastSeenMs
                      ? `● غير نشط • آخر ظهور ${formatArabicTime(selectedPeer.lastSeenMs)}`
                      : '● غير نشط'}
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

                          {/* Video Clip Attachment (Universal Smooth Playback Across All Users & Devices) */}
                          {msg.messageType === 'video' && (
                            <div className="mb-1.5 rounded-xl overflow-hidden border border-white/15 bg-black">
                              <UniversalVideoPlayer
                                cacheKey={msg.id}
                                chunkCollectionPath={[
                                  'chats',
                                  msg.chatId || activeChatId || '',
                                  'messages',
                                  msg.id,
                                  'media_chunks',
                                ]}
                                chunkCount={msg.mediaChunkCount}
                                srcUrl={msg.mediaDataUrl}
                                posterUrl={msg.mediaPosterUrl}
                                fileName={msg.mediaName}
                                mimeType={msg.mediaMimeType}
                                sizeBytes={msg.mediaSizeBytes}
                                className="max-h-64"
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

              {/* Composer Area (STRICTLY LOCKED until Message Request is accepted by the other party!) */}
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
                {!chatGate.canSend ? (
                  <div className="p-4 sm:p-5 text-center space-y-3">
                    {chatGate.status === 'sent_pending' ? (
                      <>
                        <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center mx-auto">
                          <Clock className="w-5 h-5 text-amber-300" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-display font-extrabold text-sm text-amber-200">
                            بانتظار موافقة {selectedPeer.displayName} على طلب المراسلة
                          </p>
                          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                            لا يمكن إرسال أي رسالة نصية أو صورة أو فيديو أو تسجيل صوتي حتى يضغط الطرف الآخر على «قبول طلب المراسلة». بعد القبول يمكنك المراسلة في أي وقت بشكل طبيعي.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleSocialRequest(selectedPeer, 'message', 'cancel')
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>إلغاء طلب المراسلة</span>
                        </button>
                      </>
                    ) : chatGate.status === 'received_pending' ? (
                      <>
                        <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center mx-auto">
                          <ShieldAlert className="w-5 h-5 text-cyan-300" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-display font-extrabold text-sm text-cyan-100">
                            أرسل لك {selectedPeer.displayName} طلب مراسلة
                          </p>
                          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                            الرسائل مقفلة حالياً لحماية خصوصيتك. اضغط «قبول طلب المراسلة» للسماح بالتراسل الحر بينكما في أي وقت.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleSocialRequest(selectedPeer, 'message', 'accept')
                            }
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-lg"
                          >
                            <Check className="w-4 h-4" />
                            <span>قبول طلب المراسلة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleSocialRequest(selectedPeer, 'message', 'reject')
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                            <span>رفض</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="w-11 h-11 rounded-2xl bg-purple-500/15 border border-purple-400/50 flex items-center justify-center mx-auto">
                          <Lock className="w-5 h-5 text-purple-300" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-display font-extrabold text-sm text-white">
                            {chatGate.status === 'rejected'
                              ? 'تم رفض طلب المراسلة السابق'
                              : 'المراسلة تتطلب موافقة الطرف الآخر أولاً'}
                          </p>
                          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                            عند مراسلة {selectedPeer.displayName} لأول مرة يجب إرسال طلب مراسلة أولاً، ولن يُسمح بإرسال أي رسائل حتى يوافق عليها.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleSocialRequest(selectedPeer, 'message', 'send')
                          }
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-cyan-500 to-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-lg"
                        >
                          <Send className="w-4 h-4" />
                          <span>
                            {chatGate.status === 'rejected'
                              ? 'إعادة إرسال طلب مراسلة'
                              : 'إرسال طلب مراسلة الآن'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <>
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
                            {videoUploadProgress !== null
                              ? `جاري رفع الفيديو للسحابة… ${videoUploadProgress}%`
                              : pendingMedia.kind === 'video'
                              ? `فيديو جاهز للإرسال (${(pendingMedia.file.size / (1024 * 1024)).toFixed(1)} MB) — يعمل بسلاسة عند المستلم`
                              : 'جاهزة للإرسال — يمكنك إضافة تعليق نصي أدناه'}
                          </p>
                          {videoUploadProgress !== null && (
                            <div className="mt-1.5 h-1.5 w-full max-w-[220px] rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-l from-cyan-400 to-emerald-400 transition-all duration-200"
                                style={{ width: `${Math.max(5, videoUploadProgress)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={videoUploadProgress !== null}
                        onClick={() => setPendingMedia(null)}
                        aria-label="إزالة المرفق"
                        className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-500/25 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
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
                  </>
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
