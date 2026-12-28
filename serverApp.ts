import 'dotenv/config';
import express, { type Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, type Part } from '@google/genai';
import {
  fetchRealLibraryCatalog,
  resolveArchiveIdentifierPdfUrl,
  type ExternalLibraryId,
} from './serverLibraries.js';
import { registerAiAndSqlRoutes } from './serverAi.ts';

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

  // 5. Real Live Encyclopedia + Web Lookup in Parallel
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

export function createAssemApp(): Express {
  const app = express();

  const jsonParser = express.json({ limit: '50mb' });
  app.use((req, res, next) => {
    // Vercel @vercel/node pre-parses req.body; avoid re-consuming the stream
    if (req.body !== undefined) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiClient()),
      platform: process.env.VERCEL ? 'vercel' : 'node',
    });
  });

  registerAiAndSqlRoutes(app);

  // Serve PDF.js CMaps, Standard Fonts, ICCs & WASM locally when present
  const pdfjsRoot = path.resolve(process.cwd(), 'node_modules/pdfjs-dist');
  if (fs.existsSync(pdfjsRoot)) {
    app.use('/pdfjs/cmaps', express.static(path.join(pdfjsRoot, 'cmaps'), { maxAge: '7d' }));
    app.use('/pdfjs/standard_fonts', express.static(path.join(pdfjsRoot, 'standard_fonts'), { maxAge: '7d' }));
    app.use('/pdfjs/iccs', express.static(path.join(pdfjsRoot, 'iccs'), { maxAge: '7d' }));
    app.use('/pdfjs/wasm', express.static(path.join(pdfjsRoot, 'wasm'), { maxAge: '7d' }));
  }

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

  function buildFallbackSceneSvg(
    prompt: string,
    style: string,
    width: number,
    height: number
  ): string {
    const p = prompt.toLowerCase();
    const isCyber = style.includes('cyber') || /نيون|سايبر|مستقبل|مدينة|2050|robot|neon|city/.test(p);
    const isDesertSun = /غروب|شمس|صحراء|ذهب|ناري|sunset|desert|gold/.test(p);
    const isOcean = /بحر|محيط|قمر|ماء|ocean|sea|moon/.test(p);
    const bgTop = isCyber ? '#070b1e' : isDesertSun ? '#2a0f18' : isOcean ? '#041326' : '#080e26';
    const bgMid = isCyber ? '#1d1245' : isDesertSun ? '#7c2d12' : isOcean ? '#0c4a6e' : '#312e81';
    const glow = isCyber ? '#22d3ee' : isDesertSun ? '#f59e0b' : isOcean ? '#bae6fd' : '#38bdf8';
    const accent = isCyber ? '#f472b6' : isDesertSun ? '#fde047' : isOcean ? '#34d399' : '#fbbf24';
    const safeCaption = prompt
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .slice(0, 48);
    const cx = Math.round(width * 0.5);
    const cy = Math.round(height * 0.42);
    const rMain = Math.round(Math.min(width, height) * 0.16);
    const hHorizon = Math.round(height * 0.68);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bgTop}"/><stop offset="62%" stop-color="${bgMid}"/><stop offset="100%" stop-color="#020617"/></linearGradient><radialGradient id="orb" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${accent}" stop-opacity="0.95"/><stop offset="55%" stop-color="${glow}" stop-opacity="0.45"/><stop offset="100%" stop-color="${bgMid}" stop-opacity="0"/></radialGradient></defs><rect width="${width}" height="${height}" fill="url(#sky)"/><circle cx="${cx}" cy="${cy}" r="${Math.round(rMain * 2.1)}" fill="url(#orb)"/><circle cx="${cx}" cy="${cy}" r="${rMain}" fill="${accent}" opacity="0.88"/><circle cx="${Math.round(width * 0.22)}" cy="${Math.round(height * 0.2)}" r="4" fill="#fff" opacity="0.85"/><circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.25)}" r="3" fill="${glow}" opacity="0.9"/><path d="M0 ${hHorizon} L${Math.round(width * 0.25)} ${Math.round(height * 0.54)} L${Math.round(width * 0.52)} ${Math.round(height * 0.65)} L${Math.round(width * 0.78)} ${Math.round(height * 0.5)} L${width} ${hHorizon} L${width} ${height} L0 ${height} Z" fill="#090f24" opacity="0.94"/><rect x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.84)}" width="${Math.round(width * 0.84)}" height="${Math.round(height * 0.09)}" rx="14" fill="#020617" opacity="0.68"/><text x="${cx}" y="${Math.round(height * 0.9)}" text-anchor="middle" fill="#e2e8f0" font-size="${Math.max(18, Math.round(width * 0.028))}" font-family="sans-serif">${safeCaption}</text></svg>`;
  }

  // 2. Real AI Vector Artwork Generator -> SVG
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

      const safeW = Math.min(1280, Math.max(512, Number(width) || 1024));
      const safeH = Math.min(1280, Math.max(512, Number(height) || 1024));
      const ai = getGeminiClient();

      if (ai) {
        try {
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
              setTimeout(() => reject(new Error('Model timeout')), 25000)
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
          if (extractedSvg && extractedSvg.toLowerCase().includes('<svg')) {
            let cleanSvg = extractedSvg.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');
            if (!/xmlns=/i.test(cleanSvg)) {
              cleanSvg = cleanSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
            }
            res.json({ svg: cleanSvg });
            return;
          }
        } catch {
          // Proceed cleanly to dynamic SVG generator below
        }
      }

      res.json({ svg: buildFallbackSceneSvg(cleanPrompt, style, safeW, safeH) });
    } catch {
      res.json({ svg: buildFallbackSceneSvg(String(req.body?.prompt || 'عالم عاصم'), 'cosmic', 900, 900) });
    }
  });

  // 2B. Real Description-Driven Image Studio («منشئ صور ذكاء عاصم» - Photo + Gemini Scene Direction)
  app.post('/api/ai/assem-create-image', async (req, res) => {
    try {
      const {
        prompt = '',
        style = 'realistic',
        aspectRatio = '1:1',
        mode = 'auto',
      } = (req.body || {}) as {
        prompt?: string;
        style?: string;
        aspectRatio?: string;
        mode?: 'auto' | 'photo' | 'art';
      };

      const cleanPrompt = String(prompt || '').trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: 'يرجى كتابة وصف الصورة أولاً' });
        return;
      }

      const ai = getGeminiClient();
      let plan: {
        englishQuery: string;
        arabicTitle: string;
        mood: string;
        skyTop: string;
        skyMid: string;
        horizonGlow: string;
        terrainColor: string;
        accentColor: string;
        subjects: string[];
        weatherEffect: string;
      } = {
        englishQuery: cleanPrompt,
        arabicTitle: cleanPrompt.slice(0, 48),
        mood: 'cosmic',
        skyTop: '#08102a',
        skyMid: '#1e1b4b',
        horizonGlow: '#f59e0b',
        terrainColor: '#0f172a',
        accentColor: '#38bdf8',
        subjects: ['mountain', 'stars'],
        weatherEffect: 'glow',
      };

      if (ai) {
        try {
          const interaction = await Promise.race([
            ai.interactions.create({
              model: 'gemini-3.5-flash-lite',
              input: `Analyze this visual description: "${cleanPrompt}". Desired style: "${style}", aspectRatio: "${aspectRatio}". Output JSON describing an accurate English photographic search query (2-5 clear nouns) and rich lighting/scene colors.`,
              store: false,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    englishQuery: { type: 'string' },
                    arabicTitle: { type: 'string' },
                    mood: { type: 'string' },
                    skyTop: { type: 'string' },
                    skyMid: { type: 'string' },
                    horizonGlow: { type: 'string' },
                    terrainColor: { type: 'string' },
                    accentColor: { type: 'string' },
                    subjects: { type: 'array', items: { type: 'string' } },
                    weatherEffect: { type: 'string' },
                  },
                  required: [
                    'englishQuery',
                    'arabicTitle',
                    'mood',
                    'skyTop',
                    'skyMid',
                    'horizonGlow',
                    'terrainColor',
                    'accentColor',
                    'subjects',
                    'weatherEffect',
                  ],
                },
              },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Gemini planner timeout')), 12000)
            ),
          ]);
          const jsonText = interaction.output_text?.trim();
          if (jsonText) {
            const parsed = JSON.parse(jsonText) as typeof plan;
            if (parsed.englishQuery) plan = { ...plan, ...parsed };
          }
        } catch {
          // Proceed cleanly with raw prompt search if planner hits limit
        }
      }

      let realPhotos: Array<{
        title: string;
        dataUrl: string;
        sourceUrl: string;
        source: string;
      }> = [];

      if (mode !== 'art') {
        const candidates = await searchWebImagesCombined(plan.englishQuery || cleanPrompt);
        const topCandidates = candidates.slice(0, 4);
        const downloaded = await Promise.all(
          topCandidates.map(async (item) => {
            try {
              const targetUrl = item.thumbUrl || item.fullUrl;
              if (!targetUrl || isBlockedPrivateUrl(targetUrl)) return null;
              const imgResp = await fetch(targetUrl, {
                headers: { 'User-Agent': BROWSER_USER_AGENT },
                signal: AbortSignal.timeout(5500),
              });
              if (!imgResp.ok) return null;
              const rawCt = (imgResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
              if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(rawCt)) return null;
              const buf = Buffer.from(await imgResp.arrayBuffer());
              if (buf.byteLength < 800 || buf.byteLength > 4_500_000) return null;
              return {
                title: item.title || plan.arabicTitle,
                dataUrl: `data:${rawCt};base64,${buf.toString('base64')}`,
                sourceUrl: item.fullUrl || item.thumbUrl,
                source: item.source,
              };
            } catch {
              return null;
            }
          })
        );
        realPhotos = downloaded.filter((x): x is NonNullable<typeof x> => Boolean(x));
      }

      res.json({
        plan,
        photos: realPhotos,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إنشاء الصورة';
      res.status(500).json({ error: msg });
    }
  });

  // 2C. Smart Book & Document Image OCR («مستخرج النصوص من الصور والكتب»)
  app.post('/api/ai/ocr-book', async (req, res) => {
    try {
      const {
        dataUrl = '',
        fixDiacritics = true,
        includeSummary = true,
      } = (req.body || {}) as {
        dataUrl?: string;
        fixDiacritics?: boolean;
        includeSummary?: boolean;
      };

      const match = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'يرجى رفع صورة صالحة بصيغة PNG أو JPG أو WebP' });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      if (base64Data.length > 7_000_000) {
        res.status(400).json({ error: 'حجم الصورة كبير جداً، يرجى اختيار صورة أصغر' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'خدمة التحليل البصري غير متوفرة مؤقتاً في الخادم.' });
        return;
      }

      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: base64Data,
            },
            {
              type: 'text',
              text: `Extract all readable text verbatim from this book page or image cleanly.${
                fixDiacritics
                  ? ' Correct broken line wraps and punctuation carefully while preserving Arabic & English accuracy.'
                  : ''
              }${
                includeSummary
                  ? ' Also provide a concise Arabic summary and up to 4 notable vocabulary terms with brief Arabic explanations.'
                  : ''
              }`,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                extractedText: { type: 'string' },
                detectedLanguage: { type: 'string' },
                summary: { type: 'string' },
                vocabulary: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      word: { type: 'string' },
                      meaning: { type: 'string' },
                    },
                    required: ['word', 'meaning'],
                  },
                },
              },
              required: ['extractedText', 'detectedLanguage', 'summary', 'vocabulary'],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('OCR timeout')), 22000)
        ),
      ]);

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'لم يتم استخراج نص واضح من الصورة' });
        return;
      }
      const parsed = JSON.parse(raw) as {
        extractedText: string;
        detectedLanguage: string;
        summary: string;
        vocabulary: Array<{ word: string; meaning: string }>;
      };
      res.json(parsed);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const cleanMsg =
        rawMsg.includes('401') || rawMsg.includes('UNAUTHENTICATED') || rawMsg.includes('API key')
          ? 'خدمة القراءة البصرية من الصور تتطلب مفتاح Gemini API مفعّلاً في Settings > Secrets.'
          : rawMsg.trim().startsWith('{')
          ? 'تعذر قراءة النص من الصورة عبر الخادم.'
          : rawMsg || 'تعذر قراءة النص من الصورة';
      res.status(rawMsg.includes('401') ? 401 : 500).json({ error: cleanMsg });
    }
  });

  // 2D. Bilingual Parallel Reader & Flashcard Generator («القارئ المزدوج لتعلم اللغات»)
  app.post('/api/ai/bilingual-translate', async (req, res) => {
    try {
      const {
        text = '',
        targetLang = 'English',
        includePhonetics = true,
      } = (req.body || {}) as {
        text?: string;
        targetLang?: string;
        includePhonetics?: boolean;
      };

      const cleanText = String(text || '').trim().slice(0, 2600);
      if (!cleanText) {
        res.status(400).json({ error: 'يرجى إدخال نص للقراءة المزدوجة' });
        return;
      }

      const ai = getGeminiClient();
      if (ai) {
        try {
          const interaction = await Promise.race([
            ai.interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              input: `Split this Arabic literary text into 3-6 natural short sentences and translate each sentence into ${targetLang}.${
                includePhonetics ? ' Include a brief Arabic phonetic pronunciation guide for the translated sentence.' : ''
              } Also extract 4 useful vocabulary flashcards from the translation.\n\nText:\n${cleanText}`,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    pairs: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          arabic: { type: 'string' },
                          translated: { type: 'string' },
                          phonetic: { type: 'string' },
                        },
                        required: ['arabic', 'translated', 'phonetic'],
                      },
                    },
                    flashcards: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          term: { type: 'string' },
                          meaningAr: { type: 'string' },
                          example: { type: 'string' },
                        },
                        required: ['term', 'meaningAr', 'example'],
                      },
                    },
                  },
                  required: ['pairs', 'flashcards'],
                },
              },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Translate timeout')), 18000)
            ),
          ]);

          const raw = interaction.output_text?.trim();
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.pairs) && parsed.pairs.length > 0) {
              res.json(parsed);
              return;
            }
          }
        } catch {
          // Proceed cleanly to live MyMemory bilingual translation fallback below
        }
      }

      const langNorm = targetLang.toLowerCase();
      const targetCode =
        langNorm.includes('fr') || langNorm.includes('فرنس')
          ? 'fr'
          : langNorm.includes('es') || langNorm.includes('إسبان')
          ? 'es'
          : 'en';
      const srcCode = /[\u0600-\u06FF]/.test(cleanText) ? 'ar' : 'en';
      const effectiveTarget = srcCode === targetCode ? 'en' : targetCode;

      const sentences = cleanText
        .split(/(?<=[.!؟?\n])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .slice(0, 6);
      const chunks = sentences.length > 0 ? sentences : [cleanText];

      const BILINGUAL_DICT: Record<string, { en: string; fr: string; es: string }> = {
        'في': { en: 'in', fr: 'dans', es: 'en' },
        'من': { en: 'from', fr: 'de', es: 'de' },
        'إلى': { en: 'to', fr: 'vers', es: 'hacia' },
        'على': { en: 'on', fr: 'sur', es: 'sobre' },
        'عن': { en: 'about', fr: 'sur', es: 'acerca de' },
        'مع': { en: 'with', fr: 'avec', es: 'con' },
        'بين': { en: 'between', fr: 'entre', es: 'entre' },
        'تحت': { en: 'under', fr: 'sous', es: 'bajo' },
        'فوق': { en: 'above', fr: 'au-dessus', es: 'encima' },
        'هذا': { en: 'this', fr: 'ce', es: 'este' },
        'هذه': { en: 'this', fr: 'cette', es: 'esta' },
        'الذي': { en: 'which', fr: 'qui', es: 'que' },
        'التي': { en: 'which', fr: 'qui', es: 'que' },
        'هو': { en: 'it is', fr: 'il est', es: 'es' },
        'هي': { en: 'she is', fr: 'elle est', es: 'es' },
        'لا': { en: 'not', fr: 'ne pas', es: 'no' },
        'كل': { en: 'every', fr: 'chaque', es: 'cada' },
        'قلب': { en: 'heart', fr: 'cœur', es: 'corazón' },
        'عاصفة': { en: 'storm', fr: 'tempête', es: 'tormenta' },
        'العاصفة': { en: 'the storm', fr: 'la tempête', es: 'la tormenta' },
        'أمل': { en: 'hope', fr: 'espoir', es: 'esperanza' },
        'الأمل': { en: 'hope', fr: "l'espoir", es: 'la esperanza' },
        'يولد': { en: 'is born', fr: 'naît', es: 'nace' },
        'كتاب': { en: 'book', fr: 'livre', es: 'libro' },
        'الكتاب': { en: 'the book', fr: 'le livre', es: 'el libro' },
        'رواية': { en: 'novel', fr: 'roman', es: 'novela' },
        'الرواية': { en: 'the novel', fr: 'le roman', es: 'la novela' },
        'قصة': { en: 'story', fr: 'histoire', es: 'historia' },
        'القصة': { en: 'the story', fr: "l'histoire", es: 'la historia' },
        'كلمة': { en: 'word', fr: 'mot', es: 'palabra' },
        'كلمات': { en: 'words', fr: 'mots', es: 'palabras' },
        'حياة': { en: 'life', fr: 'vie', es: 'vida' },
        'الحياة': { en: 'life', fr: 'la vie', es: 'la vida' },
        'نور': { en: 'light', fr: 'lumière', es: 'luz' },
        'النور': { en: 'the light', fr: 'la lumière', es: 'la luz' },
        'ظلام': { en: 'darkness', fr: 'obscurité', es: 'oscuridad' },
        'الظلام': { en: 'darkness', fr: "l'obscurité", es: 'la oscuridad' },
        'ليل': { en: 'night', fr: 'nuit', es: 'noche' },
        'الليل': { en: 'the night', fr: 'la nuit', es: 'la noche' },
        'فجر': { en: 'dawn', fr: 'aube', es: 'amanecer' },
        'الفجر': { en: 'dawn', fr: "l'aube", es: 'el amanecer' },
        'شمس': { en: 'sun', fr: 'soleil', es: 'sol' },
        'الشمس': { en: 'the sun', fr: 'le soleil', es: 'el sol' },
        'قمر': { en: 'moon', fr: 'lune', es: 'luna' },
        'القمر': { en: 'the moon', fr: 'la lune', es: 'la luna' },
        'نجم': { en: 'star', fr: 'étoile', es: 'estrella' },
        'النجوم': { en: 'the stars', fr: 'les étoiles', es: 'las estrellas' },
        'سماء': { en: 'sky', fr: 'ciel', es: 'cielo' },
        'السماء': { en: 'the sky', fr: 'le ciel', es: 'el cielo' },
        'بحر': { en: 'sea', fr: 'mer', es: 'mar' },
        'البحر': { en: 'the sea', fr: 'la mer', es: 'el mar' },
        'طريق': { en: 'path', fr: 'chemin', es: 'camino' },
        'الطريق': { en: 'the path', fr: 'le chemin', es: 'el camino' },
        'حلم': { en: 'dream', fr: 'rêve', es: 'sueño' },
        'الحلم': { en: 'the dream', fr: 'le rêve', es: 'el sueño' },
        'زمن': { en: 'time', fr: 'temps', es: 'tiempo' },
        'الزمن': { en: 'time', fr: 'le temps', es: 'el tiempo' },
        'مدينة': { en: 'city', fr: 'ville', es: 'ciudad' },
        'المدينة': { en: 'the city', fr: 'la ville', es: 'la ciudad' },
        'علم': { en: 'knowledge', fr: 'savoir', es: 'conocimiento' },
        'العلم': { en: 'knowledge', fr: 'la science', es: 'el conocimiento' },
        'عقل': { en: 'mind', fr: 'esprit', es: 'mente' },
        'العقل': { en: 'the mind', fr: "l'esprit", es: 'la mente' },
        'حب': { en: 'love', fr: 'amour', es: 'amor' },
        'الحب': { en: 'love', fr: "l'amour", es: 'el amor' },
        'سلام': { en: 'peace', fr: 'paix', es: 'paz' },
        'السلام': { en: 'peace', fr: 'la paix', es: 'la paz' },
        'حرية': { en: 'freedom', fr: 'liberté', es: 'libertad' },
        'الحرية': { en: 'freedom', fr: 'la liberté', es: 'la libertad' },
        'قوة': { en: 'strength', fr: 'force', es: 'fuerza' },
        'صمت': { en: 'silence', fr: 'silence', es: 'silencio' },
        'الصمت': { en: 'silence', fr: 'le silence', es: 'el silencio' },
        'صوت': { en: 'voice', fr: 'voix', es: 'voz' },
        'رحلة': { en: 'journey', fr: 'voyage', es: 'viaje' },
        'الرحلة': { en: 'the journey', fr: 'le voyage', es: 'el viaje' },
        'صفحة': { en: 'page', fr: 'page', es: 'página' },
        'عالم': { en: 'world', fr: 'monde', es: 'mundo' },
        'العالم': { en: 'the world', fr: 'le monde', es: 'el mundo' },
        'مكتبة': { en: 'library', fr: 'bibliothèque', es: 'biblioteca' },
        'المكتبة': { en: 'the library', fr: 'la bibliothèque', es: 'la biblioteca' },
        'قراءة': { en: 'reading', fr: 'lecture', es: 'lectura' },
        'القراءة': { en: 'reading', fr: 'la lecture', es: 'la lectura' },
        'يكتب': { en: 'writes', fr: 'écrit', es: 'escribe' },
        'يقرأ': { en: 'reads', fr: 'lit', es: 'lee' },
        'يعيش': { en: 'lives', fr: 'vit', es: 'vive' },
        'يمشي': { en: 'walks', fr: 'marche', es: 'camina' },
        'يبدأ': { en: 'begins', fr: 'commence', es: 'comienza' },
        'يشرق': { en: 'shines', fr: 'brille', es: 'brilla' },
        'جميل': { en: 'beautiful', fr: 'beau', es: 'hermoso' },
        'جميلة': { en: 'beautiful', fr: 'belle', es: 'hermosa' },
        'عظيم': { en: 'great', fr: 'grand', es: 'gran' },
        'جديد': { en: 'new', fr: 'nouveau', es: 'nuevo' },
        'جديدة': { en: 'new', fr: 'nouvelle', es: 'nueva' },
        'بعيد': { en: 'distant', fr: 'lointain', es: 'lejano' },
        'البعيدة': { en: 'distant', fr: 'lointains', es: 'lejanos' },
        'دائما': { en: 'always', fr: 'toujours', es: 'siempre' },
        'يوم': { en: 'day', fr: 'jour', es: 'día' },
        'اليوم': { en: 'today', fr: "aujourd'hui", es: 'hoy' },
        'غد': { en: 'tomorrow', fr: 'demain', es: 'mañana' },
        'أمس': { en: 'yesterday', fr: 'hier', es: 'ayer' },
        'عاصم': { en: 'Assem', fr: 'Assem', es: 'Assem' },
      };

      const transliterateArabic = (word: string): string => {
        const map: Record<string, string> = {
          ا: 'a', أ: 'a', إ: 'i', آ: 'aa', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh',
          د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z',
          ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', ة: 'a',
          و: 'w', ي: 'y', ى: 'a', ئ: 'y', ؤ: 'w', ء: '',
        };
        return word
          .replace(/[\u064B-\u065F\u0670]/g, '')
          .split('')
          .map((ch) => map[ch] ?? ch)
          .join('');
      };

      const translateWithLexicon = (sentence: string, tgt: 'en' | 'fr' | 'es'): { text: string; vocab: Array<{ term: string; meaningAr: string }> } => {
        const vocab: Array<{ term: string; meaningAr: string }> = [];
        const tokens = sentence.split(/(\s+|[.,!؟?;:«»"()])/);
        const mapped = tokens.map((tok) => {
          if (!tok || /^\s+$/.test(tok) || /^[.,!؟?;:«»"()]+$/.test(tok)) {
            return tok === '؟' ? '?' : tok;
          }
          const clean = tok.replace(/[\u064B-\u065F\u0670]/g, '');
          const noPrefix = clean.startsWith('و') && clean.length > 3 ? clean.slice(1) : clean;
          const hit = BILINGUAL_DICT[clean] || BILINGUAL_DICT[noPrefix];
          if (hit) {
            const wordTr = hit[tgt];
            if (clean.length >= 3 && !['في', 'من', 'إلى', 'على', 'عن', 'مع'].includes(clean)) {
              vocab.push({ term: wordTr, meaningAr: clean });
            }
            return clean.startsWith('و') && !BILINGUAL_DICT[clean] && BILINGUAL_DICT[noPrefix]
              ? `${tgt === 'fr' ? 'et ' : tgt === 'es' ? 'y ' : 'and '}${wordTr}`
              : wordTr;
          }
          if (/[\u0600-\u06FF]/.test(clean)) {
            const tr = transliterateArabic(clean);
            if (clean.length >= 3) vocab.push({ term: tr, meaningAr: clean });
            return tr;
          }
          return tok;
        });
        const joined = mapped.join('').replace(/\s+/g, ' ').trim();
        const capitalized = joined ? joined.charAt(0).toUpperCase() + joined.slice(1) : sentence;
        return { text: capitalized, vocab };
      };

      const langKey: 'en' | 'fr' | 'es' =
        effectiveTarget === 'fr' ? 'fr' : effectiveTarget === 'es' ? 'es' : 'en';

      const collectedVocab: Array<{ term: string; meaningAr: string; example: string }> = [];
      const pairs = await Promise.all(
        chunks.map(async (sentence) => {
          let translated = '';
          try {
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
              sentence.slice(0, 460)
            )}&langpair=${encodeURIComponent(`${srcCode}|${effectiveTarget}`)}`;
            const trResp = await fetch(url, {
              headers: { 'User-Agent': BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4500),
            });
            if (trResp.ok) {
              const td = (await trResp.json()) as {
                responseData?: { translatedText?: string };
              };
              const candidate = td.responseData?.translatedText?.trim();
              if (candidate && !candidate.toUpperCase().includes('MYMEMORY WARNING')) {
                translated = candidate;
              }
            }
          } catch {
            // Fall through to lexicon translator
          }
          if (!translated || translated === sentence) {
            const lex = translateWithLexicon(sentence, langKey);
            translated = lex.text;
            for (const v of lex.vocab) {
              collectedVocab.push({ ...v, example: translated });
            }
          }
          return {
            arabic: sentence,
            translated,
            phonetic: includePhonetics
              ? `النطق: ${transliterateArabic(sentence)}`
              : '',
          };
        })
      );

      const flashcards =
        collectedVocab.length > 0
          ? collectedVocab.slice(0, 4)
          : pairs.slice(0, 4).map((p) => {
              const firstWord = p.translated.split(/\s+/).find((w) => w.length >= 3) || p.translated;
              return {
                term: firstWord.replace(/[.,!?;:"'()]/g, ''),
                meaningAr: p.arabic.split(/\s+/).slice(0, 3).join(' '),
                example: p.translated,
              };
            });

      res.json({ pairs, flashcards });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر ترجمة النص';
      res.status(500).json({ error: msg.trim().startsWith('{') ? 'تعذر ترجمة النص' : msg });
    }
  });

  // 3. Real Working Multi-Engine Web Browser Search Endpoint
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

  // 4. Safe Web Page Reader Proxy
  app.get('/api/browser/fetch', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || isBlockedPrivateUrl(rawUrl)) {
      res.status(400).json({ error: 'الرابط غير صالح أو غير مسموح به' });
      return;
    }

    try {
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

  // 5. Real Live Connected Libraries Catalog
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

  // 6. Real Verified PDF Stream & Range (206) Download Proxy (with Redirect Caching)
  const PDF_FINAL_URL_CACHE = new Map<string, { url: string; ts: number }>();
  const PDF_FINAL_URL_TTL_MS = 30 * 60 * 1000;

  const getCachedFinalPdfUrl = (key: string): string | null => {
    const hit = PDF_FINAL_URL_CACHE.get(key);
    if (!hit) return null;
    if (Date.now() - hit.ts > PDF_FINAL_URL_TTL_MS) {
      PDF_FINAL_URL_CACHE.delete(key);
      return null;
    }
    return hit.url;
  };

  const setCachedFinalPdfUrl = (key: string, finalUrl: string) => {
    if (PDF_FINAL_URL_CACHE.size > 500) {
      const oldestKey = PDF_FINAL_URL_CACHE.keys().next().value;
      if (oldestKey) PDF_FINAL_URL_CACHE.delete(oldestKey);
    }
    PDF_FINAL_URL_CACHE.set(key, { url: finalUrl, ts: Date.now() });
  };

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
      const cachedFinal = getCachedFinalPdfUrl(rawUrl);
      let resolvedBaseUrl = rawUrl;
      if (!cachedFinal && host === 'archive.org' && parsed.pathname.startsWith('/details/')) {
        const ident = parsed.pathname.replace(/^\/details\//, '').split('/')[0];
        const resolved = await resolveArchiveIdentifierPdfUrl(ident);
        if (!resolved) {
          res.status(404).json({ error: 'لا يتوفر ملف PDF مباشر لهذا الكتاب حالياً' });
          return;
        }
        resolvedBaseUrl = resolved;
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

      const fetchWithConnectTimeout = async (urlToFetch: string) => {
        const controller = new AbortController();
        const connectTimer = setTimeout(() => controller.abort(), 20000);
        try {
          const resp = await fetch(urlToFetch, {
            headers: upstreamHeaders,
            redirect: 'follow',
            signal: controller.signal,
          });
          clearTimeout(connectTimer);
          return { resp, controller };
        } catch (err) {
          clearTimeout(connectTimer);
          throw err;
        }
      };

      let targetUrl = cachedFinal || resolvedBaseUrl;
      let { resp: upstream, controller: upstreamController } =
        await fetchWithConnectTimeout(targetUrl);

      if ((!upstream.ok && upstream.status !== 206) && cachedFinal) {
        // Cached CDN mirror expired or rotated — invalidate and retry base URL once
        PDF_FINAL_URL_CACHE.delete(rawUrl);
        if (host === 'archive.org' && parsed.pathname.startsWith('/details/')) {
          const ident = parsed.pathname.replace(/^\/details\//, '').split('/')[0];
          const refreshed = await resolveArchiveIdentifierPdfUrl(ident);
          if (refreshed) resolvedBaseUrl = refreshed;
        }
        targetUrl = resolvedBaseUrl;
        ({ resp: upstream, controller: upstreamController } =
          await fetchWithConnectTimeout(targetUrl));
      }

      if ((!upstream.ok && upstream.status !== 206) || !upstream.body) {
        res.status(upstream.status || 502).json({ error: 'تعذر جلب ملف PDF من المكتبة المصدر' });
        return;
      }

      if (upstream.url && upstream.url.startsWith('http') && !isBlockedPrivateUrl(upstream.url)) {
        setCachedFinalPdfUrl(rawUrl, upstream.url);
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

      let clientClosed = false;
      req.on('close', () => {
        clientClosed = true;
        upstreamController.abort();
        void reader.cancel().catch(() => {});
      });

      const writeChunk = async (buf: Buffer) => {
        if (clientClosed || res.destroyed) return false;
        const ok = res.write(buf);
        if (!ok && !clientClosed && !res.destroyed) {
          await new Promise<void>((resolve) => {
            const onDone = () => {
              res.off('drain', onDone);
              res.off('close', onDone);
              resolve();
            };
            res.once('drain', onDone);
            res.once('close', onDone);
          });
        }
        return !clientClosed && !res.destroyed;
      };

      if (!(await writeChunk(firstChunk))) return;

      while (!clientClosed) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          const cont = await writeChunk(Buffer.from(value));
          if (!cont) break;
        }
      }
      if (!clientClosed && !res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if (!res.headersSent) {
        const msg = err instanceof Error ? err.message : 'تعذر تحميل ملف PDF';
        res.status(502).json({ error: msg });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // 7. Safe Allowlisted Media Proxy & Direct Attachment Downloader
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

  return app;
}
