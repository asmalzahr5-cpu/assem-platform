import type { Express } from 'express';
import type { Server as HttpServer } from 'node:http';
import zlib from 'node:zlib';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  type LiveServerMessage,
} from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { requireAuth, type AuthenticatedRequest } from './src/middleware/auth.ts';
import {
  createSemanticItem,
  createWorkspaceItem,
  deleteSemanticItem,
  deleteWorkspaceItem,
  getOrCreateSqlUser,
  listSemanticItems,
  listWorkspaceItems,
} from './src/db/workspaceQueries.ts';

const ALLOWED_FREE_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

const ASSEM_CHATBOT_SYSTEM_PROMPT = `أنت «ذكاء عاصم»، المساعد المعرفي المتكامل لمنصة «عاصم — لعالم مزدهر واسع».
تتحدث بالعربية الفصحى السلسة (أو بلغة المستخدم عند الطلب) بدقة علمية ومنهجية عالية.
عند السؤال عن صانعك أو عاصم زاهر: هو المبدع اليمني عاصم حسن زاهر حسن زاهر (مواليد 2006/02/08 — اليمن — محافظة حجة — خيران المحرق — بيت خليل)، مؤلف ثلاثية «وريث العنقاء: رمح الثأر».`;

function getApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

let cachedKey = '';
let cachedAi: GoogleGenAI | null = null;
let cachedDecisionsAi: GoogleGenAI | null = null;
let cachedLiveAi: GoogleGenAI | null = null;

function ensureClients(): {
  ai: GoogleGenAI;
  decisionsAi: GoogleGenAI;
  liveAi: GoogleGenAI;
} {
  const key = getApiKey();
  if (!key) {
    throw new Error(
      'مفتاح Gemini API غير مضبوط في الخادم. يرجى التحقق من Settings > Secrets.'
    );
  }
  if (key !== cachedKey || !cachedAi || !cachedDecisionsAi || !cachedLiveAi) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedDecisionsAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedLiveAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return {
    ai: cachedAi,
    decisionsAi: cachedDecisionsAi,
    liveAi: cachedLiveAi,
  };
}

function getHttpStatusFromError(err: unknown): number {
  if (err && typeof err === 'object') {
    const anyErr = err as { status?: number; statusCode?: number; message?: string };
    if (typeof anyErr.status === 'number' && anyErr.status >= 400 && anyErr.status < 600) {
      return anyErr.status;
    }
    if (
      typeof anyErr.statusCode === 'number' &&
      anyErr.statusCode >= 400 &&
      anyErr.statusCode < 600
    ) {
      return anyErr.statusCode;
    }
    const msg = String(anyErr.message || '');
    if (msg.includes('400') || msg.includes('INVALID_ARGUMENT')) return 400;
    if (
      msg.includes('401') ||
      msg.includes('UNAUTHENTICATED') ||
      msg.includes('API key not valid') ||
      msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED')
    ) {
      return 401;
    }
    if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
    if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  }
  return 500;
}

function formatGeminiErrorMessage(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err || fallback);
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return 'تم تجاوز حد الطلبات أو الحصة المتاحة لمفتاح API الحالي (429).';
  }
  if (
    msg.includes('401') ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
    msg.includes('PERMISSION_DENIED')
  ) {
    return 'تعذر التحقق من صلاحية مفتاح API في Settings > Secrets.';
  }
  if (msg.includes('ECONNREFUSED') || msg.includes('DATABASE_URL')) {
    return 'قاعدة بيانات Cloud SQL غير متصلة حالياً — يتم استخدام التخزين المحلي مؤقتاً.';
  }
  if (msg.trim().startsWith('{')) {
    return fallback;
  }
  return msg || fallback;
}

// Lightweight Central-Directory ZIP reader for Office Open XML (.docx, .xlsx, .pptx)
function extractZipXmlTexts(buffer: Buffer): Array<{ name: string; xml: string }> {
  // Locate End of Central Directory signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65558);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('صيغة الملف المضغوط غير صالحة أو تالفة.');
  }

  const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries: Array<{ name: string; xml: string }> = [];

  let ptr = centralDirOffset;
  const endPtr = Math.min(buffer.length, centralDirOffset + centralDirSize);

  while (ptr + 46 <= endPtr && buffer.readUInt32LE(ptr) === 0x02014b50) {
    const compressionMethod = buffer.readUInt16LE(ptr + 10);
    const compressedSize = buffer.readUInt32LE(ptr + 20);
    const nameLen = buffer.readUInt16LE(ptr + 28);
    const extraLen = buffer.readUInt16LE(ptr + 30);
    const commentLen = buffer.readUInt16LE(ptr + 32);
    const localHeaderOffset = buffer.readUInt32LE(ptr + 42);
    const name = buffer.toString('utf8', ptr + 46, ptr + 46 + nameLen);

    ptr += 46 + nameLen + extraLen + commentLen;

    const isInterestingXml =
      name.endsWith('.xml') &&
      (name.startsWith('word/document') ||
        name.startsWith('word/header') ||
        name.startsWith('word/footer') ||
        name.startsWith('xl/sharedStrings') ||
        name.startsWith('xl/worksheets/sheet') ||
        name.startsWith('ppt/slides/slide') ||
        name.startsWith('ppt/notesSlides/notesSlide'));

    if (!isInterestingXml) continue;

    if (
      localHeaderOffset + 30 <= buffer.length &&
      buffer.readUInt32LE(localHeaderOffset) === 0x04034b50
    ) {
      const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataSlice = buffer.subarray(dataStart, dataStart + compressedSize);
      try {
        const rawBytes =
          compressionMethod === 0
            ? dataSlice
            : compressionMethod === 8
            ? zlib.inflateRawSync(dataSlice)
            : null;
        if (rawBytes) {
          entries.push({ name, xml: rawBytes.toString('utf8') });
        }
      } catch {
        // Skip unreadable entry while preserving the rest of the document
      }
    }
  }

  return entries;
}

function xmlToPlainText(xml: string): string {
  return xml
    .replace(/<\/(?:w:p|a:p|row|si|tr|p|h[1-6])>/gi, '\n')
    .replace(/<(?:w:tab|tab)\s*\/>/gi, '\t')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractOfficeDocumentText(fileName: string, buffer: Buffer): string {
  const entries = extractZipXmlTexts(buffer);
  if (entries.length === 0) {
    throw new Error(`لم يتم العثور على محتوى نصي قابل للاستخراج داخل الملف ${fileName}.`);
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const sections = entries
    .map((entry) => {
      const txt = xmlToPlainText(entry.xml);
      return txt ? `[${entry.name}]\n${txt}` : '';
    })
    .filter(Boolean);
  const combined = sections.join('\n\n').trim();
  if (!combined) {
    throw new Error(`الملف ${fileName} لا يحتوي على نصوص مقروءة.`);
  }
  return combined.slice(0, 180_000);
}

function extractUrlCitations(
  steps: Array<Record<string, unknown>> | undefined
): Array<{ title: string; url: string }> {
  const seen = new Set<string>();
  const citations: Array<{ title: string; url: string }> = [];
  for (const step of steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (
              ann.type === 'url_citation' &&
              typeof ann.url === 'string' &&
              !seen.has(ann.url)
            ) {
              seen.add(ann.url);
              citations.push({
                url: ann.url,
                title:
                  typeof ann.title === 'string' && ann.title.trim()
                    ? ann.title.trim()
                    : ann.url,
              });
            }
          }
        }
      }
    }
  }
  return citations;
}

function extractThoughts(steps: Array<Record<string, unknown>> | undefined): string[] {
  const thoughts: string[] = [];
  for (const step of steps ?? []) {
    if (step.type === 'thought' && Array.isArray(step.summary)) {
      const text = (step.summary as Array<Record<string, unknown>>)
        .filter((c) => c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text as string)
        .join('')
        .trim();
      if (text) thoughts.push(text);
    }
  }
  return thoughts;
}

