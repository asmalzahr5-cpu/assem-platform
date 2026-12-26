import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  deleteLocalMediaBlob,
  inferVideoMimeType,
  loadLocalMediaBlob,
  loadLocalMediaDataUrl,
  saveLocalMediaBlob,
} from './mediaStorage';

/** Maximum video size allowed for cross-user Firestore chunk sync (40 MB raw, safely below 120 chunks rule cap). */
export const MAX_CLOUD_VIDEO_BYTES = 40 * 1024 * 1024;
/** Each raw binary chunk is 420 KB (~560 KB base64), safely under Firestore's 1 MiB document cap. */
const CHUNK_RAW_BYTES = 420 * 1024;
/** Inline dataUrl threshold for small clips (keeps backward compatibility + instant load). */
export const INLINE_VIDEO_MAX_BYTES = 340 * 1024;

export interface UploadedCloudVideoMeta {
  mediaChunkCount: number;
  mediaMimeType: string;
  mediaSizeBytes: number;
  mediaPosterUrl?: string;
  inlineMediaUrl?: string;
}

export interface VideoPlaybackPreferences {
  playbackRate: number;
  muted: boolean;
  loop: boolean;
  volume: number;
  autoLoadUpToMb: number;
  resumePositions: Record<string, number>;
}

const VIDEO_PREFS_KEY = 'assem_video_player_prefs_v1';

export function loadVideoPrefs(): VideoPlaybackPreferences {
  try {
    const raw = localStorage.getItem(VIDEO_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<VideoPlaybackPreferences>;
      return {
        playbackRate: typeof p.playbackRate === 'number' ? p.playbackRate : 1,
        muted: Boolean(p.muted),
        loop: Boolean(p.loop),
        volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 1,
        autoLoadUpToMb: typeof p.autoLoadUpToMb === 'number' ? p.autoLoadUpToMb : 5,
        resumePositions:
          p.resumePositions && typeof p.resumePositions === 'object' ? p.resumePositions : {},
      };
    }
  } catch {
    // ignore
  }
  return {
    playbackRate: 1,
    muted: false,
    loop: false,
    volume: 1,
    autoLoadUpToMb: 5,
    resumePositions: {},
  };
}

