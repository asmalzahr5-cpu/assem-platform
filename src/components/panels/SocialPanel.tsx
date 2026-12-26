import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Users,
  Send,
  Eye,
  Globe,
  Lock,
  MessageCircle,
  Heart,
  CheckCircle2,
  Maximize2,
  Pencil,
  Share2,
  Trash2,
  Image as ImageIcon,
  Video as VideoIcon,
  Sparkles,
  Search,
  UserCheck,
  BookOpen,
  FileText,
  Wand2,
  X,
  BarChart2,
  CalendarClock,
  Flag,
  Hash,
  Pin,
} from 'lucide-react';
import type {
  CreativeAttachmentPayload,
  Novel,
  PostComment,
  PostPrivacy,
  PostReactionType,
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
  extractHashtags,
  loadBlockedUserIds,
  saveScheduledPost,
  submitContentReport,
} from '../../utils/superFeaturesCloud';
import type { MegaHubTabId } from './MegaHubPanel';

const PRIVACY_META: Record<
  PostPrivacy,
  { label: string; Icon: React.FC<{ className?: string }> }
> = {
  public: { label: 'عامة', Icon: Globe },
  friends: { label: 'الأصدقاء', Icon: Users },
  only_me: { label: 'أنا فقط', Icon: Lock },
};

