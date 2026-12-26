import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { AppNotification, PostComment, PostReactionType } from '../types';

export interface ReactionMeta {
  type: PostReactionType;
  emoji: string;
  label: string;
  colorClass: string;
  bgClass: string;
}

export const POST_REACTIONS: ReactionMeta[] = [
  {
    type: 'like',
    emoji: '❤️',
    label: 'إعجاب',
    colorClass: 'text-rose-400',
    bgClass: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
  },
  {
    type: 'love',
    emoji: '🥰',
    label: 'أحببته',
    colorClass: 'text-pink-400',
    bgClass: 'bg-pink-500/20 border-pink-400/50 text-pink-200',
  },
  {
    type: 'inspire',
    emoji: '✨',
    label: 'ملهم',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-500/20 border-amber-400/50 text-amber-100',
  },
  {
    type: 'wow',
    emoji: '😮',
    label: 'أذهلني',
    colorClass: 'text-cyan-300',
    bgClass: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100',
  },
  {
    type: 'haha',
    emoji: '😂',
    label: 'أضحكني',
    colorClass: 'text-yellow-300',
    bgClass: 'bg-yellow-500/20 border-yellow-400/50 text-yellow-100',
  },
  {
    type: 'support',
    emoji: '👏',
    label: 'داعم',
    colorClass: 'text-emerald-300',
    bgClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100',
  },
];

export const REACTION_BY_TYPE: Record<PostReactionType, ReactionMeta> = POST_REACTIONS.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<PostReactionType, ReactionMeta>
);

export const QUICK_COMMENT_CHIPS: string[] = [
  'ما شاء الله!',
  'أبدعت 👏',
  'أحسنت النشر ✨',
  'أتفق تماماً',
  'مشاركة رائعة ❤️',
  'شكراً لك',
];

export const QUICK_COMMENT_EMOJIS: string[] = ['❤️', '👏', '🔥', '✨', '🥰', '😂', '😮', '🤲'];

export interface PostReactorItem {
  uid: string;
  userName: string;
  userPhoto?: string;
  reaction: PostReactionType;
  likedAtMs: number;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return Date.now();
}

