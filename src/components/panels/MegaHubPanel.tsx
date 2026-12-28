import React, { useEffect, useState } from 'react';
import {
  AtSign,
  BarChart2,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CloudUpload,
  Film,
  FolderHeart,
  Headphones,
  Highlighter,
  Palette,
  PenTool,
  Play,
  Radio,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserCircle2,
  Users,
  Video,
} from 'lucide-react';
import type {
  CoverTheme,
  Novel,
  PostComment,
  PostCreateExtras,
  PostPrivacy,
  PostReactionType,
  RegisteredUser,
  SocialPost,
} from '../../types';
import {
  getRankForXp,
  loadMegaState,
  subscribeMegaState,
  type MegaState,
} from '../../utils/megaFeaturesStore';
import { GroupsChannelsTab, ReelsTab, WatchRoomsTab } from './MegaHubSocialTabs';
import {
  AudiobookTab,
  AuthorStudioTab,
  CloudBackupTab,
  GamificationTab,
  HighlightsTab,
  PushAlertsTab,
  ThemeStoreTab,
} from './MegaHubStudioTabs';
import { MegaHubSettingsTab } from './MegaHubSettingsTab';
import {
  CloudStoriesTab,
  FriendsNetworkTab,
  ProfileShowcaseTab,
  TrendingHashtagsTab,
} from './SuperSocialTabsA';
import {
  AuthorAnalyticsTab,
  ModerationAdminTab,
  SmartCollectionsTab,
  VoiceSpacesTab,
} from './SuperSocialTabsB';
import {
  CloudLeaderboardTab,
  CollabNovelsTab,
  PollsHubTab,
  ScheduledPostsTab,
} from './SuperSocialTabsC';
import { LiveStreamStudio } from './LiveStreamStudio';

export type MegaHubTabId =
  | 'live'
  | 'profile'
  | 'hashtags'
  | 'cloud_stories'
  | 'polls'
  | 'spaces'
  | 'friends'
  | 'analytics'
  | 'collections'
  | 'moderation'
  | 'scheduled'
  | 'collab'
  | 'leaderboard'
  | 'watch'
  | 'author'
  | 'groups'
  | 'reels'
  | 'audio'
  | 'gamification'
  | 'highlights'
  | 'push'
  | 'themes'
  | 'backup'
  | 'settings';

interface MegaHubPanelProps {
  currentUid: string;
  userName: string;
  photoUrl?: string;
  novels: Novel[];
  posts: SocialPost[];
  registeredUsers: RegisteredUser[];
  initialTab?: MegaHubTabId;
  favoritePostIds?: string[];
  onAddPost?: (
    content: string,
    category?: string,
    mediaFile?: File | null,
    privacy?: PostPrivacy,
    pollOptionLabels?: string[],
    extras?: PostCreateExtras
  ) => void | Promise<void>;
  onToggleFavoritePost?: (post: SocialPost) => void;
  onToggleLike?: (postId: string) => void;
  onReactPost?: (postId: string, reaction: PostReactionType) => void;
  onAddComment?: (postId: string, text: string) => void;
  onCommentsSynced?: (postId: string, comments: PostComment[]) => void;
  onSharePost?: (post: SocialPost) => void;
  onOpenNovel?: (novelId: string) => void;
  onPublishNovel: (data: {
    title: string;
    gradeLabel: string;
    tagline: string;
    coverTheme: CoverTheme;
    chapters: { title: string; content: string }[];
  }) => Promise<void>;
  onReplayOnboarding: () => void;
  onToast: (msg: string) => void;
}

