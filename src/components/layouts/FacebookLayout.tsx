import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  Film,
  FolderDown,
  Globe,
  Headphones,
  Heart,
  Home,
  Image as ImageIcon,
  Layers,
  Library,
  Lock,
  MessageCircle,
  Pencil,
  Phone,
  Play,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import { InviteFriendsModal } from '../InviteFriendsModal';
import {
  fetchFreshRegisteredUsers,
  getPresenceBadge,
  loadAllKnownUsersForever,
  mergeAllKnownUsers,
} from '../../utils/presenceAndRequests';
import type {
  AppMessage,
  AppNotification,
  AppSettings,
  CallType,
  CoverTheme,
  CreativeAttachmentPayload,
  DirectChatThread,
  InterfaceLayout,
  MediaFileItem,
  Novel,
  NovelComment,
  PostPrivacy,
  RegisteredUser,
  SavedAccountProfile,
  SocialPost,
} from '../../types';
import type { WebRTCCallController } from '../../hooks/useWebRTCCall';
import { AssemEmblemA3D, BookCoverArt, UserAvatar } from '../Artwork';
import { ChatPanel } from '../panels/ChatPanel';
import { NovelsShowcasePanel } from '../panels/NovelsShowcasePanel';
import { LibraryPanel } from '../panels/LibraryPanel';
import { SettingsPanel } from '../panels/SettingsPanel';
import { DockWorkspaceModal } from '../panels/DockWorkspaceModal';
import { MediaGalleryWorkspace } from '../panels/MediaShowcasePanels';
import { PostMediaBlock } from '../panels/PostMediaBlock';
import { WritingSuggestionsModal } from '../panels/WritingSuggestionsModal';
import { CreativeStudioPanel } from '../panels/CreativeStudioPanel';
import { DelightStudioPanel } from '../panels/DelightStudioPanel';
import { FavoritesWorkspace } from '../panels/FavoritesWorkspace';
import { AssemBrowserPanel } from '../panels/AssemBrowserPanel';

const AssemNavEmblem: React.FC<{ className?: string }> = () => (
  <AssemEmblemA3D size="xs" />
);

const FB_PRIVACY_META: Record<
  PostPrivacy,
  { label: string; Icon: React.FC<{ className?: string }> }
> = {
  public: { label: 'عامة', Icon: Globe },
  friends: { label: 'الأصدقاء', Icon: Users },
  only_me: { label: 'أنا فقط', Icon: Lock },
};

interface FacebookLayoutProps {
  authUser: { uid: string; displayName: string; photoUrl?: string } | null;
  settings: AppSettings;
  novels: Novel[];
  publishedNovels?: Novel[];
  savedNovelIds?: Set<string>;
  favoritePostIds?: string[];
  favoriteNovelIds?: string[];
  favoritePosts?: SocialPost[];
  favoriteNovels?: Novel[];
  novelComments?: NovelComment[];
  activeNovelId: string;
  activeChapterId: string;
  bookmarks: string[];
  posts: SocialPost[];
  files: MediaFileItem[];
  notifications: AppNotification[];
  messages: AppMessage[];
  registeredUsers: RegisteredUser[];
  chatThreads: DirectChatThread[];
  selectedChatPeerId: string | null;
  unreadDirectCount: number;
  unreadNotifs: number;
  isOnline?: boolean;
  rtc: WebRTCCallController;
  pendingChatAttachment?: CreativeAttachmentPayload | null;
  pendingPostAttachment?: CreativeAttachmentPayload | null;
  onConsumePendingChatAttachment?: () => void;
  onConsumePendingPostAttachment?: () => void;
  onAttachCreativeToPost?: (file: File, caption: string) => void;
  onAttachCreativeToChat?: (file: File, caption: string, peerId?: string) => void;
  onToggleFavoritePost?: (post: SocialPost) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onSelectChatPeer: (peerId: string | null) => void;
  onStartDirectCall: (peer: RegisteredUser, callType: CallType) => void;
  onSelectNovel: (novelId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onToggleBookmark: (chapterId: string) => void;
  onDownloadNovel: (novel: Novel) => void;
  onSaveToLibrary?: (novel: Novel) => void;
  onRemoveFromLibrary?: (novelId: string) => void;
  onPublishNovel?: (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    coverTheme: CoverTheme;
    chapters: { title: string; content: string }[];
  }) => void | Promise<void>;
  onAddNovelComment?: (novelId: string, text: string) => void | Promise<void>;
  onImportBookFile: (file: File) => void;
  onOpenPdfPicker?: () => void;
  onOpenFile?: (file: MediaFileItem) => void;
  onCreateNovel: (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    chapterTitle: string;
    chapterBody: string;
    coverTheme: CoverTheme;
  }) => void;
  onAddPost: (
    content: string,
    category?: string,
    mediaFile?: File | null,
    privacy?: PostPrivacy
  ) => void | Promise<void>;
  onEditPost?: (
    postId: string,
    updates: { content: string; category: string; privacy: PostPrivacy }
  ) => void | Promise<void>;
  onSharePost?: (post: SocialPost) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeletePost: (postId: string) => void;
  onUploadFile: (file: File) => void | Promise<void>;
  onDeleteFile: (id: string) => void;
  onMarkAllRead: () => void;
  onToggleNotificationRead?: (id: string) => void;
  onReplyMessage: (msgId: string, text: string) => void;
  savedAccounts?: SavedAccountProfile[];
  activeSlotId?: string;
  onSwitchAccount?: (slotId: string) => void;
  onAddAccount?: () => void;
  onRemoveSavedAccount?: (slotId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetLocalCache: () => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
  onRegisterBackLayer?: (handler: (() => boolean) | null) => void;
  onOpenCommandPalette?: () => void;
}

type FacebookTab =
  | 'feed'
  | 'creative'
  | 'oasis'
  | 'saved'
  | 'videos'
  | 'vidmate'
  | 'photos'
  | 'novels'
  | 'library'
  | 'files'
  | 'messenger'
  | 'calls'
  | 'notifications'
  | 'settings';

