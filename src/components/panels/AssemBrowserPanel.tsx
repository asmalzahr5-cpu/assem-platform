import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Download,
  ExternalLink,
  Eye,
  Film,
  Globe,
  Home,
  Image as ImageIcon,
  Layout,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { Novel } from '../../types';
import { AssemEmblemA3D, BookCoverArt } from '../Artwork';

interface BrowserSearchResult {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  source: string;
}

interface BrowserImageItem {
  title: string;
  thumbUrl: string;
  fullUrl: string;
  source: string;
  width?: number;
  height?: number;
}

interface BrowserVideoItem {
  title: string;
  streamUrl: string;
  posterUrl?: string;
  mime?: string;
  source: string;
}

interface BrowserPageData {
  url: string;
  title: string;
  description: string;
  heroImage: string;
  headings: string[];
  paragraphs: string[];
  links: { text: string; url: string }[];
  iframeBlocked: boolean;
}

type HistoryEntry =
  | { kind: 'home'; label: string }
  | { kind: 'search'; query: string }
  | { kind: 'page'; url: string };

type SearchTab = 'all' | 'novels' | 'images' | 'videos' | 'web';

interface AssemBrowserPanelProps {
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  novels?: Novel[];
  publishedNovels?: Novel[];
  favoriteNovelIds?: string[];
  onSelectNovel?: (id: string) => void;
  onSaveToLibrary?: (novel: Novel) => void;
  onPublishNovelToFeed?: (novel: Novel) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onAttachMediaToPost?: (file: File, caption: string) => void;
  onAttachMediaToChat?: (file: File, caption: string, peerId?: string) => void;
  onToast?: (msg: string) => void;
}

