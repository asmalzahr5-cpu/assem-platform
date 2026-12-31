/**
 * Massive Persistent Storage Vault Engine (Dual Backend: OPFS + IndexedDB).
 * Unlocks full gigabyte-scale device storage granted by modern browsers/PWAs,
 * bypassing the tiny 5 MB localStorage limit completely with zero fake numbers.
 */

export type VaultCategory = 'video' | 'book' | 'audio' | 'image' | 'backup' | 'other';

export interface VaultItemMeta {
  id: string;
  name: string;
  category: VaultCategory;
  mimeType: string;
  sizeBytes: number;
  engine: 'opfs' | 'idb';
  createdAtMs: number;
}

export interface StorageQuotaReport {
  usedBytes: number;
  quotaBytes: number;
  persisted: boolean;
  opfsSupported: boolean;
  vaultItemsCount: number;
  vaultUsedBytes: number;
  byCategory: Record<VaultCategory, number>;
}

const VAULT_DB_NAME = 'assem_mega_vault_v2';
const VAULT_META_STORE = 'meta';
const VAULT_BLOB_STORE = 'blobs';
const OPFS_DIR_NAME = 'assem_mega_vault_files';

export const VAULT_CATEGORY_META: Record<
  VaultCategory,
  { label: string; emoji: string; accent: string }
> = {
  video: { label: 'فيديوهات', emoji: '🎬', accent: 'text-rose-300 border-rose-400/40 bg-rose-500/15' },
  book: { label: 'كتب وPDF', emoji: '📚', accent: 'text-amber-300 border-amber-400/40 bg-amber-500/15' },
  audio: { label: 'صوتيات', emoji: '🎧', accent: 'text-cyan-300 border-cyan-400/40 bg-cyan-500/15' },
  image: { label: 'صور', emoji: '🖼️', accent: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' },
  backup: { label: 'نسخ احتياطية', emoji: '💾', accent: 'text-violet-300 border-violet-400/40 bg-violet-500/15' },
  other: { label: 'ملفات أخرى', emoji: '📦', accent: 'text-slate-300 border-slate-400/40 bg-slate-500/15' },
};

export function inferVaultCategory(mimeType: string, fileName: string): VaultCategory {
  const mime = (mimeType || '').toLowerCase();
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mkv', 'mov', 'avi'].includes(ext)) return 'video';
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'].includes(ext)) return 'audio';
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(ext)) return 'image';
  if (mime === 'application/pdf' || ['pdf', 'epub', 'txt', 'md', 'docx'].includes(ext)) return 'book';
  if (['json', 'zip', 'bak', 'archive'].includes(ext)) return 'backup';
  return 'other';
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
}

export function isOpfsAvailable(): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      typeof navigator.storage?.getDirectory === 'function'
    );
  } catch {
    return false;
  }
}

async function getOpfsVaultDir(): Promise<FileSystemDirectoryHandle | null> {
  if (!isOpfsAvailable()) return null;
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_DIR_NAME, { create: true });
  } catch {
    return null;
  }
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('المتصفح لا يدعم IndexedDB'));
      return;
    }
    const req = indexedDB.open(VAULT_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VAULT_META_STORE)) {
        db.createObjectStore(VAULT_META_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(VAULT_BLOB_STORE)) {
        db.createObjectStore(VAULT_BLOB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('تعذر فتح خزنة التخزين'));
  });
}

