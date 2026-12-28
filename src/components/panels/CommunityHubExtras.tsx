import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Flame,
  Hand,
  Hash,
  Headphones,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Plus,
  Quote,
  Radio,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { RegisteredUser, SocialPost } from '../../types';
import { UserAvatar } from '../Artwork';
import {
  closeVoiceSpace,
  computeTrendingTags,
  createVoiceSpace,
  joinVoiceSpace,
  makePairId,
  promoteSpeakerSpace,
  respondFriendRequest,
  sendFriendRequest,
  sendSpaceMessage,
  subscribeFollows,
  subscribeFriendships,
  subscribeLeaderboard,
  subscribeSpaceMessages,
  subscribeVoiceSpaces,
  syncUserXpToLeaderboard,
  toggleFollowUser,
  toggleRaiseHandSpace,
  type FollowDoc,
  type FriendshipDoc,
  type LeaderboardEntry,
  type SpaceChatMessage,
  type VoiceSpaceDoc,
} from '../../utils/superFeaturesCloud';

export interface PostBackdropTheme {
  id: string;
  label: string;
  gradientClass: string;
  textClass: string;
}

export const POST_BACKDROP_THEMES: PostBackdropTheme[] = [
  {
    id: 'cosmos',
    label: 'سديم كوني',
    gradientClass: 'bg-gradient-to-br from-indigo-900 via-purple-900 to-fuchsia-900 border-purple-300/40',
    textClass: 'text-white',
  },
  {
    id: 'aurora',
    label: 'شفق سماوي',
    gradientClass: 'bg-gradient-to-br from-cyan-900 via-sky-900 to-slate-950 border-cyan-300/40',
    textClass: 'text-cyan-50',
  },
  {
    id: 'sunset',
    label: 'غروب ملكي',
    gradientClass: 'bg-gradient-to-br from-amber-800 via-orange-900 to-rose-950 border-amber-300/40',
    textClass: 'text-amber-50',
  },
  {
    id: 'emerald',
    label: 'واحة زمردية',
    gradientClass: 'bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-950 border-emerald-300/40',
    textClass: 'text-emerald-50',
  },
  {
    id: 'royal',
    label: 'حبر ذهبي',
    gradientClass: 'bg-gradient-to-br from-slate-900 via-zinc-900 to-amber-950 border-amber-400/45',
    textClass: 'text-amber-100',
  },
  {
    id: 'rose',
    label: 'شغف أدبي',
    gradientClass: 'bg-gradient-to-br from-rose-900 via-pink-900 to-purple-950 border-rose-300/40',
    textClass: 'text-rose-50',
  },
];