export const FacebookLayout: React.FC<FacebookLayoutProps> = (props) => {
  const [activeTab, setActiveTab] = useState<FacebookTab>('feed');
  const [callMode, setCallMode] = useState<'voice' | 'video'>('video');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [authorFilter, setAuthorFilter] = useState<string>('الكل');
  const [draft, setDraft] = useState('');
  const [postCategory, setPostCategory] = useState('عام');
  const [postPrivacy, setPostPrivacy] = useState<PostPrivacy>('public');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [postSuggestionsOpen, setPostSuggestionsOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editCategory, setEditCategory] = useState('عام');
  const [editPrivacy, setEditPrivacy] = useState<PostPrivacy>('public');
  const [savingEdit, setSavingEdit] = useState(false);

  const { onRegisterBackLayer } = props;
  useEffect(() => {
    if (!onRegisterBackLayer) return;
    if (postSuggestionsOpen) {
      onRegisterBackLayer(() => {
        setPostSuggestionsOpen(false);
        return true;
      });
      return () => onRegisterBackLayer(null);
    }
    if (accountMenuOpen) {
      onRegisterBackLayer(() => {
        setAccountMenuOpen(false);
        return true;
      });
      return () => onRegisterBackLayer(null);
    }
    if (activeTab !== 'feed') {
      onRegisterBackLayer(() => {
        setActiveTab('feed');
        return true;
      });
      return () => onRegisterBackLayer(null);
    }
    onRegisterBackLayer(null);
    return () => onRegisterBackLayer(null);
  }, [postSuggestionsOpen, accountMenuOpen, activeTab, onRegisterBackLayer]);

  const imageRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLInputElement | null>(null);
  const draftInputRef = useRef<HTMLInputElement | null>(null);

  // Consume Creative Studio attachment when sent to Posts
  useEffect(() => {
    if (!props.pendingPostAttachment) return;
    setActiveTab('feed');
    setSelectedFile(props.pendingPostAttachment.file);
    if (props.pendingPostAttachment.caption && !draft.trim()) {
      setDraft(props.pendingPostAttachment.caption);
    }
    props.onConsumePendingPostAttachment?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.pendingPostAttachment?.id]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean && !selectedFile) return;
    setPublishing(true);
    try {
      const isPdfFile =
        selectedFile &&
        (selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name));
      const fallback = selectedFile
        ? isPdfFile
          ? `📖 كتاب PDF: ${selectedFile.name.replace(/\.pdf$/i, '')}`
          : selectedFile.type.startsWith('video/')
          ? `فيديو: ${selectedFile.name}`
          : `صورة: ${selectedFile.name}`
        : '';
      await props.onAddPost(
        clean || fallback,
        selectedFile && postCategory === 'عام'
          ? isPdfFile
            ? 'مراجعات القراء'
            : 'صور وفيديو'
          : postCategory,
        selectedFile,
        postPrivacy
      );
      setDraft('');
      setSelectedFile(null);
    } finally {
      setPublishing(false);
    }
  };

  const myUid = props.authUser?.uid ?? '';
  const checkPostOwner = (post: SocialPost): boolean => {
    if (post.authorId) {
      return Boolean(myUid && post.authorId === myUid);
    }
    return post.author === props.settings.userName;
  };

  const handleStartEdit = (post: SocialPost) => {
    if (!checkPostOwner(post)) return;
    setEditingPostId(post.id);
    setEditDraft(post.content);
    setEditCategory(post.category || 'عام');
    setEditPrivacy(post.privacy ?? 'public');
  };

  const handleSaveEdit = async (post: SocialPost) => {
    const clean = editDraft.trim();
    if (!clean || !props.onEditPost) return;
    setSavingEdit(true);
    try {
      await props.onEditPost(post.id, {
        content: clean,
        category: editCategory,
        privacy: editPrivacy,
      });
      setEditingPostId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSwitchLayout = (layout: InterfaceLayout) => {
    props.onUpdateSettings({ interfaceLayout: layout });
    props.onToast(
      layout === 'cosmic'
        ? 'تم التحويل إلى واجهة عاصم رقم 1 (الكوني 3D)'
        : layout === 'whatsapp'
        ? 'تم التحويل إلى واجهة عاصم رقم 3'
        : 'تم تفعيل واجهة عاصم رقم 2'
    );
  };

  const uniqueAuthors = useMemo(() => {
    const set = new Set<string>();
    props.posts.forEach((p) => {
      if (p.author.trim()) set.add(p.author.trim());
    });
    return Array.from(set);
  }, [props.posts]);

  const filteredPosts = props.posts.filter((p) => {
    if (categoryFilter === 'صور وفيديو' && !p.mediaType) return false;
    if (categoryFilter === 'صور فقط' && p.mediaType !== 'image') return false;
    if (categoryFilter === 'فيديو فقط' && p.mediaType !== 'video') return false;
    if (
      categoryFilter !== 'الكل' &&
      categoryFilter !== 'صور وفيديو' &&
      categoryFilter !== 'صور فقط' &&
      categoryFilter !== 'فيديو فقط' &&
      p.category !== categoryFilter
    ) {
      return false;
    }
    if (authorFilter !== 'الكل' && p.author.trim() !== authorFilter) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      if (
        !p.content.toLowerCase().includes(q) &&
        !p.author.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const favTotal =
    (props.favoritePosts?.length ?? 0) + (props.favoriteNovels?.length ?? 0);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [refreshingUsers, setRefreshingUsers] = useState(false);
  const [extraUsers, setExtraUsers] = useState<RegisteredUser[]>([]);

  const contacts = useMemo(() => {
    const merged = mergeAllKnownUsers(
      [...loadAllKnownUsersForever(), ...props.registeredUsers, ...extraUsers],
      props.chatThreads,
      myUid
    );
    return merged.sort(
      (a, b) =>
        Number(getPresenceBadge(b).active) - Number(getPresenceBadge(a).active)
    );
  }, [props.registeredUsers, extraUsers, props.chatThreads, myUid]);

  const handleRefreshContacts = async () => {
    setRefreshingUsers(true);
    try {
      const fresh = await fetchFreshRegisteredUsers();
      if (fresh.length > 0) setExtraUsers(fresh);
      const onlineCount = fresh.filter((u) => getPresenceBadge(u).active).length;
      props.onToast(
        fresh.length > 0
          ? `تم تحديث المستخدمين: ${onlineCount} متصل الآن`
          : 'تم التحقق من قائمة المستخدمين'
      );
    } catch {
      props.onToast('تعذر التحديث الآن — القائمة المحفوظة معروضة');
    } finally {
      setRefreshingUsers(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="h-[100lvh] w-screen fb-cosmic-shell text-[#e4e6eb] flex flex-col overflow-hidden"
    >
      <input
        ref={imageRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setSelectedFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={videoRef}
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setSelectedFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />
      <WritingSuggestionsModal
        isOpen={postSuggestionsOpen}
        mode="post"
        variant="facebook"
        onSelectSuggestion={(text, insertMode) => {
          setDraft((prev) =>
            insertMode === 'append' && prev.trim() ? `${prev.trim()}\n${text}` : text
          );
          requestAnimationFrame(() => draftInputRef.current?.focus());
        }}
        onClose={() => setPostSuggestionsOpen(false)}
      />

      {/* Top Facebook Luminous Navigation Bar */}
      <header className="h-14 fb-luminous-bar border-b px-2.5 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-30">
        {/* Right: Brand + Search */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="shrink-0 cursor-pointer transition-transform hover:scale-105"
            title="عاصم"
          >
            <AssemEmblemA3D size="sm" shape="circle" flashPulse />
          </button>
          <div className="hidden md:flex items-center gap-2 bg-slate-950/75 border border-cyan-400/40 rounded-full px-3.5 py-1.5 w-48 shadow-[0_0_12px_rgba(56,189,248,0.18)]">
            <Search className="w-4 h-4 text-cyan-300 shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث في المنصة..."
              className="flex-1 bg-transparent text-xs text-[#e4e6eb] placeholder:text-slate-400 outline-none min-w-0"
            />
          </div>
        </div>

        {/* Center: Iconic Facebook Tabs */}
        <nav className="hidden md:flex items-center gap-1 h-full overflow-x-auto no-scrollbar">
          {(
            [
              ['feed', 'الرئيسية', Home],
              ['creative', 'الذكاء و3D', Wand2],
              ['oasis', 'الواحة', Headphones],
              ['saved', 'المحفوظات', Bookmark],
              ['vidmate', 'متصفح 𝓐', AssemNavEmblem],
              ['videos', 'الفيديو', Film],
              ['photos', 'الصور', ImageIcon],
              ['novels', 'الروايات', BookOpen],
              ['library', 'المكتبة', Library],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                title={label}
                className={`relative h-full px-2.5 sm:px-3.5 flex items-center gap-1.5 border-b-[3px] transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'border-cyan-300 text-cyan-200 drop-shadow-[0_0_10px_rgba(56,189,248,0.55)]'
                    : 'border-transparent text-slate-300 hover:bg-white/10 rounded-t-lg'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="hidden xl:inline text-xs font-bold">
                  {label}
                </span>
                {id === 'saved' && favTotal > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#1877f2] text-white text-[9.5px] font-bold tabular-nums shadow-[0_0_10px_rgba(24,119,242,0.5)]">
                    {favTotal}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile Center Brand Title */}
        <div className="md:hidden min-w-0 flex-1 text-center">
          <p className="font-display font-extrabold text-xs text-white truncate drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]">
            {props.settings.userName} · مجتمع التواصل
          </p>
        </div>

        {/* Left: Switcher + Messenger + Notifications + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {props.isOnline === false && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10.5px] font-bold">
              <WifiOff className="w-3 h-3" />
              <span>دون إنترنت</span>
            </span>
          )}
          <div className="hidden xl:flex items-center gap-1 bg-slate-950/80 border border-cyan-400/35 rounded-full p-1">
            <Layers className="w-3.5 h-3.5 text-cyan-300 mx-1.5" />
            {(
              [
                ['cosmic', 'عاصم 1'],
                ['facebook', 'عاصم 2'],
                ['whatsapp', 'عاصم 3'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSwitchLayout(mode)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  props.settings.interfaceLayout === mode
                    ? 'bg-gradient-to-r from-[#1877f2] to-cyan-500 text-white shadow-[0_0_14px_rgba(24,119,242,0.55)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {props.onOpenCommandPalette && (
            <button
              type="button"
              onClick={props.onOpenCommandPalette}
              title="الانتقال السريع والأوامر (Ctrl+K)"
              className="w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-amber-400/50 text-amber-300 flex items-center justify-center cursor-pointer transition-all"
            >
              <Compass className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('messenger')}
            title="الماسنجر والدردشة"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center cursor-pointer border transition-all ${
              activeTab === 'messenger'
                ? 'bg-[#1877f2] border-cyan-300 text-white shadow-[0_0_16px_rgba(24,119,242,0.65)]'
                : 'bg-slate-950/80 hover:bg-slate-900 border-cyan-400/40 text-cyan-200'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            {props.unreadDirectCount > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#e41e3f] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {props.unreadDirectCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            title="الإشعارات"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center cursor-pointer border transition-all ${
              activeTab === 'notifications'
                ? 'bg-[#1877f2] border-cyan-300 text-white shadow-[0_0_16px_rgba(24,119,242,0.65)]'
                : 'bg-slate-950/80 hover:bg-slate-900 border-cyan-400/40 text-amber-200'
            }`}
          >
            <Bell className="w-4 h-4" />
            {props.unreadNotifs > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#e41e3f] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {props.unreadNotifs}
              </span>
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              title="الملف الشخصي وتبديل الحسابات"
              className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-cyan-400/55 px-2 sm:px-2.5 py-1 cursor-pointer transition-all shadow-[0_0_18px_rgba(56,189,248,0.3)]"
            >
              <UserAvatar
                size="sm"
                withCrown={props.settings.showCrown !== false}
                photoUrl={props.settings.photoUrl}
              />
              <span className="text-[11px] sm:text-xs font-extrabold text-white max-w-[85px] sm:max-w-[140px] truncate">
                {props.settings.userName}
              </span>
            </button>

            {accountMenuOpen && (
              <div className="absolute left-0 top-12 z-50 w-72 rounded-2xl fb-luminous-card shadow-2xl p-3 space-y-2.5">
                {/* Lightweight Profile Summary Card */}
                <div className="rounded-xl bg-slate-950/80 border border-cyan-400/35 p-2.5 flex items-center gap-2.5">
                  <UserAvatar
                    size="md"
                    withCrown={props.settings.showCrown !== false}
                    photoUrl={props.settings.photoUrl}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-xs text-white truncate">
                      {props.settings.userName}
                    </p>
                    <p className="text-[11px] text-cyan-300 truncate">
                      {props.settings.role || 'عضو في عالم عاصم'}
                    </p>
                    {props.settings.bio && (
                      <p className="text-[10.5px] text-slate-300 line-clamp-1 mt-0.5">
                        {props.settings.bio}
                      </p>
                    )}
                  </div>
                </div>

                <p className="px-1 text-[10px] font-bold text-cyan-300">
                  تبديل الحسابات وإدارتها
                </p>
                <div className="space-y-1 max-h-40 overflow-y-auto cosmic-scroll">
                  {(props.savedAccounts ?? []).map((acc) => {
                    const isActive = acc.slotId === props.activeSlotId;
                    return (
                      <button
                        key={acc.slotId}
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          if (!isActive) props.onSwitchAccount?.(acc.slotId);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-right cursor-pointer ${
                          isActive
                            ? 'bg-[#1877f2]/25 border border-cyan-400/50 text-white'
                            : 'hover:bg-white/10 text-[#e4e6eb]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <UserAvatar size="sm" photoUrl={acc.photoUrl} />
                          <span className="text-xs font-bold truncate">
                            {acc.displayName}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#45bd62] shrink-0">
                          {isActive ? 'نشط' : 'تبديل'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    props.onAddAccount?.();
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#1877f2] to-cyan-500 text-white text-xs font-bold cursor-pointer shadow-[0_0_16px_rgba(24,119,242,0.5)]"
                >
                  + إضافة حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setActiveTab('settings');
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-white/15 text-xs text-[#e4e6eb] font-bold cursor-pointer"
                >
                  إعدادات الحساب والواجهة
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            title="الإعدادات وتغيير الواجهة"
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer border transition-all ${
              activeTab === 'settings'
                ? 'bg-[#1877f2] border-cyan-300 text-white shadow-[0_0_16px_rgba(24,119,242,0.65)]'
                : 'bg-slate-950/80 hover:bg-slate-900 border-amber-400/45 text-amber-200'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Scroll Container */}
      <main className="flex-1 min-h-0 overflow-y-auto cosmic-scroll p-2.5 sm:p-5">
        {activeTab === 'feed' && (
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Right Sidebar: User Profile & Shortcuts */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col gap-2 sticky top-0">
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#3a3b3c] text-right cursor-pointer transition-colors"
              >
                <UserAvatar
                  size="sm"
                  withCrown={props.settings.showCrown !== false}
                  photoUrl={props.settings.photoUrl}
                />
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm text-white truncate">
                    {props.settings.userName}
                  </p>
                  <p className="text-[11px] text-[#b0b3b8] truncate">
                    {props.settings.role || 'عضو في عالم عاصم'}
                  </p>
                </div>
              </button>

              {(
                [
                  ['messenger', 'الماسنجر والرسائل', MessageCircle, 'text-[#0084ff]'],
                  ['creative', 'مركز الذكاء و3D والملفات والصوت', Wand2, 'text-fuchsia-400'],
                  ['oasis', 'واحة الاقتباسات والتركيز والأجواء', Headphones, 'text-emerald-300'],
                  ['saved', `المحفوظات والمفضلة (${favTotal})`, Bookmark, 'text-amber-300'],
                  ['novels', 'الروايات المنشورة وفصولها', BookOpen, 'text-amber-400'],
                  ['library', 'مكتبة عاصم زاهر', Library, 'text-cyan-400'],
                  ['files', 'الملفات والكتب المرفوعة', FolderDown, 'text-emerald-300'],
                  ['photos', 'ألبوم الصور', ImageIcon, 'text-[#45bd62]'],
                  ['videos', 'مقاطع الفيديو', Film, 'text-[#f3425f]'],
                  ['vidmate', 'متصفح عاصم 𝓐', AssemNavEmblem, 'text-cyan-300'],
                  ['calls', 'مكالمات الصوت والفيديو', Video, 'text-purple-400'],
                  ['settings', 'الإعدادات وتغيير الواجهة', Settings, 'text-[#b0b3b8]'],
                ] as const
              ).map(([tabId, label, Icon, color]) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#3a3b3c] text-right cursor-pointer transition-colors"
                >
                  <Icon className={`w-5 h-5 ${color} shrink-0`} />
                  <span className="text-sm font-semibold text-[#e4e6eb] truncate">
                    {label}
                  </span>
                </button>
              ))}
            </aside>

            {/* Center Feed Column: Stories + Rich Media Composer + Quick Filter + Feed */}
            <section className="lg:col-span-6 space-y-4">
              {/* Stories / Featured Novels Strip */}
              <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                {Array.from(
                  new Map(
                    [...(props.publishedNovels ?? []), ...props.novels].map((n) => [
                      n.id,
                      n,
                    ])
                  ).values()
                ).map((novel) => (
                  <button
                    key={novel.id}
                    type="button"
                    onClick={() => {
                      props.onSelectNovel(novel.id);
                      setActiveTab('novels');
                    }}
                    className="relative w-28 sm:w-32 h-44 rounded-2xl overflow-hidden fb-luminous-card fb-story-glow border-cyan-400/50 hover:border-amber-300/80 shrink-0 group cursor-pointer text-right transition-all"
                  >
                    <div className="w-full h-full flex items-center justify-center p-2">
                      <BookCoverArt
                        theme={novel.coverTheme}
                        title={novel.title}
                        className="w-24 h-36"
                      />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2">
                      <p className="font-display font-bold text-xs text-white truncate">
                        {novel.title}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Facebook-Style Rich Luminous Composer with Photo, Video & Suggestions */}
              <form
                onSubmit={(e) => void handlePublish(e)}
                className="rounded-2xl fb-luminous-card p-4 space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <UserAvatar size="sm" photoUrl={props.settings.photoUrl} />
                  <input
                    ref={draftInputRef}
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`بم تفكر يا ${props.settings.userName}؟ شارك نصاً أو صورة أو فيديو...`}
                    className="flex-1 bg-[#3a3b3c] hover:bg-[#4e4f50]/70 focus:bg-[#3a3b3c] rounded-full px-4 py-2.5 text-sm text-[#e4e6eb] placeholder:text-[#b0b3b8] outline-none"
                  />
                </div>

                {selectedFile && (previewUrl || selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name)) && (
                  <div className="relative rounded-xl overflow-hidden border border-[#3e4042] bg-[#18191a] p-3">
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      aria-label="إزالة المرفق"
                      className="absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full bg-black/75 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    {selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name) ? (
                      <div className="flex items-center gap-3 pl-10">
                        <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-rose-300" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-bold text-sm text-white truncate">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-[#b0b3b8]">
                            ملف PDF مرفق وجاهز للنشر ({(selectedFile.size / 1024).toFixed(0)} KB)
                          </p>
                        </div>
                      </div>
                    ) : selectedFile.type.startsWith('video/') && previewUrl ? (
                      <video
                        src={previewUrl}
                        controls
                        playsInline
                        className="w-full max-h-72 rounded-lg bg-black object-contain"
                      />
                    ) : previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={selectedFile.name}
                        className="w-full max-h-72 rounded-lg object-contain"
                      />
                    ) : null}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['عام', 'مراجعات القراء', 'إعلان المنصة'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPostCategory(cat)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          postCategory === cat
                            ? 'bg-[#1877f2] text-white'
                            : 'bg-[#3a3b3c] text-[#b0b3b8] hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Facebook Post Audience / Privacy Selector */}
                  <div className="flex items-center gap-1 bg-[#18191a] border border-[#3e4042] rounded-full p-0.5">
                    {(['public', 'friends', 'only_me'] as const).map((priv) => {
                      const meta = FB_PRIVACY_META[priv];
                      const PIcon = meta.Icon;
                      const active = postPrivacy === priv;
                      return (
                        <button
                          key={priv}
                          type="button"
                          onClick={() => setPostPrivacy(priv)}
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1877f2] text-white'
                              : 'text-[#b0b3b8] hover:text-white'
                          }`}
                        >
                          <PIcon className="w-3 h-3" />
                          <span>{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[#3e4042] pt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => imageRef.current?.click()}
                      className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg hover:bg-[#3a3b3c] text-xs font-bold text-[#e4e6eb] cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#45bd62]" />
                      <span>صورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => videoRef.current?.click()}
                      className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg hover:bg-[#3a3b3c] text-xs font-bold text-[#e4e6eb] cursor-pointer"
                    >
                      <Video className="w-4 h-4 text-[#f3425f]" />
                      <span>فيديو</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostSuggestionsOpen(true)}
                      className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#1877f2]/15 hover:bg-[#1877f2]/30 border border-[#1877f2]/40 text-xs font-bold text-[#e4e6eb] cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>اقتراحات منشورات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('creative')}
                      className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/30 border border-fuchsia-400/40 text-xs font-bold text-fuchsia-200 cursor-pointer"
                    >
                      <Wand2 className="w-4 h-4 text-fuchsia-300" />
                      <span>أدوات إبداعية</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={publishing || (!draft.trim() && !selectedFile)}
                    className="px-5 py-2 rounded-lg bg-[#1877f2] hover:bg-[#166fe5] text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{publishing ? 'جاري النشر...' : 'نشر'}</span>
                  </button>
                </div>
              </form>

              {/* Quick Feed Search + Type & Author Filters */}
              <div className="rounded-2xl fb-luminous-card p-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex-1 flex items-center gap-2 bg-[#3a3b3c] rounded-full px-3 py-1.5">
                    <Search className="w-4 h-4 text-[#b0b3b8] shrink-0" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="بحث سريع في المنشورات أو الكتّاب..."
                      className="flex-1 bg-transparent text-xs text-white placeholder:text-[#b0b3b8] outline-none min-w-0"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#3a3b3c] rounded-full px-3 py-1.5 sm:w-48">
                    <UserCheck className="w-3.5 h-3.5 text-[#1877f2] shrink-0" />
                    <select
                      value={authorFilter}
                      onChange={(e) => setAuthorFilter(e.target.value)}
                      aria-label="تصفية حسب الكاتب"
                      className="flex-1 bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
                    >
                      <option value="الكل" className="bg-[#242526]">
                        كل الكتّاب
                      </option>
                      {uniqueAuthors.map((a) => (
                        <option key={a} value={a} className="bg-[#242526]">
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    'الكل',
                    'صور وفيديو',
                    'صور فقط',
                    'فيديو فقط',
                    'إعلان المنصة',
                    'مراجعات القراء',
                    'عام',
                  ].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        categoryFilter === cat
                          ? 'bg-[#1877f2] text-white'
                          : 'bg-[#3a3b3c] text-[#b0b3b8] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Facebook Feed Cards */}
              {filteredPosts.map((post) => {
                const isFav = props.favoritePostIds?.includes(post.id) ?? false;
                const isOwner = checkPostOwner(post);
                const isEditing = editingPostId === post.id;
                const privacyMeta = FB_PRIVACY_META[post.privacy ?? 'public'];
                const PrivacyIcon = privacyMeta.Icon;
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl fb-luminous-card overflow-hidden"
                  >
                    <div className="p-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          size="sm"
                          photoUrl={
                            post.authorPhoto ??
                            (post.author === props.settings.userName
                              ? props.settings.photoUrl
                              : undefined)
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-display font-bold text-sm text-white">
                              {post.author}
                            </span>
                            {post.verified && (
                              <CheckCircle2 className="w-4 h-4 text-[#1877f2] fill-[#1877f2]/20" />
                            )}
                            <span className="text-xs text-[#b0b3b8]">
                              · {post.category}
                            </span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#3a3b3c] text-[10px] text-[#e4e6eb] font-bold">
                              <PrivacyIcon className="w-2.5 h-2.5 text-[#1877f2]" />
                              <span>{privacyMeta.label}</span>
                            </span>
                            {post.editedAt && (
                              <span className="text-[10px] text-[#b0b3b8]">
                                (تم التعديل)
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#b0b3b8]" dir="ltr">
                            {post.timestamp}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {props.onToggleFavoritePost && (
                          <button
                            type="button"
                            onClick={() => props.onToggleFavoritePost?.(post)}
                            title={
                              isFav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              isFav
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                                : 'bg-[#3a3b3c] hover:bg-[#4e4f50] text-[#e4e6eb]'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${
                                isFav ? 'fill-amber-300' : ''
                              }`}
                            />
                            <span className="hidden sm:inline">
                              {isFav ? 'في المفضلة' : 'حفظ في المفضلة'}
                            </span>
                          </button>
                        )}
                        {isOwner && props.onEditPost && (
                          <button
                            type="button"
                            onClick={() =>
                              isEditing
                                ? setEditingPostId(null)
                                : handleStartEdit(post)
                            }
                            aria-label="تعديل المنشور"
                            title="تعديل المنشور والخصوصية"
                            className="p-2 rounded-full hover:bg-[#3a3b3c] text-[#b0b3b8] hover:text-[#1877f2] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => props.onDeletePost(post.id)}
                            aria-label="حذف المنشور"
                            title="حذف المنشور"
                            className="p-2 rounded-full hover:bg-[#3a3b3c] text-[#b0b3b8] hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && isOwner ? (
                      <div className="mx-4 mb-3 p-3 rounded-xl bg-[#18191a] border border-[#1877f2]/50 space-y-2.5">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          rows={3}
                          className="w-full rounded-xl bg-[#242526] border border-[#3e4042] px-3 py-2 text-xs text-white outline-none focus:border-[#1877f2]"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <select
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              className="rounded-lg bg-[#242526] border border-[#3e4042] px-2.5 py-1 text-[11px] text-white outline-none cursor-pointer"
                            >
                              {['عام', 'مراجعات القراء', 'إعلان المنصة', 'صور وفيديو'].map(
                                (cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                )
                              )}
                            </select>
                            <select
                              value={editPrivacy}
                              onChange={(e) =>
                                setEditPrivacy(e.target.value as PostPrivacy)
                              }
                              className="rounded-lg bg-[#242526] border border-[#3e4042] px-2.5 py-1 text-[11px] text-white outline-none cursor-pointer"
                            >
                              <option value="public">عامة — للجميع</option>
                              <option value="friends">الأصدقاء فقط</option>
                              <option value="only_me">أنا فقط (خاص)</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingPostId(null)}
                              className="px-3 py-1 rounded-lg bg-[#3a3b3c] text-xs font-bold text-[#e4e6eb] cursor-pointer"
                            >
                              إلغاء
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit || !editDraft.trim()}
                              onClick={() => void handleSaveEdit(post)}
                              className="px-3 py-1 rounded-lg bg-[#1877f2] hover:bg-[#166fe5] text-xs font-bold text-white flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="px-4 pb-3 text-sm text-[#e4e6eb] leading-relaxed whitespace-pre-wrap">
                        {post.content}
                      </p>
                    )}

                    {post.mediaType && (
                      <div className="px-4 pb-3">
                        <PostMediaBlock post={post} darkSurface="facebook" />
                      </div>
                    )}

                    <div className="mx-4 py-2 border-t border-b border-[#3e4042] flex items-center justify-around text-xs font-bold text-[#b0b3b8]">
                      <button
                        type="button"
                        onClick={() => props.onToggleLike(post.id)}
                        className={`flex-1 py-1.5 rounded-lg hover:bg-[#3a3b3c] flex items-center justify-center gap-2 cursor-pointer ${
                          post.likedByMe ? 'text-[#1877f2]' : ''
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            post.likedByMe
                              ? 'fill-[#1877f2] text-[#1877f2]'
                              : ''
                          }`}
                        />
                        <span className="tabular-nums">
                          أعجبني ({post.likes})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const txt = commentDrafts[post.id]?.trim();
                          if (txt) {
                            props.onAddComment(post.id, txt);
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [post.id]: '',
                            }));
                          }
                        }}
                        className="flex-1 py-1.5 rounded-lg hover:bg-[#3a3b3c] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span className="tabular-nums">
                          تعليقات ({post.comments.length})
                        </span>
                      </button>
                      {props.onSharePost && (
                        <button
                          type="button"
                          onClick={() => props.onSharePost?.(post)}
                          className="flex-1 py-1.5 rounded-lg hover:bg-[#3a3b3c] flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                          <span className="tabular-nums">
                            مشاركة
                            {(post.sharesCount ?? 0) > 0
                              ? ` (${post.sharesCount})`
                              : ''}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Comments */}
                    <div className="p-3.5 space-y-2">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-2xl bg-[#3a3b3c] px-3 py-2 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white">
                              {c.author}
                            </span>
                            <span className="text-[10px] text-[#b0b3b8]">
                              {c.timeLabel}
                            </span>
                          </div>
                          <p className="text-[#e4e6eb]">{c.text}</p>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const txt = (commentDrafts[post.id] ?? '').trim();
                          if (!txt) return;
                          props.onAddComment(post.id, txt);
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: '',
                          }));
                        }}
                        className="flex items-center gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={commentDrafts[post.id] ?? ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [post.id]: e.target.value,
                            }))
                          }
                          placeholder="اكتب تعليقاً..."
                          className="flex-1 bg-[#3a3b3c] rounded-full px-3.5 py-2 text-xs text-white placeholder:text-[#b0b3b8] outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-full bg-[#1877f2] text-white text-xs font-bold cursor-pointer"
                        >
                          نشر
                        </button>
                      </form>
                    </div>
                  </article>
                );
              })}

              {filteredPosts.length === 0 && (
                <div className="rounded-xl bg-[#242526] border border-[#3e4042] p-10 text-center space-y-2">
                  <p className="font-display font-bold text-base text-white">
                    {props.posts.length === 0
                      ? 'ساحة المنشورات جديدة وفارغة'
                      : 'لا توجد منشورات مطابقة للبحث أو التصفية'}
                  </p>
                  <p className="text-xs text-[#b0b3b8]">
                    {props.posts.length === 0
                      ? 'اكتب منشوراً أو شارك صورة أو مقطع فيديو أعلاه لتبدأ التفاعل!'
                      : 'جرّب مسح البحث أو اختيار تصنيف آخر.'}
                  </p>
                </div>
              )}
            </section>

            {/* Left Sidebar: Live Contacts for Messenger & WebRTC Calls */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col gap-3 sticky top-0">
              <div className="rounded-2xl fb-luminous-card p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-cyan-400/25 pb-2">
                  <span className="font-display font-bold text-sm text-[#e4e6eb]">
                    المستخدمون وجهات الاتصال
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10.5px] text-emerald-300 font-bold tabular-nums">
                      {contacts.filter((c) => getPresenceBadge(c).active).length} متصل
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRefreshContacts()}
                      disabled={refreshingUsers}
                      title="تحديث المستخدمين"
                      className="w-7 h-7 rounded-full bg-[#3a3b3c] hover:bg-cyan-500/30 text-cyan-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshingUsers ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInviteOpen(true)}
                      title="دعوة صديق عبر SMS"
                      className="w-7 h-7 rounded-full bg-emerald-500/25 hover:bg-emerald-500/45 text-emerald-200 flex items-center justify-center cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {contacts.length === 0 ? (
                  <div className="py-4 text-center space-y-2.5">
                    <p className="text-xs text-[#b0b3b8]">
                      لم يسجل أصدقاء بعد — ادعُ أصدقاءك الآن برسالة نصية!
                    </p>
                    <button
                      type="button"
                      onClick={() => setInviteOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/50 text-emerald-100 text-xs font-bold cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>دعوة صديق</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[65vh] overflow-y-auto cosmic-scroll">
                    {contacts.map((peer) => {
                      const presence = getPresenceBadge(peer);
                      return (
                      <div
                        key={peer.uid}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-[#3a3b3c] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            props.onSelectChatPeer(peer.uid);
                            setActiveTab('messenger');
                          }}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-right cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <UserAvatar
                              size="sm"
                              withCrown={peer.showCrown}
                              photoUrl={peer.photoDataUrl}
                            />
                            <span
                              className={`absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 rounded-full border border-[#242526] ${presence.dotClass}`}
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-[#e4e6eb] truncate">
                              {peer.displayName}
                            </span>
                            <span className={`block text-[10px] truncate ${presence.textClass}`}>
                              {presence.label}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              props.onStartDirectCall(peer, 'audio');
                              setCallMode('voice');
                              setActiveTab('calls');
                            }}
                            title="اتصال صوتي"
                            className="w-7 h-7 rounded-full bg-[#3a3b3c] hover:bg-[#1877f2] text-[#e4e6eb] flex items-center justify-center cursor-pointer"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onStartDirectCall(peer, 'video');
                              setCallMode('video');
                              setActiveTab('calls');
                            }}
                            title="مكالمة فيديو"
                            className="w-7 h-7 rounded-full bg-[#3a3b3c] hover:bg-[#1877f2] text-[#e4e6eb] flex items-center justify-center cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <InviteFriendsModal
                isOpen={inviteOpen}
                onClose={() => setInviteOpen(false)}
                onToast={props.onToast}
                userName={props.settings.userName}
              />
            </aside>
          </div>
        )}

        {activeTab === 'creative' && (
          <CreativeStudioPanel
            variant="facebook"
            settings={props.settings}
            registeredUsers={props.registeredUsers}
            currentUid={props.authUser?.uid ?? ''}
            selectedPeerId={props.selectedChatPeerId}
            onAttachToPost={(file, caption) => {
              props.onAttachCreativeToPost?.(file, caption);
              setActiveTab('feed');
            }}
            onAttachToChat={(file, caption, peerId) => {
              props.onAttachCreativeToChat?.(file, caption, peerId);
              setActiveTab('messenger');
            }}
            onSaveToVault={props.onUploadFile}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'oasis' && (
          <DelightStudioPanel
            variant="facebook"
            userName={props.settings.userName}
            novels={props.novels}
            posts={props.posts}
            files={props.files}
            bookmarksCount={props.bookmarks.length}
            favoritesCount={favTotal}
            readingGoalMinutes={props.settings.readerReadingGoalMinutes ?? 30}
            onAttachToPost={(file, caption) => {
              props.onAttachCreativeToPost?.(file, caption);
              setActiveTab('feed');
            }}
            onAttachToChat={(file, caption) => {
              props.onAttachCreativeToChat?.(file, caption);
              setActiveTab('messenger');
            }}
            onSaveToVault={props.onUploadFile}
            onOpenNovels={() => setActiveTab('novels')}
            onOpenAiHub={() => setActiveTab('creative')}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'saved' && (
          <FavoritesWorkspace
            variant="facebook"
            favoritePosts={props.favoritePosts ?? []}
            favoriteNovels={props.favoriteNovels ?? []}
            userName={props.settings.userName}
            photoUrl={props.settings.photoUrl}
            onToggleFavoritePost={props.onToggleFavoritePost}
            onToggleFavoriteNovel={props.onToggleFavoriteNovel}
            onToggleLike={props.onToggleLike}
            onSharePost={props.onSharePost}
            onOpenNovel={(id) => {
              props.onSelectNovel(id);
              setActiveTab('novels');
            }}
            onDownloadNovel={props.onDownloadNovel}
          />
        )}

        {activeTab === 'videos' && (
          <MediaGalleryWorkspace
            mode="videos"
            posts={props.posts}
            files={props.files}
            variant="facebook"
            onUploadMediaPost={(caption, file) =>
              props.onAddPost(caption, 'صور وفيديو', file)
            }
            onSaveToVault={props.onUploadFile}
            onAttachToPost={(file, caption) => {
              props.onAttachCreativeToPost?.(file, caption);
              setActiveTab('feed');
            }}
            onAttachToChat={(file, caption) => {
              props.onAttachCreativeToChat?.(file, caption);
              setActiveTab('messenger');
            }}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'vidmate' && (
          <AssemBrowserPanel
            variant="facebook"
            novels={props.novels}
            publishedNovels={props.publishedNovels}
            favoriteNovelIds={props.favoriteNovelIds}
            onSelectNovel={(id) => {
              props.onSelectNovel(id);
              setActiveTab('novels');
            }}
            onSaveToLibrary={props.onSaveToLibrary}
            onPublishNovelToFeed={(novel) => {
              void props.onAddPost(
                `📖 رواية مميزة من متصفح عاصم: «${novel.title}» بقلم ${novel.author}\n${novel.tagline}`,
                'مراجعات القراء'
              );
            }}
            onToggleFavoriteNovel={props.onToggleFavoriteNovel}
            onAttachMediaToPost={props.onAttachCreativeToPost}
            onAttachMediaToChat={props.onAttachCreativeToChat}
            onSaveToVault={props.onUploadFile}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'photos' && (
          <MediaGalleryWorkspace
            mode="photos"
            posts={props.posts}
            variant="facebook"
            onUploadMediaPost={(caption, file) =>
              props.onAddPost(caption, 'صور وفيديو', file)
            }
          />
        )}

        {activeTab === 'novels' && (
          <NovelsShowcasePanel
            expanded
            novels={props.novels}
            publishedNovels={props.publishedNovels}
            savedNovelIds={props.savedNovelIds}
            favoriteNovelIds={props.favoriteNovelIds}
            novelComments={props.novelComments}
            activeNovelId={props.activeNovelId}
            activeChapterId={props.activeChapterId}
            bookmarkedIds={props.bookmarks}
            settings={props.settings}
            onSelectNovel={props.onSelectNovel}
            onSelectChapter={props.onSelectChapter}
            onToggleBookmark={props.onToggleBookmark}
            onDownloadNovel={props.onDownloadNovel}
            onSaveToLibrary={props.onSaveToLibrary}
            onRemoveFromLibrary={props.onRemoveFromLibrary}
            onToggleFavoriteNovel={props.onToggleFavoriteNovel}
            onPublishNovel={props.onPublishNovel}
            onAddNovelComment={props.onAddNovelComment}
            onUpdateReaderSettings={props.onUpdateSettings}
            onExpand={() => {}}
          />
        )}

        {activeTab === 'library' && (
          <LibraryPanel
            expanded
            novels={props.novels}
            publishedNovels={props.publishedNovels}
            favoriteNovelIds={props.favoriteNovelIds}
            activeNovelId={props.activeNovelId}
            currentUserName={props.settings.userName}
            onSelectNovel={props.onSelectNovel}
            onOpenReader={(novelId) => {
              props.onSelectNovel(novelId);
              setActiveTab('novels');
            }}
            onDownloadNovel={props.onDownloadNovel}
            onSaveToLibrary={props.onSaveToLibrary}
            onImportBookFile={props.onImportBookFile}
            onPublishPdfToFeed={props.onAttachCreativeToPost}
            onOpenPdfPicker={props.onOpenPdfPicker}
            onBrowsePublished={() => setActiveTab('novels')}
            onRemoveFromLibrary={props.onRemoveFromLibrary}
            onToggleFavoriteNovel={props.onToggleFavoriteNovel}
            onCreateNovel={props.onCreateNovel}
            onToast={props.onToast}
            onExpand={() => {}}
          />
        )}

        {activeTab === 'files' && (
          <DockWorkspaceModal
            panelId="files"
            files={props.files}
            notifications={props.notifications}
            messages={props.messages}
            settings={props.settings}
            currentUid={props.authUser?.uid ?? ''}
            registeredUsers={props.registeredUsers}
            rtc={props.rtc}
            onUploadFile={props.onUploadFile}
            onOpenPdfPicker={props.onOpenPdfPicker}
            onOpenFile={props.onOpenFile}
            onDeleteFile={props.onDeleteFile}
            onMarkAllRead={props.onMarkAllRead}
            onToggleNotificationRead={props.onToggleNotificationRead}
            onReplyMessage={props.onReplyMessage}
          />
        )}

        {activeTab === 'messenger' && (
          <div className="max-w-6xl mx-auto h-full min-h-[520px]">
            <ChatPanel
              variant="facebook"
              currentUser={props.authUser}
              registeredUsers={props.registeredUsers}
              chatThreads={props.chatThreads}
              selectedPeerId={props.selectedChatPeerId}
              pendingAttachment={props.pendingChatAttachment}
              onConsumePendingAttachment={props.onConsumePendingChatAttachment}
              onSelectPeer={props.onSelectChatPeer}
              onStartCall={(peer, type) => {
                props.onStartDirectCall(peer, type);
                setCallMode(type === 'video' ? 'video' : 'voice');
                setActiveTab('calls');
              }}
              settings={props.settings}
              onUpdateSettings={props.onUpdateSettings}
              onToast={props.onToast}
            />
          </div>
        )}

        {activeTab === 'calls' && (
          <DockWorkspaceModal
            panelId={callMode}
            files={props.files}
            notifications={props.notifications}
            messages={props.messages}
            settings={props.settings}
            currentUid={props.authUser?.uid ?? ''}
            registeredUsers={props.registeredUsers}
            rtc={props.rtc}
            onUploadFile={props.onUploadFile}
            onOpenPdfPicker={props.onOpenPdfPicker}
            onOpenFile={props.onOpenFile}
            onDeleteFile={props.onDeleteFile}
            onMarkAllRead={props.onMarkAllRead}
            onToggleNotificationRead={props.onToggleNotificationRead}
            onReplyMessage={props.onReplyMessage}
          />
        )}

        {activeTab === 'notifications' && (
          <DockWorkspaceModal
            panelId="notifications"
            files={props.files}
            notifications={props.notifications}
            messages={props.messages}
            settings={props.settings}
            currentUid={props.authUser?.uid ?? ''}
            registeredUsers={props.registeredUsers}
            rtc={props.rtc}
            onUploadFile={props.onUploadFile}
            onOpenPdfPicker={props.onOpenPdfPicker}
            onOpenFile={props.onOpenFile}
            onDeleteFile={props.onDeleteFile}
            onMarkAllRead={props.onMarkAllRead}
            onToggleNotificationRead={props.onToggleNotificationRead}
            onReplyMessage={props.onReplyMessage}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            settings={props.settings}
            novels={props.novels}
            savedAccounts={props.savedAccounts}
            activeSlotId={props.activeSlotId}
            onSwitchAccount={props.onSwitchAccount}
            onAddAccount={props.onAddAccount}
            onRemoveSavedAccount={props.onRemoveSavedAccount}
            onUpdateSettings={props.onUpdateSettings}
            onResetLocalCache={props.onResetLocalCache}
            onLogout={props.onLogout}
            onToast={props.onToast}
          />
        )}
      </main>

      {/* Mobile Luminous Bottom Navigation Bar for Facebook Layout */}
      <nav className="md:hidden fb-luminous-bar border-t px-1.5 py-1.5 flex items-center gap-1 shrink-0 overflow-x-auto no-scrollbar">
        {(
          [
            ['messenger', 'الدردشات', MessageCircle],
            ['feed', 'المنشورات', Home],
            ['creative', 'الذكاء و3D', Wand2],
            ['oasis', 'الواحة', Headphones],
            ['saved', 'المحفوظات', Bookmark],
            ['novels', 'الروايات', BookOpen],
            ['library', 'المكتبة', Library],
            ['vidmate', 'متصفح 𝓐', AssemNavEmblem],
            ['videos', 'الفيديو', Film],
            ['photos', 'الصور', ImageIcon],
            ['settings', 'الإعدادات', Settings],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative px-2.5 py-1 rounded-xl flex flex-col items-center gap-0.5 cursor-pointer shrink-0 transition-all ${
                active
                  ? 'text-cyan-200 bg-gradient-to-b from-[#1877f2]/35 to-cyan-500/20 border border-cyan-300/60 shadow-[0_0_12px_rgba(24,119,242,0.45)]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9.5px] font-bold whitespace-nowrap">
                {label}
              </span>
              {id === 'messenger' && props.unreadDirectCount > 0 && (
                <span className="absolute top-0 left-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#e41e3f] text-white text-[8.5px] font-black flex items-center justify-center tabular-nums">
                  {props.unreadDirectCount}
                </span>
              )}
              {id === 'saved' && favTotal > 0 && (
                <span className="absolute top-0 left-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#1877f2] text-white text-[8.5px] font-black flex items-center justify-center tabular-nums">
                  {favTotal}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
