import type { GoogleGenAI } from '@google/genai';

export type ExternalLibraryId =
  | 'kotobati'
  | 'noorbook'
  | 'foulabook'
  | 'hindawi_archive'
  | 'archive_novels'
  | 'archive_books';

export interface ExternalBookSummary {
  id: string;
  libraryId: ExternalLibraryId;
  title: string;
  author: string;
  category: string;
  pages?: number;
  language: string;
  tagline: string;
  coverUrl?: string;
  coverTheme: 'phoenix' | 'cosmos' | 'hope' | 'portal';
  pdfUrl: string;
  sourcePageUrl: string;
  downloadsCount?: number;
}

export interface LibraryCatalogResponse {
  books: ExternalBookSummary[];
  thinkingNote?: string;
}

interface SearchIntentAnalysis {
  intentType: 'book' | 'author' | 'topic';
  canonicalTitle: string;
  authorName: string;
  searchTerms: string[];
  thinkingNote: string;
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

interface CatalogCacheEntry {
  ts: number;
  books: ExternalBookSummary[];
  thinkingNote?: string;
}

const CATALOG_CACHE = new Map<string, CatalogCacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;
const IA_PDF_URL_CACHE = new Map<string, { url: string; ts: number }>();
const IA_PDF_CACHE_TTL_MS = 60 * 60 * 1000;

const FANTASY_POPULAR_ARCHIVE_EXPR =
  'mediatype:texts AND NOT language:urd AND NOT language:fas AND (format:"Text PDF" OR format:"Image Container PDF") AND title:("أرض زيكولا" OR "أماريتا" OR "بساتين عربستان" OR "خوف" OR "زوجتي من الجن" OR "أنتيخريستوس" OR "قواعد جارتين" OR "ما وراء الطبيعة" OR "يوتوبيا" OR "الفيل الأزرق" OR "وادي الذئاب المنسية")';

const ARCHIVE_CLEAN_ARABIC_FILTER =
  'mediatype:texts AND language:ara AND NOT language:urd AND NOT language:fas AND (format:"Text PDF" OR format:"Image Container PDF")';

const ROTATING_FOULA_SLUGS = [
  'الأدب-العربي',
  'الأدب-العالمي',
  'غرائب-وأساطير',
  'كتب-الفلسفة',
  'تاريخ-وجغرافيا',
  'إقتصاد-وأعمال',
  'العلوم-والطبيعة',
  'بيوغرافيا-ومذكرات',
  'صحة-وطب',
  'علوم-إجتماعية',
  'كتب-دينية',
  'كتب-سياسية',
  'كتب-أطفال',
];

function decodeEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeArabicForMatch(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function stripBookSearchPrefixes(raw: string): string {
  return raw
    .replace(/[«»"'؟?]/g, ' ')
    .replace(
      /^(?:أريد|اريد|ابحث عن|أبحث عن|هات|اعطني|أعطني|تحميل|قراءة|مؤلفات|أعمال|اعمال|كتب|كتاب|رواية|روايه|قصة|قصه|ديوان)\s+/gi,
      ''
    )
    .replace(/^(?:للكاتب|للمؤلف|تأليف|بقلم)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanFoulaTitle(raw: string): string {
  return decodeEntities(raw)
    .replace(/^تحميل\s+كتاب\s+/i, '')
    .replace(/^تحميل\s+رواية\s+/i, '')
    .replace(/\s+pdf$/i, '')
    .replace(/\s+تأليف\s+.*$/i, '')
    .trim();
}

function cleanArchiveTitle(raw: string): string {
  return decodeEntities(raw)
    .replace(/^copy\s+of\s+/i, '')
    .replace(/^تحميل\s+(?:كتاب|رواية)\s+/i, '')
    .replace(/^مكتبة\s+نور\s*[-–:|]?\s*/i, '')
    .replace(/\s*[-–|]\s*Noor[- ]Book.*$/i, '')
    .replace(/\s*[-–|]\s*كتوباتي.*$/i, '')
    .replace(/\s*[-–|]\s*فولة\s*بوك.*$/i, '')
    .replace(/\s+PDF$/i, '')
    .replace(/_/g, ' ')
    .trim();
}

function normalizeBookCategory(rawCategory: string, title = ''): string {
  const rawClean = decodeEntities(rawCategory).trim();
  const exactCleanMap: Record<string, string> = {
    'الأدب العربي': 'الأدب العربي',
    'الأدب العالمي': 'الأدب العالمي',
    'غرائب وأساطير': 'غرائب وأساطير',
    'تاريخ وجغرافيا': 'التاريخ والجغرافيا',
    'إقتصاد وأعمال': 'الاقتصاد والأعمال',
    'كتب الفلسفة': 'الفلسفة وعلم النفس',
    'العلوم والطبيعة': 'العلوم والتقنية',
    'كتب دينية': 'العلوم الإسلامية',
    'علوم إسلامية': 'العلوم الإسلامية',
    'صحة وطب': 'الصحة والطب',
    'بيوغرافيا ومذكرات': 'السير والمذكرات',
    'علوم إجتماعية': 'العلوم الاجتماعية',
    'كتب سياسية': 'السياسة والقانون',
    'كتب أطفال': 'كتب الأطفال والناشئة',
  };
  if (exactCleanMap[rawClean]) return exactCleanMap[rawClean];

  const combined = `${rawCategory} ${title}`.toLowerCase();

  if (/رواي|novel|fiction|حكاي|قصص|قصه|قصة|خراف|أساطير|اساطير|فانتازيا/.test(combined)) {
    if (/عالم|مترجم|أجنب|ديستويفسكي|تولستوي|أجاثا|أورويل|كافكا|ماركيز/.test(combined)) {
      return 'الأدب العالمي والروايات';
    }
    return 'الروايات والقصص';
  }
  if (/أدب|ادب|شعر|ديوان|بلاغة|نثر|لغة|نحو|معجم|قاموس/.test(combined)) {
    return 'الأدب واللغة';
  }
  if (/تاريخ|حضار|سيرة|مذكرات|جغراف|عثمان|أندلس|تراث|history|biography/.test(combined)) {
    return 'التاريخ والجغرافيا';
  }
  if (/قرآن|حديث|فقه|عقيدة|إسلام|اسلام|تفسير|دين|سيرة نبوية|تصوف/.test(combined)) {
    return 'العلوم الإسلامية';
  }
  if (/فلسف|منطق|فكر|اجتماع|علم نفس|نفس|تربية|philosophy|psychology/.test(combined)) {
    return 'الفلسفة وعلم النفس';
  }
  if (/تطوير|تنمية|إدارة|اقتصاد|أعمال|تجارة|نجاح|عادات|قيادة|business|finance|economics/.test(combined)) {
    return 'الاقتصاد والأعمال';
  }
  if (/برمجة|حاسوب|تقنية|فيزياء|كيمياء|رياضيات|طب|صحة|علوم|فلك|science|physics|computer/.test(combined)) {
    return 'العلوم والتقنية';
  }
  if (/سياس|قانون|دول|إعلام|صحافة|politics|law/.test(combined)) {
    return 'السياسة والقانون';
  }
  if (/أطفال|ناشئة|شباب|children/.test(combined)) {
    return 'كتب الأطفال والناشئة';
  }

  return 'كتب ثقافية متنوعة';
}

async function runInBatches<T, R>(
  items: T[],
  batchSize: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const chunk = await Promise.all(
      slice.map((item, localIdx) => worker(item, i + localIdx))
    );
    results.push(...chunk);
  }
  return results;
}

function isolateFoulaMainSection(html: string): string {
  let clean = html
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

  const cutoffMarkers = [
    'كُتب ينصح بقراءتها',
    'كتب ينصح بقراءتها',
    'قد يعجبك أيضاً',
    'كتب ذات صلة',
  ];
  for (const marker of cutoffMarkers) {
    const idx = clean.indexOf(marker);
    if (idx !== -1) {
      clean = clean.slice(0, idx);
    }
  }
  return clean;
}

async function scrapeFoulaBookListUrls(listUrl: string): Promise<string[]> {
  try {
    const r = await fetch(listUrl, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'ar,en;q=0.9' },
      signal: AbortSignal.timeout(7500),
    });
    if (!r.ok) return [];
    const rawHtml = await r.text();
    const html = isolateFoulaMainSection(rawHtml);

    const urls: string[] = [];
    const linkPattern = /(?:https:\/\/foulabook\.com)?(\/ar\/book\/[^"'\s<>#]+)/gi;
    let match: RegExpExecArray | null;
    while ((match = linkPattern.exec(html)) !== null) {
      const full = `https://foulabook.com${match[1]}`;
      try {
        urls.push(encodeURI(decodeURIComponent(full)));
      } catch {
        urls.push(full);
      }
    }
    return [...new Set(urls)];
  } catch {
    return [];
  }
}

async function fetchFoulaBookDetails(
  urls: string[],
  targetLibraryId: ExternalLibraryId,
  limit = 28
): Promise<ExternalBookSummary[]> {
  const uniqueUrls = [...new Set(urls)].slice(0, limit);
  if (uniqueUrls.length === 0) return [];

  const themes: Array<'phoenix' | 'cosmos' | 'hope' | 'portal'> = [
    'phoenix',
    'cosmos',
    'hope',
    'portal',
  ];

  const details = await runInBatches(
    uniqueUrls,
    12,
    async (bookUrl, idx): Promise<ExternalBookSummary | null> => {
      try {
        const br = await fetch(bookUrl, {
          headers: { 'User-Agent': UA, 'Accept-Language': 'ar,en;q=0.9' },
          signal: AbortSignal.timeout(4800),
        });
        if (!br.ok) return null;
        const bh = await br.text();

        const dlId = bh.match(/foulabook\.com\/book\/downloading\/(\d+)/i)?.[1];
        if (!dlId) return null;

        const h1Raw =
          bh.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '') ||
          bh.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1] ||
          '';
        const title = cleanFoulaTitle(h1Raw);
        if (!title) return null;

        const authorMatch = bh.match(
          /href="(?:https:\/\/foulabook\.com)?\/ar\/author\/[^"]+"[^>]*>([^<]+)</i
        )?.[1];
        const author = decodeEntities(authorMatch || 'مؤلف عربي');

        const catMatch = bh.match(
          /href="(?:https:\/\/foulabook\.com)?\/ar\/books\/[^"]+"[^>]*>([^<]+)</i
        )?.[1];
        const category = normalizeBookCategory(decodeEntities(catMatch || ''), title);

        const rawOgImg =
          bh.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1] || '';
        const coverUrl = rawOgImg
          ? rawOgImg.startsWith('http')
            ? rawOgImg
            : `https://foulabook.com${rawOgImg.startsWith('/') ? '' : '/'}${rawOgImg}`
          : undefined;

        const ogDesc =
          bh.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1] || '';
        const pagesMatch = bh.match(/(\d{2,4})\s*(?:صفحة|ص)/)?.[1];

        return {
          id: `${targetLibraryId}-foula-${dlId}`,
          libraryId: targetLibraryId,
          title,
          author,
          category,
          pages: pagesMatch ? Number(pagesMatch) : undefined,
          language: /[\u0600-\u06FF]/.test(title) ? 'العربية' : 'عالمي',
          tagline:
            decodeEntities(ogDesc).slice(0, 165) ||
            `${title} — نسخة PDF أصلية متاحة للقراءة والتنزيل المباشر.`,
          coverUrl,
          coverTheme: themes[idx % themes.length],
          pdfUrl: `https://foulabook.com/book/downloading/${dlId}`,
          sourcePageUrl: bookUrl,
        };
      } catch {
        return null;
      }
    }
  );

  return details.filter((b): b is ExternalBookSummary => b !== null);
}

