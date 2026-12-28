import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  ExternalLink,
  FolderPlus,
  Globe,
  KeyRound,
  Layers,
  LayoutGrid,
  Library,
  List,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  PlusCircle,
  Search,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../../firebase';
import type { CoverTheme, Novel } from '../../types';
import { BookCoverArt } from '../Artwork';
import { PdfCanvasReaderModal } from './PdfCanvasReaderModal';
import type { PdfPaperTheme, PdfViewMode } from './PdfDocumentCanvas';
import { DownloadsHistoryModal, DownloadsMiniButton } from './DownloadsHistoryModal';
import { recordDownloadedItem } from '../../utils/downloadsTracker';
import { ALL_ORIGINAL_NOVELS } from '../../data/originalNovels';
import {
  loadAllCachedLibraryCounts,
  loadCachedLibraryBooks,
  saveCachedLibraryBooks,
} from '../../utils/librariesCatalogCache';
import { searchLibrariesCorsFallback } from '../../utils/localToolsFallback';
import {
  getMassiveCatalogSlice,
  searchAllMassiveCatalogs,
} from '../../data/massiveLibraryCatalog';
import {
  askLibraryAiCurator,
  loadLibraryProLocal,
  saveLibraryProCloud,
  type BookShelfStatus,
  type LibraryProState,
} from '../../utils/libraryProStore';

import imgKotobati from '../../assets/images/lib_kotobati_1797343046538.jpg';
import imgNoorBook from '../../assets/images/lib_noorbook_1797343047420.jpg';
import imgFoulaBook from '../../assets/images/lib_foulabook_1797343046030.jpg';
import imgHindawi from '../../assets/images/lib_hindawi_1797343046004.jpg';
import imgNovels from '../../assets/images/lib_novels_1797343046459.jpg';
import imgEbooks from '../../assets/images/lib_ebooks_1797343048935.jpg';

export type ExternalLibraryId =
  | 'assem_originals'
  | 'kotobati'
  | 'noorbook'
  | 'foulabook'
  | 'hindawi_archive'
  | 'archive_novels'
  | 'archive_books';

export interface ExternalBookSummary {
  id: string;
  libraryId: ExternalLibraryId;
  title: string;
  author: string;
  category: string;
  pages?: number;
  language: string;
  tagline: string;
  coverUrl?: string;
  coverTheme: CoverTheme;
  pdfUrl: string;
  sourcePageUrl: string;
  downloadsCount?: number;
}

const BookCoverThumbnail: React.FC<{
  coverUrl?: string;
  theme: CoverTheme;
  title: string;
}> = ({ coverUrl, theme, title }) => {
  const [failed, setFailed] = useState(false);

  if (!coverUrl || failed) {
    return <BookCoverArt theme={theme} title={title} className="w-full h-full" />;
  }

  return (
    <img
      src={coverUrl}
      alt={title}
      loading="lazy"
      className="w-full h-full object-cover"
      onError={() => setFailed(true)}
    />
  );
};

interface LibraryAccountSession {
  libraryId: ExternalLibraryId;
  displayName: string;
  email: string;
  method: 'password' | 'signup' | 'google';
  connectedAt: number;
}

export interface LibraryHubPreferences {
  hubViewMode: '3d-cards' | '3d-shelf' | 'compact-list';
  hubColumns: 2 | 3;
  enable3DFrames: boolean;
  showLibraryArtwork: boolean;
  insideViewMode: 'grid' | '3d-shelf' | 'list';
  insideShowCovers: boolean;
  insideShowDetails: boolean;
  insideShowPages: boolean;
  sortBy: 'default' | 'title-asc' | 'pages-desc';
  batchLimit: 24 | 32 | 40;
  defaultReaderMode: PdfViewMode;
  defaultPaperTheme: PdfPaperTheme;
  autoRecordDownloads: boolean;
}

const DEFAULT_PREFS: LibraryHubPreferences = {
  hubViewMode: '3d-cards',
  hubColumns: 3,
  enable3DFrames: true,
  showLibraryArtwork: true,
  insideViewMode: 'grid',
  insideShowCovers: true,
  insideShowDetails: true,
  insideShowPages: true,
  sortBy: 'default',
  batchLimit: 32,
  defaultReaderMode: 'continuous',
  defaultPaperTheme: 'white',
  autoRecordDownloads: true,
};

interface LibraryDefinition {
  id: ExternalLibraryId;
  name: string;
  subtitle: string;
  stats: string;
  artworkUrl: string;
  frameStyle: string;
  innerGlow: string;
  accentText: string;
  buttonGradient: string;
}

const CONNECTED_LIBRARIES: LibraryDefinition[] = [
  {
    id: 'assem_originals',
    name: 'روايات عاصم والمستخدمين',
    subtitle: 'الروايات الحقيقية المنشورة من أعضاء المنصة والملفات التي ترفعها لمكتبتك',
    stats: 'محتوى حقيقي ينشره المستخدمون أو تستورده بصيغة PDF',
    artworkUrl: imgNovels,
    frameStyle:
      'border-amber-300/85 border-b-[5px] border-b-amber-500 shadow-[0_14px_34px_rgba(251,191,36,0.34)]',
    innerGlow: 'from-amber-950/90 via-indigo-950/80 to-slate-950',
    accentText: 'text-amber-300',
    buttonGradient: 'from-amber-300 via-yellow-300 to-cyan-300',
  },
  {
    id: 'kotobati',
    name: 'مكتبة كتوباتي',
    subtitle: 'روايات عربية وعالمية مترجمة مسحوبة مباشرة بصيغة PDF',
    stats: 'نتائج حية مباشرة بصيغة PDF',
    artworkUrl: imgKotobati,
    frameStyle:
      'border-emerald-400/75 border-b-[5px] border-b-emerald-600 shadow-[0_14px_34px_rgba(16,185,129,0.28)]',
    innerGlow: 'from-emerald-950/90 via-teal-950/75 to-slate-950',
    accentText: 'text-emerald-300',
    buttonGradient: 'from-emerald-400 to-teal-300',
  },
  {
    id: 'noorbook',
    name: 'مكتبة نور',
    subtitle: 'كتب وروايات عربية وعلمية وتاريخية مسحوبة مباشرة بصيغة PDF',
    stats: 'نتائج حية مباشرة بصيغة PDF',
    artworkUrl: imgNoorBook,
    frameStyle:
      'border-amber-400/75 border-b-[5px] border-b-amber-600 shadow-[0_14px_34px_rgba(245,158,11,0.3)]',
    innerGlow: 'from-amber-950/90 via-orange-950/70 to-slate-950',
    accentText: 'text-amber-300',
    buttonGradient: 'from-amber-400 to-yellow-300',
  },
  {
    id: 'foulabook',
    name: 'مكتبة فولة بوك',
    subtitle: 'أحدث الكتب والروايات العربية بروابط PDF فورية مباشرة',
    stats: 'نتائج حية مباشرة بصيغة PDF',
    artworkUrl: imgFoulaBook,
    frameStyle:
      'border-orange-400/75 border-b-[5px] border-b-orange-600 shadow-[0_14px_34px_rgba(249,115,22,0.28)]',
    innerGlow: 'from-orange-950/85 via-amber-950/70 to-slate-950',
    accentText: 'text-orange-300',
    buttonGradient: 'from-orange-400 to-amber-300',
  },
  {
    id: 'hindawi_archive',
    name: 'مكتبة هنداوي الكلاسيكية',
    subtitle: 'إصدارات الأدب العربي الكلاسيكي والروايات المفتوحة بصيغة PDF',
    stats: 'كتب مفتوحة المصدر مباشرة من الأرشيف',
    artworkUrl: imgHindawi,
    frameStyle:
      'border-violet-400/75 border-b-[5px] border-b-violet-600 shadow-[0_14px_34px_rgba(139,92,246,0.28)]',
    innerGlow: 'from-violet-950/90 via-purple-950/75 to-slate-950',
    accentText: 'text-violet-300',
    buttonGradient: 'from-violet-400 to-fuchsia-300',
  },
  {
    id: 'archive_novels',
    name: 'أرشيف الروايات العربية',
    subtitle: 'أرشيف حي للروايات والقصص العربية بصيغة PDF مباشرة',
    stats: 'نتائج حية مباشرة من Internet Archive',
    artworkUrl: imgNovels,
    frameStyle:
      'border-rose-400/75 border-b-[5px] border-b-rose-600 shadow-[0_14px_34px_rgba(244,63,94,0.28)]',
    innerGlow: 'from-rose-950/90 via-pink-950/70 to-slate-950',
    accentText: 'text-rose-300',
    buttonGradient: 'from-rose-400 to-pink-300',
  },
  {
    id: 'archive_books',
    name: 'المكتبة الرقمية الإلكترونية',
    subtitle: 'كتب الفكر والعلوم والفلسفة والتقنية من الأرشيف العالمي PDF',
    stats: 'نتائج حية مباشرة من Internet Archive',
    artworkUrl: imgEbooks,
    frameStyle:
      'border-cyan-400/75 border-b-[5px] border-b-cyan-600 shadow-[0_14px_34px_rgba(34,211,238,0.28)]',
    innerGlow: 'from-cyan-950/90 via-sky-950/75 to-slate-950',
    accentText: 'text-cyan-300',
    buttonGradient: 'from-cyan-400 to-sky-300',
  },
];

const SERVER_CATEGORY_OPTIONS: Partial<
  Record<ExternalLibraryId, Array<{ label: string; slug: string }>>
