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
  BarChart3,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  EyeOff,
  Folder,
  Forward,
  Image as ImageIcon,
  Languages,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Phone,
  Pin,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Smile,
  Sparkles,
  Square,
  Star,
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
import {
  ChatQuickSettingsDrawer,
  CreateChatPollModal,
  ForwardMessageModal,
  ScheduleMessageModal,
  SharedChatGalleryModal,
  ViewOnceMediaViewer,
} from './ChatProModals';
import {
  QUICK_CHAT_REACTIONS,
  extractChatMentions,
  loadScheduledChatMessages,
  saveScheduledChatMessages,
  startLiveVoiceTranscript,
  translateChatText,
  type ScheduledChatMessage,
} from '../../utils/chatProHelpers';
import {
  AssignChatFolderModal,
  ChatTasksModal,
  LockedChatsPinModal,
  MessageThreadModal,
  QuickTemplatesModal,
} from './ChatSuitePlusModals';
import {
  CHAT_CUSTOM_FOLDERS,
  loadChatDraft,
  loadChatFolderAssignments,
  loadChatTasks,
  loadChatThreads,
  loadLockedChatIds,
  loadQuickTemplates,
  parseRichMessageSegments,
  requestCurrentLocationUrl,
  saveChatDraft,
  saveChatFolderAssignments,
  saveChatTasks,
  saveChatThreads,
  saveLockedChatIds,
  saveQuickTemplates,
  type ChatCustomFolderId,
  type ChatTaskItem,
  type ChatThreadReply,
  type QuickReplyTemplate,
} from '../../utils/superSuiteStore';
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
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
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
  onUpdateSettings,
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
  const stopTranscriptRef = useRef<(() => void) | null>(null);
  const liveTranscriptRef = useRef<string>('');
  const lastTypingWriteRef = useRef<number>(0);
  const typingClearTimerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ msgId: string; x: number; y: number } | null>(null);
  const autoTranslatedIdsRef = useRef<Set<string>>(new Set());

  // Pro chat modals & interactive state
  const [forwardMsg, setForwardMsg] = useState<DirectChatMessage | null>(null);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [viewOnceMsg, setViewOnceMsg] = useState<DirectChatMessage | null>(null);
  const [sendAsViewOnce, setSendAsViewOnce] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [editingMsg, setEditingMsg] = useState<DirectChatMessage | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({});
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledChatMessage[]>([]);
  const [liveTranscriptPreview, setLiveTranscriptPreview] = useState('');
  const [archivedLocalIds, setArchivedLocalIds] = useState<string[]>([]);
  const [peerTypingState, setPeerTypingState] = useState<'idle' | 'typing' | 'recording'>('idle');

  // Chats Pro+ state (folders, locked vault, slash templates, tasks, threads)
  const [activeFolder, setActiveFolder] = useState<ChatCustomFolderId>(
    (settings.chatDefaultFolder as ChatCustomFolderId) || 'all'
  );
  const [folderMap, setFolderMap] = useState<Record<string, ChatCustomFolderId>>({});
  const [lockedChatIds, setLockedChatIds] = useState<string[]>([]);
  const [lockedUnlocked, setLockedUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [quickTemplates, setQuickTemplates] = useState<QuickReplyTemplate[]>([]);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [chatTasks, setChatTasks] = useState<ChatTaskItem[]>([]);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [threadMsg, setThreadMsg] = useState<DirectChatMessage | null>(null);
  const [threadsMap, setThreadsMap] = useState<Record<string, ChatThreadReply[]>>({});

  const myUid = auth.currentUser?.uid ?? currentUser?.uid ?? '';
  const [directoryTab, setDirectoryTab] = useState<'all' | 'friends' | 'requests' | 'archived'>('all');
  const [presenceFilter, setPresenceFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [refreshingUsers, setRefreshingUsers] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(null);
  const [refreshedUsers, setRefreshedUsers] = useState<RegisteredUser[]>([]);
  const [socialRequests, setSocialRequests] = useState<
    Record<string, SocialRequestRecord>
  >(() => loadSocialRequestsMap());

  // Load scheduled messages, archived threads, folders, locks, templates & tasks
  useEffect(() => {
    if (!myUid) return;
    setScheduledMessages(loadScheduledChatMessages(myUid));
    setFolderMap(loadChatFolderAssignments(myUid));
    setLockedChatIds(loadLockedChatIds(myUid));
    setQuickTemplates(loadQuickTemplates(myUid));
    setChatTasks(loadChatTasks(myUid));
    try {
      const raw = localStorage.getItem(`assem_archived_chats_${myUid}`);
      setArchivedLocalIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setArchivedLocalIds([]);
    }
  }, [myUid]);

  // Auto-load & persist draft and message threads per active chat
  const prevChatIdForDraftRef = useRef<string | null>(null);
  useEffect(() => {
    const cid = myUid && selectedPeerId && myUid !== selectedPeerId ? buildChatId(myUid, selectedPeerId) : null;
    if (prevChatIdForDraftRef.current !== cid) {
      prevChatIdForDraftRef.current = cid;
      if (cid) {
        if (settings.chatAutoSaveDrafts !== false) {
          setDraft(loadChatDraft(cid));
        }
        setThreadsMap(loadChatThreads(cid));
      } else {
        setThreadsMap({});
      }
    }
  }, [myUid, selectedPeerId, settings.chatAutoSaveDrafts]);

  useEffect(() => {
    if (settings.chatAutoSaveDrafts === false) return;
    const cid = myUid && selectedPeerId && myUid !== selectedPeerId ? buildChatId(myUid, selectedPeerId) : null;
    if (cid) saveChatDraft(cid, draft);
  }, [myUid, selectedPeerId, draft, settings.chatAutoSaveDrafts]);


  // Auto-dispatch due scheduled messages every 15 seconds when online
  useEffect(() => {
    if (!myUid || scheduledMessages.length === 0) return;
    const flushDue = async () => {
      if (!auth.currentUser || !navigator.onLine) return;
      const now = Date.now();
      const due = scheduledMessages.filter((s) => s.sendAtMs <= now);
      if (due.length === 0) return;
      const remaining = scheduledMessages.filter((s) => s.sendAtMs > now);
      setScheduledMessages(remaining);
      saveScheduledChatMessages(myUid, remaining);
      const activeUid = auth.currentUser.uid;
      const myName = (currentUser?.displayName || settings.userName || 'مستخدم').slice(0, 80);
      for (const item of due) {
        try {
          const cid = buildChatId(activeUid, item.peerId);
          const mid = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const isA = activeUid < item.peerId;
          await setDoc(
            doc(db, 'chats', cid),
            {
              chatId: cid,
              userA: isA ? activeUid : item.peerId,
              userB: isA ? item.peerId : activeUid,
              userAName: isA ? myName : item.peerName,
              userBName: isA ? item.peerName : myName,
              lastMessageText: item.text.slice(0, 200),
              lastMessageSenderId: activeUid,
              lastMessageStatus: 'sent',
              unreadForA: isA ? 0 : increment(1),
              unreadForB: isA ? increment(1) : 0,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          await setDoc(doc(db, 'chats', cid, 'messages', mid), {
            id: mid,
            chatId: cid,
            senderId: activeUid,
            recipientId: item.peerId,
            senderName: myName,
            text: item.text,
            messageType: 'text',
            scheduledForMs: item.sendAtMs,
            status: 'sent',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore transient failure
        }
      }
      onToast(`تم إرسال ${due.length} رسالة مجدولة بنجاح`);
    };
    void flushDue();
    const timer = window.setInterval(() => void flushDue(), 15000);
    return () => window.clearInterval(timer);
  }, [myUid, scheduledMessages, currentUser?.displayName, settings.userName, onToast]);

  // Auto-translate incoming text messages when enabled in settings
  useEffect(() => {
    if (!settings.chatAutoTranslateEnabled || !myUid || messages.length === 0) return;
    const incoming = messages
      .filter(
        (m) =>
          m.senderId !== myUid &&
          (!m.messageType || m.messageType === 'text') &&
          m.text.trim().length > 1 &&
          !autoTranslatedIdsRef.current.has(m.id) &&
          !translatedMap[m.id]
      )
      .slice(-5);
    if (incoming.length === 0) return;
    const targetLang = settings.appLanguage || 'ar';
    incoming.forEach((msg) => {
      autoTranslatedIdsRef.current.add(msg.id);
      void translateChatText(msg.text, targetLang).then((res) => {
        if (res && res !== msg.text.trim()) {
          setTranslatedMap((prev) => ({ ...prev, [msg.id]: res }));
        }
      });
    });
  }, [settings.chatAutoTranslateEnabled, settings.appLanguage, myUid, messages, translatedMap]);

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

  // Filtered directory users for search, archive, custom folders, locked vault & presence filter
  const visibleUsers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    const archivedSet = new Set(archivedLocalIds);
    const lockedSet = new Set(lockedChatIds);
    const isUserArchived = (u: RegisteredUser) => {
      if (!myUid) return false;
      return archivedSet.has(buildChatId(myUid, u.uid));
    };
    const isUserLocked = (u: RegisteredUser) => {
      if (!myUid) return false;
      return lockedSet.has(buildChatId(myUid, u.uid));
    };
    let base: RegisteredUser[];
    if (directoryTab === 'friends') {
      base = friendsList;
    } else if (directoryTab === 'archived') {
      base = allKnownUsers.filter(isUserArchived);
    } else if (activeFolder === 'locked') {
      base = lockedUnlocked ? allKnownUsers.filter(isUserLocked) : [];
    } else if (activeFolder === 'unread') {
      base = allKnownUsers.filter((u) => {
        if (!myUid) return false;
        const th = chatThreads.find((t) => t.chatId === buildChatId(myUid, u.uid));
        if (!th) return false;
        return (th.userA === myUid ? th.unreadForA : th.unreadForB) > 0;
      });
    } else if (activeFolder !== 'all') {
      base = allKnownUsers.filter((u) => {
        if (!myUid) return false;
        const cid = buildChatId(myUid, u.uid);
        return !isUserLocked(u) && folderMap[cid] === activeFolder;
      });
    } else {
      base = allKnownUsers.filter(
        (u) => !isUserLocked(u) && (settings.chatShowArchiveFolder === false || !isUserArchived(u))
      );
    }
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
  }, [
    allKnownUsers,
    friendsList,
    directoryTab,
    directorySearch,
    presenceFilter,
    archivedLocalIds,
    lockedChatIds,
    lockedUnlocked,
    activeFolder,
    folderMap,
    chatThreads,
    myUid,
    settings.chatShowArchiveFolder,
  ]);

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

  // Listen to peer live typing/recording state from active thread
  useEffect(() => {
    if (!activeChatId || !selectedPeer || !myUid) {
      setPeerTypingState('idle');
      return;
    }
    const thread = chatThreads.find((t) => t.chatId === activeChatId);
    const peerEntry = thread?.typingBy?.[selectedPeer.uid];
    if (peerEntry && Date.now() - peerEntry.atMs < 9000 && peerEntry.state !== 'idle') {
      setPeerTypingState(peerEntry.state);
      const t = window.setTimeout(() => setPeerTypingState('idle'), 9000);
      return () => window.clearTimeout(t);
    }
    setPeerTypingState('idle');
  }, [activeChatId, selectedPeer, myUid, chatThreads]);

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
            rawType === 'image' ||
            rawType === 'audio' ||
            rawType === 'video' ||
            rawType === 'poll'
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
                    rawReply.messageType === 'video' ||
                    rawReply.messageType === 'poll'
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
            audioTranscript:
              typeof data.audioTranscript === 'string' ? data.audioTranscript : undefined,
            replyTo,
            reactions:
              data.reactions && typeof data.reactions === 'object'
                ? (data.reactions as Record<string, string>)
                : undefined,
            pinned: Boolean(data.pinned),
            starredByIds: Array.isArray(data.starredByIds)
              ? data.starredByIds.map((x) => String(x))
              : undefined,
            forwardedFromName:
              typeof data.forwardedFromName === 'string' ? data.forwardedFromName : undefined,
            viewOnce: Boolean(data.viewOnce),
            viewedByIds: Array.isArray(data.viewedByIds)
              ? data.viewedByIds.map((x) => String(x))
              : undefined,
            poll:
              data.poll && typeof data.poll === 'object'
                ? (data.poll as DirectChatMessage['poll'])
                : undefined,
            mentions: Array.isArray(data.mentions)
              ? data.mentions.map((x) => String(x))
              : undefined,
            editedAtMs: typeof data.editedAtMs === 'number' ? data.editedAtMs : undefined,
            disappearAtMs:
              typeof data.disappearAtMs === 'number' ? data.disappearAtMs : undefined,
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
    audioTranscript?: string;
    forwardedFromName?: string;
    viewOnce?: boolean;
    poll?: DirectChatMessage['poll'];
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
    if (payload.audioTranscript?.trim()) {
      baseMsgDoc.audioTranscript = payload.audioTranscript.trim().slice(0, 1200);
    }
    if (payload.forwardedFromName && settings.chatAllowForwardedTag !== false) {
      baseMsgDoc.forwardedFromName = payload.forwardedFromName.slice(0, 80);
    }
    if (payload.viewOnce) {
      baseMsgDoc.viewOnce = true;
      baseMsgDoc.viewedByIds = [];
    }
    if (payload.poll) {
      baseMsgDoc.poll = payload.poll;
    }
    const foundMentions = extractChatMentions(payload.text);
    if (foundMentions.length > 0) baseMsgDoc.mentions = foundMentions;
    if ((settings.chatDefaultDisappearHours ?? 0) > 0) {
      baseMsgDoc.disappearAtMs =
        nowMs + (settings.chatDefaultDisappearHours ?? 0) * 3600_000;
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
          viewOnce: sendAsViewOnce,
        });
        if (ok) {
          setDraft('');
          setPendingMedia(null);
          setSendAsViewOnce(false);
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
        const finalTranscript = liveTranscriptRef.current.trim();
        stopTranscriptRef.current?.();
        stopTranscriptRef.current = null;
        liveTranscriptRef.current = '';
        setLiveTranscriptPreview('');
        emitTypingSignal('idle');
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
            audioTranscript: finalTranscript || undefined,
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
      liveTranscriptRef.current = '';
      setLiveTranscriptPreview('');
      emitTypingSignal('recording');

      if (settings.chatAutoTranscribeVoice !== false) {
        stopTranscriptRef.current = startLiveVoiceTranscript(
          settings.appLanguage || 'ar',
          (t) => {
            liveTranscriptRef.current = t;
            setLiveTranscriptPreview(t);
          }
        );
      }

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

  // --- Pro Chat Action Handlers ---
  const emitTypingSignal = (nextState: 'typing' | 'recording' | 'idle') => {
    if (settings.chatTypingIndicatorEnabled === false) return;
    if (!activeChatId || !myUid || !auth.currentUser || !navigator.onLine) return;
    const now = Date.now();
    if (nextState === 'typing' && now - lastTypingWriteRef.current < 2200) return;
    lastTypingWriteRef.current = now;
    void updateDoc(doc(db, 'chats', activeChatId), {
      [`typingBy.${myUid}`]: { state: nextState, atMs: now },
    }).catch(() => {});
  };

  const handleToggleReaction = async (msg: DirectChatMessage, emoji: string) => {
    setReactionPickerMsgId(null);
    if (!activeChatId || !myUid) return;
    const cur = msg.reactions || {};
    const next = { ...cur };
    if (next[myUid] === emoji) delete next[myUid];
    else next[myUid] = emoji;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, reactions: next } : m)));
    try {
      await updateDoc(doc(db, 'chats', activeChatId, 'messages', msg.id), {
        reactions: next,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // keep optimistic UI
    }
  };

  const handleTogglePinMessage = async (msg: DirectChatMessage) => {
    if (!activeChatId) return;
    const nextPinned = !msg.pinned;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, pinned: nextPinned } : m))
    );
    try {
      await updateDoc(doc(db, 'chats', activeChatId, 'messages', msg.id), {
        pinned: nextPinned,
        updatedAt: serverTimestamp(),
      });
      onToast(nextPinned ? 'تم تثبيت الرسالة أعلى المحادثة' : 'تم إلغاء تثبيت الرسالة');
    } catch {
      onToast('تعذر تحديث تثبيت الرسالة');
    }
  };

  const handleToggleStarMessage = async (msg: DirectChatMessage) => {
    if (!activeChatId || !myUid) return;
    const list = msg.starredByIds || [];
    const next = list.includes(myUid) ? list.filter((x) => x !== myUid) : [...list, myUid];
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, starredByIds: next } : m))
    );
    try {
      await updateDoc(doc(db, 'chats', activeChatId, 'messages', msg.id), {
        starredByIds: next,
        updatedAt: serverTimestamp(),
      });
      onToast(list.includes(myUid) ? 'أُزيلت النجمة من الرسالة' : 'تم تمييز الرسالة بنجمة ⭐');
    } catch {
      // ignore
    }
  };

  const handleSaveEditedMessage = async () => {
    if (!editingMsg || !activeChatId || !editDraft.trim()) return;
    const clean = editDraft.trim().slice(0, 4000);
    const nowMs = Date.now();
    setMessages((prev) =>
      prev.map((m) => (m.id === editingMsg.id ? { ...m, text: clean, editedAtMs: nowMs } : m))
    );
    const targetId = editingMsg.id;
    setEditingMsg(null);
    setEditDraft('');
    try {
      await updateDoc(doc(db, 'chats', activeChatId, 'messages', targetId), {
        text: clean,
        editedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
      onToast('تم تعديل الرسالة');
    } catch {
      onToast('تعذر حفظ تعديل الرسالة');
    }
  };

  const handleTranslateMessage = async (msg: DirectChatMessage) => {
    if (!msg.text.trim()) return;
    if (translatedMap[msg.id]) {
      setTranslatedMap((prev) => {
        const next = { ...prev };
        delete next[msg.id];
        return next;
      });
      return;
    }
    setTranslatingIds((prev) => ({ ...prev, [msg.id]: true }));
    try {
      const targetLang = settings.appLanguage || 'en';
      const result = await translateChatText(msg.text, targetLang === 'ar' ? 'en' : targetLang);
      if (result) {
        setTranslatedMap((prev) => ({ ...prev, [msg.id]: result }));
      } else {
        onToast('تعذر ترجمة الرسالة الآن');
      }
    } finally {
      setTranslatingIds((prev) => ({ ...prev, [msg.id]: false }));
    }
  };

  const handleVoteChatPoll = async (msg: DirectChatMessage, optionIdx: number) => {
    if (!activeChatId || !myUid || !msg.poll) return;
    const nextPoll = {
      ...msg.poll,
      votes: { ...(msg.poll.votes || {}), [myUid]: optionIdx },
    };
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, poll: nextPoll } : m)));
    try {
      await updateDoc(doc(db, 'chats', activeChatId, 'messages', msg.id), {
        poll: nextPoll,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleForwardMessageToPeers = async (peerIds: string[], msg: DirectChatMessage) => {
    if (!auth.currentUser) {
      onToast('يلزم الاتصال لإعادة التوجيه');
      return;
    }
    const activeUid = auth.currentUser.uid;
    const myName = (currentUser?.displayName || settings.userName || 'مستخدم').slice(0, 80);
    for (const peerId of peerIds) {
      const peer = allKnownUsers.find((u) => u.uid === peerId);
      if (!peer) continue;
      const cid = buildChatId(activeUid, peerId);
      const mid = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const isA = activeUid < peerId;
      await setDoc(
        doc(db, 'chats', cid),
        {
          chatId: cid,
          userA: isA ? activeUid : peerId,
          userB: isA ? peerId : activeUid,
          userAName: isA ? myName : peer.displayName,
          userBName: isA ? peer.displayName : myName,
          lastMessageText: describeMessagePreview(msg).slice(0, 200),
          lastMessageSenderId: activeUid,
          lastMessageStatus: 'sent',
          unreadForA: isA ? 0 : increment(1),
          unreadForB: isA ? increment(1) : 0,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(doc(db, 'chats', cid, 'messages', mid), {
        id: mid,
        chatId: cid,
        senderId: activeUid,
        recipientId: peerId,
        senderName: myName,
        text: msg.text,
        messageType: msg.messageType || 'text',
        ...(msg.mediaDataUrl ? { mediaDataUrl: msg.mediaDataUrl } : {}),
        ...(msg.mediaName ? { mediaName: msg.mediaName } : {}),
        forwardedFromName: msg.senderName,
        status: 'sent',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    onToast(`تمت إعادة توجيه الرسالة إلى ${peerIds.length} محادثة`);
  };

  const handleScheduleCurrentDraft = (sendAtMs: number) => {
    const clean = draft.trim();
    if (!clean || !selectedPeer || !myUid) {
      onToast('اكتب نص الرسالة أولاً ثم اختر وقت الجدولة');
      return;
    }
    const item: ScheduledChatMessage = {
      id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      peerId: selectedPeer.uid,
      peerName: selectedPeer.displayName,
      text: clean,
      sendAtMs,
      createdAtMs: Date.now(),
      messageType: 'text',
    };
    const next = [...scheduledMessages, item].sort((a, b) => a.sendAtMs - b.sendAtMs);
    setScheduledMessages(next);
    saveScheduledChatMessages(myUid, next);
    setDraft('');
    onToast('تمت جدولة الرسالة بنجاح');
  };

  const handleToggleArchiveActiveChat = () => {
    if (!activeChatId || !myUid) return;
    const isArch = archivedLocalIds.includes(activeChatId);
    const next = isArch
      ? archivedLocalIds.filter((id) => id !== activeChatId)
      : [...archivedLocalIds, activeChatId];
    setArchivedLocalIds(next);
    try {
      localStorage.setItem(`assem_archived_chats_${myUid}`, JSON.stringify(next));
    } catch {
      // ignore
    }
    onToast(isArch ? 'تم إلغاء أرشفة المحادثة' : 'تم نقل المحادثة إلى الأرشيف');
  };

  const handleOpenViewOnce = async (msg: DirectChatMessage) => {
    setViewOnceMsg(msg);
    if (!activeChatId || !myUid || msg.senderId === myUid) return;
    if ((msg.viewedByIds || []).includes(myUid)) return;
    const nextIds = [...(msg.viewedByIds || []), myUid];
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, viewedByIds: nextIds } : m))
    );
    try {
      await updateDoc(doc(db, 'chats', activeChatId, 'messages', msg.id), {
        viewedByIds: nextIds,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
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
                {settings.chatShowArchiveFolder !== false && (
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('archived')}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      directoryTab === 'archived'
                        ? 'bg-purple-500/25 border-purple-300 text-purple-100'
                        : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-purple-400/40'
                    }`}
                  >
                    <span>الأرشيف ({archivedLocalIds.length})</span>
                  </button>
                )}
              </div>

              {/* Custom Folders & Locked Vault Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto cosmic-scroll pb-0.5 shrink-0">
                {CHAT_CUSTOM_FOLDERS.map((f) => {
                  const isActive = directoryTab === 'all' && activeFolder === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setDirectoryTab('all');
                        if (f.id === 'locked' && !lockedUnlocked) {
                          setPinModalOpen(true);
                          return;
                        }
                        setActiveFolder(f.id);
                      }}
                      className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1 ${
                        isActive
                          ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span>{f.emoji}</span>
                      <span>{f.label}</span>
                      {f.id === 'locked' && lockedChatIds.length > 0 && (
                        <span className="text-[10px] tabular-nums opacity-80">({lockedChatIds.length})</span>
                      )}
                    </button>
                  );
                })}
                {settings.chatTaskRemindersEnabled !== false && (
                  <button
                    type="button"
                    onClick={() => setTasksOpen(true)}
                    className="px-2.5 py-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>المهام ({chatTasks.filter((t) => !t.done).length})</span>
                  </button>
                )}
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
                  <p className={`text-xs truncate ${
                    peerTypingState !== 'idle'
                      ? 'text-emerald-300 font-bold animate-pulse'
                      : getPresenceBadge(selectedPeer).textClass
                  }`}>
                    {peerTypingState === 'recording'
                      ? '● يسجّل رسالة صوتية الآن...'
                      : peerTypingState === 'typing'
                      ? '● يكتب الآن...'
                      : getPresenceBadge(selectedPeer).active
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

                  <button
                    type="button"
                    onClick={() => setInChatSearchOpen((v) => !v)}
                    title="بحث داخل المحادثة"
                    className="p-2 rounded-xl bg-slate-900/95 hover:bg-white/10 border border-white/15 text-slate-200 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setGalleryOpen(true)}
                    title="الوسائط والروابط والمثبتة"
                    className="p-2 rounded-xl bg-slate-900/95 hover:bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleArchiveActiveChat}
                    title="أرشفة / إلغاء أرشفة المحادثة"
                    className={`p-2 rounded-xl border cursor-pointer ${
                      activeChatId && archivedLocalIds.includes(activeChatId)
                        ? 'bg-purple-500/25 border-purple-300 text-purple-100'
                        : 'bg-slate-900/95 hover:bg-white/10 border-white/15 text-slate-200'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setFolderModalOpen(true)}
                    title="تنظيم المجلد / قفل المحادثة"
                    className={`p-2 rounded-xl border cursor-pointer ${
                      activeChatId && lockedChatIds.includes(activeChatId)
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                        : 'bg-slate-900/95 hover:bg-white/10 border-white/15 text-slate-200'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5" />
                  </button>

                  {onUpdateSettings && (
                    <button
                      type="button"
                      onClick={() => setQuickSettingsOpen(true)}
                      title="إعدادات المحادثة المتقدمة"
                      className="p-2 rounded-xl bg-slate-900/95 hover:bg-amber-500/20 border border-amber-400/35 text-amber-200 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* In-chat Search Bar & Pinned Banner */}
              {inChatSearchOpen && (
                <div className="px-3 py-2 bg-slate-950/90 border-b border-white/10 flex items-center gap-2 shrink-0">
                  <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <input
                    type="text"
                    value={inChatSearchQuery}
                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                    placeholder="ابحث داخل هذه المحادثة..."
                    className="flex-1 bg-transparent text-xs text-white outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearchQuery('');
                      setInChatSearchOpen(false);
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {messages.some((m) => m.pinned) && (
                <div className="px-3 py-1.5 bg-amber-500/10 border-b border-amber-400/30 flex items-center justify-between gap-2 text-[11px] text-amber-100 shrink-0">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Pin className="w-3 h-3 text-amber-300 shrink-0" />
                    <span className="font-bold">مثبتة:</span>
                    <span className="truncate">
                      {messages.find((m) => m.pinned)?.text || 'رسالة وسائط'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setGalleryOpen(true)}
                    className="text-amber-300 font-bold shrink-0 cursor-pointer"
                  >
                    الكل
                  </button>
                </div>
              )}

              {scheduledMessages.filter((s) => s.peerId === selectedPeer.uid).length > 0 && (
                <div className="px-3 py-1.5 bg-purple-500/15 border-b border-purple-400/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-100 shrink-0">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Clock className="w-3 h-3 text-purple-300" />
                    <span>
                      {scheduledMessages.filter((s) => s.peerId === selectedPeer.uid).length} رسالة مجدولة لهذه المحادثة
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = scheduledMessages.filter((s) => s.peerId !== selectedPeer.uid);
                      setScheduledMessages(next);
                      saveScheduledChatMessages(myUid, next);
                      onToast('تم إلغاء الرسائل المجدولة لهذه المحادثة');
                    }}
                    className="text-rose-300 font-bold cursor-pointer"
                  >
                    إلغاء الكل
                  </button>
                </div>
              )}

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
                  messages
                    .filter((m) => {
                      if (!inChatSearchQuery.trim()) return true;
                      return m.text.toLowerCase().includes(inChatSearchQuery.trim().toLowerCase());
                    })
                    .filter((m) => !m.disappearAtMs || m.disappearAtMs > Date.now())
                    .map((msg) => {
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

                    const rxEntries = Object.entries(msg.reactions || {});
                    const isStarred = (msg.starredByIds || []).includes(myUid);
                    const isViewOnceLocked =
                      Boolean(msg.viewOnce) &&
                      !isMine &&
                      (msg.viewedByIds || []).includes(myUid);

                    return (
                      <div
                        key={msg.id}
                        ref={(el) => {
                          msgRefsMap.current[msg.id] = el;
                        }}
                        onTouchStart={(e) => {
                          if (settings.chatSwipeToReplyEnabled === false) return;
                          const t = e.touches[0];
                          swipeStartRef.current = { msgId: msg.id, x: t.clientX, y: t.clientY };
                        }}
                        onTouchEnd={(e) => {
                          if (!swipeStartRef.current || swipeStartRef.current.msgId !== msg.id) return;
                          const t = e.changedTouches[0];
                          const dx = Math.abs(t.clientX - swipeStartRef.current.x);
                          const dy = Math.abs(t.clientY - swipeStartRef.current.y);
                          swipeStartRef.current = null;
                          if (dx > 58 && dy < 40) handleQuoteMessage(msg);
                        }}
                        onDoubleClick={() =>
                          void handleToggleReaction(msg, settings.chatDoubleTapReaction || '❤️')
                        }
                        className={`flex flex-col ${
                          isMine ? 'items-start' : 'items-end'
                        }`}
                      >
                        <div
                          className={`group relative max-w-[85%] sm:max-w-[74%] rounded-2xl border shadow-lg transition-all duration-300 ${
                            settings.chatCompactBubbles ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
                          } ${bubbleClass} ${
                            isHighlighted
                              ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.55)] scale-[1.01]'
                              : ''
                          }`}
                        >
                          {/* Forwarded tag */}
                          {msg.forwardedFromName && settings.chatAllowForwardedTag !== false && (
                            <p className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-300/90 mb-1">
                              <Forward className="w-3 h-3" />
                              <span>مُعاد توجيهها من {msg.forwardedFromName}</span>
                            </p>
                          )}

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

                          {/* In-Chat Poll Block */}
                          {msg.messageType === 'poll' && msg.poll && (() => {
                            const totalVotes = Object.keys(msg.poll.votes || {}).length;
                            const myVote = msg.poll.votes?.[myUid];
                            return (
                              <div className="mb-1.5 rounded-xl bg-black/25 border border-amber-400/35 p-2.5 space-y-2 min-w-[210px]">
                                <p className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                                  <span>{msg.poll.question}</span>
                                </p>
                                <div className="space-y-1.5">
                                  {msg.poll.options.map((opt, idx) => {
                                    const count = Object.values(msg.poll!.votes || {}).filter((v) => v === idx).length;
                                    const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                                    const selected = myVote === idx;
                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        onClick={() => void handleVoteChatPoll(msg, idx)}
                                        className={`relative overflow-hidden w-full text-start px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                          selected ? 'border-amber-300 text-white' : 'border-white/15 text-slate-200'
                                        }`}
                                      >
                                        <span
                                          className="absolute inset-y-0 right-0 bg-cyan-500/30 transition-all"
                                          style={{ width: `${pct}%` }}
                                        />
                                        <span className="relative flex items-center justify-between gap-2">
                                          <span>{opt}</span>
                                          <span className="text-[10px] tabular-nums">{pct}%</span>
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                                <p className="text-[10px] text-slate-300">{totalVotes} صوت</p>
                              </div>
                            );
                          })()}

                          {/* Image Attachment (with View-Once Support) */}
                          {msg.messageType === 'image' && msg.mediaDataUrl && (
                            <div className="mb-1.5">
                              {msg.viewOnce ? (
                                isViewOnceLocked ? (
                                  <div className="px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-[11px] text-slate-300 inline-flex items-center gap-1.5">
                                    <EyeOff className="w-3.5 h-3.5" />
                                    <span>تمت مشاهدة الصورة وإغلاقها</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => void handleOpenViewOnce(msg)}
                                    className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                                  >
                                    <EyeOff className="w-4 h-4" />
                                    <span>صورة للمشاهدة لمرة واحدة — اضغط للفتح</span>
                                  </button>
                                )
                              ) : (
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
                              )}
                            </div>
                          )}

                          {/* Audio Voice Note */}
                          {msg.messageType === 'audio' && msg.mediaDataUrl && (
                            <ChatAudioMessage
                              src={msg.mediaDataUrl}
                              durationSec={msg.audioDurationSec}
                              isMine={isMine}
                              variant={variant}
                              defaultSpeed={settings.chatDefaultAudioSpeed || 1}
                              transcript={msg.audioTranscript}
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

                          {/* Text / Caption + Rich Markdown + Live Translation */}
                          {msg.text.trim() !== '' && (
                            <>
                              <p
                                className="leading-relaxed whitespace-pre-wrap break-words"
                                style={{ fontSize: `${settings.chatFontSize}px` }}
                              >
                                {settings.chatMarkdownEnabled !== false
                                  ? parseRichMessageSegments(msg.text).map((seg, si) => {
                                      if (seg.kind === 'bold') return <strong key={si} className="font-extrabold">{seg.value}</strong>;
                                      if (seg.kind === 'italic') return <em key={si} className="italic">{seg.value}</em>;
                                      if (seg.kind === 'code') return <code key={si} className="px-1 py-0.5 rounded bg-black/35 text-amber-200 text-[0.9em]">{seg.value}</code>;
                                      if (seg.kind === 'mention') return <span key={si} className="text-cyan-300 font-bold">{seg.value}</span>;
                                      if (seg.kind === 'link') {
                                        return (
                                          <a
                                            key={si}
                                            href={seg.value}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="underline text-cyan-200 hover:text-amber-200 break-all"
                                          >
                                            {seg.value}
                                          </a>
                                        );
                                      }
                                      return <React.Fragment key={si}>{seg.value}</React.Fragment>;
                                    })
                                  : msg.text}
                              </p>
                              {translatedMap[msg.id] && (
                                <p className="mt-1 pt-1 border-t border-white/15 text-[11.5px] leading-relaxed text-cyan-200 italic">
                                  {translatedMap[msg.id]}
                                </p>
                              )}
                            </>
                          )}

                          {/* Reaction Badges */}
                          {rxEntries.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {Array.from(new Set(rxEntries.map(([, e]) => e))).map((emoji) => {
                                const count = rxEntries.filter(([, e]) => e === emoji).length;
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => void handleToggleReaction(msg, emoji)}
                                    className="px-1.5 py-0.5 rounded-full bg-black/30 border border-white/15 text-[10.5px] font-bold cursor-pointer inline-flex items-center gap-0.5"
                                  >
                                    <span>{emoji}</span>
                                    {count > 1 && <span className="tabular-nums">{count}</span>}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Reaction Picker Popover */}
                          {reactionPickerMsgId === msg.id && (
                            <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-slate-950/95 border border-cyan-400/45 px-2 py-1 shadow-xl">
                              {QUICK_CHAT_REACTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => void handleToggleReaction(msg, emoji)}
                                  className="text-sm hover:scale-125 transition-transform cursor-pointer px-0.5"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Footer: Timestamp, Status Badge & Quick Actions */}
                          <div className="flex items-center justify-between gap-3 mt-1.5 pt-1 border-t border-white/10">
                            <span className="text-[10px] text-slate-200/80 tabular-nums inline-flex items-center gap-1">
                              {formatArabicTime(msg.createdAtMs)}
                              {msg.editedAtMs && <span className="opacity-75">• مُعدّلة</span>}
                              {msg.pinned && <Pin className="w-2.5 h-2.5 text-amber-300" />}
                              {isStarred && <Star className="w-2.5 h-2.5 text-yellow-300 fill-yellow-300" />}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {isMine && renderStatusBadge(msg.status)}

                              <button
                                type="button"
                                onClick={() =>
                                  setReactionPickerMsgId((p) => (p === msg.id ? null : msg.id))
                                }
                                title="تفاعل"
                                className="opacity-70 group-hover:opacity-100 hover:text-amber-300 text-slate-200 cursor-pointer"
                              >
                                <Smile className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleQuoteMessage(msg)}
                                title="رد مقتبس"
                                aria-label="رد مقتبس"
                                className="opacity-70 group-hover:opacity-100 hover:text-amber-300 text-slate-200 cursor-pointer"
                              >
                                <Reply className="w-3.5 h-3.5" />
                              </button>

                              {msg.text.trim() !== '' && (
                                <button
                                  type="button"
                                  disabled={Boolean(translatingIds[msg.id])}
                                  onClick={() => void handleTranslateMessage(msg)}
                                  title="ترجمة الرسالة"
                                  className="opacity-70 group-hover:opacity-100 hover:text-cyan-300 text-slate-200 cursor-pointer disabled:opacity-35"
                                >
                                  <Languages className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {settings.chatThreadsEnabled !== false && (
                                <button
                                  type="button"
                                  onClick={() => setThreadMsg(msg)}
                                  title="فتح سلسلة ردود منظمة"
                                  className="opacity-70 group-hover:opacity-100 hover:text-purple-300 text-slate-200 cursor-pointer inline-flex items-center gap-0.5"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  {(threadsMap[msg.id]?.length || 0) > 0 && (
                                    <span className="text-[9px] tabular-nums">{threadsMap[msg.id].length}</span>
                                  )}
                                </button>
                              )}

                              {settings.chatTaskRemindersEnabled !== false && msg.text.trim() && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next: ChatTaskItem[] = [
                                      {
                                        id: `tsk_${Date.now()}`,
                                        text: msg.text.slice(0, 180),
                                        peerName: msg.senderName,
                                        done: false,
                                        createdAtMs: Date.now(),
                                      },
                                      ...chatTasks,
                                    ];
                                    setChatTasks(next);
                                    if (myUid) saveChatTasks(myUid, next);
                                    onToast('تم حفظ الرسالة كمهمة وتذكير');
                                  }}
                                  title="حفظ كمهمة / تذكير"
                                  className="opacity-70 group-hover:opacity-100 hover:text-emerald-300 text-slate-200 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  if (settings.chatPreventForwardingDefault && isMine) {
                                    onToast('إعادة توجيه رسائلك معطّلة في الإعدادات');
                                    return;
                                  }
                                  setForwardMsg(msg);
                                }}
                                title="إعادة توجيه"
                                className="opacity-70 group-hover:opacity-100 hover:text-cyan-300 text-slate-200 cursor-pointer"
                              >
                                <Forward className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleTogglePinMessage(msg)}
                                title={msg.pinned ? 'إلغاء التثبيت' : 'تثبيت الرسالة'}
                                className={`opacity-70 group-hover:opacity-100 cursor-pointer ${
                                  msg.pinned ? 'text-amber-300 opacity-100' : 'text-slate-200 hover:text-amber-300'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleToggleStarMessage(msg)}
                                title={isStarred ? 'إزالة النجمة' : 'تمييز بنجمة'}
                                className={`opacity-70 group-hover:opacity-100 cursor-pointer ${
                                  isStarred ? 'text-yellow-300 opacity-100' : 'text-slate-200 hover:text-yellow-300'
                                }`}
                              >
                                <Star className="w-3.5 h-3.5" />
                              </button>

                              {isMine && msg.messageType === 'text' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsg(msg);
                                    setEditDraft(msg.text);
                                  }}
                                  title="تعديل الرسالة"
                                  className="opacity-70 group-hover:opacity-100 hover:text-emerald-300 text-slate-200 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}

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
                      {liveTranscriptPreview && (
                        <span className="hidden sm:inline text-[11px] text-cyan-200 truncate max-w-[200px]">
                          «{liveTranscriptPreview}»
                        </span>
                      )}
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
                        onClick={() => setPollModalOpen(true)}
                        title="استطلاع رأي"
                        className="h-8 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-amber-400/60 text-amber-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span className="text-[11px] font-bold">استطلاع</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setScheduleModalOpen(true)}
                        title="جدولة رسالة"
                        className="h-8 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-purple-400/60 text-purple-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span className="text-[11px] font-bold">جدولة</span>
                      </button>

                      {settings.chatQuickTemplatesEnabled !== false && (
                        <button
                          type="button"
                          onClick={() => setTemplatesOpen(true)}
                          title="ردود سريعة (/)"
                          className="h-8 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-cyan-400/60 text-cyan-200 flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span className="text-[11px] font-bold">ردود /</span>
                        </button>
                      )}

                      {settings.chatLiveLocationEnabled !== false && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const loc = await requestCurrentLocationUrl();
                              await sendChatPayload({
                                text: `📍 موقعي الحالي: ${loc.url}`,
                                messageType: 'text',
                              });
                              onToast('تم إرسال موقعك الحالي بنجاح');
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'تعذر مشاركة الموقع');
                            }
                          }}
                          title="إرسال موقعي الحالي"
                          className="h-8 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-emerald-400/60 text-emerald-200 flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span className="text-[11px] font-bold">موقع</span>
                        </button>
                      )}

                      {pendingMedia?.kind === 'image' && (
                        <button
                          type="button"
                          onClick={() => setSendAsViewOnce((v) => !v)}
                          title="إرسال الصورة للمشاهدة لمرة واحدة فقط"
                          className={`h-8 px-2.5 rounded-xl border flex items-center gap-1 cursor-pointer text-[11px] font-bold ${
                            sendAsViewOnce
                              ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                              : 'bg-slate-900/90 border-white/15 text-slate-300'
                          }`}
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>مرة واحدة</span>
                        </button>
                      )}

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

                    {/* Slash Command Quick Templates Popup */}
                    {settings.chatQuickTemplatesEnabled !== false &&
                      draft.startsWith('/') &&
                      quickTemplates.some((t) => t.command.includes(draft.slice(1).trim())) && (
                        <div className="rounded-xl bg-slate-950 border border-cyan-400/45 p-1.5 space-y-1 max-h-32 overflow-y-auto cosmic-scroll">
                          {quickTemplates
                            .filter((t) => t.command.includes(draft.slice(1).trim()))
                            .map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setDraft(t.text)}
                                className="w-full text-right px-2.5 py-1.5 rounded-lg hover:bg-cyan-500/20 text-xs cursor-pointer flex items-center gap-2"
                              >
                                <span className="font-extrabold text-cyan-300 shrink-0">/{t.command}</span>
                                <span className="text-slate-200 truncate">{t.text}</span>
                              </button>
                            ))}
                        </div>
                      )}

                    {/* Input + Send Row */}
                    <div className="flex items-end gap-2">
                      <textarea
                        ref={textareaRef}
                        rows={1}
                        value={draft}
                        onChange={(e) => {
                          setDraft(e.target.value);
                          emitTypingSignal(e.target.value.trim() ? 'typing' : 'idle');
                          if (typingClearTimerRef.current) window.clearTimeout(typingClearTimerRef.current);
                          typingClearTimerRef.current = window.setTimeout(() => emitTypingSignal('idle'), 3500);
                        }}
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

      {/* Pro Chat Modals */}
      <ForwardMessageModal
        message={forwardMsg}
        users={allKnownUsers}
        currentUid={myUid}
        onClose={() => setForwardMsg(null)}
        onForward={handleForwardMessageToPeers}
      />

      <CreateChatPollModal
        open={pollModalOpen}
        onClose={() => setPollModalOpen(false)}
        onCreate={async (question, options) => {
          await sendChatPayload({
            text: `📊 ${question}`,
            messageType: 'poll',
            poll: { question, options, votes: {} },
          });
        }}
      />

      <ScheduleMessageModal
        open={scheduleModalOpen}
        draftText={draft}
        onClose={() => setScheduleModalOpen(false)}
        onSchedule={handleScheduleCurrentDraft}
      />

      <SharedChatGalleryModal
        open={galleryOpen}
        peerName={selectedPeer?.displayName || 'المحادثة'}
        messages={messages}
        currentUid={myUid}
        onClose={() => setGalleryOpen(false)}
      />

      <ViewOnceMediaViewer
        message={viewOnceMsg}
        onClose={() => setViewOnceMsg(null)}
      />

      <ChatQuickSettingsDrawer
        open={quickSettingsOpen}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onClose={() => setQuickSettingsOpen(false)}
      />

      <LockedChatsPinModal
        open={pinModalOpen}
        expectedPin={settings.chatLockedFoldersPin || '1234'}
        onUnlock={() => {
          setLockedUnlocked(true);
          setActiveFolder('locked');
          onToast('تم فتح مجلد المحادثات المقفلة');
        }}
        onClose={() => setPinModalOpen(false)}
      />

      <QuickTemplatesModal
        open={templatesOpen}
        templates={quickTemplates}
        onClose={() => setTemplatesOpen(false)}
        onInsert={(txt) => setDraft((prev) => (prev ? `${prev} ${txt}` : txt))}
        onSaveTemplates={(items) => {
          setQuickTemplates(items);
          if (myUid) saveQuickTemplates(myUid, items);
        }}
      />

      <ChatTasksModal
        open={tasksOpen}
        tasks={chatTasks}
        onClose={() => setTasksOpen(false)}
        onSaveTasks={(items) => {
          setChatTasks(items);
          if (myUid) saveChatTasks(myUid, items);
        }}
      />

      <MessageThreadModal
        open={Boolean(threadMsg)}
        parentText={threadMsg?.text || ''}
        parentSender={threadMsg?.senderName || ''}
        replies={threadMsg ? threadsMap[threadMsg.id] || [] : []}
        onClose={() => setThreadMsg(null)}
        onAddReply={(txt) => {
          if (!threadMsg || !activeChatId) return;
          const nextReply: ChatThreadReply = {
            id: `thr_${Date.now()}`,
            parentMsgId: threadMsg.id,
            senderName: currentUser?.displayName || settings.userName || 'أنا',
            text: txt,
            createdAtMs: Date.now(),
          };
          const nextMap = {
            ...threadsMap,
            [threadMsg.id]: [...(threadsMap[threadMsg.id] || []), nextReply],
          };
          setThreadsMap(nextMap);
          saveChatThreads(activeChatId, nextMap);
        }}
      />

      <AssignChatFolderModal
        open={folderModalOpen}
        peerName={selectedPeer?.displayName || ''}
        currentFolder={activeChatId ? folderMap[activeChatId] || 'all' : 'all'}
        isLocked={Boolean(activeChatId && lockedChatIds.includes(activeChatId))}
        onClose={() => setFolderModalOpen(false)}
        onSelectFolder={(folder) => {
          if (!activeChatId || !myUid) return;
          const next = { ...folderMap, [activeChatId]: folder };
          setFolderMap(next);
          saveChatFolderAssignments(myUid, next);
          onToast('تم تحديث مجلد المحادثة');
        }}
        onToggleLock={() => {
          if (!activeChatId || !myUid) return;
          const isLock = lockedChatIds.includes(activeChatId);
          const next = isLock
            ? lockedChatIds.filter((id) => id !== activeChatId)
            : [...lockedChatIds, activeChatId];
          setLockedChatIds(next);
          saveLockedChatIds(myUid, next);
          onToast(isLock ? 'تم إلغاء قفل المحادثة' : 'تم نقل المحادثة إلى المقفلة 🔒');
        }}
      />

      {editingMsg && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setEditingMsg(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-emerald-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-display font-extrabold text-sm text-white">تعديل الرسالة</h4>
            <textarea
              rows={3}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-white/20 p-3 text-sm text-white outline-none focus:border-emerald-400"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingMsg(null)}
                className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEditedMessage()}
                className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                حفظ التعديل
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
