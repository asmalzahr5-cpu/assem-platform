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
} from 'lucide-react';
import type { AppSettings, Novel } from '../../types';
import { BookCoverArt } from '../Artwork';
import { loadLocalPdfUrl } from '../../utils/mediaStorage';

interface NovelsShowcasePanelProps {
  novels: Novel[];
  activeNovelId: string;
  activeChapterId: string;
  bookmarkedIds: string[];
  settings: AppSettings;
  onSelectNovel: (novelId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onToggleBookmark: (chapterId: string) => void;
  onDownloadNovel: (novel: Novel) => void;
  onUpdateReaderSettings: (patch: Partial<AppSettings>) => void;
  onExpand: () => void;
  expanded?: boolean;
}

export const NovelsShowcasePanel: React.FC<NovelsShowcasePanelProps> = ({
  novels,
  activeNovelId,
  activeChapterId,
  bookmarkedIds,
  settings,
  onSelectNovel,
  onSelectChapter,
  onToggleBookmark,
  onDownloadNovel,
  onUpdateReaderSettings,
  onExpand,
  expanded = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const activeIndex = Math.max(
    0,
    novels.findIndex((n) => n.id === activeNovelId)
  );
  const novel = novels[activeIndex] ?? novels[0];
  const chapters = novel.chapters;
  const activeChapter =
    chapters.find((c) => c.id === activeChapterId) ?? chapters[0];
  const chapterIndex = chapters.findIndex((c) => c.id === activeChapter?.id);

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

  if (!expanded) {
    return (
      <div
        onDoubleClick={onExpand}
        className="card-3d-depth cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 relative overflow-hidden group cursor-pointer select-none h-full flex flex-col justify-between"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة"
      >
        {/* Subtle Corner Expand Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="تكبير الروايات وفصولها"
          title="تكبير القائمة"
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Main Content Matching Screenshot */}
        <div className="flex flex-row-reverse items-center gap-3.5 sm:gap-4 flex-1">
          {/* Left 3D Tilted Book Cover (visually left in RTL flex-row-reverse) */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
            className="w-[108px] sm:w-[126px] md:w-[138px] aspect-[180/250] shrink-0 book-3d-hero"
          >
            <BookCoverArt
              theme={novel.coverTheme}
              title={novel.title}
              className="w-full h-full"
            />
          </div>

          {/* Right Literary Info */}
          <div className="flex-1 min-w-0 flex flex-col items-start text-right space-y-2 py-1">
            {/* Top Header Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/80 border border-amber-400/45 shadow-[0_0_12px_rgba(251,191,36,0.2)]">
              <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-display font-bold text-xs text-amber-100 whitespace-nowrap">
                الروايات وفصولها
              </span>
            </div>

            <div>
              <h3 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-tight drop-shadow-[0_2px_10px_rgba(56,189,248,0.45)]">
                {novel.title}
              </h3>
              <p className="text-xs sm:text-sm text-sky-200/85 mt-0.5 truncate">
                {novel.gradeLabel}
              </p>
            </div>

            <div className="w-full border-t border-cyan-400/20 pt-2 flex items-center gap-2 text-xs sm:text-sm text-amber-100/90">
              <Feather className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">{novel.tagline}</span>
            </div>

            {/* Action Buttons Row */}
            <div className="flex items-center gap-2 pt-1 relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onExpand();
                }}
                className="shimmer-sweep btn-3d-gold flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-display font-bold text-xs sm:text-sm transition-transform cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>قراءة الفصل</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDownloadNovel(novel);
                }}
                aria-label="تحميل الرواية"
                title="تحميل الرواية"
                className="btn-3d-cyan w-8 h-8 rounded-full bg-slate-900/90 hover:bg-cyan-500/25 border-2 border-cyan-400/60 text-cyan-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>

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
                    className="absolute left-0 bottom-10 z-30 w-40 rounded-xl bg-slate-950/95 border border-cyan-400/40 p-1.5 shadow-xl text-xs space-y-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onExpand();
                      }}
                      className="w-full text-right px-2.5 py-1.5 rounded-lg hover:bg-cyan-500/20 text-cyan-100 cursor-pointer"
                    >
                      فتح القارئ الكامل
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(window.location.href);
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
                  <Check className="w-3 h-3" /> تم النسخ
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Pagination Dots */}
        <div className="flex items-center justify-center gap-2 pt-2.5">
          {novels.map((item) => {
            const active = item.id === novel.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`اختيار ${item.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNovel(item.id);
                }}
                className={`rounded-full transition-all cursor-pointer ${
                  active
                    ? 'w-3 h-3 bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                    : 'w-2.5 h-2.5 bg-slate-400/40 hover:bg-cyan-300/70'
                }`}
              />
            );
          })}
        </div>
      </div>
    );
  }

  // EXPANDED FULLSCREEN CHAPTER READER
  const readerSurface =
    settings.readerTheme === 'parchment'
      ? 'bg-[#f8f1e3] text-slate-900 border-amber-500/40'
      : settings.readerTheme === 'obsidian'
      ? 'bg-slate-950/95 text-slate-100 border-slate-700'
      : 'bg-slate-900/70 text-slate-100 border-cyan-400/30';

  const isBookmarked = activeChapter && bookmarkedIds.includes(activeChapter.id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
      {/* Novels & Chapters Sidebar */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl bg-slate-950/65 border border-cyan-400/25 p-4">
          <h3 className="font-display font-bold text-sm text-cyan-200 mb-3">
            الروايات المتوفرة
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
            {novels.map((item) => {
              const selected = item.id === novel.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNovel(item.id)}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border text-right transition-all cursor-pointer ${
                    selected
                      ? 'bg-cyan-500/20 border-amber-400/70 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                      : 'bg-slate-900/60 border-white/10 hover:border-cyan-400/40'
                  }`}
                >
                  <div className="w-10 h-14 shrink-0">
                    <BookCoverArt
                      theme={item.coverTheme}
                      title={item.title}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-xs text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-sky-300/75 truncate">
                      {item.chapters.length} فصول
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-950/65 border border-purple-400/25 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-sm text-purple-200">
              فصول «{novel.title}»
            </h3>
            <button
              type="button"
              onClick={() => onDownloadNovel(novel)}
              className="flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل</span>
            </button>
          </div>
          <div className="space-y-2">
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
      </div>

      {/* Main Immersive Reader Area */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Reader Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950/75 border border-cyan-400/25 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-sm text-amber-300">
              {novel.title}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-xs text-sky-200">{novel.author}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Font Size Controls */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 rounded-lg px-2 py-1">
              <Type className="w-3.5 h-3.5 text-cyan-300" />
              <button
                type="button"
                onClick={() =>
                  onUpdateReaderSettings({
                    readerFontSize: Math.max(15, settings.readerFontSize - 2),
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
                    readerFontSize: Math.min(28, settings.readerFontSize + 2),
                  })
                }
                className="px-1.5 text-xs hover:text-cyan-300 cursor-pointer"
              >
                +
              </button>
            </div>

            {/* Theme Switcher */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-white/10 rounded-lg p-1 text-xs">
              {(
                [
                  ['cosmic', 'كوني'],
                  ['obsidian', 'ليلي'],
                  ['parchment', 'ورقي'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onUpdateReaderSettings({ readerTheme: key })}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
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
                <span>{isBookmarked ? 'محفوظ' : 'حفظ العلامة'}</span>
              </button>
            )}
          </div>
        </div>

        {/* PDF Interactive Reader OR Chapter Reading Paper */}
        {novel.isPdf ? (
          <div className="flex-1 rounded-2xl border border-cyan-400/35 bg-slate-950/85 p-3 sm:p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-200">
                <FileText className="w-4 h-4 text-rose-300" />
                <span>عارض ملف PDF: {novel.pdfFileName || novel.title}</span>
              </div>
              {pdfUrl && (
                <a
                  href={pdfUrl}
                  download={novel.pdfFileName || `${novel.title}.pdf`}
                  className="btn-3d-gold px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل / حفظ PDF</span>
                </a>
              )}
            </div>

            {pdfUrl ? (
              <iframe
                src={pdfUrl}
                title={novel.title}
                className="w-full h-[64vh] min-h-[420px] rounded-xl bg-white border border-white/15"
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
              className={`flex-1 rounded-2xl border p-6 sm:p-8 shadow-inner transition-colors ${readerSurface}`}
            >
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="border-b border-current/15 pb-4">
                  <p className="text-xs opacity-70 mb-1">{novel.gradeLabel}</p>
                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl">
                    {activeChapter.title}
                  </h3>
                </div>

                <div
                  className="space-y-5 leading-loose"
                  style={{ fontSize: `${settings.readerFontSize}px` }}
                >
                  {activeChapter.content.map((para, idx) => (
                    <p key={idx}>{para}</p>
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
      </div>
    </div>
  );
};
