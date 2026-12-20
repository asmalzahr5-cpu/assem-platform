import { searchBrowserCorsFallback } from './clientKnowledgeFallback';
import type { ExternalBookSummary, ExternalLibraryId } from '../components/panels/ConnectedLibrariesSection';
import { getMassiveCatalogSlice } from '../data/massiveLibraryCatalog';

// ============================================================================
// SHARED SAFE JSON FETCH HELPER (handles SPA HTML 404s on static hosts/APKs)
// ============================================================================
export async function safeParseJsonResponse<T>(resp: Response): Promise<T | null> {
  const ct = resp.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return (await resp.json()) as T;
  } catch {
    return null;
  }
}

// ============================================================================
// 1. LOCAL WORKSPACE ARCHIVE (mirrors /api/sql/workspace)
// ============================================================================
export interface LocalWorkspaceRow {
  id: number;
  toolType: string;
  title: string;
  inputSummary: string;
  outputJson: Record<string, unknown>;
  createdAt: string;
}

const LOCAL_WORKSPACE_KEY = 'assem_local_workspace_archive_v1';

export function loadLocalWorkspace(toolType?: string): LocalWorkspaceRow[] {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalWorkspaceRow[];
    if (!Array.isArray(parsed)) return [];
    const normalized = parsed.filter((r) => r && r.toolType);
    if (toolType && toolType !== 'all') {
      return normalized.filter((r) => r.toolType === toolType);
    }
    return normalized;
  } catch {
    return [];
  }
}

export function saveLocalWorkspaceItem(payload: {
  toolType: string;
  title: string;
  inputSummary: string;
  outputJson: Record<string, unknown>;
}): LocalWorkspaceRow {
  const items = loadLocalWorkspace();
  const row: LocalWorkspaceRow = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    toolType: payload.toolType || 'note',
    title: payload.title || 'سجل محفوظ',
    inputSummary: payload.inputSummary || '',
    outputJson: payload.outputJson || {},
    createdAt: new Date().toISOString(),
  };
  const next = [row, ...items].slice(0, 200);
  try {
    localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(next));
  } catch {}
  return row;
}

