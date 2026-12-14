import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Bookmark,
  Download,
  FilePlus2,
  Link2,
  Maximize2,
  Library,
  Plus,
  Check,
} from 'lucide-react';
import type { CoverTheme, Novel } from '../../types';
import { BookCoverArt, OpenGlowingBook } from '../Artwork';

interface LibraryPanelProps {
  novels: Novel[];
  favoriteNovelIds?: string[];
  activeNovelId: string;
  onSelectNovel: (novelId: string) => void;
  onOpenReader: (novelId: string) => void;
  onDownloadNovel: (novel: Novel) => void;
  onImportBookFile: (file: File) => void;
  onOpenPdfPicker?: () => void;
  onBrowsePublished?: () => void;
  onRemoveFromLibrary?: (novelId: string) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onCreateNovel: (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    chapterTitle: string;
    chapterBody: string;
    coverTheme: CoverTheme;
  }) => void;
  onExpand: () => void;
  expanded?: boolean;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  novels,
  favoriteNovelIds = [],
  activeNovelId,
  onSelectNovel,
  onOpenReader,
  onDownloadNovel,
  onImportBookFile,
  onOpenPdfPicker,
  onBrowsePublished,
  onRemoveFromLibrary,
  onToggleFavoriteNovel,
  onCreateNovel,
  onExpand,
  expanded = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [carouselOffset, setCarouselOffset] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newGrade, setNewGrade] = useState('إصدار خاص • أدب عربي');
  const [newTagline, setNewTagline] = useState('');
  const [newChapterTitle, setNewChapterTitle] = useState('الفصل الأول: البداية');
  const [newChapterBody, setNewChapterBody] = useState('');
  const [newTheme, setNewTheme] = useState<CoverTheme>('phoenix');

  const selectedNovel =
    novels.find((n) => n.id === activeNovelId) ?? novels[0];

  const handleCopyLink = () => {
    const shareUrl = `${window.location.origin}/?novel=${encodeURIComponent(
      selectedNovel.id
    )}`;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBookFile(file);
      e.target.value = '';
    }
  };

  const visibleShelfNovels = Array.from({ length: Math.min(3, novels.length) }).map(
    (_, idx) => novels[(carouselOffset + idx) % novels.length]
  );

  if (!expanded) {
    return (
      <div
        onDoubleClick={onExpand}
        className="card-3d-depth cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 relative overflow-hidden group cursor-pointer select-none h-full flex flex-col justify-center"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="*/*,.pdf,.doc,.docx,.epub,.txt,.rtf,.odt,.xlsx,.xls,.pptx,.ppt,.csv,.md,.json,image/*,video/*,audio/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="تكبير مكتبة الروايات"
          title="تكبير القائمة"
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <div className="grid grid-cols-12 items-center gap-3 min-w-0">
          {/* Right Side Info & 2x2 Action Buttons (Right in RTL) */}
          <div className="col-span-5 min-w-0 flex flex-col items-start text-right space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/30 via-purple-500/30 to-cyan-500/30 border border-amber-300/60 flex items-center justify-center shadow-[0_0_16px_rgba(251,191,36,0.38)] shrink-0">
                <Library className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-base text-amber-200 leading-tight truncate">
                  مكتبة الروايات
                </h3>
                <p className="text-[11px] text-sky-200/85 truncate">
                  مكتبة حقيقية بإسم عاصم زاهر
                </p>
              </div>
            </div>

            <p className="text-[11px] text-cyan-200/85 truncate max-w-full">
              المحددة حالياً: <span className="font-bold text-white">{selectedNovel.title}</span>
            </p>

            {/* 2x2 Action Grid Matching Exact Button Colors */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="grid grid-cols-2 gap-1.5 w-full max-w-[290px]"
            >
              <button
                type="button"
                onClick={() => onOpenReader(selectedNovel.id)}
                className="shimmer-sweep btn-3d-cyan flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-display font-bold text-xs cursor-pointer transition-transform whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>قراءة</span>
              </button>

              <button
                type="button"
                onClick={() => onDownloadNovel(selectedNovel)}
                className="shimmer-sweep btn-3d-gold flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-display font-bold text-xs cursor-pointer transition-transform whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenPdfPicker ? onOpenPdfPicker() : fileInputRef.current?.click()
                }
                className="btn-3d-cyan flex items-center justify-center gap-1 px-2 py-1.5 rounded-full bg-slate-900/95 hover:bg-cyan-500/20 border-2 border-cyan-400/75 text-cyan-100 font-display font-semibold text-[10.5px] cursor-pointer transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-3 h-3 text-cyan-300 shrink-0" />
                <span className="truncate">رفع مستندات</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="shimmer-sweep btn-3d-purple flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white font-display font-bold text-xs cursor-pointer transition-transform whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Left/Center 3D Open Glowing Book + 3 Standing Book Covers */}
          <div className="col-span-7 min-w-0 overflow-hidden relative flex items-center justify-center py-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCarouselOffset(
                  (prev) => (prev - 1 + novels.length) % novels.length
                );
              }}
              aria-label="الكتاب السابق"
              className="p-1.5 rounded-full hover:bg-cyan-500/20 text-amber-200/80 hover:text-amber-200 cursor-pointer z-20 shrink-0"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="relative flex flex-col items-center justify-end px-1 min-w-0">
              {/* 3 Standing Books Above the Open Illuminated Book */}
              <div className="flex items-end justify-center gap-1.5 z-10 -mb-3">
                {visibleShelfNovels.map((book, idx) => {
                  const isSelected = book.id === selectedNovel.id;
                  const tiltClass =
                    idx === 0
                      ? 'rotate-[-4deg]'
                      : idx === 2
                      ? 'rotate-[4deg]'
                      : '-translate-y-1 scale-105';
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNovel(book.id);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenReader(book.id);
                      }}
                      className={`relative w-[54px] aspect-[180/250] transition-all duration-300 cursor-pointer ${tiltClass} ${
                        isSelected
                          ? 'ring-2 ring-amber-300 scale-105 shadow-[0_0_24px_rgba(251,191,36,0.65)]'
                          : 'opacity-90 hover:opacity-100 hover:-translate-y-1.5'
                      }`}
                    >
                      <BookCoverArt
                        theme={book.coverTheme}
                        title={book.title}
                        className="w-full h-full"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Open Glowing Base Book */}
              <div className="w-full max-w-[190px] z-0">
                <OpenGlowingBook />
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCarouselOffset((prev) => (prev + 1) % novels.length);
              }}
              aria-label="الكتاب التالي"
              className="p-1.5 rounded-full hover:bg-cyan-500/20 text-amber-200/80 hover:text-amber-200 cursor-pointer z-20 shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // EXPANDED FULLSCREEN LIBRARY MANAGER
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newChapterBody.trim()) return;
    onCreateNovel({
      title: newTitle.trim(),
      gradeLabel: newGrade.trim() || 'إصدار خاص',
      tagline: newTagline.trim() || 'حكاية جديدة في مكتبة عاصم زاهر',
      chapterTitle: newChapterTitle.trim() || 'الفصل الأول',
      chapterBody: newChapterBody.trim(),
      coverTheme: newTheme,
    });
    setNewTitle('');
    setNewTagline('');
    setNewChapterBody('');
    setShowAddForm(false);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="*/*,.pdf,.doc,.docx,.epub,.txt,.rtf,.odt,.xlsx,.xls,.pptx,.ppt,.csv,.md,.json,image/*,video/*,audio/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Library Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950/70 border border-cyan-400/30 p-4">
        <div>
          <h3 className="font-display font-extrabold text-lg text-amber-200">
            مكتبة عاصم زاهر الرقمية
          </h3>
          <p className="text-xs text-sky-200/80">
            استعرض الروايات، اقرأ الفصول، أو استورد جميع أنواع المستندات والكتب (PDF, Word, EPUB, TXT) من جهازك
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onBrowsePublished && (
            <button
              type="button"
              onClick={onBrowsePublished}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/20 border border-purple-400/60 hover:bg-purple-500/35 text-purple-100 text-xs font-bold cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-purple-300" />
              <span>تصفح الروايات المنشورة للحفظ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onOpenPdfPicker ? onOpenPdfPicker() : fileInputRef.current?.click()
            }
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/20 border border-rose-400/60 hover:bg-rose-500/35 text-rose-100 text-xs font-bold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4 text-rose-300" />
            <span>رفع مستند أو كتاب من الجهاز</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-cyan-400/50 hover:bg-cyan-500/20 text-cyan-100 text-xs font-bold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4 text-cyan-300" />
            <span>استيراد ملف (.txt / .md)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة رواية جديدة'}</span>
          </button>
        </div>
      </div>

      {/* Create New Novel Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-2xl bg-slate-950/80 border border-amber-400/40 p-5 space-y-4"
        >
          <h4 className="font-display font-bold text-base text-amber-200">
            إضافة عمل أدبي جديد إلى المكتبة
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان الرواية..."
              className="bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={newGrade}
              onChange={(e) => setNewGrade(e.target.value)}
              placeholder="التصنيف / الصف..."
              className="bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <select
              value={newTheme}
              onChange={(e) => setNewTheme(e.target.value as CoverTheme)}
              className="bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            >
              <option value="phoenix">غلاف العنقاء الناري</option>
              <option value="cosmos">غلاف أسرار الكون</option>
              <option value="hope">غلاف رحلة الأمل</option>
              <option value="portal">غلاف البوابة الزرقاء</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTagline}
              onChange={(e) => setNewTagline(e.target.value)}
              placeholder="جملة تعريفية أو اقتباس..."
              className="bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              placeholder="عنوان الفصل الأول..."
              className="bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>
          <textarea
            rows={4}
            required
            value={newChapterBody}
            onChange={(e) => setNewChapterBody(e.target.value)}
            placeholder="اكتب نص الفصل الأول هنا..."
            className="w-full bg-slate-900/90 border border-white/15 rounded-xl p-3.5 text-sm text-white outline-none focus:border-cyan-400 resize-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              حفظ في المكتبة
            </button>
          </div>
        </form>
      )}

      {/* Full Books Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {novels.map((book) => {
          const isSelected = book.id === selectedNovel.id;
          return (
            <div
              key={book.id}
              onClick={() => onSelectNovel(book.id)}
              className={`rounded-2xl bg-slate-950/75 border p-4 flex flex-col justify-between gap-4 transition-all cursor-pointer ${
                isSelected
                  ? 'border-amber-400/75 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                  : 'border-cyan-400/25 hover:border-cyan-400/60'
              }`}
            >
              <div className="space-y-3">
                <div className="w-32 mx-auto aspect-[180/250]">
                  <BookCoverArt
                    theme={book.coverTheme}
                    title={book.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="text-center space-y-1">
                  <h4 className="font-display font-extrabold text-base text-white">
                    {book.title}
                  </h4>
                  <p className="text-xs text-sky-300/80">{book.gradeLabel}</p>
                  <p className="text-xs text-slate-300/80 line-clamp-2">
                    «{book.tagline}»
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenReader(book.id);
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 hover:bg-cyan-500/40 text-cyan-100 text-xs font-bold cursor-pointer"
                >
                  قراءة
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadNovel(book);
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-amber-500/25 border border-amber-400/50 hover:bg-amber-500/40 text-amber-100 text-xs font-bold cursor-pointer"
                >
                  تحميل
                </button>
                {onToggleFavoriteNovel && (() => {
                  const fav =
                    favoriteNovelIds.includes(book.id) ||
                    (book.sourceNovelId
                      ? favoriteNovelIds.includes(book.sourceNovelId)
                      : false);
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavoriteNovel(book);
                      }}
                      title={fav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        fav
                          ? 'bg-amber-500/30 border-amber-300 text-amber-100'
                          : 'bg-slate-900 border-amber-400/40 text-amber-200 hover:bg-amber-500/20'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${fav ? 'fill-amber-300' : ''}`}
                      />
                    </button>
                  );
                })()}
                {onRemoveFromLibrary && (book.sourceNovelId || book.isPublished) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFromLibrary(book.sourceNovelId ?? book.id);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 hover:bg-rose-500/35 text-rose-200 text-xs font-bold cursor-pointer"
                    title="إزالة من مكتبتي"
                  >
                    إزالة
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
