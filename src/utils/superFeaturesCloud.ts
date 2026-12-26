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
export interface CloudStoryDoc {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  kind: 'text' | 'image';
  text: string;
  themeGradient: string;
  mediaUrl?: string;
  createdAtMs: number;
  expiresAtMs: number;
  viewerIds: string[];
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
];

export async function publishCloudStory(params: {
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  kind: 'text' | 'image';
  text: string;
  themeGradient: string;
  mediaUrl?: string;
}): Promise<string> {
  const id = `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = Date.now();
  const payload: Record<string, unknown> = {
    authorId: params.authorId,
    authorName: params.authorName.trim().slice(0, 80) || 'عضو عاصم',
    kind: params.kind,
    text: params.text.trim().slice(0, 420),
    themeGradient: params.themeGradient,
    createdAtMs: now,
    expiresAtMs: now + 24 * 60 * 60 * 1000,
    viewerIds: [params.authorId],
    viewsCount: 1,
    reactions: [],
    replies: [],
    createdAt: serverTimestamp(),
  };
  if (params.authorPhoto && params.authorPhoto.length <= 2400) {
    payload.authorPhoto = params.authorPhoto;
  }
  if (params.mediaUrl && params.mediaUrl.length <= 450000) {
    payload.mediaUrl = params.mediaUrl;
  }
  await setDoc(doc(db, 'stories', id), payload);
  return id;
}

export function subscribeCloudStories(onData: (items: CloudStoryDoc[]) => void): () => void {
  const q = query(collection(db, 'stories'), orderBy('createdAtMs', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const items: CloudStoryDoc[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'عضو'),
            authorPhoto: typeof data.authorPhoto === 'string' ? data.authorPhoto : undefined,
            kind: data.kind === 'image' ? ('image' as const) : ('text' as const),
            text: String(data.text || ''),
            themeGradient: String(data.themeGradient || STORY_GRADIENTS[0].css),
            mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
            createdAtMs: Number(data.createdAtMs || toMs(data.createdAt)),
            expiresAtMs: Number(data.expiresAtMs || now + 86400000),
            viewerIds: Array.isArray(data.viewerIds) ? data.viewerIds : [],
            viewsCount: Number(data.viewsCount || 0),
            reactions: Array.isArray(data.reactions) ? data.reactions : [],
            replies: Array.isArray(data.replies) ? data.replies : [],
          };
        })
        .filter((s) => s.expiresAtMs > now);
      onData(items);
    },
    () => {}
  );
}

export async function markStoryViewed(story: CloudStoryDoc, viewerUid: string): Promise<void> {
  if (!viewerUid || story.viewerIds.includes(viewerUid)) return;
  try {
    await updateDoc(doc(db, 'stories', story.id), {
      viewerIds: arrayUnion(viewerUid),
      viewsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function reactToCloudStory(
  story: CloudStoryDoc,
  user: { uid: string; name: string },
  emoji: string
): Promise<void> {
  const nextReactions = [
    ...story.reactions.filter((r) => !(r.uid === user.uid && r.emoji === emoji)),
    { uid: user.uid, name: user.name, emoji },
  ].slice(-40);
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
  ].slice(-50);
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

export function subscribeFriendships(onData: (items: FriendshipDoc[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'friendships'), limit(400)),
    (snap) => {
      onData(
        snap.docs.map((d) => {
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
        })
      );
    },
    () => {}
  );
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
