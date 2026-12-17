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
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return 'تعذر التحقق من صلاحية مفتاح API في Settings > Secrets.';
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
        const lower = cleanMsg.toLowerCase();
        if (/من أنت|من انت|ماذا يمكنك|عرف بنفسك|عرفني عليك/.test(lower)) {
          res.json({
            reply:
              'أنا «ذكاء عاصم»، المساعد الذكي لمنصة «عاصم — لعالم مزدهر واسع»، طوّرني المبدع عاصم حسن زاهر حسن زاهر.',
            sources: [],
            thoughts: [],
            model: 'live-grounding-fallback',
          });
          return;
        }
        if (/صانعك|من صنعك|من انشأك|من أنشأك|مطورك|عاصم زاهر|عاصم حسن/.test(lower)) {
          res.json({
            reply:
              'صانعي ومبتكري هو الشاب اليمني المبدع «عاصم حسن زاهر حسن زاهر» (مواليد 2006/02/08 — اليمن — محافظة حجة — خيران المحرق — بيت خليل)، مؤلف ثلاثية «وريث العنقاء: رمح الثأر».',
            sources: [],
            thoughts: [],
            model: 'live-grounding-fallback',
          });
          return;
        }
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
              res.json({
                reply: `الناتج الصحيح للعملية الحسابية (${cleanedMath}) هو: **${fmt}**`,
                sources: [],
                thoughts: [],
                model: 'live-grounding-fallback',
              });
              return;
            }
          } catch {}
        }

        const liveOnly = await Promise.race([
          gatherLiveGrounding(cleanMsg),
          new Promise<{ contextText: string; sources: Array<{ title: string; url: string }> }>(
            (resolve) => setTimeout(() => resolve({ contextText: '', sources: [] }), 4500)
          ),
        ]);
        const replyText = liveOnly.contextText
          ? liveOnly.contextText
          : `أهلاً بك في منصة عاصم! استلمت رسالتك: «${cleanMsg}». للحصول على قدرات التوليد الكاملة، أضف GEMINI_API_KEY في إعدادات بيئة الخادم، وحتى ذلك الحين يمكنك البحث عن أي موضوع معرفي وسأجلب لك خلاصته ومصادره مباشرة.`;
        res.json({
          reply: replyText,
          sources: liveOnly.sources,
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
      }

      res.json({
        reply,
        sources,
        thoughts,
        model: executionModel,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر الحصول على رد من مساعد المحادثة.'),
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

      const { ai } = ensureClients();
      const grounding = await gatherLiveGrounding(cleanQuery, validUrls);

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

      res.json({
        report,
        sources: cited.length > 0 ? cited : grounding.sources,
        thoughts,
        model: 'gemini-3.5-flash-lite',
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

      const { ai } = ensureClients();
      let interactionInput: Array<Record<string, unknown>> | string;
      let fallbackContents: Array<
        string | { inlineData: { data: string; mimeType: string } }
      >;
      let extractedChars = 0;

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

  // 4. Calibrated Decisions API (gemini-decision-2 on v1beta)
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

      const { decisionsAi } = ensureClients();

      // Batch items mode (sorting/scoring multiple entries against shared questions)
      if (Array.isArray(items) && items.length > 0) {
        const cleanItems = items.slice(0, 12).filter((it) => it && it.text?.trim());
        if (cleanItems.length === 0) {
          res.status(400).json({ error: 'يرجى إدخال نصوص صالحة للفرز والتقييم.' });
          return;
        }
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
      }

      if (!input || (typeof input === 'string' && !input.trim())) {
        res.status(400).json({ error: 'يرجى إدخال المحتوى المراد تقييمه أو تصنيفه.' });
        return;
      }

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
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر تشغيل محرك القرار والتقييم (gemini-decision-2).'),
      });
    }
  });

  // 5. Semantic & Multimodal Embedding Search / Match (gemini-embedding-2)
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
      if (!queryVector || queryVector.length === 0) {
        res.status(502).json({ error: 'لم يتم إرجاع متجه دلالي للاستعلام.' });
        return;
      }

      const scoredMatches: Array<{
        id: string;
        title: string;
        content: string;
        category: string;
        similarity: number;
        source: 'catalog' | 'sql_library';
      }> = [];

      // Embed provided candidate documents/items cleanly
      const validCandidates = (Array.isArray(candidates) ? candidates : [])
        .filter((c) => c && (c.title?.trim() || c.content?.trim()))
        .slice(0, 20);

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

      // Include user's pre-embedded Cloud SQL semantic_library items if authenticated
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
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, 'تعذر تنفيذ المطابقة الدلالية (gemini-embedding-2).'),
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
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر قراءة الأرشيف من Cloud SQL.',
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
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ السجل في Cloud SQL.',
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
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف السجل.',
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
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر جلب المكتبة الدلالية.',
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

      const { ai } = ensureClients();
      const embedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: `${title.trim()}\n${content.trim()}`,
      });
      const vector = embedRes.embeddings?.[0]?.values;
      if (!vector || vector.length === 0) {
        res.status(502).json({ error: 'تعذر توليد البصمة الدلالية للمحتوى.' });
        return;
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
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف العنصر.',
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
