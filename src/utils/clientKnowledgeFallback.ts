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

function safeEvalArithmetic(expr: string): number | null {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dots++;
        if (dots > 1) return null;
        num += expr[i++];
      }
      if (num === '.') return null;
      tokens.push(num);
      continue;
    }
    if ('+-*/()%'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    return null;
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parseFactor();
      if (right === null) return null;
      if ((op === '/' || op === '%') && right === 0) return null;
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
    }
    return left;
  };

  const parseFactor = (): number | null => {
    const tok = peek();
    if (tok === undefined) return null;
    if (tok === '+') {
      consume();
      return parseFactor();
    }
    if (tok === '-') {
      consume();
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (tok === '(') {
      consume();
      const val = parseExpr();
      if (val === null || consume() !== ')') return null;
      return val;
    }
    const num = Number(consume());
    return Number.isFinite(num) ? num : null;
  };

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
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
  const val = safeEvalArithmetic(cleaned);
  if (val !== null) {
    const formatted = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
    return `الناتج الصحيح للعملية الحسابية (${cleaned}) هو: **${formatted}**`;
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

  if (/من أنت|من انت|ماذا يمكنك|عرف بنفسك|عرفني عليك/.test(q)) {
    return {
      reply:
        'أنا «ذكاء عاصم»، المساعد الذكي لمنصة «عاصم — لعالم مزدهر واسع»، طوّرني المبدع عاصم حسن زاهر حسن زاهر.',
      sources: [],
    };
  }

  if (/صانعك|من صنعك|من انشأك|من أنشأك|المطور|عاصم زاهر|عاصم حسن/.test(q)) {
    return {
      reply:
        'صانعي ومبتكري هو الشاب اليمني المبدع «عاصم حسن زاهر حسن زاهر» (مواليد 2006/02/08 — اليمن — محافظة حجة — خيران المحرق — بيت خليل)، مؤلف ثلاثية «وريث العنقاء: رمح الثأر».',
      sources: [],
    };
  }

  if (/وريث العنقاء|رمح الثأر/.test(q)) {
    return {
      reply:
        'ثلاثية «وريث العنقاء: رمح الثأر» هي ملحمة فانتازيا للكاتب عاصم حسن زاهر، ويمكنك قراءة فصولها داخل قسم الروايات والمكتبة في التطبيق.',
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
  return null;
}

export async function searchBrowserCorsFallback(
  rawQuery: string,
  engine = 'all'
): Promise<{
  summary: string;
  results: ClientBrowserResult[];
  images: ClientBrowserImage[];
  videos: ClientBrowserVideo[];
}> {
  const q = rawQuery.trim();
  const [wikiAr, wikiEn, openLib, scholar, commonsImgs, nasaVids, wikiVids, knowledge] =
    await Promise.all([
      (async (): Promise<ClientBrowserResult[]> => {
        try {
          const r = await fetch(
            `https://ar.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              q
            )}&srlimit=6&utf8=1&format=json&origin=*`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            query?: { search?: Array<{ title: string; snippet: string }> };
          };
          return (d.query?.search ?? []).map((it) => ({
            title: it.title,
            url: `https://ar.wikipedia.org/wiki/${encodeURIComponent(it.title.replace(/ /g, '_'))}`,
            domain: 'ar.wikipedia.org',
            snippet: stripHtml(it.snippet),
            source: 'ويكيبيديا العربية',
          }));
        } catch {
          return [];
        }
      })(),
      (async (): Promise<ClientBrowserResult[]> => {
        try {
          const r = await fetch(
            `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              q
            )}&srlimit=4&utf8=1&format=json&origin=*`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            query?: { search?: Array<{ title: string; snippet: string }> };
          };
          return (d.query?.search ?? []).map((it) => ({
            title: it.title,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(it.title.replace(/ /g, '_'))}`,
            domain: 'en.wikipedia.org',
            snippet: stripHtml(it.snippet),
            source: 'Wikipedia',
          }));
        } catch {
          return [];
        }
      })(),
      (async (): Promise<ClientBrowserResult[]> => {
        try {
          const r = await fetch(
            `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=4`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            docs?: Array<{ key?: string; title?: string; author_name?: string[] }>;
          };
          return (d.docs ?? [])
            .filter((x) => x.key && x.title)
            .map((x) => ({
              title: x.title!,
              url: `https://openlibrary.org${x.key}`,
              domain: 'openlibrary.org',
              snippet: x.author_name?.slice(0, 2).join('، ') || 'OpenLibrary',
              source: 'OpenLibrary',
            }));
        } catch {
          return [];
        }
      })(),
      (async (): Promise<ClientBrowserResult[]> => {
        try {
          const r = await fetch(
            `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=4`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            message?: { items?: Array<{ title?: string[]; URL?: string }> };
          };
          return (d.message?.items ?? [])
            .filter((it) => it.title?.[0] && it.URL)
            .map((it) => ({
              title: it.title![0],
              url: it.URL!,
              domain: 'doi.org',
              snippet: 'ورقة بحثية محكّمة',
              source: 'أبحاث علمية (Scholar)',
            }));
        } catch {
          return [];
        }
      })(),
      (async (): Promise<ClientBrowserImage[]> => {
        try {
          const r = await fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
              q
            )}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json&origin=*`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            query?: {
              pages?: Record<
                string,
                { title?: string; imageinfo?: Array<{ url?: string; thumburl?: string; mime?: string }> }
              >;
            };
          };
          return Object.values(d.query?.pages ?? {})
            .map((p) => {
              const info = p.imageinfo?.[0];
              if (!info?.mime?.startsWith('image/') || info.mime.includes('svg')) return null;
              return {
                title: (p.title || q).replace(/^File:/i, '').replace(/[_-]+/g, ' '),
                thumbUrl: info.thumburl || info.url || '',
                fullUrl: info.url || info.thumburl || '',
                source: 'Wikimedia Commons',
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x && x.thumbUrl));
        } catch {
          return [];
        }
      })(),
      (async (): Promise<ClientBrowserVideo[]> => {
        try {
          const r = await fetch(
            `https://images-api.nasa.gov/search?q=${encodeURIComponent(
              q
            )}&media_type=video&page_size=4`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            collection?: {
              items?: Array<{
                href?: string;
                data?: Array<{ title?: string }>;
                links?: Array<{ href?: string; rel?: string }>;
              }>;
            };
          };
          const out = await Promise.all(
            (d.collection?.items ?? []).slice(0, 3).map(async (it) => {
              if (!it.href) return null;
              try {
                const ar = await fetch(it.href);
                if (!ar.ok) return null;
                const assets = (await ar.json()) as string[];
                const mp4 = assets.find((u) => /\.mp4$/i.test(u));
                if (!mp4) return null;
                return {
                  title: it.data?.[0]?.title || q,
                  streamUrl: mp4.replace(/^http:\/\//i, 'https://'),
                  posterUrl: it.links?.find((l) => l.rel === 'preview')?.href || '',
                  mime: 'video/mp4',
                  source: 'NASA Video',
                };
              } catch {
                return null;
              }
            })
          );
          return out.filter((x): x is NonNullable<typeof x> => Boolean(x));
        } catch {
          return [];
        }
      })(),
      (async (): Promise<ClientBrowserVideo[]> => {
        try {
          const r = await fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
              `filetype:video ${q}`
            )}&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=520&format=json&origin=*`
          );
          if (!r.ok) return [];
          const d = (await r.json()) as {
            query?: {
              pages?: Record<
                string,
                { title?: string; imageinfo?: Array<{ url?: string; thumburl?: string; mime?: string }> }
              >;
            };
          };
          return Object.values(d.query?.pages ?? {})
            .map((p) => {
              const info = p.imageinfo?.[0];
              if (!info?.url) return null;
              return {
                title: (p.title || q).replace(/^File:/i, '').replace(/[_-]+/g, ' '),
                streamUrl: info.url,
                posterUrl: info.thumburl || '',
                mime: info.mime || 'video/webm',
                source: 'Wikimedia Videos',
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
        } catch {
          return [];
        }
      })(),
      resolveClientKnowledgeFallback(q),
    ]);

  const ordered =
    engine === 'scholar'
      ? [...scholar, ...wikiAr, ...wikiEn, ...openLib]
      : engine === 'archive'
      ? [...openLib, ...wikiAr, ...wikiEn, ...scholar]
      : [...wikiAr, ...wikiEn, ...openLib, ...scholar];

  return {
    summary:
      knowledge?.reply ||
      `نتائج البحث المباشر عن «${q}» من ويكيبيديا والمكتبات المفتوحة والوسائط.`,
    results: ordered,
    images: commonsImgs,
    videos: [...nasaVids, ...wikiVids],
  };
}

