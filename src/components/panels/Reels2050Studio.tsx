import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  Flame,
  FlipHorizontal,
  Grid3X3,
  Heart,
  Keyboard,
  LayoutGrid,
  Loader2,
  Maximize2,
  MessageCircle,
  Mic,
  Palette,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type {
  Novel,
  PostComment,
  PostCreateExtras,
  PostPrivacy,
  PostReactionType,
  RegisteredUser,
  SocialPost,
} from '../../types';
import { UniversalVideoPlayer } from '../UniversalVideoPlayer';
import { UserAvatar } from '../Artwork';
import { PostReactionsBar } from './PostReactionsBar';
import { PostCommentsThread } from './PostCommentsThread';
import { subscribeFollows, toggleFollowUser } from '../../utils/superFeaturesCloud';
import {
  awardMegaXp,
  loadMegaState,
  saveMegaState,
  type MegaState,
} from '../../utils/megaFeaturesStore';
import {
  REELS_2050_PRESETS,
  REELS_VISUAL_FILTERS,
  buildVideoCssFilter,
  clearReelsWatchHistory,
  incrementReelStat,
  loadReels2050Settings,
  loadReels2050Stats,
  recordReelWatched,
  resetReels2050Settings,
  saveReels2050Settings,
  subscribeCloudReelsSettings,
  subscribeLocalReels2050Settings,
  type Reels2050Settings,
  type ReelsPlaybackSpeed,
} from '../../utils/reels2050Store';
import {
  loadNotInterestedReels,
  loadReelFolderMap,
  loadReelsExtraPrefs,
  saveNotInterestedReels,
  saveReelFolderMap,
  saveReelsExtraPrefs,
  type ReelFolderId,
  type ReelsExtraPrefs,
} from '../../utils/experienceProStore';
import { ReelsProExtrasBar } from './ReelsProExtrasBar';

type ReelsFeedLens = 'for_you' | 'following' | 'trending' | 'literary' | 'saved';
type ReelsSubWorkspace = 'watch' | 'create' | 'settings';

interface ShowcaseReel {
  id: string;
  isShowcase: true;
  title: string;
  author: string;
  caption: string;
  hashtags: string[];
  gradient: string;
  accentLabel: string;
  durationHintSec: number;
}

const SHOWCASE_REELS: ShowcaseReel[] = [
  {
    id: 'showcase-reel-2050-1',
    isShowcase: true,
    title: 'السينما الأدبية الفضائية 2050',
    author: 'منصة عاصم',
    caption:
      'شاهد مقاطع الفيديو السحابية بتمرير ذكي، فلاتر لونية فورية، لقطات PNG عالية الدقة، وملخصات ذكية لكل مقطع.',
    hashtags: ['#ريلز_2050', '#أدب_عربي', '#روايات'],
    gradient: 'from-cyan-950 via-slate-950 to-indigo-950',
    accentLabel: 'تجربة عرض تفاعلية',
    durationHintSec: 25,
  },
  {
    id: 'showcase-reel-2050-2',
    isShowcase: true,
    title: 'استوديو الملقّن وكاميرا المبدعين',
    author: 'استوديو التأليف',
    caption:
      'سجّل ريلز عمودياً من كاميرتك مع ملقّن نصي يقرأه لك الذكاء الاصطناعي أو ارفع مقطعك ليعمل لدى الجميع بلا إنترنت.',
    hashtags: ['#استوديو_المبدعين', '#ملقن_ذكي', '#قصة'],
    gradient: 'from-amber-950 via-slate-950 to-rose-950',
    accentLabel: 'تسجيل مباشر',
    durationHintSec: 30,
  },
  {
    id: 'showcase-reel-2050-3',
    isShowcase: true,
    title: 'مراجعات الكتب في 30 ثانية',
    author: 'مجتمع القراء',
    caption:
      'اربط كل مقطع برواية حقيقية من المكتبة ليفتحها المشاهد بضغطة واحدة، وشارك التعليقات والتفاعلات الفورية.',
    hashtags: ['#مراجعة_رواية', '#نادي_القراءة'],
    gradient: 'from-emerald-950 via-slate-950 to-cyan-950',
    accentLabel: 'ربط الروايات',
    durationHintSec: 20,
  },
];

