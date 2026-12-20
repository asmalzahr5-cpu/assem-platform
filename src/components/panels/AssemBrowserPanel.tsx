import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Film,
  Globe,
  History,
  Home,
  Image as ImageIcon,
  Layout,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Move,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { BrowserSearchRecord, Novel, RegisteredUser, SocialPost } from '../../types';
import { AssemEmblemA3D, BookCoverArt, UserAvatar } from '../Artwork';
import { CURATED_BROWSER_NOVELS } from '../../data/originalNovels';
import {
  fetchWikipediaPageCorsFallback,
  searchBrowserCorsFallback,
} from '../../utils/clientKnowledgeFallback';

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

type SearchTab = 'all' | 'novels' | 'images' | 'videos' | 'web' | 'community' | 'users';

interface AssemBrowserPanelProps {
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  novels?: Novel[];
  publishedNovels?: Novel[];
  favoriteNovelIds?: string[];
  posts?: SocialPost[];
  registeredUsers?: RegisteredUser[];
  onSelectNovel?: (id: string) => void;
  onSaveToLibrary?: (novel: Novel) => void;
  onPublishNovelToFeed?: (novel: Novel) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onAttachMediaToPost?: (file: File, caption: string) => void;
  onAttachMediaToChat?: (file: File, caption: string, peerId?: string) => void;
  onSaveToVault?: (file: File) => void | Promise<void>;
  onOpenDirectChat?: (uid: string) => void;
  onToast?: (msg: string) => void;
  isFloatingWindow?: boolean;
  onToggleFloatingWindow?: () => void;
  onCloseFloatingWindow?: () => void;
}

type SearchEngineId =
  | 'all'
  | 'google'
  | 'bing'
  | 'duckduckgo'
  | 'brave'
  | 'yahoo'
  | 'yandex'
  | 'youtube'
  | 'wikipedia'
  | 'archive'
  | 'scholar'
  | 'baidu'
  | 'ecosia'
  | 'startpage';

interface SearchEngineOption {
  id: SearchEngineId;
  name: string;
  badge: string;
  externalSearchUrl?: (q: string) => string;
}

