import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Mail,
  Search,
  Settings,
  SlidersHorizontal,
  BookOpen,
  Users,
  CloudUpload,
  Headphones,
  MessageSquare,
  MessageCircle,
  Video,
  Phone,
  PhoneOff,
  Play,
  CheckCircle2,
  LayoutGrid,
  Library,
  FolderDown,
  HelpCircle,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  Wand2,
  WifiOff,
  Maximize2,
  Box,
  Compass,
  Sparkles,
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  createFreshSlotId,
  db,
  getActiveSlotId,
  handleFirestoreError,
  OperationType,
  setFirestoreNetworkOnline,
  switchFirebaseSlot,
  testConnection,
} from './firebase';
import { DEFAULT_SETTINGS } from './data/initialData';
import { applyAppLanguage } from './utils/i18nEngine';
import {
  enqueueOfflineAction,
  flushOfflineSyncQueue,
  requestPersistentStorage,
} from './utils/offlinePersistence';
import {
  applyCustomUiDesign,
  loadCustomUiDesign,
} from './utils/customThemeEngine';
import {
  fetchFreshRegisteredUsers,
  getPresenceBadge,
  loadAllKnownUsersForever,
  mergeAndPersistKnownUsers,
  syncRequestsFromChatThreads,
} from './utils/presenceAndRequests';
import {
  MAX_CLOUD_VIDEO_BYTES,
  uploadVideoToCloudChunks,
} from './utils/cloudVideoSync';
import {
  addCloudComment,
  markAllCloudNotificationsRead,
  markCloudNotificationRead,
  parseReactionType,
  subscribeToUserNotifications,
  togglePostReactionCloud,
} from './utils/socialRealtime';
import {
  extractHashtags,
  extractMentions,
  notifyMentionedUsers,
} from './utils/superFeaturesCloud';
import { mergeNovelsCatalog } from './data/originalNovels';
import type {
  AppMessage,
  AppNotification,
  AppSettings,
  CallSession,
  CallType,
  CoverTheme,
  CreativeAttachmentPayload,
  DirectChatThread,
  InterfaceLayout,
  MediaFileItem,
  MessageStatus,
  Novel,
  NovelComment,
  PanelId,
  PanelRect,
  PostComment,
  PostCreateExtras,
  PostPollOption,
  PostPrivacy,
  PostQuoteSnapshot,
  PostReactionType,
  RegisteredUser,
  SavedAccountProfile,
  SocialPost,
} from './types';
import { CosmicBackground } from './components/CosmicBackground';
import { AssemEmblemA3D, AssemLogo3D, UserAvatar } from './components/Artwork';
import { KeyboardToggleController } from './components/KeyboardToggleController';
import { AccountSwitchModal } from './components/AccountSwitchModal';
import { LoginScreen, type OnboardingResult } from './components/LoginScreen';
import { AppLockScreen } from './components/AppLockScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { FlyingPanelOverlay } from './components/FlyingPanelOverlay';
import { SidebarPanel } from './components/panels/SidebarPanel';
import { NovelsShowcasePanel } from './components/panels/NovelsShowcasePanel';
import { SocialPanel } from './components/panels/SocialPanel';
import { LibraryPanel } from './components/panels/LibraryPanel';
import { DockWorkspaceModal } from './components/panels/DockWorkspaceModal';
import { ChatPanel } from './components/panels/ChatPanel';
import { SettingsPanel } from './components/panels/SettingsPanel';
import { PdfPickerModal } from './components/panels/PdfPickerModal';
import { FileReaderModal } from './components/panels/FileReaderModal';
import { CreativeStudioPanel } from './components/panels/CreativeStudioPanel';
import { DelightStudioPanel } from './components/panels/DelightStudioPanel';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { GlobalMiniAudioPlayer } from './components/GlobalMiniAudioPlayer';
import {
  loadInterfaceAutomation,
  resolveScheduledMood,
} from './utils/experienceProStore';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { MegaHubPanel, type MegaHubTabId } from './components/panels/MegaHubPanel';
import { UniverseHubModal } from './components/panels/UniverseHubModal';
import {
  applyMegaThemePreset,
  loadMegaState,
  resetOnboardingTour,
  shouldAutoShowOnboarding,
} from './utils/megaFeaturesStore';
import { AssemBrowserPanel } from './components/panels/AssemBrowserPanel';
import { VidMateHub } from './components/panels/VidMateHub';
import {
  FloatingPhotosMiniPanel,
  FloatingVideosMiniPanel,
  MediaGalleryWorkspace,
} from './components/panels/MediaShowcasePanels';
import { WhatsAppLayout } from './components/layouts/WhatsAppLayout';
import { FacebookLayout } from './components/layouts/FacebookLayout';
import { MultiInterfaceLauncher } from './components/layouts/MultiInterfaceLauncher';
import {
  ALL_INTERFACE_LAYOUTS,
  isLauncherLayout,
} from './utils/interfaceOrganizer';
import {
  deleteLocalMediaBlob,
  deleteLocalPdfBlob,
  deleteLocalVaultFile,
  loadLocalPdfBlob,
  prepareMediaForPost,
  saveLocalPdfBlob,
  saveLocalVaultFile,
} from './utils/mediaStorage';
import { recordDownloadedItem } from './utils/downloadsTracker';
import { readSmartFileAsText } from './utils/textEncoding';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import {
  playCallRingtone,
  playDialTone,
  playNotificationSound,
  playUiFeedbackClick,
  setAmbientSpaceSound,
} from './utils/soundEngine';
import {
  clearSlotState,
  loadSavedAccounts,
  loadSlotState,
  removeSavedAccount,
  saveSlotState,
  upsertSavedAccount,
} from './utils/accountsVault';
import { useWebRTCCall } from './hooks/useWebRTCCall';

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

interface OfflineSlotCache {
  cloudPublishedNovels: Novel[];
  cloudPosts: SocialPost[];
  cloudPrivatePosts: SocialPost[];
  novelCommentsMap: Record<string, NovelComment[]>;
  postLikesByMe: Record<string, boolean>;
  postCommentsMap: Record<string, PostComment[]>;
  favoritePostIds: string[];
  favoriteNovelIds: string[];
  favoritePostSnapshots: Record<string, SocialPost>;
  registeredUsers: RegisteredUser[];
  chatThreads: DirectChatThread[];
}

function offlineCacheKey(slotId: string): string {
  return `assem_offline_cache_v1_${slotId}`;
}

