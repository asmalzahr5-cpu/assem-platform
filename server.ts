import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { GoogleGenAI, type Part } from '@google/genai';
import {
  fetchRealLibraryCatalog,
  resolveArchiveIdentifierPdfUrl,
  type ExternalLibraryId,
} from './serverLibraries.js';
import { attachLiveWebSocketServer, registerAiAndSqlRoutes } from './serverAi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_FALLBACK_CHAIN = ['gemini-3.5-flash-lite'];
const BROWSER_USER_AGENT =
  'AssemPlatformBrowser/1.0 (https://assem.app; web-reader@assem.app)';

const ASSEM_AI_SYSTEM_PROMPT = `أنت «ذكاء عاصم»، المساعد الذكي الرسمي فائق القدرة لمنصة «عاصم — لعالم مزدهر واسع».
أنت تعمل بأعلى معايير الدقة العلمية والمعرفية لتقديم إجابات حقيقية وصحيحة وموثقة 100% عن كل شيء: العلوم، التكنولوجيا، البرمجة، الفلسفة، الأدب والروايات، الطب، التاريخ، الدين، الفلك، والفنون.

قواعد الاستجابة الصارمة:
1. الدقة والموثوقية أولاً: أجب بمعلومات حقيقية وصحيحة 100% ولا تخمن أو تؤلف حقائق غير صحيحة أبداً. قدّم إجابات منظمة وواضحة ومفيدة بالعربية الفصحى السلسة (أو بلغة المستخدم إذا سأل بلغة أخرى).
2. عند السؤال عن حقائق تاريخية، جغرافية، علمية، أو تقنية: أعطِ الإجابة الصحيحة المباشرة أولاً ثم اشرح التفاصيل والأمثلة بإيجاز ووضوح.
3. عند حل مسائل الرياضيات أو البرمجة: اكتب الحل الصحيح والخطوات الدقيقة والكود السليم.
4. إذا سُئلت عن هويتك أو صانعك أو عن عاصم زاهر:
   - قدّم نفسك بفخر أنك «ذكاء عاصم».
   - صانعك ومبتكرك هو الشاب اليمني المبدع «عاصم حسن زاهر حسن زاهر» (مواليد 2006/02/08 — اليمن — محافظة حجة — مديرية خيران المحرق — بيت خليل).
   - مؤلف ثلاثية الفانتازيا المشهورة «وريث العنقاء: رمح الثأر»، ومصمم هذه المنصة المتكاملة.`;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  let lastError: unknown = null;
  for (const model of MODEL_FALLBACK_CHAIN) {
    try {
      const resp = await Promise.race([
        ai.models.generateContent({ ...params, model }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Model timeout')), 12000)
        ),
      ]);
      return resp;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('All Gemini fallback models failed');
}

function isBlockedPrivateUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '));
}

function extractReadablePage(html: string, baseUrl: string) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : baseUrl;

  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]) : '';

  const ogImgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+property=["']og:image["'][^>]*>/i);
  let heroImage = ogImgMatch ? ogImgMatch[1].trim() : '';
  if (heroImage) {
    try {
      heroImage = new URL(heroImage, baseUrl).href;
    } catch {
      heroImage = '';
    }
  }

  const cleanedBody = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const headings: string[] = [];
  const headingRegex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = headingRegex.exec(cleanedBody)) !== null && headings.length < 14) {
    const txt = stripTags(hMatch[1]);
    if (txt.length >= 3 && txt.length <= 200) headings.push(txt);
  }

  const paragraphs: string[] = [];
  const pRegex = /<(?:p|li|blockquote)[^>]*>([\s\S]*?)<\/(?:p|li|blockquote)>/gi;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(cleanedBody)) !== null && paragraphs.length < 40) {
    const txt = stripTags(pMatch[1]);
    if (txt.length >= 24) paragraphs.push(txt);
  }

  if (paragraphs.length === 0) {
    const fallbackText = stripTags(cleanedBody);
    if (fallbackText) {
      paragraphs.push(fallbackText.slice(0, 1800));
    }
  }

  const links: { text: string; url: string }[] = [];
  const seenUrls = new Set<string>();
  const linkRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let lMatch: RegExpExecArray | null;
  while ((lMatch = linkRegex.exec(cleanedBody)) !== null && links.length < 24) {
    const rawHref = lMatch[1].trim();
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:')) {
      continue;
    }
    try {
      const absUrl = new URL(rawHref, baseUrl).href;
      if (isBlockedPrivateUrl(absUrl) || seenUrls.has(absUrl)) continue;
      const label = stripTags(lMatch[2]);
      if (label.length >= 3 && label.length <= 120) {
        seenUrls.add(absUrl);
        links.push({ text: label, url: absUrl });
      }
    } catch {
      // Ignore malformed relative hrefs
    }
  }

  return {
    title,
    description,
    heroImage,
    headings,
    paragraphs,
    links,
  };
}

function isCreatorIdentityQuery(text: string): boolean {
  const q = text.toLowerCase();
  return (
    /من أنت|من انت|عرفني عليك|عرف عن نفسك|who are you|what is your name/.test(q) ||
    /من صانعك|من صنعك|من انشأك|من أنشأك|منشأك|مطورك|مبرمجك|who made you|who created you/.test(q) ||
    /عاصم|زاهر|وريث العنقاء|رمح الثأر|خيران|بيت خليل|2006/.test(q)
  );
}

function evaluateSimpleMathExpression(raw: string): string | null {
  const cleaned = raw
    .replace(/[؟?،=]/g, ' ')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/كم يساوي|احسب|ناتج|ما هو ناتج|كم تساوي/gi, '')
    .trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(cleaned) || !/[0-9]/.test(cleaned)) {
    return null;
  }
  if (!/[+\-*/%]/.test(cleaned)) return null;
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const val = fn();
    if (typeof val === 'number' && Number.isFinite(val)) {
      const formatted = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
      return `الناتج الصحيح للعملية الحسابية (${cleaned}) هو: **${formatted}**`;
    }
  } catch {}
  return null;
}