export function saveVideoPrefs(patch: Partial<VideoPlaybackPreferences>): VideoPlaybackPreferences {
  const cur = loadVideoPrefs();
  const next: VideoPlaybackPreferences = { ...cur, ...patch };
  try {
    localStorage.setItem(VIDEO_PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function saveVideoResumeTime(cacheKey: string, seconds: number, duration: number): void {
  if (!cacheKey || !Number.isFinite(seconds) || !Number.isFinite(duration) || duration < 10) return;
  const cur = loadVideoPrefs();
  const positions = { ...cur.resumePositions };
  if (seconds < 2 || seconds >= duration - 2) {
    delete positions[cacheKey];
  } else {
    positions[cacheKey] = Math.floor(seconds);
  }
  // Keep only the 60 most recent entries so localStorage stays tiny
  const keys = Object.keys(positions);
  if (keys.length > 60) {
    keys.slice(0, keys.length - 60).forEach((k) => delete positions[k]);
  }
  saveVideoPrefs({ resumePositions: positions });
}

export function getVideoResumeTime(cacheKey: string): number {
  const cur = loadVideoPrefs();
  const pos = cur.resumePositions[cacheKey];
  return typeof pos === 'number' && pos >= 2 ? pos : 0;
}

const inflightLoads = new Map<string, Promise<Blob | null>>();

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

/** Check if a file/File object is a video even when mobile browsers report an empty MIME type. */
export function isLikelyVideoFile(file: { type?: string; name?: string }): boolean {
  const t = (file.type || '').toLowerCase().trim();
  if (t.startsWith('video/')) return true;
  const n = (file.name || '').toLowerCase();
  return /\.(mp4|m4v|mov|webm|ogv|ogg|3gp|3g2|mkv|avi)$/i.test(n);
}

/** Convert a base64 string (without data: prefix) to a Uint8Array safely without fetch(). */
function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Convert an ArrayBuffer/Uint8Array chunk to base64 safely (chunked to avoid call-stack overflow). */
function bytesToBase64(bytes: Uint8Array): string {
  const step = 0x2000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += step) {
    const sub = bytes.subarray(i, Math.min(bytes.length, i + step));
    let chunk = '';
    for (let j = 0; j < sub.length; j++) {
      chunk += String.fromCharCode(sub[j]);
    }
    parts.push(chunk);
  }
  return btoa(parts.join(''));
}

/** Safely convert any data:video/...;base64,... URL into a real hardware-playable Blob. */
export function dataUrlToBlob(
  dataUrl: string,
  fallbackMime = 'video/mp4'
): Blob | null {
  try {
    const match = /^data:([^;,]+)?(?:;base64)?,([\s\S]*)$/i.exec(dataUrl.trim());
    if (!match) return null;
    const rawMime = (match[1] || fallbackMime).toLowerCase().trim();
    const mime =
      rawMime.startsWith('video/') &&
      rawMime !== 'video/octet-stream' &&
      rawMime !== 'video/x-matroska'
        ? rawMime
        : fallbackMime;
    const bytes = base64ToUint8Array(match[2]);
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

/** Extract a lightweight JPEG poster thumbnail for instant preview while video buffers. */
export function extractVideoPosterFromBlob(
  blob: Blob
): Promise<string> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    let done = false;
    const finish = (poster: string) => {
      if (done) return;
      done = true;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(poster);
    };

    const timer = window.setTimeout(() => finish(''), 4500);

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.4, (video.duration || 1) / 3);
      } catch {
        // Fallback draw below
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      try {
        const maxW = 540;
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        const scale = Math.min(1, maxW / vw);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(160, Math.round(vw * scale));
        canvas.height = Math.max(90, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const poster = canvas.toDataURL('image/jpeg', 0.72);
          finish(poster.length <= 125000 ? poster : '');
          return;
        }
      } catch {
        // Ignore frame capture errors
      }
      finish('');
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish('');
    };
  });
}

function makeChunkDocId(index: number): string {
  return `c_${String(index).padStart(4, '0')}`;
}

async function writeChunkWithRetry(
  ref: ReturnType<typeof doc>,
  payload: Record<string, unknown>,
  maxAttempts = 3
): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await setDoc(ref, payload);
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await sleep(350 * attempt * attempt);
      }
    }
  }
  throw lastErr;
}

/**
 * Persist a video locally in IndexedDB AND upload it in safe, retried Firestore chunks
 * so ALL authorized users (posts, private posts, or private chat peers) can stream, seek, and cache it offline.
 */