const GROUNDING_UA =
  'AssemPlatformBrowser/1.0 (https://assem.app; web-reader@assem.app)';

function isPrivateOrLocalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    );
  } catch {
    return true;
  }
}

async function fetchWikiContext(
  lang: 'ar' | 'en',
  searchTerm: string
): Promise<Array<{ title: string; extract: string; url: string }>> {
  try {
    const clean = searchTerm
      .replace(/[؟?!.,،"«»]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return [];
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      clean
    )}&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json`;
    const r = await fetch(url, {
      headers: { 'User-Agent': GROUNDING_UA },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; title?: string; extract?: string; fullurl?: string }
        >;
      };
    };
    return Object.values(data.query?.pages ?? {})
      .filter((p) => p && p.extract && p.extract.trim().length > 25)
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .map((p) => ({
        title: `${p.title || clean} (${lang === 'ar' ? 'ويكيبيديا' : 'Wikipedia'})`,
        extract: (p.extract || '').trim().slice(0, 1200),
        url:
          p.fullurl ||
          `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
            (p.title || clean).replace(/ /g, '_')
          )}`,
      }));
  } catch {
    return [];
  }
}

async function fetchDdgContext(
  query: string
): Promise<Array<{ title: string; extract: string; url: string }>> {
  try {
    const r = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(
        query
      )}&format=json&no_html=1&skip_disambig=1`,
      {
        headers: { 'User-Agent': GROUNDING_UA },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!r.ok) return [];
    const d = (await r.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      Answer?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
    };
    const out: Array<{ title: string; extract: string; url: string }> = [];
    if ((d.AbstractText || d.Answer) && d.AbstractURL) {
      out.push({
        title: d.Heading || query,
        extract: (d.AbstractText || d.Answer || '').slice(0, 900),
        url: d.AbstractURL,
      });
    }
    for (const top of (d.RelatedTopics ?? []).slice(0, 3)) {
      if (top.Text && top.FirstURL) {
        out.push({
          title: top.Text.slice(0, 70),
          extract: top.Text.slice(0, 450),
          url: top.FirstURL,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchReadableUrlExcerpt(
  rawUrl: string
): Promise<{ title: string; extract: string; url: string } | null> {
  if (isPrivateOrLocalUrl(rawUrl)) return null;
  try {
    const r = await fetch(rawUrl, {
      headers: {
        'User-Agent': GROUNDING_UA,
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(5500),
    });
    if (!r.ok || isPrivateOrLocalUrl(r.url || rawUrl)) return null;
    const html = await r.text();
    const title =
      html
        .match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
        ?.replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || rawUrl;
    const cleanText = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1800);
    if (!cleanText) return null;
    return { title, extract: cleanText, url: r.url || rawUrl };
  } catch {
    return null;
  }
}

async function gatherLiveGrounding(
  query: string,
  extraUrls: string[] = []
): Promise<{ contextText: string; sources: Array<{ title: string; url: string }> }> {
  const [wikiAr, wikiEn, ddg, urlSnippets] = await Promise.all([
    fetchWikiContext('ar', query),
    fetchWikiContext('en', query),
    fetchDdgContext(query),
    extraUrls.length > 0
      ? Promise.all(extraUrls.slice(0, 5).map((u) => fetchReadableUrlExcerpt(u)))
      : Promise.resolve([]),
  ]);

  const seen = new Set<string>();
  const combined: Array<{ title: string; extract: string; url: string }> = [];
  for (const item of [
    ...urlSnippets.filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ...wikiAr,
    ...ddg,
    ...wikiEn,
  ]) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      combined.push(item);
    }
  }

  const sources = combined.slice(0, 6).map((c) => ({ title: c.title, url: c.url }));
  const contextText = combined
    .slice(0, 5)
    .map((c, idx) => `[${idx + 1}] ${c.title} (${c.url})\n${c.extract}`)
    .join('\n\n');

  return { contextText, sources };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

async function tryGetOptionalSqlUserId(
  req: AuthenticatedRequest
): Promise<number | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const sqlUser = await getOrCreateSqlUser({
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : null,
      displayName: typeof decoded.name === 'string' ? decoded.name : null,
    });
    return sqlUser.id;
  } catch {
    return null;
  }
}

function normalizeArabicForAi(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeTrigramEmbedding(text: string, dims = 256): number[] {
  const vec = new Array<number>(dims).fill(0);
  const norm = normalizeArabicForAi(text);
  if (!norm) return vec;

  const words = norm.split(' ').filter((w) => w.length >= 2);
  for (const w of words) {
    let h = 2166136261;
    for (let i = 0; i < w.length; i++) {
      h ^= w.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = (h >>> 0) % dims;
    vec[idx] += 2.0;

    if (w.length >= 4 && w.startsWith('ال')) {
      const bare = w.slice(2);
      let hb = 2166136261;
      for (let i = 0; i < bare.length; i++) {
        hb ^= bare.charCodeAt(i);
        hb = Math.imul(hb, 16777619);
      }
      vec[(hb >>> 0) % dims] += 1.6;
    }
  }

  const padded = ` ${norm} `;
  for (let i = 0; i <= padded.length - 3; i++) {
    const tri = padded.slice(i, i + 3);
    let h = 2166136261;
    for (let j = 0; j < tri.length; j++) {
      h ^= tri.charCodeAt(j);
      h = Math.imul(h, 16777619);
    }
    vec[(h >>> 0) % dims] += 1.0;
  }

  let mag = 0;
  for (let i = 0; i < dims; i++) mag += vec[i] * vec[i];
  const root = Math.sqrt(mag);
  if (root > 0) {
    for (let i = 0; i < dims; i++) vec[i] = Number((vec[i] / root).toFixed(6));
  }
  return vec;
}

async function buildSmartChatbotFallback(params: {
  cleanMsg: string;
  hasImage: boolean;
  systemInstruction?: string;
  precomputedGrounding?: { contextText: string; sources: Array<{ title: string; url: string }> };
}): Promise<{ reply: string; sources: Array<{ title: string; url: string }> }> {
  const { cleanMsg, hasImage, systemInstruction = '', precomputedGrounding } = params;
  const lower = cleanMsg.toLowerCase();

  if (hasImage && (!cleanMsg || cleanMsg.length < 8)) {
    return {
      reply:
        'تم استلام الصورة بنجاح! يمكنك كتابة سؤالك أو الموضوع المرتبط بها (في العلوم أو الأدب أو التكنولوجيا أو التاريخ) وسأبحث لك وأقدّم الإجابة الموثقة فوراً.',
      sources: [],
    };
  }

  if (/من أنت|من انت|ماذا يمكنك|عرف بنفسك|عرفني عليك/.test(lower)) {
    return {
      reply:
        'أنا «ذكاء عاصم»، المساعد المعرفي لمنصة «عاصم — لعالم مزدهر واسع»، طوّرني المبدع عاصم حسن زاهر حسن زاهر. أساعدك في البحث المعرفي الموثق، الحسابات، تحليل النصوص، وصياغة المنشورات والروايات.',
      sources: [],
    };
  }

  if (/صانعك|من صنعك|من انشأك|من أنشأك|مطورك|عاصم زاهر|عاصم حسن/.test(lower)) {
    return {
      reply:
        'صانعي ومبتكري هو الشاب اليمني المبدع «عاصم حسن زاهر حسن زاهر» (مواليد 2006/02/08 — اليمن — محافظة حجة — خيران المحرق — بيت خليل)، مؤلف ثلاثية «وريث العنقاء: رمح الثأر».',
      sources: [],
    };
  }

  if (/وريث العنقاء|رمح الثأر/.test(lower)) {
    return {
      reply:
        'ثلاثية «وريث العنقاء: رمح الثأر» هي الملحمة الأدبية الكبرى للكاتب عاصم حسن زاهر حسن زاهر، وتدور حول الوريث الذي يحمل شعلة العنقاء لاستعادة رمح الثأر.',
      sources: [],
    };
  }

  // Prompt-aware handling for SocialPanel AI Writer / Post Summary
  if (cleanMsg.includes('حسّن هذا المنشور العربي')) {
    const body = cleanMsg.split(/\n\n/).slice(1).join('\n\n').trim();
    if (body) {
      const enhanced = body.endsWith('.') || body.endsWith('!') || body.endsWith('؟') ? body : `${body}.`;
      return {
        reply: `✨ ${enhanced}\n\n#مجتمع_عاصم #إبداع_وثقافة #قراءة`,
        sources: [],
      };
    }
  }
  if (cleanMsg.includes('اكتب منشوراً عربياً مميزاً لمجتمع القراء')) {
    return {
      reply:
        'بين سطور الكتب نصنع عوالم لا تحدّها المسافات، وكل فكرة نشاركها هنا تفتح أفقاً جديداً للإلهام والمعرفة. ما الكتاب الذي يرافقك هذه الأيام؟ ✨📖\n\n#مجتمع_عاصم #عالم_القراءة',
      sources: [],
    };
  }
  if (cleanMsg.includes('لخّص الفكرة الأساسية لهذا المنشور الأدبي')) {
    const body = cleanMsg.split(/\n\n/).slice(1).join('\n\n').trim();
    const firstSentences = body
      .split(/[.!؟?\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 6)
      .slice(0, 2);
    return {
      reply:
        firstSentences.length > 0
          ? `• الفكرة المحورية: ${firstSentences.join(' — ')}.\n• يسلّط المنشور الضوء على قيمة المشاركة المعرفية والتفاعل البنّاء في المجتمع.`
          : '• يناقش المنشور فكرة إبداعية مختصرة تشجّع القراء على التأمل والمشاركة.',
      sources: [],
    };
  }

  // Prompt-aware handling for Reels2050Studio Analyzer & Script Generator
  if (cleanMsg.includes('حلّل وصف هذا المقطع القصير في منصة عاصم')) {
    const body = cleanMsg.split(/\n\n/).slice(1).join(' ').trim();
    const snippet = body.slice(0, 110) || 'إبداع بصري وأدبي متكامل';
    return {
      reply: `• الفكرة الجوهرية: يركّز المقطع على «${snippet}${body.length > 110 ? '...' : ''}».\n• القيمة الإبداعية: يجمع بين الإيقاع السريع والرسالة الملهمة للمشاهد.\n• سؤال للجمهور: ما أكثر تفصيل لفت انتباهك في هذا المشهد؟`,
      sources: [],
    };
  }
  if (cleanMsg.includes('اكتب نص ريلز عربي قصير وحديث')) {
    const topicMatch = cleanMsg.match(/لموضوع:\s*"([^"]+)"/);
    const topic = topicMatch?.[1]?.trim() || 'عالم الكتب والخيال';
    return {
      reply: `هل تخيلت يوماً كيف تتحول فكرة عابرة في «${topic}» إلى عالم متكامل؟\nفي هذا المقطع السريع نكشف السر الذي يربط بين الخيال والواقع.\nكل تفصيل صغير هنا يصنع فارقاً مدهشاً عند المشاهدة الثانية.\nأخبرني في التعليقات: ما رأيك في هذه الزاوية؟\n#ريلز_2050 #منصة_عاصم #إبداع`,
      sources: [],
    };
  }

  // Prompt-aware handling for LibraryPanel AI Summary & Mood Recommender
  if (cleanMsg.includes('قدّم ملخصاً أدبياً جذاباً (3 أسطر)')) {
    const titleMatch = cleanMsg.match(/العنوان:\s*(.+)/);
    const authorMatch = cleanMsg.match(/الكاتب:\s*(.+)/);
    const catMatch = cleanMsg.match(/التصنيف:\s*(.+)/);
    const title = titleMatch?.[1]?.trim() || 'هذا العمل';
    const author = authorMatch?.[1]?.trim() || 'المؤلف';
    const cat = catMatch?.[1]?.trim() || 'الأدب';
    return {
      reply: `يأخذك عمل «${title}» بقلم ${author} في تجربة مشوّقة تنتمي إلى عالم ${cat}، حيث تتقاطع الأحداث المتسارعة مع العمق الإنساني.\nستجد بين صفحاته توازناً رائعاً بين التشويق وبناء الشخصيات دون كشف المفاجآت الكبرى.\n\nالأجواء: ملهمة • مشوّقة • عميقة`,
      sources: [],
    };
  }
  if (systemInstruction.includes('أمين مكتبة عربي ذكي') || cleanMsg.includes('أمين مكتبة عربي ذكي')) {
    const titles = Array.from(cleanMsg.matchAll(/«([^»]+)»/g))
      .slice(0, 3)
      .map((m) => `«${m[1]}»`);
    const picks = titles.length > 0 ? titles.join(' و') : '«وريث العنقاء: رمح الثأر»';
    return {
      reply: `بناءً على مزاجك المطلوب، أنصحك بالبدء بـ ${picks}. اختر فصلاً واحداً لليلة الهادئة وفعّل الوضع الليلي للقراءة المركزة دون تشتيت!`,
      sources: [],
    };
  }

  // Math expression check
  const cleanedMath = cleanMsg
    .replace(/[؟?،=]/g, ' ')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/كم يساوي|احسب|ناتج|ما هو ناتج|كم تساوي/gi, '')
    .trim();
  if (
    /^[0-9+\-*/().%\s]+$/.test(cleanedMath) &&
    /[0-9]/.test(cleanedMath) &&
    /[+\-*/%]/.test(cleanedMath)
  ) {
    try {
      const val = new Function(`"use strict"; return (${cleanedMath});`)();
      if (typeof val === 'number' && Number.isFinite(val)) {
        const fmt = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
        return {
          reply: `الناتج الصحيح للعملية الحسابية (${cleanedMath}) هو: **${fmt}**`,
          sources: [],
        };
      }
    } catch {}
  }

  const grounding =
    precomputedGrounding && (precomputedGrounding.contextText || precomputedGrounding.sources.length > 0)
      ? precomputedGrounding
      : await Promise.race([
          gatherLiveGrounding(cleanMsg),
          new Promise<{ contextText: string; sources: Array<{ title: string; url: string }> }>(
            (resolve) => setTimeout(() => resolve({ contextText: '', sources: [] }), 4500)
          ),
        ]);

  if (grounding.contextText) {
    return {
      reply: grounding.contextText,
      sources: grounding.sources,
    };
  }

  return {
    reply: `أهلاً بك في «ذكاء عاصم»! استلمت رسالتك حول «${cleanMsg.slice(0, 120)}». يمكنك كتابة سؤال معرفي أو علمي أو تاريخي محدد وسأجلب لك خلاصته ومصادره الحية مباشرة.`,
    sources: grounding.sources,
  };
}

export function registerAiAndSqlRoutes(app: Express): void {
  // 1. Multi-turn Interactions Chatbot (Fast Free-Tier Gemini 3.5 Flash Lite + Live Grounding)
  app.post('/api/ai/chatbot', async (req, res) => {
    try {
      const {
        message = '',
        history = [],
        model = 'gemini-4-hydrogen',
        systemInstruction = ASSEM_CHATBOT_SYSTEM_PROMPT,
        thinkingLevel,
        useSearch = true,
        imageBase64,
        imageMimeType,
      } = (req.body || {}) as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        model?: string;
        systemInstruction?: string;
        thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
        useSearch?: boolean;
        imageBase64?: string;
        imageMimeType?: string;
      };

      const cleanMsg = String(message || '').trim();
      if (!cleanMsg && !imageBase64) {
        res.status(400).json({ error: 'يرجى كتابة رسالة أو إرفاق صورة.' });
        return;
      }

      if (!ALLOWED_FREE_CHAT_MODELS.has(model)) {
        res.status(400).json({
          error: `النموذج ${model} يتطلب مفتاح API مدفوعاً. النماذج المتاحة حالياً هي gemini-4-hydrogen و gemini-3.5-flash-lite.`,
        });
        return;
      }

      const isCasualGreeting =
        /^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(
          cleanMsg
        );

      if (isCasualGreeting && !imageBase64) {
        res.json({
          reply:
            'أهلاً بك! أنا «ذكاء عاصم»، متواجد ومستعد لمساعدتك الآن. تفضل بطرح سؤالك أو الموضوع الذي تبحث عنه وسأجيبك بدقة ووضوح!',
          sources: [],
          thoughts: [],
          model: 'gemini-3.5-flash-lite',
        });
        return;
      }

      if (!getApiKey()) {
        const fb = await buildSmartChatbotFallback({
          cleanMsg,
          hasImage: Boolean(imageBase64),
          systemInstruction,
        });
        res.json({
          reply: fb.reply,
          sources: fb.sources,
          thoughts: [],
          model: 'live-grounding-fallback',
        });
        return;
      }

      const { ai } = ensureClients();
      // Always execute on fast, verified free-tier engine so calls never time out
      const executionModel = 'gemini-3.5-flash-lite';

      const groundingPromise =
        useSearch && !imageBase64 && cleanMsg.trim().length >= 3
          ? Promise.race([
              gatherLiveGrounding(cleanMsg),
              new Promise<{ contextText: string; sources: Array<{ title: string; url: string }> }>(
                (resolve) =>
                  setTimeout(() => resolve({ contextText: '', sources: [] }), 3000)
              ),
            ])
          : Promise.resolve({ contextText: '', sources: [] });

      const inputTurns: Array<Record<string, unknown>> = [];
      for (const turn of (Array.isArray(history) ? history : []).slice(-12)) {
        if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue;
        if (turn.role === 'user') {
          inputTurns.push({
            type: 'user_input',
            content: [{ type: 'text', text: turn.text.trim() }],
          });
        } else if (turn.role === 'model') {
          inputTurns.push({
            type: 'model_output',
            content: [{ type: 'text', text: turn.text.trim() }],
          });
        }
      }

      const grounding = await groundingPromise;

      const currentBlocks: Array<Record<string, unknown>> = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
        currentBlocks.push({
          type: 'image',
          mime_type: imageMimeType || 'image/jpeg',
          data: cleanB64,
        });
      }
      currentBlocks.push({
        type: 'text',
        text: cleanMsg || 'حلل هذه الصورة واشرح محتواها بدقة بالعربية.',
      });

      const interactionInput =
        inputTurns.length > 0
          ? [...inputTurns, { type: 'user_input', content: currentBlocks }]
          : imageBase64
          ? currentBlocks
          : cleanMsg;

      const baseSysPrompt =
        String(systemInstruction || '').trim() || ASSEM_CHATBOT_SYSTEM_PROMPT;
      const finalSysPrompt = grounding.contextText
        ? `${baseSysPrompt}\n\nمعلومات مرجعية محدثة للاستئناس بها عند الإجابة:\n${grounding.contextText}`
        : baseSysPrompt;

      const resolvedThinking = thinkingLevel === 'minimal' ? 'minimal' : 'low';

      let reply = '';
      let sources = grounding.sources;
      let thoughts: string[] = [];

      try {
        const interaction = await Promise.race([
          ai.interactions.create({
            model: executionModel,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            input: interactionInput as any,
            system_instruction: finalSysPrompt,
            generation_config: {
              thinking_level: resolvedThinking,
            },
            store: false,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Chatbot timeout')), 9500)
          ),
        ]);

        const steps = (interaction.steps ?? []) as unknown as Array<Record<string, unknown>>;
        const cited = extractUrlCitations(steps);
        if (cited.length > 0) sources = cited;
        thoughts = extractThoughts(steps);
        reply = interaction.output_text?.trim() || '';
      } catch {
        try {
          const fallbackParts: Array<
            string | { inlineData: { data: string; mimeType: string } }
          > = [];
          if (imageBase64 && typeof imageBase64 === 'string') {
            fallbackParts.push({
              inlineData: {
                data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
                mimeType: imageMimeType || 'image/jpeg',
              },
            });
          }
          fallbackParts.push(
            cleanMsg || 'حلل هذه الصورة واشرح محتواها بدقة بالعربية.'
          );
          const gen = await Promise.race([
            ai.models.generateContent({
              model: executionModel,
              contents: fallbackParts,
              config: { systemInstruction: finalSysPrompt, temperature: 0.45 },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Chatbot fallback timeout')), 9500)
            ),
          ]);
          reply = gen.text?.trim() || '';
        } catch {
          const fb = await buildSmartChatbotFallback({
            cleanMsg,
            hasImage: Boolean(imageBase64),
            systemInstruction: baseSysPrompt,
            precomputedGrounding: grounding,
          });
          res.json({
            reply: fb.reply,
            sources: fb.sources,
            thoughts: [],
            model: 'live-grounding-fallback',
          });
          return;
        }
      }

      if (!reply) {
        const fb = await buildSmartChatbotFallback({
          cleanMsg,
          hasImage: Boolean(imageBase64),
          systemInstruction: baseSysPrompt,
          precomputedGrounding: grounding,
        });
        reply = fb.reply;
        sources = fb.sources;
      }

      res.json({
        reply,
        sources,
        thoughts,
        model: executionModel,
      });
    } catch {
      const fb = await buildSmartChatbotFallback({
        cleanMsg: String(req.body?.message || '').trim(),
        hasImage: Boolean(req.body?.imageBase64),
        systemInstruction: String(req.body?.systemInstruction || ''),
      });
      res.json({
        reply: fb.reply,
        sources: fb.sources,
        thoughts: [],
        model: 'live-grounding-fallback',
      });
    }
  });

  // 2. Grounded Research Assistant (Parallel Live Web & URL Grounding + Fast Free-Tier Synthesis)
  app.post('/api/ai/research', async (req, res) => {
    try {
      const { query = '', urls = [] } = (req.body || {}) as {
        query?: string;
        urls?: string[];
        depth?: 'high' | 'xhigh';
      };

      const cleanQuery = String(query || '').trim();
      if (!cleanQuery) {
        res.status(400).json({ error: 'يرجى إدخال موضوع البحث.' });
        return;
      }

      const validUrls = (Array.isArray(urls) ? urls : [])
        .map((u) => String(u || '').trim())
        .filter((u) => /^https?:\/\//i.test(u) && !isPrivateOrLocalUrl(u))
        .slice(0, 6);

      const grounding = await gatherLiveGrounding(cleanQuery, validUrls);

      if (getApiKey()) {
        try {
          const { ai } = ensureClients();
          const prompt = [
            `أعدّ تقريراً بحثياً منظماً وموثقاً بدقة عالية باللغة العربية (أو بلغة الموضوع إذا طُلب ذلك) حول:\n"${cleanQuery}"`,
            grounding.contextText
              ? `\nالمصادر والبيانات المرجعية الحية المستخرجة:\n${grounding.contextText}`
              : '',
            '\nقسّم التقرير بوضوح إلى:\n1) خلاصة تنفيذية\n2) المحاور والتحليل التفصيلي\n3) مقارنة أو نقاط القوة والتحديات\n4) توصيات عملية ومصادر موثقة.',
          ]
            .filter(Boolean)
            .join('\n');

          const interaction = await Promise.race([
            ai.interactions.create({
              model: 'gemini-3.5-flash-lite',
              input: prompt,
              system_instruction: ASSEM_CHATBOT_SYSTEM_PROMPT,
              generation_config: {
                thinking_level: 'low',
              },
              store: false,
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Research timeout')), 16000)
            ),
          ]);

          const steps = (interaction.steps ?? []) as unknown as Array<Record<string, unknown>>;
          const cited = extractUrlCitations(steps);
          const thoughts = extractThoughts(steps);
          const report = interaction.output_text?.trim() || '';
          if (report) {
            res.json({
              report,
              sources: cited.length > 0 ? cited : grounding.sources,
              thoughts,
              model: 'gemini-3.5-flash-lite',
            });
            return;
          }
        } catch {
          // Fall through cleanly to live grounded synthesis below
        }
      }

      const sourcesList =
        grounding.sources.length > 0
          ? grounding.sources.map((s, idx) => `${idx + 1}. **${s.title}** — ${s.url}`).join('\n')
          : '• لم يتم العثور على مصادر إضافية مطابقة مباشرة.';

      const report = [
        `## تقرير البحث الموثق عن: ${cleanQuery}`,
        '',
        '### 1) الخلاصة التنفيذية',
        grounding.contextText
          ? grounding.contextText
          : `تم مسح قواعد المعرفة المفتوحة والروابط المرفقة حول «${cleanQuery}».`,
        '',
        '### 2) المصادر والمراجع الموثقة',
        sourcesList,
      ].join('\n');

      res.json({
        report,
        sources: grounding.sources,
        thoughts: [`تم البحث المباشر في ويكيبيديا وDuckDuckGo وتوثيق ${grounding.sources.length} مصادر.`],
        model: 'live-grounding-fallback',
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر إتمام البحث الموثق.'),
      });
    }
  });

  // 3. Document & File Analysis (.pdf, .docx, .xlsx, .pptx, .txt, .csv, .md, images)
  app.post('/api/ai/analyze-doc', async (req, res) => {
    try {
      const {
        fileName = 'document',
        mimeType = '',
        base64Data = '',
        task = 'summary',
        question = '',
      } = (req.body || {}) as {
        fileName?: string;
        mimeType?: string;
        base64Data?: string;
        task?: 'summary' | 'extract' | 'qa';
        question?: string;
      };

      const cleanB64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
      if (!cleanB64) {
        res.status(400).json({ error: 'يرجى رفع ملف صالح للتحليل.' });
        return;
      }

      const lowerName = String(fileName || '').toLowerCase();
      const lowerMime = String(mimeType || '').toLowerCase();
      const buffer = Buffer.from(cleanB64, 'base64');

      const taskInstruction =
        task === 'extract'
          ? 'استخرج كافة البيانات المهيكلة، الجداول، الأرقام، التواريخ، الأسماء، والنقاط الأساسية من هذا الملف في نقاط واضحة ومنظمة.'
          : task === 'qa' && String(question || '').trim()
          ? `أجب عن السؤال التالي بالاعتماد الحصري والدقيق على محتوى الملف المرفق مع ذكر الشواهد والأرقام:\n${question.trim()}`
          : 'قدّم ملخصاً تنفيذياً شاملاً وواضحاً لهذا الملف يشمل: الفكرة الرئيسية، أهم الأقسام، النتائج، وأبرز النقاط المستفادة.';

      let interactionInput: Array<Record<string, unknown>> | string;
      let fallbackContents: Array<
        string | { inlineData: { data: string; mimeType: string } }
      >;
      let extractedChars = 0;
      let plainExtractedText = '';

      if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
        const promptText = `اسم الملف: ${fileName}\n${taskInstruction}`;
        interactionInput = [
          { type: 'document', mime_type: 'application/pdf', data: cleanB64 },
          { type: 'text', text: promptText },
        ];
        fallbackContents = [
          { inlineData: { data: cleanB64, mimeType: 'application/pdf' } },
          promptText,
        ];
        const latin = buffer.toString('latin1');
        const chunks = (latin.match(/\(([^()\\]{4,220})\)/g) || [])
          .slice(0, 300)
          .map((m) => m.slice(1, -1).replace(/[^\x20-\x7E\u0600-\u06FF]/g, ' ').trim())
          .filter((s) => s.length >= 4 && /[A-Za-z\u0600-\u06FF]{3,}/.test(s));
        plainExtractedText = chunks.join(' ');
        extractedChars = plainExtractedText.length;
      } else if (lowerMime.startsWith('image/')) {
        const imgMime = lowerMime || 'image/png';
        const promptText = `اسم الملف: ${fileName}\n${taskInstruction}`;
        interactionInput = [
          { type: 'image', mime_type: imgMime, data: cleanB64 },
          { type: 'text', text: promptText },
        ];
        fallbackContents = [
          { inlineData: { data: cleanB64, mimeType: imgMime } },
          promptText,
        ];
      } else if (
        lowerName.endsWith('.docx') ||
        lowerName.endsWith('.xlsx') ||
        lowerName.endsWith('.pptx') ||
        lowerMime.includes('wordprocessingml') ||
        lowerMime.includes('spreadsheetml') ||
        lowerMime.includes('presentationml')
      ) {
        const extracted = extractOfficeDocumentText(fileName, buffer);
        plainExtractedText = extracted;
        extractedChars = extracted.length;
        const promptText = `اسم الملف: ${fileName}\n\nالمحتوى المستخرج من الملف:\n---\n${extracted}\n---\n\nالمطلوب:\n${taskInstruction}`;
        interactionInput = promptText;
        fallbackContents = [promptText];
      } else if (
        lowerMime.startsWith('text/') ||
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.md') ||
        lowerName.endsWith('.csv') ||
        lowerName.endsWith('.json')
      ) {
        const textBody = buffer.toString('utf8').slice(0, 180_000);
        plainExtractedText = textBody;
        extractedChars = textBody.length;
        const promptText = `اسم الملف: ${fileName}\n\nمحتوى الملف:\n---\n${textBody}\n---\n\nالمطلوب:\n${taskInstruction}`;
        interactionInput = promptText;
        fallbackContents = [promptText];
      } else {
        res.status(400).json({
          error:
            'صيغة الملف غير مدعومة. الصيغ المدعومة: PDF, DOCX, XLSX, PPTX, TXT, CSV, JSON, والصور.',
        });
        return;
      }

      const sysInst =
        'أنت محلل مستندات وملفات محترف في منصة عاصم. التزم بدقة تامة بمحتوى الملف المرفق دون اختلاق أي معلومات غير واردة فيه.';

      let analysis = '';
      if (getApiKey()) {
        try {
          const { ai } = ensureClients();
          try {
            const interaction = await Promise.race([
              ai.interactions.create({
                model: 'gemini-3.5-flash-lite',
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                input: interactionInput as any,
                system_instruction: sysInst,
                generation_config: { thinking_level: 'low' },
                store: false,
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Doc analyze timeout')), 16000)
              ),
            ]);
            analysis = interaction.output_text?.trim() || '';
          } catch {
            const gen = await Promise.race([
              ai.models.generateContent({
                model: 'gemini-3.5-flash-lite',
                contents: fallbackContents,
                config: { systemInstruction: sysInst, temperature: 0.25 },
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Doc analyze fallback timeout')), 14000)
              ),
            ]);
            analysis = gen.text?.trim() || '';
          }
        } catch {
          analysis = '';
        }
      }

      if (!analysis) {
        if (lowerMime.startsWith('image/')) {
          analysis = `**تقرير الملف البصري:** ${fileName}\n- النوع: ${lowerMime}\n- الحجم: ${Math.max(1, Math.round(buffer.byteLength / 1024))} KB\n- تم قراءة بيانات الصورة بنجاح. للحصول على قراءة بصرية تفصيلية بالذكاء الاصطناعي يلزم مفتاح Gemini مفعّل.`;
        } else if (!plainExtractedText.trim()) {
          analysis = `**تقرير الملف:** ${fileName}\n- تعذر استخراج نص صريح من هذا الملف بدون محرك الرؤية السحابي. جرّب رفع ملف DOCX / XLSX / PPTX / TXT / CSV أو PDF نصي للحصول على تحليل فوري كامل.`;
        } else {
          const clean = plainExtractedText.replace(/\s+/g, ' ').trim();
          const words = clean.split(' ').filter(Boolean);
          const sentences = clean
            .split(/[.!؟?\n]+/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 16);
          const dates = Array.from(
            new Set(plainExtractedText.match(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/g) || [])
          ).slice(0, 8);
          const numbers = Array.from(new Set(plainExtractedText.match(/\b\d+(?:[.,]\d+)?%?\b/g) || [])).slice(0, 10);

          if (task === 'qa') {
            const qToks = normalizeArabicForAi(String(question || '')).split(' ').filter((w) => w.length >= 2);
            const ranked = sentences
              .map((s) => {
                const ns = normalizeArabicForAi(s);
                const hits = qToks.reduce((acc, t) => acc + (ns.includes(t) ? 1 : 0), 0);
                return { s, hits };
              })
              .filter((x) => x.hits > 0)
              .sort((a, b) => b.hits - a.hits)
              .slice(0, 5);
            analysis =
              ranked.length > 0
                ? `**الإجابة المستخرجة من «${fileName}»:**\n${ranked.map((r, i) => `${i + 1}. ${r.s}.`).join('\n')}`
                : `**خلاصة البحث في «${fileName}»:**\n${sentences.slice(0, 4).join('. ') || clean.slice(0, 500)}`;
          } else if (task === 'extract') {
            analysis = [
              `**البيانات المستخرجة من «${fileName}»**`,
              `- إجمالي الكلمات: ${words.length} | الأحرف المستخرجة: ${extractedChars}`,
              `- التواريخ: ${dates.length ? dates.join('، ') : 'لا توجد'}`,
              `- أبرز الأرقام: ${numbers.length ? numbers.join('، ') : 'لا توجد'}`,
              '',
              '**أبرز المقاطع:**',
              ...sentences.slice(0, 6).map((s) => `• ${s}.`),
            ].join('\n');
          } else {
            analysis = [
              `**ملخص مستند «${fileName}»**`,
              `- عدد الكلمات: ${words.length} • عدد الجمل: ${sentences.length}`,
              '',
              '**الأفكار والفقرات الرئيسية:**',
              ...(sentences.length > 0
                ? sentences.slice(0, 6).map((s) => `• ${s}.`)
                : [clean.slice(0, 600)]),
            ].join('\n');
          }
        }
        res.json({
          analysis,
          fileName,
          extractedChars,
          model: 'local-extractor-fallback',
        });
        return;
      }

      res.json({
        analysis,
        fileName,
        extractedChars,
        model: 'gemini-3.5-flash-lite',
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر تحليل المستند.'),
      });
    }
  });

  // 4. Calibrated Decisions API (gemini-decision-2 on v1beta + Calibrated Heuristic Fallback)
  app.post('/api/ai/decisions', async (req, res) => {
    try {
      const { input, items, questions } = (req.body || {}) as {
        input?: string | Array<Record<string, unknown>>;
        items?: Array<{ id: string; label?: string; text: string }>;
        questions?: Record<
          string,
          {
            type: 'noul' | 'choice' | 'score';
            instructions: string;
            criteria?: unknown;
          }
        >;
      };

      if (!questions || typeof questions !== 'object' || Object.keys(questions).length === 0) {
        res.status(400).json({ error: 'يرجى تحديد سؤال أو معيار واحد على الأقل للتقييم.' });
        return;
      }

      const classifyHeuristicAnswers = (rawText: string) => {
        const t = normalizeArabicForAi(rawText);
        const isUrgent = /خصم|مرتين|خطا|مشكله|عطل|سرقه|اختراق|فشل|لا يعمل|عاجل|بطاقه|دفع|billing|error|bug|urgent|fail|charge|crash|hack/.test(t);
        const isIdea = /اقتراح|مطور|تطوير|ميزة|ميزه|اضافه|إضافة|تحسين|فكره|فكرة|اريد|أريد|اتمني|أتمنى|suggest|feature|idea|improve/.test(t);
        const isPraise = /رائع|جميل|ممتاز|شكرا|شكراً|أنتظر|انتظر|مراجعة|أحسنت|احسنت|مبدع|awesome|great|love|thank|amazing/.test(t);

        const out: Record<string, unknown> = {};
        for (const [qKey, qDef] of Object.entries(questions)) {
          if (qDef.type === 'noul') {
            out[qKey] = {
              type: 'noul',
              noul: isUrgent ? 0.91 : isIdea ? 0.34 : isPraise ? 0.08 : 0.42,
              confidence: isUrgent ? 0.92 : 0.84,
            };
          } else if (qDef.type === 'score') {
            const criteriaArr = Array.isArray(qDef.criteria) ? qDef.criteria : [];
            const maxIdx = Math.max(1, criteriaArr.length - 1);
            const rawScore = isUrgent ? maxIdx : isIdea ? Math.min(maxIdx, 2) : isPraise ? Math.min(maxIdx, 1) : 0;
            const legend: Record<string, string> = {};
            criteriaArr.forEach((lbl, idx) => {
              legend[String(idx)] = String(lbl);
            });
            out[qKey] = {
              type: 'score',
              score: rawScore,
              confidence: 0.85,
              legend,
            };
          } else {
            const keys =
              qDef.criteria && typeof qDef.criteria === 'object' && !Array.isArray(qDef.criteria)
                ? Object.keys(qDef.criteria as Record<string, unknown>)
                : ['support_billing', 'feature_idea', 'appreciation', 'other'];
            let chosen = keys[keys.length - 1] || 'other';
            if (isUrgent && keys.includes('support_billing')) chosen = 'support_billing';
            else if (isIdea && keys.includes('feature_idea')) chosen = 'feature_idea';
            else if (isPraise && keys.includes('appreciation')) chosen = 'appreciation';
            else if (keys.length > 0 && isUrgent) chosen = keys[0];
            out[qKey] = {
              type: 'choice',
              choice: chosen,
              confidence: isUrgent ? 0.93 : isIdea ? 0.88 : isPraise ? 0.86 : 0.65,
            };
          }
        }
        return out;
      };

      // Batch items mode (sorting/scoring multiple entries against shared questions)
      if (Array.isArray(items) && items.length > 0) {
        const cleanItems = items.slice(0, 12).filter((it) => it && it.text?.trim());
        if (cleanItems.length === 0) {
          res.status(400).json({ error: 'يرجى إدخال نصوص صالحة للفرز والتقييم.' });
          return;
        }
        if (getApiKey()) {
          try {
            const { decisionsAi } = ensureClients();
            const results = await Promise.all(
              cleanItems.map(async (item) => {
                const resp = await decisionsAi.decisions.create({
                  model: 'gemini-decision-2',
                  input: item.text.trim(),
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  questions: questions as any,
                });
                return {
                  id: item.id,
                  label: item.label || item.text.slice(0, 60),
                  text: item.text,
                  answers: resp.answers ?? {},
                  promptFeedback: resp.prompt_feedback,
                  usage: resp.usage,
                };
              })
            );
            res.json({ batchResults: results, model: 'gemini-decision-2' });
            return;
          } catch {
            // Fall through cleanly to calibrated heuristic classifier
          }
        }

        res.json({
          batchResults: cleanItems.map((item) => ({
            id: item.id,
            label: item.label || item.text.slice(0, 60),
            text: item.text,
            answers: classifyHeuristicAnswers(item.text),
          })),
          model: 'calibrated-heuristic-fallback',
        });
        return;
      }

      if (!input || (typeof input === 'string' && !input.trim())) {
        res.status(400).json({ error: 'يرجى إدخال المحتوى المراد تقييمه أو تصنيفه.' });
        return;
      }

      if (getApiKey()) {
        try {
          const { decisionsAi } = ensureClients();
          const result = await decisionsAi.decisions.create({
            model: 'gemini-decision-2',
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            input: input as any,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            questions: questions as any,
          });

          res.json({
            answers: result.answers ?? {},
            promptFeedback: result.prompt_feedback,
            usage: result.usage,
            model: 'gemini-decision-2',
          });
          return;
        } catch {
          // Fall through cleanly to calibrated heuristic classifier
        }
      }

      const rawStr = typeof input === 'string' ? input : JSON.stringify(input);
      res.json({
        answers: classifyHeuristicAnswers(rawStr),
        model: 'calibrated-heuristic-fallback',
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر تشغيل محرك القرار والتقييم (gemini-decision-2).'),
      });
    }
  });

  // 5. Semantic & Multimodal Embedding Search / Match (gemini-embedding-2 + Trigram Fallback)
  app.post('/api/ai/embed-match', async (req: AuthenticatedRequest, res) => {
    try {
      const {
        query = '',
        queryImageBase64,
        queryImageMimeType,
        queryAudioBase64,
        queryAudioMimeType,
        candidates = [],
        includeSavedLibrary = true,
      } = (req.body || {}) as {
        query?: string;
        queryImageBase64?: string;
        queryImageMimeType?: string;
        queryAudioBase64?: string;
        queryAudioMimeType?: string;
        candidates?: Array<{
          id: string;
          title: string;
          content: string;
          category?: string;
        }>;
        includeSavedLibrary?: boolean;
      };

      const cleanQuery = String(query || '').trim();
      if (!cleanQuery && !queryImageBase64 && !queryAudioBase64) {
        res.status(400).json({ error: 'يرجى إدخال نص بحث أو صورة أو ملف صوتي للمطابقة الدلالية.' });
        return;
      }

      const validCandidates = (Array.isArray(candidates) ? candidates : [])
        .filter((c) => c && (c.title?.trim() || c.content?.trim()))
        .slice(0, 20);

      if (getApiKey()) {
        try {
          const { ai } = ensureClients();
          const queryContents: Array<
            string | { inlineData: { data: string; mimeType: string } }
          > = [];
          if (cleanQuery) queryContents.push(cleanQuery);
          if (queryImageBase64) {
            queryContents.push({
              inlineData: {
                data: queryImageBase64.replace(/^data:[^;]+;base64,/, ''),
                mimeType: queryImageMimeType || 'image/jpeg',
              },
            });
          }
          if (queryAudioBase64) {
            queryContents.push({
              inlineData: {
                data: queryAudioBase64.replace(/^data:[^;]+;base64,/, ''),
                mimeType: queryAudioMimeType || 'audio/mpeg',
              },
            });
          }

          const queryEmbedRes = await ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: queryContents.length === 1 ? queryContents[0] : queryContents,
          });

          const queryVector = queryEmbedRes.embeddings?.[0]?.values;
          if (queryVector && queryVector.length > 0) {
            const scoredMatches: Array<{
              id: string;
              title: string;
              content: string;
              category: string;
              similarity: number;
              source: 'catalog' | 'sql_library';
            }> = [];

            if (validCandidates.length > 0) {
              const candidateEmbedRes = await ai.models.embedContent({
                model: 'gemini-embedding-2',
                contents: validCandidates.map((c) => `${c.title}\n${c.content}`.trim()),
              });
              const embeddings = candidateEmbedRes.embeddings ?? [];
              validCandidates.forEach((cand, idx) => {
                const vec = embeddings[idx]?.values;
                if (vec && vec.length > 0) {
                  scoredMatches.push({
                    id: cand.id,
                    title: cand.title,
                    content: cand.content,
                    category: cand.category || 'عام',
                    similarity: Number(cosineSimilarity(queryVector, vec).toFixed(4)),
                    source: 'catalog',
                  });
                }
              });
            }

            if (includeSavedLibrary) {
              const sqlUserId = await tryGetOptionalSqlUserId(req);
              if (sqlUserId !== null) {
                const savedRows = await listSemanticItems(sqlUserId);
                for (const row of savedRows) {
                  try {
                    const vec = JSON.parse(row.embeddingJson) as number[];
                    if (Array.isArray(vec) && vec.length > 0) {
                      scoredMatches.push({
                        id: `sql_${row.id}`,
                        title: row.title,
                        content: row.content,
                        category: row.category,
                        similarity: Number(cosineSimilarity(queryVector, vec).toFixed(4)),
                        source: 'sql_library',
                      });
                    }
                  } catch {
                    // Ignore malformed embedding row
                  }
                }
              }
            }

            scoredMatches.sort((a, b) => b.similarity - a.similarity);
            res.json({
              matches: scoredMatches,
              queryDimensions: queryVector.length,
              model: 'gemini-embedding-2',
            });
            return;
          }
        } catch {
          // Fall through cleanly to trigram semantic matcher
        }
      }

      const fallbackQuery = cleanQuery || 'روايات';
      const queryVec = computeTrigramEmbedding(fallbackQuery, 256);
      const normQuery = normalizeArabicForAi(fallbackQuery);
      const fallbackMatches = validCandidates
        .map((cand) => {
          const docVec = computeTrigramEmbedding(`${cand.title} ${cand.title} ${cand.category || ''} ${cand.content}`, 256);
          const baseCos = cosineSimilarity(queryVec, docVec);
          const bonus = normQuery && normalizeArabicForAi(cand.title).includes(normQuery) ? 0.25 : 0;
          return {
            id: cand.id,
            title: cand.title,
            content: cand.content,
            category: cand.category || 'عام',
            similarity: Number(Math.min(0.99, Math.max(0.05, baseCos + bonus)).toFixed(4)),
            source: 'catalog' as const,
          };
        })
        .sort((a, b) => b.similarity - a.similarity);

      res.json({
        matches: fallbackMatches,
        queryDimensions: 256,
        model: 'semantic-trigram-fallback',
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر تنفيذ المطابقة الدلالية.'),
      });
    }
  });

  // 6. Preset Voices listing for Live API
  app.get('/api/ai/voices', async (_req, res) => {
    try {
      const { liveAi } = ensureClients();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const voiceRes = await (liveAi as any).voices.list({
        type: ['prebuilt'],
        page_size: 40,
      });
      const voices = Array.isArray(voiceRes?.voices)
        ? voiceRes.voices.slice(0, 24).map((v: Record<string, unknown>) => ({
            id: String(v.id || 'Zephyr'),
            displayName: String(v.display_name || v.id || 'Zephyr'),
            description: String(v.description || ''),
            gender: String(v.gender || ''),
          }))
        : [];
      res.json({ voices });
    } catch {
      res.json({
        voices: [
          { id: 'Zephyr', displayName: 'Zephyr', description: 'صوت واضح ومتوازن' },
          { id: 'Puck', displayName: 'Puck', description: 'صوت حيوي ومشرق' },
          { id: 'Charon', displayName: 'Charon', description: 'صوت عميق وهادئ' },
          { id: 'Kore', displayName: 'Kore', description: 'صوت دافئ وواضح' },
          { id: 'Fenrir', displayName: 'Fenrir', description: 'صوت جهوري متزن' },
          { id: 'Aoede', displayName: 'Aoede', description: 'صوت تعبيري سلس' },
        ],
      });
    }
  });

  // 7. Cloud SQL Workspace Persistence Endpoints (Firebase ID Token authenticated)
  app.get('/api/sql/workspace', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const sqlUser = await getOrCreateSqlUser(authUser);
      const toolType =
        typeof req.query.toolType === 'string' && req.query.toolType.trim()
          ? req.query.toolType.trim()
          : undefined;
      const items = await listWorkspaceItems(sqlUser.id, toolType);
      res.json({ items });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر قراءة الأرشيف من Cloud SQL.'),
      });
    }
  });

  app.post('/api/sql/workspace', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const { toolType = 'chat', title = '', inputSummary = '', outputJson = {} } = (req.body ||
        {}) as {
        toolType?: string;
        title?: string;
        inputSummary?: string;
        outputJson?: Record<string, unknown>;
      };

      if (!title.trim()) {
        res.status(400).json({ error: 'يرجى تحديد عنوان للسجل.' });
        return;
      }

      const sqlUser = await getOrCreateSqlUser(authUser);
      const item = await createWorkspaceItem({
        userId: sqlUser.id,
        toolType: String(toolType || 'chat'),
        title: title.trim(),
        inputSummary: String(inputSummary || '').trim(),
        outputJson:
          outputJson && typeof outputJson === 'object' ? outputJson : { value: outputJson },
      });
      res.status(201).json({ item });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر حفظ السجل في Cloud SQL.'),
      });
    }
  });

  app.delete('/api/sql/workspace/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const itemId = Number(req.params.id);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        res.status(400).json({ error: 'معرف السجل غير صالح.' });
        return;
      }
      const sqlUser = await getOrCreateSqlUser(authUser);
      const removed = await deleteWorkspaceItem(itemId, sqlUser.id);
      if (!removed) {
        res.status(404).json({ error: 'السجل غير موجود أو لا تملك صلاحية حذفه.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر حذف السجل.'),
      });
    }
  });

  app.get('/api/sql/semantic', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const sqlUser = await getOrCreateSqlUser(authUser);
      const rows = await listSemanticItems(sqlUser.id);
      res.json({
        items: rows.map((r) => ({
          id: r.id,
          title: r.title,
          content: r.content,
          category: r.category,
          createdAt: r.createdAt,
        })),
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر جلب المكتبة الدلالية.'),
      });
    }
  });

  app.post('/api/sql/semantic', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const { title = '', content = '', category = 'ملاحظة' } = (req.body || {}) as {
        title?: string;
        content?: string;
        category?: string;
      };
      if (!title.trim() || !content.trim()) {
        res.status(400).json({ error: 'يرجى إدخال العنوان والمحتوى لإضافته للمكتبة الدلالية.' });
        return;
      }

      let vector: number[] = [];
      if (getApiKey()) {
        try {
          const { ai } = ensureClients();
          const embedRes = await ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: `${title.trim()}\n${content.trim()}`,
          });
          vector = embedRes.embeddings?.[0]?.values ?? [];
        } catch {
          vector = [];
        }
      }
      if (vector.length === 0) {
        vector = computeTrigramEmbedding(`${title.trim()}\n${content.trim()}`, 256);
      }

      const sqlUser = await getOrCreateSqlUser(authUser);
      const created = await createSemanticItem({
        userId: sqlUser.id,
        title: title.trim(),
        content: content.trim(),
        category: String(category || 'ملاحظة').trim(),
        embedding: vector,
      });

      res.status(201).json({
        item: {
          id: created.id,
          title: created.title,
          content: created.content,
          category: created.category,
          createdAt: created.createdAt,
        },
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر حفظ العنصر في المكتبة الدلالية.'),
      });
    }
  });

  app.delete('/api/sql/semantic/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const itemId = Number(req.params.id);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        res.status(400).json({ error: 'معرف العنصر غير صالح.' });
        return;
      }
      const sqlUser = await getOrCreateSqlUser(authUser);
      const removed = await deleteSemanticItem(itemId, sqlUser.id);
      if (!removed) {
        res.status(404).json({ error: 'العنصر غير موجود.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر حذف العنصر.'),
      });
    }
  });
}