export async function resolveArchiveIdentifierPdfUrl(
  ident: string
): Promise<string | null> {
  const cleanIdent = ident.trim();
  if (!cleanIdent) return null;

  const cached = IA_PDF_URL_CACHE.get(cleanIdent);
  if (cached && Date.now() - cached.ts < IA_PDF_CACHE_TTL_MS) {
    return cached.url;
  }

  try {
    const metaResp = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(cleanIdent)}/files`,
      {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(6500),
      }
    );
    if (!metaResp.ok) return null;
    const metaData = (await metaResp.json()) as {
      result?: Array<{ name?: string; format?: string; size?: string }>;
    };
    const files = metaData.result ?? [];
    const pdfCandidates = files.filter(
      (f) => f.name && /\.pdf$/i.test(f.name) && Number(f.size || 0) > 6000
    );
    if (pdfCandidates.length === 0) return null;

    const pdfFile =
      pdfCandidates.find(
        (f) =>
          f.name &&
          !/^_text\.pdf$/i.test(f.name) &&
          !/_bw\.pdf$/i.test(f.name) &&
          Number(f.size || 0) > 35000
      ) ||
      pdfCandidates.find((f) => f.name && !/^_text\.pdf$/i.test(f.name)) ||
      pdfCandidates[0];

    if (!pdfFile?.name) return null;

    const encodedFile = pdfFile.name
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

    const resolved = `https://archive.org/download/${encodeURIComponent(cleanIdent)}/${encodedFile}`;
    IA_PDF_URL_CACHE.set(cleanIdent, { url: resolved, ts: Date.now() });
    return resolved;
  } catch {
    return null;
  }
}

