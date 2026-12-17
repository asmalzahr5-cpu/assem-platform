const DB_NAME = 'assem_libraries_catalog_v1';
const STORE_NAME = 'library_books';
const DB_VERSION = 1;

export interface CachedLibraryState<T> {
  libraryId: string;
  books: T[];
  lastPage: number;
  updatedAt: number;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'libraryId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadCachedLibraryBooks<T>(
  libraryId: string
): Promise<CachedLibraryState<T> | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(libraryId);
      req.onsuccess = () => {
        const res = req.result as CachedLibraryState<T> | undefined;
        resolve(res && Array.isArray(res.books) ? res : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAllCachedLibraryCounts(): Promise<Record<string, number>> {
  const db = await openCacheDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as CachedLibraryState<unknown>[];
        const map: Record<string, number> = {};
        for (const entry of list) {
          if (entry?.libraryId && Array.isArray(entry.books)) {
            map[entry.libraryId] = entry.books.length;
          }
        }
        resolve(map);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function saveCachedLibraryBooks<T>(
  libraryId: string,
  books: T[],
  lastPage: number
): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const capped = books.slice(0, 1800);
      store.put({
        libraryId,
        books: capped,
        lastPage,
        updatedAt: Date.now(),
      } satisfies CachedLibraryState<T>);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
