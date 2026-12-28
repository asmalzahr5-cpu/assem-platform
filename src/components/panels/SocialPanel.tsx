import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart2,
  Bookmark,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Film,
  Flag,
  Flame,
  Globe,
  Hash,
  Headphones,
  Heart,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  MessageCircle,
  Mic,
  Palette,
  Pencil,
  Pin,
  Plus,
  Quote,
  Radio,
  Search,
  Send,
  Settings,
  Share2,
  Smile,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Video as VideoIcon,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type {
  CreativeAttachmentPayload,
  Novel,
  PostComment,
  PostCreateExtras,
  PostPrivacy,
  PostQuoteSnapshot,
  PostReactionType,
  RegisteredUser,
  SocialPost,
} from '../../types';
import { UserAvatar } from '../Artwork';
import { PostMediaBlock } from './PostMediaBlock';
import { PostReactionsBar } from './PostReactionsBar';
import { PostCommentsThread } from './PostCommentsThread';
import { PostPollCard } from './SuperSocialTabsC';
import { WritingSuggestionsModal } from './WritingSuggestionsModal';
import { FavoritesWorkspace } from './FavoritesWorkspace';
import { StoriesBar } from './StoriesBar';
import { QuickWhatsAppModal } from '../QuickWhatsAppModal';
import { createDoubleActionProps } from '../../utils/doubleTap';
import { REACTION_BY_TYPE } from '../../utils/socialRealtime';
import {
  computeTrendingTags,
  extractHashtags,
  loadBlockedUserIds,
  saveScheduledPost,
  submitContentReport,
  subscribeFollows,
  toggleFollowUser,
  togglePinPostCloud,
  type FollowDoc,
} from '../../utils/superFeaturesCloud';
import {
  DEFAULT_COMMUNITY_SETTINGS,
  fetchCommunitySettingsCloud,
  loadCommunitySettings,
  saveCommunitySettingsLocal,
  syncCommunitySettingsCloud,
  type CommunityFeedLens,
  type CommunitySettings,
} from '../../utils/communitySettingsStore';
import {
  AudioNotePlayer,
  CommunityClubsSpacesPanel,
  CommunityDiscoverPanel,
  FEELING_MOOD_OPTIONS,
  POST_BACKDROP_THEMES,
  RichPostBody,
  VoiceNoteRecorder,
} from './CommunityHubExtras';
import {
  CommunityAnalyticsOverview,
  CommunitySettingsWorkspace,
  CommunityTemplatesBar,
} from './CommunitySettingsPanel';
import type { MegaHubTabId } from './MegaHubPanel';

const PRIVACY_META: Record<
  PostPrivacy,
  { label: string; Icon: React.FC<{ className?: string }> }
> = {
  public: { label: 'عامة', Icon: Globe },
  friends: { label: 'الأصدقاء', Icon: Users },
  only_me: { label: 'أنا فقط', Icon: Lock },
};

type CommunityTab = 'feed' | 'discover' | 'clubs' | 'favorites' | 'settings';

interface SocialPanelProps {
  posts: SocialPost[];
  userName: string;
  currentUid?: string;
  photoUrl?: string;
  variant?: 'cosmic' | 'whatsapp';
  registeredUsers?: RegisteredUser[];
  allNovels?: Novel[];
  favoritePostIds?: string[];
  favoritePosts?: SocialPost[];
  favoriteNovels?: Novel[];
  pendingAttachment?: CreativeAttachmentPayload | null;
  onConsumePendingAttachment?: () => void;
  onOpenCreativeStudio?: () => void;
  onOpenUserChat?: (uid: string) => void;
  onToggleFavoritePost?: (post: SocialPost) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onOpenNovel?: (novelId: string) => void;
  onDownloadNovel?: (novel: Novel) => void;
  onAddPost: (
    content: string,
    category?: string,
    mediaFile?: File | null,
    privacy?: PostPrivacy,
    pollOptionLabels?: string[],
    extras?: PostCreateExtras
  ) => void | Promise<void>;
  onOpenMegaHubTab?: (tab: MegaHubTabId) => void;
  onEditPost?: (
    postId: string,
    updates: { content: string; category: string; privacy: PostPrivacy }
  ) => void | Promise<void>;
  onSharePost?: (post: SocialPost) => void;
  onToggleLike: (postId: string) => void;
  onReactPost?: (postId: string, reaction: PostReactionType) => void;
  onAddComment: (postId: string, text: string) => void;
  onCommentsSynced?: (postId: string, comments: PostComment[]) => void;
  onDeletePost: (postId: string) => void;
  onExpand: () => void;
  expanded?: boolean;
}