function isCleanArchiveTitle(title: string): boolean {
  if (!title || title.length < 3) return false;
  if (/^[A-Z0-9_-]{2,14}$/i.test(title)) return false;
  if (/^(WAQ|NCT|Dars\s+E|Copy\s+of)/i.test(title)) return false;
  return true;
}

async function resolveArchivePdfBook(
  doc: {
    identifier?: string;
    title?: string | string[];
    creator?: string | string[];
    downloads?: number;
    subject?: string | string[];
    description?: string | string[];
  },
  libraryId: ExternalLibraryId,
  idx: number
): Promise<ExternalBookSummary | null> {
  const ident = doc.identifier?.trim();
  if (!ident) return null;

  try {
    const rawTitle = Array.isArray(doc.title) ? doc.title[0] : doc.title;
    const title = cleanArchiveTitle(rawTitle || ident);
    if (!isCleanArchiveTitle(title)) return null;

    const pdfUrl = await resolveArchiveIdentifierPdfUrl(ident);
    if (!pdfUrl) return null;

    const rawCreator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
    const author =
      decodeEntities(rawCreator || '').slice(0, 70) || 'مؤلف موثق في المكتبة';
    const rawSubj = Array.isArray(doc.subject)
      ? doc.subject.join(' , ')
      : doc.subject || '';
    const rawDesc = Array.isArray(doc.description)
      ? doc.description[0]
      : doc.description || '';

    const category = normalizeBookCategory(rawSubj, title);
    const themes: Array<'phoenix' | 'cosmos' | 'hope' | 'portal'> = [
      'cosmos',
      'phoenix',
      'portal',
      'hope',
    ];

    return {
      id: `ia-${libraryId}-${ident}`,
      libraryId,
      title,
      author,
      category,
      language: /[\u0600-\u06FF]/.test(title) ? 'العربية' : 'عالمي',
      tagline:
        decodeEntities(rawDesc.replace(/<[^>]+>/g, ' ')).slice(0, 165) ||
        `كتاب حقيقي متاح للقراءة الفورية والتنزيل المباشر بصيغة PDF`,
      coverUrl: `https://archive.org/services/img/${encodeURIComponent(ident)}`,
      coverTheme: themes[idx % themes.length],
      pdfUrl,
      sourcePageUrl: `https://archive.org/details/${encodeURIComponent(ident)}`,
      downloadsCount: Number(doc.downloads || 0),
    };
  } catch {
    return null;
  }
}

async function fetchArchiveBulkFast(
  libraryId: ExternalLibraryId,
  baseFilter: string,
  rows = 130,
  page = 1,
  useRelevanceSort = false
): Promise<ExternalBookSummary[]> {
  try {
    const fetchRows = Math.min(200, Math.max(20, Math.round(rows * 1.25)));
    const sortParam = useRelevanceSort ? '' : '&sort[]=downloads+desc';
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      baseFilter
    )}&fl[]=identifier,title,creator,downloads,subject,description${sortParam}&rows=${fetchRows}&page=${page}&output=json`;

    const r = await fetch(searchUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(11000),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      response?: {
        docs?: Array<{
          identifier?: string;
          title?: string | string[];
          creator?: string | string[];
          downloads?: number;
          subject?: string | string[];
          description?: string | string[];
        }>;
      };
    };

    const docs = data.response?.docs ?? [];
    const themes: Array<'phoenix' | 'cosmos' | 'hope' | 'portal'> = [
      'cosmos',
      'phoenix',
      'portal',
      'hope',
    ];
    const seenTitles = new Set<string>();
    const results: ExternalBookSummary[] = [];

    docs.forEach((doc, idx) => {
      const ident = doc.identifier?.trim();
      if (!ident) return;
      const rawTitle = Array.isArray(doc.title) ? doc.title[0] : doc.title;
      const title = cleanArchiveTitle(rawTitle || ident);
      if (!isCleanArchiveTitle(title)) return;
      if (!/[\u0600-\u06FF]{3,}/.test(title) && !/[a-zA-Z]{4,}/.test(title)) return;

      const key = normalizeArabicForMatch(title);
      if (!key || seenTitles.has(key)) return;
      seenTitles.add(key);

      const rawCreator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
      const author =
        decodeEntities(rawCreator || '').slice(0, 70) || 'مؤلف موثق في المكتبة';
      const rawSubj = Array.isArray(doc.subject)
        ? doc.subject.join(' , ')
        : doc.subject || '';
      const rawDesc = Array.isArray(doc.description)
        ? doc.description[0]
        : doc.description || '';

      results.push({
        id: `ia-${libraryId}-${ident}`,
        libraryId,
        title,
        author,
        category: normalizeBookCategory(rawSubj, title),
        language: /[\u0600-\u06FF]/.test(title) ? 'العربية' : 'عالمي',
        tagline:
          decodeEntities(rawDesc.replace(/<[^>]+>/g, ' ')).slice(0, 165) ||
          'رواية وكتاب حقيقي بصيغة PDF متاح للقراءة والتنزيل المباشر.',
        coverUrl: `https://archive.org/services/img/${encodeURIComponent(ident)}`,
        coverTheme: themes[idx % themes.length],
        pdfUrl: `https://archive.org/details/${encodeURIComponent(ident)}`,
        sourcePageUrl: `https://archive.org/details/${encodeURIComponent(ident)}`,
        downloadsCount: Number(doc.downloads || 0),
      });
    });

    return results.slice(0, rows);
  } catch {
    return [];
  }
}

