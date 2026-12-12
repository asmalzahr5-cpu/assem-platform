import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  Film,
  FolderDown,
  Heart,
  Home,
  Image as ImageIcon,
  Layers,
  Library,
  MessageCircle,
  Phone,
  Search,
  Send,
  Settings,
  Trash2,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppMessage,
  AppNotification,
  AppSettings,
  CallType,
  CoverTheme,
  DirectChatThread,
  InterfaceLayout,
  MediaFileItem,
  Novel,
  NovelComment,
  RegisteredUser,
  SavedAccountProfile,
  SocialPost,
} from '../../types';
import type { WebRTCCallController } from '../../hooks/useWebRTCCall';
import { BookCoverArt, UserAvatar } from '../Artwork';
import { ChatPanel } from '../panels/ChatPanel';
import { NovelsShowcasePanel } from '../panels/NovelsShowcasePanel';
import { LibraryPanel } from '../panels/LibraryPanel';
import { SettingsPanel } from '../panels/SettingsPanel';
import { DockWorkspaceModal } from '../panels/DockWorkspaceModal';
import { MediaGalleryWorkspace } from '../panels/MediaShowcasePanels';
import { PostMediaBlock } from '../panels/PostMediaBlock';

interface FacebookLayoutProps {
  authUser: { uid: string; displayName: string; photoUrl?: string } | null;
  settings: AppSettings;
  novels: Novel[];
  publishedNovels?: Novel[];
  savedNovelIds?: Set<string>;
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
  onSelectChatPeer: (peerId: string) => void;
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
    mediaFile?: File | null
  ) => void | Promise<void>;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeletePost: (postId: string) => void;
  onUploadFile: (file: File) => void;
  onDeleteFile: (id: string) => void;
  onMarkAllRead: () => void;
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
}