export async function uploadVideoToCloudChunks(params: {
  cacheKey: string;
  collectionSegments: string[]; // e.g. ['posts', postId, 'media_chunks'] or ['chats', chatId, 'messages', msgId, 'media_chunks']
  authorId: string;
  file: Blob;
  fileName?: string;
  posterUrl?: string;
  onProgress?: (percent: number) => void;
}): Promise<UploadedCloudVideoMeta> {
  const {
    cacheKey,
    collectionSegments,
    authorId,
    file,
    fileName,
    posterUrl,
    onProgress,
  } = params;

  const mimeType = await inferVideoMimeType(file, fileName);
  const normalizedBlob =
    file.type === mimeType ? file : new Blob([file], { type: mimeType });

  // Always cache locally for instant 0ms sender playback + full offline access
  await saveLocalMediaBlob(cacheKey, normalizedBlob, fileName);

  const computedPoster =
    posterUrl !== undefined
      ? posterUrl
      : await extractVideoPosterFromBlob(normalizedBlob);

  // Small videos can also store an inline fallback for immediate legacy compatibility
  let inlineMediaUrl: string | undefined;
  if (normalizedBlob.size <= INLINE_VIDEO_MAX_BYTES) {
    try {
      const ab = await normalizedBlob.arrayBuffer();
      const b64 = bytesToBase64(new Uint8Array(ab));
      const candidate = `data:${mimeType};base64,${b64}`;
      if (candidate.length <= 630000) {
        inlineMediaUrl = candidate;
      }
    } catch {
      // Ignore inline fallback failure
    }
  }

  if (normalizedBlob.size > MAX_CLOUD_VIDEO_BYTES) {
    throw new Error('VIDEO_TOO_LARGE');
  }

  const totalChunks = Math.max(1, Math.ceil(normalizedBlob.size / CHUNK_RAW_BYTES));
  const buffer = new Uint8Array(await normalizedBlob.arrayBuffer());
  const batchSize = 3;
  let uploadedCount = 0;

  onProgress?.(4);

  for (let start = 0; start < totalChunks; start += batchSize) {
    const indices: number[] = [];
    for (let i = start; i < Math.min(totalChunks, start + batchSize); i++) {
      indices.push(i);
    }

    await Promise.all(
      indices.map(async (idx) => {
        const offset = idx * CHUNK_RAW_BYTES;
        const slice = buffer.subarray(offset, Math.min(buffer.length, offset + CHUNK_RAW_BYTES));
        const b64 = bytesToBase64(slice);
        const chunkDocId = makeChunkDocId(idx);
        const ref = doc(db, collectionSegments[0], ...collectionSegments.slice(1), chunkDocId);
        await writeChunkWithRetry(ref, {
          index: idx,
          totalChunks,
          mimeType,
          authorId,
          data: b64,
          createdAt: serverTimestamp(),
        });
        uploadedCount += 1;
        onProgress?.(Math.min(100, Math.round((uploadedCount / totalChunks) * 96) + 4));
      })
    );
  }

  onProgress?.(100);

  return {
    mediaChunkCount: totalChunks,
    mediaMimeType: mimeType,
    mediaSizeBytes: normalizedBlob.size,
    mediaPosterUrl: computedPoster || undefined,
    inlineMediaUrl,
  };
}

async function fetchChunksDocsSafe(collectionSegments: string[]): Promise<QueryDocumentSnapshot[]> {
  const colRef = collection(
    db,
    collectionSegments[0],
    ...collectionSegments.slice(1)
  );
  try {
    const ordered = await getDocs(query(colRef, orderBy('index', 'asc')));
    if (!ordered.empty) return ordered.docs;
  } catch {
    // Fallback to unordered scan sorted client-side by index (avoids index errors)
  }
  const plain = await getDocs(colRef);
  return [...plain.docs].sort((a, b) => {
    const ai = typeof a.data().index === 'number' ? a.data().index : 0;
    const bi = typeof b.data().index === 'number' ? b.data().index : 0;
    return ai - bi;
  });
}

/**
 * Download, verify completeness, reassemble, and cache a shared video Blob from:
 *   1) Local IndexedDB (0ms, offline-ready) — bypassed if forceRefresh=true
 *   2) Inline data: URL (converted into a real seekable Blob!)
 *   3) Firestore media_chunks subcollection (retried cleanly, NEVER caches partial/corrupted files!)
 */
