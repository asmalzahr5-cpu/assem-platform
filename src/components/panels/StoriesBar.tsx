import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Image as ImageIcon,
  Pause,
  Play,
  Plus,
  Quote,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Type,
  Video,
  X,
} from 'lucide-react';
import {
  DAILY_LITERARY_QUOTES,
  STORY_MOODS,
  STORY_REACTIONS,
  STORY_THEMES,
  formatStoryTimeAgo,
  getStoryTheme,
  loadStories,
  saveStories,
  type StoryFontId,
  type StoryKind,
  type StoryThemeId,
  type UserStory,
} from '../../utils/storiesStorage';

interface StoriesBarProps {
  currentUserName?: string;
  currentUserPhoto?: string;
  compact?: boolean;
  isWA?: boolean;
  onToast?: (msg: string) => void;
  onOpenExpanded?: () => void;
}

const FONT_CLASS_MAP: Record<StoryFontId, string> = {
  cairo: 'font-display font-extrabold',
  amiri: 'font-serif font-bold',
  tajawal: 'font-sans font-bold',
};

const STORY_DURATION_MS = 6500;

interface FloatingEmoji {
  id: number;
  emoji: string;
  leftPct: number;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  currentUserName = 'عاصم',
  currentUserPhoto,
  compact = false,
  isWA = false,
  onToast,
  onOpenExpanded,
}) => {
  const [stories, setStories] = useState<UserStory[]>(() => loadStories());
  const [createOpen, setCreateOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [quoteIdx, setQuoteIdx] = useState<number>(
    () => new Date().getDate() % DAILY_LITERARY_QUOTES.length
  );

  // Creator state
  const [draftKind, setDraftKind] = useState<StoryKind>('text');
  const [draftText, setDraftText] = useState('');
  const [draftThemeId, setDraftThemeId] = useState<StoryThemeId>('cosmic-nebula');
  const [draftFontId, setDraftFontId] = useState<StoryFontId>('cairo');
  const [draftMood, setDraftMood] = useState<{ emoji: string; label: string } | null>(
    STORY_MOODS[0]
  );
  const [draftMediaUrl, setDraftMediaUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Viewer state
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [bursts, setBursts] = useState<FloatingEmoji[]>([]);
  const burstSeq = useRef(0);
  const [localToast, setLocalToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    if (onToast) {
      onToast(msg);
      return;
    }
    setLocalToast(msg);
    window.setTimeout(() => {
      setLocalToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  useEffect(() => {
    saveStories(stories);
  }, [stories]);

  const activeStory = viewerIndex !== null ? stories[viewerIndex] ?? null : null;
  const currentQuote = DAILY_LITERARY_QUOTES[quoteIdx % DAILY_LITERARY_QUOTES.length];

  // Auto-advance progress bar while viewing a story
  useEffect(() => {
    if (viewerIndex === null || !activeStory || paused || activeStory.kind === 'video') return;
    setProgress(0);
    const startedAt = Date.now();
    const tick = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / STORY_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(tick);
        if (viewerIndex < stories.length - 1) {
          setViewerIndex((i) => (i !== null ? i + 1 : null));
        } else {
          setViewerIndex(null);
        }
      }
    }, 60);
    return () => window.clearInterval(tick);
  }, [viewerIndex, activeStory?.id, paused, stories.length, activeStory?.kind]);

  const openStory = (idx: number) => {
    const target = stories[idx];
    if (!target) return;
    setViewerIndex(idx);
    setProgress(0);
    setPaused(false);
    setStories((prev) =>
      prev.map((s, i) =>
        i === idx ? { ...s, viewed: true, views: s.viewed ? s.views : s.views + 1 } : s
      )
    );
  };

  const openCreateModal = (prefillText?: string, prefillTheme?: StoryThemeId) => {
    setDraftKind('text');
    setDraftText(prefillText || '');
    setDraftThemeId(prefillTheme || 'cosmic-nebula');
    setDraftMediaUrl(null);
    setCreateOpen(true);
  };

  const handlePickMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVid = file.type.startsWith('video/');
    if (isVid && file.size > 8 * 1024 * 1024) {
      const blobUrl = URL.createObjectURL(file);
      setDraftKind('video');
      setDraftMediaUrl(blobUrl);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftKind(isVid ? 'video' : 'image');
        setDraftMediaUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePublishStory = () => {
    const cleanText = draftText.trim();
    if (draftKind === 'text' && !cleanText) {
      notify('اكتب نص القصة أو الحالة أولاً');
      return;
    }
    if ((draftKind === 'image' || draftKind === 'video') && !draftMediaUrl) {
      notify('اختر صورة أو مقطع فيديو لنشر الحالة');
      return;
    }

    const newStory: UserStory = {
      id: `story-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorName: currentUserName || 'أنا',
      authorPhoto: currentUserPhoto,
      isOwn: true,
      kind: draftKind,
      text: cleanText,
      mediaUrl: draftMediaUrl || undefined,
      themeId: draftThemeId,
      fontId: draftFontId,
      moodEmoji: draftMood?.emoji,
      moodLabel: draftMood?.label,
      createdAtMs: Date.now(),
      views: 1,
      reactions: {},
      replies: [],
      viewed: false,
    };

    setStories((prev) => [newStory, ...prev]);
    setCreateOpen(false);
    setDraftText('');
    setDraftMediaUrl(null);
    notify('تم نشر قصتك / حالتك بنجاح ✨');
  };

  const handleReact = (emoji: string) => {
    if (!activeStory) return;
    setStories((prev) =>
      prev.map((s) =>
        s.id === activeStory.id
          ? {
              ...s,
              reactions: {
                ...s.reactions,
                [emoji]: (s.reactions[emoji] || 0) + 1,
              },
            }
          : s
      )
    );
    const id = ++burstSeq.current;
    const leftPct = 22 + Math.random() * 56;
    setBursts((prev) => [...prev, { id, emoji, leftPct }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1300);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || !activeStory) return;
    setStories((prev) =>
      prev.map((s) =>
        s.id === activeStory.id
          ? {
              ...s,
              replies: [
                ...s.replies,
                {
                  id: `rep-${Date.now()}`,
                  author: currentUserName || 'أنا',
                  text: clean,
                  createdAtMs: Date.now(),
                },
              ],
            }
          : s
      )
    );
    setReplyText('');
    notify('تم إرسال ردك على الحالة');
  };

  const handleDeleteStory = (storyId: string) => {
    setStories((prev) => {
      const next = prev.filter((s) => s.id !== storyId);
      if (next.length === 0) setViewerIndex(null);
      else if (viewerIndex !== null && viewerIndex >= next.length) {
        setViewerIndex(next.length - 1);
      }
      return next;
    });
    notify('تم حذف القصة');
  };

  const handleCopyQuote = () => {
    navigator.clipboard?.writeText(`«${currentQuote.text}» — ${currentQuote.author}`);
    notify('تم نسخ الاقتباس اليومي');
  };

  const ownCount = useMemo(() => stories.filter((s) => s.isOwn).length, [stories]);
  const surfaceCls = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/80 border-purple-400/30';

  const modals = (
    <>
      {localToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[160] px-4 py-2 rounded-2xl bg-slate-950/95 border border-fuchsia-400/60 text-xs font-extrabold text-white shadow-[0_12px_34px_rgba(0,0,0,0.6)] pointer-events-none">
          {localToast}
        </div>
      )}

      {/* Hidden File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handlePickMedia}
        className="hidden"
      />

      {/* CREATE STORY MODAL */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto cosmic-scroll rounded-3xl bg-slate-950 border border-purple-400/45 shadow-[0_24px_80px_rgba(0,0,0,0.8)] p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-cyan-500 flex items-center justify-center text-white shadow-[0_0_20px_rgba(192,132,252,0.5)]">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                    إضافة قصة أو حالة جديدة
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    اختر قالباً فنياً أو ارفع صورة أو فيديو
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Kind Tabs */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftKind('text');
                  setDraftMediaUrl(null);
                }}
                className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer transition-all ${
                  draftKind === 'text'
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 border-fuchsia-300 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>نصية فنية</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer transition-all ${
                  draftKind === 'image'
                    ? 'bg-gradient-to-r from-cyan-600 to-teal-500 border-cyan-300 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>صورة</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer transition-all ${
                  draftKind === 'video'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 border-amber-300 text-slate-950'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>فيديو</span>
              </button>
            </div>

            {/* Live Story Preview */}
            <div
              className={`relative rounded-3xl overflow-hidden min-h-[220px] flex flex-col items-center justify-center p-5 text-center border border-white/15 ${
                getStoryTheme(draftThemeId).gradientClass
              }`}
            >
              {draftMood && (
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white flex items-center gap-1">
                  <span>{draftMood.emoji}</span>
                  <span>{draftMood.label}</span>
                </div>
              )}

              {draftKind === 'image' && draftMediaUrl ? (
                <>
                  <img
                    src={draftMediaUrl}
                    alt="معاينة الحالة"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  {draftText.trim() && (
                    <div className="relative z-10 mt-auto w-full rounded-2xl bg-black/55 backdrop-blur-sm p-2.5 text-sm font-bold text-white">
                      {draftText}
                    </div>
                  )}
                </>
              ) : draftKind === 'video' && draftMediaUrl ? (
                <>
                  <video
                    src={draftMediaUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-56 rounded-2xl w-full object-contain bg-black"
                  />
                  {draftText.trim() && (
                    <p className="mt-2 text-xs font-bold text-white/95">{draftText}</p>
                  )}
                </>
              ) : (
                <textarea
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  maxLength={280}
                  rows={4}
                  placeholder="اكتب حالتك أو اقتباسك الجميل هنا..."
                  className={`w-full bg-transparent text-white placeholder:text-white/55 text-center text-lg sm:text-xl leading-relaxed outline-none resize-none ${FONT_CLASS_MAP[draftFontId]}`}
                />
              )}
            </div>

            {/* Caption input for media */}
            {draftKind !== 'text' && (
              <input
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                maxLength={180}
                placeholder="أضف تعليقاً أنيقاً مع الصورة أو الفيديو (اختياري)..."
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
              />
            )}

            {/* Theme Palette (for text) */}
            {draftKind === 'text' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-300">خلفية الحالة</span>
                  <div className="flex items-center gap-1">
                    {(['cairo', 'amiri', 'tajawal'] as StoryFontId[]).map((fid) => (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => setDraftFontId(fid)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          draftFontId === fid
                            ? 'bg-purple-500/30 border-purple-300 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        {fid === 'cairo' ? 'حديث' : fid === 'amiri' ? 'أدبي' : 'ناعم'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {STORY_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDraftThemeId(t.id)}
                      title={t.label}
                      className={`w-9 h-9 rounded-xl shrink-0 border-2 cursor-pointer transition-transform ${
                        t.gradientClass
                      } ${
                        draftThemeId === t.id
                          ? 'border-white scale-110 shadow-[0_0_14px_rgba(255,255,255,0.45)]'
                          : 'border-white/15 opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Mood Selector */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300 block">شارة المزاج الحالية</span>
              <div className="flex flex-wrap gap-1.5">
                {STORY_MOODS.map((m) => {
                  const active = draftMood?.label === m.label;
                  return (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => setDraftMood(active ? null : m)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition-all ${
                        active
                          ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <span>{m.emoji}</span>
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Publish Button */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handlePublishStory}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-[0_0_20px_rgba(192,132,252,0.45)] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>نشر القصة الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN STORY VIEWER */}
      {viewerIndex !== null && activeStory && (
        <div
          className="fixed inset-0 z-[130] bg-black/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
          onClick={() => setViewerIndex(null)}
        >
          <div
            className={`relative w-full max-w-md h-[86vh] max-h-[760px] rounded-3xl overflow-hidden border border-white/20 shadow-[0_30px_100px_rgba(0,0,0,0.9)] flex flex-col ${
              getStoryTheme(activeStory.themeId).gradientClass
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Floating Reaction Bursts */}
            <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
              {bursts.map((b) => (
                <span
                  key={b.id}
                  style={{ left: `${b.leftPct}%` }}
                  className="absolute bottom-24 text-3xl animate-bounce drop-shadow-[0_0_12px_rgba(255,255,255,0.6)]"
                >
                  {b.emoji}
                </span>
              ))}
            </div>

            {/* Segmented Progress Bar */}
            <div className="relative z-20 flex items-center gap-1 px-3 pt-3">
              {stories.map((s, i) => (
                <div key={s.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full bg-white transition-[width] duration-75"
                    style={{
                      width:
                        i < viewerIndex
                          ? '100%'
                          : i === viewerIndex
                          ? `${activeStory.kind === 'video' ? 100 : progress}%`
                          : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Viewer Header */}
            <div className="relative z-20 flex items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 p-[2px] shrink-0">
                  <div className="w-full h-full rounded-full bg-slate-950 overflow-hidden flex items-center justify-center text-xs font-extrabold text-white">
                    {activeStory.authorPhoto ? (
                      <img
                        src={activeStory.authorPhoto}
                        alt={activeStory.authorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      activeStory.authorName.slice(0, 1)
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-white truncate">
                      {activeStory.authorName}
                    </span>
                    {activeStory.isOwn && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/20 text-white font-bold">
                        قصتك
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-white/80">
                    <span>{formatStoryTimeAgo(activeStory.createdAtMs)}</span>
                    <span className="flex items-center gap-0.5">
                      <Eye className="w-3 h-3" /> {activeStory.views}
                    </span>
                    {activeStory.moodLabel && (
                      <span>
                        {activeStory.moodEmoji} {activeStory.moodLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="w-8 h-8 rounded-full bg-black/35 text-white flex items-center justify-center cursor-pointer"
                  aria-label={paused ? 'تشغيل' : 'إيقاف مؤقت'}
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                {activeStory.isOwn && (
                  <button
                    type="button"
                    onClick={() => handleDeleteStory(activeStory.id)}
                    className="w-8 h-8 rounded-full bg-rose-500/35 text-rose-100 flex items-center justify-center cursor-pointer"
                    aria-label="حذف القصة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewerIndex(null)}
                  className="w-8 h-8 rounded-full bg-black/35 text-white flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Viewer Main Stage */}
            <div className="relative flex-1 flex flex-col items-center justify-center px-6 text-center overflow-hidden">
              {activeStory.kind === 'image' && activeStory.mediaUrl ? (
                <>
                  <img
                    src={activeStory.mediaUrl}
                    alt={activeStory.text || activeStory.authorName}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  {activeStory.text && (
                    <div className="relative z-10 mt-auto mb-3 w-full rounded-2xl bg-black/55 backdrop-blur-md p-3 text-sm font-bold text-white leading-relaxed">
                      {activeStory.text}
                    </div>
                  )}
                </>
              ) : activeStory.kind === 'video' && activeStory.mediaUrl ? (
                <div className="relative z-10 w-full space-y-2">
                  <video
                    src={activeStory.mediaUrl}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[52vh] rounded-2xl bg-black"
                  />
                  {activeStory.text && (
                    <p className="text-xs font-bold text-white bg-black/40 rounded-xl p-2">
                      {activeStory.text}
                    </p>
                  )}
                </div>
              ) : (
                <p
                  className={`relative z-10 text-xl sm:text-2xl text-white leading-[1.8] whitespace-pre-wrap drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)] ${
                    FONT_CLASS_MAP[activeStory.fontId || 'cairo']
                  }`}
                >
                  {activeStory.text}
                </p>
              )}

              {/* Prev / Next Navigation Buttons */}
              {viewerIndex > 0 && (
                <button
                  type="button"
                  onClick={() => openStory(viewerIndex - 1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center cursor-pointer"
                  aria-label="السابقة"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
              {viewerIndex < stories.length - 1 && (
                <button
                  type="button"
                  onClick={() => openStory(viewerIndex + 1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center cursor-pointer"
                  aria-label="التالية"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Viewer Footer: Replies + Reactions + Reply Input */}
            <div className="relative z-20 p-3 space-y-2 bg-gradient-to-t from-black/75 via-black/45 to-transparent">
              {activeStory.replies.length > 0 && (
                <div className="max-h-20 overflow-y-auto cosmic-scroll space-y-1">
                  {activeStory.replies.slice(-3).map((r) => (
                    <div
                      key={r.id}
                      className="text-[11px] bg-black/45 backdrop-blur-sm border border-white/10 rounded-xl px-2.5 py-1 text-white/95"
                    >
                      <span className="font-extrabold text-cyan-300">{r.author}: </span>
                      <span>{r.text}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {STORY_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleReact(emoji)}
                    className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/30 active:scale-125 transition-all text-sm cursor-pointer flex items-center gap-1"
                  >
                    <span>{emoji}</span>
                    {(activeStory.reactions[emoji] || 0) > 0 && (
                      <span className="text-[10px] font-bold text-white tabular-nums">
                        {activeStory.reactions[emoji]}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setPaused(true)}
                  onBlur={() => setPaused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="أرسل رداً لطيفاً على القصة..."
                  className="flex-1 rounded-full bg-white/15 border border-white/25 px-3.5 py-2 text-xs text-white placeholder:text-white/65 outline-none focus:border-cyan-300"
                />
                <button
                  type="submit"
                  className="w-9 h-9 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="إرسال رد"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // COMPACT STRIP (inside small SocialPanel widget)
  if (compact) {
    return (
      <div className="mt-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        {modals}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/25 border border-fuchsia-400/50 text-[10px] font-extrabold text-fuchsia-100 shrink-0 cursor-pointer hover:brightness-110"
          >
            <Plus className="w-3 h-3" />
            <span>قصة</span>
          </button>
          {stories.slice(0, 6).map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openStory(idx)}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-900/80 border border-purple-400/30 hover:border-cyan-400/60 shrink-0 cursor-pointer"
              title={s.authorName}
            >
              <span
                className={`w-4 h-4 rounded-full bg-gradient-to-br ${
                  s.viewed ? 'from-slate-500 to-slate-600' : getStoryTheme(s.themeId).ringClass
                } flex items-center justify-center text-[8px] font-bold text-white`}
              >
                {s.moodEmoji || s.authorName.slice(0, 1)}
              </span>
              <span className="text-[10px] text-slate-200 max-w-[54px] truncate font-bold">
                {s.isOwn ? 'قصتك' : s.authorName.split(' ')[0]}
              </span>
            </button>
          ))}
          {onOpenExpanded && (
            <button
              type="button"
              onClick={onOpenExpanded}
              className="text-[10px] font-bold text-cyan-300 shrink-0 px-1 cursor-pointer"
            >
              الكل
            </button>
          )}
        </div>
      </div>
    );
  }

  // FULL EXPANDED STORIES & DAILY QUOTE EXPERIENCE
  return (
    <div className="space-y-3">
      {modals}

      {/* Stories Ring Strip */}
      <div className={`rounded-2xl border p-3 sm:p-3.5 ${surfaceCls}`}>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-fuchsia-300" />
            <h3 className="text-xs sm:text-sm font-extrabold text-white">
              القصص والحالات اليومية
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/35 text-fuchsia-200">
              {stories.length} حالة{ownCount > 0 ? ` • لك ${ownCount}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shadow-[0_0_16px_rgba(192,132,252,0.35)]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة قصة / حالة</span>
          </button>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 cosmic-scroll">
          {/* Add Story Card */}
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="group w-24 shrink-0 rounded-2xl border border-dashed border-fuchsia-400/55 bg-gradient-to-b from-fuchsia-950/40 to-slate-950/70 hover:from-fuchsia-900/50 p-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all"
          >
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-fuchsia-500 to-cyan-400 flex items-center justify-center text-white shadow-[0_0_18px_rgba(232,121,249,0.45)] group-hover:scale-105 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-extrabold text-white">أضف قصتك</span>
            <span className="text-[9px] text-fuchsia-200/80">نص • صورة • فيديو</span>
          </button>

          {/* Story Cards */}
          {stories.map((s, idx) => {
            const theme = getStoryTheme(s.themeId);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => openStory(idx)}
                className="group relative w-24 h-32 shrink-0 rounded-2xl overflow-hidden border border-white/15 cursor-pointer text-right transition-transform hover:-translate-y-0.5"
              >
                <div className={`absolute inset-0 ${theme.gradientClass}`} />
                {s.kind === 'image' && s.mediaUrl && (
                  <img
                    src={s.mediaUrl}
                    alt={s.authorName}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />

                {/* Top Avatar Ring */}
                <div
                  className={`absolute top-2 right-2 w-8 h-8 rounded-full p-[2px] bg-gradient-to-br ${
                    s.viewed ? 'from-slate-500 to-slate-700' : theme.ringClass
                  }`}
                >
                  <div className="w-full h-full rounded-full bg-slate-950 overflow-hidden flex items-center justify-center text-[10px] font-extrabold text-white">
                    {s.authorPhoto ? (
                      <img
                        src={s.authorPhoto}
                        alt={s.authorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      s.authorName.slice(0, 1)
                    )}
                  </div>
                </div>

                {s.moodEmoji && (
                  <span className="absolute top-2 left-2 text-xs drop-shadow">{s.moodEmoji}</span>
                )}

                <div className="absolute bottom-2 inset-x-2 space-y-0.5">
                  {s.kind === 'text' && (
                    <p className="text-[9px] text-white/85 line-clamp-2 leading-tight font-bold">
                      {s.text}
                    </p>
                  )}
                  <span className="block text-[10px] font-extrabold text-white truncate">
                    {s.isOwn ? 'قصتك ✨' : s.authorName}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Literary Quote & Mood Card */}
      <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-l from-amber-950/35 via-slate-950/85 to-purple-950/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0 text-amber-300">
            <Quote className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[10px] font-extrabold text-amber-300">
                اقتباس اليوم المُلهم
              </span>
              <span className="text-[10px] text-slate-400">{currentQuote.source}</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-100 leading-relaxed">
              «{currentQuote.text}»
            </p>
            <span className="text-[10px] text-amber-200/80">— {currentQuote.author}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              openCreateModal(
                `«${currentQuote.text}»\n— ${currentQuote.author}`,
                'golden-phoenix'
              )
            }
            className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-[11px] font-bold text-amber-100 cursor-pointer flex items-center gap-1"
            title="نشر كقصة"
          >
            <Sparkles className="w-3 h-3" />
            <span>كقصة</span>
          </button>
          <button
            type="button"
            onClick={handleCopyQuote}
            className="w-8 h-8 rounded-xl bg-slate-900/80 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            title="نسخ الاقتباس"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setQuoteIdx((i) => (i + 1) % DAILY_LITERARY_QUOTES.length)}
            className="w-8 h-8 rounded-xl bg-slate-900/80 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            title="اقتباس آخر"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
