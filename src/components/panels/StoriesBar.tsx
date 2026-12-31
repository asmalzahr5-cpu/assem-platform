import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  Quote,
  RefreshCw,
  Send,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Type,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import type { RegisteredUser } from '../../types';
import {
  DAILY_LITERARY_QUOTES,
  STORY_MOODS,
  STORY_REACTIONS,
  STORY_THEMES,
  formatCountdownLabel,
  formatStoryRemaining,
  formatStoryTimeAgo,
  getStoryTheme,
  loadStoryDraft,
  saveStoryDraft,
  type StoryFontId,
  type StoryKind,
  type StoryThemeId,
  type UserStory,
} from '../../utils/storiesStorage';
import {
  STORY_AUDIENCE_META,
  STORY_BG_EFFECT_META,
  STORY_EXPIRY_OPTIONS,
  STORY_FILTER_CSS,
  STORY_FONT_CLASSES,
  STORY_REPLY_POLICY_META,
  STORY_RING_CLASSES,
  STORY_TEXT_SIZE_CLASSES,
  containsBlockedReplyKeyword,
  fetchStorySettingsCloud,
  getBgEffectSize,
  getBgEffectStyle,
  loadStorySettings,
  playStoryAmbientAudio,
  saveStorySettingsLocal,
  speakStoryTextArabic,
  stopStoryAmbientAudio,
  subscribeStorySettingsEvent,
  syncStorySettingsCloud,
  triggerHaptic,
  type StoryAudience,
  type StoryBgEffect,
  type StoryExpiryOption,
  type StoryFilterId,
  type StoryReplyPolicy,
  type StorySettings,
  type StoryTextAlign,
  type StoryTextSize,
} from '../../utils/storySettingsStore';
import {
  canUserViewCloudStory,
  deleteCloudStory,
  markStoryCompleted,
  markStoryViewOnceSeen,
  markStoryViewed,
  publishCloudStory,
  reactToCloudStory,
  recordStoryLinkClick,
  replyToCloudStory,
  submitCloudStoryQuestion,
  subscribeCloudStories,
  subscribeFriendships,
  updateCloudStoryPrivacy,
  voteCloudStoryPoll,
  voteCloudStoryQuiz,
  type CloudStoryDoc,
  type CloudStoryViewer,
  type FriendshipDoc,
} from '../../utils/superFeaturesCloud';
import {
  loadScheduledStories,
  saveScheduledStories,
  startLiveVoiceTranscript,
  type ScheduledStoryItem,
} from '../../utils/chatProHelpers';
import { ChatAudioMessage } from './ChatAudioMessage';
import {
  PostPublishPrivacyModal,
  ScheduledStoriesQueue,
  StoryInsightsProModal,
} from './StoriesProExtras';
import { StorySettingsModal } from './StorySettingsModal';

interface StoriesBarProps {
  currentUid?: string;
  currentUserName?: string;
  currentUserPhoto?: string;
  registeredUsers?: RegisteredUser[];
  compact?: boolean;
  isWA?: boolean;
  onToast?: (msg: string) => void;
  onOpenExpanded?: () => void;
}

type StoryFilterTab = 'all' | 'unseen' | 'close' | 'highlights' | 'own';

