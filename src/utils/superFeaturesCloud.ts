import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { PostPollOption, RegisteredUser, SocialPost } from '../types';
import { sendCloudNotification } from './socialRealtime';

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return Date.now();
}

// =========================================================================
// 1. HASHTAGS & MENTIONS ENGINE
// =========================================================================
export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[\p{L}\p{N}_]{2,40}/gu) ?? [];
  return Array.from(new Set(matches.map((t) => t.toLowerCase()))).slice(0, 12);
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@[\p{L}\p{N}_]{2,40}/gu) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase()))).slice(0, 10);
}

export function computeTrendingTags(posts: SocialPost[]): Array<{ tag: string; count: number; engagement: number }> {
  const map = new Map<string, { count: number; engagement: number }>();
  posts.forEach((p) => {
    const tags = Array.from(new Set([...(p.hashtags ?? []), ...extractHashtags(p.content)]));
    const eng = p.likes + (p.commentsCount ?? p.comments.length) * 2 + (p.sharesCount ?? 0) * 3;
    tags.forEach((tag) => {
      const cur = map.get(tag) ?? { count: 0, engagement: 0 };
      cur.count += 1;
      cur.engagement += eng;
      map.set(tag, cur);
    });
  });
  return Array.from(map.entries())
    .map(([tag, info]) => ({ tag, ...info }))
    .sort((a, b) => b.count * 10 + b.engagement - (a.count * 10 + a.engagement))
    .slice(0, 24);
}

export async function notifyMentionedUsers(params: {
  text: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  registeredUsers: RegisteredUser[];
  postId: string;
  contextLabel: string;
}): Promise<void> {
  const { text, senderId, senderName, senderPhoto, registeredUsers, postId, contextLabel } = params;
  const mentions = extractMentions(text);
  if (mentions.length === 0) return;

  const matched = registeredUsers.filter((u) => {
    if (u.uid === senderId) return false;
    const norm = u.displayName.replace(/\s+/g, '_').toLowerCase();
    const first = u.displayName.split(/\s+/)[0]?.toLowerCase() ?? '';
    return mentions.some((m) => norm.includes(m) || first === m);
  });

  await Promise.all(
    matched.slice(0, 5).map((u) =>
      sendCloudNotification({
        recipientId: u.uid,
        senderId,
        senderName,
        senderPhoto,
        type: 'mention',
        title: `أشار إليك ${senderName} في ${contextLabel}`,
        detail: text.slice(0, 140),
        postId,
      })
    )
  );
}

// =========================================================================
// 2. CLOUD 24-HOUR STORIES
// =========================================================================
export interface CloudStoryViewer {
  uid: string;
  name: string;
  atMs: number;
}

export interface CloudStoryDoc {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  kind: 'text' | 'image' | 'voice';
  text: string;
  themeGradient: string;
  themeId?: string;
  mediaUrl?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  subtitleText?: string;
  audience?: 'everyone' | 'friends' | 'close_friends' | 'except' | 'only_selected' | 'only_me';
  targetViewerIds?: string[];
  excludedViewerIds?: string[];
  replyPolicy?: 'everyone' | 'friends' | 'close_friends' | 'none';
  allowReactions?: boolean;
  allowReshare?: boolean;
  protectContent?: boolean;
  showWatermark?: boolean;
  viewOnce?: boolean;
  viewOnceViewedIds?: string[];
  bgEffect?: string;
  fontId?: string;
  textAlign?: 'right' | 'center' | 'left';
  textSize?: 'sm' | 'md' | 'lg' | 'xl';
  textAnim?: string;
  filter?: string;
  moodEmoji?: string;
  moodLabel?: string;
  highlightAlbum?: string;
  pinnedHighlight?: boolean;
  pollQuestion?: string;
  pollOptions?: string[];
  pollVotes?: Record<string, number>;
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
  quizVotes?: Record<string, number>;
  questionPrompt?: string;
  questionAllowAnon?: boolean;
  questionResponses?: Array<{ uid: string; name: string; text: string; atMs: number; anonymous?: boolean }>;
  countdownTitle?: string;
  countdownTargetMs?: number;
  mentions?: string[];
  hashtags?: string[];
  locationLabel?: string;
  bookLabel?: string;
  musicLabel?: string;
  linkUrl?: string;
  linkClicks?: number;
  durationSec?: number;
  createdAtMs: number;
  expiresAtMs: number;
  viewerIds: string[];
  viewerProfiles: CloudStoryViewer[];
  completedViewerIds?: string[];
  viewsCount: number;
  reactions: Array<{ uid: string; name: string; emoji: string }>;
  replies: Array<{ uid: string; name: string; text: string; atMs: number }>;
}

export const STORY_GRADIENTS: Array<{ id: string; label: string; css: string }> = [
  { id: 'cosmos', label: 'كوني بنفسجي', css: 'from-indigo-900 via-purple-900 to-fuchsia-900' },
  { id: 'aurora', label: 'شفق سماوي', css: 'from-cyan-900 via-sky-900 to-indigo-950' },
  { id: 'sunset', label: 'غروب ذهبي', css: 'from-amber-800 via-orange-900 to-rose-950' },
  { id: 'emerald', label: 'زمرد هادئ', css: 'from-emerald-900 via-teal-900 to-slate-950' },
  { id: 'obsidian', label: 'فخامة ليلية', css: 'from-slate-900 via-zinc-900 to-slate-950' },
  { id: 'crimson', label: 'حرير قرمزي', css: 'from-rose-950 via-red-900 to-purple-900' },
  { id: 'teal', label: 'فيروزي مستقبلي', css: 'from-slate-950 via-cyan-900 to-emerald-800' },
  { id: 'orchid', label: 'أوركيد مخملي', css: 'from-purple-950 via-fuchsia-900 to-pink-800' },
];

