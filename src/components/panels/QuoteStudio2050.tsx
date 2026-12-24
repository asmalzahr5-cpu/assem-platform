import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bookmark,
  BookmarkCheck,
  Cloud,
  Copy,
  Download,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Palette,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Share2,
  Shuffle,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { auth, authFetch } from '../../firebase';
import { saveLocalWorkspaceItem } from '../../utils/localToolsFallback';
import {
  ASPECT_RATIO_OPTIONS,
  CURATED_QUOTES,
  EMBLEM_OPTIONS,
  FRAME_OPTIONS,
  PATTERN_OPTIONS,
  QUICK_DESIGN_PRESETS,
  QUOTE_COLOR_THEMES,
  QUOTE_FONT_PRESETS,
  QUOTE_MARKS_OPTIONS,
  createDefaultQuoteDesign,
  type FontCategory,
  type QuoteDesignState,
  type SavedQuoteRecord,
  type ThemeCategory,
} from '../../data/quoteStudioPresets';
import {
  renderQuoteStudioCanvas,
  resolveFontPreset,
  resolveTheme,
} from '../../utils/quoteStudioCanvas';
import { consumeQuoteStudioHandoff } from '../../utils/platformPlusStore';

type StudioTab = 'text' | 'fonts' | 'colors' | 'design' | 'fine' | 'saved';

const DRAFT_KEY = 'assem_quote_studio_draft_2050_v1';
const SAVED_KEY = 'assem_quote_studio_saved_2050_v1';

const FONT_CATEGORIES: FontCategory[] = [
  'الكل',
  'النسخ',
  'الرقعة والفني',
  'الكوفي والهندسي',
  '2050 عصري',
  'إعلاني وزخرفي',
];

const THEME_CATEGORIES: ThemeCategory[] = [
  'الكل',
  'فضاء 2050',
  'ملكي وفاخر',
  'ورق وفاتح',
  'طبيعة وبحار',
  'دافئ وغروب',
];

const QUOTE_TAGS = ['الكل', 'أدب', 'حكمة', 'تحفيز', 'فانتازيا', 'فضاء', 'هدوء'];