export function resolveSharedVideoBlob(params: {
  cacheKey: string;
  collectionSegments?: string[];
  inlineDataUrl?: string;
  fileName?: string;
  mimeType?: string;
  expectedChunks?: number;
  forceRefresh?: boolean;
  onProgress?: (percent: number) => void;
}): Promise<Blob | null> {
  const {
    cacheKey,
    collectionSegments,
    inlineDataUrl,
    fileName,
    mimeType,
    expectedChunks,
    forceRefresh = false,
    onProgress,
  } = params;

  const flightKey = forceRefresh ? `${cacheKey}::refresh` : cacheKey;
  const existing = inflightLoads.get(flightKey);
  if (existing) return existing;

  const work = (async (): Promise<Blob | null> => {
    // 0. If user tapped "Refresh from cloud", clear any stale/corrupt local cache first
    if (forceRefresh) {
      await deleteLocalMediaBlob(cacheKey);
    } else {
      // 1. Local IndexedDB cache (instant & works 100% offline)
      const cached = await loadLocalMediaBlob(cacheKey, fileName);
      if (cached && cached.size > 0) {
        onProgress?.(100);
        return cached;
      }
    }

    // 2. Inline data URL -> convert to real Blob so seeking & iOS/Android playback are buttery smooth
    if (inlineDataUrl && inlineDataUrl.startsWith('data:') && !forceRefresh) {
      const converted = dataUrlToBlob(inlineDataUrl, mimeType || 'video/mp4');
      if (converted && converted.size > 0) {
        const finalMime = await inferVideoMimeType(converted, fileName);
        const normalized =
          converted.type === finalMime
            ? converted
            : new Blob([converted], { type: finalMime });
        void saveLocalMediaBlob(cacheKey, normalized, fileName);
        onProgress?.(100);
        return normalized;
      }
    }

    // 3. Firestore cloud chunks (shared seamlessly across ALL users)
    if (
      collectionSegments &&
      collectionSegments.length >= 2 &&
      collectionSegments.every((seg) => Boolean(seg && seg.trim())) &&
      (expectedChunks === undefined || expectedChunks > 0)
    ) {
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          onProgress?.(Math.min(18, attempt * 6));
          const docs = await fetchChunksDocsSafe(collectionSegments);

          if (docs.length === 0) {
            if (attempt < maxAttempts) {
              await sleep(600 * attempt);
              continue;
            }
            break;
          }

          // Deduplicate by index and sort ascending so reassembly is byte-for-byte accurate
          const byIndex = new Map<number, { data: string; mimeType?: string; totalChunks?: number }>();
          let detectedTotal = expectedChunks && expectedChunks > 0 ? expectedChunks : 0;
          let resolvedMime = mimeType || 'video/mp4';

          docs.forEach((docSnap) => {
            const d = docSnap.data();
            const idx = typeof d.index === 'number' ? d.index : byIndex.size;
            if (typeof d.totalChunks === 'number' && d.totalChunks > detectedTotal) {
              detectedTotal = d.totalChunks;
            }
            if (typeof d.mimeType === 'string' && d.mimeType.startsWith('video/')) {
              resolvedMime = d.mimeType;
            }
            if (typeof d.data === 'string' && d.data.length > 0) {
              byIndex.set(idx, { data: d.data, mimeType: resolvedMime, totalChunks: d.totalChunks });
            }
          });

          const requiredTotal = detectedTotal > 0 ? detectedTotal : byIndex.size;
          // CRITICAL: Never assemble or permanently cache a partial/incomplete video!
          if (byIndex.size < requiredTotal) {
            onProgress?.(Math.min(85, Math.round((byIndex.size / requiredTotal) * 80) + 5));
            if (attempt < maxAttempts) {
              await sleep(750 * attempt);
              continue;
            }
            return null;
          }

          const sortedIndices = Array.from(byIndex.keys()).sort((a, b) => a - b);
          const byteParts: Uint8Array<ArrayBuffer>[] = [];
          sortedIndices.forEach((idx, i) => {
            const entry = byIndex.get(idx);
            if (entry) {
              byteParts.push(base64ToUint8Array(entry.data));
            }
            onProgress?.(Math.min(97, Math.round(((i + 1) / sortedIndices.length) * 82) + 15));
          });

          if (byteParts.length === 0) return null;

          const assembled = new Blob(byteParts, { type: resolvedMime });
          if (assembled.size === 0) return null;

          const finalMime = await inferVideoMimeType(assembled, fileName);
          const normalized =
            assembled.type === finalMime
              ? assembled
              : new Blob([assembled], { type: finalMime });

          // Cache permanently in IndexedDB ONLY after verifying full completeness!
          await saveLocalMediaBlob(cacheKey, normalized, fileName);
          onProgress?.(100);
          return normalized;
        } catch {
          if (attempt < maxAttempts) {
            await sleep(700 * attempt);
          }
        }
      }
    }

    // Final fallback: inline data URL if refresh failed
    if (inlineDataUrl && inlineDataUrl.startsWith('data:')) {
      const converted = dataUrlToBlob(inlineDataUrl, mimeType || 'video/mp4');
      if (converted && converted.size > 0) {
        onProgress?.(100);
        return converted;
      }
    }

    return null;
  })();

  inflightLoads.set(flightKey, work);
  work.finally(() => {
    inflightLoads.delete(flightKey);
  });
  return work;
}