export async function publishCloudStory(params: {
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  kind: 'text' | 'image' | 'voice';
  text: string;
  themeGradient: string;
  themeId?: string;
  mediaUrl?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  subtitleText?: string;
  expiryHours?: number;
  audience?: CloudStoryDoc['audience'];
  targetViewerIds?: string[];
  excludedViewerIds?: string[];
  replyPolicy?: CloudStoryDoc['replyPolicy'];
  allowReactions?: boolean;
  allowReshare?: boolean;
  protectContent?: boolean;
  showWatermark?: boolean;
  viewOnce?: boolean;
  bgEffect?: string;
  fontId?: string;
  textAlign?: 'right' | 'center' | 'left';
  textSize?: 'sm' | 'md' | 'lg' | 'xl';
  textAnim?: string;
  filter?: string;
  moodEmoji?: string;
  moodLabel?: string;
  highlightAlbum?: string;
  pinnedHighlight?: boolean;
  pollQuestion?: string;
  pollOptions?: string[];
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
  questionPrompt?: string;
  questionAllowAnon?: boolean;
  countdownTitle?: string;
  countdownTargetMs?: number;
  mentions?: string[];
  hashtags?: string[];
  locationLabel?: string;
  bookLabel?: string;
  musicLabel?: string;
  linkUrl?: string;
  durationSec?: number;
}): Promise<string> {
  const id = `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = Date.now();
  const hrs = typeof params.expiryHours === 'number' ? params.expiryHours : 24;
  const expiresAtMs =
    hrs === 0 || params.pinnedHighlight ? now + 365 * 24 * 60 * 60 * 1000 : now + Math.max(1, hrs) * 3600000;
  const payload: Record<string, unknown> = {
    authorId: params.authorId,
    authorName: params.authorName.trim().slice(0, 80) || 'عضو عاصم',
    kind: params.kind,
    text: params.text.trim().slice(0, 420),
    themeGradient: params.themeGradient,
    audience: params.audience || 'everyone',
    replyPolicy: params.replyPolicy || 'everyone',
    allowReactions: params.allowReactions ?? true,
    allowReshare: params.allowReshare ?? true,
    protectContent: params.protectContent ?? false,
    showWatermark: params.showWatermark ?? false,
    viewOnce: Boolean(params.viewOnce),
    viewOnceViewedIds: [],
    pinnedHighlight: Boolean(params.pinnedHighlight),
    createdAtMs: now,
    expiresAtMs,
    viewerIds: [],
    viewerProfiles: [],
    completedViewerIds: [],
    viewsCount: 0,
    linkClicks: 0,
    reactions: [],
    replies: [],
    createdAt: serverTimestamp(),
  };
  if (params.themeId) payload.themeId = params.themeId;
  if (Array.isArray(params.targetViewerIds) && params.targetViewerIds.length > 0) {
    payload.targetViewerIds = params.targetViewerIds.slice(0, 200);
  }
  if (Array.isArray(params.excludedViewerIds) && params.excludedViewerIds.length > 0) {
    payload.excludedViewerIds = params.excludedViewerIds.slice(0, 200);
  }
  if (params.authorPhoto && params.authorPhoto.length <= 2400) {
    payload.authorPhoto = params.authorPhoto;
  }
  if (params.mediaUrl && params.mediaUrl.length <= 450000) {
    payload.mediaUrl = params.mediaUrl;
  }
  if (params.audioUrl && params.audioUrl.length <= 480000) {
    payload.audioUrl = params.audioUrl;
  }
  if (typeof params.audioDurationSec === 'number') {
    payload.audioDurationSec = Math.max(1, Math.min(90, Math.round(params.audioDurationSec)));
  }
  if (params.subtitleText?.trim()) {
    payload.subtitleText = params.subtitleText.trim().slice(0, 320);
  }
  if (params.bgEffect) payload.bgEffect = params.bgEffect;
  if (params.fontId) payload.fontId = params.fontId;
  if (params.textAlign) payload.textAlign = params.textAlign;
  if (params.textSize) payload.textSize = params.textSize;
  if (params.textAnim) payload.textAnim = params.textAnim;
  if (params.filter) payload.filter = params.filter;
  if (params.moodEmoji) payload.moodEmoji = params.moodEmoji;
  if (params.moodLabel) payload.moodLabel = params.moodLabel.slice(0, 40);
  if (params.highlightAlbum) payload.highlightAlbum = params.highlightAlbum.slice(0, 40);
  if (params.locationLabel) payload.locationLabel = params.locationLabel.slice(0, 60);
  if (params.bookLabel) payload.bookLabel = params.bookLabel.slice(0, 80);
  if (params.musicLabel) payload.musicLabel = params.musicLabel.slice(0, 80);
  if (params.linkUrl && /^https?:\/\//i.test(params.linkUrl)) payload.linkUrl = params.linkUrl.slice(0, 240);
  if (typeof params.durationSec === 'number') payload.durationSec = Math.max(3, Math.min(60, params.durationSec));
  const autoTags = extractHashtags(params.text);
  const autoMentions = extractMentions(params.text);
  const mergedTags = Array.from(new Set([...(params.hashtags ?? []), ...autoTags])).slice(0, 12);
  const mergedMentions = Array.from(new Set([...(params.mentions ?? []), ...autoMentions])).slice(0, 10);
  if (mergedTags.length > 0) payload.hashtags = mergedTags;
  if (mergedMentions.length > 0) payload.mentions = mergedMentions;
  if (params.pollQuestion?.trim() && Array.isArray(params.pollOptions) && params.pollOptions.length >= 2) {
    payload.pollQuestion = params.pollQuestion.trim().slice(0, 120);
    payload.pollOptions = params.pollOptions.map((o) => o.trim().slice(0, 60)).filter(Boolean).slice(0, 4);
    payload.pollVotes = {};
  }
  if (params.quizQuestion?.trim() && Array.isArray(params.quizOptions) && params.quizOptions.length >= 2) {
    const cleanOpts = params.quizOptions.map((o) => o.trim().slice(0, 60)).filter(Boolean).slice(0, 4);
    if (cleanOpts.length >= 2) {
      payload.quizQuestion = params.quizQuestion.trim().slice(0, 120);
      payload.quizOptions = cleanOpts;
      payload.quizCorrectIndex = Math.max(0, Math.min(cleanOpts.length - 1, params.quizCorrectIndex ?? 0));
      payload.quizVotes = {};
    }
  }
  if (params.questionPrompt?.trim()) {
    payload.questionPrompt = params.questionPrompt.trim().slice(0, 120);
    payload.questionAllowAnon = Boolean(params.questionAllowAnon);
    payload.questionResponses = [];
  }
  if (params.countdownTitle?.trim() && typeof params.countdownTargetMs === 'number') {
    payload.countdownTitle = params.countdownTitle.trim().slice(0, 80);
    payload.countdownTargetMs = params.countdownTargetMs;
  }
  await setDoc(doc(db, 'stories', id), payload);
  return id;
}

export function canUserViewCloudStory(
  story: CloudStoryDoc,
  currentUid: string,
  friendIds: Set<string>
): boolean {
  if (!story.authorId) return true;
  if (currentUid && story.authorId === currentUid) return true;
  const aud = story.audience || 'everyone';
  if (aud === 'everyone') return true;
  if (!currentUid) return false;
  if (aud === 'only_me') return false;
  if (aud === 'friends') return friendIds.has(story.authorId);
  if (aud === 'close_friends' || aud === 'only_selected') {
    return Array.isArray(story.targetViewerIds) && story.targetViewerIds.includes(currentUid);
  }
  if (aud === 'except') {
    return !(Array.isArray(story.excludedViewerIds) && story.excludedViewerIds.includes(currentUid));
  }
  return true;
}

let storiesListeners = new Set<(items: CloudStoryDoc[]) => void>();
let storiesUnsub: (() => void) | null = null;
let storiesLastItems: CloudStoryDoc[] | null = null;
let storiesStreamDb: unknown = null;

export function subscribeCloudStories(onData: (items: CloudStoryDoc[]) => void): () => void {
  if (storiesStreamDb !== db) {
    if (storiesUnsub) {
      storiesUnsub();
      storiesUnsub = null;
    }
    storiesLastItems = null;
    storiesStreamDb = db;
  }
  storiesListeners.add(onData);
  if (storiesLastItems) {
    onData(storiesLastItems);
  }
  if (!storiesUnsub) {
    const q = query(collection(db, 'stories'), orderBy('createdAtMs', 'desc'), limit(100));
    storiesUnsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const items: CloudStoryDoc[] = snap.docs
          .map((d) => {
            const data = d.data();
            const viewerIds = Array.isArray(data.viewerIds)
              ? data.viewerIds.map((v) => String(v)).filter(Boolean)
              : [];
            const viewerProfiles: CloudStoryViewer[] = Array.isArray(data.viewerProfiles)
              ? data.viewerProfiles
                  .filter((vp) => vp && typeof vp === 'object' && typeof (vp as { uid?: unknown }).uid === 'string')
                  .map((vp) => {
                    const row = vp as { uid: string; name?: unknown; atMs?: unknown };
                    return {
                      uid: String(row.uid),
                      name: String(row.name || 'عضو عاصم'),
                      atMs: Number(row.atMs || now),
                    };
                  })
              : [];
            return {
              id: d.id,
              authorId: String(data.authorId || ''),
              authorName: String(data.authorName || 'عضو'),
              authorPhoto: typeof data.authorPhoto === 'string' ? data.authorPhoto : undefined,
              kind:
                data.kind === 'image'
                  ? ('image' as const)
                  : data.kind === 'voice'
                  ? ('voice' as const)
                  : ('text' as const),
              text: String(data.text || ''),
              themeGradient: String(data.themeGradient || STORY_GRADIENTS[0].css),
              themeId: typeof data.themeId === 'string' ? data.themeId : undefined,
              mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
              audioUrl: typeof data.audioUrl === 'string' ? data.audioUrl : undefined,
              audioDurationSec: typeof data.audioDurationSec === 'number' ? data.audioDurationSec : undefined,
              subtitleText: typeof data.subtitleText === 'string' ? data.subtitleText : undefined,
              audience: (data.audience as CloudStoryDoc['audience']) || 'everyone',
              targetViewerIds: Array.isArray(data.targetViewerIds)
                ? data.targetViewerIds.map((x) => String(x))
                : undefined,
              excludedViewerIds: Array.isArray(data.excludedViewerIds)
                ? data.excludedViewerIds.map((x) => String(x))
                : undefined,
              replyPolicy: (data.replyPolicy as CloudStoryDoc['replyPolicy']) || 'everyone',
              allowReactions: data.allowReactions !== false,
              allowReshare: data.allowReshare !== false,
              protectContent: Boolean(data.protectContent),
              showWatermark: Boolean(data.showWatermark),
              viewOnce: Boolean(data.viewOnce),
              viewOnceViewedIds: Array.isArray(data.viewOnceViewedIds)
                ? data.viewOnceViewedIds.map((x) => String(x))
                : [],
              bgEffect: typeof data.bgEffect === 'string' ? data.bgEffect : undefined,
              fontId: typeof data.fontId === 'string' ? data.fontId : undefined,
              textAlign:
                data.textAlign === 'right' || data.textAlign === 'left' || data.textAlign === 'center'
                  ? data.textAlign
                  : undefined,
              textSize:
                data.textSize === 'sm' || data.textSize === 'md' || data.textSize === 'lg' || data.textSize === 'xl'
                  ? data.textSize
                  : undefined,
              textAnim: typeof data.textAnim === 'string' ? data.textAnim : undefined,
              filter: typeof data.filter === 'string' ? data.filter : undefined,
              moodEmoji: typeof data.moodEmoji === 'string' ? data.moodEmoji : undefined,
              moodLabel: typeof data.moodLabel === 'string' ? data.moodLabel : undefined,
              highlightAlbum: typeof data.highlightAlbum === 'string' ? data.highlightAlbum : undefined,
              pinnedHighlight: Boolean(data.pinnedHighlight),
              pollQuestion: typeof data.pollQuestion === 'string' ? data.pollQuestion : undefined,
              pollOptions: Array.isArray(data.pollOptions) ? data.pollOptions : undefined,
              pollVotes:
                data.pollVotes && typeof data.pollVotes === 'object'
                  ? (data.pollVotes as Record<string, number>)
                  : {},
              quizQuestion: typeof data.quizQuestion === 'string' ? data.quizQuestion : undefined,
              quizOptions: Array.isArray(data.quizOptions) ? data.quizOptions : undefined,
              quizCorrectIndex: typeof data.quizCorrectIndex === 'number' ? data.quizCorrectIndex : 0,
              quizVotes:
                data.quizVotes && typeof data.quizVotes === 'object'
                  ? (data.quizVotes as Record<string, number>)
                  : {},
              questionPrompt: typeof data.questionPrompt === 'string' ? data.questionPrompt : undefined,
              questionAllowAnon: Boolean(data.questionAllowAnon),
              questionResponses: Array.isArray(data.questionResponses) ? data.questionResponses : [],
              countdownTitle: typeof data.countdownTitle === 'string' ? data.countdownTitle : undefined,
              countdownTargetMs:
                typeof data.countdownTargetMs === 'number' ? data.countdownTargetMs : undefined,
              mentions: Array.isArray(data.mentions) ? data.mentions.map((x) => String(x)) : [],
              hashtags: Array.isArray(data.hashtags) ? data.hashtags.map((x) => String(x)) : [],
              locationLabel: typeof data.locationLabel === 'string' ? data.locationLabel : undefined,
              bookLabel: typeof data.bookLabel === 'string' ? data.bookLabel : undefined,
              musicLabel: typeof data.musicLabel === 'string' ? data.musicLabel : undefined,
              linkUrl: typeof data.linkUrl === 'string' ? data.linkUrl : undefined,
              linkClicks: typeof data.linkClicks === 'number' ? data.linkClicks : 0,
              durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
              createdAtMs: Number(data.createdAtMs || toMs(data.createdAt)),
              expiresAtMs: Number(data.expiresAtMs || now + 86400000),
              viewerIds,
              viewerProfiles,
              completedViewerIds: Array.isArray(data.completedViewerIds)
                ? data.completedViewerIds.map((x) => String(x))
                : [],
              viewsCount: Math.max(viewerIds.length, Number(data.viewsCount || 0)),
              reactions: Array.isArray(data.reactions) ? data.reactions : [],
              replies: Array.isArray(data.replies) ? data.replies : [],
            };
          })
          .filter((s) => s.pinnedHighlight || s.expiresAtMs > now);
        storiesLastItems = items;
        storiesListeners.forEach((fn) => fn(items));
      },
      () => {}
    );
  }
  return () => {
    storiesListeners.delete(onData);
    if (storiesListeners.size === 0 && storiesUnsub) {
      storiesUnsub();
      storiesUnsub = null;
    }
  };
}

export async function markStoryViewed(
  story: CloudStoryDoc,
  viewerUid: string,
  viewerName?: string
): Promise<void> {
  if (!viewerUid) return;
  if (story.authorId && viewerUid === story.authorId) return;
  if (story.viewerIds.includes(viewerUid)) return;
  try {
    const cleanName = (viewerName || 'عضو عاصم').trim().slice(0, 60);
    const nextProfiles = [
      ...story.viewerProfiles.filter((v) => v.uid !== viewerUid),
      { uid: viewerUid, name: cleanName, atMs: Date.now() },
    ].slice(-60);
    await updateDoc(doc(db, 'stories', story.id), {
      viewerIds: arrayUnion(viewerUid),
      viewerProfiles: nextProfiles,
      viewsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function updateCloudStoryPrivacy(
  storyId: string,
  patch: Partial<
    Pick<
      CloudStoryDoc,
      | 'audience'
      | 'targetViewerIds'
      | 'excludedViewerIds'
      | 'replyPolicy'
      | 'allowReactions'
      | 'allowReshare'
      | 'protectContent'
      | 'showWatermark'
      | 'viewOnce'
      | 'pinnedHighlight'
      | 'highlightAlbum'
      | 'expiresAtMs'
    >
  >
): Promise<void> {
  await updateDoc(doc(db, 'stories', storyId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function voteCloudStoryQuiz(
  story: CloudStoryDoc,
  voterUid: string,
  optionIndex: number
): Promise<void> {
  if (!voterUid) return;
  const nextVotes = { ...(story.quizVotes || {}), [voterUid]: optionIndex };
  await updateDoc(doc(db, 'stories', story.id), {
    quizVotes: nextVotes,
    updatedAt: serverTimestamp(),
  });
}

export async function markStoryCompleted(
  story: CloudStoryDoc,
  viewerUid: string
): Promise<void> {
  if (!viewerUid || story.authorId === viewerUid) return;
  if ((story.completedViewerIds || []).includes(viewerUid)) return;
  try {
    await updateDoc(doc(db, 'stories', story.id), {
      completedViewerIds: arrayUnion(viewerUid),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function recordStoryLinkClick(storyId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      linkClicks: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function markStoryViewOnceSeen(
  story: CloudStoryDoc,
  viewerUid: string
): Promise<void> {
  if (!viewerUid || story.authorId === viewerUid || !story.viewOnce) return;
  if ((story.viewOnceViewedIds || []).includes(viewerUid)) return;
  try {
    await updateDoc(doc(db, 'stories', story.id), {
      viewOnceViewedIds: arrayUnion(viewerUid),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function voteCloudStoryPoll(
  story: CloudStoryDoc,
  voterUid: string,
  optionIndex: number
): Promise<void> {
  if (!voterUid) return;
  const nextVotes = { ...(story.pollVotes || {}), [voterUid]: optionIndex };
  await updateDoc(doc(db, 'stories', story.id), {
    pollVotes: nextVotes,
    updatedAt: serverTimestamp(),
  });
}

export async function submitCloudStoryQuestion(
  story: CloudStoryDoc,
  user: { uid: string; name: string },
  text: string,
  anonymous = false
): Promise<void> {
  const clean = text.trim().slice(0, 220);
  if (!clean) return;
  const next = [
    ...(story.questionResponses || []),
    {
      uid: user.uid,
      name: anonymous ? 'مجهول' : user.name.trim().slice(0, 60) || 'عضو',
      text: clean,
      atMs: Date.now(),
      anonymous,
    },
  ].slice(-50);
  await updateDoc(doc(db, 'stories', story.id), {
    questionResponses: next,
    updatedAt: serverTimestamp(),
  });
}

export async function reactToCloudStory(
  story: CloudStoryDoc,
  user: { uid: string; name: string },
  emoji: string
): Promise<void> {
  const nextReactions = [
    ...story.reactions.filter((r) => !(r.uid === user.uid && r.emoji === emoji)),
    { uid: user.uid, name: user.name, emoji },
  ].slice(-60);
  await updateDoc(doc(db, 'stories', story.id), {
    reactions: nextReactions,
    updatedAt: serverTimestamp(),
  });
  if (story.authorId !== user.uid) {
    void sendCloudNotification({
      recipientId: story.authorId,
      senderId: user.uid,
      senderName: user.name,
      type: 'reaction',
      title: `${emoji} تفاعل ${user.name} مع قصتك`,
      detail: story.text.slice(0, 90) || 'قصة 24 ساعة',
    });
  }
}

export async function replyToCloudStory(
  story: CloudStoryDoc,
  user: { uid: string; name: string },
  text: string
): Promise<void> {
  const clean = text.trim().slice(0, 240);
  if (!clean) return;
  const nextReplies = [
    ...story.replies,
    { uid: user.uid, name: user.name, text: clean, atMs: Date.now() },
  ].slice(-60);
  await updateDoc(doc(db, 'stories', story.id), {
    replies: nextReplies,
    updatedAt: serverTimestamp(),
  });
  if (story.authorId !== user.uid) {
    void sendCloudNotification({
      recipientId: story.authorId,
      senderId: user.uid,
      senderName: user.name,
      type: 'reply',
      title: `رد ${user.name} على قصتك`,
      detail: clean,
    });
  }
}

export async function deleteCloudStory(storyId: string): Promise<void> {
  await deleteDoc(doc(db, 'stories', storyId));
}

// =========================================================================
// 3. FOLLOWS & FRIENDSHIPS + BLOCKING
// =========================================================================
export interface FollowDoc {
  id: string;
  followerId: string;
  targetId: string;
}

export interface FriendshipDoc {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
  updatedAtMs: number;
}

export function makePairId(a: string, b: string): string {
  return [a, b].sort().join('_');
}

export function subscribeFollows(onData: (items: FollowDoc[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'follows'), limit(500)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          followerId: String(d.data().followerId || ''),
          targetId: String(d.data().targetId || ''),
        }))
      );
    },
    () => {}
  );
}

export async function toggleFollowUser(params: {
  followerId: string;
  followerName: string;
  targetId: string;
  isCurrentlyFollowing: boolean;
}): Promise<void> {
  const { followerId, followerName, targetId, isCurrentlyFollowing } = params;
  if (!followerId || !targetId || followerId === targetId) return;
  const id = `${followerId}__${targetId}`;
  const ref = doc(db, 'follows', id);
  if (isCurrentlyFollowing) {
    await deleteDoc(ref);
  } else {
    await setDoc(ref, {
      followerId,
      targetId,
      createdAt: serverTimestamp(),
    });
    void sendCloudNotification({
      recipientId: targetId,
      senderId: followerId,
      senderName: followerName,
      type: 'follow',
      title: `بدأ ${followerName} بمتابعتك`,
      detail: 'اضغط لعرض المتابعين والتواصل معه',
    });
  }
}

let friendsListeners = new Set<(items: FriendshipDoc[]) => void>();
let friendsUnsub: (() => void) | null = null;
let friendsLastItems: FriendshipDoc[] | null = null;
let friendsStreamDb: unknown = null;

export function subscribeFriendships(onData: (items: FriendshipDoc[]) => void): () => void {
  if (friendsStreamDb !== db) {
    if (friendsUnsub) {
      friendsUnsub();
      friendsUnsub = null;
    }
    friendsLastItems = null;
    friendsStreamDb = db;
  }
  friendsListeners.add(onData);
  if (friendsLastItems) {
    onData(friendsLastItems);
  }
  if (!friendsUnsub) {
    friendsUnsub = onSnapshot(
      query(collection(db, 'friendships'), limit(400)),
      (snap) => {
        const items: FriendshipDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            fromUid: String(data.fromUid || ''),
            fromName: String(data.fromName || 'عضو'),
            toUid: String(data.toUid || ''),
            toName: String(data.toName || 'عضو'),
            status:
              data.status === 'accepted' || data.status === 'declined'
                ? data.status
                : 'pending',
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        friendsLastItems = items;
        friendsListeners.forEach((fn) => fn(items));
      },
      () => {}
    );
  }
  return () => {
    friendsListeners.delete(onData);
    if (friendsListeners.size === 0 && friendsUnsub) {
      friendsUnsub();
      friendsUnsub = null;
    }
  };
}

export async function sendFriendRequest(params: {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
}): Promise<void> {
  const id = makePairId(params.fromUid, params.toUid);
  await setDoc(doc(db, 'friendships', id), {
    fromUid: params.fromUid,
    fromName: params.fromName.slice(0, 80),
    toUid: params.toUid,
    toName: params.toName.slice(0, 80),
    status: 'pending',
    updatedAt: serverTimestamp(),
  });
  void sendCloudNotification({
    recipientId: params.toUid,
    senderId: params.fromUid,
    senderName: params.fromName,
    type: 'follow',
    title: `طلب صداقة جديد من ${params.fromName}`,
    detail: 'يمكنك قبوله أو رفضه من تبويب الأصدقاء',
  });
}

export async function respondFriendRequest(
  docId: string,
  status: 'accepted' | 'declined',
  actor: { uid: string; name: string },
  otherUid: string
): Promise<void> {
  await updateDoc(doc(db, 'friendships', docId), {
    status,
    updatedAt: serverTimestamp(),
  });
  if (status === 'accepted' && otherUid !== actor.uid) {
    void sendCloudNotification({
      recipientId: otherUid,
      senderId: actor.uid,
      senderName: actor.name,
      type: 'follow',
      title: `قبل ${actor.name} طلب الصداقة!`,
      detail: 'أصبحتما الآن صديقين على منصة عاصم',
    });
  }
}

export async function removeFriendship(docId: string): Promise<void> {
  await deleteDoc(doc(db, 'friendships', docId));
}

const BLOCKED_KEY = 'assem_blocked_users_v1';
export function loadBlockedUserIds(): string[] {
  try {
    const raw = localStorage.getItem(BLOCKED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
export function toggleBlockedUserId(uid: string): string[] {
  const cur = loadBlockedUserIds();
  const next = cur.includes(uid) ? cur.filter((x) => x !== uid) : [...cur, uid];
  try {
    localStorage.setItem(BLOCKED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

// =========================================================================
// 4. INTERACTIVE POST POLLS
// =========================================================================
export async function voteOnPostPoll(params: {
  post: SocialPost;
  userId: string;
  optionId: string;
}): Promise<void> {
  const { post, userId, optionId } = params;
  const options: PostPollOption[] = post.pollOptions ?? [];
  if (options.length === 0) return;

  const voters: Record<string, string> = { ...(post.pollVoters ?? {}) };
  const prevOptionId = voters[userId];
  if (prevOptionId === optionId) return;

  const nextOptions = options.map((opt) => {
    let v = opt.votes;
    if (opt.id === prevOptionId) v = Math.max(0, v - 1);
    if (opt.id === optionId) v += 1;
    return { ...opt, votes: v };
  });

  voters[userId] = optionId;
  const totalVotes = nextOptions.reduce((sum, o) => sum + o.votes, 0);

  await updateDoc(doc(db, 'posts', post.id), {
    pollOptions: nextOptions,
    pollTotalVotes: totalVotes,
    pollVoters: voters,
    updatedAt: serverTimestamp(),
  });
}

// =========================================================================
// 5. LIVE VOICE SPACES / CLUBS
// =========================================================================
export interface VoiceSpaceDoc {
  id: string;
  title: string;
  topic: string;
  hostId: string;
  hostName: string;
  speakerIds: string[];
  listenerIds: string[];
  raisedHandIds: string[];
  listenersCount: number;
  isLive: boolean;
  createdAtMs: number;
}

export interface SpaceChatMessage {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export async function createVoiceSpace(params: {
  hostId: string;
  hostName: string;
  title: string;
  topic: string;
}): Promise<string> {
  const id = `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'voice_spaces', id), {
    title: params.title.trim().slice(0, 120),
    topic: params.topic.trim().slice(0, 80) || 'نقاش مفتوح',
    hostId: params.hostId,
    hostName: params.hostName.trim().slice(0, 80),
    speakerIds: [params.hostId],
    listenerIds: [params.hostId],
    raisedHandIds: [],
    listenersCount: 1,
    isLive: true,
    createdAt: serverTimestamp(),
  });
  return id;
}