async function fetchArchiveCatalog(
  libraryId: ExternalLibraryId,
  query: string,
  baseFilter: string,
  rows = 34,
  page = 1,
  useRelevanceSort = false
): Promise<ExternalBookSummary[]> {
  const cleanQ = query.trim();
  const fullQuery = cleanQ ? `${baseFilter} AND (${cleanQ})` : baseFilter;

  // For bulk pulls (rows > 32), resolve dynamically on read/download so 120+ books load in ~1.2s
  if (rows > 32) {
    return fetchArchiveBulkFast(libraryId, fullQuery, rows, page, useRelevanceSort);
  }

  try {
    const sortParam = useRelevanceSort ? '' : '&sort[]=downloads+desc';

    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      fullQuery
    )}&fl[]=identifier,title,creator,downloads,subject,description${sortParam}&rows=${rows}&page=${page}&output=json`;

    const r = await fetch(searchUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(11000),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      response?: {
        docs?: Array<{
          identifier?: string;
          title?: string | string[];
          creator?: string | string[];
          downloads?: number;
          subject?: string | string[];
          description?: string | string[];
        }>;
      };
    };

    const docs = data.response?.docs ?? [];
    const resolved = await runInBatches(docs, 20, (doc, idx) =>
      resolveArchivePdfBook(doc, libraryId, idx)
    );

    const seenTitles = new Set<string>();
    return resolved.filter((b): b is ExternalBookSummary => {
      if (!b) return false;
      const key = normalizeArabicForMatch(b.title);
      if (!key || seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    });
  } catch {
    return [];
  }
}

async function searchOpenLibraryPdfBooks(
  query: string,
  libraryId: ExternalLibraryId,
  page = 1,
  limit = 12
): Promise<ExternalBookSummary[]> {
  const clean = query.trim();
  if (!clean) return [];
  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
      clean
    )}&fields=key,title,author_name,ia,subject,edition_count&limit=20&page=${page}`;
    const r = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(7000),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      docs?: Array<{
        title?: string;
        author_name?: string[];
        ia?: string[];
        subject?: string[];
        edition_count?: number;
      }>;
    };

    const withIa = (data.docs ?? [])
      .filter((d) => Array.isArray(d.ia) && d.ia.length > 0 && d.title)
      .slice(0, limit);

    if (withIa.length === 0) return [];

    const resolved = await runInBatches(withIa, 6, (d, idx) =>
      resolveArchivePdfBook(
        {
          identifier: d.ia![0],
          title: d.title,
          creator: d.author_name?.[0],
          subject: d.subject?.slice(0, 4),
          downloads: (d.edition_count || 1) * 50,
        },
        libraryId,
        idx
      )
    );
    return resolved.filter((b): b is ExternalBookSummary => b !== null);
  } catch {
    return [];
  }
}