interface SocialPanelProps {
  posts: SocialPost[];
  userName: string;
  currentUid?: string;
  photoUrl?: string;
  variant?: 'cosmic' | 'whatsapp';
  favoritePostIds?: string[];
  favoritePosts?: SocialPost[];
  favoriteNovels?: Novel[];
  pendingAttachment?: CreativeAttachmentPayload | null;
  onConsumePendingAttachment?: () => void;
  onOpenCreativeStudio?: () => void;
  onToggleFavoritePost?: (post: SocialPost) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onOpenNovel?: (novelId: string) => void;
  onDownloadNovel?: (novel: Novel) => void;
  onAddPost: (
    content: string,
    category?: string,
    mediaFile?: File | null,
    privacy?: PostPrivacy,
    pollOptionLabels?: string[]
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
  favoritePostIds = [],
  favoritePosts = [],
  favoriteNovels = [],
  pendingAttachment = null,
  onConsumePendingAttachment,
  onOpenCreativeStudio,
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
  const [activeSubTab, setActiveSubTab] = useState<'feed' | 'favorites'>('feed');
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState('عام');
  const [privacy, setPrivacy] = useState<PostPrivacy>('public');
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>('الكل');
  const [authorFilter, setAuthorFilter] = useState<string>('الكل');
  const [feedSort, setFeedSort] = useState<'latest' | 'likes' | 'comments'>('latest');
  const [feedSearch, setFeedSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [postSuggestionsOpen, setPostSuggestionsOpen] = useState(false);

  // Owner inline edit state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editCategory, setEditCategory] = useState('عام');
  const [editPrivacy, setEditPrivacy] = useState<PostPrivacy>('public');
  const [savingEdit, setSavingEdit] = useState(false);
  const [waShareText, setWaShareText] = useState<string | null>(null);
  const [showPollComposer, setShowPollComposer] = useState(false);
  const [pollOptionsDraft, setPollOptionsDraft] = useState<string[]>(['', '']);
  const [reportTarget, setReportTarget] = useState<SocialPost | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const blockedIds = useMemo(() => loadBlockedUserIds(), [posts.length]);
  const showNotice = (msg: string) => {
    setLocalNotice(msg);
    window.setTimeout(() => setLocalNotice((c) => (c === msg ? null : c)), 2500);
  };

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const compactInputRef = useRef<HTMLInputElement | null>(null);
  const expandedTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isWA = variant === 'whatsapp';

  const checkPostOwner = (post: SocialPost): boolean => {
    if (post.authorId) {
      return Boolean(currentUid && post.authorId === currentUid);
    }
    return post.author === userName;
  };

  // Consume attachment dispatched from Creative Studio or Libraries
  useEffect(() => {
    if (!pendingAttachment) return;
    setActiveSubTab('feed');
    setSelectedFile(pendingAttachment.file);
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
    if (file) setSelectedFile(file);
    e.target.value = '';
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean && !selectedFile) return;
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
        : '';
      const cleanPoll = showPollComposer
        ? pollOptionsDraft.map((o) => o.trim()).filter(Boolean)
        : [];
      await onAddPost(
        clean || fallbackCaption,
        category,
        selectedFile,
        privacy,
        cleanPoll.length >= 2 ? cleanPoll : undefined
      );
      setDraft('');
      setSelectedFile(null);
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

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-400/20 shrink-0 pr-0 pl-8">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500/40 to-fuchsia-500/30 border border-purple-300/50 flex items-center justify-center shadow-[0_0_12px_rgba(168,85,247,0.4)] shrink-0">
              <Users className="w-3.5 h-3.5 text-purple-200" />
            </div>
            <h3 className="font-display font-bold text-xs sm:text-sm text-white truncate">
              تواصل اجتماعي والمنشورات
            </h3>
          </div>
        </div>

        {/* Compact Stories / Status Strip */}
        <StoriesBar
          currentUserName={userName}
          currentUserPhoto={photoUrl}
          compact
          isWA={isWA}
          onOpenExpanded={onExpand}
        />

        {/* Composer with Photo, Video, Privacy & Suggestions */}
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
                <option value="public" className="bg-slate-900">
                  عامة
                </option>
                <option value="friends" className="bg-slate-900">
                  الأصدقاء
                </option>
                <option value="only_me" className="bg-slate-900">
                  أنا فقط
                </option>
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

        {/* Vertically Responsive Compact Feed Strip */}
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

  // EXPANDED FULLSCREEN SOCIAL WORKSPACE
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
  const filteredPosts = posts.filter((p) => {
    if (p.authorId && blockedIds.includes(p.authorId)) return false;
    if (filterCat === 'صور وفيديو' && !p.mediaType) return false;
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
      !p.category.toLowerCase().includes(qLower)
    ) {
      return false;
    }
    return true;
  });

  const visiblePosts = [...filteredPosts].sort((a, b) => {
    if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
    if (feedSort === 'likes') return b.likes - a.likes;
    if (feedSort === 'comments') {
      return (
        Math.max(b.commentsCount ?? 0, b.comments.length) -
        Math.max(a.commentsCount ?? 0, a.comments.length)
      );
    }
    return 0;
  });

  const favoritesTotal = favoritePosts.length + favoriteNovels.length;
  const panelSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/85 border-purple-400/35';
  const inputSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : 'bg-slate-900/90 border-purple-400/35';

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {hiddenInputs}

      {/* Top Mode Switcher: المنشورات vs المحفوظات */}
      <div className={`rounded-2xl border p-2.5 flex flex-wrap items-center justify-between gap-2 ${panelSurface}`}>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSubTab('feed')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeSubTab === 'feed'
                ? isWA
                  ? 'bg-[#00a884] text-[#111b21]'
                  : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>المنشورات ({posts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('favorites')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeSubTab === 'favorites'
                ? isWA
                  ? 'bg-[#00a884] text-[#111b21]'
                  : 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>المحفوظات ({favoritesTotal})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenMegaHubTab && (
            <button
              type="button"
              onClick={() => onOpenMegaHubTab('live')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-rose-600 to-fuchsia-600 hover:brightness-110 border border-rose-300/60 text-white text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              <span>بث مباشر</span>
            </button>
          )}
          {onOpenCreativeStudio && (
            <button
              type="button"
              onClick={onOpenCreativeStudio}
              className="px-3.5 py-2 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/50 text-fuchsia-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-4 h-4 text-fuchsia-300" />
              <span>الأدوات الإبداعية</span>
            </button>
          )}
        </div>
      </div>

      {localNotice && (
        <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-xs font-bold text-emerald-100 text-center">
          {localNotice}
        </div>
      )}

      {/* Quick Launcher Bar */}
      {onOpenMegaHubTab && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 cosmic-scroll">
          {(
            [
              ['live', '🔴 بث مباشر'],
              ['profile', '👤 الملف الشخصي'],
              ['cloud_stories', '✨ قصص 24 ساعة'],
              ['hashtags', '# الوسوم والإشارة'],
              ['polls', '📊 الاستطلاعات'],
              ['spaces', '🎙️ غرف الصوت'],
              ['friends', '🤝 الأصدقاء'],
              ['analytics', '📈 الإحصائيات'],
              ['collections', '📁 مجلدات الحفظ'],
              ['scheduled', '⏰ الجدولة والمسودات'],
              ['collab', '📖 تأليف تعاوني'],
              ['leaderboard', '🏆 لوحة الصدارة'],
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
                  : 'bg-white/5 hover:bg-cyan-500/20 border-white/10 hover:border-cyan-400/50 text-cyan-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {activeSubTab === 'favorites' ? (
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
      ) : (
        <>
          {/* Stories / Status & Daily Literary Quote */}
          <StoriesBar
            currentUserName={userName}
            currentUserPhoto={photoUrl}
            isWA={isWA}
          />

          {/* Full Post Composer with Photo, Video, Privacy & Suggestions */}
          <form
            onSubmit={(e) => void handlePublish(e)}
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${panelSurface}`}
          >
            <div className="flex items-start gap-3">
              <UserAvatar size="md" withCrown photoUrl={photoUrl} />
              <div className="flex-1 space-y-3">
                <textarea
                  ref={expandedTextareaRef}
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`شارك منشورك أو صورك أو مقاطع الفيديو مع المجتمع يا ${userName}...`}
                  className={`w-full border focus:border-cyan-400 rounded-xl p-3 text-sm text-white placeholder:text-slate-400 outline-none resize-none ${inputSurface}`}
                />

                {/* Selected Photo/Video/PDF Preview */}
                {selectedFile && (previewUrl || selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name)) && (
                  <div className={`relative rounded-xl overflow-hidden border border-cyan-400/45 p-3 ${inputSurface}`}>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      aria-label="إزالة الملف المرفق"
                      className="absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    {selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name) ? (
                      <div className="flex items-center gap-3 pl-10">
                        <div className="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                          <FileText className="w-6 h-6 text-rose-300" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-extrabold text-sm text-white truncate">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-cyan-300">
                            ملف PDF جاهز للنشر · {(selectedFile.size / 1024).toFixed(0)} KB — اكتب منشورك في الأعلى ثم اضغط «نشر المنشور»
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

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="btn-3d-cyan flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 text-xs font-bold cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-cyan-300" />
                      <span>إرفاق صورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="btn-3d-purple flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/55 text-fuchsia-100 text-xs font-bold cursor-pointer"
                    >
                      <VideoIcon className="w-4 h-4 text-fuchsia-300" />
                      <span>إرفاق فيديو</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostSuggestionsOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/55 text-amber-100 text-xs font-bold cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>اقتراحات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPollComposer((v) => !v)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        showPollComposer
                          ? 'bg-cyan-500/30 border-cyan-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:text-cyan-200'
                      }`}
                    >
                      <BarChart2 className="w-4 h-4 text-cyan-300" />
                      <span>استطلاع</span>
                    </button>
                    {currentUid && draft.trim() && (
                      <button
                        type="button"
                        onClick={async () => {
                          await saveScheduledPost(currentUid, {
                            id: `sch_${Date.now()}`,
                            content: draft.trim(),
                            category,
                            privacy,
                            status: 'draft',
                            scheduledForMs: Date.now() + 3600000,
                          });
                          setDraft('');
                          showNotice('تم حفظ المسودة في قسم الجدولة والمسودات!');
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/45 text-indigo-100 text-xs font-bold cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>مسودة</span>
                      </button>
                    )}

                    <div className="flex flex-wrap items-center gap-1">
                      {['عام', 'مراجعات القراء', 'إعلان المنصة'].map((cat) => (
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
                    {/* Privacy Selector */}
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

          {/* Quick Search + Author Filter + Category Tabs */}
          <div className={`rounded-2xl border p-3.5 space-y-3 ${panelSurface}`}>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className={`flex-1 flex items-center gap-2 rounded-xl border px-3 py-2 ${inputSurface}`}>
                <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                <input
                  type="text"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                  placeholder="بحث سريع في المنشورات أو الكتّاب أو الوسائط..."
                  className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none min-w-0"
                />
                {feedSearch && (
                  <button
                    type="button"
                    onClick={() => setFeedSearch('')}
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
                <option value="latest" className="bg-slate-900">الأحدث أولاً</option>
                <option value="likes" className="bg-slate-900">الأكثر تفاعلاً</option>
                <option value="comments" className="bg-slate-900">الأكثر تعليقاً</option>
              </select>
            </div>
          </div>

          {/* Posts Feed */}
          <div className="space-y-4">
            {visiblePosts.map((post) => {
              const showComments = openCommentsFor === post.id;
              const isFav = favoritePostIds.includes(post.id);
              const isOwner = checkPostOwner(post);
              const isEditing = editingPostId === post.id;
              const postPrivacy: PostPrivacy = post.privacy ?? 'public';
              const PrivInfo = PRIVACY_META[postPrivacy];
              const PrivIcon = PrivInfo.Icon;

              return (
                <div
                  key={post.id}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${panelSurface}`}
                >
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
                            بقلم: {post.author}
                          </span>
                          {post.verified && (
                            <CheckCircle2 className="w-4 h-4 text-sky-400" />
                          )}
                          <span className="text-xs text-purple-300/80">
                            · {post.category}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              postPrivacy === 'only_me'
                                ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                                : postPrivacy === 'friends'
                                ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200'
                                : 'bg-white/5 border-white/15 text-slate-300'
                            }`}
                          >
                            <PrivIcon className="w-3 h-3" />
                            <span>{PrivInfo.label}</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span dir="ltr">{post.timestamp}</span>
                          {post.editedAt && (
                            <span className="text-[10.5px] text-cyan-300/80">
                              (تم التعديل)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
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
                            {isFav ? 'في المفضلة' : 'حفظ'}
                          </span>
                        </button>
                      )}

                      {/* Strictly Owner-Only Controls: Edit, Privacy & Delete */}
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
                          onClick={() => onDeletePost(post.id)}
                          title="حذف المنشور"
                          aria-label="حذف المنشور"
                          className="p-2 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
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

                  {post.isPinned && (
                    <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/45 text-[10.5px] font-bold text-amber-200">
                      <Pin className="w-3 h-3" /> منشور مثبّت من الإدارة
                    </div>
                  )}

                  {/* Inline Owner Edit Form vs Read Content */}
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
                            <option value="public" className="bg-slate-900">
                              الخصوصية: عامة
                            </option>
                            <option value="friends" className="bg-slate-900">
                              الخصوصية: الأصدقاء
                            </option>
                            <option value="only_me" className="bg-slate-900">
                              الخصوصية: أنا فقط
                            </option>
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
                    <p className="text-sm sm:text-base text-slate-100 leading-relaxed whitespace-pre-wrap">
                      {post.content}
                    </p>
                  )}

                  {post.mediaType && <PostMediaBlock post={post} />}

                  {post.pollOptions && post.pollOptions.length > 0 && (
                    <PostPollCard post={post} currentUid={currentUid} onToast={showNotice} />
                  )}

                  {extractHashtags(post.content).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {extractHashtags(post.content).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setFeedSearch(tag)}
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-400/35 text-[10.5px] font-bold text-cyan-200 cursor-pointer"
                        >
                          <Hash className="w-2.5 h-2.5" />
                          {tag.replace(/^#/, '')}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs sm:text-sm text-slate-300">
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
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
                          التعليقات ({Math.max(post.commentsCount ?? 0, post.comments.length)})
                        </span>
                      </button>

                      {onSharePost && (
                        <button
                          type="button"
                          onClick={() => onSharePost(post)}
                          className="flex items-center gap-1.5 hover:text-cyan-300 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 text-cyan-300" />
                          <span className="tabular-nums">
                            مشاركة
                            {post.sharesCount && post.sharesCount > 0
                              ? ` (${post.sharesCount})`
                              : ''}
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
                        className="flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 cursor-pointer"
                        title="إرسال المنشور إلى واتساب"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </button>
                    </div>

                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Eye className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{post.views} قراءة</span>
                    </span>
                  </div>

                  {/* Live Latest Comment Preview when collapsed (reaches other user immediately!) */}
                  {!showComments && (post.lastCommentText || post.comments.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setOpenCommentsFor(post.id)}
                      className="w-full text-right rounded-xl bg-slate-900/65 hover:bg-slate-900 border border-cyan-400/20 px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MessageCircle className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span className="font-bold text-cyan-200 shrink-0">
                          {post.lastCommentAuthor || post.comments[post.comments.length - 1]?.author}:
                        </span>
                        <span className="text-slate-200 truncate">
                          {post.lastCommentText || post.comments[post.comments.length - 1]?.text}
                        </span>
                      </div>
                      <span className="text-[10.5px] text-cyan-300 font-bold shrink-0">
                        عرض الكل
                      </span>
                    </button>
                  )}

                  {/* Real-time Comments Thread */}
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
                </div>
              );
            })}
            {visiblePosts.length === 0 && (
              <div className={`rounded-2xl border border-dashed p-10 text-center space-y-2 ${panelSurface}`}>
                <Users className="w-8 h-8 text-purple-300 mx-auto opacity-80" />
                <p className="font-display font-bold text-base text-white">
                  {posts.length === 0
                    ? 'لا توجد منشورات بعد'
                    : 'لا توجد نتائج مطابقة للبحث أو التصفية'}
                </p>
                <p className="text-xs text-slate-300">
                  {posts.length === 0
                    ? 'المنصة جديدة وجاهزة — انشر أول نص أو صورة أو فيديو في الأعلى!'
                    : 'جرّب تغيير كلمة البحث أو اختيار كاتب أو تصنيف آخر.'}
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

