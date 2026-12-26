import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { DirectChatThread, RegisteredUser } from '../types';

export type FriendReqStatus =
  | 'none'
  | 'sent'
  | 'received'
  | 'friends'
  | 'rejected';
export type MessageReqStatus =
  | 'none'
  | 'sent'
  | 'received'
  | 'accepted'
  | 'rejected';

export interface SocialRequestRecord {
  peerUid: string;
  friendStatus: FriendReqStatus;
  friendSenderId?: string;
  messageReqStatus: MessageReqStatus;
  messageSenderId?: string;
  updatedAtMs: number;
}

export type EffectiveChatGateStatus =
  | 'none'
  | 'sent_pending'
  | 'received_pending'
  | 'accepted'
  | 'rejected';

export interface PeerChatGateResult {
  canSend: boolean;
  status: EffectiveChatGateStatus;
  senderId?: string;
}

const REQUESTS_STORAGE_KEY = 'assem_social_requests_v1';
const ALL_KNOWN_USERS_KEY = 'assem_all_known_users_forever_v1';
const ACTIVE_WINDOW_MS = 180_000; // 3 minutes window counts as active/online

export function buildPairChatId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

/** Strict real-time presence check: active within 3 min & marked online. */
export function isUserTrulyActive(
  user: Pick<RegisteredUser, 'isOnline' | 'lastSeenMs'>,
  nowMs: number = Date.now()
): boolean {
  if (!user.isOnline) return false;
  if (!user.lastSeenMs) return true;
  return nowMs - user.lastSeenMs <= ACTIVE_WINDOW_MS;
}

export function getPresenceBadge(
  user: Pick<RegisteredUser, 'isOnline' | 'lastSeenMs' | 'onlineStatus'>,
  nowMs: number = Date.now()
): { active: boolean; label: string; dotClass: string; textClass: string } {
  const active = isUserTrulyActive(user, nowMs);
  if (active) {
    return {
      active: true,
      label: user.onlineStatus?.trim() || 'متصل الآن',
      dotClass: 'bg-emerald-400 shadow-[0_0_9px_rgba(52,211,153,0.9)]',
      textClass: 'text-emerald-300 font-bold',
    };
  }
  return {
    active: false,
    label: 'غير نشط',
    dotClass: 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]',
    textClass: 'text-rose-300 font-semibold',
  };
}

/* ---------------- Permanent Forever Known Users Store ---------------- */

export function loadAllKnownUsersForever(): RegisteredUser[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ALL_KNOWN_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (u): u is RegisteredUser =>
        Boolean(u && typeof u === 'object' && typeof u.uid === 'string' && u.uid)
    );
  } catch {
    return [];
  }
}

export function saveAllKnownUsersForever(users: RegisteredUser[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const sanitized = users.slice(0, 600).map((u) => ({
      ...u,
      discoverable: true,
      // Keep profile photos compact so localStorage never hits quota
      photoDataUrl:
        u.photoDataUrl && u.photoDataUrl.length <= 120000
          ? u.photoDataUrl
          : undefined,
    }));
    localStorage.setItem(ALL_KNOWN_USERS_KEY, JSON.stringify(sanitized));
  } catch {
    // Quota safe — fall back without photos if needed
    try {
      const lite = users.slice(0, 600).map((u) => ({
        ...u,
        discoverable: true,
        photoDataUrl: undefined,
      }));
      localStorage.setItem(ALL_KNOWN_USERS_KEY, JSON.stringify(lite));
    } catch {
      // Ignore completely full storage
    }
  }
}

/**
 * Merges incoming Firestore/live users into the permanent local registry.
 * NEVER removes anyone who was ever seen or signed into the platform.
 */