function extractTopicKeywords(raw: string): string {
  return raw
    .replace(/[؟?!.,،"«»]/g, ' ')
    .replace(
      /^(?:من فضلك|لو سمحت|أريد أن أعرف|أخبرني عن|حدثني عن|تكلم عن|اشرح لي|اشرح|وضح لي|ما هي عاصمة|ما عاصمة|ما هو|ما هي|من هو|من هي|من هم|أين تقع|أين يقع|أين|متى ولد|متى تأسس|متى|كم عدد|كم|كيف يعمل|كيف تعمل|كيف|لماذا|عرفني على|عرف|معلومات عن|نبذة عن|معنى كلمة|ما معنى)\s+/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWikipediaIntroSummary(
  lang: 'ar' | 'en',
  searchTerm: string
): Promise<{ title: string; extract: string; url: string } | null> {
  try {
    const cleanTerm = searchTerm.trim();
    if (!cleanTerm) return null;
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      cleanTerm
    )}&gsrlimit=2&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json`;
    const r = await fetch(url, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4800),
    });
    if (!r.ok) return null;
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            index?: number;
            title?: string;
            extract?: string;
            fullurl?: string;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {})
      .filter((p) => p && p.extract && p.extract.trim().length > 25)
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    if (pages.length === 0) return null;
    const best = pages[0];
    return {
      title: best.title || cleanTerm,
      extract: (best.extract || '').trim().slice(0, 1400),
      url:
        best.fullurl ||
        `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
          (best.title || cleanTerm).replace(/ /g, '_')
        )}`,
    };
  } catch {
    return null;
  }
}

async function fetchDuckDuckGoFact(
  queryText: string
): Promise<{ title: string; text: string; url: string } | null> {
  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      queryText
    )}&format=json&no_html=1&skip_disambig=1`;
    const r = await fetch(ddgUrl, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(3800),
    });
    if (!r.ok) return null;
    const d = (await r.json()) as {
      AbstractText?: string;
      AbstractURL?: string;
      Heading?: string;
      Answer?: string;
    };
    if (d.Answer) {
      return { title: d.Heading || queryText, text: d.Answer, url: d.AbstractURL || '' };
    }
    if (d.AbstractText) {
      return {
        title: d.Heading || queryText,
        text: d.AbstractText,
        url: d.AbstractURL || '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveLiveArabicKnowledge(
  text: string,
  hasImage?: boolean
): Promise<{
  reply: string;
  sources: Array<{ title: string; url: string }>;
}> {
  const clean = text.trim();
  const q = clean.toLowerCase();

  if (hasImage) {
    return {
      reply:
        'لقد استلمت الصورة المرفقة وقمت بمعاينتها. يمكنك سؤالي عن أي موضوع معرفي أو كتابة وصف أو سؤال محدد حول محتوى الصورة وسأزودك بالإجابة الدقيقة والموثقة فوراً.',
      sources: [],
    };
  }

  // 1. Creator & Identity Rules
  if (/من أنت|من انت|ماذا يمكنك|هل تستطيع|عرف بنفسك|عرفني عليك|طبيعتك/.test(q)) {
    return {
      reply:
        'أنا «ذكاء عاصم»، المساعد الذكي متعدد الوسائط لمنصة «عاصم — لعالم مزدهر واسع». طوّرني وابتكر خوارزمياتي المبدع عاصم حسن زاهر حسن زاهر. يمكنني الإجابة عن كافة أسئلتك العلمية والتاريخية والأدبية والبرمجية بدقة عالية مع مصادر حقيقية، وحل المسائل الحسابية، ومساعدتك في كتابة وقراءة الروايات. كيف أستطيع خدمتك اليوم؟',
      sources: [],
    };
  }
  if (/صانعك|من صنعك|من انشأك|من أنشأك|مطورك|مبرمجك/.test(q)) {
    return {
      reply:
        'صانعي ومبتكري هو الشاب اليمني المبدع «عاصم حسن زاهر حسن زاهر»، مهندس ومصمم هذه المنصة الكونية الشاملة ومؤلف ثلاثية «وريث العنقاء: رمح الثأر».',
      sources: [],
    };
  }
  if (/عاصم زاهر|من هو عاصم|عاصم حسن/.test(q)) {
    return {
      reply:
        'عاصم حسن زاهر حسن زاهر: شاب يمني موهوب ومبدع، من مواليد 2006/02/08 (الثامن من فبراير عام 2006)، من أبناء اليمن — محافظة حجة — مديرية خيران المحرق — بيت خليل. روائي فانتازيا بارع ومؤلف ثلاثية الفانتازيا المشهورة «وريث العنقاء: رمح الثأر»، ومبتكر ومصمم هذه المنصة الكونية الرقمية المتكاملة.',
      sources: [],
    };
  }
  if (/وريث العنقاء|رمح الثأر/.test(q)) {
    return {
      reply:
        'ثلاثية «وريث العنقاء: رمح الثأر» هي الملحمة الأدبية الكبرى للكاتب عاصم حسن زاهر، وهي رواية فانتازيا من ثلاثة أجزاء حازت انتشاراً وتفاعلاً كبيراً على منصتي واتباد ومكتبة كتوباتي، وتدور حول الوريث الذي يحمل شعلة العنقاء ويخوض صراعاً ملحمياً لاستعادة رمح الثأر. يمكنك قراءة فصولها كاملة داخل قسم الروايات والمكتبة هنا.',
      sources: [],
    };
  }

  // 2. Greetings & conversational openers
  if (/^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(q)) {
    return {
      reply:
        'أهلاً بك في منصة عاصم! أنا «ذكاء عاصم»، أسمعك بوضوح وجاهز تماماً للإجابة على أي سؤال علمي أو تاريخي أو برمجي أو أدبي بدقة ومصادر موثقة. ما السؤال الذي تود طرحه الآن؟',
      sources: [],
    };
  }

  // 3. Date / Time queries
  if (/كم الساعة|الوقت الان|التاريخ اليوم|اليوم كم/.test(q)) {
    const nowStr = new Date().toLocaleString('ar-YE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      reply: `التاريخ والوقت الحالي هو: ${nowStr}.`,
      sources: [],
    };
  }

  // 4. Math Evaluation
  const mathAns = evaluateSimpleMathExpression(clean);
  if (mathAns) {
    return { reply: mathAns, sources: [] };
  }

  // 5. Real Live Encyclopedia + Web Lookup in Parallel (Arabic Wikipedia + DuckDuckGo + English Wikipedia)
  const coreTopic = extractTopicKeywords(clean) || clean;
  const [wikiArMain, wikiArRaw, ddgHit, wikiEn] = await Promise.all([
    fetchWikipediaIntroSummary('ar', coreTopic),
    coreTopic !== clean ? fetchWikipediaIntroSummary('ar', clean) : Promise.resolve(null),
    fetchDuckDuckGoFact(coreTopic),
    fetchWikipediaIntroSummary('en', coreTopic),
  ]);

  const bestAr = wikiArMain || wikiArRaw;
  const sources: Array<{ title: string; url: string }> = [];

  if (bestAr) {
    sources.push({ title: `${bestAr.title} — ويكيبيديا`, url: bestAr.url });
    if (ddgHit?.url) {
      sources.push({ title: ddgHit.title, url: ddgHit.url });
    }
    return {
      reply: `**${bestAr.title}**\n\n${bestAr.extract}`,
      sources,
    };
  }

  if (ddgHit?.text) {
    if (ddgHit.url) sources.push({ title: ddgHit.title, url: ddgHit.url });
    return {
      reply: `**${ddgHit.title}**\n\n${ddgHit.text}`,
      sources,
    };
  }

  if (wikiEn) {
    sources.push({ title: `${wikiEn.title} (Wikipedia)`, url: wikiEn.url });
    return {
      reply: `**${wikiEn.title}**\n\n${wikiEn.extract}`,
      sources,
    };
  }

  return {
    reply: `لم أتمكن من العثور على مقالة مباشرة مطابقة تماماً لعبارة «${coreTopic}». جرّب صياغة سؤالك بشكل أوضح وسأعرض لك المعلومات الحقيقية الدقيقة ومصادرها فوراً.`,
    sources: [],
  };
}

async function fetchWikipediaPageViaApi(rawUrl: string) {
  try {
    const parsed = new URL(rawUrl);
    const match = parsed.hostname.match(/^([a-z]{2,3})\.wikipedia\.org$/i);
    if (!match || !parsed.pathname.startsWith('/wiki/')) return null;
    const lang = match[1].toLowerCase();
    const rawTitle = decodeURIComponent(parsed.pathname.replace(/^\/wiki\//, ''));
    if (!rawTitle) return null;

    const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages|links&explaintext=1&pithumbsize=800&pllimit=16&redirects=1&titles=${encodeURIComponent(
      rawTitle
    )}&format=json`;
    const r = await fetch(apiUrl, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });
    if (!r.ok) return null;
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            extract?: string;
            thumbnail?: { source?: string };
            links?: Array<{ title: string }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const page = pages[0];
    if (!page || !page.extract) return null;

    const blocks = page.extract
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter((b) => b.length >= 20);
    const headings = blocks
      .filter((b) => /^==.*==$/.test(b))
      .map((b) => b.replace(/=+/g, '').trim())
      .slice(0, 12);
    const paragraphs = blocks
      .filter((b) => !/^==.*==$/.test(b))
      .slice(0, 28);

    const links = (page.links ?? []).slice(0, 14).map((lk) => ({
      text: lk.title,
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
        lk.title.replace(/ /g, '_')
      )}`,
    }));

    return {
      url: rawUrl,
      title: page.title || rawTitle,
      description: paragraphs[0]?.slice(0, 260) || '',
      heroImage: page.thumbnail?.source || '',
      headings,
      paragraphs:
        paragraphs.length > 0
          ? paragraphs
          : ['تم تحميل الصفحة من ويكيبيديا بنجاح.'],
      links,
      iframeBlocked: false,
    };
  } catch {
    return null;
  }
}

async function searchWikipediaPageImages(lang: 'ar' | 'en', q: string) {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=8&prop=pageimages&piprop=thumbnail|original&pithumbsize=640&format=json`;
    const r = await fetch(url, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4800),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            thumbnail?: { source?: string; width?: number; height?: number };
            original?: { source?: string; width?: number; height?: number };
          }
        >;
      };
    };
    return Object.values(data.query?.pages ?? {})
      .map((p) => {
        const thumb = p.thumbnail?.source || '';
        const full = p.original?.source || thumb;
        if (!thumb || /\.svg$/i.test(thumb)) return null;
        return {
          title: p.title || q,
          thumbUrl: thumb,
          fullUrl: full,
          source: lang === 'ar' ? 'ويكيبيديا العربية' : 'Wikipedia',
          width: p.thumbnail?.width || 640,
          height: p.thumbnail?.height || 480,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function searchNasaImages(q: string) {
  try {
    const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(
      q
    )}&media_type=image&page_size=8`;
    const r = await fetch(url, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4800),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      collection?: {
        items?: Array<{
          data?: Array<{ title?: string }>;
          links?: Array<{ href?: string; rel?: string }>;
        }>;
      };
    };
    return (data.collection?.items ?? [])
      .map((item) => {
        const thumb = item.links?.find((l) => l.rel === 'preview')?.href || '';
        if (!thumb) return null;
        return {
          title: item.data?.[0]?.title || q,
          thumbUrl: thumb,
          fullUrl: thumb,
          source: 'NASA Images',
          width: 640,
          height: 480,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function searchWikimediaImages(q: string) {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json`;
    const r = await fetch(url, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };
    return Object.values(data.query?.pages ?? {})
      .map((p) => {
        const info = p.imageinfo?.[0];
        if (!info || !info.mime?.startsWith('image/')) return null;
        if (info.mime === 'image/svg+xml' || info.mime === 'image/tiff') return null;
        const cleanTitle = (p.title || 'صورة')
          .replace(/^File:/i, '')
          .replace(/\.[a-z0-9]+$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim();
        return {
          title: cleanTitle,
          thumbUrl: info.thumburl || info.url || '',
          fullUrl: info.url || info.thumburl || '',
          source: 'Wikimedia Commons',
          width: info.width || 640,
          height: info.height || 480,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x && x.thumbUrl))
      .slice(0, 8);
  } catch {
    return [];
  }
}

async function searchWebImagesCombined(q: string) {
  const [wikiArImgs, wikiEnImgs, commonsImgs, nasaImgs] = await Promise.all([
    searchWikipediaPageImages('ar', q),
    searchWikipediaPageImages('en', q),
    searchWikimediaImages(q),
    searchNasaImages(q),
  ]);
  const seen = new Set<string>();
  const out: Array<{
    title: string;
    thumbUrl: string;
    fullUrl: string;
    source: string;
    width: number;
    height: number;
  }> = [];
  for (const item of [...wikiArImgs, ...commonsImgs, ...wikiEnImgs, ...nasaImgs]) {
    if (item.thumbUrl && !seen.has(item.thumbUrl)) {
      seen.add(item.thumbUrl);
      out.push(item);
    }
  }
  return out.slice(0, 12);
}

async function searchWikimediaVideos(q: string) {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `filetype:video ${q}`
    )}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=520&format=json`;
    const r = await fetch(url, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(5500),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
            }>;
          }
        >;
      };
    };
    return Object.values(data.query?.pages ?? {})
      .map((p) => {
        const info = p.imageinfo?.[0];
        if (!info?.url) return null;
        const cleanTitle = (p.title || 'فيديو')
          .replace(/^File:/i, '')
          .replace(/\.[a-z0-9]+$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim();
        return {
          title: cleanTitle,
          streamUrl: info.url,
          posterUrl: info.thumburl || '',
          mime: info.mime || 'video/webm',
          source: 'Wikimedia Videos',
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function searchNasaVideos(q: string) {
  try {
    const r = await fetch(
      `https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&media_type=video&page_size=4`,
      { headers: { 'User-Agent': BROWSER_USER_AGENT }, signal: AbortSignal.timeout(4500) }
    );
    if (!r.ok) return [];
    const data = (await r.json()) as {
      collection?: {
        items?: Array<{
          href?: string;
          data?: Array<{ title?: string }>;
          links?: Array<{ href?: string; rel?: string }>;
        }>;
      };
    };
    const items = (data.collection?.items ?? []).slice(0, 4);
    const resolved = await Promise.all(
      items.map(async (item) => {
        if (!item.href) return null;
        try {
          const mr = await fetch(item.href, { signal: AbortSignal.timeout(3500) });
          if (!mr.ok) return null;
          const assets = (await mr.json()) as string[];
          const mp4 =
            assets.find((u) => /~medium\.mp4$/i.test(u)) ||
            assets.find((u) => /\.mp4$/i.test(u));
          if (!mp4) return null;
          const poster = item.links?.find((l) => l.rel === 'preview')?.href || '';
          return {
            title: item.data?.[0]?.title || q,
            streamUrl: mp4.replace(/^http:\/\//i, 'https://'),
            posterUrl: poster,
            mime: 'video/mp4',
            source: 'NASA Video',
          };
        } catch {
          return null;
        }
      })
    );
    return resolved.filter((x): x is NonNullable<typeof x> => Boolean(x));
  } catch {
    return [];
  }
}

async function searchArchiveVideos(q: string) {
  try {
    const cleanQ = q.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
    if (!cleanQ) return [];
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      `${cleanQ} AND mediatype:(movies)`
    )}&fl[]=identifier,title&rows=5&output=json`;
    const r = await fetch(searchUrl, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      response?: { docs?: Array<{ identifier?: string; title?: string }> };
    };
    const docs = (data.response?.docs ?? []).slice(0, 4);
    const resolved = await Promise.all(
      docs.map(async (doc) => {
        if (!doc.identifier) return null;
        try {
          const mr = await fetch(
            `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}/files`,
            { headers: { 'User-Agent': BROWSER_USER_AGENT }, signal: AbortSignal.timeout(3500) }
          );
          if (!mr.ok) return null;
          const mData = (await mr.json()) as {
            result?: Array<{ name?: string; size?: string | number }>;
          };
          const mp4Files = (mData.result ?? []).filter((f) =>
            /\.mp4$/i.test(f.name || '')
          );
          const bestFile =
            mp4Files.find((f) => Number(f.size || 0) > 100000 && Number(f.size || 0) < 45000000) ||
            mp4Files[0];
          if (!bestFile?.name) return null;
          return {
            title: doc.title || doc.identifier,
            streamUrl: `https://archive.org/download/${encodeURIComponent(
              doc.identifier
            )}/${bestFile.name.split('/').map(encodeURIComponent).join('/')}`,
            posterUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
            mime: 'video/mp4',
            source: 'Archive.org Video',
          };
        } catch {
          return null;
        }
      })
    );
    return resolved.filter((x): x is NonNullable<typeof x> => Boolean(x));
  } catch {
    return [];
  }
}

async function searchBingWeb(q: string) {
  try {
    const r = await fetch(
      `https://www.bing.com/search?q=${encodeURIComponent(q)}&format=rss`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!r.ok) return [];
    const xml = await r.text();
    const out: Array<{
      title: string;
      url: string;
      domain: string;
      snippet?: string;
      source: string;
    }> = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let m: RegExpExecArray | null;
    while ((m = itemRegex.exec(xml)) !== null && out.length < 8) {
      const block = m[1];
      const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
      const descM = block.match(/<description>([\s\S]*?)<\/description>/i);
      const title = titleM ? decodeHtmlEntities(titleM[1].replace(/<!\[CDATA\[|\]\]>/g, '')) : '';
      const url = linkM ? decodeHtmlEntities(linkM[1].replace(/<!\[CDATA\[|\]\]>/g, '')) : '';
      const snippet = descM ? decodeHtmlEntities(descM[1].replace(/<!\[CDATA\[|\]\]>/g, '')) : '';
      if (!url || !/^https?:\/\//i.test(url)) continue;
      let domain = 'bing.com';
      try {
        domain = new URL(url).hostname.replace(/^www\./, '');
      } catch {}
      out.push({
        title: title || domain,
        url,
        domain,
        snippet,
        source: 'Bing Web',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchCrossrefScholar(q: string) {
  try {
    const r = await fetch(
      `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=4`,
      { headers: { 'User-Agent': BROWSER_USER_AGENT }, signal: AbortSignal.timeout(4000) }
    );
    if (!r.ok) return [];
    const data = (await r.json()) as {
      message?: {
        items?: Array<{
          title?: string[];
          URL?: string;
          DOI?: string;
          author?: Array<{ given?: string; family?: string }>;
          'container-title'?: string[];
        }>;
      };
    };
    return (data.message?.items ?? [])
      .map((it) => {
        const title = it.title?.[0];
        const url = it.URL || (it.DOI ? `https://doi.org/${it.DOI}` : '');
        if (!title || !url) return null;
        const auth = (it.author ?? [])
          .slice(0, 2)
          .map((a) => [a.given, a.family].filter(Boolean).join(' '))
          .filter(Boolean)
          .join('، ');
        const journal = it['container-title']?.[0] || 'بحث علمي';
        return {
          title,
          url,
          domain: 'doi.org',
          snippet: [auth, journal].filter(Boolean).join(' — '),
          source: 'أبحاث علمية (Scholar)',
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  } catch {
    return [];
  }
}

async function searchOpenLibraryWeb(q: string) {
  try {
    const r = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=4`,
      { headers: { 'User-Agent': BROWSER_USER_AGENT }, signal: AbortSignal.timeout(4000) }
    );
    if (!r.ok) return [];
    const data = (await r.json()) as {
      docs?: Array<{ key?: string; title?: string; author_name?: string[]; first_publish_year?: number }>;
    };
    return (data.docs ?? [])
      .map((d) => {
        if (!d.key || !d.title) return null;
        return {
          title: d.title,
          url: `https://openlibrary.org${d.key}`,
          domain: 'openlibrary.org',
          snippet: [
            d.author_name?.slice(0, 2).join('، '),
            d.first_publish_year ? `سنة النشر: ${d.first_publish_year}` : '',
          ]
            .filter(Boolean)
            .join(' • '),
          source: 'OpenLibrary',
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  } catch {
    return [];
  }
}

async function searchWebVideosCombined(q: string) {
  const [archiveVids, nasaVids, wikiVids] = await Promise.all([
    searchArchiveVideos(q),
    searchNasaVideos(q),
    searchWikimediaVideos(q),
  ]);
  const seen = new Set<string>();
  const out: Array<{
    title: string;
    streamUrl: string;
    posterUrl: string;
    mime: string;
    source: string;
  }> = [];
  for (const v of [...archiveVids, ...nasaVids, ...wikiVids]) {
    if (v.streamUrl && !seen.has(v.streamUrl)) {
      seen.add(v.streamUrl);
      out.push(v);
    }
  }
  return out.slice(0, 12);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  registerAiAndSqlRoutes(app);

  // Serve PDF.js CMaps, Standard Fonts, ICCs & WASM so Arabic/Unicode PDF glyphs render cleanly without garbled text
  const pdfjsRoot = path.resolve(__dirname, 'node_modules/pdfjs-dist');
  app.use('/pdfjs/cmaps', express.static(path.join(pdfjsRoot, 'cmaps'), { maxAge: '7d' }));
  app.use('/pdfjs/standard_fonts', express.static(path.join(pdfjsRoot, 'standard_fonts'), { maxAge: '7d' }));
  app.use('/pdfjs/iccs', express.static(path.join(pdfjsRoot, 'iccs'), { maxAge: '7d' }));
  app.use('/pdfjs/wasm', express.static(path.join(pdfjsRoot, 'wasm'), { maxAge: '7d' }));

  // 1. Real Multimodal Gemini AI Chat Route («ذكاء عاصم»)
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const {
        message = '',
        history = [],
        imageBase64,
        imageMimeType,
        useSearch = true,
      } = (req.body || {}) as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        imageBase64?: string;
        imageMimeType?: string;
        useSearch?: boolean;
      };

      const cleanMsg = String(message || '').trim();
      if (!cleanMsg && !imageBase64) {
        res.status(400).json({ error: 'يرجى كتابة سؤال أو إرفاق صورة' });
        return;
      }

      // Fast deterministic & exact handling for identity, greetings, math, date/time
      if (!imageBase64) {
        const lower = cleanMsg.toLowerCase();
        if (
          isCreatorIdentityQuery(cleanMsg) ||
          /^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(lower) ||
          /كم الساعة|الوقت الان|التاريخ اليوم|اليوم كم/.test(lower) ||
          evaluateSimpleMathExpression(cleanMsg)
        ) {
          const instant = await resolveLiveArabicKnowledge(cleanMsg, false);
          res.json({ reply: instant.reply, sources: instant.sources });
          return;
        }
      }

      // Run Gemini & Live Encyclopedia/Web lookup in parallel with a 3.2s cap so grounding never stalls Gemini
      const liveKnowledgePromise = resolveLiveArabicKnowledge(cleanMsg, Boolean(imageBase64));

      const ai = getGeminiClient();
      if (!ai) {
        const fallback = await liveKnowledgePromise;
        res.json({
          reply: fallback.reply,
          sources: fallback.sources,
        });
        return;
      }

      const recentHistory = (Array.isArray(history) ? history : [])
        .slice(-10)
        .filter((h) => h && (h.role === 'user' || h.role === 'model') && h.text?.trim())
        .map((h) => ({
          role: h.role,
          parts: [{ text: h.text.trim() }],
        }));

      const currentParts: Part[] = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
        currentParts.push({
          inlineData: {
            mimeType: imageMimeType || 'image/jpeg',
            data: cleanB64,
          },
        });
      }
      currentParts.push({
        text: cleanMsg || 'حلّل هذه الصورة واشرح تفاصيلها بوضوح باللغة العربية حصراً وبشكل موجز وسلس.',
      });

      const contents = [...recentHistory, { role: 'user', parts: currentParts }];

      const allowSearch = useSearch && !imageBase64 && !isCreatorIdentityQuery(cleanMsg);
      const liveFallback = await Promise.race([
        liveKnowledgePromise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3200)),
      ]);

      const groundedInstruction =
        allowSearch && liveFallback && liveFallback.sources.length > 0
          ? `${ASSEM_AI_SYSTEM_PROMPT}\n\nمعلومات مرجعية من الويب والموسوعة حول السؤال:\n${liveFallback.reply.slice(
              0,
              1500
            )}`
          : ASSEM_AI_SYSTEM_PROMPT;

      let response;
      try {
        response = await generateWithFallback(ai, {
          contents,
          config: {
            systemInstruction: groundedInstruction,
            temperature: 0.45,
          },
        });
      } catch {
        const resolvedFb = liveFallback ?? (await liveKnowledgePromise);
        res.json({
          reply: resolvedFb.reply,
          sources: resolvedFb.sources,
        });
        return;
      }

      const aiText = response?.text?.trim();
      const resolvedFb = liveFallback ?? (aiText ? null : await liveKnowledgePromise);
      res.json({
        reply: aiText || resolvedFb?.reply || 'أهلاً بك! كيف يمكنني مساعدتك الآن؟',
        sources: resolvedFb?.sources ?? [],
      });
    } catch {
      const fallback = await resolveLiveArabicKnowledge(
        String(req.body?.message || ''),
        Boolean(req.body?.imageBase64)
      );
      res.json({
        reply: fallback.reply,
        sources: fallback.sources,
      });
    }
  });

  // 2. Real AI Vector Artwork Generator -> SVG (Client renders crisp PNG)
  app.post('/api/ai/generate-image', async (req, res) => {
    try {
      const {
        prompt = '',
        style = 'cosmic-fantasy',
        width = 1024,
        height = 1024,
        referenceNote = '',
      } = (req.body || {}) as {
        prompt?: string;
        style?: string;
        width?: number;
        height?: number;
        referenceNote?: string;
      };

      const cleanPrompt = String(prompt || '').trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: 'يرجى كتابة وصف الصورة' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'مفتاح Gemini AI غير مضبوط حالياً في الخادم (GEMINI_API_KEY).',
        });
        return;
      }

      const safeW = Math.min(1280, Math.max(512, Number(width) || 1024));
      const safeH = Math.min(1280, Math.max(512, Number(height) || 1024));

      const svgPrompt = `Create a compact, artistic vector SVG (xmlns="http://www.w3.org/2000/svg", viewBox="0 0 ${safeW} ${safeH}", width="${safeW}", height="${safeH}", 6-8 clean shapes, 2 gradients in <defs>, compact integers, strictly under 1800 characters total, escape &, no markdown fences, output ONLY <svg ...>...</svg>) illustrating: "${cleanPrompt}" in "${style}" style.${referenceNote ? ` Context: ${referenceNote}` : ''}`;

      const response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: svgPrompt,
          config: {
            temperature: 0.55,
            maxOutputTokens: 4000,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Model timeout')), 30000)
        ),
      ]);
      const rawText = response.text || '';

      const cleanedText = rawText.replace(/```(?:svg|xml)?/gi, '').replace(/```/g, '');
      const svgMatch = cleanedText.match(/<svg[\s\S]*?<\/svg>/i);
      let extractedSvg = svgMatch?.[0] || '';
      if (!extractedSvg) {
        const startIdx = cleanedText.search(/<svg\b/i);
        if (startIdx >= 0) {
          extractedSvg = cleanedText
            .slice(startIdx)
            .replace(/<[^>]*$/, '')
            .trim();
          if (extractedSvg.includes('</defs>') || !extractedSvg.includes('<defs>')) {
            extractedSvg += '\n</svg>';
          } else {
            extractedSvg += '\n</defs>\n</svg>';
          }
        }
      }
      if (!extractedSvg || !extractedSvg.toLowerCase().includes('<svg')) {
        res.status(502).json({ error: 'لم يتم إرجاع رسم SVG صالح من النموذج' });
        return;
      }

      let cleanSvg = extractedSvg.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');
      if (!/xmlns=/i.test(cleanSvg)) {
        cleanSvg = cleanSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      }

      res.json({ svg: cleanSvg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر توليد الصورة بالذكاء';
      res.status(500).json({ error: msg });
    }
  });

  // 3. Real Working Multi-Engine Web Browser Search Endpoint («متصفح عاصم 𝓐» — Web + Images + Videos)
  app.post('/api/browser/search', async (req, res) => {
    try {
      const { query = '', engine = 'all' } = (req.body || {}) as {
        query?: string;
        engine?: string;
      };
      const q = String(query || '').trim();
      if (!q) {
        res.status(400).json({ error: 'أدخل كلمة البحث أو رابط الموقع' });
        return;
      }

      const ai = getGeminiClient();

      const [
        wikiAr,
        wikiEn,
        duckDuckGoResults,
        bingResults,
        scholarResults,
        openLibraryResults,
        rawImages,
        rawVideos,
      ] = await Promise.all([
        (async () => {
          try {
            const url = `https://ar.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              q
            )}&srlimit=6&utf8=1&format=json`;
            const r = await fetch(url, {
              headers: { 'User-Agent': BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4500),
            });
            if (!r.ok) return [];
            const data = (await r.json()) as {
              query?: { search?: Array<{ pageid: number; title: string; snippet: string }> };
            };
            return (data.query?.search ?? []).map((item) => ({
              title: item.title,
              url: `https://ar.wikipedia.org/wiki/${encodeURIComponent(
                item.title.replace(/ /g, '_')
              )}`,
              domain: 'ar.wikipedia.org',
              snippet: stripTags(item.snippet),
              source: 'ويكيبيديا العربية',
            }));
          } catch {
            return [];
          }
        })(),
        (async () => {
          try {
            const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              q
            )}&srlimit=4&utf8=1&format=json`;
            const r = await fetch(url, {
              headers: { 'User-Agent': BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4500),
            });
            if (!r.ok) return [];
            const data = (await r.json()) as {
              query?: { search?: Array<{ pageid: number; title: string; snippet: string }> };
            };
            return (data.query?.search ?? []).map((item) => ({
              title: item.title,
              url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
                item.title.replace(/ /g, '_')
              )}`,
              domain: 'en.wikipedia.org',
              snippet: stripTags(item.snippet),
              source: 'Wikipedia',
            }));
          } catch {
            return [];
          }
        })(),
        (async () => {
          try {
            const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
              q
            )}&format=json&no_html=1&skip_disambig=1`;
            const r = await fetch(ddgUrl, {
              headers: { 'User-Agent': BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4000),
            });
            if (!r.ok) return [];
            const data = (await r.json()) as {
              Abstract?: string;
              AbstractSource?: string;
              AbstractURL?: string;
              Heading?: string;
              RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
            };
            const items: Array<{
              title: string;
              url: string;
              domain: string;
              snippet?: string;
              source: string;
            }> = [];
            if (data.Abstract && data.AbstractURL) {
              let domain = 'duckduckgo.com';
              try {
                domain = new URL(data.AbstractURL).hostname.replace(/^www\./, '');
              } catch {}
              items.push({
                title: data.Heading || q,
                url: data.AbstractURL,
                domain,
                snippet: data.Abstract,
                source: data.AbstractSource || 'DuckDuckGo',
              });
            }
            if (Array.isArray(data.RelatedTopics)) {
              for (const top of data.RelatedTopics.slice(0, 4)) {
                if (top.Text && top.FirstURL) {
                  let domain = 'duckduckgo.com';
                  try {
                    domain = new URL(top.FirstURL).hostname.replace(/^www\./, '');
                  } catch {}
                  items.push({
                    title: top.Text.slice(0, 70),
                    url: top.FirstURL,
                    domain,
                    snippet: top.Text,
                    source: 'DuckDuckGo',
                  });
                }
              }
            }
            return items;
          } catch {
            return [];
          }
        })(),
        searchBingWeb(q),
        searchCrossrefScholar(q),
        searchOpenLibraryWeb(q),
        searchWebImagesCombined(q),
        searchWebVideosCombined(q),
      ]);

      const mediaFallbackTerm =
        /رواي|قصص|كتب|فانتازيا|عنقاء/.test(q)
          ? 'fantasy book library'
          : /فضاء|نجوم|كوكب|قمر|شمس/.test(q)
          ? 'space nebula galaxy'
          : /طبيعة|بحر|غابة|جبال/.test(q)
          ? 'nature landscape mountains'
          : 'science nature documentary';

      const [images, videos] = await Promise.all([
        rawImages.length > 0 ? Promise.resolve(rawImages) : searchWebImagesCombined(mediaFallbackTerm),
        rawVideos.length > 0 ? Promise.resolve(rawVideos) : searchWebVideosCombined(mediaFallbackTerm),
      ]);

      const prioritizedRaw =
        engine === 'bing'
          ? [...bingResults, ...wikiAr, ...duckDuckGoResults, ...scholarResults, ...openLibraryResults, ...wikiEn]
          : engine === 'scholar'
          ? [...scholarResults, ...wikiAr, ...wikiEn, ...openLibraryResults, ...bingResults, ...duckDuckGoResults]
          : engine === 'archive'
          ? [...openLibraryResults, ...bingResults, ...wikiAr, ...scholarResults, ...duckDuckGoResults, ...wikiEn]
          : engine === 'wikipedia'
          ? [...wikiAr, ...wikiEn, ...duckDuckGoResults, ...bingResults]
          : engine === 'duckduckgo'
          ? [...duckDuckGoResults, ...bingResults, ...wikiAr, ...wikiEn, ...openLibraryResults]
          : [...bingResults, ...wikiAr, ...duckDuckGoResults, ...scholarResults, ...openLibraryResults, ...wikiEn];

      const mergedLinks: Array<{
        title: string;
        url: string;
        domain: string;
        snippet?: string;
        source: string;
      }> = [];
      const seen = new Set<string>();

      for (const item of prioritizedRaw) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          mergedLinks.push(item);
        }
      }

      const webContext = mergedLinks
        .slice(0, 4)
        .map((l) => `- ${l.title}: ${l.snippet || ''}`)
        .join('\n');

      let finalSummary = '';
      if (ai) {
        try {
          const resp = await generateWithFallback(ai, {
            contents: `اكتب خلاصة بحث موسوعية دقيقة ومباشرة ومنظمة بالعربية حول: "${q}".\n${
              webContext ? `استعن بالنتائج التالية:\n${webContext}` : ''
            }`,
            config: {
              systemInstruction:
                'أنت محرك بحث ذكي متطور داخل «متصفح عاصم». اعرض خلاصة موسوعية واضحة وموثقة ودقيقة ومنظمة بالعربية بدون حشو.',
              temperature: 0.35,
            },
          });
          finalSummary = resp?.text?.trim() || '';
        } catch {
          finalSummary = '';
        }
      }

      if (!finalSummary) {
        const liveOverview = await resolveLiveArabicKnowledge(q, false);
        finalSummary = liveOverview.reply;
      }

      res.json({
        query: q,
        engine,
        summary: finalSummary,
        results: mergedLinks.slice(0, 24),
        images,
        videos,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إجراء البحث';
      res.status(500).json({ error: msg });
    }
  });

  // 4. Safe Web Page Reader Proxy for «متصفح عاصم» (Uses official Wikipedia API + HTML Reader)
  app.get('/api/browser/fetch', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || isBlockedPrivateUrl(rawUrl)) {
      res.status(400).json({ error: 'الرابط غير صالح أو غير مسموح به' });
      return;
    }

    try {
      // Official Wikimedia REST/Action API prevents Wikimedia automated-bot error
      const wikiArticle = await fetchWikipediaPageViaApi(rawUrl);
      if (wikiArticle) {
        res.json(wikiArticle);
        return;
      }

      const upstream = await fetch(rawUrl, {
        headers: {
          'User-Agent': BROWSER_USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(9500),
      });

      const finalUrl = upstream.url || rawUrl;
      if (isBlockedPrivateUrl(finalUrl)) {
        res.status(403).json({ error: 'تم حظر التوجيه إلى عنوان غير عام' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';
      const xFrame = upstream.headers.get('x-frame-options') || '';
      const csp = upstream.headers.get('content-security-policy') || '';
      const iframeBlocked =
        Boolean(xFrame) || /frame-ancestors\s+(?:'none'|'self')/i.test(csp);

      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        const textPreview = contentType.startsWith('text/') || contentType.includes('json')
          ? (await upstream.text()).slice(0, 6000)
          : '';
        res.json({
          url: finalUrl,
          title: finalUrl,
          description: `نوع المحتوى: ${contentType || 'ملف'}`,
          heroImage: '',
          headings: [],
          paragraphs: textPreview ? [textPreview] : ['هذا الرابط يشير إلى ملف أو وسيط مباشر.'],
          links: [],
          iframeBlocked: true,
        });
        return;
      }

      const html = await upstream.text();
      const extracted = extractReadablePage(html, finalUrl);
      res.json({
        url: finalUrl,
        ...extracted,
        iframeBlocked,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل صفحة الويب';
      res.status(502).json({ error: msg });
    }
  });

  // 5. Real Live Connected Libraries Catalog + Smart AI-Thinking Book & Author Search
  app.post('/api/libraries/catalog', async (req, res) => {
    try {
      const {
        libraryId = 'kotobati',
        query = '',
        category = '',
        page = 1,
        limit = 30,
        globalSearch = false,
      } = (req.body || {}) as {
        libraryId?: ExternalLibraryId;
        query?: string;
        category?: string;
        page?: number;
        limit?: number;
        globalSearch?: boolean;
      };

      const validIds: ExternalLibraryId[] = [
        'kotobati',
        'noorbook',
        'foulabook',
        'hindawi_archive',
        'archive_novels',
        'archive_books',
      ];
      const safeLibId: ExternalLibraryId = validIds.includes(libraryId)
        ? libraryId
        : 'kotobati';

      const result = await fetchRealLibraryCatalog(
        safeLibId,
        String(query || ''),
        String(category || ''),
        Number(page || 1),
        Number(limit || 30),
        {
          ai: getGeminiClient(),
          globalSearch: Boolean(globalSearch),
        }
      );
      res.json({
        libraryId: safeLibId,
        books: result.books,
        thinkingNote: result.thinkingNote,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر جلب الكتب الحقيقية من المكتبة';
      res.status(500).json({ error: msg });
    }
  });

  // 6. Real Verified PDF Stream & Range (206) Download Proxy (/api/libraries/pdf)
  app.get('/api/libraries/pdf', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const rawTitle = String(req.query.title || 'book').trim();
    const isDownload = req.query.download === '1' || req.query.download === 'true';
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

    if (!rawUrl) {
      res.status(400).json({ error: 'رابط ملف PDF غير موجود' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'رابط PDF غير صالح' });
      return;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      res.status(400).json({ error: 'بروتوكول الرابط غير مسموح به' });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isAllowedLibraryHost =
      host === 'foulabook.com' ||
      host === 'www.foulabook.com' ||
      host === 'downloads.hindawi.org' ||
      host === 'archive.org' ||
      host.endsWith('.archive.org');

    if (!isAllowedLibraryHost || isBlockedPrivateUrl(rawUrl)) {
      res.status(403).json({ error: 'المصدر غير مدرج ضمن المكتبات الموثقة' });
      return;
    }

    try {
      let targetUrl = rawUrl;
      if (host === 'archive.org' && parsed.pathname.startsWith('/details/')) {
        const ident = parsed.pathname.replace(/^\/details\//, '').split('/')[0];
        const resolved = await resolveArchiveIdentifierPdfUrl(ident);
        if (!resolved) {
          res.status(404).json({ error: 'لا يتوفر ملف PDF مباشر لهذا الكتاب حالياً' });
          return;
        }
        targetUrl = resolved;
      }

      const referer = host.includes('foulabook')
        ? 'https://foulabook.com/'
        : host.includes('hindawi')
        ? 'https://www.hindawi.org/'
        : 'https://archive.org/';

      const upstreamHeaders: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Referer: referer,
        Accept: 'application/pdf,application/octet-stream,*/*;q=0.8',
      };
      if (rangeHeader && !isDownload) {
        upstreamHeaders.Range = rangeHeader;
      }

      const upstream = await fetch(targetUrl, {
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: AbortSignal.timeout(120000),
      });

      if ((!upstream.ok && upstream.status !== 206) || !upstream.body) {
        res.status(upstream.status || 502).json({ error: 'تعذر جلب ملف PDF من المكتبة المصدر' });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const contentLen = upstream.headers.get('content-length');
      const contentRange = upstream.headers.get('content-range');
      const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
      const reader = upstream.body.getReader();
      const first = await reader.read();
      if (first.done || !first.value) {
        res.status(422).json({ error: 'ملف PDF فارغ من المصدر' });
        return;
      }

      const firstChunk = Buffer.from(first.value);
      const isByteZero = !rangeHeader || /^bytes=0-/i.test(rangeHeader);
      const startsWithPdfSignature = firstChunk.subarray(0, 5).toString('ascii') === '%PDF-';

      if (
        isByteZero &&
        !startsWithPdfSignature &&
        !contentType.includes('application/pdf') &&
        contentType.includes('text/html')
      ) {
        await reader.cancel();
        res.status(422).json({ error: 'هذا الملف غير متاح للتنزيل المباشر بصيغة PDF' });
        return;
      }

      const cleanFilename = `${rawTitle.replace(/[\\/:*?"<>|\r\n]+/g, '_').slice(0, 80) || 'book'}.pdf`;
      const encodedFilename = encodeURIComponent(cleanFilename);

      if (upstream.status === 206 && contentRange) {
        res.status(206);
        res.setHeader('Content-Range', contentRange);
      }
      res.setHeader('Accept-Ranges', acceptRanges);
      res.setHeader('Content-Type', 'application/pdf');
      if (contentLen) res.setHeader('Content-Length', contentLen);
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="book.pdf"; filename*=UTF-8''${encodedFilename}`
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.write(firstChunk);

      req.on('close', () => {
        void reader.cancel().catch(() => {});
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        const msg = err instanceof Error ? err.message : 'تعذر تحميل ملف PDF';
        res.status(502).json({ error: msg });
      } else {
        res.end();
      }
    }
  });

  // 7. Safe Allowlisted Media Proxy & Direct Attachment Downloader (/api/media/proxy & /api/media/download)
  async function handleMediaStreamRequest(
    req: express.Request,
    res: express.Response,
    forceDownload: boolean
  ) {
    const rawUrl = String(req.query.url || '').trim();
    const rawTitle = String(req.query.title || 'assem-media').trim();
    const isDownload =
      forceDownload || req.query.download === '1' || req.query.download === 'true';
    const rangeHeader =
      !isDownload && typeof req.headers.range === 'string' ? req.headers.range : undefined;

    if (!rawUrl || isBlockedPrivateUrl(rawUrl)) {
      res.status(400).json({ error: 'رابط الوسائط غير صالح' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'رابط غير صالح' });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isAllowedMediaHost =
      host === 'archive.org' ||
      host.endsWith('.archive.org') ||
      host === 'upload.wikimedia.org' ||
      host === 'commons.wikimedia.org' ||
      host === 'images-assets.nasa.gov' ||
      host === 'images-api.nasa.gov' ||
      host === 'commondatastorage.googleapis.com' ||
      host === 'foulabook.com' ||
      host === 'www.foulabook.com' ||
      host === 'downloads.hindawi.org';

    if (!isAllowedMediaHost) {
      res.status(403).json({ error: 'المصدر غير مدرج ضمن خوادم الوسائط المسموحة' });
      return;
    }

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent': BROWSER_USER_AGENT,
      };
      if (rangeHeader) {
        upstreamHeaders.Range = rangeHeader;
      }

      const upstream = await fetch(rawUrl, {
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: AbortSignal.timeout(90000),
      });
      if ((!upstream.ok && upstream.status !== 206) || !upstream.body) {
        res.status(upstream.status || 502).json({ error: 'تعذر جلب الملف من المصدر' });
        return;
      }
      if (isBlockedPrivateUrl(upstream.url || rawUrl)) {
        res.status(403).json({ error: 'تم حظر التوجيه إلى عنوان داخلي' });
        return;
      }

      const ct = upstream.headers.get('content-type') || 'application/octet-stream';
      const cl = upstream.headers.get('content-length');
      const contentRange = upstream.headers.get('content-range');
      const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';

      if (upstream.status === 206 && contentRange) {
        res.status(206);
        res.setHeader('Content-Range', contentRange);
      }
      res.setHeader('Accept-Ranges', acceptRanges);
      res.setHeader('Content-Type', ct);
      if (cl) res.setHeader('Content-Length', cl);
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (isDownload) {
        const extMatch = (parsed.pathname || '').match(/\.(mp4|webm|mov|mkv|ogg|mp3|jpg|jpeg|png|webp)$/i);
        const inferredExt =
          extMatch?.[1]?.toLowerCase() ||
          (ct.includes('webm')
            ? 'webm'
            : ct.includes('video')
            ? 'mp4'
            : ct.includes('png')
            ? 'png'
            : ct.includes('webp')
            ? 'webp'
            : ct.includes('image')
            ? 'jpg'
            : 'mp4');
        const safeBase =
          rawTitle.replace(/[\\/:*?"<>|\r\n]+/g, '_').slice(0, 80) || 'assem-video';
        const fullName = safeBase.toLowerCase().endsWith(`.${inferredExt}`)
          ? safeBase
          : `${safeBase}.${inferredExt}`;
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="assem-media.${inferredExt}"; filename*=UTF-8''${encodeURIComponent(fullName)}`
        );
      }

      const reader = upstream.body.getReader();
      req.on('close', () => {
        void reader.cancel().catch(() => {});
      });
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'تعذر تحميل الوسائط',
        });
      } else {
        res.end();
      }
    }
  }

  app.get('/api/media/proxy', (req, res) => void handleMediaStreamRequest(req, res, false));
  app.get('/api/media/download', (req, res) => void handleMediaStreamRequest(req, res, true));

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const server = createServer(app);
  attachLiveWebSocketServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Assem full-stack platform running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