function buildArchiveTokenLucene(rawTerm: string): string {
  const clean = rawTerm
    .replace(/["'():~*+?\\[\]{}!^]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  const tokens = clean.split(' ').filter((t) => t.length >= 2).slice(0, 6);
  if (tokens.length === 0) return '';
  if (tokens.length === 1) {
    return `(title:"${tokens[0]}" OR creator:"${tokens[0]}" OR "${tokens[0]}")`;
  }
  const andExpr = tokens.map((t) => `+${t}`).join(' ');
  const titleAndExpr = tokens.map((t) => `title:${t}`).join(' AND ');
  return `(title:"${clean}" OR creator:"${clean}" OR (${titleAndExpr}) OR (${andExpr}))`;
}

async function analyzeBookSearchQuery(
  ai: GoogleGenAI | null,
  rawQuery: string
): Promise<SearchIntentAnalysis> {
  const clean = rawQuery.trim();
  const stripped = stripBookSearchPrefixes(clean) || clean;
  const noAl = stripped.replace(/(?:^|\s)ال([^\s]+)/g, ' $1').replace(/\s+/g, ' ').trim();
  const fallbackTerms = [...new Set([stripped, clean, noAl].filter((s) => s.length >= 2))];

  const defaultResult: SearchIntentAnalysis = {
    intentType: 'book',
    canonicalTitle: stripped,
    authorName: '',
    searchTerms: fallbackTerms,
    thinkingNote: `جارٍ البحث العميق وسحب النسخ الحقيقية المطابقة لـ «${stripped}» بصيغة PDF...`,
  };

  if (!ai || clean.length < 2) return defaultResult;

  try {
    const resp = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `المستخدم يبحث في مكتبة كتب عربية وعالمية عن: "${clean}"
حلل طلب المستخدم بدقة لمساعدة محرك البحث على إيجاد الكتاب أو الرواية أو المؤلف الحقيقي بصيغة PDF.
أعد JSON فقط بهذه الحقول:
{
  "intentType": "book" | "author" | "topic",
  "canonicalTitle": "الاسم الرسمي الدقيق للكتاب إذا كان معروفاً وإلا فارغ",
  "authorName": "اسم المؤلف الكامل بالعربية أو لغته الأصلية إذا كان معروفاً وإلا فارغ",
  "searchTerms": ["3 إلى 5 صيغ بحث دقيقة: العنوان العربي، عنوان بدون تشكيل، اسم المؤلف، والترجمة الإنجليزية للكتاب أو المؤلف إن كان عالمياً مترجماً مثل Rich Dad Poor Dad أو Robert Kiyosaki أو Atomic Habits"],
  "thinkingNote": "جملة عربية مختصرة وودودة توضح ما تم التعرف عليه أثناء السحب"
}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.15,
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Search intent timeout')), 4500)
      ),
    ]);

    const rawJson = resp.text?.trim();
    if (!rawJson) return defaultResult;
    const parsed = JSON.parse(rawJson) as Partial<SearchIntentAnalysis>;

    const terms = [
      stripped,
      ...(Array.isArray(parsed.searchTerms) ? parsed.searchTerms : []),
      parsed.canonicalTitle || '',
      parsed.authorName || '',
      noAl,
    ]
      .map((s) => String(s || '').trim())
      .filter((s) => s.length >= 2);

    return {
      intentType:
        parsed.intentType === 'author' || parsed.intentType === 'topic'
          ? parsed.intentType
          : 'book',
      canonicalTitle: String(parsed.canonicalTitle || '').trim(),
      authorName: String(parsed.authorName || '').trim(),
      searchTerms: [...new Set(terms)].slice(0, 5),
      thinkingNote:
        String(parsed.thinkingNote || '').trim() || defaultResult.thinkingNote,
    };
  } catch {
    return defaultResult;
  }
}

function scoreBookRelevance(
  book: ExternalBookSummary,
  rawQuery: string,
  intent: SearchIntentAnalysis
): number {
  const normTitle = normalizeArabicForMatch(book.title);
  const normAuthor = normalizeArabicForMatch(book.author);
  const normRaw = normalizeArabicForMatch(stripBookSearchPrefixes(rawQuery) || rawQuery);
  const normCanon = normalizeArabicForMatch(intent.canonicalTitle);
  const normIntentAuthor = normalizeArabicForMatch(intent.authorName);

  let score = 0;

  if (normRaw) {
    if (normTitle === normRaw) score += 1500;
    else if (normTitle.startsWith(normRaw)) score += 950;
    else if (normTitle.includes(normRaw)) score += 720;

    if (normAuthor === normRaw) score += 1100;
    else if (normAuthor.includes(normRaw)) score += 680;
  }

  if (normCanon && normCanon !== normRaw) {
    if (normTitle === normCanon) score += 1200;
    else if (normTitle.includes(normCanon)) score += 640;
  }

  if (normIntentAuthor && normIntentAuthor !== normRaw) {
    if (normAuthor.includes(normIntentAuthor)) score += 580;
    else if (normTitle.includes(normIntentAuthor)) score += 280;
  }

  const queryTokens = (normRaw || normCanon)
    .split(' ')
    .filter((t) => t.length >= 2);
  if (queryTokens.length > 0) {
    const combined = `${normTitle} ${normAuthor}`;
    let matchedCount = 0;
    for (const tok of queryTokens) {
      if (combined.includes(tok)) matchedCount++;
    }
    if (matchedCount === queryTokens.length) {
      score += 460;
    } else if (matchedCount > 0) {
      score += Math.round((matchedCount / queryTokens.length) * 280);
    }
  }

  for (const term of intent.searchTerms) {
    const nt = normalizeArabicForMatch(term);
    if (!nt || nt === normRaw) continue;
    if (normTitle === nt) score += 750;
    else if (normTitle.includes(nt) || normAuthor.includes(nt)) score += 240;
    else {
      const subTokens = nt.split(' ').filter((t) => t.length >= 3);
      if (subTokens.length > 1 && subTokens.every((t) => `${normTitle} ${normAuthor}`.includes(t))) {
        score += 220;
      }
    }
  }

  if (book.downloadsCount && book.downloadsCount > 0) {
    score += Math.min(45, Math.round(Math.log10(book.downloadsCount + 1) * 10));
  }

  return score;
}

function deduplicateBooks(items: ExternalBookSummary[]): ExternalBookSummary[] {
  const seenTitles = new Set<string>();
  const seenUrls = new Set<string>();
  return items.filter((b) => {
    const titleKey = normalizeArabicForMatch(b.title);
    const urlKey = b.pdfUrl.trim().toLowerCase();
    if (!titleKey || seenTitles.has(titleKey) || seenUrls.has(urlKey)) return false;
    seenTitles.add(titleKey);
    seenUrls.add(urlKey);
    return true;
  });
}

async function searchRealBooksSmart(
  targetLibraryId: ExternalLibraryId,
  rawQuery: string,
  ai: GoogleGenAI | null,
  page = 1,
  limit = 32,
  globalSearch = false
): Promise<LibraryCatalogResponse> {
  const cleanQ = rawQuery.trim();
  const intent = await analyzeBookSearchQuery(ai, cleanQ);

  const primarySearch = stripBookSearchPrefixes(cleanQ) || cleanQ;
  const foulaQueries = [
    ...new Set(
      [primarySearch, intent.canonicalTitle, intent.authorName, ...intent.searchTerms].filter(
        (q) => q.length >= 2
      )
    ),
  ].slice(0, 4);

  const archiveTitleParts = foulaQueries
    .map(buildArchiveTokenLucene)
    .filter(Boolean);

  const strictArchiveQuery = `mediatype:texts AND (${
    buildArchiveTokenLucene(primarySearch) || `"${primarySearch}"`
  })`;
  const broadArchiveQuery = `mediatype:texts AND (${archiveTitleParts.join(' OR ')})`;

  const latinOrPrimary =
    foulaQueries.find((t) => /[a-zA-Z]{3,}/.test(t)) || intent.canonicalTitle || primarySearch;

  const [foulaUrlBatches, archiveTargeted, archiveBroad, openLibBooks] = await Promise.all([
    Promise.all(
      foulaQueries.map((fq) =>
        scrapeFoulaBookListUrls(
          `https://foulabook.com/ar/search?q=${encodeURIComponent(fq)}${
            page > 1 ? `&page=${page}` : ''
          }`
        )
      )
    ),
    fetchArchiveCatalog(
      globalSearch ? 'noorbook' : targetLibraryId,
      '',
      strictArchiveQuery,
      16,
      page,
      true
    ),
    broadArchiveQuery !== strictArchiveQuery
      ? fetchArchiveCatalog(
          globalSearch ? 'archive_books' : targetLibraryId,
          '',
          broadArchiveQuery,
          16,
          page,
          false
        )
      : Promise.resolve([]),
    searchOpenLibraryPdfBooks(
      latinOrPrimary,
      globalSearch ? 'archive_books' : targetLibraryId,
      page,
      6
    ),
  ]);

  const allFoulaUrls = [...new Set(foulaUrlBatches.flat())];
  const foulaBooks = await fetchFoulaBookDetails(
    allFoulaUrls,
    globalSearch ? 'foulabook' : targetLibraryId,
    18
  );

  let merged = deduplicateBooks([
    ...foulaBooks,
    ...archiveTargeted,
    ...archiveBroad,
    ...openLibBooks,
  ]);

  if (merged.length === 0) {
    const keyTokens = primarySearch
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !/^(في|من|على|عن|الى|إلى|مع|أو|و)$/.test(t))
      .slice(0, 3);

    if (keyTokens.length > 0) {
      const tokenLucene = keyTokens.map((t) => `(title:"${t}" OR creator:"${t}" OR "${t}")`).join(' AND ');
      const [tokFoulaUrls, tokArchive] = await Promise.all([
        scrapeFoulaBookListUrls(
          `https://foulabook.com/ar/search?q=${encodeURIComponent(keyTokens.slice(0, 2).join(' '))}`
        ),
        fetchArchiveCatalog(
          globalSearch ? 'kotobati' : targetLibraryId,
          '',
          `mediatype:texts AND (${tokenLucene})`,
          24,
          1,
          true
        ),
      ]);
      const tokFoulaBooks = await fetchFoulaBookDetails(
        tokFoulaUrls,
        globalSearch ? 'foulabook' : targetLibraryId,
        20
      );
      merged = deduplicateBooks([...tokFoulaBooks, ...tokArchive]);
    }
  }

  const ranked = merged
    .map((book) => ({
      book,
      score: scoreBookRelevance(book, cleanQ, intent),
    }))
    .filter((entry) => entry.score >= 80 || merged.length <= 8)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.book)
    .slice(0, limit);

  const finalBooks = ranked.length > 0 ? ranked : merged.slice(0, limit);

  const resolvedNote =
    finalBooks.length > 0
      ? `${intent.thinkingNote} (${finalBooks.length} كتاب PDF حقيقي مطابق لبحثك)`
      : `لم يتم العثور على ملف PDF مباشر بعنوان «${primarySearch}» حالياً. جرّب كتابة كلمة أوضح من عنوان الكتاب أو اسم المؤلف.`;

  return {
    books: finalBooks,
    thinkingNote: resolvedNote,
  };
}