type FacebookTab =
  | 'feed'
  | 'videos'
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
  const [draft, setDraft] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const imageRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLInputElement | null>(null);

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
      const fallback = selectedFile
        ? selectedFile.type.startsWith('video/')
          ? `فيديو: ${selectedFile.name}`
          : `صورة: ${selectedFile.name}`
        : '';
      await props.onAddPost(clean || fallback, 'صور وفيديو', selectedFile);
      setDraft('');
      setSelectedFile(null);
    } finally {
      setPublishing(false);
    }
  };

  const handleSwitchLayout = (layout: InterfaceLayout) => {
    props.onUpdateSettings({ interfaceLayout: layout });
    props.onToast(
      layout === 'cosmic'
        ? 'تم التحويل إلى الواجهة الكونية ثلاثية الأبعاد'
        : layout === 'whatsapp'
        ? 'تم التحويل إلى واجهة واتساب'
        : 'تم تفعيل واجهة فيسبوك'
    );
  };

  const filteredPosts = searchTerm.trim()
    ? props.posts.filter(
        (p) =>
          p.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.author.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : props.posts;

  const myUid = props.authUser?.uid ?? '';
  const contacts = props.registeredUsers
    .filter((u) => u.uid !== myUid && u.discoverable !== false)
    .sort((a, b) => Number(b.isOnline) - Number(a.isOnline));

  return (
    <div
      dir="rtl"
      className="h-dvh w-screen bg-[#18191a] text-[#e4e6eb] flex flex-col overflow-hidden"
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

      {/* Top Facebook Navigation Bar */}
      <header className="h-14 bg-[#242526] border-b border-[#3e4042] px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 z-30">
        {/* Right: Brand + Search */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="w-10 h-10 rounded-full bg-[#1877f2] text-white font-display font-black text-xl flex items-center justify-center shrink-0 shadow cursor-pointer"
          >
            ع
          </button>
          <div className="hidden sm:flex items-center gap-2 bg-[#3a3b3c] rounded-full px-3.5 py-2 w-56">
            <Search className="w-4 h-4 text-[#b0b3b8] shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث في عاصم..."
              className="flex-1 bg-transparent text-xs text-[#e4e6eb] placeholder:text-[#b0b3b8] outline-none min-w-0"
            />
          </div>
        </div>

        {/* Center: Iconic Facebook Tabs */}
        <nav className="flex items-center gap-1 h-full overflow-x-auto">
          {(
            [
              ['feed', 'الرئيسية', Home],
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
                className={`relative h-full px-3 sm:px-5 flex items-center gap-1.5 border-b-[3px] transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'border-[#1877f2] text-[#1877f2]'
                    : 'border-transparent text-[#b0b3b8] hover:bg-[#3a3b3c] rounded-t-lg'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="hidden lg:inline text-xs font-bold">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Left: Switcher + Messenger + Notifications + Settings */}
        <div className="flex items-center gap-2 shrink-0">
          {props.isOnline === false && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10.5px] font-bold">
              <WifiOff className="w-3 h-3" />
              <span>دون إنترنت</span>
            </span>
          )}
          <div className="hidden xl:flex items-center gap-1 bg-[#3a3b3c] rounded-full p-1">
            <Layers className="w-3.5 h-3.5 text-[#1877f2] mx-1.5" />
            {(
              [
                ['facebook', 'فيسبوك'],
                ['whatsapp', 'واتساب'],
                ['cosmic', 'الكوني 3D'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSwitchLayout(mode)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  props.settings.interfaceLayout === mode
                    ? 'bg-[#1877f2] text-white'
                    : 'text-[#b0b3b8] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('messenger')}
            title="الماسنجر والدردشة"
            className="relative w-10 h-10 rounded-full bg-[#3a3b3c] hover:bg-[#4e4f50] flex items-center justify-center text-[#e4e6eb] cursor-pointer"
          >
            <MessageCircle className="w-5 h-5" />
            {props.unreadDirectCount > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e41e3f] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {props.unreadDirectCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            title="الإشعارات"
            className="relative w-10 h-10 rounded-full bg-[#3a3b3c] hover:bg-[#4e4f50] flex items-center justify-center text-[#e4e6eb] cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            {props.unreadNotifs > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e41e3f] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {props.unreadNotifs}
              </span>
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              title="الحسابات والإعدادات"
              className="w-10 h-10 rounded-full bg-[#3a3b3c] hover:bg-[#4e4f50] flex items-center justify-center text-[#e4e6eb] cursor-pointer overflow-hidden border border-[#4e4f50]"
            >
              <UserAvatar
                size="sm"
                withCrown={props.settings.showCrown !== false}
                photoUrl={props.settings.photoUrl}
              />
            </button>

            {accountMenuOpen && (
              <div className="absolute left-0 top-12 z-50 w-64 rounded-2xl bg-[#242526] border border-[#3e4042] shadow-2xl p-2 space-y-1.5">
                <p className="px-2 py-1 text-[10px] font-bold text-[#1877f2] border-b border-[#3e4042]">
                  تبديل الحسابات وإدارتها
                </p>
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
                        isActive ? 'bg-[#1877f2]/20 text-white' : 'hover:bg-[#3a3b3c] text-[#e4e6eb]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar size="sm" photoUrl={acc.photoUrl} />
                        <span className="text-xs font-bold truncate">{acc.displayName}</span>
                      </div>
                      <span className="text-[10px] text-[#45bd62] shrink-0">
                        {isActive ? 'نشط' : 'تبديل'}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    props.onAddAccount?.();
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-[#1877f2] hover:bg-[#166fe5] text-white text-xs font-bold cursor-pointer"
                >
                  + إضافة حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setActiveTab('settings');
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-[#3a3b3c] hover:bg-[#4e4f50] text-xs text-[#e4e6eb] font-bold cursor-pointer"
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
            className="w-10 h-10 rounded-full bg-[#3a3b3c] hover:bg-[#4e4f50] flex items-center justify-center text-[#e4e6eb] cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Scroll Container */}
      <main className="flex-1 min-h-0 overflow-y-auto cosmic-scroll p-3 sm:p-5">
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
                  ['novels', 'الروايات المنشورة وفصولها', BookOpen, 'text-amber-400'],
                  ['library', 'مكتبة عاصم زاهر', Library, 'text-cyan-400'],
                  ['files', 'الملفات والكتب المرفوعة', FolderDown, 'text-emerald-300'],
                  ['photos', 'ألبوم الصور', ImageIcon, 'text-[#45bd62]'],
                  ['videos', 'مقاطع الفيديو', Film, 'text-[#f3425f]'],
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
                  <span className="text-sm font-semibold text-[#e4e6eb]">
                    {label}
                  </span>
                </button>
              ))}
            </aside>

            {/* Center Feed Column: Stories + Rich Media Composer + Feed */}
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
                    className="relative w-28 sm:w-32 h-44 rounded-2xl overflow-hidden bg-[#242526] border border-[#3e4042] hover:border-[#1877f2] shrink-0 group cursor-pointer text-right"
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

              {/* Facebook-Style Rich Composer with Photo & Video */}
              <form
                onSubmit={(e) => void handlePublish(e)}
                className="rounded-xl bg-[#242526] border border-[#3e4042] p-4 space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <UserAvatar size="sm" photoUrl={props.settings.photoUrl} />
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`بم تفكر يا ${props.settings.userName}؟ شارك نصاً أو صورة أو فيديو...`}
                    className="flex-1 bg-[#3a3b3c] hover:bg-[#4e4f50]/70 focus:bg-[#3a3b3c] rounded-full px-4 py-2.5 text-sm text-[#e4e6eb] placeholder:text-[#b0b3b8] outline-none"
                  />
                </div>

                {selectedFile && previewUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-[#3e4042] bg-[#18191a] p-2">
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      aria-label="إزالة المرفق"
                      className="absolute top-3 left-3 z-10 w-8 h-8 rounded-full bg-black/75 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    {selectedFile.type.startsWith('video/') ? (
                      <video
                        src={previewUrl}
                        controls
                        playsInline
                        className="w-full max-h-72 rounded-lg bg-black object-contain"
                      />
                    ) : (
                      <img
                        src={previewUrl}
                        alt={selectedFile.name}
                        className="w-full max-h-72 rounded-lg object-contain"
                      />
                    )}
                  </div>
                )}

                <div className="border-t border-[#3e4042] pt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => imageRef.current?.click()}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#3a3b3c] text-xs font-bold text-[#e4e6eb] cursor-pointer"
                    >
                      <ImageIcon className="w-5 h-5 text-[#45bd62]" />
                      <span>صورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => videoRef.current?.click()}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#3a3b3c] text-xs font-bold text-[#e4e6eb] cursor-pointer"
                    >
                      <Video className="w-5 h-5 text-[#f3425f]" />
                      <span>فيديو</span>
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

              {/* Facebook Feed Cards */}
              {filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl bg-[#242526] border border-[#3e4042] overflow-hidden"
                >
                  <div className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        size="sm"
                        photoUrl={
                          post.authorPhoto ??
                          (post.author === props.settings.userName
                            ? props.settings.photoUrl
                            : undefined)
                        }
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-sm text-white">
                            {post.author}
                          </span>
                          {post.verified && (
                            <CheckCircle2 className="w-4 h-4 text-[#1877f2] fill-[#1877f2]/20" />
                          )}
                          <span className="text-xs text-[#b0b3b8]">
                            · {post.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#b0b3b8]" dir="ltr">
                          {post.timestamp}
                        </p>
                      </div>
                    </div>

                    {post.author === props.settings.userName && (
                      <button
                        type="button"
                        onClick={() => props.onDeletePost(post.id)}
                        aria-label="حذف المنشور"
                        className="p-2 rounded-full hover:bg-[#3a3b3c] text-[#b0b3b8] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="px-4 pb-3 text-sm text-[#e4e6eb] leading-relaxed">
                    {post.content}
                  </p>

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
                          post.likedByMe ? 'fill-[#1877f2] text-[#1877f2]' : ''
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
                      <span>تعليقات ({post.comments.length})</span>
                    </button>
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
              ))}

              {filteredPosts.length === 0 && (
                <div className="rounded-xl bg-[#242526] border border-[#3e4042] p-10 text-center space-y-2">
                  <p className="font-display font-bold text-base text-white">
                    ساحة المنشورات جديدة وفارغة
                  </p>
                  <p className="text-xs text-[#b0b3b8]">
                    اكتب منشوراً أو شارك صورة أو مقطع فيديو أعلاه لتبدأ التفاعل!
                  </p>
                </div>
              )}
            </section>

            {/* Left Sidebar: Live Contacts for Messenger & WebRTC Calls */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col gap-3 sticky top-0">
              <div className="rounded-xl bg-[#242526] border border-[#3e4042] p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b border-[#3e4042] pb-2">
                  <span className="font-display font-bold text-sm text-[#e4e6eb]">
                    جهات الاتصال
                  </span>
                  <span className="text-[11px] text-[#45bd62] font-bold tabular-nums">
                    {contacts.filter((c) => c.isOnline).length} متصل
                  </span>
                </div>

                {contacts.length === 0 ? (
                  <p className="text-xs text-[#b0b3b8] py-4 text-center">
                    سيظهر الأعضاء المسجلون هنا فور انضمامهم للمنصة.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-[65vh] overflow-y-auto cosmic-scroll">
                    {contacts.map((peer) => (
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
                              className={`absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 rounded-full border border-[#242526] ${
                                peer.isOnline ? 'bg-[#45bd62]' : 'bg-slate-500'
                              }`}
                            />
                          </div>
                          <span className="text-xs font-bold text-[#e4e6eb] truncate">
                            {peer.displayName}
                          </span>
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
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'videos' && (
          <MediaGalleryWorkspace
            mode="videos"
            posts={props.posts}
            onUploadMediaPost={(caption, file) =>
              props.onAddPost(caption, 'صور وفيديو', file)
            }
          />
        )}

        {activeTab === 'photos' && (
          <MediaGalleryWorkspace
            mode="photos"
            posts={props.posts}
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
            activeNovelId={props.activeNovelId}
            onSelectNovel={props.onSelectNovel}
            onOpenReader={(novelId) => {
              props.onSelectNovel(novelId);
              setActiveTab('novels');
            }}
            onDownloadNovel={props.onDownloadNovel}
            onImportBookFile={props.onImportBookFile}
            onOpenPdfPicker={props.onOpenPdfPicker}
            onBrowsePublished={() => setActiveTab('novels')}
            onRemoveFromLibrary={props.onRemoveFromLibrary}
            onCreateNovel={props.onCreateNovel}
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
              onSelectPeer={props.onSelectChatPeer}
              onStartCall={(peer, type) => {
                props.onStartDirectCall(peer, type);
                setCallMode(type === 'video' ? 'video' : 'voice');
                setActiveTab('calls');
              }}
              settings={props.settings}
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
    </div>
  );
};