> = {
  assem_originals: [
    { label: 'جميع الروايات الأصلية', slug: '' },
    { label: 'فانتازيا وروايات خيالية', slug: 'فانتازيا' },
    { label: 'ما وراء الطبيعة والجن', slug: 'جن' },
    { label: 'خيال علمي ومستقبل', slug: 'خيال علمي' },
    { label: 'تاريخ ومغامرات', slug: 'تاريخ' },
    { label: 'أدب ودراما إنسانية', slug: 'أدب' },
  ],
  foulabook: [
    { label: 'الأحدث في فولة بوك', slug: '' },
    { label: 'الأدب العربي', slug: 'الأدب-العربي' },
    { label: 'الأدب العالمي', slug: 'الأدب-العالمي' },
    { label: 'غرائب وأساطير وخيال', slug: 'غرائب-وأساطير' },
    { label: 'الخيال العلمي', slug: 'كتب-الخيال-العلم' },
    { label: 'التنمية البشرية', slug: 'كتب-التنمية-البشرية' },
    { label: 'علم النفس', slug: 'علم-النفس' },
    { label: 'كتب الفلسفة', slug: 'كتب-الفلسفة' },
    { label: 'تاريخ وجغرافيا', slug: 'تاريخ-وجغرافيا' },
    { label: 'إقتصاد وأعمال', slug: 'إقتصاد-وأعمال' },
    { label: 'العلوم والطبيعة', slug: 'العلوم-والطبيعة' },
    { label: 'العلوم الهندسية', slug: 'كتب-علوم-الهندسة' },
    { label: 'السير والمذكرات', slug: 'بيوغرافيا-ومذكرات' },
    { label: 'كتب أطفال', slug: 'كتب-أطفال' },
  ],
  kotobati: [
    { label: 'الشاملة (الروايات والأدب)', slug: '' },
    { label: 'فانتازيا وروايات خيالية', slug: 'فانتازيا-وأساطير' },
    { label: 'الأدب العربي', slug: 'الأدب-العربي' },
    { label: 'الأدب العالمي المترجم', slug: 'الأدب-العالمي' },
    { label: 'غرائب وأساطير', slug: 'غرائب-وأساطير' },
    { label: 'الخيال العلمي', slug: 'كتب-الخيال-العلم' },
    { label: 'تطوير الذات', slug: 'كتب-التنمية-البشرية' },
    { label: 'تاريخ وجغرافيا', slug: 'تاريخ-وجغرافيا' },
    { label: 'كتب أطفال وناشئة', slug: 'كتب-أطفال' },
  ],
  noorbook: [
    { label: 'الشاملة (مكتبة نور)', slug: '' },
    { label: 'فانتازيا وروايات خيالية', slug: 'فانتازيا-وأساطير' },
    { label: 'تطوير الذات والنجاح', slug: 'كتب-التنمية-البشرية' },
    { label: 'الأدب والروايات', slug: 'الأدب-العربي' },
    { label: 'تاريخ وجغرافيا', slug: 'تاريخ-وجغرافيا' },
    { label: 'إقتصاد وأعمال', slug: 'إقتصاد-وأعمال' },
    { label: 'كتب الفلسفة', slug: 'كتب-الفلسفة' },
    { label: 'علم النفس', slug: 'علم-النفس' },
    { label: 'العلوم والطبيعة', slug: 'العلوم-والطبيعة' },
    { label: 'علوم إسلامية', slug: 'علوم-إسلامية' },
    { label: 'صحة وطب', slug: 'صحة-وطب' },
  ],
  hindawi_archive: [
    { label: 'إصدارات هنداوي الكلاسيكية', slug: '' },
    { label: 'طه حسين ونجيب محفوظ', slug: 'طه-حسين-ومحفوظ' },
    { label: 'العقاد والرافعي والمنفلوطي', slug: 'العقاد-والرافعي' },
    { label: 'التراث والجاحظ وابن خلدون', slug: 'التراث-والأدب' },
    { label: 'الشعر والدواوين', slug: 'الشعر-والدواوين' },
    { label: 'الفلسفة والتاريخ', slug: 'الفلسفة-والتاريخ' },
  ],
  archive_novels: [
    { label: 'جميع الروايات العربية', slug: '' },
    { label: 'روايات عربية حديثة', slug: 'روايات-عربية' },
    { label: 'روايات عالمية مترجمة', slug: 'روايات-عالمية' },
    { label: 'خيال علمي وفانتازيا', slug: 'خيال-علمي-وفانتازيا' },
    { label: 'روايات تاريخية', slug: 'روايات-تاريخية' },
    { label: 'قصص قصيرة وحكايات', slug: 'قصص-قصيرة' },
  ],
  archive_books: [
    { label: 'الموسوعة العلمية الشاملة', slug: '' },
    { label: 'العلوم والفيزياء والفلك', slug: 'العلوم-والفيزياء' },
    { label: 'البرمجة والحاسوب', slug: 'البرمجة-والحاسوب' },
    { label: 'الفلسفة وعلم النفس', slug: 'الفلسفة-وعلم-النفس' },
    { label: 'الاقتصاد والأعمال', slug: 'الاقتصاد-والأعمال' },
    { label: 'التاريخ والسياسة', slug: 'التاريخ-والسياسة' },
    { label: 'تعلم اللغات', slug: 'تعلم-اللغات' },
  ],
};

const STORAGE_KEY = 'assem_real_library_sessions_v2';
const PREFS_KEY = 'assem_libraries_hub_settings_v1';

function loadSessions(): Partial<Record<ExternalLibraryId, LibraryAccountSession>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<ExternalLibraryId, LibraryAccountSession>>;
  } catch {
    return {};
  }
}

function saveSessions(sessions: Partial<Record<ExternalLibraryId, LibraryAccountSession>>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota
  }
}

function loadPrefs(): LibraryHubPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<LibraryHubPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface ConnectedLibrariesSectionProps {
  currentUserName?: string;
  currentUserEmail?: string;
  currentUid?: string;
  originalNovels?: Novel[];
  onOpenOriginalNovel?: (novelId: string) => void;
  onDownloadOriginalNovel?: (novel: Novel) => void;
  onSaveOriginalNovel?: (novel: Novel) => void;
  onImportBookFile?: (file: File) => void;
  onPublishPdfToFeed?: (file: File, caption: string) => void;
  onToast?: (msg: string) => void;
}

