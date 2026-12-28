import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FilePlus2,
  Link2,
  LayoutGrid,
  List,
  Layers,
  Maximize2,
  Library,
  Loader2,
  Globe,
  Plus,
  Minus,
  Check,
  Search,
  Sparkles,
  Star,
  Target,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type { CoverTheme, Novel } from '../../types';
import { BookCoverArt, OpenGlowingBook } from '../Artwork';
import {
  ConnectedLibrariesSection,
  type ExternalBookSummary,
} from './ConnectedLibrariesSection';
import { DownloadsHistoryModal, DownloadsMiniButton } from './DownloadsHistoryModal';
import { PdfCanvasReaderModal } from './PdfCanvasReaderModal';
import { recordDownloadedItem } from '../../utils/downloadsTracker';
import {
  loadCachedLibraryBooks,
  saveCachedLibraryBooks,
} from '../../utils/librariesCatalogCache';
import {
  ALL_ORIGINAL_NOVELS,
  ORIGINAL_NOVEL_IDS,
  mergeNovelsCatalog,
} from '../../data/originalNovels';
import { searchLibrariesCorsFallback } from '../../utils/localToolsFallback';
import { getMassiveCatalogSlice } from '../../data/massiveLibraryCatalog';
import { createDoubleActionProps } from '../../utils/doubleTap';
import {
  askLibraryAiCurator,
  loadLibraryProLocal,
  saveLibraryProCloud,
  syncLibraryProFromCloud,
  type BookShelfStatus,
  type LibraryProState,
} from '../../utils/libraryProStore';

import imgKotobati from '../../assets/images/lib_kotobati_1797343046538.jpg';
import imgNoorBook from '../../assets/images/lib_noorbook_1797343047420.jpg';
import imgFoulaBook from '../../assets/images/lib_foulabook_1797343046030.jpg';
import imgHindawi from '../../assets/images/lib_hindawi_1797343046004.jpg';

type LibraryCollectionFilter =
  | 'all'
  | 'originals'
  | 'mine'
  | 'reading'
  | 'want_to_read'
  | 'completed'
  | 'favorites';

type LibrarySortMode = 'default' | 'alpha' | 'chapters' | 'rating';
type LibraryViewMode = 'grid' | 'shelf' | 'list';

interface LibraryPanelProps {
  novels: Novel[];
  publishedNovels?: Novel[];
  favoriteNovelIds?: string[];
  activeNovelId: string;
  currentUserName?: string;
  currentUserEmail?: string;
  currentUid?: string;
  onSelectNovel: (novelId: string) => void;
  onOpenReader: (novelId: string) => void;
  onDownloadNovel: (novel: Novel) => void;
  onSaveToLibrary?: (novel: Novel) => void;
  onImportBookFile: (file: File) => void;
  onPublishPdfToFeed?: (file: File, caption: string) => void;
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
  onToast?: (msg: string) => void;
  onExpand: () => void;
  expanded?: boolean;
  initialExpandedTab?: 'my-library' | 'connected';
  onEnterConnectedLibraries?: () => void;
}

const SHELF_LABELS: Record<Exclude<BookShelfStatus, 'none'>, string> = {
  reading: 'أقرؤه الآن',
  want_to_read: 'أرغب بقراءته',
  completed: 'أتممت قراءته',
};

