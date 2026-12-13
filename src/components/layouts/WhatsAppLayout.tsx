import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Film,
  FolderDown,
  Image as ImageIcon,
  Layers,
  Library,
  MessageCircle,
  Phone,
  Play,
  Settings,
  Users,
  Video,
  Wand2,
  WifiOff,
} from 'lucide-react';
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
import { UserAvatar } from '../Artwork';
import { ChatPanel } from '../panels/ChatPanel';
import { SocialPanel } from '../panels/SocialPanel';
import { NovelsShowcasePanel } from '../panels/NovelsShowcasePanel';
import { LibraryPanel } from '../panels/LibraryPanel';
import { SettingsPanel } from '../panels/SettingsPanel';
import { DockWorkspaceModal } from '../panels/DockWorkspaceModal';
import { MediaGalleryWorkspace } from '../panels/MediaShowcasePanels';
import { CreativeStudioPanel } from '../panels/CreativeStudioPanel';
import { FavoritesWorkspace } from '../panels/FavoritesWorkspace';
import { VidMateHub } from '../panels/VidMateHub';

interface WhatsAppLayoutProps {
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
  unreadNotifs?: number;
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
}

type WhatsAppTab =
  | 'chats'
  | 'status'
  | 'creative'
  | 'saved'
  | 'photos'
  | 'videos'
  | 'vidmate'
  | 'novels'
  | 'library'
  | 'files'
  | 'calls'
  | 'notifications'
  | 'settings';

