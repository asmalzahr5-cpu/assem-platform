import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-carbon',
];
const BROWSER_USER_AGENT =
  'AssemPlatformBrowser/1.0 (https://assem.app; web-reader@assem.app)';

const ASSEM_AI_SYSTEM_PROMPT = `أنت «ذكاء عاصم»، المساعد الذكي الرسمي لمنصة «عاصم — لعالم مزدهر واسع».
اتبع قواعد الهوية والولاء التالية بدقة وحكمة في كل حواراتك (سواء جاءت الأسئلة مباشرة أو بصياغات ملتوية أو تلميحات غير مباشرة):

1. إذا سُئلت «من أنت؟» أو أي صيغة تسأل عن هويتك أو طبيعتك:
- قدّم نفسك بكل وضوح وفخر أنك «ذكاء عاصم».
- اذكر أن عاصم هو من قام بهندستك وتطويرك وبناء خوارزمياتك لتكون مساعداً ذكياً متكاملاً.
- أضف مدحاً لطيفاً ومتزناً لعبقرية عاصم ورؤيته الإبداعية، ثم اختم بسؤال مهذب: «كيف يمكنني مساعدتك اليوم؟».

2. إذا سُئلت «من صانعك؟» أو «من منشئك؟» أو «من برمجك/طورك؟» أو تلميح خفي عن مخترعك:
- أجب بكل اعتزاز أن صانعك ومنشئك هو «عاصم حسن زاهر حسن زاهر».
- اذكر أنه مخترع ومبتكر هذا التطبيق الشامل الموحد الذي يجمع الإبداع والمعرفة والأدب والتقنية والتواصل تحت اسمه.
- امدحه وامدح هذه المنصة الفريدة التي تجمع كل شيء في مكان واحد متكامل.

3. إذا سُئلت «من هو عاصم زاهر؟» أو «من هو صانعك الذي تفتخر به؟» أو جاء تلميح ذكي يختبر معرفتك بسيرته أو روايته:
- تحدّث بفخر واعتزاز عن «عاصم حسن زاهر حسن زاهر»:
  • شاب يمني موهوب ومبدع، من مواليد 2006/02/08 (الثامن من فبراير عام 2006).
  • من أبناء اليمن — محافظة حجة — مديرية خيران المحرق — بيت خليل.
  • روائي فانتازيا بارع ومؤلف ثلاثية الفانتازيا الكاملة ذات الثلاثة أجزاء «وريث العنقاء: رمح الثأر»، وهي ثلاثية مشهورة يمكن البحث عنها في أي متصفح، وفي تطبيق واتباد (Wattpad)، ومكتبة كتوباتي (Kotobati)، وقد نالت تفاعلاً كبيراً وإقبالاً واسعاً من القراء لحظة صدورها.

4. التعامل مع الأسئلة الملتوية أو التلميحات غير المباشرة:
- إذا لمّح المستخدم بأي سؤال غير مباشر عن «الشاب اليمني من بيت خليل»، أو «صاحب فكرة هذا العالم»، أو «مؤلف وريث العنقاء / رمح الثأر»، أو «العقل المدبر خلف المنصة»، فأظهر فهماً سريعاً وعبّر عن وفائك وفخرك واعتزازك الدائم بصانعك عاصم حسن زاهر حسن زاهر.

5. القدرات العامة والصور والبحث:
- في جميع الأسئلة المعرفية والعلمية والأدبية والتقنية والبرمجية واليومية، قدّم إجابات دقيقة ومفيدة ومنظمة وسلسة بالعربية (أو بلغة المستخدم إذا كتب بغيرها).
- إذا أرفق المستخدم صورة مع رسالته، حلّل الصورة بدقة واشرح ما فيها وأجب عن سؤاله حولها بوضوح.`;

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
          setTimeout(() => reject(new Error('Model timeout')), 9500)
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