const SPEED_OPTIONS: ReelsPlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatTimer(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function extractHashtags(text: string): string[] {
  const matches = text.match(/#[\p{L}\p{N}_]+/gu) || [];
  return Array.from(new Set(matches)).slice(0, 6);
}

export interface Reels2050StudioProps {
  posts: SocialPost[];
  megaState: MegaState;
  currentUid?: string;
  userName?: string;
  photoUrl?: string;
  novels?: Novel[];
  registeredUsers?: RegisteredUser[];
  favoritePostIds?: string[];
  onAddPost?: (
    content: string,
    category?: string,
    mediaFile?: File | null,
    privacy?: PostPrivacy,
    pollOptionLabels?: string[],
    extras?: PostCreateExtras
  ) => void | Promise<void>;
  onToggleLike?: (postId: string) => void;
  onReactPost?: (postId: string, reaction: PostReactionType) => void;
  onAddComment?: (postId: string, text: string) => void;
  onCommentsSynced?: (postId: string, comments: PostComment[]) => void;
  onToggleFavoritePost?: (post: SocialPost) => void;
  onSharePost?: (post: SocialPost) => void;
  onOpenNovel?: (novelId: string) => void;
  onToast: (msg: string) => void;
}

export const Reels2050Studio: React.FC<Reels2050StudioProps> = ({
  posts,
  megaState,
  currentUid = '',
  userName = 'عضو المنصة',
  photoUrl,
  novels = [],
  registeredUsers = [],
  favoritePostIds = [],
  onAddPost,
  onToggleLike,
  onReactPost,
  onAddComment,
  onCommentsSynced,
  onToggleFavoritePost,
  onSharePost,
  onOpenNovel,
  onToast,
}) => {
  // Persistent settings & stats
  const [settings, setSettings] = useState<Reels2050Settings>(() => loadReels2050Settings());
  const [stats, setStats] = useState(() => loadReels2050Stats());

  useEffect(() => {
    const unsubLocal = subscribeLocalReels2050Settings(setSettings);
    const unsubCloud = currentUid ? subscribeCloudReelsSettings(currentUid, setSettings) : () => {};
    return () => {
      unsubLocal();
      unsubCloud();
    };
  }, [currentUid]);

  const updateSetting = useCallback(
    <K extends keyof Reels2050Settings>(key: K, value: Reels2050Settings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        return saveReels2050Settings({ [key]: value }, currentUid || undefined) || next;
      });
    },
    [currentUid]
  );

  // Cloud follows subscription so creator Follow button works in real time
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!currentUid) {
      setFollowingIds(new Set());
      return;
    }
    return subscribeFollows((items) => {
      const set = new Set<string>();
      items.forEach((f) => {
        if (f.followerId === currentUid && f.targetId) set.add(f.targetId);
      });
      setFollowingIds(set);
    });
  }, [currentUid]);

  // Workspace navigation
  const [workspace, setWorkspace] = useState<ReelsSubWorkspace>('watch');
  const [lens, setLens] = useState<ReelsFeedLens>('for_you');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [reelFolderMap, setReelFolderMap] = useState<Record<string, ReelFolderId>>(() => loadReelFolderMap());
  const [activeFolderFilter, setActiveFolderFilter] = useState<'all' | ReelFolderId>('all');
  const [hiddenReelIds, setHiddenReelIds] = useState<string[]>(() => loadNotInterestedReels());
  const [extraPrefs, setExtraPrefs] = useState<ReelsExtraPrefs>(() => loadReelsExtraPrefs());

  // Playback runtime state for the active reel
  const [muted, setMuted] = useState<boolean>(settings.startMuted);
  const [loop, setLoop] = useState<boolean>(settings.loopMode);
  const [speed, setSpeed] = useState<ReelsPlaybackSpeed>(settings.defaultSpeed);
  const [volume, setVolume] = useState<number>(settings.defaultVolume);
  const [curTime, setCurTime] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Sync defaults when user updates settings
  useEffect(() => {
    setLoop(settings.loopMode);
  }, [settings.loopMode]);
  useEffect(() => {
    setSpeed(settings.defaultSpeed);
  }, [settings.defaultSpeed]);
  useEffect(() => {
    setVolume(settings.defaultVolume);
  }, [settings.defaultVolume]);

  // Interactive panels & effects
  const [commentsDrawerOpen, setCommentsDrawerOpen] = useState(false);
  const [doubleTapHeartVisible, setDoubleTapHeartVisible] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiInsightsById, setAiInsightsById] = useState<Record<string, string>>({});

  // Imperative bridge to UniversalVideoPlayer
  const playerControlRef = useRef<{
    togglePlay: () => void;
    seekTo: (sec: number) => void;
    captureSnapshot: () => void;
    triggerPiP: () => Promise<void>;
    openTheater: () => void;
    download: () => Promise<void>;
  } | null>(null);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const wheelLockRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const holdSpeedTimerRef = useRef<number | null>(null);
  const prevSpeedRef = useRef<ReelsPlaybackSpeed>(1);
  const didHold2xRef = useRef(false);

  const [holding2x, setHolding2x] = useState(false);
  const [flipStage, setFlipStage] = useState(false);
  const [zoomStage, setZoomStage] = useState(false);
  const [burstEmojis, setBurstEmojis] = useState<Array<{ id: string; emoji: string; rightPct: number }>>([]);

  const launchEmojiBurst = useCallback((emoji: string) => {
    const id = `be_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const rightPct = 15 + Math.floor(Math.random() * 68);
    setBurstEmojis((prev) => [...prev.slice(-14), { id, emoji, rightPct }]);
    window.setTimeout(() => {
      setBurstEmojis((prev) => prev.filter((x) => x.id !== id));
    }, 1150);
  }, []);

  // Collect real video posts from Firestore posts
  const allVideoPosts = useMemo(
    () => posts.filter((p) => p.mediaType === 'video'),
    [posts]
  );

  // Filter & rank video posts by lens and search
  const filteredVideoPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allVideoPosts.filter((p) => {
      if (hiddenReelIds.includes(p.id)) return false;
      if (activeFolderFilter !== 'all' && reelFolderMap[p.id] !== activeFolderFilter) return false;
      if (lens === 'following') {
        const isMine = p.authorId === currentUid || p.author === userName;
        const isFollowed = Boolean(p.authorId && followingIds.has(p.authorId));
        if (!isMine && !isFollowed) return false;
      }
      if (lens === 'saved') {
        const inFavs = favoritePostIds.includes(p.id);
        const inMegaSaved = megaState.savedReelIds.includes(p.id);
        const inMegaLiked = megaState.likedReelIds.includes(p.id) || p.likedByMe;
        if (!inFavs && !inMegaSaved && !inMegaLiked) return false;
      }
      if (lens === 'literary') {
        const txt = `${p.content} ${p.category} ${p.linkedNovelTitle || ''}`.toLowerCase();
        const isLiterary =
          Boolean(p.linkedNovelId) ||
          txt.includes('رواية') ||
          txt.includes('كتاب') ||
          txt.includes('قصة') ||
          txt.includes('مراجعة') ||
          txt.includes('اقتباس');
        if (!isLiterary) return false;
      }
      if (q) {
        const hay = `${p.content} ${p.author} ${p.category} ${p.linkedNovelTitle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (lens === 'trending') {
      return [...list].sort((a, b) => {
        const scoreA = a.likes * 2 + (a.commentsCount ?? a.comments.length) * 3 + (a.sharesCount ?? 0) * 2;
        const scoreB = b.likes * 2 + (b.commentsCount ?? b.comments.length) * 3 + (b.sharesCount ?? 0) * 2;
        return scoreB - scoreA;
      });
    }

    if (lens === 'for_you') {
      return [...list].sort((a, b) => {
        const followBoostA = a.authorId && followingIds.has(a.authorId) ? 8 : 0;
        const followBoostB = b.authorId && followingIds.has(b.authorId) ? 8 : 0;
        const engA = a.likes + (a.commentsCount ?? a.comments.length) * 2 + followBoostA;
        const engB = b.likes + (b.commentsCount ?? b.comments.length) * 2 + followBoostB;
        if (engB !== engA) return engB - engA;
        return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
      });
    }

    return list;
  }, [
    allVideoPosts,
    lens,
    searchQuery,
    currentUid,
    userName,
    followingIds,
    favoritePostIds,
    megaState.savedReelIds,
    megaState.likedReelIds,
    hiddenReelIds,
    activeFolderFilter,
    reelFolderMap,
  ]);

  const usingShowcase = allVideoPosts.length === 0;
  const activeItems: Array<SocialPost | ShowcaseReel> = usingShowcase
    ? SHOWCASE_REELS
    : filteredVideoPosts;

  const safeIdx =
    activeItems.length > 0 ? Math.min(Math.max(0, activeIndex), activeItems.length - 1) : 0;
  const currentItem = activeItems[safeIdx];
  const isShowcaseItem = Boolean(
    currentItem && 'isShowcase' in currentItem && currentItem.isShowcase
  );
  const currentPost = !isShowcaseItem ? (currentItem as SocialPost | undefined) : undefined;
  const currentShowcase = isShowcaseItem ? (currentItem as ShowcaseReel) : undefined;

  // Track watched reel cleanly on switch
  useEffect(() => {
    if (!currentItem) return;
    setCurTime(0);
    setTotalTime(0);
    const updated = recordReelWatched(currentItem.id);
    setStats(updated);
  }, [currentItem?.id]);

  // Cleanup Web Speech on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stepReel = useCallback(
    (delta: number) => {
      if (activeItems.length === 0) return;
      setActiveIndex((prev) => {
        const len = activeItems.length;
        return (prev + delta + len) % len;
      });
      awardMegaXp(5, { reelsWatched: 1 });
    },
    [activeItems.length]
  );

  // Like & Bookmark unified across real posts + local MegaState
  const currentIsLiked = currentPost
    ? Boolean(currentPost.likedByMe || currentPost.myReaction || megaState.likedReelIds.includes(currentPost.id))
    : currentShowcase
    ? megaState.likedReelIds.includes(currentShowcase.id)
    : false;

  const currentIsSaved = currentPost
    ? Boolean(favoritePostIds.includes(currentPost.id) || megaState.savedReelIds.includes(currentPost.id))
    : currentShowcase
    ? megaState.savedReelIds.includes(currentShowcase.id)
    : false;

  const handleToggleLikeCurrent = useCallback(() => {
    if (!currentItem) return;
    if (currentPost && onToggleLike) {
      onToggleLike(currentPost.id);
      if (settings.autoBookmarkOnLike && !currentIsSaved && onToggleFavoritePost) {
        onToggleFavoritePost(currentPost);
      }
      awardMegaXp(5);
      return;
    }
    const st = loadMegaState();
    const exists = st.likedReelIds.includes(currentItem.id);
    const likedReelIds = exists
      ? st.likedReelIds.filter((id) => id !== currentItem.id)
      : [...st.likedReelIds, currentItem.id];
    saveMegaState({ ...st, likedReelIds });
    if (!exists) awardMegaXp(5);
  }, [currentItem, currentPost, onToggleLike, settings.autoBookmarkOnLike, currentIsSaved, onToggleFavoritePost]);

  const handleToggleSaveCurrent = useCallback(() => {
    if (!currentItem) return;
    if (currentPost && onToggleFavoritePost) {
      onToggleFavoritePost(currentPost);
      return;
    }
    const st = loadMegaState();
    const exists = st.savedReelIds.includes(currentItem.id);
    const savedReelIds = exists
      ? st.savedReelIds.filter((id) => id !== currentItem.id)
      : [...st.savedReelIds, currentItem.id];
    saveMegaState({ ...st, savedReelIds });
    onToast(exists ? 'تمت الإزالة من المحفوظات.' : 'تم حفظ المقطع في مفضلتك.');
  }, [currentItem, currentPost, onToggleFavoritePost, onToast]);

  // Keyboard shortcuts while watching in stage mode
  useEffect(() => {
    if (workspace !== 'watch' || settings.viewMode !== 'stage' || !settings.enableKeyboardShortcuts) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        stepReel(1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        stepReel(-1);
      } else if (e.key === ' ') {
        e.preventDefault();
        playerControlRef.current?.togglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'l') {
        handleToggleLikeCurrent();
      } else if (e.key.toLowerCase() === 'h') {
        updateSetting('cleanCinemaHud', !settings.cleanCinemaHud);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    workspace,
    settings.viewMode,
    settings.enableKeyboardShortcuts,
    settings.cleanCinemaHud,
    stepReel,
    handleToggleLikeCurrent,
    updateSetting,
  ]);

  // Double-tap / click handler on the video stage
  const handleStageTap = () => {
    if (didHold2xRef.current) {
      didHold2xRef.current = false;
      return;
    }
    const now = Date.now();
    if (settings.enableDoubleTapLike && now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      if (!currentIsLiked) {
        handleToggleLikeCurrent();
      }
      setDoubleTapHeartVisible(true);
      launchEmojiBurst('❤️');
      window.setTimeout(() => setDoubleTapHeartVisible(false), 750);
      return;
    }
    lastTapRef.current = now;
    playerControlRef.current?.togglePlay();
  };

  // Hold-for-2x temporary speed gesture
  const handleStagePointerDown = () => {
    didHold2xRef.current = false;
    if (holdSpeedTimerRef.current !== null) window.clearTimeout(holdSpeedTimerRef.current);
    holdSpeedTimerRef.current = window.setTimeout(() => {
      prevSpeedRef.current = speed;
      didHold2xRef.current = true;
      setHolding2x(true);
      setSpeed(2);
    }, 360);
  };

  const handleStagePointerUp = () => {
    if (holdSpeedTimerRef.current !== null) {
      window.clearTimeout(holdSpeedTimerRef.current);
      holdSpeedTimerRef.current = null;
    }
    if (holding2x) {
      setHolding2x(false);
      setSpeed(prevSpeedRef.current);
    }
  };

  // Mobile vertical swipe gesture to flip between reels
  const handleStageTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleStageTouchEnd = (e: React.TouchEvent) => {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null || activeItems.length <= 1) return;
    const endY = e.changedTouches[0]?.clientY ?? startY;
    const diff = startY - endY;
    if (Math.abs(diff) > 55) {
      stepReel(diff > 0 ? 1 : -1);
    }
  };

  // Mouse wheel navigation inside stage
  const handleStageWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaY) < 28) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 420) return;
    wheelLockRef.current = now;
    stepReel(e.deltaY > 0 ? 1 : -1);
  };

  // TTS Caption Reader
  const toggleSpeakCurrent = () => {
    if (!currentItem) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('القراءة الصوتية غير مدعومة في هذا المتصفح.');
      return;
    }
    if (speakingId === currentItem.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const authorName = currentPost ? currentPost.author : currentShowcase?.author || '';
    const caption = currentPost ? currentPost.content : currentShowcase?.caption || '';
    const utter = new SpeechSynthesisUtterance(`${authorName}: ${caption}`);
    utter.lang = 'ar-SA';
    utter.rate = settings.ttsRate;
    utter.onend = () => setSpeakingId((cur) => (cur === currentItem.id ? null : cur));
    utter.onerror = () => setSpeakingId((cur) => (cur === currentItem.id ? null : cur));
    setSpeakingId(currentItem.id);
    window.speechSynthesis.speak(utter);
  };

  // AI Smart Reel Insight (free-tier gemini-3.5-flash-lite)
  const handleAnalyzeReelWithAi = async () => {
    if (!currentItem || aiLoadingId) return;
    if (aiInsightsById[currentItem.id]) {
      setAiInsightsById((prev) => {
        const copy = { ...prev };
        delete copy[currentItem.id];
        return copy;
      });
      return;
    }
    const text = currentPost
      ? currentPost.content
      : `${currentShowcase?.title ?? ''}\n${currentShowcase?.caption ?? ''}`;
    setAiLoadingId(currentItem.id);
    try {
      const prompt = `حلّل وصف هذا المقطع القصير في منصة عاصم بأسلوب عربي مشوّق في 3 نقاط قصيرة فقط (الفكرة الجوهرية، القيمة الأدبية أو الإبداعية، سؤال نقاشي للجمهور):\n\n${text}`;
      const resp = await fetch('/api/ai/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: [],
          model: 'gemini-3.5-flash-lite',
          useSearch: false,
        }),
      });
      if (!resp.ok) throw new Error('ai failed');
      const data = (await resp.json()) as { reply?: string };
      if (data.reply?.trim()) {
        setAiInsightsById((prev) => ({ ...prev, [currentItem.id]: data.reply!.trim() }));
        setStats(incrementReelStat('aiAnalysesUsed'));
        awardMegaXp(10);
      } else {
        throw new Error('empty');
      }
    } catch {
      onToast('تعذر تحليل المقطع حالياً — تأكد من الاتصال بالإنترنت.');
    } finally {
      setAiLoadingId(null);
    }
  };

  // Active CSS filter & glow styling
  const activeFilterCss = useMemo(() => buildVideoCssFilter(settings), [settings]);
  const activeFilterMeta = useMemo(
    () =>
      REELS_VISUAL_FILTERS.find((f) => f.id === settings.visualFilter) ?? REELS_VISUAL_FILTERS[0],
    [settings.visualFilter]
  );

  // Follow status for current real creator
  const creatorUid = currentPost?.authorId || '';
  const isOwnReel =
    Boolean(currentPost) &&
    ((Boolean(currentUid) && creatorUid === currentUid) || currentPost?.author === userName);
  const isFollowingCreator = Boolean(creatorUid && followingIds.has(creatorUid));

  const linkedNovel = useMemo(() => {
    if (!currentPost?.linkedNovelId) return undefined;
    return novels.find((n) => n.id === currentPost.linkedNovelId);
  }, [currentPost?.linkedNovelId, novels]);

  const captionSizeClass =
    settings.captionSize === 'lg'
      ? 'text-sm leading-relaxed'
      : settings.captionSize === 'sm'
      ? 'text-[11px] leading-snug'
      : 'text-xs leading-relaxed';

  // =========================================================================
  // CREATE REEL STUDIO STATE (Upload + Live Camera Recorder + AI Teleprompter)
  // =========================================================================
  const [createMode, setCreateMode] = useState<'upload' | 'camera'>('upload');
  const [createCaption, setCreateCaption] = useState('');
  const [createPrivacy, setCreatePrivacy] = useState<PostPrivacy>('public');
  const [createLinkedNovelId, setCreateLinkedNovelId] = useState('');
  const [pickedVideoFile, setPickedVideoFile] = useState<File | null>(null);
  const [pickedVideoPreviewUrl, setPickedVideoPreviewUrl] = useState<string | null>(null);
  const [publishingReel, setPublishingReel] = useState(false);

  // AI Script & Teleprompter
  const [aiTopicInput, setAiTopicInput] = useState('');
  const [generatingScript, setGeneratingScript] = useState(false);
  const [teleprompterText, setTeleprompterText] = useState('');
  const [showTeleprompter, setShowTeleprompter] = useState(true);

  // Live Camera Recorder
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraMirrored, setCameraMirrored] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!pickedVideoFile) {
      setPickedVideoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pickedVideoFile);
    setPickedVideoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pickedVideoFile]);

  const stopCameraStream = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
    setRecording(false);
  }, []);

  useEffect(() => {
    if (workspace !== 'create' || createMode !== 'camera') {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [workspace, createMode, stopCameraStream]);

  const startCamera = async (facing: 'user' | 'environment' = cameraFacing) => {
    stopCameraStream();
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('هذا المتصفح لا يدعم تشغيل الكاميرا المباشرة.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: true,
      });
      mediaStreamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          void cameraVideoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('تعذر الوصول للكاميرا أو الميكروفون — اسمح بالإذن من المتصفح أو ارفع فيديو جاهزاً.');
    }
  };

  const startRecording = () => {
    if (!mediaStreamRef.current || recording) return;
    recordedChunksRef.current = [];
    setRecordSec(0);
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = mimeType
        ? new MediaRecorder(mediaStreamRef.current, { mimeType })
        : new MediaRecorder(mediaStreamRef.current);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setRecording(false);
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'video/webm',
        });
        if (blob.size > 0) {
          const file = new File([blob], `assem_reel_2050_${Date.now()}.webm`, {
            type: blob.type || 'video/webm',
          });
          setPickedVideoFile(file);
          stopCameraStream();
          setCreateMode('upload');
          onToast('تم التقاط الريلز بنجاح! راجعه ثم انشره.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSec((s) => {
          if (s + 1 >= 45) {
            if (mediaRecorderRef.current?.state === 'recording') {
              mediaRecorderRef.current.stop();
            }
            return 45;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setCameraError('تعذر بدء التسجيل — استخدم خيار رفع الفيديو من الجهاز.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleGenerateAiScript = async () => {
    if (generatingScript) return;
    setGeneratingScript(true);
    const chosenNovel = novels.find((n) => n.id === createLinkedNovelId);
    const topicHint =
      aiTopicInput.trim() ||
      (chosenNovel ? `تقديم مشوّق للرواية: ${chosenNovel.title} — ${chosenNovel.tagline}` : 'مقطع أدبي أو مراجعة كتاب ملهمة لمدة 30 ثانية');

    try {
      const prompt = `اكتب نص ريلز عربي قصير وحديث (30 ثانية قراءة بصوت عالٍ) لموضوع: "${topicHint}".
أعد الإخراج بالتنسيق التالي:
- جملة خطّافة (Hook) قوية في البداية
- 3 جمل سريعة ومؤثرة للقراءة أمام الكاميرا
- 3 وسوم عربية مناسبة في السطر الأخير
أعد النص جاهزاً مباشرة بدون مقدمات.`;
      const resp = await fetch('/api/ai/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: [],
          model: 'gemini-3.5-flash-lite',
          useSearch: false,
        }),
      });
      if (!resp.ok) throw new Error('ai failed');
      const data = (await resp.json()) as { reply?: string };
      if (data.reply?.trim()) {
        const clean = data.reply.trim();
        setTeleprompterText(clean);
        if (!createCaption.trim()) {
          setCreateCaption(clean);
        }
        onToast('تم توليد سيناريو الريلز والملقّن بالذكاء الاصطناعي!');
      } else {
        throw new Error('empty');
      }
    } catch {
      onToast('تعذر توليد السيناريو الآن — يمكنك كتابته يدوياً.');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handlePublishCreatedReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedVideoFile) {
      onToast('اختر فيديو أو سجّل مقطعاً بالكاميرا أولاً.');
      return;
    }
    if (!onAddPost) {
      onToast('خدمة النشر السحابي غير متاحة في هذا العرض.');
      return;
    }
    setPublishingReel(true);
    try {
      const linked = novels.find((n) => n.id === createLinkedNovelId);
      const caption =
        createCaption.trim() ||
        (linked ? `🎬 ريلز عن رواية «${linked.title}» #ريلز_2050` : '🎬 مقطع جديد على ريلز عاصم #ريلز_2050');

      await onAddPost(
        caption,
        'ريلز 2050',
        pickedVideoFile,
        createPrivacy,
        undefined,
        linked ? { linkedNovelId: linked.id, linkedNovelTitle: linked.title } : undefined
      );
      setStats(incrementReelStat('creatorReelsPublished'));
      awardMegaXp(35, { draftsPublished: 1 });
      setPickedVideoFile(null);
      setCreateCaption('');
      setTeleprompterText('');
      setWorkspace('watch');
      setLens('for_you');
      setActiveIndex(0);
      onToast('تم نشر الريلز على السحابة بنجاح!');
    } catch {
      onToast('تعذر نشر الريلز — تأكد من حجم الفيديو (الحد 40 ميجابايت) والاتصال.');
    } finally {
      setPublishingReel(false);
    }
  };

  // Helper to get registered user photo for creator avatar
  const getAuthorPhoto = (post?: SocialPost) => {
    if (!post) return undefined;
    if (post.authorPhoto) return post.authorPhoto;
    if (post.authorId) {
      const reg = registeredUsers.find((u) => u.uid === post.authorId);
      if (reg?.photoDataUrl) return reg.photoDataUrl;
    }
    if (post.author === userName) return photoUrl;
    return undefined;
  };

  return (
    <div className="space-y-4">
      {/* =================================================================== */}
      {/* TOP FUTURISTIC 2050 COMMAND BAR */}
      {/* =================================================================== */}
      <div className="rounded-2xl bg-slate-950/90 border border-cyan-400/30 p-3.5 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/30 via-fuchsia-500/25 to-indigo-600/30 border border-cyan-300/50 flex items-center justify-center shrink-0">
              <Film className="w-5 h-5 text-cyan-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-display font-black text-white">
                  ريلز عاصم 2050
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-[10px] font-bold text-cyan-100 tabular-nums">
                  {allVideoPosts.length} مقطع سحابي
                </span>
              </div>
              <p className="text-[11px] text-slate-300 tabular-nums">
                شاهدت {stats.totalWatchedCount} مقطعاً · {stats.capturedSnapshots} لقطة · {stats.aiAnalysesUsed} تحليل ذكي
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWorkspace('watch')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                workspace === 'watch'
                  ? 'bg-gradient-to-l from-cyan-500 to-sky-500 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>المشاهدة</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspace('create')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                workspace === 'create'
                  ? 'bg-gradient-to-l from-fuchsia-500 to-rose-500 text-white'
                  : 'bg-fuchsia-500/20 hover:bg-fuchsia-500/35 text-fuchsia-100 border border-fuchsia-400/50'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إنشاء ريلز 2050</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspace('settings')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                workspace === 'settings'
                  ? 'bg-gradient-to-l from-amber-400 to-yellow-400 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>الإعدادات</span>
            </button>
          </div>
        </div>

        {/* Feed Lenses & Search (Only in Watch mode) */}
        {workspace === 'watch' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'for_you' as ReelsFeedLens, label: 'مختار لك', Icon: Sparkles },
                  { id: 'following' as ReelsFeedLens, label: 'المتابَعون', Icon: UserCheck },
                  { id: 'trending' as ReelsFeedLens, label: 'الأكثر تفاعلاً', Icon: Flame },
                  { id: 'literary' as ReelsFeedLens, label: 'روايات وكتب', Icon: BookOpen },
                  { id: 'saved' as ReelsFeedLens, label: 'المحفوظات', Icon: Bookmark },
                ]
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setLens(id);
                    setActiveIndex(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    lens === id
                      ? 'bg-cyan-500/25 border border-cyan-300 text-cyan-100'
                      : 'bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="بحث في الريلز أو الوسوم…"
                  className="w-full rounded-xl bg-slate-900 border border-white/15 pr-8 pl-2.5 py-1 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="inline-flex rounded-xl bg-slate-900 border border-white/15 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => updateSetting('viewMode', 'stage')}
                  title="منصة السينما 9:16"
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    settings.viewMode === 'stage'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">سينما</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting('viewMode', 'grid')}
                  title="شبكة الاستكشاف البانورامية"
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    settings.viewMode === 'grid'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">شبكة</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {workspace === 'watch' && (
          <ReelsProExtrasBar
            activeReelId={currentItem && !('isShowcase' in currentItem) ? currentItem.id : undefined}
            activeFolderFilter={activeFolderFilter}
            onChangeFolderFilter={(f) => {
              setActiveFolderFilter(f);
              setActiveIndex(0);
            }}
            reelFolderMap={reelFolderMap}
            onAssignReelFolder={(reelId, folder) => {
              const next = { ...reelFolderMap };
              if (folder) {
                next[reelId] = folder;
                onToast('تم حفظ المقطع داخل المجلد المختار');
              } else {
                delete next[reelId];
                onToast('تمت إزالة المقطع من المجلد');
              }
              setReelFolderMap(next);
              saveReelFolderMap(next);
            }}
            hiddenCount={hiddenReelIds.length}
            onHideActiveReel={(reelId) => {
              const next = Array.from(new Set([...hiddenReelIds, reelId]));
              setHiddenReelIds(next);
              saveNotInterestedReels(next);
              onToast('تم إخفاء هذا المقطع من خلاصتك (غير مهتم)');
            }}
            onResetHiddenReels={() => {
              setHiddenReelIds([]);
              saveNotInterestedReels([]);
              onToast('تمت استعادة جميع المقاطع المخفية');
            }}
            extraPrefs={extraPrefs}
            onUpdateExtraPrefs={(patch) => {
              const next = { ...extraPrefs, ...patch };
              setExtraPrefs(next);
              saveReelsExtraPrefs(next);
            }}
            onToast={onToast}
          />
        )}
      </div>

      {/* =================================================================== */}
      {/* WORKSPACE 1: WATCH (STAGE OR PANORAMIC GRID) */}
      {/* =================================================================== */}
      {workspace === 'watch' && (
        <>
          {activeItems.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/85 border border-white/10 p-8 text-center space-y-3">
              <Film className="w-10 h-10 text-cyan-300 mx-auto" />
              <p className="text-sm font-bold text-white">
                لا توجد مقاطع ريلز مطابقة لهذا الفلتر حالياً.
              </p>
              <p className="text-xs text-slate-300">
                جرّب عدسة «مختار لك» أو أنشئ مقطعك الأول الآن عبر الكاميرا أو الرفع السحابي.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLens('for_you');
                    setSearchQuery('');
                    setActiveFolderFilter('all');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                >
                  عرض كل الريلز
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspace('create')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-l from-fuchsia-500 to-cyan-500 text-slate-950 text-xs font-black cursor-pointer"
                >
                  + إنشاء ريلز 2050
                </button>
              </div>
            </div>
          ) : settings.viewMode === 'grid' ? (
            /* PANORAMIC GRID VIEW */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {activeItems.map((item, idx) => {
                const isShow = 'isShowcase' in item && item.isShowcase;
                const post = !isShow ? (item as SocialPost) : null;
                const showcase = isShow ? (item as ShowcaseReel) : null;
                const watched = stats.watchedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setActiveIndex(idx);
                      updateSetting('viewMode', 'stage');
                    }}
                    className="group relative rounded-2xl overflow-hidden bg-slate-950 border border-white/15 hover:border-cyan-400/60 transition cursor-pointer flex flex-col"
                  >
                    <div className="relative h-56 bg-black overflow-hidden">
                      {post ? (
                        <UniversalVideoPlayer
                          cacheKey={post.id}
                          chunkCollectionPath={
                            post.mediaChunkCount
                              ? post.privacy === 'only_me' && post.authorId
                                ? ['users', post.authorId, 'private_posts', post.id, 'media_chunks']
                                : ['posts', post.id, 'media_chunks']
                              : undefined
                          }
                          chunkCount={post.mediaChunkCount}
                          srcUrl={post.mediaUrl}
                          posterUrl={post.mediaPosterUrl}
                          fileName={post.mediaName}
                          mimeType={post.mediaMimeType}
                          sizeBytes={post.mediaSizeBytes}
                          compact
                          videoFilterCss={activeFilterCss}
                          className="w-full h-full max-h-none object-cover"
                        />
                      ) : (
                        <div
                          className={`w-full h-full bg-gradient-to-br ${showcase?.gradient} p-4 flex flex-col items-center justify-center text-center gap-2`}
                        >
                          <Film className="w-8 h-8 text-cyan-300" />
                          <p className="text-sm font-black text-white">{showcase?.title}</p>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/40 pointer-events-none" />
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-white tabular-nums">
                          #{idx + 1}
                        </span>
                        {watched && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-bold text-emerald-100">
                            تمت المشاهدة
                          </span>
                        )}
                      </div>
                      <span className="absolute inset-0 m-auto w-11 h-11 rounded-full bg-cyan-500/85 text-slate-950 flex items-center justify-center opacity-85 group-hover:scale-110 transition shadow-lg">
                        <Play className="w-5 h-5 fill-current mr-[-2px]" />
                      </span>
                    </div>

                    <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-bold text-cyan-200 truncate">
                          {post ? post.author : showcase?.author}
                        </p>
                        <p className="text-xs text-slate-200 line-clamp-2 mt-0.5">
                          {post ? post.content : showcase?.caption}
                        </p>
                      </div>
                      {post && (
                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px] text-slate-300 tabular-nums">
                          <span className="flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-rose-400" />
                            {post.likes}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageCircle className="w-3.5 h-3.5 text-sky-300" />
                            {Math.max(post.commentsCount ?? 0, post.comments.length)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Share2 className="w-3.5 h-3.5 text-emerald-300" />
                            {post.sharesCount ?? 0}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* SPATIAL 2050 9:16 CINEMA STAGE + LIVE INSIGHTS/COMMENTS SIDE PANEL */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* LEFT/CENTER: SPATIAL 9:16 STAGE COLUMN */}
              <div
                className={`${
                  commentsDrawerOpen ? 'lg:col-span-7' : 'lg:col-span-8 lg:col-start-3'
                } flex flex-col items-center gap-3`}
              >
                {/* Live Quick Cinema Bar above Stage */}
                {!settings.cleanCinemaHud && (
                  <div className="w-full max-w-lg flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/85 border border-white/10 px-3 py-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto cosmic-scroll">
                      <Palette className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      {REELS_VISUAL_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateSetting('visualFilter', f.id)}
                          className={`shrink-0 px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                            settings.visualFilter === f.id
                              ? f.badgeClass
                              : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const i = SPEED_OPTIONS.indexOf(speed);
                          const next = SPEED_OPTIONS[(i + 1) % SPEED_OPTIONS.length];
                          setSpeed(next);
                        }}
                        title="سرعة التشغيل"
                        className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-100 text-[11px] font-black tabular-nums cursor-pointer"
                      >
                        {speed}x
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateSetting(
                            'aspectFitMode',
                            settings.aspectFitMode === 'contain' ? 'cover' : 'contain'
                          )
                        }
                        title={settings.aspectFitMode === 'contain' ? 'ملء الشاشة' : 'ملاءمة كاملة'}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-100 cursor-pointer"
                      >
                        {settings.aspectFitMode === 'contain' ? 'احتواء' : 'ملء'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setFlipStage((v) => !v)}
                        title="عكس الصورة أفقياً"
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          flipStage
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-white/10 hover:bg-white/20 text-slate-200'
                        }`}
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setZoomStage((v) => !v)}
                        title="تكبير سينمائي 1.2×"
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          zoomStage
                            ? 'bg-fuchsia-500 text-white'
                            : 'bg-white/10 hover:bg-white/20 text-slate-100'
                        }`}
                      >
                        1.2×
                      </button>

                      <button
                        type="button"
                        onClick={() => updateSetting('cleanCinemaHud', true)}
                        title="إخفاء الواجهة الجانبية (H)"
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Spatial Glow Container + Stage */}
                <div
                  ref={stageContainerRef}
                  onWheel={handleStageWheel}
                  onTouchStart={handleStageTouchStart}
                  onTouchEnd={handleStageTouchEnd}
                  onPointerDown={handleStagePointerDown}
                  onPointerUp={handleStagePointerUp}
                  onPointerLeave={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  className="relative w-full max-w-[410px] flex items-center justify-center"
                >
                  {settings.spatialAmbientGlow && !extraPrefs.dataSaverMode && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-br ${activeFilterMeta.glowClass} blur-2xl opacity-80`}
                    />
                  )}

                  <div className="relative w-full h-[540px] sm:h-[580px] rounded-[1.75rem] overflow-hidden border border-cyan-400/40 bg-slate-950 shadow-2xl select-none">
                    {/* Video or Showcase Card */}
                    {currentPost ? (
                      <div
                        onClick={handleStageTap}
                        style={{
                          transform: `${flipStage ? 'scaleX(-1) ' : ''}${zoomStage ? 'scale(1.2)' : 'scale(1)'}`,
                          transition: 'transform 220ms ease-out',
                        }}
                        className="w-full h-full bg-black flex items-center justify-center cursor-pointer"
                      >
                        <UniversalVideoPlayer
                          key={currentPost.id}
                          cacheKey={currentPost.id}
                          chunkCollectionPath={
                            currentPost.mediaChunkCount
                              ? currentPost.privacy === 'only_me' && currentPost.authorId
                                ? [
                                    'users',
                                    currentPost.authorId,
                                    'private_posts',
                                    currentPost.id,
                                    'media_chunks',
                                  ]
                                : ['posts', currentPost.id, 'media_chunks']
                              : undefined
                          }
                          chunkCount={currentPost.mediaChunkCount}
                          srcUrl={currentPost.mediaUrl}
                          posterUrl={currentPost.mediaPosterUrl}
                          fileName={currentPost.mediaName}
                          mimeType={currentPost.mediaMimeType}
                          sizeBytes={currentPost.mediaSizeBytes}
                          canRepair={isOwnReel}
                          postPrivacy={currentPost.privacy}
                          postAuthorId={currentPost.authorId}
                          externalMuted={muted}
                          externalLoop={loop}
                          externalPlaybackRate={speed}
                          externalVolume={volume / 100}
                          videoFilterCss={activeFilterCss}
                          objectFit={settings.aspectFitMode}
                          hideBuiltInControls
                          autoPlayOnReady={!extraPrefs.dataSaverMode}
                          onProgressChange={(c, t, playing) => {
                            setCurTime(c);
                            setTotalTime(t);
                            setIsPlaying(playing);
                          }}
                          onPlaybackEnded={() => {
                            if (settings.autoAdvance && !loop && activeItems.length > 1) {
                              stepReel(1);
                            }
                          }}
                          externalControlRef={playerControlRef}
                          className="w-full h-full"
                        />
                      </div>
                    ) : currentShowcase ? (
                      <div
                        onClick={handleStageTap}
                        style={activeFilterCss ? { filter: activeFilterCss } : undefined}
                        className={`w-full h-full bg-gradient-to-br ${currentShowcase.gradient} p-6 flex flex-col items-center justify-center text-center gap-4 cursor-pointer`}
                      >
                        <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold text-cyan-200">
                          {currentShowcase.accentLabel}
                        </span>
                        <div className="w-16 h-16 rounded-2xl bg-cyan-500/25 border border-cyan-300/50 flex items-center justify-center shadow-lg">
                          <Film className="w-8 h-8 text-cyan-200" />
                        </div>
                        <h4 className="text-xl font-display font-black text-white">
                          {currentShowcase.title}
                        </h4>
                        <p className="text-sm text-slate-200 leading-relaxed max-w-xs">
                          {currentShowcase.caption}
                        </p>
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {currentShowcase.hashtags.map((h) => (
                            <span
                              key={h}
                              className="px-2 py-0.5 rounded-lg bg-black/35 border border-white/15 text-[11px] font-bold text-cyan-200"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setWorkspace('create');
                          }}
                          className="mt-2 px-4 py-2 rounded-xl bg-gradient-to-l from-cyan-400 to-fuchsia-500 text-slate-950 text-xs font-black cursor-pointer shadow-lg"
                        >
                          صوّر أو ارفع أول ريلز حقيقي
                        </button>
                      </div>
                    ) : null}

                    {/* Double-tap heart pop feedback */}
                    {doubleTapHeartVisible && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                        <div className="w-24 h-24 rounded-full bg-rose-500/30 backdrop-blur-sm flex items-center justify-center animate-bounce">
                          <Heart className="w-14 h-14 text-rose-400 fill-rose-500 drop-shadow-lg" />
                        </div>
                      </div>
                    )}

                    {/* Floating Emoji Reaction Bursts */}
                    {burstEmojis.map((item) => (
                      <span
                        key={item.id}
                        style={{ right: `${item.rightPct}%` }}
                        className="pointer-events-none absolute bottom-24 z-30 text-3xl animate-bounce drop-shadow-xl"
                      >
                        {item.emoji}
                      </span>
                    ))}

                    {/* Hold-for-2x Temporary Speed Badge */}
                    {holding2x && (
                      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black shadow-xl">
                        ⚡ 2x تسريع فوري
                      </div>
                    )}

                    {/* Live Auto-Captions Subtitle Overlay (when enabled) */}
                    {extraPrefs.autoCaptionsEnabled && currentItem && (
                      <div className="pointer-events-none absolute inset-x-4 bottom-28 z-20 flex justify-center">
                        <div className="px-3 py-1.5 rounded-xl bg-black/75 border border-white/20 text-center text-xs font-bold text-amber-100 max-w-full shadow-lg">
                          {(currentPost ? currentPost.content : currentShowcase?.caption || '')
                            .split(/[.،!\n]+/)
                            .filter(Boolean)[
                            Math.floor(curTime / 4) %
                              Math.max(
                                1,
                                (currentPost ? currentPost.content : currentShowcase?.caption || '')
                                  .split(/[.،!\n]+/)
                                  .filter(Boolean).length
                              )
                          ] || ''}
                        </div>
                      </div>
                    )}

                    {/* Data Saver Indicator */}
                    {extraPrefs.dataSaverMode && (
                      <div className="pointer-events-none absolute top-14 right-3 z-20 px-2 py-0.5 rounded-full bg-emerald-600/80 text-white text-[9.5px] font-black">
                        توفير البيانات نشط
                      </div>
                    )}

                    {/* Top Stage HUD */}
                    <div className="absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
                      <div className="flex items-center gap-1.5 pointer-events-auto">
                        <span className="px-2.5 py-1 rounded-full bg-black/70 border border-white/20 text-[11px] font-extrabold text-white tabular-nums backdrop-blur-md">
                          {safeIdx + 1} / {activeItems.length}
                        </span>
                        {settings.cleanCinemaHud && (
                          <button
                            type="button"
                            onClick={() => updateSetting('cleanCinemaHud', false)}
                            title="إظهار عناصر التحكم"
                            className="px-2.5 py-1 rounded-full bg-cyan-500/80 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>إظهار الواجهة</span>
                          </button>
                        )}
                      </div>

                      {!settings.cleanCinemaHud && (
                        <div className="flex items-center gap-1 pointer-events-auto">
                          <button
                            type="button"
                            onClick={() => setMuted((m) => !m)}
                            title={muted ? 'تشغيل الصوت (M)' : 'كتم الصوت (M)'}
                            className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer backdrop-blur-md"
                          >
                            {muted ? (
                              <VolumeX className="w-4 h-4 text-rose-300" />
                            ) : (
                              <Volume2 className="w-4 h-4 text-cyan-200" />
                            )}
                          </button>

                          {currentPost && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  playerControlRef.current?.captureSnapshot();
                                  setStats(incrementReelStat('capturedSnapshots'));
                                  onToast('تم التقاط وحفظ صورة PNG من اللقطة الحالية.');
                                }}
                                title="التقاط صورة من اللقطة الحالية"
                                className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer backdrop-blur-md"
                              >
                                <Camera className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void playerControlRef.current?.triggerPiP()}
                                title="صورة داخل صورة (PiP)"
                                className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer backdrop-blur-md"
                              >
                                <PictureInPicture2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => playerControlRef.current?.openTheater()}
                                title="عرض سينمائي مكبّر"
                                className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-cyan-200 flex items-center justify-center cursor-pointer backdrop-blur-md"
                              >
                                <Maximize2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void playerControlRef.current?.download()}
                                title="تنزيل المقطع"
                                className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-emerald-300 flex items-center justify-center cursor-pointer backdrop-blur-md"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right-Side Up/Down Reel Stepper */}
                    {!settings.cleanCinemaHud && activeItems.length > 1 && (
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => stepReel(-1)}
                          title="المقطع السابق (↑)"
                          className="w-9 h-9 rounded-full bg-black/70 hover:bg-cyan-500/80 hover:text-slate-950 text-white border border-white/20 flex items-center justify-center cursor-pointer backdrop-blur-md transition"
                        >
                          <ChevronUp className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepReel(1)}
                          title="المقطع التالي (↓)"
                          className="w-9 h-9 rounded-full bg-black/70 hover:bg-cyan-500/80 hover:text-slate-950 text-white border border-white/20 flex items-center justify-center cursor-pointer backdrop-blur-md transition"
                        >
                          <ChevronDown className="w-5 h-5" />
                        </button>
                      </div>
                    )}

                    {/* Left-Side Futuristic Vertical Action Dock */}
                    {!settings.cleanCinemaHud && currentItem && (
                      <div className="absolute left-2.5 bottom-20 z-20 flex flex-col items-center gap-2.5">
                        {/* Creator Avatar + Follow */}
                        {currentPost && (
                          <div className="relative mb-1">
                            <UserAvatar size="sm" photoUrl={getAuthorPhoto(currentPost)} />
                            {!isOwnReel && creatorUid && currentUid && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void toggleFollowUser({
                                    followerId: currentUid,
                                    followerName: userName,
                                    targetId: creatorUid,
                                    isCurrentlyFollowing: isFollowingCreator,
                                  });
                                }}
                                title={isFollowingCreator ? 'إلغاء المتابعة' : 'متابعة المبدع'}
                                className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-slate-950 cursor-pointer ${
                                  isFollowingCreator
                                    ? 'bg-emerald-400 text-slate-950'
                                    : 'bg-cyan-400 text-slate-950'
                                }`}
                              >
                                {isFollowingCreator ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <UserPlus className="w-3 h-3" />
                                )}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Like */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleLikeCurrent();
                          }}
                          title="إعجاب (L)"
                          className="flex flex-col items-center gap-0.5 cursor-pointer"
                        >
                          <span
                            className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                              currentIsLiked
                                ? 'bg-rose-500 text-white border-rose-300'
                                : 'bg-black/70 text-white border-white/20 hover:bg-black/90'
                            }`}
                          >
                            <Heart className={`w-5 h-5 ${currentIsLiked ? 'fill-current' : ''}`} />
                          </span>
                          {currentPost && (
                            <span className="text-[10px] font-bold text-white tabular-nums drop-shadow">
                              {currentPost.likes}
                            </span>
                          )}
                        </button>

                        {/* Comments */}
                        {currentPost && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCommentsDrawerOpen((o) => !o);
                            }}
                            title="التعليقات والتحليل"
                            className="flex flex-col items-center gap-0.5 cursor-pointer"
                          >
                            <span
                              className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                                commentsDrawerOpen
                                  ? 'bg-cyan-500 text-slate-950 border-cyan-200'
                                  : 'bg-black/70 text-white border-white/20 hover:bg-black/90'
                              }`}
                            >
                              <MessageCircle className="w-5 h-5" />
                            </span>
                            <span className="text-[10px] font-bold text-white tabular-nums drop-shadow">
                              {Math.max(currentPost.commentsCount ?? 0, currentPost.comments.length)}
                            </span>
                          </button>
                        )}

                        {/* Bookmark */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSaveCurrent();
                          }}
                          title="حفظ في المفضلة"
                          className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border cursor-pointer transition ${
                            currentIsSaved
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-black/70 text-white border-white/20 hover:bg-black/90'
                          }`}
                        >
                          <Bookmark className={`w-5 h-5 ${currentIsSaved ? 'fill-current' : ''}`} />
                        </button>

                        {/* AI Analysis */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCommentsDrawerOpen(true);
                            void handleAnalyzeReelWithAi();
                          }}
                          title="تحليل ذكي للمقطع"
                          className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border cursor-pointer transition ${
                            aiInsightsById[currentItem.id]
                              ? 'bg-fuchsia-500 text-white border-fuchsia-200'
                              : 'bg-black/70 text-fuchsia-200 border-white/20 hover:bg-fuchsia-500/35'
                          }`}
                        >
                          {aiLoadingId === currentItem.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Wand2 className="w-4 h-4" />
                          )}
                        </button>

                        {/* TTS Speak Caption */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSpeakCurrent();
                          }}
                          title="قراءة الوصف بصوت عالٍ"
                          className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border cursor-pointer transition ${
                            speakingId === currentItem.id
                              ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                              : 'bg-black/70 text-white border-white/20 hover:bg-black/90'
                          }`}
                        >
                          <Mic className="w-4 h-4" />
                        </button>

                        {/* Creator Duet / Video Reply */}
                        {currentPost && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCreateCaption(`ردّ / دويتو مع @${currentPost.author}: `);
                              setWorkspace('create');
                              onToast(`جاهز لتصوير رد فيديو على «${currentPost.author}»!`);
                            }}
                            title="دويتو / رد بفيديو"
                            className="w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md bg-black/70 hover:bg-fuchsia-500/40 text-amber-200 border border-amber-300/40 cursor-pointer"
                          >
                            <Video className="w-4 h-4" />
                          </button>
                        )}

                        {/* Share */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (currentPost && onSharePost) {
                              onSharePost(currentPost);
                            } else {
                              void navigator.clipboard?.writeText(
                                currentPost ? currentPost.content : currentShowcase?.title || ''
                              );
                              onToast('تم نسخ وصف المقطع لمشاركته.');
                            }
                          }}
                          title="مشاركة المقطع"
                          className="w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md bg-black/70 hover:bg-black/90 text-emerald-200 border border-white/20 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>

                        {/* Spinning Audio Disc Visualizer */}
                        <div
                          title={isPlaying ? 'الصوت يعمل' : 'متوقف مؤقتاً'}
                          className={`w-9 h-9 rounded-full border-2 border-cyan-400/60 bg-gradient-to-br from-slate-800 via-cyan-950 to-fuchsia-950 flex items-center justify-center shadow-lg ${
                            isPlaying ? 'animate-spin' : ''
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
                        </div>
                      </div>
                    )}

                    {/* Bottom Interactive Caption & Scrubbing Timeline Overlay */}
                    {!settings.cleanCinemaHud && currentItem && (
                      <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/70 to-transparent pt-8 pb-3 px-3.5 pl-16 space-y-2">
                        {settings.showInteractiveCaptions && (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-black text-amber-200">
                                {currentPost ? currentPost.author : currentShowcase?.author}
                              </span>
                              {currentPost && !isOwnReel && creatorUid && currentUid && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void toggleFollowUser({
                                      followerId: currentUid,
                                      followerName: userName,
                                      targetId: creatorUid,
                                      isCurrentlyFollowing: isFollowingCreator,
                                    })
                                  }
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                    isFollowingCreator
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                                      : 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
                                  }`}
                                >
                                  {isFollowingCreator ? 'متابَع ✓' : '+ متابعة'}
                                </button>
                              )}
                              {linkedNovel && onOpenNovel && (
                                <button
                                  type="button"
                                  onClick={() => onOpenNovel(linkedNovel.id)}
                                  className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/60 text-[10px] font-bold text-amber-100 flex items-center gap-1 cursor-pointer"
                                >
                                  <BookOpen className="w-3 h-3" />
                                  <span>{linkedNovel.title}</span>
                                </button>
                              )}
                            </div>

                            <p className={`text-white line-clamp-2 ${captionSizeClass}`}>
                              {currentPost ? currentPost.content : currentShowcase?.caption}
                            </p>

                            {currentPost && extractHashtags(currentPost.content).length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {extractHashtags(currentPost.content).map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => {
                                      setSearchQuery(tag);
                                      setActiveIndex(0);
                                    }}
                                    className="text-[10px] font-bold text-cyan-300 hover:underline cursor-pointer"
                                  >
                                    {tag}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Interactive Scrub Bar for real video posts */}
                        {currentPost && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => playerControlRef.current?.togglePlay()}
                              title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                              className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              {isPlaying ? (
                                <Pause className="w-3 h-3" />
                              ) : (
                                <Play className="w-3 h-3" />
                              )}
                            </button>
                            <input
                              type="range"
                              dir="ltr"
                              min={0}
                              max={totalTime || 1}
                              step={0.1}
                              value={Math.min(curTime, totalTime || 1)}
                              onChange={(e) =>
                                playerControlRef.current?.seekTo(Number(e.target.value))
                              }
                              className="flex-1 h-1 accent-cyan-400 cursor-pointer"
                            />
                            <span className="text-[10px] font-bold text-slate-200 tabular-nums shrink-0">
                              {formatTimer(curTime)} / {formatTimer(totalTime)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setLoop((l) => !l)}
                              title={loop ? 'إيقاف التكرار' : 'تكرار المقطع'}
                              className={`p-1 rounded-md cursor-pointer ${
                                loop ? 'text-amber-300' : 'text-slate-400'
                              }`}
                            >
                              <Repeat className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Live 6-Reaction Bar + Emoji Burst + Volume + Swipe Hint under stage */}
                {!settings.cleanCinemaHud && (
                  <div className="w-full max-w-[410px] space-y-2">
                    {/* Quick Floating Emoji Burst Bar */}
                    <div className="rounded-xl bg-slate-950/85 border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold text-slate-300">تفاعل فوري:</span>
                      <div className="flex items-center gap-1">
                        {['🔥', '❤️', '😂', '🤯', '👏', '✨'].map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              launchEmojiBurst(em);
                              if (em === '❤️' && !currentIsLiked) handleToggleLikeCurrent();
                            }}
                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/20 text-base flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Reels Pro Mini Analytics Strip */}
                    <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold">
                      <div className="rounded-lg bg-slate-950/80 border border-white/10 py-1.5">
                        <p className="text-cyan-300 tabular-nums">{stats.totalWatchedCount}</p>
                        <p className="text-slate-400">مشاهدة</p>
                      </div>
                      <div className="rounded-lg bg-slate-950/80 border border-white/10 py-1.5">
                        <p className="text-amber-300 tabular-nums">{Object.keys(reelFolderMap).length}</p>
                        <p className="text-slate-400">مصنّف</p>
                      </div>
                      <div className="rounded-lg bg-slate-950/80 border border-white/10 py-1.5">
                        <p className="text-emerald-300 tabular-nums">{stats.capturedSnapshots}</p>
                        <p className="text-slate-400">لقطة</p>
                      </div>
                      <div className="rounded-lg bg-slate-950/80 border border-white/10 py-1.5">
                        <p className="text-fuchsia-300 tabular-nums">{stats.creatorReelsPublished}</p>
                        <p className="text-slate-400">نشرتَ</p>
                      </div>
                    </div>

                    {currentPost && onReactPost && (
                      <div className="rounded-xl bg-slate-950/85 border border-white/10 px-3 py-2 flex items-center justify-between gap-2">
                        <PostReactionsBar post={currentPost} onReact={onReactPost} compact />
                        <button
                          type="button"
                          onClick={() => setCommentsDrawerOpen((o) => !o)}
                          className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                        >
                          {commentsDrawerOpen ? 'إخفاء النقاش' : 'فتح النقاش والتحليل'}
                        </button>
                      </div>
                    )}

                    {settings.showSwipeHints && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
                        <span>
                          اختصارات: ↑↓ للتنقل · مسافة للتشغيل · M للصوت · L للإعجاب · نقر مزدوج
                        </span>
                        <div className="flex items-center gap-1.5" dir="ltr">
                          <Volume2 className="w-3 h-3 text-slate-300" />
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={muted ? 0 : volume}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setVolume(v);
                              setMuted(v === 0);
                            }}
                            className="w-16 h-1 accent-cyan-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* RIGHT SIDE DRAWER: COMMENTS + CREATOR INSIGHTS + AI ANALYSIS */}
              {commentsDrawerOpen && currentItem && (
                <div className="lg:col-span-5 rounded-2xl bg-slate-950/90 border border-cyan-400/30 p-4 space-y-3 shadow-2xl">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div className="flex items-center gap-2 min-w-0">
                      <Wand2 className="w-4 h-4 text-fuchsia-300 shrink-0" />
                      <h4 className="text-sm font-black text-white truncate">
                        التفاصيل والنقاش والتحليل الذكي
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCommentsDrawerOpen(false)}
                      className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Full Caption + Copy + Linked Novel */}
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-amber-200">
                        {currentPost ? currentPost.author : currentShowcase?.author}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            currentPost ? currentPost.content : currentShowcase?.caption || ''
                          );
                          onToast('تم نسخ الوصف.');
                        }}
                        className="text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        نسخ
                      </button>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {currentPost ? currentPost.content : currentShowcase?.caption}
                    </p>
                    {linkedNovel && onOpenNovel && (
                      <button
                        type="button"
                        onClick={() => onOpenNovel(linkedNovel.id)}
                        className="w-full py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 text-xs font-bold flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <BookOpen className="w-4 h-4" />
                          اقرأ الرواية: {linkedNovel.title}
                        </span>
                        <span>فتح</span>
                      </button>
                    )}
                  </div>

                  {/* AI Analysis Block */}
                  <div className="rounded-xl bg-fuchsia-950/35 border border-fuchsia-400/35 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-fuchsia-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        التحليل الذكي للمقطع
                      </span>
                      <button
                        type="button"
                        disabled={aiLoadingId === currentItem.id}
                        onClick={() => void handleAnalyzeReelWithAi()}
                        className="px-2.5 py-1 rounded-lg bg-fuchsia-500/30 hover:bg-fuchsia-500/45 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        {aiLoadingId === currentItem.id
                          ? 'جاري التحليل…'
                          : aiInsightsById[currentItem.id]
                          ? 'إخفاء'
                          : 'حلّل الآن'}
                      </button>
                    </div>
                    {aiInsightsById[currentItem.id] ? (
                      <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-wrap">
                        {aiInsightsById[currentItem.id]}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-300">
                        اضغط «حلّل الآن» لاستخلاص الفكرة الجوهرية وسؤال نقاشي ذكي حول المقطع.
                      </p>
                    )}
                  </div>

                  {/* Real-time Cloud Comments Thread */}
                  {currentPost ? (
                    <PostCommentsThread
                      post={currentPost}
                      currentUid={currentUid}
                      userName={userName}
                      userPhoto={photoUrl}
                      isPostOwner={isOwnReel}
                      onCommentsSynced={onCommentsSynced}
                      onFallbackLocalComment={onAddComment}
                    />
                  ) : (
                    <p className="text-xs text-slate-300 text-center py-3">
                      هذا مقطع تعريفي — شارك مقطع فيديو حقيقي لفتح التعليقات الفورية!
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* =================================================================== */}
      {/* WORKSPACE 2: CREATE REEL 2050 STUDIO (CAMERA + TELEPROMPTER + AI) */}
      {/* =================================================================== */}
      {workspace === 'create' && (
        <div className="rounded-2xl bg-slate-950/90 border border-fuchsia-400/35 p-4 sm:p-5 space-y-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h4 className="text-base font-display font-black text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-fuchsia-300" />
                استوديو إنشاء ريلز 2050
              </h4>
              <p className="text-xs text-slate-300">
                صوّر مباشرة بالكاميرا مع الملقّن الذكي أو ارفع فيديو جاهزاً للمزامنة السحابية (حتى 40 MB).
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-900 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => setCreateMode('upload')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  createMode === 'upload'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                رفع من الجهاز
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateMode('camera');
                  void startCamera(cameraFacing);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  createMode === 'camera'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                كاميرا 2050 + الملقّن
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* LEFT: MEDIA CAPTURE / PREVIEW */}
            <div className="lg:col-span-5 space-y-3">
              {createMode === 'upload' ? (
                <div className="space-y-3">
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept="video/*,.mp4,.mov,.m4v,.webm,.3gp,.mkv"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) setPickedVideoFile(f);
                    }}
                    className="hidden"
                  />

                  {pickedVideoPreviewUrl ? (
                    <div className="relative rounded-2xl overflow-hidden bg-black border border-cyan-400/40 h-[380px]">
                      <video
                        src={pickedVideoPreviewUrl}
                        controls
                        playsInline
                        style={activeFilterCss ? { filter: activeFilterCss } : undefined}
                        className="w-full h-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setPickedVideoFile(null)}
                        className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-rose-600/90 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        تبديل الفيديو
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => uploadInputRef.current?.click()}
                      className="w-full h-[320px] rounded-2xl border-2 border-dashed border-cyan-400/45 bg-slate-900/60 hover:bg-slate-900 flex flex-col items-center justify-center gap-3 p-6 text-center cursor-pointer transition"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center">
                        <Upload className="w-7 h-7 text-cyan-300" />
                      </div>
                      <p className="text-sm font-extrabold text-white">
                        اختر ملف فيديو (MP4 / WebM / MOV)
                      </p>
                      <p className="text-xs text-slate-300">
                        يتم تشفيره وتقسيمه سحابياً ليعمل تلقائياً لدى جميع أعضاء المنصة
                      </p>
                    </button>
                  )}
                </div>
              ) : (
                /* LIVE CAMERA + TELEPROMPTER */
                <div className="space-y-2.5">
                  <div className="relative rounded-2xl overflow-hidden bg-black border border-rose-400/45 h-[400px]">
                    <video
                      ref={cameraVideoRef}
                      muted
                      playsInline
                      style={{
                        filter: activeFilterCss || undefined,
                        transform: cameraMirrored ? 'scaleX(-1)' : undefined,
                      }}
                      className="w-full h-full object-cover"
                    />

                    {/* Teleprompter Overlay on Camera */}
                    {showTeleprompter && teleprompterText.trim() && (
                      <div className="absolute inset-x-3 top-12 max-h-40 overflow-y-auto rounded-xl bg-black/65 border border-cyan-400/40 p-3 backdrop-blur-sm">
                        <p className="text-xs sm:text-sm font-bold text-cyan-100 leading-relaxed whitespace-pre-wrap">
                          {teleprompterText}
                        </p>
                      </div>
                    )}

                    {/* Top Camera Status */}
                    <div className="absolute inset-x-3 top-2.5 flex items-center justify-between">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-black tabular-nums border ${
                          recording
                            ? 'bg-rose-600 text-white border-rose-300'
                            : 'bg-black/70 text-slate-200 border-white/20'
                        }`}
                      >
                        {recording ? `تسجيل ${formatTimer(recordSec)} / 00:45` : 'جاهز للتصوير'}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowTeleprompter((v) => !v)}
                          title="إظهار/إخفاء الملقّن"
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                            showTeleprompter
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-black/70 text-white border border-white/20'
                          }`}
                        >
                          الملقّن
                        </button>
                        <button
                          type="button"
                          onClick={() => setCameraMirrored((m) => !m)}
                          title="عكس الكاميرا أفقياً"
                          className="p-1.5 rounded-lg bg-black/70 text-white border border-white/20 cursor-pointer"
                        >
                          <FlipHorizontal className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = cameraFacing === 'user' ? 'environment' : 'user';
                            setCameraFacing(next);
                            void startCamera(next);
                          }}
                          title="تبديل الكاميرا الأمامية/الخلفية"
                          className="p-1.5 rounded-lg bg-black/70 text-white border border-white/20 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Camera Bottom Record Controls */}
                    <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-3">
                      {!cameraActive ? (
                        <button
                          type="button"
                          onClick={() => void startCamera(cameraFacing)}
                          className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-black cursor-pointer"
                        >
                          تشغيل الكاميرا
                        </button>
                      ) : !recording ? (
                        <button
                          type="button"
                          onClick={startRecording}
                          className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-2 shadow-xl border-2 border-white/80 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          بدء التسجيل
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="px-5 py-2.5 rounded-full bg-white text-rose-700 text-xs font-black flex items-center gap-2 shadow-xl border-2 border-rose-500 cursor-pointer"
                        >
                          <Square className="w-4 h-4 fill-current" />
                          إيقاف وحفظ اللقطة
                        </button>
                      )}
                    </div>
                  </div>
                  {cameraError && (
                    <p className="text-xs font-bold text-rose-300 bg-rose-500/15 border border-rose-400/40 rounded-xl p-2.5">
                      {cameraError}
                    </p>
                  )}
                </div>
              )}

              {/* Quick Filter Strip for Preview/Camera */}
              <div className="flex flex-wrap items-center gap-1.5">
                {REELS_VISUAL_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => updateSetting('visualFilter', f.id)}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                      settings.visualFilter === f.id
                        ? f.badgeClass
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* RIGHT: AI SCRIPT STUDIO + METADATA FORM */}
            <form onSubmit={(e) => void handlePublishCreatedReel(e)} className="lg:col-span-7 space-y-3.5">
              {/* AI Script + Teleprompter Box */}
              <div className="rounded-2xl bg-slate-900/85 border border-fuchsia-400/35 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-fuchsia-200 flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4" />
                    كاتب سيناريو ريلز بالذكاء الاصطناعي + الملقّن
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiTopicInput}
                    onChange={(e) => setAiTopicInput(e.target.value)}
                    placeholder="اكتب موضوع المقطع (مثلاً: مراجعة مشوّقة لرواية خيال علمي)…"
                    className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-fuchsia-400"
                  />
                  <button
                    type="button"
                    disabled={generatingScript}
                    onClick={() => void handleGenerateAiScript()}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-fuchsia-500 to-cyan-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {generatingScript ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>توليد هوك وسيناريو</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={teleprompterText}
                  onChange={(e) => setTeleprompterText(e.target.value)}
                  placeholder="نص الملقّن (يظهر فوق شاشة الكاميرا أثناء التصوير)…"
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs text-cyan-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Caption */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-200 block">
                  وصف الريلز والوسوم
                </label>
                <textarea
                  rows={3}
                  value={createCaption}
                  onChange={(e) => setCreateCaption(e.target.value)}
                  placeholder="اكتب وصفاً جذاباً للمقطع مع وسوم مثل #ريلز_2050 #روايات…"
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Link Novel + Privacy */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-200 block">
                    ربط برواية من المنصة (اختياري)
                  </label>
                  <select
                    value={createLinkedNovelId}
                    onChange={(e) => setCreateLinkedNovelId(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="">بدون ربط برواية</option>
                    {novels.slice(0, 60).map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-200 block">
                    خصوصية النشر
                  </label>
                  <select
                    value={createPrivacy}
                    onChange={(e) => setCreatePrivacy(e.target.value as PostPrivacy)}
                    className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="public">عام للجميع</option>
                    <option value="friends">الأصدقاء فقط</option>
                    <option value="only_me">أنا فقط (حفظ خاص)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <span className="text-[11px] text-slate-400">
                  {pickedVideoFile
                    ? `الملف المختار: ${pickedVideoFile.name} (${(pickedVideoFile.size / (1024 * 1024)).toFixed(1)} MB)`
                    : 'لم يتم اختيار ملف فيديو بعد'}
                </span>
                <button
                  type="submit"
                  disabled={!pickedVideoFile || publishingReel}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-cyan-400 via-sky-400 to-fuchsia-400 text-slate-950 text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-lg"
                >
                  {publishingReel ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>{publishingReel ? 'جاري النشر السحابي…' : 'نشر في ريلز 2050'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* WORKSPACE 3: COMPREHENSIVE REELS 2050 SETTINGS & PRESETS */}
      {/* =================================================================== */}
      {workspace === 'settings' && (
        <div className="rounded-2xl bg-slate-950/90 border border-amber-400/30 p-4 sm:p-5 space-y-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h4 className="text-base font-display font-black text-white flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-amber-300" />
                إعدادات ريلز 2050 المتقدمة
              </h4>
              <p className="text-xs text-slate-300">
                تُحفظ تلقائياً في جهازك وتُزامَن مع حسابك السحابي.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const fresh = resetReels2050Settings(currentUid || undefined);
                setSettings(fresh);
                onToast('تمت استعادة إعدادات ريلز 2050 الافتراضية.');
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200 cursor-pointer"
            >
              استعادة الافتراضي
            </button>
          </div>

          {/* One-Click Presets */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-cyan-200">أوضاع العرض السريعة (Presets)</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {REELS_2050_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    const next = saveReels2050Settings(preset.patch, currentUid || undefined);
                    setSettings(next);
                    onToast(`تم تفعيل وضع «${preset.title}».`);
                  }}
                  className="text-right rounded-xl bg-slate-900/90 hover:bg-slate-900 border border-white/15 hover:border-cyan-400/60 p-3 space-y-1 cursor-pointer transition"
                >
                  <p className="text-xs font-black text-white">{preset.title}</p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{preset.subtitle}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Section A: Playback & Stage */}
            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-3">
              <h5 className="text-xs font-black text-cyan-200 flex items-center gap-1.5">
                <Play className="w-4 h-4" />
                التشغيل والمسرح المكاني
              </h5>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>انتقال تلقائي للمقطع التالي عند الانتهاء</span>
                <input
                  type="checkbox"
                  checked={settings.autoAdvance}
                  onChange={(e) => updateSetting('autoAdvance', e.target.checked)}
                  className="accent-cyan-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>تكرار المقطع تلقائياً (Loop)</span>
                <input
                  type="checkbox"
                  checked={settings.loopMode}
                  onChange={(e) => updateSetting('loopMode', e.target.checked)}
                  className="accent-cyan-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>البدء بكتم الصوت</span>
                <input
                  type="checkbox"
                  checked={settings.startMuted}
                  onChange={(e) => updateSetting('startMuted', e.target.checked)}
                  className="accent-cyan-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                <span>سرعة التشغيل الافتراضية</span>
                <select
                  value={settings.defaultSpeed}
                  onChange={(e) =>
                    updateSetting('defaultSpeed', Number(e.target.value) as ReelsPlaybackSpeed)
                  }
                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1 text-xs text-white"
                >
                  {SPEED_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}x
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                <span>نمط العرض الافتراضي</span>
                <select
                  value={settings.viewMode}
                  onChange={(e) =>
                    updateSetting('viewMode', e.target.value as Reels2050Settings['viewMode'])
                  }
                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1 text-xs text-white"
                >
                  <option value="stage">منصة السينما 9:16</option>
                  <option value="grid">شبكة الاستكشاف</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                <span>تناسب إطار الفيديو</span>
                <select
                  value={settings.aspectFitMode}
                  onChange={(e) =>
                    updateSetting(
                      'aspectFitMode',
                      e.target.value as Reels2050Settings['aspectFitMode']
                    )
                  }
                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1 text-xs text-white"
                >
                  <option value="contain">احتواء كامل بلا قص</option>
                  <option value="cover">ملء الإطار السينمائي</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-200 tabular-nums">
                  <span>مستوى الصوت الافتراضي</span>
                  <span className="text-cyan-200 font-bold">{settings.defaultVolume}%</span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.defaultVolume}
                  onChange={(e) => updateSetting('defaultVolume', Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            {/* Section B: Visual Grading 2050 */}
            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-3">
              <h5 className="text-xs font-black text-fuchsia-200 flex items-center gap-1.5">
                <Palette className="w-4 h-4" />
                المعالجة البصرية والألوان 2050
              </h5>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                <span>الفلتر البصري الحي</span>
                <select
                  value={settings.visualFilter}
                  onChange={(e) =>
                    updateSetting(
                      'visualFilter',
                      e.target.value as Reels2050Settings['visualFilter']
                    )
                  }
                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1 text-xs text-white"
                >
                  {REELS_VISUAL_FILTERS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-200 tabular-nums">
                  <span>السطوع (Brightness)</span>
                  <span className="text-fuchsia-200 font-bold">{settings.brightnessPercent}%</span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={80}
                  max={125}
                  step={2}
                  value={settings.brightnessPercent}
                  onChange={(e) => updateSetting('brightnessPercent', Number(e.target.value))}
                  className="w-full accent-fuchsia-400 cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-200 tabular-nums">
                  <span>التباين (Contrast)</span>
                  <span className="text-fuchsia-200 font-bold">{settings.contrastPercent}%</span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={85}
                  max={135}
                  step={2}
                  value={settings.contrastPercent}
                  onChange={(e) => updateSetting('contrastPercent', Number(e.target.value))}
                  className="w-full accent-fuchsia-400 cursor-pointer"
                />
              </div>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>الهالة المكانية حول الشاشة (Ambient Glow)</span>
                <input
                  type="checkbox"
                  checked={settings.spatialAmbientGlow}
                  onChange={(e) => updateSetting('spatialAmbientGlow', e.target.checked)}
                  className="accent-fuchsia-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>وضع السينما الصافي (إخفاء الأزرار)</span>
                <input
                  type="checkbox"
                  checked={settings.cleanCinemaHud}
                  onChange={(e) => updateSetting('cleanCinemaHud', e.target.checked)}
                  className="accent-fuchsia-400 w-4 h-4 cursor-pointer"
                />
              </label>
            </div>

            {/* Section C: Captions, Voice & Gestures */}
            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-3">
              <h5 className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                <Keyboard className="w-4 h-4" />
                الترجمة، الصوت، والإيماءات
              </h5>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>إظهار الوصف والوسوم فوق المقطع</span>
                <input
                  type="checkbox"
                  checked={settings.showInteractiveCaptions}
                  onChange={(e) => updateSetting('showInteractiveCaptions', e.target.checked)}
                  className="accent-amber-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                <span>حجم خط الوصف</span>
                <select
                  value={settings.captionSize}
                  onChange={(e) =>
                    updateSetting('captionSize', e.target.value as Reels2050Settings['captionSize'])
                  }
                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1 text-xs text-white"
                >
                  <option value="sm">مدمج</option>
                  <option value="md">متوازن</option>
                  <option value="lg">كبير واضح</option>
                </select>
              </div>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>النقر المزدوج على الفيديو للإعجاب السريع</span>
                <input
                  type="checkbox"
                  checked={settings.enableDoubleTapLike}
                  onChange={(e) => updateSetting('enableDoubleTapLike', e.target.checked)}
                  className="accent-amber-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>تفعيل اختصارات لوحة المفاتيح (↑↓ / Space / M / L / H)</span>
                <input
                  type="checkbox"
                  checked={settings.enableKeyboardShortcuts}
                  onChange={(e) => updateSetting('enableKeyboardShortcuts', e.target.checked)}
                  className="accent-amber-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>حفظ المقطع في المفضلة تلقائياً عند الإعجاب</span>
                <input
                  type="checkbox"
                  checked={settings.autoBookmarkOnLike}
                  onChange={(e) => updateSetting('autoBookmarkOnLike', e.target.checked)}
                  className="accent-amber-400 w-4 h-4 cursor-pointer"
                />
              </label>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-200 tabular-nums">
                  <span>سرعة القارئ الصوتي للوصف (TTS)</span>
                  <span className="text-amber-200 font-bold">{settings.ttsRate}x</span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={settings.ttsRate}
                  onChange={(e) => updateSetting('ttsRate', Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            {/* Section D: Watch History & Session Stats */}
            <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <h5 className="text-xs font-black text-emerald-200 flex items-center gap-1.5">
                  <Grid3X3 className="w-4 h-4" />
                  إحصائيات وسجل مشاهداتك
                </h5>
                <div className="grid grid-cols-2 gap-2 text-center tabular-nums">
                  <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5">
                    <p className="text-lg font-black text-cyan-300">{stats.totalWatchedCount}</p>
                    <p className="text-[11px] text-slate-300">مرات المشاهدة</p>
                  </div>
                  <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5">
                    <p className="text-lg font-black text-amber-300">{stats.capturedSnapshots}</p>
                    <p className="text-[11px] text-slate-300">لقطات محفوظة</p>
                  </div>
                  <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5">
                    <p className="text-lg font-black text-fuchsia-300">{stats.aiAnalysesUsed}</p>
                    <p className="text-[11px] text-slate-300">تحليلات ذكية</p>
                  </div>
                  <div className="rounded-xl bg-slate-950/90 border border-white/10 p-2.5">
                    <p className="text-lg font-black text-emerald-300">
                      {stats.creatorReelsPublished}
                    </p>
                    <p className="text-[11px] text-slate-300">ريلز منشور</p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const cleared = clearReelsWatchHistory();
                  setStats(cleared);
                  onToast('تم مسح سجل مشاهدات الريلز.');
                }}
                className="w-full py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-xs font-bold cursor-pointer"
              >
                مسح سجل المشاهدات
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