export async function listVaultItems(): Promise<VaultItemMeta[]> {
  try {
    const db = await openVaultDb();
    return await new Promise<VaultItemMeta[]>((resolve) => {
      const tx = db.transaction(VAULT_META_STORE, 'readonly');
      const req = tx.objectStore(VAULT_META_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as VaultItemMeta[]) || [];
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        resolve(items);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveFileToMegaVault(
  file: Blob,
  name: string,
  categoryOverride?: VaultCategory
): Promise<VaultItemMeta> {
  const id = `mv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const mimeType = file.type || 'application/octet-stream';
  const category = categoryOverride ?? inferVaultCategory(mimeType, name);
  let engine: 'opfs' | 'idb' = 'idb';

  // Prefer OPFS for multi-gigabyte native-speed file persistence
  const opfsDir = await getOpfsVaultDir();
  if (opfsDir) {
    try {
      const handle = await opfsDir.getFileHandle(id, { create: true });
      if (typeof handle.createWritable === 'function') {
        const writable = await handle.createWritable();
        await writable.write(file);
        await writable.close();
        engine = 'opfs';
      }
    } catch {
      engine = 'idb';
    }
  }

  const db = await openVaultDb();
  const meta: VaultItemMeta = {
    id,
    name: name || `ملف_${Date.now()}`,
    category,
    mimeType,
    sizeBytes: file.size,
    engine,
    createdAtMs: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      engine === 'idb' ? [VAULT_META_STORE, VAULT_BLOB_STORE] : [VAULT_META_STORE],
      'readwrite'
    );
    tx.objectStore(VAULT_META_STORE).put(meta);
    if (engine === 'idb') {
      tx.objectStore(VAULT_BLOB_STORE).put(file, id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('تعذر حفظ الملف — قد تكون المساحة ممتلئة'));
  });

  return meta;
}

export async function loadVaultItemBlob(meta: VaultItemMeta): Promise<Blob | null> {
  if (meta.engine === 'opfs') {
    const opfsDir = await getOpfsVaultDir();
    if (opfsDir) {
      try {
        const handle = await opfsDir.getFileHandle(meta.id);
        return await handle.getFile();
      } catch {
        // Fallback check in IDB
      }
    }
  }

  try {
    const db = await openVaultDb();
    return await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(VAULT_BLOB_STORE, 'readonly');
      const req = tx.objectStore(VAULT_BLOB_STORE).get(meta.id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteVaultItem(meta: VaultItemMeta): Promise<void> {
  if (meta.engine === 'opfs') {
    const opfsDir = await getOpfsVaultDir();
    if (opfsDir) {
      try {
        await opfsDir.removeEntry(meta.id);
      } catch {
        // ignore missing entry
      }
    }
  }
  const db = await openVaultDb();
  await new Promise<void>((resolve) => {
    const tx = db.transaction([VAULT_META_STORE, VAULT_BLOB_STORE], 'readwrite');
    tx.objectStore(VAULT_META_STORE).delete(meta.id);
    tx.objectStore(VAULT_BLOB_STORE).delete(meta.id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function requestVaultPersistentLock(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
  return false;
}

export async function getStorageQuotaReport(): Promise<StorageQuotaReport> {
  const items = await listVaultItems();
  const byCategory: Record<VaultCategory, number> = {
    video: 0,
    book: 0,
    audio: 0,
    image: 0,
    backup: 0,
    other: 0,
  };
  let vaultUsedBytes = 0;
  for (const item of items) {
    vaultUsedBytes += item.sizeBytes || 0;
    byCategory[item.category] = (byCategory[item.category] || 0) + (item.sizeBytes || 0);
  }

  let usedBytes = vaultUsedBytes;
  let quotaBytes = 0;
  let persisted = false;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usedBytes = est.usage ?? vaultUsedBytes;
      quotaBytes = est.quota ?? 0;
    }
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    // fallback values already set
  }

  return {
    usedBytes,
    quotaBytes,
    persisted,
    opfsSupported: isOpfsAvailable(),
    vaultItemsCount: items.length,
    vaultUsedBytes,
    byCategory,
  };
}

export async function clearTemporaryBrowserCaches(): Promise<number> {
  let clearedCount = 0;
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      for (const k of keys) {
        if (k.includes('runtime') || k.includes('temp') || k.includes('media')) {
          await caches.delete(k);
          clearedCount += 1;
        }
      }
    }
  } catch {
    // ignore
  }
  return clearedCount;
}