const HUB_TABS: Array<{
  id: MegaHubTabId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'live', label: 'البث المباشر 🔴', icon: Video },
  { id: 'reels', label: 'ريلز 2050 🎬', icon: Film },
  { id: 'profile', label: 'الملف الشخصي', icon: UserCircle2 },
  { id: 'hashtags', label: 'الوسوم والإشارة', icon: AtSign },
  { id: 'cloud_stories', label: 'قصص 24 ساعة', icon: Sparkles },
  { id: 'polls', label: 'استطلاعات الرأي', icon: BarChart2 },
  { id: 'spaces', label: 'غرف الصوت', icon: Radio },
  { id: 'friends', label: 'الأصدقاء والمتابعة', icon: Users },
  { id: 'analytics', label: 'إحصائيات الكاتب', icon: BarChart3 },
  { id: 'collections', label: 'مجلدات الحفظ', icon: FolderHeart },
  { id: 'moderation', label: 'الإشراف والبلاغات', icon: ShieldAlert },
  { id: 'scheduled', label: 'الجدولة والمسودات', icon: CalendarClock },
  { id: 'collab', label: 'تأليف تعاوني', icon: BookOpen },
  { id: 'leaderboard', label: 'لوحة الصدارة', icon: Trophy },
  { id: 'watch', label: 'غرف القراءة', icon: Play },
  { id: 'groups', label: 'المجموعات', icon: Users },
  { id: 'author', label: 'استوديو التأليف', icon: PenTool },
  { id: 'audio', label: 'كتب مسموعة', icon: Headphones },
  { id: 'gamification', label: 'الأوسمة والرتب', icon: Trophy },
  { id: 'highlights', label: 'تظليل وبطاقات', icon: Highlighter },
  { id: 'push', label: 'الإشعارات', icon: Bell },
  { id: 'themes', label: 'الثيمات والإطارات', icon: Palette },
  { id: 'backup', label: 'نسخ مشفّر', icon: CloudUpload },
  { id: 'settings', label: 'الإعدادات (45+)', icon: SlidersHorizontal },
];