export function deleteLocalWorkspaceItem(id: number): LocalWorkspaceRow[] {
  const next = loadLocalWorkspace().filter((r) => r.id !== id);
  try {
    localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

// ============================================================================
// 2. LOCAL SEMANTIC LIBRARY & ARABIC-AWARE TF-IDF MATCHER
// ============================================================================
export interface LocalSemanticRow {
  id: number;
  title: string;
  content: string;
  category: string;
  createdAt: string;
}

const LOCAL_SEMANTIC_KEY = 'assem_local_semantic_library_v1';

export function loadLocalSemanticLibrary(): LocalSemanticRow[] {
  try {
    const raw = localStorage.getItem(LOCAL_SEMANTIC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalSemanticRow[];
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.createdAt) : [];
  } catch {
    return [];
  }
}

export function addLocalSemanticItem(item: {
  title: string;
  content: string;
  category: string;
}): LocalSemanticRow {
  const rows = loadLocalSemanticLibrary();
  const row: LocalSemanticRow = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    title: item.title.trim(),
    content: item.content.trim(),
    category: item.category.trim() || 'ملاحظة',
    createdAt: new Date().toISOString(),
  };
  const next = [row, ...rows].slice(0, 300);
  try {
    localStorage.setItem(LOCAL_SEMANTIC_KEY, JSON.stringify(next));
  } catch {}
  return row;
}

export function deleteLocalSemanticItem(id: number): LocalSemanticRow[] {
  const next = loadLocalSemanticLibrary().filter((r) => r.id !== id);
  try {
    localStorage.setItem(LOCAL_SEMANTIC_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

const ARABIC_STOPWORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'كان', 'كانت', 'يكون', 'هو', 'هي', 'هم', 'هن',
  'أنا', 'انت', 'أن', 'إن', 'لا', 'لم', 'لن', 'ما', 'ماذا', 'كيف', 'أين',
  'متى', 'لماذا', 'هل', 'أو', 'ثم', 'لكن', 'بل', 'قد', 'كل', 'بعض', 'غير',
  'بين', 'بعد', 'قبل', 'حتى', 'عند', 'لدى', 'حول', 'ضد', 'خلال', 'عبر',
  'the', 'is', 'are', 'and', 'or', 'of', 'to', 'in', 'a', 'an', 'for', 'on', 'with',
]);

function normalizeArabicText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeSmart(input: string): string[] {
  const norm = normalizeArabicText(input);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter((w) => w.length >= 2 && !ARABIC_STOPWORDS.has(w));
  const expanded: string[] = [];
  for (const tok of rawTokens) {
    expanded.push(tok);
    // Light Arabic prefix stripping (الـ، و، ب، ف، ل)
    if (tok.length >= 4 && tok.startsWith('ال')) {
      expanded.push(tok.slice(2));
    } else if (tok.length >= 5 && /^[وبفل]/.test(tok)) {
      expanded.push(tok.slice(1));
    }
  }
  return expanded;
}

export function runLocalSemanticMatch(
  query: string,
  candidates: Array<{ id: string | number; title: string; content: string; category?: string }>,
  includeSavedLibrary = true
): {
  matches: Array<{
    id: string;
    title: string;
    content: string;
    category: string;
    similarity: number;
    source: 'catalog' | 'sql_library';
  }>;
  queryDimensions: number;
} {
  const qTokens = tokenizeSmart(query);
  const qFreq = new Map<string, number>();
  for (const t of qTokens) qFreq.set(t, (qFreq.get(t) || 0) + 1);

  const savedRows = includeSavedLibrary
    ? loadLocalSemanticLibrary().map((r) => ({
        id: String(r.id),
        title: r.title,
        content: r.content,
        category: r.category || 'ملاحظة',
        source: 'sql_library' as const,
      }))
    : [];

  const allDocs = [
    ...savedRows,
    ...candidates.map((c) => ({
      id: String(c.id),
      title: c.title,
      content: c.content,
      category: c.category || 'روايات',
      source: 'catalog' as const,
    })),
  ];

  const docTokenLists = allDocs.map((d) => tokenizeSmart(`${d.title} ${d.title} ${d.category || ''} ${d.content}`));
  const df = new Map<string, number>();
  for (const toks of docTokenLists) {
    const uniq = new Set(toks);
    for (const u of uniq) df.set(u, (df.get(u) || 0) + 1);
  }
  const N = Math.max(1, allDocs.length);
  const vocabSize = Math.max(128, df.size + qFreq.size);

  const scored = allDocs.map((doc, idx) => {
    const toks = docTokenLists[idx];
    const dFreq = new Map<string, number>();
    for (const t of toks) dFreq.set(t, (dFreq.get(t) || 0) + 1);

    let dot = 0;
    let qNormSq = 0;
    let dNormSq = 0;

    qFreq.forEach((qf, term) => {
      const idf = Math.log((N + 1) / ((df.get(term) || 0) + 1)) + 1;
      const qw = qf * idf;
      qNormSq += qw * qw;
      const dfVal = dFreq.get(term) || 0;
      if (dfVal > 0) {
        dot += qw * (dfVal * idf);
      } else {
        const partialHit = Array.from(dFreq.keys()).some(
          (dt) => dt.length >= 3 && term.length >= 3 && (dt.includes(term) || term.includes(dt))
        );
        if (partialHit) dot += qw * idf * 0.45;
      }
    });

    dFreq.forEach((dfVal, term) => {
      const idf = Math.log((N + 1) / ((df.get(term) || 0) + 1)) + 1;
      const dw = dfVal * idf;
      dNormSq += dw * dw;
    });

    const normQ = Math.sqrt(qNormSq);
    const normD = Math.sqrt(dNormSq);
    const rawCosine = normQ > 0 && normD > 0 ? dot / (normQ * normD) : 0;
    const normQuery = normalizeArabicText(query);
    const normTitle = normalizeArabicText(doc.title);
    const exactBonus = normQuery && normTitle.includes(normQuery) ? 0.35 : 0;
    const similarity = Math.min(0.99, Math.max(0.05, rawCosine * 1.15 + exactBonus));

    return {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      category: doc.category,
      source: doc.source,
      similarity: Number(similarity.toFixed(4)),
    };
  });

  scored.sort((a, b) => b.similarity - a.similarity);
  return {
    matches: scored.slice(0, 12),
    queryDimensions: vocabSize,
  };
}

// ============================================================================
// 3. LOCAL DOCUMENT ANALYZER (works offline & outside AI Studio)
// ============================================================================
function base64ToUtf8Text(base64Data: string, mimeType: string, fileName: string): string {
  try {
    const cleanB64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const binary = window.atob(cleanB64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const lowerName = fileName.toLowerCase();
    const isPlain =
      mimeType.startsWith('text/') ||
      mimeType.includes('json') ||
      mimeType.includes('xml') ||
      /\.(txt|md|csv|json|html|htm|xml|js|ts|py|log|srt|vtt)$/i.test(lowerName);

    if (isPlain) {
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    }

    // Attempt lightweight readable text extraction from PDF/binary streams
    const latin = new TextDecoder('latin1').decode(bytes);
    const extractedChunks: string[] = [];
    const parenMatches = latin.match(/\(([^()\\]{4,240})\)/g);
    if (parenMatches && parenMatches.length > 0) {
      for (const m of parenMatches.slice(0, 300)) {
        const inner = m.slice(1, -1).replace(/[^\x20-\x7E\u0600-\u06FF]/g, ' ').trim();
        if (inner.length >= 4 && /[A-Za-z\u0600-\u06FF]{3,}/.test(inner)) {
          extractedChunks.push(inner);
        }
      }
    }
    if (extractedChunks.length > 0) {
      return extractedChunks.join(' ');
    }

    const utf8Attempt = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const readableLines = utf8Attempt
      .split(/[\r\n]+/)
      .map((l) => l.replace(/[^\x20-\x7E\u0600-\u06FF]/g, '').trim())
      .filter((l) => l.length >= 12 && /[A-Za-z\u0600-\u06FF]{3,}/.test(l));
    return readableLines.slice(0, 120).join('\n');
  } catch {
    return '';
  }
}

export function analyzeDocumentLocally(params: {
  fileName: string;
  mimeType: string;
  base64Data: string;
  task: 'summary' | 'extract' | 'qa';
  question?: string;
}): string {
  const isImage = params.mimeType.startsWith('image/');
  if (isImage) {
    return [
      `**تحليل محلي للصورة:** ${params.fileName}`,
      `- نوع الملف: ${params.mimeType}`,
      `- ملاحظة: التحليل البصري العميق للصور يتطلب خادم ذكاء اصطناعي متصل بمفتاح API. تم حفظ معلومات الصورة محلياً ويمكنك فتحها أو مشاركتها مباشرة في المنصة.`,
    ].join('\n');
  }

  const text = base64ToUtf8Text(params.base64Data, params.mimeType, params.fileName).trim();
  if (!text) {
    return [
      `**تقرير الملف:** ${params.fileName}`,
      `- النوع: ${params.mimeType || 'مستند'}`,
      `- تعذر استخراج نص صريح من هذا الملف المضغوط أو المصوّر محلياً. جرّب رفع ملف نصي (.txt / .md / .csv / .json / .html) للحصول على تحليل فوري دقيق دون خادم.`,
    ].join('\n');
  }

  const cleanText = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  const sentences = cleanText
    .split(/[.!؟?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18);
  const readMins = Math.max(1, Math.round(words.length / 190));

  // Frequency keywords
  const freq = new Map<string, number>();
  for (const tok of tokenizeSmart(cleanText)) {
    if (tok.length >= 3) freq.set(tok, (freq.get(tok) || 0) + 1);
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, count]) => `${k} (${count})`);

  // Extract numbers, emails, URLs, dates
  const urls = Array.from(new Set(text.match(/https?:\/\/[^\s"'<>]+/gi) || [])).slice(0, 8);
  const emails = Array.from(new Set(text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])).slice(0, 6);
  const dates = Array.from(new Set(text.match(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/g) || [])).slice(0, 8);
  const numbers = Array.from(new Set(text.match(/\b\d+(?:[.,]\d+)?%?\b/g) || [])).slice(0, 10);

  if (params.task === 'qa') {
    const q = (params.question || '').trim();
    const qToks = tokenizeSmart(q);
    const ranked = sentences
      .map((s) => {
        const sToks = new Set(tokenizeSmart(s));
        const hits = qToks.reduce((acc, t) => acc + (sToks.has(t) ? 1 : 0), 0);
        return { s, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 4);

    if (ranked.length === 0) {
      return `**نتيجة البحث المحلي داخل «${params.fileName}»**\nلم أجد جملة مطابقة مباشرة لسؤالك: «${q}».\n\n**مقتطف من بداية المستند:**\n${sentences.slice(0, 3).join('. ') || cleanText.slice(0, 420)}`;
    }
    return [
      `**الإجابة المستخلصة محلياً من «${params.fileName}»:**`,
      ...ranked.map((r, i) => `${i + 1}. ${r.s}.`),
      '',
      `**الكلمات المفتاحية الأبرز في الملف:** ${topKeywords.slice(0, 5).join('، ') || 'غير متوفرة'}`,
    ].join('\n');
  }

  if (params.task === 'extract') {
    return [
      `**الاستخلاص المنظم لملف «${params.fileName}»**`,
      `- عدد الكلمات: ${words.length} | عدد الجمل: ${sentences.length} | زمن القراءة التقريبي: ${readMins} د`,
      `- الكلمات المفتاحية الأهم: ${topKeywords.join('، ') || '—'}`,
      `- التواريخ المكتشفة: ${dates.length ? dates.join('، ') : 'لا توجد'}`,
      `- الروابط المكتشفة: ${urls.length ? urls.join('\n  • ') : 'لا توجد'}`,
      `- البريد الإلكتروني: ${emails.length ? emails.join('، ') : 'لا يوجد'}`,
      `- أبرز الأرقام: ${numbers.length ? numbers.join('، ') : 'لا توجد'}`,
      '',
      '**أبرز الفقرات / النقاط:**',
      ...sentences.slice(0, 6).map((s) => `• ${s}.`),
    ].join('\n');
  }

  // Summary mode
  const keySentences = sentences.slice(0, 5);
  return [
    `**ملخص ذكي محلي لملف «${params.fileName}»**`,
    `- الإحصاءات: ${words.length} كلمة • ${sentences.length} جملة • قراءة ~${readMins} دقيقة`,
    `- المحاور الرئيسية: ${topKeywords.slice(0, 6).join('، ') || 'متنوعة'}`,
    '',
    '**أبرز ما ورد في المستند:**',
    ...(keySentences.length > 0
      ? keySentences.map((s) => `• ${s}.`)
      : [cleanText.slice(0, 600)]),
  ].join('\n');
}

// ============================================================================
// 4. LOCAL CALIBRATED DECISIONS ENGINE (mirrors /api/ai/decisions)
// ============================================================================
export interface LocalDecisionAnswer {
  type: 'noul' | 'choice' | 'score';
  noul?: number;
  choice?: string;
  score?: number;
  confidence?: number;
  probabilities?: Record<string, number>;
  legend?: Record<string, string>;
}

export function runLocalDecisionsBatch(params: {
  items: Array<{ id: string; label: string; text: string }>;
  mode: 'triage' | 'noul' | 'score';
}): Array<{
  id: string;
  label: string;
  text: string;
  answers: Record<string, LocalDecisionAnswer>;
}> {
  return params.items.map((item) => {
    const t = normalizeArabicText(item.text);
    const isUrgent = /خصم|مرتين|خطا|مشكله|عطل|سرقه|اختراق|فشل|لا يعمل|عاجل|بطاقه|دفع|billing|error|bug|urgent|fail|charge|crash|hack/.test(t);
    const isIdea = /اقتراح|مطور|تطوير|ميزة|ميزه|اضافه|إضافة|تحسين|فكره|فكرة|اريد|أريد|اتمني|أتمنى|suggest|feature|idea|improve/.test(t);
    const isPraise = /رائع|جميل|ممتاز|شكرا|شكراً|أنتظر|انتظر|مراجعة|أحسنت|احسنت|مبدع|awesome|great|love|thank|amazing/.test(t);

    if (params.mode === 'noul') {
      const prob = isUrgent ? 0.91 : isIdea ? 0.34 : isPraise ? 0.08 : 0.42;
      const answers: Record<string, LocalDecisionAnswer> = {
        requires_urgent_action: {
          type: 'noul',
          noul: prob,
          confidence: isUrgent ? 0.92 : 0.85,
        },
      };
      return { id: item.id, label: item.label, text: item.text, answers };
    }

    if (params.mode === 'score') {
      const scoreVal = isUrgent ? 3 : isIdea ? 2 : isPraise ? 1 : 0;
      const dist: Record<string, number> = isUrgent
        ? { '0': 0.02, '1': 0.05, '2': 0.13, '3': 0.8 }
        : isIdea
        ? { '0': 0.05, '1': 0.15, '2': 0.62, '3': 0.18 }
        : isPraise
        ? { '0': 0.1, '1': 0.65, '2': 0.2, '3': 0.05 }
        : { '0': 0.45, '1': 0.4, '2': 0.12, '3': 0.03 };
      const answers: Record<string, LocalDecisionAnswer> = {
        quality_rating: {
          type: 'score',
          score: scoreVal,
          confidence: 0.84,
          probabilities: dist,
          legend: {
            '0': 'منخفض الأهمية / غير واضح',
            '1': 'عادي ومفيد نسبياً',
            '2': 'مهم ويستحق المتابعة',
            '3': 'أولوية قصوى وتأثير مباشر',
          },
        },
      };
      return { id: item.id, label: item.label, text: item.text, answers };
    }

    const category = isUrgent
      ? 'support_billing'
      : isIdea
      ? 'feature_idea'
      : isPraise
      ? 'appreciation'
      : 'other';
    const urgencyScore = isUrgent ? 2 : isIdea ? 1 : 0;
    const answers: Record<string, LocalDecisionAnswer> = {
      category: {
        type: 'choice',
        choice: category,
        confidence: isUrgent ? 0.93 : isIdea ? 0.88 : isPraise ? 0.86 : 0.64,
      },
      urgency: {
        type: 'score',
        score: urgencyScore,
        confidence: isUrgent ? 0.9 : 0.82,
        legend: { '0': 'عادي', '1': 'متوسط', '2': 'عاجل' },
      },
    };
    return { id: item.id, label: item.label, text: item.text, answers };
  });
}

// ============================================================================
// 5. LOCAL GROUNDED RESEARCH COMPOSER (mirrors /api/ai/research)
// ============================================================================
export async function runLocalGroundedResearch(query: string, urls: string[] = []) {
  const data = await searchBrowserCorsFallback(query, 'all');
  const topResults = data.results.slice(0, 8);
  const sources: Array<{ title: string; url: string }> = topResults.map((r) => ({
    title: r.title,
    url: r.url,
  }));
  for (const u of urls.slice(0, 4)) {
    sources.push({ title: u, url: u });
  }

  const bulletFindings = topResults
    .slice(0, 5)
    .map((r, i) => `${i + 1}. **${r.title}** (${r.source}): ${r.snippet || 'مرجع موثق متاح عبر الرابط أدناه.'}`);

  const report = [
    `## تقرير البحث الموثق عن: ${query}`,
    '',
    '### الخلاصة التنفيذية',
    data.summary || `تم تجميع أبرز المصادر والمراجع المفتوحة حول «${query}» عبر موسوعة ويكيبيديا والمكتبات الرقمية والأبحاث العلمية.`,
    '',
    '### أبرز النتائج والمراجع المكتشفة',
    ...(bulletFindings.length > 0
      ? bulletFindings
      : ['• لم يتم العثور على نتائج مباشرة؛ تأكد من صياغة الكلمات المفتاحية أو الاتصال بالإنترنت.']),
    ...(urls.length > 0
      ? ['', '### روابط مرجعية مرفقة للمتابعة', ...urls.map((u) => `• ${u}`)]
      : []),
  ].join('\n');

  const thoughts = [
    `تم تحليل موضوع البحث: «${query}».`,
    `تم فحص ويكيبيديا العربية والإنجليزية والمكتبة المفتوحة وCrossRef مباشرة من المتصفح.`,
    `تم توثيق ${sources.length} مصدراً مرجعياً جاهزاً للاطلاع والحفظ.`,
  ];

  return { report, sources, thoughts };
}

// ============================================================================
// 6. CLIENT-SIDE TRANSLATION (MyMemory CORS API for Live Translate fallback)
// ============================================================================
export async function translateTextClientSide(
  text: string,
  targetLang = 'en',
  sourceLang = 'ar'
): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';
  try {
    const src = sourceLang === targetLang ? (sourceLang === 'ar' ? 'en' : 'ar') : sourceLang;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean.slice(0, 480)
    )}&langpair=${encodeURIComponent(`${src}|${targetLang}`)}`;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 7000);
    const resp = await fetch(url, { signal: ctrl.signal });
    window.clearTimeout(timer);
    if (!resp.ok) return clean;
    const data = (await resp.json()) as { responseData?: { translatedText?: string } };
    return data.responseData?.translatedText?.trim() || clean;
  } catch {
    return clean;
  }
}

// ============================================================================
// 7. CONNECTED LIBRARIES CORS FALLBACK (OpenLibrary + Internet Archive)
// ============================================================================
export async function searchLibrariesCorsFallback(params: {
  libraryId: ExternalLibraryId;
  query: string;
  page?: number;
  limit?: number;
}): Promise<ExternalBookSummary[]> {
  const q = params.query.trim() || 'رواية عربية';
  const page = Math.max(1, params.page || 1);
  const rows = Math.min(40, Math.max(12, params.limit || 24));
  const out: ExternalBookSummary[] = [];

  try {
    const iaUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      `(${q}) AND mediatype:texts`
    )}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=subject&fl[]=description&rows=${rows}&page=${page}&output=json`;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 9000);
    const r = await fetch(iaUrl, { signal: ctrl.signal });
    window.clearTimeout(t);
    if (r.ok) {
      const data = (await r.json()) as {
        response?: {
          docs?: Array<{
            identifier?: string;
            title?: string;
            creator?: string | string[];
            subject?: string | string[];
            description?: string | string[];
          }>;
        };
      };
      for (const doc of data.response?.docs || []) {
        if (!doc.identifier || !doc.title) continue;
        const author = Array.isArray(doc.creator)
          ? doc.creator[0] || 'مؤلف غير محدد'
          : doc.creator || 'مؤلف غير محدد';
        const cat = Array.isArray(doc.subject)
          ? doc.subject[0] || 'كتب وروايات'
          : doc.subject || 'كتب وروايات';
        const desc = Array.isArray(doc.description)
          ? doc.description[0] || ''
          : doc.description || '';
        out.push({
          id: `ia-cors-${params.libraryId}-${doc.identifier}`,
          libraryId: params.libraryId,
          title: String(doc.title),
          author: String(author),
          category: String(cat).slice(0, 48),
          language: /[\u0600-\u06FF]/.test(String(doc.title)) ? 'العربية' : 'متعدد اللغات',
          tagline: String(desc).slice(0, 220) || 'كتاب متاح للقراءة المباشرة من أرشيف الإنترنت',
          sourcePageUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
          pdfUrl: `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${encodeURIComponent(doc.identifier)}.pdf`,
          coverTheme: 'cosmos',
        });
      }
    }
  } catch {}

  if (out.length < 10) {
    try {
      const olUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&page=${page}&limit=20`;
      const ctrl = new AbortController();
      const t = window.setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch(olUrl, { signal: ctrl.signal });
      window.clearTimeout(t);
      if (r.ok) {
        const d = (await r.json()) as {
          docs?: Array<{
            key?: string;
            title?: string;
            author_name?: string[];
            cover_i?: number;
            subject?: string[];
            ia?: string[];
          }>;
        };
        for (const doc of d.docs || []) {
          if (!doc.key || !doc.title) continue;
          const iaId = doc.ia?.[0];
          const pdfUrl = iaId
            ? `https://archive.org/download/${encodeURIComponent(iaId)}/${encodeURIComponent(iaId)}.pdf`
            : `https://openlibrary.org${doc.key}`;
          out.push({
            id: `ol-cors-${params.libraryId}-${doc.key.replace(/\W+/g, '-')}`,
            libraryId: params.libraryId,
            title: doc.title,
            author: doc.author_name?.[0] || 'مؤلف غير محدد',
            category: doc.subject?.[0]?.slice(0, 40) || 'أدب ومعرفة',
            language: /[\u0600-\u06FF]/.test(doc.title) ? 'العربية' : 'متعدد اللغات',
            tagline: 'كتاب موثق من المكتبة المفتوحة OpenLibrary',
            sourcePageUrl: `https://openlibrary.org${doc.key}`,
            pdfUrl,
            coverTheme: 'portal',
          });
        }
      }
    } catch {}
  }

  if (out.length < rows) {
    const local = getMassiveCatalogSlice({
      libraryId: params.libraryId,
      query: q,
      page,
      limit: rows,
    }).books;
    const seen = new Set(out.map((b) => b.title.trim().toLowerCase()));
    for (const item of local) {
      const k = item.title.trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
      if (out.length >= rows) break;
    }
  }

  return out;
}
