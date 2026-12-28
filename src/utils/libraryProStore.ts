import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export type BookShelfStatus = 'none' | 'reading' | 'want_to_read' | 'completed';

export interface BookUserMeta {
  bookId: string;
  title: string;
  author: string;
  source: 'local' | 'connected' | 'original';
  shelf: BookShelfStatus;
  rating: number; // 0..5
  note: string;
  lastChapterTitle?: string;
  progressPercent: number;
  updatedAtMs: number;
}

export interface LibraryCustomCollection {
  id: string;
  name: string;
  color: 'cyan' | 'amber' | 'purple' | 'emerald';
  bookIds: string[];
}

export interface LibraryProState {
  monthlyGoalBooks: number;
  bookMeta: Record<string, BookUserMeta>;
  collections: LibraryCustomCollection[];
  recentOpenedIds: string[];
}

const STORAGE_KEY = 'assem_library_pro_v1';

export const DEFAULT_LIBRARY_PRO_STATE: LibraryProState = {
  monthlyGoalBooks: 6,
  bookMeta: {},
  collections: [
    {
      id: 'col-fantasy',
      name: 'قراءات الفانتازيا والخيال',
      color: 'purple',
      bookIds: [],
    },
    {
      id: 'col-night',
      name: 'مختارات السهرة',
      color: 'amber',
      bookIds: [],
    },
  ],
  recentOpenedIds: [],
};

function sanitizeState(raw: unknown): LibraryProState {
  if (!raw || typeof raw !== 'object') return DEFAULT_LIBRARY_PRO_STATE;
  const r = raw as Partial<LibraryProState>;
  const bookMeta: Record<string, BookUserMeta> = {};
  if (r.bookMeta && typeof r.bookMeta === 'object') {
    for (const [k, val] of Object.entries(r.bookMeta)) {
      if (val && typeof val === 'object') {
        const v = val as Partial<BookUserMeta>;
        bookMeta[k] = {
          bookId: v.bookId || k,
          title: typeof v.title === 'string' ? v.title.slice(0, 200) : '',
          author: typeof v.author === 'string' ? v.author.slice(0, 120) : '',
          source:
            v.source === 'connected' || v.source === 'original'
              ? v.source
              : 'local',
          shelf:
            v.shelf === 'reading' ||
            v.shelf === 'want_to_read' ||
            v.shelf === 'completed'
              ? v.shelf
              : 'none',
          rating: typeof v.rating === 'number' ? Math.max(0, Math.min(5, v.rating)) : 0,
          note: typeof v.note === 'string' ? v.note.slice(0, 800) : '',
          lastChapterTitle:
            typeof v.lastChapterTitle === 'string'
              ? v.lastChapterTitle.slice(0, 160)
              : undefined,
          progressPercent:
            typeof v.progressPercent === 'number'
              ? Math.max(0, Math.min(100, v.progressPercent))
              : 0,
          updatedAtMs:
            typeof v.updatedAtMs === 'number' ? v.updatedAtMs : Date.now(),
        };
      }
    }
  }
  const collections = Array.isArray(r.collections)
    ? r.collections.slice(0, 20).map((c, idx) => ({
        id: typeof c?.id === 'string' ? c.id : `col-${idx}`,
        name: typeof c?.name === 'string' ? c.name.slice(0, 60) : 'مجموعة قراءة',
        color:
          c?.color === 'amber' ||
          c?.color === 'purple' ||
          c?.color === 'emerald'
            ? c.color
            : ('cyan' as const),
        bookIds: Array.isArray(c?.bookIds)
          ? c.bookIds.filter((id): id is string => typeof id === 'string').slice(0, 200)
          : [],
      }))
    : DEFAULT_LIBRARY_PRO_STATE.collections;

  const recentOpenedIds = Array.isArray(r.recentOpenedIds)
    ? r.recentOpenedIds.filter((id): id is string => typeof id === 'string').slice(0, 30)
    : [];

  return {
    monthlyGoalBooks:
      typeof r.monthlyGoalBooks === 'number'
        ? Math.max(1, Math.min(100, Math.round(r.monthlyGoalBooks)))
        : 6,
    bookMeta,
    collections,
    recentOpenedIds,
  };
}

export function loadLibraryProLocal(): LibraryProState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LIBRARY_PRO_STATE;
    return sanitizeState(JSON.parse(raw));
  } catch {
    return DEFAULT_LIBRARY_PRO_STATE;
  }
}

export function saveLibraryProLocal(state: LibraryProState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export async function syncLibraryProFromCloud(
  uid: string
): Promise<LibraryProState | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'library_pro'));
    if (!snap.exists()) return null;
    const merged = sanitizeState(snap.data());
    saveLibraryProLocal(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function saveLibraryProCloud(
  uid: string,
  state: LibraryProState
): Promise<void> {
  saveLibraryProLocal(state);
  if (!uid) return;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'library_pro'),
      {
        uid,
        monthlyGoalBooks: state.monthlyGoalBooks,
        bookMeta: state.bookMeta,
        collections: state.collections,
        recentOpenedIds: state.recentOpenedIds,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Local cache remains intact
  }
}

export async function askLibraryAiCurator(
  userPrompt: string,
  systemContext: string
): Promise<string> {
  try {
    const res = await fetch('/api/ai/chatbot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-3.5-flash-lite',
        message: `${systemContext}\n\nطلب المستخدم: ${userPrompt}`,
        history: [],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { reply?: string; text?: string };
    const text = (data.reply || data.text || '').trim();
    if (text) return text;
    throw new Error('empty reply');
  } catch {
    return 'إليك ترشيحاتي الأدبية السريعة: جرّب كتاباً في قسم الفانتازيا أو الروايات العربية الكلاسيكية، وحدد حالته كـ «أقرؤه الآن» لمتابعة تقدمك الشهري.';
  }
}
