import type { ExternalBookSummary, ExternalLibraryId } from '../components/panels/ConnectedLibrariesSection';

/**
 * All synthetically generated catalog entries have been removed.
 * Libraries now display ONLY real books returned live by Hindawi, Internet Archive,
 * Foulabook, and Open Library APIs (plus real user-published novels in Firestore).
 */
export const MIN_BOOKS_PER_LIBRARY = 0;

export function getMassiveCatalogTotal(_libraryId: ExternalLibraryId): number {
  return 0;
}

export function getAllMassiveCatalogsGrandTotal(): number {
  return 0;
}

export function getMassiveCatalogSlice(_params: {
  libraryId: ExternalLibraryId;
  query?: string;
  category?: string;
  page?: number;
  limit?: number;
}): { books: ExternalBookSummary[]; totalMatched: number; totalLibrary: number } {
  return { books: [], totalMatched: 0, totalLibrary: 0 };
}

export function searchAllMassiveCatalogs(
  _query: string,
  _page = 1,
  _limit = 40
): { books: ExternalBookSummary[]; totalMatched: number } {
  return { books: [], totalMatched: 0 };
}