function loadSavedQuotes(): SavedQuoteRecord[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedQuoteRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSavedQuotes(list: SavedQuoteRecord[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore storage quota if large custom images are embedded
  }
}

function loadDraft(userName: string): QuoteDesignState {
  const base = createDefaultQuoteDesign(userName);
  const handoff = consumeQuoteStudioHandoff();
  if (handoff) {
    return {
      ...base,
      quoteText: handoff.quoteText,
      quoteAuthor: handoff.sourceText || base.quoteAuthor,
    };
  }
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<QuoteDesignState>;
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

interface QuoteStudio2050Props {
  userName: string;
  cardSurface: string;
  innerSurface: string;
  onAttachToPost: (file: File, caption: string) => void | Promise<void>;
  onAttachToChat: (file: File, caption: string) => void;
  onSaveToVault?: (file: File) => void | Promise<void>;
  onToast: (msg: string) => void;
}

export const QuoteStudio2050: React.FC<QuoteStudio2050Props> = ({
  userName,
  cardSurface,
  innerSurface,
  onAttachToPost,
  onAttachToChat,
  onSaveToVault,
  onToast,
}) => {
  const [design, setDesign] = useState<QuoteDesignState>(() => loadDraft(userName));
  const [historyPast, setHistoryPast] = useState<QuoteDesignState[]>([]);
  const [historyFuture, setHistoryFuture] = useState<QuoteDesignState[]>([]);
  const [tab, setTab] = useState<StudioTab>('fonts');

  // Filters & Search
  const [quoteTag, setQuoteTag] = useState('الكل');
  const [fontCategory, setFontCategory] = useState<FontCategory>('الكل');
  const [fontSearch, setFontSearch] = useState('');
  const [themeCategory, setThemeCategory] = useState<ThemeCategory>('الكل');
  const [themeSearch, setThemeSearch] = useState('');
  const [savedSearch, setSavedSearch] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Offline Saved Library
  const [savedList, setSavedList] = useState<SavedQuoteRecord[]>(loadSavedQuotes);
  const [savingSql, setSavingSql] = useState(false);
  const [fontsReadyTick, setFontsReadyTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  // Persist current draft locally (offline safe)
  useEffect(() => {
    try {
      const compact =
        design.bgImageDataUrl && design.bgImageDataUrl.length > 400_000
          ? { ...design, bgImageDataUrl: null }
          : design;
      localStorage.setItem(DRAFT_KEY, JSON.stringify(compact));
    } catch {
      // Ignore quota
    }
  }, [design]);

  // Wait for bundled offline fonts to finish parsing so canvas renders crisply
  useEffect(() => {
    let active = true;
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (active) setFontsReadyTick((n) => n + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  // Load background image when changed
  useEffect(() => {
    if (!design.bgImageDataUrl) {
      bgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      bgImgRef.current = img;
      setFontsReadyTick((n) => n + 1);
    };
    img.src = design.bgImageDataUrl;
  }, [design.bgImageDataUrl]);

  // Live high-res canvas render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderQuoteStudioCanvas(canvas, design, bgImgRef.current);
  }, [design, fontsReadyTick]);

  const updateDesign = useCallback((patch: Partial<QuoteDesignState>, pushUndo = true) => {
    setDesign((prev) => {
      if (pushUndo) {
        setHistoryPast((p) => [...p.slice(-24), prev]);
        setHistoryFuture([]);
      }
      return { ...prev, ...patch };
    });
  }, []);

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [design, ...f.slice(0, 24)]);
    setDesign(prev);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-24), design]);
    setDesign(next);
  };

  const handleMagicRandom = () => {
    const rndFont = QUOTE_FONT_PRESETS[Math.floor(Math.random() * QUOTE_FONT_PRESETS.length)];
    const rndTheme = QUOTE_COLOR_THEMES[Math.floor(Math.random() * QUOTE_COLOR_THEMES.length)];
    const rndFrame = FRAME_OPTIONS[Math.floor(Math.random() * (FRAME_OPTIONS.length - 1))];
    const rndPat = PATTERN_OPTIONS[Math.floor(Math.random() * (PATTERN_OPTIONS.length - 1))];
    const rndEmb = EMBLEM_OPTIONS[Math.floor(Math.random() * (EMBLEM_OPTIONS.length - 1))];
    updateDesign({
      fontId: rndFont.id,
      themeId: rndTheme.id,
      useCustomColors: false,
      frameStyle: rndFrame.id,
      patternStyle: rndPat.id,
      emblemStyle: rndEmb.id,
      glassPanel: Math.random() > 0.45,
      textGlow: Math.floor(Math.random() * 24),
    });
    onToast(`تصميم عشوائي: ${rndFont.label} • ${rndTheme.label}`);
  };

  const handleReset = () => {
    updateDesign(createDefaultQuoteDesign(userName));
    onToast('تمت إعادة ضبط التصميم إلى الوضع الافتراضي');
  };

  const handleSaveLocally = () => {
    const record: SavedQuoteRecord = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAtMs: Date.now(),
      favorite: false,
      design: {
        ...design,
        bgImageDataUrl:
          design.bgImageDataUrl && design.bgImageDataUrl.length > 350_000
            ? null
            : design.bgImageDataUrl,
      },
    };
    const next = [record, ...savedList];
    setSavedList(next);
    saveSavedQuotes(next);
    onToast('تم حفظ التصميم في المحفوظات المحلية (بدون نت) ✨');
  };

  const handleToggleFavorite = (id: string) => {
    const next = savedList.map((r) => (r.id === id ? { ...r, favorite: !r.favorite } : r));
    setSavedList(next);
    saveSavedQuotes(next);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedList.filter((r) => r.id !== id);
    setSavedList(next);
    saveSavedQuotes(next);
    onToast('تم حذف البطاقة من المحفوظات');
  };

  const handlePickBgImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateDesign({ bgImageDataUrl: reader.result });
        onToast('تم تعيين صورة الخلفية محلياً بنجاح');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const exportQuoteFile = useCallback(async (): Promise<{
    dataUrl: string;
    file: File;
    ext: string;
  } | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const fmt = design.exportFormat;
    const mime =
      fmt === 'jpeg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    const quality = fmt === 'png' ? undefined : 0.94;
    const dataUrl = canvas.toDataURL(mime, quality);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, quality)
    );
    if (!blob) return null;
    const file = new File([blob], `assem-quote-2050-${Date.now()}.${fmt}`, { type: mime });
    return { dataUrl, file, ext: fmt };
  }, [design.exportFormat]);

  const handleDownload = async () => {
    const res = await exportQuoteFile();
    if (!res) return;
    const a = document.createElement('a');
    a.href = res.dataUrl;
    a.download = res.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast(`تم تنزيل البطاقة بصيغة ${res.ext.toUpperCase()} بدقة عالية!`);
  };

  const handleCopyImage = async () => {
    try {
      const canvas = canvasRef.current;
      if (!canvas || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
        onToast('النسخ المباشر للصور غير مدعوم هنا — استخدم زر التنزيل');
        return;
      }
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
      if (!blob) return;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      onToast('تم نسخ صورة البطاقة إلى الحافظة!');
    } catch {
      onToast('تعذر نسخ الصورة مباشرة — يمكنك تنزيلها فوراً');
    }
  };

  const handleCopyText = () => {
    const txt = `« ${design.quoteText} »\n— ${design.quoteAuthor}`;
    navigator.clipboard?.writeText(txt).catch(() => {});
    onToast('تم نسخ نص الاقتباس');
  };

  const handleSaveToSql = async () => {
    const payload = {
      toolType: 'quote_note',
      title: design.quoteAuthor.trim() || 'بطاقة اقتباس 2050',
      inputSummary: design.quoteText.slice(0, 120),
      outputJson: { ...design, bgImageDataUrl: null },
    };
    setSavingSql(true);
    try {
      if (auth.currentUser && navigator.onLine) {
        const res = await authFetch('/api/sql/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
          onToast('تم حفظ التصميم في أرشيف Cloud SQL بنجاح!');
          return;
        }
      }
      saveLocalWorkspaceItem(payload);
      onToast('تم الحفظ في الأرشيف المحلي بدون نت بنجاح!');
    } catch {
      saveLocalWorkspaceItem(payload);
      onToast('تم الحفظ في الأرشيف المحلي بدون نت بنجاح!');
    } finally {
      setSavingSql(false);
    }
  };

  const activeFont = useMemo(() => resolveFontPreset(design), [design]);
  const activeTheme = useMemo(() => resolveTheme(design), [design]);
  const activeRatio = useMemo(
    () =>
      ASPECT_RATIO_OPTIONS.find((r) => r.id === design.aspectRatio) ??
      ASPECT_RATIO_OPTIONS[0],
    [design.aspectRatio]
  );

  const filteredQuotes = useMemo(() => {
    if (quoteTag === 'الكل') return CURATED_QUOTES;
    return CURATED_QUOTES.filter((q) => q.tag === quoteTag);
  }, [quoteTag]);

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    return QUOTE_FONT_PRESETS.filter((f) => {
      if (fontCategory !== 'الكل' && f.category !== fontCategory) return false;
      if (q && !`${f.label} ${f.category} ${f.fontFamily}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [fontCategory, fontSearch]);

  const filteredThemes = useMemo(() => {
    const q = themeSearch.trim().toLowerCase();
    return QUOTE_COLOR_THEMES.filter((t) => {
      if (themeCategory !== 'الكل' && t.category !== themeCategory) return false;
      if (q && !`${t.label} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [themeCategory, themeSearch]);

  const filteredSaved = useMemo(() => {
    const q = savedSearch.trim().toLowerCase();
    return savedList.filter((r) => {
      if (onlyFavorites && !r.favorite) return false;
      if (
        q &&
        !`${r.design.quoteText} ${r.design.quoteAuthor}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [savedList, savedSearch, onlyFavorites]);

  return (
    <div className="space-y-4">
      <input
        ref={bgFileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickBgImage}
        className="hidden"
      />

      {/* 2050 Holographic Command Toolbar */}
      <div
        className={`rounded-2xl border p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-l from-indigo-950/75 via-slate-950/90 to-cyan-950/55 border-cyan-400/35 shadow-[0_0_32px_rgba(34,211,238,0.12)]`}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 via-fuchsia-500 to-amber-300 flex items-center justify-center text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.45)]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-black text-xs sm:text-sm text-white">
                استوديو الاقتباسات 2050
              </span>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200">
                يعمل بدون نت
              </span>
            </div>
            <p className="text-[10.5px] text-cyan-200/80">
              {QUOTE_FONT_PRESETS.length} خطاً عربياً أصيلاً • {QUOTE_COLOR_THEMES.length} لوحة ألوان • {FRAME_OPTIONS.length} إطاراً • {PATTERN_OPTIONS.length} نقشاً
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={historyPast.length === 0}
            onClick={handleUndo}
            title="تراجع"
            className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 text-slate-200 hover:border-cyan-400/60 flex items-center justify-center cursor-pointer disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={historyFuture.length === 0}
            onClick={handleRedo}
            title="إعادة"
            className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 text-slate-200 hover:border-cyan-400/60 flex items-center justify-center cursor-pointer disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleMagicRandom}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500/30 to-cyan-500/30 border border-fuchsia-400/50 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer hover:brightness-110"
          >
            <Shuffle className="w-3.5 h-3.5 text-cyan-200" />
            <span>تصميم عشوائي</span>
          </button>
          <button
            type="button"
            onClick={handleSaveLocally}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-100 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ ({savedList.length})</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="إعادة ضبط"
            className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split Studio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* CONTROLS DOCK */}
        <div className={`lg:col-span-6 rounded-3xl border p-3.5 sm:p-4 space-y-3.5 ${cardSurface}`}>
          {/* 6 Studio Tabs */}
          <div className={`grid grid-cols-3 sm:grid-cols-6 gap-1 rounded-2xl border p-1 ${innerSurface}`}>
            {[
              { id: 'text' as const, label: 'النص', Icon: Type },
              { id: 'fonts' as const, label: `الخطوط (${QUOTE_FONT_PRESETS.length})`, Icon: Sparkles },
              { id: 'colors' as const, label: `الألوان (${QUOTE_COLOR_THEMES.length})`, Icon: Palette },
              { id: 'design' as const, label: '2050', Icon: Layers },
              { id: 'fine' as const, label: 'دقيقة', Icon: Sliders },
              { id: 'saved' as const, label: `حفظ (${savedList.length})`, Icon: Bookmark },
            ].map((t) => {
              const Icon = t.Icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`py-2 px-1 rounded-xl text-[10.5px] font-extrabold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-br from-cyan-500/35 to-fuchsia-500/35 border border-cyan-300/70 text-white shadow-[0_0_14px_rgba(34,211,238,0.25)]'
                      : 'text-slate-300 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: TEXT & CONTENT */}
          {tab === 'text' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-amber-200">نص الاقتباس</span>
                  <span className="text-[10.5px] text-slate-400 tabular-nums">
                    {design.quoteText.length} حرفاً
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={design.quoteText}
                  onChange={(e) => updateDesign({ quoteText: e.target.value }, false)}
                  placeholder="اكتب اقتباسك أو حكمتك هنا..."
                  className={`w-full rounded-2xl border p-3 text-xs sm:text-sm text-white outline-none focus:border-cyan-400 resize-y leading-relaxed ${innerSurface}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-bold text-sky-200">المصدر أو المؤلف</span>
                  <input
                    type="text"
                    value={design.quoteAuthor}
                    onChange={(e) => updateDesign({ quoteAuthor: e.target.value }, false)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] font-bold text-sky-200">توقيعك الشخصي</span>
                  <input
                    type="text"
                    value={design.quoteSignature}
                    onChange={(e) => updateDesign({ quoteSignature: e.target.value }, false)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-bold text-sky-200">علامة مائية أسفل البطاقة</span>
                  <input
                    type="text"
                    value={design.watermarkText}
                    onChange={(e) => updateDesign({ watermarkText: e.target.value }, false)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                  />
                </label>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-sky-200 block">أقواس الاقتباس</span>
                  <div className="flex flex-wrap gap-1">
                    {QUOTE_MARKS_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateDesign({ quoteMarks: m.id })}
                        className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                          design.quoteMarks === m.id
                            ? 'bg-cyan-500/25 border-cyan-300 text-white'
                            : `${innerSurface} text-slate-300`
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer ${innerSurface}`}>
                  <span className="text-[11px] font-bold text-slate-200">إظهار العلامة المائية</span>
                  <input
                    type="checkbox"
                    checked={design.showWatermark}
                    onChange={(e) => updateDesign({ showWatermark: e.target.checked })}
                    className="w-4 h-4 accent-cyan-400"
                  />
                </label>
                <label className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer ${innerSurface}`}>
                  <span className="text-[11px] font-bold text-slate-200">إضافة تاريخ اليوم</span>
                  <input
                    type="checkbox"
                    checked={design.showDateStamp}
                    onChange={(e) => updateDesign({ showDateStamp: e.target.checked })}
                    className="w-4 h-4 accent-amber-400"
                  />
                </label>
              </div>

              {/* 24 Curated Offline Quotes */}
              <div className="space-y-2 pt-1 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11.5px] font-extrabold text-amber-300">
                    مكتبة الاقتباسات الجاهزة ({CURATED_QUOTES.length} بدون نت)
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {QUOTE_TAGS.map((tg) => (
                      <button
                        key={tg}
                        type="button"
                        onClick={() => setQuoteTag(tg)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          quoteTag === tg
                            ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                            : `${innerSurface} text-slate-400`
                        }`}
                      >
                        {tg}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto cosmic-scroll space-y-1.5 pr-0.5">
                  {filteredQuotes.map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => updateDesign({ quoteText: q.quote, quoteAuthor: q.source })}
                      className={`w-full text-right p-2.5 rounded-xl border transition-all cursor-pointer ${innerSurface} hover:border-cyan-400/55`}
                    >
                      <p className="text-[11.5px] text-slate-100 leading-relaxed line-clamp-2">
                        {q.quote}
                      </p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[10px] text-amber-300 font-bold">{q.source}</span>
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-white/5 text-cyan-200">
                          {q.tag}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 56 ARABIC FONTS */}
          {tab === 'fonts' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fontSearch}
                    onChange={(e) => setFontSearch(e.target.value)}
                    placeholder="ابحث في 56 خطاً (نسخ، رقعة، كوفي، أميري، 2050)..."
                    className={`w-full rounded-xl border pr-8 pl-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                  />
                </div>
                <span className="text-[11px] font-extrabold text-cyan-200 bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-2 rounded-xl shrink-0">
                  {filteredFonts.length}/{QUOTE_FONT_PRESETS.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {FONT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFontCategory(cat)}
                    className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold border cursor-pointer transition-all ${
                      fontCategory === cat
                        ? 'bg-cyan-500/25 border-cyan-300 text-white'
                        : `${innerSurface} text-slate-300 hover:border-white/30`
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="max-h-[380px] overflow-y-auto cosmic-scroll grid grid-cols-1 sm:grid-cols-2 gap-2 pr-0.5">
                {filteredFonts.map((f) => {
                  const active = design.fontId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        updateDesign({
                          fontId: f.id,
                          lineHeightMul: f.lineHeightMul,
                        })
                      }
                      className={`p-2.5 rounded-2xl border text-right transition-all cursor-pointer space-y-1 ${
                        active
                          ? 'bg-gradient-to-l from-cyan-500/25 to-fuchsia-500/20 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.25)]'
                          : `${innerSurface} hover:border-cyan-400/45`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[11px] font-extrabold text-white truncate">
                          {f.label}
                        </span>
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded-md bg-white/10 text-cyan-200 shrink-0 font-bold">
                          {f.badge || f.category}
                        </span>
                      </div>
                      <p
                        style={{
                          fontFamily: `"${f.fontFamily}", ${f.cssFallback}`,
                          fontWeight: f.weight,
                          fontStyle: f.italic ? 'italic' : 'normal',
                        }}
                        className="text-base text-amber-100 leading-snug truncate"
                      >
                        جمال الحرف العربي الأصيل
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: 56 COLOR PALETTES + CUSTOM COLORS & BG IMAGE */}
          {tab === 'colors' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={themeSearch}
                    onChange={(e) => setThemeSearch(e.target.value)}
                    placeholder="ابحث في 56 لوحة ألوان (نيون، ملكي، زمرد، رق...)..."
                    className={`w-full rounded-xl border pr-8 pl-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                  />
                </div>
                <span className="text-[11px] font-extrabold text-amber-200 bg-amber-500/15 border border-amber-400/35 px-2.5 py-2 rounded-xl shrink-0">
                  {filteredThemes.length}/{QUOTE_COLOR_THEMES.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {THEME_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setThemeCategory(cat)}
                    className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold border cursor-pointer transition-all ${
                      themeCategory === cat
                        ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                        : `${innerSurface} text-slate-300 hover:border-white/30`
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="max-h-60 overflow-y-auto cosmic-scroll grid grid-cols-2 sm:grid-cols-3 gap-2 pr-0.5">
                {filteredThemes.map((t) => {
                  const active = !design.useCustomColors && design.themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => updateDesign({ themeId: t.id, useCustomColors: false })}
                      className={`p-2 rounded-xl border text-right flex items-center gap-2 cursor-pointer transition-all ${
                        active
                          ? 'border-amber-300 bg-amber-500/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                          : `${innerSurface} text-slate-200 hover:border-white/35`
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-lg border border-white/30 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${t.bgStops[0]}, ${t.bgStops[1]}, ${t.accentColor})`,
                        }}
                      />
                      <span className="text-[10.5px] font-bold truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Color Mixer + Background Image */}
              <div className={`rounded-2xl border p-3 space-y-2.5 ${innerSurface}`}>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-extrabold text-cyan-200">
                    تخصيص الألوان يدوياً بالكامل (غير محدود)
                  </span>
                  <input
                    type="checkbox"
                    checked={design.useCustomColors}
                    onChange={(e) => updateDesign({ useCustomColors: e.target.checked })}
                    className="w-4 h-4 accent-cyan-400"
                  />
                </label>

                {design.useCustomColors && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-5 gap-2">
                      {[
                        { label: 'خلفية 1', key: 'customBg1' as const },
                        { label: 'خلفية 2', key: 'customBg2' as const },
                        { label: 'خلفية 3', key: 'customBg3' as const },
                        { label: 'النص', key: 'customTextColor' as const },
                        { label: 'الزخرفة', key: 'customAccentColor' as const },
                      ].map((c) => (
                        <label key={c.key} className="space-y-1 text-center block">
                          <span className="text-[9.5px] text-slate-300 block">{c.label}</span>
                          <input
                            type="color"
                            value={design[c.key]}
                            onChange={(e) => updateDesign({ [c.key]: e.target.value }, false)}
                            className="w-full h-8 rounded-lg cursor-pointer bg-transparent border border-white/20"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">زاوية التدرج اللوني</span>
                        <span className="text-cyan-300 font-bold tabular-nums">
                          {design.gradientAngle}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={design.gradientAngle}
                        onChange={(e) =>
                          updateDesign({ gradientAngle: Number(e.target.value) }, false)
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-fuchsia-300" />
                      <span>صورة خلفية من جهازك (بدون نت)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => bgFileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-fuchsia-500/25 border border-fuchsia-400/50 text-[10.5px] font-bold text-fuchsia-100 flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        <span>رفع صورة</span>
                      </button>
                      {design.bgImageDataUrl && (
                        <button
                          type="button"
                          onClick={() => updateDesign({ bgImageDataUrl: null })}
                          className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 flex items-center justify-center cursor-pointer"
                          title="إزالة الصورة"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {design.bgImageDataUrl && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-300">تعتيم الخلفية</span>
                          <span className="text-amber-300">{design.bgImageDim}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          value={design.bgImageDim}
                          onChange={(e) =>
                            updateDesign({ bgImageDim: Number(e.target.value) }, false)
                          }
                          className="w-full accent-amber-400"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-300">ضبابية (Blur)</span>
                          <span className="text-cyan-300">{design.bgImageBlur}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          value={design.bgImageBlur}
                          onChange={(e) =>
                            updateDesign({ bgImageBlur: Number(e.target.value) }, false)
                          }
                          className="w-full accent-cyan-400"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: 2050 DESIGN ELEMENTS */}
          {tab === 'design' && (
            <div className="space-y-3.5 max-h-[450px] overflow-y-auto cosmic-scroll pr-0.5">
              {/* Quick 2050 One-Tap Looks */}
              <div className="space-y-1.5">
                <span className="text-xs font-extrabold text-fuchsia-300 block">
                  قوالب 2050 الفورية (بضغطة واحدة)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {QUICK_DESIGN_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        updateDesign(p.patch);
                        onToast(`تم تطبيق قالب: ${p.label}`);
                      }}
                      className={`p-2 rounded-xl border text-right cursor-pointer transition-all ${innerSurface} hover:border-fuchsia-400/60`}
                    >
                      <span className="text-[11px] font-extrabold text-white block">
                        {p.label}
                      </span>
                      <span className="text-[9.5px] text-slate-400 block truncate">
                        {p.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratios */}
              <div className="space-y-1.5">
                <span className="text-xs font-extrabold text-cyan-200 block">
                  مقاس البطاقة (للمشاركة والقصص)
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {ASPECT_RATIO_OPTIONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => updateDesign({ aspectRatio: r.id })}
                      className={`p-2 rounded-xl border text-center cursor-pointer ${
                        design.aspectRatio === r.id
                          ? 'bg-cyan-500/25 border-cyan-300 text-white'
                          : `${innerSurface} text-slate-300`
                      }`}
                    >
                      <span className="text-[10.5px] font-extrabold block">{r.label}</span>
                      <span className="text-[9.5px] text-cyan-200 tabular-nums">
                        {r.ratioLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 12 Frame Styles */}
              <div className="space-y-1.5">
                <span className="text-xs font-extrabold text-amber-200 block">
                  نمط الإطار ({FRAME_OPTIONS.length} تصميماً)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {FRAME_OPTIONS.map((fr) => (
                    <button
                      key={fr.id}
                      type="button"
                      onClick={() => updateDesign({ frameStyle: fr.id, showOrnament: fr.id !== 'none' })}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer truncate ${
                        design.frameStyle === fr.id
                          ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                          : `${innerSurface} text-slate-300`
                      }`}
                    >
                      {fr.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 12 Background Patterns */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-200">
                    نقش الخلفية ({PATTERN_OPTIONS.length} نمطاً)
                  </span>
                  <span className="text-[10.5px] text-emerald-300 tabular-nums">
                    شفافية {design.patternOpacity}%
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {PATTERN_OPTIONS.map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => updateDesign({ patternStyle: pt.id })}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer truncate ${
                        design.patternStyle === pt.id
                          ? 'bg-emerald-500/25 border-emerald-300 text-emerald-100'
                          : `${innerSurface} text-slate-300`
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={design.patternOpacity}
                  onChange={(e) =>
                    updateDesign({ patternOpacity: Number(e.target.value) }, false)
                  }
                  className="w-full accent-emerald-400"
                />
              </div>

              {/* 8 Emblems */}
              <div className="space-y-1.5">
                <span className="text-xs font-extrabold text-purple-200 block">
                  الشعار العلوي
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {EMBLEM_OPTIONS.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => updateDesign({ emblemStyle: em.id })}
                      className={`px-2 py-1.5 rounded-xl border text-[10.5px] font-bold cursor-pointer truncate ${
                        design.emblemStyle === em.id
                          ? 'bg-purple-500/25 border-purple-300 text-white'
                          : `${innerSurface} text-slate-300`
                      }`}
                    >
                      {em.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Glass & Vignette */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className={`p-3 rounded-xl border space-y-2 ${innerSurface}`}>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-[11px] font-bold text-slate-200">
                      لوحة زجاجية 2050 خلف النص
                    </span>
                    <input
                      type="checkbox"
                      checked={design.glassPanel}
                      onChange={(e) => updateDesign({ glassPanel: e.target.checked })}
                      className="w-4 h-4 accent-cyan-400"
                    />
                  </label>
                  {design.glassPanel && (
                    <input
                      type="range"
                      min={10}
                      max={75}
                      value={design.glassOpacity}
                      onChange={(e) =>
                        updateDesign({ glassOpacity: Number(e.target.value) }, false)
                      }
                      className="w-full accent-cyan-400"
                    />
                  )}
                </div>

                <div className={`p-3 rounded-xl border space-y-2 ${innerSurface}`}>
                  <div className="flex justify-between text-[11px]">
                    <span className="font-bold text-slate-200">تظليل الحواف (Vignette)</span>
                    <span className="text-amber-300 tabular-nums">{design.vignette}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={design.vignette}
                    onChange={(e) =>
                      updateDesign({ vignette: Number(e.target.value) }, false)
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: FINE TYPOGRAPHY & EXPORT SETTINGS */}
          {tab === 'fine' && (
            <div className="space-y-3">
              {/* Alignment & Vertical Position */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-sky-200 block">محاذاة النص</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'right' as const, Icon: AlignRight, label: 'يمين' },
                      { id: 'center' as const, Icon: AlignCenter, label: 'وسط' },
                      { id: 'left' as const, Icon: AlignLeft, label: 'يسار' },
                    ].map(({ id, Icon, label }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateDesign({ textAlign: id })}
                        className={`py-2 rounded-xl border flex flex-col items-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                          design.textAlign === id
                            ? 'bg-cyan-500/25 border-cyan-300 text-white'
                            : `${innerSurface} text-slate-300`
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-sky-200 block">موضع النص عمودياً</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'top' as const, label: 'أعلى' },
                      { id: 'center' as const, label: 'وسط' },
                      { id: 'bottom' as const, label: 'أسفل' },
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => updateDesign({ verticalPos: pos.id })}
                        className={`py-2.5 rounded-xl border text-[10.5px] font-bold cursor-pointer ${
                          design.verticalPos === pos.id
                            ? 'bg-fuchsia-500/25 border-fuchsia-300 text-white'
                            : `${innerSurface} text-slate-300`
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Precision Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    label: 'تعديل حجم الخط',
                    val: design.fontSizeAdjust,
                    display: `${design.fontSizeAdjust >= 0 ? '+' : ''}${design.fontSizeAdjust}px`,
                    min: -20,
                    max: 36,
                    step: 1,
                    accent: 'accent-cyan-400',
                    onChange: (v: number) => updateDesign({ fontSizeAdjust: v }, false),
                  },
                  {
                    label: 'ارتفاع الأسطر',
                    val: design.lineHeightMul,
                    display: `${design.lineHeightMul.toFixed(2)}x`,
                    min: 1.2,
                    max: 2.4,
                    step: 0.05,
                    accent: 'accent-emerald-400',
                    onChange: (v: number) => updateDesign({ lineHeightMul: v }, false),
                  },
                  {
                    label: 'الهوامش الداخلية',
                    val: design.paddingPct,
                    display: `${design.paddingPct}%`,
                    min: 7,
                    max: 22,
                    step: 1,
                    accent: 'accent-amber-400',
                    onChange: (v: number) => updateDesign({ paddingPct: v }, false),
                  },
                  {
                    label: 'توهج النص (نيون)',
                    val: design.textGlow,
                    display: `${design.textGlow}px`,
                    min: 0,
                    max: 45,
                    step: 1,
                    accent: 'accent-fuchsia-400',
                    onChange: (v: number) => updateDesign({ textGlow: v }, false),
                  },
                  {
                    label: 'عمق ظل النص',
                    val: design.textShadow,
                    display: `${design.textShadow}px`,
                    min: 0,
                    max: 30,
                    step: 1,
                    accent: 'accent-sky-400',
                    onChange: (v: number) => updateDesign({ textShadow: v }, false),
                  },
                  {
                    label: 'سماكة حدود الحروف',
                    val: design.textStroke,
                    display: `${design.textStroke}px`,
                    min: 0,
                    max: 6,
                    step: 0.5,
                    accent: 'accent-rose-400',
                    onChange: (v: number) => updateDesign({ textStroke: v }, false),
                  },
                ].map((sl) => (
                  <div key={sl.label} className={`p-2.5 rounded-xl border space-y-1.5 ${innerSurface}`}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-200">{sl.label}</span>
                      <span className="text-amber-300 font-bold tabular-nums">{sl.display}</span>
                    </div>
                    <input
                      type="range"
                      min={sl.min}
                      max={sl.max}
                      step={sl.step}
                      value={sl.val}
                      onChange={(e) => sl.onChange(Number(e.target.value))}
                      className={`w-full ${sl.accent}`}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className={`flex items-center justify-between px-3 py-2.5 rounded-xl border cursor-pointer ${innerSurface}`}>
                  <span className="text-[11px] font-bold text-slate-200">فاصل ضوئي تحت النص</span>
                  <input
                    type="checkbox"
                    checked={design.showDivider}
                    onChange={(e) => updateDesign({ showDivider: e.target.checked })}
                    className="w-4 h-4 accent-cyan-400"
                  />
                </label>

                <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${innerSurface}`}>
                  <span className="text-[11px] font-bold text-slate-200">صيغة التصدير</span>
                  <div className="flex gap-1">
                    {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => updateDesign({ exportFormat: fmt })}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase cursor-pointer ${
                          design.exportFormat === fmt
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: OFFLINE SAVED LIBRARY */}
          {tab === 'saved' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={savedSearch}
                    onChange={(e) => setSavedSearch(e.target.value)}
                    placeholder="ابحث في تصاميمك المحفوظة..."
                    className={`w-full rounded-xl border pr-8 pl-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    onlyFavorites
                      ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                      : `${innerSurface} text-slate-300`
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-amber-300' : ''}`} />
                  <span>المفضلة</span>
                </button>
              </div>

              {filteredSaved.length === 0 ? (
                <div className={`rounded-2xl border p-8 text-center space-y-2 ${innerSurface}`}>
                  <BookmarkCheck className="w-8 h-8 text-cyan-400/60 mx-auto" />
                  <p className="text-xs font-bold text-slate-200">
                    لا توجد تصاميم محفوظة بعد
                  </p>
                  <p className="text-[11px] text-slate-400">
                    اضغط زر «حفظ» بالأعلى لتخزين بطاقاتك والرجوع إليها في أي وقت بدون نت
                  </p>
                </div>
              ) : (
                <div className="max-h-[360px] overflow-y-auto cosmic-scroll space-y-2 pr-0.5">
                  {filteredSaved.map((rec) => {
                    const th = resolveTheme(rec.design);
                    return (
                      <div
                        key={rec.id}
                        className={`rounded-2xl border p-3 flex items-start justify-between gap-2.5 ${innerSurface}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className="w-10 h-10 rounded-xl shrink-0 border border-white/25"
                            style={{
                              background: `linear-gradient(135deg, ${th.bgStops[0]}, ${th.accentColor})`,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white line-clamp-2">
                              {rec.design.quoteText}
                            </p>
                            <p className="text-[10px] text-amber-300 mt-0.5">
                              {rec.design.quoteAuthor} •{' '}
                              {new Date(rec.createdAtMs).toLocaleDateString('ar-EG')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              updateDesign(rec.design);
                              onToast('تم تحميل التصميم في الاستوديو');
                            }}
                            className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-bold text-cyan-100 cursor-pointer"
                          >
                            فتح
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(rec.id)}
                            className="w-7 h-7 rounded-lg bg-slate-900 border border-white/10 flex items-center justify-center cursor-pointer"
                            title="تفضيل"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                rec.favorite
                                  ? 'text-amber-300 fill-amber-300'
                                  : 'text-slate-400'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSaved(rec.id)}
                            className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-300 flex items-center justify-center cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* LIVE 2050 PREVIEW & EXPORT STAGE */}
        <div className={`lg:col-span-6 rounded-3xl border p-4 sm:p-5 space-y-3.5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-extrabold text-sm text-white">
                معاينة عالية الدقة ({activeRatio.w}×{activeRatio.h})
              </h3>
              <p className="text-[10.5px] text-cyan-200/80">
                {activeFont.label} • {design.useCustomColors ? 'ألوان مخصصة' : activeTheme.label}
              </p>
            </div>
            <span className="text-[10.5px] font-extrabold text-amber-300 bg-amber-500/15 border border-amber-400/40 px-2.5 py-1 rounded-full uppercase">
              {design.exportFormat} جاهزة
            </span>
          </div>

          <div
            className={`relative rounded-2xl border p-3 flex items-center justify-center min-h-[280px] ${innerSurface}`}
          >
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[500px] w-auto h-auto rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.65)] border border-white/15"
            />
          </div>

          {/* Export Action Dock */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-[0_0_20px_rgba(251,191,36,0.3)]"
            >
              <Download className="w-4 h-4" />
              <span>تنزيل {design.exportFormat.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyImage()}
              className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>نسخ الصورة</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="px-3 py-2 rounded-xl bg-slate-800/85 hover:bg-slate-700 border border-white/15 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Type className="w-3.5 h-3.5" />
              <span>نسخ النص</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await exportQuoteFile();
                if (!res) return;
                await onAttachToPost(res.file, `❝ ${design.quoteText} ❞\n— ${design.quoteAuthor}`);
              }}
              className="px-3 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/55 text-purple-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>نشر بالمجتمع</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await exportQuoteFile();
                if (!res) return;
                onAttachToChat(res.file, `❝ ${design.quoteText} ❞ — ${design.quoteAuthor}`);
              }}
              className="px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/55 text-sky-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>إرسال بالدردشة</span>
            </button>

            {onSaveToVault && (
              <button
                type="button"
                onClick={async () => {
                  const res = await exportQuoteFile();
                  if (!res) return;
                  await onSaveToVault(res.file);
                }}
                className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/55 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>حفظ بالخزنة</span>
              </button>
            )}

            <button
              type="button"
              disabled={savingSql}
              onClick={() => void handleSaveToSql()}
              className="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/55 text-indigo-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{savingSql ? 'جاري الحفظ...' : 'أرشيف SQL'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