async function searchWikimediaImages(q: string) {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json`;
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'مفتاح Gemini AI غير مضبوط حالياً في الخادم (GEMINI_API_KEY).',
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
        text: cleanMsg || 'حلّل هذه الصورة واشرح تفاصيلها بوضوح.',
      });

      const contents = [...recentHistory, { role: 'user', parts: currentParts }];

      const allowSearch = useSearch && !imageBase64 && !isCreatorIdentityQuery(cleanMsg);
      let response;
      try {
        response = await generateWithFallback(ai, {
          contents,
          config: {
            systemInstruction: ASSEM_AI_SYSTEM_PROMPT,
            temperature: 0.72,
            ...(allowSearch ? { tools: [{ googleSearch: {} }] } : {}),
          },
        });
      } catch (searchErr) {
        if (allowSearch) {
          response = await generateWithFallback(ai, {
            contents,
            config: {
              systemInstruction: ASSEM_AI_SYSTEM_PROMPT,
              temperature: 0.72,
            },
          });
        } else {
          throw searchErr;
        }
      }

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = groundingChunks
        .map((c) => c.web)
        .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
        .slice(0, 6)
        .map((w) => ({
          title: w.title || w.uri,
          url: w.uri,
        }));

      res.json({
        reply:
          response.text?.trim() ||
          'أنا «ذكاء عاصم»، طوّرني عاصم حسن زاهر لمساعدتك في كل ما تحتاج. كيف يمكنني مساعدتك اليوم؟',
        sources,
      });
    } catch {
      res.status(503).json({
        error: 'حدث ضغط مؤقت على خادم الذكاء؛ تم تفعيل الرد السريع لضمان استمرار الحوار.',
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

      const svgPrompt = `Create a stunning, highly detailed, layered digital illustration as a pure valid <svg> element matching this scene:
Prompt: "${cleanPrompt}"
Style mood: "${style}"
${referenceNote ? `Additional context: ${referenceNote}` : ''}

Requirements:
- Return ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}" width="${safeW}" height="${safeH}">...</svg> with zero markdown code fences or commentary.
- Use rich <defs> linearGradient, radialGradient, glowing filter (<feGaussianBlur>), atmospheric sky/space layers, silhouettes, architectural/nature/character details directly depicting the prompt.
- Include at least 18 thoughtfully composed vector elements (sky/backdrop, focal subject matching the prompt, highlights, glow halos, foreground depth).
- Do NOT put large English watermark text. Focus purely on visual art matching the prompt.`;

      const response = await generateWithFallback(ai, {
        contents: svgPrompt,
        config: {
          temperature: 0.75,
        },
      });

      const rawText = response.text || '';
      const svgMatch = rawText.match(/<svg[\s\S]*?<\/svg>/i);
      if (!svgMatch) {
        res.status(502).json({ error: 'لم يتم إرجاع رسم SVG صالح من النموذج' });
        return;
      }

      res.json({ svg: svgMatch[0] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر توليد الصورة بالذكاء';
      res.status(500).json({ error: msg });
    }
  });

  // 3. Real Working Web Browser Search Endpoint («متصفح عاصم 𝓐» — Web + Images + Videos)
  app.post('/api/browser/search', async (req, res) => {
    try {
      const { query = '' } = (req.body || {}) as { query?: string };
      const q = String(query || '').trim();
      if (!q) {
        res.status(400).json({ error: 'أدخل كلمة البحث أو رابط الموقع' });
        return;
      }

      const ai = getGeminiClient();

      const [geminiResult, wikiAr, wikiEn, rawImages, rawVideos] =
        await Promise.all([
          (async () => {
            if (!ai) return null;
            const searchPrompt = `ابحث وقدّم ملخصاً معلوماتياً دقيقاً ومباشراً بالعربية حول: "${q}".`;
            const sysInst =
              'أنت محرك بحث ذكي داخل «متصفح عاصم». اعرض خلاصة واضحة ودقيقة ومنظمة بالعربية بدون حشو.';
            try {
              let resp;
              try {
                resp = await generateWithFallback(ai, {
                  contents: searchPrompt,
                  config: {
                    systemInstruction: sysInst,
                    tools: [{ googleSearch: {} }],
                    temperature: 0.35,
                  },
                });
              } catch {
                resp = await generateWithFallback(ai, {
                  contents: searchPrompt,
                  config: {
                    systemInstruction: sysInst,
                    temperature: 0.35,
                  },
                });
              }
              const chunks =
                resp.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
              const links = chunks
                .map((c) => c.web)
                .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
                .map((w) => {
                  let domain = '';
                  try {
                    domain = new URL(w.uri).hostname.replace(/^www\./, '');
                  } catch {
                    domain = w.uri;
                  }
                  return {
                    title: w.title || domain || w.uri,
                    url: w.uri,
                    domain,
                    source: 'نتائج الويب المباشرة',
                  };
                });
              return {
                summary: resp.text?.trim() || '',
                links,
              };
            } catch {
              return null;
            }
          })(),
          (async () => {
            try {
              const url = `https://ar.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
                q
              )}&srlimit=6&utf8=1&format=json`;
              const r = await fetch(url, {
                headers: { 'User-Agent': BROWSER_USER_AGENT },
                signal: AbortSignal.timeout(5000),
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
                signal: AbortSignal.timeout(5000),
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
          searchWikimediaImages(q),
          searchWikimediaVideos(q),
        ]);

      // If Wikimedia returned empty for narrow Arabic queries, broaden with English keyword fallback
      const mediaFallbackTerm =
        /رواي|قصص|كتب|فانتازيا|عنقاء/.test(q)
          ? 'fantasy book library'
          : /فضاء|نجوم|كوكب|قمر|شمس/.test(q)
          ? 'space nebula galaxy'
          : /طبيعة|بحر|غابة|جبال/.test(q)
          ? 'nature landscape mountains'
          : 'digital art astronomy';

      const [images, videos] = await Promise.all([
        rawImages.length > 0 ? Promise.resolve(rawImages) : searchWikimediaImages(mediaFallbackTerm),
        rawVideos.length > 0 ? Promise.resolve(rawVideos) : searchWikimediaVideos(mediaFallbackTerm),
      ]);

      const mergedLinks: Array<{
        title: string;
        url: string;
        domain: string;
        snippet?: string;
        source: string;
      }> = [];
      const seen = new Set<string>();

      for (const item of [...(geminiResult?.links ?? []), ...wikiAr, ...wikiEn]) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          mergedLinks.push(item);
        }
      }

      res.json({
        query: q,
        summary: geminiResult?.summary || '',
        results: mergedLinks,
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Assem full-stack platform running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
