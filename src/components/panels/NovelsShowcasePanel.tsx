import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  Feather,
  FileText,
  MoreVertical,
  Maximize2,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Type,
  Check,
  Plus,
  Send,
  MessageSquare,
  Sparkles,
  BookmarkPlus,
  BookmarkCheck,
  X,
  Globe,
  FilePlus2,
} from 'lucide-react';
import type {
  AppSettings,
  CoverTheme,
  Novel,
  NovelComment,
  ReaderFontFamilyId,
  ReaderThemeId,
} from '../../types';
import { BookCoverArt, UserAvatar } from '../Artwork';
import { loadLocalPdfUrl } from '../../utils/mediaStorage';
import { PdfDocumentCanvas } from './PdfDocumentCanvas';
import { ReaderAudioAndHighlights } from './ReaderAudioAndHighlights';
import { ALL_ORIGINAL_NOVELS, mergeNovelsCatalog } from '../../data/originalNovels';
import { createDoubleActionProps } from '../../utils/doubleTap';

interface NovelsShowcasePanelProps {
  novels: Novel[];
  publishedNovels?: Novel[];
  savedNovelIds?: Set<string>;
  favoriteNovelIds?: string[];
  novelComments?: NovelComment[];
  activeNovelId: string;
  activeChapterId: string;
  bookmarkedIds: string[];
  settings: AppSettings;
  onSelectNovel: (novelId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onToggleBookmark: (chapterId: string) => void;
  onDownloadNovel: (novel: Novel) => void;
  onSaveToLibrary?: (novel: Novel) => void;
  onRemoveFromLibrary?: (novelId: string) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onPublishNovel?: (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    coverTheme: CoverTheme;
    chapters: { title: string; content: string }[];
  }) => void | Promise<void>;
  onAddNovelComment?: (novelId: string, text: string) => void | Promise<void>;
  onUpdateReaderSettings: (patch: Partial<AppSettings>) => void;
  onOpenConnectedLibraries?: () => void;
  onOpenPdfPicker?: () => void;
  onExpand: () => void;
  expanded?: boolean;
  isPortrait?: boolean;
}