/** Fallback data URL helper for older Android APK WebViews that reject blob: in <video>. */
export async function loadFallbackVideoDataUrl(
  cacheKey: string,
  fileName?: string
): Promise<string | null> {
  return loadLocalMediaDataUrl(cacheKey, fileName);
}

/** Check if a mediaUrl is a remote HTTP(S) streaming link rather than blob/data. */
export function isRemoteHttpVideoUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

/** Check if a video Blob/MIME is already cached locally (used to auto-load smoothly without tap). */
export async function isVideoCachedLocally(cacheKey: string): Promise<boolean> {
  const b = await loadLocalMediaBlob(cacheKey);
  return Boolean(b && b.size > 0);
}

/** Clear a single video from local cache (e.g., when user wants to free storage or re-fetch). */
export async function clearLocalVideoCache(cacheKey: string): Promise<void> {
  await deleteLocalMediaBlob(cacheKey);
}

export interface LatestPostVideoMeta {
  mediaChunkCount?: number;
  mediaUrl?: string;
  mediaPosterUrl?: string;
  mediaMimeType?: string;
  mediaSizeBytes?: number;
}

/** Query the latest Firestore post document directly to pick up newly uploaded chunk metadata. */
export async function fetchLatestPostVideoMeta(
  postId: string,
  privacy?: 'public' | 'friends' | 'only_me',
  authorId?: string
): Promise<LatestPostVideoMeta | null> {
  if (!postId) return null;
  try {
    const ref =
      privacy === 'only_me' && authorId
        ? doc(db, 'users', authorId, 'private_posts', postId)
        : doc(db, 'posts', postId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      mediaChunkCount: typeof d.mediaChunkCount === 'number' ? d.mediaChunkCount : undefined,
      mediaUrl: typeof d.mediaUrl === 'string' ? d.mediaUrl : undefined,
      mediaPosterUrl: typeof d.mediaPosterUrl === 'string' ? d.mediaPosterUrl : undefined,
      mediaMimeType: typeof d.mediaMimeType === 'string' ? d.mediaMimeType : undefined,
      mediaSizeBytes: typeof d.mediaSizeBytes === 'number' ? d.mediaSizeBytes : undefined,
    };
  } catch {
    return null;
  }
}

/** Allow a post author to re-upload a missing/legacy video right from the post card so all users can watch it. */
export async function repairPostVideoUpload(params: {
  postId: string;
  authorId: string;
  privacy?: 'public' | 'friends' | 'only_me';
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<UploadedCloudVideoMeta> {
  const { postId, authorId, privacy, file, onProgress } = params;
  const chunkPath =
    privacy === 'only_me'
      ? ['users', authorId, 'private_posts', postId, 'media_chunks']
      : ['posts', postId, 'media_chunks'];
  const fileName = (file.name || 'video.mp4').slice(0, 160);

  const meta = await uploadVideoToCloudChunks({
    cacheKey: postId,
    collectionSegments: chunkPath,
    authorId,
    file,
    fileName,
    onProgress,
  });

  const targetRef =
    privacy === 'only_me'
      ? doc(db, 'users', authorId, 'private_posts', postId)
      : doc(db, 'posts', postId);

  const patch: Record<string, unknown> = {
    mediaChunkCount: meta.mediaChunkCount,
    mediaMimeType: meta.mediaMimeType,
    mediaSizeBytes: meta.mediaSizeBytes,
    mediaName: fileName,
    hasLocalBlob: true,
    updatedAt: serverTimestamp(),
  };
  if (meta.mediaPosterUrl && meta.mediaPosterUrl.length <= 135000) {
    patch.mediaPosterUrl = meta.mediaPosterUrl;
  }
  if (meta.inlineMediaUrl && meta.inlineMediaUrl.length <= 640000) {
    patch.mediaUrl = meta.inlineMediaUrl;
  }

  await updateDoc(targetRef, patch);
  return meta;
}