interface FloatingEmoji {
  id: number;
  emoji: string;
  leftPct: number;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  currentUid = '',
  currentUserName = 'عاصم',
  currentUserPhoto,
  registeredUsers = [],
  compact = false,
  isWA = false,
  onToast,
  onOpenExpanded,
}) => {
  const [cloudStories, setCloudStories] = useState<CloudStoryDoc[]>([]);
  const [friendships, setFriendships] = useState<FriendshipDoc[]>([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [locallyViewedIds, setLocallyViewedIds] = useState<Record<string, true>>({});
  const [settings, setSettings] = useState<StorySettings>(() => loadStorySettings(currentUid));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [showInsightsSheet, setShowInsightsSheet] = useState(false);
  const [filterTab, setFilterTab] = useState<StoryFilterTab>('all');
  const [quoteIdx, setQuoteIdx] = useState<number>(
    () => new Date().getDate() % DAILY_LITERARY_QUOTES.length
  );
  const [, setCountdownTick] = useState(0);

  // Creator state
  const [draftKind, setDraftKind] = useState<StoryKind>('text');
  const [draftText, setDraftText] = useState('');
  const [draftThemeId, setDraftThemeId] = useState<StoryThemeId>(settings.defaultThemeId);
  const [draftBgEffect, setDraftBgEffect] = useState<StoryBgEffect>(settings.defaultBgEffect);
  const [draftFontId, setDraftFontId] = useState<StoryFontId>(settings.defaultFontId);
  const [draftTextAlign, setDraftTextAlign] = useState<StoryTextAlign>(settings.defaultTextAlign);
  const [draftTextSize, setDraftTextSize] = useState<StoryTextSize>(settings.defaultTextSize);
  const [draftFilter, setDraftFilter] = useState<StoryFilterId>(settings.defaultFilter);
  const [draftMood, setDraftMood] = useState<{ emoji: string; label: string } | null>(
    STORY_MOODS[0]
  );
  const [draftMediaUrl, setDraftMediaUrl] = useState<string | null>(null);
  const [draftAudience, setDraftAudience] = useState<StoryAudience>(settings.defaultAudience);
  const [draftExpiryHours, setDraftExpiryHours] = useState<StoryExpiryOption>(
    settings.defaultExpiryHours
  );
  const [draftReplyPolicy, setDraftReplyPolicy] = useState<StoryReplyPolicy>(settings.replyPolicy);
  const [draftProtect, setDraftProtect] = useState(settings.protectContent);
  const [draftPinned, setDraftPinned] = useState(false);
  const [draftAlbum, setDraftAlbum] = useState(settings.defaultHighlightAlbum);
  const [stickerMode, setStickerMode] = useState<'none' | 'poll' | 'quiz' | 'question' | 'countdown' | 'meta'>('none');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOpt1, setQuizOpt1] = useState('');
  const [quizOpt2, setQuizOpt2] = useState('');
  const [quizOpt3, setQuizOpt3] = useState('');
  const [quizCorrectIndex, setQuizCorrectIndex] = useState(0);
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [questionAnon, setQuestionAnon] = useState(settings.allowAnonymousQuestions);
  const [countdownTitle, setCountdownTitle] = useState('');
  const [countdownHours, setCountdownHours] = useState(12);
  const [bookLabel, setBookLabel] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [musicLabel, setMusicLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [draftViewOnce, setDraftViewOnce] = useState(Boolean(settings.defaultViewOnce));
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [scheduledStories, setScheduledStories] = useState<ScheduledStoryItem[]>([]);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceDurationSec, setVoiceDurationSec] = useState(0);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [aiPolishing, setAiPolishing] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [insightsProOpen, setInsightsProOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceStartMsRef = useRef<number>(0);
  const voiceStopTranscriptRef = useRef<(() => void) | null>(null);
  const voiceLiveTranscriptRef = useRef<string>('');
  const viewerSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const completedSentRef = useRef<Set<string>>(new Set());

  // Viewer state
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [questionAnswerText, setQuestionAnswerText] = useState('');
  const [questionSendAnon, setQuestionSendAnon] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [bursts, setBursts] = useState<FloatingEmoji[]>([]);
  const burstSeq = useRef(0);
  const [localToast, setLocalToast] = useState<string | null>(null);

  const notify = useCallback(
    (msg: string) => {
      if (onToast) {
        onToast(msg);
        return;
      }
      setLocalToast(msg);
      window.setTimeout(() => {
        setLocalToast((cur) => (cur === msg ? null : cur));
      }, 2800);
    },
    [onToast]
  );

  // Load settings from local + cloud and listen for cross-component updates
  useEffect(() => {
    setSettings(loadStorySettings(currentUid));
    if (!currentUid) return;
    let cancelled = false;
    void fetchStorySettingsCloud(currentUid).then((cloud) => {
      if (cancelled || !cloud) return;
      setSettings(cloud);
      saveStorySettingsLocal(cloud, currentUid);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUid]);

  useEffect(() => subscribeStorySettingsEvent(setSettings), []);

  // Load scheduled stories queue & auto-publish due items
  useEffect(() => {
    if (!currentUid) {
      setScheduledStories([]);
      return;
    }
    setScheduledStories(loadScheduledStories(currentUid));
  }, [currentUid]);

  useEffect(() => {
    if (!currentUid || scheduledStories.length === 0) return;
    const flushDue = async () => {
      if (!navigator.onLine) return;
      const now = Date.now();
      const due = scheduledStories.filter((item) => item.publishAtMs <= now);
      if (due.length === 0) return;
      const remaining = scheduledStories.filter((item) => item.publishAtMs > now);
      setScheduledStories(remaining);
      saveScheduledStories(currentUid, remaining);
      for (const item of due) {
        try {
          await publishCloudStory({
            authorId: currentUid,
            authorName: currentUserName || 'عضو عاصم',
            authorPhoto: currentUserPhoto,
            ...item.payload,
          });
        } catch {
          // ignore transient error
        }
      }
      notify(`تم نشر ${due.length} قصة مجدولة بنجاح`);
    };
    void flushDue();
    const timer = window.setInterval(() => void flushDue(), 15000);
    return () => window.clearInterval(timer);
  }, [currentUid, currentUserName, currentUserPhoto, scheduledStories, notify]);

  const updateSettings = useCallback(
    (patch: Partial<StorySettings>) => {
      setSettings((prev) => {
        const next: StorySettings = { ...prev, ...patch, updatedAtMs: Date.now() };
        saveStorySettingsLocal(next, currentUid);
        if (currentUid) void syncStorySettingsCloud(currentUid, next);
        return next;
      });
    },
    [currentUid]
  );

  const importSettings = useCallback(
    (next: StorySettings) => {
      setSettings(next);
      saveStorySettingsLocal(next, currentUid);
      if (currentUid) void syncStorySettingsCloud(currentUid, next);
    },
    [currentUid]
  );

  const resetSettings = useCallback(() => {
    const fresh = loadStorySettings();
    const defaults: StorySettings = {
      ...fresh,
      defaultAudience: 'everyone',
      closeFriendIds: [],
      excludedUserIds: [],
      selectedViewerIds: [],
      mutedAuthorNames: [],
      stealthView: false,
      showViewReceipts: true,
      protectContent: false,
      defaultExpiryHours: 24,
      autoArchive: true,
      replyPolicy: 'everyone',
      allowReactions: true,
      allowReshare: true,
      allowStickerVotes: true,
      defaultThemeId: 'cosmic-nebula',
      defaultBgEffect: 'stars',
      defaultFontId: 'cairo',
      defaultTextSize: 'lg',
      defaultTextAlign: 'center',
      defaultFilter: 'normal',
      slideDurationSec: 7,
      autoAdvance: true,
      ambientSoundOnOpen: 'none',
      updatedAtMs: Date.now(),
    };
    importSettings(defaults);
  }, [importSettings]);

  // Subscribe to 100% real Firestore stories & friendships
  useEffect(() => {
    if (!currentUid) {
      setCloudStories([]);
      setStoriesLoaded(true);
      return;
    }
    const unsubStories = subscribeCloudStories((items) => {
      setCloudStories(items);
      setStoriesLoaded(true);
    });
    const unsubFriends = subscribeFriendships(setFriendships);
    return () => {
      unsubStories();
      unsubFriends();
    };
  }, [currentUid]);

  const friendIds = useMemo(() => {
    const set = new Set<string>();
    friendships.forEach((f) => {
      if (f.status !== 'accepted') return;
      if (f.fromUid === currentUid) set.add(f.toUid);
      else if (f.toUid === currentUid) set.add(f.fromUid);
    });
    return set;
  }, [friendships, currentUid]);

  // Convert real Firestore documents into display UserStory items (zero fake data)
  const stories: UserStory[] = useMemo(() => {
    return cloudStories.map((cs) => {
      const reactionsMap: Record<string, number> = {};
      cs.reactions.forEach((r) => {
        reactionsMap[r.emoji] = (reactionsMap[r.emoji] || 0) + 1;
      });
      const resolvedThemeId: StoryThemeId =
        cs.themeId && STORY_THEMES.some((t) => t.id === cs.themeId)
          ? (cs.themeId as StoryThemeId)
          : STORY_THEMES.find((t) => cs.themeGradient && t.gradientClass.includes(cs.themeGradient.split(' ')[0]))?.id ||
            'cosmic-nebula';
      const pollVotes = cs.pollVotes || {};
      const pollVoteVals = Object.values(pollVotes);
      const poll =
        cs.pollQuestion && cs.pollOptions && cs.pollOptions.length >= 2
          ? {
              question: cs.pollQuestion,
              options: cs.pollOptions.map((text, idx) => ({
                id: String(idx),
                text,
                votes: pollVoteVals.filter((v) => v === idx).length,
              })),
              userVotedId:
                currentUid && typeof pollVotes[currentUid] === 'number'
                  ? String(pollVotes[currentUid])
                  : undefined,
            }
          : undefined;
      const questionBox = cs.questionPrompt
        ? {
            prompt: cs.questionPrompt,
            allowAnonymous: Boolean(cs.questionAllowAnon),
            answers: (cs.questionResponses || []).map((qa, idx) => ({
              id: `${qa.uid}_${qa.atMs}_${idx}`,
              author: qa.anonymous ? 'مجهول' : qa.name,
              text: qa.text,
              atMs: qa.atMs,
            })),
          }
        : undefined;
      const countdown =
        cs.countdownTitle && typeof cs.countdownTargetMs === 'number'
          ? { title: cs.countdownTitle, targetMs: cs.countdownTargetMs }
          : undefined;
      const quizVotes = cs.quizVotes || {};
      const quiz =
        cs.quizQuestion && cs.quizOptions && cs.quizOptions.length >= 2
          ? {
              question: cs.quizQuestion,
              options: cs.quizOptions,
              correctIndex: typeof cs.quizCorrectIndex === 'number' ? cs.quizCorrectIndex : 0,
              votes: quizVotes,
            }
          : undefined;
      const isViewed = Boolean(
        locallyViewedIds[cs.id] || (currentUid && cs.viewerIds.includes(currentUid))
      );
      return {
        id: cs.id,
        authorName: cs.authorName,
        authorPhoto: cs.authorPhoto,
        isOwn: Boolean(currentUid && cs.authorId === currentUid),
        kind: cs.kind === 'image' ? 'image' : cs.kind === 'voice' ? 'voice' : 'text',
        text: cs.text,
        mediaUrl: cs.mediaUrl,
        audioUrl: cs.audioUrl,
        audioDurationSec: cs.audioDurationSec,
        subtitleText: cs.subtitleText,
        viewOnce: Boolean(cs.viewOnce),
        quiz,
        mentions: cs.mentions,
        hashtags: cs.hashtags,
        linkClicks: cs.linkClicks,
        completedViewerIds: cs.completedViewerIds,
        themeId: resolvedThemeId,
        fontId: (cs.fontId as StoryFontId) || 'cairo',
        bgEffect: (cs.bgEffect as StoryBgEffect) || 'stars',
        textAlign: cs.textAlign || 'center',
        textSize: cs.textSize || 'lg',
        textAnim: (cs.textAnim as UserStory['textAnim']) || 'fade',
        filter: (cs.filter as StoryFilterId) || 'normal',
        moodEmoji: cs.moodEmoji,
        moodLabel: cs.moodLabel,
        audience: cs.audience || 'everyone',
        replyPolicy: cs.replyPolicy || 'everyone',
        allowReactions: cs.allowReactions !== false,
        allowReshare: cs.allowReshare !== false,
        protectContent: Boolean(cs.protectContent),
        showWatermark: Boolean(cs.showWatermark),
        expiresAtMs: cs.expiresAtMs,
        durationSec: cs.durationSec,
        pinnedHighlight: Boolean(cs.pinnedHighlight),
        highlightAlbum: cs.highlightAlbum,
        poll,
        questionBox,
        countdown,
        locationLabel: cs.locationLabel,
        bookLabel: cs.bookLabel,
        musicLabel: cs.musicLabel,
        linkUrl: cs.linkUrl,
        createdAtMs: cs.createdAtMs,
        views: cs.viewsCount,
        viewerNames: cs.viewerProfiles.map((vp) => vp.name),
        reactions: reactionsMap,
        replies: cs.replies.map((r, idx) => ({
          id: `${r.uid}_${r.atMs}_${idx}`,
          author: r.name,
          text: r.text,
          createdAtMs: r.atMs,
        })),
        viewed: isViewed,
      };
    });
  }, [cloudStories, currentUid, locallyViewedIds]);

  const cloudById = useMemo(() => {
    const map = new Map<string, CloudStoryDoc>();
    cloudStories.forEach((c) => map.set(c.id, c));
    return map;
  }, [cloudStories]);

  // Visible stories applying REAL audience, mute, expiry, filter, and unseen ordering
  const visibleStories = useMemo(() => {
    const now = Date.now();
    const muted = new Set(settings.mutedAuthorNames.map((n) => n.trim().toLowerCase()));
    let list = stories.filter((s) => {
      const raw = cloudById.get(s.id);
      if (raw && !canUserViewCloudStory(raw, currentUid, friendIds)) return false;
      if (!s.isOwn && muted.has(s.authorName.trim().toLowerCase())) return false;
      if (
        settings.hideExpiredAutomatically &&
        !s.pinnedHighlight &&
        !s.archived &&
        s.expiresAtMs &&
        s.expiresAtMs <= now
      ) {
        return false;
      }
      if (filterTab === 'unseen') return !s.viewed && !s.isOwn;
      if (filterTab === 'close') return s.audience === 'close_friends' || s.isOwn;
      if (filterTab === 'highlights') return Boolean(s.pinnedHighlight || s.archived);
      if (filterTab === 'own') return Boolean(s.isOwn);
      return true;
    });
    if (settings.highlightUnseenFirst && filterTab === 'all') {
      list = [...list].sort((a, b) => Number(Boolean(a.viewed)) - Number(Boolean(b.viewed)));
    }
    return list;
  }, [
    stories,
    cloudById,
    currentUid,
    friendIds,
    settings.mutedAuthorNames,
    settings.hideExpiredAutomatically,
    settings.highlightUnseenFirst,
    filterTab,
  ]);

  const activeStory = viewerIndex !== null ? visibleStories[viewerIndex] ?? null : null;
  const activeCloudStory = activeStory ? cloudById.get(activeStory.id) ?? null : null;
  const currentQuote = DAILY_LITERARY_QUOTES[quoteIdx % DAILY_LITERARY_QUOTES.length];

  // Live tick for countdown sticker inside viewer
  useEffect(() => {
    if (!activeStory?.countdown) return;
    const t = window.setInterval(() => setCountdownTick((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeStory?.id, activeStory?.countdown]);

  // Auto ambient sound & optional TTS when opening a story
  useEffect(() => {
    if (!activeStory) {
      stopStoryAmbientAudio();
      return;
    }
    if (settings.ambientSoundOnOpen !== 'none' && !settings.dataSaver) {
      playStoryAmbientAudio(settings.ambientSoundOnOpen);
    }
    if (settings.autoNarrateText && activeStory.kind === 'text' && activeStory.text) {
      speakStoryTextArabic(activeStory.text);
    }
    return () => {
      stopStoryAmbientAudio();
    };
  }, [activeStory?.id, settings.ambientSoundOnOpen, settings.autoNarrateText, settings.dataSaver]);

  const openStory = useCallback(
    (idx: number) => {
      const target = visibleStories[idx];
      if (!target) return;
      setViewerIndex(idx);
      setShowInsightsSheet(false);
      setConfirmDeleteId(null);
      setProgress(0);
      setPaused(false);
      setLocallyViewedIds((prev) => ({ ...prev, [target.id]: true }));
      const raw = cloudById.get(target.id);
      if (raw && currentUid && !settings.stealthView) {
        void markStoryViewed(raw, currentUid, currentUserName || 'عضو عاصم');
      }
      if (raw && currentUid && raw.viewOnce && raw.authorId !== currentUid) {
        void markStoryViewOnceSeen(raw, currentUid);
      }
    },
    [visibleStories, cloudById, currentUid, settings.stealthView, currentUserName]
  );

  // Auto-advance progress bar while viewing a story
  useEffect(() => {
    if (
      viewerIndex === null ||
      !activeStory ||
      paused ||
      !settings.autoAdvance ||
      showInsightsSheet ||
      activeStory.kind === 'video'
    ) {
      return;
    }
    const durationMs = (activeStory.durationSec || settings.slideDurationSec || 7) * 1000;
    setProgress(0);
    const startedAt = Date.now();
    const tick = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / durationMs) * 100);
      setProgress(pct);
      if (
        pct >= 95 &&
        settings.trackCompletionRate !== false &&
        currentUid &&
        !completedSentRef.current.has(activeStory.id)
      ) {
        const raw = cloudById.get(activeStory.id);
        if (raw && raw.authorId !== currentUid) {
          completedSentRef.current.add(activeStory.id);
          void markStoryCompleted(raw, currentUid);
        }
      }
      if (pct >= 100) {
        window.clearInterval(tick);
        if (viewerIndex < visibleStories.length - 1) {
          openStory(viewerIndex + 1);
        } else if (settings.loopStories && visibleStories.length > 0) {
          openStory(0);
        } else {
          setViewerIndex(null);
        }
      }
    }, 65);
    return () => window.clearInterval(tick);
  }, [
    viewerIndex,
    activeStory?.id,
    activeStory?.kind,
    activeStory?.durationSec,
    paused,
    settings.autoAdvance,
    settings.slideDurationSec,
    settings.loopStories,
    showInsightsSheet,
    visibleStories.length,
    openStory,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    if (viewerIndex === null || !settings.keyboardShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        setViewerIndex(null);
      } else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'ArrowLeft' && viewerIndex < visibleStories.length - 1) {
        openStory(viewerIndex + 1);
      } else if (e.key === 'ArrowRight' && viewerIndex > 0) {
        openStory(viewerIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerIndex, settings.keyboardShortcuts, visibleStories.length, openStory]);

  const openCreateModal = (prefillText?: string, prefillTheme?: StoryThemeId) => {
    const savedDraft = !prefillText && settings.saveDraftOnClose ? loadStoryDraft() : null;
    setDraftKind('text');
    setDraftText(prefillText || savedDraft?.text || '');
    setDraftThemeId(prefillTheme || savedDraft?.themeId || settings.defaultThemeId);
    setDraftBgEffect(savedDraft?.bgEffect || settings.defaultBgEffect);
    setDraftFontId(savedDraft?.fontId || settings.defaultFontId);
    setDraftTextAlign(settings.defaultTextAlign);
    setDraftTextSize(settings.defaultTextSize);
    setDraftFilter(settings.defaultFilter);
    setDraftAudience(settings.defaultAudience);
    setDraftExpiryHours(settings.defaultExpiryHours);
    setDraftReplyPolicy(settings.replyPolicy);
    setDraftProtect(settings.protectContent);
    setDraftViewOnce(Boolean(settings.defaultViewOnce));
    setDraftPinned(settings.defaultExpiryHours === 0);
    setDraftAlbum(settings.defaultHighlightAlbum);
    setQuestionAnon(settings.allowAnonymousQuestions);
    setStickerMode('none');
    setDraftMediaUrl(null);
    setVoiceAudioUrl(null);
    setVoiceDurationSec(0);
    setVoiceTranscript('');
    setScheduleEnabled(false);
    setScheduleAt('');
    setCreateOpen(true);
  };

  const closeCreateModal = () => {
    if (settings.saveDraftOnClose && draftKind === 'text' && draftText.trim()) {
      saveStoryDraft({
        text: draftText,
        themeId: draftThemeId,
        fontId: draftFontId,
        bgEffect: draftBgEffect,
        moodLabel: draftMood?.label,
      });
    }
    setCreateOpen(false);
  };

  const handlePickMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVid = file.type.startsWith('video/');
    if (isVid && file.size > 8 * 1024 * 1024) {
      setDraftKind('video');
      setDraftMediaUrl(URL.createObjectURL(file));
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftKind(isVid ? 'video' : 'image');
        setDraftMediaUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAiPolishStory = async () => {
    if (aiPolishing) return;
    setAiPolishing(true);
    const toneLabels: Record<StorySettings['aiPolishTone'], string> = {
      literary: 'أسلوب أدبي بليغ وملهم',
      warm: 'أسلوب دافئ وودود',
      concise: 'أسلوب قصير ومكثف وقوي',
      engaging: 'أسلوب تفاعلي مشوق',
    };
    try {
      const prompt = draftText.trim()
        ? `حسّن هذا النص ليناسب قصة يومية قصيرة (سطرين) مستخدماً ${toneLabels[settings.aiPolishTone]}. أعد النص مباشرة بدون مقدمات:\n\n${draftText.trim()}`
        : `اكتب حالة يومية عربية قصيرة ومميزة لقصة 24 ساعة مستخدماً ${toneLabels[settings.aiPolishTone]}. أعد النص مباشرة بدون مقدمات.`;
      const res = await fetch('/api/ai/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, history: [] }),
      });
      const json = (await res.json().catch(() => ({}))) as { reply?: string };
      if (res.ok && json.reply?.trim()) {
        setDraftText(json.reply.trim().slice(0, 260));
        notify('تم تحسين نص القصة بالذكاء الاصطناعي');
      } else {
        notify('تعذر التحسين الآن — اكتب نصك مباشرة');
      }
    } catch {
      notify('تعذر الاتصال بالمساعد حالياً');
    } finally {
      setAiPolishing(false);
    }
  };

  const stopVoiceStoryRecording = () => {
    if (voiceRecorderRef.current && voiceRecorderRef.current.state === 'recording') {
      voiceRecorderRef.current.stop();
    }
  };

  const startVoiceStoryRecording = async () => {
    if (isRecordingVoice) {
      stopVoiceStoryRecording();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      voiceLiveTranscriptRef.current = '';
      setVoiceTranscript('');
      const rec = new MediaRecorder(stream);
      voiceRecorderRef.current = rec;
      voiceStartMsRef.current = Date.now();
      setVoiceSeconds(0);
      setIsRecordingVoice(true);
      setDraftKind('voice');

      if (settings.autoTranscribeVoiceStory !== false) {
        voiceStopTranscriptRef.current = startLiveVoiceTranscript(
          'ar-SA',
          (txt) => {
            voiceLiveTranscriptRef.current = txt;
            setVoiceTranscript(txt);
          }
        );
      }

      voiceTimerRef.current = window.setInterval(() => {
        setVoiceSeconds(Math.floor((Date.now() - voiceStartMsRef.current) / 1000));
      }, 400);

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
        voiceStopTranscriptRef.current?.();
        voiceStopTranscriptRef.current = null;
        voiceStreamRef.current?.getTracks().forEach((t) => t.stop());
        setIsRecordingVoice(false);
        const dur = Math.max(1, Math.round((Date.now() - voiceStartMsRef.current) / 1000));
        setVoiceDurationSec(dur);
        const blob = new Blob(voiceChunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            if (reader.result.length > 480000) {
              notify('التسجيل الصوتي طويل جداً — حاول تسجيل مقطع أقصر (أقل من 25 ثانية)');
              setVoiceAudioUrl(null);
            } else {
              setVoiceAudioUrl(reader.result);
              notify('تم تسجيل القصة الصوتية وجاهزة للنشر');
            }
          }
        };
        reader.readAsDataURL(blob);
      };
      rec.start();
    } catch {
      notify('تعذر الوصول للميكروفون لتسجيل القصة الصوتية');
      setIsRecordingVoice(false);
    }
  };

  const handlePublishStory = async () => {
    if (publishing) return;
    if (!currentUid) {
      notify('سجّل الدخول أولاً لنشر قصة حقيقية تظهر للمشاهدين');
      return;
    }
    const cleanText = draftText.trim();
    if (draftKind === 'text' && !cleanText && stickerMode === 'none') {
      notify('اكتب نص القصة أو أضف ملصقاً تفاعلياً أولاً');
      return;
    }
    if (draftKind === 'video') {
      notify('القصص السحابية الحقيقية تدعم النص والصور والصوت حالياً');
      return;
    }
    if (draftKind === 'image' && !draftMediaUrl) {
      notify('اختر صورة لنشر الحالة');
      return;
    }
    if (draftKind === 'voice' && !voiceAudioUrl) {
      notify('سجّل مقطعاً صوتياً أولاً لنشر قصة صوتية');
      return;
    }
    if (draftKind === 'image' && draftMediaUrl && draftMediaUrl.length > 430000) {
      notify('الصورة كبيرة جداً — اختر صورة أصغر حجماً (أقل من 320 كيلوبايت)');
      return;
    }

    const now = Date.now();
    const pollOptionsList =
      stickerMode === 'poll' && pollOpt1.trim() && pollOpt2.trim()
        ? [pollOpt1.trim(), pollOpt2.trim()]
        : undefined;
    const finalPollQuestion =
      pollOptionsList ? pollQuestion.trim() || cleanText || 'ما رأيك؟' : undefined;
    const quizOptionsList =
      stickerMode === 'quiz'
        ? [quizOpt1.trim(), quizOpt2.trim(), quizOpt3.trim()].filter(Boolean)
        : [];
    const finalQuizOptions = quizOptionsList.length >= 2 ? quizOptionsList : undefined;
    const finalQuizQuestion =
      finalQuizOptions ? quizQuestion.trim() || cleanText || 'اختبر معلوماتك!' : undefined;
    const finalQuestionPrompt =
      stickerMode === 'question' && questionPrompt.trim() ? questionPrompt.trim() : undefined;
    const finalCountdownTitle =
      stickerMode === 'countdown' && countdownTitle.trim() ? countdownTitle.trim() : undefined;
    const finalCountdownTargetMs = finalCountdownTitle
      ? now + Math.max(1, countdownHours) * 3600000
      : undefined;

    const finalText =
      cleanText ||
      voiceTranscript.trim() ||
      finalPollQuestion ||
      finalQuizQuestion ||
      finalQuestionPrompt ||
      finalCountdownTitle ||
      (draftKind === 'voice' ? 'قصة صوتية جديدة' : 'حالة جديدة');

    const mentions = Array.from(
      new Set((finalText.match(/@[\p{L}\p{N}_]+/gu) || []).map((m) => m.slice(1)))
    ).slice(0, 8);
    const hashtags = Array.from(
      new Set((finalText.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.slice(1)))
    ).slice(0, 8);

    const targetViewerIds =
      draftAudience === 'close_friends'
        ? settings.closeFriendIds
        : draftAudience === 'only_selected'
        ? settings.selectedViewerIds
        : undefined;
    const excludedViewerIds =
      draftAudience === 'except' ? settings.excludedUserIds : undefined;

    const publishPayload = {
      kind: (draftKind === 'image' && draftMediaUrl
        ? 'image'
        : draftKind === 'voice' && voiceAudioUrl
        ? 'voice'
        : 'text') as 'text' | 'image' | 'voice',
      text: finalText,
      themeGradient: getStoryTheme(draftThemeId).gradientClass.replace(/^bg-gradient-to-br\s+/, ''),
      themeId: draftThemeId,
      mediaUrl: draftKind === 'image' ? draftMediaUrl || undefined : undefined,
      audioUrl: draftKind === 'voice' ? voiceAudioUrl || undefined : undefined,
      audioDurationSec: draftKind === 'voice' ? voiceDurationSec || undefined : undefined,
      subtitleText: draftKind === 'voice' && voiceTranscript.trim() ? voiceTranscript.trim() : undefined,
      expiryHours: draftExpiryHours,
      audience: draftAudience,
      targetViewerIds,
      excludedViewerIds,
      replyPolicy: draftReplyPolicy,
      allowReactions: settings.allowReactions,
      allowReshare: settings.allowReshare,
      protectContent: draftProtect,
      showWatermark: settings.showAuthorWatermark,
      viewOnce: draftViewOnce,
      bgEffect: draftBgEffect,
      fontId: draftFontId,
      textAlign: draftTextAlign,
      textSize: draftTextSize,
      textAnim: settings.defaultTextAnimation,
      filter: draftFilter,
      moodEmoji: draftMood?.emoji,
      moodLabel: draftMood?.label,
      highlightAlbum: draftPinned || draftExpiryHours === 0 ? draftAlbum : undefined,
      pinnedHighlight: draftPinned || draftExpiryHours === 0,
      pollQuestion: finalPollQuestion,
      pollOptions: pollOptionsList,
      quizQuestion: finalQuizQuestion,
      quizOptions: finalQuizOptions,
      quizCorrectIndex: finalQuizOptions
        ? Math.min(quizCorrectIndex, finalQuizOptions.length - 1)
        : undefined,
      questionPrompt: finalQuestionPrompt,
      questionAllowAnon: questionAnon,
      countdownTitle: finalCountdownTitle,
      countdownTargetMs: finalCountdownTargetMs,
      mentions,
      hashtags,
      locationLabel: locationLabel.trim() || undefined,
      bookLabel: bookLabel.trim() || undefined,
      musicLabel: musicLabel.trim() || undefined,
      linkUrl: /^https?:\/\//i.test(linkUrl.trim()) ? linkUrl.trim() : undefined,
      durationSec: draftKind === 'voice' ? Math.max(7, voiceDurationSec + 2) : settings.slideDurationSec,
    };

    if (scheduleEnabled && scheduleAt && settings.allowScheduledStories !== false) {
      const targetMs = new Date(scheduleAt).getTime();
      if (Number.isFinite(targetMs) && targetMs > Date.now() + 15000) {
        const item: ScheduledStoryItem = {
          id: `sch_st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          publishAtMs: targetMs,
          createdAtMs: Date.now(),
          payload: publishPayload,
        };
        const nextQueue = [...scheduledStories, item].sort((a, b) => a.publishAtMs - b.publishAtMs);
        setScheduledStories(nextQueue);
        saveScheduledStories(currentUid, nextQueue);
        setCreateOpen(false);
        setDraftText('');
        setVoiceAudioUrl(null);
        setVoiceTranscript('');
        setScheduleEnabled(false);
        setScheduleAt('');
        notify('تمت جدولة القصة للنشر التلقائي في الموعد المحدد');
        return;
      }
    }

    setPublishing(true);
    try {
      await publishCloudStory({
        authorId: currentUid,
        authorName: currentUserName || 'عضو عاصم',
        authorPhoto: currentUserPhoto,
        ...publishPayload,
      });

      saveStoryDraft(null);
      setCreateOpen(false);
      setDraftText('');
      setDraftMediaUrl(null);
      setVoiceAudioUrl(null);
      setVoiceDurationSec(0);
      setVoiceTranscript('');
      setPollQuestion('');
      setPollOpt1('');
      setPollOpt2('');
      setQuizQuestion('');
      setQuizOpt1('');
      setQuizOpt2('');
      setQuizOpt3('');
      setQuizCorrectIndex(0);
      setQuestionPrompt('');
      setCountdownTitle('');
      setBookLabel('');
      setLocationLabel('');
      setMusicLabel('');
      setLinkUrl('');
      setDraftViewOnce(Boolean(settings.defaultViewOnce));
      triggerHaptic(settings.hapticFeedback, 18);
      notify(
        draftPinned || draftExpiryHours === 0
          ? `تم نشر قصتك الحقيقية وتثبيتها في ألبوم «${draftAlbum}»`
          : 'تم نشر قصتك الحقيقية في السحابة بنجاح'
      );
    } catch {
      notify('تعذر نشر القصة الآن — تحقق من اتصالك وصلاحية الحساب');
    } finally {
      setPublishing(false);
    }
  };

  const handleVoteQuiz = async (optionIdx: number) => {
    if (!activeCloudStory || !currentUid) {
      notify('سجّل الدخول أولاً للمشاركة في الاختبار');
      return;
    }
    try {
      await voteCloudStoryQuiz(activeCloudStory, currentUid, optionIdx);
      const isRight = optionIdx === (activeCloudStory.quizCorrectIndex ?? 0);
      triggerHaptic(settings.hapticFeedback, isRight ? 18 : 10);
      notify(isRight ? 'إجابة صحيحة! أحسنت' : 'إجابة خاطئة — حاول في الاختبار القادم');
    } catch {
      notify('تعذر تسجيل إجابتك الآن');
    }
  };

  const handlePublishScheduledStoryNow = async (item: ScheduledStoryItem) => {
    if (!currentUid) return;
    try {
      await publishCloudStory({
        authorId: currentUid,
        authorName: currentUserName || 'عضو عاصم',
        authorPhoto: currentUserPhoto,
        ...item.payload,
      });
      const next = scheduledStories.filter((s) => s.id !== item.id);
      setScheduledStories(next);
      saveScheduledStories(currentUid, next);
      notify('تم نشر القصة المجدولة الآن');
    } catch {
      notify('تعذر نشر القصة المجدولة الآن');
    }
  };

  const handleCancelScheduledStory = (id: string) => {
    if (!currentUid) return;
    const next = scheduledStories.filter((s) => s.id !== id);
    setScheduledStories(next);
    saveScheduledStories(currentUid, next);
    notify('تم إلغاء القصة المجدولة');
  };

  const handleReact = async (emoji: string) => {
    if (!activeStory || !activeCloudStory) return;
    if (!currentUid) {
      notify('سجّل الدخول أولاً للتفاعل مع القصص');
      return;
    }
    if (activeStory.allowReactions === false || !settings.allowReactions) {
      notify('التفاعلات معطّلة لهذه القصة');
      return;
    }
    triggerHaptic(settings.hapticFeedback, 10);
    const id = ++burstSeq.current;
    setBursts((prev) => [...prev, { id, emoji, leftPct: 22 + Math.random() * 56 }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1200);
    try {
      await reactToCloudStory(
        activeCloudStory,
        { uid: currentUid, name: currentUserName || 'عضو عاصم' },
        emoji
      );
    } catch {
      notify('تعذر تسجيل التفاعل الآن');
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!activeStory?.poll || !activeCloudStory) return;
    if (!currentUid) {
      notify('سجّل الدخول أولاً للتصويت');
      return;
    }
    if (!settings.allowStickerVotes) {
      notify('التصويت في الملصقات معطّل من الإعدادات');
      return;
    }
    const idx = Number(optionId);
    if (!Number.isInteger(idx) || idx < 0) return;
    triggerHaptic(settings.hapticFeedback, 15);
    try {
      await voteCloudStoryPoll(activeCloudStory, currentUid, idx);
      notify('تم حفظ تصويتك الحقيقي');
    } catch {
      notify('تعذر تسجيل التصويت الآن');
    }
  };

  const handleAnswerQuestionBox = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = questionAnswerText.trim();
    if (!clean || !activeStory?.questionBox || !activeCloudStory) return;
    if (!currentUid) {
      notify('سجّل الدخول لإرسال إجابتك');
      return;
    }
    if (settings.filterReplies && containsBlockedReplyKeyword(clean, settings.blockedReplyKeywords)) {
      notify('تم حجب النص لأنه يحتوي على كلمة محظورة في إعدادات الحماية');
      return;
    }
    try {
      await submitCloudStoryQuestion(
        activeCloudStory,
        { uid: currentUid, name: currentUserName || 'عضو عاصم' },
        clean,
        questionSendAnon && activeStory.questionBox.allowAnonymous
      );
      setQuestionAnswerText('');
      triggerHaptic(settings.hapticFeedback, 12);
      notify('تم إرسال إجابتك لصاحب القصة بنجاح');
    } catch {
      notify('تعذر إرسال الإجابة الآن');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || !activeStory || !activeCloudStory) return;
    if (!currentUid) {
      notify('سجّل الدخول أولاً لإرسال رد');
      return;
    }
    if (activeStory.replyPolicy === 'none') {
      notify('الردود مغلقة لهذه القصة');
      return;
    }
    if (activeStory.replyPolicy === 'friends' && !activeStory.isOwn && !friendIds.has(activeCloudStory.authorId)) {
      notify('صاحب القصة قصر الردود على الأصدقاء فقط');
      return;
    }
    if (settings.filterReplies && containsBlockedReplyKeyword(clean, settings.blockedReplyKeywords)) {
      notify('تم حجب الرد لأنه يحتوي على كلمة محظورة في إعداداتك');
      return;
    }
    try {
      await replyToCloudStory(
        activeCloudStory,
        { uid: currentUid, name: currentUserName || 'عضو عاصم' },
        clean
      );
      setReplyText('');
      notify('تم إرسال ردك الحقيقي على القصة');
    } catch {
      notify('تعذر إرسال الرد الآن');
    }
  };

  const handleToggleHighlight = async (storyId: string) => {
    const raw = cloudById.get(storyId);
    if (!raw || raw.authorId !== currentUid) {
      notify('يمكن لصاحب القصة فقط تثبيتها في أبرز القصص');
      return;
    }
    const nextPinned = !raw.pinnedHighlight;
    try {
      await updateCloudStoryPrivacy(storyId, {
        pinnedHighlight: nextPinned,
        highlightAlbum: nextPinned ? settings.defaultHighlightAlbum : raw.highlightAlbum || '',
        expiresAtMs: nextPinned
          ? Date.now() + 365 * 24 * 60 * 60 * 1000
          : Date.now() + Math.max(1, settings.defaultExpiryHours || 24) * 3600000,
      });
      notify(nextPinned ? `تم تثبيت القصة في ألبوم «${settings.defaultHighlightAlbum}»` : 'تم إلغاء تثبيت القصة');
    } catch {
      notify('تعذر تحديث التثبيت الآن');
    }
  };

  const handleUpdateActiveStoryPrivacy = async (
    patch: Partial<Pick<CloudStoryDoc, 'audience' | 'replyPolicy' | 'protectContent'>>
  ) => {
    if (!activeCloudStory || activeCloudStory.authorId !== currentUid) return;
    try {
      await updateCloudStoryPrivacy(activeCloudStory.id, patch);
      notify('تم تحديث خصوصية القصة في السحابة فوراً');
    } catch {
      notify('تعذر تحديث الإعداد الآن');
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    const raw = cloudById.get(storyId);
    if (!raw || raw.authorId !== currentUid) return;
    if (settings.confirmBeforeDelete && confirmDeleteId !== storyId) {
      setConfirmDeleteId(storyId);
      notify('اضغط مرة أخرى لتأكيد حذف القصة');
      return;
    }
    try {
      await deleteCloudStory(storyId);
      setConfirmDeleteId(null);
      setViewerIndex(null);
      notify('تم حذف القصة نهائياً من السحابة');
    } catch {
      notify('تعذر حذف القصة الآن');
    }
  };

  const handleCopyQuote = () => {
    navigator.clipboard?.writeText(`«${currentQuote.text}» — ${currentQuote.author}`);
    notify('تم نسخ الاقتباس اليومي');
  };

  const ownCount = useMemo(() => stories.filter((s) => s.isOwn).length, [stories]);
  const surfaceCls = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/80 border-purple-400/30';

  const ringClass = STORY_RING_CLASSES[settings.ringStyle] || STORY_RING_CLASSES.gradient;

  const modals = (
    <>
      {localToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[170] px-4 py-2 rounded-2xl bg-slate-950/95 border border-cyan-400/60 text-xs font-extrabold text-white shadow-[0_12px_34px_rgba(0,0,0,0.6)] pointer-events-none">
          {localToast}
        </div>
      )}

      <StorySettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSettings}
        onReset={resetSettings}
        onImport={importSettings}
        registeredUsers={registeredUsers}
        currentUid={currentUid}
        stories={stories}
        onToast={notify}
      />

      <PostPublishPrivacyModal
        open={privacyModalOpen}
        story={activeCloudStory || null}
        onClose={() => setPrivacyModalOpen(false)}
        onSave={async (patch) => {
          if (!activeCloudStory) return;
          try {
            await updateCloudStoryPrivacy(activeCloudStory.id, patch);
            notify('تم تحديث خصوصية القصة بنجاح');
          } catch {
            notify('تعذر تحديث الخصوصية الآن');
          }
        }}
      />

      <StoryInsightsProModal
        open={insightsProOpen}
        story={activeCloudStory || null}
        onClose={() => setInsightsProOpen(false)}
        onReshareAnswer={(answerText, prompt) => {
          setInsightsProOpen(false);
          setViewerIndex(null);
          openCreateModal(`«${answerText}»\n— رداً على: ${prompt}`, 'golden-phoenix');
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handlePickMedia}
        className="hidden"
      />

      {/* ADVANCED CREATE STORY MODAL */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[125] bg-black/82 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4"
          onClick={closeCreateModal}
        >
          <div
            dir="rtl"
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto cosmic-scroll rounded-3xl bg-slate-950 border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-cyan-500 flex items-center justify-center text-white">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                    استوديو إنشاء القصة أو الحالة
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    تصميم · استطلاعات · أسئلة · عد تنازلي · خصوصية دقيقة
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="w-9 h-9 rounded-xl bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="إعدادات القصة"
                  title="فتح إعدادات القصة"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="w-9 h-9 rounded-xl bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Kind Tabs */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftKind('text');
                  setDraftMediaUrl(null);
                }}
                className={`min-h-[40px] rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 border cursor-pointer ${
                  draftKind === 'text'
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>نصية</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`min-h-[40px] rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 border cursor-pointer ${
                  draftKind === 'image'
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>صورة</span>
              </button>
              <button
                type="button"
                onClick={() => void startVoiceStoryRecording()}
                className={`min-h-[40px] rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 border cursor-pointer ${
                  draftKind === 'voice' || isRecordingVoice
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {isRecordingVoice ? <Square className="w-3 h-3 fill-current" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{isRecordingVoice ? `إيقاف ${voiceSeconds}ث` : 'صوتية'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`min-h-[40px] rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 border cursor-pointer ${
                  draftKind === 'video'
                    ? 'bg-amber-400 border-amber-200 text-slate-950'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>فيديو</span>
              </button>
            </div>

            {/* Live Stage Preview */}
            <div
              className={`relative rounded-3xl overflow-hidden min-h-[210px] flex flex-col items-center justify-center p-5 border border-white/15 ${
                getStoryTheme(draftThemeId).gradientClass
              }`}
              style={{
                filter: STORY_FILTER_CSS[draftFilter].css,
                backgroundImage: getBgEffectStyle(draftBgEffect),
                backgroundSize: getBgEffectSize(draftBgEffect),
              }}
            >
              <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2 z-10 pointer-events-none">
                {draftMood ? (
                  <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-[11px] font-bold text-white flex items-center gap-1">
                    <span>{draftMood.emoji}</span>
                    <span>{draftMood.label}</span>
                  </span>
                ) : (
                  <span />
                )}
                <span className="px-2 py-0.5 rounded-full bg-black/45 text-[10px] font-bold text-white/90">
                  {STORY_AUDIENCE_META[draftAudience].shortLabel} ·{' '}
                  {draftPinned || draftExpiryHours === 0 ? 'مثبّتة' : `${draftExpiryHours}س`}
                </span>
              </div>

              {draftKind === 'image' && draftMediaUrl ? (
                <>
                  <img
                    src={draftMediaUrl}
                    alt="معاينة الحالة"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  {draftText.trim() && (
                    <div className="relative z-10 mt-auto w-full rounded-2xl bg-black/60 backdrop-blur-sm p-2.5 text-sm font-bold text-white text-center">
                      {draftText}
                    </div>
                  )}
                </>
              ) : draftKind === 'voice' ? (
                <div className="relative z-10 w-full max-w-sm space-y-2.5 text-center">
                  {isRecordingVoice ? (
                    <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/50 p-3 space-y-1">
                      <p className="text-xs font-extrabold text-emerald-200 animate-pulse">
                        جاري تسجيل قصتك الصوتية... {voiceSeconds} ثانية
                      </p>
                      {voiceTranscript && (
                        <p className="text-[11px] text-white/90">«{voiceTranscript}»</p>
                      )}
                    </div>
                  ) : voiceAudioUrl ? (
                    <div className="space-y-2">
                      <ChatAudioMessage
                        src={voiceAudioUrl}
                        durationSec={voiceDurationSec}
                        isMine={true}
                        transcript={voiceTranscript || undefined}
                      />
                      <button
                        type="button"
                        onClick={() => void startVoiceStoryRecording()}
                        className="text-[11px] font-bold text-amber-200 hover:underline cursor-pointer"
                      >
                        إعادة التسجيل الصوتي
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startVoiceStoryRecording()}
                      className="mx-auto px-4 py-2.5 rounded-2xl bg-emerald-500 text-slate-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      <span>اضغط لبدء التسجيل الصوتي</span>
                    </button>
                  )}
                </div>
              ) : draftKind === 'video' && draftMediaUrl ? (
                <video
                  src={draftMediaUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="relative z-10 max-h-52 rounded-2xl w-full object-contain bg-black"
                />
              ) : (
                <textarea
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  maxLength={320}
                  rows={4}
                  placeholder="اكتب حالتك، اقتباسك، أو سؤالك للجمهور هنا..."
                  className={`w-full bg-transparent text-white placeholder:text-white/55 leading-relaxed outline-none resize-none ${
                    STORY_FONT_CLASSES[draftFontId]
                  } ${STORY_TEXT_SIZE_CLASSES[draftTextSize]} ${
                    draftTextAlign === 'right'
                      ? 'text-right'
                      : draftTextAlign === 'left'
                      ? 'text-left'
                      : 'text-center'
                  }`}
                />
              )}
            </div>

            {/* AI Polish + Media Caption */}
            <div className="flex flex-wrap items-center gap-2">
              {draftKind !== 'text' && (
                <input
                  type="text"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  maxLength={180}
                  placeholder="تعليق اختياري مع الصورة أو الفيديو..."
                  className="flex-1 min-w-[200px] rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              )}
              <button
                type="button"
                disabled={aiPolishing}
                onClick={() => void handleAiPolishStory()}
                className="min-h-[38px] px-3 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/45 text-xs font-bold text-fuchsia-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{aiPolishing ? 'جاري التحسين...' : 'صقل بالذكاء الاصطناعي'}</span>
              </button>
            </div>

            {/* Interactive Stickers Bar */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-300 block">ملصقات تفاعلية ذكية</span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['none', 'بدون ملصق', Sparkles],
                    ['poll', 'استطلاع رأي', BarChart3],
                    ['quiz', 'اختبار Quiz', Award],
                    ['question', 'صندوق أسئلة', HelpCircle],
                    ['countdown', 'عد تنازلي', Timer],
                    ['meta', 'كتاب / مكان / رابط', BookOpen],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStickerMode(id)}
                    className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                      stickerMode === id
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {stickerMode === 'poll' && (
                <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 grid sm:grid-cols-3 gap-2">
                  <input
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="سؤال الاستطلاع..."
                    className="sm:col-span-3 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    value={pollOpt1}
                    onChange={(e) => setPollOpt1(e.target.value)}
                    placeholder="الخيار الأول (مثلاً: نعم)"
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    value={pollOpt2}
                    onChange={(e) => setPollOpt2(e.target.value)}
                    placeholder="الخيار الثاني (مثلاً: لا)"
                    className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              )}

              {stickerMode === 'quiz' && (
                <div className="rounded-2xl bg-slate-900/75 border border-amber-400/25 p-3 space-y-2">
                  <input
                    value={quizQuestion}
                    onChange={(e) => setQuizQuestion(e.target.value)}
                    placeholder="سؤال الاختبار التفاعلي (Quiz)..."
                    className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  {[
                    [quizOpt1, setQuizOpt1, 'الخيار الأول'],
                    [quizOpt2, setQuizOpt2, 'الخيار الثاني'],
                    [quizOpt3, setQuizOpt3, 'الخيار الثالث (اختياري)'],
                  ].map(([val, setter, ph], idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="quizCorrect"
                        checked={quizCorrectIndex === idx}
                        onChange={() => setQuizCorrectIndex(idx)}
                        className="accent-emerald-400 shrink-0"
                        title="الإجابة الصحيحة"
                      />
                      <input
                        value={val as string}
                        onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                        placeholder={ph as string}
                        className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                  ))}
                  <p className="text-[10px] text-emerald-300">اختر الدائرة بجانب الإجابة الصحيحة.</p>
                </div>
              )}

              {stickerMode === 'question' && (
                <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 space-y-2">
                  <input
                    value={questionPrompt}
                    onChange={(e) => setQuestionPrompt(e.target.value)}
                    placeholder="عنوان صندوق الأسئلة (مثلاً: اسألني أي شيء عن القراءة)..."
                    className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={questionAnon}
                      onChange={(e) => setQuestionAnon(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    <span>السماح بإرسال إجابات مجهولة الاسم</span>
                  </label>
                </div>
              )}

              {stickerMode === 'countdown' && (
                <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 grid sm:grid-cols-[1fr_140px] gap-2">
                  <input
                    value={countdownTitle}
                    onChange={(e) => setCountdownTitle(e.target.value)}
                    placeholder="اسم الحدث (مثلاً: إطلاق الفصل الخامس)..."
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={countdownHours}
                    onChange={(e) => setCountdownHours(Math.max(1, Number(e.target.value) || 1))}
                    placeholder="بعد كم ساعة"
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none tabular-nums"
                  />
                </div>
              )}

              {stickerMode === 'meta' && (
                <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3 grid sm:grid-cols-2 gap-2">
                  <input
                    value={bookLabel}
                    onChange={(e) => setBookLabel(e.target.value)}
                    placeholder="اسم الكتاب أو الفصل الحالي"
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="الموقع / المدينة (اختياري)"
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    value={musicLabel}
                    onChange={(e) => setMusicLabel(e.target.value)}
                    placeholder="الأجواء الصوتية / مقطع (اختياري)"
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="رابط مرفق https://..."
                    className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              )}
            </div>

            {/* Styling Controls */}
            {draftKind === 'text' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(['cairo', 'amiri', 'tajawal'] as StoryFontId[]).map((fid) => (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => setDraftFontId(fid)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          draftFontId === fid
                            ? 'bg-purple-500/35 border-purple-300 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        {fid === 'cairo' ? 'حديث' : fid === 'amiri' ? 'أدبي' : 'ناعم'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['right', AlignRight],
                        ['center', AlignCenter],
                        ['left', AlignLeft],
                      ] as const
                    ).map(([al, Icon]) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => setDraftTextAlign(al)}
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                          draftTextAlign === al
                            ? 'bg-cyan-500/30 border-cyan-300 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                        aria-label={al}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['sm', 'md', 'lg', 'xl'] as StoryTextSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setDraftTextSize(sz)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          draftTextSize === sz
                            ? 'bg-white text-slate-950 border-white'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        {sz.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {STORY_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDraftThemeId(t.id)}
                      title={t.label}
                      className={`w-8 h-8 rounded-xl shrink-0 border-2 cursor-pointer transition-transform ${t.gradientClass} ${
                        draftThemeId === t.id ? 'border-white scale-110' : 'border-white/15 opacity-80'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(STORY_BG_EFFECT_META) as StoryBgEffect[]).map((fx) => (
                    <button
                      key={fx}
                      type="button"
                      onClick={() => setDraftBgEffect(fx)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        draftBgEffect === fx
                          ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100'
                          : 'bg-slate-900 border-white/10 text-slate-400'
                      }`}
                    >
                      {STORY_BG_EFFECT_META[fx]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Privacy, Expiry & Reply Policy per story */}
            <div className="grid sm:grid-cols-3 gap-2 rounded-2xl bg-slate-900/60 border border-white/10 p-3">
              <label className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 block">الجمهور</span>
                <select
                  value={draftAudience}
                  onChange={(e) => setDraftAudience(e.target.value as StoryAudience)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                >
                  {(Object.keys(STORY_AUDIENCE_META) as StoryAudience[]).map((a) => (
                    <option key={a} value={a}>
                      {STORY_AUDIENCE_META[a].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 block">مدة الاختفاء</span>
                <select
                  value={draftExpiryHours}
                  onChange={(e) => setDraftExpiryHours(Number(e.target.value) as StoryExpiryOption)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                >
                  {STORY_EXPIRY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 block">الردود</span>
                <select
                  value={draftReplyPolicy}
                  onChange={(e) => setDraftReplyPolicy(e.target.value as StoryReplyPolicy)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                >
                  {(Object.keys(STORY_REPLY_POLICY_META) as StoryReplyPolicy[]).map((pol) => (
                    <option key={pol} value={pol}>
                      {STORY_REPLY_POLICY_META[pol].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftProtect}
                  onChange={(e) => setDraftProtect(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>حماية من النسخ</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftPinned}
                  onChange={(e) => setDraftPinned(e.target.checked)}
                  className="accent-fuchsia-400"
                />
                <span>تثبيت في الأبرز</span>
              </label>

              {draftPinned && (
                <select
                  value={draftAlbum}
                  onChange={(e) => setDraftAlbum(e.target.value)}
                  className="rounded-xl bg-slate-950 border border-fuchsia-400/40 px-2.5 py-1.5 text-xs text-white outline-none"
                >
                  {settings.customHighlightAlbums.map((alb) => (
                    <option key={alb} value={alb}>
                      ألبوم: {alb}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Mood Selector */}
            <div className="flex flex-wrap gap-1.5">
              {STORY_MOODS.map((m) => {
                const active = draftMood?.label === m.label;
                return (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => setDraftMood(active ? null : m)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      active
                        ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* View-Once & Schedule Publish Bar */}
            <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <label className="flex items-center gap-2 text-amber-200 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftViewOnce}
                  onChange={(e) => setDraftViewOnce(e.target.checked)}
                  className="accent-amber-400"
                />
                <EyeOff className="w-3.5 h-3.5" />
                <span>مشاهدة لمرة واحدة فقط</span>
              </label>

              {settings.allowScheduledStories !== false && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-purple-200 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scheduleEnabled}
                      onChange={(e) => setScheduleEnabled(e.target.checked)}
                      className="accent-purple-400"
                    />
                    <Clock className="w-3.5 h-3.5" />
                    <span>جدولة النشر</span>
                  </label>
                  {scheduleEnabled && (
                    <input
                      type="datetime-local"
                      value={scheduleAt}
                      onChange={(e) => setScheduleAt(e.target.value)}
                      className="rounded-xl bg-slate-950 border border-purple-400/40 px-2.5 py-1 text-[11px] text-white outline-none"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Publish Footer */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeCreateModal}
                className="min-h-[42px] px-4 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishStory()}
                className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {publishing
                    ? 'جاري النشر...'
                    : scheduleEnabled && scheduleAt
                    ? 'جدولة القصة'
                    : 'نشر القصة الآن'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN ADVANCED STORY VIEWER */}
      {viewerIndex !== null && activeStory && (
        <div
          className="fixed inset-0 z-[130] bg-black/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
          onClick={() => setViewerIndex(null)}
        >
          <div
            className={`relative w-full max-w-md h-[88vh] max-h-[780px] rounded-3xl overflow-hidden border border-white/20 shadow-[0_30px_100px_rgba(0,0,0,0.9)] flex flex-col ${
              getStoryTheme(activeStory.themeId).gradientClass
            } ${activeStory.protectContent ? 'select-none' : ''}`}
            style={{
              filter: STORY_FILTER_CSS[activeStory.filter || settings.defaultFilter].css,
              backgroundImage: getBgEffectStyle(activeStory.bgEffect || 'none'),
              backgroundSize: getBgEffectSize(activeStory.bgEffect || 'none'),
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={() => settings.holdToPause && setPaused(true)}
            onPointerUp={() => settings.holdToPause && setPaused(false)}
            onTouchStart={(e) => {
              if (settings.enableSwipeGestures === false) return;
              const t = e.touches[0];
              if (t) viewerSwipeStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              if (settings.enableSwipeGestures === false || !viewerSwipeStartRef.current) return;
              const t = e.changedTouches[0];
              if (!t) return;
              const dx = t.clientX - viewerSwipeStartRef.current.x;
              const dy = Math.abs(t.clientY - viewerSwipeStartRef.current.y);
              viewerSwipeStartRef.current = null;
              if (Math.abs(dx) > 55 && dy < 45) {
                if (dx > 0) {
                  if (viewerIndex < visibleStories.length - 1) openStory(viewerIndex + 1);
                  else setViewerIndex(null);
                } else if (viewerIndex > 0) {
                  openStory(viewerIndex - 1);
                }
              }
            }}
          >
            {/* Floating Reactions */}
            <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
              {bursts.map((b) => (
                <span
                  key={b.id}
                  style={{ left: `${b.leftPct}%` }}
                  className="absolute bottom-24 text-3xl animate-bounce"
                >
                  {b.emoji}
                </span>
              ))}
            </div>

            {/* Progress Bars */}
            <div className="relative z-20 flex items-center gap-1 px-3 pt-3">
              {visibleStories.map((s, i) => (
                <div key={s.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full bg-white transition-[width] duration-75"
                    style={{
                      width:
                        i < viewerIndex
                          ? '100%'
                          : i === viewerIndex
                          ? `${activeStory.kind === 'video' ? 100 : progress}%`
                          : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="relative z-20 flex items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${ringClass} p-[2px] shrink-0`}>
                  <div className="w-full h-full rounded-full bg-slate-950 overflow-hidden flex items-center justify-center text-xs font-extrabold text-white">
                    {activeStory.authorPhoto ? (
                      <img src={activeStory.authorPhoto} alt={activeStory.authorName} className="w-full h-full object-cover" />
                    ) : (
                      activeStory.authorName.slice(0, 1)
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-white truncate">{activeStory.authorName}</span>
                    {activeStory.audience === 'close_friends' && (
                      <span className="text-[10px] font-bold text-emerald-300">· المقربون</span>
                    )}
                    {activeStory.protectContent && <Lock className="w-3 h-3 text-amber-300" />}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-white/80">
                    {settings.showTimestamp && <span>{formatStoryTimeAgo(activeStory.createdAtMs)}</span>}
                    {settings.showViewReceipts && settings.showViewCount && (
                      <span className="flex items-center gap-0.5 tabular-nums">
                        <Eye className="w-3 h-3" /> {activeStory.views}
                      </span>
                    )}
                    {settings.showExpiryTimer && (
                      <span className="tabular-nums">
                        {formatStoryRemaining(activeStory.expiresAtMs, activeStory.pinnedHighlight)}
                      </span>
                    )}
                    {settings.stealthView && (
                      <span className="flex items-center gap-0.5 text-emerald-300">
                        <EyeOff className="w-3 h-3" /> تخفي
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {activeStory.kind === 'text' && activeStory.text && (
                  <button
                    type="button"
                    onClick={() => speakStoryTextArabic(activeStory.text)}
                    className="w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer"
                    aria-label="قراءة صوتية"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer"
                  aria-label={paused ? 'تشغيل' : 'إيقاف مؤقت'}
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                {settings.showInlineInsights && (
                  <button
                    type="button"
                    onClick={() => setShowInsightsSheet((v) => !v)}
                    className="w-8 h-8 rounded-full bg-black/40 text-cyan-200 flex items-center justify-center cursor-pointer"
                    aria-label="إحصائيات القصة"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleToggleHighlight(activeStory.id)}
                  className={`w-8 h-8 rounded-full bg-black/40 flex items-center justify-center cursor-pointer ${
                    activeStory.pinnedHighlight ? 'text-amber-300' : 'text-white'
                  }`}
                  aria-label="تثبيت في الأبرز"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer"
                  aria-label="إعدادات القصة"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
                {activeStory.isOwn && settings.allowPostPublishPrivacyEdit !== false && (
                  <button
                    type="button"
                    onClick={() => setPrivacyModalOpen(true)}
                    className="w-8 h-8 rounded-full bg-black/40 text-emerald-300 flex items-center justify-center cursor-pointer"
                    aria-label="تعديل الخصوصية"
                    title="تعديل خصوصية القصة بعد النشر"
                  >
                    <Shield className="w-3.5 h-3.5" />
                  </button>
                )}
                {activeStory.isOwn && (
                  <button
                    type="button"
                    onClick={() => setInsightsProOpen(true)}
                    className="w-8 h-8 rounded-full bg-black/40 text-amber-300 flex items-center justify-center cursor-pointer"
                    aria-label="التحليلات التفصيلية"
                    title="التحليلات التفصيلية ونسبة الإكمال"
                  >
                    <Award className="w-3.5 h-3.5" />
                  </button>
                )}
                {activeStory.isOwn && (
                  <button
                    type="button"
                    onClick={() => handleDeleteStory(activeStory.id)}
                    className="w-8 h-8 rounded-full bg-rose-500/40 text-rose-100 flex items-center justify-center cursor-pointer"
                    aria-label="حذف القصة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewerIndex(null)}
                  className="w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Stage */}
            <div className="relative flex-1 flex flex-col items-center justify-center px-5 text-center overflow-y-auto cosmic-scroll gap-3">
              {/* Optional Invisible Tap Zones */}
              {settings.tapZonesEnabled && !showInsightsSheet && (
                <>
                  <button
                    type="button"
                    aria-label="القصة السابقة"
                    onClick={() => viewerIndex > 0 && openStory(viewerIndex - 1)}
                    className="absolute right-0 top-0 bottom-0 w-1/4 z-10 cursor-pointer bg-transparent"
                  />
                  <button
                    type="button"
                    aria-label="القصة التالية"
                    onClick={() => {
                      if (viewerIndex < visibleStories.length - 1) openStory(viewerIndex + 1);
                      else setViewerIndex(null);
                    }}
                    className="absolute left-0 top-0 bottom-0 w-1/4 z-10 cursor-pointer bg-transparent"
                  />
                </>
              )}

              {/* Metadata Sticker Pills */}
              {(activeStory.bookLabel || activeStory.locationLabel || activeStory.musicLabel || activeStory.moodLabel) && (
                <div className="relative z-20 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-white/95">
                  {settings.showMoodBadge && activeStory.moodLabel && (
                    <span className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md">
                      {activeStory.moodEmoji} {activeStory.moodLabel}
                    </span>
                  )}
                  {activeStory.bookLabel && (
                    <span className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md flex items-center gap-1">
                      <BookOpen className="w-3 h-3 text-amber-300" />
                      {activeStory.bookLabel}
                    </span>
                  )}
                  {activeStory.locationLabel && (
                    <span className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-cyan-300" />
                      {activeStory.locationLabel}
                    </span>
                  )}
                  {activeStory.musicLabel && (
                    <span className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md flex items-center gap-1">
                      <Music className="w-3 h-3 text-fuchsia-300" />
                      {activeStory.musicLabel}
                    </span>
                  )}
                </div>
              )}

              {activeStory.kind === 'image' && activeStory.mediaUrl ? (
                <>
                  <img
                    src={activeStory.mediaUrl}
                    alt={activeStory.text || activeStory.authorName}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  {activeStory.text && (
                    <div className="relative z-20 mt-auto mb-2 w-full rounded-2xl bg-black/60 backdrop-blur-md p-3 text-sm font-bold text-white leading-relaxed">
                      {activeStory.text}
                    </div>
                  )}
                </>
              ) : activeStory.kind === 'voice' && activeStory.audioUrl ? (
                <div className="relative z-20 w-full max-w-xs space-y-2.5">
                  <div className="rounded-3xl bg-black/55 backdrop-blur-md border border-emerald-400/35 p-4 space-y-2.5">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-emerald-300">
                      <Mic className="w-4 h-4" />
                      <span>قصة صوتية</span>
                    </div>
                    <ChatAudioMessage
                      src={activeStory.audioUrl}
                      durationSec={activeStory.audioDurationSec || 0}
                      isMine={Boolean(activeStory.isOwn)}
                      transcript={
                        settings.showSubtitlesByDefault !== false
                          ? activeStory.subtitleText
                          : undefined
                      }
                    />
                  </div>
                  {activeStory.text && activeStory.text !== 'قصة صوتية جديدة' && (
                    <p className="text-xs font-bold text-white bg-black/45 rounded-xl p-2">
                      {activeStory.text}
                    </p>
                  )}
                </div>
              ) : activeStory.kind === 'video' && activeStory.mediaUrl ? (
                <div className="relative z-20 w-full space-y-2">
                  <video
                    src={activeStory.mediaUrl}
                    controls
                    autoPlay={!settings.dataSaver}
                    muted={settings.muteVideoByDefault}
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[48vh] rounded-2xl bg-black"
                  />
                  {activeStory.text && (
                    <p className="text-xs font-bold text-white bg-black/45 rounded-xl p-2">
                      {activeStory.text}
                    </p>
                  )}
                </div>
              ) : (
                <p
                  className={`relative z-20 text-white leading-[1.75] whitespace-pre-wrap ${
                    settings.highContrastText ? 'drop-shadow-[0_4px_16px_rgba(0,0,0,0.65)]' : ''
                  } ${STORY_FONT_CLASSES[activeStory.fontId || 'cairo']} ${
                    STORY_TEXT_SIZE_CLASSES[activeStory.textSize || settings.defaultTextSize]
                  } ${
                    (activeStory.textAlign || settings.defaultTextAlign) === 'right'
                      ? 'text-right'
                      : (activeStory.textAlign || settings.defaultTextAlign) === 'left'
                      ? 'text-left'
                      : 'text-center'
                  }`}
                >
                  {activeStory.text}
                </p>
              )}

              {/* Interactive Poll Sticker */}
              {activeStory.poll && (
                <div className="relative z-20 w-full max-w-xs rounded-2xl bg-black/55 backdrop-blur-md border border-white/20 p-3 space-y-2 text-right">
                  <p className="text-xs font-extrabold text-white">{activeStory.poll.question}</p>
                  {(() => {
                    const total = activeStory.poll.options.reduce((s, o) => s + o.votes, 0) || 1;
                    return activeStory.poll.options.map((opt) => {
                      const pct = Math.round((opt.votes / total) * 100);
                      const voted = activeStory.poll?.userVotedId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleVotePoll(opt.id)}
                          className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-xs font-bold text-white flex items-center justify-between cursor-pointer ${
                            voted ? 'border-cyan-300' : 'border-white/20'
                          }`}
                        >
                          <span
                            className={`absolute inset-y-0 right-0 ${
                              voted ? 'bg-cyan-500/45' : 'bg-white/15'
                            } transition-[width]`}
                            style={{ width: activeStory.poll?.userVotedId ? `${pct}%` : '0%' }}
                          />
                          <span className="relative z-10">{opt.text}</span>
                          {activeStory.poll?.userVotedId && (
                            <span className="relative z-10 tabular-nums">{pct}%</span>
                          )}
                        </button>
                      );
                    });
                  })()}
                </div>
              )}

              {/* Interactive Quiz Sticker */}
              {activeStory.quiz && (
                <div className="relative z-20 w-full max-w-xs rounded-2xl bg-black/60 backdrop-blur-md border border-amber-300/35 p-3 space-y-2 text-right">
                  <p className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" />
                    <span>{activeStory.quiz.question}</span>
                  </p>
                  {(() => {
                    const userChoice = currentUid ? activeStory.quiz?.votes[currentUid] : undefined;
                    const answered = typeof userChoice === 'number';
                    return activeStory.quiz.options.map((opt, idx) => {
                      const isCorrect = idx === activeStory.quiz?.correctIndex;
                      const isPicked = userChoice === idx;
                      const cls = answered
                        ? isCorrect
                          ? 'bg-emerald-500/40 border-emerald-300 text-white'
                          : isPicked
                          ? 'bg-rose-500/40 border-rose-300 text-white'
                          : 'bg-white/10 border-white/15 text-white/75'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-white';
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handleVoteQuiz(idx)}
                          className={`w-full rounded-xl border px-3 py-2 text-xs font-bold flex items-center justify-between cursor-pointer ${cls}`}
                        >
                          <span>{opt}</span>
                          {answered && isCorrect && <span>✓</span>}
                          {answered && isPicked && !isCorrect && <span>✗</span>}
                        </button>
                      );
                    });
                  })()}
                </div>
              )}

              {/* Interactive Question Box Sticker */}
              {activeStory.questionBox && (
                <form
                  onSubmit={handleAnswerQuestionBox}
                  className="relative z-20 w-full max-w-xs rounded-2xl bg-black/55 backdrop-blur-md border border-white/20 p-3 space-y-2 text-right"
                >
                  <p className="text-xs font-extrabold text-white">{activeStory.questionBox.prompt}</p>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={questionAnswerText}
                      onFocus={() => setPaused(true)}
                      onBlur={() => setPaused(false)}
                      onChange={(e) => setQuestionAnswerText(e.target.value)}
                      placeholder="اكتب إجابتك هنا..."
                      className="flex-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs text-white placeholder:text-white/60 outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      إرسال
                    </button>
                  </div>
                  {activeStory.questionBox.allowAnonymous && (
                    <label className="flex items-center gap-1.5 text-[10px] text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={questionSendAnon}
                        onChange={(e) => setQuestionSendAnon(e.target.checked)}
                        className="accent-emerald-400"
                      />
                      <span>إرسال كـ مجهول</span>
                    </label>
                  )}
                </form>
              )}

              {/* Countdown Sticker */}
              {activeStory.countdown && (
                <div className="relative z-20 w-full max-w-xs rounded-2xl bg-black/55 backdrop-blur-md border border-amber-300/40 p-3 text-center space-y-1">
                  <span className="text-[11px] font-bold text-amber-200 flex items-center justify-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {activeStory.countdown.title}
                  </span>
                  <span className="text-xl font-extrabold text-white tabular-nums tracking-wider block">
                    {formatCountdownLabel(activeStory.countdown.targetMs)}
                  </span>
                </div>
              )}

              {/* Link Sticker */}
              {activeStory.linkUrl && (
                <a
                  href={activeStory.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordStoryLinkClick(activeStory.id)}
                  className="relative z-20 px-3.5 py-2 rounded-xl bg-white/95 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>فتح الرابط المرفق</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              {activeStory.showWatermark && (
                <span className="relative z-20 text-[10px] text-white/60">© {activeStory.authorName}</span>
              )}

              {/* Arrows */}
              {viewerIndex > 0 && (
                <button
                  type="button"
                  onClick={() => openStory(viewerIndex - 1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer"
                  aria-label="السابقة"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
              {viewerIndex < visibleStories.length - 1 && (
                <button
                  type="button"
                  onClick={() => openStory(viewerIndex + 1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer"
                  aria-label="التالية"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Inline Real Insights & Owner Quick Controls Drawer */}
            {showInsightsSheet && (
              <div className="relative z-30 bg-slate-950/95 border-t border-white/15 p-3.5 space-y-3 text-right max-h-64 overflow-y-auto cosmic-scroll">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-cyan-300 flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4" />
                    إحصائيات حقيقية من السحابة
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowInsightsSheet(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-900 p-2">
                    <span className="text-sm font-extrabold text-white tabular-nums block">{activeStory.views}</span>
                    <span className="text-[10px] text-slate-400">مشاهدة حقيقية</span>
                  </div>
                  <div className="rounded-xl bg-slate-900 p-2">
                    <span className="text-sm font-extrabold text-white tabular-nums block">
                      {Object.values(activeStory.reactions).reduce((a, b) => a + b, 0)}
                    </span>
                    <span className="text-[10px] text-slate-400">تفاعل</span>
                  </div>
                  <div className="rounded-xl bg-slate-900 p-2">
                    <span className="text-sm font-extrabold text-white tabular-nums block">{activeStory.replies.length}</span>
                    <span className="text-[10px] text-slate-400">رد</span>
                  </div>
                </div>

                {/* Real Viewers List */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-300">
                    قائمة المشاهدين الفعليين ({activeCloudStory?.viewerProfiles.length || 0})
                  </p>
                  {activeCloudStory && activeCloudStory.viewerProfiles.length > 0 ? (
                    <div className="space-y-1 max-h-24 overflow-y-auto cosmic-scroll">
                      {activeCloudStory.viewerProfiles
                        .slice()
                        .sort((a: CloudStoryViewer, b: CloudStoryViewer) => b.atMs - a.atMs)
                        .map((vp) => (
                          <div
                            key={vp.uid}
                            className="flex items-center justify-between text-[11px] bg-slate-900/90 border border-white/10 rounded-lg px-2.5 py-1 text-slate-200"
                          >
                            <span className="font-bold truncate">{vp.name}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">{formatStoryTimeAgo(vp.atMs)}</span>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">لم يشاهد هذه القصة مستخدم آخر بعد.</p>
                  )}
                </div>

                {/* Real Question Box Responses (visible to owner) */}
                {activeStory.isOwn && activeStory.questionBox && activeStory.questionBox.answers.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-emerald-300">
                      إجابات صندوق الأسئلة ({activeStory.questionBox.answers.length})
                    </p>
                    {activeStory.questionBox.answers.slice(-5).map((ans) => (
                      <div key={ans.id} className="text-[11px] bg-emerald-950/35 border border-emerald-400/20 rounded-lg px-2.5 py-1 text-emerald-100">
                        <span className="font-bold">{ans.author}: </span>
                        <span>{ans.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Live Owner Privacy Editor */}
                {activeStory.isOwn && activeCloudStory && (
                  <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
                    <select
                      value={activeCloudStory.audience || 'everyone'}
                      onChange={(e) =>
                        void handleUpdateActiveStoryPrivacy({ audience: e.target.value as StoryAudience })
                      }
                      className="rounded-lg bg-slate-900 border border-white/15 px-2 py-1.5 text-[11px] text-white outline-none"
                    >
                      {(Object.keys(STORY_AUDIENCE_META) as StoryAudience[]).map((a) => (
                        <option key={a} value={a}>{STORY_AUDIENCE_META[a].shortLabel}</option>
                      ))}
                    </select>
                    <select
                      value={activeCloudStory.replyPolicy || 'everyone'}
                      onChange={(e) =>
                        void handleUpdateActiveStoryPrivacy({ replyPolicy: e.target.value as StoryReplyPolicy })
                      }
                      className="rounded-lg bg-slate-900 border border-white/15 px-2 py-1.5 text-[11px] text-white outline-none"
                    >
                      {(Object.keys(STORY_REPLY_POLICY_META) as StoryReplyPolicy[]).map((p) => (
                        <option key={p} value={p}>{STORY_REPLY_POLICY_META[p].label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Viewer Footer */}
            <div className="relative z-20 p-3 space-y-2 bg-gradient-to-t from-black/80 via-black/45 to-transparent">
              {activeStory.replies.length > 0 && (
                <div className="max-h-20 overflow-y-auto cosmic-scroll space-y-1">
                  {activeStory.replies.slice(-3).map((r) => (
                    <div key={r.id} className="text-[11px] bg-black/50 border border-white/10 rounded-xl px-2.5 py-1 text-white/95">
                      <span className="font-extrabold text-cyan-300">{r.author}: </span>
                      <span>{r.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {settings.allowReactions && activeStory.allowReactions !== false && (
                <div className="flex items-center justify-center gap-1 flex-wrap">
                  {STORY_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleReact(emoji)}
                      className="px-2 py-1 rounded-full bg-white/15 hover:bg-white/30 text-sm cursor-pointer flex items-center gap-1"
                    >
                      <span>{emoji}</span>
                      {(activeStory.reactions[emoji] || 0) > 0 && (
                        <span className="text-[10px] font-bold text-white tabular-nums">
                          {activeStory.reactions[emoji]}
                        </span>
                      )}
                    </button>
                  ))}
                  {settings.allowReshare && activeStory.allowReshare !== false && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewerIndex(null);
                        openCreateModal(activeStory.text, activeStory.themeId);
                      }}
                      className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/30 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                      title="إعادة مشاركة كقصة"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>اقتباس</span>
                    </button>
                  )}
                </div>
              )}

              {activeStory.replyPolicy !== 'none' ? (
                <form onSubmit={handleSendReply} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onFocus={() => setPaused(true)}
                    onBlur={() => setPaused(false)}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="أرسل رداً لطيفاً على القصة..."
                    className="flex-1 rounded-full bg-white/15 border border-white/25 px-3.5 py-2 text-xs text-white placeholder:text-white/65 outline-none focus:border-cyan-300"
                  />
                  <button
                    type="submit"
                    className="w-9 h-9 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="إرسال رد"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <p className="text-center text-[11px] text-white/70 flex items-center justify-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  <span>الردود مغلقة لهذه القصة</span>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );

  // COMPACT STRIP
  if (compact) {
    return (
      <div className="mt-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        {modals}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/25 border border-fuchsia-400/50 text-[10px] font-extrabold text-fuchsia-100 shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>قصة</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-7 h-7 rounded-xl bg-slate-900/90 border border-white/15 text-slate-300 hover:text-cyan-300 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="إعدادات القصة"
            title="إعدادات القصة"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          {visibleStories.slice(0, 6).map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openStory(idx)}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-900/80 border border-purple-400/30 hover:border-cyan-400/60 shrink-0 cursor-pointer"
              title={s.authorName}
            >
              <span
                className={`w-4 h-4 rounded-full bg-gradient-to-br ${
                  s.viewed ? 'from-slate-500 to-slate-600' : ringClass
                } flex items-center justify-center text-[8px] font-bold text-white`}
              >
                {s.moodEmoji || s.authorName.slice(0, 1)}
              </span>
              <span className="text-[10px] text-slate-200 max-w-[54px] truncate font-bold">
                {s.isOwn ? 'قصتك' : s.authorName.split(' ')[0]}
              </span>
            </button>
          ))}
          {onOpenExpanded && (
            <button
              type="button"
              onClick={onOpenExpanded}
              className="text-[10px] font-bold text-cyan-300 shrink-0 px-1 cursor-pointer"
            >
              الكل
            </button>
          )}
        </div>
      </div>
    );
  }

  // FULL EXPANDED VIEW
  return (
    <div className="space-y-3">
      {modals}
      <ScheduledStoriesQueue
        items={scheduledStories}
        onPublishNow={handlePublishScheduledStoryNow}
        onCancel={handleCancelScheduledStory}
      />

      <div className={`rounded-2xl border p-3 sm:p-4 space-y-3 ${surfaceCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-fuchsia-300 shrink-0" />
            <h3 className="text-xs sm:text-sm font-extrabold text-white truncate">
              القصص والحالات اليومية
            </h3>
            <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {visibleStories.length} حالة{ownCount > 0 ? ` · لك ${ownCount}` : ''}
              {settings.stealthView ? ' · تخفي نشط' : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[38px] px-3 rounded-xl bg-slate-900 border border-white/15 text-slate-200 hover:border-cyan-400/50 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-cyan-300" />
              <span>إعدادات القصة</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة قصة</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {(
            [
              ['all', 'الكل'],
              ['unseen', 'غير مشاهدة'],
              ['close', 'المقربون'],
              ['highlights', 'المثبّتة'],
              ['own', 'قصصي'],
            ] as Array<[StoryFilterTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTab(id)}
              className={`min-h-[32px] px-3 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                filterTab === id
                  ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/45'
                  : 'bg-slate-900/70 text-slate-400 border border-white/5 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Stories Horizontal Carousel */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 cosmic-scroll">
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="group w-24 shrink-0 rounded-2xl border border-dashed border-fuchsia-400/55 bg-slate-900/70 hover:bg-slate-900 p-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-fuchsia-500 to-cyan-400 flex items-center justify-center text-white group-hover:scale-105 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-extrabold text-white">أضف قصتك</span>
            <span className="text-[9px] text-slate-400">استطلاع · سؤال</span>
          </button>

          {visibleStories.length === 0 ? (
            <div className="flex-1 min-h-[128px] rounded-2xl border border-white/10 bg-slate-950/50 flex flex-col items-center justify-center px-4 text-center gap-1 text-xs text-slate-400">
              {!currentUid ? (
                <span>سجّل الدخول لعرض القصص الحقيقية ومشاركة حالتك مع الآخرين.</span>
              ) : !storiesLoaded ? (
                <span>جاري تحميل القصص الحقيقية...</span>
              ) : (
                <span>لا توجد قصص نشطة حالياً — كن أول من ينشر قصة حقيقية!</span>
              )}
            </div>
          ) : (
            visibleStories.map((s, idx) => {
              const theme = getStoryTheme(s.themeId);
              const storyRing =
                s.audience === 'close_friends'
                  ? 'from-emerald-400 to-teal-300'
                  : s.viewed
                  ? 'from-slate-500 to-slate-700'
                  : ringClass;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openStory(idx)}
                  className="group relative w-24 h-34 shrink-0 rounded-2xl overflow-hidden border border-white/15 cursor-pointer text-right transition-transform hover:-translate-y-0.5"
                >
                  <div
                    className={`absolute inset-0 ${theme.gradientClass}`}
                    style={{
                      backgroundImage: getBgEffectStyle(s.bgEffect || 'none'),
                      backgroundSize: getBgEffectSize(s.bgEffect || 'none'),
                    }}
                  />
                  {s.kind === 'image' && s.mediaUrl && (
                    <img src={s.mediaUrl} alt={s.authorName} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />

                  <div className={`absolute top-2 right-2 w-8 h-8 rounded-full p-[2px] bg-gradient-to-br ${storyRing}`}>
                    <div className="w-full h-full rounded-full bg-slate-950 overflow-hidden flex items-center justify-center text-[10px] font-extrabold text-white">
                      {s.authorPhoto ? (
                        <img src={s.authorPhoto} alt={s.authorName} className="w-full h-full object-cover" />
                      ) : (
                        s.authorName.slice(0, 1)
                      )}
                    </div>
                  </div>

                  {s.pinnedHighlight && (
                    <Bookmark className="w-3.5 h-3.5 text-amber-300 absolute top-2 left-2" />
                  )}

                  <div className="absolute bottom-2 inset-x-2 space-y-0.5">
                    {s.kind === 'text' && (
                      <p className="text-[9px] text-white/85 line-clamp-2 leading-tight font-bold">
                        {s.text}
                      </p>
                    )}
                    <span className="block text-[10px] font-extrabold text-white truncate">
                      {s.isOwn ? 'قصتك' : s.authorName}
                    </span>
                    {settings.showViewCount && (
                      <span className="block text-[9px] text-white/70 tabular-nums">
                        {s.views} مشاهدة
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Daily Literary Quote Card */}
      {settings.showQuoteCard && (
        <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-l from-amber-950/35 via-slate-950/85 to-purple-950/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0 text-amber-300">
              <Quote className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-0.5 text-[10px]">
                <span className="font-extrabold text-amber-300">اقتباس اليوم المُلهم</span>
                <span className="text-slate-400">· {currentQuote.source}</span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-100 leading-relaxed">
                «{currentQuote.text}»
              </p>
              <span className="text-[10px] text-amber-200/80">— {currentQuote.author}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                openCreateModal(`«${currentQuote.text}»\n— ${currentQuote.author}`, 'golden-phoenix')
              }
              className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-[11px] font-bold text-amber-100 cursor-pointer flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              <span>كقصة</span>
            </button>
            <button
              type="button"
              onClick={handleCopyQuote}
              className="w-8 h-8 rounded-xl bg-slate-900/80 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              title="نسخ الاقتباس"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setQuoteIdx((i) => (i + 1) % DAILY_LITERARY_QUOTES.length)}
              className="w-8 h-8 rounded-xl bg-slate-900/80 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              title="اقتباس آخر"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
