import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  Check,
  CheckCheck,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  AppSettings,
  CallType,
  DirectChatMessage,
  DirectChatThread,
  MessageStatus,
  RegisteredUser,
} from '../../types';
import { UserAvatar } from '../Artwork';

interface ChatPanelProps {
  currentUser: {
    uid: string;
    displayName: string;
    photoUrl?: string;
  } | null;
  registeredUsers: RegisteredUser[];
  chatThreads: DirectChatThread[];
  selectedPeerId: string | null;
  onSelectPeer: (peerId: string) => void;
  onStartCall: (peer: RegisteredUser, callType: CallType) => void;
  settings: AppSettings;
  onToast: (msg: string) => void;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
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

function safePhoto(photo?: string): string | undefined {
  if (!photo) return undefined;
  return photo.length <= 115000 ? photo : undefined;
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

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const myUid = currentUser?.uid ?? auth.currentUser?.uid ?? '';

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
  const ackInFlightRef = useRef<Set<string>>(new Set());

  // Listen to real-time messages for the active 1-on-1 chat (never re-subscribes on thread metadata changes)
  useEffect(() => {
    if (!activeChatId || !myUid) {
      setMessages([]);
      return;
    }

    ackInFlightRef.current.clear();
    setLoadingMsgs(true);
    const msgsRef = collection(db, 'chats', activeChatId, 'messages');
    const q = query(msgsRef, orderBy('createdAt', 'asc'));

    const unsub = onSnapshot(
      q,
      async (snapshot) => {
        const list: DirectChatMessage[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            chatId: String(data.chatId ?? activeChatId),
            senderId: String(data.senderId ?? ''),
            recipientId: String(data.recipientId ?? ''),
            senderName: String(data.senderName ?? ''),
            text: String(data.text ?? ''),
            status: (data.status as MessageStatus) ?? 'sent',
            createdAtMs: toMs(data.createdAt),
            deliveredAtMs: data.deliveredAt ? toMs(data.deliveredAt) : undefined,
            readAtMs: data.readAt ? toMs(data.readAt) : undefined,
          };
        });
        setMessages(list);
        setLoadingMsgs(false);

        const targetStatus: MessageStatus = settings.readReceiptsEnabled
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
  }, [activeChatId, myUid, settings.readReceiptsEnabled]);

  // Smooth scroll to latest message when conversation updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanText = draft.trim();
    if (!cleanText || !selectedPeer || !myUid || sending) return;
    if (cleanText.length > 4000) {
      onToast('الرسالة طويلة جداً (الحد الأقصى 4000 حرف)');
      return;
    }

    setSending(true);
    const chatId = buildChatId(myUid, selectedPeer.uid);
    const isMyUserA = myUid < selectedPeer.uid;
    const userA = isMyUserA ? myUid : selectedPeer.uid;
    const userB = isMyUserA ? selectedPeer.uid : myUid;
    const myName = (currentUser?.displayName || settings.userName || 'مستخدم').slice(0, 80);
    const peerName = (selectedPeer.displayName || 'مستخدم').slice(0, 80);
    const myPhoto = safePhoto(currentUser?.photoUrl || settings.photoUrl);
    const peerPhoto = safePhoto(selectedPeer.photoDataUrl);

    try {
      const chatRef = doc(db, 'chats', chatId);
      const existingSnap = await getDoc(chatRef);
      const prevData = existingSnap.exists() ? existingSnap.data() : null;

      const prevUnreadA = Number(prevData?.unreadForA ?? 0);
      const prevUnreadB = Number(prevData?.unreadForB ?? 0);

      const chatPayload: Record<string, unknown> = {
        chatId,
        userA,
        userB,
        userAName: isMyUserA ? myName : peerName,
        userBName: isMyUserA ? peerName : myName,
        lastMessageText: cleanText.slice(0, 480),
        lastMessageSenderId: myUid,
        lastMessageStatus: 'sent',
        unreadForA: isMyUserA ? 0 : prevUnreadA + 1,
        unreadForB: isMyUserA ? prevUnreadB + 1 : 0,
        updatedAt: serverTimestamp(),
      };

      const photoA = isMyUserA ? myPhoto : peerPhoto;
      const photoB = isMyUserA ? peerPhoto : myPhoto;
      if (photoA) chatPayload.userAPhoto = photoA;
      if (photoB) chatPayload.userBPhoto = photoB;

      if (!existingSnap.exists()) {
        chatPayload.createdAt = serverTimestamp();
        await setDoc(chatRef, chatPayload);
      } else {
        await updateDoc(chatRef, chatPayload);
      }

      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await setDoc(doc(db, 'chats', chatId, 'messages', msgId), {
        id: msgId,
        chatId,
        senderId: myUid,
        recipientId: selectedPeer.uid,
        senderName: myName,
        text: cleanText,
        status: 'sent',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setDraft('');
    } catch (err) {
      onToast('تعذر إرسال الرسالة، تأكد من الاتصال بالإنترنت');
      try {
        handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
      } catch {
        // Logged cleanly
      }
    } finally {
      setSending(false);
    }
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
              {pendingDeleteMsg.text}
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

      {/* Explicit dir="ltr" Grid -> Col 1 is Visually LEFT (Unread Messages + Users), Col 2 is Visually RIGHT (Active 1-on-1 Chat) */}
      <div
        dir="ltr"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0"
      >
        {/* VISUALLY LEFT SIDEBAR: Top = Unread Messages, Directly Below = Registered Users */}
        <aside
          dir="rtl"
          className="lg:col-span-4 flex flex-col gap-3.5 min-h-0 h-full"
        >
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
                  ? 'flex items-center gap-2 bg-[#202c33] rounded-lg px-3 py-1.5'
                  : isFB
                  ? 'flex items-center gap-2 bg-[#3a3b3c] rounded-full px-3 py-1.5'
                  : 'flex items-center gap-2 bg-slate-950/85 border border-cyan-400/40 rounded-xl px-3 py-2'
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
                placeholder="ابحث عن عضو مسجل..."
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
              />
            </div>
          </div>

          {/* 1. TOP LEFT SECTION: Unread Messages */}
          <div
            className={
              isWA
                ? 'bg-[#111b21] border border-[#2a3942] rounded-xl p-3 flex flex-col gap-2 max-h-[200px] shrink-0'
                : isFB
                ? 'bg-[#242526] border border-[#3e4042] rounded-xl p-3 flex flex-col gap-2 max-h-[200px] shrink-0'
                : 'cosmic-panel cosmic-panel-gold rounded-2xl p-3.5 flex flex-col gap-2.5 max-h-[210px] shrink-0'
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
              {unreadThreads.length === 0 ? (
                <p className="text-xs text-slate-300/80 py-2 text-center">
                  لا توجد رسائل غير مقروءة حالياً
                </p>
              ) : (
                unreadThreads.map((t) => (
                  <button
                    key={t.chatId}
                    type="button"
                    onClick={() => onSelectPeer(t.peerId)}
                    className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-xl border text-right transition-all cursor-pointer ${
                      selectedPeerId === t.peerId
                        ? 'bg-amber-500/25 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
                        : 'bg-slate-950/70 border-amber-400/30 hover:border-amber-300/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar size="sm" photoUrl={t.peerPhoto} />
                      <div className="min-w-0">
                        <p className="font-display font-bold text-xs text-white truncate">
                          {t.peerName}
                        </p>
                        <p className="text-[11px] text-amber-100/80 truncate">
                          {t.lastMessageText || 'رسالة جديدة'}
                        </p>
                      </div>
                    </div>
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0 shadow">
                      {t.unreadCount}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* 2. DIRECTLY BELOW: Real Registered Users List */}
          <div
            className={
              isWA
                ? 'bg-[#111b21] border border-[#2a3942] rounded-xl p-3 flex-1 min-h-[220px] flex flex-col gap-2'
                : isFB
                ? 'bg-[#242526] border border-[#3e4042] rounded-xl p-3 flex-1 min-h-[220px] flex flex-col gap-2'
                : 'cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 flex-1 min-h-[220px] flex flex-col gap-2.5'
            }
          >
            <div
              className={`flex items-center justify-between pb-2 shrink-0 border-b ${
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
                <h3 className="font-display font-extrabold text-sm text-white">
                  المستخدمون المسجلون
                </h3>
              </div>
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  isWA
                    ? 'text-[#00a884]'
                    : isFB
                    ? 'text-[#45bd62]'
                    : 'text-cyan-200'
                }`}
              >
                {visibleUsers.filter((u) => u.isOnline).length} متصل
              </span>
            </div>

            <div className="flex-1 overflow-y-auto cosmic-scroll space-y-2 pr-0.5">
              {visibleUsers.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <UserCheck className="w-8 h-8 text-cyan-400/60 mx-auto" />
                  <p className="text-xs text-slate-300">
                    لا يوجد مستخدمون آخرون مطابقون حالياً. عند تسجيل أعضاء جدد سيظهرون هنا فوراً بحالة اتصالهم.
                  </p>
                </div>
              ) : (
                visibleUsers.map((user) => {
                  const isSelected = selectedPeerId === user.uid;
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
                      className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-500/25 border-amber-300/80 shadow-[0_0_20px_rgba(34,211,238,0.3)]'
                          : 'bg-slate-950/70 border-cyan-400/25 hover:border-cyan-300/65 hover:bg-slate-900/90'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <UserAvatar
                            size="sm"
                            withCrown={user.showCrown}
                            photoUrl={user.photoDataUrl}
                          />
                          <span
                            className={`absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full border-2 border-slate-950 ${
                              user.isOnline
                                ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                                : 'bg-slate-500'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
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
                        </div>
                      </div>

                      {unreadForMe > 0 && (
                        <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                          {unreadForMe}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* VISUALLY RIGHT MAIN WINDOW: Persistent 1-on-1 Conversation */}
        <section
          dir="rtl"
          className={
            isWA
              ? 'lg:col-span-8 bg-[#0b141a] border border-[#2a3942] rounded-xl flex flex-col overflow-hidden min-h-[380px]'
              : isFB
              ? 'lg:col-span-8 bg-[#242526] border border-[#3e4042] rounded-xl flex flex-col overflow-hidden min-h-[380px]'
              : 'lg:col-span-8 cosmic-panel cosmic-panel-purple rounded-2xl flex flex-col overflow-hidden min-h-[380px]'
          }
        >
          {!selectedPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                  isWA
                    ? 'bg-[#202c33] border border-[#00a884]/50'
                    : isFB
                    ? 'bg-[#3a3b3c] border border-[#1877f2]/50'
                    : 'bg-gradient-to-br from-cyan-500/25 via-purple-500/25 to-amber-500/25 border-2 border-cyan-400/50 shadow-[0_0_30px_rgba(34,211,238,0.3)]'
                }`}
              >
                <MessageCircle
                  className={`w-8 h-8 ${
                    isWA
                      ? 'text-[#00a884]'
                      : isFB
                      ? 'text-[#1877f2]'
                      : 'text-cyan-300'
                  }`}
                />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="font-display font-extrabold text-lg text-white">
                  اختر مستخدماً لبدء المحادثة الخاصة
                </h3>
                <p className="text-xs sm:text-sm text-sky-200/80 leading-relaxed">
                  تظهر في جهة اليسار الرسائل غير المقروءة وقائمة المستخدمين المسجلين فعلياً مع حالة اتصالهم. تُحفظ جميع الرسائل بشكل دائم مع تتبع حقيقي لحالة الإرسال والاستلام والقراءة.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Active Conversation Header */}
              <div
                className={`flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0 ${
                  isWA
                    ? 'bg-[#202c33] border-[#2a3942]'
                    : isFB
                    ? 'bg-[#242526] border-[#3e4042]'
                    : 'border-purple-400/30 bg-slate-950/75'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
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

                {/* Direct Real WebRTC Voice & Video Call Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartCall(selectedPeer, 'audio')}
                    disabled={selectedPeer.allowIncomingCalls === 'none'}
                    title={
                      selectedPeer.allowIncomingCalls === 'none'
                        ? 'هذا العضو لا يستقبل مكالمات حالياً'
                        : 'إجراء مكالمة صوتية حقيقية'
                    }
                    className="btn-3d-cyan flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/95 hover:bg-cyan-500/25 border-2 border-cyan-400/60 text-cyan-100 text-xs font-bold disabled:opacity-40 cursor-pointer"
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
                    className="btn-3d-purple flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600/80 to-indigo-600/80 hover:from-purple-500 hover:to-indigo-500 border-2 border-purple-300/60 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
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
                      تُحفظ جميع الرسائل بأمان في قاعدة البيانات ولا تُحذف تلقائياً.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === myUid;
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
                        className={`flex flex-col ${
                          isMine ? 'items-start' : 'items-end'
                        }`}
                      >
                        <div
                          className={`group relative max-w-[82%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 border shadow-lg ${bubbleClass}`}
                        >
                          <p
                            className="leading-relaxed whitespace-pre-wrap break-words"
                            style={{ fontSize: `${settings.chatFontSize}px` }}
                          >
                            {msg.text}
                          </p>

                          <div className="flex items-center justify-between gap-4 mt-1.5 pt-1 border-t border-white/10">
                            <span className="text-[10px] text-slate-200/80 tabular-nums">
                              {formatArabicTime(msg.createdAtMs)}
                            </span>

                            <div className="flex items-center gap-2">
                              {isMine && renderStatusBadge(msg.status)}
                              <button
                                type="button"
                                onClick={() => setPendingDeleteMsg(msg)}
                                title="حذف الرسالة"
                                aria-label="حذف الرسالة"
                                className="opacity-60 group-hover:opacity-100 hover:text-rose-300 text-slate-200 transition-opacity cursor-pointer"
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

              {/* Composer */}
              <form
                onSubmit={handleSendMessage}
                className={`p-3 border-t flex items-end gap-2.5 shrink-0 ${
                  isWA
                    ? 'bg-[#202c33] border-[#2a3942]'
                    : isFB
                    ? 'bg-[#242526] border-[#3e4042]'
                    : 'border-purple-400/25 bg-slate-950/80'
                }`}
              >
                <textarea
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
                  placeholder={`اكتب رسالة خاصة إلى ${selectedPeer.displayName}...`}
                  className={
                    isWA
                      ? 'flex-1 bg-[#2a3942] border border-[#374248] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none resize-none max-h-28'
                      : isFB
                      ? 'flex-1 bg-[#3a3b3c] border border-[#4e4f50] rounded-full px-4 py-2 text-sm text-white placeholder:text-slate-400 outline-none resize-none max-h-28'
                      : 'flex-1 bg-slate-900/90 border-2 border-cyan-400/40 focus:border-amber-300/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none resize-none max-h-28'
                  }
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className={
                    isWA
                      ? 'px-4 py-2.5 rounded-xl bg-[#00a884] hover:bg-[#06cf9c] text-[#111b21] font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0'
                      : isFB
                      ? 'px-4 py-2.5 rounded-full bg-[#1877f2] hover:bg-[#166fe5] text-white font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0'
                      : 'shimmer-sweep btn-3d-gold px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 text-slate-950 font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0'
                  }
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'جاري الإرسال...' : 'إرسال'}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