export function mergeAndPersistKnownUsers(
  existing: RegisteredUser[],
  incoming: RegisteredUser[]
): RegisteredUser[] {
  const cached = loadAllKnownUsersForever();
  const byId = new Map<string, RegisteredUser>();

  for (const u of [...cached, ...existing]) {
    if (!u?.uid) continue;
    byId.set(u.uid, { ...u, discoverable: true });
  }

  for (const fresh of incoming) {
    if (!fresh?.uid) continue;
    const prev = byId.get(fresh.uid);
    if (!prev) {
      byId.set(fresh.uid, { ...fresh, discoverable: true });
      continue;
    }
    const freshTime = fresh.lastSeenMs ?? 0;
    const prevTime = prev.lastSeenMs ?? 0;
    byId.set(fresh.uid, {
      ...prev,
      ...fresh,
      displayName: fresh.displayName || prev.displayName,
      bio: fresh.bio || prev.bio,
      role: fresh.role || prev.role,
      favoriteGenre: fresh.favoriteGenre || prev.favoriteGenre,
      photoDataUrl: fresh.photoDataUrl || prev.photoDataUrl,
      onlineStatus: fresh.onlineStatus || prev.onlineStatus,
      isOnline:
        freshTime >= prevTime || fresh.isOnline ? fresh.isOnline : prev.isOnline,
      lastSeenMs: Math.max(freshTime, prevTime) || undefined,
      discoverable: true,
    });
  }

  const merged = Array.from(byId.values());
  saveAllKnownUsersForever(merged);
  return merged;
}

/** Merge directory users with permanent cache and thread peers so NO user ever vanishes! */
export function mergeAllKnownUsers(
  registeredUsers: RegisteredUser[],
  chatThreads: DirectChatThread[],
  myUid: string
): RegisteredUser[] {
  const permanent = loadAllKnownUsersForever();
  const byId = new Map<string, RegisteredUser>();

  for (const u of [...permanent, ...registeredUsers]) {
    if (!u?.uid || u.uid === myUid) continue;
    const prev = byId.get(u.uid);
    if (!prev) {
      byId.set(u.uid, { ...u, discoverable: true });
    } else {
      const uTime = u.lastSeenMs ?? 0;
      const pTime = prev.lastSeenMs ?? 0;
      byId.set(u.uid, {
        ...prev,
        ...u,
        displayName: u.displayName || prev.displayName,
        photoDataUrl: u.photoDataUrl || prev.photoDataUrl,
        isOnline: uTime >= pTime ? u.isOnline : prev.isOnline,
        lastSeenMs: Math.max(uTime, pTime) || undefined,
        discoverable: true,
      });
    }
  }

  // Ensure any peer from chat history stays visible forever even if offline or removed from initial query slice
  for (const t of chatThreads) {
    const isA = t.userA === myUid;
    const peerUid = isA ? t.userB : t.userA;
    if (!peerUid || peerUid === myUid || byId.has(peerUid)) continue;
    byId.set(peerUid, {
      uid: peerUid,
      displayName: (isA ? t.userBName : t.userAName) || 'عضو مسجل',
      bio: 'عضو مسجل في منصة عاصم',
      role: 'عضو مسجل',
      favoriteGenre: 'الأدب والخيال',
      photoDataUrl: isA ? t.userBPhoto : t.userAPhoto,
      showCrown: true,
      onlineStatus: 'غير نشط',
      isOnline: false,
      discoverable: true,
      allowIncomingCalls: 'all',
      readReceiptsEnabled: true,
      lastSeenMs: t.updatedAtMs || undefined,
    });
  }

  return Array.from(byId.values());
}

/* ---------------- Persistent Friend & Message Requests ---------------- */

export function loadSocialRequestsMap(): Record<string, SocialRequestRecord> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(REQUESTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSocialRequestsMap(
  map: Record<string, SocialRequestRecord>
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Quota safe
  }
}

export function getRequestRecordForPeer(
  map: Record<string, SocialRequestRecord>,
  peerUid: string
): SocialRequestRecord {
  return (
    map[peerUid] ?? {
      peerUid,
      friendStatus: 'none',
      messageReqStatus: 'none',
      updatedAtMs: 0,
    }
  );
}

/**
 * Syncs real-time friend & message request metadata from Firestore `chats/{chatId}` threads
 * into the persistent local map so both sender and recipient stay 100% consistent across devices.
 */