export const WhatsAppLayout: React.FC<WhatsAppLayoutProps> = (props) => {
  const [activeTab, setActiveTab] = useState<WhatsAppTab>('chats');
  const [callMode, setCallMode] = useState<'voice' | 'video'>('voice');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const favCount =
    (props.favoritePosts?.length ?? 0) + (props.favoriteNovels?.length ?? 0);
  const unreadNotifs =
    props.unreadNotifs ?? props.notifications.filter((n) => !n.read).length;

  const navItems: {
    id: WhatsAppTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'chats',
      label: 'الدردشات',
      icon: MessageCircle,
      badge: props.unreadDirectCount,
    },
    { id: 'status', label: 'المنشورات', icon: Users },
    { id: 'creative', label: 'الإبداع', icon: Wand2 },
    {
      id: 'saved',
      label: 'المحفوظات',
      icon: Bookmark,
      badge: favCount > 0 ? favCount : undefined,
    },
    { id: 'novels', label: 'الروايات', icon: BookOpen },
    { id: 'library', label: 'المكتبة', icon: Library },
    { id: 'photos', label: 'الصور', icon: ImageIcon },
    { id: 'videos', label: 'الفيديو', icon: Film },
    { id: 'vidmate', label: 'VidMate', icon: Play },
    { id: 'files', label: 'الملفات', icon: FolderDown },
    { id: 'calls', label: 'المكالمات', icon: Phone },
    {
      id: 'notifications',
      label: 'الإشعارات',
      icon: Bell,
      badge: unreadNotifs > 0 ? unreadNotifs : undefined,
    },
    { id: 'settings', label: 'الإعدادات', icon: Settings },
  ];

  const handleQuickSwitchLayout = (layout: InterfaceLayout) => {
    props.onUpdateSettings({ interfaceLayout: layout });
    props.onToast(
      layout === 'cosmic'
        ? 'تم التحويل إلى الواجهة الكونية ثلاثية الأبعاد'
        : layout === 'facebook'
        ? 'تم التحويل إلى واجهة فيسبوك'
        : 'تم تفعيل واجهة واتساب'
    );
  };

  return (
    <div
      dir="rtl"
      className="h-dvh w-screen bg-[#0b141a] text-[#e9edef] flex flex-col overflow-hidden"
    >
      {/* Top WhatsApp Web Desktop Bar */}
      <header className="h-14 bg-[#202c33] border-b border-[#2a3942] px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            className="w-9 h-9 rounded-full bg-[#00a884] text-[#111b21] flex items-center justify-center font-display font-black text-base shrink-0 shadow cursor-pointer"
          >
            ع
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
              عاصم · واتساب ويب
            </h1>
            <p className="text-[11px] text-[#8696a0] truncate">
              {props.settings.userName} · {props.settings.onlineStatus}
            </p>
          </div>
        </div>

        {/* Quick Interface Switcher + Notifications + Profile */}
        <div className="flex items-center gap-2 shrink-0">
          {props.isOnline === false && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10.5px] font-bold">
              <WifiOff className="w-3 h-3" />
              <span>وضع عدم الاتصال</span>
            </span>
          )}
          <div className="hidden md:flex items-center gap-1 bg-[#111b21] border border-[#2a3942] rounded-xl p-1">
            <Layers className="w-3.5 h-3.5 text-[#00a884] mx-1.5" />
            {(
              [
                ['whatsapp', 'واتساب'],
                ['facebook', 'فيسبوك'],
                ['cosmic', 'الكوني 3D'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleQuickSwitchLayout(mode)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  props.settings.interfaceLayout === mode
                    ? 'bg-[#00a884] text-[#111b21]'
                    : 'text-[#aebac1] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            title="الإشعارات"
            className={`relative w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
              activeTab === 'notifications'
                ? 'bg-[#00a884] border-[#00a884] text-[#111b21]'
                : 'bg-[#111b21] hover:bg-[#2a3942] border-[#2a3942] text-[#aebac1]'
            }`}
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#00a884] text-[#111b21] text-[10px] font-black flex items-center justify-center tabular-nums border border-[#202c33]">
                {unreadNotifs}
              </span>
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full bg-[#111b21] hover:bg-[#2a3942] border border-[#2a3942] px-2.5 py-1 cursor-pointer transition-colors"
              title="الملف الشخصي وتبديل الحسابات"
            >
              <UserAvatar
                size="sm"
                withCrown={props.settings.showCrown !== false}
                photoUrl={props.settings.photoUrl}
              />
              <span className="hidden sm:inline text-xs font-bold text-[#e9edef]">
                {props.settings.userName}
              </span>
            </button>

            {accountMenuOpen && (
              <div className="absolute left-0 top-12 z-50 w-72 rounded-2xl bg-[#202c33] border border-[#2a3942] shadow-2xl p-3 space-y-2.5">
                {/* Lightweight Profile Card */}
                <div className="rounded-xl bg-[#111b21] border border-[#2a3942] p-2.5 flex items-center gap-2.5">
                  <UserAvatar
                    size="md"
                    withCrown={props.settings.showCrown !== false}
                    photoUrl={props.settings.photoUrl}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-xs text-white truncate">
                      {props.settings.userName}
                    </p>
                    <p className="text-[11px] text-[#00a884] truncate">
                      {props.settings.role || 'قارئ وكاتب'}
                    </p>
                    {props.settings.bio && (
                      <p className="text-[10.5px] text-[#8696a0] line-clamp-1 mt-0.5">
                        {props.settings.bio}
                      </p>
                    )}
                  </div>
                </div>

                <p className="px-1 text-[10px] font-bold text-[#00a884]">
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
                            ? 'bg-[#00a884]/20 text-white'
                            : 'hover:bg-[#2a3942] text-[#e9edef]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <UserAvatar size="sm" photoUrl={acc.photoUrl} />
                          <span className="text-xs font-bold truncate">
                            {acc.displayName}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#00a884] shrink-0">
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
                  className="w-full px-3 py-1.5 rounded-xl bg-[#00a884] text-[#111b21] text-xs font-black cursor-pointer"
                >
                  + إضافة حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setActiveTab('settings');
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-[#111b21] hover:bg-[#2a3942] text-xs text-[#e9edef] font-bold cursor-pointer"
                >
                  إعدادات الحساب والواجهة
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main WhatsApp Body: Right Navigation Rail + Active Workspace */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Desktop Vertical Navigation Rail */}
        <nav className="hidden md:flex w-20 bg-[#202c33] border-l border-[#2a3942] flex-col items-center py-2.5 gap-1.5 shrink-0 overflow-y-auto cosmic-scroll">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                className={`relative w-16 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#00a884]/20 text-[#00a884]'
                    : 'text-[#aebac1] hover:bg-[#2a3942] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[9.5px] font-bold truncate max-w-full px-1">
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 left-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#00a884] text-[#111b21] text-[9.5px] font-black flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Active Content Pane */}
        <main className="flex-1 min-h-0 overflow-y-auto cosmic-scroll p-3 sm:p-4 bg-[#0b141a]">
          {activeTab === 'chats' && (
            <div className="h-full min-h-[520px]">
              <ChatPanel
                variant="whatsapp"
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
                onToast={props.onToast}
              />
            </div>
          )}

          {activeTab === 'status' && (
            <SocialPanel
              expanded
              variant="whatsapp"
              posts={props.posts}
              userName={props.settings.userName}
              currentUid={props.authUser?.uid ?? ''}
              photoUrl={props.settings.photoUrl}
              favoritePostIds={props.favoritePostIds}
              favoritePosts={props.favoritePosts}
              favoriteNovels={props.favoriteNovels}
              pendingAttachment={props.pendingPostAttachment}
              onConsumePendingAttachment={props.onConsumePendingPostAttachment}
              onOpenCreativeStudio={() => setActiveTab('creative')}
              onToggleFavoritePost={props.onToggleFavoritePost}
              onToggleFavoriteNovel={props.onToggleFavoriteNovel}
              onOpenNovel={(id) => {
                props.onSelectNovel(id);
                setActiveTab('novels');
              }}
              onDownloadNovel={props.onDownloadNovel}
              onAddPost={props.onAddPost}
              onEditPost={props.onEditPost}
              onSharePost={props.onSharePost}
              onToggleLike={props.onToggleLike}
              onAddComment={props.onAddComment}
              onDeletePost={props.onDeletePost}
              onExpand={() => {}}
            />
          )}

          {activeTab === 'creative' && (
            <CreativeStudioPanel
              variant="whatsapp"
              registeredUsers={props.registeredUsers}
              currentUid={props.authUser?.uid ?? ''}
              selectedPeerId={props.selectedChatPeerId}
              onAttachToPost={(file, caption) => {
                props.onAttachCreativeToPost?.(file, caption);
                setActiveTab('status');
              }}
              onAttachToChat={(file, caption, peerId) => {
                props.onAttachCreativeToChat?.(file, caption, peerId);
                setActiveTab('chats');
              }}
              onSaveToVault={props.onUploadFile}
              onToast={props.onToast}
            />
          )}

          {activeTab === 'saved' && (
            <FavoritesWorkspace
              variant="whatsapp"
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

          {activeTab === 'photos' && (
            <MediaGalleryWorkspace
              mode="photos"
              posts={props.posts}
              variant="whatsapp"
              onUploadMediaPost={(caption, file) =>
                props.onAddPost(caption, 'صور وفيديو', file)
              }
            />
          )}

          {activeTab === 'videos' && (
            <MediaGalleryWorkspace
              mode="videos"
              posts={props.posts}
              files={props.files}
              variant="whatsapp"
              onUploadMediaPost={(caption, file) =>
                props.onAddPost(caption, 'صور وفيديو', file)
              }
              onSaveToVault={props.onUploadFile}
              onAttachToPost={(file, caption) => {
                props.onAttachCreativeToPost?.(file, caption);
                setActiveTab('status');
              }}
              onAttachToChat={(file, caption) => {
                props.onAttachCreativeToChat?.(file, caption);
                setActiveTab('chats');
              }}
              onToast={props.onToast}
            />
          )}

          {activeTab === 'vidmate' && (
            <VidMateHub
              posts={props.posts}
              files={props.files}
              variant="whatsapp"
              onSaveToVault={props.onUploadFile}
              onAttachToPost={(file, caption) => {
                props.onAttachCreativeToPost?.(file, caption);
                setActiveTab('status');
              }}
              onAttachToChat={(file, caption) => {
                props.onAttachCreativeToChat?.(file, caption);
                setActiveTab('chats');
              }}
              onToast={props.onToast}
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
              favoriteNovelIds={props.favoriteNovelIds}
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
              onToggleFavoriteNovel={props.onToggleFavoriteNovel}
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
              onToggleNotificationRead={props.onToggleNotificationRead}
              onReplyMessage={props.onReplyMessage}
            />
          )}

          {activeTab === 'calls' && (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setCallMode('voice')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    callMode === 'voice'
                      ? 'bg-[#00a884] text-[#111b21]'
                      : 'bg-[#202c33] text-[#aebac1]'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  <span>مكالمات صوتية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCallMode('video')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    callMode === 'video'
                      ? 'bg-[#00a884] text-[#111b21]'
                      : 'bg-[#202c33] text-[#aebac1]'
                  }`}
                >
                  <Video className="w-4 h-4" />
                  <span>مكالمات فيديو</span>
                </button>
              </div>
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
            </div>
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

        {/* Mobile Bottom Scrollable Navigation Bar covering ALL sections */}
        <nav className="md:hidden bg-[#202c33] border-t border-[#2a3942] px-1.5 py-1.5 flex items-center gap-1 shrink-0 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative px-2.5 py-1 rounded-lg flex flex-col items-center gap-0.5 cursor-pointer shrink-0 ${
                  active ? 'text-[#00a884] bg-[#00a884]/10' : 'text-[#8696a0]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[9.5px] font-bold whitespace-nowrap">
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-0 left-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#00a884] text-[#111b21] text-[8.5px] font-black flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