const BROWSER_SEARCH_ENGINES: SearchEngineOption[] = [
  { id: 'all', name: 'محرك عاصم الشامل', badge: 'الكل' },
  {
    id: 'google',
    name: 'Google',
    badge: 'بحث عالمي',
    externalSearchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'bing',
    name: 'Bing',
    badge: 'ويب مباشر',
    externalSearchUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    badge: 'فيديو',
    externalSearchUrl: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    badge: 'خصوصية',
    externalSearchUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'brave',
    name: 'Brave Search',
    badge: 'مستقل',
    externalSearchUrl: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'wikipedia',
    name: 'ويكيبيديا',
    badge: 'موسوعة',
    externalSearchUrl: (q) => `https://ar.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  },
  {
    id: 'archive',
    name: 'Archive.org',
    badge: 'أرشيف وفيديو',
    externalSearchUrl: (q) => `https://archive.org/search?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'scholar',
    name: 'Google Scholar',
    badge: 'أبحاث علمية',
    externalSearchUrl: (q) => `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'yahoo',
    name: 'Yahoo!',
    badge: 'ياهو',
    externalSearchUrl: (q) => `https://search.yahoo.com/search?p=${encodeURIComponent(q)}`,
  },
  {
    id: 'yandex',
    name: 'Yandex',
    badge: 'ياندكس',
    externalSearchUrl: (q) => `https://yandex.com/search/?text=${encodeURIComponent(q)}`,
  },
  {
    id: 'baidu',
    name: 'Baidu',
    badge: 'بايدو',
    externalSearchUrl: (q) => `https://www.baidu.com/s?wd=${encodeURIComponent(q)}`,
  },
  {
    id: 'ecosia',
    name: 'Ecosia',
    badge: 'إيكوزيا',
    externalSearchUrl: (q) => `https://www.ecosia.org/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'startpage',
    name: 'Startpage',
    badge: 'آمن',
    externalSearchUrl: (q) => `https://www.startpage.com/do/search?query=${encodeURIComponent(q)}`,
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
  posts = [],
  registeredUsers = [],
  onSelectNovel,
  onSaveToLibrary,
  onPublishNovelToFeed,
  onToggleFavoriteNovel,
  onAttachMediaToPost,
  onAttachMediaToChat,
  onSaveToVault,
  onOpenDirectChat,
  onToast,
  isFloatingWindow = false,
  onToggleFloatingWindow,
  onCloseFloatingWindow,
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
  const [selectedEngine, setSelectedEngine] = useState<SearchEngineId>('all');
  const [searchSummary, setSearchSummary] = useState('');
  const [searchResults, setSearchResults] = useState<BrowserSearchResult[]>([]);
  const [searchImages, setSearchImages] = useState<BrowserImageItem[]>([]);
  const [searchVideos, setSearchVideos] = useState<BrowserVideoItem[]>([]);
  const [activeQuery, setActiveQuery] = useState('');

  // Search History & Records State
  const [searchRecords, setSearchRecords] = useState<BrowserSearchRecord[]>(() => {
    try {
      const raw = localStorage.getItem('assem_browser_search_records');
      if (raw) return JSON.parse(raw);
    } catch {}
    return [
      { id: 'rec-1', query: 'وريث العنقاء: رمح الثأر', category: 'novels', timestampMs: Date.now() - 3600000, pinned: true, resultCount: 3 },
      { id: 'rec-2', query: 'روايات فانتازيا وخيال علمي', category: 'novels', timestampMs: Date.now() - 7200000, pinned: false, resultCount: 12 },
      { id: 'rec-3', query: 'صور الفضاء والمجرات السديمية', category: 'images', timestampMs: Date.now() - 18000000, pinned: false, resultCount: 8 },
    ];
  });
  const [showSearchHistoryModal, setShowSearchHistoryModal] = useState(false);
  const [historyFilterTerm, setHistoryFilterTerm] = useState('');

  const [pageData, setPageData] = useState<BrowserPageData | null>(null);
  const [viewMode, setViewMode] = useState<'reader' | 'iframe'>('reader');

  const [bookmarks, setBookmarks] = useState<
    { label: string; url: string; tag: string }[]
  >([]);
  const [savedLocalIds, setSavedLocalIds] = useState<Set<string>>(new Set());
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [lightboxImg, setLightboxImg] = useState<BrowserImageItem | null>(null);
  const [lightboxVideo, setLightboxVideo] = useState<BrowserVideoItem | null>(null);
  const [downloadingMediaUrl, setDownloadingMediaUrl] = useState<string | null>(null);
  const [activePlayingVideoUrl, setActivePlayingVideoUrl] = useState<string | null>(null);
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

  const matchedPosts = useMemo(() => {
    const q = activeQuery.trim().toLowerCase();
    if (!q) return posts.slice(0, 8);
    return posts.filter(
      (p) =>
        p.content.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [posts, activeQuery]);

  const matchedUsers = useMemo(() => {
    const q = activeQuery.trim().toLowerCase();
    if (!q) return registeredUsers.slice(0, 8);
    return registeredUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        (u.bio ?? '').toLowerCase().includes(q) ||
        (u.role ?? '').toLowerCase().includes(q)
    );
  }, [registeredUsers, activeQuery]);

  const pushEntry = (entry: HistoryEntry) => {
    const sliced = history.slice(0, historyIndex + 1);
    const next = [...sliced, entry];
    setHistory(next);
    setHistoryIndex(next.length - 1);
  };

  const runSearch = async (
    rawQuery: string,
    pushToHistory = true,
    engineOverride?: SearchEngineId
  ) => {
    const q = rawQuery.trim();
    if (!q) return;
    const activeEngine = engineOverride ?? selectedEngine;
    if (engineOverride) {
      setSelectedEngine(engineOverride);
    }
    setErrorMsg(null);
    setLoading(true);
    setActiveQuery(q);
    setAddressInput(q);
    setFailedImages(new Set());
    const targetTab: SearchTab =
      activeEngine === 'youtube'
        ? 'videos'
        : /رواي|قصص|كتب|وريث|العنقاء|رمح/.test(q)
        ? 'novels'
        : /صور|خلفية|صورة/.test(q)
        ? 'images'
        : /فيديو|مقطع|فيلم/.test(q)
        ? 'videos'
        : /منشور|تغريد|مجتمع|حالة/.test(q)
        ? 'community'
        : /مستخدم|عضو|كاتب|مؤلف/.test(q)
        ? 'users'
        : 'all';
    setActiveTab(targetTab);

    if (pushToHistory) {
      pushEntry({ kind: 'search', query: q });
    }

    try {
      const resp = await fetch('/api/browser/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, engine: activeEngine }),
      });
      const isJson = (resp.headers.get('content-type') || '').includes('application/json');
      if (!resp.ok || !isJson) {
        throw new Error('تعذر تنفيذ البحث عبر الخادم');
      }
      const data = (await resp.json()) as {
        summary?: string;
        results?: BrowserSearchResult[];
        images?: BrowserImageItem[];
        videos?: BrowserVideoItem[];
        error?: string;
      };
      setSearchSummary(data.summary || '');
      setSearchResults(Array.isArray(data.results) ? data.results : []);
      setSearchImages(Array.isArray(data.images) ? data.images : []);
      setSearchVideos(Array.isArray(data.videos) ? data.videos : []);

      // Record search in history
      const totalHits =
        (data.results?.length ?? 0) +
        (data.images?.length ?? 0) +
        (data.videos?.length ?? 0) +
        matchedNovels.length;

      setSearchRecords((prev) => {
        const filtered = prev.filter((r) => r.query.toLowerCase() !== q.toLowerCase());
        const rec: BrowserSearchRecord = {
          id: `rec-${Date.now()}`,
          query: q,
          category: targetTab,
          timestampMs: Date.now(),
          pinned: false,
          resultCount: totalHits,
        };
        const updated = [rec, ...filtered].slice(0, 60);
        try {
          localStorage.setItem('assem_browser_search_records', JSON.stringify(updated));
        } catch {}
        return updated;
      });
    } catch {
      // Full CORS fallback for static hosts or temporarily unreachable /api/*
      const corsData = await searchBrowserCorsFallback(q, activeEngine);
      const fallbackLinks: BrowserSearchResult[] =
        corsData.results.length > 0
          ? corsData.results
          : [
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
            ];
      setSearchSummary(corsData.summary);
      setSearchResults(fallbackLinks);
      setSearchImages(corsData.images);
      setSearchVideos(corsData.videos);

      const totalHits =
        fallbackLinks.length +
        corsData.images.length +
        corsData.videos.length +
        matchedNovels.length;

      setSearchRecords((prev) => {
        const filtered = prev.filter((r) => r.query.toLowerCase() !== q.toLowerCase());
        const rec: BrowserSearchRecord = {
          id: `rec-${Date.now()}`,
          query: q,
          category: targetTab,
          timestampMs: Date.now(),
          pinned: false,
          resultCount: totalHits,
        };
        const updated = [rec, ...filtered].slice(0, 60);
        try {
          localStorage.setItem('assem_browser_search_records', JSON.stringify(updated));
        } catch {}
        return updated;
      });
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
      const isJson = (resp.headers.get('content-type') || '').includes('application/json');
      if (!resp.ok || !isJson) {
        throw new Error('تعذر تحميل الصفحة');
      }
      const data = (await resp.json()) as BrowserPageData & { error?: string };
      setPageData(data);
      setAddressInput(data.url || cleanUrl);
      setViewMode('reader');
    } catch (err) {
      const wikiFallback = await fetchWikipediaPageCorsFallback(cleanUrl);
      if (wikiFallback) {
        setPageData(wikiFallback);
        setAddressInput(wikiFallback.url);
        setViewMode('reader');
        return;
      }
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
      const targetUrl = img.fullUrl || img.thumbUrl;
      let resp = await fetch(targetUrl).catch(() => null);
      if (!resp || !resp.ok) {
        resp = await fetch(`/api/media/proxy?url=${encodeURIComponent(targetUrl)}`);
      }
      if (!resp.ok) throw new Error('Image fetch failed');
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

  const handleDirectMediaDownload = async (
    mediaUrl: string,
    title: string,
    kind: 'video' | 'image'
  ) => {
    if (!mediaUrl) return;
    setDownloadingMediaUrl(mediaUrl);
    const cleanTitle =
      (title || (kind === 'video' ? 'assem-video' : 'assem-image'))
        .replace(/[\\/:*?"<>|\r\n]+/g, '_')
        .slice(0, 72) || 'assem-media';

    let backendAvailable = false;
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 2500);
      const healthResp = await fetch('/api/health', { signal: ctrl.signal });
      window.clearTimeout(timer);
      backendAvailable =
        healthResp.ok &&
        (healthResp.headers.get('content-type') || '').includes('application/json');
    } catch {
      backendAvailable = false;
    }

    // 1. Trigger Direct Download to Device
    if (backendAvailable) {
      const downloadHref = `/api/media/download?url=${encodeURIComponent(
        mediaUrl
      )}&title=${encodeURIComponent(cleanTitle)}`;
      const link = document.createElement('a');
      link.href = downloadHref;
      link.download = `${cleanTitle}.${kind === 'video' ? 'mp4' : 'jpg'}`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    // 2. Fetch Blob to persist in Application Database & Vault
    try {
      let blob: Blob | null = null;
      try {
        const directResp = await fetch(mediaUrl);
        if (directResp.ok) {
          blob = await directResp.blob();
        }
      } catch {}

      if (!blob && backendAvailable) {
        try {
          const proxyResp = await fetch(
            `/api/media/proxy?url=${encodeURIComponent(mediaUrl)}`
          );
          if (proxyResp.ok) {
            blob = await proxyResp.blob();
          }
        } catch {}
      }

      // If we got the blob, trigger browser fallback download if needed and store in App Database!
      if (blob) {
        if (!backendAvailable) {
          const objUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = objUrl;
          link.download = `${cleanTitle}.${kind === 'video' ? 'mp4' : 'jpg'}`;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(() => URL.revokeObjectURL(objUrl), 6000);
        }

        // Store into App Storage Database (IndexedDB & Firestore)
        if (onSaveToVault) {
          const file = new File(
            [blob],
            `${cleanTitle}.${kind === 'video' ? 'mp4' : 'jpg'}`,
            { type: blob.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg') }
          );
          await onSaveToVault(file);
          onToast?.(
            kind === 'video'
              ? `تم تنزيل الفيديو «${cleanTitle}» وتخزينه في قاعدة بيانات وخزينة التطبيق بنجاح!`
              : `تم تنزيل الصورة «${cleanTitle}» وحفظها في قاعدة البيانات بنجاح!`
          );
          return;
        }
      } else if (!backendAvailable) {
        // Fallback open direct link if blob blocked by remote CORS
        const link = document.createElement('a');
        link.href = mediaUrl;
        link.download = `${cleanTitle}.${kind === 'video' ? 'mp4' : 'jpg'}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      onToast?.(
        kind === 'video'
          ? `بدأ تنزيل الفيديو «${cleanTitle}» وجاري تسجيله في قاعدة البيانات`
          : `بدأ تنزيل الصورة «${cleanTitle}»`
      );
    } catch {
      onToast?.(
        kind === 'video'
          ? `بدأ تنزيل الفيديو «${cleanTitle}» مباشرة إلى جهازك`
          : `بدأ تنزيل الصورة «${cleanTitle}»`
      );
    } finally {
      window.setTimeout(() => {
        setDownloadingMediaUrl((curr) => (curr === mediaUrl ? null : curr));
      }, 1500);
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

          {/* Multi-Search Engines Selector on Home */}
          <div className="w-full space-y-2">
            <p className="text-[11px] font-extrabold text-cyan-200/90 text-center">
              اختر محرك البحث المفضل ({BROWSER_SEARCH_ENGINES.length} محرك بحث متاح):
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {BROWSER_SEARCH_ENGINES.map((eng) => {
                const isSel = selectedEngine === eng.id;
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => {
                      setSelectedEngine(eng.id);
                      if (addressInput.trim()) {
                        void runSearch(addressInput.trim(), true, eng.id);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                      isSel
                        ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 border-cyan-300 text-white shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                        : 'bg-slate-900/85 border-white/15 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                    }`}
                  >
                    <span>{eng.name}</span>
                    <span className="text-[9.5px] opacity-80">({eng.badge})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Search Tools: History Records Pill & Floating Window Action */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowSearchHistoryModal(true)}
              className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
            >
              <History className="w-3.5 h-3.5 text-amber-300" />
              <span>سجل عمليات البحث والتسجيل ({searchRecords.length})</span>
            </button>

            {onToggleFloatingWindow && (
              <button
                type="button"
                onClick={onToggleFloatingWindow}
                className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
              >
                <Move className="w-3.5 h-3.5 text-cyan-300" />
                <span>تشغيل كنافذة متنقلة عائمة</span>
              </button>
            )}
          </div>

          {/* Suggested Trending Topics */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-lg">
            <span className="text-[11px] text-slate-400 font-bold ml-1">اقتراحات سريعة:</span>
            {[
              'وريث العنقاء: رمح الثأر',
              'روايات فانتازيا',
              'صور الفضاء والكون',
              'عاصم حسن زاهر',
              'فيديوهات الكون',
              'تاريخ اليمن ومأرب',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void runSearch(chip, true)}
                className="px-2.5 py-1 rounded-lg bg-slate-900/75 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-[11px] text-sky-200 cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Search History Records Modal */}
        {showSearchHistoryModal && (
          <div
            onClick={() => setShowSearchHistoryModal(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
              className={`max-w-xl w-full max-h-[85vh] rounded-2xl border-2 border-cyan-400/60 p-5 flex flex-col gap-4 shadow-2xl ${cardSurface}`}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-amber-300">
                  <History className="w-5 h-5" />
                  <h3 className="font-display font-black text-base text-white">
                    سجل وتاريخ عمليات البحث ({searchRecords.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSearchHistoryModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={historyFilterTerm}
                  onChange={(e) => setHistoryFilterTerm(e.target.value)}
                  placeholder="تصفية السجل المسجل..."
                  className="flex-1 bg-slate-900/90 border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                />
                {searchRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchRecords([]);
                      try {
                        localStorage.removeItem('assem_browser_search_records');
                      } catch {}
                      onToast?.('تم مسح سجل البحث');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-400/40 text-rose-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>مسح الكل</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto cosmic-scroll space-y-2 pr-0.5 max-h-[50vh]">
                {searchRecords
                  .filter((r) =>
                    historyFilterTerm ? r.query.toLowerCase().includes(historyFilterTerm.toLowerCase()) : true
                  )
                  .sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || b.timestampMs - a.timestampMs)
                  .map((rec) => (
                    <div
                      key={rec.id}
                      className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-colors ${
                        rec.pinned
                          ? 'bg-amber-500/15 border-amber-400/60'
                          : 'bg-slate-900/80 border-white/10 hover:border-cyan-400/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowSearchHistoryModal(false);
                          void runSearch(rec.query, true);
                        }}
                        className="flex-1 text-right min-w-0 cursor-pointer group"
                      >
                        <div className="flex items-center gap-1.5">
                          {rec.pinned && <Pin className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                          <p className="font-display font-bold text-xs sm:text-sm text-white group-hover:text-cyan-200 truncate">
                            {rec.query}
                          </p>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(rec.timestampMs).toLocaleString('ar-EG', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSearchRecords((prev) => {
                              const updated = prev.map((r) =>
                                r.id === rec.id ? { ...r, pinned: !r.pinned } : r
                              );
                              try {
                                localStorage.setItem('assem_browser_search_records', JSON.stringify(updated));
                              } catch {}
                              return updated;
                            });
                          }}
                          title={rec.pinned ? 'إلغاء التثبيت' : 'تثبيت في السجل'}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            rec.pinned
                              ? 'bg-amber-400/30 border-amber-300 text-amber-200'
                              : 'bg-slate-800 border-white/10 text-slate-300 hover:text-amber-200'
                          }`}
                        >
                          {rec.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSearchRecords((prev) => {
                              const updated = prev.filter((r) => r.id !== rec.id);
                              try {
                                localStorage.setItem('assem_browser_search_records', JSON.stringify(updated));
                              } catch {}
                              return updated;
                            });
                          }}
                          title="حذف من السجل"
                          className="p-1.5 rounded-lg bg-slate-800 border border-white/10 hover:border-rose-400/60 text-slate-400 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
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

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="submit"
              disabled={loading || !addressInput.trim()}
              className="btn-3d-cyan px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-indigo-500 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>انتقال</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSearchHistoryModal(true)}
              title="سجل عمليات البحث والتسجيل"
              className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 hover:border-amber-300 text-amber-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shadow-sm"
            >
              <History className="w-4 h-4" />
            </button>

            {onToggleFloatingWindow && (
              <button
                type="button"
                onClick={onToggleFloatingWindow}
                title={isFloatingWindow ? 'تكبير المتصفح لملء الشاشة' : 'تشغيل نافذة متصفح عاصم المتنقلة العائمة'}
                className="w-8 h-8 rounded-full bg-slate-900 border border-cyan-400/50 hover:border-cyan-300 text-cyan-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors shadow-sm"
              >
                <Move className="w-4 h-4" />
              </button>
            )}

            {isFloatingWindow && onCloseFloatingWindow && (
              <button
                type="button"
                onClick={onCloseFloatingWindow}
                title="إغلاق النافذة المتنقلة"
                className="w-8 h-8 rounded-full bg-slate-900 border border-rose-400/50 text-rose-300 hover:bg-rose-600 hover:text-white flex items-center justify-center cursor-pointer transition-colors shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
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
            {/* Multi-Search Engines Switcher in Results */}
            <div className={`rounded-xl border p-2.5 space-y-2 ${innerBg}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold text-cyan-200 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-cyan-300" />
                  <span>محركات البحث ({BROWSER_SEARCH_ENGINES.length} محرك):</span>
                </span>
                {activeQuery && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BROWSER_SEARCH_ENGINES.filter((e) => e.externalSearchUrl).slice(0, 6).map((eng) => (
                      <a
                        key={`ext-${eng.id}`}
                        href={eng.externalSearchUrl!(activeQuery)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-0.5 rounded-md bg-slate-900 border border-white/15 hover:border-amber-300/60 text-[10px] font-bold text-amber-200 inline-flex items-center gap-1"
                      >
                        <span>{eng.name}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {BROWSER_SEARCH_ENGINES.map((eng) => {
                  const isSel = selectedEngine === eng.id;
                  return (
                    <button
                      key={`res-${eng.id}`}
                      type="button"
                      onClick={() => void runSearch(activeQuery || addressInput, false, eng.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                        isSel
                          ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 border-cyan-300 text-white shadow-sm'
                          : 'bg-slate-900/90 border-white/10 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                      }`}
                    >
                      {eng.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Categorized Result Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    [
                      'all',
                      'الكل',
                      Sparkles,
                      matchedNovels.length +
                        visibleImages.length +
                        searchVideos.length +
                        searchResults.length +
                        matchedPosts.length +
                        matchedUsers.length,
                    ],
                    ['novels', 'روايات وكتب', BookOpen, matchedNovels.length],
                    ['images', 'صور', ImageIcon, visibleImages.length],
                    ['videos', 'فيديوهات', Film, searchVideos.length],
                    ['web', 'مقالات وويب', Globe, searchResults.length],
                    ['community', 'منشورات المجتمع', MessageSquare, matchedPosts.length],
                    ['users', 'المستخدمون', Users, matchedUsers.length],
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
                              <button
                                type="button"
                                onClick={() =>
                                  handleDirectMediaDownload(
                                    img.fullUrl || img.thumbUrl,
                                    img.title,
                                    'image'
                                  )
                                }
                                className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-[10px] font-bold flex items-center gap-1 hover:bg-cyan-500/35 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                <span>تحميل</span>
                              </button>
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
                    {(activeTab === 'all' ? searchVideos.slice(0, 4) : searchVideos).map(
                      (vid, idx) => {
                        const isDownloading = downloadingMediaUrl === vid.streamUrl;
                        return (
                          <div
                            key={`${vid.streamUrl}-${idx}`}
                            className={`rounded-2xl border overflow-hidden p-3 space-y-2 ${innerBg}`}
                          >
                            <div className="relative rounded-xl overflow-hidden bg-black border border-white/10 aspect-video group">
                              <video
                                src={vid.streamUrl}
                                poster={vid.posterUrl || undefined}
                                controls
                                preload="metadata"
                                playsInline
                                onPlay={() => setActivePlayingVideoUrl(vid.streamUrl)}
                                className="w-full h-full object-contain"
                              />
                              {/* Prominent Floating Download Arrow + Fullscreen View Button on Displayed/Playing Video */}
                              <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDirectMediaDownload(vid.streamUrl, vid.title, 'video')
                                  }
                                  title="سهم تنزيل وحفظ الفيديو في قاعدة بيانات وخزينة التطبيق"
                                  aria-label="سهم تنزيل وحفظ الفيديو"
                                  className={`w-9 h-9 rounded-full text-white border border-white/50 flex items-center justify-center cursor-pointer transition-all duration-300 ${
                                    activePlayingVideoUrl === vid.streamUrl
                                      ? 'bg-gradient-to-br from-emerald-500 via-cyan-500 to-indigo-500 shadow-[0_0_24px_rgba(52,211,153,0.95)] scale-110 animate-pulse'
                                      : 'bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-500 shadow-[0_0_16px_rgba(217,70,239,0.75)] hover:scale-110'
                                  }`}
                                >
                                  {isDownloading ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <ArrowDownToLine className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLightboxVideo(vid)}
                                  title="عرض الفيديو بحجم كبير"
                                  aria-label="عرض الفيديو"
                                  className="w-9 h-9 rounded-full bg-slate-900/85 hover:bg-cyan-500 text-white border border-white/30 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <Maximize2 className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Glowing badge when video is actively playing */}
                              {activePlayingVideoUrl === vid.streamUrl && (
                                <div className="absolute bottom-2 right-2 z-10 pointer-events-none">
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 font-black text-[10px] flex items-center gap-1 shadow-md">
                                    <ArrowDownToLine className="w-3 h-3" />
                                    <span>انقر السهم للتخزين بالقاعدة</span>
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setLightboxVideo(vid)}
                                className="min-w-0 text-right flex-1 cursor-pointer group"
                              >
                                <p className="font-display font-bold text-xs text-white group-hover:text-cyan-200 truncate">
                                  {vid.title}
                                </p>
                                <p className="text-[10px] text-fuchsia-300">
                                  {vid.source}
                                </p>
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setLightboxVideo(vid)}
                                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-[11px] font-bold flex items-center gap-1 hover:bg-cyan-500/35 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>عرض</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDirectMediaDownload(vid.streamUrl, vid.title, 'video')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-fuchsia-600 to-purple-600 border border-fuchsia-300/60 text-white text-[11px] font-bold flex items-center gap-1 hover:brightness-110 cursor-pointer shadow-sm"
                                >
                                  {isDownloading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <ArrowDownToLine className="w-3.5 h-3.5" />
                                  )}
                                  <span>تنزيل مباشر</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }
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
              <button
                type="button"
                onClick={() =>
                  handleDirectMediaDownload(
                    lightboxImg.fullUrl || lightboxImg.thumbUrl,
                    lightboxImg.title,
                    'image'
                  )
                }
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل الصورة مباشرة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Viewer Modal with Prominent Direct Download Arrow */}
      {lightboxVideo && (
        <div
          onClick={() => setLightboxVideo(null)}
          className="fixed inset-0 z-[95] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
            className={`max-w-4xl w-full rounded-2xl border-2 border-fuchsia-400/60 p-4 space-y-3 shadow-2xl ${cardSurface}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm sm:text-base text-white truncate">
                  {lightboxVideo.title}
                </p>
                <p className="text-[11px] text-fuchsia-300">{lightboxVideo.source}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleDirectMediaDownload(
                      lightboxVideo.streamUrl,
                      lightboxVideo.title,
                      'video'
                    )
                  }
                  title="تنزيل الفيديو مباشرة"
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 text-white font-display font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(217,70,239,0.6)] hover:brightness-110"
                >
                  {downloadingMediaUrl === lightboxVideo.streamUrl ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowDownToLine className="w-4 h-4" />
                  )}
                  <span>سهم تنزيل وتخزين بالقاعدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxVideo(null)}
                  className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative rounded-xl overflow-hidden bg-black border border-white/15 aspect-video">
              <video
                src={lightboxVideo.streamUrl}
                poster={lightboxVideo.posterUrl || undefined}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
              {/* Prominent Floating Download Arrow directly on top-left of displayed video */}
              <button
                type="button"
                onClick={() =>
                  void handleDirectMediaDownload(
                    lightboxVideo.streamUrl,
                    lightboxVideo.title,
                    'video'
                  )
                }
                title="سهم تنزيل وحفظ الفيديو في قاعدة بيانات وخزينة التطبيق"
                aria-label="سهم تنزيل وحفظ الفيديو في قاعدة البيانات"
                className="absolute top-3 left-3 z-20 w-11 h-11 rounded-full bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-500 text-white border-2 border-white/60 shadow-[0_0_24px_rgba(217,70,239,0.85)] flex items-center justify-center cursor-pointer hover:scale-110 transition-transform"
              >
                {downloadingMediaUrl === lightboxVideo.streamUrl ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ArrowDownToLine className="w-5 h-5" />
                )}
              </button>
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