export const MegaHubPanel: React.FC<MegaHubPanelProps> = ({
  currentUid,
  userName,
  photoUrl,
  novels,
  posts,
  registeredUsers,
  initialTab = 'profile',
  favoritePostIds = [],
  onAddPost,
  onToggleFavoritePost,
  onToggleLike,
  onReactPost,
  onAddComment,
  onCommentsSynced,
  onSharePost,
  onOpenNovel,
  onPublishNovel,
  onReplayOnboarding,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<MegaHubTabId>(initialTab);
  const [megaState, setMegaState] = useState<MegaState>(() => loadMegaState());

  useEffect(() => subscribeMegaState(setMegaState), []);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const rank = getRankForXp(megaState.xp);

  return (
    <div dir="rtl" className="h-full flex flex-col gap-3 p-3 sm:p-5 overflow-hidden text-white">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-cyan-400 to-fuchsia-500 flex items-center justify-center text-slate-950 shadow-lg">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-display font-black leading-tight">
              مركز الميزات الضخمة لمنصة عاصم
            </h2>
            <p className="text-[11px] text-cyan-200">
              24 قسماً متكاملاً + أكثر من 45 إعداداً مفصلاً
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {megaState.settings.xpShowRankBadge && (
            <button
              type="button"
              onClick={() => setActiveTab('gamification')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              المستوى {rank.level} • {megaState.xp} XP
            </button>
          )}
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
          >
            دليل الاستخدام
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Tab Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 cosmic-scroll">
        {HUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer border transition-colors ${
                active
                  ? 'bg-gradient-to-l from-cyan-500/30 to-indigo-500/30 border-cyan-400 text-white'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto cosmic-scroll pr-0.5 pb-6">
        {activeTab === 'live' && (
          <LiveStreamStudio
            currentUid={currentUid}
            userName={userName}
            photoUrl={photoUrl}
            onToast={onToast}
          />
        )}
        {activeTab === 'profile' && (
          <ProfileShowcaseTab
            currentUid={currentUid}
            userName={userName}
            photoUrl={photoUrl}
            posts={posts}
            novels={novels}
            registeredUsers={registeredUsers}
            onToast={onToast}
          />
        )}
        {activeTab === 'hashtags' && (
          <TrendingHashtagsTab
            posts={posts}
            registeredUsers={registeredUsers}
            onToast={onToast}
          />
        )}
        {activeTab === 'cloud_stories' && (
          <CloudStoriesTab
            currentUid={currentUid}
            userName={userName}
            photoUrl={photoUrl}
            onToast={onToast}
          />
        )}
        {activeTab === 'polls' && (
          <PollsHubTab
            posts={posts}
            currentUid={currentUid}
            onAddPollPost={async (content, category, mediaFile, privacy, pollOpts) => {
              await onAddPost?.(content, category, mediaFile, privacy, pollOpts);
            }}
            onToast={onToast}
          />
        )}
        {activeTab === 'spaces' && (
          <VoiceSpacesTab currentUid={currentUid} userName={userName} onToast={onToast} />
        )}
        {activeTab === 'friends' && (
          <FriendsNetworkTab
            currentUid={currentUid}
            userName={userName}
            registeredUsers={registeredUsers}
            onToast={onToast}
          />
        )}
        {activeTab === 'analytics' && (
          <AuthorAnalyticsTab currentUid={currentUid} userName={userName} posts={posts} />
        )}
        {activeTab === 'collections' && (
          <SmartCollectionsTab
            currentUid={currentUid}
            userName={userName}
            posts={posts}
            novels={novels}
            onToast={onToast}
          />
        )}
        {activeTab === 'moderation' && (
          <ModerationAdminTab userName={userName} posts={posts} onToast={onToast} />
        )}
        {activeTab === 'scheduled' && (
          <ScheduledPostsTab
            currentUid={currentUid}
            onPublishNow={async (content, category, privacy) => {
              await onAddPost?.(content, category, null, privacy);
            }}
            onToast={onToast}
          />
        )}
        {activeTab === 'collab' && (
          <CollabNovelsTab currentUid={currentUid} userName={userName} onToast={onToast} />
        )}
        {activeTab === 'leaderboard' && (
          <CloudLeaderboardTab
            currentUid={currentUid}
            userName={userName}
            photoUrl={photoUrl}
            localXp={megaState.xp}
            level={rank.level}
            badgesCount={megaState.unlockedBadgeIds.length}
            streakDays={megaState.streakDays}
            onToast={onToast}
          />
        )}
        {activeTab === 'watch' && (
          <WatchRoomsTab
            currentUid={currentUid}
            userName={userName}
            novels={novels}
            megaState={megaState}
            onToast={onToast}
          />
        )}
        {activeTab === 'groups' && (
          <GroupsChannelsTab
            currentUid={currentUid}
            userName={userName}
            megaState={megaState}
            onToast={onToast}
          />
        )}
        {activeTab === 'reels' && (
          <ReelsTab
            posts={posts}
            megaState={megaState}
            currentUid={currentUid}
            userName={userName}
            photoUrl={photoUrl}
            novels={novels}
            registeredUsers={registeredUsers}
            favoritePostIds={favoritePostIds}
            onAddPost={onAddPost}
            onToggleLike={onToggleLike}
            onReactPost={onReactPost}
            onAddComment={onAddComment}
            onCommentsSynced={onCommentsSynced}
            onToggleFavoritePost={onToggleFavoritePost}
            onSharePost={onSharePost}
            onOpenNovel={onOpenNovel}
            onToast={onToast}
          />
        )}
        {activeTab === 'author' && (
          <AuthorStudioTab
            userName={userName}
            megaState={megaState}
            onPublishNovel={onPublishNovel}
            onToast={onToast}
          />
        )}
        {activeTab === 'audio' && (
          <AudiobookTab novels={novels} megaState={megaState} onToast={onToast} />
        )}
        {activeTab === 'gamification' && (
          <GamificationTab
            userName={userName}
            currentUid={currentUid}
            registeredUsers={registeredUsers}
            megaState={megaState}
          />
        )}
        {activeTab === 'highlights' && (
          <HighlightsTab megaState={megaState} onToast={onToast} />
        )}
        {activeTab === 'push' && (
          <PushAlertsTab megaState={megaState} onToast={onToast} />
        )}
        {activeTab === 'themes' && (
          <ThemeStoreTab
            userName={userName}
            photoUrl={photoUrl}
            megaState={megaState}
            onToast={onToast}
          />
        )}
        {activeTab === 'backup' && (
          <CloudBackupTab
            currentUid={currentUid}
            megaState={megaState}
            onToast={onToast}
          />
        )}
        {activeTab === 'settings' && (
          <MegaHubSettingsTab
            megaState={megaState}
            onReplayOnboarding={onReplayOnboarding}
            onToast={onToast}
          />
        )}
      </div>
    </div>
  );
};
