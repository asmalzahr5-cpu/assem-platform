import React, { useEffect, useMemo, useState } from 'react';
import {
  AtSign,
  Ban,
  Check,
  Clock,
  Eye,
  Flame,
  Hash,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { Novel, RegisteredUser, SocialPost } from '../../types';
import { UserAvatar } from '../Artwork';
import {
  computeTrendingTags,
  deleteCloudStory,
  loadBlockedUserIds,
  markStoryViewed,
  publishCloudStory,
  reactToCloudStory,
  removeFriendship,
  replyToCloudStory,
  respondFriendRequest,
  sendFriendRequest,
  STORY_GRADIENTS,
  submitCloudStoryQuestion,
  subscribeCloudStories,
  subscribeFollows,
  subscribeFriendships,
  toggleBlockedUserId,
  toggleFollowUser,
  voteCloudStoryPoll,
  type CloudStoryDoc,
  type FollowDoc,
  type FriendshipDoc,
} from '../../utils/superFeaturesCloud';
import {
  STORY_AUDIENCE_META,
  STORY_EXPIRY_OPTIONS,
  STORY_REPLY_POLICY_META,
  containsBlockedReplyKeyword,
  loadStorySettings,
  saveStorySettingsLocal,
  subscribeStorySettingsEvent,
  syncStorySettingsCloud,
  type StoryAudience,
  type StoryExpiryOption,
  type StoryReplyPolicy,
  type StorySettings,
} from '../../utils/storySettingsStore';
import { StorySettingsModal } from './StorySettingsModal';

const PROFILE_COVERS = [
  'from-violet-900 via-indigo-900 to-cyan-900',
  'from-amber-900 via-rose-900 to-purple-950',
  'from-emerald-900 via-teal-900 to-sky-950',
  'from-slate-900 via-blue-950 to-fuchsia-950',
];

// =========================================================================
// #1 PUBLIC PROFILE SHOWCASE
// =========================================================================
export const ProfileShowcaseTab: React.FC<{
  currentUid: string;
  userName: string;
  photoUrl?: string;
  posts: SocialPost[];
  novels: Novel[];
  registeredUsers: RegisteredUser[];
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, photoUrl, posts, novels, registeredUsers, onToast }) => {
  const [selectedUid, setSelectedUid] = useState(currentUid);
  const [coverIdx, setCoverIdx] = useState(0);
  const [bio, setBio] = useState(() => {
    try {
      return localStorage.getItem('assem_public_bio_v1') || 'كاتب ومبدع في منصة عاصم الفضائية ✨';
    } catch {
      return 'كاتب ومبدع في منصة عاصم';
    }
  });
  const [editingBio, setEditingBio] = useState(false);
  const [tab, setTab] = useState<'posts' | 'videos' | 'novels'>('posts');
  const [follows, setFollows] = useState<FollowDoc[]>([]);
  const [friendships, setFriendships] = useState<FriendshipDoc[]>([]);
  const [blocked, setBlocked] = useState<string[]>(() => loadBlockedUserIds());

  useEffect(() => subscribeFollows(setFollows), []);
  useEffect(() => subscribeFriendships(setFriendships), []);

  const members = useMemo(() => {
    const list = [...registeredUsers];
    if (currentUid && !list.some((u) => u.uid === currentUid)) {
      list.unshift({
        uid: currentUid,
        displayName: userName,
        bio,
        role: 'عضو موثّق',
        favoriteGenre: 'الخيال والأدب',
        photoDataUrl: photoUrl,
        showCrown: true,
        onlineStatus: 'متصل الآن',
        isOnline: true,
        discoverable: true,
        allowIncomingCalls: 'all',
        readReceiptsEnabled: true,
        lastSeenMs: Date.now(),
      });
    }
    return list;
  }, [registeredUsers, currentUid, userName, photoUrl]);

  const activeUser = members.find((u) => u.uid === selectedUid) ?? members[0];
  const isMe = activeUser?.uid === currentUid;

  const followersCount = activeUser ? follows.filter((f) => f.targetId === activeUser.uid).length : 0;
  const followingCount = activeUser ? follows.filter((f) => f.followerId === activeUser.uid).length : 0;
  const friendsCount = activeUser
    ? friendships.filter(
        (fr) => fr.status === 'accepted' && (fr.fromUid === activeUser.uid || fr.toUid === activeUser.uid)
      ).length
    : 0;
  const isFollowing = Boolean(
    activeUser && follows.some((f) => f.followerId === currentUid && f.targetId === activeUser.uid)
  );
  const isBlocked = Boolean(activeUser && blocked.includes(activeUser.uid));

  const userPosts = useMemo(
    () =>
      activeUser
        ? posts.filter(
            (p) =>
              p.authorId === activeUser.uid ||
              (!p.authorId && p.author === activeUser.displayName)
          )
        : [],
    [posts, activeUser]
  );
  const userVideos = userPosts.filter((p) => p.mediaType === 'video');
  const userNovels = useMemo(
    () =>
      activeUser
        ? novels.filter(
            (n) => n.authorId === activeUser.uid || n.author.includes(activeUser.displayName)
          )
        : [],
    [novels, activeUser]
  );

  const saveBio = () => {
    try {
      localStorage.setItem('assem_public_bio_v1', bio);
    } catch {
      // ignore
    }
    setEditingBio(false);
    onToast('تم حفظ النبذة الشخصية بنجاح');
  };

  return (
    <div className="space-y-4">
      {/* Member Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 cosmic-scroll">
        {members.slice(0, 20).map((m) => (
          <button
            key={m.uid}
            type="button"
            onClick={() => setSelectedUid(m.uid)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
              selectedUid === m.uid
                ? 'bg-cyan-500/25 border-cyan-400 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <UserAvatar size="sm" photoUrl={m.photoDataUrl} />
            <span>{m.uid === currentUid ? 'ملفي' : m.displayName}</span>
          </button>
        ))}
      </div>

      {activeUser && (
        <div className="rounded-3xl overflow-hidden border border-cyan-400/30 bg-slate-950/85">
          {/* Animated Cover */}
          <div className={`relative h-32 sm:h-40 bg-gradient-to-l ${PROFILE_COVERS[coverIdx]} p-4 flex items-end justify-between`}>
            {isMe && (
              <button
                type="button"
                onClick={() => setCoverIdx((i) => (i + 1) % PROFILE_COVERS.length)}
                className="px-3 py-1 rounded-xl bg-black/45 border border-white/25 text-[11px] font-bold text-white cursor-pointer"
              >
                تغيير الغلاف
              </button>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 border border-cyan-300/40 text-[11px] font-bold text-cyan-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              عضو موثّق
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 -mt-12">
              <div className="flex items-end gap-3">
                <div className="ring-4 ring-slate-950 rounded-full">
                  <UserAvatar size="lg" photoUrl={activeUser.photoDataUrl} withCrown={isMe} />
                </div>
                <div className="pt-8">
                  <h3 className="text-lg font-display font-black text-white">
                    {activeUser.displayName}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {activeUser.isOnline ? '🟢 متصل الآن' : '⚪ غير متصل'}
                  </p>
                </div>
              </div>

              {!isMe && currentUid && (
                <div className="flex flex-wrap items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleFollowUser({
                        followerId: currentUid,
                        followerName: userName,
                        targetId: activeUser.uid,
                        isCurrentlyFollowing: isFollowing,
                      });
                      onToast(isFollowing ? 'تم إلغاء المتابعة' : `تتابع الآن ${activeUser.displayName}`);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                      isFollowing
                        ? 'bg-white/10 border-white/20 text-slate-200'
                        : 'bg-cyan-500 text-slate-950 border-cyan-300'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    {isFollowing ? 'متابَع' : 'متابعة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = toggleBlockedUserId(activeUser.uid);
                      setBlocked(next);
                      onToast(isBlocked ? 'تم إلغاء كتم المستخدم' : 'تم كتم/حظر منشورات المستخدم محلياً');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                      isBlocked
                        ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                        : 'bg-white/5 border-white/15 text-slate-300'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {isBlocked ? 'إلغاء الكتم' : 'كتم'}
                  </button>
                </div>
              )}
            </div>

            {/* Bio */}
            {isMe && editingBio ? (
              <div className="flex items-center gap-2">
                <input
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="flex-1 rounded-xl bg-slate-900 border border-cyan-400/50 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={saveBio}
                  className="px-3 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  حفظ
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs text-slate-200">
                <span>{isMe ? bio : `عضو مبدع في منصة عاصم — ${userPosts.length} منشور`}</span>
                {isMe && (
                  <button
                    type="button"
                    onClick={() => setEditingBio(true)}
                    className="text-cyan-300 font-bold cursor-pointer shrink-0"
                  >
                    تعديل النبذة
                  </button>
                )}
              </div>
            )}

            {/* Counters */}
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                ['متابعون', followersCount],
                ['يتابع', followingCount],
                ['أصدقاء', friendsCount],
                ['منشورات', userPosts.length],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-2xl bg-slate-900/80 border border-white/10 py-2.5">
                  <p className="text-lg font-display font-black text-cyan-200 tabular-nums">{val}</p>
                  <p className="text-[11px] text-slate-400">{label}</p>
                </div>
              ))}
            </div>

            {/* Gallery Tabs */}
            <div className="flex items-center gap-2 border-b border-white/10 pb-2">
              {[
                ['posts', `المنشورات (${userPosts.length})`],
                ['videos', `الفيديوهات (${userVideos.length})`],
                ['novels', `الروايات (${userNovels.length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id as 'posts' | 'videos' | 'novels')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    tab === id
                      ? 'bg-purple-500/30 border border-purple-400 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto cosmic-scroll">
              {tab === 'novels' ? (
                userNovels.length === 0 ? (
                  <p className="text-xs text-slate-400 col-span-2 py-6 text-center">لا توجد روايات منشورة لهذا العضو بعد.</p>
                ) : (
                  userNovels.map((n) => (
                    <div key={n.id} className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
                      <p className="font-bold text-sm text-amber-200">{n.title}</p>
                      <p className="text-xs text-slate-300 line-clamp-2">{n.tagline}</p>
                    </div>
                  ))
                )
              ) : (
                (tab === 'videos' ? userVideos : userPosts).length === 0 ? (
                  <p className="text-xs text-slate-400 col-span-2 py-6 text-center">لا توجد عناصر في هذا المعرض بعد.</p>
                ) : (
                  (tab === 'videos' ? userVideos : userPosts).map((p) => (
                    <div key={p.id} className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
                      <p className="text-xs text-slate-100 line-clamp-2">{p.content}</p>
                      <div className="flex items-center gap-3 text-[10.5px] text-slate-400">
                        <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-rose-400" />{p.likes}</span>
                        <span className="flex items-center gap-1"><MessageCircle className="w-3 h-3 text-sky-400" />{p.commentsCount ?? p.comments.length}</span>
                        <span className="mr-auto">{p.timestamp}</span>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// #2 TRENDING HASHTAGS & MENTIONS
// =========================================================================
export const TrendingHashtagsTab: React.FC<{
  posts: SocialPost[];
  registeredUsers: RegisteredUser[];
  onToast: (msg: string) => void;
}> = ({ posts, registeredUsers, onToast }) => {
  const trending = useMemo(() => computeTrendingTags(posts), [posts]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState('');

  const matchingPosts = useMemo(() => {
    if (!selectedTag) return posts.slice(0, 10);
    return posts.filter(
      (p) =>
        p.content.toLowerCase().includes(selectedTag.toLowerCase()) ||
        (p.hashtags ?? []).includes(selectedTag.toLowerCase())
    );
  }, [posts, selectedTag]);

  const matchingUsers = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    return registeredUsers
      .filter((u) => !q || u.displayName.toLowerCase().includes(q))
      .slice(0, 12);
  }, [registeredUsers, mentionQuery]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/30 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-200">
            <Flame className="w-5 h-5" />
            <h3 className="font-display font-black text-base">الوسوم الرائجة (#Hashtags)</h3>
          </div>
          {selectedTag && (
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className="text-xs text-cyan-300 font-bold cursor-pointer"
            >
              عرض الكل
            </button>
          )}
        </div>

        {trending.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            اكتب وسم مثل #إبداع أو #رواية داخل أي منشور ليظهر تلقائياً ضمن المواضيع الرائجة!
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {trending.map((t) => (
              <button
                key={t.tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === t.tag ? null : t.tag)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  selectedTag === t.tag
                    ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                    : 'bg-white/5 border-white/15 text-cyan-200 hover:bg-cyan-500/15'
                }`}
              >
                <Hash className="w-3.5 h-3.5" />
                <span>{t.tag.replace(/^#/, '')}</span>
                <span className="text-[10px] opacity-75">({t.count})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick @Mention Copy Directory */}
      <div className="rounded-2xl bg-slate-950/80 border border-purple-400/30 p-4 space-y-3">
        <div className="flex items-center gap-2 text-purple-200">
          <AtSign className="w-4 h-4" />
          <h4 className="font-display font-bold text-sm">إشارة سريعة للأعضاء (@Mention)</h4>
        </div>
        <input
          value={mentionQuery}
          onChange={(e) => setMentionQuery(e.target.value)}
          placeholder="ابحث عن عضو لنسخ إشارته..."
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none"
        />
        <div className="flex flex-wrap gap-2">
          {matchingUsers.map((u) => {
            const tag = `@${u.displayName.replace(/\s+/g, '_')}`;
            return (
              <button
                key={u.uid}
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText(tag);
                  } catch {
                    // ignore
                  }
                  onToast(`تم نسخ ${tag} — الصقه في أي منشور أو تعليق لإشعار العضو!`);
                }}
                className="px-2.5 py-1 rounded-xl bg-purple-500/15 border border-purple-400/40 text-xs text-purple-100 cursor-pointer hover:bg-purple-500/25"
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Matching Posts */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold text-slate-300">
          {selectedTag ? `منشورات ${selectedTag} (${matchingPosts.length})` : `أحدث المنشورات (${matchingPosts.length})`}
        </h4>
        {matchingPosts.map((p) => (
          <div key={p.id} className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-cyan-200">{p.author}</span>
              <span className="text-slate-400">{p.timestamp}</span>
            </div>
            <p className="text-xs text-slate-100 whitespace-pre-wrap">{p.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// #3 LIVE 24-HOUR CLOUD STORIES
// =========================================================================
export const CloudStoriesTab: React.FC<{
  currentUid: string;
  userName: string;
  photoUrl?: string;
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, photoUrl, onToast }) => {
  const [stories, setStories] = useState<CloudStoryDoc[]>([]);
  const [settings, setSettings] = useState<StorySettings>(() => loadStorySettings(currentUid));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [text, setText] = useState('');
  const [gradIdx, setGradIdx] = useState(0);
  const [imageData, setImageData] = useState<string | null>(null);
  const [audience, setAudience] = useState<StoryAudience>(settings.defaultAudience);
  const [expiryHours, setExpiryHours] = useState<StoryExpiryOption>(settings.defaultExpiryHours);
  const [replyPolicy, setReplyPolicy] = useState<StoryReplyPolicy>(settings.replyPolicy);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [qaInput, setQaInput] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [showPollFields, setShowPollFields] = useState(false);

  useEffect(() => subscribeCloudStories(setStories), []);
  useEffect(() => subscribeStorySettingsEvent(setSettings), []);

  const activeStory = useMemo(
    () => (activeStoryId ? stories.find((s) => s.id === activeStoryId) ?? null : null),
    [activeStoryId, stories]
  );

  const visibleStories = useMemo(() => {
    const muted = new Set(settings.mutedAuthorNames.map((n) => n.trim().toLowerCase()));
    return stories.filter((s) => {
      if (s.authorId !== currentUid && muted.has(s.authorName.trim().toLowerCase())) return false;
      if (s.audience === 'only_me' && s.authorId !== currentUid) return false;
      return true;
    });
  }, [stories, settings.mutedAuthorNames, currentUid]);

  const updateSettings = (patch: Partial<StorySettings>) => {
    setSettings((prev) => {
      const next: StorySettings = { ...prev, ...patch, updatedAtMs: Date.now() };
      saveStorySettingsLocal(next, currentUid);
      if (currentUid) void syncStorySettingsCloud(currentUid, next);
      return next;
    });
  };

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 320 * 1024) {
      onToast('يفضّل اختيار صورة أقل من 320 كيلوبايت للقصة السحابية السريعة');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImageData(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handlePublish = async () => {
    if (!currentUid) {
      onToast('سجّل الدخول أولاً لنشر قصة سحابية');
      return;
    }
    if (!text.trim() && !imageData && !pollQuestion.trim()) return;
    setPublishing(true);
    try {
      await publishCloudStory({
        authorId: currentUid,
        authorName: userName,
        authorPhoto: photoUrl,
        kind: imageData ? 'image' : 'text',
        text: text.trim() || pollQuestion.trim() || 'لحظة جديدة',
        themeGradient: STORY_GRADIENTS[gradIdx].css,
        mediaUrl: imageData || undefined,
        audience,
        expiryHours,
        replyPolicy,
        allowReactions: settings.allowReactions,
        allowReshare: settings.allowReshare,
        protectContent: settings.protectContent,
        bgEffect: settings.defaultBgEffect,
        fontId: settings.defaultFontId,
        pinnedHighlight: expiryHours === 0,
        highlightAlbum: expiryHours === 0 ? settings.defaultHighlightAlbum : undefined,
        pollQuestion: showPollFields ? pollQuestion.trim() : undefined,
        pollOptions:
          showPollFields && pollOpt1.trim() && pollOpt2.trim()
            ? [pollOpt1.trim(), pollOpt2.trim()]
            : undefined,
        questionPrompt: questionPrompt.trim() || undefined,
        durationSec: settings.slideDurationSec,
      });
      setText('');
      setImageData(null);
      setPollQuestion('');
      setPollOpt1('');
      setPollOpt2('');
      setQuestionPrompt('');
      setShowPollFields(false);
      onToast('نُشرت قصتك السحابية وفق إعدادات الخصوصية والمدة المختارة!');
    } catch {
      onToast('تعذر نشر القصة الآن');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-4">
      <StorySettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSettings}
        onReset={() => {
          const fresh = { ...loadStorySettings(), defaultAudience: 'everyone' as const, defaultExpiryHours: 24 as const, stealthView: false, updatedAtMs: Date.now() };
          setSettings(fresh);
          saveStorySettingsLocal(fresh, currentUid);
        }}
        onImport={(next) => {
          setSettings(next);
          saveStorySettingsLocal(next, currentUid);
          if (currentUid) void syncStorySettingsCloud(currentUid, next);
        }}
        currentUid={currentUid}
        onToast={onToast}
      />

      {/* Creator */}
      <div className="rounded-2xl bg-slate-950/80 border border-fuchsia-400/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-fuchsia-200">
            <Sparkles className="w-5 h-5" />
            <h3 className="font-display font-black text-base">القصص السحابية الحية المتقدمة</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-cyan-200 flex items-center gap-1 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>إعدادات القصة</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPollFields((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                showPollFields
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                  : 'bg-slate-900 border-white/15 text-slate-300'
              }`}
            >
              استطلاع
            </button>
            <label className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-xs font-bold text-cyan-100 flex items-center gap-1 cursor-pointer">
              <ImageIcon className="w-3.5 h-3.5" />
              صورة
              <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
            </label>
          </div>
        </div>

        <textarea
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="شارك حالتك أو اقتباسك ليظهر وفق إعدادات الجمهور والمدة..."
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none resize-none"
        />

        {showPollFields && (
          <div className="grid sm:grid-cols-3 gap-2 rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
            <input
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="سؤال الاستطلاع السحابي..."
              className="sm:col-span-3 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
            />
            <input
              value={pollOpt1}
              onChange={(e) => setPollOpt1(e.target.value)}
              placeholder="خيار 1"
              className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
            />
            <input
              value={pollOpt2}
              onChange={(e) => setPollOpt2(e.target.value)}
              placeholder="خيار 2"
              className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
            />
            <input
              value={questionPrompt}
              onChange={(e) => setQuestionPrompt(e.target.value)}
              placeholder="صندوق سؤال (اختياري)"
              className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
            />
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-2">
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value as StoryAudience)}
            className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
          >
            {(Object.keys(STORY_AUDIENCE_META) as StoryAudience[]).map((a) => (
              <option key={a} value={a}>الجمهور: {STORY_AUDIENCE_META[a].label}</option>
            ))}
          </select>
          <select
            value={expiryHours}
            onChange={(e) => setExpiryHours(Number(e.target.value) as StoryExpiryOption)}
            className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
          >
            {STORY_EXPIRY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>المدة: {opt.label}</option>
            ))}
          </select>
          <select
            value={replyPolicy}
            onChange={(e) => setReplyPolicy(e.target.value as StoryReplyPolicy)}
            className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
          >
            {(Object.keys(STORY_REPLY_POLICY_META) as StoryReplyPolicy[]).map((pol) => (
              <option key={pol} value={pol}>الردود: {STORY_REPLY_POLICY_META[pol].label}</option>
            ))}
          </select>
        </div>

        {imageData && (
          <div className="relative rounded-xl overflow-hidden max-h-40 border border-cyan-400/40">
            <img src={imageData} alt="" className="w-full max-h-40 object-cover" />
            <button
              type="button"
              onClick={() => setImageData(null)}
              className="absolute top-2 left-2 w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {STORY_GRADIENTS.map((g, i) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGradIdx(i)}
                title={g.label}
                className={`w-7 h-7 rounded-full bg-gradient-to-br ${g.css} border-2 cursor-pointer ${
                  gradIdx === i ? 'border-white scale-110' : 'border-white/20'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {publishing ? 'جاري النشر...' : 'نشر القصة السحابية'}
          </button>
        </div>
      </div>

      {/* Stories Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {visibleStories.length === 0 ? (
          <p className="col-span-full text-center text-xs text-slate-400 py-8">
            لا توجد قصص سحابية نشطة الآن — انشر أول قصة!
          </p>
        ) : (
          visibleStories.map((st) => {
            const hoursLeft = Math.max(1, Math.ceil((st.expiresAtMs - Date.now()) / 3600000));
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setActiveStoryId(st.id);
                  if (!settings.stealthView) void markStoryViewed(st, currentUid, userName);
                }}
                className={`relative h-48 rounded-2xl overflow-hidden bg-gradient-to-br ${st.themeGradient} border border-white/20 p-3 flex flex-col justify-between text-right cursor-pointer hover:scale-[1.02] transition-transform`}
              >
                {st.mediaUrl && (
                  <img src={st.mediaUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-55" />
                )}
                <div className="relative z-10 flex items-center justify-between gap-1">
                  <UserAvatar size="sm" photoUrl={st.authorPhoto} />
                  <span className="px-1.5 py-0.5 rounded-full bg-black/50 text-[10px] text-white flex items-center gap-1 tabular-nums">
                    <Clock className="w-2.5 h-2.5" />
                    {st.pinnedHighlight ? 'مثبّتة' : `${hoursLeft}س`}
                  </span>
                </div>
                <div className="relative z-10 space-y-1">
                  <p className="text-xs font-bold text-white line-clamp-3 drop-shadow">{st.text}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-200">
                    <span className="truncate font-bold">{st.authorName}</span>
                    {settings.showViewCount && (
                      <span className="flex items-center gap-0.5 tabular-nums"><Eye className="w-3 h-3" />{st.viewsCount}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Viewer Modal */}
      {activeStory && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveStoryId(null)}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl overflow-hidden border border-cyan-400/40 bg-gradient-to-br ${activeStory.themeGradient} p-5 space-y-4 ${activeStory.protectContent ? 'select-none' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserAvatar size="sm" photoUrl={activeStory.authorPhoto} />
                <div>
                  <p className="text-sm font-bold text-white">{activeStory.authorName}</p>
                  <p className="text-[10.5px] text-slate-200 tabular-nums">
                    {activeStory.viewsCount} مشاهدة · {activeStory.reactions.length} تفاعل
                    {settings.stealthView ? ' · وضع التخفي' : ''}
                  </p>
                  {activeStory.viewerProfiles.length > 0 && (
                    <p className="text-[10px] text-cyan-200/90 truncate max-w-[200px]">
                      شاهدها: {activeStory.viewerProfiles.map((v) => v.name).join('، ')}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {activeStory.authorId === currentUid && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCloudStory(activeStory.id);
                      setActiveStoryId(null);
                      onToast('تم حذف القصة');
                    }}
                    className="p-2 rounded-xl bg-rose-500/30 text-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveStoryId(null)}
                  className="p-2 rounded-xl bg-black/40 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeStory.mediaUrl && (
              <img src={activeStory.mediaUrl} alt="" className="w-full max-h-60 rounded-2xl object-contain bg-black/40" />
            )}
            <p className="text-base font-bold text-white text-center leading-relaxed py-2">
              {activeStory.text}
            </p>

            {/* Cloud Poll */}
            {activeStory.pollQuestion && activeStory.pollOptions && activeStory.pollOptions.length >= 2 && (
              <div className="rounded-2xl bg-black/45 border border-white/20 p-3 space-y-2">
                <p className="text-xs font-extrabold text-white">{activeStory.pollQuestion}</p>
                {(() => {
                  const votes = activeStory.pollVotes || {};
                  const entries = Object.values(votes);
                  const total = entries.length || 1;
                  const myVote = currentUid ? votes[currentUid] : undefined;
                  return activeStory.pollOptions.map((opt, idx) => {
                    const count = entries.filter((v) => v === idx).length;
                    const pct = Math.round((count / total) * 100);
                    return (
                      <button
                        key={opt + idx}
                        type="button"
                        onClick={async () => {
                          if (!currentUid) return onToast('سجّل الدخول للتصويت');
                          await voteCloudStoryPoll(activeStory, currentUid, idx);
                          onToast('تم تسجيل تصويتك السحابي');
                        }}
                        className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-xs font-bold text-white flex justify-between cursor-pointer ${
                          myVote === idx ? 'border-cyan-300' : 'border-white/20'
                        }`}
                      >
                        <span
                          className="absolute inset-y-0 right-0 bg-cyan-500/40"
                          style={{ width: entries.length > 0 ? `${pct}%` : '0%' }}
                        />
                        <span className="relative z-10">{opt}</span>
                        {entries.length > 0 && <span className="relative z-10 tabular-nums">{pct}%</span>}
                      </button>
                    );
                  });
                })()}
              </div>
            )}

            {/* Cloud Question Box */}
            {activeStory.questionPrompt && (
              <div className="rounded-2xl bg-black/45 border border-white/20 p-3 space-y-2">
                <p className="text-xs font-extrabold text-white">{activeStory.questionPrompt}</p>
                <div className="flex items-center gap-1.5">
                  <input
                    value={qaInput}
                    onChange={(e) => setQaInput(e.target.value)}
                    placeholder="اكتب إجابتك..."
                    className="flex-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!qaInput.trim() || !currentUid) return;
                      await submitCloudStoryQuestion(activeStory, { uid: currentUid, name: userName }, qaInput);
                      setQaInput('');
                      onToast('تم إرسال إجابتك لصاحب القصة');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    إرسال
                  </button>
                </div>
              </div>
            )}

            {/* Quick Reactions */}
            {activeStory.allowReactions !== false && (
              <div className="flex items-center justify-center gap-2">
                {['❤️', '🔥', '👏', '✨', '😂'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={async () => {
                      await reactToCloudStory(activeStory, { uid: currentUid, name: userName }, em);
                      onToast(`تم إرسال ${em} إلى ${activeStory.authorName}`);
                    }}
                    className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-lg cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {/* Reply */}
            {activeStory.replyPolicy !== 'none' && (
              <div className="flex items-center gap-2">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="أرسل رداً على القصة..."
                  className="flex-1 rounded-xl bg-black/45 border border-white/25 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!reply.trim()) return;
                    if (settings.filterReplies && containsBlockedReplyKeyword(reply, settings.blockedReplyKeywords)) {
                      onToast('تم حجب الرد بسبب فلتر الكلمات المحظورة');
                      return;
                    }
                    await replyToCloudStory(activeStory, { uid: currentUid, name: userName }, reply);
                    setReply('');
                    onToast('وصل ردك لصاحب القصة فوراً!');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  إرسال
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// #6 FRIENDS, REQUESTS, FOLLOWS & BLOCKED USERS
// =========================================================================
export const FriendsNetworkTab: React.FC<{
  currentUid: string;
  userName: string;
  registeredUsers: RegisteredUser[];
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, registeredUsers, onToast }) => {
  const [friendships, setFriendships] = useState<FriendshipDoc[]>([]);
  const [follows, setFollows] = useState<FollowDoc[]>([]);
  const [blocked, setBlocked] = useState<string[]>(() => loadBlockedUserIds());

  useEffect(() => subscribeFriendships(setFriendships), []);
  useEffect(() => subscribeFollows(setFollows), []);

  const incoming = friendships.filter((f) => f.toUid === currentUid && f.status === 'pending');
  const accepted = friendships.filter(
    (f) => f.status === 'accepted' && (f.fromUid === currentUid || f.toUid === currentUid)
  );
  const others = registeredUsers.filter((u) => u.uid !== currentUid);

  return (
    <div className="space-y-4">
      {/* Incoming Requests */}
      <div className="rounded-2xl bg-slate-950/80 border border-amber-400/35 p-4 space-y-2.5">
        <h3 className="font-display font-bold text-sm text-amber-200 flex items-center gap-2">
          <UserPlus className="w-4 h-4" />
          طلبات الصداقة الواردة ({incoming.length})
        </h3>
        {incoming.length === 0 ? (
          <p className="text-xs text-slate-400">لا توجد طلبات معلّقة حالياً.</p>
        ) : (
          incoming.map((req) => (
            <div key={req.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/80 border border-white/10 p-3">
              <span className="text-xs font-bold text-white">{req.fromName}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await respondFriendRequest(req.id, 'accepted', { uid: currentUid, name: userName }, req.fromUid);
                    onToast(`أصبحت صديقاً مع ${req.fromName}!`);
                  }}
                  className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> قبول
                </button>
                <button
                  type="button"
                  onClick={() => void respondFriendRequest(req.id, 'declined', { uid: currentUid, name: userName }, req.fromUid)}
                  className="px-3 py-1 rounded-lg bg-white/10 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  رفض
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Accepted Friends */}
      <div className="rounded-2xl bg-slate-950/80 border border-emerald-400/30 p-4 space-y-2.5">
        <h3 className="font-display font-bold text-sm text-emerald-200 flex items-center gap-2">
          <Users className="w-4 h-4" />
          أصدقائي ({accepted.length})
        </h3>
        {accepted.length === 0 ? (
          <p className="text-xs text-slate-400">أرسل طلب صداقة من قائمة المقترحات أدناه.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2">
            {accepted.map((fr) => {
              const name = fr.fromUid === currentUid ? fr.toName : fr.fromName;
              return (
                <div key={fr.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2">
                  <span className="text-xs font-bold text-white">{name}</span>
                  <button
                    type="button"
                    onClick={() => void removeFriendship(fr.id)}
                    className="text-[11px] text-rose-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <UserMinus className="w-3 h-3" /> إزالة
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Suggestions */}
      <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/30 p-4 space-y-2.5">
        <h3 className="font-display font-bold text-sm text-cyan-200">
          مقترحات الأعضاء ({others.length})
        </h3>
        <div className="grid sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto cosmic-scroll">
          {others.map((u) => {
            const rel = friendships.find(
              (f) => (f.fromUid === currentUid && f.toUid === u.uid) || (f.toUid === currentUid && f.fromUid === u.uid)
            );
            const isFollowing = follows.some((f) => f.followerId === currentUid && f.targetId === u.uid);
            const isMuted = blocked.includes(u.uid);
            return (
              <div key={u.uid} className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <UserAvatar size="sm" photoUrl={u.photoDataUrl} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{u.displayName}</p>
                    <p className="text-[10px] text-slate-400">{u.isOnline ? 'متصل الآن' : 'غير متصل'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleFollowUser({
                        followerId: currentUid,
                        followerName: userName,
                        targetId: u.uid,
                        isCurrentlyFollowing: isFollowing,
                      });
                      onToast(isFollowing ? 'أُلغيت المتابعة' : `تتابع الآن ${u.displayName}`);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                      isFollowing
                        ? 'bg-white/10 border-white/20 text-slate-200'
                        : 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                    }`}
                  >
                    {isFollowing ? 'متابَع' : 'تابع'}
                  </button>
                  {!rel && (
                    <button
                      type="button"
                      onClick={async () => {
                        await sendFriendRequest({
                          fromUid: currentUid,
                          fromName: userName,
                          toUid: u.uid,
                          toName: u.displayName,
                        });
                        onToast(`تم إرسال طلب صداقة إلى ${u.displayName}`);
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[10.5px] font-bold text-emerald-100 cursor-pointer"
                    >
                      صداقة
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBlocked(toggleBlockedUserId(u.uid))}
                    title={isMuted ? 'إلغاء الكتم' : 'كتم'}
                    className={`p-1 rounded-lg cursor-pointer ${isMuted ? 'bg-rose-500/30 text-rose-200' : 'text-slate-400 hover:text-rose-300'}`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