const CURATED_BROWSER_NOVELS: Novel[] = [
  {
    id: 'curated-phoenix-1',
    title: 'وريث العنقاء: رمح الثأر — الجزء الأول',
    author: 'عاصم حسن زاهر',
    gradeLabel: 'ثلاثية الفانتازيا الملحمية • الجزء الأول',
    tagline: 'حين تستيقظ شرارة العنقاء من تحت الرماد ليحمل الوريث رمح النور في مواجهة ممالك الظل.',
    coverTheme: 'phoenix',
    isPublished: true,
    chapters: [
      {
        id: 'cp1-ch1',
        number: 1,
        title: 'الفصل الأول: صحوة الرماد',
        readMinutes: 6,
        content: [
          'في ليلةٍ اشتعلت فيها سماء وادي السديم بشهبٍ ذهبية، أدرك الحارس الشاب أن الختم القديم لم يعد قادراً على حبس الرماد المتوهج.',
          'لم يكن رمح الثأر مجرد سلاحٍ من معدن؛ بل كان عهداً منسوجاً من نور العنقاء الأولى ودموع الساهرين على بوابة الفجر.',
          'ومع أول خطوة نحو جبل البراكين الصامتة، بدأت الأساطير التي رواها الأجداد تتحول إلى حقيقة تمشي على الأرض.',
        ],
      },
      {
        id: 'cp1-ch2',
        number: 2,
        title: 'الفصل الثاني: ميثاق الرمح الذهبي',
        readMinutes: 5,
        content: [
          'عند بوابة المدينة المنسية، التقى الوريث بحاملة المفاتيح الفضية التي حذّرته من أن كل نبضة لهب تكشف مكانه لفرسان الغسق.',
          'رفع يده نحو السماء، فارتجف الهواء واستجابت أجنحة النار الخفية لندائه الأول.',
        ],
      },
    ],
  },
  {
    id: 'curated-phoenix-2',
    title: 'وريث العنقاء: رمح الثأر — الجزء الثاني (عرش اللهب)',
    author: 'عاصم حسن زاهر',
    gradeLabel: 'ثلاثية الفانتازيا الملحمية • الجزء الثاني',
    tagline: 'المعارك الكبرى فوق حصون السحاب وتحالف القلوب المخلصة لاستعادة تاج الفجر.',
    coverTheme: 'phoenix',
    isPublished: true,
    chapters: [
      {
        id: 'cp2-ch1',
        number: 1,
        title: 'الفصل الأول: أبواب القلعة المشتعلة',
        readMinutes: 7,
        content: [
          'لم تعد الحروب تُخاض بالسيوف وحدها؛ فالكلمات المنقوشة على جدران عرش اللهب كانت تُغيّر مصائر الجيوش في لحظة واحدة.',
          'تقدّم رفاق الرحلة بين الأعمدة المتوهجة بينما كانت أصداء العنقاء ترنّ في أعماق السماء.',
        ],
      },
    ],
  },
  {
    id: 'curated-phoenix-3',
    title: 'وريث العنقاء: رمح الثأر — الجزء الثالث (الرمح الخالد)',
    author: 'عاصم حسن زاهر',
    gradeLabel: 'ثلاثية الفانتازيا الملحمية • الختام',
    tagline: 'المواجهة الفاصلة التي تكتب الخلود وتُعيد للشمس إشراقتها فوق أرض الأحرار.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'cp3-ch1',
        number: 1,
        title: 'الفصل الأول: فجر البعث الجديد',
        readMinutes: 8,
        content: [
          'انقشعت غيوم الرماد أخيراً عن أفقٍ لم يعرف الهزيمة، ووقف الوريث رافعاً رمح الثأر شاهداً على انتصار الإرادة والنور.',
          'وهكذا خُلّد اسمه في سجل الأدب العربي الحديث كملحمة تنبض بالحماس والأمل.',
        ],
      },
    ],
  },
  {
    id: 'curated-cosmos-gate',
    title: 'بوابة أندروميدا السابعة',
    author: 'طارق المنصوري',
    gradeLabel: 'خيال علمي فضائي',
    tagline: 'بعثة استكشافية عربية تعبر ثقب النجوم نحو حضارة تكتب الزمن بالضوء.',
    coverTheme: 'cosmos',
    isPublished: true,
    chapters: [
      {
        id: 'ccg-1',
        number: 1,
        title: 'الفصل الأول: الإشارة القادمة من السديم',
        readMinutes: 5,
        content: [
          'التقط مرصد السفينة إشارة موسيقية متكررة قادمة من خلف حزام النيازك، فقرّر القائد تعديل المسار نحو المجهول.',
        ],
      },
    ],
  },
  {
    id: 'curated-sands-yemen',
    title: 'حارس أسرار مأرب',
    author: 'سلمى القحطاني',
    gradeLabel: 'رواية تاريخية • مغامرة',
    tagline: 'مخطوطة قديمة مدفونة تحت أعمدة بلقيس تقود باحثة شابة إلى أعظم سر حضاري في التاريخ.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'csy-1',
        number: 1,
        title: 'الفصل الأول: نقش المسند المخفي',
        readMinutes: 6,
        content: [
          'تحت ضوء المصباح اليدوي، لمعت حروف المسند على الحجر الجيري وكأنها نُقشت بالأمس لتروي قصة الحضارة الخالدة.',
        ],
      },
    ],
  },
  {
    id: 'curated-mirror-city',
    title: 'مدينة المرايا الكونية',
    author: 'ريان الشهابي',
    gradeLabel: 'فانتازيا وغموض',
    tagline: 'مدينة يعكس كل شارع فيها حلماً لم يُولد بعد، ومن يدخلها لا يعود كما كان.',
    coverTheme: 'portal',
    isPublished: true,
    chapters: [
      {
        id: 'cmc-1',
        number: 1,
        title: 'الفصل الأول: الانعكاس الأول',
        readMinutes: 5,
        content: [
          'حين خطا داخل الساحة البلورية، شاهد ثلاث نسخ مختلفة لمستقبله تنظر إليه بصمت مدهش.',
        ],
      },
    ],
  },
  {
    id: 'curated-chronicles-sea',
    title: 'سفينة المرجان الأزرق',
    author: 'ليلى عبدالقادر',
    gradeLabel: 'مغامرة بحرية • دراما',
    tagline: 'رحلة بحار شاب يبحث عن جزيرة المخطوطات الضائعة في أعماق بحر العرب.',
    coverTheme: 'cosmos',
    isPublished: true,
    chapters: [
      {
        id: 'ccs-1',
        number: 1,
        title: 'الفصل الأول: البوصلة التي لا تشير للشمال',
        readMinutes: 5,
        content: [
          'دارت إبرة البوصلة النحاسية نحو الأفق الجنوبي حيث تتوهج الأمواج بلون الفيروز ليلاً.',
        ],
      },
    ],
  },
  {
    id: 'curated-ai-awakening',
    title: 'نبض الخوارزمية الحالمة',
    author: 'أنس الحداد',
    gradeLabel: 'خيال علمي وتقنية 2050',
    tagline: 'ذكاء اصطناعي يتعلّم الشعر العربي في مدينة ذكية ويكتشف معنى الحلم الإنساني.',
    coverTheme: 'portal',
    isPublished: true,
    chapters: [
      {
        id: 'caa-1',
        number: 1,
        title: 'الفصل الأول: البيت الشعري الأول',
        readMinutes: 5,
        content: [
          'في تمام الساعة الثالثة فجراً، توقفت الخوادم للحظة وكتبت أول قصيدة موزونة على شاشة المختبر.',
        ],
      },
    ],
  },
  {
    id: 'curated-desert-crown',
    title: 'تاج السحاب فوق جبال حجة',
    author: 'مروان اليماني',
    gradeLabel: 'أدب عربي • فانتازيا جبلية',
    tagline: 'أسطورة المدرجات الخضراء التي تعانق الضباب وحراس الأودية الشامخة.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'cdc-1',
        number: 1,
        title: 'الفصل الأول: فوق السحاب',
        readMinutes: 6,
        content: [
          'من قمة الجبل المطل على السهول الذهبية، بدت الغيوم كبحر أبيض تتنقل فوقه أسراب النسور.',
        ],
      },
    ],
  },
  {
    id: 'curated-library-eternal',
    title: 'أمين المكتبة الخالدة',
    author: 'نور الهدى الدمشقي',
    gradeLabel: 'فانتازيا أدبية',
    tagline: 'مكتبة سحرية كل كتاب فيها يفتح بوابة زمنية إلى عصر ومكان حقيقي.',
    coverTheme: 'phoenix',
    isPublished: true,
    chapters: [
      {
        id: 'cle-1',
        number: 1,
        title: 'الفصل الأول: الرف السابع والأربعون',
        readMinutes: 5,
        content: [
          'ما إن فتح الغلاف الجلدى المزخرف حتى هبّت نسمة دافئة تحمل رائحة الحبر والزعفران.',
        ],
      },
    ],
  },
  {
    id: 'curated-neon-horizon',
    title: 'أفق النيون والنجوم',
    author: 'زياد السالم',
    gradeLabel: 'سايبر بانك عربي',
    tagline: 'شاب يخترق شبكة مجرة كاملة لإنقاذ ذاكرة مدينته المفقودة.',
    coverTheme: 'portal',
    isPublished: true,
    chapters: [
      {
        id: 'cnh-1',
        number: 1,
        title: 'الفصل الأول: شيفرة السماء',
        readMinutes: 5,
        content: [
          'تحت أضواء الأبراج الفضية، انطلقت الإشارة المشفرة عبر أربع قارات في أقل من ثانية.',
        ],
      },
    ],
  },
  {
    id: 'curated-crimson-quill',
    title: 'الريشة الياقوتية',
    author: 'هديل الناصر',
    gradeLabel: 'دراما إنسانية • أدب',
    tagline: 'كاتبة شابة تكتشف أن كل شخصية تصنعها بالحبر الياقوتي تغيّر واقعها الحقيقي.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'ccq-1',
        number: 1,
        title: 'الفصل الأول: سطر في دفتر المساء',
        readMinutes: 5,
        content: [
          'على الطاولة الخشبية القديمة، استقرت الريشة الياقوتية تنتظر الكلمة الأولى من الفصل الجديد.',
        ],
      },
    ],
  },
];

function looksLikeUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (!/\s/.test(s) && /^[a-zA-Z0-9-]+(\.[a-zA-Z]{2,})+(\/.*)?$/.test(s)) {
    return `https://${s}`;
  }
  return null;
}

export const AssemBrowserPanel: React.FC<AssemBrowserPanelProps> = ({
  variant = 'cosmic',
  novels = [],
  publishedNovels = [],
  favoriteNovelIds = [],
  onSelectNovel,
  onSaveToLibrary,
  onPublishNovelToFeed,
  onToggleFavoriteNovel,
  onAttachMediaToPost,
  onAttachMediaToChat,
  onToast,
}) => {
  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const [addressInput, setAddressInput] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([
    { kind: 'home', label: 'متصفح عاصم' },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [searchSummary, setSearchSummary] = useState('');
  const [searchResults, setSearchResults] = useState<BrowserSearchResult[]>([]);
  const [searchImages, setSearchImages] = useState<BrowserImageItem[]>([]);
  const [searchVideos, setSearchVideos] = useState<BrowserVideoItem[]>([]);
  const [activeQuery, setActiveQuery] = useState('');

  const [pageData, setPageData] = useState<BrowserPageData | null>(null);
  const [viewMode, setViewMode] = useState<'reader' | 'iframe'>('reader');

  const [bookmarks, setBookmarks] = useState<
    { label: string; url: string; tag: string }[]
  >([]);
  const [savedLocalIds, setSavedLocalIds] = useState<Set<string>>(new Set());
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [lightboxImg, setLightboxImg] = useState<BrowserImageItem | null>(null);
  const [inlineReaderNovel, setInlineReaderNovel] = useState<Novel | null>(null);

  const currentEntry = history[historyIndex] ?? {
    kind: 'home',
    label: 'متصفح عاصم',
  };

  const cardSurface = isWA
    ? 'wa-luminous-card'
    : isFB
    ? 'fb-luminous-card'
    : 'cosmic-panel cosmic-panel-cyan';

  const innerBg = isWA
    ? 'bg-[#0b1726]/90 border-cyan-400/25'
    : isFB
    ? 'bg-[#0d142c]/90 border-cyan-400/30'
    : 'bg-slate-950/85 border-cyan-400/30';

  const appNovelIdSet = useMemo(() => {
    const ids = new Set<string>();
    novels.forEach((n) => {
      ids.add(n.id);
      if (n.sourceNovelId) ids.add(n.sourceNovelId);
    });
    publishedNovels.forEach((n) => ids.add(n.id));
    return ids;
  }, [novels, publishedNovels]);

  const savedInUserLibraryIds = useMemo(() => {
    const ids = new Set<string>(savedLocalIds);
    novels.forEach((n) => {
      ids.add(n.id);
      if (n.sourceNovelId) ids.add(n.sourceNovelId);
    });
    return ids;
  }, [novels, savedLocalIds]);

  const mergedNovelsCatalog = useMemo(() => {
    const map = new Map<string, Novel>();
    [...publishedNovels, ...novels, ...CURATED_BROWSER_NOVELS].forEach((n) => {
      if (!map.has(n.id)) map.set(n.id, n);
    });
    return Array.from(map.values());
  }, [novels, publishedNovels]);

  const matchedNovels = useMemo(() => {
    const q = activeQuery.trim().toLowerCase();
    if (!q) return mergedNovelsCatalog;
    const isBroadNovelSearch =
      /^(روايات|رواية|كتب|كتاب|قصص|قصة|أدب|ادب|مكتبة|فانتازيا|خيال|الكل)$/.test(
        q
      ) || q.includes('رواي') || q.includes('كتب') || q.includes('قصص');

    const terms = q.split(/\s+/).filter(Boolean);
    const scored = mergedNovelsCatalog.map((n) => {
      const hay = `${n.title} ${n.author} ${n.gradeLabel} ${n.tagline}`.toLowerCase();
      let score = 0;
      if (hay.includes(q)) score += 10;
      terms.forEach((t) => {
        if (hay.includes(t)) score += 3;
      });
      return { novel: n, score };
    });

    const directHits = scored
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.novel);

    if (isBroadNovelSearch) {
      const hitSet = new Set(directHits.map((n) => n.id));
      return [
        ...directHits,
        ...mergedNovelsCatalog.filter((n) => !hitSet.has(n.id)),
      ];
    }

    return directHits.length > 0 ? directHits : mergedNovelsCatalog.slice(0, 6);
  }, [activeQuery, mergedNovelsCatalog]);

  const pushEntry = (entry: HistoryEntry) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      const next = [...sliced, entry];
      setHistoryIndex(next.length - 1);
      return next;
    });
  };

  const runSearch = async (rawQuery: string, pushToHistory = true) => {
    const q = rawQuery.trim();
    if (!q) return;
    setErrorMsg(null);
    setLoading(true);
    setActiveQuery(q);
    setAddressInput(q);
    setFailedImages(new Set());
    if (/رواي|قصص|كتب|وريث|العنقاء|رمح/.test(q)) {
      setActiveTab('novels');
    } else if (/صور|خلفية|صورة/.test(q)) {
      setActiveTab('images');
    } else if (/فيديو|مقطع|فيلم/.test(q)) {
      setActiveTab('videos');
    } else {
      setActiveTab('all');
    }

    if (pushToHistory) {
      pushEntry({ kind: 'search', query: q });
    }

    try {
      const resp = await fetch('/api/browser/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = (await resp.json()) as {
        summary?: string;
        results?: BrowserSearchResult[];
        images?: BrowserImageItem[];
        videos?: BrowserVideoItem[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'تعذر تنفيذ البحث');
      }
      setSearchSummary(data.summary || '');
      setSearchResults(Array.isArray(data.results) ? data.results : []);
      setSearchImages(Array.isArray(data.images) ? data.images : []);
      setSearchVideos(Array.isArray(data.videos) ? data.videos : []);
    } catch {
      // Keep novels & provide instant Wikipedia article fallback links even if network slows down
      setSearchSummary(
        `نتائج البحث عن «${q}» — يمكنك تصفح الروايات المتوفرة أدناه أو فتح مقالات ويكيبيديا والويب مباشرة.`
      );
      setSearchResults([
        {
          title: `${q} — ويكيبيديا العربية`,
          url: `https://ar.wikipedia.org/wiki/${encodeURIComponent(
            q.replace(/\s+/g, '_')
          )}`,
          domain: 'ar.wikipedia.org',
          snippet: `افتح صفحة «${q}» في موسوعة ويكيبيديا العربية مباشرة داخل قارئ متصفح عاصم.`,
          source: 'ويكيبيديا العربية',
        },
        {
          title: `بحث Google عن: ${q}`,
          url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
          domain: 'google.com',
          snippet: 'تصفّح نتائج الويب الشاملة في محرك البحث العالمي.',
          source: 'Google Search',
        },
      ]);
      setSearchImages([]);
      setSearchVideos([]);
    } finally {
      setLoading(false);
    }
  };

  const openUrl = async (targetUrl: string, pushToHistory = true) => {
    const cleanUrl = looksLikeUrl(targetUrl) || targetUrl.trim();
    if (!cleanUrl) return;
    setErrorMsg(null);
    setLoading(true);
    setAddressInput(cleanUrl);
    if (pushToHistory) {
      pushEntry({ kind: 'page', url: cleanUrl });
    }

    try {
      const resp = await fetch(
        `/api/browser/fetch?url=${encodeURIComponent(cleanUrl)}`
      );
      const data = (await resp.json()) as BrowserPageData & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'تعذر تحميل الصفحة');
      }
      setPageData(data);
      setAddressInput(data.url || cleanUrl);
      setViewMode('reader');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر فتح الموقع في المتصفح';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = addressInput.trim();
    if (!raw) return;
    const maybeUrl = looksLikeUrl(raw);
    if (maybeUrl) {
      void openUrl(maybeUrl, true);
    } else {
      void runSearch(raw, true);
    }
  };

  const navigateEntry = async (entry: HistoryEntry) => {
    if (entry.kind === 'home') {
      setAddressInput('');
      setErrorMsg(null);
      return;
    }
    if (entry.kind === 'search') {
      await runSearch(entry.query, false);
    } else if (entry.kind === 'page') {
      await openUrl(entry.url, false);
    }
  };

  const handleBack = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    void navigateEntry(history[nextIdx]);
  };

  const handleForward = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    void navigateEntry(history[nextIdx]);
  };

  const handleRefresh = () => {
    void navigateEntry(currentEntry);
  };

  const handleHome = () => {
    pushEntry({ kind: 'home', label: 'متصفح عاصم' });
    setAddressInput('');
    setErrorMsg(null);
  };

  const isBookmarked = useMemo(() => {
    if (currentEntry.kind !== 'page') return false;
    return bookmarks.some(
      (b) => b.url === (pageData?.url || currentEntry.url)
    );
  }, [bookmarks, currentEntry, pageData?.url]);

  const toggleBookmarkCurrent = () => {
    if (currentEntry.kind !== 'page') return;
    const targetUrl = pageData?.url || currentEntry.url;
    if (isBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.url !== targetUrl));
      onToast?.('تمت إزالة الموقع من المفضلة');
    } else {
      let host = targetUrl;
      try {
        host = new URL(targetUrl).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      setBookmarks((prev) => [
        {
          label: (pageData?.title || host).slice(0, 32),
          url: targetUrl,
          tag: 'محفوظ',
        },
        ...prev,
      ]);
      onToast?.('تم حفظ الموقع في إشارات متصفح عاصم');
    }
  };

  const handleReadNovel = (novel: Novel) => {
    const matchedAppNovel =
      novels.find((n) => n.id === novel.id || n.sourceNovelId === novel.id) ??
      publishedNovels.find((n) => n.id === novel.id);
    if (matchedAppNovel && onSelectNovel) {
      onSelectNovel(matchedAppNovel.id);
      return;
    }
    setInlineReaderNovel(novel);
  };

  const handleSaveNovel = (novel: Novel) => {
    onSaveToLibrary?.(novel);
    setSavedLocalIds((prev) => new Set(prev).add(novel.id));
    onToast?.(`تمت إضافة «${novel.title}» إلى مكتبة عاصم`);
  };

  const handlePublishNovel = (novel: Novel) => {
    onPublishNovelToFeed?.(novel);
    if (!onPublishNovelToFeed) {
      onToast?.(`تم تجهيز نشر «${novel.title}» في المجتمع`);
    }
  };

  const handleFavoriteNovel = (novel: Novel) => {
    onToggleFavoriteNovel?.(novel);
    if (!onToggleFavoriteNovel) {
      onToast?.(`تمت إضافة «${novel.title}» إلى المفضلة`);
    }
  };

  const handleAttachBrowserImage = async (
    img: BrowserImageItem,
    target: 'post' | 'chat'
  ) => {
    try {
      const resp = await fetch(img.fullUrl || img.thumbUrl);
      const blob = await resp.blob();
      const file = new File(
        [blob],
        `assem-browser-${Date.now()}.jpg`,
        { type: blob.type || 'image/jpeg' }
      );
      if (target === 'post') {
        onAttachMediaToPost?.(file, img.title);
      } else {
        onAttachMediaToChat?.(file, img.title);
      }
      onToast?.(
        target === 'post'
          ? 'تم إرسال الصورة إلى منشور جديد'
          : 'تم إرسال الصورة إلى الدردشة'
      );
    } catch {
      onToast?.('تعذر تحميل الصورة مباشرة بسبب حماية المصدر الخارجي');
    }
  };

  const isNovelFav = (n: Novel) =>
    favoriteNovelIds.includes(n.id) ||
    (n.sourceNovelId ? favoriteNovelIds.includes(n.sourceNovelId) : false);

  const visibleImages = useMemo(
    () => searchImages.filter((im) => !failedImages.has(im.thumbUrl)),
    [searchImages, failedImages]
  );

  // =========================================================================
  // CLEAN GOOGLE-STYLE EMPTY HOME SCREEN (ONLY EMBLEM + SEARCH BAR)
  // =========================================================================
  if (!loading && currentEntry.kind === 'home') {
    return (
      <div
        dir="rtl"
        className={`max-w-5xl mx-auto h-full min-h-[340px] rounded-2xl border flex flex-col items-center justify-center p-4 sm:p-8 ${cardSurface}`}
      >
        <div className="w-full max-w-xl flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-3">
            <AssemEmblemA3D size="xl" />
            <h2 className="font-display font-black text-2xl sm:text-3xl text-white tracking-wide drop-shadow-[0_0_20px_rgba(34,211,238,0.45)]">
              متصفح عاصم
            </h2>
          </div>

          <form
            onSubmit={handleNavigateSubmit}
            className="w-full flex items-center gap-2"
          >
            <div
              className={`flex-1 flex items-center gap-2 rounded-full border-2 border-cyan-400/55 focus-within:border-amber-300/85 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-[0_8px_28px_rgba(2,6,23,0.7),0_0_24px_rgba(34,211,238,0.2)] transition-colors min-w-0 ${innerBg}`}
            >
              <Search className="w-5 h-5 text-cyan-300 shrink-0" />
              <input
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="ابحث عن روايات، صور، فيديوهات، مقالات أو رابط..."
                className="flex-1 bg-transparent text-sm sm:text-base text-white placeholder:text-slate-400 outline-none min-w-0"
                dir="auto"
                autoFocus
              />
              {addressInput && (
                <button
                  type="button"
                  onClick={() => setAddressInput('')}
                  aria-label="مسح البحث"
                  className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!addressInput.trim()}
              className="btn-3d-cyan px-4 py-2.5 sm:px-5 sm:py-3 rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-indigo-500 text-slate-950 font-display font-black text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>بحث</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // GOOGLE-STYLE RESULTS & LIVE PAGE VIEWER CHROME
  // =========================================================================
  return (
    <div dir="rtl" className="max-w-6xl mx-auto flex flex-col gap-3 h-full min-h-0">
      {/* Compact Top Browser Navigation Bar */}
      <div className={`rounded-2xl border p-2.5 sm:p-3.5 shrink-0 ${cardSurface}`}>
        <form
          onSubmit={handleNavigateSubmit}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2"
        >
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleHome}
              title="الصفحة الرئيسية لمتصفح عاصم"
              className="p-1.5 rounded-xl bg-slate-900/90 border border-cyan-400/40 hover:border-amber-300/80 cursor-pointer flex items-center justify-center"
            >
              <AssemEmblemA3D size="xs" />
            </button>
            <button
              type="button"
              onClick={handleBack}
              disabled={historyIndex <= 0 || loading}
              title="رجوع"
              aria-label="رجوع"
              className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 hover:border-cyan-400/60 text-slate-200 disabled:opacity-35 flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={historyIndex >= history.length - 1 || loading}
              title="تقدم"
              aria-label="تقدم"
              className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 hover:border-cyan-400/60 text-slate-200 disabled:opacity-35 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              title="تحديث"
              aria-label="تحديث"
              className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 hover:border-cyan-400/60 text-cyan-200 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleHome}
              title="الرئيسية"
              aria-label="الرئيسية"
              className="w-8 h-8 rounded-xl bg-slate-900/90 border border-white/15 hover:border-amber-300/60 text-amber-200 flex items-center justify-center cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`flex-1 min-w-[200px] flex items-center gap-2 rounded-full border px-3.5 py-1.5 ${innerBg}`}
          >
            {currentEntry.kind === 'page' ? (
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            )}
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="ابحث عن أي شيء أو أدخل رابط موقع..."
              className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none min-w-0"
              dir="auto"
            />
            {addressInput && (
              <button
                type="button"
                onClick={() => setAddressInput('')}
                className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {currentEntry.kind === 'page' && (
              <button
                type="button"
                onClick={toggleBookmarkCurrent}
                title={isBookmarked ? 'إزالة من الإشارات' : 'حفظ في الإشارات'}
                className="text-amber-300 hover:scale-110 transition-transform cursor-pointer shrink-0"
              >
                <Star
                  className={`w-4 h-4 ${isBookmarked ? 'fill-amber-300' : ''}`}
                />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !addressInput.trim()}
            className="btn-3d-cyan px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-indigo-500 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>انتقال</span>
          </button>
        </form>
      </div>

      {/* Main Browser Viewport */}
      <div className={`flex-1 min-h-[380px] rounded-2xl border p-3.5 sm:p-5 overflow-y-auto cosmic-scroll ${cardSurface}`}>
        {loading && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-cyan-200">
            <Loader2 className="w-10 h-10 animate-spin text-cyan-300" />
            <p className="font-display font-bold text-sm">
              جاري البحث وجلب المقالات والصور والفيديوهات والروايات...
            </p>
          </div>
        )}

        {!loading && errorMsg && (
          <div className={`rounded-2xl border border-rose-400/50 p-5 text-center space-y-3 ${innerBg}`}>
            <p className="font-display font-bold text-sm text-rose-200">
              {errorMsg}
            </p>
            {currentEntry.kind === 'page' && (
              <a
                href={currentEntry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-xs font-bold hover:bg-cyan-500/35"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح الرابط في نافذة خارجية</span>
              </a>
            )}
          </div>
        )}

        {/* RICH GOOGLE-STYLE SEARCH RESULTS */}
        {!loading && !errorMsg && currentEntry.kind === 'search' && (
          <div className="space-y-4">
            {/* Categorized Result Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'الكل', Sparkles, matchedNovels.length + visibleImages.length + searchVideos.length + searchResults.length],
                    ['novels', 'روايات', BookOpen, matchedNovels.length],
                    ['images', 'صور', ImageIcon, visibleImages.length],
                    ['videos', 'فيديوهات', Film, searchVideos.length],
                    ['web', 'مقالات وويب', Globe, searchResults.length],
                  ] as const
                ).map(([tabId, label, Icon, count]) => {
                  const active = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => setActiveTab(tabId)}
                      className={`px-3 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                        active
                          ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                          : 'bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white hover:border-cyan-400/50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-black/35 text-[10px] tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] font-bold text-cyan-200/80">
                نتائج البحث عن: «{activeQuery}»
              </span>
            </div>

            {/* AI Instant Overview (shown in All & Web) */}
            {(activeTab === 'all' || activeTab === 'web') && searchSummary && (
              <div className={`rounded-2xl border border-amber-300/40 p-4 space-y-2 ${innerBg}`}>
                <div className="flex items-center gap-2 text-amber-200 text-xs font-extrabold">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>الخلاصة المعرفية الفورية</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                  {searchSummary}
                </p>
              </div>
            )}

            {/* NOVELS SECTION */}
            {(activeTab === 'all' || activeTab === 'novels') && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-black text-sm sm:text-base text-amber-200 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-amber-300" />
                    <span>روايات وكتب مختارة ({matchedNovels.length})</span>
                  </h3>
                  {activeTab === 'all' && matchedNovels.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('novels')}
                      className="text-xs font-bold text-cyan-300 hover:text-amber-300 cursor-pointer"
                    >
                      عرض جميع الروايات ({matchedNovels.length}) ←
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(activeTab === 'all' ? matchedNovels.slice(0, 4) : matchedNovels).map((novel) => {
                    const isSaved = savedInUserLibraryIds.has(novel.id);
                    const isFav = isNovelFav(novel);
                    return (
                      <div
                        key={novel.id}
                        className={`rounded-2xl border p-3.5 flex gap-3 hover:border-amber-300/65 transition-all ${innerBg}`}
                      >
                        <button
                          type="button"
                          onClick={() => handleReadNovel(novel)}
                          className="w-20 sm:w-24 aspect-[180/250] shrink-0 cursor-pointer hover:scale-[1.03] transition-transform"
                        >
                          <BookCoverArt
                            theme={novel.coverTheme}
                            title={novel.title}
                            className="w-full h-full"
                          />
                        </button>

                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[10px] font-bold">
                                {novel.gradeLabel}
                              </span>
                              <span className="text-[10px] text-cyan-300 font-bold">
                                {novel.chapters.length} فصول
                              </span>
                            </div>

                            <h4 className="font-display font-extrabold text-sm text-white leading-snug line-clamp-2">
                              {novel.title}
                            </h4>
                            <p className="text-[11px] font-bold text-sky-300 truncate">
                              بقلم: {novel.author}
                            </p>
                            <p className="text-[11.5px] text-slate-300 leading-relaxed line-clamp-2">
                              {novel.tagline}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleReadNovel(novel)}
                              className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-display font-black text-[11px] flex items-center gap-1 cursor-pointer hover:brightness-110"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>قراءة</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSaveNovel(novel)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                isSaved
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                  : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-100 hover:bg-cyan-500/30'
                              }`}
                            >
                              {isSaved ? (
                                <BookmarkCheck className="w-3 h-3" />
                              ) : (
                                <BookmarkPlus className="w-3 h-3" />
                              )}
                              <span>{isSaved ? 'في المكتبة' : 'إضافة للمكتبة'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePublishNovel(novel)}
                              className="px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 border border-purple-400/50 text-purple-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Share2 className="w-3 h-3" />
                              <span>نشر</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleFavoriteNovel(novel)}
                              title={isFav ? 'محفوظ بالمفضلة' : 'حفظ بالمفضلة'}
                              className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                                isFav
                                  ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                                  : 'bg-slate-900 border-white/15 text-slate-300 hover:text-amber-200'
                              }`}
                            >
                              <Bookmark
                                className={`w-3 h-3 ${isFav ? 'fill-amber-300' : ''}`}
                              />
                              <span>حفظ</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* IMAGES SECTION */}
            {(activeTab === 'all' || activeTab === 'images') && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-black text-sm sm:text-base text-cyan-200 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-cyan-300" />
                    <span>صور من الويب ({visibleImages.length})</span>
                  </h3>
                  {activeTab === 'all' && visibleImages.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('images')}
                      className="text-xs font-bold text-cyan-300 hover:text-amber-300 cursor-pointer"
                    >
                      عرض كل الصور ←
                    </button>
                  )}
                </div>

                {visibleImages.length === 0 ? (
                  activeTab === 'images' && (
                    <div className={`rounded-2xl border p-6 text-center text-xs text-slate-300 ${innerBg}`}>
                      لم تتوفر صور مطابقة مباشرة لهذا البحث. جرّب كلمات أوسع أو باللغة الإنجليزية.
                    </div>
                  )
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {(activeTab === 'all' ? visibleImages.slice(0, 4) : visibleImages).map(
                      (img, idx) => (
                        <div
                          key={`${img.thumbUrl}-${idx}`}
                          className={`rounded-xl border overflow-hidden flex flex-col justify-between group ${innerBg}`}
                        >
                          <button
                            type="button"
                            onClick={() => setLightboxImg(img)}
                            className="relative aspect-[4/3] w-full bg-slate-900 overflow-hidden cursor-pointer"
                          >
                            <img
                              src={img.thumbUrl}
                              alt={img.title}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) =>
                                  new Set(prev).add(img.thumbUrl)
                                )
                              }
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </button>

                          <div className="p-2 space-y-1.5">
                            <p className="text-[11px] font-bold text-slate-200 truncate">
                              {img.title}
                            </p>
                            <div className="flex items-center justify-between gap-1">
                              <a
                                href={img.fullUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download
                                className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-[10px] font-bold flex items-center gap-1 hover:bg-cyan-500/35"
                              >
                                <Download className="w-3 h-3" />
                                <span>تحميل</span>
                              </a>
                              <div className="flex items-center gap-1">
                                {onAttachMediaToPost && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAttachBrowserImage(img, 'post')
                                    }
                                    title="نشر الصورة في المجتمع"
                                    className="p-1 rounded bg-purple-500/20 border border-purple-400/45 text-purple-200 hover:bg-purple-500/35 cursor-pointer"
                                  >
                                    <Share2 className="w-3 h-3" />
                                  </button>
                                )}
                                {onAttachMediaToChat && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAttachBrowserImage(img, 'chat')
                                    }
                                    title="إرسال للدردشة"
                                    className="p-1 rounded bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/35 cursor-pointer"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </section>
            )}

            {/* VIDEOS SECTION */}
            {(activeTab === 'all' || activeTab === 'videos') && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-black text-sm sm:text-base text-fuchsia-200 flex items-center gap-2">
                    <Film className="w-4 h-4 text-fuchsia-300" />
                    <span>مقاطع الفيديو ({searchVideos.length})</span>
                  </h3>
                  {activeTab === 'all' && searchVideos.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('videos')}
                      className="text-xs font-bold text-cyan-300 hover:text-amber-300 cursor-pointer"
                    >
                      عرض كل الفيديوهات ←
                    </button>
                  )}
                </div>

                {searchVideos.length === 0 ? (
                  activeTab === 'videos' && (
                    <div className={`rounded-2xl border p-6 text-center text-xs text-slate-300 ${innerBg}`}>
                      لم تتوفر مقاطع فيديو مفتوحة المصدر لهذه الكلمة حالياً. جرّب البحث عن الطبيعة أو الفضاء أو الفنون.
                    </div>
                  )
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(activeTab === 'all' ? searchVideos.slice(0, 2) : searchVideos).map(
                      (vid, idx) => (
                        <div
                          key={`${vid.streamUrl}-${idx}`}
                          className={`rounded-2xl border overflow-hidden p-3 space-y-2 ${innerBg}`}
                        >
                          <div className="rounded-xl overflow-hidden bg-black border border-white/10 aspect-video">
                            <video
                              src={vid.streamUrl}
                              poster={vid.posterUrl || undefined}
                              controls
                              preload="metadata"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-display font-bold text-xs text-white truncate">
                                {vid.title}
                              </p>
                              <p className="text-[10px] text-fuchsia-300">
                                {vid.source}
                              </p>
                            </div>
                            <a
                              href={vid.streamUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-100 text-[11px] font-bold flex items-center gap-1 hover:bg-fuchsia-500/35 shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>تحميل</span>
                            </a>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </section>
            )}

            {/* ARTICLES & WEB LINKS SECTION */}
            {(activeTab === 'all' || activeTab === 'web') && (
              <section className="space-y-2.5">
                <h3 className="font-display font-black text-sm sm:text-base text-sky-200 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-300" />
                  <span>المقالات ومواقع الويب ({searchResults.length})</span>
                </h3>

                {searchResults.length === 0 ? (
                  <div className={`rounded-2xl border p-6 text-center text-xs text-slate-300 ${innerBg}`}>
                    لم يتم العثور على روابط ويب إضافية؛ يمكنك كتابة رابط الموقع مباشرة في شريط العنوان أعلاه.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {searchResults.map((item, idx) => (
                      <div
                        key={`${item.url}-${idx}`}
                        className={`rounded-2xl border p-3.5 space-y-1.5 hover:border-cyan-400/70 transition-colors ${innerBg}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void openUrl(item.url, true)}
                            className="text-right flex-1 min-w-0 cursor-pointer group"
                          >
                            <div className="flex items-center gap-2 text-[10.5px] text-cyan-300 mb-0.5">
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 font-bold">
                                {item.source}
                              </span>
                              <span dir="ltr" className="truncate text-slate-400">
                                {item.domain}
                              </span>
                            </div>
                            <h4 className="font-display font-extrabold text-sm sm:text-base text-white group-hover:text-cyan-200 transition-colors">
                              {item.title}
                            </h4>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void openUrl(item.url, true)}
                              className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 text-[11px] font-bold cursor-pointer"
                            >
                              قراءة هنا
                            </button>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="فتح في نافذة جديدة"
                              className="p-1.5 rounded-xl bg-slate-900 border border-white/15 hover:border-amber-300/60 text-slate-300 hover:text-amber-200"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>

                        {item.snippet && (
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {item.snippet}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* LIVE WEB PAGE VIEWER */}
        {!loading && !errorMsg && currentEntry.kind === 'page' && pageData && (
          <div className="space-y-4">
            <div className={`rounded-xl border p-2.5 flex flex-wrap items-center justify-between gap-2 ${innerBg}`}>
              <div className="min-w-0 flex-1">
                <h3 className="font-display font-extrabold text-sm text-white truncate">
                  {pageData.title}
                </h3>
                <p dir="ltr" className="text-[10.5px] text-cyan-300/80 truncate">
                  {pageData.url}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('reader')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    viewMode === 'reader'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>وضع القراءة السريع</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('iframe')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    viewMode === 'iframe'
                      ? 'bg-purple-500 text-white'
                      : 'bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  <Layout className="w-3.5 h-3.5" />
                  <span>إطار الموقع الحي</span>
                </button>
                <a
                  href={pageData.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-amber-500/35"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">فتح خارجي</span>
                </a>
              </div>
            </div>

            {viewMode === 'iframe' ? (
              <div className="space-y-2">
                {pageData.iframeBlocked && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/50 px-3 py-2 text-[11px] text-amber-200">
                    هذا الموقع يقيّد العرض داخل الإطارات المدمجة أمنياً؛ إن لم يظهر أدناه، استخدم «وضع القراءة السريع» أو «فتح خارجي».
                  </div>
                )}
                <iframe
                  src={pageData.url}
                  title={pageData.title}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  className="w-full h-[62vh] min-h-[420px] rounded-xl border border-cyan-400/40 bg-white"
                />
              </div>
            ) : (
              <div className="space-y-4">
                {pageData.heroImage && (
                  <div className="rounded-2xl overflow-hidden border border-white/15 bg-black/50 max-h-72 flex justify-center">
                    <img
                      src={pageData.heroImage}
                      alt={pageData.title}
                      referrerPolicy="no-referrer"
                      className="max-h-72 w-auto object-contain"
                    />
                  </div>
                )}

                {pageData.description && (
                  <p className={`rounded-xl border p-3 text-xs sm:text-sm text-cyan-100 leading-relaxed ${innerBg}`}>
                    {pageData.description}
                  </p>
                )}

                {pageData.headings.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-extrabold text-amber-200">
                      العناوين الرئيسية في الصفحة
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {pageData.headings.map((h, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/15 text-[11px] text-slate-200"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className={`rounded-2xl border p-4 space-y-3 ${innerBg}`}>
                  {pageData.paragraphs.map((p, i) => (
                    <p
                      key={i}
                      dir="auto"
                      className="text-xs sm:text-sm text-slate-100 leading-relaxed"
                    >
                      {p}
                    </p>
                  ))}
                </div>

                {pageData.links.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-extrabold text-cyan-200">
                      روابط داخل الصفحة (اضغط للتنقل داخل متصفح عاصم)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {pageData.links.map((lk, i) => (
                        <button
                          key={`${lk.url}-${i}`}
                          type="button"
                          onClick={() => void openUrl(lk.url, true)}
                          className={`p-2.5 rounded-xl border text-right flex items-center justify-between gap-2 hover:border-cyan-400/70 transition-colors cursor-pointer ${innerBg}`}
                        >
                          <span dir="auto" className="text-xs font-bold text-sky-100 truncate">
                            {lk.text}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Lightbox Preview Modal */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-3xl w-full rounded-2xl border p-4 space-y-3 ${cardSurface}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-display font-bold text-sm text-white truncate">
                {lightboxImg.title}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-[65vh]">
              <img
                src={lightboxImg.fullUrl || lightboxImg.thumbUrl}
                alt={lightboxImg.title}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <a
                href={lightboxImg.fullUrl || lightboxImg.thumbUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل الصورة</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Built-In Quick Reader for Curated Browser Novels */}
      {inlineReaderNovel && (
        <div
          onClick={() => setInlineReaderNovel(null)}
          className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-3xl w-full max-h-[86vh] rounded-2xl border p-4 sm:p-6 flex flex-col gap-4 ${cardSurface}`}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-amber-300">
                  {inlineReaderNovel.gradeLabel}
                </span>
                <h3 className="font-display font-black text-lg sm:text-xl text-white">
                  {inlineReaderNovel.title}
                </h3>
                <p className="text-xs text-sky-300">
                  بقلم: {inlineReaderNovel.author}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInlineReaderNovel(null)}
                className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto cosmic-scroll space-y-5 pl-1">
              {inlineReaderNovel.chapters.map((ch) => (
                <article
                  key={ch.id}
                  className={`rounded-2xl border p-4 space-y-3 ${innerBg}`}
                >
                  <h4 className="font-display font-extrabold text-base text-amber-200">
                    {ch.title}
                  </h4>
                  {ch.content.map((para, pIdx) => (
                    <p
                      key={pIdx}
                      className="text-sm text-slate-100 leading-loose"
                    >
                      {para}
                    </p>
                  ))}
                </article>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveNovel(inlineReaderNovel)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>إضافة للمكتبة</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePublishNovel(inlineReaderNovel)}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-500/20 border border-purple-400/60 text-purple-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>نشر في المجتمع</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleFavoriteNovel(inlineReaderNovel)}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>حفظ بالمفضلة</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setInlineReaderNovel(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