export const FEELING_MOOD_OPTIONS = [
  'يقرأ الآن 📖',
  'يكتب فصلاً ✍️',
  'مستوحى 💡',
  'نقد أدبي 🔍',
  'فخور بإنجاز 🏆',
  'يبحث عن نقاش 💬',
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

const WAVE_BARS = [35, 62, 48, 86, 54, 72, 92, 44, 68, 80, 50, 74, 88, 56, 42, 76, 60, 46];

export const AudioNotePlayer: React.FC<{
  src: string;
  durationSec?: number;
  compact?: boolean;
  showWaveforms?: boolean;
}> = ({ src, durationSec = 0, compact = false, showWaveforms = true }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec);

  useEffect(() => {
    const el = new Audio(src);
    audioRef.current = el;
    const onTime = () => setCurrentTime(el.currentTime || 0);
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setTotalDuration(Math.round(el.duration));
      }
    };
    const onEnd = () => {
      setPlaying(false);
      setCurrentTime(0);
    };
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('ended', onEnd);
    return () => {
      el.pause();
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('ended', onEnd);
      audioRef.current = null;
    };
  }, [src]);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const progress =
    totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`rounded-xl bg-slate-900/85 border border-cyan-400/35 flex items-center gap-3 ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'إيقاف المقطع الصوتي' : 'تشغيل المقطع الصوتي'}
        className={`shrink-0 rounded-full bg-gradient-to-br from-cyan-500 to-sky-600 text-slate-950 flex items-center justify-center shadow cursor-pointer hover:brightness-110 ${
          compact ? 'w-7 h-7' : 'w-9 h-9'
        }`}
      >
        {playing ? (
          <Pause className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        ) : (
          <Play className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} translate-x-[0.5px]`} />
        )}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        {showWaveforms ? (
          <div className="flex items-end gap-[3px] h-5">
            {WAVE_BARS.map((heightPct, idx) => {
              const barRatio = (idx + 1) / WAVE_BARS.length;
              const active = barRatio <= progress;
              return (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-colors ${
                    active ? 'bg-cyan-400' : 'bg-white/20'
                  }`}
                  style={{ height: `${Math.max(24, heightPct)}%` }}
                />
              );
            })}
          </div>
        ) : (
          <div className="h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        )}
        {!compact && (
          <div className="flex items-center justify-between text-[10.5px] text-slate-300 tabular-nums">
            <span className="flex items-center gap-1 text-cyan-200 font-semibold">
              <Volume2 className="w-3 h-3" /> بصمة صوتية
            </span>
            <span dir="ltr">
              {formatDuration(currentTime)} / {formatDuration(totalDuration)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export const VoiceNoteRecorder: React.FC<{
  value: { dataUrl: string; durationSec: number } | null;
  maxDurationSec?: number;
  onChange: (val: { dataUrl: string; durationSec: number } | null) => void;
  onError?: (msg: string) => void;
}> = ({ value, maxDurationSec = 40, onChange, onError }) => {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const cleanupStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => cleanupStream, []);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError?.('المتصفح الحالي لا يدعم تسجيل الصوت مباشرة.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        cleanupStream();
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          if (!result) return;
          if (result.length > 390000) {
            onError?.('التسجيل طويل جداً للمزامنة السحابية — اجعله أقل من 35 ثانية.');
            return;
          }
          onChange({
            dataUrl: result,
            durationSec: Math.max(1, elapsedRef.current),
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= maxDurationSec) {
          stopRecording();
        }
      }, 1000);
    } catch {
      cleanupStream();
      onError?.('تعذر الوصول إلى الميكروفون. تحقق من أذونات المتصفح.');
    }
  };

  if (value) {
    return (
      <div className="rounded-xl bg-slate-900/90 border border-cyan-400/40 p-2.5 flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <AudioNotePlayer src={value.dataUrl} durationSec={value.durationSec} />
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="حذف التسجيل الصوتي"
          className="p-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-slate-900/80 border border-cyan-400/35 p-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center ${
            recording
              ? 'bg-rose-500/30 text-rose-200 border border-rose-400/60'
              : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
          }`}
        >
          <Mic className="w-4 h-4" />
        </div>
        <div>
          <p className="text-xs font-bold text-white">
            {recording ? 'جاري تسجيل البصمة الصوتية...' : 'تسجيل تعليق أو خاطرة صوتية'}
          </p>
          <p className="text-[11px] text-slate-300 tabular-nums" dir="ltr">
            {recording
              ? `${formatDuration(elapsedSec)} / ${formatDuration(maxDurationSec)}`
              : `الحد الأقصى ${maxDurationSec} ثانية`}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => (recording ? stopRecording() : void startRecording())}
        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
          recording
            ? 'bg-rose-600 hover:bg-rose-500 text-white'
            : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
        }`}
      >
        {recording ? (
          <>
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>إيقاف وحفظ</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5" />
            <span>بدء التسجيل</span>
          </>
        )}
      </button>
    </div>
  );
};

function renderFormattedText(
  text: string,
  onClickHashtag?: (tag: string) => void,
  onClickMention?: (mention: string) => void,
  isCenteredCard?: boolean
) {
  const tokenRegex = /(#[[\p{L}\p{N}_]{2,40}|@[\p{L}\p{N}_]{2,40}|https?:\/\/[^\s]+)/gu;
  const lines = text.split('\n');

  return lines.map((line, lineIdx) => {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    tokenRegex.lastIndex = 0;

    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      const token = match[0];
      if (token.startsWith('#')) {
        parts.push(
          <button
            key={`${lineIdx}-${match.index}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClickHashtag?.(token);
            }}
            className={`font-bold underline decoration-dotted underline-offset-4 cursor-pointer mx-0.5 ${
              isCenteredCard ? 'text-amber-200 hover:text-white' : 'text-cyan-300 hover:text-cyan-200'
            }`}
          >
            {token}
          </button>
        );
      } else if (token.startsWith('@')) {
        parts.push(
          <button
            key={`${lineIdx}-${match.index}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClickMention?.(token.slice(1));
            }}
            className={`font-bold cursor-pointer mx-0.5 ${
              isCenteredCard ? 'text-sky-200 hover:text-white' : 'text-fuchsia-300 hover:text-fuchsia-200'
            }`}
          >
            {token}
          </button>
        );
      } else {
        parts.push(
          <a
            key={`${lineIdx}-${match.index}`}
            href={token}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            dir="ltr"
            className="text-sky-300 hover:underline break-all"
          >
            {token}
          </a>
        );
      }
      lastIndex = match.index + token.length;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return (
      <React.Fragment key={lineIdx}>
        {parts.length > 0 ? parts : '\u00A0'}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const RichPostBody: React.FC<{
  post: SocialPost;
  fontScale?: 'sm' | 'md' | 'lg';
  enableBackdropCards?: boolean;
  showBookCardsInline?: boolean;
  showAudioWaveforms?: boolean;
  spoilerBlurEnabled?: boolean;
  onClickHashtag?: (tag: string) => void;
  onClickMention?: (name: string) => void;
  onOpenNovel?: (novelId: string) => void;
}> = ({
  post,
  fontScale = 'md',
  enableBackdropCards = true,
  showBookCardsInline = true,
  showAudioWaveforms = true,
  spoilerBlurEnabled = true,
  onClickHashtag,
  onClickMention,
  onOpenNovel,
}) => {
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);

  const backdropTheme = useMemo(
    () =>
      enableBackdropCards && post.postBgTheme
        ? POST_BACKDROP_THEMES.find((t) => t.id === post.postBgTheme)
        : undefined,
    [post.postBgTheme, enableBackdropCards]
  );

  const showBackdropCard =
    Boolean(backdropTheme) &&
    !post.mediaType &&
    !post.threadParts?.length &&
    post.content.trim().length > 0 &&
    post.content.trim().length <= 360;

  const isSpoiler =
    spoilerBlurEnabled &&
    !spoilerRevealed &&
    (Boolean(post.hasSpoiler) || /#حرق|تحذير حرق|حرق أحداث/i.test(post.content));

  const bodySizeClass =
    fontScale === 'sm'
      ? 'text-xs sm:text-sm'
      : fontScale === 'lg'
      ? 'text-base sm:text-lg'
      : 'text-sm sm:text-base';

  return (
    <div className="space-y-3">
      {isSpoiler ? (
        <div className="rounded-2xl bg-slate-900/90 border border-amber-400/45 p-5 text-center space-y-2.5">
          <p className="text-xs font-extrabold text-amber-200">
            تنبيه: هذا المنشور يحتوي على حرق أحداث محتمل
          </p>
          <p className="text-xs text-slate-400">
            تم إخفاء المحتوى تلقائياً وفق إعدادات الأمان الخاصة بك.
          </p>
          <button
            type="button"
            onClick={() => setSpoilerRevealed(true)}
            className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            كشف المحتوى الآن
          </button>
        </div>
      ) : (
        <>
          {post.content.trim() &&
            (showBackdropCard && backdropTheme ? (
              <div
                className={`rounded-2xl border px-6 py-9 text-center shadow-inner ${backdropTheme.gradientClass}`}
              >
                <p
                  className={`font-display font-bold text-lg sm:text-xl leading-relaxed ${backdropTheme.textClass}`}
                >
                  {renderFormattedText(post.content, onClickHashtag, onClickMention, true)}
                </p>
              </div>
            ) : (
              <p className={`${bodySizeClass} text-slate-100 leading-relaxed break-words`}>
                {renderFormattedText(post.content, onClickHashtag, onClickMention, false)}
              </p>
            ))}

          {post.threadParts && post.threadParts.length > 0 && (
            <div className="space-y-2 pt-1">
              {post.threadParts.map((part, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1"
                >
                  <p className="text-[11px] font-bold text-cyan-300 tabular-nums">
                    الجزء {idx + 2} من {post.threadParts!.length + 1}
                  </p>
                  <p className={`${bodySizeClass} text-slate-100 leading-relaxed break-words`}>
                    {renderFormattedText(part, onClickHashtag, onClickMention, false)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {post.audioNoteUrl && (
        <AudioNotePlayer
          src={post.audioNoteUrl}
          durationSec={post.audioDurationSec}
          showWaveforms={showAudioWaveforms}
        />
      )}

      {showBookCardsInline && post.linkedNovelId && post.linkedNovelTitle && (
        <div className="rounded-xl bg-slate-900/80 border border-amber-400/35 p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-amber-200">عمل أدبي مرتبط</p>
              <p className="text-xs sm:text-sm font-display font-bold text-white truncate">
                {post.linkedNovelTitle}
              </p>
            </div>
          </div>
          {onOpenNovel && (
            <button
              type="button"
              onClick={() => onOpenNovel(post.linkedNovelId!)}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              اقرأ الرواية
            </button>
          )}
        </div>
      )}

      {post.quotedPost && (
        <div className="rounded-xl bg-slate-900/75 border border-white/15 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-cyan-200 font-bold">
            <Quote className="w-3.5 h-3.5 text-cyan-300" />
            <span>إعادة نشر مع تعليق · {post.quotedPost.author}</span>
            <span className="text-slate-400 font-normal">· {post.quotedPost.category}</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed line-clamp-3">
            {post.quotedPost.content}
          </p>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// DISCOVER TAB: TRENDING HASHTAGS + MEMBER DIRECTORY + LEADERBOARD
// =========================================================================
export const CommunityDiscoverPanel: React.FC<{
  posts: SocialPost[];
  registeredUsers: RegisteredUser[];
  currentUid: string;
  userName: string;
  photoUrl?: string;
  isWA?: boolean;
  onSelectHashtag: (tag: string) => void;
  onSelectAuthor: (authorName: string) => void;
  onOpenUserChat?: (uid: string) => void;
  onToast: (msg: string) => void;
}> = ({
  posts,
  registeredUsers,
  currentUid,
  userName,
  photoUrl,
  isWA = false,
  onSelectHashtag,
  onSelectAuthor,
  onOpenUserChat,
  onToast,
}) => {
  const [follows, setFollows] = useState<FollowDoc[]>([]);
  const [friendships, setFriendships] = useState<FriendshipDoc[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [memberSearch, setMemberSearch] = useState('');

  useEffect(() => {
    const u1 = subscribeFollows(setFollows);
    const u2 = subscribeFriendships(setFriendships);
    const u3 = subscribeLeaderboard(setLeaderboard);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  // Sync active user's community score to leaderboard cleanly
  useEffect(() => {
    if (!currentUid) return;
    const myPosts = posts.filter((p) => p.authorId === currentUid || p.author === userName);
    const myLikes = myPosts.reduce((s, p) => s + p.likes, 0);
    const myComments = myPosts.reduce(
      (s, p) => s + Math.max(p.commentsCount ?? 0, p.comments.length),
      0
    );
    const xp = 120 + myPosts.length * 45 + myLikes * 8 + myComments * 12;
    const level = Math.max(1, Math.floor(xp / 180) + 1);
    void syncUserXpToLeaderboard({
      uid: currentUid,
      userName,
      photoUrl,
      xp,
      level,
      badgesCount: Math.min(12, 1 + Math.floor(myPosts.length / 2)),
      streakDays: Math.max(1, Math.min(30, myPosts.length + 1)),
    });
  }, [currentUid, userName, photoUrl, posts.length]);

  const trending = useMemo(() => computeTrendingTags(posts), [posts]);

  const followingSet = useMemo(
    () => new Set(follows.filter((f) => f.followerId === currentUid).map((f) => f.targetId)),
    [follows, currentUid]
  );

  const followerCountByUid = useMemo(() => {
    const map = new Map<string, number>();
    follows.forEach((f) => map.set(f.targetId, (map.get(f.targetId) ?? 0) + 1));
    return map;
  }, [follows]);

  const membersList = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; displayName: string; photoUrl?: string; postsCount: number; likesTotal: number }
    >();

    registeredUsers.forEach((u) => {
      if (!u.uid || u.uid === currentUid) return;
      map.set(u.uid, {
        uid: u.uid,
        displayName: u.displayName,
        photoUrl: u.photoDataUrl,
        postsCount: 0,
        likesTotal: 0,
      });
    });

    posts.forEach((p) => {
      const uid = p.authorId || '';
      if (!uid || uid === currentUid) return;
      const existing = map.get(uid);
      if (existing) {
        existing.postsCount += 1;
        existing.likesTotal += p.likes;
      } else {
        map.set(uid, {
          uid,
          displayName: p.author,
          photoUrl: p.authorPhoto,
          postsCount: 1,
          likesTotal: p.likes,
        });
      }
    });

    const q = memberSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((m) => !q || m.displayName.toLowerCase().includes(q))
      .sort((a, b) => b.postsCount * 10 + b.likesTotal - (a.postsCount * 10 + a.likesTotal));
  }, [registeredUsers, posts, currentUid, memberSearch]);

  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.toUid === currentUid && f.status === 'pending'),
    [friendships, currentUid]
  );

  const surface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/85 border-purple-400/30';

  return (
    <div className="space-y-4">
      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <div className={`rounded-2xl border p-4 space-y-2.5 ${surface}`}>
          <h4 className="font-display font-bold text-sm text-amber-200 flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            <span>طلبات الصداقة الواردة ({incomingRequests.length})</span>
          </h4>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-slate-900/80 border border-white/10 p-3 flex items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-white truncate">{req.fromName}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void respondFriendRequest(
                        req.id,
                        'accepted',
                        { uid: currentUid, name: userName },
                        req.fromUid
                      ).then(() => onToast(`أصبحت صديقاً لـ ${req.fromName}`))
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                  >
                    قبول
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void respondFriendRequest(
                        req.id,
                        'declined',
                        { uid: currentUid, name: userName },
                        req.fromUid
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-300 text-[11px] font-bold cursor-pointer"
                  >
                    تجاهل
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Trending Hashtags Radar */}
      <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-cyan-300" />
            <span>الوسوم المتصدرة في المجتمع</span>
          </h4>
          <span className="text-xs text-slate-400 tabular-nums">{trending.length} وسم نشط</span>
        </div>

        {trending.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {trending.slice(0, 9).map((item, idx) => (
              <button
                key={item.tag}
                type="button"
                onClick={() => onSelectHashtag(item.tag)}
                className="rounded-xl bg-slate-900/75 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/45 p-3 text-right transition-colors cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-cyan-200 truncate flex items-center gap-1">
                    <Hash className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{item.tag.replace(/^#/, '')}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {item.count} منشور · تفاعل {item.engagement}
                  </p>
                </div>
                <span className="text-xs font-black text-amber-300 tabular-nums shrink-0">
                  #{idx + 1}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            أضف #وسماً في منشورك القادم ليظهر هنا في قائمة التريند الفورية!
          </p>
        )}
      </div>

      {/* Member Directory */}
      <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-300" />
            <span>دليل الكتّاب والأعضاء ({membersList.length})</span>
          </h4>
          <div className="flex items-center gap-2 rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 sm:w-64">
            <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="ابحث عن كاتب أو قارئ..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
            />
          </div>
        </div>

        {membersList.length > 0 ? (
          <div className="grid sm:grid-cols-2 gap-2.5">
            {membersList.slice(0, 16).map((member) => {
              const isFollowing = followingSet.has(member.uid);
              const pairId = currentUid ? makePairId(currentUid, member.uid) : '';
              const friendship = friendships.find((f) => f.id === pairId);
              const followersCnt = followerCountByUid.get(member.uid) ?? 0;

              return (
                <div
                  key={member.uid}
                  className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar size="md" photoUrl={member.photoUrl} />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectAuthor(member.displayName)}
                        className="font-display font-bold text-xs sm:text-sm text-white hover:text-cyan-300 truncate block text-right cursor-pointer"
                      >
                        {member.displayName}
                      </button>
                      <p className="text-[11px] text-slate-400 tabular-nums truncate">
                        {member.postsCount} منشور · {followersCnt} متابع
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {currentUid && (
                      <button
                        type="button"
                        onClick={() =>
                          void toggleFollowUser({
                            followerId: currentUid,
                            followerName: userName,
                            targetId: member.uid,
                            isCurrentlyFollowing: isFollowing,
                          }).then(() =>
                            onToast(
                              isFollowing
                                ? `تم إلغاء متابعة ${member.displayName}`
                                : `أنت تتابع الآن ${member.displayName}`
                            )
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                          isFollowing
                            ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                            : 'bg-violet-600 hover:bg-violet-500 text-white'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>متابَع</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>متابعة</span>
                          </>
                        )}
                      </button>
                    )}

                    {currentUid && !friendship && (
                      <button
                        type="button"
                        onClick={() =>
                          void sendFriendRequest({
                            fromUid: currentUid,
                            fromName: userName,
                            toUid: member.uid,
                            toName: member.displayName,
                          }).then(() => onToast(`تم إرسال طلب صداقة إلى ${member.displayName}`))
                        }
                        title="إرسال طلب صداقة"
                        aria-label={`إرسال طلب صداقة إلى ${member.displayName}`}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-amber-500/20 border border-white/10 text-amber-200 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {friendship?.status === 'accepted' && (
                      <span
                        title="صديقان"
                        className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-300"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}

                    {onOpenUserChat && (
                      <button
                        type="button"
                        onClick={() => onOpenUserChat(member.uid)}
                        title="مراسلة خاصة"
                        aria-label={`مراسلة ${member.displayName}`}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-cyan-500/20 border border-white/10 text-cyan-200 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400">لا يوجد أعضاء مطابقون للبحث حالياً.</p>
        )}
      </div>

      {/* Live Community XP Leaderboard */}
      <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-300" />
            <span>لوحة صدارة المبدعين والقرّاء</span>
          </h4>
          <span className="text-xs text-amber-300/90 tabular-nums">محدّثة لحظياً</span>
        </div>

        {leaderboard.length > 0 ? (
          <div className="space-y-2">
            {leaderboard.slice(0, 8).map((entry, i) => (
              <div
                key={entry.uid}
                className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black tabular-nums shrink-0 ${
                      i === 0
                        ? 'bg-amber-400 text-slate-950'
                        : i === 1
                        ? 'bg-slate-300 text-slate-950'
                        : i === 2
                        ? 'bg-amber-700 text-amber-100'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <UserAvatar size="sm" photoUrl={entry.photoUrl} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{entry.userName}</p>
                    <p className="text-[10.5px] text-slate-400 tabular-nums">
                      المستوى {entry.level} · سلسلة {entry.streakDays} يوم
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-extrabold text-amber-300 tabular-nums shrink-0">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{entry.xp} XP</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            تظهر نقاط النشاط هنا تلقائياً عند نشر المنشورات والتفاعل معها.
          </p>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// CLUBS & VOICE SPACES TAB: REALTIME AUDIO ROOMS + DISCUSSION CHAT
// =========================================================================
export const CommunityClubsSpacesPanel: React.FC<{
  currentUid: string;
  userName: string;
  isWA?: boolean;
  onOpenLiveBroadcast?: () => void;
  onToast: (msg: string) => void;
}> = ({ currentUid, userName, isWA = false, onOpenLiveBroadcast, onToast }) => {
  const [spaces, setSpaces] = useState<VoiceSpaceDoc[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SpaceChatMessage[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('نقد ومناقشة الروايات');
  const [msgDraft, setMsgDraft] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => subscribeVoiceSpaces(setSpaces), []);

  const activeSpace = useMemo(
    () => spaces.find((s) => s.id === activeSpaceId) ?? null,
    [spaces, activeSpaceId]
  );

  useEffect(() => {
    if (!activeSpaceId) {
      setMessages([]);
      return;
    }
    return subscribeSpaceMessages(activeSpaceId, setMessages);
  }, [activeSpaceId]);

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid || !newTitle.trim()) return;
    setCreating(true);
    try {
      const id = await createVoiceSpace({
        hostId: currentUid,
        hostName: userName,
        title: newTitle.trim(),
        topic: newTopic,
      });
      setNewTitle('');
      setActiveSpaceId(id);
      onToast('تم افتتاح المجلس الصوتي المباشر بنجاح!');
    } finally {
      setCreating(false);
    }
  };

  const handleSendRoomMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSpace || !currentUid || !msgDraft.trim()) return;
    const text = msgDraft.trim();
    setMsgDraft('');
    await sendSpaceMessage(activeSpace.id, currentUid, userName, text);
  };

  const surface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/85 border-purple-400/30';

  return (
    <div className="space-y-4">
      {/* Header CTA & Create Room */}
      <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <Headphones className="w-4 h-4 text-cyan-300" />
              <span>غرف النقاش الصوتية والأندية الأدبية</span>
            </h4>
            <p className="text-xs text-slate-300 mt-0.5">
              انضم لمجالس الحوار الحية، ارفع يدك للمشاركة، أو افتتح ناديك الخاص فوراً.
            </p>
          </div>
          {onOpenLiveBroadcast && (
            <button
              type="button"
              onClick={onOpenLiveBroadcast}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-rose-600 to-fuchsia-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer hover:brightness-110"
            >
              <Radio className="w-4 h-4" />
              <span>فتح استوديو البث المرئي</span>
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleCreateSpace(e)} className="grid sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان المجلس أو النادي (مثال: جلسة قراءة ومراجعة فصل جديد)..."
            className="sm:col-span-6 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
          />
          <select
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            aria-label="موضوع الغرفة"
            className="sm:col-span-3 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-cyan-200 font-bold outline-none cursor-pointer"
          >
            <option value="نقد ومناقشة الروايات" className="bg-slate-900">
              نقد ومناقشة الروايات
            </option>
            <option value="تأليف إبداعي مشترك" className="bg-slate-900">
              تأليف إبداعي مشترك
            </option>
            <option value="قراءة جماعية مسائية" className="bg-slate-900">
              قراءة جماعية مسائية
            </option>
            <option value="نقاش مفتوح للمجتمع" className="bg-slate-900">
              نقاش مفتوح للمجتمع
            </option>
          </select>
          <button
            type="submit"
            disabled={creating || !currentUid || !newTitle.trim()}
            className="sm:col-span-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold px-3 py-2 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{creating ? 'جاري الفتح...' : 'إطلاق غرفة حية'}</span>
          </button>
        </form>
      </div>

      {/* Active Selected Room Stage */}
      {activeSpace && (
        <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950/90 to-slate-950 border border-cyan-400/50 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-cyan-300">{activeSpace.topic}</p>
              <h5 className="font-display font-bold text-base text-white">{activeSpace.title}</h5>
              <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                المضيف: {activeSpace.hostName} · {activeSpace.speakerIds.length} متحدث ·{' '}
                {activeSpace.listenersCount} مستمع
              </p>
            </div>
            <div className="flex items-center gap-2">
              {currentUid && activeSpace.hostId !== currentUid && (
                <button
                  type="button"
                  onClick={() => void toggleRaiseHandSpace(activeSpace, currentUid)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    activeSpace.raisedHandIds.includes(currentUid)
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-amber-200 border border-amber-400/40'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>
                    {activeSpace.raisedHandIds.includes(currentUid)
                      ? 'اليد مرفوعة'
                      : 'رفع اليد للتحدث'}
                  </span>
                </button>
              )}
              {currentUid === activeSpace.hostId && (
                <button
                  type="button"
                  onClick={() =>
                    void closeVoiceSpace(activeSpace.id).then(() => {
                      setActiveSpaceId(null);
                      onToast('تم إنهاء المجلس الصوتي');
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  إنهاء الغرفة
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveSpaceId(null)}
                aria-label="تصغير الغرفة"
                className="p-1.5 rounded-lg bg-white/10 text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Host Speaker Approvals */}
          {currentUid === activeSpace.hostId && activeSpace.raisedHandIds.length > 0 && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-amber-200">طلبات التحدث:</span>
              {activeSpace.raisedHandIds.map((uid) => (
                <button
                  key={uid}
                  type="button"
                  onClick={() => void promoteSpeakerSpace(activeSpace, uid, true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  ترقية عضو لمتحدث
                </button>
              ))}
            </div>
          )}

          {/* Room Chat */}
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3 space-y-2">
            <div className="max-h-48 overflow-y-auto cosmic-scroll space-y-1.5">
              {messages.length > 0 ? (
                messages.map((m) => (
                  <div key={m.id} className="text-xs leading-relaxed">
                    <span className="font-bold text-cyan-300 ml-1.5">{m.authorName}:</span>
                    <span className="text-slate-100">{m.text}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">
                  ابدأ الحوار الكتابي المرافق للغرفة الصوتية...
                </p>
              )}
            </div>

            <form onSubmit={(e) => void handleSendRoomMsg(e)} className="flex items-center gap-2">
              <input
                type="text"
                value={msgDraft}
                onChange={(e) => setMsgDraft(e.target.value)}
                placeholder="اكتب مداخلتك داخل المجلس..."
                className="flex-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={!msgDraft.trim()}
                className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-extrabold disabled:opacity-50 cursor-pointer flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Open Voice Spaces Grid */}
      <div className="grid sm:grid-cols-2 gap-3">
        {spaces.map((sp) => {
          const isActive = sp.id === activeSpaceId;
          return (
            <div
              key={sp.id}
              className={`rounded-2xl border p-4 space-y-2.5 transition-colors ${
                isActive
                  ? 'bg-cyan-500/10 border-cyan-400/60'
                  : `${surface} hover:border-cyan-400/45`
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-cyan-300 truncate">{sp.topic}</span>
                <span className="text-[11px] font-bold text-rose-300 tabular-nums shrink-0">
                  مباشر الآن · {sp.listenersCount} مستمع
                </span>
              </div>
              <h5 className="font-display font-bold text-sm text-white line-clamp-1">{sp.title}</h5>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-300 truncate">بقيادة: {sp.hostName}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (currentUid) void joinVoiceSpace(sp, currentUid);
                    setActiveSpaceId(sp.id);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
                >
                  {isActive ? 'داخل الغرفة' : 'انضمام للاستماع'}
                </button>
              </div>
            </div>
          );
        })}

        {spaces.length === 0 && (
          <div className={`sm:col-span-2 rounded-2xl border border-dashed p-8 text-center ${surface}`}>
            <Headphones className="w-8 h-8 text-cyan-300 mx-auto mb-2 opacity-80" />
            <p className="font-display font-bold text-sm text-white">
              لا توجد غرف صوتية مفتوحة حالياً
            </p>
            <p className="text-xs text-slate-400 mt-1">
              كن أول من يطلق مجلس نقاش أدبي أو قراءة جماعية من النموذج أعلاه!
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
