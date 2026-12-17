export interface ClientFallbackAnswer {
  reply: string;
  sources: Array<{ title: string; url: string }>;
}

export interface ClientBrowserResult {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  source: string;
}

export interface ClientBrowserImage {
  title: string;
  thumbUrl: string;
  fullUrl: string;
  source: string;
  width?: number;
  height?: number;
}

export interface ClientBrowserVideo {
  title: string;
  streamUrl: string;
  posterUrl?: string;
  mime?: string;
  source: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCoreTopic(raw: string): string {
  return raw
    .replace(/[؟?!.,،"«»]/g, ' ')
    .replace(
      /^(?:من فضلك|لو سمحت|أريد أن أعرف|أخبرني عن|حدثني عن|تكلم عن|اشرح لي|اشرح|وضح لي|ما هي عاصمة|ما عاصمة|ما هو|ما هي|من هو|من هي|من هم|أين تقع|أين يقع|أين|متى ولد|متى تأسس|متى|كم عدد|كم|كيف يعمل|كيف تعمل|كيف|لماذا|عرفني على|عرف|معلومات عن|نبذة عن|معنى كلمة|ما معنى)\s+/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function evalSimpleMath(raw: string): string | null {
  const cleaned = raw
    .replace(/[؟?،=]/g, ' ')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/كم يساوي|احسب|ناتج|ما هو ناتج|كم تساوي/gi, '')
    .trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(cleaned) || !/[0-9]/.test(cleaned) || !/[+\-*/%]/.test(cleaned)) {
    return null;
  }
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const val = fn();
    if (typeof val === 'number' && Number.isFinite(val)) {
      const formatted = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
      return `الناتج الصحيح للعملية الحسابية (${cleaned}) هو: **${formatted}**`;
    }
  } catch {
    // ignore
  }
  return null;
}

async function fetchWikiIntroCors(lang: 'ar' | 'en', term: string) {
  try {
    const clean = term.trim();
    if (!clean) return null;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 5000);
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      clean
    )}&gsrlimit=2&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json&origin=*`;
    const r = await fetch(url, { signal: ctrl.signal });
    window.clearTimeout(t);
    if (!r.ok) return null;
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; title?: string; extract?: string; fullurl?: string }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {})
      .filter((p) => p && p.extract && p.extract.trim().length > 20)
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    if (pages.length === 0) return null;
    const best = pages[0];
    return {
      title: best.title || clean,
      extract: (best.extract || '').trim().slice(0, 1400),
      url:
        best.fullurl ||
        `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
          (best.title || clean).replace(/ /g, '_')
        )}`,
    };
  } catch {
    return null;
  }
}

async function fetchDuckDuckGoInstant(term: string): Promise<ClientFallbackAnswer | null> {
  try {
    const clean = term.trim();
    if (!clean) return null;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 5000);
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      clean
    )}&format=json&no_html=1&skip_disambig=1`;
    const r = await fetch(url, { signal: ctrl.signal });
    window.clearTimeout(t);
    if (!r.ok) return null;
    const data = (await r.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
    };
    if (data.AbstractText && data.AbstractText.trim().length > 15) {
      const title = data.Heading?.trim() || clean;
      const sources = data.AbstractURL
        ? [{ title: `${title} — DuckDuckGo`, url: data.AbstractURL }]
        : [];
      return {
        reply: `**${title}**\n\n${stripHtml(data.AbstractText).slice(0, 1400)}`,
        sources,
      };
    }
    const firstTopic = (data.RelatedTopics || []).find(
      (item) => item && typeof item.Text === 'string' && item.Text.trim().length > 20
    );
    if (firstTopic?.Text) {
      return {
        reply: stripHtml(firstTopic.Text).slice(0, 1200),
        sources: firstTopic.FirstURL
          ? [{ title: clean, url: firstTopic.FirstURL }]
          : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function resolveClientKnowledgeFallback(
  rawQuery: string
): Promise<ClientFallbackAnswer | null> {
  const clean = rawQuery.trim();
  const q = clean.toLowerCase();
  if (!clean) return null;

  if (
    /^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(
      q
    )
  ) {
    return {
      reply:
        'أهلاً بك! أنا «ذكاء عاصم»، أسمعك بوضوح وجاهز لمساعدتك. اكتب سؤالك وسأجيبك مباشرة بالمعلومات والمصادر.',
      sources: [],
    };
  }

  if (/ماذا يمكنك|قدراتك|إمكاناتك|ما هي مهامك|وش تقدر تسوي/.test(q)) {
    return {
      reply: [
        'أنا «ذكاء عاصم» داخل منصة «عاصم — لعالم مزدهر واسع». يمكنني مساعدتك في:',
        '• الإجابة على الأسئلة المعرفية والتاريخية والعلمية والتقنية مع جلب المصادر المتاحة.',
        '• تحليل النصوص والأفكار والروايات والمساعدة في الكتابة والصياغة.',
        '• إجراء العمليات الحسابية ومعرفة التاريخ والوقت الحالي.',
        '• العمل كمساعد محادثة متعدد الأدوار وحفظ النتائج المفيدة في الأرشيف.',
      ].join('\n'),
      sources: [],
    };
  }

  if (/^(من أنت|من انت|عرف بنفسك|عرفني عليك)[!؟.\s]*$/.test(q)) {
    return {
      reply:
        'أنا «ذكاء عاصم»، المساعد الذكي لمنصة «عاصم — لعالم مزدهر واسع»، طوّرني المبدع عاصم حسن زاهر حسن زاهر.',
      sources: [],
    };
  }

  if (/صانعك|من صنعك|من انشأك|من أنشأك|المطور|عاصم زاهر|عاصم حسن/.test(q)) {
    return {
      reply:
        'صانعي ومبتكري هو المبدع «عاصم حسن زاهر حسن زاهر» (مواليد 2006/02/08 — اليمن)، كاتب ومبرمج ومؤلف ثلاثية «وريث العنقاء: رمح الثأر».',
      sources: [],
    };
  }

  if (/وريث العنقاء|رمح الثأر/.test(q)) {
    return {
      reply:
        'ثلاثية «وريث العنقاء: رمح الثأر» هي ملحمة فانتازيا للكاتب عاصم حسن زاهر، ويمكنك تصفح فصولها وأعمالها داخل قسم الروايات والمكتبة في التطبيق.',
      sources: [],
    };
  }

  if (/كم الساعة|الوقت الان|التاريخ اليوم|اليوم كم/.test(q)) {
    return {
      reply: `التاريخ والوقت الحالي هو: ${new Date().toLocaleString('ar-YE')}.`,
      sources: [],
    };
  }

  const mathAns = evalSimpleMath(clean);
  if (mathAns) {
    return { reply: mathAns, sources: [] };
  }

  const topic = extractCoreTopic(clean) || clean;
  const [arWiki, enWiki] = await Promise.all([
    fetchWikiIntroCors('ar', topic),
    fetchWikiIntroCors('en', topic),
  ]);

  if (arWiki) {
    return {
      reply: `**${arWiki.title}**\n\n${arWiki.extract}`,
      sources: [{ title: `${arWiki.title} — ويكيبيديا`, url: arWiki.url }],
    };
  }
  if (enWiki) {
    return {
      reply: `**${enWiki.title}**\n\n${enWiki.extract}`,
      sources: [{ title: `${enWiki.title} (Wikipedia)`, url: enWiki.url }],
    };
  }

  const ddg = await fetchDuckDuckGoInstant(topic);
  if (ddg) return ddg;

  return {
    reply: `لم أجد نتيجة مباشرة في الموسوعة الفورية لعبارة «${clean}». جرّب صياغة السؤال بكلمات مفتاحية أو موضوع محدد، أو تأكد من ضبط مفتاح GEMINI_API_KEY على Vercel لتفعيل ردود الذكاء الاصطناعي الكاملة.`,
    sources: [],
  };
}

export interface CorsWikiPageResult {
  title: string;
  extract: string;
  url: string;
  lang: 'ar' | 'en';
}

export interface CorsBrowserSearchBundle {
  summary: string;
  results: ClientBrowserResult[];
  images: ClientBrowserImage[];
  videos: ClientBrowserVideo[];
}

export async function searchBrowserCorsFallback(
  query: string,
  engine?: string
): Promise<CorsBrowserSearchBundle> {
  const clean = query.trim();
  const results: ClientBrowserResult[] = [];
  const images: ClientBrowserImage[] = [];
  const videos: ClientBrowserVideo[] = [];
  let summary = "";

  if (!clean) {
    return { summary, results, images, videos };
  }

  const langs: Array<'ar' | 'en'> = ['ar', 'en'];

  for (const lang of langs) {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        clean
      )}&srlimit=4&utf8=1&format=json&origin=*`;
      const res = await fetch(url, { signal: ctrl.signal });
      window.clearTimeout(timer);
      if (!res.ok) continue;

      const data = (await res.json()) as {
        query?: {
          search?: Array<{
            title?: string;
            snippet?: string;
            pageid?: number;
          }>;
        };
      };

      for (const item of data.query?.search ?? []) {
        const title = (item.title || "").trim();
        if (!title) continue;
        const pageUrl =
          typeof item.pageid === "number"
            ? `https://${lang}.wikipedia.org/?curid=${item.pageid}`
            : `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
                title.replace(/ /g, "_")
              )}`;

        results.push({
          title,
          url: pageUrl,
          domain: `${lang}.wikipedia.org`,
          snippet: stripHtml(item.snippet || ""),
          source: `Wikipedia (${lang.toUpperCase()})`,
        });
      }
    } catch {
      // ignore network error per language
    }
  }

  // Try DuckDuckGo instant answer for additional web summary/link
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 4500);
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      clean
    )}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(ddgUrl, { signal: ctrl.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      const ddg = (await res.json()) as {
        Heading?: string;
        AbstractText?: string;
        AbstractURL?: string;
        Image?: string;
      };
      if (ddg.AbstractText && ddg.AbstractText.trim().length > 15) {
        summary = stripHtml(ddg.AbstractText).slice(0, 600);
      }
      if (ddg.AbstractURL && ddg.AbstractText) {
        results.unshift({
          title: ddg.Heading?.trim() || clean,
          url: ddg.AbstractURL,
          domain: (() => {
            try {
              return new URL(ddg.AbstractURL).hostname.replace(/^www./, "");
            } catch {
              return "duckduckgo.com";
            }
          })(),
          snippet: stripHtml(ddg.AbstractText).slice(0, 280),
          source: "DuckDuckGo",
        });
      }
      if (ddg.Image && /^https?:\/\//i.test(ddg.Image)) {
        const fullImg = ddg.Image.startsWith("http") ? ddg.Image : `https://duckduckgo.com${ddg.Image}`;
        images.push({
          title: ddg.Heading?.trim() || clean,
          thumbUrl: fullImg,
          fullUrl: fullImg,
          source: "DuckDuckGo",
        });
      }
    }
  } catch {
    // ignore DDG fallback errors
  }

  // Try Wikimedia Commons images related to query
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 4500);
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      clean
    )}&gsrlimit=4&prop=imageinfo&iiprop=url|size&iiurlwidth=480&format=json&origin=*`;
    const res = await fetch(commonsUrl, { signal: ctrl.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      const cData = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              title?: string;
              imageinfo?: Array<{
                url?: string;
                thumburl?: string;
                width?: number;
                height?: number;
              }>;
            }
          >;
        };
      };
      for (const page of Object.values(cData.query?.pages ?? {})) {
        const info = page.imageinfo?.[0];
        if (info?.url) {
          images.push({
            title: (page.title || clean).replace(/^File:/i, ""),
            thumbUrl: info.thumburl || info.url,
            fullUrl: info.url,
            source: "Wikimedia Commons",
            width: info.width,
            height: info.height,
          });
        }
      }
    }
  } catch {
    // ignore Commons errors
  }

  // Always provide direct web & video search entries so tabs are usable even when external APIs return empty
  const encodedQ = encodeURIComponent(clean);
  if (results.length === 0) {
    results.push(
      {
        title: `بحث Google عن: ${clean}`,
        url: `https://www.google.com/search?q=${encodedQ}`,
        domain: "google.com",
        snippet: `نتائج الويب والمقالات المباشرة حول «${clean}» في Google.`,
        source: "Google Search",
      },
      {
        title: `بحث DuckDuckGo عن: ${clean}`,
        url: `https://duckduckgo.com/?q=${encodedQ}`,
        domain: "duckduckgo.com",
        snippet: `استعراض نتائج ومصادر الويب حول «${clean}».`,
        source: "DuckDuckGo",
      },
      {
        title: `${clean} — ويكيبيديا`,
        url: `https://ar.wikipedia.org/wiki/${encodeURIComponent(clean.replace(/\s+/g, "_"))}`,
        domain: "ar.wikipedia.org",
        snippet: `الانتقال إلى صفحة «${clean}» أو البحث عنها في موسوعة ويكيبيديا.`,
        source: "Wikipedia",
      }
    );
  }

  if (videos.length === 0) {
    videos.push(
      {
        title: `فيديوهات ومقاطع «${clean}» على YouTube`,
        streamUrl: `https://www.youtube.com/results?search_query=${encodedQ}`,
        source: "YouTube",
      },
      {
        title: `أرشيف الفيديو والمواد المرئية لـ «${clean}»`,
        streamUrl: `https://archive.org/search?query=${encodedQ}&mediatype=movies`,
        source: "Archive.org",
      }
    );
  }

  if (images.length === 0) {
    images.push({
      title: `صور «${clean}» في Google Images`,
      thumbUrl: `https://www.google.com/search?tbm=isch&q=${encodedQ}`,
      fullUrl: `https://www.google.com/search?tbm=isch&q=${encodedQ}`,
      source: "Google Images",
    });
  }

  if (!summary && engine && engine !== "all") {
    summary = `تم تجهيز نتائج البحث لـ «${clean}» عبر محرك ${engine}.`;
  }

  return {
    summary,
    results,
    images,
    videos,
  };
}