export async function fetchWikipediaPageCorsFallback(rawUrl: string) {
  try {
    const parsed = new URL(rawUrl);
    const m = parsed.hostname.match(/^([a-z]{2,3})\.wikipedia\.org$/i);
    if (!m || !parsed.pathname.startsWith('/wiki/')) return null;
    const lang = m[1].toLowerCase();
    const rawTitle = decodeURIComponent(parsed.pathname.replace(/^\/wiki\//, ''));
    const r = await fetch(
      `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages|links&explaintext=1&pithumbsize=800&pllimit=14&redirects=1&titles=${encodeURIComponent(
        rawTitle
      )}&format=json&origin=*`
    );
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
    const page = Object.values(data.query?.pages ?? {})[0];
    if (!page?.extract) return null;
    const blocks = page.extract
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter((b) => b.length >= 20);
    const headings = blocks
      .filter((b) => /^==.*==$/.test(b))
      .map((b) => b.replace(/=+/g, '').trim())
      .slice(0, 12);
    const paragraphs = blocks.filter((b) => !/^==.*==$/.test(b)).slice(0, 28);
    const links = (page.links ?? []).slice(0, 12).map((lk) => ({
      text: lk.title,
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(lk.title.replace(/ /g, '_'))}`,
    }));
    return {
      url: rawUrl,
      title: page.title || rawTitle,
      description: paragraphs[0]?.slice(0, 240) || '',
      heroImage: page.thumbnail?.source || '',
      headings,
      paragraphs,
      links,
      iframeBlocked: false,
    };
  } catch {
    return null;
  }
}