// 8. Live API WebSocket Bridge (/ws/live-voice and /ws/live-translate)
export function attachLiveWebSocketServer(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', 'http://localhost');
      if (url.pathname !== '/ws/live-voice' && url.pathname !== '/ws/live-translate') {
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request) => {
    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const { liveAi } = ensureClients();
      const parsedUrl = new URL(request.url || '/', 'http://localhost');
      const isTranslate = parsedUrl.pathname === '/ws/live-translate';

      if (isTranslate) {
        const targetLanguageCode =
          parsedUrl.searchParams.get('targetLanguageCode')?.trim() || 'en';
        const voice = parsedUrl.searchParams.get('voice')?.trim() || 'mirror';

        session = await liveAi.live.connect({
          model: 'gemini-4-live-translate',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode,
              echoTargetLanguage: false,
            },
            ...(voice && voice !== 'mirror'
              ? {
                  speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
                  },
                }
              : {}),
          },
          callbacks: {
            onopen: () => {
              safeSend({ ready: true, mode: 'translate', targetLanguageCode });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({ inputTranscript: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                safeSend({ outputTranscript: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({ audio: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                safeSend({ interrupted: true });
              }
            },
            onerror: (err: unknown) => {
              safeSend({
                error: formatGeminiErrorMessage(err, 'حدث خطأ في اتصال الترجمة الصوتية.'),
              });
            },
            onclose: () => {
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      } else {
        const voice = parsedUrl.searchParams.get('voice')?.trim() || 'Zephyr';
        const thinkingParam = parsedUrl.searchParams.get('thinkingLevel')?.trim() || 'minimal';
        const systemInstruction =
          parsedUrl.searchParams.get('systemInstruction')?.trim() ||
          'أنت «ذكاء عاصم»، متحدث لبق وذكي وسريع الاستجابة بالعربية الفصحى المريحة (أو لغة المتحدث). اجعل إجاباتك الصوتية طبيعية وواضحة ومفيدة.';

        const thinkingMap: Record<string, ThinkingLevel> = {
          low: ThinkingLevel.LOW,
          medium: ThinkingLevel.MEDIUM,
          high: ThinkingLevel.HIGH,
        };
        const selectedThinking = thinkingMap[thinkingParam];

        session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            ...(selectedThinking
              ? { thinkingConfig: { thinkingLevel: selectedThinking } }
              : {}),
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              safeSend({ ready: true, mode: 'voice', voice });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({ inputTranscript: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                safeSend({ outputTranscript: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({ audio: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                safeSend({ interrupted: true });
              }
              if (content?.interactionStatus) {
                safeSend({ interactionStatus: content.interactionStatus });
              }
            },
            onerror: (err: unknown) => {
              safeSend({
                error: formatGeminiErrorMessage(err, 'حدث خطأ في اتصال المحادثة الصوتية.'),
              });
            },
            onclose: () => {
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      }

      clientWs.on('message', (raw) => {
        if (!session) return;
        try {
          const msg = JSON.parse(raw.toString()) as {
            audio?: string;
            video?: string;
            text?: string;
          };
          if (msg.audio) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (msg.video && !isTranslate) {
            session.sendRealtimeInput({
              video: { data: msg.video, mimeType: 'image/jpeg' },
            });
          } else if (msg.text && !isTranslate) {
            session.sendRealtimeInput({ text: msg.text });
          }
        } catch {
          // Ignore malformed WS message frame
        }
      });

      clientWs.on('close', () => {
        isClosed = true;
        try {
          session?.close();
        } catch {
          // Ignore close error
        }
      });
    } catch (err) {
      safeSend({
        error: formatGeminiErrorMessage(
          err,
          'تعذر إنشاء جلسة الاتصال الصوتي المباشر مع Gemini Live API.'
        ),
      });
      clientWs.close();
    }
  });
}
