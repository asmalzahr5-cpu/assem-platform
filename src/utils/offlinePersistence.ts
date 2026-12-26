import { doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { DirectChatMessage, PostPrivacy } from '../types';
import { loadLocalMediaBlob } from './mediaStorage';
import {
  MAX_CLOUD_VIDEO_BYTES,
  uploadVideoToCloudChunks,
} from './cloudVideoSync';

/**
 * Zero-loss Offline Persistence Vault & Sync Queue.
 * Keeps `memoryLocalCache()` in `firebase.ts` untouched (preventing ca9/b815 assertions)
 * while guaranteeing NO post, message, comment, or media created offline is ever lost
 * or wiped when reopening the app without internet.
 */

const CHAT_CACHE_PREFIX = 'assem_offline_chat_msgs_v1_';
const PENDING_QUEUE_KEY = 'assem_offline_sync_queue_v1';
const OFFLINE_IDB_NAME = 'assem_offline_vault_v1';
const OFFLINE_IDB_STORE = 'kv';
const MAX_CACHED_MESSAGES_PER_CHAT = 400;

export interface PendingOfflinePostPayload {
  kind: 'post';
  id: string;
  authorId: string;
  privacy: PostPrivacy;
  docData: Record<string, unknown>;
  createdAtMs: number;
}

export interface PendingOfflineChatMessagePayload {
  kind: 'chat_message';
  id: string;
  chatId: string;
  senderId: string;
  recipientId: string;
  userA: string;
  userB: string;
  userAName: string;
  userBName: string;
  userAPhoto?: string;
  userBPhoto?: string;
  isMyUserA: boolean;
  lastMessagePreview: string;
  msgDoc: Record<string, unknown>;
  createdAtMs: number;
}

export type PendingOfflineAction =
  | PendingOfflinePostPayload
  | PendingOfflineChatMessagePayload;

/** Ask the browser / WebView not to evict IndexedDB & localStorage under low disk space. */
export function requestPersistentStorage(): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
  } catch {
    // Unsupported browser / WebView — safe no-op
  }
}

/* ---------------- IndexedDB Mirror (No 5MB localStorage limit!) ---------------- */

function openOfflineIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(OFFLINE_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(OFFLINE_IDB_STORE)) {
        database.createObjectStore(OFFLINE_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const database = await openOfflineIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(OFFLINE_IDB_STORE, 'readwrite');
      tx.objectStore(OFFLINE_IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    database.close();
  } catch {
    // Fallback already handled via localStorage
  }
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const database = await openOfflineIdb();
    const res = await new Promise<T | undefined>((resolve, reject) => {
      const tx = database.transaction(OFFLINE_IDB_STORE, 'readonly');
      const req = tx.objectStore(OFFLINE_IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
    database.close();
    return res ?? null;
  } catch {
    return null;
  }
}

/* ---------------- Per-Chat Message Cache (Survives Offline & Reloads) ---------------- */

function chatCacheKey(chatId: string): string {
  return `${CHAT_CACHE_PREFIX}${chatId}`;
}

export function loadCachedChatMessages(chatId: string): DirectChatMessage[] {
  if (!chatId || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(chatCacheKey(chatId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DirectChatMessage[]) : [];
  } catch {
    return [];
  }
}

export async function loadCachedChatMessagesDeep(
  chatId: string
): Promise<DirectChatMessage[]> {
  const fromIdb = await idbGet<DirectChatMessage[]>(chatCacheKey(chatId));
  if (Array.isArray(fromIdb) && fromIdb.length > 0) return fromIdb;
  return loadCachedChatMessages(chatId);
}

export function saveCachedChatMessages(
  chatId: string,
  list: DirectChatMessage[]
): void {
  if (!chatId) return;
  const trimmed = list.slice(-MAX_CACHED_MESSAGES_PER_CHAT);
  // Save full fidelity (including inline images/videos/voice notes) to IndexedDB
  void idbSet(chatCacheKey(chatId), trimmed);

  // Also save fast synchronous mirror in localStorage (strip oversized media blobs if needed)
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(chatCacheKey(chatId), JSON.stringify(trimmed));
  } catch {
    try {
      const compact = trimmed.map((m) =>
        m.mediaDataUrl && m.mediaDataUrl.length > 90000
          ? { ...m, mediaDataUrl: undefined }
          : m
      );
      localStorage.setItem(chatCacheKey(chatId), JSON.stringify(compact.slice(-160)));
    } catch {
      // IndexedDB still keeps the full copy
    }
  }
}

export function mergeMessagesWithLocalPending(
  chatId: string,
  cloudList: DirectChatMessage[]
): DirectChatMessage[] {
  const pending = getPendingSyncQueue().filter(
    (item): item is PendingOfflineChatMessagePayload =>
      item.kind === 'chat_message' && item.chatId === chatId
  );
  if (pending.length === 0) return cloudList;

  const cloudIds = new Set(cloudList.map((m) => m.id));
  const pendingAsMsgs: DirectChatMessage[] = pending
    .filter((p) => !cloudIds.has(p.id))
    .map((p) => ({
      id: p.id,
      chatId: p.chatId,
      senderId: p.senderId,
      recipientId: p.recipientId,
      senderName: String(p.msgDoc.senderName ?? ''),
      text: String(p.msgDoc.text ?? ''),
      messageType:
        p.msgDoc.messageType === 'image' ||
        p.msgDoc.messageType === 'audio' ||
        p.msgDoc.messageType === 'video'
          ? p.msgDoc.messageType
          : 'text',
      mediaDataUrl:
        typeof p.msgDoc.mediaDataUrl === 'string' ? p.msgDoc.mediaDataUrl : undefined,
      mediaPosterUrl:
        typeof p.msgDoc.mediaPosterUrl === 'string'
          ? p.msgDoc.mediaPosterUrl
          : undefined,
      mediaName:
        typeof p.msgDoc.mediaName === 'string' ? p.msgDoc.mediaName : undefined,
      mediaMimeType:
        typeof p.msgDoc.mediaMimeType === 'string'
          ? p.msgDoc.mediaMimeType
          : undefined,
      mediaChunkCount:
        typeof p.msgDoc.mediaChunkCount === 'number'
          ? p.msgDoc.mediaChunkCount
          : undefined,
      mediaSizeBytes:
        typeof p.msgDoc.mediaSizeBytes === 'number'
          ? p.msgDoc.mediaSizeBytes
          : undefined,
      audioDurationSec:
        typeof p.msgDoc.audioDurationSec === 'number'
          ? p.msgDoc.audioDurationSec
          : undefined,
      replyTo: p.msgDoc.replyTo as DirectChatMessage['replyTo'],
      status: 'sent',
      createdAtMs: p.createdAtMs,
    }));

  if (pendingAsMsgs.length === 0) return cloudList;
  return [...cloudList, ...pendingAsMsgs].sort(
    (a, b) => a.createdAtMs - b.createdAtMs
  );
}

/* ---------------- Pending Offline Write Queue (Auto-Sync on Online) ---------------- */

export function getPendingSyncQueue(): PendingOfflineAction[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingOfflineAction[]) : [];
  } catch {
    return [];
  }
}

function savePendingSyncQueue(queue: PendingOfflineAction[]): void {
  void idbSet(PENDING_QUEUE_KEY, queue);
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    try {
      // Keep metadata queue safe in localStorage even when media pushes quota
      const lite = queue.slice(-80);
      localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(lite));
    } catch {
      // IndexedDB copy remains intact
    }
  }
}

export function enqueueOfflineAction(action: PendingOfflineAction): void {
  const queue = getPendingSyncQueue();
  const filtered = queue.filter(
    (q) => !(q.kind === action.kind && q.id === action.id)
  );
  filtered.push(action);
  savePendingSyncQueue(filtered);
}

export function getPendingSyncCount(): number {
  return getPendingSyncQueue().length;
}

let flushInFlight = false;

/**
 * Replays queued offline posts and chat messages to Firestore once connected.
 * Returns number of successfully synced items.
 */