export function formatArabicTimeLabel(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'الآن';
  if (diffSec < 3600) return `منذ ${Math.max(1, Math.floor(diffSec / 60))} د`;
  if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} س`;
  const dt = new Date(ms);
  return `${dt.toLocaleDateString('en-GB')} · ${dt.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function parseReactionType(val: unknown): PostReactionType {
  if (
    val === 'like' ||
    val === 'love' ||
    val === 'wow' ||
    val === 'haha' ||
    val === 'support' ||
    val === 'inspire'
  ) {
    return val;
  }
  return 'like';
}

export async function sendCloudNotification(params: {
  recipientId: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  type: NonNullable<AppNotification['type']>;
  title: string;
  detail: string;
  postId?: string;
}): Promise<void> {
  const { recipientId, senderId, senderName, senderPhoto, type, title, detail, postId } = params;
  if (!recipientId || !senderId || recipientId === senderId) return;

  const notifId = `n_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload: Record<string, unknown> = {
    senderId,
    senderName: senderName.trim().slice(0, 80) || 'عضو عاصم',
    type,
    title: title.trim().slice(0, 140) || 'إشعار جديد',
    detail: detail.trim().slice(0, 440) || 'تفاعل جديد في المنصة',
    read: false,
    createdAt: serverTimestamp(),
  };
  if (senderPhoto && senderPhoto.length <= 2400) {
    payload.senderPhoto = senderPhoto;
  }
  if (postId) {
    payload.postId = postId.slice(0, 120);
  }

  try {
    await setDoc(doc(db, 'users', recipientId, 'notifications', notifId), payload);
  } catch {
    // Non-fatal: notification failure must never break the main like/comment action
  }
}

export function subscribeToUserNotifications(
  uid: string,
  onData: (items: AppNotification[], newlyAddedUnread: AppNotification[]) => void,
  onError?: () => void
): () => void {
  let firstSnap = true;
  const seenIds = new Set<string>();
  const qNotifs = query(
    collection(db, 'users', uid, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );

  return onSnapshot(
    qNotifs,
    (snap) => {
      const items: AppNotification[] = [];
      const newlyAddedUnread: AppNotification[] = [];

      snap.docs.forEach((d) => {
        const data = d.data();
        const ms = toMs(data.createdAt);
        const item: AppNotification = {
          id: d.id,
          title: String(data.title || 'إشعار'),
          detail: String(data.detail || ''),
          time: formatArabicTimeLabel(ms),
          read: Boolean(data.read),
          type:
            typeof data.type === 'string'
              ? (data.type as AppNotification['type'])
              : 'system',
          postId: typeof data.postId === 'string' ? data.postId : undefined,
          senderId: typeof data.senderId === 'string' ? data.senderId : undefined,
          senderName: typeof data.senderName === 'string' ? data.senderName : undefined,
          senderPhoto: typeof data.senderPhoto === 'string' ? data.senderPhoto : undefined,
          createdAtMs: ms,
        };
        items.push(item);
        if (!firstSnap && !seenIds.has(d.id) && !item.read) {
          newlyAddedUnread.push(item);
        }
        seenIds.add(d.id);
      });

      firstSnap = false;
      onData(items, newlyAddedUnread);
    },
    () => {
      onError?.();
    }
  );
}

export async function markCloudNotificationRead(
  uid: string,
  notifId: string,
  read: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), { read });
  } catch {
    // Offline fallback stays in local state
  }
}

export async function markAllCloudNotificationsRead(
  uid: string,
  unreadIds: string[]
): Promise<void> {
  if (unreadIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    unreadIds.slice(0, 45).forEach((id) => {
      batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch {
    // Ignore offline error
  }
}

export async function deleteCloudNotification(uid: string, notifId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notifId));
  } catch {
    // Ignore offline error
  }
}

export function subscribeToPostComments(
  postId: string,
  onData: (comments: PostComment[]) => void,
  onError?: () => void
): () => void {
  const qComments = query(
    collection(db, 'posts', postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(120)
  );

  return onSnapshot(
    qComments,
    (snap) => {
      const list: PostComment[] = snap.docs.map((cDoc) => {
        const d = cDoc.data();
        const ms = toMs(d.createdAt);
        const likedByIds = Array.isArray(d.likedByIds)
          ? d.likedByIds.filter((id): id is string => typeof id === 'string')
          : [];
        return {
          id: cDoc.id,
          authorId: typeof d.authorId === 'string' ? d.authorId : undefined,
          author: String(d.authorName || 'عضو'),
          authorPhoto: typeof d.authorPhoto === 'string' ? d.authorPhoto : undefined,
          verified: Boolean(d.verified ?? true),
          timeLabel: formatArabicTimeLabel(ms),
          text: String(d.text || ''),
          replyToId: typeof d.replyToId === 'string' ? d.replyToId : undefined,
          replyToAuthor: typeof d.replyToAuthor === 'string' ? d.replyToAuthor : undefined,
          replyToSnippet: typeof d.replyToSnippet === 'string' ? d.replyToSnippet : undefined,
          likesCount:
            typeof d.likesCount === 'number' && d.likesCount >= 0
              ? d.likesCount
              : likedByIds.length,
          likedByIds,
          pinned: Boolean(d.pinned),
          editedAt: typeof d.editedAt === 'number' ? d.editedAt : undefined,
          createdAtMs: ms,
        };
      });
      onData(list);
    },
    () => {
      onError?.();
    }
  );
}

export async function addCloudComment(params: {
  postId: string;
  commentId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  postAuthorId?: string;
  postContentPreview?: string;
  replyTo?: {
    id: string;
    author: string;
    authorId?: string;
    snippet: string;
  } | null;
}): Promise<void> {
  const {
    postId,
    commentId,
    authorId,
    authorName,
    authorPhoto,
    text,
    postAuthorId,
    postContentPreview,
    replyTo,
  } = params;

  const cleanText = text.trim().slice(0, 1000);
  const cleanName = authorName.trim().slice(0, 80) || 'عضو عاصم';
  const batch = writeBatch(db);

  const commentRef = doc(db, 'posts', postId, 'comments', commentId);
  const commentPayload: Record<string, unknown> = {
    authorId,
    authorName: cleanName,
    verified: true,
    text: cleanText,
    likesCount: 0,
    likedByIds: [],
    pinned: false,
    createdAt: serverTimestamp(),
  };
  if (authorPhoto && authorPhoto.length <= 2400) {
    commentPayload.authorPhoto = authorPhoto;
  }
  if (replyTo) {
    commentPayload.replyToId = replyTo.id.slice(0, 120);
    commentPayload.replyToAuthor = replyTo.author.slice(0, 80);
    commentPayload.replyToSnippet = replyTo.snippet.slice(0, 120);
  }
  batch.set(commentRef, commentPayload);

  const postRef = doc(db, 'posts', postId);
  batch.update(postRef, {
    commentsCount: increment(1),
    lastCommentAuthor: cleanName,
    lastCommentText: cleanText.slice(0, 220),
    lastCommentAt: Date.now(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  const snippet = cleanText.length > 100 ? `${cleanText.slice(0, 97)}...` : cleanText;
  const postHint = postContentPreview
    ? ` «${postContentPreview.trim().slice(0, 48)}${postContentPreview.length > 48 ? '...' : ''}»`
    : '';

  if (replyTo?.authorId && replyTo.authorId !== authorId) {
    void sendCloudNotification({
      recipientId: replyTo.authorId,
      senderId: authorId,
      senderName: cleanName,
      senderPhoto: authorPhoto,
      type: 'reply',
      title: `رد ${cleanName} على تعليقك`,
      detail: snippet,
      postId,
    });
  }

  if (postAuthorId && postAuthorId !== authorId && postAuthorId !== replyTo?.authorId) {
    void sendCloudNotification({
      recipientId: postAuthorId,
      senderId: authorId,
      senderName: cleanName,
      senderPhoto: authorPhoto,
      type: 'comment',
      title: `علّق ${cleanName} على منشورك${postHint}`,
      detail: snippet,
      postId,
    });
  }
}

export async function editCloudComment(
  postId: string,
  commentId: string,
  newText: string
): Promise<void> {
  const clean = newText.trim().slice(0, 1000);
  if (!clean) return;
  await updateDoc(doc(db, 'posts', postId, 'comments', commentId), {
    text: clean,
    editedAt: Date.now(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCloudComment(
  postId: string,
  commentId: string,
  nextCountFallback?: number
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', postId, 'comments', commentId));
  batch.update(doc(db, 'posts', postId), {
    commentsCount:
      typeof nextCountFallback === 'number'
        ? Math.max(0, nextCountFallback)
        : increment(-1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function toggleCommentLikeCloud(params: {
  postId: string;
  commentId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  currentlyLiked: boolean;
  commentAuthorId?: string;
  commentSnippet?: string;
}): Promise<void> {
  const {
    postId,
    commentId,
    userId,
    userName,
    userPhoto,
    currentlyLiked,
    commentAuthorId,
    commentSnippet,
  } = params;
  const ref = doc(db, 'posts', postId, 'comments', commentId);
  await updateDoc(ref, {
    likedByIds: currentlyLiked ? arrayRemove(userId) : arrayUnion(userId),
    likesCount: increment(currentlyLiked ? -1 : 1),
    updatedAt: serverTimestamp(),
  });

  if (!currentlyLiked && commentAuthorId && commentAuthorId !== userId) {
    void sendCloudNotification({
      recipientId: commentAuthorId,
      senderId: userId,
      senderName: userName,
      senderPhoto: userPhoto,
      type: 'comment_like',
      title: `أعجب ${userName} بتعليقك`,
      detail: commentSnippet ? `«${commentSnippet.slice(0, 90)}»` : 'تفاعل جديد على تعليقك',
      postId,
    });
  }
}

export async function togglePinCommentCloud(
  postId: string,
  commentId: string,
  pinned: boolean
): Promise<void> {
  await updateDoc(doc(db, 'posts', postId, 'comments', commentId), {
    pinned,
    updatedAt: serverTimestamp(),
  });
}

export async function togglePostReactionCloud(params: {
  postId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  prevReaction: PostReactionType | null;
  nextReaction: PostReactionType | null;
  postAuthorId?: string;
  postContentPreview?: string;
  currentSummary?: Partial<Record<PostReactionType, number>>;
}): Promise<void> {
  const {
    postId,
    userId,
    userName,
    userPhoto,
    prevReaction,
    nextReaction,
    postAuthorId,
    postContentPreview,
    currentSummary,
  } = params;

  const cleanName = userName.trim().slice(0, 80) || 'عضو عاصم';
  const batch = writeBatch(db);
  const likeRef = doc(db, 'posts', postId, 'likes', userId);
  const postRef = doc(db, 'posts', postId);

  const summary: Record<string, number> = {};
  POST_REACTIONS.forEach((r) => {
    const val = Number(currentSummary?.[r.type] ?? 0);
    if (val > 0) summary[r.type] = val;
  });

  if (prevReaction) {
    const nextVal = Math.max(0, (summary[prevReaction] ?? 0) - 1);
    if (nextVal > 0) summary[prevReaction] = nextVal;
    else delete summary[prevReaction];
  }

  let likesDelta = 0;
  if (nextReaction) {
    summary[nextReaction] = (summary[nextReaction] ?? 0) + 1;
    if (!prevReaction) likesDelta = 1;
    const likePayload: Record<string, unknown> = {
      uid: userId,
      userName: cleanName,
      reaction: nextReaction,
      likedAt: serverTimestamp(),
    };
    if (userPhoto && userPhoto.length <= 2400) {
      likePayload.userPhoto = userPhoto;
    }
    batch.set(likeRef, likePayload);
  } else {
    if (prevReaction) likesDelta = -1;
    batch.delete(likeRef);
  }

  const postPatch: Record<string, unknown> = {
    reactionsSummary: summary,
    updatedAt: serverTimestamp(),
  };
  if (likesDelta !== 0) {
    postPatch.likesCount = increment(likesDelta);
  }
  if (nextReaction) {
    postPatch.lastReactionBy = cleanName;
    postPatch.lastReactionEmoji = REACTION_BY_TYPE[nextReaction].emoji;
  }
  batch.update(postRef, postPatch);

  await batch.commit();

  if (nextReaction && postAuthorId && postAuthorId !== userId) {
    const meta = REACTION_BY_TYPE[nextReaction];
    const hint = postContentPreview
      ? `«${postContentPreview.trim().slice(0, 75)}${postContentPreview.length > 75 ? '...' : ''}»`
      : 'منشورك في المجتمع';
    void sendCloudNotification({
      recipientId: postAuthorId,
      senderId: userId,
      senderName: cleanName,
      senderPhoto: userPhoto,
      type: nextReaction === 'like' ? 'like' : 'reaction',
      title: `${meta.emoji} تفاعل ${cleanName} (${meta.label}) مع منشورك`,
      detail: hint,
      postId,
    });
  }
}

export async function fetchPostReactors(postId: string): Promise<PostReactorItem[]> {
  const snap = await getDocs(query(collection(db, 'posts', postId, 'likes'), limit(120)));
  const items: PostReactorItem[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      uid: String(data.uid || d.id),
      userName: String(data.userName || 'عضو في عاصم'),
      userPhoto: typeof data.userPhoto === 'string' ? data.userPhoto : undefined,
      reaction: parseReactionType(data.reaction),
      likedAtMs: toMs(data.likedAt),
    };
  });
  return items.sort((a, b) => b.likedAtMs - a.likedAtMs);
}