export function syncRequestsFromChatThreads(
  myUid: string,
  threads: DirectChatThread[]
): Record<string, SocialRequestRecord> {
  const map = loadSocialRequestsMap();
  if (!myUid) return map;

  let changed = false;

  for (const t of threads) {
    if (t.userA !== myUid && t.userB !== myUid) continue;
    const peerUid = t.userA === myUid ? t.userB : t.userA;
    if (!peerUid || peerUid === myUid) continue;

    const prev = getRequestRecordForPeer(map, peerUid);
    const next: SocialRequestRecord = { ...prev };
    let recChanged = false;

    if (t.friendRequestStatus) {
      let mappedFriend: FriendReqStatus = prev.friendStatus;
      if (t.friendRequestStatus === 'accepted') {
        mappedFriend = 'friends';
      } else if (t.friendRequestStatus === 'pending') {
        mappedFriend =
          t.friendRequestSenderId === myUid ? 'sent' : 'received';
      } else if (t.friendRequestStatus === 'rejected') {
        mappedFriend = 'rejected';
      } else if (t.friendRequestStatus === 'none') {
        if ((t.updatedAtMs || 0) >= prev.updatedAtMs) {
          mappedFriend = 'none';
        }
      }
      if (
        mappedFriend !== prev.friendStatus ||
        (t.friendRequestSenderId || '') !== (prev.friendSenderId || '')
      ) {
        next.friendStatus = mappedFriend;
        next.friendSenderId = t.friendRequestSenderId || '';
        recChanged = true;
      }
    }

    if (t.messageRequestStatus) {
      let mappedMsg: MessageReqStatus = prev.messageReqStatus;
      if (t.messageRequestStatus === 'accepted') {
        mappedMsg = 'accepted';
      } else if (t.messageRequestStatus === 'pending') {
        mappedMsg = t.messageRequestSenderId === myUid ? 'sent' : 'received';
      } else if (t.messageRequestStatus === 'rejected') {
        mappedMsg = 'rejected';
      } else if (t.messageRequestStatus === 'none') {
        if ((t.updatedAtMs || 0) >= prev.updatedAtMs) {
          mappedMsg = 'none';
        }
      }
      if (
        mappedMsg !== prev.messageReqStatus ||
        (t.messageRequestSenderId || '') !== (prev.messageSenderId || '')
      ) {
        next.messageReqStatus = mappedMsg;
        next.messageSenderId = t.messageRequestSenderId || '';
        recChanged = true;
      }
    }

    if (recChanged) {
      next.updatedAtMs = Math.max(prev.updatedAtMs, t.updatedAtMs || Date.now());
      map[peerUid] = next;
      changed = true;
    }
  }

  if (changed) {
    saveSocialRequestsMap(map);
  }
  return map;
}

/**
 * STRICT message-request approval gate:
 * First-time messaging is BLOCKED until the OTHER user explicitly accepts the request.
 * Once accepted, both sides can message freely anytime forever.
 */
export function resolvePeerChatGate(
  myUid: string,
  peerUid: string,
  thread: DirectChatThread | null | undefined,
  localReq: SocialRequestRecord,
  messageCount: number
): PeerChatGateResult {
  // 1. Authoritative real-time Firestore thread status takes priority
  const remoteStatus = thread?.messageRequestStatus;
  if (remoteStatus === 'accepted') {
    return { canSend: true, status: 'accepted' };
  }
  if (remoteStatus === 'pending') {
    const senderId = thread?.messageRequestSenderId || '';
    if (senderId === myUid) {
      return { canSend: false, status: 'sent_pending', senderId };
    }
    return { canSend: false, status: 'received_pending', senderId: senderId || peerUid };
  }
  if (remoteStatus === 'rejected') {
    return {
      canSend: false,
      status: 'rejected',
      senderId: thread?.messageRequestSenderId || undefined,
    };
  }

  // 2. Local persisted request state (immediate offline feedback before snapshot round-trip)
  if (localReq.messageReqStatus === 'accepted') {
    return { canSend: true, status: 'accepted' };
  }
  if (localReq.messageReqStatus === 'sent') {
    return { canSend: false, status: 'sent_pending', senderId: myUid };
  }
  if (localReq.messageReqStatus === 'received') {
    return {
      canSend: false,
      status: 'received_pending',
      senderId: localReq.messageSenderId || peerUid,
    };
  }
  if (localReq.messageReqStatus === 'rejected') {
    return {
      canSend: false,
      status: 'rejected',
      senderId: localReq.messageSenderId,
    };
  }

  // 3. Preserve pre-existing legacy conversations that already exchanged real messages
  if (messageCount > 0) {
    return { canSend: true, status: 'accepted' };
  }

  // 4. First-time contact with NO accepted message request -> strictly blocked!
  return { canSend: false, status: 'none' };
}