export const SocialPanel: React.FC<SocialPanelProps> = ({
  posts,
  userName,
  currentUid = '',
  photoUrl,
  variant = 'cosmic',
  registeredUsers = [],
  allNovels = [],
  favoritePostIds = [],
  favoritePosts = [],
  favoriteNovels = [],
  pendingAttachment = null,
  onConsumePendingAttachment,
  onOpenCreativeStudio,
  onOpenUserChat,
  onToggleFavoritePost,
  onToggleFavoriteNovel,
  onOpenNovel,
  onDownloadNovel,
  onAddPost,
  onOpenMegaHubTab,
  onEditPost,
  onSharePost,
  onToggleLike,
  onReactPost,
  onAddComment,
  onCommentsSynced,
  onDeletePost,
  onExpand,
  expanded = false,
}) => {
  const [communitySettings, setCommunitySettings] = useState<CommunitySettings>(() =>
    loadCommunitySettings(currentUid)
  );
  const [activeSubTab, setActiveSubTab] = useState<CommunityTab>('feed');
  const [feedLens, setFeedLens] = useState<CommunityFeedLens>(
    () => loadCommunitySettings(currentUid).defaultLens
  );
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState<string>(
    () => loadCommunitySettings(currentUid).defaultCategory
  );
  const [privacy, setPrivacy] = useState<PostPrivacy>(
    () => loadCommunitySettings(currentUid).defaultPrivacy
  );
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>('الكل');
  const [authorFilter, setAuthorFilter] = useState<string>('الكل');
  const [feedSort, setFeedSort] = useState<'latest' | 'likes' | 'comments'>('latest');
  const [feedSearch, setFeedSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [postSuggestionsOpen, setPostSuggestionsOpen] = useState(false);

  // Rich Composer Enhancements
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [voiceNote, setVoiceNote] = useState<{ dataUrl: string; durationSec: number } | null>(null);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [postBgTheme, setPostBgTheme] = useState<string>('');
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [feelingMood, setFeelingMood] = useState<string>('');
  const [showNovelLinker, setShowNovelLinker] = useState(false);
  const [linkedNovelId, setLinkedNovelId] = useState<string>('');
  const [hasSpoiler, setHasSpoiler] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showThreadBuilder, setShowThreadBuilder] = useState(false);
  const [threadPartsDraft, setThreadPartsDraft] = useState<string[]>(['']);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [scheduleDatetime, setScheduleDatetime] = useState('');
  const [quotedTarget, setQuotedTarget] = useState<{
    sourcePost: SocialPost;
    snapshot: PostQuoteSnapshot;
  } | null>(null);
  const [aiPolishing, setAiPolishing] = useState(false);

  // Feed Card Interactive State
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editCategory, setEditCategory] = useState('عام');
  const [editPrivacy, setEditPrivacy] = useState<PostPrivacy>('public');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [revealedMediaIds, setRevealedMediaIds] = useState<Record<string, boolean>>({});
  const [ignoreMutedTemporarily, setIgnoreMutedTemporarily] = useState(false);
  const [aiSummaryByPost, setAiSummaryByPost] = useState<Record<string, string>>({});
  const [aiSummarizingId, setAiSummarizingId] = useState<string | null>(null);
  const [doubleTapHeartId, setDoubleTapHeartId] = useState<string | null>(null);

  const [waShareText, setWaShareText] = useState<string | null>(null);
  const [showPollComposer, setShowPollComposer] = useState(false);
  const [pollOptionsDraft, setPollOptionsDraft] = useState<string[]>(['', '']);
  const [reportTarget, setReportTarget] = useState<SocialPost | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [follows, setFollows] = useState<FollowDoc[]>([]);
  const [speakingPostId, setSpeakingPostId] = useState<string | null>(null);

  const blockedIds = useMemo(() => loadBlockedUserIds(), [posts.length]);
  const showNotice = (msg: string) => {
    setLocalNotice(msg);
    window.setTimeout(() => setLocalNotice((c) => (c === msg ? null : c)), 3200);
  };

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const compactInputRef = useRef<HTMLInputElement | null>(null);
  const expandedTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isWA = variant === 'whatsapp';

  // Sync Community Settings when user changes
  useEffect(() => {
    const local = loadCommunitySettings(currentUid);
    setCommunitySettings(local);
    setFeedLens(local.defaultLens);
    setPrivacy(local.defaultPrivacy);
    setCategory(local.defaultCategory);

    if (!currentUid) return;
    let active = true;
    void fetchCommunitySettingsCloud(currentUid).then((cloud) => {
      if (!active || !cloud) return;
      setCommunitySettings(cloud);
      saveCommunitySettingsLocal(currentUid, cloud);
      setFeedLens(cloud.defaultLens);
      setPrivacy(cloud.defaultPrivacy);
      setCategory(cloud.defaultCategory);
    });
    return () => {
      active = false;
    };
  }, [currentUid]);

  const updateCommunitySettings = (patch: Partial<CommunitySettings>) => {
    setCommunitySettings((prev) => {
      const next = { ...prev, ...patch };
      saveCommunitySettingsLocal(currentUid, next);
      void syncCommunitySettingsCloud(currentUid, next);
      if (patch.defaultLens) setFeedLens(patch.defaultLens);
      if (patch.defaultPrivacy) setPrivacy(patch.defaultPrivacy);
      if (patch.defaultCategory) setCategory(patch.defaultCategory);
      return next;
    });
  };

  const resetCommunitySettings = () => {
    const fresh = { ...DEFAULT_COMMUNITY_SETTINGS };
    setCommunitySettings(fresh);
    saveCommunitySettingsLocal(currentUid, fresh);
    void syncCommunitySettingsCloud(currentUid, fresh);
    setFeedLens(fresh.defaultLens);
    setPrivacy(fresh.defaultPrivacy);
    setCategory(fresh.defaultCategory);
  };

  useEffect(() => {
    if (!expanded) return;
    return subscribeFollows(setFollows);
  }, [expanded]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const followingSet = useMemo(
    () => new Set(follows.filter((f) => f.followerId === currentUid).map((f) => f.targetId)),
    [follows, currentUid]
  );

  const followersCount = useMemo(
    () => follows.filter((f) => f.targetId === currentUid).length,
    [follows, currentUid]
  );

  const checkPostOwner = (post: SocialPost): boolean => {
    if (post.authorId) {
      return Boolean(currentUid && post.authorId === currentUid);
    }
    return post.author === userName;
  };

  useEffect(() => {
    if (!pendingAttachment) return;
    setActiveSubTab('feed');
    setSelectedFile(pendingAttachment.file);
    setPostBgTheme('');
    if (pendingAttachment.caption) {
      setDraft((prev) => (prev.trim() ? prev : pendingAttachment.caption));
    }
    if (pendingAttachment.kind === 'pdf') {
      setCategory('مراجعات القراء');
    }
    onConsumePendingAttachment?.();
    requestAnimationFrame(() => {
      expandedTextareaRef.current?.focus();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAttachment?.id]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPostBgTheme('');
    }
    e.target.value = '';
  };

  // Active @mention or #hashtag autocomplete detection
  const autocompleteTrigger = useMemo(() => {
    if (!expanded || !communitySettings.autoAddHashtagSuggestions || !draft) return null;
    const match = draft.match(/(?:^|\s)([@#])([\p{L}\p{N}_]{1,25})$/u);
    if (!match) return null;
    return { sigil: match[1] as '@' | '#', query: match[2].toLowerCase() };
  }, [draft, expanded, communitySettings.autoAddHashtagSuggestions]);

  const trendingTags = useMemo(() => computeTrendingTags(posts), [posts]);

  const autocompleteItems = useMemo(() => {
    if (!autocompleteTrigger) return [];
    if (autocompleteTrigger.sigil === '@') {
      return registeredUsers
        .filter(
          (u) =>
            u.uid !== currentUid &&
            u.displayName.toLowerCase().includes(autocompleteTrigger.query)
        )
        .slice(0, 5)
        .map((u) => ({
          id: u.uid,
          label: u.displayName,
          insertValue: `@${u.displayName.replace(/\s+/g, '_')}`,
        }));
    }
    return trendingTags
      .filter((t) => t.tag.toLowerCase().includes(autocompleteTrigger.query))
      .slice(0, 5)
      .map((t) => ({
        id: t.tag,
        label: `${t.tag} (${t.count})`,
        insertValue: t.tag,
      }));
  }, [autocompleteTrigger, registeredUsers, currentUid, trendingTags]);

  const applyAutocomplete = (insertValue: string) => {
    setDraft((prev) =>
      prev.replace(/([@#])([\p{L}\p{N}_]{1,25})$/u, `${insertValue} `)
    );
    expandedTextareaRef.current?.focus();
  };

  const handleAiPolishDraft = async () => {
    if (aiPolishing) return;
    setAiPolishing(true);
    const toneDesc: Record<CommunitySettings['aiPolishTone'], string> = {
      literary: 'أسلوب أدبي بليغ وعميق',
      warm: 'أسلوب دافئ وودود وقريب من القلوب',
      concise: 'أسلوب مختصر ومباشر وقوي التأثير',
      engaging: 'أسلوب تفاعلي مشوّق يحفّز النقاش',
    };
    try {
      const hasText = draft.trim().length > 0;
      const prompt = hasText
        ? `حسّن هذا المنشور العربي مستخدماً ${toneDesc[communitySettings.aiPolishTone]} مع الحفاظ على المعنى الأصلي وإضافة 2 إلى 3 وسوم عربية مناسبة. أعد النص النهائي مباشرة بدون مقدمات:\n\n${draft.trim()}`
        : `اكتب منشوراً عربياً مميزاً لمجتمع القراء والكتّاب في منصة عاصم مستخدماً ${toneDesc[communitySettings.aiPolishTone]} مع وسمين عربيين مناسبين. أعد النص مباشرة بدون مقدمات.`;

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
      if (!resp.ok) throw new Error('ai error');
      const data = (await resp.json()) as { reply?: string };
      if (data?.reply?.trim()) {
        setDraft(data.reply.trim());
        showNotice('تم صقل النص بنجاح وفق نبرتك المختارة!');
      } else {
        throw new Error('empty reply');
      }
    } catch {
      showNotice('تعذر الاتصال بالمساعد الذكي حالياً — يمكنك النشر مباشرة أو اختيار قالب.');
    } finally {
      setAiPolishing(false);
    }
  };

  const handleAiAnalyzePost = async (post: SocialPost) => {
    if (aiSummaryByPost[post.id]) {
      setAiSummaryByPost((prev) => {
        const copy = { ...prev };
        delete copy[post.id];
        return copy;
      });
      return;
    }
    setAiSummarizingId(post.id);
    try {
      const prompt = `لخّص الفكرة الأساسية لهذا المنشور الأدبي في جملتين واضحتين باللغة العربية مع إبراز نقطته الأهم بدون مقدمات:\n\n${post.content}`;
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
      if (!resp.ok) throw new Error('ai error');
      const data = (await resp.json()) as { reply?: string };
      if (data?.reply?.trim()) {
        setAiSummaryByPost((prev) => ({ ...prev, [post.id]: data.reply!.trim() }));
      } else {
        throw new Error('empty');
      }
    } catch {
      showNotice('تعذر تحليل المنشور حالياً.');
    } finally {
      setAiSummarizingId(null);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean && !selectedFile && !voiceNote && !quotedTarget) return;
    setPublishing(true);
    try {
      const isPdfFile =
        selectedFile &&
        (selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name));
      const fallbackCaption = selectedFile
        ? isPdfFile
          ? `📖 مشاركة كتاب PDF: ${selectedFile.name.replace(/\.pdf$/i, '')}`
          : selectedFile.type.startsWith('video/')
          ? `مشاركة فيديو: ${selectedFile.name}`
          : `مشاركة صورة: ${selectedFile.name}`
        : voiceNote
        ? '🎙️ مشاركة بصمة صوتية مع المجتمع'
        : quotedTarget
        ? '🔁 مشاركة مع تعليق'
        : '';

      const cleanPoll = showPollComposer
        ? pollOptionsDraft.map((o) => o.trim()).filter(Boolean)
        : [];

      const cleanThreadParts = showThreadBuilder
        ? threadPartsDraft.map((t) => t.trim()).filter(Boolean)
        : [];

      const linkedNovel = linkedNovelId
        ? allNovels.find((n) => n.id === linkedNovelId)
        : undefined;

      const hasAnyExtra =
        postBgTheme ||
        feelingMood ||
        quotedTarget ||
        linkedNovel ||
        voiceNote ||
        hasSpoiler ||
        cleanThreadParts.length > 0;

      const extras: PostCreateExtras | undefined = hasAnyExtra
        ? {
            postBgTheme:
              !selectedFile && !voiceNote && cleanThreadParts.length === 0 && postBgTheme
                ? postBgTheme
                : undefined,
            feelingMood: feelingMood || undefined,
            quotedPost: quotedTarget?.snapshot,
            linkedNovelId: linkedNovel?.id,
            linkedNovelTitle: linkedNovel?.title,
            audioNoteUrl: voiceNote?.dataUrl,
            audioDurationSec: voiceNote?.durationSec,
            hasSpoiler: hasSpoiler || undefined,
            threadParts: cleanThreadParts.length > 0 ? cleanThreadParts : undefined,
          }
        : undefined;

      await onAddPost(
        clean || fallbackCaption,
        category,
        selectedFile,
        privacy,
        cleanPoll.length >= 2 ? cleanPoll : undefined,
        extras
      );

      if (quotedTarget) {
        onSharePost?.(quotedTarget.sourcePost);
      }

      setDraft('');
      setSelectedFile(null);
      setVoiceNote(null);
      setShowVoiceRecorder(false);
      setPostBgTheme('');
      setShowThemePicker(false);
      setFeelingMood('');
      setShowMoodPicker(false);
      setLinkedNovelId('');
      setShowNovelLinker(false);
      setHasSpoiler(false);
      setShowThreadBuilder(false);
      setThreadPartsDraft(['']);
      setQuotedTarget(null);
      setShowPollComposer(false);
      setPollOptionsDraft(['', '']);
    } finally {
      setPublishing(false);
    }
  };

  const handleReactFallback = (postId: string, reaction: PostReactionType) => {
    if (onReactPost) {
      onReactPost(postId, reaction);
    } else {
      onToggleLike(postId);
    }
  };

  const startEditingPost = (post: SocialPost) => {
    setEditingPostId(post.id);
    setEditDraft(post.content);
    setEditCategory(post.category || 'عام');
    setEditPrivacy(post.privacy ?? 'public');
  };

  const handleSaveEdit = async (postId: string) => {
    const clean = editDraft.trim();
    if (!clean || !onEditPost) return;
    setSavingEdit(true);
    try {
      await onEditPost(postId, {
        content: clean,
        category: editCategory,
        privacy: editPrivacy,
      });
      setEditingPostId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleApplyPostSuggestion = (
    text: string,
    insertMode: 'replace' | 'append'
  ) => {
    setDraft((prev) =>
      insertMode === 'append' && prev.trim() ? `${prev.trim()}\n${text}` : text
    );
    requestAnimationFrame(() => {
      if (expanded) {
        expandedTextareaRef.current?.focus();
      } else {
        compactInputRef.current?.focus();
      }
    });
  };

  const toggleSpeakPost = (post: SocialPost) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showNotice('القراءة الصوتية غير مدعومة في هذا المتصفح.');
      return;
    }
    if (speakingPostId === post.id) {
      window.speechSynthesis.cancel();
      setSpeakingPostId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const fullText = [post.content, ...(post.threadParts ?? [])].join(' — ');
    const utter = new SpeechSynthesisUtterance(`${post.author} يقول: ${fullText}`);
    utter.lang = 'ar-SA';
    utter.rate = communitySettings.ttsVoiceRate;
    utter.pitch = communitySettings.ttsVoicePitch;
    utter.onend = () => setSpeakingPostId((cur) => (cur === post.id ? null : cur));
    utter.onerror = () => setSpeakingPostId((cur) => (cur === post.id ? null : cur));
    setSpeakingPostId(post.id);
    window.speechSynthesis.speak(utter);
  };

  const startQuoteRepost = (post: SocialPost) => {
    setActiveSubTab('feed');
    setQuotedTarget({
      sourcePost: post,
      snapshot: {
        postId: post.id,
        author: post.author,
        content: post.content.slice(0, 260),
        category: post.category || 'عام',
      },
    });
    requestAnimationFrame(() => {
      expandedTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      expandedTextareaRef.current?.focus();
    });
  };

  const handleCopyPost = async (post: SocialPost) => {
    try {
      await navigator.clipboard.writeText(
        `${post.content}\n\n— ${post.author} (مجتمع عاصم)`
      );
      showNotice('تم نسخ نص المنشور للحافظة');
    } catch {
      showNotice('تعذر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً');
    }
  };

  const uniqueAuthors = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      if (p.author.trim()) set.add(p.author.trim());
    });
    return Array.from(set);
  }, [posts]);

  const hiddenInputs = (
    <>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickFile}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*,.mp4,.mov,.m4v,.webm,.3gp,.mkv"
        onChange={handlePickFile}
        className="hidden"
      />
      <WritingSuggestionsModal
        isOpen={postSuggestionsOpen}
        mode="post"
        variant={isWA ? 'whatsapp' : 'cosmic'}
        onSelectSuggestion={handleApplyPostSuggestion}
        onClose={() => setPostSuggestionsOpen(false)}
      />
    </>
  );

  // =========================================================================
  // COMPACT MODE (3D Dashboard Card)
  // =========================================================================
  if (!expanded) {
    const compactPosts = posts.slice(0, 6);
    const doubleProps = createDoubleActionProps(onExpand);

    return (
      <div
        {...doubleProps}
        className="card-3d-depth cosmic-panel cosmic-panel-purple rounded-2xl p-3 relative overflow-hidden group cursor-pointer h-full flex flex-col justify-between min-h-0"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة"
      >
        {hiddenInputs}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="تكبير تواصل اجتماعي والمنشورات"
          title="تكبير القائمة"
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-400/20 shrink-0 pr-0 pl-8">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500/40 to-fuchsia-500/30 border border-purple-300/50 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5 text-purple-200" />
            </div>
            <h3 className="font-display font-bold text-xs sm:text-sm text-white truncate">
              المجتمع والمنشورات
            </h3>
          </div>
          <span className="text-[10px] font-bold text-cyan-200/90 tabular-nums shrink-0">
            {posts.length} منشور
          </span>
        </div>

        <StoriesBar
          currentUid={currentUid}
          currentUserName={userName}
          currentUserPhoto={photoUrl}
          registeredUsers={registeredUsers}
          compact
          isWA={isWA}
          onToast={showNotice}
          onOpenExpanded={onExpand}
        />

        <form
          onSubmit={(e) => void handlePublish(e)}
          onClick={(e) => e.stopPropagation()}
          className="mt-1.5 space-y-1.5 shrink-0"
        >
          <div className="flex items-center gap-2">
            <UserAvatar size="sm" photoUrl={photoUrl} />
            <input
              ref={compactInputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="شارك منشورك أو صورة أو فيديو..."
              className="flex-1 bg-slate-900/80 border border-purple-400/35 focus:border-cyan-400/70 rounded-xl px-2.5 py-1 text-xs text-white placeholder:text-slate-400 outline-none transition-colors min-w-0"
            />
          </div>

          {selectedFile && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-cyan-400/40 text-[11px] text-cyan-200">
              <span className="truncate">
                {selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name)
                  ? '📄'
                  : selectedFile.type.startsWith('video/')
                  ? '🎬'
                  : '🖼️'}{' '}
                {selectedFile.name}
              </span>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                aria-label="إزالة المرفق"
                className="text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="btn-3d-cyan flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-[10px] font-bold text-cyan-100 cursor-pointer"
              >
                <ImageIcon className="w-3 h-3 text-cyan-300" />
                <span>صورة</span>
              </button>
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="btn-3d-purple flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/30 border border-fuchsia-400/45 text-[10px] font-bold text-fuchsia-100 cursor-pointer"
              >
                <VideoIcon className="w-3 h-3 text-fuchsia-300" />
                <span>فيديو</span>
              </button>
              <button
                type="button"
                onClick={() => setPostSuggestionsOpen(true)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/50 text-[10px] font-bold text-amber-100 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>اقتراحات</span>
              </button>
              <select
                value={privacy}
                onChange={(e) => setPrivacy(e.target.value as PostPrivacy)}
                aria-label="الخصوصية"
                className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 border border-white/15 text-[10px] font-bold text-slate-200 outline-none cursor-pointer"
              >
                <option value="public" className="bg-slate-900">عامة</option>
                <option value="friends" className="bg-slate-900">الأصدقاء</option>
                <option value="only_me" className="bg-slate-900">أنا فقط</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={publishing}
              className="shimmer-sweep btn-3d-purple flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-display font-bold text-[10.5px] border border-purple-300/60 cursor-pointer transition-transform disabled:opacity-60"
            >
              <Send className="w-3 h-3" />
              <span>{publishing ? 'جاري النشر...' : 'نشر'}</span>
            </button>
          </div>
        </form>

        <div className="mt-2 flex-1 min-h-0 overflow-y-auto cosmic-scroll space-y-2 pr-0.5">
          {compactPosts.length > 0 ? (
            compactPosts.map((featuredPost) => {
              const isFeaturedFav = favoritePostIds.includes(featuredPost.id);
              const FeaturedPrivIcon =
                PRIVACY_META[featuredPost.privacy ?? 'public'].Icon;
              return (
                <div
                  key={featuredPost.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onExpand();
                  }}
                  className="rounded-xl bg-slate-950/65 border border-purple-400/25 p-2 space-y-1 hover:border-cyan-400/45 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <UserAvatar
                        size="sm"
                        photoUrl={
                          featuredPost.authorPhoto ??
                          (featuredPost.author === userName ? photoUrl : undefined)
                        }
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-display font-bold text-[11px] text-white truncate">
                            {featuredPost.author}
                          </span>
                          {featuredPost.verified && (
                            <CheckCircle2 className="w-3 h-3 text-sky-400 fill-sky-400/20 shrink-0" />
                          )}
                          <FeaturedPrivIcon className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                        </div>
                        <p className="text-[9.5px] text-slate-400 truncate" dir="ltr">
                          {featuredPost.timestamp}
                        </p>
                      </div>
                    </div>
                    {onToggleFavoritePost && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavoritePost(featuredPost);
                        }}
                        title={isFeaturedFav ? 'محفوظ في المفضلة' : 'حفظ في المفضلة'}
                        className={`p-1 rounded-lg border cursor-pointer shrink-0 ${
                          isFeaturedFav
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-white/10 text-slate-300 hover:text-amber-200'
                        }`}
                      >
                        <Bookmark
                          className={`w-3 h-3 ${isFeaturedFav ? 'fill-amber-300' : ''}`}
                        />
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-200 leading-relaxed line-clamp-2">
                    {featuredPost.content}
                  </p>

                  {featuredPost.audioNoteUrl && (
                    <AudioNotePlayer
                      src={featuredPost.audioNoteUrl}
                      durationSec={featuredPost.audioDurationSec}
                      compact
                      showWaveforms={communitySettings.showAudioWaveforms}
                    />
                  )}

                  {featuredPost.mediaType && (
                    <PostMediaBlock post={featuredPost} compact />
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10px] text-slate-300">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLike(featuredPost.id);
                      }}
                      className="flex items-center gap-1 hover:text-rose-400 cursor-pointer"
                    >
                      {featuredPost.myReaction ? (
                        <span className="text-xs leading-none">
                          {REACTION_BY_TYPE[featuredPost.myReaction].emoji}
                        </span>
                      ) : (
                        <Heart
                          className={`w-3 h-3 ${
                            featuredPost.likedByMe
                              ? 'text-rose-500 fill-rose-500'
                              : 'text-rose-400'
                          }`}
                        />
                      )}
                      <span className="tabular-nums">{featuredPost.likes}</span>
                    </button>

                    <span className="flex items-center gap-1">
                      <MessageCircle className="w-3 h-3 text-sky-300" />
                      <span className="tabular-nums">
                        ({Math.max(featuredPost.commentsCount ?? 0, featuredPost.comments.length)})
                      </span>
                    </span>

                    {onSharePost && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSharePost(featuredPost);
                        }}
                        className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>مشاركة</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-xl bg-slate-950/60 border border-purple-400/20 p-4 text-center text-xs text-slate-300">
              لا توجد منشورات بعد — شارك أول منشور أو صورة أو فيديو!
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // EXPANDED FULLSCREEN COMMUNITY WORKSPACE
  // =========================================================================
  const categories = [
    'الكل',
    'صور وفيديو',
    'صور فقط',
    'فيديو فقط',
    'إعلان المنصة',
    'مراجعات القراء',
    'عام',
  ];

  const qLower = feedSearch.trim().toLowerCase();
  const mutedKeywordsLower = communitySettings.mutedKeywords.map((k) =>
    k.toLowerCase()
  );

  let mutedFilteredOutCount = 0;
  const filteredPosts = posts.filter((p) => {
    if (p.authorId && blockedIds.includes(p.authorId)) return false;

    if (!ignoreMutedTemporarily) {
      if (communitySettings.mutedAuthors.includes(p.author)) {
        mutedFilteredOutCount += 1;
        return false;
      }
      if (
        mutedKeywordsLower.length > 0 &&
        mutedKeywordsLower.some((kw) => p.content.toLowerCase().includes(kw))
      ) {
        mutedFilteredOutCount += 1;
        return false;
      }
    }

    if (
      communitySettings.hideShortPosts &&
      !p.mediaType &&
      !p.audioNoteUrl &&
      (!p.pollOptions || p.pollOptions.length === 0) &&
      p.content.trim().length < 15
    ) {
      return false;
    }

    if (feedLens === 'following') {
      const isMine = checkPostOwner(p);
      const isFollowed = Boolean(p.authorId && followingSet.has(p.authorId));
      if (!isMine && !isFollowed) return false;
    }
    if (feedLens === 'polls' && (!p.pollOptions || p.pollOptions.length === 0)) {
      return false;
    }
    if (feedLens === 'media' && !p.mediaType && !p.audioNoteUrl) {
      return false;
    }
    if (filterCat === 'صور وفيديو' && !p.mediaType && !p.audioNoteUrl) return false;
    if (filterCat === 'صور فقط' && p.mediaType !== 'image') return false;
    if (filterCat === 'فيديو فقط' && p.mediaType !== 'video') return false;
    if (
      filterCat !== 'الكل' &&
      filterCat !== 'صور وفيديو' &&
      filterCat !== 'صور فقط' &&
      filterCat !== 'فيديو فقط' &&
      p.category !== filterCat
    ) {
      return false;
    }
    if (authorFilter !== 'الكل' && p.author.trim() !== authorFilter) {
      return false;
    }
    if (
      qLower &&
      !p.content.toLowerCase().includes(qLower) &&
      !p.author.toLowerCase().includes(qLower) &&
      !p.category.toLowerCase().includes(qLower) &&
      !(p.linkedNovelTitle || '').toLowerCase().includes(qLower)
    ) {
      return false;
    }
    return true;
  });

  const visiblePosts = [...filteredPosts].sort((a, b) => {
    if (!communitySettings.hidePinnedBanner && Boolean(a.isPinned) !== Boolean(b.isPinned)) {
      return a.isPinned ? -1 : 1;
    }
    if (feedSort === 'likes' || feedLens === 'top') return b.likes - a.likes;
    if (feedSort === 'comments') {
      return (
        Math.max(b.commentsCount ?? 0, b.comments.length) -
        Math.max(a.commentsCount ?? 0, a.comments.length)
      );
    }
    if (feedLens === 'foryou') {
      const score = (p: SocialPost) => {
        const followBonus =
          communitySettings.showFollowingBoost && p.authorId && followingSet.has(p.authorId)
            ? 28
            : 0;
        const eng =
          p.likes * 3 +
          Math.max(p.commentsCount ?? 0, p.comments.length) * 5 +
          (p.sharesCount ?? 0) * 6;
        const ageHours = p.createdAtMs
          ? Math.max(0, (Date.now() - p.createdAtMs) / 3600000)
          : 48;
        const recencyBonus = Math.max(0, 36 - ageHours);
        return followBonus + eng + recencyBonus;
      };
      return score(b) - score(a);
    }
    return 0;
  });

  const totalDiscussions = posts.reduce(
    (s, p) => s + Math.max(p.commentsCount ?? 0, p.comments.length),
    0
  );
  const favoritesTotal = favoritePosts.length + favoriteNovels.length;
  const panelSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/85 border-purple-400/35';
  const inputSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : 'bg-slate-900/90 border-purple-400/35';

  const densityCardPad =
    communitySettings.feedDensity === 'spacious'
      ? 'p-5 sm:p-6 space-y-4'
      : communitySettings.feedDensity === 'compact'
      ? 'p-3 space-y-2'
      : 'p-4 sm:p-5 space-y-3';

  const selectedThemePreview =
    communitySettings.enableBackdropCards && postBgTheme
      ? POST_BACKDROP_THEMES.find((t) => t.id === postBgTheme)
      : undefined;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {hiddenInputs}

      {/* Unified Community Header: 5 Workspaces + Live Stats + Settings & Broadcast */}
      <div className={`rounded-2xl border p-3 space-y-2.5 ${panelSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'feed' as CommunityTab,
                  label: `التغذية (${posts.length})`,
                  Icon: Users,
                  activeCss: isWA
                    ? 'bg-[#00a884] text-[#111b21]'
                    : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white',
                },
                {
                  id: 'discover' as CommunityTab,
                  label: 'التريند والأعضاء',
                  Icon: Compass,
                  activeCss: isWA
                    ? 'bg-[#00a884] text-[#111b21]'
                    : 'bg-gradient-to-r from-cyan-500 to-sky-600 text-slate-950',
                },
                {
                  id: 'clubs' as CommunityTab,
                  label: 'غرف الصوت',
                  Icon: Headphones,
                  activeCss: isWA
                    ? 'bg-[#00a884] text-[#111b21]'
                    : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white',
                },
                {
                  id: 'favorites' as CommunityTab,
                  label: `المحفوظات (${favoritesTotal})`,
                  Icon: Bookmark,
                  activeCss: isWA
                    ? 'bg-[#00a884] text-[#111b21]'
                    : 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950',
                },
                {
                  id: 'settings' as CommunityTab,
                  label: 'الإعدادات والإحصاءات',
                  Icon: Settings,
                  activeCss: isWA
                    ? 'bg-[#00a884] text-[#111b21]'
                    : 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950',
                },
              ]
            ).map(({ id, label, Icon, activeCss }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSubTab(id)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                  activeSubTab === id ? activeCss : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenMegaHubTab && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenMegaHubTab('reels')}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-cyan-500 to-sky-500 hover:brightness-110 border border-cyan-300/60 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Film className="w-4 h-4" />
                  <span>ريلز 2050</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenMegaHubTab('live')}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-rose-600 to-fuchsia-600 hover:brightness-110 border border-rose-300/60 text-white text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Radio className="w-4 h-4" />
                  <span>بث مباشر</span>
                </button>
              </>
            )}
            {onOpenCreativeStudio && (
              <button
                type="button"
                onClick={onOpenCreativeStudio}
                className="px-3 py-2 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/50 text-fuchsia-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-4 h-4 text-fuchsia-300" />
                <span className="hidden sm:inline">الأدوات الإبداعية</span>
              </button>
            )}
          </div>
        </div>

        {/* Community Pulse Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-300 tabular-nums">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-300" />
              <strong>{posts.length}</strong> منشور
            </span>
            <span className="flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-cyan-300" />
              <strong>{totalDiscussions}</strong> نقاش
            </span>
            <span className="flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-fuchsia-300" />
              <strong>{followingSet.size}</strong> متابَع · <strong>{followersCount}</strong> متابِع
            </span>
          </div>
          {trendingTags[0] && (
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('feed');
                setFeedSearch(trendingTags[0].tag);
              }}
              className="text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer"
            >
              الأكثر تداولاً: {trendingTags[0].tag}
            </button>
          )}
        </div>
      </div>

      {localNotice && (
        <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-xs font-bold text-emerald-100 text-center">
          {localNotice}
        </div>
      )}

      {/* Quick Launcher Bar to MegaHub Advanced Modules */}
      {onOpenMegaHubTab && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 cosmic-scroll">
          {(
            [
              ['reels', '🎬 ريلز 2050'],
              ['live', '🔴 بث مباشر'],
              ['profile', '👤 الملف الشخصي'],
              ['cloud_stories', '✨ قصص 24 ساعة'],
              ['hashtags', '# الوسوم والإشارة'],
              ['polls', '📊 الاستطلاعات'],
              ['friends', '🤝 الأصدقاء'],
              ['analytics', '📈 الإحصائيات'],
              ['collections', '📁 مجلدات الحفظ'],
              ['scheduled', '⏰ الجدولة والمسودات'],
              ['collab', '📖 تأليف تعاوني'],
              ['moderation', '🛡️ الإشراف'],
            ] as [MegaHubTabId, string][]
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              type="button"
              onClick={() => onOpenMegaHubTab(tabId)}
              className={`shrink-0 px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                tabId === 'live'
                  ? 'bg-rose-500/25 hover:bg-rose-500/40 border-rose-400/70 text-rose-100'
                  : tabId === 'reels'
                  ? 'bg-cyan-500/25 hover:bg-cyan-500/40 border-cyan-400/70 text-cyan-100'
                  : 'bg-white/5 hover:bg-cyan-500/20 border-white/10 hover:border-cyan-400/50 text-cyan-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {activeSubTab === 'favorites' && (
        <FavoritesWorkspace
          favoritePosts={favoritePosts}
          favoriteNovels={favoriteNovels}
          userName={userName}
          photoUrl={photoUrl}
          variant={isWA ? 'whatsapp' : 'cosmic'}
          onToggleFavoritePost={onToggleFavoritePost}
          onToggleFavoriteNovel={onToggleFavoriteNovel}
          onToggleLike={onToggleLike}
          onSharePost={onSharePost}
          onOpenNovel={onOpenNovel}
          onDownloadNovel={onDownloadNovel}
        />
      )}

      {activeSubTab === 'discover' && (
        <CommunityDiscoverPanel
          posts={posts}
          registeredUsers={registeredUsers}
          currentUid={currentUid}
          userName={userName}
          photoUrl={photoUrl}
          isWA={isWA}
          onSelectHashtag={(tag) => {
            setFeedSearch(tag);
            setActiveSubTab('feed');
          }}
          onSelectAuthor={(authorName) => {
            setAuthorFilter(authorName);
            setActiveSubTab('feed');
          }}
          onOpenUserChat={onOpenUserChat}
          onToast={showNotice}
        />
      )}

      {activeSubTab === 'clubs' && (
        <CommunityClubsSpacesPanel
          currentUid={currentUid}
          userName={userName}
          isWA={isWA}
          onOpenLiveBroadcast={onOpenMegaHubTab ? () => onOpenMegaHubTab('live') : undefined}
          onToast={showNotice}
        />
      )}

      {activeSubTab === 'settings' && (
        <div className="space-y-4">
          <CommunityAnalyticsOverview
            posts={posts}
            userName={userName}
            currentUid={currentUid}
            followingCount={followingSet.size}
            followersCount={followersCount}
            isWA={isWA}
          />
          <CommunitySettingsWorkspace
            settings={communitySettings}
            posts={posts}
            userName={userName}
            isWA={isWA}
            onUpdate={updateCommunitySettings}
            onReset={resetCommunitySettings}
            onToast={showNotice}
          />
        </div>
      )}

      {activeSubTab === 'feed' && (
        <>
          {communitySettings.showStoriesBar && (
            <StoriesBar
              currentUid={currentUid}
              currentUserName={userName}
              currentUserPhoto={photoUrl}
              registeredUsers={registeredUsers}
              isWA={isWA}
              onToast={showNotice}
            />
          )}

          {/* Next-Gen Multi-Format Post Composer */}
          <form
            onSubmit={(e) => void handlePublish(e)}
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${panelSurface}`}
          >
            {quotedTarget && (
              <div className="rounded-xl bg-cyan-500/10 border border-cyan-400/40 p-3 flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-bold text-cyan-200 flex items-center gap-1.5">
                    <Quote className="w-3.5 h-3.5" />
                    <span>تقتبس منشور: {quotedTarget.snapshot.author}</span>
                  </p>
                  <p className="text-xs text-slate-200 line-clamp-2">
                    {quotedTarget.snapshot.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuotedTarget(null)}
                  aria-label="إلغاء الاقتباس"
                  className="text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex items-start gap-3">
              <UserAvatar size="md" withCrown photoUrl={photoUrl} />
              <div className="flex-1 space-y-3 min-w-0">
                <div className="relative">
                  <textarea
                    ref={expandedTextareaRef}
                    rows={3}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`شارك أفكارك، @اذكر صديقاً، أو أضف #وسماً يا ${userName}...`}
                    className={`w-full border focus:border-cyan-400 rounded-xl p-3 text-sm text-white placeholder:text-slate-400 outline-none resize-none transition-colors ${
                      selectedThemePreview &&
                      !selectedFile &&
                      !voiceNote &&
                      !showThreadBuilder
                        ? `${selectedThemePreview.gradientClass} text-center font-display font-bold text-base`
                        : inputSurface
                    }`}
                  />

                  {autocompleteItems.length > 0 && (
                    <div className="mt-1 rounded-xl bg-slate-900 border border-cyan-400/50 p-1.5 shadow-xl flex flex-wrap gap-1.5">
                      {autocompleteItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => applyAutocomplete(item.insertValue)}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 text-xs font-bold text-cyan-100 cursor-pointer"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Multi-Part Thread Builder */}
                {showThreadBuilder && (
                  <div className="rounded-xl bg-slate-900/80 border border-purple-400/35 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>أجزاء السلسلة الأدبية المتصلة (Thread)</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowThreadBuilder(false)}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                    {threadPartsDraft.map((part, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="text-[11px] font-bold text-cyan-300 tabular-nums pt-2 shrink-0">
                          {idx + 2}/
                        </span>
                        <textarea
                          rows={2}
                          value={part}
                          onChange={(e) =>
                            setThreadPartsDraft((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`الجزء ${idx + 2} من السلسلة...`}
                          className="flex-1 rounded-lg bg-slate-950 border border-white/15 p-2 text-xs text-white outline-none resize-none"
                        />
                        {threadPartsDraft.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setThreadPartsDraft((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="حذف الجزء"
                            className="p-1.5 text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {threadPartsDraft.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setThreadPartsDraft((prev) => [...prev, ''])}
                        className="text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        + إضافة جزء متابع
                      </button>
                    )}
                  </div>
                )}

                {/* Active Badges Preview (Mood / Spoiler / Linked Novel) */}
                {(feelingMood || linkedNovelId || hasSpoiler) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {feelingMood && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold">
                        <span>الحالة: {feelingMood}</span>
                        <button
                          type="button"
                          onClick={() => setFeelingMood('')}
                          aria-label="إزالة الحالة"
                          className="hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {hasSpoiler && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>موسوم بتحذير حرق أحداث</span>
                        <button
                          type="button"
                          onClick={() => setHasSpoiler(false)}
                          aria-label="إزالة تحذير الحرق"
                          className="hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {linkedNovelId && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-100 font-bold">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>
                          مرتبط بـ: {allNovels.find((n) => n.id === linkedNovelId)?.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLinkedNovelId('')}
                          aria-label="فك ارتباط الرواية"
                          className="hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                )}

                {selectedFile &&
                  (previewUrl ||
                    selectedFile.type === 'application/pdf' ||
                    /\.pdf$/i.test(selectedFile.name)) && (
                    <div
                      className={`relative rounded-xl overflow-hidden border border-cyan-400/45 p-3 ${inputSurface}`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        aria-label="إزالة الملف المرفق"
                        className="absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      {selectedFile.type === 'application/pdf' ||
                      /\.pdf$/i.test(selectedFile.name) ? (
                        <div className="flex items-center gap-3 pl-10">
                          <div className="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                            <FileText className="w-6 h-6 text-rose-300" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-display font-extrabold text-sm text-white truncate">
                              {selectedFile.name}
                            </p>
                            <p className="text-xs text-cyan-300 tabular-nums">
                              ملف PDF جاهز للنشر · {(selectedFile.size / 1024).toFixed(0)} KB
                            </p>
                          </div>
                        </div>
                      ) : selectedFile.type.startsWith('video/') && previewUrl ? (
                        <video
                          src={previewUrl}
                          controls
                          playsInline
                          className="w-full max-h-64 rounded-lg bg-black object-contain"
                        />
                      ) : previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={selectedFile.name}
                          className="w-full max-h-64 rounded-lg object-contain"
                        />
                      ) : null}
                    </div>
                  )}

                {showVoiceRecorder && (
                  <VoiceNoteRecorder
                    value={voiceNote}
                    maxDurationSec={communitySettings.voiceMaxDurationSec}
                    onChange={(val) => {
                      setVoiceNote(val);
                      if (val) setPostBgTheme('');
                    }}
                    onError={showNotice}
                  />
                )}

                {showTemplates && (
                  <CommunityTemplatesBar
                    onApplyTemplate={(tplText, tplCat) => {
                      setDraft(tplText);
                      setCategory(tplCat);
                      setShowTemplates(false);
                      expandedTextareaRef.current?.focus();
                    }}
                  />
                )}

                {showThemePicker && !selectedFile && !voiceNote && !showThreadBuilder && (
                  <div className="rounded-xl bg-slate-900/80 border border-purple-400/35 p-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-300">خلفية المنشور:</span>
                    <button
                      type="button"
                      onClick={() => setPostBgTheme('')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        !postBgTheme
                          ? 'bg-white text-slate-950 border-white'
                          : 'bg-slate-950 text-slate-300 border-white/15'
                      }`}
                    >
                      عادي
                    </button>
                    {POST_BACKDROP_THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setPostBgTheme(theme.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${theme.gradientClass} ${theme.textClass} ${
                          postBgTheme === theme.id ? 'ring-2 ring-cyan-300' : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        {theme.label}
                      </button>
                    ))}
                  </div>
                )}

                {showMoodPicker && (
                  <div className="rounded-xl bg-slate-900/80 border border-amber-400/35 p-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-amber-200 ml-1">شعورك:</span>
                    {FEELING_MOOD_OPTIONS.map((mood) => (
                      <button
                        key={mood}
                        type="button"
                        onClick={() => {
                          setFeelingMood(feelingMood === mood ? '' : mood);
                          setShowMoodPicker(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          feelingMood === mood
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-950 text-slate-200 border-white/10 hover:border-amber-400/40'
                        }`}
                      >
                        {mood}
                      </button>
                    ))}
                  </div>
                )}

                {showNovelLinker && allNovels.length > 0 && (
                  <div className="rounded-xl bg-slate-900/80 border border-cyan-400/35 p-2.5 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                    <select
                      value={linkedNovelId}
                      onChange={(e) => {
                        setLinkedNovelId(e.target.value);
                        setShowNovelLinker(false);
                      }}
                      aria-label="اختيار رواية للربط"
                      className="flex-1 bg-slate-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none cursor-pointer"
                    >
                      <option value="">اختر رواية أو كتاباً لربطه بالمنشور...</option>
                      {allNovels.slice(0, 80).map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title} — {n.author}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {showSchedulePicker && currentUid && (
                  <div className="rounded-xl bg-slate-900/80 border border-indigo-400/35 p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <CalendarClock className="w-4 h-4 text-indigo-300 shrink-0" />
                      <input
                        type="datetime-local"
                        value={scheduleDatetime}
                        onChange={(e) => setScheduleDatetime(e.target.value)}
                        className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!draft.trim()}
                        onClick={async () => {
                          const targetMs = scheduleDatetime
                            ? new Date(scheduleDatetime).getTime()
                            : Date.now() + 3600000;
                          await saveScheduledPost(currentUid, {
                            id: `sch_${Date.now()}`,
                            content: draft.trim(),
                            category,
                            privacy,
                            status: scheduleDatetime ? 'scheduled' : 'draft',
                            scheduledForMs: Number.isFinite(targetMs)
                              ? targetMs
                              : Date.now() + 3600000,
                          });
                          setDraft('');
                          setShowSchedulePicker(false);
                          showNotice(
                            scheduleDatetime
                              ? 'تمت جدولة المنشور بنجاح!'
                              : 'تم حفظ المسودة في قسم الجدولة والمسودات!'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {scheduleDatetime ? 'حفظ الموعد' : 'حفظ كمسودة'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Composer Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="btn-3d-cyan flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 text-xs font-bold cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-cyan-300" />
                      <span>صورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="btn-3d-purple flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/55 text-fuchsia-100 text-xs font-bold cursor-pointer"
                    >
                      <VideoIcon className="w-4 h-4 text-fuchsia-300" />
                      <span>فيديو</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVoiceRecorder((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        showVoiceRecorder || voiceNote
                          ? 'bg-cyan-500/30 border-cyan-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-cyan-200'
                      }`}
                    >
                      <Mic className="w-4 h-4 text-cyan-300" />
                      <span>صوت</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowThreadBuilder((v) => !v);
                        setPostBgTheme('');
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        showThreadBuilder
                          ? 'bg-purple-500/30 border-purple-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-purple-200'
                      }`}
                    >
                      <Layers className="w-4 h-4 text-purple-300" />
                      <span>سلسلة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowThemePicker((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        postBgTheme
                          ? 'bg-purple-500/30 border-purple-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-purple-200'
                      }`}
                    >
                      <Palette className="w-4 h-4 text-purple-300" />
                      <span>بطاقة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMoodPicker((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        feelingMood
                          ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-amber-200'
                      }`}
                    >
                      <Smile className="w-4 h-4 text-amber-300" />
                      <span>حالة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasSpoiler((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        hasSpoiler
                          ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-rose-200'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />
                      <span>حرق</span>
                    </button>
                    {allNovels.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowNovelLinker((v) => !v)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          linkedNovelId
                            ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                            : 'bg-white/5 border-white/15 text-slate-200 hover:text-amber-200'
                        }`}
                      >
                        <BookOpen className="w-4 h-4 text-amber-300" />
                        <span>رواية</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPollComposer((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        showPollComposer
                          ? 'bg-cyan-500/30 border-cyan-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-cyan-200'
                      }`}
                    >
                      <BarChart2 className="w-4 h-4 text-cyan-300" />
                      <span>استطلاع</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTemplates((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        showTemplates
                          ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-amber-200'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-300" />
                      <span>قوالب</span>
                    </button>
                    <button
                      type="button"
                      disabled={aiPolishing}
                      onClick={() => void handleAiPolishDraft()}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-l from-emerald-500/25 to-cyan-500/25 hover:brightness-110 border border-emerald-400/50 text-emerald-100 text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Wand2 className="w-4 h-4 text-emerald-300" />
                      <span>{aiPolishing ? 'جاري الصقل...' : 'صقل ذكي'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostSuggestionsOpen(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/55 text-amber-100 text-xs font-bold cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>اقتراحات</span>
                    </button>
                    {currentUid && (
                      <button
                        type="button"
                        onClick={() => setShowSchedulePicker((v) => !v)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          showSchedulePicker
                            ? 'bg-indigo-500/30 border-indigo-400 text-white'
                            : 'bg-indigo-500/15 border-indigo-400/40 text-indigo-100'
                        }`}
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>جدولة</span>
                      </button>
                    )}

                    <div className="flex flex-wrap items-center gap-1">
                      {(['عام', 'مراجعات القراء', 'إعلان المنصة'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition-colors ${
                            category === cat
                              ? 'bg-purple-500/35 border border-purple-300/60 text-white'
                              : 'bg-slate-900/80 border border-white/10 text-slate-300'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className={`flex items-center gap-1 rounded-xl border p-1 ${inputSurface}`}>
                      {(['public', 'friends', 'only_me'] as PostPrivacy[]).map((pv) => {
                        const { label, Icon } = PRIVACY_META[pv];
                        const active = privacy === pv;
                        return (
                          <button
                            key={pv}
                            type="button"
                            onClick={() => setPrivacy(pv)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                              active
                                ? isWA
                                  ? 'bg-[#00a884] text-[#111b21]'
                                  : 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/50'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="submit"
                      disabled={publishing}
                      className={`flex items-center gap-2 px-5 py-2 rounded-full font-display font-bold text-sm cursor-pointer disabled:opacity-60 ${
                        isWA
                          ? 'bg-[#00a884] hover:bg-[#029676] text-[#111b21]'
                          : 'bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.45)]'
                      }`}
                    >
                      <Send className="w-4 h-4" />
                      <span>{publishing ? 'جاري النشر...' : 'نشر المنشور'}</span>
                    </button>
                  </div>
                </div>

                {showPollComposer && (
                  <div className="rounded-xl bg-slate-900/80 border border-cyan-400/35 p-3 space-y-2">
                    <p className="text-[11px] font-bold text-cyan-200">خيارات استطلاع الرأي:</p>
                    {pollOptionsDraft.map((opt, idx) => (
                      <input
                        key={idx}
                        value={opt}
                        onChange={(e) =>
                          setPollOptionsDraft((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                        placeholder={`الخيار ${idx + 1}`}
                        className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none"
                      />
                    ))}
                    {pollOptionsDraft.length < 5 && (
                      <button
                        type="button"
                        onClick={() => setPollOptionsDraft((prev) => [...prev, ''])}
                        className="text-[11px] font-bold text-cyan-300 cursor-pointer"
                      >
                        + إضافة خيار آخر
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </form>

          {/* Smart Lenses + Trending Hashtag Strip + Search/Author Filter */}
          <div className={`rounded-2xl border p-3.5 space-y-3 ${panelSurface}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 cosmic-scroll">
                {(
                  [
                    { id: 'foryou', label: 'مُختار لك' },
                    { id: 'latest', label: 'الأحدث' },
                    { id: 'following', label: `المتابَعون (${followingSet.size})` },
                    { id: 'top', label: 'الأكثر تفاعلاً' },
                    { id: 'polls', label: 'استطلاعات' },
                    { id: 'media', label: 'صوت ووسائط' },
                  ] as { id: CommunityFeedLens; label: string }[]
                ).map((lens) => (
                  <button
                    key={lens.id}
                    type="button"
                    onClick={() => setFeedLens(lens.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                      feedLens === lens.id
                        ? isWA
                          ? 'bg-[#00a884] text-[#111b21]'
                          : 'bg-gradient-to-r from-cyan-500 to-sky-500 text-slate-950'
                        : 'bg-slate-900/70 border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {lens.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setActiveSubTab('settings')}
                className="text-xs font-bold text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>تخصيص التغذية</span>
              </button>
            </div>

            {communitySettings.showTrendingBar && trendingTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 cosmic-scroll text-[11px]">
                <span className="text-slate-400 font-bold shrink-0">وسوم نشطة:</span>
                {trendingTags.slice(0, 6).map((t) => {
                  const active = feedSearch.trim().toLowerCase() === t.tag.toLowerCase();
                  return (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => setFeedSearch(active ? '' : t.tag)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition-colors tabular-nums ${
                        active
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                          : 'bg-white/5 border-white/10 text-cyan-200/90 hover:border-cyan-400/40'
                      }`}
                    >
                      {t.tag} ({t.count})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className={`flex-1 flex items-center gap-2 rounded-xl border px-3 py-2 ${inputSurface}`}>
                <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                <input
                  type="text"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                  placeholder="بحث سريع في المنشورات، الروايات، #الوسوم، أو الكتّاب..."
                  className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none min-w-0"
                />
                {feedSearch && (
                  <button
                    type="button"
                    onClick={() => setFeedSearch('')}
                    aria-label="مسح البحث"
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 sm:w-56 ${inputSurface}`}>
                <UserCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <select
                  value={authorFilter}
                  onChange={(e) => setAuthorFilter(e.target.value)}
                  aria-label="تصفية حسب الكاتب"
                  className="flex-1 bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
                >
                  <option value="الكل" className="bg-slate-900">
                    كل الكتّاب ({uniqueAuthors.length})
                  </option>
                  {uniqueAuthors.map((author) => (
                    <option key={author} value={author} className="bg-slate-900">
                      {author}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                      filterCat === cat
                        ? isWA
                          ? 'bg-[#00a884] text-[#111b21]'
                          : 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-100'
                        : 'bg-slate-900/60 border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <select
                value={feedSort}
                onChange={(e) => setFeedSort(e.target.value as 'latest' | 'likes' | 'comments')}
                aria-label="ترتيب المنشورات"
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold text-cyan-200 outline-none cursor-pointer ${inputSurface}`}
              >
                <option value="latest" className="bg-slate-900">حسب العدسة المختارة</option>
                <option value="likes" className="bg-slate-900">الأكثر تفاعلاً</option>
                <option value="comments" className="bg-slate-900">الأكثر تعليقاً</option>
              </select>
            </div>

            {mutedFilteredOutCount > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-200">
                <span className="tabular-nums">
                  تم إخفاء {mutedFilteredOutCount} منشور حسب الكلمات أو الكتّاب المكتومين.
                </span>
                <button
                  type="button"
                  onClick={() => setIgnoreMutedTemporarily(true)}
                  className="font-extrabold underline cursor-pointer"
                >
                  عرضها مؤقتاً
                </button>
              </div>
            )}
            {ignoreMutedTemporarily && (
              <div className="rounded-xl bg-slate-900/80 border border-white/10 px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>يتم حالياً عرض المنشورات المكتومة مؤقتاً.</span>
                <button
                  type="button"
                  onClick={() => setIgnoreMutedTemporarily(false)}
                  className="font-bold text-cyan-300 underline cursor-pointer"
                >
                  تفعيل الفلتر مجدداً
                </button>
              </div>
            )}
          </div>

          {/* Posts Feed */}
          <div className={communitySettings.feedDensity === 'compact' ? 'space-y-2.5' : 'space-y-4'}>
            {visiblePosts.map((post) => {
              const showComments = openCommentsFor === post.id;
              const isFav = favoritePostIds.includes(post.id);
              const isOwner = checkPostOwner(post);
              const isEditing = editingPostId === post.id;
              const postPrivacy: PostPrivacy = post.privacy ?? 'public';
              const PrivInfo = PRIVACY_META[postPrivacy];
              const PrivIcon = PrivInfo.Icon;
              const isFollowingAuthor = Boolean(
                post.authorId && followingSet.has(post.authorId)
              );
              const mediaRevealed =
                communitySettings.autoLoadMedia || Boolean(revealedMediaIds[post.id]);

              return (
                <article
                  key={post.id}
                  onDoubleClick={() => {
                    if (!communitySettings.enableDoubleTapLike || isEditing) return;
                    onToggleLike(post.id);
                    setDoubleTapHeartId(post.id);
                    window.setTimeout(
                      () => setDoubleTapHeartId((c) => (c === post.id ? null : c)),
                      700
                    );
                  }}
                  className={`relative rounded-2xl border ${densityCardPad} ${panelSurface}`}
                >
                  {doubleTapHeartId === post.id && (
                    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                      <Heart className="w-16 h-16 text-rose-400 fill-rose-500 drop-shadow-2xl animate-bounce" />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        size="md"
                        photoUrl={
                          post.authorPhoto ??
                          (post.author === userName ? photoUrl : undefined)
                        }
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display font-bold text-sm text-white">
                            {post.author}
                          </span>
                          {post.verified && (
                            <CheckCircle2 className="w-4 h-4 text-sky-400" />
                          )}
                          {post.feelingMood && (
                            <span className="text-xs text-amber-200 font-semibold">
                              · {post.feelingMood}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-400">
                          <span className="text-purple-300/90">{post.category}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <PrivIcon className="w-3 h-3" />
                            <span>{PrivInfo.label}</span>
                          </span>
                          <span>·</span>
                          <span dir="ltr">{post.timestamp}</span>
                          {post.editedAt && (
                            <span className="text-[11px] text-cyan-300/80">(معدّل)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!isOwner && currentUid && post.authorId && (
                        <button
                          type="button"
                          onClick={() =>
                            void toggleFollowUser({
                              followerId: currentUid,
                              followerName: userName,
                              targetId: post.authorId!,
                              isCurrentlyFollowing: isFollowingAuthor,
                            }).then(() =>
                              showNotice(
                                isFollowingAuthor
                                  ? `تم إلغاء متابعة ${post.author}`
                                  : `تتابع الآن ${post.author}`
                              )
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            isFollowingAuthor
                              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                              : 'bg-violet-600/85 hover:bg-violet-500 border-violet-400/50 text-white'
                          }`}
                        >
                          {isFollowingAuthor ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">متابَع</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">متابعة</span>
                            </>
                          )}
                        </button>
                      )}

                      {onToggleFavoritePost && (
                        <button
                          type="button"
                          onClick={() => onToggleFavoritePost(post)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            isFav
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                              : 'bg-slate-900/75 border-white/15 text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
                          }`}
                          title={isFav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-300' : ''}`}
                          />
                          <span className="hidden sm:inline">
                            {isFav ? 'محفوظ' : 'حفظ'}
                          </span>
                        </button>
                      )}

                      {isOwner && currentUid && (
                        <button
                          type="button"
                          onClick={() =>
                            void togglePinPostCloud(post.id, !post.isPinned).then(() =>
                              showNotice(
                                post.isPinned ? 'تم إلغاء تثبيت المنشور' : 'تم تثبيت المنشور في أعلى المجتمع'
                              )
                            )
                          }
                          title={post.isPinned ? 'إلغاء تثبيت المنشور' : 'تثبيت في الأعلى'}
                          aria-label={post.isPinned ? 'إلغاء تثبيت المنشور' : 'تثبيت في الأعلى'}
                          className={`p-2 rounded-lg cursor-pointer transition-colors ${
                            post.isPinned
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'hover:bg-amber-500/20 text-slate-300 hover:text-amber-200'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isOwner && onEditPost && (
                        <button
                          type="button"
                          onClick={() =>
                            isEditing
                              ? setEditingPostId(null)
                              : startEditingPost(post)
                          }
                          title="تعديل المنشور والخصوصية"
                          aria-label="تعديل المنشور والخصوصية"
                          className={`p-2 rounded-lg cursor-pointer transition-colors ${
                            isEditing
                              ? 'bg-cyan-500/25 text-cyan-200'
                              : 'hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-200'
                          }`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            if (communitySettings.confirmBeforeDelete) {
                              setConfirmDeleteId(
                                confirmDeleteId === post.id ? null : post.id
                              );
                            } else {
                              onDeletePost(post.id);
                            }
                          }}
                          title="حذف المنشور"
                          aria-label="حذف المنشور"
                          className="p-2 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {!isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            updateCommunitySettings({
                              mutedAuthors: Array.from(
                                new Set([...communitySettings.mutedAuthors, post.author])
                              ),
                            });
                            showNotice(`تم كتم منشورات ${post.author} — يمكنك إعادته من الإعدادات`);
                          }}
                          title={`كتم ${post.author}`}
                          aria-label={`كتم ${post.author}`}
                          className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {!isOwner && currentUid && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportTarget(post);
                            setReportReason('');
                          }}
                          title="إبلاغ عن المنشور"
                          aria-label="إبلاغ عن المنشور"
                          className="p-2 rounded-lg hover:bg-amber-500/20 text-slate-400 hover:text-amber-200 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Delete confirmation bar */}
                  {confirmDeleteId === post.id && isOwner && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-400/45 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-rose-100 font-bold">هل تريد حذف هذا المنشور نهائياً؟</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 font-bold cursor-pointer"
                        >
                          تراجع
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeletePost(post.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                      </div>
                    </div>
                  )}

                  {post.isPinned && !communitySettings.hidePinnedBanner && (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                      <Pin className="w-3.5 h-3.5" />
                      <span>منشور مثبّت</span>
                    </div>
                  )}

                  {isEditing && isOwner ? (
                    <div className={`rounded-xl border p-3 space-y-2.5 ${inputSurface}`}>
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full bg-slate-950/75 border border-cyan-400/45 rounded-xl p-2.5 text-sm text-white outline-none resize-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            aria-label="تصنيف المنشور"
                            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white outline-none"
                          >
                            {['عام', 'مراجعات القراء', 'إعلان المنصة', 'صور وفيديو'].map(
                              (c) => (
                                <option key={c} value={c} className="bg-slate-900">
                                  {c}
                                </option>
                              )
                            )}
                          </select>

                          <select
                            value={editPrivacy}
                            onChange={(e) =>
                              setEditPrivacy(e.target.value as PostPrivacy)
                            }
                            aria-label="خصوصية المنشور"
                            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-cyan-200 font-bold outline-none"
                          >
                            <option value="public" className="bg-slate-900">الخصوصية: عامة</option>
                            <option value="friends" className="bg-slate-900">الخصوصية: الأصدقاء</option>
                            <option value="only_me" className="bg-slate-900">الخصوصية: أنا فقط</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPostId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit || !editDraft.trim()}
                            onClick={() => void handleSaveEdit(post.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-500 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <RichPostBody
                      post={post}
                      fontScale={communitySettings.composerFontSize}
                      enableBackdropCards={communitySettings.enableBackdropCards}
                      showBookCardsInline={communitySettings.showBookCardsInline}
                      showAudioWaveforms={communitySettings.showAudioWaveforms}
                      spoilerBlurEnabled={communitySettings.sensitiveContentBlur}
                      onClickHashtag={(tag) => setFeedSearch(tag)}
                      onClickMention={(name) => setFeedSearch(name)}
                      onOpenNovel={onOpenNovel}
                    />
                  )}

                  {aiSummaryByPost[post.id] && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/35 p-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-200">
                        <span className="flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>ملخص ذكي للمنشور</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleAiAnalyzePost(post)}
                          className="text-slate-300 hover:text-white cursor-pointer"
                        >
                          إخفاء
                        </button>
                      </div>
                      <p className="text-xs text-slate-100 leading-relaxed">
                        {aiSummaryByPost[post.id]}
                      </p>
                    </div>
                  )}

                  {post.mediaType &&
                    (mediaRevealed ? (
                      <PostMediaBlock post={post} />
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedMediaIds((prev) => ({ ...prev, [post.id]: true }))
                        }
                        className="w-full rounded-xl bg-slate-900/80 border border-cyan-400/35 p-3 text-xs font-bold text-cyan-200 flex items-center justify-center gap-2 cursor-pointer hover:bg-slate-900"
                      >
                        <Eye className="w-4 h-4" />
                        <span>عرض الوسائط المرفقة (وضع توفير البيانات مفعّل)</span>
                      </button>
                    ))}

                  {post.pollOptions && post.pollOptions.length > 0 && (
                    <PostPollCard post={post} currentUid={currentUid} onToast={showNotice} />
                  )}

                  {communitySettings.showHashtagsRow &&
                    extractHashtags(post.content).length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300/90">
                        {extractHashtags(post.content).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setFeedSearch(tag)}
                            className="inline-flex items-center gap-0.5 font-bold hover:text-cyan-100 cursor-pointer"
                          >
                            <Hash className="w-3 h-3" />
                            <span>{tag.replace(/^#/, '')}</span>
                          </button>
                        ))}
                      </div>
                    )}

                  {/* Interactive Actions Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs sm:text-sm text-slate-300">
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
                      <PostReactionsBar post={post} onReact={handleReactFallback} />

                      <button
                        type="button"
                        onClick={() =>
                          setOpenCommentsFor(showComments ? null : post.id)
                        }
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition-colors cursor-pointer ${
                          showComments
                            ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-100 font-bold'
                            : 'border-transparent hover:bg-white/5 hover:text-cyan-300'
                        }`}
                      >
                        <MessageCircle className="w-4 h-4 text-sky-300" />
                        <span className="tabular-nums">
                          ({Math.max(post.commentsCount ?? 0, post.comments.length)})
                        </span>
                      </button>

                      {communitySettings.allowQuoteReposts && (
                        <button
                          type="button"
                          onClick={() => startQuoteRepost(post)}
                          title="إعادة نشر مع تعليقك (اقتباس)"
                          className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                        >
                          <Quote className="w-3.5 h-3.5 text-purple-300" />
                          <span className="hidden sm:inline">اقتباس</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleSpeakPost(post)}
                        title={speakingPostId === post.id ? 'إيقاف القراءة' : 'استماع للمنشور'}
                        className={`flex items-center gap-1 cursor-pointer ${
                          speakingPostId === post.id
                            ? 'text-cyan-300 font-bold'
                            : 'hover:text-cyan-300'
                        }`}
                      >
                        {speakingPostId === post.id ? (
                          <VolumeX className="w-4 h-4" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-amber-300" />
                        )}
                        <span className="hidden sm:inline">
                          {speakingPostId === post.id ? 'إيقاف' : 'استماع'}
                        </span>
                      </button>

                      {post.content.length >= 60 && (
                        <button
                          type="button"
                          disabled={aiSummarizingId === post.id}
                          onClick={() => void handleAiAnalyzePost(post)}
                          title="تلخيص المنشور بالذكاء الاصطناعي"
                          className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer disabled:opacity-60"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {aiSummarizingId === post.id ? 'يلخّص...' : 'تلخيص'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCopyPost(post)}
                        title="نسخ نص المنشور"
                        className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-slate-300" />
                      </button>

                      {onSharePost && (
                        <button
                          type="button"
                          onClick={() => onSharePost(post)}
                          className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 text-cyan-300" />
                          <span className="tabular-nums">
                            {post.sharesCount && post.sharesCount > 0 ? post.sharesCount : 'مشاركة'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setWaShareText(
                            `${post.content || ''}\n— ${post.author} (منصة عاصم)`
                          )
                        }
                        className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer"
                        title="إرسال المنشور إلى واتساب"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">واتساب</span>
                      </button>
                    </div>

                    {communitySettings.showViewCounts && (
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <Eye className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{post.views} قراءة</span>
                      </span>
                    )}
                  </div>

                  {communitySettings.showLatestCommentPreview &&
                    !showComments &&
                    (post.lastCommentText || post.comments.length > 0) && (
                      <button
                        type="button"
                        onClick={() => setOpenCommentsFor(post.id)}
                        className="w-full text-right rounded-xl bg-slate-900/65 hover:bg-slate-900 border border-cyan-400/20 px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <MessageCircle className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                          <span className="font-bold text-cyan-200 shrink-0">
                            {post.lastCommentAuthor ||
                              post.comments[post.comments.length - 1]?.author}
                            :
                          </span>
                          <span className="text-slate-200 truncate">
                            {post.lastCommentText ||
                              post.comments[post.comments.length - 1]?.text}
                          </span>
                        </div>
                        <span className="text-[11px] text-cyan-300 font-bold shrink-0">
                          عرض الكل
                        </span>
                      </button>
                    )}

                  {showComments && (
                    <PostCommentsThread
                      post={post}
                      currentUid={currentUid}
                      userName={userName}
                      userPhoto={photoUrl}
                      isPostOwner={isOwner}
                      isWA={isWA}
                      onCommentsSynced={onCommentsSynced}
                      onFallbackLocalComment={onAddComment}
                    />
                  )}
                </article>
              );
            })}

            {visiblePosts.length === 0 && (
              <div className={`rounded-2xl border border-dashed p-10 text-center space-y-2 ${panelSurface}`}>
                <Users className="w-8 h-8 text-purple-300 mx-auto opacity-80" />
                <p className="font-display font-bold text-base text-white">
                  {feedLens === 'following'
                    ? 'لا توجد منشورات من المتابَعين بعد'
                    : posts.length === 0
                    ? 'لا توجد منشورات بعد'
                    : 'لا توجد نتائج مطابقة للبحث أو التصفية'}
                </p>
                <p className="text-xs text-slate-300">
                  {feedLens === 'following'
                    ? 'انتقل لتبويب «التريند والأعضاء» لمتابعة الكتّاب والقراء المميزين!'
                    : posts.length === 0
                    ? 'المنصة جديدة وجاهزة — انشر أول نص أو بصمة صوتية أو سلسلة أدبية!'
                    : 'جرّب تغيير عدسة العرض أو كلمة البحث أو إعدادات الفلترة.'}
                </p>
              </div>
            )}
          </div>
        </>
      )}

      <QuickWhatsAppModal
        open={waShareText !== null}
        initialMessage={waShareText || ''}
        title="إرسال المنشور إلى واتساب"
        onClose={() => setWaShareText(null)}
      />

      {reportTarget && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportTarget(null)}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-slate-950 border border-amber-400/40 p-4 space-y-3"
          >
            <h4 className="font-display font-bold text-sm text-amber-200 flex items-center gap-2">
              <Flag className="w-4 h-4" /> إرسال بلاغ للمشرفين
            </h4>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="اذكر سبب البلاغ..."
              className="w-full rounded-xl bg-slate-900 border border-white/15 p-2.5 text-xs text-white outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-slate-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!reportReason.trim() || !currentUid) return;
                  await submitContentReport({
                    postId: reportTarget.id,
                    postPreview: reportTarget.content,
                    reporterId: currentUid,
                    reporterName: userName,
                    reason: reportReason,
                  });
                  setReportTarget(null);
                  showNotice('تم إرسال البلاغ بنجاح للمراجعة');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                إرسال البلاغ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