async function fetchFoulaBookCatalog(
  categorySlug?: string,
  page = 1,
  limit = 28
): Promise<ExternalBookSummary[]> {
  const isBulk = limit >= 60;

  if (categorySlug) {
    const p1 = (page - 1) * 2 + 1;
    const p2 = p1 + 1;
    const [u1, u2, bulkArch] = await Promise.all([
      scrapeFoulaBookListUrls(
        `https://foulabook.com/ar/books/${encodeURIComponent(categorySlug)}?page=${p1}`
      ),
      scrapeFoulaBookListUrls(
        `https://foulabook.com/ar/books/${encodeURIComponent(categorySlug)}?page=${p2}`
      ),
      isBulk
        ? fetchArchiveBulkFast(
            'foulabook',
            `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (${
              categorySlug === 'غرائب-وأساطير' || categorySlug === 'كتب-الخيال-العلم'
                ? 'خيال OR فانتازيا OR أساطير OR "أرض زيكولا" OR "بساتين عربستان" OR "خوف"'
                : 'رواية OR أدب OR كتاب OR قصة OR فكر'
            })`,
            limit,
            page
          )
        : Promise.resolve([]),
    ]);
    const foula = await fetchFoulaBookDetails(
      [...u1, ...u2],
      'foulabook',
      isBulk ? 36 : limit
    );
    return deduplicateBooks([...foula, ...bulkArch]).slice(0, limit);
  }

  const p1 = (page - 1) * 2 + 1;
  const p2 = p1 + 1;
  const extraSlug = ROTATING_FOULA_SLUGS[(page - 1) % ROTATING_FOULA_SLUGS.length];
  const catPage = Math.max(1, Math.ceil(page / 3));

  const [u1, u2, u3, bulkFantasy, bulkArchive] = await Promise.all([
    scrapeFoulaBookListUrls(`https://foulabook.com/ar/books?page=${p1}`),
    scrapeFoulaBookListUrls(`https://foulabook.com/ar/books?page=${p2}`),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(extraSlug)}?page=${catPage}`
    ),
    page === 1
      ? fetchArchiveBulkFast('foulabook', FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true)
      : Promise.resolve([]),
    isBulk
      ? fetchArchiveBulkFast(
          'foulabook',
          `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(رواية OR روايات OR فانتازيا OR خيال OR قصة) OR subject:(روايات OR قصص OR خيال))`,
          limit,
          page
        )
      : Promise.resolve([]),
  ]);
  const foula = await fetchFoulaBookDetails(
    [...u1, ...u2, ...u3],
    'foulabook',
    isBulk ? 40 : limit
  );
  return deduplicateBooks([...bulkFantasy, ...foula, ...bulkArchive]).slice(0, limit);
}

async function fetchKotobatiCatalog(
  category?: string,
  page = 1,
  limit = 32
): Promise<ExternalBookSummary[]> {
  const isBulk = limit >= 60;
  const cleanCat = (category || '').trim();
  const kotobatiCategoryMap: Record<
    string,
    { foulaSlugs: string[]; archiveExpr: string }
  > = {
    'فانتازيا-وأساطير': {
      foulaSlugs: ['غرائب-وأساطير', 'كتب-الخيال-العلم'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("أرض زيكولا" OR "أماريتا" OR "بساتين عربستان" OR "خوف" OR "زوجتي من الجن" OR "قواعد جارتين" OR فانتازيا OR خيال OR أساطير)`,
    },
    'الأدب-العربي': {
      foulaSlugs: ['الأدب-العربي'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (رواية OR "الأدب العربي" OR نجيب OR "أحمد خالد توفيق")`,
    },
    'الأدب-العالمي': {
      foulaSlugs: ['الأدب-العالمي'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (مترجمة OR دوستويفسكي OR أجاثا OR كافكا OR أورويل)`,
    },
    'غرائب-وأساطير': {
      foulaSlugs: ['غرائب-وأساطير', 'كتب-الخيال-العلم'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (خيال OR أساطير OR فانتازيا OR غموض OR "أرض زيكولا")`,
    },
    'كتب-الخيال-العلم': {
      foulaSlugs: ['كتب-الخيال-العلم', 'غرائب-وأساطير'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("خيال علمي" OR المستقبل OR الفضاء OR خيال)`,
    },
    'كتب-التنمية-البشرية': {
      foulaSlugs: ['كتب-التنمية-البشرية', 'علم-النفس'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("تطوير الذات" OR "تنمية بشرية" OR العادات)`,
    },
    'تاريخ-وجغرافيا': {
      foulaSlugs: ['تاريخ-وجغرافيا', 'بيوغرافيا-ومذكرات'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (تاريخ OR حضارة OR سيرة)`,
    },
    'كتب-أطفال': {
      foulaSlugs: ['كتب-أطفال', 'كتب-طرائف-ونوادر'],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (أطفال OR حكايات OR ناشئة)`,
    },
  };

  const mapped = cleanCat ? kotobatiCategoryMap[cleanCat] : undefined;
  const kotobatiSlugs = [
    'الأدب-العربي',
    'الأدب-العالمي',
    'غرائب-وأساطير',
    'كتب-الخيال-العلم',
    'كتب-التنمية-البشرية',
    'كتب-أطفال',
  ];

  const s1 = mapped?.foulaSlugs[0] || cleanCat || kotobatiSlugs[(page - 1) % kotobatiSlugs.length];
  const s2 = mapped?.foulaSlugs[1] || kotobatiSlugs[page % kotobatiSlugs.length];
  const archiveQuery =
    mapped?.archiveExpr ||
    `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(رواية OR روايات OR فانتازيا OR خيال OR قصة) OR subject:(روايات OR قصص OR أدب))`;

  const [urls1, urls2, archiveFiction, fantasySeed] = await Promise.all([
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s1)}?page=${page}`
    ),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s2)}?page=${page}`
    ),
    fetchArchiveCatalog('kotobati', '', archiveQuery, isBulk ? limit : 26, page),
    page === 1 && (!cleanCat || cleanCat === 'فانتازيا-وأساطير' || cleanCat === 'غرائب-وأساطير')
      ? fetchArchiveBulkFast('kotobati', FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true)
      : Promise.resolve([]),
  ]);

  const foulaMixedUrls = isBulk
    ? [...urls1, ...urls2]
    : [...urls1.slice(0, 12), ...urls2.slice(0, 10)];
  const foulaCombined = await fetchFoulaBookDetails(
    foulaMixedUrls,
    'kotobati',
    isBulk ? 30 : 22
  );
  return deduplicateBooks([...fantasySeed, ...foulaCombined, ...archiveFiction]).slice(0, limit);
}

async function fetchNoorBookCatalog(
  category?: string,
  page = 1,
  limit = 32
): Promise<ExternalBookSummary[]> {
  const isBulk = limit >= 60;
  const cleanCat = (category || '').trim();
  const noorCategoryMap: Record<
    string,
    { foulaSlug: string; archiveExpr: string }
  > = {
    'فانتازيا-وأساطير': {
      foulaSlug: 'غرائب-وأساطير',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("أرض زيكولا" OR "أماريتا" OR "بساتين عربستان" OR "خوف" OR "زوجتي من الجن" OR فانتازيا OR خيال OR أساطير)`,
    },
    'الأدب-العربي': {
      foulaSlug: 'الأدب-العربي',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("مكتبة نور" OR "Noor-Book" OR رواية OR أدب)`,
    },
    'كتب-التنمية-البشرية': {
      foulaSlug: 'كتب-التنمية-البشرية',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (تنمية OR تطوير OR نجاح OR عادات)`,
    },
    'تاريخ-وجغرافيا': {
      foulaSlug: 'تاريخ-وجغرافيا',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (تاريخ OR حضارة OR الأندلس OR جغرافيا)`,
    },
    'إقتصاد-وأعمال': {
      foulaSlug: 'إقتصاد-وأعمال',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (اقتصاد OR أعمال OR إدارة OR استثمار)`,
    },
    'كتب-الفلسفة': {
      foulaSlug: 'كتب-الفلسفة',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (فلسفة OR منطق OR فكر)`,
    },
    'علم-النفس': {
      foulaSlug: 'علم-النفس',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("علم النفس" OR سلوك OR نفس)`,
    },
    'العلوم-والطبيعة': {
      foulaSlug: 'العلوم-والطبيعة',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (فيزياء OR كيمياء OR فلك OR علوم)`,
    },
    'علوم-إسلامية': {
      foulaSlug: 'علوم-إسلامية',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (فقه OR تفسير OR سيرة OR إسلام)`,
    },
    'صحة-وطب': {
      foulaSlug: 'صحة-وطب',
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (طب OR صحة OR تغذية)`,
    },
  };

  const mapped = cleanCat ? noorCategoryMap[cleanCat] : undefined;
  const noorSlugs = [
    'كتب-التنمية-البشرية',
    'الأدب-العربي',
    'غرائب-وأساطير',
    'تاريخ-وجغرافيا',
    'إقتصاد-وأعمال',
    'كتب-الفلسفة',
    'العلوم-والطبيعة',
    'علم-النفس',
    'بيوغرافيا-ومذكرات',
    'علوم-إسلامية',
    'صحة-وطب',
  ];
  const offset = (page - 1) * 2;
  const foulaPage = Math.max(1, Math.ceil(page / 2));

  const s1 = mapped?.foulaSlug || cleanCat || noorSlugs[offset % noorSlugs.length];
  const s2 = noorSlugs[(offset + 1) % noorSlugs.length];
  const archiveQuery =
    mapped?.archiveExpr ||
    `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(رواية OR روايات OR فانتازيا OR خيال OR تنمية OR فلسفة) OR subject:(روايات OR أدب)) AND NOT "شمس المعارف"`;

  const [noorMirrors, noorFoula1, noorFoula2, fantasySeed] = await Promise.all([
    fetchArchiveCatalog('noorbook', '', archiveQuery, isBulk ? limit : 26, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s1)}?page=${cleanCat ? page : foulaPage}`
    ),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s2)}?page=${foulaPage}`
    ),
    page === 1 && (!cleanCat || cleanCat === 'فانتازيا-وأساطير')
      ? fetchArchiveBulkFast('noorbook', FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true)
      : Promise.resolve([]),
  ]);

  const foulaBooks = await fetchFoulaBookDetails(
    isBulk ? [...noorFoula1, ...noorFoula2] : [...noorFoula1.slice(0, 12), ...noorFoula2.slice(0, 10)],
    'noorbook',
    isBulk ? 30 : 22
  );
  return deduplicateBooks([...fantasySeed, ...foulaBooks, ...noorMirrors]).slice(0, limit);
}

async function fetchHindawiCatalog(
  category?: string,
  page = 1,
  limit = 32
): Promise<ExternalBookSummary[]> {
  const isBulk = limit >= 60;
  const cleanCat = (category || '').trim();
  const catMap: Record<string, { archiveExpr: string; foulaSlug: string }> = {
    'طه-حسين-ومحفوظ': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("طه حسين" OR "نجيب محفوظ" OR "توفيق الحكيم")`,
      foulaSlug: 'الأدب-العربي',
    },
    'العقاد-والرافعي': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (العقاد OR الرافعي OR المنفلوطي)`,
      foulaSlug: 'الأدب-العربي',
    },
    'التراث-والأدب': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (الجاحظ OR "ابن خلدون" OR الأصفهاني OR "ألف ليلة")`,
      foulaSlug: 'لغة',
    },
    'الشعر-والدواوين': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (ديوان OR المتنبي OR شوقي OR جبران)`,
      foulaSlug: 'الأدب-العربي',
    },
    'الفلسفة-والتاريخ': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("مؤسسة هنداوي" OR هنداوي OR العقاد OR تاريخ OR فلسفة OR فكر)`,
      foulaSlug: 'كتب-الفلسفة',
    },
  };

  const mapped = cleanCat ? catMap[cleanCat] : undefined;
  const archiveExpr =
    mapped?.archiveExpr ||
    `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("مؤسسة هنداوي" OR هنداوي OR "طه حسين" OR العقاد OR "نجيب محفوظ" OR "توفيق الحكيم" OR المنفلوطي OR الرافعي OR جبران OR الأدب OR قصة)`;
  const foulaSlug = mapped?.foulaSlug || 'الأدب-العربي';

  const [archClassic, foulaClassic] = await Promise.all([
    fetchArchiveCatalog('hindawi_archive', '', archiveExpr, limit, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(foulaSlug)}?page=${page}`
    ).then((urls) =>
      fetchFoulaBookDetails(urls.slice(0, isBulk ? 24 : 14), 'hindawi_archive', isBulk ? 24 : 14)
    ),
  ]);

  return deduplicateBooks([...archClassic, ...foulaClassic]).slice(0, limit);
}

async function fetchArchiveNovelsCatalog(
  category?: string,
  page = 1,
  limit = 32
): Promise<ExternalBookSummary[]> {
  const isBulk = limit >= 60;
  const cleanCat = (category || '').trim();
  const catMap: Record<string, { archiveExpr: string; foulaSlug: string }> = {
    'روايات-عربية': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (رواية OR روايات) AND (عربية OR محفوظ OR رضوى OR غسان OR أحلام OR "أرض زيكولا" OR "بساتين عربستان")`,
      foulaSlug: 'الأدب-العربي',
    },
    'روايات-عالمية': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (رواية OR روايات) AND (مترجمة OR دوستويفسكي OR أجاثا OR تولستوي OR أورويل)`,
      foulaSlug: 'الأدب-العالمي',
    },
    'خيال-علمي-وفانتازيا': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("أرض زيكولا" OR "أماريتا" OR "بساتين عربستان" OR "خوف" OR "زوجتي من الجن" OR خيال OR فانتازيا OR غرائب OR أساطير)`,
      foulaSlug: 'غرائب-وأساطير',
    },
    'روايات-تاريخية': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("رواية تاريخية" OR الأندلس OR "جرجي زيدان" OR التاريخ)`,
      foulaSlug: 'تاريخ-وجغرافيا',
    },
    'قصص-قصيرة': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("مجموعة قصصية" OR "قصص قصيرة" OR حكايات)`,
      foulaSlug: 'كتب-طرائف-ونوادر',
    },
  };

  const mapped = cleanCat ? catMap[cleanCat] : undefined;
  const archiveExpr =
    mapped?.archiveExpr ||
    `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(رواية OR روايات OR فانتازيا OR خيال OR حكاية) OR subject:(روايات OR قصص))`;
  const foulaSlug =
    mapped?.foulaSlug || (page % 2 === 1 ? 'الأدب-العربي' : 'الأدب-العالمي');

  const [archNovels, foulaNovels, fantasySeed] = await Promise.all([
    fetchArchiveCatalog('archive_novels', '', archiveExpr, limit, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(foulaSlug)}?page=${page}`
    ).then((urls) =>
      fetchFoulaBookDetails(urls.slice(0, isBulk ? 24 : 14), 'archive_novels', isBulk ? 24 : 14)
    ),
    page === 1 && (!cleanCat || cleanCat === 'خيال-علمي-وفانتازيا' || cleanCat === 'روايات-عربية')
      ? fetchArchiveBulkFast('archive_novels', FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true)
      : Promise.resolve([]),
  ]);

  return deduplicateBooks([...fantasySeed, ...foulaNovels, ...archNovels]).slice(0, limit);
}

async function fetchArchiveBooksCatalog(
  category?: string,
  page = 1,
  limit = 32
): Promise<ExternalBookSummary[]> {
  const isBulk = limit >= 60;
  const cleanCat = (category || '').trim();
  const catMap: Record<string, { archiveExpr: string; foulaSlug: string }> = {
    'العلوم-والفيزياء': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (فيزياء OR كيمياء OR فلك OR أحياء OR علوم)`,
      foulaSlug: 'العلوم-والطبيعة',
    },
    'البرمجة-والحاسوب': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (برمجة OR بايثون OR حاسوب OR خوارزميات OR شبكات)`,
      foulaSlug: 'كتب-علوم-الهندسة',
    },
    'الفلسفة-وعلم-النفس': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (فلسفة OR منطق OR "علم النفس" OR اجتماع)`,
      foulaSlug: 'كتب-الفلسفة',
    },
    'الاقتصاد-والأعمال': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (اقتصاد OR إدارة OR أعمال OR محاسبة OR تسويق)`,
      foulaSlug: 'إقتصاد-وأعمال',
    },
    'التاريخ-والسياسة': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (تاريخ OR سياسة OR حضارة OR قانون)`,
      foulaSlug: 'تاريخ-وجغرافيا',
    },
    'تعلم-اللغات': {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("تعلم اللغة" OR الإنجليزية OR نحو OR قاموس)`,
      foulaSlug: 'كتب-تعليم-لغات',
    },
  };

  const mapped = cleanCat ? catMap[cleanCat] : undefined;
  const archiveExpr =
    mapped?.archiveExpr ||
    `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (كتاب OR فلسفة OR تاريخ OR علوم OR فيزياء OR برمجة OR تنمية OR ثقافة)`;
  const foulaSlug = mapped?.foulaSlug || 'العلوم-والطبيعة';

  const [archBooks, foulaBooks] = await Promise.all([
    fetchArchiveCatalog('archive_books', '', archiveExpr, limit, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(foulaSlug)}?page=${page}`
    ).then((urls) =>
      fetchFoulaBookDetails(urls.slice(0, isBulk ? 24 : 12), 'archive_books', isBulk ? 24 : 12)
    ),
  ]);

  return deduplicateBooks([...archBooks, ...foulaBooks]).slice(0, limit);
}