const SHELF_BADGE_CLASSES: Record<Exclude<BookShelfStatus, 'none'>, string> = {
  reading: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200',
  want_to_read: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
  completed: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
};

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  novels,
  publishedNovels = [],
  favoriteNovelIds = [],
  activeNovelId,
  currentUserName,
  currentUserEmail,
  currentUid = '',
  onSelectNovel,
  onOpenReader,
  onDownloadNovel,
  onSaveToLibrary,
  onImportBookFile,
  onPublishPdfToFeed,
  onOpenPdfPicker,
  onBrowsePublished,
  onRemoveFromLibrary,
  onToggleFavoriteNovel,
  onCreateNovel,
  onToast,
  onExpand,
  expanded = false,
  initialExpandedTab = 'my-library',
  onEnterConnectedLibraries,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addFormRef = useRef<HTMLFormElement | null>(null);
  const [carouselOffset, setCarouselOffset] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedNovelId, setCopiedNovelId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedTab, setExpandedTab] = useState<'my-library' | 'connected'>(
    initialExpandedTab
  );
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [collectionFilter, setCollectionFilter] =
    useState<LibraryCollectionFilter>('all');
  const [sortMode, setSortMode] = useState<LibrarySortMode>('default');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('grid');
  const [pulledLibraryBooks, setPulledLibraryBooks] = useState<ExternalBookSummary[]>([]);
  const [pulledPageNum, setPulledPageNum] = useState(0);
  const [pullingBatch, setPullingBatch] = useState(false);
  const [pulledReaderBook, setPulledReaderBook] = useState<ExternalBookSummary | null>(
    null
  );

  // Library Pro Workspace (Shelves, Notes, Ratings, Reading Goal)
  const [proState, setProState] = useState<LibraryProState>(() => loadLibraryProLocal());
  const [previewBook, setPreviewBook] = useState<Novel | null>(null);
  const [aiSummaryText, setAiSummaryText] = useState<string>('');
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);

  // AI Mood Recommender
  const [aiMoodOpen, setAiMoodOpen] = useState(false);
  const [aiMoodPrompt, setAiMoodPrompt] = useState('');
  const [aiMoodLoading, setAiMoodLoading] = useState(false);
  const [aiMoodReply, setAiMoodReply] = useState('');

  React.useEffect(() => {
    let active = true;
    loadCachedLibraryBooks<ExternalBookSummary>('assem_my_library_pulled').then(
      (cached) => {
        if (!active || !cached?.books?.length) return;
        setPulledLibraryBooks(cached.books);
        setPulledPageNum(cached.lastPage || 1);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!currentUid) return;
    let active = true;
    syncLibraryProFromCloud(currentUid).then((cloud) => {
      if (active && cloud) {
        setProState(cloud);
      }
    });
    return () => {
      active = false;
    };
  }, [currentUid]);

  // Zero-delay instant tab sync
  React.useEffect(() => {
    setExpandedTab(initialExpandedTab);
  }, [expanded, initialExpandedTab]);

  const handleEnterConnectedLibraries = () => {
    setExpandedTab('connected');
  };

  const commitProState = (updater: (prev: LibraryProState) => LibraryProState) => {
    setProState((prev) => {
      const next = updater(prev);
      void saveLibraryProCloud(currentUid, next);
      return next;
    });
  };

  const setBookShelf = (book: Novel, shelf: BookShelfStatus) => {
    commitProState((prev) => {
      const existing = prev.bookMeta[book.id];
      return {
        ...prev,
        bookMeta: {
          ...prev.bookMeta,
          [book.id]: {
            bookId: book.id,
            title: book.title,
            author: book.author,
            source: ORIGINAL_NOVEL_IDS.has(book.id) ? 'original' : 'local',
            shelf,
            rating: existing?.rating ?? 0,
            note: existing?.note ?? '',
            progressPercent:
              shelf === 'completed'
                ? 100
                : shelf === 'reading'
                ? Math.max(15, existing?.progressPercent ?? 25)
                : existing?.progressPercent ?? 0,
            updatedAtMs: Date.now(),
          },
        },
      };
    });
    if (shelf === 'none') {
      onToast?.(`تمت إزالة حالة القراءة لـ «${book.title}»`);
    } else {
      onToast?.(`تم نقل «${book.title}» إلى رف: ${SHELF_LABELS[shelf]}`);
    }
  };

  const setBookRating = (book: Novel, rating: number) => {
    commitProState((prev) => {
      const existing = prev.bookMeta[book.id];
      return {
        ...prev,
        bookMeta: {
          ...prev.bookMeta,
          [book.id]: {
            bookId: book.id,
            title: book.title,
            author: book.author,
            source: ORIGINAL_NOVEL_IDS.has(book.id) ? 'original' : 'local',
            shelf: existing?.shelf ?? 'none',
            rating,
            note: existing?.note ?? '',
            progressPercent: existing?.progressPercent ?? 0,
            updatedAtMs: Date.now(),
          },
        },
      };
    });
  };

  const setBookNote = (book: Novel, note: string) => {
    commitProState((prev) => {
      const existing = prev.bookMeta[book.id];
      return {
        ...prev,
        bookMeta: {
          ...prev.bookMeta,
          [book.id]: {
            bookId: book.id,
            title: book.title,
            author: book.author,
            source: ORIGINAL_NOVEL_IDS.has(book.id) ? 'original' : 'local',
            shelf: existing?.shelf ?? 'none',
            rating: existing?.rating ?? 0,
            note: note.slice(0, 800),
            progressPercent: existing?.progressPercent ?? 0,
            updatedAtMs: Date.now(),
          },
        },
      };
    });
  };

  const [newTitle, setNewTitle] = useState('');
  const [newGrade, setNewGrade] = useState('إصدار خاص • أدب عربي');
  const [newTagline, setNewTagline] = useState('');
  const [newChapterTitle, setNewChapterTitle] = useState('الفصل الأول: البداية');
  const [newChapterBody, setNewChapterBody] = useState('');
  const [newTheme, setNewTheme] = useState<CoverTheme>('phoenix');

  const personalIds = useMemo(() => {
    const s = new Set<string>();
    novels.forEach((n) => {
      s.add(n.id);
      if (n.sourceNovelId) s.add(n.sourceNovelId);
    });
    return s;
  }, [novels]);

  const allLibraryNovels = useMemo(
    () => mergeNovelsCatalog(novels, publishedNovels, ALL_ORIGINAL_NOVELS),
    [novels, publishedNovels]
  );

  const originalLibraryNovels = useMemo(
    () =>
      allLibraryNovels.filter(
        (n) =>
          ORIGINAL_NOVEL_IDS.has(n.id) ||
          (n.sourceNovelId ? ORIGINAL_NOVEL_IDS.has(n.sourceNovelId) : false)
      ),
    [allLibraryNovels]
  );

  const isNovelFavorited = (book: Novel) =>
    favoriteNovelIds.includes(book.id) ||
    (book.sourceNovelId ? favoriteNovelIds.includes(book.sourceNovelId) : false);

  const shelfStats = useMemo(() => {
    let reading = 0;
    let wantToRead = 0;
    let completed = 0;
    Object.values(proState.bookMeta).forEach((m) => {
      if (m.shelf === 'reading') reading += 1;
      else if (m.shelf === 'want_to_read') wantToRead += 1;
      else if (m.shelf === 'completed') completed += 1;
    });
    return { reading, wantToRead, completed };
  }, [proState.bookMeta]);

  const filteredLibraryBooks = useMemo(() => {
    let base = allLibraryNovels;
    if (collectionFilter === 'originals') {
      base = originalLibraryNovels;
    } else if (collectionFilter === 'mine') {
      base = novels;
    } else if (collectionFilter === 'favorites') {
      base = allLibraryNovels.filter((b) => isNovelFavorited(b));
    } else if (
      collectionFilter === 'reading' ||
      collectionFilter === 'want_to_read' ||
      collectionFilter === 'completed'
    ) {
      base = allLibraryNovels.filter(
        (b) => proState.bookMeta[b.id]?.shelf === collectionFilter
      );
    }

    const q = librarySearch.trim().toLowerCase();
    const filtered = !q
      ? base
      : base.filter((b) => {
          const hay = `${b.title} ${b.author} ${b.gradeLabel} ${b.tagline}`.toLowerCase();
          return q
            .split(/\s+/)
            .filter(Boolean)
            .every((t) => hay.includes(t));
        });

    if (sortMode === 'alpha') {
      return [...filtered].sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    }
    if (sortMode === 'chapters') {
      return [...filtered].sort((a, b) => b.chapters.length - a.chapters.length);
    }
    if (sortMode === 'rating') {
      return [...filtered].sort(
        (a, b) => (proState.bookMeta[b.id]?.rating ?? 0) - (proState.bookMeta[a.id]?.rating ?? 0)
      );
    }
    return filtered;
  }, [
    allLibraryNovels,
    originalLibraryNovels,
    novels,
    collectionFilter,
    librarySearch,
    favoriteNovelIds,
    proState.bookMeta,
    sortMode,
  ]);

  const filteredPulledBooks = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return pulledLibraryBooks;
    const terms = q.split(/\s+/).filter(Boolean);
    return pulledLibraryBooks.filter((b) => {
      const hay = `${b.title} ${b.author} ${b.category} ${b.tagline}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [pulledLibraryBooks, librarySearch]);

  const handleOpenBookPreview = (book: Novel) => {
    setPreviewBook(book);
    setAiSummaryText('');
    onSelectNovel(book.id);
  };

  const handleGenerateAiBookSummary = async (book: Novel) => {
    if (aiSummaryLoading) return;
    setAiSummaryLoading(true);
    const sampleChapter = book.chapters[0]?.content?.slice(0, 500) || '';
    const reply = await askLibraryAiCurator(
      `قدّم ملخصاً أدبياً جذاباً (3 أسطر) بدون حرق النهاية، مع 3 كلمات تصف الأجواء العامة، للرواية التالية:\nالعنوان: ${book.title}\nالكاتب: ${book.author}\nالتصنيف: ${book.gradeLabel}\nالوصف: ${book.tagline}\nمقتطف: ${sampleChapter}`,
      'أنت ناقد وأمين مكتبة عربي محترف، تجيب باختصار وأناقة باللغة العربية.'
    );
    setAiSummaryText(reply);
    setAiSummaryLoading(false);
  };

  const handleAskAiMood = async (promptText?: string) => {
    const q = (promptText ?? aiMoodPrompt).trim();
    if (!q || aiMoodLoading) return;
    if (promptText) setAiMoodPrompt(promptText);
    setAiMoodLoading(true);
    const catalogSnippet = allLibraryNovels
      .slice(0, 28)
      .map((n) => `«${n.title}» (${n.gradeLabel})`)
      .join('، ');
    const reply = await askLibraryAiCurator(
      q,
      `أنت أمين مكتبة عربي ذكي. رشّح 3 روايات مناسبة لمزاج القارئ من هذه القائمة أولاً ثم أضف نصيحة قراءة سريعة:\n${catalogSnippet}`
    );
    setAiMoodReply(reply);
    setAiMoodLoading(false);
  };

  const handlePull100IntoMyLibrary = async () => {
    if (pullingBatch) return;
    setPullingBatch(true);
    const nextPage = pulledPageNum + 1;
    const rotatingLibs = ['kotobati', 'noorbook', 'archive_novels', 'foulabook'] as const;
    const targetLib = rotatingLibs[(nextPage - 1) % rotatingLibs.length];
    onToast?.('جاري البحث وسحب +100 رواية خيالية ومتنوعة إلى مكتبتك...');
    try {
      const batchPage = Math.max(1, Math.ceil(nextPage / rotatingLibs.length));
      const localBatch = getMassiveCatalogSlice({
        libraryId: targetLib,
        query: librarySearch.trim(),
        category: nextPage === 1 && !librarySearch.trim() ? 'فانتازيا' : '',
        page: batchPage,
        limit: 120,
      }).books;
      let liveIncoming: ExternalBookSummary[] = [];
      try {
        const resp = await fetch('/api/libraries/catalog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            libraryId: targetLib,
            query: librarySearch.trim(),
            category: nextPage === 1 && !librarySearch.trim() ? 'فانتازيا-وأساطير' : '',
            page: batchPage,
            limit: 125,
          }),
        });
        if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
          const data = (await resp.json()) as { books?: ExternalBookSummary[] };
          liveIncoming = Array.isArray(data.books) ? data.books : [];
        }
      } catch {
        try {
          liveIncoming = await searchLibrariesCorsFallback({
            libraryId: targetLib,
            query: librarySearch.trim() || 'رواية خيالية عربية',
            page: batchPage,
            limit: 30,
          });
        } catch {}
      }
      const incoming: ExternalBookSummary[] = [...liveIncoming, ...localBatch];

      const seenTitles = new Set(
        pulledLibraryBooks.map(
          (b) => `${b.title.trim().toLowerCase()}::${b.author.trim().toLowerCase()}`
        )
      );
      const seenUrls = new Set(
        pulledLibraryBooks.map((b) => b.pdfUrl.trim().toLowerCase())
      );
      const fresh = incoming.filter((b) => {
        const key = `${b.title.trim().toLowerCase()}::${b.author.trim().toLowerCase()}`;
        const url = b.pdfUrl.trim().toLowerCase();
        if (seenTitles.has(key) || seenUrls.has(url)) return false;
        seenTitles.add(key);
        seenUrls.add(url);
        return true;
      });

      const merged = [...pulledLibraryBooks, ...fresh];
      setPulledLibraryBooks(merged);
      setPulledPageNum(nextPage);
      void saveCachedLibraryBooks('assem_my_library_pulled', merged, nextPage);

      if (fresh.length > 0) {
        onToast?.(
          `تم سحب وإضافة ${fresh.length} رواية وكتاباً حقيقياً إلى مكتبتك (الإجمالي ${merged.length})`
        );
      } else {
        onToast?.('تم جلب جميع الروايات المتوفرة في هذه الدفعة');
      }
    } catch {
      onToast?.('تعذر إتمام السحب السريع الآن، حاول مرة أخرى');
    } finally {
      setPullingBatch(false);
    }
  };

  const handleDownloadPulledBook = (book: ExternalBookSummary) => {
    const proxyUrl = `/api/libraries/pdf?url=${encodeURIComponent(book.pdfUrl)}&title=${encodeURIComponent(book.title)}`;
    const link = document.createElement('a');
    link.href = proxyUrl;
    link.download = `${book.title}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    void recordDownloadedItem({
      title: book.title,
      author: book.author,
      libraryName: 'المكتبات المتصلة',
      fileName: `${book.title}.pdf`,
      fileType: 'pdf',
      pdfUrl: book.pdfUrl,
      sourcePageUrl: book.sourcePageUrl,
    });
    onToast?.(`بدأ تنزيل «${book.title}» بصيغة PDF`);
  };

  const selectedNovel =
    allLibraryNovels.find((n) => n.id === activeNovelId) ?? allLibraryNovels[0];

  const handleCopyLink = (novelToShare?: Novel) => {
    const target = novelToShare ?? selectedNovel;
    if (!target) return;
    const shareUrl = `${window.location.origin}/?novel=${encodeURIComponent(target.id)}`;
    navigator.clipboard?.writeText(shareUrl);
    if (novelToShare) {
      setCopiedNovelId(novelToShare.id);
      setTimeout(() => setCopiedNovelId(null), 1800);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
    onToast?.(`تم نسخ رابط «${target.title}»`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBookFile(file);
      e.target.value = '';
    }
  };

  const shelfCount = allLibraryNovels.length;
  const visibleShelfNovels =
    shelfCount > 0
      ? Array.from({ length: Math.min(3, shelfCount) }).map(
          (_, idx) => allLibraryNovels[(carouselOffset + idx) % shelfCount]
        )
      : [];

  if (!expanded) {
    const doubleProps = createDoubleActionProps(onExpand);

    return (
      <div
        {...doubleProps}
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
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-colors duration-150 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <div className="grid grid-cols-12 items-center gap-3 min-w-0">
          <div className="col-span-5 min-w-0 flex flex-col items-start text-right space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/30 via-purple-500/30 to-cyan-500/30 border border-amber-300/60 flex items-center justify-center shadow-[0_0_16px_rgba(251,191,36,0.38)] shrink-0">
                <Library className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-base text-amber-200 leading-tight truncate tabular-nums">
                  مكتبة الروايات ({allLibraryNovels.length})
                </h3>
                <p className="text-[11px] text-sky-200/85 truncate tabular-nums">
                  {shelfStats.reading > 0
                    ? `تقرأ الآن ${shelfStats.reading} · أتممت ${shelfStats.completed}`
                    : 'كل الروايات الأصلية والمكتبات المتصلة'}
                </p>
              </div>
            </div>

            {selectedNovel && (
              <p className="text-[11px] text-cyan-200/85 truncate max-w-full">
                المحددة حالياً:{' '}
                <span className="font-bold text-white">{selectedNovel.title}</span>
              </p>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="grid grid-cols-2 gap-1.5 w-full max-w-[290px]"
            >
              <button
                type="button"
                disabled={!selectedNovel}
                onClick={() => selectedNovel && onOpenReader(selectedNovel.id)}
                className="shimmer-sweep btn-3d-cyan flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-display font-bold text-xs cursor-pointer transition-transform duration-150 whitespace-nowrap disabled:opacity-50"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>قراءة</span>
              </button>

              <button
                type="button"
                disabled={!selectedNovel}
                onClick={() => selectedNovel && onDownloadNovel(selectedNovel)}
                className="shimmer-sweep btn-3d-gold flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-display font-bold text-xs cursor-pointer transition-transform duration-150 whitespace-nowrap disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenPdfPicker ? onOpenPdfPicker() : fileInputRef.current?.click()
                }
                className="btn-3d-cyan flex items-center justify-center gap-1 px-2 py-1.5 rounded-full bg-slate-900/95 hover:bg-cyan-500/20 border-2 border-cyan-400/75 text-cyan-100 font-display font-semibold text-[10.5px] cursor-pointer transition-colors duration-150 whitespace-nowrap"
              >
                <FilePlus2 className="w-3 h-3 text-cyan-300 shrink-0" />
                <span className="truncate">رفع مستندات</span>
              </button>

              <button
                type="button"
                disabled={!selectedNovel}
                onClick={() => handleCopyLink()}
                className="shimmer-sweep btn-3d-purple flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white font-display font-bold text-xs cursor-pointer transition-transform duration-150 whitespace-nowrap disabled:opacity-50"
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

          <div className="col-span-7 min-w-0 overflow-hidden relative flex items-center justify-center py-0.5">
            <button
              type="button"
              disabled={shelfCount === 0}
              onClick={(e) => {
                e.stopPropagation();
                if (shelfCount === 0) return;
                setCarouselOffset((prev) => (prev - 1 + shelfCount) % shelfCount);
              }}
              aria-label="الكتاب السابق"
              className="p-1.5 rounded-full hover:bg-cyan-500/20 text-amber-200/80 hover:text-amber-200 cursor-pointer z-20 shrink-0"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="relative flex flex-col items-center justify-end px-1 min-w-0">
              <div className="flex items-end justify-center gap-1.5 z-10 -mb-3">
                {visibleShelfNovels.length > 0
                  ? visibleShelfNovels.map((book, idx) => {
                      const isSelected = selectedNovel ? book.id === selectedNovel.id : false;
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
                          className={`relative w-[54px] aspect-[180/250] transition-transform duration-150 cursor-pointer ${tiltClass} ${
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
                    })
                  : [imgKotobati, imgNoorBook, imgFoulaBook, imgHindawi].map(
                      (src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEnterConnectedLibraries?.();
                          }}
                          aria-label="تصفح المكتبات المتصلة"
                          className={`relative w-[42px] sm:w-[46px] aspect-[180/250] rounded-md overflow-hidden border border-cyan-300/60 shadow-[0_6px_18px_rgba(0,0,0,0.6)] hover:-translate-y-1.5 transition-transform duration-150 cursor-pointer ${
                            idx === 0
                              ? 'rotate-[-6deg]'
                              : idx === 1
                              ? '-translate-y-1 rotate-[-2deg]'
                              : idx === 2
                              ? '-translate-y-1 rotate-[2deg]'
                              : 'rotate-[6deg]'
                          }`}
                        >
                          <img
                            src={src}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )
                    )}
              </div>

              <div className="w-full max-w-[190px] z-0">
                <OpenGlowingBook />
              </div>

              {onEnterConnectedLibraries && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEnterConnectedLibraries();
                  }}
                  className="-mt-4 z-20 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-cyan-300 to-emerald-400 hover:scale-105 text-slate-950 font-display font-black text-[11px] border-2 border-white shadow-[0_0_24px_rgba(34,211,238,0.8)] flex items-center gap-1.5 cursor-pointer transition-transform duration-150 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>الدخول للمكتبات المتصلة</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={shelfCount === 0}
              onClick={(e) => {
                e.stopPropagation();
                if (shelfCount === 0) return;
                setCarouselOffset((prev) => (prev + 1) % shelfCount);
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

  const goalPct = Math.min(
    100,
    Math.round((shelfStats.completed / Math.max(1, proState.monthlyGoalBooks)) * 100)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="*/*,.pdf,.doc,.docx,.epub,.txt,.rtf,.odt,.xlsx,.xls,.pptx,.ppt,.csv,.md,.json,image/*,video/*,audio/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Command Stage (Hero Enter-Libraries Button Centered, Controls Flanking) */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-950/95 via-indigo-950/75 to-slate-950/95 border border-cyan-400/35 p-3.5 sm:p-4 shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-3">
          <div className="lg:col-span-4 flex flex-wrap items-center justify-center lg:justify-start gap-2">
            <button
              type="button"
              onClick={() => setExpandedTab('my-library')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-extrabold cursor-pointer transition-colors duration-150 tabular-nums ${
                expandedTab === 'my-library'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md'
                  : 'bg-slate-900/90 border border-white/15 text-slate-200 hover:border-amber-300/50'
              }`}
            >
              <Library className="w-3.5 h-3.5" />
              <span>مكتبة الروايات ({allLibraryNovels.length})</span>
            </button>

            <DownloadsMiniButton onClick={() => setDownloadsOpen(true)} />
          </div>

          {/* CENTERED HERO BUTTON: Instant Entrance to Connected Libraries */}
          <div className="lg:col-span-4 flex justify-center">
            <button
              type="button"
              onClick={handleEnterConnectedLibraries}
              className={`group relative w-full sm:w-auto min-w-[260px] px-6 py-3 rounded-2xl border-2 transition-transform duration-150 cursor-pointer overflow-hidden ${
                expandedTab === 'connected'
                  ? 'bg-gradient-to-r from-amber-400 via-cyan-300 to-emerald-400 text-slate-950 border-white shadow-[0_0_32px_rgba(34,211,238,0.65)] scale-[1.02]'
                  : 'bg-gradient-to-br from-cyan-500/35 via-indigo-600/45 to-amber-500/35 hover:from-cyan-400/50 hover:to-amber-400/45 text-white border-amber-300/80 border-b-[4px] border-b-cyan-500 shadow-[0_12px_28px_rgba(6,182,212,0.4)] hover:-translate-y-0.5'
              }`}
            >
              <div className="relative z-10 flex items-center justify-center gap-3">
                <div className="flex -space-x-2 space-x-reverse shrink-0">
                  {[imgKotobati, imgNoorBook, imgFoulaBook, imgHindawi].map((src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt=""
                      className="w-7 h-7 rounded-full object-cover border-2 border-slate-950 shadow"
                    />
                  ))}
                </div>
                <div className="text-right">
                  <div className="font-display font-black text-sm sm:text-base flex items-center gap-1.5">
                    <Globe className="w-4 h-4 shrink-0" />
                    <span>الدخول للمكتبات المتصلة</span>
                  </div>
                  <p
                    className={`text-[10px] font-bold ${
                      expandedTab === 'connected' ? 'text-slate-900' : 'text-amber-200'
                    }`}
                  >
                    كتب PDF حقيقية مباشرة · كتوباتي · نور · فولة · هنداوي
                  </p>
                </div>
              </div>
            </button>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center justify-center lg:justify-end gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenPdfPicker ? onOpenPdfPicker() : fileInputRef.current?.click()
              }
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/55 hover:bg-rose-500/35 text-rose-100 text-xs font-bold cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-rose-300" />
              <span>رفع PDF</span>
            </button>

            {onBrowsePublished && (
              <button
                type="button"
                onClick={onBrowsePublished}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-500/20 border border-purple-400/55 hover:bg-purple-500/35 text-purple-100 text-xs font-bold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-purple-300" />
                <span>القارئ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setExpandedTab('my-library');
                setShowAddForm((v) => !v);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/55 hover:bg-amber-500/35 text-amber-100 text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddForm ? 'إغلاق' : 'رواية جديدة'}</span>
            </button>
          </div>
        </div>
      </div>

      {expandedTab === 'connected' ? (
        <ConnectedLibrariesSection
          currentUserName={currentUserName}
          currentUserEmail={currentUserEmail}
          currentUid={currentUid}
          originalNovels={allLibraryNovels}
          onOpenOriginalNovel={(novelId) => onOpenReader(novelId)}
          onDownloadOriginalNovel={onDownloadNovel}
          onSaveOriginalNovel={onSaveToLibrary}
          onImportBookFile={onImportBookFile}
          onPublishPdfToFeed={onPublishPdfToFeed}
          onToast={onToast}
        />
      ) : (
        <>
          {/* Reading Goal & Literary Workspace Dashboard Strip */}
          <div className="rounded-2xl bg-gradient-to-r from-slate-950/90 via-indigo-950/55 to-slate-950/90 border border-cyan-400/30 p-3.5 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
            <div className="lg:col-span-5 flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-xs font-bold text-cyan-100 tabular-nums">
                <Clock3 className="w-3.5 h-3.5 text-cyan-300" />
                <span>أقرؤها الآن: {shelfStats.reading}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-100 tabular-nums">
                <BookmarkPlus className="w-3.5 h-3.5 text-amber-300" />
                <span>لاحقاً: {shelfStats.wantToRead}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-100 tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>أتممتها: {shelfStats.completed}</span>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-sky-100 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-amber-300" />
                  <span>هدف القراءة الشهري</span>
                </span>
                <div className="flex items-center gap-2 tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      commitProState((p) => ({
                        ...p,
                        monthlyGoalBooks: Math.max(1, p.monthlyGoalBooks - 1),
                      }))
                    }
                    className="w-5 h-5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="تقليل الهدف"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-black text-amber-300">
                    {shelfStats.completed} / {proState.monthlyGoalBooks} كتب ({goalPct}%)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      commitProState((p) => ({
                        ...p,
                        monthlyGoalBooks: Math.min(50, p.monthlyGoalBooks + 1),
                      }))
                    }
                    className="w-5 h-5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="زيادة الهدف"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="h-2 rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 transition-[width] duration-200"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>

            <div className="lg:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={() => setAiMoodOpen((v) => !v)}
                className={`w-full lg:w-auto px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                  aiMoodOpen
                    ? 'bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white border-white/50'
                    : 'bg-purple-500/20 border-purple-400/50 hover:bg-purple-500/35 text-purple-100'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>اقترح لي رواية</span>
              </button>
            </div>
          </div>

          {/* AI Mood Book Recommender Drawer */}
          {aiMoodOpen && (
            <div className="rounded-2xl bg-slate-950/90 border border-purple-400/45 p-4 space-y-3 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display font-black text-sm text-purple-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>مرشد القراءة الذكي — اقترح لي حسب مزاجي</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setAiMoodOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'فانتازيا ملحمية وعوالم سحرية',
                  'رواية عربية قصيرة مشوّقة للسهرة',
                  'خيال علمي وتقنية المستقبل',
                  'قصة ملهمة ترفع المعنويات',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void handleAskAiMood(chip)}
                    className="px-3 py-1 rounded-xl bg-slate-900 border border-purple-400/35 hover:border-amber-300/60 text-xs text-purple-100 font-bold cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskAiMood();
                }}
                className="flex flex-wrap sm:flex-nowrap gap-2"
              >
                <input
                  type="text"
                  value={aiMoodPrompt}
                  onChange={(e) => setAiMoodPrompt(e.target.value)}
                  placeholder="صف مزاجك أو نوع الرواية التي تبحث عنها..."
                  className="flex-1 min-w-[200px] bg-slate-900 border border-purple-400/40 focus:border-amber-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none"
                />
                <button
                  type="submit"
                  disabled={aiMoodLoading}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-slate-950 font-display font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {aiMoodLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>رشّح الآن</span>
                </button>
              </form>
              {aiMoodReply && (
                <div className="rounded-xl bg-slate-900/90 border border-cyan-400/30 p-3 text-xs sm:text-sm text-slate-100 whitespace-pre-line leading-relaxed">
                  {aiMoodReply}
                </div>
              )}
            </div>
          )}

          {/* Personal & Original Library Sub-Header + Search + Filter Tabs + Sort/View */}
          <div className="rounded-2xl bg-slate-950/75 border border-cyan-400/30 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-extrabold text-lg text-amber-200 tabular-nums">
                  مكتبة عاصم زاهر الرقمية ({allLibraryNovels.length + pulledLibraryBooks.length} كتاباً ورواية)
                </h3>
                <p className="text-xs text-sky-200/80">
                  تتوفر هنا جميع الروايات الأصلية والخيالية والمنشورة مع رفوف القراءة الشخصية والتلخيص الذكي
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePull100IntoMyLibrary}
                  disabled={pullingBatch}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-xs font-black shadow-lg cursor-pointer disabled:opacity-60"
                >
                  {pullingBatch ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  <span>
                    {pullingBatch
                      ? 'جاري سحب +100 رواية...'
                      : 'سحب +100 رواية خيالية ومتنوعة'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-cyan-400/50 hover:bg-cyan-500/20 text-cyan-100 text-xs font-bold cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4 text-cyan-300" />
                  <span>استيراد ملف (.pdf / .docx / .epub / .txt)</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-cyan-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="ابحث داخل المكتبة بالعنوان أو اسم الكاتب أو التصنيف..."
                  className="w-full bg-slate-900/95 border border-cyan-400/35 focus:border-amber-300 rounded-xl pr-10 pl-8 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none"
                />
                {librarySearch && (
                  <button
                    type="button"
                    onClick={() => setLibrarySearch('')}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as LibrarySortMode)}
                  className="bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-bold outline-none cursor-pointer"
                  aria-label="ترتيب الكتب"
                >
                  <option value="default">الترتيب: الافتراضي</option>
                  <option value="alpha">الترتيب: أبجدياً</option>
                  <option value="chapters">الأكثر فصولاً</option>
                  <option value="rating">الأعلى تقييماً</option>
                </select>

                <div className="flex items-center gap-1 bg-slate-900 border border-white/15 rounded-xl p-1">
                  {(
                    [
                      ['grid', LayoutGrid, 'شبكة'],
                      ['shelf', Layers, 'رف 3D'],
                      ['list', List, 'قائمة'],
                    ] as const
                  ).map(([mode, Icon, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setViewMode(mode)}
                      title={label}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors duration-150 ${
                        viewMode === mode
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  ['all', `الكل (${allLibraryNovels.length})`],
                  ['originals', `الأصلية (${originalLibraryNovels.length})`],
                  ['mine', `مكتبتي (${novels.length})`],
                  ['reading', `أقرؤها الآن (${shelfStats.reading})`],
                  ['want_to_read', `أرغب بقراءتها (${shelfStats.wantToRead})`],
                  ['completed', `أتممتها (${shelfStats.completed})`],
                  [
                    'favorites',
                    `المفضلة (${allLibraryNovels.filter((b) => isNovelFavorited(b)).length})`,
                  ],
                ] as [LibraryCollectionFilter, string][]
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setCollectionFilter(tabKey)}
                  className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer transition-colors duration-150 tabular-nums ${
                    collectionFilter === tabKey
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900/90 border-white/15 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Create New Novel Form */}
          {showAddForm && (
            <form
              ref={addFormRef}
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

          {/* Full Books Grid / Shelf / List or Empty State */}
          {filteredLibraryBooks.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/70 border border-white/10 py-12 px-4 text-center space-y-3">
              <Library className="w-10 h-10 mx-auto text-cyan-300/60" />
              <p className="font-display font-bold text-sm text-white">
                لا توجد روايات أو كتب مطابقة لخيار العرض الحالي
              </p>
              <button
                type="button"
                onClick={() => {
                  setLibrarySearch('');
                  setCollectionFilter('all');
                }}
                className="px-4 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-bold cursor-pointer"
              >
                عرض جميع الروايات والكتب
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'list'
                  ? 'space-y-2.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
              }
            >
              {filteredLibraryBooks.map((book) => {
                const isSelected = selectedNovel ? book.id === selectedNovel.id : false;
                const isOriginal =
                  ORIGINAL_NOVEL_IDS.has(book.id) ||
                  (book.sourceNovelId ? ORIGINAL_NOVEL_IDS.has(book.sourceNovelId) : false);
                const isSavedInPersonal = personalIds.has(book.id);
                const fav = isNovelFavorited(book);
                const meta = proState.bookMeta[book.id];
                const shelfStatus = meta?.shelf ?? 'none';

                return (
                  <div
                    key={book.id}
                    onClick={() => onSelectNovel(book.id)}
                    className={`rounded-2xl bg-slate-950/80 border p-4 flex ${
                      viewMode === 'list'
                        ? 'flex-col sm:flex-row sm:items-center justify-between gap-4'
                        : 'flex-col justify-between gap-3.5'
                    } transition-all duration-150 cursor-pointer ${
                      viewMode === 'shelf'
                        ? 'border-b-4 border-b-amber-500/75 shadow-[0_12px_26px_rgba(0,0,0,0.65)] hover:-translate-y-1'
                        : ''
                    } ${
                      isSelected
                        ? 'border-amber-400/75 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                        : 'border-cyan-400/25 hover:border-cyan-400/60'
                    }`}
                  >
                    <div
                      className={
                        viewMode === 'list'
                          ? 'flex items-center gap-3.5 min-w-0 flex-1'
                          : 'space-y-2.5'
                      }
                    >
                      {viewMode !== 'list' && (
                        <div className="flex items-center justify-between gap-1.5 text-[10px] font-extrabold">
                          <span
                            className={`px-2 py-0.5 rounded-lg border ${
                              book.isPdf
                                ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                                : isOriginal
                                ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                                : 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200'
                            }`}
                          >
                            {book.isPdf
                              ? 'PDF محلي'
                              : isOriginal
                              ? 'رواية أصلية'
                              : 'إصدار خاص'}
                          </span>
                          <span className="text-slate-400 truncate tabular-nums">
                            {book.isPdf ? 'ملف كامل' : `${book.chapters.length} فصول`}
                          </span>
                        </div>
                      )}

                      <div
                        className={
                          viewMode === 'list'
                            ? 'w-14 shrink-0 aspect-[180/250]'
                            : 'w-28 mx-auto aspect-[180/250]'
                        }
                      >
                        <BookCoverArt
                          theme={book.coverTheme}
                          title={book.title}
                          className="w-full h-full"
                        />
                      </div>

                      <div
                        className={
                          viewMode === 'list' ? 'min-w-0 space-y-1' : 'text-center space-y-1'
                        }
                      >
                        <h4 className="font-display font-extrabold text-base text-white line-clamp-2">
                          {book.title}
                        </h4>
                        <p className="text-[11px] text-amber-200/90 font-semibold truncate">
                          {book.author}
                        </p>
                        <p className="text-[11px] text-sky-300/80 line-clamp-1">
                          {book.gradeLabel}
                        </p>
                        <p className="text-xs text-slate-300/80 line-clamp-2">
                          «{book.tagline}»
                        </p>

                        {(shelfStatus !== 'none' || (meta?.rating ?? 0) > 0) && (
                          <div
                            className={`flex flex-wrap items-center gap-1.5 pt-1 ${
                              viewMode === 'list' ? '' : 'justify-center'
                            }`}
                          >
                            {shelfStatus !== 'none' && (
                              <span
                                className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${SHELF_BADGE_CLASSES[shelfStatus]}`}
                              >
                                {SHELF_LABELS[shelfStatus]}
                              </span>
                            )}
                            {(meta?.rating ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-bold tabular-nums">
                                <Star className="w-2.5 h-2.5 fill-amber-300" />
                                {meta?.rating}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className={`flex flex-wrap items-center gap-1.5 ${
                        viewMode === 'list' ? 'shrink-0' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenReader(book.id);
                        }}
                        className="flex-1 min-w-[68px] py-1.5 px-2 rounded-xl bg-cyan-500/25 border border-cyan-400/50 hover:bg-cyan-500/40 text-cyan-100 text-xs font-bold cursor-pointer"
                      >
                        قراءة
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenBookPreview(book);
                        }}
                        title="معاينة، رف القراءة، وتلخيص ذكي"
                        className="py-1.5 px-2.5 rounded-xl bg-purple-500/20 border border-purple-400/45 hover:bg-purple-500/35 text-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>معاينة</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDownloadNovel(book);
                        }}
                        className="py-1.5 px-2.5 rounded-xl bg-amber-500/25 border border-amber-400/50 hover:bg-amber-500/40 text-amber-100 text-xs font-bold cursor-pointer"
                      >
                        تحميل
                      </button>

                      {onSaveToLibrary && !isSavedInPersonal && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSaveToLibrary(book);
                          }}
                          title="حفظ في مكتبتي الخاصة"
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/45 hover:bg-emerald-500/35 text-emerald-200 text-xs font-bold cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isSavedInPersonal && !onRemoveFromLibrary && (
                        <span
                          title="محفوظة في مكتبتي"
                          className="px-2 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs flex items-center"
                        >
                          <BookmarkCheck className="w-3.5 h-3.5" />
                        </span>
                      )}

                      {onToggleFavoriteNovel && (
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
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyLink(book);
                        }}
                        title="نسخ رابط الرواية"
                        className="px-2 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/45 hover:bg-indigo-500/35 text-indigo-200 text-xs cursor-pointer"
                      >
                        {copiedNovelId === book.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {onRemoveFromLibrary &&
                        isSavedInPersonal &&
                        (book.sourceNovelId || book.isCustom || book.isPdf) && (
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
          )}

          {/* Bottom Functional Add Books Action Bar */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(true);
                window.setTimeout(() => {
                  addFormRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  });
                }, 80);
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-display font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة كتاب أو رواية جديدة</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenPdfPicker ? onOpenPdfPicker() : fileInputRef.current?.click()
              }
              className="px-5 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 font-display font-bold text-xs flex items-center gap-2 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4 text-cyan-300" />
              <span>إضافة كتاب PDF أو نصي من الجهاز</span>
            </button>

            <button
              type="button"
              onClick={handlePull100IntoMyLibrary}
              disabled={pullingBatch}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-display font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer disabled:opacity-60 tabular-nums"
            >
              {pullingBatch ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              <span>
                {pullingBatch
                  ? 'جاري سحب الدفعة...'
                  : `سحب وإضافة +100 رواية خيالية ومتنوعة (${pulledLibraryBooks.length} مسحوبة)`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleEnterConnectedLibraries}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600/80 to-cyan-600/80 hover:from-indigo-500 hover:to-cyan-500 border border-cyan-300/50 text-white font-display font-bold text-xs flex items-center gap-2 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-amber-300" />
              <span>البحث وسحب كتب من المكتبات الحقيقية</span>
            </button>
          </div>

          {/* Pulled Real PDF Novels Shelf inside My Library */}
          {pulledLibraryBooks.length > 0 && (
            <div className="rounded-2xl bg-slate-950/80 border border-emerald-400/35 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display font-extrabold text-sm sm:text-base text-emerald-200 tabular-nums">
                    الروايات والكتب المسحوبة من المكتبات الحقيقية ({filteredPulledBooks.length} من{' '}
                    {pulledLibraryBooks.length})
                  </h4>
                  <p className="text-[11px] text-slate-300/80">
                    محفوظة في مكتبتك وتدعم القراءة المباشرة بصيغة PDF أو التنزيل على جهازك
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePull100IntoMyLibrary}
                  disabled={pullingBatch}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500/30 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {pullingBatch ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  <span>سحب +100 إضافية</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredPulledBooks.slice(0, 120).map((book) => (
                  <div
                    key={book.id}
                    className="rounded-2xl bg-slate-900/85 border border-cyan-400/25 hover:border-amber-400/60 p-3.5 flex flex-col justify-between gap-3 transition-colors duration-150"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200">
                          PDF حقيقي
                        </span>
                        <span className="text-sky-300/80 truncate">{book.category}</span>
                      </div>
                      <div className="w-24 mx-auto aspect-[180/250] rounded-lg overflow-hidden">
                        <BookCoverArt
                          theme={book.coverTheme}
                          title={book.title}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="text-center space-y-1">
                        <h5 className="font-display font-bold text-sm text-white line-clamp-2">
                          {book.title}
                        </h5>
                        <p className="text-[11px] text-amber-200/85 truncate">{book.author}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPulledReaderBook(book)}
                        className="flex-1 py-1.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 hover:bg-cyan-500/40 text-cyan-100 text-xs font-bold cursor-pointer"
                      >
                        قراءة PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPulledBook(book)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/45 hover:bg-amber-500/35 text-amber-100 text-xs font-bold cursor-pointer"
                        title="تنزيل PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {filteredPulledBooks.length > 120 && (
                <p className="text-center text-[11px] text-cyan-200/80 tabular-nums">
                  يتم عرض أول 120 كتاباً مسحوباً — استخدم شريط البحث أعلاه للوصول الفوري إلى أي من الـ{' '}
                  {filteredPulledBooks.length} كتاباً ورواية.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* Rich Book Quick Preview, Shelf Manager & AI Literary Summary Modal */}
      {previewBook && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[115] bg-slate-950/82 flex items-center justify-center p-3 sm:p-5"
          onClick={() => setPreviewBook(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto cosmic-scroll rounded-3xl cosmic-panel cosmic-panel-cyan p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-24 sm:w-28 shrink-0 aspect-[180/250] rounded-xl overflow-hidden shadow-lg">
                  <BookCoverArt
                    theme={previewBook.coverTheme}
                    title={previewBook.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h4 className="font-display font-black text-lg sm:text-xl text-white">
                    {previewBook.title}
                  </h4>
                  <p className="text-xs font-bold text-amber-300">
                    {previewBook.author} · {previewBook.gradeLabel}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {previewBook.tagline}
                  </p>

                  {/* Star Rating */}
                  <div className="flex items-center gap-1 pt-1">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (proState.bookMeta[previewBook.id]?.rating ?? 0) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setBookRating(previewBook, star)}
                          className="p-0.5 cursor-pointer"
                          aria-label={`تقييم ${star} نجوم`}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              active ? 'fill-amber-300 text-amber-300' : 'text-slate-500'
                            }`}
                          />
                        </button>
                      );
                    })}
                    <span className="text-[11px] text-slate-400 mr-1.5 tabular-nums">
                      ({proState.bookMeta[previewBook.id]?.rating || 0}/5)
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewBook(null)}
                className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-rose-600/80 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                aria-label="إغلاق المعاينة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reading Shelf Switcher */}
            <div className="space-y-2 rounded-2xl bg-slate-900/80 border border-white/10 p-3.5">
              <span className="text-xs font-bold text-cyan-200 block">
                حالة القراءة والرف الشخصي:
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['reading', 'أقرؤه الآن'],
                    ['want_to_read', 'أرغب بقراءته'],
                    ['completed', 'أتممت قراءته'],
                    ['none', 'بدون رف'],
                  ] as [BookShelfStatus, string][]
                ).map(([statusKey, label]) => {
                  const active =
                    (proState.bookMeta[previewBook.id]?.shelf ?? 'none') === statusKey;
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setBookShelf(previewBook, statusKey)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors duration-150 ${
                        active
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 border-white/15 text-slate-200 hover:border-cyan-400/50'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Summary Generator */}
            <div className="rounded-2xl bg-purple-950/35 border border-purple-400/40 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-purple-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>تلخيص وتحليل ذكي بدون حرق الأحداث</span>
                </span>
                <button
                  type="button"
                  disabled={aiSummaryLoading}
                  onClick={() => void handleGenerateAiBookSummary(previewBook)}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-slate-950 font-display font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {aiSummaryLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  <span>{aiSummaryText ? 'تحديث الملخص' : 'لخّص الرواية ذكياً'}</span>
                </button>
              </div>
              {aiSummaryText && (
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                  {aiSummaryText}
                </p>
              )}
            </div>

            {/* Quick Chapter List */}
            {previewBook.chapters.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-bold text-amber-200 tabular-nums">
                  فهرس الفصول ({previewBook.chapters.length}):
                </h5>
                <div className="max-h-40 overflow-y-auto cosmic-scroll space-y-1.5">
                  {previewBook.chapters.map((ch, idx) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setPreviewBook(null);
                        onOpenReader(previewBook.id);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/85 hover:bg-cyan-500/20 border border-white/10 text-right text-xs text-slate-100 cursor-pointer"
                    >
                      <span className="truncate font-semibold">
                        {idx + 1}. {ch.title}
                      </span>
                      <span className="text-[11px] text-cyan-300 shrink-0">قراءة ←</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Personal Quick Reader Note */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">
                ملاحظاتك الشخصية حول الكتاب (تُحفظ تلقائياً):
              </label>
              <textarea
                rows={2}
                value={proState.bookMeta[previewBook.id]?.note ?? ''}
                onChange={(e) => setBookNote(previewBook, e.target.value)}
                placeholder="دوّن اقتباساً أو انطباعك عن الرواية هنا..."
                className="w-full bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl p-2.5 text-xs text-white placeholder:text-slate-400 outline-none resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const id = previewBook.id;
                  setPreviewBook(null);
                  onOpenReader(id);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>بدء القراءة الآن</span>
              </button>
              <button
                type="button"
                onClick={() => onDownloadNovel(previewBook)}
                className="py-2.5 px-4 rounded-xl bg-amber-500/25 border border-amber-400/55 text-amber-100 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تحميل</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full PDF Canvas Reader Modal for pulled books */}
      <PdfCanvasReaderModal
        isOpen={Boolean(pulledReaderBook)}
        title={pulledReaderBook?.title || ''}
        author={pulledReaderBook?.author}
        libraryName="مكتبة عاصم الرقمية"
        pdfUrl={pulledReaderBook?.pdfUrl}
        sourcePageUrl={pulledReaderBook?.sourcePageUrl}
        onSavePdfToMyLibrary={onImportBookFile}
        onPublishPdfToFeed={onPublishPdfToFeed}
        onToast={onToast}
        onClose={() => setPulledReaderBook(null)}
      />

      {/* Persistent Downloads Quick Modal */}
      <DownloadsHistoryModal
        isOpen={downloadsOpen}
        onClose={() => setDownloadsOpen(false)}
        onPublishPdfToFeed={onPublishPdfToFeed}
        onImportBookFile={onImportBookFile}
        onToast={onToast}
      />
    </div>
  );
};