export const NovelsShowcasePanel: React.FC<NovelsShowcasePanelProps> = ({
  novels,
  publishedNovels = [],
  savedNovelIds = new Set<string>(),
  favoriteNovelIds = [],
  novelComments = [],
  activeNovelId,
  activeChapterId,
  bookmarkedIds,
  settings,
  onSelectNovel,
  onSelectChapter,
  onToggleBookmark,
  onDownloadNovel,
  onSaveToLibrary,
  onRemoveFromLibrary,
  onToggleFavoriteNovel,
  onPublishNovel,
  onAddNovelComment,
  onUpdateReaderSettings,
  onOpenConnectedLibraries,
  onOpenPdfPicker,
  onExpand,
  expanded = false,
  isPortrait = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [catalogMode, setCatalogMode] = useState<'published' | 'library'>('published');
  const [showPublishComposer, setShowPublishComposer] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [spokenParaIdx, setSpokenParaIdx] = useState<number | null>(null);

  // Publish Novel Form State
  const [pubTitle, setPubTitle] = useState('');
  const [pubGenre, setPubGenre] = useState('فانتازيا وخيال');
  const [pubTagline, setPubTagline] = useState('');
  const [pubCoverTheme, setPubCoverTheme] = useState<CoverTheme>('phoenix');
  const [pubChapters, setPubChapters] = useState<{ title: string; content: string }[]>([
    { title: 'الفصل الأول: البداية', content: '' },
  ]);

  const allDisplayNovels = React.useMemo(
    () => mergeNovelsCatalog(publishedNovels, novels, ALL_ORIGINAL_NOVELS),
    [publishedNovels, novels]
  );

  const catalogList =
    catalogMode === 'published' && publishedNovels.length > 0
      ? publishedNovels
      : novels;

  const novel =
    allDisplayNovels.find((n) => n.id === activeNovelId) ??
    catalogList[0] ??
    novels[0];
  const chapters = novel?.chapters ?? [];
  const activeChapter =
    chapters.find((c) => c.id === activeChapterId) ?? chapters[0];
  const chapterIndex = chapters.findIndex((c) => c.id === activeChapter?.id);

  const compactNovels = publishedNovels.length > 0 ? publishedNovels : novels;
  const compactNovel =
    compactNovels.find((n) => n.id === activeNovelId) ??
    allDisplayNovels.find((n) => n.id === activeNovelId) ??
    compactNovels[0];

  useEffect(() => {
    if (!novel) return;
    if (novel.isPublished) {
      setCatalogMode('published');
    } else {
      setCatalogMode('library');
    }
  }, [novel?.id, novel?.isPublished]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (!expanded || !novel?.isPdf || !novel.pdfBlobKey) {
      setPdfUrl(null);
      return;
    }
    void loadLocalPdfUrl(novel.pdfBlobKey).then((url) => {
      if (!active) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      createdUrl = url;
      setPdfUrl(url);
    });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [expanded, novel?.id, novel?.isPdf, novel?.pdfBlobKey]);

  const readerPaperRef = React.useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const speed = settings.readerAutoScrollSpeed ?? 0;
    if (!expanded || speed <= 0) return;
    const scroller = readerPaperRef.current?.closest('.overflow-y-auto');
    if (!scroller) return;
    const id = window.setInterval(() => {
      scroller.scrollBy({ top: speed * 1.2, behavior: 'auto' });
    }, 60);
    return () => window.clearInterval(id);
  }, [expanded, settings.readerAutoScrollSpeed, activeChapterId]);

  const isSavedInLibrary = Boolean(
    novel && (savedNovelIds.has(novel.id) || novels.some((ln) => ln.id === novel.id || ln.sourceNovelId === novel.id))
  );

  const isNovelFavorited = (n?: Novel | null) =>
    Boolean(
      n &&
        (favoriteNovelIds.includes(n.id) ||
          (n.sourceNovelId && favoriteNovelIds.includes(n.sourceNovelId)))
    );

  if (!expanded && !compactNovel) {
    const doubleProps = createDoubleActionProps(onExpand);

    return (
      <div
        {...doubleProps}
        className="card-3d-depth cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 sm:p-4 relative overflow-hidden group cursor-pointer select-none h-full min-h-0 flex flex-col justify-between"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة"
      >
        {/* Corner Expand Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="تكبير قائمة الروايات"
          title="تكبير القائمة"
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 flex items-center justify-center opacity-90 group-hover:opacity-100 transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2 pl-9 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/85 border border-amber-400/50 shadow-[0_0_12px_rgba(251,191,36,0.2)] max-w-full">
            <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-display font-bold text-[11px] sm:text-xs text-amber-100 truncate">
              الروايات والكتب ({publishedNovels.length})
            </span>
          </div>
        </div>

        {/* Clean Empty Showcase Center */}
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-2 py-2 px-1">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-500/25 via-cyan-500/20 to-indigo-500/25 border border-cyan-300/45 flex items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.25)] shrink-0">
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" />
          </div>
          <div className="space-y-0.5 max-w-md">
            <h3 className="font-display font-extrabold text-sm sm:text-base text-white leading-tight">
              تصفح الكتب الحقيقية أو انشر روايتك
            </h3>
            <p className="text-[11px] sm:text-xs text-sky-200/80 leading-snug line-clamp-2">
              افتح المكتبات المتصلة لقراءة كتب PDF حقيقية فوراً، أو ارفع كتابك، أو انشر رواية جديدة للجميع.
            </p>
          </div>
        </div>

        {/* Crisp Action Row */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 shrink-0 pt-1"
        >
          {onOpenConnectedLibraries && (
            <button
              type="button"
              onClick={onOpenConnectedLibraries}
              className="shimmer-sweep btn-3d-cyan flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-cyan-300 to-emerald-400 hover:brightness-105 text-slate-950 font-display font-black text-[11px] sm:text-xs cursor-pointer transition-transform whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>المكتبات المتصلة</span>
            </button>
          )}

          {onPublishNovel && (
            <button
              type="button"
              onClick={() => {
                setShowPublishComposer(true);
                onExpand();
              }}
              className="btn-3d-gold flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/60 text-amber-100 font-display font-bold text-[11px] sm:text-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>نشر رواية</span>
            </button>
          )}

          {onOpenPdfPicker && (
            <button
              type="button"
              onClick={onOpenPdfPicker}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-900/90 hover:bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 font-display font-bold text-[11px] cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              <span>رفع PDF</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!expanded && compactNovel) {
    const doubleProps = createDoubleActionProps(onExpand);

    return (
      <div
        {...doubleProps}
        className="card-3d-depth cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 relative overflow-hidden group cursor-pointer select-none h-full min-h-0 flex flex-col justify-between"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة"
      >
        {/* Subtle Corner Expand Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="تكبير الروايات المنشورة"
          title="تكبير القائمة"
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Main Content Matching Screenshot */}
        <div
          className={`flex flex-row-reverse items-center gap-2.5 sm:gap-3.5 min-h-0 min-w-0 ${
            isPortrait ? 'shrink-0' : 'flex-1'
          }`}
        >
          {/* Left 3D Tilted Book Cover */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onSelectNovel(compactNovel.id);
              onExpand();
            }}
            className="w-[92px] sm:w-[114px] md:w-[132px] aspect-[180/250] shrink-0 book-3d-hero"
          >
            <BookCoverArt
              theme={compactNovel.coverTheme}
              title={compactNovel.title}
              className="w-full h-full"
            />
          </div>

          {/* Right Literary Info */}
          <div className="flex-1 min-w-0 flex flex-col items-start text-right space-y-1.5 py-0.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-amber-400/45 shadow-[0_0_12px_rgba(251,191,36,0.2)] max-w-full">
              <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-display font-bold text-[11px] sm:text-xs text-amber-100 truncate">
                الروايات المنشورة ({compactNovels.length})
              </span>
            </div>

            <div className="min-w-0 w-full">
              <h3 className="font-display font-extrabold text-base sm:text-xl text-white leading-tight truncate drop-shadow-[0_2px_10px_rgba(56,189,248,0.45)]">
                {compactNovel.title}
              </h3>
              <p className="text-[11px] sm:text-xs text-sky-200/85 mt-0.5 truncate">
                {compactNovel.author} • {compactNovel.chapters.length} فصول
              </p>
            </div>

            <div className="w-full border-t border-cyan-400/20 pt-1.5 flex items-center gap-1.5 text-[11px] sm:text-xs text-amber-100/90 min-w-0">
              <Feather className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">{compactNovel.tagline}</span>
            </div>

            {/* Action Buttons Row */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 relative max-w-full">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNovel(compactNovel.id);
                  onExpand();
                }}
                className="shimmer-sweep btn-3d-gold flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-display font-bold text-[11px] sm:text-xs transition-transform cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>قراءة الفصل</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDownloadNovel(compactNovel);
                }}
                aria-label="تحميل الرواية"
                title="تحميل الرواية"
                className="btn-3d-cyan w-8 h-8 rounded-full bg-slate-900/90 hover:bg-cyan-500/25 border-2 border-cyan-400/60 text-cyan-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>

              {onSaveToLibrary && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!savedNovelIds.has(compactNovel.id)) {
                      onSaveToLibrary(compactNovel);
                    }
                  }}
                  aria-label="حفظ في مكتبتي"
                  title={savedNovelIds.has(compactNovel.id) ? 'محفوظة في مكتبتك' : 'حفظ في مكتبتي'}
                  className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer ${
                    savedNovelIds.has(compactNovel.id)
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/90 hover:bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                  }`}
                >
                  {savedNovelIds.has(compactNovel.id) ? (
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {onToggleFavoriteNovel && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavoriteNovel(compactNovel);
                  }}
                  aria-label="حفظ في المفضلة"
                  title={
                    isNovelFavorited(compactNovel)
                      ? 'محفوظ في المفضلة'
                      : 'حفظ في المفضلة'
                  }
                  className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer ${
                    isNovelFavorited(compactNovel)
                      ? 'bg-amber-400/30 border-amber-300 text-amber-200'
                      : 'bg-slate-900/90 hover:bg-amber-500/20 border-amber-400/55 text-amber-200'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      isNovelFavorited(compactNovel) ? 'fill-amber-300' : ''
                    }`}
                  />
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((v) => !v);
                  }}
                  aria-label="خيارات الرواية"
                  className="btn-3d-purple w-8 h-8 rounded-full bg-slate-900/90 hover:bg-purple-500/25 border-2 border-purple-400/55 text-purple-200 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </button>
                {menuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 bottom-10 z-30 w-44 rounded-xl bg-slate-950/95 border border-cyan-400/40 p-1.5 shadow-xl text-xs space-y-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectNovel(compactNovel.id);
                        onExpand();
                      }}
                      className="w-full text-right px-2.5 py-1.5 rounded-lg hover:bg-cyan-500/20 text-cyan-100 cursor-pointer"
                    >
                      تصفح ونشر الروايات
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const shareUrl = `${window.location.origin}/?novel=${encodeURIComponent(
                          compactNovel.id
                        )}`;
                        navigator.clipboard?.writeText(shareUrl);
                        setCopiedNotice(true);
                        setMenuOpen(false);
                        setTimeout(() => setCopiedNotice(false), 1800);
                      }}
                      className="w-full text-right px-2.5 py-1.5 rounded-lg hover:bg-purple-500/20 text-purple-100 cursor-pointer"
                    >
                      نسخ رابط الرواية
                    </button>
                  </div>
                )}
              </div>

              {copiedNotice && (
                <span className="text-[11px] text-emerald-300 flex items-center gap-1">
                  <Check className="w-3 h-3" /> تم
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Portrait Vertical Literary Quick Switcher & Chapter Snippet */}
        {isPortrait && (
          <div className="mt-2 pt-2 border-t border-cyan-400/20 flex-1 min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
            <div className="flex flex-wrap items-center gap-1.5 overflow-hidden">
              {compactNovels.slice(0, 4).map((item) => {
                const active = item.id === compactNovel.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNovel(item.id);
                    }}
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold truncate max-w-[140px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-500/25 border-amber-300/75 text-amber-100'
                        : 'bg-slate-900/75 border-white/10 text-sky-200 hover:border-cyan-400/45'
                    }`}
                  >
                    {item.title}
                  </button>
                );
              })}
            </div>
            {compactNovel.chapters[0]?.content?.[0] && (
              <div className="rounded-xl bg-slate-950/60 border border-cyan-400/20 px-2.5 py-1.5 overflow-hidden">
                <p className="text-[10.5px] text-amber-200/90 font-bold truncate">
                  {compactNovel.chapters[0].title}
                </p>
                <p className="text-[10.5px] text-slate-200/85 leading-relaxed line-clamp-3 mt-0.5">
                  {compactNovel.chapters[0].content[0]}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Bottom Pagination Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-2.5 overflow-x-auto shrink-0">
          {compactNovels.slice(0, 8).map((item) => {
            const active = item.id === compactNovel.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`اختيار ${item.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNovel(item.id);
                }}
                className={`rounded-full transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'w-3 h-3 bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                    : 'w-2 h-2 bg-slate-400/40 hover:bg-cyan-300/70'
                }`}
              />
            );
          })}
        </div>
      </div>
    );
  }

  // EXPANDED FULLSCREEN CHAPTER READER & PUBLISHED NOVELS PLATFORM
  const readerSurface =
    settings.readerTheme === 'parchment'
      ? 'bg-[#f8f1e3] text-slate-900 border-amber-500/40'
      : settings.readerTheme === 'obsidian'
      ? 'bg-slate-950/95 text-slate-100 border-slate-700'
      : settings.readerTheme === 'emerald'
      ? 'bg-[#071f1a]/95 text-emerald-50 border-emerald-400/35'
      : 'bg-slate-900/70 text-slate-100 border-cyan-400/30';

  const readerFontCss =
    settings.readerFontFamily === 'amiri'
      ? "'Amiri', Georgia, serif"
      : settings.readerFontFamily === 'tajawal'
      ? "'Tajawal', sans-serif"
      : "'Cairo', sans-serif";

  const isBookmarked = activeChapter && bookmarkedIds.includes(activeChapter.id);

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPublishNovel || !pubTitle.trim()) return;
    const validChapters = pubChapters
      .map((c, idx) => ({
        title: c.title.trim() || `الفصل ${idx + 1}`,
        content: c.content.trim(),
      }))
      .filter((c) => c.content.length > 0);
    if (validChapters.length === 0) return;
    setPublishing(true);
    try {
      await onPublishNovel({
        title: pubTitle.trim(),
        gradeLabel: pubGenre.trim() || 'فانتازيا وخيال',
        tagline: pubTagline.trim() || 'رواية منشورة على منصة عاصم',
        coverTheme: pubCoverTheme,
        chapters: validChapters,
      });
      setPubTitle('');
      setPubTagline('');
      setPubChapters([{ title: 'الفصل الأول: البداية', content: '' }]);
      setShowPublishComposer(false);
      setCatalogMode('published');
    } finally {
      setPublishing(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean || !novel || !onAddNovelComment) return;
    setCommentText('');
    await onAddNovelComment(novel.id, clean);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
      {/* Novels & Chapters Sidebar */}
      <div className="lg:col-span-4 space-y-4">
        {/* Catalog Header + Publish Button */}
        <div className="rounded-2xl bg-slate-950/75 border border-cyan-400/30 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setCatalogMode('published')}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                  catalogMode === 'published'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                المنشورة ({publishedNovels.length})
              </button>
              <button
                type="button"
                onClick={() => setCatalogMode('library')}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                  catalogMode === 'library'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                مكتبتي ({novels.length})
              </button>
            </div>

            {onPublishNovel && (
              <button
                type="button"
                onClick={() => setShowPublishComposer((v) => !v)}
                className="btn-3d-gold flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-display font-black text-xs cursor-pointer"
              >
                {showPublishComposer ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>إلغاء</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>نشر رواية للجميع</span>
                  </>
                )}
              </button>
            )}
          </div>

          <p className="text-[11px] text-sky-200/80 leading-relaxed">
            {catalogMode === 'published'
              ? 'الروايات المنشورة هنا متاحة لكل مستخدم للقراءة المباشرة، التعليق، التحميل، أو الحفظ في مكتبتك الخاصة.'
              : 'هذه رواياتك المحفوظة أو المضافة في مكتبتك الشخصية فقط.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[340px] overflow-y-auto cosmic-scroll pr-0.5">
            {catalogList.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-1 rounded-xl bg-slate-900/60 border border-white/10 p-4 text-center space-y-2">
                <BookOpen className="w-7 h-7 mx-auto text-cyan-300/65" />
                <p className="text-xs font-bold text-slate-200">
                  {catalogMode === 'published'
                    ? 'لا توجد روايات منشورة بعد'
                    : 'مكتبتك الشخصية فارغة حالياً'}
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {catalogMode === 'published'
                    ? 'انشر أول رواية لك لتظهر لجميع الأعضاء هنا، أو تصفح الكتب الحقيقية في المكتبات المتصلة.'
                    : 'يمكنك استيراد ملفات PDF أو حفظ الروايات المنشورة لتظهر هنا.'}
                </p>
                {onOpenConnectedLibraries && (
                  <button
                    type="button"
                    onClick={onOpenConnectedLibraries}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 hover:bg-cyan-500/35 text-cyan-100 text-[11px] font-bold cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>تصفح المكتبات المتصلة</span>
                  </button>
                )}
              </div>
            ) : (
              catalogList.map((item) => {
                const selected = item.id === novel?.id;
                const itemSaved = savedNovelIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectNovel(item.id)}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                      selected
                        ? 'bg-cyan-500/20 border-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                        : 'bg-slate-900/65 border-white/10 hover:border-cyan-400/45'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-14 shrink-0">
                        <BookCoverArt
                          theme={item.coverTheme}
                          title={item.title}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-display font-bold text-xs text-white truncate">
                            {item.title}
                          </p>
                          {item.isPublished && (
                            <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-sky-300/85 truncate">
                          {item.author} • {item.chapters.length} فصول
                        </p>
                        {itemSaved && catalogMode === 'published' && (
                          <span className="text-[10px] font-bold text-emerald-300">
                            ✓ محفوظة في مكتبتك
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Chapters of Selected Novel */}
        {novel && (
          <div className="rounded-2xl bg-slate-950/65 border border-purple-400/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-display font-bold text-sm text-purple-200 truncate">
                فصول «{novel.title}»
              </h3>
              <div className="flex items-center gap-2">
                {onSaveToLibrary && novel.isPublished && (
                  <button
                    type="button"
                    onClick={() =>
                      isSavedInLibrary
                        ? onRemoveFromLibrary?.(novel.id)
                        : onSaveToLibrary(novel)
                    }
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      isSavedInLibrary
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                        : 'bg-slate-900 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/20'
                    }`}
                  >
                    {isSavedInLibrary ? (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5" />
                        <span>محفوظة في المكتبة</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>حفظ في مكتبتي</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDownloadNovel(novel)}
                  className="flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto cosmic-scroll">
              {chapters.map((ch) => {
                const active = ch.id === activeChapter?.id;
                const marked = bookmarkedIds.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSelectChapter(ch.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-l from-amber-500/25 to-cyan-500/15 border-amber-400/70 text-white'
                        : 'bg-slate-900/50 border-white/10 hover:border-cyan-400/35 text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs sm:text-sm truncate">
                        {ch.title}
                      </p>
                      <p className="text-[11px] opacity-70">
                        وقت القراءة: {ch.readMinutes} دقائق
                      </p>
                    </div>
                    {marked && (
                      <Bookmark className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Immersive Reader Area / Publish Composer */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {showPublishComposer && onPublishNovel ? (
          <form
            onSubmit={(e) => void handlePublishSubmit(e)}
            className="rounded-2xl bg-slate-950/85 border-2 border-amber-400/50 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display font-black text-lg text-amber-200">
                  نشر رواية جديدة لجميع أعضاء المنصة
                </h3>
                <p className="text-xs text-sky-200/80">
                  تظهر فوراً في قائمة الروايات المنشورة للجميع وفي البحث العام (ولا تضاف لمكتبتك إلا عند حفظها)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                placeholder="عنوان الرواية..."
                className="bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-300"
              />
              <input
                type="text"
                value={pubGenre}
                onChange={(e) => setPubGenre(e.target.value)}
                placeholder="التصنيف الأدبي..."
                className="bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-300"
              />
              <select
                value={pubCoverTheme}
                onChange={(e) => setPubCoverTheme(e.target.value as CoverTheme)}
                className="bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-300"
              >
                <option value="phoenix">غلاف العنقاء الناري</option>
                <option value="cosmos">غلاف أسرار الكون</option>
                <option value="hope">غلاف رحلة الأمل</option>
                <option value="portal">غلاف البوابة الزرقاء</option>
              </select>
            </div>

            <input
              type="text"
              value={pubTagline}
              onChange={(e) => setPubTagline(e.target.value)}
              placeholder="اقتباس أو نبذة قصيرة جذابة عن الرواية..."
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-300"
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-xs text-cyan-200">
                  فصول الرواية ({pubChapters.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPubChapters((prev) => [
                      ...prev,
                      { title: `الفصل ${prev.length + 1}`, content: '' },
                    ])
                  }
                  className="flex items-center gap-1 px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة فصل آخر</span>
                </button>
              </div>

              {pubChapters.map((ch, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={ch.title}
                      onChange={(e) =>
                        setPubChapters((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item
                          )
                        )
                      }
                      placeholder={`عنوان الفصل ${idx + 1}`}
                      className="flex-1 bg-slate-950 border border-white/15 rounded-lg px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-cyan-400"
                    />
                    {pubChapters.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPubChapters((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-200 text-xs cursor-pointer"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={ch.content}
                    onChange={(e) =>
                      setPubChapters((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, content: e.target.value } : item
                        )
                      )
                    }
                    placeholder="اكتب أحداث هذا الفصل بالتفصيل..."
                    className="w-full bg-slate-950 border border-white/15 rounded-lg p-3 text-sm text-white outline-none focus:border-cyan-400 resize-y"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPublishComposer(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={publishing}
                className="btn-3d-gold px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-display font-black text-sm cursor-pointer disabled:opacity-55"
              >
                {publishing ? 'جاري النشر...' : 'نشر الرواية للجميع'}
              </button>
            </div>
          </form>
        ) : (
          novel ? (
            <>
              {/* Reader Controls Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950/75 border border-cyan-400/25 px-4 py-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-display font-bold text-sm text-amber-300">
                    {novel.title}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-xs text-sky-200">{novel.author}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onToggleFavoriteNovel && (
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteNovel(novel)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                        isNovelFavorited(novel)
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-slate-900 border-amber-400/45 text-amber-200 hover:bg-amber-500/20'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          isNovelFavorited(novel) ? 'fill-amber-300' : ''
                        }`}
                      />
                      <span>
                        {isNovelFavorited(novel) ? 'في المفضلة' : 'حفظ في المفضلة'}
                      </span>
                    </button>
                  )}

                  {onSaveToLibrary && novel.isPublished && (
                    <button
                      type="button"
                      onClick={() =>
                        isSavedInLibrary
                          ? onRemoveFromLibrary?.(novel.id)
                          : onSaveToLibrary(novel)
                      }
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                        isSavedInLibrary
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100 hover:bg-cyan-500/35'
                      }`}
                    >
                      {isSavedInLibrary ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          <span>محفوظة بمكتبتك</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          <span>حفظ في مكتبتي</span>
                        </>
                      )}
                    </button>
                  )}

                  {/* Font Size Controls */}
                  <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 rounded-lg px-2 py-1">
                    <Type className="w-3.5 h-3.5 text-cyan-300" />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateReaderSettings({
                          readerFontSize: Math.max(14, settings.readerFontSize - 2),
                        })
                      }
                      className="px-1.5 text-xs hover:text-cyan-300 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-xs tabular-nums px-1">
                      {settings.readerFontSize}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateReaderSettings({
                          readerFontSize: Math.min(32, settings.readerFontSize + 2),
                        })
                      }
                      className="px-1.5 text-xs hover:text-cyan-300 cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  {/* Font Family Selector */}
                  <select
                    value={settings.readerFontFamily}
                    onChange={(e) =>
                      onUpdateReaderSettings({
                        readerFontFamily: e.target.value as ReaderFontFamilyId,
                      })
                    }
                    aria-label="نوع خط القراءة"
                    className="bg-slate-900/90 border border-white/10 rounded-lg px-2 py-1 text-xs text-white outline-none"
                  >
                    <option value="cairo">Cairo</option>
                    <option value="amiri">أميري</option>
                    <option value="tajawal">Tajawal</option>
                  </select>

                  {/* Theme Switcher */}
                  <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 rounded-lg p-1 text-xs">
                    {(
                      [
                        ['cosmic', 'كوني'],
                        ['obsidian', 'ليلي'],
                        ['parchment', 'ورقي'],
                        ['emerald', 'زمردي'],
                      ] as [ReaderThemeId, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onUpdateReaderSettings({ readerTheme: key })}
                        className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                          settings.readerTheme === key
                            ? 'bg-cyan-500/30 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Bookmark */}
                  {activeChapter && (
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(activeChapter.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isBookmarked
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-900/80 border-white/15 text-slate-300 hover:border-amber-400/50'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400' : ''}`}
                      />
                      <span>{isBookmarked ? 'محفوظ' : 'علامة'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* PDF Interactive Reader OR Chapter Reading Paper */}
              {novel.isPdf ? (
                <div className="flex-1 rounded-2xl border border-cyan-400/35 bg-slate-950/90 overflow-hidden flex flex-col min-h-[540px] h-[72lvh]">
                  {pdfUrl ? (
                    <PdfDocumentCanvas
                      title={novel.title}
                      author={novel.author}
                      libraryName="مكتبتي الخاصة"
                      blobUrl={pdfUrl}
                      compactToolbar
                    />
                  ) : (
                    <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center text-center p-6 space-y-3">
                      <FileText className="w-10 h-10 text-cyan-300 opacity-80" />
                      <p className="font-display font-bold text-sm text-white">
                        ملف PDF محفوظ محلياً على هذا الجهاز
                      </p>
                      <p className="text-xs text-slate-300 max-w-md">
                        إذا لم يظهر المحتوى تلقائياً، أعد اختيار الملف من تخزين الهاتف عبر زر «رفع ملف PDF» في المكتبة.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                activeChapter && (
                  <div
                    ref={readerPaperRef}
                    className={`rounded-2xl border p-6 sm:p-8 shadow-inner transition-colors ${readerSurface} ${
                      settings.readerNightModeFilter ? 'sepia-[0.28] contrast-[0.96]' : ''
                    }`}
                  >
                    <div className="max-w-3xl mx-auto space-y-6">
                      <div className="border-b border-current/15 pb-4">
                        <p className="text-xs opacity-70 mb-1">{novel.gradeLabel}</p>
                        <h3 className="font-display font-extrabold text-2xl sm:text-3xl">
                          {activeChapter.title}
                        </h3>
                      </div>

                      <ReaderAudioAndHighlights
                        novelId={novel.id}
                        novelTitle={novel.title}
                        chaptersCount={chapters.length}
                        chapterId={activeChapter.id}
                        chapterTitle={activeChapter.title}
                        paragraphs={activeChapter.content}
                        onActiveParagraphChange={setSpokenParaIdx}
                      />

                      <div
                        className="space-y-5"
                        style={{
                          fontSize: `${settings.readerFontSize}px`,
                          lineHeight: settings.readerLineHeight,
                          fontFamily: readerFontCss,
                        }}
                      >
                        {activeChapter.content.map((para, idx) => (
                          <p
                            key={idx}
                            className={`transition-all rounded-xl ${
                              spokenParaIdx === idx
                                ? 'px-3 py-2 bg-cyan-400/20 ring-1 ring-cyan-300/60'
                                : settings.readerFocusGuide
                                ? 'px-3 py-1.5 hover:bg-amber-400/15 hover:ring-1 hover:ring-amber-300/35'
                                : ''
                            }`}
                          >
                            {para}
                          </p>
                        ))}
                      </div>

                      {/* Next / Prev Chapter Controls */}
                      <div className="flex items-center justify-between pt-6 border-t border-current/15">
                        <button
                          type="button"
                          disabled={chapterIndex <= 0}
                          onClick={() =>
                            chapterIndex > 0 &&
                            onSelectChapter(chapters[chapterIndex - 1].id)
                          }
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-sm font-semibold disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                          <span>الفصل السابق</span>
                        </button>

                        <span className="text-xs opacity-75 tabular-nums">
                          {chapterIndex + 1} / {chapters.length}
                        </span>

                        <button
                          type="button"
                          disabled={chapterIndex >= chapters.length - 1}
                          onClick={() =>
                            chapterIndex < chapters.length - 1 &&
                            onSelectChapter(chapters[chapterIndex + 1].id)
                          }
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/25 border border-amber-400/50 text-sm font-semibold disabled:opacity-35 cursor-pointer"
                        >
                          <span>الفصل التالي</span>
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Reader Comments Section for Published Novels */}
              {novel.isPublished && onAddNovelComment && (
                <div className="rounded-2xl bg-slate-950/80 border border-purple-400/35 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2 text-purple-200">
                      <MessageSquare className="w-4 h-4" />
                      <h4 className="font-display font-bold text-sm">
                        آراء وتعليقات القراء ({novelComments.length})
                      </h4>
                    </div>
                    <span className="text-[11px] text-sky-300/80">
                      شارك انطباعك حول «{novel.title}»
                    </span>
                  </div>

                  <form onSubmit={(e) => void handleCommentSubmit(e)} className="flex gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="اكتب تعليقك أو رأيك حول الرواية..."
                      className="flex-1 bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim()}
                      className="btn-3d-cyan px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>إرسال</span>
                    </button>
                  </form>

                  {novelComments.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-3">
                      كن أول من يترك تعليقاً أو رأياً على هذه الرواية!
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-64 overflow-y-auto cosmic-scroll">
                      {novelComments.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-start gap-2.5"
                        >
                          <UserAvatar size="sm" photoUrl={c.authorPhoto} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-xs text-white">
                                {c.authorName}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(c.createdAtMs).toLocaleDateString('en-GB')}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                              {c.text}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl bg-slate-950/75 border border-cyan-400/30 p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4 min-h-[300px]">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 via-cyan-500/20 to-indigo-500/25 border border-cyan-300/45 flex items-center justify-center">
                <BookOpen className="w-8 h-8 text-amber-300" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="font-display font-black text-lg text-white">
                  اختر كتاباً من المكتبات المتصلة أو انشر رواية جديدة
                </h3>
                <p className="text-xs sm:text-sm text-sky-200/80 leading-relaxed">
                  لا توجد روايات منشورة أو محفوظة في هذا القسم بعد. يمكنك فتح المكتبات الرقمية الحقيقية للقراءة الفورية أو رفع ملف PDF من جهازك.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {onOpenConnectedLibraries && (
                  <button
                    type="button"
                    onClick={onOpenConnectedLibraries}
                    className="btn-3d-cyan flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-cyan-300 to-emerald-400 text-slate-950 font-display font-black text-xs sm:text-sm cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                    <span>الدخول للمكتبات المتصلة</span>
                  </button>
                )}
                {onPublishNovel && (
                  <button
                    type="button"
                    onClick={() => setShowPublishComposer(true)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/60 hover:bg-amber-500/35 text-amber-100 font-display font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>نشر رواية للجميع</span>
                  </button>
                )}
                {onOpenPdfPicker && (
                  <button
                    type="button"
                    onClick={onOpenPdfPicker}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 border border-cyan-400/50 hover:bg-cyan-500/20 text-cyan-100 font-display font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>رفع ملف PDF</span>
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
