import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Film,
  Heart,
  Lock,
  Pause,
  Pin,
  Play,
  Plus,
  Send,
  Share2,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { db } from '../../firebase';
import type { Novel, SocialPost } from '../../types';
import { UniversalVideoPlayer } from '../UniversalVideoPlayer';
import {
  awardMegaXp,
  loadMegaState,
  saveMegaState,
  type MegaState,
} from '../../utils/megaFeaturesStore';

interface WatchRoomDoc {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  mode: 'read' | 'watch';
  novelId?: string;
  chapterIndex?: number;
  videoTimeSec?: number;
  isPlaying?: boolean;
  viewersCount?: number;
  lastReaction?: string;
}

interface SimpleMsg {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAtMs?: number;
}

interface PollOption {
  label: string;
  votes: number;
}

interface GroupDoc {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  description: string;
  kind: 'group' | 'channel';
  privacy: 'public' | 'private';
  pinnedText?: string;
  membersCount: number;
  pollQuestion?: string;
  pollOptions?: PollOption[];
}

export interface WatchRoomsTabProps {
  currentUid: string;
  userName: string;
  novels: Novel[];
  megaState: MegaState;
  onToast: (msg: string) => void;
}

export const WatchRoomsTab: React.FC<WatchRoomsTabProps> = ({
  currentUid,
  userName,
  novels,
  megaState,
  onToast,
}) => {
  const [rooms, setRooms] = useState<WatchRoomDoc[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SimpleMsg[]>([]);
  const [msgInput, setMsgInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newMode, setNewMode] = useState<'read' | 'watch'>('read');
  const [newNovelId, setNewNovelId] = useState(novels[0]?.id ?? '');
  const [creating, setCreating] = useState(false);

  const settings = megaState.settings;

  useEffect(() => {
    if (!currentUid) return;
    const q = query(collection(db, 'watch_rooms'), orderBy('updatedAt', 'desc'), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: WatchRoomDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            hostId: String(data.hostId ?? ''),
            hostName: String(data.hostName ?? 'عضو'),
            title: String(data.title ?? 'غرفة جماعية'),
            mode: data.mode === 'watch' ? 'watch' : 'read',
            novelId: data.novelId ? String(data.novelId) : undefined,
            chapterIndex: typeof data.chapterIndex === 'number' ? data.chapterIndex : 0,
            videoTimeSec: typeof data.videoTimeSec === 'number' ? data.videoTimeSec : 0,
            isPlaying: Boolean(data.isPlaying),
            viewersCount: typeof data.viewersCount === 'number' ? data.viewersCount : 1,
            lastReaction: data.lastReaction ? String(data.lastReaction) : undefined,
          };
        });
        setRooms(list);
      },
      () => {
        // ignore transient errors
      }
    );
    return () => unsub();
  }, [currentUid]);

  useEffect(() => {
    if (!activeRoomId || !currentUid) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'watch_rooms', activeRoomId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              authorId: String(x.authorId ?? ''),
              authorName: String(x.authorName ?? 'عضو'),
              text: String(x.text ?? ''),
            };
          })
        );
      },
      () => {}
    );
    return () => unsub();
  }, [activeRoomId, currentUid]);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? null;
  const activeNovel = activeRoom?.novelId
    ? novels.find((n) => n.id === activeRoom.novelId) ?? novels[0]
    : novels[0];
  const chapterIndex = Math.min(
    activeRoom?.chapterIndex ?? 0,
    Math.max(0, (activeNovel?.chapters.length ?? 1) - 1)
  );
  const activeChapter = activeNovel?.chapters[chapterIndex];

  const handleCreateRoom = async () => {
    if (!currentUid) {
      onToast('يرجى تسجيل الدخول لإنشاء غرفة جماعية.');
      return;
    }
    const title = newTitle.trim();
    if (!title) {
      onToast('اكتب عنوان الغرفة أولاً.');
      return;
    }
    setCreating(true);
    try {
      const id = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'watch_rooms', id), {
        id,
        hostId: currentUid,
        hostName: userName || 'عضو',
        title: title.slice(0, 120),
        mode: newMode,
        novelId: newMode === 'read' ? newNovelId || novels[0]?.id || '' : '',
        chapterIndex: 0,
        videoTimeSec: 0,
        isPlaying: false,
        viewersCount: 1,
        lastReaction: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTitle('');
      setShowCreate(false);
      setActiveRoomId(id);
      awardMegaXp(30, { watchRoomsJoined: 1 });
      onToast('تم إنشاء الغرفة الجماعية ومشاركتها مع الأعضاء (+30 XP)');
    } catch {
      onToast('تعذر إنشاء الغرفة حالياً — تأكد من الاتصال بالإنترنت.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (room: WatchRoomDoc) => {
    setActiveRoomId(room.id);
    awardMegaXp(15, { watchRoomsJoined: 1 });
    try {
      await updateDoc(doc(db, 'watch_rooms', room.id), {
        viewersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore if restricted
    }
  };

  const handleSendRoomMsg = async () => {
    if (!activeRoom || !currentUid) return;
    const text = msgInput.trim();
    if (!text) return;
    setMsgInput('');
    try {
      const id = `rm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'watch_rooms', activeRoom.id, 'messages', id), {
        id,
        authorId: currentUid,
        authorName: userName || 'عضو',
        text: text.slice(0, 1000),
        createdAt: serverTimestamp(),
      });
    } catch {
      onToast('تعذر إرسال الرسالة في الغرفة.');
    }
  };

  const handleReaction = async (emoji: string) => {
    if (!activeRoom) return;
    try {
      await updateDoc(doc(db, 'watch_rooms', activeRoom.id), {
        lastReaction: `${emoji} ${userName}`,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleChangeChapter = async (delta: number) => {
    if (!activeRoom || !activeNovel) return;
    const nextIdx = Math.max(0, Math.min(activeNovel.chapters.length - 1, chapterIndex + delta));
    try {
      await updateDoc(doc(db, 'watch_rooms', activeRoom.id), {
        chapterIndex: nextIdx,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleTogglePlay = async () => {
    if (!activeRoom) return;
    try {
      await updateDoc(doc(db, 'watch_rooms', activeRoom.id), {
        isPlaying: !activeRoom.isPlaying,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await deleteDoc(doc(db, 'watch_rooms', roomId));
      if (activeRoomId === roomId) setActiveRoomId(null);
      onToast('تم حذف الغرفة.');
    } catch {
      onToast('لا يمكنك حذف هذه الغرفة.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-display font-black text-white">
            غرف القراءة والمشاهدة الجماعية المباشرة
          </h3>
          <p className="text-xs text-slate-300">
            اقرأ الفصول أو شاهد بالتزامن مع أصدقائك لحظياً مع دردشة جانبية وتفاعلات فورية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold bg-gradient-to-l from-cyan-500 to-sky-500 text-slate-950 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إنشاء غرفة جديدة
        </button>
      </div>

      {showCreate && (
        <div className="rounded-2xl bg-slate-900/80 border border-cyan-400/35 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان الغرفة (مثال: سهرة رواية طائر العنقاء)"
              className="sm:col-span-2 rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            />
            <select
              value={newMode}
              onChange={(e) => setNewMode(e.target.value === 'watch' ? 'watch' : 'read')}
              className="rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="read">غرفة قراءة جماعية</option>
              <option value="watch">غرفة مشاهدة متزامنة</option>
            </select>
          </div>
          {newMode === 'read' && (
            <select
              value={newNovelId}
              onChange={(e) => setNewNovelId(e.target.value)}
              className="w-full rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            >
              {novels.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title} — {n.author}
                </option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl px-3 py-1.5 text-xs text-slate-300 bg-white/5 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateRoom()}
              className="rounded-xl px-4 py-1.5 text-xs font-bold bg-emerald-500 text-slate-950 cursor-pointer disabled:opacity-50"
            >
              {creating ? 'جارٍ الإنشاء...' : 'إطلاق الغرفة'}
            </button>
          </div>
        </div>
      )}

      {!activeRoom ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {rooms.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-white/20 bg-slate-900/50 p-8 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-cyan-300 mx-auto" />
              <p className="text-sm font-bold text-white">لا توجد غرف نشطة الآن</p>
              <p className="text-xs text-slate-400">
                كن أول من يفتح غرفة قراءة أو مشاهدة جماعية ودعُ أصدقاءك للانضمام!
              </p>
            </div>
          ) : (
            rooms.map((room) => (
              <div
                key={room.id}
                className="rounded-2xl bg-slate-900/75 border border-white/15 hover:border-cyan-400/50 p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        room.mode === 'read'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-fuchsia-500/20 text-fuchsia-200'
                      }`}
                    >
                      {room.mode === 'read' ? 'قراءة جماعية' : 'مشاهدة متزامنة'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      👥 {room.viewersCount ?? 1}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-white">{room.title}</h4>
                  <p className="text-[11px] text-slate-400">المضيف: {room.hostName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleJoinRoom(room)}
                    className="flex-1 rounded-xl py-2 text-xs font-bold bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-100 cursor-pointer"
                  >
                    انضم للغرفة
                  </button>
                  {room.hostId === currentUid && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteRoom(room.id)}
                      className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                      title="حذف الغرفة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main Stage */}
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/80 border border-cyan-400/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div>
                <h4 className="text-base font-bold text-white">{activeRoom.title}</h4>
                <p className="text-[11px] text-cyan-200">
                  المضيف: {activeRoom.hostName} • تزامن تلقائي:{' '}
                  {settings.watchAutoSync ? 'مفعّل' : 'متوقف'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoomId(null)}
                className="rounded-xl px-3 py-1.5 text-xs font-bold bg-white/10 text-slate-200 cursor-pointer"
              >
                العودة للغرف
              </button>
            </div>

            {activeRoom.mode === 'read' && activeChapter ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 p-2.5">
                  <button
                    type="button"
                    onClick={() => void handleChangeChapter(-1)}
                    disabled={chapterIndex === 0}
                    className="rounded-lg px-3 py-1 text-xs bg-white/10 text-white disabled:opacity-40 cursor-pointer"
                  >
                    الفصل السابق
                  </button>
                  <span className="text-xs font-bold text-amber-200 truncate">
                    {activeNovel?.title} — {activeChapter.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleChangeChapter(1)}
                    disabled={chapterIndex >= (activeNovel?.chapters.length ?? 1) - 1}
                    className="rounded-lg px-3 py-1 text-xs bg-white/10 text-white disabled:opacity-40 cursor-pointer"
                  >
                    الفصل التالي
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto cosmic-scroll rounded-xl bg-slate-950/60 p-4 space-y-3 text-sm leading-loose text-slate-100">
                  {activeChapter.content.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-950/80 border border-white/10 p-6 flex flex-col items-center justify-center gap-4 text-center">
                <Film className="w-12 h-12 text-fuchsia-300" />
                <div>
                  <p className="text-sm font-bold text-white">
                    حالة العرض المتزامن:{' '}
                    {activeRoom.isPlaying ? '▶ قيد التشغيل الجماعي' : '⏸ متوقف مؤقتاً'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    يتزامن زر التشغيل والتوقيت لحظياً لدى جميع المشاركين في الغرفة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleTogglePlay()}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold bg-gradient-to-l from-fuchsia-500 to-cyan-500 text-slate-950 cursor-pointer"
                >
                  {activeRoom.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {activeRoom.isPlaying ? 'إيقاف للجميع' : 'تشغيل للجميع'}
                </button>
              </div>
            )}

            {settings.watchShowReactions && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-1.5">
                  {['❤️', '🔥', '👏', '😂', '✨', '📖'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => void handleReaction(em)}
                      className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/15 text-base cursor-pointer transition-transform hover:scale-110"
                    >
                      {em}
                    </button>
                  ))}
                </div>
                {activeRoom.lastReaction && (
                  <span className="text-xs text-amber-200 font-bold">
                    آخر تفاعل: {activeRoom.lastReaction}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Side Chat */}
          {settings.watchShowSideChat && (
            <div className="rounded-2xl bg-slate-900/80 border border-white/15 p-3 flex flex-col h-96">
              <h5 className="text-xs font-bold text-cyan-200 pb-2 border-b border-white/10">
                دردشة الغرفة المباشرة
              </h5>
              <div className="flex-1 overflow-y-auto cosmic-scroll py-2 space-y-2">
                {messages.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center pt-6">
                    ابدأ الحديث مع رفاق الغرفة...
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl px-2.5 py-1.5 text-xs ${
                        m.authorId === currentUid
                          ? 'bg-cyan-500/20 border border-cyan-400/30 text-white'
                          : 'bg-white/5 text-slate-200'
                      }`}
                    >
                      <span className="font-bold text-[10px] text-amber-200 block">
                        {m.authorName}
                      </span>
                      {m.text}
                    </div>
                  ))
                )}
              </div>
              <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                <input
                  type="text"
                  value={msgInput}
                  onChange={(e) => setMsgInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSendRoomMsg();
                  }}
                  placeholder="اكتب تعليقك..."
                  className="flex-1 rounded-xl bg-slate-950/90 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSendRoomMsg()}
                  className="p-2 rounded-xl bg-cyan-500 text-slate-950 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export interface GroupsChannelsTabProps {
  currentUid: string;
  userName: string;
  megaState: MegaState;
  onToast: (msg: string) => void;
}

export const GroupsChannelsTab: React.FC<GroupsChannelsTabProps> = ({
  currentUid,
  userName,
  megaState,
  onToast,
}) => {
  const [groups, setGroups] = useState<GroupDoc[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SimpleMsg[]>([]);
  const [msgText, setMsgText] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState<'group' | 'channel'>('group');
  const [privacy, setPrivacy] = useState<'public' | 'private'>(megaState.settings.groupsDefaultPrivacy);
  const [pinnedText, setPinnedText] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');

  useEffect(() => {
    if (!currentUid) return;
    const q = query(collection(db, 'groups'), orderBy('updatedAt', 'desc'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setGroups(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              ownerId: String(x.ownerId ?? ''),
              ownerName: String(x.ownerName ?? 'عضو'),
              name: String(x.name ?? 'مجموعة'),
              description: String(x.description ?? ''),
              kind: x.kind === 'channel' ? 'channel' : 'group',
              privacy: x.privacy === 'private' ? 'private' : 'public',
              pinnedText: x.pinnedText ? String(x.pinnedText) : undefined,
              membersCount: typeof x.membersCount === 'number' ? x.membersCount : 1,
              pollQuestion: x.pollQuestion ? String(x.pollQuestion) : undefined,
              pollOptions: Array.isArray(x.pollOptions) ? (x.pollOptions as PollOption[]) : undefined,
            };
          })
        );
      },
      () => {}
    );
    return () => unsub();
  }, [currentUid]);

  useEffect(() => {
    if (!activeGroupId || !currentUid) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'groups', activeGroupId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              authorId: String(x.authorId ?? ''),
              authorName: String(x.authorName ?? 'عضو'),
              text: String(x.text ?? ''),
            };
          })
        );
      },
      () => {}
    );
    return () => unsub();
  }, [activeGroupId, currentUid]);

  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? null;

  const handleCreateGroup = async () => {
    if (!currentUid) {
      onToast('يرجى تسجيل الدخول لإنشاء مجموعة أو قناة.');
      return;
    }
    if (!name.trim()) {
      onToast('أدخل اسم المجموعة أو القناة.');
      return;
    }
    try {
      const id = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const opts: PollOption[] = [];
      if (pollQuestion.trim() && pollOpt1.trim() && pollOpt2.trim()) {
        opts.push({ label: pollOpt1.trim(), votes: 0 }, { label: pollOpt2.trim(), votes: 0 });
      }
      await setDoc(doc(db, 'groups', id), {
        id,
        ownerId: currentUid,
        ownerName: userName || 'عضو',
        name: name.trim().slice(0, 100),
        description: desc.trim().slice(0, 400),
        kind,
        privacy,
        pinnedText: pinnedText.trim().slice(0, 600),
        membersCount: 1,
        pollQuestion: opts.length ? pollQuestion.trim().slice(0, 240) : '',
        pollOptions: opts,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setName('');
      setDesc('');
      setPinnedText('');
      setPollQuestion('');
      setPollOpt1('');
      setPollOpt2('');
      setShowCreate(false);
      setActiveGroupId(id);
      awardMegaXp(35, { groupsJoined: 1 });
      onToast('تم إنشاء المجموعة بنجاح (+35 XP)');
    } catch {
      onToast('تعذر إنشاء المجموعة حالياً.');
    }
  };

  const handleVote = async (group: GroupDoc, optIdx: number) => {
    if (!group.pollOptions) return;
    const updated = group.pollOptions.map((o, idx) =>
      idx === optIdx ? { ...o, votes: (o.votes || 0) + 1 } : o
    );
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        pollOptions: updated,
        updatedAt: serverTimestamp(),
      });
      awardMegaXp(10);
      onToast('تم تسجيل صوتك في الاستطلاع!');
    } catch {
      onToast('تعذر التصويت حالياً.');
    }
  };

  const handleSendMsg = async () => {
    if (!activeGroup || !currentUid || !msgText.trim()) return;
    const text = msgText.trim();
    setMsgText('');
    try {
      const id = `gm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'groups', activeGroup.id, 'messages', id), {
        id,
        authorId: currentUid,
        authorName: userName || 'عضو',
        text: text.slice(0, 1500),
        createdAt: serverTimestamp(),
      });
      awardMegaXp(8, { groupMessagesSent: 1 });
    } catch {
      onToast('تعذر إرسال الرسالة.');
    }
  };

  const handleJoin = async (g: GroupDoc) => {
    setActiveGroupId(g.id);
    const st = loadMegaState();
    if (!st.joinedGroupIds.includes(g.id)) {
      saveMegaState({ ...st, joinedGroupIds: [...st.joinedGroupIds, g.id] });
      awardMegaXp(15, { groupsJoined: 1 });
      try {
        await updateDoc(doc(db, 'groups', g.id), {
          membersCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore
      }
    }
  };

  const sortedGroups = useMemo(() => {
    const copy = [...groups];
    if (megaState.settings.groupsDefaultSort === 'members') {
      copy.sort((a, b) => b.membersCount - a.membersCount);
    }
    return copy;
  }, [groups, megaState.settings.groupsDefaultSort]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-display font-black text-white">المجموعات والقنوات</h3>
          <p className="text-xs text-slate-300">
            مجتمعات نقاش عامة وخاصة، قنوات إعلان، منشورات مثبتة، واستطلاعات رأي حية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold bg-gradient-to-l from-emerald-400 to-cyan-400 text-slate-950 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إنشاء مجموعة / قناة
        </button>
      </div>

      {showCreate && (
        <div className="rounded-2xl bg-slate-900/85 border border-emerald-400/35 p-4 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسم المجموعة أو القناة"
              className="sm:col-span-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value === 'channel' ? 'channel' : 'group')}
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="group">مجموعة نقاش</option>
              <option value="channel">قناة بث</option>
            </select>
            <select
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value === 'private' ? 'private' : 'public')}
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="public">عامة</option>
              <option value="private">خاصة</option>
            </select>
          </div>
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="وصف قصير"
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <input
            type="text"
            value={pinnedText}
            onChange={(e) => setPinnedText(e.target.value)}
            placeholder="رسالة مثبتة في أعلى المجموعة (اختياري)"
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="سؤال استطلاع رأي (اختياري)"
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={pollOpt1}
              onChange={(e) => setPollOpt1(e.target.value)}
              placeholder="الخيار الأول"
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={pollOpt2}
              onChange={(e) => setPollOpt2(e.target.value)}
              placeholder="الخيار الثاني"
              className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl px-3 py-1.5 text-xs bg-white/5 text-slate-300 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => void handleCreateGroup()}
              className="rounded-xl px-4 py-1.5 text-xs font-bold bg-emerald-400 text-slate-950 cursor-pointer"
            >
              حفظ ونشر
            </button>
          </div>
        </div>
      )}

      {!activeGroup ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedGroups.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-white/20 bg-slate-900/50 p-8 text-center space-y-2">
              <Users className="w-8 h-8 text-emerald-300 mx-auto" />
              <p className="text-sm font-bold text-white">ابدأ أول مجتمع أو قناة</p>
              <p className="text-xs text-slate-400">
                اجمع القراء والكتّاب في مجموعة نقاش أو قناة متخصصة مع تصويت حي.
              </p>
            </div>
          ) : (
            sortedGroups.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl bg-slate-900/75 border border-white/15 hover:border-emerald-400/50 p-4 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 inline-flex items-center gap-1">
                      {g.privacy === 'private' && <Lock className="w-3 h-3" />}
                      {g.kind === 'channel' ? 'قناة' : 'مجموعة'}
                    </span>
                    <span className="text-[11px] text-slate-400">👥 {g.membersCount}</span>
                  </div>
                  <h4 className="font-bold text-sm text-white">{g.name}</h4>
                  {g.description && <p className="text-xs text-slate-300 line-clamp-2">{g.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => void handleJoin(g)}
                  className="w-full rounded-xl py-2 text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-100 cursor-pointer"
                >
                  دخول {g.kind === 'channel' ? 'القناة' : 'المجموعة'}
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-900/80 border border-emerald-400/30 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <h4 className="text-base font-bold text-white">{activeGroup.name}</h4>
              <p className="text-[11px] text-slate-400">
                المؤسس: {activeGroup.ownerName} • {activeGroup.membersCount} عضو
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveGroupId(null)}
              className="rounded-xl px-3 py-1.5 text-xs bg-white/10 text-slate-200 cursor-pointer"
            >
              رجوع للقائمة
            </button>
          </div>

          {megaState.settings.groupsShowPinnedBanner && activeGroup.pinnedText && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 flex items-start gap-2 text-xs text-amber-100">
              <Pin className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{activeGroup.pinnedText}</span>
            </div>
          )}

          {megaState.settings.groupsAutoPlayPolls &&
            activeGroup.pollQuestion &&
            activeGroup.pollOptions &&
            activeGroup.pollOptions.length > 0 && (
              <div className="rounded-xl bg-slate-950/75 border border-cyan-400/25 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
                  <BarChart3 className="w-4 h-4" />
                  {activeGroup.pollQuestion}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeGroup.pollOptions.map((opt, idx) => {
                    const total = Math.max(
                      1,
                      activeGroup.pollOptions!.reduce((sum, o) => sum + (o.votes || 0), 0)
                    );
                    const pct = Math.round(((opt.votes || 0) / total) * 100);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleVote(activeGroup, idx)}
                        className="relative overflow-hidden rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-right cursor-pointer hover:border-cyan-400/50"
                      >
                        <div
                          className="absolute inset-y-0 right-0 bg-cyan-500/20"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between text-xs text-white font-bold">
                          <span>{opt.label}</span>
                          <span>
                            {opt.votes || 0} ({pct}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          <div
            className={`max-h-72 overflow-y-auto cosmic-scroll ${
              megaState.settings.groupsCompactMessages ? 'space-y-1' : 'space-y-2'
            } py-1`}
          >
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                لا توجد رسائل بعد — اكتب أول منشور أو رسالة في المجموعة!
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl px-3 ${
                    megaState.settings.groupsCompactMessages ? 'py-1' : 'py-2'
                  } text-xs ${
                    m.authorId === currentUid
                      ? 'bg-emerald-500/20 border border-emerald-400/30 text-white'
                      : 'bg-white/5 text-slate-200'
                  }`}
                >
                  <span className="font-bold text-[10px] text-emerald-200 block">
                    {m.authorName}
                  </span>
                  {m.text}
                </div>
              ))
            )}
          </div>

          {(activeGroup.kind === 'group' || activeGroup.ownerId === currentUid) && (
            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSendMsg();
                }}
                placeholder={
                  activeGroup.kind === 'channel' ? 'انشر تحديثاً في القناة...' : 'اكتب رسالتك للمجموعة...'
                }
                className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={() => void handleSendMsg()}
                className="inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold bg-emerald-400 text-slate-950 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                إرسال
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export interface ReelsTabProps {
  posts: SocialPost[];
  megaState: MegaState;
  onToast: (msg: string) => void;
}

const SHOWCASE_REELS = [
  {
    id: 'showcase-reel-1',
    title: 'رحلة بين مجرات الخيال العربي',
    author: 'منصة عاصم',
    caption: 'تصفح الروايات والقراءة الليلية المريحة مع صوت المطر ومؤقت النوم من استوديو الكتب المسموعة.',
    gradient: 'from-cyan-900 via-slate-900 to-indigo-950',
    emoji: '🌌',
  },
  {
    id: 'showcase-reel-2',
    title: 'اكتب روايتك وانشرها للعالم',
    author: 'استوديو التأليف',
    caption: 'أنشئ الفصول والشخصيات وصدّر كتابك كملف قابل للطباعة أو انشره مباشرة لقرّاء المنصة.',
    gradient: 'from-amber-900/90 via-slate-900 to-rose-950',
    emoji: '✍️',
  },
  {
    id: 'showcase-reel-3',
    title: 'فيديو سلس لجميع الأعضاء',
    author: 'المجتمع',
    caption: 'أي فيديو تشاركه في المجتمع أو الدردشة يعمل تلقائياً وبسلاسة لدى كل المستخدمين مع حفظ مؤقت محلي.',
    gradient: 'from-emerald-900/90 via-slate-900 to-cyan-950',
    emoji: '🎬',
  },
];

export const ReelsTab: React.FC<ReelsTabProps> = ({ posts, megaState, onToast }) => {
  const videoPosts = useMemo(
    () => posts.filter((p) => p.mediaType === 'video'),
    [posts]
  );
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(megaState.settings.reelsStartMuted);

  const items = videoPosts.length > 0 ? videoPosts : SHOWCASE_REELS;
  const safeIdx = Math.min(index, items.length - 1);
  const current = items[safeIdx];
  const isVideoPost = videoPosts.length > 0;

  const isLiked = megaState.likedReelIds.includes(current.id);
  const isSaved = megaState.savedReelIds.includes(current.id);

  const stepReel = (delta: number) => {
    const next = (safeIdx + delta + items.length) % items.length;
    setIndex(next);
    awardMegaXp(5, { reelsWatched: 1 });
  };

  const toggleLike = () => {
    const st = loadMegaState();
    const exists = st.likedReelIds.includes(current.id);
    const likedReelIds = exists
      ? st.likedReelIds.filter((id) => id !== current.id)
      : [...st.likedReelIds, current.id];
    saveMegaState({ ...st, likedReelIds });
    if (!exists) awardMegaXp(5);
  };

  const toggleSave = () => {
    const st = loadMegaState();
    const exists = st.savedReelIds.includes(current.id);
    const savedReelIds = exists
      ? st.savedReelIds.filter((id) => id !== current.id)
      : [...st.savedReelIds, current.id];
    saveMegaState({ ...st, savedReelIds });
    onToast(exists ? 'تمت الإزالة من المحفوظات.' : 'تم حفظ المقطع في مفضلتك.');
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center justify-between w-full max-w-md">
        <div>
          <h3 className="text-lg font-display font-black text-white">ريلز عاصم</h3>
          <p className="text-[11px] text-slate-400">
            {videoPosts.length > 0
              ? `${videoPosts.length} مقطع فيديو حقيقي من المجتمع`
              : 'مقاطع تعريفية — شارك أي فيديو في المجتمع ليظهر هنا تلقائياً'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="p-2 rounded-xl bg-white/10 text-white cursor-pointer"
          title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      <div className="relative w-full max-w-sm h-[430px] rounded-3xl overflow-hidden border border-cyan-400/35 bg-slate-950 shadow-2xl">
        {isVideoPost ? (
          <div className="w-full h-full flex items-center justify-center bg-black">
            <UniversalVideoPlayer
              key={current.id}
              cacheKey={(current as SocialPost).id}
              chunkCollectionPath={
                (current as SocialPost).mediaChunkCount
                  ? (current as SocialPost).privacy === 'only_me' && (current as SocialPost).authorId
                    ? [
                        'users',
                        (current as SocialPost).authorId!,
                        'private_posts',
                        (current as SocialPost).id,
                        'media_chunks',
                      ]
                    : ['posts', (current as SocialPost).id, 'media_chunks']
                  : undefined
              }
              chunkCount={(current as SocialPost).mediaChunkCount}
              srcUrl={(current as SocialPost).mediaUrl}
              posterUrl={(current as SocialPost).mediaPosterUrl}
              fileName={(current as SocialPost).mediaName}
              mimeType={(current as SocialPost).mediaMimeType}
              sizeBytes={(current as SocialPost).mediaSizeBytes}
              defaultLoop={megaState.settings.reelsLoop}
              defaultMuted={muted}
              className="w-full h-full object-contain"
            />
          </div>
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${(current as typeof SHOWCASE_REELS[0]).gradient} p-6 flex flex-col items-center justify-center text-center gap-4`}
          >
            <span className="text-6xl">{(current as typeof SHOWCASE_REELS[0]).emoji}</span>
            <h4 className="text-xl font-display font-black text-white">
              {(current as typeof SHOWCASE_REELS[0]).title}
            </h4>
            <p className="text-sm text-slate-200 leading-relaxed">
              {(current as typeof SHOWCASE_REELS[0]).caption}
            </p>
          </div>
        )}

        {/* Caption overlay */}
        {megaState.settings.reelsShowCaptions && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-4 pl-14">
            <p className="text-xs font-bold text-amber-200">
              {isVideoPost ? (current as SocialPost).author : (current as typeof SHOWCASE_REELS[0]).author}
            </p>
            <p className="text-xs text-white line-clamp-2 mt-0.5">
              {isVideoPost
                ? (current as SocialPost).content
                : (current as typeof SHOWCASE_REELS[0]).caption}
            </p>
          </div>
        )}

        {/* Side actions */}
        <div className="absolute left-3 bottom-16 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={toggleLike}
            className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer backdrop-blur-md border ${
              isLiked
                ? 'bg-rose-500 text-white border-rose-300'
                : 'bg-black/55 text-white border-white/20'
            }`}
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={toggleSave}
            className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer backdrop-blur-md border ${
              isSaved
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-black/55 text-white border-white/20'
            }`}
          >
            <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(
                isVideoPost
                  ? (current as SocialPost).content
                  : (current as typeof SHOWCASE_REELS[0]).title
              );
              onToast('تم نسخ وصف المقطع لمشاركته.');
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer backdrop-blur-md bg-black/55 text-white border border-white/20"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Arrows */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => stepReel(-1)}
            className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center cursor-pointer"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => stepReel(1)}
            className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>

      {megaState.settings.reelsSwipeHints && (
        <span className="text-[11px] text-slate-400">
          {safeIdx + 1} / {items.length} — استخدم الأسهم للتنقل بين المقاطع
        </span>
      )}
    </div>
  );
};