export async function fetchWikipediaPageCorsFallback(
  inputUrlOrTitle: string
): Promise<CorsWikiPageResult | null> {
  const raw = inputUrlOrTitle.trim();
  if (!raw) return null;

  let lang: 'ar' | 'en' = /[\u0600-\u06FF]/.test(raw) ? 'ar' : 'en';
  let titleOrId = raw;

  try {
    if (/^https?:\/\//i.test(raw)) {
      const parsed = new URL(raw);
      if (parsed.hostname.startsWith("en.")) lang = 'en';
      else if (parsed.hostname.startsWith("ar.")) lang = 'ar';

      const curid = parsed.searchParams.get("curid");
      if (curid) {
        titleOrId = `curid:${curid}`;
      } else {
        const match = parsed.pathname.match(/\/wiki\/(.+)$/);
        if (match && match[1]) {
          titleOrId = decodeURIComponent(match[1]).replace(/_/g, " ");
        }
      }
    }
  } catch {
    // keep raw string as title
  }

  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 5000);

    const queryParam = titleOrId.startsWith("curid:")
      ? `pageids=${encodeURIComponent(titleOrId.replace(/^curid:/, ""))}`
      : `titles=${encodeURIComponent(titleOrId)}`;

    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&redirects=1&${queryParam}&format=json&origin=*`;
    const res = await fetch(url, { signal: ctrl.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            missing?: boolean;
            title?: string;
            extract?: string;
            fullurl?: string;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {}).filter(
      (p) => p && !p.missing && typeof p.extract === "string" && p.extract.trim().length > 0
    );
    if (pages.length === 0) return null;

    const page = pages[0];
    const resolvedTitle = (page.title || titleOrId).trim();
    return {
      title: resolvedTitle,
      extract: (page.extract || "").trim().slice(0, 6000),
      url:
        page.fullurl ||
        `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
          resolvedTitle.replace(/ /g, "_")
        )}`,
      lang,
    };
  } catch {
    return null;
  }
}