export function subscribeVoiceSpaces(onData: (items: VoiceSpaceDoc[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'voice_spaces'), orderBy('createdAt', 'desc'), limit(30)),
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || 'غرفة حوار'),
            topic: String(data.topic || 'نقاش عام'),
            hostId: String(data.hostId || ''),
            hostName: String(data.hostName || 'مضيف'),
            speakerIds: Array.isArray(data.speakerIds) ? data.speakerIds : [],
            listenerIds: Array.isArray(data.listenerIds) ? data.listenerIds : [],
            raisedHandIds: Array.isArray(data.raisedHandIds) ? data.raisedHandIds : [],
            listenersCount: Number(data.listenersCount || 0),
            isLive: data.isLive !== false,
            createdAtMs: toMs(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function joinVoiceSpace(space: VoiceSpaceDoc, uid: string): Promise<void> {
  if (space.listenerIds.includes(uid)) return;
  await updateDoc(doc(db, 'voice_spaces', space.id), {
    listenerIds: arrayUnion(uid),
    listenersCount: increment(1),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleRaiseHandSpace(space: VoiceSpaceDoc, uid: string): Promise<void> {
  const raised = space.raisedHandIds.includes(uid);
  await updateDoc(doc(db, 'voice_spaces', space.id), {
    raisedHandIds: raised ? arrayRemove(uid) : arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function promoteSpeakerSpace(space: VoiceSpaceDoc, targetUid: string, promote: boolean): Promise<void> {
  await updateDoc(doc(db, 'voice_spaces', space.id), {
    speakerIds: promote ? arrayUnion(targetUid) : arrayRemove(targetUid),
    raisedHandIds: arrayRemove(targetUid),
    updatedAt: serverTimestamp(),
  });
}

export async function sendSpaceMessage(spaceId: string, authorId: string, authorName: string, text: string): Promise<void> {
  const msgId = `sm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'voice_spaces', spaceId, 'messages', msgId), {
    authorId,
    authorName: authorName.slice(0, 80),
    text: text.trim().slice(0, 1000),
    createdAt: serverTimestamp(),
  });
}

export function subscribeSpaceMessages(
  spaceId: string,
  onData: (items: SpaceChatMessage[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'voice_spaces', spaceId, 'messages'), orderBy('createdAt', 'asc'), limit(80)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          authorId: String(d.data().authorId || ''),
          authorName: String(d.data().authorName || 'عضو'),
          text: String(d.data().text || ''),
          createdAtMs: toMs(d.data().createdAt),
        }))
      );
    },
    () => {}
  );
}

export async function closeVoiceSpace(spaceId: string): Promise<void> {
  await deleteDoc(doc(db, 'voice_spaces', spaceId));
}

// =========================================================================
// 6. SMART SAVED COLLECTIONS (FOLDERS)
// =========================================================================
export interface SavedCollectionFolder {
  id: string;
  name: string;
  emoji: string;
  color: string;
  itemIds: string[];
  isShared?: boolean;
  ownerId: string;
  ownerName?: string;
}

export function subscribeCollectionFolders(
  uid: string,
  onData: (items: SavedCollectionFolder[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'users', uid, 'collections'), limit(40)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          name: String(d.data().name || 'مجلد'),
          emoji: String(d.data().emoji || '📁'),
          color: String(d.data().color || 'cyan'),
          itemIds: Array.isArray(d.data().itemIds) ? d.data().itemIds : [],
          isShared: Boolean(d.data().isShared),
          ownerId: uid,
          ownerName: typeof d.data().ownerName === 'string' ? d.data().ownerName : undefined,
        }))
      );
    },
    () => {}
  );
}

export async function saveCollectionFolder(uid: string, folder: SavedCollectionFolder): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'collections', folder.id), {
    name: folder.name.trim().slice(0, 60),
    emoji: folder.emoji.slice(0, 8),
    color: folder.color,
    itemIds: folder.itemIds.slice(0, 200),
    isShared: Boolean(folder.isShared),
    updatedAt: serverTimestamp(),
  });
  if (folder.isShared) {
    await setDoc(doc(db, 'shared_collections', folder.id), {
      ownerId: uid,
      ownerName: folder.ownerName || 'عضو عاصم',
      name: folder.name.trim().slice(0, 60),
      emoji: folder.emoji.slice(0, 8),
      itemIds: folder.itemIds.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function deleteCollectionFolder(uid: string, folderId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'collections', folderId));
}

// =========================================================================
// 7. SCHEDULED POSTS & DRAFTS
// =========================================================================
export interface ScheduledPostItem {
  id: string;
  content: string;
  category: string;
  privacy: 'public' | 'friends' | 'only_me';
  status: 'draft' | 'scheduled';
  scheduledForMs: number;
  pollOptions?: string[];
}

export function subscribeScheduledPosts(
  uid: string,
  onData: (items: ScheduledPostItem[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'users', uid, 'scheduled_posts'), limit(60)),
    (snap) => {
      const items: ScheduledPostItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            content: String(data.content || ''),
            category: String(data.category || 'عام'),
            privacy:
              data.privacy === 'friends' || data.privacy === 'only_me'
                ? data.privacy
                : ('public' as const),
            status: data.status === 'scheduled' ? ('scheduled' as const) : ('draft' as const),
            scheduledForMs: Number(data.scheduledForMs || Date.now()),
            pollOptions: Array.isArray(data.pollOptions) ? data.pollOptions : undefined,
          };
        })
        .sort((a, b) => a.scheduledForMs - b.scheduledForMs);
      onData(items);
    },
    () => {}
  );
}

export async function saveScheduledPost(uid: string, item: ScheduledPostItem): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'scheduled_posts', item.id), {
    ...item,
    content: item.content.slice(0, 1950),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteScheduledPost(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'scheduled_posts', id));
}

// =========================================================================
// 8. REPORTS & MODERATION + POST PINNING
// =========================================================================
export interface ContentReportDoc {
  id: string;
  postId: string;
  postPreview: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAtMs: number;
}

export async function submitContentReport(params: {
  postId: string;
  postPreview: string;
  reporterId: string;
  reporterName: string;
  reason: string;
}): Promise<void> {
  const id = `rp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'reports', id), {
    postId: params.postId,
    postPreview: params.postPreview.slice(0, 160),
    reporterId: params.reporterId,
    reporterName: params.reporterName.slice(0, 80),
    reason: params.reason.trim().slice(0, 480),
    status: 'open',
    createdAt: serverTimestamp(),
  });
}

export function subscribeContentReports(onData: (items: ContentReportDoc[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(60)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          postId: String(d.data().postId || ''),
          postPreview: String(d.data().postPreview || ''),
          reporterId: String(d.data().reporterId || ''),
          reporterName: String(d.data().reporterName || 'عضو'),
          reason: String(d.data().reason || ''),
          status:
            d.data().status === 'resolved' || d.data().status === 'dismissed'
              ? d.data().status
              : 'open',
          resolutionNote:
            typeof d.data().resolutionNote === 'string' ? d.data().resolutionNote : undefined,
          createdAtMs: toMs(d.data().createdAt),
        }))
      );
    },
    () => {}
  );
}

export async function updateReportStatus(
  reportId: string,
  status: 'resolved' | 'dismissed',
  resolvedBy: string,
  resolutionNote: string
): Promise<void> {
  await updateDoc(doc(db, 'reports', reportId), {
    status,
    resolvedBy,
    resolutionNote: resolutionNote.slice(0, 200),
    updatedAt: serverTimestamp(),
  });
}

export async function togglePinPostCloud(postId: string, isPinned: boolean): Promise<void> {
  await updateDoc(doc(db, 'posts', postId), {
    isPinned,
    updatedAt: serverTimestamp(),
  });
}

// =========================================================================
// 9. COLLABORATIVE NOVELS EDITOR
// =========================================================================
export interface CollabChapter {
  id: string;
  title: string;
  content: string;
  lastEditedBy: string;
  scheduledRelease?: string;
  notes: Array<{ id: string; author: string; text: string; atMs: number }>;
}

export interface CollabNovelDoc {
  id: string;
  title: string;
  summary: string;
  ownerId: string;
  ownerName: string;
  collaboratorNames: string[];
  chapters: CollabChapter[];
  updatedAtMs: number;
}

export async function createCollabNovel(params: {
  ownerId: string;
  ownerName: string;
  title: string;
  summary: string;
}): Promise<string> {
  const id = `cn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'collab_novels', id), {
    title: params.title.trim().slice(0, 140),
    summary: params.summary.trim().slice(0, 400),
    ownerId: params.ownerId,
    ownerName: params.ownerName.slice(0, 80),
    collaboratorNames: [params.ownerName],
    chapters: [
      {
        id: `ch_${Date.now()}`,
        title: 'الفصل الأول: البداية',
        content: 'اكتب هنا الفقرة الافتتاحية وسيراها جميع المشاركين في التحرير فوراً...',
        lastEditedBy: params.ownerName,
        notes: [],
      },
    ],
    updatedAt: serverTimestamp(),
  });
  return id;
}

export function subscribeCollabNovels(onData: (items: CollabNovelDoc[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'collab_novels'), orderBy('updatedAt', 'desc'), limit(40)),
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || 'رواية تعاونية'),
            summary: String(data.summary || ''),
            ownerId: String(data.ownerId || ''),
            ownerName: String(data.ownerName || 'كاتب'),
            collaboratorNames: Array.isArray(data.collaboratorNames)
              ? data.collaboratorNames
              : [],
            chapters: Array.isArray(data.chapters) ? data.chapters : [],
            updatedAtMs: toMs(data.updatedAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function updateCollabNovel(
  novelId: string,
  patch: Partial<Pick<CollabNovelDoc, 'chapters' | 'collaboratorNames' | 'summary'>>
): Promise<void> {
  await updateDoc(doc(db, 'collab_novels', novelId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

// =========================================================================
// 10. SHARED XP & ACHIEVEMENTS LEADERBOARD
// =========================================================================
export interface LeaderboardEntry {
  uid: string;
  userName: string;
  photoUrl?: string;
  xp: number;
  level: number;
  badgesCount: number;
  streakDays: number;
  updatedAtMs: number;
}

export async function syncUserXpToLeaderboard(entry: Omit<LeaderboardEntry, 'updatedAtMs'>): Promise<void> {
  if (!entry.uid) return;
  try {
    const payload: Record<string, unknown> = {
      uid: entry.uid,
      userName: entry.userName.slice(0, 80),
      xp: Math.max(0, Math.floor(entry.xp)),
      level: Math.max(1, Math.floor(entry.level)),
      badgesCount: Math.max(0, Math.floor(entry.badgesCount)),
      streakDays: Math.max(1, Math.floor(entry.streakDays)),
      updatedAt: serverTimestamp(),
    };
    if (entry.photoUrl && entry.photoUrl.length <= 2400) {
      payload.photoUrl = entry.photoUrl;
    }
    await setDoc(doc(db, 'leaderboards', entry.uid), payload, { merge: true });
  } catch {
    // Non-fatal
  }
}

export function subscribeLeaderboard(onData: (items: LeaderboardEntry[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'leaderboards'), orderBy('xp', 'desc'), limit(50)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          uid: String(d.data().uid || d.id),
          userName: String(d.data().userName || 'عضو عاصم'),
          photoUrl: typeof d.data().photoUrl === 'string' ? d.data().photoUrl : undefined,
          xp: Number(d.data().xp || 0),
          level: Number(d.data().level || 1),
          badgesCount: Number(d.data().badgesCount || 0),
          streakDays: Number(d.data().streakDays || 1),
          updatedAtMs: toMs(d.data().updatedAt),
        }))
      );
    },
    () => {}
  );
}
