import type { Novel } from '../types';

/**
 * All AI-written / fabricated novels have been removed per user request.
 * Only real books fetched from live connected libraries (Hindawi, Internet Archive,
 * Foulabook, Open Library) and real user-published novels stored in Firestore are shown.
 */
export const CURATED_BROWSER_NOVELS: Novel[] = [];

export const ALL_ORIGINAL_NOVELS: Novel[] = [];

export const ORIGINAL_NOVEL_IDS = new Set<string>();

export function mergeNovelsCatalog(...lists: Array<Novel[] | undefined>): Novel[] {
  const map = new Map<string, Novel>();
  for (const list of lists) {
    if (!list) continue;
    for (const novel of list) {
      if (!map.has(novel.id)) {
        map.set(novel.id, novel);
      }
    }
  }
  return Array.from(map.values());
}
