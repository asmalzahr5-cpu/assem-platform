import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  CalendarClock,
  Check,
  MessageSquarePlus,
  Plus,
  Send,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { PostPrivacy, SocialPost } from '../../types';
import { UserAvatar } from '../Artwork';
import {
  createCollabNovel,
  deleteScheduledPost,
  saveScheduledPost,
  subscribeCollabNovels,
  subscribeLeaderboard,
  subscribeScheduledPosts,
  syncUserXpToLeaderboard,
  updateCollabNovel,
  voteOnPostPoll,
  type CollabNovelDoc,
  type LeaderboardEntry,
  type ScheduledPostItem,
} from '../../utils/superFeaturesCloud';

// =========================================================================
// #4 REUSABLE INTERACTIVE POLL CARD + POLLS HUB TAB
// =========================================================================
export const PostPollCard: React.FC<{
  post: SocialPost;
  currentUid: string;
  onToast?: (msg: string) => void;
}> = ({ post, currentUid, onToast }) => {
  const options = post.pollOptions ?? [];
  if (options.length === 0) return null;
  const totalVotes = Math.max(
    post.pollTotalVotes ?? 0,
    options.reduce((s, o) => s + o.votes, 0)
  );
  const myChoice = currentUid ? post.pollVoters?.[currentUid] : undefined;

  return (
    <div className="rounded-2xl bg-slate-900/75 border border-cyan-400/30 p-3 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-cyan-200 font-bold">
        <span className="flex items-center gap-1.5">
          <BarChart2 className="w-3.5 h-3.5" /> استطلاع رأي تفاعلي مباشر
        </span>
        <span className="tabular-nums">{totalVotes} صوت</span>
      </div>
      <div className="space-y-1.5">
        {options.map((opt) => {
          const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
          const selected = myChoice === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={async () => {
                if (!currentUid) {
                  onToast?.('سجّل الدخول للتصويت');
                  return;
                }
                try {
                  await voteOnPostPoll({ post, userId: currentUid, optionId: opt.id });
                  onToast?.('تم تسجيل تصويتك مباشرة!');
                } catch {
                  onToast?.('تعذر تسجيل التصويت الآن');
                }
              }}
              className={`relative w-full overflow-hidden rounded-xl border text-right px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                selected
                  ? 'border-cyan-400 text-white bg-cyan-500/15'
                  : 'border-white/10 text-slate-200 bg-slate-950/70 hover:border-cyan-400/50'
              }`}
            >
              <div
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-cyan-500/30 to-indigo-500/20 transition-all"
                style={{ width: `${pct}%` }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  {selected && <Check className="w-3.5 h-3.5 text-cyan-300" />}
                  {opt.label}
                </span>
                <span className="tabular-nums text-[11px] text-cyan-200">
                  {pct}% ({opt.votes})
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const PollsHubTab: React.FC<{
  posts: SocialPost[];
  currentUid: string;
  onAddPollPost: (
    content: string,
    category: string,
    mediaFile: File | null,
    privacy: PostPrivacy,
    pollOptionLabels: string[]
  ) => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ posts, currentUid, onAddPollPost, onToast }) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [creating, setCreating] = useState(false);

  const pollPosts = posts.filter((p) => (p.pollOptions?.length ?? 0) > 0);

  const handleCreate = async () => {
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || cleanOpts.length < 2) {
      onToast('اكتب سؤالاً وخيارين على الأقل للاستطلاع');
      return;
    }
    setCreating(true);
    try {
      await onAddPollPost(question.trim(), 'عام', null, 'public', cleanOpts);
      setQuestion('');
      setOptions(['', '']);
      onToast('تم نشر الاستطلاع المباشر لجميع الأعضاء!');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/35 p-4 space-y-3">
        <h3 className="font-display font-black text-base text-cyan-200 flex items-center gap-2">
          <BarChart2 className="w-5 h-5" /> إنشاء استطلاع رأي أو مسابقة جديدة
        </h3>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="اكتب سؤال الاستطلاع هنا..."
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
        />
        <div className="space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                value={opt}
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                placeholder={`الخيار ${idx + 1}`}
                className="flex-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 rounded-lg text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          {options.length < 6 && (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              + إضافة خيار
            </button>
          )}
          <button
            type="button"
            disabled={creating}
            onClick={() => void handleCreate()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
          >
            {creating ? 'جاري النشر...' : 'نشر الاستطلاع'}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {pollPosts.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            لا توجد استطلاعات حالياً — أنشئ أول استطلاع أو مسابقة!
          </p>
        ) : (
          pollPosts.map((p) => (
            <div key={p.id} className="rounded-2xl bg-slate-950/75 border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-cyan-200">{p.author}</span>
                <span className="text-slate-400">{p.timestamp}</span>
              </div>
              <p className="text-sm font-bold text-white">{p.content}</p>
              <PostPollCard post={p} currentUid={currentUid} onToast={onToast} />
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// =========================================================================
// #10 SCHEDULED POSTS & AUTO-SAVED DRAFTS
// =========================================================================
export const ScheduledPostsTab: React.FC<{
  currentUid: string;
  onPublishNow: (content: string, category: string, privacy: PostPrivacy) => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ currentUid, onPublishNow, onToast }) => {
  const [items, setItems] = useState<ScheduledPostItem[]>([]);
  const [content, setContent] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [privacy, setPrivacy] = useState<PostPrivacy>('public');

  useEffect(() => {
    if (!currentUid) return;
    return subscribeScheduledPosts(currentUid, setItems);
  }, [currentUid]);

  const handleSave = async (status: 'draft' | 'scheduled') => {
    if (!currentUid || !content.trim()) return;
    const targetMs =
      status === 'scheduled' && dateTime ? new Date(dateTime).getTime() : Date.now() + 3600000;
    await saveScheduledPost(currentUid, {
      id: `sch_${Date.now()}`,
      content: content.trim(),
      category: 'عام',
      privacy,
      status,
      scheduledForMs: Number.isFinite(targetMs) ? targetMs : Date.now() + 3600000,
    });
    setContent('');
    setDateTime('');
    onToast(status === 'draft' ? 'تم حفظ المسودة في السحابة' : 'تمت جدولة المنشور للنشر التلقائي!');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-indigo-400/35 p-4 space-y-3">
        <div className="flex items-center gap-2 text-indigo-200">
          <CalendarClock className="w-5 h-5" />
          <h3 className="font-display font-black text-base">جدولة المنشورات والمسودات السحابية</h3>
        </div>
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="اكتب منشورك لحفظه كمسودة أو جدولته للنشر التلقائي..."
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none resize-none"
        />
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
          />
          <select
            value={privacy}
            onChange={(e) => setPrivacy(e.target.value as PostPrivacy)}
            className="rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
          >
            <option value="public">عامة</option>
            <option value="friends">الأصدقاء</option>
            <option value="only_me">أنا فقط</option>
          </select>
          <button
            type="button"
            onClick={() => void handleSave('draft')}
            className="px-3.5 py-2 rounded-xl bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            حفظ كمسودة
          </button>
          <button
            type="button"
            onClick={() => void handleSave('scheduled')}
            className="px-3.5 py-2 rounded-xl bg-indigo-500 text-white text-xs font-bold cursor-pointer"
          >
            جدولة النشر
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">لا توجد مسودات أو منشورات مجدولة حالياً.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-2xl bg-slate-950/75 border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                  item.status === 'scheduled'
                    ? 'bg-indigo-500/25 text-indigo-200'
                    : 'bg-slate-700 text-slate-200'
                }`}>
                  {item.status === 'scheduled'
                    ? `مجدول: ${new Date(item.scheduledForMs).toLocaleString('ar-EG')}`
                    : 'مسودة'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onPublishNow(item.content, item.category, item.privacy);
                      await deleteScheduledPost(currentUid, item.id);
                      onToast('تم نشر المنشور الآن!');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> انشر الآن
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteScheduledPost(currentUid, item.id)}
                    className="p-1 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-100 whitespace-pre-wrap">{item.content}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// =========================================================================
// #11 COLLABORATIVE NOVELS EDITOR
// =========================================================================
export const CollabNovelsTab: React.FC<{
  currentUid: string;
  userName: string;
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, onToast }) => {
  const [novels, setNovels] = useState<CollabNovelDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [chapterDraft, setChapterDraft] = useState('');

  useEffect(() => subscribeCollabNovels(setNovels), []);
  const active = novels.find((n) => n.id === selectedId) ?? novels[0] ?? null;
  const chapter = active?.chapters[chapterIdx] ?? active?.chapters[0];

  useEffect(() => {
    setChapterDraft(chapter?.content ?? '');
  }, [chapter?.id, chapter?.content]);

  const handleCreate = async () => {
    if (!currentUid || !newTitle.trim()) return;
    const id = await createCollabNovel({
      ownerId: currentUid,
      ownerName: userName,
      title: newTitle,
      summary: newSummary || 'مشروع رواية تعاونية مفتوحة للكتّاب',
    });
    setNewTitle('');
    setNewSummary('');
    setSelectedId(id);
    onToast('تم إنشاء الرواية التعاونية!');
  };

  const handleSaveChapter = async () => {
    if (!active || !chapter) return;
    const nextChapters = active.chapters.map((c) =>
      c.id === chapter.id ? { ...c, content: chapterDraft, lastEditedBy: userName } : c
    );
    const nextCollabs = Array.from(new Set([...active.collaboratorNames, userName]));
    await updateCollabNovel(active.id, { chapters: nextChapters, collaboratorNames: nextCollabs });
    onToast('تم حفظ الفصل ومزامنته مع جميع الكتّاب المشاركين!');
  };

  const handleAddChapter = async () => {
    if (!active) return;
    const next = [
      ...active.chapters,
      {
        id: `ch_${Date.now()}`,
        title: `الفصل ${active.chapters.length + 1}`,
        content: 'اكتب محتوى هذا الفصل...',
        lastEditedBy: userName,
        notes: [],
      },
    ];
    await updateCollabNovel(active.id, { chapters: next });
    setChapterIdx(next.length - 1);
  };

  const handleAddNote = async () => {
    if (!active || !chapter || !noteDraft.trim()) return;
    const nextChapters = active.chapters.map((c) =>
      c.id === chapter.id
        ? {
            ...c,
            notes: [
              ...c.notes,
              { id: `nt_${Date.now()}`, author: userName, text: noteDraft.trim(), atMs: Date.now() },
            ],
          }
        : c
    );
    await updateCollabNovel(active.id, { chapters: nextChapters });
    setNoteDraft('');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-amber-400/35 p-4 space-y-3">
        <h3 className="font-display font-black text-base text-amber-200 flex items-center gap-2">
          <BookOpen className="w-5 h-5" /> محرر الروايات والكتب التعاوني
        </h3>
        <div className="grid sm:grid-cols-3 gap-2">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان الرواية التعاونية"
            className="rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <input
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            placeholder="وصف قصير..."
            className="rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCreate()}
            className="rounded-xl bg-amber-500 text-slate-950 font-bold text-xs px-4 py-2 cursor-pointer"
          >
            بدء رواية مشتركة
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 cosmic-scroll">
        {novels.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => {
              setSelectedId(n.id);
              setChapterIdx(0);
            }}
            className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
              active?.id === n.id
                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {n.title}
          </button>
        ))}
      </div>

      {active && chapter && (
        <div className="rounded-2xl bg-slate-950/85 border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-sm text-white">{active.title}</h4>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3" /> المشاركون: {active.collaboratorNames.join('، ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleAddChapter()}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-cyan-200 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> فصل جديد
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {active.chapters.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChapterIdx(idx)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  idx === chapterIdx
                    ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/50'
                    : 'bg-slate-900 text-slate-400'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>

          <textarea
            rows={7}
            value={chapterDraft}
            onChange={(e) => setChapterDraft(e.target.value)}
            className="w-full rounded-xl bg-slate-900 border border-white/15 p-3 text-sm text-white leading-relaxed outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">آخر تعديل بواسطة: {chapter.lastEditedBy}</span>
            <button
              type="button"
              onClick={() => void handleSaveChapter()}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
            >
              حفظ ومزامنة الفصل
            </button>
          </div>

          {/* Paragraph Review Notes */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <p className="text-xs font-bold text-cyan-200 flex items-center gap-1">
              <MessageSquarePlus className="w-3.5 h-3.5" /> ملاحظات المراجعة على الفصل ({chapter.notes.length})
            </p>
            {chapter.notes.map((nt) => (
              <div key={nt.id} className="rounded-lg bg-slate-900/75 px-3 py-2 text-xs">
                <span className="font-bold text-amber-200">{nt.author}: </span>
                <span className="text-slate-200">{nt.text}</span>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <input
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="أضف ملاحظة للكتّاب..."
                className="flex-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAddNote()}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
              >
                إضافة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// #12 CLOUD XP & ACHIEVEMENTS LEADERBOARD
// =========================================================================
export const CloudLeaderboardTab: React.FC<{
  currentUid: string;
  userName: string;
  photoUrl?: string;
  localXp: number;
  level: number;
  badgesCount: number;
  streakDays: number;
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, photoUrl, localXp, level, badgesCount, streakDays, onToast }) => {
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);

  useEffect(() => subscribeLeaderboard(setLeaders), []);

  useEffect(() => {
    if (!currentUid) return;
    void syncUserXpToLeaderboard({
      uid: currentUid,
      userName,
      photoUrl,
      xp: localXp,
      level,
      badgesCount,
      streakDays,
    });
  }, [currentUid, userName, photoUrl, localXp, level, badgesCount, streakDays]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-l from-amber-500/20 via-indigo-500/15 to-cyan-500/15 border border-amber-400/40 p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-amber-200">
          <Trophy className="w-6 h-6" />
          <div>
            <h3 className="font-display font-black text-base">لوحة الصدارة السحابية والأوسمة</h3>
            <p className="text-[11px] text-slate-200">
              ترتيب حيّ لجميع أعضاء المنصة حسب نقاط الخبرة (XP) والإنجازات
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            await syncUserXpToLeaderboard({
              uid: currentUid,
              userName,
              photoUrl,
              xp: localXp,
              level,
              badgesCount,
              streakDays,
            });
            onToast('تم تحديث نقاطك في لوحة الصدارة العالمية!');
          }}
          className="px-3.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
        >
          مزامنة نقاطي ({localXp} XP)
        </button>
      </div>

      <div className="space-y-2">
        {leaders.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">جاري تحميل لوحة الصدارة...</p>
        ) : (
          leaders.map((entry, idx) => {
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
            const isMe = entry.uid === currentUid;
            return (
              <div
                key={entry.uid}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${
                  isMe
                    ? 'bg-amber-500/15 border-amber-400/60'
                    : 'bg-slate-950/75 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 text-center font-display font-black text-base text-amber-200 shrink-0">
                    {medal}
                  </span>
                  <UserAvatar size="sm" photoUrl={entry.photoUrl} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {entry.userName} {isMe && <span className="text-amber-300">(أنت)</span>}
                    </p>
                    <p className="text-[10.5px] text-slate-400">
                      المستوى {entry.level} · {entry.badgesCount} أوسمة · سلسلة {entry.streakDays} يوم
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-xs font-black text-cyan-200 tabular-nums shrink-0">
                  {entry.xp} XP
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