export async function fetchRealLibraryCatalog(
  libraryId: ExternalLibraryId,
  query: string,
  category?: string,
  page = 1,
  limit = 30,
  options?: {
    ai?: GoogleGenAI | null;
    globalSearch?: boolean;
  }
): Promise<LibraryCatalogResponse> {
  const safePage = Math.max(1, Math.min(80, Number(page) || 1));
  const safeLimit = Math.max(12, Math.min(150, Number(limit) || 30));
  const cleanQ = query.trim();
  const cacheKey = `${libraryId}::${options?.globalSearch ? 'global' : 'lib'}::${cleanQ.toLowerCase()}::${(category || '').trim()}::p${safePage}::l${safeLimit}`;

  const cached = CATALOG_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS && cached.books.length > 0) {
    return { books: cached.books, thinkingNote: cached.thinkingNote };
  }

  if (cleanQ) {
    const smartRes = await searchRealBooksSmart(
      libraryId,
      cleanQ,
      options?.ai ?? null,
      safePage,
      safeLimit,
      Boolean(options?.globalSearch)
    );
    if (smartRes.books.length > 0) {
      CATALOG_CACHE.set(cacheKey, {
        ts: Date.now(),
        books: smartRes.books,
        thinkingNote: smartRes.thinkingNote,
      });
    }
    return smartRes;
  }

  let books: ExternalBookSummary[] = [];

  if (libraryId === 'kotobati') {
    books = await fetchKotobatiCatalog(category, safePage, safeLimit);
  } else if (libraryId === 'noorbook') {
    books = await fetchNoorBookCatalog(category, safePage, safeLimit);
  } else if (libraryId === 'foulabook') {
    books = await fetchFoulaBookCatalog(category, safePage, safeLimit);
  } else if (libraryId === 'hindawi_archive') {
    books = await fetchHindawiCatalog(category, safePage, safeLimit);
  } else if (libraryId === 'archive_novels') {
    books = await fetchArchiveNovelsCatalog(category, safePage, safeLimit);
  } else {
    books = await fetchArchiveBooksCatalog(category, safePage, safeLimit);
  }

  let finalBooks = deduplicateBooks(books);
  if (safeLimit >= 60 && finalBooks.length < Math.min(safeLimit, 110)) {
    const topUpExpr =
      libraryId === 'archive_books'
        ? `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(كتاب OR فلسفة OR تاريخ OR علوم OR تنمية) OR subject:(علوم OR فلسفة))`
        : `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(رواية OR روايات OR فانتازيا OR خيال OR قصة) OR subject:(روايات OR قصص))`;
    const extra = await fetchArchiveBulkFast(
      libraryId,
      topUpExpr,
      safeLimit,
      safePage
    );
    finalBooks = deduplicateBooks([...finalBooks, ...extra]);
  }
  finalBooks = finalBooks.slice(0, safeLimit);

  if (finalBooks.length > 0) {
    CATALOG_CACHE.set(cacheKey, { ts: Date.now(), books: finalBooks });
  }
  return {
    books: finalBooks,
    thinkingNote:
      safeLimit >= 60 && finalBooks.length > 0
        ? `تم البحث السريع وسحب ${finalBooks.length} رواية وكتاب حقيقي بصيغة PDF بنجاح.`
        : undefined,
  };
}
