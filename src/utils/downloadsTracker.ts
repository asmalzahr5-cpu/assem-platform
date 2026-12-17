import { useEffect, useState } from 'react';
import { loadLocalPdfBlob, saveLocalPdfBlob } from './mediaStorage';

export interface DownloadedFileRecord {
  id: string;
  title: string;
  author: string;
  libraryName: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'other';
  sizeBytes?: number;
  pdfUrl?: string;
  sourcePageUrl?: string;
  localBlobKey?: string;
  downloadedAtMs: number;
}

const DOWNLOADS_STORAGE_KEY = 'assem_downloaded_files_v1';
const DOWNLOADS_EVENT = 'assem-downloads-updated';

export function loadDownloadsHistory(): DownloadedFileRecord[] {
  try {
    const raw = localStorage.getItem(DOWNLOADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DownloadedFileRecord[]) : [];
  } catch {
    return [];
  }
}

function persistDownloadsHistory(list: DownloadedFileRecord[]) {
  try {
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore storage quota issues
  }
  window.dispatchEvent(new CustomEvent(DOWNLOADS_EVENT));
}

export async function recordDownloadedItem(
  entry: Omit<DownloadedFileRecord, 'id' | 'downloadedAtMs'> & { blob?: Blob | null }
): Promise<DownloadedFileRecord> {
  const existing = loadDownloadsHistory();
  const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let localBlobKey = entry.localBlobKey;

  if (entry.blob && entry.fileType === 'pdf') {
    const key = localBlobKey || `dl_pdf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const file = new File([entry.blob], entry.fileName, { type: 'application/pdf' });
    await saveLocalPdfBlob(key, file);
    localBlobKey = key;
  }

  const record: DownloadedFileRecord = {
    id,
    title: entry.title,
    author: entry.author || 'غير محدد',
    libraryName: entry.libraryName || 'المكتبة الرقمية',
    fileName: entry.fileName,
    fileType: entry.fileType,
    sizeBytes: entry.sizeBytes ?? entry.blob?.size,
    pdfUrl: entry.pdfUrl,
    sourcePageUrl: entry.sourcePageUrl,
    localBlobKey,
    downloadedAtMs: Date.now(),
  };

  // Deduplicate by same fileName + libraryName keeping freshest at top
  const filtered = existing.filter(
    (item) => !(item.fileName === record.fileName && item.libraryName === record.libraryName)
  );
  persistDownloadsHistory([record, ...filtered]);
  return record;
}

export function removeDownloadRecord(id: string) {
  const next = loadDownloadsHistory().filter((item) => item.id !== id);
  persistDownloadsHistory(next);
}

export function clearDownloadsHistory() {
  persistDownloadsHistory([]);
}

export async function resolveDownloadedPdfBlob(
  item: DownloadedFileRecord
): Promise<Blob | null> {
  if (item.localBlobKey) {
    const cached = await loadLocalPdfBlob(item.localBlobKey);
    if (cached) return cached;
  }
  if (item.pdfUrl) {
    const resp = await fetch(
      `/api/libraries/pdf?url=${encodeURIComponent(item.pdfUrl)}&title=${encodeURIComponent(
        item.title
      )}`,
      { signal: AbortSignal.timeout(45000) }
    );
    if (resp.ok) {
      const blob = await resp.blob();
      const key = `dl_pdf_${Date.now()}`;
      await saveLocalPdfBlob(key, new File([blob], item.fileName, { type: 'application/pdf' }));
      // Update record with cached key
      const list = loadDownloadsHistory().map((x) =>
        x.id === item.id ? { ...x, localBlobKey: key, sizeBytes: blob.size } : x
      );
      persistDownloadsHistory(list);
      return blob;
    }
  }
  return null;
}

export function useDownloadsHistory(): DownloadedFileRecord[] {
  const [items, setItems] = useState<DownloadedFileRecord[]>(() => loadDownloadsHistory());

  useEffect(() => {
    const refresh = () => setItems(loadDownloadsHistory());
    window.addEventListener(DOWNLOADS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(DOWNLOADS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return items;
}