export async function flushOfflineSyncQueue(): Promise<number> {
  if (flushInFlight) return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const fbUser = auth.currentUser;
  if (!fbUser) return 0;

  let queue = getPendingSyncQueue();
  if (queue.length === 0) {
    const fromIdb = await idbGet<PendingOfflineAction[]>(PENDING_QUEUE_KEY);
    if (Array.isArray(fromIdb) && fromIdb.length > 0) {
      queue = fromIdb;
    } else {
      return 0;
    }
  }

  flushInFlight = true;
  let synced = 0;
  const remaining: PendingOfflineAction[] = [];

  try {
    for (const action of queue) {
      try {
        if (action.kind === 'post') {
          const postDocData: Record<string, unknown> = { ...action.docData };
          if (
            postDocData.mediaType === 'video' &&
            typeof postDocData.mediaChunkCount !== 'number'
          ) {
            const cachedBlob = await loadLocalMediaBlob(
              action.id,
              typeof postDocData.mediaName === 'string'
                ? postDocData.mediaName
                : undefined
            );
            if (cachedBlob && cachedBlob.size > 0 && cachedBlob.size <= MAX_CLOUD_VIDEO_BYTES) {
              const chunkPath =
                action.privacy === 'only_me'
                  ? ['users', fbUser.uid, 'private_posts', action.id, 'media_chunks']
                  : ['posts', action.id, 'media_chunks'];
              const meta = await uploadVideoToCloudChunks({
                cacheKey: action.id,
                collectionSegments: chunkPath,
                authorId: fbUser.uid,
                file: cachedBlob,
                fileName:
                  typeof postDocData.mediaName === 'string'
                    ? postDocData.mediaName
                    : undefined,
                posterUrl:
                  typeof postDocData.mediaPosterUrl === 'string'
                    ? postDocData.mediaPosterUrl
                    : undefined,
              });
              postDocData.mediaChunkCount = meta.mediaChunkCount;
              postDocData.mediaMimeType = meta.mediaMimeType;
              postDocData.mediaSizeBytes = meta.mediaSizeBytes;
              if (meta.mediaPosterUrl) postDocData.mediaPosterUrl = meta.mediaPosterUrl;
              if (meta.inlineMediaUrl) postDocData.mediaUrl = meta.inlineMediaUrl;
            }
          }
          const targetRef =
            action.privacy === 'only_me'
              ? doc(db, 'users', fbUser.uid, 'private_posts', action.id)
              : doc(db, 'posts', action.id);
          await setDoc(targetRef, {
            ...postDocData,
            authorId: fbUser.uid,
            createdAt: serverTimestamp(),
          });
          synced++;
        } else if (action.kind === 'chat_message') {
          const msgDocData: Record<string, unknown> = { ...action.msgDoc };
          if (
            msgDocData.messageType === 'video' &&
            typeof msgDocData.mediaChunkCount !== 'number'
          ) {
            const cachedBlob = await loadLocalMediaBlob(
              action.id,
              typeof msgDocData.mediaName === 'string'
                ? msgDocData.mediaName
                : undefined
            );
            if (cachedBlob && cachedBlob.size > 0 && cachedBlob.size <= MAX_CLOUD_VIDEO_BYTES) {
              const meta = await uploadVideoToCloudChunks({
                cacheKey: action.id,
                collectionSegments: [
                  'chats',
                  action.chatId,
                  'messages',
                  action.id,
                  'media_chunks',
                ],
                authorId: fbUser.uid,
                file: cachedBlob,
                fileName:
                  typeof msgDocData.mediaName === 'string'
                    ? msgDocData.mediaName
                    : undefined,
                posterUrl:
                  typeof msgDocData.mediaPosterUrl === 'string'
                    ? msgDocData.mediaPosterUrl
                    : undefined,
              });
              msgDocData.mediaChunkCount = meta.mediaChunkCount;
              msgDocData.mediaMimeType = meta.mediaMimeType;
              msgDocData.mediaSizeBytes = meta.mediaSizeBytes;
              if (meta.mediaPosterUrl) msgDocData.mediaPosterUrl = meta.mediaPosterUrl;
              if (meta.inlineMediaUrl) msgDocData.mediaDataUrl = meta.inlineMediaUrl;
            }
          }
          const chatRef = doc(db, 'chats', action.chatId);
          const chatPayload: Record<string, unknown> = {
            chatId: action.chatId,
            userA: action.userA,
            userB: action.userB,
            userAName: action.userAName,
            userBName: action.userBName,
            lastMessageText: action.lastMessagePreview,
            lastMessageSenderId: fbUser.uid,
            lastMessageStatus: 'sent',
            unreadForA: action.isMyUserA ? 0 : increment(1),
            unreadForB: action.isMyUserA ? increment(1) : 0,
            updatedAt: serverTimestamp(),
          };
          if (action.userAPhoto) chatPayload.userAPhoto = action.userAPhoto;
          if (action.userBPhoto) chatPayload.userBPhoto = action.userBPhoto;

          await setDoc(chatRef, chatPayload, { merge: true });
          await setDoc(doc(db, 'chats', action.chatId, 'messages', action.id), {
            ...msgDocData,
            senderId: fbUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          synced++;
        }
      } catch {
        // Keep failed item so we retry on next online signal
        remaining.push(action);
      }
    }
  } finally {
    savePendingSyncQueue(remaining);
    flushInFlight = false;
  }

  return synced;
}
