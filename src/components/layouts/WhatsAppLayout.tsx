import React, { useState } from 'react';
import {
  BookOpen,
  Film,
  FolderDown,
  Image as ImageIcon,
  Layers,
  Library,
  MessageCircle,
  Phone,
  Settings,
  Users,
  Video,
  WifiOff,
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
import { UserAvatar } from '../Artwork';
import { ChatPanel } from '../panels/ChatPanel';
import { SocialPanel } from '../panels/SocialPanel';
import { NovelsShowcasePanel } from '../panels/NovelsShowcasePanel';
import { LibraryPanel } from '../panels/LibraryPanel';
import { SettingsPanel } from '../panels/SettingsPanel';
import { DockWorkspaceModal } from '../panels/DockWorkspaceModal';
import { MediaGalleryWorkspace } from '../panels/MediaShowcasePanels';

interface WhatsAppLayoutProps {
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

type WhatsAppTab =
  | 'chats'
  | 'status'
  | 'photos'
  | 'videos'
  | 'novels'
  | 'library'
  | 'files'
  | 'calls'
  | 'settings';

export const WhatsAppLayout: React.FC<WhatsAppLayoutProps> = (props) => {
  const [activeTab, setActiveTab] = useState<WhatsAppTab>('chats');
  const [callMode, setCallMode] = useState<'voice' | 'video'>('voice');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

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
    { id: 'status', label: 'الحالات والمنشورات', icon: Users },
    { id: 'photos', label: 'الصور', icon: ImageIcon },
    { id: 'videos', label: 'الفيديو', icon: Film },
    { id: 'novels', label: 'الروايات', icon: BookOpen },
    { id: 'library', label: 'المكتبة', icon: Library },
    { id: 'files', label: 'الملفات', icon: FolderDown },
    { id: 'calls', label: 'المكالمات', icon: Phone },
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
      <header className="h-14 bg-[#202c33] border-b border-[#2a3942] px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#00a884] text-[#111b21] flex items-center justify-center font-display font-black text-base shrink-0 shadow">
            ع
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
              عاصم · واتساب ويب
            </h1>
            <p className="text-[11px] text-[#8696a0] truncate">
              {props.settings.userName} · {props.settings.onlineStatus}
            </p>
          </div>
        </div>

        {/* Quick Interface Switcher + Profile */}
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

          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full bg-[#111b21] hover:bg-[#2a3942] border border-[#2a3942] px-2.5 py-1 cursor-pointer transition-colors"
              title="الحسابات والإعدادات"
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
              <div className="absolute left-0 top-12 z-50 w-64 rounded-2xl bg-[#202c33] border border-[#2a3942] shadow-2xl p-2 space-y-1.5">
                <p className="px-2 py-1 text-[10px] font-bold text-[#00a884] border-b border-[#2a3942]">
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
                        isActive ? 'bg-[#00a884]/20 text-white' : 'hover:bg-[#2a3942] text-[#e9edef]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar size="sm" photoUrl={acc.photoUrl} />
                        <span className="text-xs font-bold truncate">{acc.displayName}</span>
                      </div>
                      <span className="text-[10px] text-[#00a884] shrink-0">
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
        <nav className="hidden md:flex w-20 bg-[#202c33] border-l border-[#2a3942] flex-col items-center py-3 gap-2 shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                className={`relative w-14 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00a884]/20 text-[#00a884]'
                    : 'text-[#aebac1] hover:bg-[#2a3942] hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-bold truncate max-w-full px-1">
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 left-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00a884] text-[#111b21] text-[10px] font-black flex items-center justify-center tabular-nums">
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
              posts={props.posts}
              userName={props.settings.userName}
              photoUrl={props.settings.photoUrl}
              onAddPost={props.onAddPost}
              onToggleLike={props.onToggleLike}
              onAddComment={props.onAddComment}
              onDeletePost={props.onDeletePost}
              onExpand={() => {}}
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

          {activeTab === 'videos' && (
            <MediaGalleryWorkspace
              mode="videos"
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
                onReplyMessage={props.onReplyMessage}
              />
            </div>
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

        {/* Mobile Bottom Navigation Bar */}
        <nav className="md:hidden bg-[#202c33] border-t border-[#2a3942] px-1 py-1.5 flex items-center justify-around shrink-0 overflow-x-auto">
          {navItems.slice(0, 6).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative px-2 py-1 rounded-lg flex flex-col items-center gap-0.5 cursor-pointer ${
                  active ? 'text-[#00a884]' : 'text-[#8696a0]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[9.5px] font-bold">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-2 py-1 rounded-lg flex flex-col items-center gap-0.5 cursor-pointer ${
              activeTab === 'settings' ? 'text-[#00a884]' : 'text-[#8696a0]'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="text-[9.5px] font-bold">الإعدادات</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