function loadOfflineSlotCache(slotId: string): OfflineSlotCache {
  const empty: OfflineSlotCache = {
    cloudPublishedNovels: [],
    cloudPosts: [],
    cloudPrivatePosts: [],
    novelCommentsMap: {},
    postLikesByMe: {},
    postCommentsMap: {},
    favoritePostIds: [],
    favoriteNovelIds: [],
    favoritePostSnapshots: {},
    registeredUsers: [],
    chatThreads: [],
  };
  try {
    const raw = localStorage.getItem(offlineCacheKey(slotId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<OfflineSlotCache>;
    return {
      cloudPublishedNovels: Array.isArray(parsed.cloudPublishedNovels)
        ? parsed.cloudPublishedNovels
        : [],
      cloudPosts: Array.isArray(parsed.cloudPosts) ? parsed.cloudPosts : [],
      cloudPrivatePosts: Array.isArray(parsed.cloudPrivatePosts)
        ? parsed.cloudPrivatePosts
        : [],
      novelCommentsMap:
        parsed.novelCommentsMap && typeof parsed.novelCommentsMap === 'object'
          ? parsed.novelCommentsMap
          : {},
      postLikesByMe:
        parsed.postLikesByMe && typeof parsed.postLikesByMe === 'object'
          ? parsed.postLikesByMe
          : {},
      postCommentsMap:
        parsed.postCommentsMap && typeof parsed.postCommentsMap === 'object'
          ? parsed.postCommentsMap
          : {},
      favoritePostIds: Array.isArray(parsed.favoritePostIds)
        ? parsed.favoritePostIds
        : [],
      favoriteNovelIds: Array.isArray(parsed.favoriteNovelIds)
        ? parsed.favoriteNovelIds
        : [],
      favoritePostSnapshots:
        parsed.favoritePostSnapshots &&
        typeof parsed.favoritePostSnapshots === 'object'
          ? parsed.favoritePostSnapshots
          : {},
      registeredUsers: Array.isArray(parsed.registeredUsers)
        ? parsed.registeredUsers
        : [],
      chatThreads: Array.isArray(parsed.chatThreads) ? parsed.chatThreads : [],
    };
  } catch {
    return empty;
  }
}

function saveOfflineSlotCache(
  slotId: string,
  patch: Partial<OfflineSlotCache>
): void {
  try {
    const prev = loadOfflineSlotCache(slotId);
    const merged: OfflineSlotCache = { ...prev, ...patch };
    localStorage.setItem(offlineCacheKey(slotId), JSON.stringify(merged));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export default function App() {
  const [activeSlotId, setActiveSlotId] = useState<string>(() => getActiveSlotId());
  const [accountEpoch, setAccountEpoch] = useState(0);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountProfile[]>(() =>
    loadSavedAccounts()
  );
  const [addingAccountFromSlot, setAddingAccountFromSlot] = useState<string | null>(
    null
  );
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [pdfPickerOpen, setPdfPickerOpen] = useState(false);
  const [openedFile, setOpenedFile] = useState<MediaFileItem | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const initialSlotId = useMemo(() => getActiveSlotId(), []);
  const initial = useMemo(() => loadSlotState(initialSlotId), [initialSlotId]);
  const initialOfflineCache = useMemo(
    () => loadOfflineSlotCache(initialSlotId),
    [initialSlotId]
  );

  const [novels, setNovels] = useState<Novel[]>(initial.novels);
  const [cloudPublishedNovels, setCloudPublishedNovels] = useState<Novel[]>(
    initialOfflineCache.cloudPublishedNovels
  );
  const [novelCommentsMap, setNovelCommentsMap] = useState<
    Record<string, NovelComment[]>
  >(initialOfflineCache.novelCommentsMap);
  const [posts, setPosts] = useState<SocialPost[]>(initial.posts);
  const [cloudPosts, setCloudPosts] = useState<SocialPost[]>(
    initialOfflineCache.cloudPosts
  );
  const [cloudPrivatePosts, setCloudPrivatePosts] = useState<SocialPost[]>(
    initialOfflineCache.cloudPrivatePosts
  );
  const [postLikesByMe, setPostLikesByMe] = useState<Record<string, boolean>>(
    initialOfflineCache.postLikesByMe
  );
  const [postReactionsByMe, setPostReactionsByMe] = useState<
    Record<string, PostReactionType | null>
  >({});
  const [postCommentsMap, setPostCommentsMap] = useState<
    Record<string, PostComment[]>
  >(initialOfflineCache.postCommentsMap);
  const [favoritePostIds, setFavoritePostIds] = useState<string[]>(
    initialOfflineCache.favoritePostIds
  );
  const [favoriteNovelIds, setFavoriteNovelIds] = useState<string[]>(
    initialOfflineCache.favoriteNovelIds
  );
  const [favoritePostSnapshots, setFavoritePostSnapshots] = useState<
    Record<string, SocialPost>
  >(initialOfflineCache.favoritePostSnapshots);
  const [pendingChatAttachment, setPendingChatAttachment] =
    useState<CreativeAttachmentPayload | null>(null);
  const [pendingPostAttachment, setPendingPostAttachment] =
    useState<CreativeAttachmentPayload | null>(null);
  const [files, setFiles] = useState<MediaFileItem[]>(initial.files);
  const [bookmarks, setBookmarks] = useState<string[]>(initial.bookmarks);
  const [notifications, setNotifications] = useState<AppNotification[]>(
    initial.notifications
  );
  const [messages, setMessages] = useState<AppMessage[]>(initial.messages);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`assem_platform_slot_${initialSlotId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.settings?.appLockEnabled) {
          return true;
        }
      }
    } catch {}
    return Boolean(initial.settings.appLockEnabled);
  });

  const [isStealthBlurred, setIsStealthBlurred] = useState(false);
  const lastHiddenAtRef = useRef<number | null>(null);
  const hasHydratedLockRef = useRef(false);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const handleUnlockApp = useCallback(() => {
    lastHiddenAtRef.current = null;
    setIsAppLocked(false);
  }, []);

  useEffect(() => {
    const shortcut = settings.uiCommandPaletteShortcut ?? 'ctrl+k';
    if (shortcut === 'off') return;
    const targetKey = shortcut === 'ctrl+p' ? 'p' : 'k';
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === targetKey) {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.uiCommandPaletteShortcut]);

  const [isIdleDimmed, setIsIdleDimmed] = useState(false);

  useEffect(() => {
    const idleMin = settings.uiIdleDimMinutes ?? 0;
    if (!idleMin || idleMin <= 0) {
      setIsIdleDimmed(false);
      return;
    }
    let timerId: number | null = null;
    const arm = () => {
      setIsIdleDimmed(false);
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => setIsIdleDimmed(true), idleMin * 60 * 1000);
    };
    arm();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, arm, { passive: true }));
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, arm));
    };
  }, [settings.uiIdleDimMinutes]);

  useEffect(() => {
    const root = document.documentElement;
    const pct = settings.uiScalePercent ?? 100;
    root.style.fontSize = `${(pct / 100) * 16}px`;
    root.style.setProperty(
      '--panel-glass-opacity',
      String(Math.max(0.65, Math.min(1, (settings.glassOpacity ?? 95) / 100)))
    );
    root.classList.toggle('no-3d-tilt', settings.panelTilt3d === false);
    root.classList.toggle('calm-motion-mode', settings.calmMotionMode === true);
    root.classList.toggle('high-contrast-mode', settings.highContrastMode === true);
    root.dataset.uiLite = settings.uiUltraSmoothLiteMode ? '1' : '0';
    root.dataset.uiSpring = settings.uiSpringPhysicsEnabled === false ? '0' : '1';
    const autoCfg = loadInterfaceAutomation().autoSchedule;
    if (autoCfg.enabled) {
      const mood = resolveScheduledMood(autoCfg);
      root.dataset.autoMood = mood;
    } else {
      delete root.dataset.autoMood;
    }
    root.classList.remove('palette-emerald', 'palette-phoenix', 'palette-amethyst');
    if (settings.accentPalette === 'emerald-jade') root.classList.add('palette-emerald');
    if (settings.accentPalette === 'crimson-phoenix') root.classList.add('palette-phoenix');
    if (settings.accentPalette === 'royal-amethyst') root.classList.add('palette-amethyst');
  }, [
    settings.uiScalePercent,
    settings.glassOpacity,
    settings.panelTilt3d,
    settings.calmMotionMode,
    settings.highContrastMode,
    settings.accentPalette,
    settings.uiUltraSmoothLiteMode,
    settings.uiSpringPhysicsEnabled,
  ]);

  useEffect(() => {
    applyAppLanguage(settings.appLanguage || 'ar', settings.appDirOverride || 'auto');
  }, [settings.appLanguage, settings.appDirOverride]);

  useEffect(() => {
    if (!settings.appLockEnabled) {
      setIsStealthBlurred(false);
      return;
    }
    const getTimeoutMs = () => {
      switch (settings.appLockAutoTimer) {
        case 'immediate':
          return 0;
        case '1m':
          return 60_000;
        case '5m':
          return 5 * 60_000;
        case '15m':
          return 15 * 60_000;
        case 'never':
          return null;
        default:
          return 0;
      }
    };
    const handleVis = () => {
      if (document.visibilityState === 'hidden') {
        lastHiddenAtRef.current = Date.now();
        if (settings.appLockStealthBlur !== false) {
          setIsStealthBlurred(true);
        }
        const limit = getTimeoutMs();
        if (limit === 0) {
          setIsAppLocked(true);
        }
      } else {
        setIsStealthBlurred(false);
        const limit = getTimeoutMs();
        if (limit !== null && lastHiddenAtRef.current !== null) {
          if (Date.now() - lastHiddenAtRef.current >= limit) {
            setIsAppLocked(true);
          }
        }
        lastHiddenAtRef.current = null;
      }
    };
    const handleWindowBlur = () => {
      if (settings.appLockStealthBlur !== false) {
        setIsStealthBlurred(true);
      }
    };
    const handleWindowFocus = () => {
      setIsStealthBlurred(false);
    };
    document.addEventListener('visibilitychange', handleVis);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVis);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [settings.appLockEnabled, settings.appLockAutoTimer, settings.appLockStealthBlur]);

  // Real Authenticated User, Directory, Chats & Incoming Calls (With Offline Hydration)
  const [authUser, setAuthUser] = useState<{
    uid: string;
    displayName: string;
    photoUrl?: string;
  } | null>(() => {
    if (!initial.settings.isAuthenticated) return null;
    const acc = loadSavedAccounts().find((a) => a.slotId === initialSlotId);
    return {
      uid: acc?.uid || `offline_${initialSlotId}`,
      displayName: acc?.displayName || initial.settings.userName || 'عاصم',
      photoUrl: acc?.photoUrl ?? initial.settings.photoUrl,
    };
  });
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUser[]>(() =>
    mergeAndPersistKnownUsers(
      initialOfflineCache.registeredUsers,
      loadAllKnownUsersForever()
    )
  );
  const [chatThreads, setChatThreads] = useState<DirectChatThread[]>(
    initialOfflineCache.chatThreads
  );
  const [selectedChatPeerId, setSelectedChatPeerId] = useState<string | null>(
    null
  );
  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);

  const [activeNovelId, setActiveNovelId] = useState<string>(
    initial.novels[0]?.id ?? ''
  );
  const [activeChapterId, setActiveChapterId] = useState<string>(
    initial.novels[0]?.chapters[0]?.id ?? ''
  );

  // Adaptive Edge-to-Edge Viewport Stage Dimensions (Strictly locked when software keyboard opens)
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const baseViewportRef = useRef({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  useEffect(() => {
    const updateSize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      const prev = baseViewportRef.current;
      const active = document.activeElement;
      const isTyping =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable);

      // Prevent menus/stage from shrinking or shifting when on-screen keyboard opens
      if (Math.abs(nextW - prev.w) <= 12 && (isTyping || prev.h - nextH > 75)) {
        return;
      }

      baseViewportRef.current = { w: nextW, h: nextH };
      setViewport({ w: nextW, h: nextH });
    };
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const isPortrait = viewport.h > viewport.w;
  const safePad = viewport.w < 500 ? 12 : 16;
  const availW = Math.max(280, viewport.w - safePad * 2);
  const availH = Math.max(400, viewport.h - safePad * 2);
  const stageW = isPortrait ? 800 : 1280;
  const stageH = isPortrait
    ? Math.min(1960, Math.max(1060, Math.round(availH / (availW / stageW))))
    : 840;
  const stageScale = Math.min(availW / stageW, availH / stageH);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<
    'all' | 'novels' | 'chapters' | 'posts' | 'users'
  >('all');
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);

  // Flying Panel State
  const [expandedPanel, setExpandedPanel] = useState<PanelId | null>(null);
  const [megaHubInitialTab, setMegaHubInitialTab] = useState<MegaHubTabId>('watch');
  const [universeHubOpen, setUniverseHubOpen] = useState(false);
  const [onboardingTourOpen, setOnboardingTourOpen] = useState(false);
  const [libraryDefaultTab, setLibraryDefaultTab] = useState<'my-library' | 'connected'>('my-library');
  const [originRect, setOriginRect] = useState<PanelRect | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      applyMegaThemePreset(loadMegaState().settings.themePresetId);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!authUser || isAppLocked) return;
    if (shouldAutoShowOnboarding(authUser.uid)) {
      const t = window.setTimeout(() => setOnboardingTourOpen(true), 650);
      return () => window.clearTimeout(t);
    }
  }, [authUser, isAppLocked]);

  const handleReplayOnboarding = useCallback(() => {
    resetOnboardingTour(authUser?.uid);
    setExpandedPanel(null);
    setOnboardingTourOpen(true);
  }, [authUser?.uid]);

  // Account Switch Confirmation & Translucent Centered Spinner State
  const [pendingSwitchAccount, setPendingSwitchAccount] =
    useState<SavedAccountProfile | null>(null);
  const [switchingAccount, setSwitchingAccount] =
    useState<SavedAccountProfile | null>(null);

  // Phone Hardware Back Button Navigation Stack State
  const [subLayoutHasBack, setSubLayoutHasBack] = useState(false);
  const subLayoutBackRef = useRef<(() => boolean) | null>(null);
  const handleRegisterBackLayer = useCallback(
    (handler: (() => boolean) | null) => {
      subLayoutBackRef.current = handler;
      setSubLayoutHasBack(Boolean(handler));
    },
    []
  );

  // Refs for capturing exact screen-space bounding boxes before flying expansion
  const sidebarRef = useRef<HTMLDivElement | null>(null);
  const novelsRef = useRef<HTMLDivElement | null>(null);
  const socialRef = useRef<HTMLDivElement | null>(null);
  const libraryRef = useRef<HTMLDivElement | null>(null);
  const photosRef = useRef<HTMLDivElement | null>(null);
  const videosRef = useRef<HTMLDivElement | null>(null);
  const prevUnreadCountRef = useRef(0);
  const ackThreadInFlightRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const settingsSyncTimerRef = useRef<number | null>(null);
  const pendingPatchRef = useRef<Partial<AppSettings>>({});
  const latestSettingsRef = useRef<AppSettings>(settings);
  latestSettingsRef.current = settings;

  const showToast = useCallback((msg: string) => {
    window.setTimeout(() => {
      setToastMsg(msg);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3000);
    }, 0);
  }, []);

  const handleLockAppNow = useCallback(() => {
    setIsAppLocked(true);
    showToast('تم قفل التطبيق');
  }, [showToast]);

  // Real WebRTC Call Controller
  const rtc = useWebRTCCall(authUser, settings, showToast);

  const activeAuthUid =
    authUser?.uid && !authUser.uid.startsWith('offline_') ? authUser.uid : null;
  const hasAuthUser = Boolean(authUser);
  const activeCallIdRef = useRef<string | null>(null);
  activeCallIdRef.current = rtc.activeCall?.callId ?? null;
  const authDisplayNameRef = useRef<string>('عاصم');
  authDisplayNameRef.current =
    authUser?.displayName || settings.userName || 'عاصم';
  const fetchedPostMetaRef = useRef<Set<string>>(new Set());
  const postMetaSessionRef = useRef<string>('');

  // Online/Offline Connectivity Listener + Persistent Storage Guarantee + Auto-Sync Queue
  useEffect(() => {
    requestPersistentStorage();
    applyCustomUiDesign(loadCustomUiDesign());
    const triggerSync = () => {
      void flushOfflineSyncQueue().then((count) => {
        if (count > 0) {
          showToast(`تمت مزامنة ${count} من العناصر المحفوظة بدون نت بنجاح`);
        }
      });
    };
    const goOnline = () => {
      setIsOnline(true);
      void setFirestoreNetworkOnline(true)
        .then(() => {
          if (auth.currentUser) return testConnection();
          return undefined;
        })
        .then(() => triggerSync());
      showToast('تم استعادة الاتصال بالإنترنت — جاري مزامنة المنصة');
    };
    const goOffline = () => {
      setIsOnline(false);
      showToast('أنت في وضع عدم الاتصال — جميع الروايات ومنشوراتك ورسائلك محفوظة بأمان');
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    if (navigator.onLine) {
      triggerSync();
    }
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [showToast]);

  // Ambient Space Sound Sync
  useEffect(() => {
    setAmbientSpaceSound(
      Boolean(settings.ambientSound && settings.isAuthenticated),
      settings.alertVolume
    );
  }, [settings.ambientSound, settings.alertVolume, settings.isAuthenticated]);

  // Static vs Floating Menus & Panels Sync (Rock-Solid Motionless Default)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (settings.menuPanelsLockedStatic === false) {
        document.body.classList.add('enable-floating');
      } else {
        document.body.classList.remove('enable-floating');
      }
    }
  }, [settings.menuPanelsLockedStatic]);

  // 1. Firebase Auth & Profile/Private-Settings Hydration (With Offline Entry Support)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        if (!navigator.onLine && latestSettingsRef.current.isAuthenticated) {
          const cachedAcc = loadSavedAccounts().find(
            (a) => a.slotId === getActiveSlotId()
          );
          setAuthUser({
            uid: cachedAcc?.uid || `offline_${getActiveSlotId()}`,
            displayName:
              cachedAcc?.displayName ||
              latestSettingsRef.current.userName ||
              'عاصم',
            photoUrl: cachedAcc?.photoUrl ?? latestSettingsRef.current.photoUrl,
          });
        } else {
          setAuthUser(null);
        }
        return;
      }
      if (navigator.onLine) {
        void testConnection();
      }
      const isPhoneOrGoogle = fbUser.providerData.some(
        (p) => p.providerId === 'phone' || p.providerId === 'google.com'
      );
      if (!fbUser.emailVerified && !isPhoneOrGoogle) {
        return;
      }

      let resolvedName =
        fbUser.displayName ||
        (fbUser.email ? fbUser.email.split('@')[0] : '') ||
        latestSettingsRef.current.userName ||
        'عاصم';
      let resolvedPhoto = fbUser.photoURL ?? latestSettingsRef.current.photoUrl;
      let resolvedRole = latestSettingsRef.current.role || 'قارئ وكاتب';
      let resolvedCrown = latestSettingsRef.current.showCrown !== false;
      let resolvedStatus = latestSettingsRef.current.onlineStatus || 'متصل الآن';
      const cType: 'email' | 'phone' = fbUser.phoneNumber ? 'phone' : 'email';
      const cVal = fbUser.email ?? fbUser.phoneNumber ?? latestSettingsRef.current.contactValue ?? '';

      try {
        const [pubSnap, privSnap] = await Promise.all([
          getDoc(doc(db, 'users', fbUser.uid)),
          getDoc(doc(db, 'users', fbUser.uid, 'private', 'settings')),
        ]);

        const patch: Partial<AppSettings> = {
          isAuthenticated: true,
          contactType: cType,
          contactValue: cVal || undefined,
          userName: resolvedName,
          ...(resolvedPhoto ? { photoUrl: resolvedPhoto } : {}),
        };

        if (pubSnap.exists()) {
          const data = pubSnap.data();
          resolvedName = String(
            data.displayName || fbUser.displayName || resolvedName
          );
          if (typeof data.photoDataUrl === 'string' && data.photoDataUrl) {
            resolvedPhoto = data.photoDataUrl;
          }
          resolvedRole = String(data.role || 'قارئ وكاتب');
          resolvedCrown = data.showCrown !== false;
          resolvedStatus = String(data.onlineStatus || 'متصل الآن');

          patch.userName = resolvedName;
          patch.bio = String(data.bio || 'قارئ في منصة عاصم');
          patch.role = resolvedRole;
          patch.favoriteGenre = String(
            data.favoriteGenre || 'الخيال والفانتازيا'
          );
          patch.showCrown = resolvedCrown;
          patch.onlineStatus = resolvedStatus;
          patch.photoUrl = resolvedPhoto;
          if (typeof data.discoverable === 'boolean') {
            patch.discoverableInDirectory = data.discoverable;
          }
          if (
            data.allowIncomingCalls === 'all' ||
            data.allowIncomingCalls === 'chats' ||
            data.allowIncomingCalls === 'none'
          ) {
            patch.allowIncomingCalls = data.allowIncomingCalls;
          }
          if (typeof data.readReceiptsEnabled === 'boolean') {
            patch.readReceiptsEnabled = data.readReceiptsEnabled;
          }
          if (typeof data.isOnline === 'boolean') {
            patch.showOnlineStatus = data.isOnline;
          }
        }

        if (privSnap.exists()) {
          const ps = privSnap.data();
          const assign = <K extends keyof AppSettings>(
            key: K,
            val: unknown
          ) => {
            if (val !== undefined) patch[key] = val as AppSettings[K];
          };
          assign('flightSpeed', ps.flightSpeed);
          assign('glowIntensity', ps.glowIntensity);
          assign('starsEnabled', ps.starsEnabled);
          assign('ambientSound', ps.ambientSound);
          assign('cosmicTheme', ps.cosmicTheme);
          assign('interfaceLayout', ps.interfaceLayout);
          assign('towerDensity', ps.towerDensity);
          assign('readerFontSize', ps.readerFontSize);
          assign('readerTheme', ps.readerTheme);
          assign('readerLineHeight', ps.readerLineHeight);
          assign('readerFontFamily', ps.readerFontFamily);
          assign('chatNotifications', ps.chatNotifications);
          assign('soundAlerts', ps.soundAlerts);
          assign('communityNotifications', ps.communityNotifications);
          assign('notificationSound', ps.notificationSound);
          assign('communitySound', ps.communitySound);
          assign('callRingtone', ps.callRingtone);
          assign('alertVolume', ps.alertVolume);
          assign('ringtoneLoop', ps.ringtoneLoop);
          assign('dialToneEnabled', ps.dialToneEnabled);
          assign('uiSoundsEnabled', ps.uiSoundsEnabled);
          assign('enterToSend', ps.enterToSend);
          assign('chatFontSize', ps.chatFontSize);
          assign('videoQuality', ps.videoQuality);
          assign('echoCancellation', ps.echoCancellation);
          assign('noiseSuppression', ps.noiseSuppression);
          assign('autoEnableCamera', ps.autoEnableCamera);
          assign('preferredMicId', ps.preferredMicId);
          assign('preferredCamId', ps.preferredCamId);
          assign('appLockEnabled', ps.appLockEnabled);
          assign('appLockMethod', ps.appLockMethod);
          assign('appLockPin', ps.appLockPin);
          assign('appLockPattern', ps.appLockPattern);
          assign('appLockBiometricsAllowed', ps.appLockBiometricsAllowed);
          assign('appLockAutoTimer', ps.appLockAutoTimer);
          assign('appLockBiometricEnrolled', ps.appLockBiometricEnrolled);
          assign('appLockBiometricCredId', ps.appLockBiometricCredId);
          assign('appLockBiometricCredentials', ps.appLockBiometricCredentials);
          assign('appLockFaceSensitivity', ps.appLockFaceSensitivity);
          assign('appLockSecurityQuestion', ps.appLockSecurityQuestion);
          assign('appLockSecurityAnswer', ps.appLockSecurityAnswer);
          assign('appLockTheme', ps.appLockTheme);
          assign('appLockGreetingText', ps.appLockGreetingText);
          assign('appLockCustomQuote', ps.appLockCustomQuote);
          assign('appLockShowClock', ps.appLockShowClock);
          assign('appLockAutoPromptBiometric', ps.appLockAutoPromptBiometric);
          assign('appLockScrambleKeypad', ps.appLockScrambleKeypad);
          assign('appLockInvisiblePattern', ps.appLockInvisiblePattern);
          assign('appLockSoundEnabled', ps.appLockSoundEnabled);
          assign('appLockHapticEnabled', ps.appLockHapticEnabled);
          assign('appLockMaxAttempts', ps.appLockMaxAttempts);
          assign('appLockLockoutSeconds', ps.appLockLockoutSeconds);
          assign('appLockIntruderSelfieEnabled', ps.appLockIntruderSelfieEnabled);
          assign('appLockStealthBlur', ps.appLockStealthBlur);
          assign('menuPanelsLockedStatic', ps.menuPanelsLockedStatic);
          if (!hasHydratedLockRef.current && ps.appLockEnabled === true) {
            hasHydratedLockRef.current = true;
            setIsAppLocked(true);
          }
        }

        setSettings((prev) => ({ ...prev, ...patch }));

        // Always guarantee a public directory document exists for EVERY user who signs in
        if (navigator.onLine) {
          const safePhoto =
            resolvedPhoto && resolvedPhoto.length <= 120000
              ? resolvedPhoto
              : undefined;
          const pubUpsert: Record<string, unknown> = {
            uid: fbUser.uid,
            displayName: resolvedName.slice(0, 80),
            bio: (patch.bio || 'عضو في منصة عاصم').slice(0, 240),
            role: resolvedRole.slice(0, 60),
            favoriteGenre: (patch.favoriteGenre || 'الخيال والفانتازيا').slice(0, 60),
            showCrown: resolvedCrown,
            onlineStatus: resolvedStatus.slice(0, 40),
            isOnline: true,
            discoverable: true,
            allowIncomingCalls:
              patch.allowIncomingCalls === 'none' ||
              patch.allowIncomingCalls === 'chats'
                ? patch.allowIncomingCalls
                : 'all',
            readReceiptsEnabled: patch.readReceiptsEnabled !== false,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safePhoto) pubUpsert.photoDataUrl = safePhoto;
          void setDoc(doc(db, 'users', fbUser.uid), pubUpsert, { merge: true }).catch(
            () => {}
          );
        }
      } catch {
        setSettings((prev) => ({
          ...prev,
          isAuthenticated: true,
          contactType: cType,
          contactValue: cVal || prev.contactValue,
        }));
      }

      setAuthUser({
        uid: fbUser.uid,
        displayName: resolvedName,
        photoUrl: resolvedPhoto,
      });

      setSavedAccounts(
        upsertSavedAccount({
          slotId: getActiveSlotId(),
          uid: fbUser.uid,
          displayName: resolvedName,
          contactType: cType,
          contactValue: cVal,
          photoUrl: resolvedPhoto,
          role: resolvedRole,
          showCrown: resolvedCrown,
          onlineStatus: resolvedStatus,
          lastUsedAt: Date.now(),
        })
      );
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountEpoch]);

  // 2. Real-time Presence Heartbeat (Online/LastSeen in Firestore)
  useEffect(() => {
    if (!activeAuthUid) return;
    const uid = activeAuthUid;
    const userRef = doc(db, 'users', uid);

    const pushPresence = (online: boolean) => {
      void setDoc(
        userRef,
        {
          uid,
          isOnline: online && latestSettingsRef.current.showOnlineStatus,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});
    };

    pushPresence(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        pushPresence(true);
      }
    }, 45000);

    const onVisChange = () => {
      pushPresence(document.visibilityState === 'visible');
    };
    const onUnload = () => {
      pushPresence(false);
    };

    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [activeAuthUid, accountEpoch, settings.showOnlineStatus]);

  // 3. Real-time Registered Users Directory (Permanent Merge — NO user ever disappears!)
  useEffect(() => {
    if (!activeAuthUid) {
      return;
    }
    let cancelled = false;
    // Eagerly discover ALL old/existing users (including offline members & legacy post/novel authors)
    void fetchFreshRegisteredUsers()
      .then((fresh) => {
        if (cancelled || fresh.length === 0) return;
        setRegisteredUsers((prev) => {
          const merged = mergeAndPersistKnownUsers(prev, fresh);
          saveOfflineSlotCache(activeSlotId, { registeredUsers: merged });
          return merged;
        });
      })
      .catch(() => {});

    const unsub = onSnapshot(
      query(collection(db, 'users'), limit(500)),
      (snap) => {
        const list: RegisteredUser[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: String(data.uid || d.id),
              displayName: String(data.displayName || 'مستخدم مسجل'),
              bio: String(data.bio || ''),
              role: String(data.role || 'قارئ'),
              favoriteGenre: String(data.favoriteGenre || 'الأدب'),
              photoDataUrl:
                typeof data.photoDataUrl === 'string' && data.photoDataUrl
                  ? data.photoDataUrl
                  : undefined,
              showCrown: data.showCrown !== false,
              onlineStatus: String(data.onlineStatus || 'متصل الآن'),
              isOnline: Boolean(data.isOnline),
              discoverable: true,
              allowIncomingCalls:
                data.allowIncomingCalls === 'none' ||
                data.allowIncomingCalls === 'chats'
                  ? data.allowIncomingCalls
                  : 'all',
              readReceiptsEnabled: data.readReceiptsEnabled !== false,
              lastSeenMs: data.lastSeenAt ? toMs(data.lastSeenAt) : undefined,
            };
          })
          .filter((u) => Boolean(u.uid));

        setRegisteredUsers((prev) => {
          const merged = mergeAndPersistKnownUsers(prev, list);
          saveOfflineSlotCache(activeSlotId, { registeredUsers: merged });
          return merged;
        });
      },
      () => {
        // Keep permanent cached directory visible on transient network errors
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeAuthUid, accountEpoch, activeSlotId]);

  // 4. Real-time Direct Chats + Automatic 'delivered' Delivery Tracking
  useEffect(() => {
    if (!activeAuthUid) {
      if (!hasAuthUser) setChatThreads([]);
      return;
    }
    const uid = activeAuthUid;
    const mapA = new Map<string, DirectChatThread>();
    const mapB = new Map<string, DirectChatThread>();

    const parseThread = (d: { id: string; data: () => Record<string, unknown> }): DirectChatThread => {
      const data = d.data();
      const rawFriendStatus = data.friendRequestStatus;
      const friendRequestStatus =
        rawFriendStatus === 'pending' ||
        rawFriendStatus === 'accepted' ||
        rawFriendStatus === 'rejected' ||
        rawFriendStatus === 'none'
          ? rawFriendStatus
          : undefined;
      const rawMsgStatus = data.messageRequestStatus;
      const messageRequestStatus =
        rawMsgStatus === 'pending' ||
        rawMsgStatus === 'accepted' ||
        rawMsgStatus === 'rejected' ||
        rawMsgStatus === 'none'
          ? rawMsgStatus
          : undefined;

      return {
        chatId: String(data.chatId || d.id),
        userA: String(data.userA || ''),
        userB: String(data.userB || ''),
        userAName: String(data.userAName || 'مستخدم'),
        userBName: String(data.userBName || 'مستخدم'),
        userAPhoto:
          typeof data.userAPhoto === 'string' ? data.userAPhoto : undefined,
        userBPhoto:
          typeof data.userBPhoto === 'string' ? data.userBPhoto : undefined,
        lastMessageText: String(data.lastMessageText || ''),
        lastMessageSenderId: String(data.lastMessageSenderId || ''),
        lastMessageStatus:
          (data.lastMessageStatus as MessageStatus) || 'sent',
        unreadForA: Number(data.unreadForA ?? 0),
        unreadForB: Number(data.unreadForB ?? 0),
        updatedAtMs: toMs(data.updatedAt),
        friendRequestStatus,
        friendRequestSenderId:
          typeof data.friendRequestSenderId === 'string'
            ? data.friendRequestSenderId
            : undefined,
        messageRequestStatus,
        messageRequestSenderId:
          typeof data.messageRequestSenderId === 'string'
            ? data.messageRequestSenderId
            : undefined,
      };
    };

    const mergeAndSyncDelivered = () => {
      const merged = new Map<string, DirectChatThread>([
        ...mapA.entries(),
        ...mapB.entries(),
      ]);
      const sorted = Array.from(merged.values()).sort(
        (a, b) => b.updatedAtMs - a.updatedAtMs
      );
      setChatThreads(sorted);
      saveOfflineSlotCache(activeSlotId, { chatThreads: sorted });
      syncRequestsFromChatThreads(uid, sorted);

      // Total unread direct messages alert
      const totalUnread = sorted.reduce((acc, t) => {
        return acc + (t.userA === uid ? t.unreadForA : t.unreadForB);
      }, 0);
      const liveSettings = latestSettingsRef.current;
      if (
        totalUnread > prevUnreadCountRef.current &&
        liveSettings.chatNotifications &&
        liveSettings.soundAlerts
      ) {
        playNotificationSound(
          liveSettings.notificationSound,
          liveSettings.alertVolume
        );
      }
      prevUnreadCountRef.current = totalUnread;

      // Auto-mark newly arrived 'sent' messages as 'delivered' for online recipient (deduplicated)
      sorted.forEach((t) => {
        if (
          t.lastMessageSenderId !== uid &&
          t.lastMessageStatus === 'sent' &&
          t.messageRequestStatus !== 'pending' &&
          t.lastMessageText !== 'طلب مراسلة جديد بانتظار موافقتك' &&
          !ackThreadInFlightRef.current.has(t.chatId)
        ) {
          ackThreadInFlightRef.current.add(t.chatId);
          void (async () => {
            try {
              const qSent = query(
                collection(db, 'chats', t.chatId, 'messages'),
                where('recipientId', '==', uid),
                where('status', '==', 'sent')
              );
              const snap = await getDocs(qSent);
              await Promise.all(
                snap.docs.map((mDoc) =>
                  updateDoc(mDoc.ref, {
                    status: 'delivered',
                    deliveredAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  })
                )
              );
              await updateDoc(doc(db, 'chats', t.chatId), {
                lastMessageStatus: 'delivered',
                updatedAt: serverTimestamp(),
              });
            } catch {
              // Non-blocking background ack
            } finally {
              ackThreadInFlightRef.current.delete(t.chatId);
            }
          })();
        }
      });
    };

    const unsubA = onSnapshot(
      query(collection(db, 'chats'), where('userA', '==', uid)),
      (snap) => {
        mapA.clear();
        snap.docs.forEach((d) => mapA.set(d.id, parseThread(d)));
        mergeAndSyncDelivered();
      },
      () => {}
    );

    const unsubB = onSnapshot(
      query(collection(db, 'chats'), where('userB', '==', uid)),
      (snap) => {
        mapB.clear();
        snap.docs.forEach((d) => mapB.set(d.id, parseThread(d)));
        mergeAndSyncDelivered();
      },
      () => {}
    );

    return () => {
      unsubA();
      unsubB();
    };
  }, [activeAuthUid, hasAuthUser, accountEpoch, activeSlotId]);

  // 5. Real-time Incoming WebRTC Call Listener
  useEffect(() => {
    if (!activeAuthUid) {
      setIncomingCall(null);
      return;
    }
    const qCalls = query(
      collection(db, 'calls'),
      where('calleeId', '==', activeAuthUid),
      where('status', '==', 'ringing')
    );

    const unsub = onSnapshot(
      qCalls,
      (snap) => {
        if (snap.empty || latestSettingsRef.current.allowIncomingCalls === 'none') {
          setIncomingCall(null);
          return;
        }
        const first = snap.docs[0];
        const data = first.data();
        // Don't interrupt if already on this call
        if (activeCallIdRef.current === first.id) {
          setIncomingCall(null);
          return;
        }
        const callObj: CallSession = {
          callId: String(data.callId || first.id),
          callerId: String(data.callerId || ''),
          callerName: String(data.callerName || 'عضو المنصة'),
          callerPhoto:
            typeof data.callerPhoto === 'string' ? data.callerPhoto : undefined,
          calleeId: String(data.calleeId || activeAuthUid),
          calleeName: String(data.calleeName || authDisplayNameRef.current),
          calleePhoto:
            typeof data.calleePhoto === 'string' ? data.calleePhoto : undefined,
          callType: data.callType === 'video' ? 'video' : 'audio',
          status: 'ringing',
          offerType: String(data.offerType || 'offer'),
          offerSdp: String(data.offerSdp || ''),
          createdAtMs: toMs(data.createdAt),
        };
        setIncomingCall(callObj);
      },
      () => {}
    );

    return () => unsub();
  }, [activeAuthUid, accountEpoch]);

  // Incoming Call Ringtone Loop & Outgoing Dial Tone Effects
  useEffect(() => {
    if (!incomingCall || !settings.soundAlerts) return;
    playCallRingtone(settings.callRingtone, settings.alertVolume);
    if (!settings.ringtoneLoop) return;
    const id = window.setInterval(() => {
      playCallRingtone(settings.callRingtone, settings.alertVolume);
    }, 2600);
    return () => window.clearInterval(id);
  }, [
    incomingCall?.callId,
    settings.soundAlerts,
    settings.callRingtone,
    settings.alertVolume,
    settings.ringtoneLoop,
  ]);

  useEffect(() => {
    if (
      rtc.callStatus !== 'ringing' ||
      !rtc.isCaller ||
      !settings.dialToneEnabled ||
      !settings.soundAlerts
    ) {
      return;
    }
    playDialTone(settings.alertVolume);
    const id = window.setInterval(() => {
      playDialTone(settings.alertVolume);
    }, 2400);
    return () => window.clearInterval(id);
  }, [
    rtc.callStatus,
    rtc.isCaller,
    settings.dialToneEnabled,
    settings.soundAlerts,
    settings.alertVolume,
  ]);

  // 6. Real-time Shared Community Posts from Firestore
  useEffect(() => {
    if (!activeAuthUid) {
      if (!hasAuthUser) {
        setCloudPosts([]);
        setCloudPrivatePosts([]);
      }
      return;
    }
    const qPosts = query(
      collection(db, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const unsub = onSnapshot(
      qPosts,
      (snap) => {
        const list: SocialPost[] = snap.docs.map((d) => {
          const data = d.data();
          const ms = toMs(data.createdAt);
          const dateObj = new Date(ms);
          const rawPrivacy = data.privacy;
          const privacy: PostPrivacy =
            rawPrivacy === 'friends' || rawPrivacy === 'only_me'
              ? rawPrivacy
              : 'public';
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            author: String(data.authorName || 'مستخدم'),
            authorPhoto:
              typeof data.authorPhoto === 'string' ? data.authorPhoto : undefined,
            verified: Boolean(data.verified),
            timestamp: `${dateObj.toLocaleDateString('en-GB')} .. ${dateObj.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`,
            createdAtMs: ms,
            content: String(data.content || ''),
            category: String(data.category || 'عام'),
            privacy,
            editedAt:
              typeof data.editedAt === 'number' ? data.editedAt : undefined,
            sharesCount: Number(data.sharesCount ?? 0),
            commentsCount:
              typeof data.commentsCount === 'number' && data.commentsCount >= 0
                ? data.commentsCount
                : undefined,
            reactionsSummary:
              data.reactionsSummary && typeof data.reactionsSummary === 'object'
                ? (data.reactionsSummary as Partial<Record<PostReactionType, number>>)
                : undefined,
            lastReactionBy:
              typeof data.lastReactionBy === 'string' ? data.lastReactionBy : undefined,
            lastReactionEmoji:
              typeof data.lastReactionEmoji === 'string' ? data.lastReactionEmoji : undefined,
            lastCommentAuthor:
              typeof data.lastCommentAuthor === 'string' ? data.lastCommentAuthor : undefined,
            lastCommentText:
              typeof data.lastCommentText === 'string' ? data.lastCommentText : undefined,
            lastCommentAt:
              typeof data.lastCommentAt === 'number' ? data.lastCommentAt : undefined,
            pollOptions: Array.isArray(data.pollOptions)
              ? (data.pollOptions as PostPollOption[])
              : undefined,
            pollTotalVotes:
              typeof data.pollTotalVotes === 'number' ? data.pollTotalVotes : undefined,
            pollVoters:
              data.pollVoters && typeof data.pollVoters === 'object'
                ? (data.pollVoters as Record<string, string>)
                : undefined,
            isPinned: Boolean(data.isPinned),
            hashtags: Array.isArray(data.hashtags)
              ? data.hashtags.filter((x): x is string => typeof x === 'string')
              : undefined,
            mentions: Array.isArray(data.mentions)
              ? data.mentions.filter((x): x is string => typeof x === 'string')
              : undefined,
            postBgTheme:
              typeof data.postBgTheme === 'string' ? data.postBgTheme : undefined,
            feelingMood:
              typeof data.feelingMood === 'string' ? data.feelingMood : undefined,
            quotedPost:
              data.quotedPost && typeof data.quotedPost === 'object'
                ? (data.quotedPost as PostQuoteSnapshot)
                : undefined,
            linkedNovelId:
              typeof data.linkedNovelId === 'string' ? data.linkedNovelId : undefined,
            linkedNovelTitle:
              typeof data.linkedNovelTitle === 'string' ? data.linkedNovelTitle : undefined,
            audioNoteUrl:
              typeof data.audioNoteUrl === 'string' ? data.audioNoteUrl : undefined,
            audioDurationSec:
              typeof data.audioDurationSec === 'number' ? data.audioDurationSec : undefined,
            hasSpoiler: Boolean(data.hasSpoiler),
            threadParts: Array.isArray(data.threadParts)
              ? data.threadParts.filter((x): x is string => typeof x === 'string')
              : undefined,
            mediaType:
              data.mediaType === 'image' || data.mediaType === 'video' || data.mediaType === 'pdf'
                ? data.mediaType
                : undefined,
            mediaUrl:
              typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
            mediaPosterUrl:
              typeof data.mediaPosterUrl === 'string'
                ? data.mediaPosterUrl
                : undefined,
            mediaName:
              typeof data.mediaName === 'string' ? data.mediaName : undefined,
            mediaMimeType:
              typeof data.mediaMimeType === 'string' ? data.mediaMimeType : undefined,
            mediaChunkCount:
              typeof data.mediaChunkCount === 'number' ? data.mediaChunkCount : undefined,
            mediaSizeBytes:
              typeof data.mediaSizeBytes === 'number' ? data.mediaSizeBytes : undefined,
            hasLocalBlob: Boolean(data.hasLocalBlob),
            views: 1,
            likes: Number(data.likesCount ?? 0),
            likedByMe: false,
            comments: [],
          };
        });
        setCloudPosts(list);
        saveOfflineSlotCache(activeSlotId, { cloudPosts: list.slice(0, 120) });
      },
      () => {}
    );

    const qPrivate = query(
      collection(db, 'users', activeAuthUid, 'private_posts'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const unsubPrivate = onSnapshot(
      qPrivate,
      (snap) => {
        const privList: SocialPost[] = snap.docs.map((d) => {
          const data = d.data();
          const ms = toMs(data.createdAt);
          const dateObj = new Date(ms);
          return {
            id: d.id,
            authorId: String(data.authorId || activeAuthUid),
            author: String(
              data.authorName || latestSettingsRef.current.userName || 'مستخدم'
            ),
            authorPhoto:
              typeof data.authorPhoto === 'string'
                ? data.authorPhoto
                : undefined,
            verified: Boolean(data.verified ?? true),
            timestamp: `${dateObj.toLocaleDateString('en-GB')} .. ${dateObj.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`,
            createdAtMs: ms,
            content: String(data.content || ''),
            category: String(data.category || 'عام'),
            privacy: 'only_me',
            editedAt:
              typeof data.editedAt === 'number' ? data.editedAt : undefined,
            sharesCount: Number(data.sharesCount ?? 0),
            postBgTheme:
              typeof data.postBgTheme === 'string' ? data.postBgTheme : undefined,
            feelingMood:
              typeof data.feelingMood === 'string' ? data.feelingMood : undefined,
            quotedPost:
              data.quotedPost && typeof data.quotedPost === 'object'
                ? (data.quotedPost as PostQuoteSnapshot)
                : undefined,
            linkedNovelId:
              typeof data.linkedNovelId === 'string' ? data.linkedNovelId : undefined,
            linkedNovelTitle:
              typeof data.linkedNovelTitle === 'string' ? data.linkedNovelTitle : undefined,
            audioNoteUrl:
              typeof data.audioNoteUrl === 'string' ? data.audioNoteUrl : undefined,
            audioDurationSec:
              typeof data.audioDurationSec === 'number' ? data.audioDurationSec : undefined,
            hasSpoiler: Boolean(data.hasSpoiler),
            threadParts: Array.isArray(data.threadParts)
              ? data.threadParts.filter((x): x is string => typeof x === 'string')
              : undefined,
            mediaType:
              data.mediaType === 'image' || data.mediaType === 'video' || data.mediaType === 'pdf'
                ? data.mediaType
                : undefined,
            mediaUrl:
              typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
            mediaPosterUrl:
              typeof data.mediaPosterUrl === 'string'
                ? data.mediaPosterUrl
                : undefined,
            mediaName:
              typeof data.mediaName === 'string' ? data.mediaName : undefined,
            mediaMimeType:
              typeof data.mediaMimeType === 'string' ? data.mediaMimeType : undefined,
            mediaChunkCount:
              typeof data.mediaChunkCount === 'number' ? data.mediaChunkCount : undefined,
            mediaSizeBytes:
              typeof data.mediaSizeBytes === 'number' ? data.mediaSizeBytes : undefined,
            hasLocalBlob: Boolean(data.hasLocalBlob),
            views: 1,
            likes: Number(data.likesCount ?? 0),
            likedByMe: false,
            comments: [],
          };
        });
        setCloudPrivatePosts(privList);
        saveOfflineSlotCache(activeSlotId, {
          cloudPrivatePosts: privList.slice(0, 120),
        });
      },
      () => {}
    );

    return () => {
      unsub();
      unsubPrivate();
    };
  }, [activeAuthUid, hasAuthUser, accountEpoch, activeSlotId]);

  // 7. Real-time Shared Published Novels Feed (Global Visibility + Offline Cache)
  useEffect(() => {
    if (!activeAuthUid) return;
    const qPub = query(
      collection(db, 'published_novels'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const unsub = onSnapshot(
      qPub,
      (snap) => {
        const list: Novel[] = snap.docs
          .map((d) => {
            const data = d.data();
            const rawChapters = Array.isArray(data.chapters) ? data.chapters : [];
            const parsedChapters = rawChapters.map((ch: Record<string, unknown>, idx: number) => ({
              id: String(ch.id || `${d.id}-ch-${idx + 1}`),
              number: Number(ch.number ?? idx + 1),
              title: String(ch.title || `الفصل ${idx + 1}`),
              readMinutes: Number(ch.readMinutes ?? 5),
              content: Array.isArray(ch.content)
                ? ch.content.map((p) => String(p))
                : [String(ch.content ?? '')],
            }));
            return {
              id: String(data.novelId || d.id),
              title: String(data.title || 'رواية منشورة'),
              author: String(data.authorName || 'كاتب في عاصم'),
              authorId: String(data.authorId || ''),
              gradeLabel: String(data.gradeLabel || 'منشورات المنصة • رواية كاملة'),
              tagline: String(data.tagline || ''),
              coverTheme:
                data.coverTheme === 'cosmos' ||
                data.coverTheme === 'hope' ||
                data.coverTheme === 'portal'
                  ? data.coverTheme
                  : 'phoenix',
              chapters: parsedChapters,
              isPublished: true,
              publishedAtMs: toMs(data.createdAt),
              commentsCount: Number(data.commentsCount ?? 0),
            } as Novel;
          })
          .filter((n) => n.chapters.length > 0);
        setCloudPublishedNovels(list);
        saveOfflineSlotCache(activeSlotId, { cloudPublishedNovels: list });
      },
      () => {}
    );
    return () => unsub();
  }, [activeAuthUid, accountEpoch, activeSlotId]);

  // 8. Real-time Personal Saved Library Novels Sync (/users/{uid}/saved_novels)
  useEffect(() => {
    if (!activeAuthUid) return;
    const unsub = onSnapshot(
      collection(db, 'users', activeAuthUid, 'saved_novels'),
      (snap) => {
        if (snap.empty) return;
        setNovels((prev) => {
          const existingSources = new Set(
            prev.map((n) => n.sourceNovelId || n.id)
          );
          const additions: Novel[] = [];
          snap.docs.forEach((d) => {
            const data = d.data();
            const sourceId = String(data.sourceNovelId || d.id);
            if (existingSources.has(sourceId)) return;
            const rawChapters = Array.isArray(data.chapters) ? data.chapters : [];
            additions.push({
              id: `saved-${sourceId}`,
              sourceNovelId: sourceId,
              title: String(data.title || 'رواية محفوظة'),
              author: String(data.authorName || 'كاتب في عاصم'),
              authorId:
                typeof data.authorId === 'string' ? data.authorId : undefined,
              gradeLabel: String(data.gradeLabel || 'محفوظة في مكتبتي'),
              tagline: String(data.tagline || ''),
              coverTheme:
                data.coverTheme === 'cosmos' ||
                data.coverTheme === 'hope' ||
                data.coverTheme === 'portal'
                  ? data.coverTheme
                  : 'phoenix',
              isPublished: true,
              isCustom: true,
              chapters: rawChapters.map((ch: Record<string, unknown>, idx: number) => ({
                id: String(ch.id || `saved-${sourceId}-ch-${idx + 1}`),
                number: Number(ch.number ?? idx + 1),
                title: String(ch.title || `الفصل ${idx + 1}`),
                readMinutes: Number(ch.readMinutes ?? 5),
                content: Array.isArray(ch.content)
                  ? ch.content.map((p) => String(p))
                  : [String(ch.content ?? '')],
              })),
            });
          });
          return additions.length ? [...additions, ...prev] : prev;
        });
      },
      () => {}
    );
    return () => unsub();
  }, [activeAuthUid, accountEpoch]);

  // 9. Active Published Novel Live Comments Listener (primitive dependency avoids target churn)
  const isReadablePublishedNovel = useMemo(
    () =>
      Boolean(activeNovelId) &&
      cloudPublishedNovels.some((n) => n.id === activeNovelId),
    [activeNovelId, cloudPublishedNovels]
  );

  useEffect(() => {
    if (!activeAuthUid || !activeNovelId || !isReadablePublishedNovel) return;

    const qComments = query(
      collection(db, 'published_novels', activeNovelId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      qComments,
      (snap) => {
        const list: NovelComment[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            novelId: activeNovelId,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'قارئ'),
            authorPhoto:
              typeof data.authorPhoto === 'string' ? data.authorPhoto : undefined,
            text: String(data.text || ''),
            createdAtMs: toMs(data.createdAt),
          };
        });
        setNovelCommentsMap((prev) => {
          const next = { ...prev, [activeNovelId]: list };
          saveOfflineSlotCache(activeSlotId, { novelCommentsMap: next });
          return next;
        });
      },
      () => {}
    );
    return () => unsub();
  }, [activeAuthUid, activeNovelId, isReadablePublishedNovel, activeSlotId, accountEpoch]);

  // 6b. Likes & Comments Hydration for Shared Community Posts (bounded one-time fetches; zero per-post Watch storm)
  const topCloudPostIdsKey = useMemo(
    () => cloudPosts.slice(0, 20).map((p) => p.id).join(','),
    [cloudPosts]
  );

  useEffect(() => {
    fetchedPostMetaRef.current.clear();
    postMetaSessionRef.current = `${activeAuthUid ?? ''}:${accountEpoch}:${activeSlotId}`;
  }, [activeAuthUid, accountEpoch, activeSlotId]);

  useEffect(() => {
    if (!activeAuthUid || !topCloudPostIdsKey) {
      return;
    }
    const postIds = topCloudPostIdsKey
      .split(',')
      .filter((pid) => pid && !fetchedPostMetaRef.current.has(pid));
    if (postIds.length === 0) return;

    postIds.forEach((pid) => fetchedPostMetaRef.current.add(pid));
    const sessionToken = `${activeAuthUid}:${accountEpoch}:${activeSlotId}`;

    // Load which posts the current user has liked + which reaction emoji they chose
    void Promise.all(
      postIds.map(async (pid) => {
        try {
          const snap = await getDoc(doc(db, 'posts', pid, 'likes', activeAuthUid));
          const exists = snap.exists();
          const reaction: PostReactionType | null = exists
            ? parseReactionType(snap.data()?.reaction)
            : null;
          return [pid, exists, reaction] as const;
        } catch {
          return null;
        }
      })
    ).then((pairs) => {
      if (postMetaSessionRef.current !== sessionToken) return;
      setPostLikesByMe((prev) => {
        const next = { ...prev };
        pairs.forEach((entry) => {
          if (entry) next[entry[0]] = entry[1];
        });
        saveOfflineSlotCache(activeSlotId, { postLikesByMe: next });
        return next;
      });
      setPostReactionsByMe((prev) => {
        const next = { ...prev };
        pairs.forEach((entry) => {
          if (entry) next[entry[0]] = entry[2];
        });
        return next;
      });
    });

    // Hydrate comments with bounded one-time reads instead of opening 20 simultaneous Watch streams
    void Promise.all(
      postIds.map(async (pid) => {
        try {
          const qComments = query(
            collection(db, 'posts', pid, 'comments'),
            orderBy('createdAt', 'asc'),
            limit(30)
          );
          const snap = await getDocs(qComments);
          const list: PostComment[] = snap.docs.map((cDoc) => {
            const cData = cDoc.data();
            const ms = toMs(cData.createdAt);
            const dt = new Date(ms);
            return {
              id: cDoc.id,
              author: String(cData.authorName || 'عضو'),
              verified: Boolean(cData.verified ?? true),
              timeLabel: `${dt.toLocaleDateString('en-GB')} · ${dt.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`,
              text: String(cData.text || ''),
            };
          });
          return [pid, list] as const;
        } catch {
          fetchedPostMetaRef.current.delete(pid);
          return null;
        }
      })
    ).then((results) => {
      if (postMetaSessionRef.current !== sessionToken) return;
      setPostCommentsMap((prev) => {
        const next = { ...prev };
        results.forEach((entry) => {
          if (entry) next[entry[0]] = entry[1];
        });
        saveOfflineSlotCache(activeSlotId, { postCommentsMap: next });
        return next;
      });
    });
  }, [activeAuthUid, accountEpoch, activeSlotId, topCloudPostIdsKey]);

  // 6b-real. Real-time Cloud Notifications Listener (likes, reactions, comments, replies arrive immediately!)
  useEffect(() => {
    if (!activeAuthUid) return;
    const unsub = subscribeToUserNotifications(
      activeAuthUid,
      (cloudItems, newlyAddedUnread) => {
        setNotifications((prev) => {
          const cloudIds = new Set(cloudItems.map((c) => c.id));
          const localOnly = prev.filter(
            (n) => !n.id.startsWith('n_') && !cloudIds.has(n.id)
          );
          return [...cloudItems, ...localOnly].slice(0, 80);
        });
        if (newlyAddedUnread.length > 0) {
          const latest = newlyAddedUnread[0];
          showToast(latest.title);
          if (latestSettingsRef.current.soundAlerts) {
            playNotificationSound(
              latestSettingsRef.current.communitySound,
              latestSettingsRef.current.alertVolume
            );
          }
        }
      },
      () => {}
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAuthUid, accountEpoch]);

  // 6c. Real-time Favorites Sync (/users/{uid}/favorite_posts & favorite_novels)
  useEffect(() => {
    if (!activeAuthUid) return;
    const unsubFavPosts = onSnapshot(
      collection(db, 'users', activeAuthUid, 'favorite_posts'),
      (snap) => {
        const ids: string[] = [];
        const snapshotsPatch: Record<string, SocialPost> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const pid = String(data.postId || d.id);
          ids.push(pid);
          if (data.contentPreview !== undefined) {
            snapshotsPatch[pid] = {
              id: pid,
              authorId:
                typeof data.authorId === 'string' ? data.authorId : undefined,
              author: String(data.authorName || 'عضو'),
              verified: true,
              timestamp: String(data.timestampLabel || ''),
              content: String(data.contentPreview || ''),
              category: String(data.category || 'عام'),
              mediaType:
                data.mediaType === 'image' || data.mediaType === 'video' || data.mediaType === 'pdf'
                  ? data.mediaType
                  : undefined,
              views: 1,
              likes: Number(data.likesCount ?? 0),
              likedByMe: false,
              comments: [],
            };
          }
        });
        setFavoritePostIds(ids);
        setFavoritePostSnapshots((prev) => {
          const merged = { ...prev, ...snapshotsPatch };
          saveOfflineSlotCache(activeSlotId, {
            favoritePostIds: ids,
            favoritePostSnapshots: merged,
          });
          return merged;
        });
      },
      () => {}
    );

    const unsubFavNovels = onSnapshot(
      collection(db, 'users', activeAuthUid, 'favorite_novels'),
      (snap) => {
        const ids = snap.docs.map((d) => String(d.data().novelId || d.id));
        setFavoriteNovelIds(ids);
        saveOfflineSlotCache(activeSlotId, { favoriteNovelIds: ids });
      },
      () => {}
    );

    return () => {
      unsubFavPosts();
      unsubFavNovels();
    };
  }, [activeAuthUid, accountEpoch, activeSlotId]);

  const displayedPublishedNovels = useMemo(
    () => mergeNovelsCatalog(cloudPublishedNovels),
    [cloudPublishedNovels]
  );

  const allReadableNovels = useMemo(
    () => mergeNovelsCatalog(displayedPublishedNovels, novels),
    [displayedPublishedNovels, novels]
  );

  const savedNovelIds = useMemo(() => {
    const set = new Set<string>();
    novels.forEach((n) => {
      set.add(n.id);
      if (n.sourceNovelId) set.add(n.sourceNovelId);
    });
    return set;
  }, [novels]);

  const activeNovelComments = useMemo(
    () => novelCommentsMap[activeNovelId] ?? [],
    [novelCommentsMap, activeNovelId]
  );

  const isPostOwner = useCallback(
    (post: SocialPost): boolean => {
      const uid = authUser?.uid ?? '';
      if (post.authorId) {
        return Boolean(uid && post.authorId === uid);
      }
      return post.author === settings.userName;
    },
    [authUser?.uid, settings.userName]
  );

  const displayedPosts = useMemo(() => {
    const seen = new Set<string>();
    const combined: SocialPost[] = [];
    for (const p of [...cloudPrivatePosts, ...cloudPosts, ...posts]) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      if (p.privacy === 'only_me' && !isPostOwner(p)) continue;
      if (p.privacy === 'friends' && !authUser && !isPostOwner(p)) continue;
      combined.push(p);
    }
    return combined.map((p) => ({
      ...p,
      likedByMe:
        p.id in postLikesByMe ? Boolean(postLikesByMe[p.id]) : p.likedByMe,
      myReaction:
        p.id in postReactionsByMe
          ? postReactionsByMe[p.id]
          : p.myReaction ?? (p.likedByMe ? 'like' : null),
      comments: postCommentsMap[p.id] ?? p.comments,
    }));
  }, [
    cloudPrivatePosts,
    cloudPosts,
    posts,
    postLikesByMe,
    postReactionsByMe,
    postCommentsMap,
    authUser,
    isPostOwner,
  ]);

  const favoritedPosts = useMemo(() => {
    const postById = new Map(displayedPosts.map((p) => [p.id, p]));
    return favoritePostIds
      .map((id) => postById.get(id) ?? favoritePostSnapshots[id])
      .filter((p): p is SocialPost => Boolean(p));
  }, [favoritePostIds, displayedPosts, favoritePostSnapshots]);

  const favoritedNovels = useMemo(() => {
    return favoriteNovelIds
      .map((id) =>
        allReadableNovels.find((n) => n.id === id || n.sourceNovelId === id)
      )
      .filter((n): n is Novel => Boolean(n));
  }, [favoriteNovelIds, allReadableNovels]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveSlotState(activeSlotId, {
        novels,
        posts,
        files,
        bookmarks,
        notifications,
        messages,
        settings,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeSlotId, novels, posts, files, bookmarks, notifications, messages, settings]);

  const handleOnboardingComplete = (result: OnboardingResult) => {
    setAddingAccountFromSlot(null);
    setSettings((prev) => ({
      ...prev,
      isAuthenticated: true,
      contactType: result.contactType,
      contactValue: result.contactValue,
      userName: result.userName,
      bio: result.bio,
      role: result.role,
      favoriteGenre: result.favoriteGenre,
      showCrown: result.showCrown,
      photoUrl: result.photoUrl ?? prev.photoUrl,
    }));
    const fbUser = auth.currentUser;
    setAuthUser({
      uid: fbUser?.uid ?? result.uid,
      displayName: result.userName,
      photoUrl: result.photoUrl ?? fbUser?.photoURL ?? undefined,
    });
    setSavedAccounts(
      upsertSavedAccount({
        slotId: activeSlotId,
        uid: result.uid,
        displayName: result.userName,
        contactType: result.contactType,
        contactValue: result.contactValue,
        photoUrl: result.photoUrl,
        role: result.role,
        showCrown: result.showCrown,
        onlineStatus: 'متصل الآن',
        lastUsedAt: Date.now(),
      })
    );
    showToast(`أهلاً بك يا ${result.userName} في عالمك المزدهر`);
  };

  const handleSwitchAccount = async (targetSlotId: string) => {
    if (targetSlotId === activeSlotId && settings.isAuthenticated) {
      showToast('هذا هو الحساب النشط حالياً');
      return;
    }
    setAccountMenuOpen(false);
    setExpandedPanel(null);
    if (settingsSyncTimerRef.current) {
      window.clearTimeout(settingsSyncTimerRef.current);
      settingsSyncTimerRef.current = null;
    }
    pendingPatchRef.current = {};
    await rtc.hangUp();

    saveSlotState(activeSlotId, {
      novels,
      posts,
      files,
      bookmarks,
      notifications,
      messages,
      settings,
    });

    switchFirebaseSlot(targetSlotId);
    const loaded = loadSlotState(targetSlotId);
    const targetCache = loadOfflineSlotCache(targetSlotId);

    setActiveSlotId(targetSlotId);
    setAddingAccountFromSlot(null);
    setNovels(loaded.novels);
    setCloudPublishedNovels(targetCache.cloudPublishedNovels);
    setNovelCommentsMap(targetCache.novelCommentsMap);
    setPosts(loaded.posts);
    setCloudPosts(targetCache.cloudPosts);
    setCloudPrivatePosts(targetCache.cloudPrivatePosts);
    setPostLikesByMe(targetCache.postLikesByMe);
    setPostCommentsMap(targetCache.postCommentsMap);
    setFavoritePostIds(targetCache.favoritePostIds);
    setFavoriteNovelIds(targetCache.favoriteNovelIds);
    setFavoritePostSnapshots(targetCache.favoritePostSnapshots);
    setPendingChatAttachment(null);
    setPendingPostAttachment(null);
    setFiles(loaded.files);
    setBookmarks(loaded.bookmarks);
    setNotifications(loaded.notifications);
    setMessages(loaded.messages);
    setSettings(loaded.settings);
    setActiveNovelId(loaded.novels[0]?.id ?? '');
    setActiveChapterId(loaded.novels[0]?.chapters[0]?.id ?? '');
    setChatThreads(targetCache.chatThreads);
    setRegisteredUsers((prev) =>
      mergeAndPersistKnownUsers(
        [...prev, ...targetCache.registeredUsers],
        loadAllKnownUsersForever()
      )
    );
    setSelectedChatPeerId(null);

    const targetMeta = savedAccounts.find((a) => a.slotId === targetSlotId);
    if (!navigator.onLine && loaded.settings.isAuthenticated) {
      setAuthUser({
        uid: targetMeta?.uid || `offline_${targetSlotId}`,
        displayName:
          targetMeta?.displayName || loaded.settings.userName || 'عاصم',
        photoUrl: targetMeta?.photoUrl ?? loaded.settings.photoUrl,
      });
    } else {
      setAuthUser(null);
    }

    if (targetMeta) {
      setSavedAccounts(
        upsertSavedAccount({ ...targetMeta, lastUsedAt: Date.now() })
      );
      showToast(`تم التبديل إلى حساب «${targetMeta.displayName}»`);
    }
    setAccountEpoch((v) => v + 1);
  };

  const requestSwitchAccount = useCallback(
    (targetSlotId: string) => {
      if (targetSlotId === activeSlotId && settings.isAuthenticated) {
        showToast('هذا هو الحساب النشط حالياً');
        return;
      }
      const targetMeta = savedAccounts.find((a) => a.slotId === targetSlotId);
      setAccountMenuOpen(false);
      if (targetMeta) {
        setPendingSwitchAccount(targetMeta);
      } else {
        void handleSwitchAccount(targetSlotId);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeSlotId, savedAccounts, settings.isAuthenticated, showToast]
  );

  const confirmSwitchAccount = useCallback(async () => {
    const target = pendingSwitchAccount;
    if (!target) return;
    setPendingSwitchAccount(null);
    setSwitchingAccount(target);
    try {
      await Promise.all([
        handleSwitchAccount(target.slotId),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1350)),
      ]);
    } finally {
      setSwitchingAccount(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSwitchAccount]);

  const handleStartAddAccount = async () => {
    setAccountMenuOpen(false);
    setExpandedPanel(null);
    if (settingsSyncTimerRef.current) {
      window.clearTimeout(settingsSyncTimerRef.current);
      settingsSyncTimerRef.current = null;
    }
    pendingPatchRef.current = {};
    await rtc.hangUp();

    const prevSlot = activeSlotId;
    saveSlotState(prevSlot, {
      novels,
      posts,
      files,
      bookmarks,
      notifications,
      messages,
      settings,
    });

    const freshSlot = createFreshSlotId();
    switchFirebaseSlot(freshSlot);
    const freshState = loadSlotState(freshSlot);

    setAddingAccountFromSlot(prevSlot);
    setActiveSlotId(freshSlot);
    setNovels(freshState.novels);
    setPosts(freshState.posts);
    setPostLikesByMe({});
    setPostCommentsMap({});
    setFavoritePostIds([]);
    setFavoriteNovelIds([]);
    setFavoritePostSnapshots({});
    setPendingChatAttachment(null);
    setPendingPostAttachment(null);
    setFiles(freshState.files);
    setBookmarks(freshState.bookmarks);
    setNotifications(freshState.notifications);
    setMessages(freshState.messages);
    setSettings({ ...freshState.settings, isAuthenticated: false });
    setCloudPosts([]);
    setCloudPrivatePosts([]);
    setChatThreads([]);
    setRegisteredUsers([]);
    setSelectedChatPeerId(null);
    setAuthUser(null);
    setAccountEpoch((v) => v + 1);
  };

  const handleCancelAddAccount = () => {
    if (!addingAccountFromSlot) return;
    const prevSlot = addingAccountFromSlot;
    setAddingAccountFromSlot(null);
    void handleSwitchAccount(prevSlot);
  };

  const handleRemoveSavedAccount = (slotId: string) => {
    if (slotId === activeSlotId) return;
    setSavedAccounts(removeSavedAccount(slotId));
    clearSlotState(slotId);
    showToast('تمت إزالة الحساب من قائمة التبديل السريع');
  };

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));

    if (patch.userName !== undefined || patch.photoUrl !== undefined) {
      setAuthUser((prev) =>
        prev
          ? {
              ...prev,
              displayName: patch.userName ?? prev.displayName,
              photoUrl: patch.photoUrl ?? prev.photoUrl,
            }
          : prev
      );
    }

    pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
    if (settingsSyncTimerRef.current) {
      window.clearTimeout(settingsSyncTimerRef.current);
    }

    settingsSyncTimerRef.current = window.setTimeout(() => {
      const fbUser = auth.currentUser;
      const queued = pendingPatchRef.current;
      pendingPatchRef.current = {};
      if (!fbUser || Object.keys(queued).length === 0) return;

      const publicKeys: (keyof AppSettings)[] = [
        'userName',
        'bio',
        'role',
        'favoriteGenre',
        'showCrown',
        'photoUrl',
        'onlineStatus',
        'showOnlineStatus',
        'discoverableInDirectory',
        'allowIncomingCalls',
        'readReceiptsEnabled',
      ];
      if (publicKeys.some((k) => k in queued)) {
        const path = `users/${fbUser.uid}`;
        const payload: Record<string, unknown> = {
          uid: fbUser.uid,
          updatedAt: serverTimestamp(),
        };
        if (queued.userName !== undefined) {
          payload.displayName = queued.userName.trim().slice(0, 80) || 'عضو عاصم';
        }
        if (queued.bio !== undefined) payload.bio = queued.bio.slice(0, 240);
        if (queued.role !== undefined) payload.role = queued.role.slice(0, 60);
        if (queued.favoriteGenre !== undefined)
          payload.favoriteGenre = queued.favoriteGenre.slice(0, 80);
        if (queued.showCrown !== undefined) payload.showCrown = queued.showCrown;
        if (queued.photoUrl !== undefined)
          payload.photoDataUrl = queued.photoUrl.slice(0, 118000);
        if (queued.onlineStatus !== undefined)
          payload.onlineStatus = queued.onlineStatus.slice(0, 40);
        if (queued.showOnlineStatus !== undefined)
          payload.isOnline = queued.showOnlineStatus;
        if (queued.discoverableInDirectory !== undefined)
          payload.discoverable = queued.discoverableInDirectory;
        if (queued.allowIncomingCalls !== undefined)
          payload.allowIncomingCalls = queued.allowIncomingCalls;
        if (queued.readReceiptsEnabled !== undefined)
          payload.readReceiptsEnabled = queued.readReceiptsEnabled;

        void setDoc(doc(db, 'users', fbUser.uid), payload, { merge: true }).catch(
          (err) => {
            try {
              handleFirestoreError(err, OperationType.WRITE, path);
            } catch {
              // Logged
            }
          }
        );
      }

      const privateKeys: (keyof AppSettings)[] = [
        'flightSpeed',
        'glowIntensity',
        'starsEnabled',
        'ambientSound',
        'cosmicTheme',
        'interfaceLayout',
        'towerDensity',
        'readerFontSize',
        'readerTheme',
        'readerLineHeight',
        'readerFontFamily',
        'chatNotifications',
        'soundAlerts',
        'communityNotifications',
        'notificationSound',
        'communitySound',
        'callRingtone',
        'alertVolume',
        'ringtoneLoop',
        'dialToneEnabled',
        'uiSoundsEnabled',
        'enterToSend',
        'chatFontSize',
        'videoQuality',
        'echoCancellation',
        'noiseSuppression',
        'autoEnableCamera',
        'preferredMicId',
        'preferredCamId',
        'appLockEnabled',
        'appLockMethod',
        'appLockPin',
        'appLockPattern',
        'appLockBiometricsAllowed',
        'appLockAutoTimer',
        'appLockBiometricEnrolled',
        'appLockBiometricCredId',
        'appLockBiometricCredentials',
        'appLockFaceSensitivity',
        'appLockSecurityQuestion',
        'appLockSecurityAnswer',
        'appLockTheme',
        'appLockGreetingText',
        'appLockCustomQuote',
        'appLockShowClock',
        'appLockAutoPromptBiometric',
        'appLockScrambleKeypad',
        'appLockInvisiblePattern',
        'appLockSoundEnabled',
        'appLockHapticEnabled',
        'appLockMaxAttempts',
        'appLockLockoutSeconds',
        'appLockIntruderSelfieEnabled',
        'appLockStealthBlur',
        'menuPanelsLockedStatic',
      ];
      if (privateKeys.some((k) => k in queued)) {
        const merged = { ...latestSettingsRef.current, ...queued };
        void setDoc(
          doc(db, 'users', fbUser.uid, 'private', 'settings'),
          {
            uid: fbUser.uid,
            flightSpeed: merged.flightSpeed,
            glowIntensity: merged.glowIntensity,
            starsEnabled: merged.starsEnabled,
            ambientSound: merged.ambientSound,
            cosmicTheme: merged.cosmicTheme,
            interfaceLayout: merged.interfaceLayout,
            towerDensity: merged.towerDensity,
            readerFontSize: merged.readerFontSize,
            readerTheme: merged.readerTheme,
            readerLineHeight: merged.readerLineHeight,
            readerFontFamily: merged.readerFontFamily,
            chatNotifications: merged.chatNotifications,
            soundAlerts: merged.soundAlerts,
            communityNotifications: merged.communityNotifications,
            notificationSound: merged.notificationSound,
            communitySound: merged.communitySound,
            callRingtone: merged.callRingtone,
            alertVolume: merged.alertVolume,
            ringtoneLoop: merged.ringtoneLoop,
            dialToneEnabled: merged.dialToneEnabled,
            uiSoundsEnabled: merged.uiSoundsEnabled,
            enterToSend: merged.enterToSend,
            chatFontSize: merged.chatFontSize,
            videoQuality: merged.videoQuality,
            echoCancellation: merged.echoCancellation,
            noiseSuppression: merged.noiseSuppression,
            autoEnableCamera: merged.autoEnableCamera,
            preferredMicId: (merged.preferredMicId || '').slice(0, 150),
            preferredCamId: (merged.preferredCamId || '').slice(0, 150),
            appLockEnabled: merged.appLockEnabled === true,
            appLockMethod: merged.appLockMethod || 'pin',
            appLockPin: (merged.appLockPin || '1234').slice(0, 8),
            appLockPattern: Array.isArray(merged.appLockPattern)
              ? merged.appLockPattern.slice(0, 9)
              : [0, 1, 2, 4, 6, 7, 8],
            appLockBiometricsAllowed: merged.appLockBiometricsAllowed !== false,
            appLockAutoTimer: merged.appLockAutoTimer || 'immediate',
            appLockBiometricEnrolled: merged.appLockBiometricEnrolled === true,
            appLockBiometricCredId: (merged.appLockBiometricCredId || '').slice(0, 500),
            appLockBiometricCredentials: Array.isArray(merged.appLockBiometricCredentials)
              ? merged.appLockBiometricCredentials.slice(0, 6)
              : [],
            appLockFaceSensitivity: merged.appLockFaceSensitivity || 'balanced',
            appLockSecurityQuestion: (merged.appLockSecurityQuestion || '').slice(0, 200),
            appLockSecurityAnswer: (merged.appLockSecurityAnswer || '').slice(0, 200),
            appLockTheme: merged.appLockTheme || 'aurora',
            appLockGreetingText: (merged.appLockGreetingText || '').slice(0, 80),
            appLockCustomQuote: (merged.appLockCustomQuote || '').slice(0, 220),
            appLockShowClock: merged.appLockShowClock !== false,
            appLockAutoPromptBiometric: merged.appLockAutoPromptBiometric !== false,
            appLockScrambleKeypad: merged.appLockScrambleKeypad === true,
            appLockInvisiblePattern: merged.appLockInvisiblePattern === true,
            appLockSoundEnabled: merged.appLockSoundEnabled !== false,
            appLockHapticEnabled: merged.appLockHapticEnabled !== false,
            appLockMaxAttempts: Math.max(3, Math.min(10, merged.appLockMaxAttempts || 5)),
            appLockLockoutSeconds: Math.max(10, Math.min(300, merged.appLockLockoutSeconds || 30)),
            appLockIntruderSelfieEnabled: merged.appLockIntruderSelfieEnabled === true,
            appLockStealthBlur: merged.appLockStealthBlur !== false,
            menuPanelsLockedStatic: merged.menuPanelsLockedStatic !== false,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
      }
    }, 500);
  }, []);

  const handleResetLocalCache = () => {
    clearSlotState(activeSlotId);
    setSettings((prev) => ({
      ...DEFAULT_SETTINGS,
      isAuthenticated: prev.isAuthenticated,
      userName: prev.userName,
      photoUrl: prev.photoUrl,
      contactType: prev.contactType,
      contactValue: prev.contactValue,
    }));
    showToast('تم مسح ذاكرة التخزين المحلية بنجاح دون المساس بسجل السحابة');
  };

  const handleLogout = async () => {
    setExpandedPanel(null);
    setAccountMenuOpen(false);
    await rtc.hangUp();
    if (auth.currentUser) {
      try {
        const uid = auth.currentUser.uid;
        await setDoc(
          doc(db, 'users', uid),
          {
            uid,
            isOnline: false,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // Ignore
      }
    }
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut edge cases
    }
    setAuthUser(null);
    setSettings((prev) => ({
      ...prev,
      isAuthenticated: false,
    }));
  };

  const captureRectFromEl = (el: HTMLElement | null): PanelRect | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
  };

  const openFlyingPanel = useCallback(
    (panelId: PanelId, sourceEl?: HTMLElement | null) => {
      if (settings.uiSoundsEnabled) {
        playUiFeedbackClick(settings.alertVolume);
      }
      let rect: PanelRect | null = null;
      if (sourceEl) {
        rect = captureRectFromEl(sourceEl);
      } else if (panelId === 'sidebar') {
        rect = captureRectFromEl(sidebarRef.current);
      } else if (panelId === 'novels') {
        rect = captureRectFromEl(novelsRef.current);
      } else if (panelId === 'social') {
        rect = captureRectFromEl(socialRef.current);
      } else if (panelId === 'library') {
        rect = captureRectFromEl(libraryRef.current);
      } else if (panelId === 'photos') {
        rect = captureRectFromEl(photosRef.current);
      } else if (panelId === 'videos') {
        rect = captureRectFromEl(videosRef.current);
      }
      setOriginRect(rect);
      setExpandedPanel(panelId);
    },
    [settings.uiSoundsEnabled, settings.alertVolume]
  );

  const appliedStartPanelRef = useRef(false);
  useEffect(() => {
    if (appliedStartPanelRef.current || !authUser || isAppLocked) return;
    const startTarget = settings.appStartPanel;
    if (!startTarget || startTarget === 'default') {
      appliedStartPanelRef.current = true;
      return;
    }
    appliedStartPanelRef.current = true;
    if (startTarget === 'mega_hub') {
      setMegaHubInitialTab('reels');
    }
    openFlyingPanel(startTarget);
  }, [authUser, isAppLocked, openFlyingPanel, settings.appStartPanel]);

  // Unified Phone Hardware / Browser Back Button Handler Across All Panels & Chats
  const hasBackableLayer = Boolean(
    pendingSwitchAccount ||
      openedFile ||
      pdfPickerOpen ||
      universeHubOpen ||
      accountMenuOpen ||
      layoutMenuOpen ||
      filterDropdownOpen ||
      expandedPanel ||
      selectedChatPeerId ||
      subLayoutHasBack
  );
  const backSentinelArmedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hasBackableLayer && !backSentinelArmedRef.current) {
      window.history.pushState({ assemBackSentinel: true }, '');
      backSentinelArmedRef.current = true;
    } else if (!hasBackableLayer) {
      backSentinelArmedRef.current = false;
    }
  }, [
    hasBackableLayer,
    pendingSwitchAccount,
    openedFile,
    pdfPickerOpen,
    universeHubOpen,
    accountMenuOpen,
    layoutMenuOpen,
    filterDropdownOpen,
    expandedPanel,
    selectedChatPeerId,
    subLayoutHasBack,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      backSentinelArmedRef.current = false;

      if (pendingSwitchAccount) {
        setPendingSwitchAccount(null);
        return;
      }
      if (openedFile) {
        setOpenedFile(null);
        return;
      }
      if (pdfPickerOpen) {
        setPdfPickerOpen(false);
        return;
      }
      if (universeHubOpen) {
        setUniverseHubOpen(false);
        return;
      }
      if (accountMenuOpen || layoutMenuOpen || filterDropdownOpen) {
        setAccountMenuOpen(false);
        setLayoutMenuOpen(false);
        setFilterDropdownOpen(false);
        return;
      }
      if (expandedPanel === 'chat' && selectedChatPeerId) {
        setSelectedChatPeerId(null);
        return;
      }
      if (expandedPanel) {
        setExpandedPanel(null);
        return;
      }
      if (selectedChatPeerId) {
        setSelectedChatPeerId(null);
        return;
      }
      if (subLayoutBackRef.current?.()) {
        return;
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    pendingSwitchAccount,
    openedFile,
    pdfPickerOpen,
    universeHubOpen,
    accountMenuOpen,
    layoutMenuOpen,
    filterDropdownOpen,
    expandedPanel,
    selectedChatPeerId,
  ]);

  const handleStartDirectCall = async (
    peer: RegisteredUser,
    callType: CallType
  ) => {
    await rtc.startCall(peer, callType);
    setExpandedPanel(callType === 'video' ? 'video' : 'voice');
  };

  const handleSelectNovel = (novelId: string) => {
    setActiveNovelId(novelId);
    const found = allReadableNovels.find((n) => n.id === novelId);
    if (found?.chapters[0]) {
      setActiveChapterId(found.chapters[0].id);
    }
  };

  const handledDeepLinkRef = useRef(false);
  useEffect(() => {
    if (handledDeepLinkRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const openShortcut = params.get('open');
    if (openShortcut === 'novels' || openShortcut === 'chat' || openShortcut === 'social' || openShortcut === 'community') {
      handledDeepLinkRef.current = true;
      setExpandedPanel(openShortcut === 'community' ? 'social' : openShortcut);
      return;
    }
    const targetNovelId = params.get('novel');
    if (!targetNovelId) {
      handledDeepLinkRef.current = true;
      return;
    }
    const found = allReadableNovels.find((n) => n.id === targetNovelId);
    if (found) {
      handledDeepLinkRef.current = true;
      setActiveNovelId(found.id);
      if (found.chapters[0]) {
        setActiveChapterId(found.chapters[0].id);
      }
      setExpandedPanel('novels');
    }
  }, [allReadableNovels]);

  const handlePublishNovel = async (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    coverTheme: CoverTheme;
    chapters: { title: string; content: string }[];
  }) => {
    const novelId = `pub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const parsedChapters = data.chapters.map((ch, idx) => {
      const paras = ch.content
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
      return {
        id: `${novelId}-ch-${idx + 1}`,
        number: idx + 1,
        title: ch.title.trim() || `الفصل ${idx + 1}`,
        readMinutes: Math.max(2, Math.ceil(ch.content.length / 550)),
        content: paras.length ? paras : ['فصل جديد'],
      };
    });

    const newNovel: Novel = {
      id: novelId,
      title: data.title,
      author: settings.userName,
      authorId: authUser?.uid,
      gradeLabel: data.gradeLabel,
      tagline: data.tagline,
      coverTheme: data.coverTheme,
      chapters: parsedChapters,
      isPublished: true,
      publishedAtMs: Date.now(),
      commentsCount: 0,
    };

    // Add immediately to published showcase (NOT personal library!)
    setCloudPublishedNovels((prev) => {
      const next = [newNovel, ...prev];
      saveOfflineSlotCache(activeSlotId, { cloudPublishedNovels: next });
      return next;
    });
    setActiveNovelId(newNovel.id);
    setActiveChapterId(newNovel.chapters[0]?.id ?? newNovel.id);

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'published_novels', novelId), {
          novelId,
          authorId: auth.currentUser.uid,
          authorName: settings.userName.trim().slice(0, 80) || 'كاتب في عاصم',
          title: newNovel.title.trim().slice(0, 120) || 'رواية منشورة',
          gradeLabel: newNovel.gradeLabel.slice(0, 120),
          tagline: newNovel.tagline.slice(0, 240),
          coverTheme: newNovel.coverTheme,
          chapters: newNovel.chapters,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Offline cache already keeps it available locally & Firestore persistent cache will sync
      }
    }

    if (settings.soundAlerts) {
      playNotificationSound(settings.communitySound, settings.alertVolume);
    }
    showToast(
      `تم نشر رواية «${newNovel.title}» للجميع في قائمة الروايات المنشورة`
    );
  };

  const handleSaveNovelToLibrary = async (novel: Novel) => {
    if (savedNovelIds.has(novel.id)) {
      showToast('هذه الرواية محفوظة بالفعل في مكتبتك');
      return;
    }
    const savedCopy: Novel = {
      ...novel,
      id: `saved-${novel.id}`,
      sourceNovelId: novel.id,
      isPublished: true,
      isCustom: true,
    };
    setNovels((prev) => [savedCopy, ...prev]);

    if (auth.currentUser) {
      try {
        const safeNovelDocId =
          novel.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `novel_${Date.now()}`;
        await setDoc(
          doc(db, 'users', auth.currentUser.uid, 'saved_novels', safeNovelDocId),
          {
            sourceNovelId: novel.id,
            title: novel.title.slice(0, 120),
            authorName: novel.author.slice(0, 80),
            authorId: novel.authorId ?? '',
            gradeLabel: novel.gradeLabel.slice(0, 120),
            tagline: novel.tagline.slice(0, 240),
            coverTheme: novel.coverTheme,
            chapters: novel.chapters,
            savedAt: serverTimestamp(),
          }
        );
      } catch {
        // Stored locally & offline persistence
      }
    }
    showToast(`تم حفظ «${novel.title}» في مكتبتك الخاصة`);
  };

  const handleRemoveFromLibrary = async (novelId: string) => {
    const target = novels.find(
      (n) => n.id === novelId || n.sourceNovelId === novelId
    );
    const sourceId = target?.sourceNovelId || novelId;
    setNovels((prev) =>
      prev.filter((n) => n.id !== novelId && n.sourceNovelId !== novelId)
    );
    if (auth.currentUser && sourceId) {
      try {
        const safeSourceId = sourceId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        if (safeSourceId) {
          await deleteDoc(
            doc(db, 'users', auth.currentUser.uid, 'saved_novels', safeSourceId)
          );
        }
      } catch {
        // Ignore
      }
    }
    showToast('تمت إزالة الرواية من مكتبتك الخاصة');
  };

  const handleAddNovelComment = async (novelId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const commentId = `nc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newComment: NovelComment = {
      id: commentId,
      novelId,
      authorId: authUser?.uid ?? `offline_${activeSlotId}`,
      authorName: settings.userName || 'قارئ',
      authorPhoto: settings.photoUrl,
      text: clean,
      createdAtMs: Date.now(),
    };

    setNovelCommentsMap((prev) => {
      const existing = prev[novelId] ?? [];
      const next = { ...prev, [novelId]: [...existing, newComment] };
      saveOfflineSlotCache(activeSlotId, { novelCommentsMap: next });
      return next;
    });

    if (auth.currentUser) {
      try {
        const payload: Record<string, unknown> = {
          novelId,
          authorId: auth.currentUser.uid,
          authorName: settings.userName.trim().slice(0, 80) || 'قارئ عاصم',
          text: clean.slice(0, 1000),
          createdAt: serverTimestamp(),
        };
        if (settings.photoUrl && settings.photoUrl.length <= 115000) {
          payload.authorPhoto = settings.photoUrl;
        }
        await setDoc(
          doc(db, 'published_novels', novelId, 'comments', commentId),
          payload
        );
        if (cloudPublishedNovels.some((n) => n.id === novelId)) {
          await updateDoc(doc(db, 'published_novels', novelId), {
            commentsCount: increment(1),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch {
        // Cached locally & queued
      }
    }

    if (settings.soundAlerts) {
      playNotificationSound(settings.communitySound, settings.alertVolume);
    }
    showToast('تمت إضافة تعليقك على الرواية');
  };

  const handleDownloadNovel = async (novel: Novel) => {
    if (novel.isPdf && novel.pdfBlobKey) {
      const pdfBlob = await loadLocalPdfBlob(novel.pdfBlobKey);
      if (pdfBlob) {
        const url = URL.createObjectURL(pdfBlob);
        const fileName = novel.pdfFileName || `${novel.title.replace(/\s+/g, '_')}.pdf`;
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        await recordDownloadedItem({
          title: novel.title,
          author: novel.author,
          libraryName: 'مكتبتي الخاصة',
          fileName,
          fileType: 'pdf',
          sizeBytes: pdfBlob.size,
          localBlobKey: novel.pdfBlobKey,
        });
        showToast(`تم تنزيل ملف PDF «${novel.title}»`);
        return;
      }
    }
    const text = [
      `${novel.title} — ${novel.author}`,
      novel.gradeLabel,
      `«${novel.tagline}»`,
      '',
      ...novel.chapters.flatMap((ch) => [
        `==============================`,
        ch.title,
        `==============================`,
        ...ch.content,
        '',
      ]),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const txtName = `${novel.title.replace(/\s+/g, '_')}.txt`;
    const a = document.createElement('a');
    a.href = url;
    a.download = txtName;
    a.click();
    URL.revokeObjectURL(url);
    await recordDownloadedItem({
      title: novel.title,
      author: novel.author,
      libraryName: 'مكتبتي الخاصة',
      fileName: txtName,
      fileType: 'txt',
      sizeBytes: blob.size,
    });
    showToast(`تم تنزيل رواية «${novel.title}»`);
  };

  const handleImportBookFile = async (file: File) => {
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      const pdfKey = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveLocalPdfBlob(pdfKey, file);
      const cleanTitle = file.name.replace(/\.pdf$/i, '') || 'كتاب PDF';
      const id = `pdf-novel-${Date.now()}`;
      const newNovel: Novel = {
        id,
        title: cleanTitle,
        author: settings.userName,
        gradeLabel: 'مكتبة عاصم • كتاب PDF من الهاتف',
        tagline: `ملف PDF (${Math.max(1, Math.round(file.size / 1024))} KB)`,
        coverTheme: 'cosmos',
        isCustom: true,
        isPdf: true,
        pdfBlobKey: pdfKey,
        pdfFileName: file.name,
        chapters: [
          {
            id: `${id}-ch-1`,
            number: 1,
            title: 'عرض ملف PDF',
            readMinutes: 5,
            content: [
              `تم استيراد ملف PDF «${file.name}» من تخزين جهازك وحفظه للقراءة المباشرة.`,
            ],
          },
        ],
      };

      const sizeKB = Math.max(1, Math.round(file.size / 1024));
      const mediaFile: MediaFileItem = {
        id: `file-${Date.now()}`,
        name: file.name,
        type: 'pdf',
        sizeLabel:
          sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`,
        uploadedAt: new Date().toLocaleDateString('en-GB'),
        previewText: 'ملف PDF مرفوع من تخزين الهاتف الداخلي',
        pdfBlobKey: pdfKey,
      };

      setNovels((prev) => [newNovel, ...prev]);
      setFiles((prev) => [mediaFile, ...prev]);
      setActiveNovelId(newNovel.id);
      setActiveChapterId(newNovel.chapters[0].id);
      showToast(`تم استيراد ملف PDF «${newNovel.title}» بنجاح`);
      return;
    }

    try {
      const { text: content } = await readSmartFileAsText(file, file.name);
      const cleanTitle = file.name.replace(/\.(txt|md|json|docx|odt|doc|csv|rtf)$/i, '');
      const paragraphs = content
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);
      const id = `custom-${Date.now()}`;
      const newNovel: Novel = {
        id,
        title: cleanTitle || 'رواية مستوردة',
        author: settings.userName,
        gradeLabel: 'مكتبة عاصم • مستورد من الملفات',
        tagline: paragraphs[0]?.slice(0, 64) || 'عمل أدبي مستورد',
        coverTheme: 'portal',
        isCustom: true,
        chapters: [
          {
            id: `${id}-ch-1`,
            number: 1,
            title: 'الفصل الأول',
            readMinutes: Math.max(2, Math.ceil(paragraphs.length / 3)),
            content: paragraphs.length ? paragraphs : [content || 'محتوى فارغ'],
          },
        ],
      };
      setNovels((prev) => [newNovel, ...prev]);
      setActiveNovelId(newNovel.id);
      setActiveChapterId(newNovel.chapters[0].id);
      showToast(`تم استيراد «${newNovel.title}» إلى المكتبة`);
    } catch {
      showToast('تعذر قراءة الملف المحدد');
    }
  };

  const handleImportPdfFilesFromModal = async (pickedFiles: File[]) => {
    for (const f of pickedFiles) {
      await handleImportBookFile(f);
    }
    setPdfPickerOpen(false);
    if (settings.interfaceLayout === 'cosmic') {
      openFlyingPanel('novels', libraryRef.current);
    }
  };

  const handleOpenExistingPdf = (pdfKey: string, fileName: string) => {
    const existing = novels.find((n) => n.pdfBlobKey === pdfKey);
    if (existing) {
      setActiveNovelId(existing.id);
      setActiveChapterId(existing.chapters[0]?.id ?? existing.id);
    } else {
      const id = `pdf-novel-${Date.now()}`;
      const created: Novel = {
        id,
        title: fileName.replace(/\.pdf$/i, '') || 'كتاب PDF',
        author: settings.userName,
        gradeLabel: 'مكتبة عاصم • كتاب PDF محفوظ',
        tagline: fileName,
        coverTheme: 'cosmos',
        isCustom: true,
        isPdf: true,
        pdfBlobKey: pdfKey,
        pdfFileName: fileName,
        chapters: [
          {
            id: `${id}-ch-1`,
            number: 1,
            title: 'عرض ملف PDF',
            readMinutes: 5,
            content: [`ملف PDF: ${fileName}`],
          },
        ],
      };
      setNovels((prev) => [created, ...prev]);
      setActiveNovelId(created.id);
      setActiveChapterId(created.chapters[0].id);
    }
    if (settings.interfaceLayout === 'cosmic') {
      openFlyingPanel('novels', libraryRef.current);
    } else {
      showToast(`تم تحديد ملف PDF «${fileName}» — افتح قسم الروايات لقراءته`);
    }
  };

  const handleCreateNovel = (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    chapterTitle: string;
    chapterBody: string;
    coverTheme: CoverTheme;
  }) => {
    const id = `novel-${Date.now()}`;
    const newNovel: Novel = {
      id,
      title: data.title,
      author: settings.userName,
      gradeLabel: data.gradeLabel,
      tagline: data.tagline,
      coverTheme: data.coverTheme,
      isCustom: true,
      chapters: [
        {
          id: `${id}-ch-1`,
          number: 1,
          title: data.chapterTitle,
          readMinutes: Math.max(2, Math.ceil(data.chapterBody.length / 600)),
          content: data.chapterBody
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean),
        },
      ],
    };
    setNovels((prev) => [newNovel, ...prev]);
    setActiveNovelId(newNovel.id);
    setActiveChapterId(newNovel.chapters[0].id);
    showToast(`تمت إضافة «${newNovel.title}» بنجاح`);
  };

  const handleAddPost = async (
    content: string,
    category = 'عام',
    mediaFile?: File | null,
    privacy: PostPrivacy = 'public',
    pollOptionLabels?: string[],
    extras?: PostCreateExtras
  ) => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB');
    const timeStr = now.toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    let preparedMedia:
      | Awaited<ReturnType<typeof prepareMediaForPost>>
      | undefined;
    if (mediaFile) {
      try {
        preparedMedia = await prepareMediaForPost(mediaFile, postId);
      } catch {
        showToast('تعذر معالجة الملف المرفق، تم نشر النص فقط');
      }
    }

    const safeAuthorName = settings.userName.trim().slice(0, 80) || 'عضو عاصم';
    const safeContent =
      content.trim().slice(0, 1950) ||
      (preparedMedia ? `مشاركة: ${preparedMedia.mediaName || 'ملف وسائط'}` : 'منشور جديد');
    const safeCategory = category.trim().slice(0, 50) || 'عام';
    const parsedHashtags = extractHashtags(safeContent);
    const parsedMentions = extractMentions(safeContent);
    const builtPollOptions: PostPollOption[] | undefined =
      pollOptionLabels && pollOptionLabels.length >= 2
        ? pollOptionLabels.slice(0, 6).map((label, idx) => ({
            id: `opt_${idx + 1}`,
            label: label.trim().slice(0, 100),
            votes: 0,
          }))
        : undefined;
    const syncPayload: Record<string, unknown> = {
      authorId: auth.currentUser?.uid || authUser?.uid || `offline_${activeSlotId}`,
      authorName: safeAuthorName,
      verified: true,
      content: safeContent,
      category: safeCategory,
      privacy,
      likesCount: 0,
      sharesCount: 0,
      hashtags: parsedHashtags,
      mentions: parsedMentions,
      updatedAt: serverTimestamp(),
    };
    if (builtPollOptions) {
      syncPayload.pollOptions = builtPollOptions;
      syncPayload.pollTotalVotes = 0;
      syncPayload.pollVoters = {};
    }
    if (extras?.postBgTheme) syncPayload.postBgTheme = extras.postBgTheme.slice(0, 40);
    if (extras?.feelingMood) syncPayload.feelingMood = extras.feelingMood.slice(0, 60);
    if (extras?.quotedPost) {
      syncPayload.quotedPost = {
        postId: extras.quotedPost.postId.slice(0, 120),
        author: extras.quotedPost.author.slice(0, 80),
        content: extras.quotedPost.content.slice(0, 400),
        category: extras.quotedPost.category.slice(0, 60),
      };
    }
    if (extras?.linkedNovelId && extras?.linkedNovelTitle) {
      syncPayload.linkedNovelId = extras.linkedNovelId.slice(0, 120);
      syncPayload.linkedNovelTitle = extras.linkedNovelTitle.slice(0, 140);
    }
    if (extras?.audioNoteUrl && extras.audioNoteUrl.length <= 420000) {
      syncPayload.audioNoteUrl = extras.audioNoteUrl;
      if (typeof extras.audioDurationSec === 'number') {
        syncPayload.audioDurationSec = Math.max(1, Math.min(180, Math.round(extras.audioDurationSec)));
      }
    }
    if (extras?.hasSpoiler) {
      syncPayload.hasSpoiler = true;
    }
    if (Array.isArray(extras?.threadParts) && extras.threadParts.length > 0) {
      syncPayload.threadParts = extras.threadParts
        .map((p) => p.trim().slice(0, 600))
        .filter(Boolean)
        .slice(0, 6);
    }
    if (settings.photoUrl && settings.photoUrl.length <= 115000) {
      syncPayload.authorPhoto = settings.photoUrl;
    }
    let uploadedVideoMeta:
      | {
          mediaChunkCount: number;
          mediaMimeType: string;
          mediaSizeBytes: number;
          mediaPosterUrl?: string;
          inlineMediaUrl?: string;
        }
      | undefined;

    if (
      preparedMedia?.mediaType === 'video' &&
      mediaFile &&
      auth.currentUser &&
      navigator.onLine
    ) {
      if (mediaFile.size > MAX_CLOUD_VIDEO_BYTES) {
        showToast('حجم الفيديو يتجاوز 40 ميجابايت — لم يُنشر للعامة حتى لا يظهر فارغاً. يرجى تقصيره أو ضغطه أولاً');
        return;
      }
      try {
        let lastMilestone = 0;
        showToast('جاري رفع الفيديو للسحابة ليشتغل بسلاسة عند جميع المستخدمين…');
        const chunkPath =
          privacy === 'only_me'
            ? ['users', auth.currentUser.uid, 'private_posts', postId, 'media_chunks']
            : ['posts', postId, 'media_chunks'];
        uploadedVideoMeta = await uploadVideoToCloudChunks({
          cacheKey: postId,
          collectionSegments: chunkPath,
          authorId: auth.currentUser.uid,
          file: mediaFile,
          fileName: preparedMedia.mediaName,
          posterUrl: preparedMedia.mediaPosterUrl,
          onProgress: (p) => {
            if (p >= lastMilestone + 25 && p < 100) {
              lastMilestone = Math.floor(p / 25) * 25;
              showToast(`جاري رفع الفيديو… ${lastMilestone}%`);
            }
          },
        });
      } catch {
        showToast('تعذر رفع الفيديو للسحابة — تم حفظه محلياً بأمان ولن يُنشر للعامة حتى تكتمل المزامنة');
        return;
      }
    }

    if (preparedMedia) {
      syncPayload.mediaType = preparedMedia.mediaType;
      syncPayload.mediaName = preparedMedia.mediaName;
      const effectiveUrl = uploadedVideoMeta?.inlineMediaUrl ?? preparedMedia.mediaUrl;
      if (effectiveUrl && effectiveUrl.length <= 640000) {
        syncPayload.mediaUrl = effectiveUrl;
      }
      const effectivePoster = uploadedVideoMeta?.mediaPosterUrl ?? preparedMedia.mediaPosterUrl;
      if (effectivePoster && effectivePoster.length <= 135000) {
        syncPayload.mediaPosterUrl = effectivePoster;
      }
      if (uploadedVideoMeta) {
        syncPayload.mediaChunkCount = uploadedVideoMeta.mediaChunkCount;
        syncPayload.mediaMimeType = uploadedVideoMeta.mediaMimeType;
        syncPayload.mediaSizeBytes = uploadedVideoMeta.mediaSizeBytes;
      }
      if (preparedMedia.hasLocalBlob) {
        syncPayload.hasLocalBlob = true;
      }
    }

    if (auth.currentUser && navigator.onLine) {
      try {
        const targetRef =
          privacy === 'only_me'
            ? doc(db, 'users', auth.currentUser.uid, 'private_posts', postId)
            : doc(db, 'posts', postId);
        await setDoc(targetRef, {
          ...syncPayload,
          createdAt: serverTimestamp(),
        });
        if (privacy !== 'only_me' && auth.currentUser && parsedMentions.length > 0) {
          void notifyMentionedUsers({
            text: safeContent,
            senderId: auth.currentUser.uid,
            senderName: safeAuthorName,
            senderPhoto: settings.photoUrl,
            registeredUsers,
            postId,
            contextLabel: 'منشور جديد',
          });
        }
        showToast(
          privacy === 'only_me'
            ? 'تم نشر المنشور في مساحتك الخاصة (أنا فقط)'
            : builtPollOptions
            ? 'تم نشر استطلاع الرأي المباشر لجميع الأعضاء!'
            : preparedMedia
            ? preparedMedia.mediaType === 'pdf'
              ? 'تم نشر المنشور وكتاب PDF بنجاح'
              : preparedMedia.mediaType === 'video'
              ? 'تم نشر المنشور والفيديو بنجاح'
              : 'تم نشر المنشور والصورة بنجاح'
            : 'تم نشر منشورك في المجتمع'
        );
        return;
      } catch {
        // Fallback to durable offline persistence & queue below
      }
    }

    const newPost: SocialPost = {
      id: postId,
      authorId: authUser?.uid || `offline_${activeSlotId}`,
      author: safeAuthorName,
      verified: true,
      timestamp: `${dateStr} .. ${timeStr}`,
      createdAtMs: Date.now(),
      content: safeContent,
      category: safeCategory,
      privacy,
      sharesCount: 0,
      postBgTheme: extras?.postBgTheme,
      feelingMood: extras?.feelingMood,
      quotedPost: extras?.quotedPost,
      linkedNovelId: extras?.linkedNovelId,
      linkedNovelTitle: extras?.linkedNovelTitle,
      audioNoteUrl: extras?.audioNoteUrl,
      audioDurationSec: extras?.audioDurationSec,
      hasSpoiler: extras?.hasSpoiler,
      threadParts: extras?.threadParts,
      mediaType: preparedMedia?.mediaType,
      mediaUrl: preparedMedia?.mediaUrl ?? preparedMedia?.localPreviewUrl,
      mediaPosterUrl: uploadedVideoMeta?.mediaPosterUrl ?? preparedMedia?.mediaPosterUrl,
      mediaName: preparedMedia?.mediaName,
      mediaMimeType: uploadedVideoMeta?.mediaMimeType,
      mediaChunkCount: uploadedVideoMeta?.mediaChunkCount,
      mediaSizeBytes: uploadedVideoMeta?.mediaSizeBytes,
      hasLocalBlob: preparedMedia?.hasLocalBlob,
      views: 1,
      likes: 0,
      likedByMe: false,
      comments: [],
    };
    setPosts((prev) => [newPost, ...prev]);

    // Queue for automatic Firestore sync once internet returns (no plain FieldValue sentinel stored in JSON)
    const queueDocData: Record<string, unknown> = { ...syncPayload };
    delete queueDocData.updatedAt;
    enqueueOfflineAction({
      kind: 'post',
      id: postId,
      authorId: String(queueDocData.authorId),
      privacy,
      docData: queueDocData,
      createdAtMs: Date.now(),
    });
    showToast('تم حفظ منشورك بأمان بدون نت وسيتم نشره تلقائياً عند توفر الاتصال');
  };

  const handleReactPost = async (postId: string, chosenReaction: PostReactionType) => {
    const target = displayedPosts.find((p) => p.id === postId);
    const prevReaction: PostReactionType | null = target?.myReaction
      ? target.myReaction
      : target?.likedByMe
      ? 'like'
      : null;
    const nextReaction: PostReactionType | null =
      prevReaction === chosenReaction ? null : chosenReaction;
    const nextLiked = nextReaction !== null;
    const delta =
      !prevReaction && nextReaction ? 1 : prevReaction && !nextReaction ? -1 : 0;

    setPostLikesByMe((prev) => {
      const next = { ...prev, [postId]: nextLiked };
      saveOfflineSlotCache(activeSlotId, { postLikesByMe: next });
      return next;
    });
    setPostReactionsByMe((prev) => ({ ...prev, [postId]: nextReaction }));

    const patchSummary = (
      base?: Partial<Record<PostReactionType, number>>
    ): Partial<Record<PostReactionType, number>> => {
      const copy: Partial<Record<PostReactionType, number>> = { ...(base ?? {}) };
      if (prevReaction) {
        const val = Math.max(0, Number(copy[prevReaction] ?? 0) - 1);
        if (val > 0) copy[prevReaction] = val;
        else delete copy[prevReaction];
      }
      if (nextReaction) {
        copy[nextReaction] = Number(copy[nextReaction] ?? 0) + 1;
      }
      return copy;
    };

    const applyPostPatch = (p: SocialPost): SocialPost =>
      p.id === postId
        ? {
            ...p,
            likedByMe: nextLiked,
            myReaction: nextReaction,
            likes: Math.max(0, p.likes + delta),
            reactionsSummary: patchSummary(p.reactionsSummary),
          }
        : p;

    setCloudPosts((prev) => prev.map(applyPostPatch));
    setCloudPrivatePosts((prev) => prev.map(applyPostPatch));
    setPosts((prev) => prev.map(applyPostPatch));

    const fbUser = auth.currentUser;
    const isCloudPost = cloudPosts.some((p) => p.id === postId);
    const isPrivateCloudPost = cloudPrivatePosts.some((p) => p.id === postId);
    if (fbUser && isPrivateCloudPost) {
      try {
        await updateDoc(doc(db, 'users', fbUser.uid, 'private_posts', postId), {
          likesCount: increment(delta),
        });
      } catch {
        // Offline persisted
      }
    } else if (fbUser && isCloudPost) {
      try {
        await togglePostReactionCloud({
          postId,
          userId: fbUser.uid,
          userName: settings.userName || 'عضو عاصم',
          userPhoto: settings.photoUrl,
          prevReaction,
          nextReaction,
          postAuthorId: target?.authorId,
          postContentPreview: target?.content,
          currentSummary: target?.reactionsSummary,
        });
      } catch {
        setPostLikesByMe((prev) => {
          const next = { ...prev, [postId]: prevReaction !== null };
          saveOfflineSlotCache(activeSlotId, { postLikesByMe: next });
          return next;
        });
        setPostReactionsByMe((prev) => ({ ...prev, [postId]: prevReaction }));
        setCloudPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  likedByMe: prevReaction !== null,
                  myReaction: prevReaction,
                  likes: Math.max(0, p.likes - delta),
                  reactionsSummary: target?.reactionsSummary,
                }
              : p
          )
        );
        showToast('تعذر حفظ التفاعل الآن — تأكد من الاتصال بالإنترنت');
      }
    }
  };

  const handleToggleLike = async (postId: string) => {
    const target = displayedPosts.find((p) => p.id === postId);
    const current: PostReactionType = target?.myReaction ?? 'like';
    await handleReactPost(postId, current);
  };

  const handleCommentsSynced = useCallback(
    (postId: string, syncedComments: PostComment[]) => {
      setPostCommentsMap((prev) => {
        const next = { ...prev, [postId]: syncedComments };
        saveOfflineSlotCache(activeSlotId, { postCommentsMap: next });
        return next;
      });
    },
    [activeSlotId]
  );

  const handleAddComment = async (postId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const target = displayedPosts.find((p) => p.id === postId);
    const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newComment: PostComment = {
      id: commentId,
      authorId: auth.currentUser?.uid,
      author: settings.userName || 'عضو',
      authorPhoto: settings.photoUrl,
      verified: true,
      timeLabel: 'الآن',
      text: clean,
      likesCount: 0,
      likedByIds: [],
      createdAtMs: Date.now(),
    };

    setPostCommentsMap((prev) => {
      const existing = prev[postId] ?? target?.comments ?? [];
      const next = { ...prev, [postId]: [...existing, newComment] };
      saveOfflineSlotCache(activeSlotId, { postCommentsMap: next });
      return next;
    });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [...p.comments, newComment],
              commentsCount: Math.max(p.commentsCount ?? 0, p.comments.length) + 1,
              lastCommentAuthor: newComment.author,
              lastCommentText: clean.slice(0, 220),
            }
          : p
      )
    );

    const fbUser = auth.currentUser;
    const isCloudPost = cloudPosts.some((p) => p.id === postId);
    if (fbUser && isCloudPost) {
      try {
        await addCloudComment({
          postId,
          commentId,
          authorId: fbUser.uid,
          authorName: settings.userName.trim().slice(0, 80) || 'عضو عاصم',
          authorPhoto: settings.photoUrl,
          text: clean.slice(0, 1000),
          postAuthorId: target?.authorId,
          postContentPreview: target?.content,
        });
      } catch {
        showToast('تعذر إرسال التعليق للسحابة — تحقق من اتصال الإنترنت');
      }
    }

    if (settings.soundAlerts) {
      playNotificationSound(settings.communitySound, settings.alertVolume);
    }
  };

  const handleToggleFavoritePost = async (post: SocialPost) => {
    const isFav = favoritePostIds.includes(post.id);
    const nextIds = isFav
      ? favoritePostIds.filter((id) => id !== post.id)
      : [post.id, ...favoritePostIds];

    setFavoritePostIds(nextIds);
    setFavoritePostSnapshots((prev) => {
      const nextSnaps = { ...prev };
      if (isFav) {
        delete nextSnaps[post.id];
      } else {
        nextSnaps[post.id] = post;
      }
      saveOfflineSlotCache(activeSlotId, {
        favoritePostIds: nextIds,
        favoritePostSnapshots: nextSnaps,
      });
      return nextSnaps;
    });

    const fbUser = auth.currentUser;
    if (fbUser) {
      const ref = doc(db, 'users', fbUser.uid, 'favorite_posts', post.id);
      try {
        if (isFav) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, {
            postId: post.id,
            authorId: post.authorId ?? '',
            authorName: post.author.slice(0, 80),
            timestampLabel: post.timestamp.slice(0, 60),
            contentPreview: post.content.slice(0, 400),
            category: post.category.slice(0, 50),
            mediaType: post.mediaType ?? '',
            likesCount: post.likes,
            savedAt: serverTimestamp(),
          });
        }
      } catch {
        // Offline persisted
      }
    }
    showToast(isFav ? 'تمت إزالة المنشور من المفضلة' : 'تم حفظ المنشور في المفضلة');
  };

  const handleToggleFavoriteNovel = async (novel: Novel) => {
    const targetId = novel.sourceNovelId || novel.id;
    const isFav =
      favoriteNovelIds.includes(targetId) || favoriteNovelIds.includes(novel.id);
    const nextIds = isFav
      ? favoriteNovelIds.filter((id) => id !== targetId && id !== novel.id)
      : [targetId, ...favoriteNovelIds];

    setFavoriteNovelIds(nextIds);
    saveOfflineSlotCache(activeSlotId, { favoriteNovelIds: nextIds });

    const fbUser = auth.currentUser;
    if (fbUser) {
      const safeFavId =
        targetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `fav_${Date.now()}`;
      const ref = doc(db, 'users', fbUser.uid, 'favorite_novels', safeFavId);
      try {
        if (isFav) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, {
            novelId: targetId,
            title: novel.title.slice(0, 120),
            authorName: novel.author.slice(0, 80),
            savedAt: serverTimestamp(),
          });
        }
      } catch {
        // Offline persisted
      }
    }
    showToast(
      isFav
        ? `تمت إزالة «${novel.title}» من المفضلة`
        : `تم حفظ «${novel.title}» في المفضلة`
    );
  };

  const handleToggleNotificationRead = (notifId: string) => {
    const target = notifications.find((n) => n.id === notifId);
    const nextRead = !(target?.read ?? false);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: nextRead } : n))
    );
    if (auth.currentUser && notifId.startsWith('n_')) {
      void markCloudNotificationRead(auth.currentUser.uid, notifId, nextRead);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    const unreadCloudIds = notifications
      .filter((n) => !n.read && n.id.startsWith('n_'))
      .map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (auth.currentUser && unreadCloudIds.length > 0) {
      void markAllCloudNotificationsRead(auth.currentUser.uid, unreadCloudIds);
    }
  };

  const handleAttachCreativeToPost = (file: File, caption: string) => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    setPendingPostAttachment({
      id: `cr_post_${Date.now()}`,
      file,
      kind: isPdf ? 'pdf' : file.type.startsWith('video/') ? 'video' : 'image',
      caption,
    });
    if (settings.interfaceLayout === 'cosmic') {
      setExpandedPanel('social');
    }
    showToast(
      isPdf
        ? 'تم إرفاق ملف PDF بالمنشور — اكتب تعليقك تحته واضغط نشر'
        : 'تم إرفاق الإبداع بمحرر المنشورات'
    );
  };

  const handleAttachCreativeToChat = (
    file: File,
    caption: string,
    peerId?: string
  ) => {
    if (peerId) {
      setSelectedChatPeerId(peerId);
    }
    setPendingChatAttachment({
      id: `cr_chat_${Date.now()}`,
      file,
      kind: file.type.startsWith('video/') ? 'video' : 'image',
      caption,
      targetPeerId: peerId,
    });
    if (settings.interfaceLayout === 'cosmic') {
      setExpandedPanel('chat');
    }
    showToast('تم تجهيز الإبداع للإرسال في المراسلة الخاصة');
  };

  const handleEditPost = async (
    postId: string,
    updates: { content: string; category: string; privacy: PostPrivacy }
  ) => {
    const target = displayedPosts.find((p) => p.id === postId);
    if (!target) return;
    if (!isPostOwner(target)) {
      showToast('لا يمكنك تعديل منشور مستخدم آخر');
      return;
    }

    const editedAt = Date.now();
    const cleanContent =
      updates.content.trim().slice(0, 1950) || target.content.trim().slice(0, 1950) || 'منشور';
    const cleanCategory = updates.category.trim().slice(0, 50) || 'عام';
    const nextPrivacy = updates.privacy;
    const wasPrivate =
      cloudPrivatePosts.some((p) => p.id === postId) ||
      target.privacy === 'only_me';

    const applyPatch = (p: SocialPost): SocialPost => ({
      ...p,
      content: cleanContent,
      category: cleanCategory,
      privacy: nextPrivacy,
      editedAt,
    });

    setPosts((prev) => prev.map((p) => (p.id === postId ? applyPatch(p) : p)));

    if (nextPrivacy === 'only_me' && !wasPrivate) {
      setCloudPosts((prev) => prev.filter((p) => p.id !== postId));
      setCloudPrivatePosts((prev) => [
        applyPatch(target),
        ...prev.filter((p) => p.id !== postId),
      ]);
    } else if (nextPrivacy !== 'only_me' && wasPrivate) {
      setCloudPrivatePosts((prev) => prev.filter((p) => p.id !== postId));
      setCloudPosts((prev) => [
        applyPatch(target),
        ...prev.filter((p) => p.id !== postId),
      ]);
    } else if (wasPrivate) {
      setCloudPrivatePosts((prev) =>
        prev.map((p) => (p.id === postId ? applyPatch(p) : p))
      );
    } else {
      setCloudPosts((prev) =>
        prev.map((p) => (p.id === postId ? applyPatch(p) : p))
      );
    }

    const fbUser = auth.currentUser;
    const isCloud =
      cloudPosts.some((p) => p.id === postId) ||
      cloudPrivatePosts.some((p) => p.id === postId);

    if (fbUser && isCloud) {
      try {
        const publicRef = doc(db, 'posts', postId);
        const privateRef = doc(
          db,
          'users',
          fbUser.uid,
          'private_posts',
          postId
        );

        if (nextPrivacy === 'only_me' && !wasPrivate) {
          const snap = await getDoc(publicRef);
          const base = snap.exists() ? snap.data() : {};
          await setDoc(privateRef, {
            ...base,
            authorId: fbUser.uid,
            authorName: String(base.authorName || target.author).slice(0, 80),
            verified: Boolean(base.verified ?? target.verified),
            content: cleanContent,
            category: cleanCategory,
            privacy: 'only_me',
            likesCount: Number(base.likesCount ?? target.likes ?? 0),
            sharesCount: Number(base.sharesCount ?? target.sharesCount ?? 0),
            editedAt,
            createdAt: base.createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await deleteDoc(publicRef);
        } else if (nextPrivacy !== 'only_me' && wasPrivate) {
          const snap = await getDoc(privateRef);
          const base = snap.exists() ? snap.data() : {};
          await setDoc(publicRef, {
            ...base,
            authorId: fbUser.uid,
            authorName: String(base.authorName || target.author).slice(0, 80),
            verified: Boolean(base.verified ?? target.verified),
            content: cleanContent,
            category: cleanCategory,
            privacy: nextPrivacy,
            likesCount: Number(base.likesCount ?? target.likes ?? 0),
            sharesCount: Number(base.sharesCount ?? target.sharesCount ?? 0),
            editedAt,
            createdAt: base.createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await deleteDoc(privateRef);
        } else {
          const targetDocRef = nextPrivacy === 'only_me' ? privateRef : publicRef;
          await updateDoc(targetDocRef, {
            content: cleanContent,
            category: cleanCategory,
            privacy: nextPrivacy,
            editedAt,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        showToast('تعذر مزامنة التعديل الآن — محفوظ محلياً');
        return;
      }
    }

    showToast('تم حفظ تعديلات المنشور بنجاح');
  };

  const handleSharePost = async (post: SocialPost) => {
    const shareText = `${post.author} — عالم عاصم:\n${post.content}`;
    let sharedNatively = false;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `منشور ${post.author} في عالم عاصم`,
          text: shareText,
        });
        sharedNatively = true;
      } catch {
        // Fallback to clipboard copy
      }
    }
    if (!sharedNatively && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareText);
      } catch {
        // Ignore clipboard denial
      }
    }

    const incShare = (p: SocialPost): SocialPost =>
      p.id === post.id
        ? { ...p, sharesCount: (p.sharesCount ?? 0) + 1 }
        : p;
    setPosts((prev) => prev.map(incShare));
    setCloudPosts((prev) => prev.map(incShare));
    setCloudPrivatePosts((prev) => prev.map(incShare));

    const fbUser = auth.currentUser;
    if (fbUser && cloudPosts.some((p) => p.id === post.id)) {
      try {
        await updateDoc(doc(db, 'posts', post.id), {
          sharesCount: increment(1),
        });
      } catch {
        // Ignore offline/rule errors
      }
    }
    showToast(
      sharedNatively
        ? 'تمت مشاركة المنشور بنجاح'
        : 'تم نسخ محتوى المنشور ومشاركته'
    );
  };

  const handleDeletePost = async (postId: string) => {
    const target = displayedPosts.find((p) => p.id === postId);
    if (target && !isPostOwner(target)) {
      showToast('يمكن لصاحب المنشور فقط حذفه');
      return;
    }
    const fbUser = auth.currentUser;
    if (fbUser) {
      if (cloudPrivatePosts.some((p) => p.id === postId) || target?.privacy === 'only_me') {
        try {
          await deleteDoc(
            doc(db, 'users', fbUser.uid, 'private_posts', postId)
          );
        } catch {
          // Ignore
        }
      }
      if (cloudPosts.some((p) => p.id === postId)) {
        try {
          await deleteDoc(doc(db, 'posts', postId));
        } catch {
          // Ignore
        }
      }
    }
    void deleteLocalMediaBlob(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setCloudPosts((prev) => prev.filter((p) => p.id !== postId));
    setCloudPrivatePosts((prev) => prev.filter((p) => p.id !== postId));
    showToast('تم حذف المنشور');
  };

  const handleToggleBookmark = (chapterId: string) => {
    setBookmarks((prev) =>
      prev.includes(chapterId)
        ? prev.filter((id) => id !== chapterId)
        : [...prev, chapterId]
    );
  };

  const handleUploadMediaFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'pdf' || file.type === 'application/pdf') {
      void handleImportBookFile(file);
      return;
    }
    const type: MediaFileItem['type'] = ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)
      ? 'audio'
      : ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)
      ? 'image'
      : ['mp4', 'webm', 'mov', 'm4v', 'mkv'].includes(ext)
      ? 'video'
      : ['txt', 'md', 'json', 'csv'].includes(ext)
      ? 'book'
      : 'doc';

    const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const blobKey = `vault_${id}`;
    await saveLocalVaultFile(blobKey, file);

    let previewText =
      type === 'video'
        ? 'مقطع فيديو مرفوع في خزنة المنصة (قابل للفتح والمشاهدة)'
        : type === 'audio'
        ? 'ملف صوتي محفوظ في خزنة المنصة (قابل للتشغيل)'
        : type === 'image'
        ? 'صورة محفوظة في خزنة المنصة (قابلة للعرض)'
        : 'ملف محفوظ في خزنة المنصة (قابل للفتح والقراءة)';

    if ((type === 'book' || type === 'doc') && file.size <= 250000) {
      try {
        const snippet = await file.text();
        if (snippet) previewText = snippet.slice(0, 600);
      } catch {
        // Non-text binary doc
      }
    }

    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const item: MediaFileItem = {
      id,
      name: file.name,
      type,
      sizeLabel:
        sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`,
      uploadedAt: new Date().toLocaleDateString('en-GB'),
      previewText,
      blobKey,
      mimeType: file.type || undefined,
    };
    setFiles((prev) => [item, ...prev]);

    if (auth.currentUser) {
      void setDoc(doc(db, 'users', auth.currentUser.uid, 'files', id), {
        uid: auth.currentUser.uid,
        name: item.name.slice(0, 140),
        type: item.type,
        sizeLabel: item.sizeLabel,
        uploadedAt: item.uploadedAt,
        previewText: (item.previewText || '').slice(0, 400),
        blobKey,
        mimeType: item.mimeType || '',
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

    showToast(`تم رفع «${file.name}» وحفظه للفتح في أي وقت`);
  };

  const handleDeleteFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    if (target?.blobKey) void deleteLocalVaultFile(target.blobKey);
    if (target?.pdfBlobKey) void deleteLocalPdfBlob(target.pdfBlobKey);
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (openedFile?.id === id) setOpenedFile(null);
    if (auth.currentUser) {
      void deleteDoc(
        doc(db, 'users', auth.currentUser.uid, 'files', id)
      ).catch(() => {});
    }
    showToast('تم حذف الملف');
  };

  // Search Results Calculation (Published Novels, Library Novels, Chapters, Posts & Registered Users)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: {
      id: string;
      kind: 'رواية' | 'فصل' | 'منشور' | 'مستخدم';
      title: string;
      subtitle: string;
      onOpen: () => void;
    }[] = [];

    if (searchScope === 'all' || searchScope === 'users') {
      registeredUsers
        .filter((u) => u.uid !== authUser?.uid)
        .forEach((u) => {
          if (
            u.displayName.toLowerCase().includes(q) ||
            (u.role ?? '').toLowerCase().includes(q)
          ) {
            results.push({
              id: `sr-u-${u.uid}`,
              kind: 'مستخدم',
              title: u.displayName,
              subtitle: u.isOnline ? 'متصل الآن — فتح الدردشة' : u.role || 'عضو مسجل',
              onOpen: () => {
                setSelectedChatPeerId(u.uid);
                setSearchQuery('');
                openFlyingPanel('chat');
              },
            });
          }
        });
    }

    if (searchScope === 'all' || searchScope === 'novels') {
      allReadableNovels.forEach((n) => {
        if (
          n.title.toLowerCase().includes(q) ||
          n.tagline.toLowerCase().includes(q) ||
          n.author.toLowerCase().includes(q)
        ) {
          results.push({
            id: `sr-n-${n.id}`,
            kind: 'رواية',
            title: n.title,
            subtitle: `${n.author} • ${n.gradeLabel}`,
            onOpen: () => {
              handleSelectNovel(n.id);
              setSearchQuery('');
              openFlyingPanel('novels');
            },
          });
        }
      });
    }

    if (searchScope === 'all' || searchScope === 'chapters') {
      allReadableNovels.forEach((n) => {
        n.chapters.forEach((ch) => {
          if (
            ch.title.toLowerCase().includes(q) ||
            ch.content.some((c) => c.toLowerCase().includes(q))
          ) {
            results.push({
              id: `sr-c-${ch.id}`,
              kind: 'فصل',
              title: ch.title,
              subtitle: n.title,
              onOpen: () => {
                setActiveNovelId(n.id);
                setActiveChapterId(ch.id);
                setSearchQuery('');
                openFlyingPanel('novels');
              },
            });
          }
        });
      });
    }

    if (searchScope === 'all' || searchScope === 'posts') {
      displayedPosts.forEach((p) => {
        if (
          p.content.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q)
        ) {
          results.push({
            id: `sr-p-${p.id}`,
            kind: 'منشور',
            title: `بقلم: ${p.author}`,
            subtitle: p.content.slice(0, 56) + '...',
            onOpen: () => {
              setSearchQuery('');
              openFlyingPanel('social');
            },
          });
        }
      });
    }

    return results.slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    searchQuery,
    searchScope,
    allReadableNovels,
    displayedPosts,
    registeredUsers,
    authUser?.uid,
  ]);

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const unreadMsgs = messages.filter((m) => m.unread).length;
  const unreadDirectCount = useMemo(() => {
    if (!authUser) return 0;
    return chatThreads.reduce(
      (sum, t) =>
        sum + (t.userA === authUser.uid ? t.unreadForA : t.unreadForB),
      0
    );
  }, [chatThreads, authUser]);

  const panelMeta: Record<
    PanelId,
    { title: string; accent: 'cyan' | 'purple' | 'gold'; icon: React.ReactNode }
  > = {
    sidebar: {
      title: 'القائمة الرئيسية',
      accent: 'cyan',
      icon: <LayoutGrid className="w-5 h-5 text-cyan-300" />,
    },
    novels: {
      title: 'الروايات وفصولها — القارئ التفاعلي',
      accent: 'gold',
      icon: <BookOpen className="w-5 h-5 text-amber-300" />,
    },
    social: {
      title: 'تواصل اجتماعي والمنشورات',
      accent: 'purple',
      icon: <Users className="w-5 h-5 text-purple-300" />,
    },
    library: {
      title: 'مكتبة الروايات — مكتبة عاصم زاهر',
      accent: 'cyan',
      icon: <Library className="w-5 h-5 text-amber-300" />,
    },
    photos: {
      title: 'قائمة الصور المحلقة — معرض المجتمع',
      accent: 'cyan',
      icon: <ImageIcon className="w-5 h-5 text-cyan-300" />,
    },
    videos: {
      title: 'قائمة الفيديو المحلقة — مسرح العرض',
      accent: 'purple',
      icon: <Film className="w-5 h-5 text-fuchsia-300" />,
    },
    vidmate: {
      title: 'متصفح عاصم 𝓐 — محرك البحث الشامل وتصفح الويب والروايات',
      accent: 'cyan',
      icon: <AssemEmblemA3D size="xs" />,
    },
    creative: {
      title: 'ذكاء عاصم ومركز الأدوات الشاملة و3D وSQL',
      accent: 'purple',
      icon: <Wand2 className="w-5 h-5 text-fuchsia-300" />,
    },
    scene3d: {
      title: 'استوديو مشاهد 3D التفاعلي (Three.js)',
      accent: 'cyan',
      icon: <Box className="w-5 h-5 text-cyan-300" />,
    },
    oasis: {
      title: 'واحة الاقتباسات والتركيز والأجواء',
      accent: 'gold',
      icon: <Headphones className="w-5 h-5 text-amber-300" />,
    },
    chat: {
      title: 'الدردشة الخاصة والمستخدمون المسجلون',
      accent: 'cyan',
      icon: <MessageCircle className="w-5 h-5 text-cyan-300" />,
    },
    files: {
      title: 'ملفات ووسائط المنصة',
      accent: 'cyan',
      icon: <FolderDown className="w-5 h-5 text-cyan-300" />,
    },
    settings: {
      title: 'الإعدادات الكاملة للمنصة والحساب',
      accent: 'purple',
      icon: <Settings className="w-5 h-5 text-purple-300" />,
    },
    help: {
      title: 'المساعدة والدعم',
      accent: 'cyan',
      icon: <HelpCircle className="w-5 h-5 text-sky-300" />,
    },
    voice: {
      title: 'مكالمات صوتية مباشرة',
      accent: 'cyan',
      icon: <Phone className="w-5 h-5 text-cyan-300" />,
    },
    video: {
      title: 'مكالمات فيديو مباشرة',
      accent: 'cyan',
      icon: <Video className="w-5 h-5 text-sky-300" />,
    },
    support: {
      title: 'الدعم الفني المباشر',
      accent: 'cyan',
      icon: <Headphones className="w-5 h-5 text-cyan-300" />,
    },
    notifications: {
      title: 'مركز الإشعارات',
      accent: 'gold',
      icon: <Bell className="w-5 h-5 text-amber-300" />,
    },
    messages: {
      title: 'البريد الوارد',
      accent: 'cyan',
      icon: <Mail className="w-5 h-5 text-cyan-300" />,
    },
    mega_hub: {
      title: 'مركز الميزات الضخمة والإعدادات المفصلة',
      accent: 'gold',
      icon: <Sparkles className="w-5 h-5 text-amber-300" />,
    },
  };

  // Bottom 7 Hexagonal Dock Items Matching Reference Image Left-to-Right Order
  const dockItems: {
    id: PanelId;
    label: string;
    icon: React.FC<{ className?: string }>;
    hero?: boolean;
  }[] = [
    { id: 'support', label: 'الدعم الفني', icon: Headphones },
    { id: 'files', label: 'رفع الملفات', icon: CloudUpload },
    { id: 'social', label: 'المجتمع', icon: Users },
    { id: 'novels', label: 'الروايات', icon: BookOpen, hero: true },
    { id: 'chat', label: 'المنشورات والدردشة', icon: MessageSquare },
    { id: 'video', label: 'مكالمات فيديو', icon: Video },
    { id: 'voice', label: 'مكالمات صوتية', icon: Phone },
  ];

  const isCosmicMode = settings.interfaceLayout === 'cosmic';

  const sepiaVal = Math.max(0, Math.min(45, settings.warmSepiaPercent ?? 0));

  return (
    <div
      className="relative h-[100lvh] w-screen bg-[#030616] overflow-hidden"
      style={sepiaVal > 0 ? { filter: `sepia(${sepiaVal / 100})` } : undefined}
    >
      {/* 1. Real Three.js WebGL 3D Cosmic World (Paused & Hidden When WhatsApp/Facebook Layout Is Active) */}
      {isCosmicMode && (
        <CosmicBackground
          starsEnabled={settings.starsEnabled}
          glowIntensity={settings.glowIntensity}
          cosmicTheme={settings.cosmicTheme}
          towerDensity={settings.towerDensity}
          starSpeedMultiplier={settings.starSpeedMultiplier ?? 1}
          paused={expandedPanel !== null || !isCosmicMode}
        />
      )}

      {/* Year-2050 Holographic HUD Corner Reticles */}
      <div className="fixed inset-0 z-10 pointer-events-none">
        <div className="absolute top-2 left-2 w-6 h-6 border-t-2 border-l-2 border-cyan-400/50 rounded-tl-md" />
        <div className="absolute top-2 right-2 w-6 h-6 border-t-2 border-r-2 border-cyan-400/50 rounded-tr-md" />
        <div className="absolute bottom-2 left-2 w-6 h-6 border-b-2 border-l-2 border-purple-400/50 rounded-bl-md" />
        <div className="absolute bottom-2 right-2 w-6 h-6 border-b-2 border-r-2 border-purple-400/50 rounded-br-md" />
      </div>

      {/* Incoming Real WebRTC Call Alert Banner */}
      {incomingCall && (
        <div
          dir="rtl"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[75] w-[92%] max-w-md cosmic-panel cosmic-panel-cyan rounded-2xl p-4 flex items-center justify-between gap-3 shadow-[0_0_40px_rgba(34,211,238,0.65)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar
              size="md"
              withCrown
              photoUrl={incomingCall.callerPhoto}
            />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-sm text-white truncate">
                {incomingCall.callerName}
              </p>
              <p className="text-xs text-cyan-300 animate-pulse">
                {incomingCall.callType === 'video'
                  ? 'مكالمة فيديو واردة...'
                  : 'مكالمة صوتية واردة...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const targetPanel =
                  incomingCall.callType === 'video' ? 'video' : 'voice';
                const callRef = incomingCall;
                setIncomingCall(null);
                await rtc.acceptCall(callRef);
                setExpandedPanel(targetPanel);
              }}
              className="w-10 h-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-[0_0_16px_rgba(16,185,129,0.6)] cursor-pointer"
              title="قبول المكالمة"
            >
              {incomingCall.callType === 'video' ? (
                <Video className="w-4 h-4" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                const callRef = incomingCall;
                setIncomingCall(null);
                void rtc.declineCall(callRef);
              }}
              className="w-10 h-10 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-[0_0_16px_rgba(244,63,94,0.6)] cursor-pointer"
              title="رفض المكالمة"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Offline Status Pill */}
      {!isOnline && settings.isAuthenticated && isCosmicMode && (
        <div
          dir="rtl"
          className="fixed bottom-16 sm:bottom-3 right-3 z-[65] pointer-events-none px-3 py-1.5 rounded-full bg-amber-950/90 border border-amber-400/60 text-amber-200 text-[11px] font-bold flex items-center gap-1.5 shadow-[0_0_20px_rgba(245,158,11,0.35)]"
        >
          <WifiOff className="w-3.5 h-3.5 text-amber-300" />
          <span>وضع عدم الاتصال — رواياتك وملفاتك المحفوظة متاحة</span>
        </div>
      )}

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-slate-950/95 border-2 border-cyan-400/70 text-cyan-100 text-xs font-bold shadow-[0_0_24px_rgba(34,211,238,0.45)] whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* Universal File & Book Reader Modal */}
      <FileReaderModal
        file={openedFile}
        settings={settings}
        onUpdateReaderSettings={handleUpdateSettings}
        onClose={() => setOpenedFile(null)}
      />

      {/* Device Internal Storage PDF Picker Popup */}
      <PdfPickerModal
        isOpen={pdfPickerOpen}
        onClose={() => setPdfPickerOpen(false)}
        onSelectNewPdfFiles={handleImportPdfFilesFromModal}
        onOpenExistingPdf={handleOpenExistingPdf}
      />

      {/* On-Demand Keyboard Toggle Button Controller */}
      <KeyboardToggleController
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onToast={showToast}
      />

      {/* Account Switch Confirmation Dialog + Translucent Circular Spinner */}
      <AccountSwitchModal
        pendingAccount={pendingSwitchAccount}
        switchingAccount={switchingAccount}
        onConfirm={() => void confirmSwitchAccount()}
        onCancel={() => setPendingSwitchAccount(null)}
      />

      {/* 2. Smooth Transition Between Real 3D Auth Portal & Exact 3D Single-Screen Platform */}
      <AnimatePresence mode="wait">
        {!settings.isAuthenticated ? (
          <motion.div
            key={`auth-gate-${activeSlotId}-${accountEpoch}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-20 h-[100lvh] w-screen overflow-y-auto cosmic-scroll"
          >
            <LoginScreen
              initialName={settings.userName}
              savedAccounts={savedAccounts}
              isAddingAccount={Boolean(addingAccountFromSlot)}
              onSwitchSavedAccount={requestSwitchAccount}
              onCancelAddAccount={handleCancelAddAccount}
              onComplete={handleOnboardingComplete}
            />
          </motion.div>
        ) : settings.interfaceLayout === 'whatsapp' ? (
          <motion.div
            key="whatsapp-platform"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 h-[100lvh] w-screen overflow-hidden"
          >
            <WhatsAppLayout
              authUser={authUser}
              settings={settings}
              novels={novels}
              publishedNovels={displayedPublishedNovels}
              savedNovelIds={savedNovelIds}
              favoritePostIds={favoritePostIds}
              favoriteNovelIds={favoriteNovelIds}
              favoritePosts={favoritedPosts}
              favoriteNovels={favoritedNovels}
              novelComments={activeNovelComments}
              activeNovelId={activeNovelId}
              activeChapterId={activeChapterId}
              bookmarks={bookmarks}
              posts={displayedPosts}
              files={files}
              notifications={notifications}
              messages={messages}
              registeredUsers={registeredUsers}
              chatThreads={chatThreads}
              selectedChatPeerId={selectedChatPeerId}
              unreadDirectCount={unreadDirectCount}
              unreadNotifs={unreadNotifs}
              isOnline={isOnline}
              rtc={rtc}
              pendingChatAttachment={pendingChatAttachment}
              pendingPostAttachment={pendingPostAttachment}
              onConsumePendingChatAttachment={() =>
                setPendingChatAttachment(null)
              }
              onConsumePendingPostAttachment={() =>
                setPendingPostAttachment(null)
              }
              onAttachCreativeToPost={handleAttachCreativeToPost}
              onAttachCreativeToChat={handleAttachCreativeToChat}
              onToggleFavoritePost={(post) =>
                void handleToggleFavoritePost(post)
              }
              onToggleFavoriteNovel={(novel) =>
                void handleToggleFavoriteNovel(novel)
              }
              onSelectChatPeer={setSelectedChatPeerId}
              onStartDirectCall={(peer, type) =>
                void handleStartDirectCall(peer, type)
              }
              onSelectNovel={handleSelectNovel}
              onSelectChapter={setActiveChapterId}
              onToggleBookmark={handleToggleBookmark}
              onDownloadNovel={handleDownloadNovel}
              onSaveToLibrary={(n) => void handleSaveNovelToLibrary(n)}
              onRemoveFromLibrary={(id) => void handleRemoveFromLibrary(id)}
              onPublishNovel={handlePublishNovel}
              onAddNovelComment={handleAddNovelComment}
              onImportBookFile={handleImportBookFile}
              onOpenPdfPicker={() => setPdfPickerOpen(true)}
              onOpenFile={(f) => setOpenedFile(f)}
              onCreateNovel={handleCreateNovel}
              onAddPost={handleAddPost}
              onEditPost={handleEditPost}
              onSharePost={(post) => void handleSharePost(post)}
              onToggleLike={(postId) => void handleToggleLike(postId)}
              onAddComment={(postId, txt) => void handleAddComment(postId, txt)}
              onDeletePost={handleDeletePost}
              onUploadFile={(f) => void handleUploadMediaFile(f)}
              onDeleteFile={handleDeleteFile}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onToggleNotificationRead={handleToggleNotificationRead}
              onReplyMessage={(msgId, text) => {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === msgId
                      ? { ...m, unread: false, preview: `تم الرد: ${text}` }
                      : m
                  )
                );
                showToast('تم إرسال ردك بنجاح');
              }}
              savedAccounts={savedAccounts}
              activeSlotId={activeSlotId}
              onSwitchAccount={requestSwitchAccount}
              onAddAccount={() => void handleStartAddAccount()}
              onRemoveSavedAccount={handleRemoveSavedAccount}
              onUpdateSettings={handleUpdateSettings}
              onResetLocalCache={handleResetLocalCache}
              onLogout={handleLogout}
              onToast={showToast}
              onRegisterBackLayer={handleRegisterBackLayer}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            />
          </motion.div>
        ) : settings.interfaceLayout === 'facebook' ? (
          <motion.div
            key="facebook-platform"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 h-[100lvh] w-screen overflow-hidden"
          >
            <FacebookLayout
              authUser={authUser}
              settings={settings}
              novels={novels}
              publishedNovels={displayedPublishedNovels}
              savedNovelIds={savedNovelIds}
              favoritePostIds={favoritePostIds}
              favoriteNovelIds={favoriteNovelIds}
              favoritePosts={favoritedPosts}
              favoriteNovels={favoritedNovels}
              novelComments={activeNovelComments}
              activeNovelId={activeNovelId}
              activeChapterId={activeChapterId}
              bookmarks={bookmarks}
              posts={displayedPosts}
              files={files}
              notifications={notifications}
              messages={messages}
              registeredUsers={registeredUsers}
              chatThreads={chatThreads}
              selectedChatPeerId={selectedChatPeerId}
              unreadDirectCount={unreadDirectCount}
              unreadNotifs={unreadNotifs}
              isOnline={isOnline}
              rtc={rtc}
              pendingChatAttachment={pendingChatAttachment}
              pendingPostAttachment={pendingPostAttachment}
              onConsumePendingChatAttachment={() =>
                setPendingChatAttachment(null)
              }
              onConsumePendingPostAttachment={() =>
                setPendingPostAttachment(null)
              }
              onAttachCreativeToPost={handleAttachCreativeToPost}
              onAttachCreativeToChat={handleAttachCreativeToChat}
              onToggleFavoritePost={(post) =>
                void handleToggleFavoritePost(post)
              }
              onToggleFavoriteNovel={(novel) =>
                void handleToggleFavoriteNovel(novel)
              }
              onSelectChatPeer={setSelectedChatPeerId}
              onStartDirectCall={(peer, type) =>
                void handleStartDirectCall(peer, type)
              }
              onSelectNovel={handleSelectNovel}
              onSelectChapter={setActiveChapterId}
              onToggleBookmark={handleToggleBookmark}
              onDownloadNovel={handleDownloadNovel}
              onSaveToLibrary={(n) => void handleSaveNovelToLibrary(n)}
              onRemoveFromLibrary={(id) => void handleRemoveFromLibrary(id)}
              onPublishNovel={handlePublishNovel}
              onAddNovelComment={handleAddNovelComment}
              onImportBookFile={handleImportBookFile}
              onOpenPdfPicker={() => setPdfPickerOpen(true)}
              onOpenFile={(f) => setOpenedFile(f)}
              onCreateNovel={handleCreateNovel}
              onAddPost={handleAddPost}
              onEditPost={handleEditPost}
              onSharePost={(post) => void handleSharePost(post)}
              onToggleLike={(postId) => void handleToggleLike(postId)}
              onAddComment={(postId, txt) => void handleAddComment(postId, txt)}
              onDeletePost={handleDeletePost}
              onUploadFile={(f) => void handleUploadMediaFile(f)}
              onDeleteFile={handleDeleteFile}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onToggleNotificationRead={handleToggleNotificationRead}
              onReplyMessage={(msgId, text) => {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === msgId
                      ? { ...m, unread: false, preview: `تم الرد: ${text}` }
                      : m
                  )
                );
                showToast('تم إرسال ردك بنجاح');
              }}
              savedAccounts={savedAccounts}
              activeSlotId={activeSlotId}
              onSwitchAccount={requestSwitchAccount}
              onAddAccount={() => void handleStartAddAccount()}
              onRemoveSavedAccount={handleRemoveSavedAccount}
              onUpdateSettings={handleUpdateSettings}
              onResetLocalCache={handleResetLocalCache}
              onLogout={handleLogout}
              onToast={showToast}
              onRegisterBackLayer={handleRegisterBackLayer}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            />
          </motion.div>
        ) : isLauncherLayout(settings.interfaceLayout) ? (
          <motion.div
            key={`launcher-${settings.interfaceLayout}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="relative z-10 h-[100lvh] w-screen overflow-hidden"
          >
            <MultiInterfaceLauncher
              layout={settings.interfaceLayout}
              settings={settings}
              unreadNotifs={unreadNotifs}
              unreadDirectCount={unreadDirectCount}
              unreadMessagesCount={messages.filter((m) => m.unread).length}
              novelsCount={allReadableNovels.length}
              postsCount={displayedPosts.length}
              registeredUsersCount={
                registeredUsers.filter((u) => u.uid !== activeAuthUid).length
              }
              onlineUsersCount={
                registeredUsers.filter(
                  (u) => u.uid !== activeAuthUid && getPresenceBadge(u).active
                ).length
              }
              onOpenPanel={(panelId, sourceEl) => openFlyingPanel(panelId, sourceEl)}
              onSelectLayout={(next) => handleUpdateSettings({ interfaceLayout: next })}
              onLockApp={handleLockAppNow}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onToast={showToast}
            />
          </motion.div>
        ) : (
          <motion.div
            key="main-platform"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 h-[100lvh] w-screen overflow-hidden flex items-center justify-center p-2 sm:p-3 ${
              settings.menuHardwareAcceleration !== false ? 'menu-gpu-accel' : ''
            } ${
              settings.menuAnimationSpeed === 'fast'
                ? 'menu-speed-fast'
                : settings.menuAnimationSpeed === 'instant'
                ? 'menu-speed-instant'
                : ''
            }`}
          >
            {/* Edge-to-Edge Proportional 3D Stage Bounded Inside Screen Frame */}
            <div
              style={{
                width: stageW,
                height: stageH,
                transform: `scale(${stageScale})`,
                transformOrigin: 'center center',
              }}
              className="shrink-0 box-border overflow-hidden flex flex-col justify-between px-5 py-4 select-none menu-contain-scroll"
            >
              {/* Top Header Row */}
              <header
                dir="ltr"
                className="relative z-30 w-full flex items-center justify-between gap-2.5 shrink-0"
              >
                {/* Visually Left: User Profile & Multi-Account Switcher + Notifications + Mail + Chat Button */}
                <div className="flex items-center gap-2 relative min-w-0">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((v) => !v)}
                    dir="rtl"
                    className="cosmic-panel cosmic-panel-cyan rounded-2xl px-3 py-1.5 flex items-center gap-2 cursor-pointer hover:border-amber-300/80 transition-colors min-w-0 max-w-[205px]"
                    title="تبديل الحسابات وإعدادات الملف الشخصي"
                  >
                    <div className="text-right min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-display font-extrabold text-sm text-white truncate">
                          {settings.userName}
                        </span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20 shrink-0" />
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-emerald-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] shrink-0" />
                        <span className="truncate">{settings.onlineStatus}</span>
                      </div>
                    </div>
                    <UserAvatar
                      size="sm"
                      withCrown={settings.showCrown !== false}
                      photoUrl={settings.photoUrl}
                    />
                  </button>

                  {accountMenuOpen && (
                    <div
                      dir="rtl"
                      className="absolute left-0 top-14 z-50 w-72 cosmic-panel cosmic-panel-cyan rounded-2xl p-3 space-y-2.5 shadow-2xl"
                    >
                      {/* Lightweight Profile Summary Card */}
                      <div className="rounded-xl bg-slate-900/90 border border-cyan-400/35 p-2.5 flex items-center gap-2.5">
                        <UserAvatar
                          size="md"
                          withCrown={settings.showCrown !== false}
                          photoUrl={settings.photoUrl}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display font-extrabold text-xs text-white truncate">
                            {settings.userName}
                          </p>
                          <p className="text-[11px] text-amber-300 truncate">
                            {settings.role || 'قارئ وكاتب'}
                          </p>
                          {settings.bio && (
                            <p className="text-[10.5px] text-slate-300 line-clamp-1 mt-0.5">
                              {settings.bio}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between px-1.5 pb-1 border-b border-white/10">
                        <span className="text-[11px] font-extrabold text-cyan-200">
                          الحسابات والتبديل السريع
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {savedAccounts.length || 1}
                        </span>
                      </div>

                      <div className="space-y-1 max-h-44 overflow-y-auto cosmic-scroll">
                        {savedAccounts.map((acc) => {
                          const isActive = acc.slotId === activeSlotId;
                          return (
                              <button
                              key={acc.slotId}
                              type="button"
                              onClick={() => requestSwitchAccount(acc.slotId)}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-right cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-cyan-500/25 border border-amber-300/60 text-white'
                                  : 'bg-slate-900/75 hover:bg-cyan-500/15 border border-white/10 text-slate-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <UserAvatar
                                  size="sm"
                                  withCrown={acc.showCrown !== false}
                                  photoUrl={acc.photoUrl}
                                />
                                <div className="min-w-0">
                                  <p className="font-display font-bold text-xs text-white truncate">
                                    {acc.displayName}
                                  </p>
                                  <p
                                    dir="ltr"
                                    className="text-[10px] text-sky-300/80 truncate"
                                  >
                                    {acc.contactValue || 'حساب نشط'}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-bold shrink-0 ${
                                  isActive ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {isActive ? 'نشط' : 'تبديل'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-1 border-t border-white/10 space-y-1.5">
                        <button
                          type="button"
                          onClick={() => void handleStartAddAccount()}
                          className="btn-3d-gold w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-display font-black text-xs cursor-pointer"
                        >
                          + إضافة حساب جديد
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            setAccountMenuOpen(false);
                            openFlyingPanel('settings', e.currentTarget);
                          }}
                          className="w-full py-1.5 rounded-xl bg-slate-900/90 hover:bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-xs font-bold cursor-pointer"
                        >
                          إعدادات الحساب والواجهة
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) =>
                      openFlyingPanel('notifications', e.currentTarget)
                    }
                    aria-label="الإشعارات"
                    title="مركز الإشعارات"
                    className="btn-3d-gold relative w-10 h-10 rounded-full bg-slate-950/90 border-2 border-amber-400/75 hover:border-amber-300 flex items-center justify-center text-amber-300 cursor-pointer transition-transform hover:scale-105"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifs > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow">
                        {unreadNotifs}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => openFlyingPanel('messages', e.currentTarget)}
                    aria-label="البريد الوارد"
                    title="البريد الوارد"
                    className="btn-3d-gold relative w-10 h-10 rounded-full bg-slate-950/90 border-2 border-amber-400/75 hover:border-amber-300 flex items-center justify-center text-amber-300 cursor-pointer transition-transform hover:scale-105"
                  >
                    <Mail className="w-4 h-4" />
                    {unreadMsgs > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow">
                        {unreadMsgs}
                      </span>
                    )}
                  </button>

                  {/* Direct Multi-User Chat Button Next to Notifications & Inbox */}
                  <button
                    type="button"
                    onClick={(e) => openFlyingPanel('chat', e.currentTarget)}
                    aria-label="الدردشة المباشرة"
                    title="الدردشة الخاصة والمستخدمون المسجلون"
                    className="btn-3d-cyan relative w-10 h-10 rounded-full bg-gradient-to-br from-slate-900 to-indigo-950 border-2 border-cyan-400/85 hover:border-amber-300 flex items-center justify-center text-cyan-300 hover:text-amber-200 cursor-pointer transition-transform hover:scale-105"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {unreadDirectCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow">
                        {unreadDirectCount}
                      </span>
                    )}
                  </button>

                  {/* Mega Features Hub Quick Launch */}
                  <button
                    type="button"
                    onClick={(e) => {
                      setMegaHubInitialTab('watch');
                      openFlyingPanel('mega_hub', e.currentTarget);
                    }}
                    aria-label="مركز الميزات الضخمة"
                    title="مركز الميزات الضخمة (غرف القراءة، المجموعات، الريلز، التأليف، الصوتيات، الثيمات...)"
                    className="btn-3d-gold relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-amber-400/25 via-cyan-500/25 to-fuchsia-500/25 border-2 border-amber-300/85 hover:border-cyan-300 flex items-center justify-center text-amber-200 hover:text-white cursor-pointer transition-transform hover:scale-105 shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>

                  {/* Stationary Compact Top-Bar Button for Universe Hub */}
                  <button
                    type="button"
                    onClick={() => setUniverseHubOpen(true)}
                    aria-label="الكون الشامل للميزات"
                    title="الكون الشامل للميزات"
                    dir="rtl"
                    className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-950/90 hover:bg-fuchsia-950/70 border border-fuchsia-400/60 hover:border-cyan-300 text-fuchsia-100 hover:text-white flex items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span className="hidden sm:inline">الكون الشامل</span>
                    <span className="sm:hidden">الكون</span>
                  </button>
                </div>

                {/* Visually Right: Top Search Bar + Quick Interface Layout Switcher + Golden Settings Gear */}
                <div className="flex items-center gap-2 relative">
                  <div
                    dir="rtl"
                    className={`relative ${isPortrait ? 'w-[185px]' : 'w-[245px]'}`}
                  >
                    <div className="flex items-center gap-2 rounded-full bg-slate-950/85 border-2 border-cyan-400/65 focus-within:border-amber-300/85 px-3 py-1.5 shadow-[0_4px_0_rgba(12,74,110,0.85),0_0_20px_rgba(34,211,238,0.25)]">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ابحث في الروايات والمستخدمين..."
                        className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-300/80 outline-none min-w-0"
                      />
                      <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLayoutMenuOpen((v) => !v)}
                    aria-label="تغيير تصميم الواجهة"
                    title="تبديل الواجهة (عاصم 1 / عاصم 2 / عاصم 3)"
                    className="btn-3d-cyan w-10 h-10 rounded-full bg-slate-950/90 border-2 border-cyan-400/80 hover:border-amber-300 flex items-center justify-center text-cyan-300 cursor-pointer transition-transform hover:scale-105"
                  >
                    <Layers className="w-4 h-4" />
                  </button>

                  {layoutMenuOpen && (
                    <div
                      dir="rtl"
                      className="absolute right-0 top-12 z-50 w-64 max-h-[70vh] overflow-y-auto cosmic-scroll cosmic-panel cosmic-panel-cyan rounded-2xl p-2 space-y-1 shadow-2xl"
                    >
                      <p className="px-2 py-1 text-[10px] font-bold text-cyan-200 border-b border-white/10">
                        تغيير نمط الواجهة (14 واجهة)
                      </p>
                      {ALL_INTERFACE_LAYOUTS.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setLayoutMenuOpen(false);
                            handleUpdateSettings({ interfaceLayout: l.id });
                            showToast(`تم التحويل إلى ${l.name}`);
                          }}
                          className={`w-full text-right px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            settings.interfaceLayout === l.id
                              ? 'bg-cyan-500/30 text-white'
                              : 'text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {l.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <PWAInstallButton compact />

                  <button
                    type="button"
                    onClick={handleLockAppNow}
                    aria-label="قفل التطبيق"
                    title="قفل التطبيق وحماية الخصوصية"
                    className="btn-3d-cyan w-10 h-10 rounded-full bg-slate-950/90 border-2 border-cyan-400/85 hover:border-amber-300 flex items-center justify-center text-cyan-200 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                  >
                    <Lock className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommandPaletteOpen(true)}
                    aria-label="الانتقال السريع"
                    title="الانتقال السريع والأوامر (Ctrl+K)"
                    className="btn-3d-cyan w-10 h-10 rounded-full bg-slate-950/90 border-2 border-cyan-400/80 hover:border-amber-300 flex items-center justify-center text-amber-300 cursor-pointer transition-transform hover:scale-105"
                  >
                    <Compass className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => openFlyingPanel('settings', e.currentTarget)}
                    aria-label="الإعدادات"
                    title="الإعدادات الكاملة"
                    className="btn-3d-gold w-10 h-10 rounded-full bg-slate-950/90 border-2 border-amber-400/85 hover:border-amber-300 flex items-center justify-center text-amber-300 cursor-pointer transition-transform hover:rotate-45"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                </div>
              </header>

              {/* Center Hero & Main 3-Region Dashboard + Levitating Photos/Videos Panels */}
              <div
                className={`flex-1 min-h-0 flex flex-col justify-between ${
                  isPortrait ? 'gap-2.5 pt-2 pb-1' : 'gap-1.5 pt-0.5 pb-1'
                }`}
              >
                {/* Centerpiece Hero Logo ("عاصم — لعالم مزدهر واسع") & Quick Search */}
                <section className="relative z-20 flex flex-col items-center shrink-0">
                  <div className={isPortrait ? 'scale-[0.86] -my-1.5' : 'scale-[0.88] -my-2'}>
                    <AssemLogo3D />
                  </div>

                  {/* Middle Floating Quick Search Bar */}
                  <div dir="rtl" className="relative w-full max-w-[520px] -mt-1">
                    <div className="cosmic-panel cosmic-panel-cyan rounded-full px-3 py-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFilterDropdownOpen((v) => !v)}
                        aria-label="تصفية البحث"
                        className="w-7 h-7 rounded-full bg-slate-900/90 border border-cyan-400/55 flex items-center justify-center text-cyan-300 hover:text-amber-300 cursor-pointer shrink-0"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>

                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="بحث سريع في الروايات والفصول والمنشورات والمستخدمين..."
                        className="flex-1 bg-transparent text-xs text-white placeholder:text-sky-100/80 outline-none text-center"
                      />

                      <button
                        type="button"
                        onClick={() => searchResults[0]?.onOpen()}
                        aria-label="بحث"
                        className="btn-3d-gold w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Search className="w-4 h-4" />
                      </button>
                    </div>

                    {filterDropdownOpen && (
                      <div className="absolute right-0 top-12 z-40 rounded-xl bg-slate-950/95 border-2 border-cyan-400/55 p-2 flex flex-wrap items-center gap-1.5 shadow-2xl">
                        {(
                          [
                            ['all', 'الكل'],
                            ['novels', 'الروايات'],
                            ['chapters', 'الفصول'],
                            ['posts', 'المنشورات'],
                            ['users', 'المستخدمون'],
                          ] as const
                        ).map(([scope, label]) => (
                          <button
                            key={scope}
                            type="button"
                            onClick={() => {
                              setSearchScope(scope);
                              setFilterDropdownOpen(false);
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                              searchScope === scope
                                ? 'bg-cyan-500/30 text-white'
                                : 'text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.length > 0 && (
                      <div className="absolute inset-x-0 top-12 z-40 rounded-2xl bg-slate-950/95 border-2 border-cyan-400/60 p-2 space-y-1 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                        {searchResults.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={res.onOpen}
                            className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-cyan-500/20 text-right cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-display font-bold text-xs text-white truncate">
                                {res.title}
                              </p>
                              <p className="text-[11px] text-slate-300 truncate">
                                {res.subtitle}
                              </p>
                            </div>
                            <span className="text-[10px] font-bold text-amber-300 shrink-0">
                              {res.kind}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* Main 3D Spatial Dashboard Grid (Proportional, Edge-to-Edge Fit, Zero Overlap) */}
                <main
                  dir="ltr"
                  className="relative z-10 w-full flex-1 min-h-0 flex items-stretch"
                >
                  <div className="cosmic-perspective w-full h-full grid grid-cols-12 gap-3 items-stretch">
                    {/* Left Column: 3D Tilted Sidebar ("القائمة الرئيسية") */}
                    <div
                      ref={sidebarRef}
                      dir="rtl"
                      className={`${
                        isPortrait ? 'col-span-3 min-w-0' : 'col-span-2 min-w-0'
                      } relative z-20 flex flex-col h-full min-h-0`}
                    >
                      <SidebarPanel
                        activeSection={expandedPanel}
                        onSelectItem={(target) => openFlyingPanel(target)}
                        onExpandSidebar={() =>
                          openFlyingPanel('sidebar', sidebarRef.current)
                        }
                      />
                    </div>

                    {/* Center & Right Columns (2 Balanced Rows Filling Full Height) */}
                    <div
                      className={`${
                        isPortrait ? 'col-span-9 min-w-0' : 'col-span-10 min-w-0'
                      } grid grid-rows-12 gap-3 h-full min-h-0`}
                    >
                      {/* Top Row (7/12 height): Novels Showcase + Social Posts */}
                      <div className="row-span-7 grid grid-cols-12 gap-3 items-stretch min-h-0">
                        <div
                          ref={novelsRef}
                          dir="rtl"
                          className="col-span-7 h-full min-h-0"
                        >
                          <NovelsShowcasePanel
                            isPortrait={isPortrait}
                            novels={novels}
                            publishedNovels={displayedPublishedNovels}
                            savedNovelIds={savedNovelIds}
                            favoriteNovelIds={favoriteNovelIds}
                            novelComments={activeNovelComments}
                            activeNovelId={activeNovelId}
                            activeChapterId={activeChapterId}
                            bookmarkedIds={bookmarks}
                            settings={settings}
                            onSelectNovel={handleSelectNovel}
                            onSelectChapter={setActiveChapterId}
                            onToggleBookmark={handleToggleBookmark}
                            onDownloadNovel={handleDownloadNovel}
                            onSaveToLibrary={(n) => void handleSaveNovelToLibrary(n)}
                            onRemoveFromLibrary={(id) =>
                              void handleRemoveFromLibrary(id)
                            }
                            onToggleFavoriteNovel={(n) =>
                              void handleToggleFavoriteNovel(n)
                            }
                            onPublishNovel={handlePublishNovel}
                            onAddNovelComment={handleAddNovelComment}
                            onUpdateReaderSettings={handleUpdateSettings}
                            onOpenConnectedLibraries={() => {
                              setLibraryDefaultTab('connected');
                              openFlyingPanel('library', libraryRef.current);
                            }}
                            onOpenPdfPicker={() => setPdfPickerOpen(true)}
                            onExpand={() =>
                              openFlyingPanel('novels', novelsRef.current)
                            }
                          />
                        </div>

                        <div
                          ref={socialRef}
                          dir="rtl"
                          className="col-span-5 h-full min-h-0"
                        >
                          <SocialPanel
                            posts={displayedPosts}
                            userName={settings.userName}
                            currentUid={authUser?.uid ?? ''}
                            photoUrl={settings.photoUrl}
                            registeredUsers={registeredUsers}
                            allNovels={allReadableNovels}
                            favoritePostIds={favoritePostIds}
                            favoritePosts={favoritedPosts}
                            favoriteNovels={favoritedNovels}
                            pendingAttachment={pendingPostAttachment}
                            onConsumePendingAttachment={() =>
                              setPendingPostAttachment(null)
                            }
                            onOpenCreativeStudio={() =>
                              openFlyingPanel('creative')
                            }
                            onToggleFavoritePost={(post) =>
                              void handleToggleFavoritePost(post)
                            }
                            onToggleFavoriteNovel={(novel) =>
                              void handleToggleFavoriteNovel(novel)
                            }
                            onOpenNovel={(id) => {
                              handleSelectNovel(id);
                              openFlyingPanel('novels');
                            }}
                            onDownloadNovel={handleDownloadNovel}
                            onAddPost={handleAddPost}
                            onEditPost={handleEditPost}
                            onSharePost={(post) => void handleSharePost(post)}
                            onToggleLike={(postId) =>
                              void handleToggleLike(postId)
                            }
                            onReactPost={(postId, reaction) =>
                              void handleReactPost(postId, reaction)
                            }
                            onAddComment={(postId, txt) =>
                              void handleAddComment(postId, txt)
                            }
                            onCommentsSynced={handleCommentsSynced}
                            onDeletePost={handleDeletePost}
                            onExpand={() =>
                              openFlyingPanel('social', socialRef.current)
                            }
                          />
                        </div>
                      </div>

                      {/* Bottom Row (5/12 height): Wide "مكتبة الروايات" */}
                      <div
                        ref={libraryRef}
                        dir="rtl"
                        className="row-span-5 h-full min-h-0"
                      >
                        <LibraryPanel
                          novels={novels}
                          publishedNovels={displayedPublishedNovels}
                          favoriteNovelIds={favoriteNovelIds}
                          activeNovelId={activeNovelId}
                          onSelectNovel={handleSelectNovel}
                          onOpenReader={(novelId) => {
                            handleSelectNovel(novelId);
                            openFlyingPanel('novels', libraryRef.current);
                          }}
                          onDownloadNovel={handleDownloadNovel}
                          onSaveToLibrary={(n) => void handleSaveNovelToLibrary(n)}
                          onImportBookFile={handleImportBookFile}
                          onOpenPdfPicker={() => setPdfPickerOpen(true)}
                          onBrowsePublished={() =>
                            openFlyingPanel('novels', libraryRef.current)
                          }
                          onRemoveFromLibrary={(id) =>
                            void handleRemoveFromLibrary(id)
                          }
                          onToggleFavoriteNovel={(n) =>
                            void handleToggleFavoriteNovel(n)
                          }
                          onCreateNovel={handleCreateNovel}
                          onEnterConnectedLibraries={() => {
                            setLibraryDefaultTab('connected');
                            openFlyingPanel('library', libraryRef.current);
                          }}
                          onExpand={() => {
                            setLibraryDefaultTab('my-library');
                            openFlyingPanel('library', libraryRef.current);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </main>

                {/* Two Fantasy Levitating Mini-Panels Hovering Below Main Panels (Photos & Videos) */}
                <section
                  dir="rtl"
                  className="cosmic-perspective relative z-20 w-full grid grid-cols-2 gap-3 shrink-0 pt-0.5"
                >
                  <div ref={photosRef}>
                    <FloatingPhotosMiniPanel
                      posts={displayedPosts}
                      files={files}
                      onQuickUploadPhoto={(file) =>
                        void handleAddPost(
                          `صورة مشاركة: ${file.name}`,
                          'صور وفيديو',
                          file
                        )
                      }
                      onExpand={() =>
                        openFlyingPanel('photos', photosRef.current)
                      }
                    />
                  </div>
                  <div ref={videosRef}>
                    <FloatingVideosMiniPanel
                      posts={displayedPosts}
                      files={files}
                      onQuickUploadVideo={(file) =>
                        void handleAddPost(
                          `فيديو مشارك: ${file.name}`,
                          'صور وفيديو',
                          file
                        )
                      }
                      onOpenVidMate={() =>
                        openFlyingPanel('vidmate', videosRef.current)
                      }
                      onExpand={() =>
                        openFlyingPanel('videos', videosRef.current)
                      }
                    />
                  </div>
                </section>
              </div>

              {/* Bottom Thick 3D Hexagonal Dock */}
              <footer
                dir="ltr"
                className="relative z-20 w-full flex items-end justify-center shrink-0 pt-1 pb-2"
              >
                <div
                  className={`flex items-end justify-center w-full max-w-[880px] ${
                    isPortrait ? 'gap-1.5' : 'gap-2'
                  }`}
                >
                  {dockItems.map((item, index) => {
                    const Icon = item.icon;
                    const isHero = Boolean(item.hero);
                    return (
                      <button
                        key={`${item.id}-${index}`}
                        type="button"
                        onClick={(e) => openFlyingPanel(item.id, e.currentTarget)}
                        className={`group relative flex-1 max-w-[108px] flex flex-col items-center justify-center transition-transform duration-150 hover:-translate-y-2 cursor-pointer ${
                          isHero
                            ? 'h-[82px] drop-shadow-[0_6px_0_rgba(146,64,14,0.95)]'
                            : 'h-[70px] drop-shadow-[0_5px_0_rgba(12,74,110,0.95)]'
                        }`}
                      >
                        <div
                          className={`hex-dock-btn absolute inset-0 transition-colors duration-150 ${
                            isHero
                              ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 shadow-[0_0_32px_rgba(251,191,36,0.85)]'
                              : 'bg-gradient-to-b from-cyan-400/90 via-blue-500/75 to-purple-500/85 group-hover:from-cyan-300 group-hover:to-amber-300'
                          }`}
                        />
                        <div
                          className={`hex-dock-btn absolute inset-[2.5px] flex flex-col items-center justify-center gap-1 px-1 ${
                            isHero
                              ? 'bg-gradient-to-b from-amber-950/95 via-amber-900/85 to-slate-950/95'
                              : 'bg-gradient-to-b from-slate-900/95 via-indigo-950/90 to-slate-950/95'
                          }`}
                        >
                          <Icon
                            className={`${
                              isHero
                                ? 'w-6 h-6 text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                                : 'w-4 h-4 text-cyan-300 group-hover:text-white'
                            }`}
                          />
                          <span
                            className={`font-display font-bold leading-none text-center truncate max-w-full ${
                              isHero
                                ? 'text-xs text-amber-100'
                                : 'text-[9.5px] text-sky-100/95'
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </footer>
              </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Slow Majestic Center-Flying 3D Fullscreen Overlay with Corner Restore Button */}
      <FlyingPanelOverlay
        isOpen={expandedPanel !== null}
        originRect={originRect}
        accent={expandedPanel ? panelMeta[expandedPanel].accent : 'cyan'}
        title={expandedPanel ? panelMeta[expandedPanel].title : ''}
        icon={expandedPanel ? panelMeta[expandedPanel].icon : null}
        flightSpeed={settings.flightSpeed}
        onRestore={() => setExpandedPanel(null)}
      >
        <AppErrorBoundary key={expandedPanel ?? 'none'} compact>
        {expandedPanel === 'sidebar' && (
          <SidebarPanel
            expanded
            activeSection={expandedPanel}
            onSelectItem={(target) => {
              if (target === 'sidebar') return;
              setExpandedPanel(target);
            }}
            onExpandSidebar={() => {}}
          />
        )}

        {expandedPanel === 'novels' && (
          <NovelsShowcasePanel
            expanded
            novels={novels}
            publishedNovels={displayedPublishedNovels}
            savedNovelIds={savedNovelIds}
            favoriteNovelIds={favoriteNovelIds}
            novelComments={activeNovelComments}
            activeNovelId={activeNovelId}
            activeChapterId={activeChapterId}
            bookmarkedIds={bookmarks}
            settings={settings}
            onSelectNovel={handleSelectNovel}
            onSelectChapter={setActiveChapterId}
            onToggleBookmark={handleToggleBookmark}
            onDownloadNovel={handleDownloadNovel}
            onSaveToLibrary={(n) => void handleSaveNovelToLibrary(n)}
            onRemoveFromLibrary={(id) => void handleRemoveFromLibrary(id)}
            onToggleFavoriteNovel={(n) => void handleToggleFavoriteNovel(n)}
            onPublishNovel={handlePublishNovel}
            onAddNovelComment={handleAddNovelComment}
            onUpdateReaderSettings={handleUpdateSettings}
            onOpenConnectedLibraries={() => {
              setLibraryDefaultTab('connected');
              openFlyingPanel('library', libraryRef.current);
            }}
            onOpenPdfPicker={() => setPdfPickerOpen(true)}
            onExpand={() => {}}
          />
        )}

        {expandedPanel === 'social' && (
          <SocialPanel
            expanded
            posts={displayedPosts}
            userName={settings.userName}
            currentUid={authUser?.uid ?? ''}
            photoUrl={settings.photoUrl}
            registeredUsers={registeredUsers}
            allNovels={allReadableNovels}
            favoritePostIds={favoritePostIds}
            favoritePosts={favoritedPosts}
            favoriteNovels={favoritedNovels}
            pendingAttachment={pendingPostAttachment}
            onConsumePendingAttachment={() => setPendingPostAttachment(null)}
            onOpenCreativeStudio={() => setExpandedPanel('creative')}
            onOpenUserChat={(uid) => {
              setSelectedChatPeerId(uid);
              setExpandedPanel('chat');
            }}
            onToggleFavoritePost={(post) =>
              void handleToggleFavoritePost(post)
            }
            onToggleFavoriteNovel={(novel) =>
              void handleToggleFavoriteNovel(novel)
            }
            onOpenNovel={(id) => {
              handleSelectNovel(id);
              setExpandedPanel('novels');
            }}
            onDownloadNovel={handleDownloadNovel}
            onAddPost={handleAddPost}
            onOpenMegaHubTab={(tab) => {
              setMegaHubInitialTab(tab);
              setExpandedPanel('mega_hub');
            }}
            onEditPost={handleEditPost}
            onSharePost={(post) => void handleSharePost(post)}
            onToggleLike={(postId) => void handleToggleLike(postId)}
            onReactPost={(postId, reaction) =>
              void handleReactPost(postId, reaction)
            }
            onAddComment={(postId, txt) => void handleAddComment(postId, txt)}
            onCommentsSynced={handleCommentsSynced}
            onDeletePost={handleDeletePost}
            onExpand={() => {}}
          />
        )}

        {(expandedPanel === 'creative' || expandedPanel === 'scene3d') && (
          <CreativeStudioPanel
            key={expandedPanel}
            variant="cosmic"
            initialTool="hub"
            initialHubTool={expandedPanel === 'scene3d' ? 'scene3d' : 'chatbot'}
            settings={settings}
            registeredUsers={registeredUsers}
            currentUid={authUser?.uid ?? ''}
            selectedPeerId={selectedChatPeerId}
            onAttachToPost={handleAttachCreativeToPost}
            onAttachToChat={handleAttachCreativeToChat}
            onSaveToVault={handleUploadMediaFile}
            onToast={showToast}
          />
        )}

        {expandedPanel === 'oasis' && (
          <DelightStudioPanel
            variant="cosmic"
            userName={settings.userName}
            novels={novels}
            posts={displayedPosts}
            files={files}
            bookmarksCount={bookmarks.length}
            favoritesCount={favoritePostIds.length + favoriteNovelIds.length}
            readingGoalMinutes={settings.readerReadingGoalMinutes ?? 30}
            onAttachToPost={handleAttachCreativeToPost}
            onAttachToChat={handleAttachCreativeToChat}
            onSaveToVault={handleUploadMediaFile}
            onOpenNovels={() => setExpandedPanel('novels')}
            onOpenAiHub={() => setExpandedPanel('creative')}
            onToast={showToast}
          />
        )}

        {expandedPanel === 'library' && (
          <LibraryPanel
            expanded
            initialExpandedTab={libraryDefaultTab}
            novels={novels}
            publishedNovels={displayedPublishedNovels}
            favoriteNovelIds={favoriteNovelIds}
            activeNovelId={activeNovelId}
            currentUserName={settings.userName}
            currentUserEmail={auth.currentUser?.email || ''}
            currentUid={authUser?.uid ?? ''}
            onSelectNovel={handleSelectNovel}
            onOpenReader={(novelId) => {
              handleSelectNovel(novelId);
              setExpandedPanel('novels');
            }}
            onDownloadNovel={handleDownloadNovel}
            onSaveToLibrary={(n) => void handleSaveNovelToLibrary(n)}
            onImportBookFile={handleImportBookFile}
            onPublishPdfToFeed={handleAttachCreativeToPost}
            onOpenPdfPicker={() => setPdfPickerOpen(true)}
            onBrowsePublished={() => setExpandedPanel('novels')}
            onRemoveFromLibrary={(id) => void handleRemoveFromLibrary(id)}
            onToggleFavoriteNovel={(n) => void handleToggleFavoriteNovel(n)}
            onCreateNovel={handleCreateNovel}
            onToast={showToast}
            onExpand={() => {}}
          />
        )}

        {expandedPanel === 'photos' && (
          <MediaGalleryWorkspace
            mode="photos"
            posts={displayedPosts}
            onUploadMediaPost={(caption, file) =>
              handleAddPost(caption, 'صور وفيديو', file)
            }
          />
        )}

        {expandedPanel === 'videos' && (
          <MediaGalleryWorkspace
            mode="videos"
            posts={displayedPosts}
            files={files}
            variant="cosmic"
            novels={novels}
            publishedNovels={displayedPublishedNovels}
            favoriteNovelIds={favoriteNovelIds}
            onSelectNovel={(id) => {
              handleSelectNovel(id);
              setExpandedPanel('novels');
            }}
            onSaveToLibrary={(novel) => void handleSaveNovelToLibrary(novel)}
            onPublishNovelToFeed={(novel) => {
              void handleAddPost(
                `📖 رواية مميزة من متصفح عاصم: «${novel.title}» بقلم ${novel.author}\n${novel.tagline}`,
                'مراجعات القراء'
              );
            }}
            onToggleFavoriteNovel={(novel) => void handleToggleFavoriteNovel(novel)}
            onUploadMediaPost={(caption, file) =>
              handleAddPost(caption, 'صور وفيديو', file)
            }
            onSaveToVault={handleUploadMediaFile}
            onAttachToPost={handleAttachCreativeToPost}
            onAttachToChat={handleAttachCreativeToChat}
            onToast={showToast}
          />
        )}

        {expandedPanel === 'vidmate' && (
          <AssemBrowserPanel
            variant="cosmic"
            novels={novels}
            publishedNovels={displayedPublishedNovels}
            favoriteNovelIds={favoriteNovelIds}
            onSelectNovel={(id) => {
              handleSelectNovel(id);
              openFlyingPanel('novels', novelsRef.current);
            }}
            onSaveToLibrary={(novel) => void handleSaveNovelToLibrary(novel)}
            onPublishNovelToFeed={(novel) => {
              void handleAddPost(
                `📖 رواية مميزة من متصفح عاصم: «${novel.title}» بقلم ${novel.author}\n${novel.tagline}`,
                'مراجعات القراء'
              );
            }}
            onToggleFavoriteNovel={(novel) => void handleToggleFavoriteNovel(novel)}
            onAttachMediaToPost={handleAttachCreativeToPost}
            onAttachMediaToChat={handleAttachCreativeToChat}
            onSaveToVault={handleUploadMediaFile}
            onToast={showToast}
          />
        )}

        {expandedPanel === 'chat' && (
          <ChatPanel
            currentUser={authUser}
            registeredUsers={registeredUsers}
            chatThreads={chatThreads}
            selectedPeerId={selectedChatPeerId}
            pendingAttachment={pendingChatAttachment}
            onConsumePendingAttachment={() => setPendingChatAttachment(null)}
            onSelectPeer={setSelectedChatPeerId}
            onStartCall={(peer, type) => void handleStartDirectCall(peer, type)}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onToast={showToast}
          />
        )}

        {expandedPanel === 'mega_hub' && (
          <MegaHubPanel
            currentUid={authUser?.uid ?? ''}
            userName={settings.userName || authUser?.displayName || 'عضو المنصة'}
            photoUrl={settings.photoUrl}
            novels={allReadableNovels}
            posts={displayedPosts}
            registeredUsers={registeredUsers}
            initialTab={megaHubInitialTab}
            favoritePostIds={favoritePostIds}
            onAddPost={handleAddPost}
            onToggleFavoritePost={(post) => void handleToggleFavoritePost(post)}
            onToggleLike={(postId) => void handleToggleLike(postId)}
            onReactPost={(postId, reaction) => void handleReactPost(postId, reaction)}
            onAddComment={(postId, txt) => void handleAddComment(postId, txt)}
            onCommentsSynced={handleCommentsSynced}
            onSharePost={(post) => void handleSharePost(post)}
            onOpenNovel={(novelId) => {
              handleSelectNovel(novelId);
              setExpandedPanel('novels');
            }}
            onPublishNovel={handlePublishNovel}
            onReplayOnboarding={handleReplayOnboarding}
            onToast={showToast}
          />
        )}

        {expandedPanel === 'settings' && (
          <SettingsPanel
            settings={settings}
            novels={novels}
            savedAccounts={savedAccounts}
            activeSlotId={activeSlotId}
            onSwitchAccount={requestSwitchAccount}
            onAddAccount={() => void handleStartAddAccount()}
            onRemoveSavedAccount={handleRemoveSavedAccount}
            onUpdateSettings={handleUpdateSettings}
            onResetLocalCache={handleResetLocalCache}
            onLogout={handleLogout}
            onToast={showToast}
            onLockAppNow={handleLockAppNow}
            onOpenMegaHub={() => {
              setMegaHubInitialTab('settings');
              setExpandedPanel('mega_hub');
            }}
            onReplayOnboarding={handleReplayOnboarding}
          />
        )}

        {expandedPanel &&
          ![
            'sidebar',
            'novels',
            'social',
            'creative',
            'scene3d',
            'oasis',
            'library',
            'photos',
            'videos',
            'vidmate',
            'chat',
            'mega_hub',
            'settings',
          ].includes(expandedPanel) && (
            <DockWorkspaceModal
              panelId={expandedPanel}
              files={files}
              notifications={notifications}
              messages={messages}
              settings={settings}
              currentUid={authUser?.uid ?? ''}
              registeredUsers={registeredUsers}
              rtc={rtc}
              onUploadFile={(f) => void handleUploadMediaFile(f)}
              onOpenPdfPicker={() => setPdfPickerOpen(true)}
              onOpenFile={(f) => setOpenedFile(f)}
              onDeleteFile={handleDeleteFile}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onToggleNotificationRead={handleToggleNotificationRead}
              onReplyMessage={(msgId, text) => {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === msgId
                      ? { ...m, unread: false, preview: `تم الرد: ${text}` }
                      : m
                  )
                );
                showToast('تم إرسال ردك بنجاح');
              }}
            />
          )}
        </AppErrorBoundary>
      </FlyingPanelOverlay>

      {/* Stealth Privacy Blur Overlay (hides content in app-switcher when blurred) */}
      {isStealthBlurred && !isAppLocked && settings.appLockEnabled && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[240] bg-slate-950/90 backdrop-blur-3xl flex flex-col items-center justify-center gap-3 pointer-events-none"
        >
          <span className="text-3xl font-display font-black text-cyan-200 tracking-wide">
            منصة عاصم المحمية
          </span>
          <span className="text-xs text-sky-200/80">
            تم إخفاء المحتوى تلقائياً لحماية خصوصيتك
          </span>
        </div>
      )}

      {/* App Lock Screen Overlay */}
      {isAppLocked && (
        <AppLockScreen
          settings={settings}
          onUnlock={handleUnlockApp}
          onToast={showToast}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {/* Quick Command & Spotlight Launcher (Ctrl+K / Header Compass) */}
      <CommandPaletteModal
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        novels={allReadableNovels}
        onNavigatePanel={(pid) => {
          if (
            settings.interfaceLayout === 'cosmic' ||
            isLauncherLayout(settings.interfaceLayout)
          ) {
            openFlyingPanel(pid);
          } else {
            showToast('يرجى استخدام شريط التنقل للتبديل أو التحويل إلى إحدى الواجهات الحرة');
          }
        }}
        onOpenNovel={(id) => {
          handleSelectNovel(id);
          openFlyingPanel('novels');
        }}
        onOpenSettings={() => openFlyingPanel('settings')}
        onOpenLiveStream={() => {
          setMegaHubInitialTab('live');
          openFlyingPanel('mega_hub');
        }}
      />

      {/* Persistent Global Mini Audio Player */}
      <GlobalMiniAudioPlayer
        enabled={settings.audioMiniPlayerEnabled !== false}
        defaultSleepMinutes={settings.audioDefaultSleepMinutes ?? 0}
        defaultVoiceEffect={settings.audioVoiceEffect ?? 'natural'}
        pitchPreserve={settings.audioPitchPreserve !== false}
        onToast={showToast}
      />

      {/* Idle Screen Dimmer Overlay */}
      {isIdleDimmed && (
        <div
          onClick={() => setIsIdleDimmed(false)}
          className="fixed inset-0 z-[200] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center cursor-pointer transition-opacity"
        >
          <div className="text-center space-y-1.5 px-6">
            <p className="text-sm font-black text-amber-200">وضع التعتيم الهادئ لحفظ البطارية</p>
            <p className="text-xs text-slate-300">المس الشاشة أو اضغط أي مفتاح للمتابعة فوراً</p>
          </div>
        </div>
      )}

      {/* Interactive First-Time User Onboarding Tutorial (Skippable & Replayable) */}
      <OnboardingTourModal
        isOpen={onboardingTourOpen && Boolean(authUser) && !isAppLocked}
        userUid={authUser?.uid ?? ''}
        userName={settings.userName || authUser?.displayName || ''}
        onClose={() => setOnboardingTourOpen(false)}
        onJumpToPanel={(pid) => {
          setMegaHubInitialTab('watch');
          openFlyingPanel(pid);
        }}
        onToast={showToast}
      />



      {/* Full 26-Feature Universe Hub Modal with Detailed Per-Feature Settings */}
      <UniverseHubModal
        isOpen={universeHubOpen}
        onClose={() => setUniverseHubOpen(false)}
        userName={settings.userName || authUser?.displayName || 'عضو منصة عاصم'}
        novels={allReadableNovels}
        posts={displayedPosts}
        registeredUsers={registeredUsers}
        onOpenLiveStream={() => {
          setUniverseHubOpen(false);
          setMegaHubInitialTab('live');
          openFlyingPanel('mega_hub');
        }}
        onOpenChatWithUser={(uid) => {
          setUniverseHubOpen(false);
          setSelectedChatPeerId(uid);
          openFlyingPanel('chat');
        }}
        onOpenNovel={(novelId) => {
          setUniverseHubOpen(false);
          handleSelectNovel(novelId);
          openFlyingPanel('novels');
        }}
        onAddPost={handleAddPost}
        onToast={showToast}
      />
    </div>
  );
}