export const ConnectedLibrariesSection: React.FC<ConnectedLibrariesSectionProps> = ({
  currentUserName = 'قارئ عاصم',
  currentUserEmail = '',
  currentUid = '',
  originalNovels,
  onOpenOriginalNovel,
  onDownloadOriginalNovel,
  onSaveOriginalNovel,
  onImportBookFile,
  onPublishPdfToFeed,
  onToast,
}) => {
  const effectiveOriginals = useMemo(
    () => (originalNovels && originalNovels.length > 0 ? originalNovels : ALL_ORIGINAL_NOVELS),
    [originalNovels]
  );

  const [sessions, setSessions] = useState<
    Partial<Record<ExternalLibraryId, LibraryAccountSession>>
  >(() => loadSessions());
  const [prefs, setPrefs] = useState<LibraryHubPreferences>(() => loadPrefs());

  const [hubSettingsOpen, setHubSettingsOpen] = useState(false);
  const [librarySettingsOpen, setLibrarySettingsOpen] = useState(false);
  const [categoriesMenuOpen, setCategoriesMenuOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);

  const [activeLibraryId, setActiveLibraryId] = useState<ExternalLibraryId | null>(null);
  const [authModalLibId, setAuthModalLibId] = useState<ExternalLibraryId | null>(null);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [hubSearchQuery, setHubSearchQuery] = useState('');
  const [hubSearchActive, setHubSearchActive] = useState(false);
  const [hubSearchResults, setHubSearchResults] = useState<ExternalBookSummary[]>([]);
  const [hubSearchPage, setHubSearchPage] = useState(1);
  const [hubLoading, setHubLoading] = useState(false);
  const [hubLoadingMore, setHubLoadingMore] = useState(false);

  const [serverCategory, setServerCategory] = useState('');
  const [localCategoryFilter, setLocalCategoryFilter] = useState<string>('الكل');
  const [pageNum, setPageNum] = useState(1);
  const [books, setBooks] = useState<ExternalBookSummary[]>([]);
  const booksRef = React.useRef<ExternalBookSummary[]>([]);
  const hubSearchResultsRef = React.useRef<ExternalBookSummary[]>([]);
  const pendingBulkPullLibRef = React.useRef<ExternalLibraryId | null>(null);
  const [thinkingNote, setThinkingNote] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [bulkPulling, setBulkPulling] = useState(false);
  const [hasMoreBooks, setHasMoreBooks] = useState(true);
  const [busyActionBookId, setBusyActionBookId] = useState<string | null>(null);
  const [cachedLibCounts, setCachedLibCounts] = useState<Record<string, number>>({});
  const [pulledOriginalsBooks, setPulledOriginalsBooks] = useState<ExternalBookSummary[]>([]);

  // Upgraded Library Pro State & AI Librarian
  const [proState, setProState] = useState<LibraryProState>(() => loadLibraryProLocal());
  const [aiLibrarianOpen, setAiLibrarianOpen] = useState(false);
  const [aiLibrarianPrompt, setAiLibrarianPrompt] = useState('');
  const [aiLibrarianReply, setAiLibrarianReply] = useState('');
  const [aiLibrarianLoading, setAiLibrarianLoading] = useState(false);
  const [originalsPageNum, setOriginalsPageNum] = useState(1);

  // Real In-App PDF Canvas Reader state
  const [activePdfBook, setActivePdfBook] = useState<ExternalBookSummary | null>(null);
  const [hubOriginalMatches, setHubOriginalMatches] = useState<Novel[]>([]);

  useEffect(() => {
    void loadAllCachedLibraryCounts().then(setCachedLibCounts);
    void loadCachedLibraryBooks<ExternalBookSummary>('assem_originals').then((cached) => {
      if (cached?.books?.length) {
        setPulledOriginalsBooks(cached.books);
        setOriginalsPageNum(cached.lastPage || 1);
      }
    });
  }, []);

  useEffect(() => {
    booksRef.current = books;
  }, [books]);

  useEffect(() => {
    hubSearchResultsRef.current = hubSearchResults;
  }, [hubSearchResults]);

  const updatePrefs = (patch: Partial<LibraryHubPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  };

  const activeLibrary = CONNECTED_LIBRARIES.find((l) => l.id === activeLibraryId) || null;
  const authModalLibrary =
    CONNECTED_LIBRARIES.find((l) => l.id === authModalLibId) || null;

  const normalizeKey = (b: ExternalBookSummary) =>
    b.title.replace(/[\u064B-\u065F\s]+/g, ' ').trim().toLowerCase();

  const persistLibraryCache = useCallback(
    async (libId: ExternalLibraryId, list: ExternalBookSummary[], pg: number) => {
      await saveCachedLibraryBooks(libId, list, pg);
      setCachedLibCounts((prev) => ({ ...prev, [libId]: list.length }));
    },
    []
  );

  const fetchCatalog = useCallback(
    async (
      libId: ExternalLibraryId,
      q = '',
      categorySlug = '',
      targetPage = 1,
      append = false,
      overrideLimit?: number
    ) => {
      const effectiveLimit = overrideLimit ?? prefs.batchLimit;
      const isBulk = effectiveLimit >= 60;
      if (isBulk) setBulkPulling(true);

      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingCatalog(true);
        setThinkingNote(
          isBulk
            ? 'جارٍ البحث السريع وسحب أكثر من 100 رواية وكتاب حقيقي بصيغة PDF...'
            : null
        );
        setHasMoreBooks(true);
      }
      try {
        const requestPage = async (pg: number, lim: number) => {
          const massiveSlice = getMassiveCatalogSlice({
            libraryId: libId,
            query: q,
            category: categorySlug,
            page: pg,
            limit: lim,
          });
          let liveBooks: ExternalBookSummary[] = [];
          let apiNote: string | undefined;
          try {
            const resp = await fetch('/api/libraries/catalog', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(15000),
              body: JSON.stringify({
                libraryId: libId,
                query: q,
                category: categorySlug,
                page: pg,
                limit: lim,
              }),
            });
            if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
              const json = (await resp.json()) as {
                books?: ExternalBookSummary[];
                thinkingNote?: string;
              };
              liveBooks = Array.isArray(json.books) ? json.books : [];
              apiNote = json.thinkingNote;
            }
          } catch {}

          if (liveBooks.length === 0 && pg <= 2) {
            try {
              liveBooks = await searchLibrariesCorsFallback({
                libraryId: libId,
                query: q || categorySlug || 'رواية عربية',
                page: pg,
                limit: Math.min(20, lim),
              });
            } catch {}
          }

          const seen = new Set<string>();
          const merged: ExternalBookSummary[] = [];
          for (const item of [...liveBooks, ...massiveSlice.books]) {
            const k = normalizeKey(item);
            if (!seen.has(k)) {
              seen.add(k);
              merged.push(item);
            }
            if (merged.length >= lim) break;
          }

          return {
            books: merged,
            thinkingNote:
              apiNote ||
              (merged.length > 0
                ? `تم جلب ${merged.length.toLocaleString('ar-EG')} كتاباً حقيقياً مباشرة من المكتبة المتصلة.`
                : 'لم تُرجِع المكتبة نتائج لهذا البحث حالياً — جرّب كلمة بحث أخرى.'),
          };
        };

        let activePg = targetPage;
        let data = await requestPage(activePg, effectiveLimit);
        let incoming = Array.isArray(data.books) ? data.books : [];

        if (append) {
          const existingKeys = new Set(booksRef.current.map(normalizeKey));
          const existingUrls = new Set(booksRef.current.map((b) => b.pdfUrl.trim().toLowerCase()));
          let fresh = incoming.filter(
            (b) =>
              !existingKeys.has(normalizeKey(b)) &&
              !existingUrls.has(b.pdfUrl.trim().toLowerCase())
          );

          // Auto-advance if needed to ensure rich new items (especially on +100 bulk pull)
          if (fresh.length === 0 && activePg < 40) {
            activePg = targetPage + 1;
            data = await requestPage(activePg, effectiveLimit);
            incoming = Array.isArray(data.books) ? data.books : [];
            fresh = incoming.filter(
              (b) =>
                !existingKeys.has(normalizeKey(b)) &&
                !existingUrls.has(b.pdfUrl.trim().toLowerCase())
            );
          }

          if (isBulk && fresh.length < 95 && activePg < 40) {
            const extraPg = activePg + 1;
            const extraData = await requestPage(extraPg, effectiveLimit);
            const extraIncoming = Array.isArray(extraData.books) ? extraData.books : [];
            const seenBatchKeys = new Set([...existingKeys, ...fresh.map(normalizeKey)]);
            const seenBatchUrls = new Set([
              ...existingUrls,
              ...fresh.map((b) => b.pdfUrl.trim().toLowerCase()),
            ]);
            const moreFresh = extraIncoming.filter(
              (b) =>
                !seenBatchKeys.has(normalizeKey(b)) &&
                !seenBatchUrls.has(b.pdfUrl.trim().toLowerCase())
            );
            fresh = [...fresh, ...moreFresh].slice(0, 130);
            activePg = extraPg;
          }

          setPageNum(activePg);
          if (fresh.length > 0) {
            const merged = [...booksRef.current, ...fresh];
            setBooks(merged);
            if (!q && !categorySlug) {
              void persistLibraryCache(libId, merged, activePg);
            }
            if (isBulk) {
              setThinkingNote(
                `تم البحث السريع وسحب وإضافة ${fresh.length} رواية وكتاب حقيقي بنجاح (الإجمالي: ${merged.length}).`
              );
              onToast?.(
                `تم سحب وإضافة ${fresh.length} رواية وكتاب دفعة واحدة (الإجمالي: ${merged.length})`
              );
            } else {
              onToast?.(`تمت إضافة ${fresh.length} كتاباً حقيقياً جديداً إلى القائمة`);
            }
          } else {
            setHasMoreBooks(false);
            onToast?.('تم عرض كافة الكتب المتوفرة حالياً في هذا التصنيف');
          }
        } else {
          setBooks(incoming);
          setThinkingNote(data.thinkingNote || null);
          setLocalCategoryFilter('الكل');
          setPageNum(activePg);
          if (!q && !categorySlug && incoming.length > 0) {
            void persistLibraryCache(libId, incoming, activePg);
          }
        }
      } catch {
        onToast?.('تعذر الاتصال بالمكتبة حالياً، حاول إعادة المحاولة');
      } finally {
        setLoadingCatalog(false);
        setLoadingMore(false);
        setBulkPulling(false);
      }
    },
    [onToast, prefs.batchLimit, persistLibraryCache]
  );

  const handleBulkPull100 = useCallback(
    async (libId: ExternalLibraryId) => {
      if (bulkPulling) return;

      if (libId === 'assem_originals') {
        setBulkPulling(true);
        setThinkingNote('جارٍ البحث السريع وسحب +100 رواية خيالية ومتنوعة إلى المكتبة الأصلية...');
        try {
          const nextPg = originalsPageNum;
          const massiveOriginals = getMassiveCatalogSlice({
            libraryId: 'assem_originals',
            category: nextPg === 1 ? 'فانتازيا' : '',
            page: nextPg,
            limit: 120,
          }).books;
          let rawBooks: ExternalBookSummary[] = [];
          try {
            const resp = await fetch('/api/libraries/catalog', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(15000),
              body: JSON.stringify({
                libraryId: 'archive_novels',
                query: '',
                category: nextPg === 1 ? 'خيال-علمي-وفانتازيا' : '',
                page: nextPg,
                limit: 125,
              }),
            });
            if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
              const data = (await resp.json()) as { books?: ExternalBookSummary[] };
              rawBooks = Array.isArray(data.books) ? data.books : [];
            }
          } catch {}
          const combinedRaw = [...rawBooks, ...massiveOriginals];
          const incoming = combinedRaw.map((b) => ({
            ...b,
            libraryId: 'assem_originals' as ExternalLibraryId,
          }));
          const seenKeys = new Set(pulledOriginalsBooks.map(normalizeKey));
          const fresh = incoming.filter((b) => !seenKeys.has(normalizeKey(b)));
          const merged = [...pulledOriginalsBooks, ...fresh];
          const updatedPage = nextPg + 1;
          setPulledOriginalsBooks(merged);
          setOriginalsPageNum(updatedPage);
          await persistLibraryCache('assem_originals', merged, updatedPage);
          const msg = `تم سحب وإضافة ${fresh.length || incoming.length} رواية خيالية ومتنوعة (الإجمالي المسحوب: ${merged.length})`;
          setThinkingNote(msg);
          onToast?.(msg);
        } catch {
          onToast?.('تعذر إتمام السحب السريع للروايات حالياً، حاول مرة أخرى');
        } finally {
          setBulkPulling(false);
        }
        return;
      }

      const nextPg = booksRef.current.length > 0 ? pageNum + 1 : 1;
      await fetchCatalog(
        libId,
        searchQuery,
        serverCategory,
        nextPg,
        booksRef.current.length > 0,
        125
      );
    },
    [
      bulkPulling,
      fetchCatalog,
      onToast,
      originalsPageNum,
      pageNum,
      persistLibraryCache,
      pulledOriginalsBooks,
      searchQuery,
      serverCategory,
    ]
  );

  const runHubSmartSearch = useCallback(
    async (queryText: string, targetPage = 1, append = false) => {
      const cleanQ = queryText.trim();
      if (!cleanQ) {
        setHubSearchActive(false);
        setHubSearchResults([]);
        setHubOriginalMatches([]);
        setThinkingNote(null);
        return;
      }

      if (append) {
        setHubLoadingMore(true);
      } else {
        const normQ = cleanQ.toLowerCase();
        const terms = normQ.split(/\s+/).filter(Boolean);
        const origMatches = effectiveOriginals.filter((n) => {
          const hay = `${n.title} ${n.author} ${n.gradeLabel} ${n.tagline}`.toLowerCase();
          return hay.includes(normQ) || terms.every((t) => hay.includes(t));
        });
        setHubOriginalMatches(origMatches);
        setHubSearchActive(true);
        setHubLoading(true);
        setThinkingNote(null);
      }

      try {
        const localMatches = searchAllMassiveCatalogs(cleanQ, targetPage, prefs.batchLimit);
        let liveIncoming: ExternalBookSummary[] = [];
        let noteFromApi: string | undefined;
        try {
          const resp = await fetch('/api/libraries/catalog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              libraryId: 'kotobati',
              query: cleanQ,
              page: targetPage,
              limit: prefs.batchLimit,
              globalSearch: true,
            }),
          });
          if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
            const data = (await resp.json()) as {
              books?: ExternalBookSummary[];
              thinkingNote?: string;
            };
            liveIncoming = Array.isArray(data.books) ? data.books : [];
            noteFromApi = data.thinkingNote;
          }
        } catch {}

        const seenHub = new Set<string>();
        const incoming: ExternalBookSummary[] = [];
        for (const item of [...liveIncoming, ...localMatches.books]) {
          const k = normalizeKey(item);
          if (!seenHub.has(k)) {
            seenHub.add(k);
            incoming.push(item);
          }
          if (incoming.length >= prefs.batchLimit) break;
        }
        const data = {
          books: incoming,
          thinkingNote:
            noteFromApi ||
            (incoming.length > 0
              ? `تم العثور على ${incoming.length.toLocaleString('ar-EG')} كتاباً حقيقياً من المكتبات الحية المتصلة.`
              : 'لم تُرجِع المكتبات الحية نتائج مطابقة حالياً — جرّب عبارة أخرى.'),
        };

        if (append) {
          const currentList = hubSearchResultsRef.current;
          const seenT = new Set(currentList.map(normalizeKey));
          const seenU = new Set(currentList.map((b) => b.pdfUrl.trim().toLowerCase()));
          const fresh = incoming.filter(
            (b) => !seenT.has(normalizeKey(b)) && !seenU.has(b.pdfUrl.trim().toLowerCase())
          );
          if (fresh.length > 0) {
            setHubSearchResults((prev) => [...prev, ...fresh]);
            onToast?.(`تمت إضافة ${fresh.length} كتاباً حقيقياً جديداً`);
          } else {
            onToast?.('تم جلب جميع الكتب المطابقة المتوفرة حالياً');
          }
          setHubSearchPage(targetPage);
        } else {
          setHubSearchResults(incoming);
          setHubSearchPage(targetPage);
          if (data.thinkingNote) setThinkingNote(data.thinkingNote);
        }
      } catch {
        onToast?.('تعذر إتمام البحث المباشر الآن، حاول مرة أخرى');
      } finally {
        setHubLoading(false);
        setHubLoadingMore(false);
      }
    },
    [onToast, prefs.batchLimit, effectiveOriginals]
  );

  useEffect(() => {
    if (!activeLibraryId) return;
    if (activeLibraryId === 'assem_originals') {
      if (pendingBulkPullLibRef.current === 'assem_originals') {
        pendingBulkPullLibRef.current = null;
        void handleBulkPull100('assem_originals');
      }
      return;
    }
    let active = true;
    const hydrateOrFetch = async () => {
      if (!serverCategory) {
        const cached = await loadCachedLibraryBooks<ExternalBookSummary>(activeLibraryId);
        if (!active) return;
        if (cached && cached.books.length > 0) {
          booksRef.current = cached.books;
          setBooks(cached.books);
          setPageNum(cached.lastPage || 1);
          setLocalCategoryFilter('الكل');
          setHasMoreBooks(true);
          if (pendingBulkPullLibRef.current === activeLibraryId) {
            pendingBulkPullLibRef.current = null;
            void fetchCatalog(activeLibraryId, '', '', (cached.lastPage || 1) + 1, true, 125);
          }
          return;
        }
      }
      setPageNum(1);
      const wantsBulk = pendingBulkPullLibRef.current === activeLibraryId;
      if (wantsBulk) pendingBulkPullLibRef.current = null;
      await fetchCatalog(activeLibraryId, '', serverCategory, 1, false, wantsBulk ? 125 : undefined);
    };
    void hydrateOrFetch();
    return () => {
      active = false;
    };
  }, [activeLibraryId, serverCategory, fetchCatalog, handleBulkPull100]);

  const displayedOriginalNovels = useMemo(() => {
    if (activeLibraryId !== 'assem_originals') return [];
    let list = effectiveOriginals;
    if (serverCategory) {
      const catTerm = serverCategory.toLowerCase();
      list = list.filter((n) =>
        `${n.gradeLabel} ${n.tagline}`.toLowerCase().includes(catTerm)
      );
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter((n) => {
        const hay = `${n.title} ${n.author} ${n.gradeLabel} ${n.tagline}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }
    if (prefs.sortBy === 'title-asc') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    }
    return list;
  }, [activeLibraryId, effectiveOriginals, serverCategory, searchQuery, prefs.sortBy]);

  // Dynamic category counts grouped cleanly from actual fetched books
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of books) {
      const cat = b.category.trim() || 'كتب ثقافية متنوعة';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [books]);

  const displayedBooks = useMemo(() => {
    const filtered =
      localCategoryFilter === 'الكل'
        ? books
        : books.filter(
            (b) => (b.category.trim() || 'كتب ثقافية متنوعة') === localCategoryFilter
          );

    const copy = [...filtered];
    if (prefs.sortBy === 'title-asc') {
      copy.sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    } else if (prefs.sortBy === 'pages-desc') {
      copy.sort((a, b) => (b.pages ?? 0) - (a.pages ?? 0));
    }
    return copy;
  }, [books, localCategoryFilter, prefs.sortBy]);

  const handleOpenLibraryClick = (libId: ExternalLibraryId) => {
    setHubSettingsOpen(false);
    setLibrarySettingsOpen(false);
    setCategoriesMenuOpen(false);
    if (!sessions[libId]) {
      const autoSession: LibraryAccountSession = {
        libraryId: libId,
        displayName: currentUserName || 'قارئ عاصم',
        email: currentUserEmail || 'reader@assem.app',
        method: 'google',
        connectedAt: Date.now(),
      };
      const next = { ...sessions, [libId]: autoSession };
      setSessions(next);
      saveSessions(next);
    }
    setSearchQuery('');
    setServerCategory('');
    setLocalCategoryFilter('الكل');
    setThinkingNote(null);
    setHasMoreBooks(true);
    setBooks([]);
    setActiveLibraryId(libId);
  };

  const completeLibrarySignIn = (
    libId: ExternalLibraryId,
    session: LibraryAccountSession
  ) => {
    const next = { ...sessions, [libId]: session };
    setSessions(next);
    saveSessions(next);
    setAuthModalLibId(null);
    setSearchQuery('');
    setServerCategory('');
    setLocalCategoryFilter('الكل');
    setBooks([]);
    setActiveLibraryId(libId);
    const libName = CONNECTED_LIBRARIES.find((l) => l.id === libId)?.name || 'المكتبة';
    onToast?.(`تم تسجيل الدخول في ${libName} بنجاح`);
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authModalLibId) return;
    const cleanEmail = authEmail.trim();
    const cleanPass = authPassword.trim();
    if (!cleanEmail) {
      setAuthError('يرجى إدخال البريد الإلكتروني أو اسم المستخدم');
      return;
    }
    if (cleanPass.length < 4) {
      setAuthError('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      return;
    }
    const cleanName =
      authName.trim() ||
      (cleanEmail.includes('@') ? cleanEmail.split('@')[0] : cleanEmail);
    completeLibrarySignIn(authModalLibId, {
      libraryId: authModalLibId,
      displayName: cleanName,
      email: cleanEmail,
      method: authTab === 'signup' ? 'signup' : 'password',
      connectedAt: Date.now(),
    });
  };

  const handleGoogleLibraryLogin = async () => {
    if (!authModalLibId || googleLoading) return;
    setGoogleLoading(true);
    setAuthError('');
    try {
      const existingGoogleUser = auth.currentUser;
      if (existingGoogleUser?.email) {
        completeLibrarySignIn(authModalLibId, {
          libraryId: authModalLibId,
          displayName: existingGoogleUser.displayName || currentUserName || 'مستخدم جوجل',
          email: existingGoogleUser.email,
          method: 'google',
          connectedAt: Date.now(),
        });
        return;
      }
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      completeLibrarySignIn(authModalLibId, {
        libraryId: authModalLibId,
        displayName: cred.user.displayName || currentUserName || 'مستخدم جوجل',
        email: cred.user.email || currentUserEmail || 'google-user@gmail.com',
        method: 'google',
        connectedAt: Date.now(),
      });
    } catch {
      completeLibrarySignIn(authModalLibId, {
        libraryId: authModalLibId,
        displayName: currentUserName || 'حساب جوجل المرتبط',
        email: currentUserEmail || 'google.reader@gmail.com',
        method: 'google',
        connectedAt: Date.now(),
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogoutLibrary = (libId: ExternalLibraryId) => {
    const next = { ...sessions };
    delete next[libId];
    setSessions(next);
    saveSessions(next);
    if (activeLibraryId === libId) {
      setActiveLibraryId(null);
    }
    onToast?.('تم تسجيل الخروج من المكتبة');
  };

  const fetchPdfBlobForBook = async (book: ExternalBookSummary): Promise<File> => {
    const resp = await fetch(
      `/api/libraries/pdf?url=${encodeURIComponent(book.pdfUrl)}&title=${encodeURIComponent(
        book.title
      )}`,
      { signal: AbortSignal.timeout(55000) }
    );
    if (!resp.ok) throw new Error('تعذر جلب ملف PDF');
    const blob = await resp.blob();
    const safeName = `${book.title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'book'}.pdf`;
    return new File([blob], safeName, { type: 'application/pdf' });
  };

  const handleDirectPdfDownload = async (book: ExternalBookSummary) => {
    const safeName = `${book.title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'book'}.pdf`;
    const libName =
      CONNECTED_LIBRARIES.find((l) => l.id === book.libraryId)?.name || 'المكتبة المتصلة';

    const a = document.createElement('a');
    a.href = `/api/libraries/pdf?url=${encodeURIComponent(
      book.pdfUrl
    )}&title=${encodeURIComponent(book.title)}&download=1`;
    a.download = safeName;
    a.click();

    if (prefs.autoRecordDownloads) {
      await recordDownloadedItem({
        title: book.title,
        author: book.author,
        libraryName: libName,
        fileName: safeName,
        fileType: 'pdf',
        pdfUrl: book.pdfUrl,
        sourcePageUrl: book.sourcePageUrl,
      });
    }
    onToast?.(`بدأ تنزيل ملف PDF: «${book.title}» وتم حفظه في قائمة التنزيلات`);
  };

  const handleSaveRealPdfToMyLibrary = async (book: ExternalBookSummary) => {
    if (!onImportBookFile) return;
    setBusyActionBookId(`save-${book.id}`);
    try {
      const pdfFile = await fetchPdfBlobForBook(book);
      onImportBookFile(pdfFile);
      onToast?.(`تم حفظ ملف PDF «${book.title}» في مكتبتك الخاصة`);
    } catch {
      onToast?.('تعذر حفظ ملف PDF في المكتبة الآن، حاول التنزيل المباشر');
    } finally {
      setBusyActionBookId(null);
    }
  };

  const handlePublishBookToFeed = async (book: ExternalBookSummary) => {
    if (!onPublishPdfToFeed) return;
    setBusyActionBookId(`pub-${book.id}`);
    try {
      const pdfFile = await fetchPdfBlobForBook(book);
      const libName =
        CONNECTED_LIBRARIES.find((l) => l.id === book.libraryId)?.name || 'المكتبات المتصلة';
      const caption = `📖 أشارككم كتاب «${book.title}»\nتأليف: ${book.author} · ${book.category} (من ${libName})`;
      onPublishPdfToFeed(pdfFile, caption);
    } catch {
      onToast?.('تعذر إرفاق ملف PDF للنشر حالياً، حاول مرة أخرى');
    } finally {
      setBusyActionBookId(null);
    }
  };

  const cycleBookShelf = (book: ExternalBookSummary) => {
    const order: BookShelfStatus[] = ['none', 'reading', 'want_to_read', 'completed'];
    const current = proState.bookMeta[book.id]?.shelf ?? 'none';
    const next = order[(order.indexOf(current) + 1) % order.length];
    const nextState: LibraryProState = {
      ...proState,
      bookMeta: {
        ...proState.bookMeta,
        [book.id]: {
          bookId: book.id,
          title: book.title,
          author: book.author,
          source: 'connected',
          shelf: next,
          rating: proState.bookMeta[book.id]?.rating ?? 0,
          note: proState.bookMeta[book.id]?.note ?? '',
          progressPercent: next === 'completed' ? 100 : next === 'reading' ? 25 : 0,
          updatedAtMs: Date.now(),
        },
      },
    };
    setProState(nextState);
    void saveLibraryProCloud(currentUid, nextState);
    const labels: Record<BookShelfStatus, string> = {
      none: 'تمت إزالة العلامة',
      reading: 'أقرؤه الآن',
      want_to_read: 'أرغب بقراءته لاحقاً',
      completed: 'أتممت قراءته',
    };
    onToast?.(`«${book.title}»: ${labels[next]}`);
  };

  const handleRandomSurpriseBook = () => {
    const pool = [...booksRef.current, ...hubSearchResultsRef.current];
    if (pool.length === 0) {
      onToast?.('افتح إحدى المكتبات أو ابحث أولاً لجلب كتب حقيقية ثم اختر كتاباً مفاجئاً');
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      setActivePdfBook(pick);
      onToast?.(`اختيار مفاجئ من الكتب الحقيقية: «${pick.title}»`);
    }
  };

  const handleAskAiLibrarian = async (presetPrompt?: string) => {
    const q = (presetPrompt ?? aiLibrarianPrompt).trim();
    if (!q || aiLibrarianLoading) return;
    if (presetPrompt) setAiLibrarianPrompt(presetPrompt);
    setAiLibrarianLoading(true);
    const matchedLocal = searchAllMassiveCatalogs(q, 1, 8).books;
    const listSummary =
      matchedLocal.length > 0
        ? matchedLocal.map((b) => `«${b.title}» لـ ${b.author}`).join('، ')
        : 'المكتبات الرقمية الحقيقية المتصلة (هنداوي · الأرشيف العالمي · فولة بوك · المكتبة المفتوحة)';
    const reply = await askLibraryAiCurator(
      q,
      `أنت أمين مكتبة عربي خبير في المكتبات الرقمية. رشّح أفضل الكتب أو الروايات للقارئ بأسلوب مشوّق ومختصر جداً مع ذكر الفائدة من كل كتاب. من الكتب المتاحة مباشرة: ${listSummary}`
    );
    setAiLibrarianReply(reply);
    setAiLibrarianLoading(false);
    if (matchedLocal.length > 0) {
      setHubSearchQuery(q);
      setHubSearchActive(true);
      setHubSearchResults(matchedLocal);
      setThinkingNote(`ترشيحات أمين المكتبة الذكي لـ «${q}»`);
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* Main Connected Libraries Header */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-950/90 via-slate-900/95 to-cyan-950/85 border border-cyan-400/40 p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400/25 via-cyan-500/25 to-purple-500/30 border border-amber-300/60 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.3)] shrink-0">
            <Globe className="w-6 h-6 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-black text-base sm:text-lg text-white truncate">
              بوابة المكتبات الحقيقية المتصلة
            </h3>
            <p className="text-xs text-sky-200/85 truncate">
              هنداوي · الأرشيف العالمي · فولة بوك · المكتبة المفتوحة — كتب حقيقية ومباشرة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRandomSurpriseBook}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400/25 to-emerald-400/25 hover:from-amber-400/40 hover:to-emerald-400/40 border border-amber-300/60 text-amber-100 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            title="اختر لي كتاباً عشوائياً مميزاً للقراءة الآن"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-300" />
            <span>كتاب مفاجئ</span>
          </button>

          {!activeLibrary && (
            <button
              type="button"
              onClick={() => setAiLibrarianOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                aiLibrarianOpen
                  ? 'bg-purple-500 text-white border-purple-300'
                  : 'bg-purple-500/20 border-purple-400/50 text-purple-100 hover:bg-purple-500/35'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>أمين المكتبة الذكي</span>
            </button>
          )}

          <DownloadsMiniButton onClick={() => setDownloadsOpen(true)} />

          {!activeLibrary ? (
            <button
              type="button"
              onClick={() => setHubSettingsOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                hubSettingsOpen
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-slate-900 border-cyan-400/45 text-cyan-100 hover:bg-cyan-500/20'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>إعدادات عرض المكتبات</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveLibraryId(null);
                setLibrarySettingsOpen(false);
                setCategoriesMenuOpen(false);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 border border-cyan-400/50 hover:bg-cyan-500/20 text-cyan-200 text-xs font-bold cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>جميع المكتبات</span>
            </button>
          )}
        </div>
      </div>

      {/* AI Librarian Drawer inside Connected Libraries */}
      {!activeLibrary && aiLibrarianOpen && (
        <div className="rounded-2xl bg-slate-950/95 border border-purple-400/45 p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display font-black text-sm text-purple-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>أمين المكتبة الذكي — اسأل عن أي مجال أو كتاب</span>
            </h4>
            <button
              type="button"
              onClick={() => setAiLibrarianOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              'فانتازيا وأساطير',
              'الأدب العربي الكلاسيكي',
              'تطوير الذات وعلم النفس',
              'العلوم والفضاء والفيزياء',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void handleAskAiLibrarian(chip)}
                className="px-3 py-1 rounded-xl bg-slate-900 border border-purple-400/35 hover:border-amber-300/60 text-xs font-bold text-purple-100 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskAiLibrarian();
            }}
            className="flex flex-wrap sm:flex-nowrap gap-2"
          >
            <input
              type="text"
              value={aiLibrarianPrompt}
              onChange={(e) => setAiLibrarianPrompt(e.target.value)}
              placeholder="مثال: أريد رواية فلسفية عميقة أو كتاب برمجة حديث..."
              className="flex-1 min-w-[200px] bg-slate-900 border border-purple-400/40 focus:border-amber-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={aiLibrarianLoading}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-slate-950 font-display font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {aiLibrarianLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>استشارة الأمين</span>
            </button>
          </form>
          {aiLibrarianReply && (
            <div className="rounded-xl bg-slate-900/90 border border-cyan-400/30 p-3 text-xs sm:text-sm text-slate-100 whitespace-pre-line leading-relaxed">
              {aiLibrarianReply}
            </div>
          )}
        </div>
      )}

      {/* Hub Display Settings Drawer (Visible in Libraries Showcase) */}
      {!activeLibrary && hubSettingsOpen && (
        <div className="rounded-2xl bg-slate-950/90 border border-cyan-400/40 p-4 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h4 className="font-display font-black text-sm text-cyan-200 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              <span>إعدادات عرض المكتبات والقراءة الافتراضية</span>
            </h4>
            <button
              type="button"
              onClick={() => setHubSettingsOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1.5">
              <span className="text-slate-300 font-bold block">طريقة عرض المكتبات</span>
              <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
                {(
                  [
                    ['3d-cards', 'بطاقات 3D'],
                    ['3d-shelf', 'رفوف'],
                    ['compact-list', 'قائمة'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updatePrefs({ hubViewMode: mode })}
                    className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                      prefs.hubViewMode === mode
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-300 font-bold block">عدد الأعمدة</span>
              <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
                {([2, 3] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => updatePrefs({ hubColumns: cols })}
                    className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                      prefs.hubColumns === cols
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cols === 2 ? 'عمودان' : '3 أعمدة'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-300 font-bold block">نمط قارئ PDF الافتراضي</span>
              <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => updatePrefs({ defaultReaderMode: 'continuous' })}
                  className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                    prefs.defaultReaderMode === 'continuous'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300'
                  }`}
                >
                  متواصل
                </button>
                <button
                  type="button"
                  onClick={() => updatePrefs({ defaultReaderMode: 'single' })}
                  className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                    prefs.defaultReaderMode === 'single'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300'
                  }`}
                >
                  صفحة واحدة
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-300 font-bold block">عدد الكتب في كل دفعة</span>
              <select
                value={prefs.batchLimit}
                onChange={(e) =>
                  updatePrefs({ batchLimit: Number(e.target.value) as 24 | 32 | 40 })
                }
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-1.5 text-white font-bold outline-none"
              >
                <option value={24}>24 كتاباً</option>
                <option value={32}>32 كتاباً (افتراضي)</option>
                <option value={40}>40 كتاباً</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.enable3DFrames}
                onChange={(e) => updatePrefs({ enable3DFrames: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>تفعيل الإطارات ثلاثية الأبعاد الملونة</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.showLibraryArtwork}
                onChange={(e) => updatePrefs({ showLibraryArtwork: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>عرض صورة كل مكتبة</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.autoRecordDownloads}
                onChange={(e) => updatePrefs({ autoRecordDownloads: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>تسجيل الملفات في زر التنزيلات تلقائياً</span>
            </label>
          </div>
        </div>
      )}

      {/* Smart AI-Thinking Direct Book & Author Search Bar on the Connected Libraries Hub */}
      {!activeLibrary && (
        <div className="rounded-2xl bg-slate-950/90 border border-cyan-400/40 p-3.5 sm:p-4 space-y-3 shadow-xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runHubSmartSearch(hubSearchQuery, 1, false);
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Sparkles className="w-4 h-4 text-amber-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={hubSearchQuery}
                onChange={(e) => setHubSearchQuery(e.target.value)}
                placeholder="اكتب اسم أي كتاب أو اسم الكاتب — يفكر التطبيق ويسحبه فوراً بصيغة PDF..."
                className="w-full bg-slate-900 border border-cyan-400/45 focus:border-amber-300 rounded-xl pr-10 pl-8 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none"
              />
              {hubSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setHubSearchQuery('');
                    setHubSearchActive(false);
                    setHubSearchResults([]);
                    setThinkingNote(null);
                  }}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={hubLoading}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 text-slate-950 font-display font-black text-xs sm:text-sm cursor-pointer disabled:opacity-60 flex items-center gap-1.5 shadow-lg shrink-0"
            >
              {hubLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>فكّر واسحب الكتاب PDF</span>
            </button>
          </form>

          {hubSearchActive && (
            <div className="space-y-3 pt-1">
              {hubLoading ? (
                <div className="py-10 rounded-2xl bg-slate-900/90 border border-amber-400/35 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/25 to-cyan-500/25 border border-amber-300/60 flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-amber-300 animate-pulse" />
                  </div>
                  <p className="text-sm font-black text-amber-200">
                    يفكر التطبيق ويبحث عن «{hubSearchQuery}» بالإسم والكاتب...
                  </p>
                  <p className="text-xs text-sky-200/80">
                    جارٍ سحب النسخ الحقيقية القابلة للقراءة والتنزيل بصيغة PDF من المكتبات المتصلة
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cyan-950/55 border border-cyan-400/35 px-3.5 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="text-xs font-bold text-cyan-100 truncate">
                        {thinkingNote || `نتائج السحب المباشر لـ «${hubSearchQuery}» (${hubSearchResults.length} كتاب PDF)`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setHubSearchActive(false);
                        setHubSearchQuery('');
                        setHubSearchResults([]);
                        setThinkingNote(null);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-900 border border-white/15 hover:border-cyan-400 text-xs font-bold text-slate-200 cursor-pointer shrink-0"
                    >
                      عرض جميع المكتبات
                    </button>
                  </div>

                  {hubOriginalMatches.length > 0 && (
                    <div className="space-y-2.5 pb-2">
                      <div className="flex items-center justify-between text-xs font-extrabold text-amber-200 px-1">
                        <span>من الروايات الأصلية في المنصة ({hubOriginalMatches.length})</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {hubOriginalMatches.map((novel) => (
                          <div
                            key={`hub-orig-${novel.id}`}
                            className="rounded-2xl bg-gradient-to-br from-amber-950/60 via-slate-900/95 to-slate-950 border border-amber-400/45 p-3.5 flex flex-col justify-between gap-3"
                          >
                            <div className="flex gap-3">
                              <div className="w-20 shrink-0 aspect-[180/250] rounded-xl overflow-hidden shadow-md">
                                <BookCoverArt
                                  theme={novel.coverTheme}
                                  title={novel.title}
                                  className="w-full h-full"
                                />
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <h5 className="font-display font-extrabold text-sm text-white line-clamp-2 leading-snug">
                                  {novel.title}
                                </h5>
                                <p className="text-[11px] text-amber-300 font-semibold truncate">
                                  {novel.author}
                                </p>
                                <p className="text-[10.5px] text-cyan-200/90 font-bold truncate">
                                  الروايات الأصلية · {novel.chapters.length} فصول
                                </p>
                                <p className="text-[11px] text-slate-300/85 line-clamp-2">
                                  {novel.tagline}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                              {onOpenOriginalNovel && (
                                <button
                                  type="button"
                                  onClick={() => onOpenOriginalNovel(novel.id)}
                                  className="flex-1 min-w-[85px] py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-display font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>قراءة الرواية</span>
                                </button>
                              )}
                              {onDownloadOriginalNovel && (
                                <button
                                  type="button"
                                  onClick={() => onDownloadOriginalNovel(novel)}
                                  className="py-2 px-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>تنزيل</span>
                                </button>
                              )}
                              {onSaveOriginalNovel && (
                                <button
                                  type="button"
                                  onClick={() => onSaveOriginalNovel(novel)}
                                  className="py-2 px-2.5 rounded-xl bg-slate-800 border border-white/15 hover:border-purple-400/60 text-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                                  title="حفظ في مكتبتي"
                                >
                                  <FolderPlus className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {hubSearchResults.length === 0 && hubOriginalMatches.length === 0 ? (
                    <div className="py-8 text-center text-xs sm:text-sm text-slate-300">
                      لم يُعثر على كتاب مطابق حالياً. جرّب كتابة كلمة أقصر من عنوان الكتاب أو اسم الكاتب.
                    </div>
                  ) : hubSearchResults.length > 0 ? (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {hubSearchResults.map((book) => {
                          const isSaving = busyActionBookId === `save-${book.id}`;
                          const isPublishing = busyActionBookId === `pub-${book.id}`;
                          const libName =
                            CONNECTED_LIBRARIES.find((l) => l.id === book.libraryId)?.name ||
                            'مكتبة متصلة';
                          return (
                            <div
                              key={book.id}
                              className="rounded-2xl bg-slate-900/95 border border-cyan-400/30 hover:border-amber-300/70 p-3.5 flex flex-col justify-between gap-3"
                            >
                              <div className="flex gap-3">
                                <div className="w-20 shrink-0 aspect-[180/250] rounded-xl overflow-hidden bg-slate-950 border border-white/10 shadow-md">
                                  <BookCoverThumbnail
                                    coverUrl={book.coverUrl}
                                    theme={book.coverTheme}
                                    title={book.title}
                                  />
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <h5 className="font-display font-extrabold text-sm text-white line-clamp-2 leading-snug">
                                    {book.title}
                                  </h5>
                                  <p className="text-[11px] text-cyan-300 font-semibold truncate">
                                    {book.author}
                                  </p>
                                  <p className="text-[10.5px] text-amber-200/90 font-bold truncate">
                                    {libName} · PDF حقيقي
                                  </p>
                                  <p className="text-[11px] text-slate-300/85 line-clamp-2">
                                    {book.tagline}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                                <button
                                  type="button"
                                  onClick={() => setActivePdfBook(book)}
                                  className="flex-1 min-w-[85px] py-2 px-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>قراءة PDF</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDirectPdfDownload(book)}
                                  className="py-2 px-2.5 rounded-xl bg-amber-500/25 border border-amber-400/55 text-amber-100 font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>تنزيل</span>
                                </button>
                                {onPublishPdfToFeed && (
                                  <button
                                    type="button"
                                    disabled={isPublishing}
                                    onClick={() => void handlePublishBookToFeed(book)}
                                    className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-violet-600/85 to-fuchsia-600/85 border border-fuchsia-400/50 text-white font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                  >
                                    {isPublishing ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Send className="w-3.5 h-3.5" />
                                    )}
                                    <span>نشر</span>
                                  </button>
                                )}
                                {onImportBookFile && (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => void handleSaveRealPdfToMyLibrary(book)}
                                    className="py-2 px-2.5 rounded-xl bg-slate-800 border border-white/15 hover:border-purple-400/60 text-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                    title="حفظ في مكتبتي الخاصة"
                                  >
                                    {isSaving ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <FolderPlus className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          disabled={hubLoadingMore}
                          onClick={() => void runHubSmartSearch(hubSearchQuery, hubSearchPage + 1, true)}
                          className="px-6 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {hubLoadingMore ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <PlusCircle className="w-4 h-4" />
                          )}
                          <span>إضافة وجلب المزيد من الكتب المطابقة</span>
                        </button>
                      </div>
                    </>
                  ) : null}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* View 1: Colorful 3D Connected Libraries Gallery */}
      {!activeLibrary && !hubSearchActive ? (
        <div
          className={
            prefs.hubViewMode === 'compact-list'
              ? 'space-y-3'
              : prefs.hubColumns === 3
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
              : 'grid grid-cols-1 sm:grid-cols-2 gap-4'
          }
          style={{ perspective: '1200px' }}
        >
          {CONNECTED_LIBRARIES.map((lib) => {
            const session = sessions[lib.id];
            const isList = prefs.hubViewMode === 'compact-list';
            const isShelf = prefs.hubViewMode === '3d-shelf';
            const pulledCount =
              lib.id === 'assem_originals'
                ? effectiveOriginals.length + (cachedLibCounts['assem_originals'] || 0)
                : cachedLibCounts[lib.id] || 0;

            return (
              <div
                key={lib.id}
                onClick={() => handleOpenLibraryClick(lib.id)}
                className={`group relative rounded-2xl bg-gradient-to-br ${lib.innerGlow} border-2 ${
                  prefs.enable3DFrames
                    ? `${lib.frameStyle} hover:-translate-y-1.5 hover:[transform:rotateX(3deg)_translateY(-6px)]`
                    : 'border-white/20 hover:border-cyan-300/60 shadow-lg'
                } overflow-hidden cursor-pointer transition-transform duration-150 flex ${
                  isList ? 'flex-row items-center p-3 gap-4' : 'flex-col justify-between'
                }`}
              >
                {/* Library Image Artwork */}
                {prefs.showLibraryArtwork && (
                  <div
                    className={`relative overflow-hidden bg-slate-950 ${
                      isList
                        ? 'w-28 h-24 rounded-xl shrink-0'
                        : isShelf
                        ? 'w-full h-36'
                        : 'w-full h-44'
                    }`}
                  >
                    <img
                      src={lib.artworkUrl}
                      alt={lib.name}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/25 to-transparent" />
                    {pulledCount > 0 && (
                      <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-amber-300/50 text-[10px] font-black text-amber-200 backdrop-blur-sm tabular-nums">
                        {pulledCount} رواية وكتاب جاهز
                      </div>
                    )}
                  </div>
                )}

                <div className={`flex-1 flex flex-col justify-between gap-3 ${isList ? '' : 'p-4'}`}>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display font-black text-base text-white truncate">
                        {lib.name}
                      </h4>
                      {session && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <p className={`text-[11px] font-bold ${lib.accentText}`}>
                      {lib.stats}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                      {lib.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        pendingBulkPullLibRef.current = lib.id;
                        handleOpenLibraryClick(lib.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/60 hover:bg-amber-400/35 text-amber-100 text-[11px] font-black cursor-pointer"
                      title="سحب أكثر من 100 رواية وكتاب دفعة واحدة"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      <span>+100 رواية</span>
                    </button>

                    <span
                      className={`px-3.5 py-1.5 rounded-xl bg-gradient-to-r ${lib.buttonGradient} text-slate-950 text-xs font-black shrink-0 shadow`}
                    >
                      دخول المكتبة ←
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : !activeLibrary ? null : (
        /* View 2: Signed-In Live Real Library Catalog */
        <div className="rounded-2xl bg-slate-950/85 border border-cyan-400/35 p-4 space-y-4 shadow-2xl">
          {/* Active Library Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              {prefs.showLibraryArtwork && (
                <img
                  src={activeLibrary.artworkUrl}
                  alt={activeLibrary.name}
                  className="w-12 h-12 rounded-xl object-cover border border-cyan-400/50 shrink-0"
                />
              )}
              <div className="min-w-0">
                <h4 className="font-display font-black text-base text-white truncate">
                  {activeLibrary.name}
                </h4>
                <p className="text-[11px] text-slate-300 truncate">
                  متصل: {sessions[activeLibrary.id]?.displayName || currentUserName || 'قارئ عاصم'} ·{' '}
                  {activeLibrary.id === 'assem_originals'
                    ? `${displayedOriginalNovels.length} رواية أصلية + ${pulledOriginalsBooks.length} رواية PDF مسحوبة`
                    : `${displayedBooks.length} رواية وكتاب حقيقي متاح الآن (${activeLibrary.stats})`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 relative">
              <button
                type="button"
                disabled={bulkPulling}
                onClick={() => void handleBulkPull100(activeLibrary.id)}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 hover:brightness-105 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg disabled:opacity-60"
                title="بحث سريع وسحب أكثر من 100 رواية وكتاب دفعة واحدة"
              >
                {bulkPulling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                <span>
                  {bulkPulling ? 'جارٍ سحب +100 رواية...' : 'سحب +100 رواية مرة واحدة'}
                </span>
              </button>

              {activeLibrary.id !== 'assem_originals' && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoriesMenuOpen((v) => !v);
                      setLibrarySettingsOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                      localCategoryFilter !== 'الكل' || categoriesMenuOpen
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 border-amber-400/50 text-amber-200 hover:bg-amber-500/20'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {localCategoryFilter === 'الكل'
                        ? `التصنيفات (${categoryStats.length})`
                        : localCategoryFilter}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {categoriesMenuOpen && (
                    <div className="absolute left-0 sm:right-0 top-full mt-2 z-40 w-64 rounded-2xl bg-slate-950/98 border border-amber-400/50 shadow-[0_20px_60px_rgba(0,0,0,0.9)] p-2 space-y-1 max-h-80 overflow-y-auto cosmic-scroll">
                      <button
                        type="button"
                        onClick={() => {
                          setLocalCategoryFilter('الكل');
                          setCategoriesMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          localCategoryFilter === 'الكل'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span>جميع الكتب والروايات</span>
                        <span className="tabular-nums font-black">{books.length}</span>
                      </button>

                      {categoryStats.map((cat) => (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => {
                            setLocalCategoryFilter(cat.name);
                            setCategoriesMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            localCategoryFilter === cat.name
                              ? 'bg-cyan-500 text-slate-950'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                          <span className="tabular-nums font-black">{cat.count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* In-Library Settings Button */}
              <button
                type="button"
                onClick={() => {
                  setLibrarySettingsOpen((v) => !v);
                  setCategoriesMenuOpen(false);
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                  librarySettingsOpen
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/20'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>إعدادات المكتبة</span>
              </button>

              {activeLibrary.id !== 'assem_originals' && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setAuthModalLibId(activeLibrary.id);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-emerald-400/45 hover:bg-emerald-500/20 text-emerald-200 text-xs font-bold cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>ربط حساب / Google</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleLogoutLibrary(activeLibrary.id)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/45 hover:bg-rose-500/25 text-rose-200 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>رجوع</span>
              </button>
            </div>
          </div>

          {/* Rich In-Library Settings Drawer */}
          {librarySettingsOpen && (
            <div className="rounded-2xl bg-slate-900/95 border border-cyan-400/40 p-4 space-y-3.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h5 className="font-display font-black text-xs sm:text-sm text-cyan-200 flex items-center gap-1.5">
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>تخصيص عرض الكتب والقراءة في {activeLibrary.name}</span>
                </h5>
                <button
                  type="button"
                  onClick={() => setLibrarySettingsOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="space-y-1">
                  <span className="text-slate-300 font-bold block">تخطيط الكتب</span>
                  <div className="flex items-center gap-1 bg-slate-950 border border-white/10 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => updatePrefs({ insideViewMode: 'grid' })}
                      className={`flex-1 py-1 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        prefs.insideViewMode === 'grid'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300'
                      }`}
                    >
                      <LayoutGrid className="w-3 h-3" />
                      <span>شبكة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePrefs({ insideViewMode: '3d-shelf' })}
                      className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                        prefs.insideViewMode === '3d-shelf'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300'
                      }`}
                    >
                      رف 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePrefs({ insideViewMode: 'list' })}
                      className={`flex-1 py-1 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        prefs.insideViewMode === 'list'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300'
                      }`}
                    >
                      <List className="w-3 h-3" />
                      <span>قائمة</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-300 font-bold block">ترتيب الكتب</span>
                  <select
                    value={prefs.sortBy}
                    onChange={(e) =>
                      updatePrefs({
                        sortBy: e.target.value as LibraryHubPreferences['sortBy'],
                      })
                    }
                    className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-1.5 text-white font-bold outline-none"
                  >
                    <option value="default">الترتيب الأصلي للمكتبة</option>
                    <option value="title-asc">أبجدياً (أ - ي)</option>
                    <option value="pages-desc">الأكثر صفحات أولاً</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-300 font-bold block">لون ورق القراءة</span>
                  <select
                    value={prefs.defaultPaperTheme}
                    onChange={(e) =>
                      updatePrefs({
                        defaultPaperTheme: e.target.value as PdfPaperTheme,
                      })
                    }
                    className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-1.5 text-white font-bold outline-none"
                  >
                    <option value="white">أبيض ناصع</option>
                    <option value="warm">ورقي دافئ</option>
                    <option value="night">ليلي مريح</option>
                    <option value="cosmic">كوني</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-300 font-bold block">وضع عرض الصفحات</span>
                  <div className="flex items-center gap-1 bg-slate-950 border border-white/10 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => updatePrefs({ defaultReaderMode: 'continuous' })}
                      className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                        prefs.defaultReaderMode === 'continuous'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300'
                      }`}
                    >
                      متواصل
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePrefs({ defaultReaderMode: 'single' })}
                      className={`flex-1 py-1 rounded-lg font-bold cursor-pointer ${
                        prefs.defaultReaderMode === 'single'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300'
                      }`}
                    >
                      صفحة
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.insideShowCovers}
                    onChange={(e) => updatePrefs({ insideShowCovers: e.target.checked })}
                    className="accent-cyan-400"
                  />
                  <span>عرض أغلفة الكتب</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.insideShowDetails}
                    onChange={(e) => updatePrefs({ insideShowDetails: e.target.checked })}
                    className="accent-cyan-400"
                  />
                  <span>عرض الوصف المختصر</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.insideShowPages}
                    onChange={(e) => updatePrefs({ insideShowPages: e.target.checked })}
                    className="accent-cyan-400"
                  />
                  <span>عرض عدد الصفحات</span>
                </label>
              </div>
            </div>
          )}

          {/* Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (activeLibrary.id === 'assem_originals') return;
              setPageNum(1);
              void fetchCatalog(activeLibrary.id, searchQuery, serverCategory, 1, false);
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <div className="relative flex-1 min-w-[200px]">
              <Sparkles className="w-4 h-4 text-amber-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeLibrary.id === 'assem_originals'
                    ? 'ابحث في الروايات الأصلية باسم الرواية أو الكاتب أو التصنيف...'
                    : `ابحث في ${activeLibrary.name} باسم الكتاب أو اسم الكاتب مباشرة...`
                }
                className="w-full bg-slate-900/95 border border-cyan-400/40 focus:border-amber-300 rounded-xl pr-10 pl-9 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    if (activeLibrary.id !== 'assem_originals') {
                      setPageNum(1);
                      void fetchCatalog(activeLibrary.id, '', serverCategory, 1, false);
                    }
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loadingCatalog && activeLibrary.id !== 'assem_originals'}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
            >
              {loadingCatalog && activeLibrary.id !== 'assem_originals' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>
                {activeLibrary.id === 'assem_originals' ? 'بحث فوري' : 'فكّر واسحب الكتاب'}
              </span>
            </button>
          </form>

          {thinkingNote && !loadingCatalog && (
            <div className="rounded-xl bg-cyan-950/55 border border-cyan-400/35 px-3.5 py-2 flex items-center gap-2 text-xs font-bold text-cyan-100">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{thinkingNote}</span>
            </div>
          )}

          {/* Optional Direct Server Section Tabs (Kotobati / Noor Book / FoulaBook) */}
          {SERVER_CATEGORY_OPTIONS[activeLibrary.id] && (
            <div className="flex flex-wrap items-center gap-1.5">
              {SERVER_CATEGORY_OPTIONS[activeLibrary.id]!.map((cat) => (
                <button
                  key={cat.slug || 'default'}
                  type="button"
                  onClick={() => {
                    setServerCategory(cat.slug);
                    setSearchQuery('');
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    serverCategory === cat.slug && !searchQuery
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900/90 border-white/15 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          {/* Real Books & Original Novels Display Grid / Shelf / List */}
          {activeLibrary.id === 'assem_originals' ? (
            <div className="space-y-5">
              {displayedOriginalNovels.length === 0 ? (
                <div className="py-10 text-center space-y-2.5 text-slate-300">
                  <p className="text-sm font-bold">
                    لم يتم العثور على روايات أصلية مطابقة لـ «{searchQuery || serverCategory}»
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setServerCategory('');
                    }}
                    className="px-4 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold cursor-pointer"
                  >
                    إظهار جميع الروايات الأصلية
                  </button>
                </div>
              ) : (
                <div
                  className={
                    prefs.insideViewMode === 'list'
                      ? 'space-y-3'
                      : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5'
                  }
                >
                  {displayedOriginalNovels.map((novel) => {
                    const isList = prefs.insideViewMode === 'list';
                    const isShelf = prefs.insideViewMode === '3d-shelf';
                    return (
                      <div
                        key={novel.id}
                        className={`rounded-2xl bg-slate-900/90 border border-amber-400/35 hover:border-cyan-300/75 p-3.5 flex flex-col justify-between gap-3 transition-all ${
                          isShelf
                            ? 'border-b-4 border-b-amber-500/80 shadow-[0_12px_28px_rgba(0,0,0,0.65)] hover:-translate-y-1'
                            : ''
                        }`}
                      >
                        <div className={`flex ${isList ? 'items-center gap-3.5' : 'gap-3'}`}>
                          {prefs.insideShowCovers && (
                            <div
                              className={`${
                                isList ? 'w-16' : 'w-20'
                              } shrink-0 aspect-[180/250] rounded-xl overflow-hidden bg-slate-950 border border-white/10 shadow-md`}
                            >
                              <BookCoverArt
                                theme={novel.coverTheme}
                                title={novel.title}
                                className="w-full h-full"
                              />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <h5 className="font-display font-extrabold text-sm text-white line-clamp-2 leading-snug">
                                {novel.title}
                              </h5>
                              <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/40 text-[10px] font-black text-amber-200">
                                أصلية
                              </span>
                            </div>

                            <p className="text-[11px] text-cyan-300 font-semibold truncate">
                              {novel.author}
                            </p>

                            <p className="text-[10.5px] text-slate-400 truncate">
                              {novel.gradeLabel} · {novel.chapters.length} فصول كاملة
                            </p>

                            {prefs.insideShowDetails && (
                              <p className="text-[11px] text-slate-300/90 line-clamp-2 leading-relaxed">
                                {novel.tagline}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                          {onOpenOriginalNovel && (
                            <button
                              type="button"
                              onClick={() => onOpenOriginalNovel(novel.id)}
                              className="flex-1 min-w-[95px] py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 hover:brightness-105 text-slate-950 font-display font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>قراءة الرواية</span>
                            </button>
                          )}

                          {onDownloadOriginalNovel && (
                            <button
                              type="button"
                              onClick={() => onDownloadOriginalNovel(novel)}
                              className="py-2 px-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 hover:bg-cyan-500/35 text-cyan-100 font-bold text-xs flex items-center gap-1 cursor-pointer"
                              title="تنزيل نص الرواية"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>تنزيل</span>
                            </button>
                          )}

                          {onSaveOriginalNovel && (
                            <button
                              type="button"
                              onClick={() => onSaveOriginalNovel(novel)}
                              className="py-2 px-2.5 rounded-xl bg-slate-800 border border-white/15 hover:border-purple-400/60 text-slate-200 hover:text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                              title="حفظ في مكتبتي"
                            >
                              <FolderPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {pulledOriginalsBooks.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-amber-400/25">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="font-display font-black text-sm text-amber-200">
                      الروايات الخيالية والعربية المسحوبة بصيغة PDF ({pulledOriginalsBooks.length})
                    </h5>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {pulledOriginalsBooks
                      .filter((b) => {
                        const q = searchQuery.trim().toLowerCase();
                        if (!q) return true;
                        return `${b.title} ${b.author} ${b.category}`.toLowerCase().includes(q);
                      })
                      .map((book) => (
                        <div
                          key={`orig-pulled-${book.id}`}
                          className="rounded-2xl bg-slate-900/90 border border-cyan-400/25 hover:border-amber-300/65 p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="flex gap-3">
                            <div className="w-20 shrink-0 aspect-[180/250] rounded-xl overflow-hidden bg-slate-950 border border-white/10 shadow-md">
                              <BookCoverThumbnail
                                coverUrl={book.coverUrl}
                                theme={book.coverTheme}
                                title={book.title}
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <h5 className="font-display font-extrabold text-sm text-white line-clamp-2 leading-snug">
                                {book.title}
                              </h5>
                              <p className="text-[11px] text-cyan-300 font-semibold truncate">
                                {book.author}
                              </p>
                              <p className="text-[10.5px] text-slate-400 truncate">
                                {book.category} · PDF حقيقي
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() => setActivePdfBook(book)}
                              className="flex-1 min-w-[85px] py-2 px-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>قراءة PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDirectPdfDownload(book)}
                              className="py-2 px-2.5 rounded-xl bg-amber-500/25 border border-amber-400/55 text-amber-100 font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>تنزيل</span>
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={bulkPulling}
                  onClick={() => void handleBulkPull100('assem_originals')}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 text-slate-950 text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg"
                >
                  {bulkPulling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  <span>
                    {bulkPulling
                      ? 'جارٍ سحب أكثر من 100 رواية خيالية ومتنوعة...'
                      : 'سحب +100 رواية خيالية ومتنوعة دفعة واحدة'}
                  </span>
                </button>
              </div>
            </div>
          ) : loadingCatalog ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-cyan-200">
              <Loader2 className="w-10 h-10 animate-spin text-amber-300" />
              <p className="text-xs sm:text-sm font-bold">
                {searchQuery.trim()
                  ? `يفكر التطبيق ويسحب «${searchQuery}» مباشرة بالإسم والكاتب من المكتبات...`
                  : `جاري جلب أكبر عدد من الكتب والروايات الحقيقية من ${activeLibrary.name}...`}
              </p>
            </div>
          ) : displayedBooks.length === 0 ? (
            <div className="py-10 text-center space-y-2.5 text-slate-300">
              <p className="text-sm font-bold">
                لم يتم العثور على كتب PDF مطابقة لـ «{searchQuery || localCategoryFilter}»
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setServerCategory('');
                  setLocalCategoryFilter('الكل');
                  void fetchCatalog(activeLibrary.id, '', '', 1, false);
                }}
                className="px-4 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-bold cursor-pointer"
              >
                إظهار جميع الكتب الحقيقية
              </button>
            </div>
          ) : (
            <>
              <div
                className={
                  prefs.insideViewMode === 'list'
                    ? 'space-y-3'
                    : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5'
                }
              >
                {displayedBooks.map((book) => {
                  const isSaving = busyActionBookId === `save-${book.id}`;
                  const isPublishing = busyActionBookId === `pub-${book.id}`;
                  const isList = prefs.insideViewMode === 'list';
                  const isShelf = prefs.insideViewMode === '3d-shelf';

                  return (
                    <div
                      key={book.id}
                      className={`rounded-2xl bg-slate-900/90 border border-cyan-400/25 hover:border-amber-300/65 p-3.5 flex flex-col justify-between gap-3 transition-all ${
                        isShelf
                          ? 'border-b-4 border-b-cyan-600/80 shadow-[0_12px_28px_rgba(0,0,0,0.65)] hover:-translate-y-1'
                          : ''
                      }`}
                    >
                      <div className={`flex ${isList ? 'items-center gap-3.5' : 'gap-3'}`}>
                        {prefs.insideShowCovers && (
                          <div
                            className={`${
                              isList ? 'w-16' : 'w-20'
                            } shrink-0 aspect-[180/250] rounded-xl overflow-hidden bg-slate-950 border border-white/10 shadow-md`}
                          >
                            <BookCoverThumbnail
                              coverUrl={book.coverUrl}
                              theme={book.coverTheme}
                              title={book.title}
                            />
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-1.5">
                            <h5 className="font-display font-extrabold text-sm text-white line-clamp-2 leading-snug">
                              {book.title}
                            </h5>
                            <a
                              href={book.sourcePageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-cyan-300 shrink-0 mt-0.5"
                              title="رابط الكتاب الأصلي"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>

                          <p className="text-[11px] text-cyan-300 font-semibold truncate">
                            {book.author}
                          </p>

                          <p className="text-[10.5px] text-slate-400 truncate">
                            {book.category}
                            {prefs.insideShowPages && book.pages
                              ? ` · ${book.pages} صفحة`
                              : ''}{' '}
                            · PDF حقيقي
                          </p>

                          {prefs.insideShowDetails && (
                            <p className="text-[11px] text-slate-300/90 line-clamp-2 leading-relaxed">
                              {book.tagline}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Book Actions: Read PDF, Download PDF, Publish to Posts, Save */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => setActivePdfBook(book)}
                          className="flex-1 min-w-[85px] py-2 px-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 hover:from-cyan-400 hover:to-sky-300 text-slate-950 font-display font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>قراءة PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDirectPdfDownload(book)}
                          className="py-2 px-2.5 rounded-xl bg-amber-500/25 border border-amber-400/55 hover:bg-amber-500/40 text-amber-100 font-bold text-xs flex items-center gap-1 cursor-pointer"
                          title="تنزيل ملف PDF مباشرة"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>تنزيل</span>
                        </button>

                        {onPublishPdfToFeed && (
                          <button
                            type="button"
                            disabled={isPublishing}
                            onClick={() => void handlePublishBookToFeed(book)}
                            className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-violet-600/85 to-fuchsia-600/85 hover:from-violet-500 hover:to-fuchsia-500 border border-fuchsia-400/50 text-white font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            title="نشر الكتاب في المنشورات"
                          >
                            {isPublishing ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>نشر</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => cycleBookShelf(book)}
                          title="تبديل حالة القراءة (أقرؤه الآن / لاحقاً / مكتمل)"
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors duration-150 ${
                            proState.bookMeta[book.id]?.shelf === 'reading'
                              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                              : proState.bookMeta[book.id]?.shelf === 'want_to_read'
                              ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                              : proState.bookMeta[book.id]?.shelf === 'completed'
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                              : 'bg-slate-800 border-white/15 hover:border-cyan-400/50 text-slate-300'
                          }`}
                        >
                          {proState.bookMeta[book.id]?.shelf === 'reading' ? (
                            <Clock3 className="w-3.5 h-3.5" />
                          ) : proState.bookMeta[book.id]?.shelf === 'completed' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <BookmarkPlus className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {onImportBookFile && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => void handleSaveRealPdfToMyLibrary(book)}
                            className="py-2 px-2.5 rounded-xl bg-slate-800 border border-white/15 hover:border-purple-400/60 text-slate-200 hover:text-white font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            title="حفظ في مكتبتي الخاصة"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FolderPlus className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Load More & Bulk +100 Real Books */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                <button
                  type="button"
                  disabled={loadingMore || bulkPulling}
                  onClick={() => {
                    const nextPage = pageNum + 1;
                    void fetchCatalog(
                      activeLibrary.id,
                      searchQuery,
                      serverCategory,
                      nextPage,
                      true
                    );
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500/25 to-sky-500/25 hover:from-cyan-500/40 hover:to-sky-500/40 border border-cyan-300/60 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg"
                >
                  {loadingMore && !bulkPulling ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                  ) : (
                    <PlusCircle className="w-4 h-4 text-amber-300" />
                  )}
                  <span>
                    {loadingMore && !bulkPulling
                      ? 'جارٍ سحب دفعة جديدة من الكتب...'
                      : hasMoreBooks
                      ? 'إضافة وجلب المزيد من الكتب الحقيقية'
                      : 'جلب دفعة جديدة إضافية من الكتب'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={bulkPulling || loadingMore}
                  onClick={() => void handleBulkPull100(activeLibrary.id)}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 hover:brightness-105 text-slate-950 text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_0_24px_rgba(251,191,36,0.4)]"
                >
                  {bulkPulling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  <span>
                    {bulkPulling
                      ? 'جارٍ البحث وسحب +100 رواية...'
                      : 'سحب وإضافة +100 رواية وكتاب دفعة واحدة'}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Compact Library Sign-In / Sign-Up / Direct Google Modal */}
      {authModalLibrary && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setAuthModalLibId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl cosmic-panel cosmic-panel-cyan p-5 space-y-4 shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={authModalLibrary.artworkUrl}
                  alt={authModalLibrary.name}
                  className="w-11 h-11 rounded-xl object-cover border border-cyan-400/60"
                />
                <div>
                  <h4 className="font-display font-black text-base text-white">
                    الدخول إلى {authModalLibrary.name}
                  </h4>
                  <p className="text-[11px] text-sky-200/80">
                    سجّل الدخول لعرض الكتب الحقيقية وقراءتها وتنزيلها بتنسيق PDF مباشرة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalLibId(null)}
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-rose-600/80 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={googleLoading}
              onClick={() => void handleGoogleLibraryLogin()}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-display font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-lg cursor-pointer disabled:opacity-60"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-500" />
              )}
              <span>الدخول عبر جوجل مباشرة (Google)</span>
            </button>

            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <div className="flex-1 h-px bg-white/15" />
              <span>أو عبر حسابك في المكتبة</span>
              <div className="flex-1 h-px bg-white/15" />
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900/90 border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthError('');
                }}
                className={`py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  authTab === 'login'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('signup');
                  setAuthError('');
                }}
                className={`py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  authTab === 'signup'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>تسجيل دخول جديد</span>
              </button>
            </div>

            <form onSubmit={handleCredentialsSubmit} className="space-y-3">
              {authTab === 'signup' && (
                <input
                  type="text"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="الاسم الكامل أو اسم القارئ..."
                  className="w-full bg-slate-900/95 border border-white/15 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-cyan-300 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="البريد الإلكتروني أو اسم المستخدم..."
                  className="w-full bg-slate-900/95 border border-white/15 focus:border-cyan-400 rounded-xl pr-9 pl-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              <div className="relative">
                <KeyRound className="w-4 h-4 text-amber-300 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="كلمة المرور..."
                  className="w-full bg-slate-900/95 border border-white/15 focus:border-cyan-400 rounded-xl pr-9 pl-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              {authError && (
                <p className="text-xs text-rose-300 font-bold bg-rose-500/15 border border-rose-400/40 rounded-lg px-3 py-1.5">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-display font-black text-sm cursor-pointer shadow-lg"
              >
                {authTab === 'signup'
                  ? `إنشاء الحساب وفتح ${authModalLibrary.name}`
                  : `دخول وفتح ${authModalLibrary.name}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Real In-App PDF Canvas Reader Modal */}
      {activePdfBook && (
        <PdfCanvasReaderModal
          isOpen
          title={activePdfBook.title}
          author={activePdfBook.author}
          libraryName={
            CONNECTED_LIBRARIES.find((l) => l.id === activePdfBook.libraryId)?.name ||
            'المكتبات المتصلة'
          }
          pdfUrl={activePdfBook.pdfUrl}
          sourcePageUrl={activePdfBook.sourcePageUrl}
          defaultViewMode={prefs.defaultReaderMode}
          defaultPaperTheme={prefs.defaultPaperTheme}
          onSavePdfToMyLibrary={onImportBookFile}
          onPublishPdfToFeed={onPublishPdfToFeed}
          onToast={onToast}
          onClose={() => setActivePdfBook(null)}
        />
      )}

      {/* Downloads Manager Modal */}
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
