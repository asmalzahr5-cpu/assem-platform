import {
  DEFAULT_SETTINGS,
  INITIAL_FILES,
  INITIAL_MESSAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_NOVELS,
  INITIAL_POSTS,
} from '../data/initialData';
import type {
  AppMessage,
  AppNotification,
  AppSettings,
  MediaFileItem,
  Novel,
  SavedAccountProfile,
  SocialPost,
} from '../types';

const ACCOUNTS_VAULT_KEY = 'assem_accounts_vault_v1';
const LEGACY_STORAGE_KEY = 'assem_cosmic_platform_v3';
const LEGACY_POST_IDS = new Set(['post-1', 'post-2']);
const LEGACY_FILE_IDS = new Set(['file-1', 'file-2', 'file-3']);
const LEGACY_NOTIF_IDS = new Set(['n-1', 'n-2', 'n-3']);
const LEGACY_MSG_IDS = new Set(['m-1', 'm-2']);

export interface PersistedSlotState {
  novels: Novel[];
  posts: SocialPost[];
  files: MediaFileItem[];
  bookmarks: string[];
  notifications: AppNotification[];
  messages: AppMessage[];
  settings: AppSettings;
}

export function getSlotStorageKey(slotId: string): string {
  return `assem_cosmic_state_${slotId}_v4`;
}

function sanitizeParsedState(parsed: Partial<PersistedSlotState>): PersistedSlotState {
  const cleanPosts = (parsed.posts ?? []).filter((p) => !LEGACY_POST_IDS.has(p.id));
  const cleanFiles = (parsed.files ?? []).filter((f) => !LEGACY_FILE_IDS.has(f.id));
  const cleanNotifs = (parsed.notifications ?? []).filter(
    (n) => !LEGACY_NOTIF_IDS.has(n.id)
  );
  const cleanMsgs = (parsed.messages ?? []).filter((m) => !LEGACY_MSG_IDS.has(m.id));

  // Purge old AI-written starter novels while keeping any real user-created or imported novels
  const REMOVED_AI_NOVEL_IDS = new Set([
    'warith-al-anqa',
    'asrar-al-kawn',
    'rihlat-al-amal',
    'haris-al-bawaba',
  ]);
  const mergedNovels = (parsed.novels ?? []).filter(
    (n) =>
      n &&
      !REMOVED_AI_NOVEL_IDS.has(n.id) &&
      !n.id.startsWith('curated-') &&
      !n.id.startsWith('pub-fantasy-') &&
      !n.id.startsWith('extra-fantasy-') &&
      !n.id.startsWith('fantasy-extra-') &&
      !n.id.startsWith('zikola-') &&
      !n.id.startsWith('amarita-') &&
      !n.id.startsWith('arabistan-')
  );

  return {
    novels: mergedNovels,
    posts: cleanPosts,
    files: cleanFiles,
    bookmarks: parsed.bookmarks ?? [],
    notifications: cleanNotifs,
    messages: cleanMsgs,
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
  };
}

export function loadSlotState(slotId: string): PersistedSlotState {
  try {
    const slotKey = getSlotStorageKey(slotId);
    const raw = localStorage.getItem(slotKey);
    if (raw) {
      return sanitizeParsedState(JSON.parse(raw) as Partial<PersistedSlotState>);
    }

    // One-time clean migration for the default slot from v3 storage
    if (slotId === '[DEFAULT]') {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const cleaned = sanitizeParsedState(
          JSON.parse(legacyRaw) as Partial<PersistedSlotState>
        );
        localStorage.setItem(slotKey, JSON.stringify(cleaned));
        return cleaned;
      }
    }
  } catch {
    // Fallback to clean fresh state
  }

  return {
    novels: INITIAL_NOVELS,
    posts: INITIAL_POSTS,
    files: INITIAL_FILES,
    bookmarks: [],
    notifications: INITIAL_NOTIFICATIONS,
    messages: INITIAL_MESSAGES,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function saveSlotState(slotId: string, state: PersistedSlotState): void {
  try {
    localStorage.setItem(getSlotStorageKey(slotId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSlotState(slotId: string): void {
  try {
    localStorage.removeItem(getSlotStorageKey(slotId));
    if (slotId === '[DEFAULT]') {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function loadSavedAccounts(): SavedAccountProfile[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAccountProfile[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && typeof a.slotId === 'string' && typeof a.uid === 'string')
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  } catch {
    return [];
  }
}

export function upsertSavedAccount(
  profile: SavedAccountProfile
): SavedAccountProfile[] {
  const existing = loadSavedAccounts();
  // Deduplicate by slotId or same uid
  const filtered = existing.filter(
    (a) => a.slotId !== profile.slotId && a.uid !== profile.uid
  );
  const next = [profile, ...filtered].sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  try {
    localStorage.setItem(ACCOUNTS_VAULT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function removeSavedAccount(slotId: string): SavedAccountProfile[] {
  const next = loadSavedAccounts().filter((a) => a.slotId !== slotId);
  try {
    localStorage.setItem(ACCOUNTS_VAULT_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
