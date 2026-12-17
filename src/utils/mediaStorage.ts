export interface PreparedPostMedia {
  mediaType: 'image' | 'video' | 'pdf';
  mediaUrl?: string;
  mediaPosterUrl?: string;
  mediaName: string;
  hasLocalBlob?: boolean;
  localPreviewUrl?: string;
}

export interface SavedPdfEntry {
  key: string;
  name: string;
  size: number;
  addedAt: number;
}

const IDB_NAME = 'assem_media_vault_v1';
const IDB_STORE = 'videos';
const IDB_PDF_STORE = 'pdfs';
const IDB_FILES_STORE = 'files';

interface StoredPdfRecord {
  key: string;
  name: string;
  size: number;
  addedAt: number;
  blob: Blob;
}

export interface StoredVaultFileRecord {
  key: string;
  name: string;
  mimeType: string;
  size: number;
  addedAt: number;
  blob: Blob;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 3);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_PDF_STORE)) {
        db.createObjectStore(IDB_PDF_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(IDB_FILES_STORE)) {
        db.createObjectStore(IDB_FILES_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalMediaBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable in private browsing
  }
}

export async function loadLocalMediaUrl(key: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function deleteLocalMediaBlob(key: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function saveLocalPdfBlob(key: string, file: File): Promise<void> {
  try {
    const db = await openMediaDb();
    const record: StoredPdfRecord = {
      key,
      name: file.name,
      size: file.size,
      addedAt: Date.now(),
      blob: file,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_PDF_STORE, 'readwrite');
      tx.objectStore(IDB_PDF_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore if IndexedDB blocked
  }
}

export async function loadLocalPdfBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    const rec = await new Promise<StoredPdfRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_PDF_STORE, 'readonly');
      const req = tx.objectStore(IDB_PDF_STORE).get(key);
      req.onsuccess = () => resolve(req.result as StoredPdfRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec?.blob ?? null;
  } catch {
    return null;
  }
}

export async function loadLocalPdfUrl(key: string): Promise<string | null> {
  const blob = await loadLocalPdfBlob(key);
  if (!blob) return null;
  return URL.createObjectURL(
    blob.type === 'application/pdf'
      ? blob
      : new Blob([blob], { type: 'application/pdf' })
  );
}

export async function listSavedPdfs(): Promise<SavedPdfEntry[]> {
  try {
    const db = await openMediaDb();
    const items = await new Promise<StoredPdfRecord[]>((resolve, reject) => {
      const tx = db.transaction(IDB_PDF_STORE, 'readonly');
      const req = tx.objectStore(IDB_PDF_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredPdfRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items
      .map(({ key, name, size, addedAt }) => ({ key, name, size, addedAt }))
      .sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

export async function deleteLocalPdfBlob(key: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_PDF_STORE, 'readwrite');
      tx.objectStore(IDB_PDF_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function saveLocalVaultFile(key: string, file: File): Promise<void> {
  try {
    const db = await openMediaDb();
    const record: StoredVaultFileRecord = {
      key,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      addedAt: Date.now(),
      blob: file,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_FILES_STORE, 'readwrite');
      tx.objectStore(IDB_FILES_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore if IndexedDB blocked
  }
}

export async function loadLocalVaultFile(
  key: string
): Promise<StoredVaultFileRecord | null> {
  try {
    const db = await openMediaDb();
    const rec = await new Promise<StoredVaultFileRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_FILES_STORE, 'readonly');
      const req = tx.objectStore(IDB_FILES_STORE).get(key);
      req.onsuccess = () => resolve(req.result as StoredVaultFileRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec ?? null;
  } catch {
    return null;
  }
}

export async function deleteLocalVaultFile(key: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_FILES_STORE, 'readwrite');
      tx.objectStore(IDB_FILES_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export function compressImageFile(
  file: File,
  maxDim = 900,
  maxLength = 220000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }

        let currentW = w;
        let currentH = h;
        let quality = 0.84;
        let dataUrl = '';

        for (let attempt = 0; attempt < 5; attempt++) {
          canvas.width = currentW;
          canvas.height = currentH;
          ctx.clearRect(0, 0, currentW, currentH);
          ctx.drawImage(img, 0, 0, currentW, currentH);
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length <= maxLength) break;
          quality = Math.max(0.45, quality - 0.12);
          currentW = Math.round(currentW * 0.82);
          currentH = Math.round(currentH * 0.82);
        }

        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Failed reading blob'));
    r.readAsDataURL(blob);
  });
}

function extractVideoPoster(objectUrl: string): Promise<string> {
  return new Promise((resolve) => {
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
      resolve(poster);
    };

    const timer = window.setTimeout(() => finish(''), 3500);

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.4, (video.duration || 1) / 3);
      } catch {
        // Fallback draw immediately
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
          finish(poster.length <= 120000 ? poster : '');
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

export async function prepareMediaForPost(
  file: File,
  postId: string
): Promise<PreparedPostMedia> {
  const cleanName = file.name.slice(0, 160);
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const objectUrl = URL.createObjectURL(file);
    await saveLocalMediaBlob(postId, file);
    await saveLocalPdfBlob(postId, file);
    if (file.size <= 440 * 1024) {
      try {
        const dataUrl = await readBlobAsDataUrl(file);
        if (dataUrl.length <= 630000) {
          URL.revokeObjectURL(objectUrl);
          return {
            mediaType: 'pdf',
            mediaUrl: dataUrl,
            mediaName: cleanName,
            hasLocalBlob: true,
            localPreviewUrl: dataUrl,
          };
        }
      } catch {
        // Fallback to IndexedDB blob below
      }
    }
    return {
      mediaType: 'pdf',
      mediaName: cleanName,
      hasLocalBlob: true,
      localPreviewUrl: objectUrl,
    };
  }

  if (file.type.startsWith('image/')) {
    const compressed = await compressImageFile(file, 960, 260000);
    return {
      mediaType: 'image',
      mediaUrl: compressed,
      mediaName: cleanName,
      localPreviewUrl: compressed,
    };
  }

  // Video upload: extract thumbnail poster for feed card, sync small clips (<380KB) via Firestore
  // and store larger device videos in IndexedDB keyed by postId for persistent smooth playback
  const objectUrl = URL.createObjectURL(file);
  const posterUrl = await extractVideoPoster(objectUrl);

  if (file.size <= 380 * 1024) {
    try {
      const dataUrl = await readBlobAsDataUrl(file);
      if (dataUrl.length <= 630000) {
        URL.revokeObjectURL(objectUrl);
        return {
          mediaType: 'video',
          mediaUrl: dataUrl,
          mediaPosterUrl: posterUrl || undefined,
          mediaName: cleanName,
          localPreviewUrl: dataUrl,
        };
      }
    } catch {
      // Fallback to IndexedDB below
    }
  }

  await saveLocalMediaBlob(postId, file);
  return {
    mediaType: 'video',
    mediaPosterUrl: posterUrl || undefined,
    mediaName: cleanName,
    hasLocalBlob: true,
    localPreviewUrl: objectUrl,
  };
}
