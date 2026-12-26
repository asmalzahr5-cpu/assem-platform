import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  FolderHeart,
  FolderPlus,
  Hand,
  Mic,
  Pin,
  Radio,
  Send,
  Share2,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { Novel, SocialPost } from '../../types';
import {
  closeVoiceSpace,
  createVoiceSpace,
  deleteCollectionFolder,
  joinVoiceSpace,
  promoteSpeakerSpace,
  saveCollectionFolder,
  sendSpaceMessage,
  subscribeCollectionFolders,
  subscribeContentReports,
  subscribeSpaceMessages,
  subscribeVoiceSpaces,
  togglePinPostCloud,
  toggleRaiseHandSpace,
  updateReportStatus,
  type ContentReportDoc,
  type SavedCollectionFolder,
  type SpaceChatMessage,
  type VoiceSpaceDoc,
} from '../../utils/superFeaturesCloud';

// =========================================================================
// #5 LIVE VOICE SPACES / CLUBS
// =========================================================================
export const VoiceSpacesTab: React.FC<{
  currentUid: string;
  userName: string;
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, onToast }) => {
  const [spaces, setSpaces] = useState<VoiceSpaceDoc[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SpaceChatMessage[]>([]);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [chatDraft, setChatDraft] = useState('');

  useEffect(() => subscribeVoiceSpaces(setSpaces), []);
  const active = spaces.find((s) => s.id === activeId) ?? null;

  useEffect(() => {
    if (!activeId) return;
    return subscribeSpaceMessages(activeId, setMessages);
  }, [activeId]);

  const handleCreate = async () => {
    if (!currentUid || !title.trim()) return;
    const id = await createVoiceSpace({
      hostId: currentUid,
      hostName: userName,
      title,
      topic: topic || 'حوار أدبي مفتوح',
    });
    setTitle('');
    setTopic('');
    setActiveId(id);
    onToast('تم إطلاق غرفة الصوت المباشرة!');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-emerald-400/35 p-4 space-y-3">
        <div className="flex items-center gap-2 text-emerald-200">
          <Radio className="w-5 h-5 animate-pulse" />
          <h3 className="font-display font-black text-base">غرف الصوت والنقاش الجماعي المباشر (Spaces)</h3>
        </div>
        <div className="grid sm:grid-cols-3 gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان الغرفة (مثال: أمسية الرواية الخيالية)"
            className="sm:col-span-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="الموضوع..."
            className="rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCreate()}
            className="rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs px-4 py-2 cursor-pointer"
          >
            إطلاق غرفة مباشرة
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {spaces.map((sp) => {
          const isActive = sp.id === activeId;
          return (
            <div
              key={sp.id}
              className={`rounded-2xl border p-4 space-y-2 ${
                isActive
                  ? 'bg-emerald-950/40 border-emerald-400'
                  : 'bg-slate-950/75 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-sm text-white truncate">{sp.title}</h4>
                <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-[10px] text-rose-200 font-bold shrink-0">
                  مباشر
                </span>
              </div>
              <p className="text-xs text-slate-300">{sp.topic} · مضيفها {sp.hostName}</p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{sp.listenersCount} مستمع · {sp.speakerIds.length} متحدث</span>
                <button
                  type="button"
                  onClick={async () => {
                    setActiveId(sp.id);
                    await joinVoiceSpace(sp, currentUid);
                  }}
                  className="px-3 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 font-bold cursor-pointer"
                >
                  دخول
                </button>
              </div>
            </div>
          );
        })}
        {spaces.length === 0 && (
          <p className="col-span-full text-center text-xs text-slate-400 py-6">
            لا توجد غرف صوت مباشرة حالياً — أطلق أول غرفة!
          </p>
        )}
      </div>

      {active && (
        <div className="rounded-2xl bg-slate-950/90 border border-emerald-400/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div>
              <h4 className="font-display font-bold text-sm text-white">🎙️ {active.title}</h4>
              <p className="text-[11px] text-emerald-200">
                المتحدثون: {active.speakerIds.length} · الأيدي المرفوعة: {active.raisedHandIds.length}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await toggleRaiseHandSpace(active, currentUid);
                  onToast(active.raisedHandIds.includes(currentUid) ? 'تم خفض اليد' : 'تم رفع يدك للتحدث!');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                  active.raisedHandIds.includes(currentUid)
                    ? 'bg-amber-500/30 border-amber-400 text-amber-100'
                    : 'bg-white/10 border-white/15 text-slate-200'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                {active.raisedHandIds.includes(currentUid) ? 'خفض اليد' : 'رفع اليد'}
              </button>
              {active.hostId === currentUid && (
                <button
                  type="button"
                  onClick={async () => {
                    await closeVoiceSpace(active.id);
                    setActiveId(null);
                    onToast('تم إغلاق الغرفة');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400 text-rose-100 text-xs font-bold cursor-pointer"
                >
                  إنهاء الغرفة
                </button>
              )}
            </div>
          </div>

          {/* Host Promote Raised Hands */}
          {active.hostId === currentUid && active.raisedHandIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 bg-amber-500/10 border border-amber-400/35 rounded-xl p-2.5 text-xs">
              <span className="font-bold text-amber-200">طلبات التحدث:</span>
              {active.raisedHandIds.map((uid) => (
                <button
                  key={uid}
                  type="button"
                  onClick={() => void promoteSpeakerSpace(active, uid, true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Mic className="w-3 h-3" /> منح المايك
                </button>
              ))}
            </div>
          )}

          {/* Live Room Chat */}
          <div className="max-h-52 overflow-y-auto cosmic-scroll space-y-1.5 bg-slate-900/60 rounded-xl p-2.5 border border-white/10">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-4">ابدأ الدردشة المباشرة داخل الغرفة...</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="text-xs flex items-start gap-2">
                  <span className="font-bold text-emerald-300 shrink-0">{m.authorName}:</span>
                  <span className="text-slate-100">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="رسالة سريعة في الغرفة..."
              className="flex-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                if (!chatDraft.trim()) return;
                await sendSpaceMessage(active.id, currentUid, userName, chatDraft);
                setChatDraft('');
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> إرسال
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// #7 AUTHOR & CREATOR ANALYTICS
// =========================================================================
export const AuthorAnalyticsTab: React.FC<{
  currentUid: string;
  userName: string;
  posts: SocialPost[];
}> = ({ currentUid, userName, posts }) => {
  const myPosts = useMemo(
    () =>
      posts.filter(
        (p) => p.authorId === currentUid || (!p.authorId && p.author === userName)
      ),
    [posts, currentUid, userName]
  );

  const stats = useMemo(() => {
    const scope = myPosts.length > 0 ? myPosts : posts;
    const totalLikes = scope.reduce((s, p) => s + p.likes, 0);
    const totalComments = scope.reduce((s, p) => s + (p.commentsCount ?? p.comments.length), 0);
    const totalShares = scope.reduce((s, p) => s + (p.sharesCount ?? 0), 0);
    const totalViews = Math.max(1, scope.reduce((s, p) => s + Math.max(1, p.views), 0));
    const engagementRate = Math.min(100, Math.round(((totalLikes + totalComments * 2 + totalShares * 3) / (scope.length * 10 + 1)) * 100));
    const topPosts = [...scope]
      .sort((a, b) => b.likes + (b.commentsCount ?? 0) * 2 - (a.likes + (a.commentsCount ?? 0) * 2))
      .slice(0, 5);
    const maxScore = Math.max(1, ...topPosts.map((p) => p.likes + (p.commentsCount ?? 0) * 2));
    return {
      isPersonal: myPosts.length > 0,
      count: scope.length,
      totalLikes,
      totalComments,
      totalShares,
      totalViews,
      engagementRate,
      topPosts,
      maxScore,
    };
  }, [myPosts, posts]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/35 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-cyan-200">
          <BarChart3 className="w-5 h-5" />
          <div>
            <h3 className="font-display font-black text-base">لوحة إحصائيات صانع المحتوى</h3>
            <p className="text-[11px] text-slate-400">
              {stats.isPersonal ? 'تحليل مباشر لأداء منشوراتك' : 'ملخص تفاعل المجتمع العام (انشر لترى إحصائياتك الخاصة)'}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-xs font-bold text-emerald-200">
          معدل التفاعل {stats.engagementRate}%
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['المنشورات', stats.count, 'text-cyan-200'],
          ['الإعجابات', stats.totalLikes, 'text-rose-300'],
          ['التعليقات', stats.totalComments, 'text-sky-300'],
          ['المشاركات', stats.totalShares, 'text-emerald-300'],
        ].map(([label, val, cls]) => (
          <div key={String(label)} className="rounded-2xl bg-slate-950/80 border border-white/10 p-4 text-center">
            <p className={`text-2xl font-display font-black tabular-nums ${cls}`}>{val}</p>
            <p className="text-xs text-slate-400 mt-1">{label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-4 space-y-3">
        <h4 className="font-bold text-sm text-white">أعلى المنشورات تفاعلاً</h4>
        {stats.topPosts.map((p) => {
          const score = p.likes + (p.commentsCount ?? p.comments.length) * 2;
          const pct = Math.max(8, Math.round((score / stats.maxScore) * 100));
          return (
            <div key={p.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-200 truncate">{p.content}</span>
                <span className="text-cyan-200 font-bold shrink-0 tabular-nums">
                  ❤️ {p.likes} · 💬 {p.commentsCount ?? p.comments.length}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-cyan-400 via-indigo-400 to-fuchsia-400"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-gradient-to-l from-amber-500/15 to-purple-500/15 border border-amber-400/35 p-4 text-xs text-amber-100">
        💡 <strong>توصية ذكية:</strong> أفضل أوقات النشر الأعلى تفاعلاً في المنصة هي بين الساعة <strong>8:00 م و11:00 م</strong> مع استخدام الوسوم (#) وإرفاق استطلاع رأي أو صورة.
      </div>
    </div>
  );
};

// =========================================================================
// #8 SMART SAVED COLLECTIONS (FOLDERS)
// =========================================================================
export const SmartCollectionsTab: React.FC<{
  currentUid: string;
  userName: string;
  posts: SocialPost[];
  novels: Novel[];
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, posts, novels, onToast }) => {
  const [folders, setFolders] = useState<SavedCollectionFolder[]>([]);
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('📚');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUid) return;
    return subscribeCollectionFolders(currentUid, setFolders);
  }, [currentUid]);

  const active = folders.find((f) => f.id === selectedFolderId) ?? folders[0] ?? null;

  const handleCreate = async () => {
    if (!currentUid || !newName.trim()) return;
    const folder: SavedCollectionFolder = {
      id: `col_${Date.now()}`,
      name: newName.trim(),
      emoji: newEmoji,
      color: 'cyan',
      itemIds: [],
      ownerId: currentUid,
      ownerName: userName,
    };
    await saveCollectionFolder(currentUid, folder);
    setNewName('');
    setSelectedFolderId(folder.id);
    onToast(`تم إنشاء المجلد «${folder.name}»`);
  };

  const toggleItemInFolder = async (folder: SavedCollectionFolder, itemId: string) => {
    const exists = folder.itemIds.includes(itemId);
    const nextIds = exists
      ? folder.itemIds.filter((id) => id !== itemId)
      : [itemId, ...folder.itemIds];
    await saveCollectionFolder(currentUid, { ...folder, itemIds: nextIds, ownerName: userName });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-amber-400/35 p-4 space-y-3">
        <div className="flex items-center gap-2 text-amber-200">
          <FolderHeart className="w-5 h-5" />
          <h3 className="font-display font-black text-base">المجلدات الذكية للمحفوظات والمجموعات</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={newEmoji}
            onChange={(e) => setNewEmoji(e.target.value)}
            className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-2 text-sm outline-none"
          >
            {['📚', '⭐', '🔥', '🎬', '💡', '❤️', '🌙'].map((em) => (
              <option key={em} value={em}>{em}</option>
            ))}
          </select>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="اسم المجلد الجديد (مثل: أقرأها لاحقاً)"
            className="flex-1 min-w-[160px] rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCreate()}
            className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" /> إنشاء
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 cosmic-scroll">
        {folders.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setSelectedFolderId(f.id)}
            className={`shrink-0 px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              active?.id === f.id
                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <span>{f.emoji}</span>
            <span>{f.name}</span>
            <span className="opacity-70">({f.itemIds.length})</span>
          </button>
        ))}
      </div>

      {active && (
        <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-sm text-white">
              {active.emoji} {active.name}
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await saveCollectionFolder(currentUid, {
                    ...active,
                    isShared: !active.isShared,
                    ownerName: userName,
                  });
                  onToast(active.isShared ? 'تم تحويل المجلد إلى خاص' : 'أصبح المجلد قابلاً للمشاركة!');
                }}
                className="px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-100 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                {active.isShared ? 'مشارك ✓' : 'مشاركة المجموعة'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteCollectionFolder(currentUid, active.id);
                  setSelectedFolderId(null);
                  onToast('تم حذف المجلد');
                }}
                className="p-1.5 rounded-lg bg-rose-500/20 text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">اضغط لإضافة أو إزالة المنشورات والروايات داخل هذا المجلد:</p>
          <div className="grid sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto cosmic-scroll">
            {posts.slice(0, 12).map((p) => {
              const inFolder = active.itemIds.includes(`post:${p.id}`);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void toggleItemInFolder(active, `post:${p.id}`)}
                  className={`text-right rounded-xl border p-2.5 text-xs cursor-pointer transition-colors ${
                    inFolder
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-slate-900/70 border-white/10 text-slate-300'
                  }`}
                >
                  <p className="line-clamp-1 font-bold">{inFolder ? '✓ ' : '+ '}{p.content}</p>
                </button>
              );
            })}
            {novels.slice(0, 6).map((n) => {
              const inFolder = active.itemIds.includes(`novel:${n.id}`);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void toggleItemInFolder(active, `novel:${n.id}`)}
                  className={`text-right rounded-xl border p-2.5 text-xs cursor-pointer transition-colors ${
                    inFolder
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                      : 'bg-slate-900/70 border-white/10 text-slate-300'
                  }`}
                >
                  <p className="line-clamp-1 font-bold">{inFolder ? '✓ ' : '+ '}📖 {n.title}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// #9 MODERATION, REPORTS & FEATURED POST PINNING
// =========================================================================
export const ModerationAdminTab: React.FC<{
  userName: string;
  posts: SocialPost[];
  onToast: (msg: string) => void;
}> = ({ userName, posts, onToast }) => {
  const [reports, setReports] = useState<ContentReportDoc[]>([]);
  useEffect(() => subscribeContentReports(setReports), []);

  const openCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-rose-400/35 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-rose-200">
          <ShieldAlert className="w-5 h-5" />
          <div>
            <h3 className="font-display font-black text-base">لوحة الإشراف والبلاغات والتثبيت</h3>
            <p className="text-[11px] text-slate-400">مراجعة البلاغات المفتوحة ({openCount}) وتثبيت المنشورات المميزة</p>
          </div>
        </div>
      </div>

      {/* Reports */}
      <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-4 space-y-2.5">
        <h4 className="font-bold text-sm text-white">سجل البلاغات ({reports.length})</h4>
        {reports.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">المجتمع آمن ونظيف — لا توجد بلاغات مفتوحة.</p>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-rose-200">بلاغ من {r.reporterName}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  r.status === 'open'
                    ? 'bg-amber-500/20 text-amber-200'
                    : r.status === 'resolved'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-slate-700 text-slate-300'
                }`}>
                  {r.status === 'open' ? 'مفتوح' : r.status === 'resolved' ? 'تمت المعالجة' : 'مرفوض'}
                </span>
              </div>
              <p className="text-xs text-slate-200">{r.reason}</p>
              <p className="text-[11px] text-slate-400 truncate">المنشور: {r.postPreview}</p>
              {r.status === 'open' && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateReportStatus(r.id, 'resolved', userName, 'تمت مراجعة البلاغ ومعالجته');
                      onToast('تم إغلاق البلاغ كمعالَج');
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> معالجة
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateReportStatus(r.id, 'dismissed', userName, 'لا توجد مخالفة');
                      onToast('تم رفض البلاغ');
                    }}
                    className="px-3 py-1 rounded-lg bg-white/10 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> تجاهل
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Pin / Unpin Posts */}
      <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-4 space-y-2.5">
        <h4 className="font-bold text-sm text-amber-200 flex items-center gap-1.5">
          <Pin className="w-4 h-4" /> تثبيت المنشورات المميزة في الأعلى
        </h4>
        <div className="space-y-2 max-h-60 overflow-y-auto cosmic-scroll">
          {posts.slice(0, 12).map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/75 border border-white/10 p-2.5 text-xs">
              <span className="truncate text-slate-200">{p.author}: {p.content}</span>
              <button
                type="button"
                onClick={async () => {
                  await togglePinPostCloud(p.id, !p.isPinned);
                  onToast(p.isPinned ? 'تم إلغاء التثبيت' : 'تم تثبيت المنشور في أعلى المجتمع!');
                }}
                className={`px-2.5 py-1 rounded-lg font-bold shrink-0 cursor-pointer border ${
                  p.isPinned
                    ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                    : 'bg-white/5 border-white/15 text-slate-300'
                }`}
              >
                {p.isPinned ? 'مثبّت ✓' : 'تثبيت'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