/**
 * Sends or updates a Friend Request / Message Request both locally (instant offline persistence)
 * and in Firestore `chats/{chatId}` metadata (100% compatible with deployed security rules).
 */
export async function updateCrossUserRequest(params: {
  myUid: string;
  myName: string;
  myPhoto?: string;
  peer: RegisteredUser;
  kind: 'friend' | 'message';
  action: 'send' | 'accept' | 'reject' | 'cancel';
}): Promise<SocialRequestRecord> {
  const { myUid, myName, myPhoto, peer, kind, action } = params;
  const map = loadSocialRequestsMap();
  const prev = getRequestRecordForPeer(map, peer.uid);
  const nowMs = Date.now();

  const next: SocialRequestRecord = { ...prev, updatedAtMs: nowMs };

  if (kind === 'friend') {
    if (action === 'send') {
      next.friendStatus = 'sent';
      next.friendSenderId = myUid;
    } else if (action === 'accept') {
      next.friendStatus = 'friends';
      next.friendSenderId = '';
    } else if (action === 'reject') {
      next.friendStatus = 'rejected';
      next.friendSenderId = myUid;
    } else {
      next.friendStatus = 'none';
      next.friendSenderId = '';
    }
  } else {
    if (action === 'send') {
      next.messageReqStatus = 'sent';
      next.messageSenderId = myUid;
    } else if (action === 'accept') {
      next.messageReqStatus = 'accepted';
      next.messageSenderId = '';
    } else if (action === 'reject') {
      next.messageReqStatus = 'rejected';
      next.messageSenderId = myUid;
    } else {
      next.messageReqStatus = 'none';
      next.messageSenderId = '';
    }
  }

  map[peer.uid] = next;
  saveSocialRequestsMap(map);

  // Real-time Firestore mirror inside existing `chats/{chatId}` rules
  if (auth.currentUser && navigator.onLine && !myUid.startsWith('offline_')) {
    const activeUid = auth.currentUser.uid;
    const chatId = buildPairChatId(activeUid, peer.uid);
    const isMyA = activeUid < peer.uid;
    const userA = isMyA ? activeUid : peer.uid;
    const userB = isMyA ? peer.uid : activeUid;
    const safeMyPhoto = myPhoto && myPhoto.length <= 120000 ? myPhoto : undefined;
    const safePeerPhoto =
      peer.photoDataUrl && peer.photoDataUrl.length <= 120000
        ? peer.photoDataUrl
        : undefined;

    const payload: Record<string, unknown> = {
      chatId,
      userA,
      userB,
      userAName: (isMyA ? myName : peer.displayName).slice(0, 80),
      userBName: (isMyA ? peer.displayName : myName).slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    const pA = isMyA ? safeMyPhoto : safePeerPhoto;
    const pB = isMyA ? safePeerPhoto : safeMyPhoto;
    if (pA) payload.userAPhoto = pA;
    if (pB) payload.userBPhoto = pB;

    if (kind === 'friend') {
      payload.friendRequestStatus =
        action === 'send'
          ? 'pending'
          : action === 'accept'
          ? 'accepted'
          : action === 'reject'
          ? 'rejected'
          : 'none';
      payload.friendRequestSenderId =
        action === 'send' || action === 'reject' ? activeUid : '';
    } else {
      payload.messageRequestStatus =
        action === 'send'
          ? 'pending'
          : action === 'accept'
          ? 'accepted'
          : action === 'reject'
          ? 'rejected'
          : 'none';
      payload.messageRequestSenderId =
        action === 'send' || action === 'reject' ? activeUid : '';
      if (action === 'send') {
        payload.lastMessageText = 'طلب مراسلة جديد بانتظار موافقتك';
        payload.lastMessageSenderId = activeUid;
        payload.lastMessageStatus = 'sent';
      }
    }

    try {
      await setDoc(doc(db, 'chats', chatId), payload, { merge: true });
    } catch {
      // Local state already persisted safely
    }
  }

  return next;
}

/**
 * Manual & automatic real Firestore discovery for ALL registered members (old, new, online, OR offline).
 * Queries `users` plus falls back to `posts` and `published_novels` authors so even legacy
 * offline members who never opened the updated directory appear immediately for brand-new users.
 */
export async function fetchFreshRegisteredUsers(): Promise<RegisteredUser[]> {
  if (!auth.currentUser || !navigator.onLine) {
    return loadAllKnownUsersForever();
  }

  const discovered: RegisteredUser[] = [];

  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(1000)));
    for (const d of usersSnap.docs) {
      const data = d.data();
      const uid = String(data.uid || d.id);
      if (!uid) continue;
      discovered.push({
        uid,
        displayName: String(data.displayName || 'مستخدم مسجل'),
        bio: String(data.bio || ''),
        role: String(data.role || 'عضو مسجل'),
        favoriteGenre: String(data.favoriteGenre || 'الأدب'),
        photoDataUrl:
          typeof data.photoDataUrl === 'string' && data.photoDataUrl
            ? data.photoDataUrl
            : undefined,
        showCrown: data.showCrown !== false,
        onlineStatus: String(data.onlineStatus || 'متصل الآن'),
        isOnline: Boolean(data.isOnline),
        discoverable: true,
        allowIncomingCalls:
          data.allowIncomingCalls === 'none' ||
          data.allowIncomingCalls === 'chats'
            ? data.allowIncomingCalls
            : 'all',
        readReceiptsEnabled: data.readReceiptsEnabled !== false,
        lastSeenMs:
          data.lastSeenAt && typeof data.lastSeenAt.toMillis === 'function'
            ? data.lastSeenAt.toMillis()
            : typeof data.lastSeenAt === 'number'
            ? data.lastSeenAt
            : undefined,
      });
    }
  } catch {
    // Continue with secondary sources
  }

  // Fallback discovery: legacy authors from public posts
  try {
    const postsSnap = await getDocs(query(collection(db, 'posts'), limit(200)));
    for (const d of postsSnap.docs) {
      const data = d.data();
      const authorId = String(data.authorId || '');
      const authorName = String(data.authorName || '').trim();
      if (!authorId || !authorName) continue;
      if (discovered.some((u) => u.uid === authorId)) continue;
      discovered.push({
        uid: authorId,
        displayName: authorName,
        bio: 'عضو مساهم في مجتمع عاصم',
        role: 'عضو مسجل',
        favoriteGenre: 'الأدب والخيال',
        photoDataUrl:
          typeof data.authorPhoto === 'string' && data.authorPhoto
            ? data.authorPhoto
            : undefined,
        showCrown: true,
        onlineStatus: 'غير نشط',
        isOnline: false,
        discoverable: true,
        allowIncomingCalls: 'all',
        readReceiptsEnabled: true,
        lastSeenMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : undefined,
      });
    }
  } catch {
    // Safe fallback
  }

  // Fallback discovery: legacy authors from published novels
  try {
    const novelsSnap = await getDocs(
      query(collection(db, 'published_novels'), limit(200))
    );
    for (const d of novelsSnap.docs) {
      const data = d.data();
      const authorId = String(data.authorId || '');
      const authorName = String(data.authorName || data.author || '').trim();
      if (!authorId || !authorName) continue;
      if (discovered.some((u) => u.uid === authorId)) continue;
      discovered.push({
        uid: authorId,
        displayName: authorName,
        bio: 'كاتب وروائي في منصة عاصم',
        role: 'كاتب',
        favoriteGenre: 'الروايات والخيال',
        photoDataUrl: undefined,
        showCrown: true,
        onlineStatus: 'غير نشط',
        isOnline: false,
        discoverable: true,
        allowIncomingCalls: 'all',
        readReceiptsEnabled: true,
        lastSeenMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : undefined,
      });
    }
  } catch {
    // Safe fallback
  }

  return mergeAndPersistKnownUsers(loadAllKnownUsersForever(), discovered);
}
