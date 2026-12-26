import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CloudUpload,
  Download,
  Flame,
  Headphones,
  Highlighter,
  KeyRound,
  Palette,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
} from 'lucide-react';
import type { CoverTheme, Novel, RegisteredUser } from '../../types';
import {
  applyRestoredJsonState,
  awardMegaXp,
  buildAuthorBookHtml,
  buildBackupEnvelope,
  GAMIFICATION_BADGES,
  getBrowserNotificationPermission,
  getProfileFrameDef,
  getRankForXp,
  loadMegaState,
  parseBackupEnvelope,
  PROFILE_FRAMES,
  requestBrowserNotificationPermission,
  restoreMegaCloudBackup,
  saveMegaCloudBackup,
  saveMegaState,
  sendLocalPushAlert,
  THEME_STORE_PRESETS,
  triggerFileDownload,
  updateMegaSettings,
  type AmbientMixId,
  type AuthorDraft,
  type BackupEnvelope,
  type HighlightItem,
  type MegaState,
} from '../../utils/megaFeaturesStore';

// 1. AUTHOR STUDIO
export const AuthorStudioTab: React.FC<{
  userName: string;
  megaState: MegaState;
  onPublishNovel: (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    coverTheme: CoverTheme;
    chapters: { title: string; content: string }[];
  }) => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ userName, megaState, onPublishNovel, onToast }) => {
  const drafts = megaState.authorDrafts;
  const [selectedId, setSelectedId] = useState(drafts[0]?.id ?? '');
  const [subTab, setSubTab] = useState<'chapters' | 'characters' | 'world' | 'preview'>('chapters');
  const [publishing, setPublishing] = useState(false);

  const activeDraft = drafts.find((d) => d.id === selectedId) ?? drafts[0];

  const updateDraft = (patch: Partial<AuthorDraft>) => {
    if (!activeDraft) return;
    const st = loadMegaState();
    saveMegaState({
      ...st,
      authorDrafts: st.authorDrafts.map((d) =>
        d.id === activeDraft.id ? { ...d, ...patch, updatedAt: Date.now() } : d
      ),
    });
  };

  const createDraft = () => {
    const id = `draft_${Date.now()}`;
    const fresh: AuthorDraft = {
      id,
      title: 'مسودة رواية جديدة',
      tagline: 'وصف قصير يجذب القراء',
      genre: 'خيال عربي',
      coverTheme: megaState.settings.authorDefaultCover,
      worldNotes: '',
      characters: [],
      chapters: [{ id: `ch_${Date.now()}`, title: 'الفصل الأول', body: '' }],
      updatedAt: Date.now(),
    };
    const st = loadMegaState();
    saveMegaState({ ...st, authorDrafts: [fresh, ...st.authorDrafts] });
    setSelectedId(id);
    onToast('تم إنشاء مسودة كتاب جديد.');
  };

  const deleteDraft = (id: string) => {
    const st = loadMegaState();
    if (st.authorDrafts.length <= 1) {
      onToast('يجب إبقاء مسودة واحدة على الأقل.');
      return;
    }
    const next = st.authorDrafts.filter((d) => d.id !== id);
    saveMegaState({ ...st, authorDrafts: next });
    setSelectedId(next[0].id);
  };

  const wordCount = useMemo(() => {
    if (!activeDraft) return 0;
    return activeDraft.chapters
      .map((c) => c.body.trim().split(/\s+/).filter(Boolean).length)
      .reduce((a, b) => a + b, 0);
  }, [activeDraft]);

  const handlePublish = async () => {
    if (!activeDraft) return;
    if (!activeDraft.title.trim()) {
      onToast('أدخل عنوان الرواية قبل النشر.');
      return;
    }
    setPublishing(true);
    try {
      await onPublishNovel({
        title: activeDraft.title.trim(),
        gradeLabel: activeDraft.genre || 'رواية من استوديو التأليف',
        tagline: activeDraft.tagline || '',
        coverTheme: activeDraft.coverTheme,
        chapters: activeDraft.chapters.map((c) => ({
          title: c.title || 'فصل',
          content: c.body || '...',
        })),
      });
      awardMegaXp(100, { draftsPublished: 1 });
      onToast('تم نشر روايتك بنجاح في المنصة (+100 XP)!');
    } catch {
      onToast('تعذر نشر الرواية الآن.');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportHtml = () => {
    if (!activeDraft) return;
    const html = buildAuthorBookHtml(activeDraft, userName || 'مؤلف المنصة');
    const safeName = activeDraft.title.replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '_') || 'book';
    triggerFileDownload(`${safeName}.html`, html, 'text/html;charset=utf-8');
    onToast('تم تحميل الكتاب جاهزاً للطباعة وحفظه كـ PDF أو قراءته ككتاب إلكتروني.');
  };

  const handleExportTxt = () => {
    if (!activeDraft) return;
    const txt = [
      activeDraft.title,
      activeDraft.tagline,
      `تأليف: ${userName || 'مؤلف'}`,
      '',
      ...activeDraft.chapters.map((c) => `### ${c.title}\n\n${c.body}\n`),
    ].join('\n');
    triggerFileDownload(`${activeDraft.title || 'book'}.txt`, txt, 'text/plain;charset=utf-8');
    onToast('تم تصدير المسودة بصيغة نصية TXT.');
  };

  if (!activeDraft) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-display font-black text-white">استوديو تأليف ونشر الكتب</h3>
          <p className="text-xs text-slate-300">
            اكتب فصولك وشخصياتك، صدّر كتابك للطباعة/PDF أو TXT، أو انشره مباشرة لقرّاء المنصة.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={createDraft}
            className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold bg-white/10 hover:bg-white/15 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            رواية جديدة
          </button>
          <button
            type="button"
            onClick={handleExportHtml}
            className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold bg-amber-500/20 border border-amber-400/40 text-amber-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير PDF / كتاب
          </button>
          <button
            type="button"
            onClick={handleExportTxt}
            className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold bg-white/10 text-slate-200 cursor-pointer"
          >
            TXT
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold bg-gradient-to-l from-emerald-400 to-cyan-400 text-slate-950 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {publishing ? 'جارٍ النشر...' : 'نشر للمنصة'}
          </button>
        </div>
      </div>

      {/* Draft Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {drafts.map((d) => (
          <div key={d.id} className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedId(d.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer border ${
                d.id === activeDraft.id
                  ? 'bg-cyan-500/25 border-cyan-400 text-white'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              {d.title || 'بدون عنوان'}
            </button>
            {drafts.length > 1 && d.id === activeDraft.id && (
              <button
                type="button"
                onClick={() => deleteDraft(d.id)}
                className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Book Meta */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 rounded-2xl bg-slate-900/75 border border-white/10 p-3">
        <input
          type="text"
          value={activeDraft.title}
          onChange={(e) => updateDraft({ title: e.target.value })}
          placeholder="عنوان الرواية"
          className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none"
        />
        <input
          type="text"
          value={activeDraft.genre}
          onChange={(e) => updateDraft({ genre: e.target.value })}
          placeholder="التصنيف"
          className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
        />
        <select
          value={activeDraft.coverTheme}
          onChange={(e) => updateDraft({ coverTheme: e.target.value as CoverTheme })}
          className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
        >
          <option value="cosmos">غلاف الكون</option>
          <option value="phoenix">غلاف العنقاء</option>
          <option value="hope">غلاف الأمل</option>
          <option value="portal">غلاف البوابة</option>
        </select>
        <input
          type="text"
          value={activeDraft.tagline}
          onChange={(e) => updateDraft({ tagline: e.target.value })}
          placeholder="وصف تشويقي قصير للرواية"
          className="sm:col-span-3 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
        />
        <input
          type="date"
          value={activeDraft.scheduledDate || ''}
          onChange={(e) => updateDraft({ scheduledDate: e.target.value })}
          title="تاريخ النشر المجدول"
          className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
        />
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              ['chapters', `الفصول (${activeDraft.chapters.length})`],
              ['characters', `الشخصيات (${activeDraft.characters.length})`],
              ['world', 'عالم الرواية'],
              ['preview', 'معاينة للطباعة'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                subTab === id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {megaState.settings.authorShowWordCount && (
          <span className="text-[11px] font-bold text-cyan-200">
            عدد الكلمات: {wordCount}
          </span>
        )}
      </div>

      {subTab === 'chapters' && (
        <div className="space-y-3">
          {activeDraft.chapters.map((ch, idx) => (
            <div
              key={ch.id}
              className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={ch.title}
                  onChange={(e) => {
                    const chapters = activeDraft.chapters.map((c) =>
                      c.id === ch.id ? { ...c, title: e.target.value } : c
                    );
                    updateDraft({ chapters });
                  }}
                  className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-200 outline-none"
                />
                {activeDraft.chapters.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft({
                        chapters: activeDraft.chapters.filter((c) => c.id !== ch.id),
                      })
                    }
                    className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <textarea
                rows={6}
                value={ch.body}
                onChange={(e) => {
                  const chapters = activeDraft.chapters.map((c) =>
                    c.id === ch.id ? { ...c, body: e.target.value } : c
                  );
                  updateDraft({ chapters });
                }}
                placeholder={`اكتب نص الفصل ${idx + 1}...`}
                className="w-full rounded-xl bg-slate-950 border border-white/15 p-3 text-sm leading-loose text-white outline-none resize-y"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateDraft({
                chapters: [
                  ...activeDraft.chapters,
                  {
                    id: `ch_${Date.now()}`,
                    title: `الفصل ${activeDraft.chapters.length + 1}`,
                    body: '',
                  },
                ],
              })
            }
            className="w-full rounded-xl py-2.5 text-xs font-bold border border-dashed border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/10 cursor-pointer"
          >
            + إضافة فصل جديد
          </button>
        </div>
      )}

      {subTab === 'characters' && (
        <div className="space-y-2.5">
          {activeDraft.characters.map((ch) => (
            <div
              key={ch.id}
              className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <input
                type="text"
                value={ch.name}
                placeholder="اسم الشخصية"
                onChange={(e) =>
                  updateDraft({
                    characters: activeDraft.characters.map((x) =>
                      x.id === ch.id ? { ...x, name: e.target.value } : x
                    ),
                  })
                }
                className="rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
              />
              <input
                type="text"
                value={ch.role}
                placeholder="الدور (بطل / خصم / مساعد)"
                onChange={(e) =>
                  updateDraft({
                    characters: activeDraft.characters.map((x) =>
                      x.id === ch.id ? { ...x, role: e.target.value } : x
                    ),
                  })
                }
                className="rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={ch.notes}
                  placeholder="ملاحظات وصفات الشخصية"
                  onChange={(e) =>
                    updateDraft({
                      characters: activeDraft.characters.map((x) =>
                        x.id === ch.id ? { ...x, notes: e.target.value } : x
                      ),
                    })
                  }
                  className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateDraft({
                      characters: activeDraft.characters.filter((x) => x.id !== ch.id),
                    })
                  }
                  className="p-2 rounded-xl bg-rose-500/20 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateDraft({
                characters: [
                  ...activeDraft.characters,
                  { id: `char_${Date.now()}`, name: '', role: '', notes: '' },
                ],
              })
            }
            className="w-full rounded-xl py-2 text-xs font-bold border border-dashed border-amber-400/40 text-amber-200 cursor-pointer"
          >
            + إضافة شخصية
          </button>
        </div>
      )}

      {subTab === 'world' && (
        <textarea
          rows={8}
          value={activeDraft.worldNotes}
          onChange={(e) => updateDraft({ worldNotes: e.target.value })}
          placeholder="دوّن تفاصيل عالم الرواية: الخريطة، الحقبة الزمنية، القوانين الخاصة، الرموز..."
          className="w-full rounded-2xl bg-slate-950 border border-white/15 p-4 text-sm leading-loose text-white outline-none"
        />
      )}

      {subTab === 'preview' && (
        <iframe
          title="معاينة الكتاب"
          srcDoc={buildAuthorBookHtml(activeDraft, userName || 'مؤلف')}
          className="w-full h-96 rounded-2xl border border-white/20 bg-white"
        />
      )}
    </div>
  );
};

// 2. AUDIOBOOK STUDIO
export const AudiobookTab: React.FC<{
  novels: Novel[];
  megaState: MegaState;
  onToast: (msg: string) => void;
}> = ({ novels, megaState, onToast }) => {
  const [novelId, setNovelId] = useState(novels[0]?.id ?? '');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [ambient, setAmbient] = useState<AmbientMixId>(megaState.settings.audioAmbientMix);
  const [rate, setRate] = useState(megaState.settings.audioVoiceRate);
  const [sleepMin, setSleepMin] = useState(megaState.settings.audioSleepTimerMin);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioNode | null>(null);
  const sleepTimerRef = useRef<number | null>(null);

  const novel = novels.find((n) => n.id === novelId) ?? novels[0];
  const chapter = novel?.chapters[Math.min(chapterIdx, Math.max(0, (novel?.chapters.length ?? 1) - 1))];

  const stopAmbient = () => {
    try {
      if (noiseNodeRef.current && 'stop' in noiseNodeRef.current) {
        (noiseNodeRef.current as AudioBufferSourceNode).stop();
      }
      noiseNodeRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch {
      // ignore
    }
  };

  const startAmbient = (mode: AmbientMixId) => {
    stopAmbient();
    if (mode === 'none' || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i += 1) {
        const white = Math.random() * 2 - 1;
        // Soft brown/pink noise blend based on ambient mode
        const smooth = mode === 'rain' ? 0.08 : mode === 'space' ? 0.02 : 0.04;
        lastOut = (lastOut + smooth * white) / (1 + smooth);
        data[i] = lastOut * (mode === 'rain' ? 2.6 : 1.8);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value =
        mode === 'rain' ? 1400 : mode === 'library' ? 520 : mode === 'night' ? 360 : 210;

      const gain = ctx.createGain();
      gain.gain.value = Math.min(0.45, Math.max(0.05, megaState.settings.audioAmbientVolume));

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      noiseNodeRef.current = src;
    } catch {
      // ignore audio restrictions
    }
  };

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    if (sleepTimerRef.current) {
      window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopSpeech();
      stopAmbient();
    };
  }, []);

  const handleTogglePlay = () => {
    if (speaking) {
      stopSpeech();
      return;
    }
    if (!chapter) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('المتصفح الحالي لا يدعم القراءة الصوتية.');
      return;
    }
    const text = `${chapter.title}. ${chapter.content.join('. ')}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = megaState.settings.audioVoiceLang || 'ar-SA';
    utter.rate = rate;
    utter.pitch = megaState.settings.audioVoicePitch;
    utter.onend = () => {
      setSpeaking(false);
      awardMegaXp(20, { audioMinutes: 1 });
      if (
        megaState.settings.audioAutoAdvanceChapter &&
        novel &&
        chapterIdx < novel.chapters.length - 1
      ) {
        setChapterIdx((i) => i + 1);
      }
    };
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
    awardMegaXp(10, { audioMinutes: 1 });

    if (sleepMin > 0) {
      sleepTimerRef.current = window.setTimeout(() => {
        stopSpeech();
        stopAmbient();
        onToast('انتهى مؤقت النوم وتوقفت القراءة الصوتية.');
      }, sleepMin * 60 * 1000);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-display font-black text-white">المساعد الصوتي والكتب المسموعة</h3>
        <p className="text-xs text-slate-300">
          استمع لأي فصل عربي بصوت هادئ مع مازج أصوات محيطية (مطر، ليل، مكتبة، فضاء) ومؤقت نوم.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <select
          value={novelId}
          onChange={(e) => {
            stopSpeech();
            setNovelId(e.target.value);
            setChapterIdx(0);
          }}
          className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2.5 text-xs font-bold text-white outline-none"
        >
          {novels.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
        </select>

        <select
          value={chapterIdx}
          onChange={(e) => {
            stopSpeech();
            setChapterIdx(Number(e.target.value));
          }}
          className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2.5 text-xs font-bold text-white outline-none"
        >
          {(novel?.chapters ?? []).map((c, idx) => (
            <option key={c.id} value={idx}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950/70 to-slate-900 border border-cyan-400/30 p-5 flex flex-col items-center gap-4 text-center">
        <div
          className={`w-20 h-20 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center shadow-lg ${
            speaking ? 'animate-pulse' : ''
          }`}
        >
          <Headphones className="w-10 h-10 text-slate-950" />
        </div>
        <div>
          <p className="text-base font-bold text-white">{novel?.title}</p>
          <p className="text-xs text-cyan-200">{chapter?.title}</p>
        </div>

        <button
          type="button"
          onClick={handleTogglePlay}
          className="inline-flex items-center gap-2 rounded-2xl px-7 py-3 text-sm font-bold bg-gradient-to-l from-cyan-400 to-amber-300 text-slate-950 cursor-pointer shadow-lg"
        >
          {speaking ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          {speaking ? 'إيقاف السرد الصوتي' : 'بدء الاستماع للفصل'}
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md pt-2">
          <label className="text-xs text-slate-200 text-right space-y-1">
            <span>السرعة: {rate.toFixed(2)}x</span>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={rate}
              onChange={(e) => {
                const v = Number(e.target.value);
                setRate(v);
                updateMegaSettings({ audioVoiceRate: v });
              }}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="text-xs text-slate-200 text-right space-y-1">
            <span>مؤقت النوم: {sleepMin === 0 ? 'مغلق' : `${sleepMin} دقيقة`}</span>
            <input
              type="range"
              min={0}
              max={60}
              step={5}
              value={sleepMin}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSleepMin(v);
                updateMegaSettings({ audioSleepTimerMin: v });
              }}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        <div className="w-full max-w-lg pt-2">
          <p className="text-xs font-bold text-slate-300 mb-2">مازج الأجواء المحيطية:</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(
              [
                ['none', 'صامت'],
                ['rain', '🌧 مطر هادئ'],
                ['night', '🌙 سكون الليل'],
                ['library', '📚 المكتبة'],
                ['space', '🌌 عمق الفضاء'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAmbient(id);
                  updateMegaSettings({ audioAmbientMix: id });
                  startAmbient(id);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer border ${
                  ambient === id
                    ? 'bg-cyan-500/25 border-cyan-400 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// 3. GAMIFICATION
export const GamificationTab: React.FC<{
  userName: string;
  currentUid: string;
  registeredUsers: RegisteredUser[];
  megaState: MegaState;
}> = ({ userName, currentUid, registeredUsers, megaState }) => {
  const rank = getRankForXp(megaState.xp);
  const dailyGoalPct = Math.min(
    100,
    Math.round((megaState.dailyXp / Math.max(10, megaState.settings.xpDailyGoal)) * 100)
  );

  const leaderboard = useMemo(() => {
    const others = registeredUsers
      .filter((u) => u.uid !== currentUid)
      .slice(0, 8)
      .map((u, idx) => ({
        uid: u.uid,
        name: u.displayName,
        xp: Math.max(60, 420 - idx * 45 + ((u.displayName.length * 13) % 90)),
        isMe: false,
      }));
    const list = [
      { uid: currentUid || 'me', name: userName || 'أنت', xp: megaState.xp, isMe: true },
      ...others,
    ];
    return list.sort((a, b) => b.xp - a.xp);
  }, [registeredUsers, currentUid, userName, megaState.xp]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-l from-amber-500/20 via-slate-900 to-cyan-500/20 border border-amber-400/35 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div className="sm:col-span-2 space-y-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-300" />
            <h3 className="text-lg font-display font-black text-white">
              المستوى {rank.level}: {rank.title}
            </h3>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-950/90 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-amber-400 to-cyan-400 transition-all"
              style={{ width: `${rank.progressPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-200">
            مجموع نقاطك: <strong className="text-amber-300">{megaState.xp} XP</strong> • التالي عند{' '}
            {rank.maxXp} XP
          </p>
        </div>

        <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3 flex flex-col items-center gap-1">
          <Flame className="w-6 h-6 text-orange-400" />
          <span className="text-xl font-black text-white">{megaState.streakDays} أيام</span>
          <span className="text-[11px] text-slate-400">سلسلة التفاعل اليومية</span>
          <span className="text-[11px] text-emerald-300 font-bold">
            هدف اليوم: {megaState.dailyXp}/{megaState.settings.xpDailyGoal} ({dailyGoalPct}%)
          </span>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-amber-300" />
          الأوسمة والإنجازات ({megaState.unlockedBadgeIds.length}/{GAMIFICATION_BADGES.length})
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {GAMIFICATION_BADGES.map((b) => {
            const unlocked = megaState.unlockedBadgeIds.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-2xl p-3 border text-center space-y-1 transition-all ${
                  unlocked
                    ? 'bg-amber-500/15 border-amber-400/50 text-white'
                    : 'bg-slate-900/50 border-white/10 text-slate-400 opacity-70'
                }`}
              >
                <span className="text-2xl block">{b.icon}</span>
                <p className="text-xs font-bold">{b.title}</p>
                <p className="text-[10px] leading-snug">{b.desc}</p>
                <span className="inline-block text-[10px] font-bold text-cyan-300">
                  +{b.xpReward} XP
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {megaState.settings.xpShowLeaderboard && (
        <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-2">
          <h4 className="text-sm font-bold text-white">لوحة المتصدرين</h4>
          <div className="space-y-1.5">
            {leaderboard.map((row, idx) => (
              <div
                key={row.uid}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                  row.isMe
                    ? 'bg-cyan-500/20 border border-cyan-400/40 font-bold text-white'
                    : 'bg-white/5 text-slate-200'
                }`}
              >
                <span>
                  #{idx + 1} — {row.name} {row.isMe ? '(أنت)' : ''}
                </span>
                <span className="text-amber-300 font-bold">{row.xp} XP</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// 4. HIGHLIGHTS, NOTES & FLASHCARDS
const HL_COLORS: Record<HighlightItem['color'], string> = {
  gold: 'border-amber-400/50 bg-amber-500/10',
  cyan: 'border-cyan-400/50 bg-cyan-500/10',
  emerald: 'border-emerald-400/50 bg-emerald-500/10',
  rose: 'border-rose-400/50 bg-rose-500/10',
  violet: 'border-violet-400/50 bg-violet-500/10',
};

export const HighlightsTab: React.FC<{
  megaState: MegaState;
  onToast: (msg: string) => void;
}> = ({ megaState, onToast }) => {
  const [quote, setQuote] = useState('');
  const [note, setNote] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [color, setColor] = useState<HighlightItem['color']>(megaState.settings.hlDefaultColor);
  const [search, setSearch] = useState('');
  const [quizMode, setQuizMode] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return megaState.highlights;
    return megaState.highlights.filter(
      (h) =>
        h.quote.toLowerCase().includes(q) ||
        h.note.toLowerCase().includes(q) ||
        h.bookTitle.toLowerCase().includes(q)
    );
  }, [megaState.highlights, search]);

  const addHighlight = () => {
    if (!quote.trim()) {
      onToast('اكتب الاقتباس أو الفكرة أولاً.');
      return;
    }
    const item: HighlightItem = {
      id: `hl_${Date.now()}`,
      quote: quote.trim(),
      note: note.trim(),
      bookTitle: bookTitle.trim() || 'ملاحظة شخصية',
      chapterTitle: '',
      color,
      flashcardFront: note.trim() || `ماذا تذكّرت من: "${bookTitle.trim() || 'هذا الاقتباس'}"؟`,
      flashcardBack: quote.trim(),
      mastery: 0,
      createdAt: Date.now(),
    };
    const st = loadMegaState();
    saveMegaState({ ...st, highlights: [item, ...st.highlights] });
    awardMegaXp(15, { highlightsAdded: 1 });
    setQuote('');
    setNote('');
    onToast('تم حفظ التظليل وبطاقة الحفظ (+15 XP)');
  };

  const removeHighlight = (id: string) => {
    const st = loadMegaState();
    saveMegaState({ ...st, highlights: st.highlights.filter((h) => h.id !== id) });
  };

  const exportHighlights = () => {
    triggerFileDownload(
      'assem-highlights.json',
      JSON.stringify(megaState.highlights, null, 2),
      'application/json'
    );
    onToast('تم تصدير جميع التظليلات والملاحظات كملف JSON.');
  };

  const activeCard = megaState.highlights[quizIdx % Math.max(1, megaState.highlights.length)];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-display font-black text-white">التظليل والملاحظات وبطاقات الحفظ</h3>
          <p className="text-xs text-slate-300">
            احفظ اقتباساتك المفضلة بألوان منظّمة وراجعها عبر بطاقات تقليب ثلاثية الأبعاد.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQuizMode((v) => !v);
              setFlipped(false);
            }}
            className="rounded-xl px-3.5 py-2 text-xs font-bold bg-gradient-to-l from-violet-400 to-cyan-400 text-slate-950 cursor-pointer"
          >
            {quizMode ? 'العودة للملاحظات' : 'وضع المراجعة بالبطاقات'}
          </button>
          <button
            type="button"
            onClick={exportHighlights}
            className="rounded-xl px-3 py-2 text-xs font-bold bg-white/10 text-slate-200 cursor-pointer"
          >
            تصدير JSON
          </button>
        </div>
      </div>

      {quizMode && activeCard ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full max-w-md min-h-[200px] rounded-3xl p-6 border-2 border-cyan-400/50 bg-gradient-to-br from-slate-900 to-indigo-950 text-center flex flex-col items-center justify-center gap-3 shadow-2xl cursor-pointer transition-transform hover:scale-[1.02]"
          >
            <span className="text-[11px] font-bold text-amber-300">
              {flipped ? 'الإجابة / الاقتباس' : 'السؤال / الملاحظة (اضغط لقلب البطاقة)'}
            </span>
            <p className="text-base font-bold text-white leading-relaxed">
              {flipped ? activeCard.flashcardBack || activeCard.quote : activeCard.flashcardFront || activeCard.note}
            </p>
            <span className="text-[10px] text-slate-400">{activeCard.bookTitle}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setQuizIdx((i) => i + 1);
                awardMegaXp(12, { flashcardsReviewed: 1 });
                onToast('ممتاز! +12 XP');
              }}
              className="rounded-xl px-4 py-2 text-xs font-bold bg-emerald-400 text-slate-950 cursor-pointer"
            >
              أتذكرها تماماً ✓
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setQuizIdx((i) => i + 1);
              }}
              className="rounded-xl px-4 py-2 text-xs font-bold bg-white/10 text-white cursor-pointer"
            >
              البطاقة التالية
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-slate-900/80 border border-white/15 p-3.5 space-y-2.5">
            <textarea
              rows={2}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="اكتب الاقتباس أو الفكرة التي تريد حفظها..."
              className="w-full rounded-xl bg-slate-950 border border-white/15 p-2.5 text-xs text-white outline-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ملاحظتك أو سؤال البطاقة"
                className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="اسم الكتاب أو المصدر"
                className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(['gold', 'cyan', 'emerald', 'rose', 'violet'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                        color === c ? 'border-white scale-110' : 'border-transparent opacity-70'
                      } ${
                        c === 'gold'
                          ? 'bg-amber-400'
                          : c === 'cyan'
                          ? 'bg-cyan-400'
                          : c === 'emerald'
                          ? 'bg-emerald-400'
                          : c === 'rose'
                          ? 'bg-rose-400'
                          : 'bg-violet-400'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={addHighlight}
                  className="rounded-xl px-4 py-1.5 text-xs font-bold bg-amber-400 text-slate-950 cursor-pointer"
                >
                  حفظ
                </button>
              </div>
            </div>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث داخل ملاحظاتك واقتباساتك..."
            className="w-full rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filtered.map((h) => (
              <div key={h.id} className={`rounded-2xl border p-3 space-y-1.5 ${HL_COLORS[h.color]}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-white leading-relaxed">«{h.quote}»</p>
                  <button
                    type="button"
                    onClick={() => removeHighlight(h.id)}
                    className="p-1 text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {h.note && <p className="text-[11px] text-slate-200">{h.note}</p>}
                <span className="text-[10px] text-slate-300/80 inline-flex items-center gap-1">
                  <Highlighter className="w-3 h-3" />
                  {h.bookTitle}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// 5. PUSH ALERTS
export const PushAlertsTab: React.FC<{
  megaState: MegaState;
  onToast: (msg: string) => void;
}> = ({ megaState, onToast }) => {
  const [perm, setPerm] = useState(getBrowserNotificationPermission());
  const s = megaState.settings;

  const handleRequest = async () => {
    const res = await requestBrowserNotificationPermission();
    setPerm(res);
    if (res === 'granted') {
      onToast('تم تفعيل الإشعارات الفورية في المتصفح بنجاح!');
    } else if (res === 'unsupported') {
      onToast('هذا المتصفح لا يدعم إشعارات سطح المكتب.');
    } else {
      onToast('تم رفض الإذن أو حظره من إعدادات المتصفح.');
    }
  };

  const handleTest = () => {
    const r = sendLocalPushAlert(
      'تنبيه تجريبي من منصة عاصم',
      'الإشعارات الفورية تعمل بنجاح وجاهزة لإعلامك بالرسائل والمجموعات!',
      'test'
    );
    if (r.delivered) {
      onToast('تم إرسال إشعار حقيقي إلى جهازك!');
    } else {
      onToast('تم اختبار التنبيه داخلياً (فعّل إذن المتصفح لإظهاره خارج التطبيق).');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-display font-black text-white">الإشعارات الفورية الحقيقية</h3>
          <p className="text-xs text-slate-300">
            تحكم كامل بتنبيهات المتصفح والهاتف وساعات الهدوء الليلية.
          </p>
        </div>
        <span className="rounded-xl px-3 py-1 text-xs font-bold bg-white/10 text-cyan-200">
          حالة الإذن:{' '}
          {perm === 'granted' ? 'مفعّل' : perm === 'denied' ? 'محظور' : perm === 'unsupported' ? 'غير مدعوم' : 'بانتظار التفعيل'}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleRequest()}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-gradient-to-l from-cyan-400 to-sky-400 text-slate-950 cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          تفعيل إذن الإشعارات
        </button>
        <button
          type="button"
          onClick={handleTest}
          className="rounded-xl px-4 py-2 text-xs font-bold bg-white/10 hover:bg-white/15 text-white cursor-pointer"
        >
          إرسال إشعار تجريبي الآن
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(
          [
            ['pushChat', 'إشعارات الدردشة وطلبات المراسلة'],
            ['pushGroups', 'إشعارات المجموعات والقنوات'],
            ['pushWatchRooms', 'دعوات غرف القراءة والمشاهدة'],
            ['pushAchievements', 'تنبيهات الأوسمة والترقيات (XP)'],
            ['pushDailyReminder', 'تذكير يومي للقراءة'],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center justify-between rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-3 text-xs text-slate-200 cursor-pointer"
          >
            <span>{label}</span>
            <input
              type="checkbox"
              checked={s[key]}
              onChange={(e) => updateMegaSettings({ [key]: e.target.checked })}
              className="accent-cyan-400 w-4 h-4"
            />
          </label>
        ))}
      </div>

      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs text-slate-200 space-y-1">
          <span>بداية ساعات الهدوء (عدم الإزعاج)</span>
          <input
            type="time"
            value={s.pushQuietStart}
            onChange={(e) => updateMegaSettings({ pushQuietStart: e.target.value })}
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
          />
        </label>
        <label className="text-xs text-slate-200 space-y-1">
          <span>نهاية ساعات الهدوء</span>
          <input
            type="time"
            value={s.pushQuietEnd}
            onChange={(e) => updateMegaSettings({ pushQuietEnd: e.target.value })}
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
          />
        </label>
      </div>
    </div>
  );
};

// 6. THEME & PROFILE FRAMES STORE
export const ThemeStoreTab: React.FC<{
  userName: string;
  photoUrl?: string;
  megaState: MegaState;
  onToast: (msg: string) => void;
}> = ({ userName, photoUrl, megaState, onToast }) => {
  const activeFrame = getProfileFrameDef(megaState.settings.profileFrameId);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex flex-wrap items-center gap-4">
        <div
          className={`w-16 h-16 rounded-full overflow-hidden flex items-center justify-center bg-slate-800 ${activeFrame.ringClass} ${
            megaState.settings.frameAnimate ? 'animate-pulse' : ''
          }`}
        >
          {photoUrl ? (
            <img src={photoUrl} alt={userName} className="w-full h-full object-cover" />
          ) : (
            <User className="w-8 h-8 text-cyan-200" />
          )}
        </div>
        <div>
          <p className="text-sm font-bold text-white">{userName || 'عضو المنصة'}</p>
          <p className="text-xs text-cyan-200">الإطار النشط: {activeFrame.name}</p>
          <p className="text-[11px] text-slate-400">
            كل الثيمات والإطارات مجانية وتُطبَّق فوراً على المنصة.
          </p>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-bold text-white mb-2.5 flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-cyan-300" />
          متجر الثيمات الجاهزة (10 ثيمات فورية)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {THEME_STORE_PRESETS.map((preset) => {
            const selected = megaState.settings.themePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  updateMegaSettings({ themePresetId: preset.id });
                  awardMegaXp(5);
                  onToast(`تم تطبيق ثيم «${preset.name}» بنجاح!`);
                }}
                className={`rounded-2xl p-3 border text-right cursor-pointer transition-all space-y-2 ${
                  selected
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-white/10 bg-slate-900/65 hover:border-white/30'
                }`}
              >
                <div
                  className="h-12 w-full rounded-xl shadow-inner"
                  style={{ background: preset.swatch }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{preset.name}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-amber-200">
                    {selected ? 'مفعّل' : preset.badgeText}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{preset.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h4 className="text-sm font-bold text-white mb-2.5 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-300" />
          إطارات البروفايل المتوهجة
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {PROFILE_FRAMES.map((frame) => {
            const selected = megaState.settings.profileFrameId === frame.id;
            return (
              <button
                key={frame.id}
                type="button"
                onClick={() => {
                  updateMegaSettings({ profileFrameId: frame.id });
                  onToast(`تم اختيار إطار «${frame.name}».`);
                }}
                className={`rounded-2xl p-3 border flex flex-col items-center gap-2 cursor-pointer ${
                  selected
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-white/10 bg-slate-900/65'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center ${frame.ringClass}`}
                >
                  <User className="w-5 h-5 text-slate-200" />
                </div>
                <span className="text-xs font-bold text-white">{frame.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// 7. ENCRYPTED CLOUD BACKUP
export const CloudBackupTab: React.FC<{
  currentUid: string;
  megaState: MegaState;
  onToast: (msg: string) => void;
}> = ({ currentUid, megaState, onToast }) => {
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCloudSave = async () => {
    if (!currentUid) {
      onToast('يرجى تسجيل الدخول للنسخ السحابي.');
      return;
    }
    setBusy(true);
    try {
      await saveMegaCloudBackup(currentUid, passphrase);
      onToast(
        passphrase.trim()
          ? 'تم رفع نسخة احتياطية مشفّرة بالكامل إلى السحابة (+40 XP)!'
          : 'تم حفظ النسخة الاحتياطية في السحابة (+40 XP)!'
      );
    } catch {
      onToast('تعذر حفظ النسخة الاحتياطية السحابية الآن.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloudRestore = async () => {
    if (!currentUid) {
      onToast('يرجى تسجيل الدخول لاستعادة النسخة السحابية.');
      return;
    }
    setBusy(true);
    try {
      await restoreMegaCloudBackup(currentUid, passphrase);
      onToast('تمت استعادة جميع المسودات والملاحظات والإعدادات بنجاح!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر فك التشفير — تحقق من كلمة المرور.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const env = await buildBackupEnvelope(megaState, passphrase);
      triggerFileDownload(
        `assem-backup-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(env, null, 2),
        'application/json'
      );
      onToast('تم تنزيل ملف النسخة الاحتياطية إلى جهازك.');
    } catch {
      onToast('تعذر تصدير النسخة.');
    }
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const env = JSON.parse(text) as BackupEnvelope;
      const restored = await parseBackupEnvelope(env, passphrase);
      applyRestoredJsonState(restored);
      onToast('تمت استعادة النسخة الاحتياطية من الملف بنجاح!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ملف غير صالح أو كلمة المرور خاطئة.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-display font-black text-white">النسخ الاحتياطي السحابي المشفّر</h3>
        <p className="text-xs text-slate-300">
          احمِ مسودات رواياتك، ملاحظاتك، إنجازاتك، وإعداداتك بتشفير AES-GCM بكلمة مرور لا يعرفها سواك.
        </p>
      </div>

      <div className="rounded-2xl bg-slate-900/80 border border-cyan-400/30 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
          <ShieldCheck className="w-4 h-4" />
          آخر نسخة سحابية:{' '}
          {megaState.lastCloudBackupAt
            ? new Date(megaState.lastCloudBackupAt).toLocaleString('ar')
            : 'لم يتم الحفظ بعد'}
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-300 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-amber-300" />
            كلمة المرور السرية للتشفير والاستعادة (اختيارية ولكن يُنصح بها)
          </span>
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="أدخل كلمة مرور قوية لتشفير النسخة..."
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          />
        </label>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCloudSave()}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-gradient-to-l from-emerald-400 to-cyan-400 text-slate-950 cursor-pointer disabled:opacity-50"
          >
            {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4" />}
            حفظ نسخة سحابية الآن
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCloudRestore()}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            استعادة من السحابة
          </button>
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-white/10 text-white cursor-pointer"
          >
            <Download className="w-4 h-4" />
            تنزيل ملف JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-white/10 text-white cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            استيراد ملف JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void handleImportJson(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      <div className="rounded-2xl bg-slate-900/65 border border-white/10 p-3 text-xs text-slate-300 flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
        <span>
          المشمول حالياً: {megaState.authorDrafts.length} مسودة رواية • {megaState.highlights.length}{' '}
          تظليل وملاحظة • {megaState.unlockedBadgeIds.length} وسام • {megaState.xp} XP.
        </span>
      </div>
    </div>
  );
};
