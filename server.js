var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import "dotenv/config";
import express2 from "express";
import fs3 from "node:fs";
import path3 from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";

// serverApp.ts
import "dotenv/config";
import express from "express";
import fs2 from "node:fs";
import path2 from "node:path";
import { GoogleGenAI as GoogleGenAI2 } from "@google/genai";

// serverLibraries.ts
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
var CATALOG_CACHE = /* @__PURE__ */ new Map();
var CACHE_TTL_MS = 10 * 60 * 1e3;
var IA_PDF_URL_CACHE = /* @__PURE__ */ new Map();
var IA_PDF_CACHE_TTL_MS = 60 * 60 * 1e3;
var FANTASY_POPULAR_ARCHIVE_EXPR = 'mediatype:texts AND NOT language:urd AND NOT language:fas AND (format:"Text PDF" OR format:"Image Container PDF") AND title:("\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627" OR "\u0623\u0645\u0627\u0631\u064A\u062A\u0627" OR "\u0628\u0633\u0627\u062A\u064A\u0646 \u0639\u0631\u0628\u0633\u062A\u0627\u0646" OR "\u062E\u0648\u0641" OR "\u0632\u0648\u062C\u062A\u064A \u0645\u0646 \u0627\u0644\u062C\u0646" OR "\u0623\u0646\u062A\u064A\u062E\u0631\u064A\u0633\u062A\u0648\u0633" OR "\u0642\u0648\u0627\u0639\u062F \u062C\u0627\u0631\u062A\u064A\u0646" OR "\u0645\u0627 \u0648\u0631\u0627\u0621 \u0627\u0644\u0637\u0628\u064A\u0639\u0629" OR "\u064A\u0648\u062A\u0648\u0628\u064A\u0627" OR "\u0627\u0644\u0641\u064A\u0644 \u0627\u0644\u0623\u0632\u0631\u0642" OR "\u0648\u0627\u062F\u064A \u0627\u0644\u0630\u0626\u0627\u0628 \u0627\u0644\u0645\u0646\u0633\u064A\u0629")';
var ARCHIVE_CLEAN_ARABIC_FILTER = 'mediatype:texts AND language:ara AND NOT language:urd AND NOT language:fas AND (format:"Text PDF" OR format:"Image Container PDF")';
var ROTATING_FOULA_SLUGS = [
  "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A",
  "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0627\u0644\u0645\u064A",
  "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631",
  "\u0643\u062A\u0628-\u0627\u0644\u0641\u0644\u0633\u0641\u0629",
  "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627",
  "\u0625\u0642\u062A\u0635\u0627\u062F-\u0648\u0623\u0639\u0645\u0627\u0644",
  "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629",
  "\u0628\u064A\u0648\u063A\u0631\u0627\u0641\u064A\u0627-\u0648\u0645\u0630\u0643\u0631\u0627\u062A",
  "\u0635\u062D\u0629-\u0648\u0637\u0628",
  "\u0639\u0644\u0648\u0645-\u0625\u062C\u062A\u0645\u0627\u0639\u064A\u0629",
  "\u0643\u062A\u0628-\u062F\u064A\u0646\u064A\u0629",
  "\u0643\u062A\u0628-\u0633\u064A\u0627\u0633\u064A\u0629",
  "\u0643\u062A\u0628-\u0623\u0637\u0641\u0627\u0644"
];
function decodeEntities(str) {
  return str.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/\s+/g, " ").trim();
}
function normalizeArabicForMatch(input) {
  return input.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "\u0627").replace(/ى/g, "\u064A").replace(/ة/g, "\u0647").replace(/ؤ/g, "\u0648").replace(/ئ/g, "\u064A").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function stripBookSearchPrefixes(raw) {
  return raw.replace(/[«»"'؟?]/g, " ").replace(
    /^(?:أريد|اريد|ابحث عن|أبحث عن|هات|اعطني|أعطني|تحميل|قراءة|مؤلفات|أعمال|اعمال|كتب|كتاب|رواية|روايه|قصة|قصه|ديوان)\s+/gi,
    ""
  ).replace(/^(?:للكاتب|للمؤلف|تأليف|بقلم)\s+/gi, "").replace(/\s+/g, " ").trim();
}
function cleanFoulaTitle(raw) {
  return decodeEntities(raw).replace(/^تحميل\s+كتاب\s+/i, "").replace(/^تحميل\s+رواية\s+/i, "").replace(/\s+pdf$/i, "").replace(/\s+تأليف\s+.*$/i, "").trim();
}
function cleanArchiveTitle(raw) {
  return decodeEntities(raw).replace(/^copy\s+of\s+/i, "").replace(/^تحميل\s+(?:كتاب|رواية)\s+/i, "").replace(/^مكتبة\s+نور\s*[-–:|]?\s*/i, "").replace(/\s*[-–|]\s*Noor[- ]Book.*$/i, "").replace(/\s*[-–|]\s*كتوباتي.*$/i, "").replace(/\s*[-–|]\s*فولة\s*بوك.*$/i, "").replace(/\s+PDF$/i, "").replace(/_/g, " ").trim();
}
function normalizeBookCategory(rawCategory, title = "") {
  const rawClean = decodeEntities(rawCategory).trim();
  const exactCleanMap = {
    "\u0627\u0644\u0623\u062F\u0628 \u0627\u0644\u0639\u0631\u0628\u064A": "\u0627\u0644\u0623\u062F\u0628 \u0627\u0644\u0639\u0631\u0628\u064A",
    "\u0627\u0644\u0623\u062F\u0628 \u0627\u0644\u0639\u0627\u0644\u0645\u064A": "\u0627\u0644\u0623\u062F\u0628 \u0627\u0644\u0639\u0627\u0644\u0645\u064A",
    "\u063A\u0631\u0627\u0626\u0628 \u0648\u0623\u0633\u0627\u0637\u064A\u0631": "\u063A\u0631\u0627\u0626\u0628 \u0648\u0623\u0633\u0627\u0637\u064A\u0631",
    "\u062A\u0627\u0631\u064A\u062E \u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627": "\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0648\u0627\u0644\u062C\u063A\u0631\u0627\u0641\u064A\u0627",
    "\u0625\u0642\u062A\u0635\u0627\u062F \u0648\u0623\u0639\u0645\u0627\u0644": "\u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F \u0648\u0627\u0644\u0623\u0639\u0645\u0627\u0644",
    "\u0643\u062A\u0628 \u0627\u0644\u0641\u0644\u0633\u0641\u0629": "\u0627\u0644\u0641\u0644\u0633\u0641\u0629 \u0648\u0639\u0644\u0645 \u0627\u0644\u0646\u0641\u0633",
    "\u0627\u0644\u0639\u0644\u0648\u0645 \u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629": "\u0627\u0644\u0639\u0644\u0648\u0645 \u0648\u0627\u0644\u062A\u0642\u0646\u064A\u0629",
    "\u0643\u062A\u0628 \u062F\u064A\u0646\u064A\u0629": "\u0627\u0644\u0639\u0644\u0648\u0645 \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629",
    "\u0639\u0644\u0648\u0645 \u0625\u0633\u0644\u0627\u0645\u064A\u0629": "\u0627\u0644\u0639\u0644\u0648\u0645 \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629",
    "\u0635\u062D\u0629 \u0648\u0637\u0628": "\u0627\u0644\u0635\u062D\u0629 \u0648\u0627\u0644\u0637\u0628",
    "\u0628\u064A\u0648\u063A\u0631\u0627\u0641\u064A\u0627 \u0648\u0645\u0630\u0643\u0631\u0627\u062A": "\u0627\u0644\u0633\u064A\u0631 \u0648\u0627\u0644\u0645\u0630\u0643\u0631\u0627\u062A",
    "\u0639\u0644\u0648\u0645 \u0625\u062C\u062A\u0645\u0627\u0639\u064A\u0629": "\u0627\u0644\u0639\u0644\u0648\u0645 \u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u064A\u0629",
    "\u0643\u062A\u0628 \u0633\u064A\u0627\u0633\u064A\u0629": "\u0627\u0644\u0633\u064A\u0627\u0633\u0629 \u0648\u0627\u0644\u0642\u0627\u0646\u0648\u0646",
    "\u0643\u062A\u0628 \u0623\u0637\u0641\u0627\u0644": "\u0643\u062A\u0628 \u0627\u0644\u0623\u0637\u0641\u0627\u0644 \u0648\u0627\u0644\u0646\u0627\u0634\u0626\u0629"
  };
  if (exactCleanMap[rawClean]) return exactCleanMap[rawClean];
  const combined = `${rawCategory} ${title}`.toLowerCase();
  if (/رواي|novel|fiction|حكاي|قصص|قصه|قصة|خراف|أساطير|اساطير|فانتازيا/.test(combined)) {
    if (/عالم|مترجم|أجنب|ديستويفسكي|تولستوي|أجاثا|أورويل|كافكا|ماركيز/.test(combined)) {
      return "\u0627\u0644\u0623\u062F\u0628 \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0648\u0627\u0644\u0631\u0648\u0627\u064A\u0627\u062A";
    }
    return "\u0627\u0644\u0631\u0648\u0627\u064A\u0627\u062A \u0648\u0627\u0644\u0642\u0635\u0635";
  }
  if (/أدب|ادب|شعر|ديوان|بلاغة|نثر|لغة|نحو|معجم|قاموس/.test(combined)) {
    return "\u0627\u0644\u0623\u062F\u0628 \u0648\u0627\u0644\u0644\u063A\u0629";
  }
  if (/تاريخ|حضار|سيرة|مذكرات|جغراف|عثمان|أندلس|تراث|history|biography/.test(combined)) {
    return "\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0648\u0627\u0644\u062C\u063A\u0631\u0627\u0641\u064A\u0627";
  }
  if (/قرآن|حديث|فقه|عقيدة|إسلام|اسلام|تفسير|دين|سيرة نبوية|تصوف/.test(combined)) {
    return "\u0627\u0644\u0639\u0644\u0648\u0645 \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629";
  }
  if (/فلسف|منطق|فكر|اجتماع|علم نفس|نفس|تربية|philosophy|psychology/.test(combined)) {
    return "\u0627\u0644\u0641\u0644\u0633\u0641\u0629 \u0648\u0639\u0644\u0645 \u0627\u0644\u0646\u0641\u0633";
  }
  if (/تطوير|تنمية|إدارة|اقتصاد|أعمال|تجارة|نجاح|عادات|قيادة|business|finance|economics/.test(combined)) {
    return "\u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F \u0648\u0627\u0644\u0623\u0639\u0645\u0627\u0644";
  }
  if (/برمجة|حاسوب|تقنية|فيزياء|كيمياء|رياضيات|طب|صحة|علوم|فلك|science|physics|computer/.test(combined)) {
    return "\u0627\u0644\u0639\u0644\u0648\u0645 \u0648\u0627\u0644\u062A\u0642\u0646\u064A\u0629";
  }
  if (/سياس|قانون|دول|إعلام|صحافة|politics|law/.test(combined)) {
    return "\u0627\u0644\u0633\u064A\u0627\u0633\u0629 \u0648\u0627\u0644\u0642\u0627\u0646\u0648\u0646";
  }
  if (/أطفال|ناشئة|شباب|children/.test(combined)) {
    return "\u0643\u062A\u0628 \u0627\u0644\u0623\u0637\u0641\u0627\u0644 \u0648\u0627\u0644\u0646\u0627\u0634\u0626\u0629";
  }
  return "\u0643\u062A\u0628 \u062B\u0642\u0627\u0641\u064A\u0629 \u0645\u062A\u0646\u0648\u0639\u0629";
}
async function runInBatches(items, batchSize, worker) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const chunk = await Promise.all(
      slice.map((item, localIdx) => worker(item, i + localIdx))
    );
    results.push(...chunk);
  }
  return results;
}
function isolateFoulaMainSection(html) {
  let clean = html.replace(/<aside[\s\S]*?<\/aside>/gi, " ").replace(/<nav[\s\S]*?<\/nav>/gi, " ").replace(/<footer[\s\S]*?<\/footer>/gi, " ");
  const cutoffMarkers = [
    "\u0643\u064F\u062A\u0628 \u064A\u0646\u0635\u062D \u0628\u0642\u0631\u0627\u0621\u062A\u0647\u0627",
    "\u0643\u062A\u0628 \u064A\u0646\u0635\u062D \u0628\u0642\u0631\u0627\u0621\u062A\u0647\u0627",
    "\u0642\u062F \u064A\u0639\u062C\u0628\u0643 \u0623\u064A\u0636\u0627\u064B",
    "\u0643\u062A\u0628 \u0630\u0627\u062A \u0635\u0644\u0629"
  ];
  for (const marker of cutoffMarkers) {
    const idx = clean.indexOf(marker);
    if (idx !== -1) {
      clean = clean.slice(0, idx);
    }
  }
  return clean;
}
async function scrapeFoulaBookListUrls(listUrl) {
  try {
    const r = await fetch(listUrl, {
      headers: { "User-Agent": UA, "Accept-Language": "ar,en;q=0.9" },
      signal: AbortSignal.timeout(7500)
    });
    if (!r.ok) return [];
    const rawHtml = await r.text();
    const html = isolateFoulaMainSection(rawHtml);
    const urls = [];
    const linkPattern = /(?:https:\/\/foulabook\.com)?(\/ar\/book\/[^"'\s<>#]+)/gi;
    let match;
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
async function fetchFoulaBookDetails(urls, targetLibraryId, limit = 28) {
  const uniqueUrls = [...new Set(urls)].slice(0, limit);
  if (uniqueUrls.length === 0) return [];
  const themes = [
    "phoenix",
    "cosmos",
    "hope",
    "portal"
  ];
  const details = await runInBatches(
    uniqueUrls,
    12,
    async (bookUrl, idx) => {
      try {
        const br = await fetch(bookUrl, {
          headers: { "User-Agent": UA, "Accept-Language": "ar,en;q=0.9" },
          signal: AbortSignal.timeout(4800)
        });
        if (!br.ok) return null;
        const bh = await br.text();
        const dlId = bh.match(/foulabook\.com\/book\/downloading\/(\d+)/i)?.[1];
        if (!dlId) return null;
        const h1Raw = bh.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, "") || bh.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1] || "";
        const title = cleanFoulaTitle(h1Raw);
        if (!title) return null;
        const authorMatch = bh.match(
          /href="(?:https:\/\/foulabook\.com)?\/ar\/author\/[^"]+"[^>]*>([^<]+)</i
        )?.[1];
        const author = decodeEntities(authorMatch || "\u0645\u0624\u0644\u0641 \u0639\u0631\u0628\u064A");
        const catMatch = bh.match(
          /href="(?:https:\/\/foulabook\.com)?\/ar\/books\/[^"]+"[^>]*>([^<]+)</i
        )?.[1];
        const category = normalizeBookCategory(decodeEntities(catMatch || ""), title);
        const rawOgImg = bh.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1] || "";
        const coverUrl = rawOgImg ? rawOgImg.startsWith("http") ? rawOgImg : `https://foulabook.com${rawOgImg.startsWith("/") ? "" : "/"}${rawOgImg}` : void 0;
        const ogDesc = bh.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1] || "";
        const pagesMatch = bh.match(/(\d{2,4})\s*(?:صفحة|ص)/)?.[1];
        return {
          id: `${targetLibraryId}-foula-${dlId}`,
          libraryId: targetLibraryId,
          title,
          author,
          category,
          pages: pagesMatch ? Number(pagesMatch) : void 0,
          language: /[\u0600-\u06FF]/.test(title) ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "\u0639\u0627\u0644\u0645\u064A",
          tagline: decodeEntities(ogDesc).slice(0, 165) || `${title} \u2014 \u0646\u0633\u062E\u0629 PDF \u0623\u0635\u0644\u064A\u0629 \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u0642\u0631\u0627\u0621\u0629 \u0648\u0627\u0644\u062A\u0646\u0632\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631.`,
          coverUrl,
          coverTheme: themes[idx % themes.length],
          pdfUrl: `https://foulabook.com/book/downloading/${dlId}`,
          sourcePageUrl: bookUrl
        };
      } catch {
        return null;
      }
    }
  );
  return details.filter((b) => b !== null);
}
async function resolveArchiveIdentifierPdfUrl(ident) {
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
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(6500)
      }
    );
    if (!metaResp.ok) return null;
    const metaData = await metaResp.json();
    const files = metaData.result ?? [];
    const pdfCandidates = files.filter(
      (f) => f.name && /\.pdf$/i.test(f.name) && Number(f.size || 0) > 6e3
    );
    if (pdfCandidates.length === 0) return null;
    const pdfFile = pdfCandidates.find(
      (f) => f.name && !/^_text\.pdf$/i.test(f.name) && !/_bw\.pdf$/i.test(f.name) && Number(f.size || 0) > 35e3
    ) || pdfCandidates.find((f) => f.name && !/^_text\.pdf$/i.test(f.name)) || pdfCandidates[0];
    if (!pdfFile?.name) return null;
    const encodedFile = pdfFile.name.split("/").map((seg) => encodeURIComponent(seg)).join("/");
    const resolved = `https://archive.org/download/${encodeURIComponent(cleanIdent)}/${encodedFile}`;
    IA_PDF_URL_CACHE.set(cleanIdent, { url: resolved, ts: Date.now() });
    return resolved;
  } catch {
    return null;
  }
}
function isCleanArchiveTitle(title) {
  if (!title || title.length < 3) return false;
  if (/^[A-Z0-9_-]{2,14}$/i.test(title)) return false;
  if (/^(WAQ|NCT|Dars\s+E|Copy\s+of)/i.test(title)) return false;
  return true;
}
async function resolveArchivePdfBook(doc, libraryId, idx) {
  const ident = doc.identifier?.trim();
  if (!ident) return null;
  try {
    const rawTitle = Array.isArray(doc.title) ? doc.title[0] : doc.title;
    const title = cleanArchiveTitle(rawTitle || ident);
    if (!isCleanArchiveTitle(title)) return null;
    const pdfUrl = await resolveArchiveIdentifierPdfUrl(ident);
    if (!pdfUrl) return null;
    const rawCreator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
    const author = decodeEntities(rawCreator || "").slice(0, 70) || "\u0645\u0624\u0644\u0641 \u0645\u0648\u062B\u0642 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629";
    const rawSubj = Array.isArray(doc.subject) ? doc.subject.join(" , ") : doc.subject || "";
    const rawDesc = Array.isArray(doc.description) ? doc.description[0] : doc.description || "";
    const category = normalizeBookCategory(rawSubj, title);
    const themes = [
      "cosmos",
      "phoenix",
      "portal",
      "hope"
    ];
    return {
      id: `ia-${libraryId}-${ident}`,
      libraryId,
      title,
      author,
      category,
      language: /[\u0600-\u06FF]/.test(title) ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "\u0639\u0627\u0644\u0645\u064A",
      tagline: decodeEntities(rawDesc.replace(/<[^>]+>/g, " ")).slice(0, 165) || `\u0643\u062A\u0627\u0628 \u062D\u0642\u064A\u0642\u064A \u0645\u062A\u0627\u062D \u0644\u0644\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0641\u0648\u0631\u064A\u0629 \u0648\u0627\u0644\u062A\u0646\u0632\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0628\u0635\u064A\u063A\u0629 PDF`,
      coverUrl: `https://archive.org/services/img/${encodeURIComponent(ident)}`,
      coverTheme: themes[idx % themes.length],
      pdfUrl,
      sourcePageUrl: `https://archive.org/details/${encodeURIComponent(ident)}`,
      downloadsCount: Number(doc.downloads || 0)
    };
  } catch {
    return null;
  }
}
async function fetchArchiveBulkFast(libraryId, baseFilter, rows = 130, page = 1, useRelevanceSort = false) {
  try {
    const fetchRows = Math.min(200, Math.max(20, Math.round(rows * 1.25)));
    const sortParam = useRelevanceSort ? "" : "&sort[]=downloads+desc";
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      baseFilter
    )}&fl[]=identifier,title,creator,downloads,subject,description${sortParam}&rows=${fetchRows}&page=${page}&output=json`;
    const r = await fetch(searchUrl, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(11e3)
    });
    if (!r.ok) return [];
    const data = await r.json();
    const docs = data.response?.docs ?? [];
    const themes = [
      "cosmos",
      "phoenix",
      "portal",
      "hope"
    ];
    const seenTitles = /* @__PURE__ */ new Set();
    const results = [];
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
      const author = decodeEntities(rawCreator || "").slice(0, 70) || "\u0645\u0624\u0644\u0641 \u0645\u0648\u062B\u0642 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629";
      const rawSubj = Array.isArray(doc.subject) ? doc.subject.join(" , ") : doc.subject || "";
      const rawDesc = Array.isArray(doc.description) ? doc.description[0] : doc.description || "";
      results.push({
        id: `ia-${libraryId}-${ident}`,
        libraryId,
        title,
        author,
        category: normalizeBookCategory(rawSubj, title),
        language: /[\u0600-\u06FF]/.test(title) ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "\u0639\u0627\u0644\u0645\u064A",
        tagline: decodeEntities(rawDesc.replace(/<[^>]+>/g, " ")).slice(0, 165) || "\u0631\u0648\u0627\u064A\u0629 \u0648\u0643\u062A\u0627\u0628 \u062D\u0642\u064A\u0642\u064A \u0628\u0635\u064A\u063A\u0629 PDF \u0645\u062A\u0627\u062D \u0644\u0644\u0642\u0631\u0627\u0621\u0629 \u0648\u0627\u0644\u062A\u0646\u0632\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631.",
        coverUrl: `https://archive.org/services/img/${encodeURIComponent(ident)}`,
        coverTheme: themes[idx % themes.length],
        pdfUrl: `https://archive.org/details/${encodeURIComponent(ident)}`,
        sourcePageUrl: `https://archive.org/details/${encodeURIComponent(ident)}`,
        downloadsCount: Number(doc.downloads || 0)
      });
    });
    return results.slice(0, rows);
  } catch {
    return [];
  }
}
async function fetchArchiveCatalog(libraryId, query, baseFilter, rows = 34, page = 1, useRelevanceSort = false) {
  const cleanQ = query.trim();
  const fullQuery = cleanQ ? `${baseFilter} AND (${cleanQ})` : baseFilter;
  if (rows > 32) {
    return fetchArchiveBulkFast(libraryId, fullQuery, rows, page, useRelevanceSort);
  }
  try {
    const sortParam = useRelevanceSort ? "" : "&sort[]=downloads+desc";
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      fullQuery
    )}&fl[]=identifier,title,creator,downloads,subject,description${sortParam}&rows=${rows}&page=${page}&output=json`;
    const r = await fetch(searchUrl, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(11e3)
    });
    if (!r.ok) return [];
    const data = await r.json();
    const docs = data.response?.docs ?? [];
    const resolved = await runInBatches(
      docs,
      20,
      (doc, idx) => resolveArchivePdfBook(doc, libraryId, idx)
    );
    const seenTitles = /* @__PURE__ */ new Set();
    return resolved.filter((b) => {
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
async function searchOpenLibraryPdfBooks(query, libraryId, page = 1, limit = 12) {
  const clean = query.trim();
  if (!clean) return [];
  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
      clean
    )}&fields=key,title,author_name,ia,subject,edition_count&limit=20&page=${page}`;
    const r = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(7e3)
    });
    if (!r.ok) return [];
    const data = await r.json();
    const withIa = (data.docs ?? []).filter((d) => Array.isArray(d.ia) && d.ia.length > 0 && d.title).slice(0, limit);
    if (withIa.length === 0) return [];
    const resolved = await runInBatches(
      withIa,
      6,
      (d, idx) => resolveArchivePdfBook(
        {
          identifier: d.ia[0],
          title: d.title,
          creator: d.author_name?.[0],
          subject: d.subject?.slice(0, 4),
          downloads: (d.edition_count || 1) * 50
        },
        libraryId,
        idx
      )
    );
    return resolved.filter((b) => b !== null);
  } catch {
    return [];
  }
}
function buildArchiveTokenLucene(rawTerm) {
  const clean = rawTerm.replace(/["'():~*+?\\[\]{}!^]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const tokens = clean.split(" ").filter((t) => t.length >= 2).slice(0, 6);
  if (tokens.length === 0) return "";
  if (tokens.length === 1) {
    return `(title:"${tokens[0]}" OR creator:"${tokens[0]}" OR "${tokens[0]}")`;
  }
  const andExpr = tokens.map((t) => `+${t}`).join(" ");
  const titleAndExpr = tokens.map((t) => `title:${t}`).join(" AND ");
  return `(title:"${clean}" OR creator:"${clean}" OR (${titleAndExpr}) OR (${andExpr}))`;
}
async function analyzeBookSearchQuery(ai, rawQuery) {
  const clean = rawQuery.trim();
  const stripped = stripBookSearchPrefixes(clean) || clean;
  const noAl = stripped.replace(/(?:^|\s)ال([^\s]+)/g, " $1").replace(/\s+/g, " ").trim();
  const fallbackTerms = [...new Set([stripped, clean, noAl].filter((s) => s.length >= 2))];
  const defaultResult = {
    intentType: "book",
    canonicalTitle: stripped,
    authorName: "",
    searchTerms: fallbackTerms,
    thinkingNote: `\u062C\u0627\u0631\u064D \u0627\u0644\u0628\u062D\u062B \u0627\u0644\u0639\u0645\u064A\u0642 \u0648\u0633\u062D\u0628 \u0627\u0644\u0646\u0633\u062E \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0627\u0644\u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0640 \xAB${stripped}\xBB \u0628\u0635\u064A\u063A\u0629 PDF...`
  };
  if (!ai || clean.length < 2) return defaultResult;
  try {
    const resp = await Promise.race([
      ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: `\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u064A\u0628\u062D\u062B \u0641\u064A \u0645\u0643\u062A\u0628\u0629 \u0643\u062A\u0628 \u0639\u0631\u0628\u064A\u0629 \u0648\u0639\u0627\u0644\u0645\u064A\u0629 \u0639\u0646: "${clean}"
\u062D\u0644\u0644 \u0637\u0644\u0628 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0628\u062F\u0642\u0629 \u0644\u0645\u0633\u0627\u0639\u062F\u0629 \u0645\u062D\u0631\u0643 \u0627\u0644\u0628\u062D\u062B \u0639\u0644\u0649 \u0625\u064A\u062C\u0627\u062F \u0627\u0644\u0643\u062A\u0627\u0628 \u0623\u0648 \u0627\u0644\u0631\u0648\u0627\u064A\u0629 \u0623\u0648 \u0627\u0644\u0645\u0624\u0644\u0641 \u0627\u0644\u062D\u0642\u064A\u0642\u064A \u0628\u0635\u064A\u063A\u0629 PDF.
\u0623\u0639\u062F JSON \u0641\u0642\u0637 \u0628\u0647\u0630\u0647 \u0627\u0644\u062D\u0642\u0648\u0644:
{
  "intentType": "book" | "author" | "topic",
  "canonicalTitle": "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0631\u0633\u0645\u064A \u0627\u0644\u062F\u0642\u064A\u0642 \u0644\u0644\u0643\u062A\u0627\u0628 \u0625\u0630\u0627 \u0643\u0627\u0646 \u0645\u0639\u0631\u0648\u0641\u0627\u064B \u0648\u0625\u0644\u0627 \u0641\u0627\u0631\u063A",
  "authorName": "\u0627\u0633\u0645 \u0627\u0644\u0645\u0624\u0644\u0641 \u0627\u0644\u0643\u0627\u0645\u0644 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0623\u0648 \u0644\u063A\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0625\u0630\u0627 \u0643\u0627\u0646 \u0645\u0639\u0631\u0648\u0641\u0627\u064B \u0648\u0625\u0644\u0627 \u0641\u0627\u0631\u063A",
  "searchTerms": ["3 \u0625\u0644\u0649 5 \u0635\u064A\u063A \u0628\u062D\u062B \u062F\u0642\u064A\u0642\u0629: \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0639\u0631\u0628\u064A\u060C \u0639\u0646\u0648\u0627\u0646 \u0628\u062F\u0648\u0646 \u062A\u0634\u0643\u064A\u0644\u060C \u0627\u0633\u0645 \u0627\u0644\u0645\u0624\u0644\u0641\u060C \u0648\u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0644\u0644\u0643\u062A\u0627\u0628 \u0623\u0648 \u0627\u0644\u0645\u0624\u0644\u0641 \u0625\u0646 \u0643\u0627\u0646 \u0639\u0627\u0644\u0645\u064A\u0627\u064B \u0645\u062A\u0631\u062C\u0645\u0627\u064B \u0645\u062B\u0644 Rich Dad Poor Dad \u0623\u0648 Robert Kiyosaki \u0623\u0648 Atomic Habits"],
  "thinkingNote": "\u062C\u0645\u0644\u0629 \u0639\u0631\u0628\u064A\u0629 \u0645\u062E\u062A\u0635\u0631\u0629 \u0648\u0648\u062F\u0648\u062F\u0629 \u062A\u0648\u0636\u062D \u0645\u0627 \u062A\u0645 \u0627\u0644\u062A\u0639\u0631\u0641 \u0639\u0644\u064A\u0647 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0633\u062D\u0628"
}`,
        config: {
          responseMimeType: "application/json",
          temperature: 0.15
        }
      }),
      new Promise(
        (_, reject) => setTimeout(() => reject(new Error("Search intent timeout")), 4500)
      )
    ]);
    const rawJson = resp.text?.trim();
    if (!rawJson) return defaultResult;
    const parsed = JSON.parse(rawJson);
    const terms = [
      stripped,
      ...Array.isArray(parsed.searchTerms) ? parsed.searchTerms : [],
      parsed.canonicalTitle || "",
      parsed.authorName || "",
      noAl
    ].map((s) => String(s || "").trim()).filter((s) => s.length >= 2);
    return {
      intentType: parsed.intentType === "author" || parsed.intentType === "topic" ? parsed.intentType : "book",
      canonicalTitle: String(parsed.canonicalTitle || "").trim(),
      authorName: String(parsed.authorName || "").trim(),
      searchTerms: [...new Set(terms)].slice(0, 5),
      thinkingNote: String(parsed.thinkingNote || "").trim() || defaultResult.thinkingNote
    };
  } catch {
    return defaultResult;
  }
}
function scoreBookRelevance(book, rawQuery, intent) {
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
  const queryTokens = (normRaw || normCanon).split(" ").filter((t) => t.length >= 2);
  if (queryTokens.length > 0) {
    const combined = `${normTitle} ${normAuthor}`;
    let matchedCount = 0;
    for (const tok of queryTokens) {
      if (combined.includes(tok)) matchedCount++;
    }
    if (matchedCount === queryTokens.length) {
      score += 460;
    } else if (matchedCount > 0) {
      score += Math.round(matchedCount / queryTokens.length * 280);
    }
  }
  for (const term of intent.searchTerms) {
    const nt = normalizeArabicForMatch(term);
    if (!nt || nt === normRaw) continue;
    if (normTitle === nt) score += 750;
    else if (normTitle.includes(nt) || normAuthor.includes(nt)) score += 240;
    else {
      const subTokens = nt.split(" ").filter((t) => t.length >= 3);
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
function deduplicateBooks(items) {
  const seenTitles = /* @__PURE__ */ new Set();
  const seenUrls = /* @__PURE__ */ new Set();
  return items.filter((b) => {
    const titleKey = normalizeArabicForMatch(b.title);
    const urlKey = b.pdfUrl.trim().toLowerCase();
    if (!titleKey || seenTitles.has(titleKey) || seenUrls.has(urlKey)) return false;
    seenTitles.add(titleKey);
    seenUrls.add(urlKey);
    return true;
  });
}
async function searchRealBooksSmart(targetLibraryId, rawQuery, ai, page = 1, limit = 32, globalSearch = false) {
  const cleanQ = rawQuery.trim();
  const intent = await analyzeBookSearchQuery(ai, cleanQ);
  const primarySearch = stripBookSearchPrefixes(cleanQ) || cleanQ;
  const foulaQueries = [
    ...new Set(
      [primarySearch, intent.canonicalTitle, intent.authorName, ...intent.searchTerms].filter(
        (q) => q.length >= 2
      )
    )
  ].slice(0, 4);
  const archiveTitleParts = foulaQueries.map(buildArchiveTokenLucene).filter(Boolean);
  const strictArchiveQuery = `mediatype:texts AND (${buildArchiveTokenLucene(primarySearch) || `"${primarySearch}"`})`;
  const broadArchiveQuery = `mediatype:texts AND (${archiveTitleParts.join(" OR ")})`;
  const latinOrPrimary = foulaQueries.find((t) => /[a-zA-Z]{3,}/.test(t)) || intent.canonicalTitle || primarySearch;
  const [foulaUrlBatches, archiveTargeted, archiveBroad, openLibBooks] = await Promise.all([
    Promise.all(
      foulaQueries.map(
        (fq) => scrapeFoulaBookListUrls(
          `https://foulabook.com/ar/search?q=${encodeURIComponent(fq)}${page > 1 ? `&page=${page}` : ""}`
        )
      )
    ),
    fetchArchiveCatalog(
      globalSearch ? "noorbook" : targetLibraryId,
      "",
      strictArchiveQuery,
      16,
      page,
      true
    ),
    broadArchiveQuery !== strictArchiveQuery ? fetchArchiveCatalog(
      globalSearch ? "archive_books" : targetLibraryId,
      "",
      broadArchiveQuery,
      16,
      page,
      false
    ) : Promise.resolve([]),
    searchOpenLibraryPdfBooks(
      latinOrPrimary,
      globalSearch ? "archive_books" : targetLibraryId,
      page,
      6
    )
  ]);
  const allFoulaUrls = [...new Set(foulaUrlBatches.flat())];
  const foulaBooks = await fetchFoulaBookDetails(
    allFoulaUrls,
    globalSearch ? "foulabook" : targetLibraryId,
    18
  );
  let merged = deduplicateBooks([
    ...foulaBooks,
    ...archiveTargeted,
    ...archiveBroad,
    ...openLibBooks
  ]);
  if (merged.length === 0) {
    const keyTokens = primarySearch.split(/\s+/).filter((t) => t.length >= 3 && !/^(في|من|على|عن|الى|إلى|مع|أو|و)$/.test(t)).slice(0, 3);
    if (keyTokens.length > 0) {
      const tokenLucene = keyTokens.map((t) => `(title:"${t}" OR creator:"${t}" OR "${t}")`).join(" AND ");
      const [tokFoulaUrls, tokArchive] = await Promise.all([
        scrapeFoulaBookListUrls(
          `https://foulabook.com/ar/search?q=${encodeURIComponent(keyTokens.slice(0, 2).join(" "))}`
        ),
        fetchArchiveCatalog(
          globalSearch ? "kotobati" : targetLibraryId,
          "",
          `mediatype:texts AND (${tokenLucene})`,
          24,
          1,
          true
        )
      ]);
      const tokFoulaBooks = await fetchFoulaBookDetails(
        tokFoulaUrls,
        globalSearch ? "foulabook" : targetLibraryId,
        20
      );
      merged = deduplicateBooks([...tokFoulaBooks, ...tokArchive]);
    }
  }
  const ranked = merged.map((book) => ({
    book,
    score: scoreBookRelevance(book, cleanQ, intent)
  })).filter((entry) => entry.score >= 80 || merged.length <= 8).sort((a, b) => b.score - a.score).map((entry) => entry.book).slice(0, limit);
  const finalBooks = ranked.length > 0 ? ranked : merged.slice(0, limit);
  const resolvedNote = finalBooks.length > 0 ? `${intent.thinkingNote} (${finalBooks.length} \u0643\u062A\u0627\u0628 PDF \u062D\u0642\u064A\u0642\u064A \u0645\u0637\u0627\u0628\u0642 \u0644\u0628\u062D\u062B\u0643)` : `\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0645\u0644\u0641 PDF \u0645\u0628\u0627\u0634\u0631 \u0628\u0639\u0646\u0648\u0627\u0646 \xAB${primarySearch}\xBB \u062D\u0627\u0644\u064A\u0627\u064B. \u062C\u0631\u0651\u0628 \u0643\u062A\u0627\u0628\u0629 \u0643\u0644\u0645\u0629 \u0623\u0648\u0636\u062D \u0645\u0646 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0643\u062A\u0627\u0628 \u0623\u0648 \u0627\u0633\u0645 \u0627\u0644\u0645\u0624\u0644\u0641.`;
  return {
    books: finalBooks,
    thinkingNote: resolvedNote
  };
}
async function fetchFoulaBookCatalog(categorySlug, page = 1, limit = 28) {
  const isBulk = limit >= 60;
  if (categorySlug) {
    const p12 = (page - 1) * 2 + 1;
    const p22 = p12 + 1;
    const [u12, u22, bulkArch] = await Promise.all([
      scrapeFoulaBookListUrls(
        `https://foulabook.com/ar/books/${encodeURIComponent(categorySlug)}?page=${p12}`
      ),
      scrapeFoulaBookListUrls(
        `https://foulabook.com/ar/books/${encodeURIComponent(categorySlug)}?page=${p22}`
      ),
      isBulk ? fetchArchiveBulkFast(
        "foulabook",
        `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (${categorySlug === "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631" || categorySlug === "\u0643\u062A\u0628-\u0627\u0644\u062E\u064A\u0627\u0644-\u0627\u0644\u0639\u0644\u0645" ? '\u062E\u064A\u0627\u0644 OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u0623\u0633\u0627\u0637\u064A\u0631 OR "\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627" OR "\u0628\u0633\u0627\u062A\u064A\u0646 \u0639\u0631\u0628\u0633\u062A\u0627\u0646" OR "\u062E\u0648\u0641"' : "\u0631\u0648\u0627\u064A\u0629 OR \u0623\u062F\u0628 OR \u0643\u062A\u0627\u0628 OR \u0642\u0635\u0629 OR \u0641\u0643\u0631"})`,
        limit,
        page
      ) : Promise.resolve([])
    ]);
    const foula2 = await fetchFoulaBookDetails(
      [...u12, ...u22],
      "foulabook",
      isBulk ? 36 : limit
    );
    return deduplicateBooks([...foula2, ...bulkArch]).slice(0, limit);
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
    page === 1 ? fetchArchiveBulkFast("foulabook", FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true) : Promise.resolve([]),
    isBulk ? fetchArchiveBulkFast(
      "foulabook",
      `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u0642\u0635\u0629) OR subject:(\u0631\u0648\u0627\u064A\u0627\u062A OR \u0642\u0635\u0635 OR \u062E\u064A\u0627\u0644))`,
      limit,
      page
    ) : Promise.resolve([])
  ]);
  const foula = await fetchFoulaBookDetails(
    [...u1, ...u2, ...u3],
    "foulabook",
    isBulk ? 40 : limit
  );
  return deduplicateBooks([...bulkFantasy, ...foula, ...bulkArchive]).slice(0, limit);
}
async function fetchKotobatiCatalog(category, page = 1, limit = 32) {
  const isBulk = limit >= 60;
  const cleanCat = (category || "").trim();
  const kotobatiCategoryMap = {
    "\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627-\u0648\u0623\u0633\u0627\u0637\u064A\u0631": {
      foulaSlugs: ["\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631", "\u0643\u062A\u0628-\u0627\u0644\u062E\u064A\u0627\u0644-\u0627\u0644\u0639\u0644\u0645"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627" OR "\u0623\u0645\u0627\u0631\u064A\u062A\u0627" OR "\u0628\u0633\u0627\u062A\u064A\u0646 \u0639\u0631\u0628\u0633\u062A\u0627\u0646" OR "\u062E\u0648\u0641" OR "\u0632\u0648\u062C\u062A\u064A \u0645\u0646 \u0627\u0644\u062C\u0646" OR "\u0642\u0648\u0627\u0639\u062F \u062C\u0627\u0631\u062A\u064A\u0646" OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u0623\u0633\u0627\u0637\u064A\u0631)`
    },
    "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A": {
      foulaSlugs: ["\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0631\u0648\u0627\u064A\u0629 OR "\u0627\u0644\u0623\u062F\u0628 \u0627\u0644\u0639\u0631\u0628\u064A" OR \u0646\u062C\u064A\u0628 OR "\u0623\u062D\u0645\u062F \u062E\u0627\u0644\u062F \u062A\u0648\u0641\u064A\u0642")`
    },
    "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0627\u0644\u0645\u064A": {
      foulaSlugs: ["\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0627\u0644\u0645\u064A"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0645\u062A\u0631\u062C\u0645\u0629 OR \u062F\u0648\u0633\u062A\u0648\u064A\u0641\u0633\u0643\u064A OR \u0623\u062C\u0627\u062B\u0627 OR \u0643\u0627\u0641\u0643\u0627 OR \u0623\u0648\u0631\u0648\u064A\u0644)`
    },
    "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631": {
      foulaSlugs: ["\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631", "\u0643\u062A\u0628-\u0627\u0644\u062E\u064A\u0627\u0644-\u0627\u0644\u0639\u0644\u0645"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u062E\u064A\u0627\u0644 OR \u0623\u0633\u0627\u0637\u064A\u0631 OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u063A\u0645\u0648\u0636 OR "\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627")`
    },
    "\u0643\u062A\u0628-\u0627\u0644\u062E\u064A\u0627\u0644-\u0627\u0644\u0639\u0644\u0645": {
      foulaSlugs: ["\u0643\u062A\u0628-\u0627\u0644\u062E\u064A\u0627\u0644-\u0627\u0644\u0639\u0644\u0645", "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u062E\u064A\u0627\u0644 \u0639\u0644\u0645\u064A" OR \u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644 OR \u0627\u0644\u0641\u0636\u0627\u0621 OR \u062E\u064A\u0627\u0644)`
    },
    "\u0643\u062A\u0628-\u0627\u0644\u062A\u0646\u0645\u064A\u0629-\u0627\u0644\u0628\u0634\u0631\u064A\u0629": {
      foulaSlugs: ["\u0643\u062A\u0628-\u0627\u0644\u062A\u0646\u0645\u064A\u0629-\u0627\u0644\u0628\u0634\u0631\u064A\u0629", "\u0639\u0644\u0645-\u0627\u0644\u0646\u0641\u0633"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u062A\u0637\u0648\u064A\u0631 \u0627\u0644\u0630\u0627\u062A" OR "\u062A\u0646\u0645\u064A\u0629 \u0628\u0634\u0631\u064A\u0629" OR \u0627\u0644\u0639\u0627\u062F\u0627\u062A)`
    },
    "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627": {
      foulaSlugs: ["\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627", "\u0628\u064A\u0648\u063A\u0631\u0627\u0641\u064A\u0627-\u0648\u0645\u0630\u0643\u0631\u0627\u062A"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u062A\u0627\u0631\u064A\u062E OR \u062D\u0636\u0627\u0631\u0629 OR \u0633\u064A\u0631\u0629)`
    },
    "\u0643\u062A\u0628-\u0623\u0637\u0641\u0627\u0644": {
      foulaSlugs: ["\u0643\u062A\u0628-\u0623\u0637\u0641\u0627\u0644", "\u0643\u062A\u0628-\u0637\u0631\u0627\u0626\u0641-\u0648\u0646\u0648\u0627\u062F\u0631"],
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0623\u0637\u0641\u0627\u0644 OR \u062D\u0643\u0627\u064A\u0627\u062A OR \u0646\u0627\u0634\u0626\u0629)`
    }
  };
  const mapped = cleanCat ? kotobatiCategoryMap[cleanCat] : void 0;
  const kotobatiSlugs = [
    "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A",
    "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0627\u0644\u0645\u064A",
    "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631",
    "\u0643\u062A\u0628-\u0627\u0644\u062E\u064A\u0627\u0644-\u0627\u0644\u0639\u0644\u0645",
    "\u0643\u062A\u0628-\u0627\u0644\u062A\u0646\u0645\u064A\u0629-\u0627\u0644\u0628\u0634\u0631\u064A\u0629",
    "\u0643\u062A\u0628-\u0623\u0637\u0641\u0627\u0644"
  ];
  const s1 = mapped?.foulaSlugs[0] || cleanCat || kotobatiSlugs[(page - 1) % kotobatiSlugs.length];
  const s2 = mapped?.foulaSlugs[1] || kotobatiSlugs[page % kotobatiSlugs.length];
  const archiveQuery = mapped?.archiveExpr || `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u0642\u0635\u0629) OR subject:(\u0631\u0648\u0627\u064A\u0627\u062A OR \u0642\u0635\u0635 OR \u0623\u062F\u0628))`;
  const [urls1, urls2, archiveFiction, fantasySeed] = await Promise.all([
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s1)}?page=${page}`
    ),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s2)}?page=${page}`
    ),
    fetchArchiveCatalog("kotobati", "", archiveQuery, isBulk ? limit : 26, page),
    page === 1 && (!cleanCat || cleanCat === "\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627-\u0648\u0623\u0633\u0627\u0637\u064A\u0631" || cleanCat === "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631") ? fetchArchiveBulkFast("kotobati", FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true) : Promise.resolve([])
  ]);
  const foulaMixedUrls = isBulk ? [...urls1, ...urls2] : [...urls1.slice(0, 12), ...urls2.slice(0, 10)];
  const foulaCombined = await fetchFoulaBookDetails(
    foulaMixedUrls,
    "kotobati",
    isBulk ? 30 : 22
  );
  return deduplicateBooks([...fantasySeed, ...foulaCombined, ...archiveFiction]).slice(0, limit);
}
async function fetchNoorBookCatalog(category, page = 1, limit = 32) {
  const isBulk = limit >= 60;
  const cleanCat = (category || "").trim();
  const noorCategoryMap = {
    "\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627-\u0648\u0623\u0633\u0627\u0637\u064A\u0631": {
      foulaSlug: "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627" OR "\u0623\u0645\u0627\u0631\u064A\u062A\u0627" OR "\u0628\u0633\u0627\u062A\u064A\u0646 \u0639\u0631\u0628\u0633\u062A\u0627\u0646" OR "\u062E\u0648\u0641" OR "\u0632\u0648\u062C\u062A\u064A \u0645\u0646 \u0627\u0644\u062C\u0646" OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u0623\u0633\u0627\u0637\u064A\u0631)`
    },
    "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A": {
      foulaSlug: "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0645\u0643\u062A\u0628\u0629 \u0646\u0648\u0631" OR "Noor-Book" OR \u0631\u0648\u0627\u064A\u0629 OR \u0623\u062F\u0628)`
    },
    "\u0643\u062A\u0628-\u0627\u0644\u062A\u0646\u0645\u064A\u0629-\u0627\u0644\u0628\u0634\u0631\u064A\u0629": {
      foulaSlug: "\u0643\u062A\u0628-\u0627\u0644\u062A\u0646\u0645\u064A\u0629-\u0627\u0644\u0628\u0634\u0631\u064A\u0629",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u062A\u0646\u0645\u064A\u0629 OR \u062A\u0637\u0648\u064A\u0631 OR \u0646\u062C\u0627\u062D OR \u0639\u0627\u062F\u0627\u062A)`
    },
    "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627": {
      foulaSlug: "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u062A\u0627\u0631\u064A\u062E OR \u062D\u0636\u0627\u0631\u0629 OR \u0627\u0644\u0623\u0646\u062F\u0644\u0633 OR \u062C\u063A\u0631\u0627\u0641\u064A\u0627)`
    },
    "\u0625\u0642\u062A\u0635\u0627\u062F-\u0648\u0623\u0639\u0645\u0627\u0644": {
      foulaSlug: "\u0625\u0642\u062A\u0635\u0627\u062F-\u0648\u0623\u0639\u0645\u0627\u0644",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0627\u0642\u062A\u0635\u0627\u062F OR \u0623\u0639\u0645\u0627\u0644 OR \u0625\u062F\u0627\u0631\u0629 OR \u0627\u0633\u062A\u062B\u0645\u0627\u0631)`
    },
    "\u0643\u062A\u0628-\u0627\u0644\u0641\u0644\u0633\u0641\u0629": {
      foulaSlug: "\u0643\u062A\u0628-\u0627\u0644\u0641\u0644\u0633\u0641\u0629",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0641\u0644\u0633\u0641\u0629 OR \u0645\u0646\u0637\u0642 OR \u0641\u0643\u0631)`
    },
    "\u0639\u0644\u0645-\u0627\u0644\u0646\u0641\u0633": {
      foulaSlug: "\u0639\u0644\u0645-\u0627\u0644\u0646\u0641\u0633",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0639\u0644\u0645 \u0627\u0644\u0646\u0641\u0633" OR \u0633\u0644\u0648\u0643 OR \u0646\u0641\u0633)`
    },
    "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629": {
      foulaSlug: "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0641\u064A\u0632\u064A\u0627\u0621 OR \u0643\u064A\u0645\u064A\u0627\u0621 OR \u0641\u0644\u0643 OR \u0639\u0644\u0648\u0645)`
    },
    "\u0639\u0644\u0648\u0645-\u0625\u0633\u0644\u0627\u0645\u064A\u0629": {
      foulaSlug: "\u0639\u0644\u0648\u0645-\u0625\u0633\u0644\u0627\u0645\u064A\u0629",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0641\u0642\u0647 OR \u062A\u0641\u0633\u064A\u0631 OR \u0633\u064A\u0631\u0629 OR \u0625\u0633\u0644\u0627\u0645)`
    },
    "\u0635\u062D\u0629-\u0648\u0637\u0628": {
      foulaSlug: "\u0635\u062D\u0629-\u0648\u0637\u0628",
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0637\u0628 OR \u0635\u062D\u0629 OR \u062A\u063A\u0630\u064A\u0629)`
    }
  };
  const mapped = cleanCat ? noorCategoryMap[cleanCat] : void 0;
  const noorSlugs = [
    "\u0643\u062A\u0628-\u0627\u0644\u062A\u0646\u0645\u064A\u0629-\u0627\u0644\u0628\u0634\u0631\u064A\u0629",
    "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A",
    "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631",
    "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627",
    "\u0625\u0642\u062A\u0635\u0627\u062F-\u0648\u0623\u0639\u0645\u0627\u0644",
    "\u0643\u062A\u0628-\u0627\u0644\u0641\u0644\u0633\u0641\u0629",
    "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629",
    "\u0639\u0644\u0645-\u0627\u0644\u0646\u0641\u0633",
    "\u0628\u064A\u0648\u063A\u0631\u0627\u0641\u064A\u0627-\u0648\u0645\u0630\u0643\u0631\u0627\u062A",
    "\u0639\u0644\u0648\u0645-\u0625\u0633\u0644\u0627\u0645\u064A\u0629",
    "\u0635\u062D\u0629-\u0648\u0637\u0628"
  ];
  const offset = (page - 1) * 2;
  const foulaPage = Math.max(1, Math.ceil(page / 2));
  const s1 = mapped?.foulaSlug || cleanCat || noorSlugs[offset % noorSlugs.length];
  const s2 = noorSlugs[(offset + 1) % noorSlugs.length];
  const archiveQuery = mapped?.archiveExpr || `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u062A\u0646\u0645\u064A\u0629 OR \u0641\u0644\u0633\u0641\u0629) OR subject:(\u0631\u0648\u0627\u064A\u0627\u062A OR \u0623\u062F\u0628)) AND NOT "\u0634\u0645\u0633 \u0627\u0644\u0645\u0639\u0627\u0631\u0641"`;
  const [noorMirrors, noorFoula1, noorFoula2, fantasySeed] = await Promise.all([
    fetchArchiveCatalog("noorbook", "", archiveQuery, isBulk ? limit : 26, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s1)}?page=${cleanCat ? page : foulaPage}`
    ),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(s2)}?page=${foulaPage}`
    ),
    page === 1 && (!cleanCat || cleanCat === "\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627-\u0648\u0623\u0633\u0627\u0637\u064A\u0631") ? fetchArchiveBulkFast("noorbook", FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true) : Promise.resolve([])
  ]);
  const foulaBooks = await fetchFoulaBookDetails(
    isBulk ? [...noorFoula1, ...noorFoula2] : [...noorFoula1.slice(0, 12), ...noorFoula2.slice(0, 10)],
    "noorbook",
    isBulk ? 30 : 22
  );
  return deduplicateBooks([...fantasySeed, ...foulaBooks, ...noorMirrors]).slice(0, limit);
}
async function fetchHindawiCatalog(category, page = 1, limit = 32) {
  const isBulk = limit >= 60;
  const cleanCat = (category || "").trim();
  const catMap = {
    "\u0637\u0647-\u062D\u0633\u064A\u0646-\u0648\u0645\u062D\u0641\u0648\u0638": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0637\u0647 \u062D\u0633\u064A\u0646" OR "\u0646\u062C\u064A\u0628 \u0645\u062D\u0641\u0648\u0638" OR "\u062A\u0648\u0641\u064A\u0642 \u0627\u0644\u062D\u0643\u064A\u0645")`,
      foulaSlug: "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A"
    },
    "\u0627\u0644\u0639\u0642\u0627\u062F-\u0648\u0627\u0644\u0631\u0627\u0641\u0639\u064A": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0627\u0644\u0639\u0642\u0627\u062F OR \u0627\u0644\u0631\u0627\u0641\u0639\u064A OR \u0627\u0644\u0645\u0646\u0641\u0644\u0648\u0637\u064A)`,
      foulaSlug: "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A"
    },
    "\u0627\u0644\u062A\u0631\u0627\u062B-\u0648\u0627\u0644\u0623\u062F\u0628": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0627\u0644\u062C\u0627\u062D\u0638 OR "\u0627\u0628\u0646 \u062E\u0644\u062F\u0648\u0646" OR \u0627\u0644\u0623\u0635\u0641\u0647\u0627\u0646\u064A OR "\u0623\u0644\u0641 \u0644\u064A\u0644\u0629")`,
      foulaSlug: "\u0644\u063A\u0629"
    },
    "\u0627\u0644\u0634\u0639\u0631-\u0648\u0627\u0644\u062F\u0648\u0627\u0648\u064A\u0646": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u062F\u064A\u0648\u0627\u0646 OR \u0627\u0644\u0645\u062A\u0646\u0628\u064A OR \u0634\u0648\u0642\u064A OR \u062C\u0628\u0631\u0627\u0646)`,
      foulaSlug: "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A"
    },
    "\u0627\u0644\u0641\u0644\u0633\u0641\u0629-\u0648\u0627\u0644\u062A\u0627\u0631\u064A\u062E": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0645\u0624\u0633\u0633\u0629 \u0647\u0646\u062F\u0627\u0648\u064A" OR \u0647\u0646\u062F\u0627\u0648\u064A OR \u0627\u0644\u0639\u0642\u0627\u062F OR \u062A\u0627\u0631\u064A\u062E OR \u0641\u0644\u0633\u0641\u0629 OR \u0641\u0643\u0631)`,
      foulaSlug: "\u0643\u062A\u0628-\u0627\u0644\u0641\u0644\u0633\u0641\u0629"
    }
  };
  const mapped = cleanCat ? catMap[cleanCat] : void 0;
  const archiveExpr = mapped?.archiveExpr || `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0645\u0624\u0633\u0633\u0629 \u0647\u0646\u062F\u0627\u0648\u064A" OR \u0647\u0646\u062F\u0627\u0648\u064A OR "\u0637\u0647 \u062D\u0633\u064A\u0646" OR \u0627\u0644\u0639\u0642\u0627\u062F OR "\u0646\u062C\u064A\u0628 \u0645\u062D\u0641\u0648\u0638" OR "\u062A\u0648\u0641\u064A\u0642 \u0627\u0644\u062D\u0643\u064A\u0645" OR \u0627\u0644\u0645\u0646\u0641\u0644\u0648\u0637\u064A OR \u0627\u0644\u0631\u0627\u0641\u0639\u064A OR \u062C\u0628\u0631\u0627\u0646 OR \u0627\u0644\u0623\u062F\u0628 OR \u0642\u0635\u0629)`;
  const foulaSlug = mapped?.foulaSlug || "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A";
  const [archClassic, foulaClassic] = await Promise.all([
    fetchArchiveCatalog("hindawi_archive", "", archiveExpr, limit, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(foulaSlug)}?page=${page}`
    ).then(
      (urls) => fetchFoulaBookDetails(urls.slice(0, isBulk ? 24 : 14), "hindawi_archive", isBulk ? 24 : 14)
    )
  ]);
  return deduplicateBooks([...archClassic, ...foulaClassic]).slice(0, limit);
}
async function fetchArchiveNovelsCatalog(category, page = 1, limit = 32) {
  const isBulk = limit >= 60;
  const cleanCat = (category || "").trim();
  const catMap = {
    "\u0631\u0648\u0627\u064A\u0627\u062A-\u0639\u0631\u0628\u064A\u0629": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A) AND (\u0639\u0631\u0628\u064A\u0629 OR \u0645\u062D\u0641\u0648\u0638 OR \u0631\u0636\u0648\u0649 OR \u063A\u0633\u0627\u0646 OR \u0623\u062D\u0644\u0627\u0645 OR "\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627" OR "\u0628\u0633\u0627\u062A\u064A\u0646 \u0639\u0631\u0628\u0633\u062A\u0627\u0646")`,
      foulaSlug: "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A"
    },
    "\u0631\u0648\u0627\u064A\u0627\u062A-\u0639\u0627\u0644\u0645\u064A\u0629": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A) AND (\u0645\u062A\u0631\u062C\u0645\u0629 OR \u062F\u0648\u0633\u062A\u0648\u064A\u0641\u0633\u0643\u064A OR \u0623\u062C\u0627\u062B\u0627 OR \u062A\u0648\u0644\u0633\u062A\u0648\u064A OR \u0623\u0648\u0631\u0648\u064A\u0644)`,
      foulaSlug: "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0627\u0644\u0645\u064A"
    },
    "\u062E\u064A\u0627\u0644-\u0639\u0644\u0645\u064A-\u0648\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0623\u0631\u0636 \u0632\u064A\u0643\u0648\u0644\u0627" OR "\u0623\u0645\u0627\u0631\u064A\u062A\u0627" OR "\u0628\u0633\u0627\u062A\u064A\u0646 \u0639\u0631\u0628\u0633\u062A\u0627\u0646" OR "\u062E\u0648\u0641" OR "\u0632\u0648\u062C\u062A\u064A \u0645\u0646 \u0627\u0644\u062C\u0646" OR \u062E\u064A\u0627\u0644 OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u063A\u0631\u0627\u0626\u0628 OR \u0623\u0633\u0627\u0637\u064A\u0631)`,
      foulaSlug: "\u063A\u0631\u0627\u0626\u0628-\u0648\u0623\u0633\u0627\u0637\u064A\u0631"
    },
    "\u0631\u0648\u0627\u064A\u0627\u062A-\u062A\u0627\u0631\u064A\u062E\u064A\u0629": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0631\u0648\u0627\u064A\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629" OR \u0627\u0644\u0623\u0646\u062F\u0644\u0633 OR "\u062C\u0631\u062C\u064A \u0632\u064A\u062F\u0627\u0646" OR \u0627\u0644\u062A\u0627\u0631\u064A\u062E)`,
      foulaSlug: "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627"
    },
    "\u0642\u0635\u0635-\u0642\u0635\u064A\u0631\u0629": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u0645\u062C\u0645\u0648\u0639\u0629 \u0642\u0635\u0635\u064A\u0629" OR "\u0642\u0635\u0635 \u0642\u0635\u064A\u0631\u0629" OR \u062D\u0643\u0627\u064A\u0627\u062A)`,
      foulaSlug: "\u0643\u062A\u0628-\u0637\u0631\u0627\u0626\u0641-\u0648\u0646\u0648\u0627\u062F\u0631"
    }
  };
  const mapped = cleanCat ? catMap[cleanCat] : void 0;
  const archiveExpr = mapped?.archiveExpr || `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u062D\u0643\u0627\u064A\u0629) OR subject:(\u0631\u0648\u0627\u064A\u0627\u062A OR \u0642\u0635\u0635))`;
  const foulaSlug = mapped?.foulaSlug || (page % 2 === 1 ? "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0631\u0628\u064A" : "\u0627\u0644\u0623\u062F\u0628-\u0627\u0644\u0639\u0627\u0644\u0645\u064A");
  const [archNovels, foulaNovels, fantasySeed] = await Promise.all([
    fetchArchiveCatalog("archive_novels", "", archiveExpr, limit, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(foulaSlug)}?page=${page}`
    ).then(
      (urls) => fetchFoulaBookDetails(urls.slice(0, isBulk ? 24 : 14), "archive_novels", isBulk ? 24 : 14)
    ),
    page === 1 && (!cleanCat || cleanCat === "\u062E\u064A\u0627\u0644-\u0639\u0644\u0645\u064A-\u0648\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627" || cleanCat === "\u0631\u0648\u0627\u064A\u0627\u062A-\u0639\u0631\u0628\u064A\u0629") ? fetchArchiveBulkFast("archive_novels", FANTASY_POPULAR_ARCHIVE_EXPR, 36, 1, true) : Promise.resolve([])
  ]);
  return deduplicateBooks([...fantasySeed, ...foulaNovels, ...archNovels]).slice(0, limit);
}
async function fetchArchiveBooksCatalog(category, page = 1, limit = 32) {
  const isBulk = limit >= 60;
  const cleanCat = (category || "").trim();
  const catMap = {
    "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0641\u064A\u0632\u064A\u0627\u0621": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0641\u064A\u0632\u064A\u0627\u0621 OR \u0643\u064A\u0645\u064A\u0627\u0621 OR \u0641\u0644\u0643 OR \u0623\u062D\u064A\u0627\u0621 OR \u0639\u0644\u0648\u0645)`,
      foulaSlug: "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629"
    },
    "\u0627\u0644\u0628\u0631\u0645\u062C\u0629-\u0648\u0627\u0644\u062D\u0627\u0633\u0648\u0628": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0628\u0631\u0645\u062C\u0629 OR \u0628\u0627\u064A\u062B\u0648\u0646 OR \u062D\u0627\u0633\u0648\u0628 OR \u062E\u0648\u0627\u0631\u0632\u0645\u064A\u0627\u062A OR \u0634\u0628\u0643\u0627\u062A)`,
      foulaSlug: "\u0643\u062A\u0628-\u0639\u0644\u0648\u0645-\u0627\u0644\u0647\u0646\u062F\u0633\u0629"
    },
    "\u0627\u0644\u0641\u0644\u0633\u0641\u0629-\u0648\u0639\u0644\u0645-\u0627\u0644\u0646\u0641\u0633": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0641\u0644\u0633\u0641\u0629 OR \u0645\u0646\u0637\u0642 OR "\u0639\u0644\u0645 \u0627\u0644\u0646\u0641\u0633" OR \u0627\u062C\u062A\u0645\u0627\u0639)`,
      foulaSlug: "\u0643\u062A\u0628-\u0627\u0644\u0641\u0644\u0633\u0641\u0629"
    },
    "\u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F-\u0648\u0627\u0644\u0623\u0639\u0645\u0627\u0644": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0627\u0642\u062A\u0635\u0627\u062F OR \u0625\u062F\u0627\u0631\u0629 OR \u0623\u0639\u0645\u0627\u0644 OR \u0645\u062D\u0627\u0633\u0628\u0629 OR \u062A\u0633\u0648\u064A\u0642)`,
      foulaSlug: "\u0625\u0642\u062A\u0635\u0627\u062F-\u0648\u0623\u0639\u0645\u0627\u0644"
    },
    "\u0627\u0644\u062A\u0627\u0631\u064A\u062E-\u0648\u0627\u0644\u0633\u064A\u0627\u0633\u0629": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u062A\u0627\u0631\u064A\u062E OR \u0633\u064A\u0627\u0633\u0629 OR \u062D\u0636\u0627\u0631\u0629 OR \u0642\u0627\u0646\u0648\u0646)`,
      foulaSlug: "\u062A\u0627\u0631\u064A\u062E-\u0648\u062C\u063A\u0631\u0627\u0641\u064A\u0627"
    },
    "\u062A\u0639\u0644\u0645-\u0627\u0644\u0644\u063A\u0627\u062A": {
      archiveExpr: `${ARCHIVE_CLEAN_ARABIC_FILTER} AND ("\u062A\u0639\u0644\u0645 \u0627\u0644\u0644\u063A\u0629" OR \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 OR \u0646\u062D\u0648 OR \u0642\u0627\u0645\u0648\u0633)`,
      foulaSlug: "\u0643\u062A\u0628-\u062A\u0639\u0644\u064A\u0645-\u0644\u063A\u0627\u062A"
    }
  };
  const mapped = cleanCat ? catMap[cleanCat] : void 0;
  const archiveExpr = mapped?.archiveExpr || `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (\u0643\u062A\u0627\u0628 OR \u0641\u0644\u0633\u0641\u0629 OR \u062A\u0627\u0631\u064A\u062E OR \u0639\u0644\u0648\u0645 OR \u0641\u064A\u0632\u064A\u0627\u0621 OR \u0628\u0631\u0645\u062C\u0629 OR \u062A\u0646\u0645\u064A\u0629 OR \u062B\u0642\u0627\u0641\u0629)`;
  const foulaSlug = mapped?.foulaSlug || "\u0627\u0644\u0639\u0644\u0648\u0645-\u0648\u0627\u0644\u0637\u0628\u064A\u0639\u0629";
  const [archBooks, foulaBooks] = await Promise.all([
    fetchArchiveCatalog("archive_books", "", archiveExpr, limit, page),
    scrapeFoulaBookListUrls(
      `https://foulabook.com/ar/books/${encodeURIComponent(foulaSlug)}?page=${page}`
    ).then(
      (urls) => fetchFoulaBookDetails(urls.slice(0, isBulk ? 24 : 12), "archive_books", isBulk ? 24 : 12)
    )
  ]);
  return deduplicateBooks([...archBooks, ...foulaBooks]).slice(0, limit);
}
async function fetchRealLibraryCatalog(libraryId, query, category, page = 1, limit = 30, options) {
  const safePage = Math.max(1, Math.min(80, Number(page) || 1));
  const safeLimit = Math.max(12, Math.min(150, Number(limit) || 30));
  const cleanQ = query.trim();
  const cacheKey = `${libraryId}::${options?.globalSearch ? "global" : "lib"}::${cleanQ.toLowerCase()}::${(category || "").trim()}::p${safePage}::l${safeLimit}`;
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
        thinkingNote: smartRes.thinkingNote
      });
    }
    return smartRes;
  }
  let books = [];
  if (libraryId === "kotobati") {
    books = await fetchKotobatiCatalog(category, safePage, safeLimit);
  } else if (libraryId === "noorbook") {
    books = await fetchNoorBookCatalog(category, safePage, safeLimit);
  } else if (libraryId === "foulabook") {
    books = await fetchFoulaBookCatalog(category, safePage, safeLimit);
  } else if (libraryId === "hindawi_archive") {
    books = await fetchHindawiCatalog(category, safePage, safeLimit);
  } else if (libraryId === "archive_novels") {
    books = await fetchArchiveNovelsCatalog(category, safePage, safeLimit);
  } else {
    books = await fetchArchiveBooksCatalog(category, safePage, safeLimit);
  }
  let finalBooks = deduplicateBooks(books);
  if (safeLimit >= 60 && finalBooks.length < Math.min(safeLimit, 110)) {
    const topUpExpr = libraryId === "archive_books" ? `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(\u0643\u062A\u0627\u0628 OR \u0641\u0644\u0633\u0641\u0629 OR \u062A\u0627\u0631\u064A\u062E OR \u0639\u0644\u0648\u0645 OR \u062A\u0646\u0645\u064A\u0629) OR subject:(\u0639\u0644\u0648\u0645 OR \u0641\u0644\u0633\u0641\u0629))` : `${ARCHIVE_CLEAN_ARABIC_FILTER} AND (title:(\u0631\u0648\u0627\u064A\u0629 OR \u0631\u0648\u0627\u064A\u0627\u062A OR \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 OR \u062E\u064A\u0627\u0644 OR \u0642\u0635\u0629) OR subject:(\u0631\u0648\u0627\u064A\u0627\u062A OR \u0642\u0635\u0635))`;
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
    thinkingNote: safeLimit >= 60 && finalBooks.length > 0 ? `\u062A\u0645 \u0627\u0644\u0628\u062D\u062B \u0627\u0644\u0633\u0631\u064A\u0639 \u0648\u0633\u062D\u0628 ${finalBooks.length} \u0631\u0648\u0627\u064A\u0629 \u0648\u0643\u062A\u0627\u0628 \u062D\u0642\u064A\u0642\u064A \u0628\u0635\u064A\u063A\u0629 PDF \u0628\u0646\u062C\u0627\u062D.` : void 0
  };
}

// serverAi.ts
import zlib from "node:zlib";
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel
} from "@google/genai";
import { WebSocket, WebSocketServer } from "ws";

// src/lib/firebase-admin.ts
import fs from "node:fs";
import path from "node:path";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
function loadFirebaseProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  try {
    const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      return parsed.projectId;
    }
  } catch {
  }
  return void 0;
}
function getOrInitAdminApp() {
  const existing = getApps();
  if (existing.length > 0) {
    return existing[0];
  }
  const projectId = loadFirebaseProjectId();
  return initializeApp(projectId ? { projectId } : {});
}
var adminApp = getOrInitAdminApp();
var adminAuth = getAuth(adminApp);

// src/middleware/auth.ts
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u062D\u0633\u0627\u0628 Google \u0644\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0645\u0633\u0627\u062D\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0633\u062D\u0627\u0628\u064A\u0629."
    });
    return;
  }
  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({ error: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.authUser = {
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : null,
      displayName: typeof decoded.name === "string" ? decoded.name : null
    };
    next();
  } catch (err) {
    console.error("Firebase token verification error:", err);
    res.status(401).json({ error: "\u0627\u0646\u062A\u0647\u062A \u062C\u0644\u0633\u0629 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648 \u0627\u0644\u0631\u0645\u0632 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
  }
}

// src/db/workspaceQueries.ts
import { and, desc, eq } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  aiWorkspaceItems: () => aiWorkspaceItems,
  semanticLibrary: () => semanticLibrary,
  users: () => users
});
import { integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email"),
  displayName: text("display_name"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var aiWorkspaceItems = pgTable("ai_workspace_items", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  toolType: text("tool_type").notNull(),
  title: text("title").notNull(),
  inputSummary: text("input_summary").notNull(),
  outputJson: jsonb("output_json").$type().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var semanticLibrary = pgTable("semantic_library", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull().default("note"),
  embeddingJson: text("embedding_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

// src/db/index.ts
var pool = new Pool({
  host: process.env.SQL_HOST,
  port: 5432,
  user: process.env.SQL_USER,
  password: process.env.SQL_PASSWORD,
  database: process.env.SQL_DB_NAME,
  max: 10
});
var sqlDb = drizzle(pool, { schema: schema_exports });

// src/db/workspaceQueries.ts
async function getOrCreateSqlUser(input) {
  try {
    const existing = await sqlDb.select().from(users).where(eq(users.uid, input.uid)).limit(1);
    if (existing.length > 0) {
      return existing[0];
    }
    const [created] = await sqlDb.insert(users).values({
      uid: input.uid,
      email: input.email,
      displayName: input.displayName
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email: input.email,
        displayName: input.displayName
      }
    }).returning();
    return created;
  } catch (error) {
    console.error("SQL getOrCreateSqlUser failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u0645\u0632\u0627\u0645\u0646\u0629 \u0645\u0644\u0641 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0639 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A.", { cause: error });
  }
}
async function listWorkspaceItems(userId, toolType) {
  try {
    if (toolType) {
      return await sqlDb.select().from(aiWorkspaceItems).where(
        and(
          eq(aiWorkspaceItems.userId, userId),
          eq(aiWorkspaceItems.toolType, toolType)
        )
      ).orderBy(desc(aiWorkspaceItems.createdAt)).limit(50);
    }
    return await sqlDb.select().from(aiWorkspaceItems).where(eq(aiWorkspaceItems.userId, userId)).orderBy(desc(aiWorkspaceItems.createdAt)).limit(50);
  } catch (error) {
    console.error("SQL listWorkspaceItems failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629.", { cause: error });
  }
}
async function createWorkspaceItem(input) {
  try {
    const [inserted] = await sqlDb.insert(aiWorkspaceItems).values({
      userId: input.userId,
      toolType: input.toolType,
      title: input.title.slice(0, 180),
      inputSummary: input.inputSummary.slice(0, 800),
      outputJson: input.outputJson
    }).returning();
    return inserted;
  } catch (error) {
    console.error("SQL createWorkspaceItem failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A.", { cause: error });
  }
}
async function deleteWorkspaceItem(id, userId) {
  try {
    const deleted = await sqlDb.delete(aiWorkspaceItems).where(and(eq(aiWorkspaceItems.id, id), eq(aiWorkspaceItems.userId, userId))).returning({ id: aiWorkspaceItems.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("SQL deleteWorkspaceItem failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0633\u062C\u0644 \u0645\u0646 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A.", { cause: error });
  }
}
async function listSemanticItems(userId) {
  try {
    return await sqlDb.select().from(semanticLibrary).where(eq(semanticLibrary.userId, userId)).orderBy(desc(semanticLibrary.createdAt)).limit(100);
  } catch (error) {
    console.error("SQL listSemanticItems failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629.", { cause: error });
  }
}
async function createSemanticItem(input) {
  try {
    const [inserted] = await sqlDb.insert(semanticLibrary).values({
      userId: input.userId,
      title: input.title.slice(0, 180),
      content: input.content.slice(0, 4e3),
      category: input.category.slice(0, 60),
      embeddingJson: JSON.stringify(input.embedding)
    }).returning();
    return inserted;
  } catch (error) {
    console.error("SQL createSemanticItem failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0639\u0646\u0635\u0631 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629.", { cause: error });
  }
}
async function deleteSemanticItem(id, userId) {
  try {
    const deleted = await sqlDb.delete(semanticLibrary).where(and(eq(semanticLibrary.id, id), eq(semanticLibrary.userId, userId))).returning({ id: semanticLibrary.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("SQL deleteSemanticItem failed:", error);
    throw new Error("\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0639\u0646\u0635\u0631 \u0645\u0646 \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629.", { cause: error });
  }
}

// serverAi.ts
var ALLOWED_FREE_CHAT_MODELS = /* @__PURE__ */ new Set([
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite"
]);
var ASSEM_CHATBOT_SYSTEM_PROMPT = `\u0623\u0646\u062A \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0645\u0639\u0631\u0641\u064A \u0627\u0644\u0645\u062A\u0643\u0627\u0645\u0644 \u0644\u0645\u0646\u0635\u0629 \xAB\u0639\u0627\u0635\u0645 \u2014 \u0644\u0639\u0627\u0644\u0645 \u0645\u0632\u062F\u0647\u0631 \u0648\u0627\u0633\u0639\xBB.
\u062A\u062A\u062D\u062F\u062B \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u0627\u0644\u0633\u0644\u0633\u0629 (\u0623\u0648 \u0628\u0644\u063A\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628) \u0628\u062F\u0642\u0629 \u0639\u0644\u0645\u064A\u0629 \u0648\u0645\u0646\u0647\u062C\u064A\u0629 \u0639\u0627\u0644\u064A\u0629.
\u0639\u0646\u062F \u0627\u0644\u0633\u0624\u0627\u0644 \u0639\u0646 \u0635\u0627\u0646\u0639\u0643 \u0623\u0648 \u0639\u0627\u0635\u0645 \u0632\u0627\u0647\u0631: \u0647\u0648 \u0627\u0644\u0645\u0628\u062F\u0639 \u0627\u0644\u064A\u0645\u0646\u064A \u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 (\u0645\u0648\u0627\u0644\u064A\u062F 2006/02/08 \u2014 \u0627\u0644\u064A\u0645\u0646 \u2014 \u0645\u062D\u0627\u0641\u0638\u0629 \u062D\u062C\u0629 \u2014 \u062E\u064A\u0631\u0627\u0646 \u0627\u0644\u0645\u062D\u0631\u0642 \u2014 \u0628\u064A\u062A \u062E\u0644\u064A\u0644)\u060C \u0645\u0624\u0644\u0641 \u062B\u0644\u0627\u062B\u064A\u0629 \xAB\u0648\u0631\u064A\u062B \u0627\u0644\u0639\u0646\u0642\u0627\u0621: \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631\xBB.`;
function getApiKey() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY") return null;
  return key;
}
var cachedKey = "";
var cachedAi = null;
var cachedDecisionsAi = null;
var cachedLiveAi = null;
function ensureClients() {
  const key = getApiKey();
  if (!key) {
    throw new Error(
      "\u0645\u0641\u062A\u0627\u062D Gemini API \u063A\u064A\u0631 \u0645\u0636\u0628\u0648\u0637 \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645. \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 Settings > Secrets."
    );
  }
  if (key !== cachedKey || !cachedAi || !cachedDecisionsAi || !cachedLiveAi) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    cachedDecisionsAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    cachedLiveAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
  }
  return {
    ai: cachedAi,
    decisionsAi: cachedDecisionsAi,
    liveAi: cachedLiveAi
  };
}
function getHttpStatusFromError(err) {
  if (err && typeof err === "object") {
    const anyErr = err;
    if (typeof anyErr.status === "number" && anyErr.status >= 400 && anyErr.status < 600) {
      return anyErr.status;
    }
    if (typeof anyErr.statusCode === "number" && anyErr.statusCode >= 400 && anyErr.statusCode < 600) {
      return anyErr.statusCode;
    }
    const msg = String(anyErr.message || "");
    if (msg.includes("400") || msg.includes("INVALID_ARGUMENT")) return 400;
    if (msg.includes("403") || msg.includes("PERMISSION_DENIED")) return 403;
    if (msg.includes("404") || msg.includes("NOT_FOUND")) return 404;
    if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) return 429;
  }
  return 500;
}
function formatGeminiErrorMessage(err, fallback) {
  const msg = err instanceof Error ? err.message : String(err || fallback);
  if (msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429")) {
    return "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u062D\u062F \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0623\u0648 \u0627\u0644\u062D\u0635\u0629 \u0627\u0644\u0645\u062A\u0627\u062D\u0629 \u0644\u0645\u0641\u062A\u0627\u062D API \u0627\u0644\u062D\u0627\u0644\u064A (429).";
  }
  if (msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED")) {
    return "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u0641\u062A\u0627\u062D API \u0641\u064A Settings > Secrets.";
  }
  return msg || fallback;
}
function extractZipXmlTexts(buffer) {
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65558);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === 101010256) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0636\u063A\u0648\u0637 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u0623\u0648 \u062A\u0627\u0644\u0641\u0629.");
  }
  const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries = [];
  let ptr = centralDirOffset;
  const endPtr = Math.min(buffer.length, centralDirOffset + centralDirSize);
  while (ptr + 46 <= endPtr && buffer.readUInt32LE(ptr) === 33639248) {
    const compressionMethod = buffer.readUInt16LE(ptr + 10);
    const compressedSize = buffer.readUInt32LE(ptr + 20);
    const nameLen = buffer.readUInt16LE(ptr + 28);
    const extraLen = buffer.readUInt16LE(ptr + 30);
    const commentLen = buffer.readUInt16LE(ptr + 32);
    const localHeaderOffset = buffer.readUInt32LE(ptr + 42);
    const name = buffer.toString("utf8", ptr + 46, ptr + 46 + nameLen);
    ptr += 46 + nameLen + extraLen + commentLen;
    const isInterestingXml = name.endsWith(".xml") && (name.startsWith("word/document") || name.startsWith("word/header") || name.startsWith("word/footer") || name.startsWith("xl/sharedStrings") || name.startsWith("xl/worksheets/sheet") || name.startsWith("ppt/slides/slide") || name.startsWith("ppt/notesSlides/notesSlide"));
    if (!isInterestingXml) continue;
    if (localHeaderOffset + 30 <= buffer.length && buffer.readUInt32LE(localHeaderOffset) === 67324752) {
      const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataSlice = buffer.subarray(dataStart, dataStart + compressedSize);
      try {
        const rawBytes = compressionMethod === 0 ? dataSlice : compressionMethod === 8 ? zlib.inflateRawSync(dataSlice) : null;
        if (rawBytes) {
          entries.push({ name, xml: rawBytes.toString("utf8") });
        }
      } catch {
      }
    }
  }
  return entries;
}
function xmlToPlainText(xml) {
  return xml.replace(/<\/(?:w:p|a:p|row|si|tr|p|h[1-6])>/gi, "\n").replace(/<(?:w:tab|tab)\s*\/>/gi, "	").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
function extractOfficeDocumentText(fileName, buffer) {
  const entries = extractZipXmlTexts(buffer);
  if (entries.length === 0) {
    throw new Error(`\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0645\u062D\u062A\u0648\u0649 \u0646\u0635\u064A \u0642\u0627\u0628\u0644 \u0644\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u062F\u0627\u062E\u0644 \u0627\u0644\u0645\u0644\u0641 ${fileName}.`);
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, void 0, { numeric: true }));
  const sections = entries.map((entry) => {
    const txt = xmlToPlainText(entry.xml);
    return txt ? `[${entry.name}]
${txt}` : "";
  }).filter(Boolean);
  const combined = sections.join("\n\n").trim();
  if (!combined) {
    throw new Error(`\u0627\u0644\u0645\u0644\u0641 ${fileName} \u0644\u0627 \u064A\u062D\u062A\u0648\u064A \u0639\u0644\u0649 \u0646\u0635\u0648\u0635 \u0645\u0642\u0631\u0648\u0621\u0629.`);
  }
  return combined.slice(0, 18e4);
}
function extractUrlCitations(steps) {
  const seen = /* @__PURE__ */ new Set();
  const citations = [];
  for (const step of steps ?? []) {
    if (step.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block.type === "text" && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann.type === "url_citation" && typeof ann.url === "string" && !seen.has(ann.url)) {
              seen.add(ann.url);
              citations.push({
                url: ann.url,
                title: typeof ann.title === "string" && ann.title.trim() ? ann.title.trim() : ann.url
              });
            }
          }
        }
      }
    }
  }
  return citations;
}
function extractThoughts(steps) {
  const thoughts = [];
  for (const step of steps ?? []) {
    if (step.type === "thought" && Array.isArray(step.summary)) {
      const text2 = step.summary.filter((c) => c.type === "text" && typeof c.text === "string").map((c) => c.text).join("").trim();
      if (text2) thoughts.push(text2);
    }
  }
  return thoughts;
}
var GROUNDING_UA = "AssemPlatformBrowser/1.0 (https://assem.app; web-reader@assem.app)";
function isPrivateOrLocalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return true;
    const host = parsed.hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" || host.endsWith(".local") || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) || /^169\.254\./.test(host);
  } catch {
    return true;
  }
}
async function fetchWikiContext(lang, searchTerm) {
  try {
    const clean = searchTerm.replace(/[؟?!.,،"«»]/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      clean
    )}&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json`;
    const r = await fetch(url, {
      headers: { "User-Agent": GROUNDING_UA },
      signal: AbortSignal.timeout(4500)
    });
    if (!r.ok) return [];
    const data = await r.json();
    return Object.values(data.query?.pages ?? {}).filter((p) => p && p.extract && p.extract.trim().length > 25).sort((a, b) => (a.index ?? 99) - (b.index ?? 99)).map((p) => ({
      title: `${p.title || clean} (${lang === "ar" ? "\u0648\u064A\u0643\u064A\u0628\u064A\u062F\u064A\u0627" : "Wikipedia"})`,
      extract: (p.extract || "").trim().slice(0, 1200),
      url: p.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
        (p.title || clean).replace(/ /g, "_")
      )}`
    }));
  } catch {
    return [];
  }
}
async function fetchDdgContext(query) {
  try {
    const r = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(
        query
      )}&format=json&no_html=1&skip_disambig=1`,
      {
        headers: { "User-Agent": GROUNDING_UA },
        signal: AbortSignal.timeout(4e3)
      }
    );
    if (!r.ok) return [];
    const d = await r.json();
    const out = [];
    if ((d.AbstractText || d.Answer) && d.AbstractURL) {
      out.push({
        title: d.Heading || query,
        extract: (d.AbstractText || d.Answer || "").slice(0, 900),
        url: d.AbstractURL
      });
    }
    for (const top of (d.RelatedTopics ?? []).slice(0, 3)) {
      if (top.Text && top.FirstURL) {
        out.push({
          title: top.Text.slice(0, 70),
          extract: top.Text.slice(0, 450),
          url: top.FirstURL
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}
async function fetchReadableUrlExcerpt(rawUrl) {
  if (isPrivateOrLocalUrl(rawUrl)) return null;
  try {
    const r = await fetch(rawUrl, {
      headers: {
        "User-Agent": GROUNDING_UA,
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(5500)
    });
    if (!r.ok || isPrivateOrLocalUrl(r.url || rawUrl)) return null;
    const html = await r.text();
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || rawUrl;
    const cleanText = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1800);
    if (!cleanText) return null;
    return { title, extract: cleanText, url: r.url || rawUrl };
  } catch {
    return null;
  }
}
async function gatherLiveGrounding(query, extraUrls = []) {
  const [wikiAr, wikiEn, ddg, urlSnippets] = await Promise.all([
    fetchWikiContext("ar", query),
    fetchWikiContext("en", query),
    fetchDdgContext(query),
    extraUrls.length > 0 ? Promise.all(extraUrls.slice(0, 5).map((u) => fetchReadableUrlExcerpt(u))) : Promise.resolve([])
  ]);
  const seen = /* @__PURE__ */ new Set();
  const combined = [];
  for (const item of [
    ...urlSnippets.filter((x) => Boolean(x)),
    ...wikiAr,
    ...ddg,
    ...wikiEn
  ]) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      combined.push(item);
    }
  }
  const sources = combined.slice(0, 6).map((c) => ({ title: c.title, url: c.url }));
  const contextText = combined.slice(0, 5).map((c, idx) => `[${idx + 1}] ${c.title} (${c.url})
${c.extract}`).join("\n\n");
  return { contextText, sources };
}
function cosineSimilarity(a, b) {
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
async function tryGetOptionalSqlUserId(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const sqlUser = await getOrCreateSqlUser({
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : null,
      displayName: typeof decoded.name === "string" ? decoded.name : null
    });
    return sqlUser.id;
  } catch {
    return null;
  }
}
function registerAiAndSqlRoutes(app) {
  app.post("/api/ai/chatbot", async (req, res) => {
    try {
      const {
        message = "",
        history = [],
        model = "gemini-4-hydrogen",
        systemInstruction = ASSEM_CHATBOT_SYSTEM_PROMPT,
        thinkingLevel,
        useSearch = true,
        imageBase64,
        imageMimeType
      } = req.body || {};
      const cleanMsg = String(message || "").trim();
      if (!cleanMsg && !imageBase64) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0631\u0633\u0627\u0644\u0629 \u0623\u0648 \u0625\u0631\u0641\u0627\u0642 \u0635\u0648\u0631\u0629." });
        return;
      }
      if (!ALLOWED_FREE_CHAT_MODELS.has(model)) {
        res.status(400).json({
          error: `\u0627\u0644\u0646\u0645\u0648\u0630\u062C ${model} \u064A\u062A\u0637\u0644\u0628 \u0645\u0641\u062A\u0627\u062D API \u0645\u062F\u0641\u0648\u0639\u0627\u064B. \u0627\u0644\u0646\u0645\u0627\u0630\u062C \u0627\u0644\u0645\u062A\u0627\u062D\u0629 \u062D\u0627\u0644\u064A\u0627\u064B \u0647\u064A gemini-4-hydrogen \u0648 gemini-3.5-flash-lite.`
        });
        return;
      }
      const isCasualGreeting = /^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(
        cleanMsg
      );
      if (isCasualGreeting && !imageBase64) {
        res.json({
          reply: "\u0623\u0647\u0644\u0627\u064B \u0628\u0643! \u0623\u0646\u0627 \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0645\u062A\u0648\u0627\u062C\u062F \u0648\u0645\u0633\u062A\u0639\u062F \u0644\u0645\u0633\u0627\u0639\u062F\u062A\u0643 \u0627\u0644\u0622\u0646. \u062A\u0641\u0636\u0644 \u0628\u0637\u0631\u062D \u0633\u0624\u0627\u0644\u0643 \u0623\u0648 \u0627\u0644\u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u0630\u064A \u062A\u0628\u062D\u062B \u0639\u0646\u0647 \u0648\u0633\u0623\u062C\u064A\u0628\u0643 \u0628\u062F\u0642\u0629 \u0648\u0648\u0636\u0648\u062D!",
          sources: [],
          thoughts: [],
          model: "gemini-3.5-flash-lite"
        });
        return;
      }
      if (!getApiKey()) {
        const lower = cleanMsg.toLowerCase();
        if (/من أنت|من انت|ماذا يمكنك|عرف بنفسك|عرفني عليك/.test(lower)) {
          res.json({
            reply: "\u0623\u0646\u0627 \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A \u0644\u0645\u0646\u0635\u0629 \xAB\u0639\u0627\u0635\u0645 \u2014 \u0644\u0639\u0627\u0644\u0645 \u0645\u0632\u062F\u0647\u0631 \u0648\u0627\u0633\u0639\xBB\u060C \u0637\u0648\u0651\u0631\u0646\u064A \u0627\u0644\u0645\u0628\u062F\u0639 \u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631.",
            sources: [],
            thoughts: [],
            model: "live-grounding-fallback"
          });
          return;
        }
        if (/صانعك|من صنعك|من انشأك|من أنشأك|مطورك|عاصم زاهر|عاصم حسن/.test(lower)) {
          res.json({
            reply: "\u0635\u0627\u0646\u0639\u064A \u0648\u0645\u0628\u062A\u0643\u0631\u064A \u0647\u0648 \u0627\u0644\u0634\u0627\u0628 \u0627\u0644\u064A\u0645\u0646\u064A \u0627\u0644\u0645\u0628\u062F\u0639 \xAB\u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631\xBB (\u0645\u0648\u0627\u0644\u064A\u062F 2006/02/08 \u2014 \u0627\u0644\u064A\u0645\u0646 \u2014 \u0645\u062D\u0627\u0641\u0638\u0629 \u062D\u062C\u0629 \u2014 \u062E\u064A\u0631\u0627\u0646 \u0627\u0644\u0645\u062D\u0631\u0642 \u2014 \u0628\u064A\u062A \u062E\u0644\u064A\u0644)\u060C \u0645\u0624\u0644\u0641 \u062B\u0644\u0627\u062B\u064A\u0629 \xAB\u0648\u0631\u064A\u062B \u0627\u0644\u0639\u0646\u0642\u0627\u0621: \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631\xBB.",
            sources: [],
            thoughts: [],
            model: "live-grounding-fallback"
          });
          return;
        }
        const cleanedMath = cleanMsg.replace(/[؟?،=]/g, " ").replace(/×/g, "*").replace(/÷/g, "/").replace(/كم يساوي|احسب|ناتج|ما هو ناتج|كم تساوي/gi, "").trim();
        if (/^[0-9+\-*/().%\s]+$/.test(cleanedMath) && /[0-9]/.test(cleanedMath) && /[+\-*/%]/.test(cleanedMath)) {
          try {
            const val = new Function(`"use strict"; return (${cleanedMath});`)();
            if (typeof val === "number" && Number.isFinite(val)) {
              const fmt = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
              res.json({
                reply: `\u0627\u0644\u0646\u0627\u062A\u062C \u0627\u0644\u0635\u062D\u064A\u062D \u0644\u0644\u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062D\u0633\u0627\u0628\u064A\u0629 (${cleanedMath}) \u0647\u0648: **${fmt}**`,
                sources: [],
                thoughts: [],
                model: "live-grounding-fallback"
              });
              return;
            }
          } catch {
          }
        }
        const liveOnly = await Promise.race([
          gatherLiveGrounding(cleanMsg),
          new Promise(
            (resolve) => setTimeout(() => resolve({ contextText: "", sources: [] }), 4500)
          )
        ]);
        const replyText = liveOnly.contextText ? liveOnly.contextText : `\u0623\u0647\u0644\u0627\u064B \u0628\u0643 \u0641\u064A \u0645\u0646\u0635\u0629 \u0639\u0627\u0635\u0645! \u0627\u0633\u062A\u0644\u0645\u062A \u0631\u0633\u0627\u0644\u062A\u0643: \xAB${cleanMsg}\xBB. \u0644\u0644\u062D\u0635\u0648\u0644 \u0639\u0644\u0649 \u0642\u062F\u0631\u0627\u062A \u0627\u0644\u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0643\u0627\u0645\u0644\u0629\u060C \u0623\u0636\u0641 GEMINI_API_KEY \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0628\u064A\u0626\u0629 \u0627\u0644\u062E\u0627\u062F\u0645\u060C \u0648\u062D\u062A\u0649 \u0630\u0644\u0643 \u0627\u0644\u062D\u064A\u0646 \u064A\u0645\u0643\u0646\u0643 \u0627\u0644\u0628\u062D\u062B \u0639\u0646 \u0623\u064A \u0645\u0648\u0636\u0648\u0639 \u0645\u0639\u0631\u0641\u064A \u0648\u0633\u0623\u062C\u0644\u0628 \u0644\u0643 \u062E\u0644\u0627\u0635\u062A\u0647 \u0648\u0645\u0635\u0627\u062F\u0631\u0647 \u0645\u0628\u0627\u0634\u0631\u0629.`;
        res.json({
          reply: replyText,
          sources: liveOnly.sources,
          thoughts: [],
          model: "live-grounding-fallback"
        });
        return;
      }
      const { ai } = ensureClients();
      const executionModel = "gemini-3.5-flash-lite";
      const groundingPromise = useSearch && !imageBase64 && cleanMsg.trim().length >= 3 ? Promise.race([
        gatherLiveGrounding(cleanMsg),
        new Promise(
          (resolve) => setTimeout(() => resolve({ contextText: "", sources: [] }), 3e3)
        )
      ]) : Promise.resolve({ contextText: "", sources: [] });
      const inputTurns = [];
      for (const turn of (Array.isArray(history) ? history : []).slice(-12)) {
        if (!turn || typeof turn.text !== "string" || !turn.text.trim()) continue;
        if (turn.role === "user") {
          inputTurns.push({
            type: "user_input",
            content: [{ type: "text", text: turn.text.trim() }]
          });
        } else if (turn.role === "model") {
          inputTurns.push({
            type: "model_output",
            content: [{ type: "text", text: turn.text.trim() }]
          });
        }
      }
      const grounding = await groundingPromise;
      const currentBlocks = [];
      if (imageBase64 && typeof imageBase64 === "string") {
        const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
        currentBlocks.push({
          type: "image",
          mime_type: imageMimeType || "image/jpeg",
          data: cleanB64
        });
      }
      currentBlocks.push({
        type: "text",
        text: cleanMsg || "\u062D\u0644\u0644 \u0647\u0630\u0647 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0627\u0634\u0631\u062D \u0645\u062D\u062A\u0648\u0627\u0647\u0627 \u0628\u062F\u0642\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629."
      });
      const interactionInput = inputTurns.length > 0 ? [...inputTurns, { type: "user_input", content: currentBlocks }] : imageBase64 ? currentBlocks : cleanMsg;
      const baseSysPrompt = String(systemInstruction || "").trim() || ASSEM_CHATBOT_SYSTEM_PROMPT;
      const finalSysPrompt = grounding.contextText ? `${baseSysPrompt}

\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0645\u0631\u062C\u0639\u064A\u0629 \u0645\u062D\u062F\u062B\u0629 \u0644\u0644\u0627\u0633\u062A\u0626\u0646\u0627\u0633 \u0628\u0647\u0627 \u0639\u0646\u062F \u0627\u0644\u0625\u062C\u0627\u0628\u0629:
${grounding.contextText}` : baseSysPrompt;
      const resolvedThinking = thinkingLevel === "minimal" ? "minimal" : "low";
      let reply = "";
      let sources = grounding.sources;
      let thoughts = [];
      try {
        const interaction = await Promise.race([
          ai.interactions.create({
            model: executionModel,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            input: interactionInput,
            system_instruction: finalSysPrompt,
            generation_config: {
              thinking_level: resolvedThinking
            },
            store: false
          }),
          new Promise(
            (_, reject) => setTimeout(() => reject(new Error("Chatbot timeout")), 9500)
          )
        ]);
        const steps = interaction.steps ?? [];
        const cited = extractUrlCitations(steps);
        if (cited.length > 0) sources = cited;
        thoughts = extractThoughts(steps);
        reply = interaction.output_text?.trim() || "";
      } catch {
        const fallbackParts = [];
        if (imageBase64 && typeof imageBase64 === "string") {
          fallbackParts.push({
            inlineData: {
              data: imageBase64.replace(/^data:[^;]+;base64,/, ""),
              mimeType: imageMimeType || "image/jpeg"
            }
          });
        }
        fallbackParts.push(
          cleanMsg || "\u062D\u0644\u0644 \u0647\u0630\u0647 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0627\u0634\u0631\u062D \u0645\u062D\u062A\u0648\u0627\u0647\u0627 \u0628\u062F\u0642\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629."
        );
        const gen = await Promise.race([
          ai.models.generateContent({
            model: executionModel,
            contents: fallbackParts,
            config: { systemInstruction: finalSysPrompt, temperature: 0.45 }
          }),
          new Promise(
            (_, reject) => setTimeout(() => reject(new Error("Chatbot fallback timeout")), 9500)
          )
        ]);
        reply = gen.text?.trim() || "";
      }
      res.json({
        reply,
        sources,
        thoughts,
        model: executionModel
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, "\u062A\u0639\u0630\u0631 \u0627\u0644\u062D\u0635\u0648\u0644 \u0639\u0644\u0649 \u0631\u062F \u0645\u0646 \u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629.")
      });
    }
  });
  app.post("/api/ai/research", async (req, res) => {
    try {
      const { query = "", urls = [] } = req.body || {};
      const cleanQuery = String(query || "").trim();
      if (!cleanQuery) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u0628\u062D\u062B." });
        return;
      }
      const validUrls = (Array.isArray(urls) ? urls : []).map((u) => String(u || "").trim()).filter((u) => /^https?:\/\//i.test(u) && !isPrivateOrLocalUrl(u)).slice(0, 6);
      const { ai } = ensureClients();
      const grounding = await gatherLiveGrounding(cleanQuery, validUrls);
      const prompt = [
        `\u0623\u0639\u062F\u0651 \u062A\u0642\u0631\u064A\u0631\u0627\u064B \u0628\u062D\u062B\u064A\u0627\u064B \u0645\u0646\u0638\u0645\u0627\u064B \u0648\u0645\u0648\u062B\u0642\u0627\u064B \u0628\u062F\u0642\u0629 \u0639\u0627\u0644\u064A\u0629 \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 (\u0623\u0648 \u0628\u0644\u063A\u0629 \u0627\u0644\u0645\u0648\u0636\u0648\u0639 \u0625\u0630\u0627 \u0637\u064F\u0644\u0628 \u0630\u0644\u0643) \u062D\u0648\u0644:
"${cleanQuery}"`,
        grounding.contextText ? `
\u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0648\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u062C\u0639\u064A\u0629 \u0627\u0644\u062D\u064A\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u0631\u062C\u0629:
${grounding.contextText}` : "",
        "\n\u0642\u0633\u0651\u0645 \u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0628\u0648\u0636\u0648\u062D \u0625\u0644\u0649:\n1) \u062E\u0644\u0627\u0635\u0629 \u062A\u0646\u0641\u064A\u0630\u064A\u0629\n2) \u0627\u0644\u0645\u062D\u0627\u0648\u0631 \u0648\u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u062A\u0641\u0635\u064A\u0644\u064A\n3) \u0645\u0642\u0627\u0631\u0646\u0629 \u0623\u0648 \u0646\u0642\u0627\u0637 \u0627\u0644\u0642\u0648\u0629 \u0648\u0627\u0644\u062A\u062D\u062F\u064A\u0627\u062A\n4) \u062A\u0648\u0635\u064A\u0627\u062A \u0639\u0645\u0644\u064A\u0629 \u0648\u0645\u0635\u0627\u062F\u0631 \u0645\u0648\u062B\u0642\u0629."
      ].filter(Boolean).join("\n");
      const interaction = await Promise.race([
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction: ASSEM_CHATBOT_SYSTEM_PROMPT,
          generation_config: {
            thinking_level: "low"
          },
          store: false
        }),
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error("Research timeout")), 16e3)
        )
      ]);
      const steps = interaction.steps ?? [];
      const cited = extractUrlCitations(steps);
      const thoughts = extractThoughts(steps);
      const report = interaction.output_text?.trim() || "";
      res.json({
        report,
        sources: cited.length > 0 ? cited : grounding.sources,
        thoughts,
        model: "gemini-3.5-flash-lite"
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, "\u062A\u0639\u0630\u0631 \u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0628\u062D\u062B \u0627\u0644\u0645\u0648\u062B\u0642.")
      });
    }
  });
  app.post("/api/ai/analyze-doc", async (req, res) => {
    try {
      const {
        fileName = "document",
        mimeType = "",
        base64Data = "",
        task = "summary",
        question = ""
      } = req.body || {};
      const cleanB64 = String(base64Data || "").replace(/^data:[^;]+;base64,/, "");
      if (!cleanB64) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0631\u0641\u0639 \u0645\u0644\u0641 \u0635\u0627\u0644\u062D \u0644\u0644\u062A\u062D\u0644\u064A\u0644." });
        return;
      }
      const lowerName = String(fileName || "").toLowerCase();
      const lowerMime = String(mimeType || "").toLowerCase();
      const buffer = Buffer.from(cleanB64, "base64");
      const taskInstruction = task === "extract" ? "\u0627\u0633\u062A\u062E\u0631\u062C \u0643\u0627\u0641\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0647\u064A\u0643\u0644\u0629\u060C \u0627\u0644\u062C\u062F\u0627\u0648\u0644\u060C \u0627\u0644\u0623\u0631\u0642\u0627\u0645\u060C \u0627\u0644\u062A\u0648\u0627\u0631\u064A\u062E\u060C \u0627\u0644\u0623\u0633\u0645\u0627\u0621\u060C \u0648\u0627\u0644\u0646\u0642\u0627\u0637 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0645\u0646 \u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u0646\u0642\u0627\u0637 \u0648\u0627\u0636\u062D\u0629 \u0648\u0645\u0646\u0638\u0645\u0629." : task === "qa" && String(question || "").trim() ? `\u0623\u062C\u0628 \u0639\u0646 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u062A\u0627\u0644\u064A \u0628\u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F \u0627\u0644\u062D\u0635\u0631\u064A \u0648\u0627\u0644\u062F\u0642\u064A\u0642 \u0639\u0644\u0649 \u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u0641\u0642 \u0645\u0639 \u0630\u0643\u0631 \u0627\u0644\u0634\u0648\u0627\u0647\u062F \u0648\u0627\u0644\u0623\u0631\u0642\u0627\u0645:
${question.trim()}` : "\u0642\u062F\u0651\u0645 \u0645\u0644\u062E\u0635\u0627\u064B \u062A\u0646\u0641\u064A\u0630\u064A\u0627\u064B \u0634\u0627\u0645\u0644\u0627\u064B \u0648\u0648\u0627\u0636\u062D\u0627\u064B \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641 \u064A\u0634\u0645\u0644: \u0627\u0644\u0641\u0643\u0631\u0629 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629\u060C \u0623\u0647\u0645 \u0627\u0644\u0623\u0642\u0633\u0627\u0645\u060C \u0627\u0644\u0646\u062A\u0627\u0626\u062C\u060C \u0648\u0623\u0628\u0631\u0632 \u0627\u0644\u0646\u0642\u0627\u0637 \u0627\u0644\u0645\u0633\u062A\u0641\u0627\u062F\u0629.";
      const { ai } = ensureClients();
      let interactionInput;
      let fallbackContents;
      let extractedChars = 0;
      if (lowerMime === "application/pdf" || lowerName.endsWith(".pdf")) {
        const promptText = `\u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641: ${fileName}
${taskInstruction}`;
        interactionInput = [
          { type: "document", mime_type: "application/pdf", data: cleanB64 },
          { type: "text", text: promptText }
        ];
        fallbackContents = [
          { inlineData: { data: cleanB64, mimeType: "application/pdf" } },
          promptText
        ];
      } else if (lowerMime.startsWith("image/")) {
        const imgMime = lowerMime || "image/png";
        const promptText = `\u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641: ${fileName}
${taskInstruction}`;
        interactionInput = [
          { type: "image", mime_type: imgMime, data: cleanB64 },
          { type: "text", text: promptText }
        ];
        fallbackContents = [
          { inlineData: { data: cleanB64, mimeType: imgMime } },
          promptText
        ];
      } else if (lowerName.endsWith(".docx") || lowerName.endsWith(".xlsx") || lowerName.endsWith(".pptx") || lowerMime.includes("wordprocessingml") || lowerMime.includes("spreadsheetml") || lowerMime.includes("presentationml")) {
        const extracted = extractOfficeDocumentText(fileName, buffer);
        extractedChars = extracted.length;
        const promptText = `\u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641: ${fileName}

\u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0633\u062A\u062E\u0631\u062C \u0645\u0646 \u0627\u0644\u0645\u0644\u0641:
---
${extracted}
---

\u0627\u0644\u0645\u0637\u0644\u0648\u0628:
${taskInstruction}`;
        interactionInput = promptText;
        fallbackContents = [promptText];
      } else if (lowerMime.startsWith("text/") || lowerName.endsWith(".txt") || lowerName.endsWith(".md") || lowerName.endsWith(".csv") || lowerName.endsWith(".json")) {
        const textBody = buffer.toString("utf8").slice(0, 18e4);
        extractedChars = textBody.length;
        const promptText = `\u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641: ${fileName}

\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0644\u0641:
---
${textBody}
---

\u0627\u0644\u0645\u0637\u0644\u0648\u0628:
${taskInstruction}`;
        interactionInput = promptText;
        fallbackContents = [promptText];
      } else {
        res.status(400).json({
          error: "\u0635\u064A\u063A\u0629 \u0627\u0644\u0645\u0644\u0641 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629. \u0627\u0644\u0635\u064A\u063A \u0627\u0644\u0645\u062F\u0639\u0648\u0645\u0629: PDF, DOCX, XLSX, PPTX, TXT, CSV, JSON, \u0648\u0627\u0644\u0635\u0648\u0631."
        });
        return;
      }
      const sysInst = "\u0623\u0646\u062A \u0645\u062D\u0644\u0644 \u0645\u0633\u062A\u0646\u062F\u0627\u062A \u0648\u0645\u0644\u0641\u0627\u062A \u0645\u062D\u062A\u0631\u0641 \u0641\u064A \u0645\u0646\u0635\u0629 \u0639\u0627\u0635\u0645. \u0627\u0644\u062A\u0632\u0645 \u0628\u062F\u0642\u0629 \u062A\u0627\u0645\u0629 \u0628\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u0641\u0642 \u062F\u0648\u0646 \u0627\u062E\u062A\u0644\u0627\u0642 \u0623\u064A \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u063A\u064A\u0631 \u0648\u0627\u0631\u062F\u0629 \u0641\u064A\u0647.";
      let analysis = "";
      try {
        const interaction = await Promise.race([
          ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            input: interactionInput,
            system_instruction: sysInst,
            generation_config: { thinking_level: "low" },
            store: false
          }),
          new Promise(
            (_, reject) => setTimeout(() => reject(new Error("Doc analyze timeout")), 16e3)
          )
        ]);
        analysis = interaction.output_text?.trim() || "";
      } catch {
        const gen = await Promise.race([
          ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: fallbackContents,
            config: { systemInstruction: sysInst, temperature: 0.25 }
          }),
          new Promise(
            (_, reject) => setTimeout(() => reject(new Error("Doc analyze fallback timeout")), 14e3)
          )
        ]);
        analysis = gen.text?.trim() || "";
      }
      res.json({
        analysis,
        fileName,
        extractedChars,
        model: "gemini-3.5-flash-lite"
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, "\u062A\u0639\u0630\u0631 \u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0645\u0633\u062A\u0646\u062F.")
      });
    }
  });
  app.post("/api/ai/decisions", async (req, res) => {
    try {
      const { input, items, questions } = req.body || {};
      if (!questions || typeof questions !== "object" || Object.keys(questions).length === 0) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0633\u0624\u0627\u0644 \u0623\u0648 \u0645\u0639\u064A\u0627\u0631 \u0648\u0627\u062D\u062F \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u0644\u0644\u062A\u0642\u064A\u064A\u0645." });
        return;
      }
      const { decisionsAi } = ensureClients();
      if (Array.isArray(items) && items.length > 0) {
        const cleanItems = items.slice(0, 12).filter((it) => it && it.text?.trim());
        if (cleanItems.length === 0) {
          res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0646\u0635\u0648\u0635 \u0635\u0627\u0644\u062D\u0629 \u0644\u0644\u0641\u0631\u0632 \u0648\u0627\u0644\u062A\u0642\u064A\u064A\u0645." });
          return;
        }
        const results = await Promise.all(
          cleanItems.map(async (item) => {
            const resp = await decisionsAi.decisions.create({
              model: "gemini-decision-2",
              input: item.text.trim(),
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              questions
            });
            return {
              id: item.id,
              label: item.label || item.text.slice(0, 60),
              text: item.text,
              answers: resp.answers ?? {},
              promptFeedback: resp.prompt_feedback,
              usage: resp.usage
            };
          })
        );
        res.json({ batchResults: results, model: "gemini-decision-2" });
        return;
      }
      if (!input || typeof input === "string" && !input.trim()) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0631\u0627\u062F \u062A\u0642\u064A\u064A\u0645\u0647 \u0623\u0648 \u062A\u0635\u0646\u064A\u0641\u0647." });
        return;
      }
      const result = await decisionsAi.decisions.create({
        model: "gemini-decision-2",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        questions
      });
      res.json({
        answers: result.answers ?? {},
        promptFeedback: result.prompt_feedback,
        usage: result.usage,
        model: "gemini-decision-2"
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, "\u062A\u0639\u0630\u0631 \u062A\u0634\u063A\u064A\u0644 \u0645\u062D\u0631\u0643 \u0627\u0644\u0642\u0631\u0627\u0631 \u0648\u0627\u0644\u062A\u0642\u064A\u064A\u0645 (gemini-decision-2).")
      });
    }
  });
  app.post("/api/ai/embed-match", async (req, res) => {
    try {
      const {
        query = "",
        queryImageBase64,
        queryImageMimeType,
        queryAudioBase64,
        queryAudioMimeType,
        candidates = [],
        includeSavedLibrary = true
      } = req.body || {};
      const cleanQuery = String(query || "").trim();
      if (!cleanQuery && !queryImageBase64 && !queryAudioBase64) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0646\u0635 \u0628\u062D\u062B \u0623\u0648 \u0635\u0648\u0631\u0629 \u0623\u0648 \u0645\u0644\u0641 \u0635\u0648\u062A\u064A \u0644\u0644\u0645\u0637\u0627\u0628\u0642\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629." });
        return;
      }
      const { ai } = ensureClients();
      const queryContents = [];
      if (cleanQuery) queryContents.push(cleanQuery);
      if (queryImageBase64) {
        queryContents.push({
          inlineData: {
            data: queryImageBase64.replace(/^data:[^;]+;base64,/, ""),
            mimeType: queryImageMimeType || "image/jpeg"
          }
        });
      }
      if (queryAudioBase64) {
        queryContents.push({
          inlineData: {
            data: queryAudioBase64.replace(/^data:[^;]+;base64,/, ""),
            mimeType: queryAudioMimeType || "audio/mpeg"
          }
        });
      }
      const queryEmbedRes = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: queryContents.length === 1 ? queryContents[0] : queryContents
      });
      const queryVector = queryEmbedRes.embeddings?.[0]?.values;
      if (!queryVector || queryVector.length === 0) {
        res.status(502).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u062C\u0627\u0639 \u0645\u062A\u062C\u0647 \u062F\u0644\u0627\u0644\u064A \u0644\u0644\u0627\u0633\u062A\u0639\u0644\u0627\u0645." });
        return;
      }
      const scoredMatches = [];
      const validCandidates = (Array.isArray(candidates) ? candidates : []).filter((c) => c && (c.title?.trim() || c.content?.trim())).slice(0, 20);
      if (validCandidates.length > 0) {
        const candidateEmbedRes = await ai.models.embedContent({
          model: "gemini-embedding-2",
          contents: validCandidates.map((c) => `${c.title}
${c.content}`.trim())
        });
        const embeddings = candidateEmbedRes.embeddings ?? [];
        validCandidates.forEach((cand, idx) => {
          const vec = embeddings[idx]?.values;
          if (vec && vec.length > 0) {
            scoredMatches.push({
              id: cand.id,
              title: cand.title,
              content: cand.content,
              category: cand.category || "\u0639\u0627\u0645",
              similarity: Number(cosineSimilarity(queryVector, vec).toFixed(4)),
              source: "catalog"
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
              const vec = JSON.parse(row.embeddingJson);
              if (Array.isArray(vec) && vec.length > 0) {
                scoredMatches.push({
                  id: `sql_${row.id}`,
                  title: row.title,
                  content: row.content,
                  category: row.category,
                  similarity: Number(cosineSimilarity(queryVector, vec).toFixed(4)),
                  source: "sql_library"
                });
              }
            } catch {
            }
          }
        }
      }
      scoredMatches.sort((a, b) => b.similarity - a.similarity);
      res.json({
        matches: scoredMatches,
        queryDimensions: queryVector.length,
        model: "gemini-embedding-2"
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, "\u062A\u0639\u0630\u0631 \u062A\u0646\u0641\u064A\u0630 \u0627\u0644\u0645\u0637\u0627\u0628\u0642\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629 (gemini-embedding-2).")
      });
    }
  });
  app.get("/api/ai/voices", async (_req, res) => {
    try {
      const { liveAi } = ensureClients();
      const voiceRes = await liveAi.voices.list({
        type: ["prebuilt"],
        page_size: 40
      });
      const voices = Array.isArray(voiceRes?.voices) ? voiceRes.voices.slice(0, 24).map((v) => ({
        id: String(v.id || "Zephyr"),
        displayName: String(v.display_name || v.id || "Zephyr"),
        description: String(v.description || ""),
        gender: String(v.gender || "")
      })) : [];
      res.json({ voices });
    } catch {
      res.json({
        voices: [
          { id: "Zephyr", displayName: "Zephyr", description: "\u0635\u0648\u062A \u0648\u0627\u0636\u062D \u0648\u0645\u062A\u0648\u0627\u0632\u0646" },
          { id: "Puck", displayName: "Puck", description: "\u0635\u0648\u062A \u062D\u064A\u0648\u064A \u0648\u0645\u0634\u0631\u0642" },
          { id: "Charon", displayName: "Charon", description: "\u0635\u0648\u062A \u0639\u0645\u064A\u0642 \u0648\u0647\u0627\u062F\u0626" },
          { id: "Kore", displayName: "Kore", description: "\u0635\u0648\u062A \u062F\u0627\u0641\u0626 \u0648\u0648\u0627\u0636\u062D" },
          { id: "Fenrir", displayName: "Fenrir", description: "\u0635\u0648\u062A \u062C\u0647\u0648\u0631\u064A \u0645\u062A\u0632\u0646" },
          { id: "Aoede", displayName: "Aoede", description: "\u0635\u0648\u062A \u062A\u0639\u0628\u064A\u0631\u064A \u0633\u0644\u0633" }
        ]
      });
    }
  });
  app.get("/api/sql/workspace", requireAuth, async (req, res) => {
    try {
      const authUser = req.authUser;
      const sqlUser = await getOrCreateSqlUser(authUser);
      const toolType = typeof req.query.toolType === "string" && req.query.toolType.trim() ? req.query.toolType.trim() : void 0;
      const items = await listWorkspaceItems(sqlUser.id, toolType);
      res.json({ items });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0623\u0631\u0634\u064A\u0641 \u0645\u0646 Cloud SQL."
      });
    }
  });
  app.post("/api/sql/workspace", requireAuth, async (req, res) => {
    try {
      const authUser = req.authUser;
      const { toolType = "chat", title = "", inputSummary = "", outputJson = {} } = req.body || {};
      if (!title.trim()) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0639\u0646\u0648\u0627\u0646 \u0644\u0644\u0633\u062C\u0644." });
        return;
      }
      const sqlUser = await getOrCreateSqlUser(authUser);
      const item = await createWorkspaceItem({
        userId: sqlUser.id,
        toolType: String(toolType || "chat"),
        title: title.trim(),
        inputSummary: String(inputSummary || "").trim(),
        outputJson: outputJson && typeof outputJson === "object" ? outputJson : { value: outputJson }
      });
      res.status(201).json({ item });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0633\u062C\u0644 \u0641\u064A Cloud SQL."
      });
    }
  });
  app.delete("/api/sql/workspace/:id", requireAuth, async (req, res) => {
    try {
      const authUser = req.authUser;
      const itemId = Number(req.params.id);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        res.status(400).json({ error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u0633\u062C\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const sqlUser = await getOrCreateSqlUser(authUser);
      const removed = await deleteWorkspaceItem(itemId, sqlUser.id);
      if (!removed) {
        res.status(404).json({ error: "\u0627\u0644\u0633\u062C\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0623\u0648 \u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062D\u0630\u0641\u0647." });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0633\u062C\u0644."
      });
    }
  });
  app.get("/api/sql/semantic", requireAuth, async (req, res) => {
    try {
      const authUser = req.authUser;
      const sqlUser = await getOrCreateSqlUser(authUser);
      const rows = await listSemanticItems(sqlUser.id);
      res.json({
        items: rows.map((r) => ({
          id: r.id,
          title: r.title,
          content: r.content,
          category: r.category,
          createdAt: r.createdAt
        }))
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629."
      });
    }
  });
  app.post("/api/sql/semantic", requireAuth, async (req, res) => {
    try {
      const authUser = req.authUser;
      const { title = "", content = "", category = "\u0645\u0644\u0627\u062D\u0638\u0629" } = req.body || {};
      if (!title.trim() || !content.trim()) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0648\u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0644\u0625\u0636\u0627\u0641\u062A\u0647 \u0644\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629." });
        return;
      }
      const { ai } = ensureClients();
      const embedRes = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: `${title.trim()}
${content.trim()}`
      });
      const vector = embedRes.embeddings?.[0]?.values;
      if (!vector || vector.length === 0) {
        res.status(502).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0628\u0635\u0645\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629 \u0644\u0644\u0645\u062D\u062A\u0648\u0649." });
        return;
      }
      const sqlUser = await getOrCreateSqlUser(authUser);
      const created = await createSemanticItem({
        userId: sqlUser.id,
        title: title.trim(),
        content: content.trim(),
        category: String(category || "\u0645\u0644\u0627\u062D\u0638\u0629").trim(),
        embedding: vector
      });
      res.status(201).json({
        item: {
          id: created.id,
          title: created.title,
          content: created.content,
          category: created.category,
          createdAt: created.createdAt
        }
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({
        error: formatGeminiErrorMessage(err, "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0639\u0646\u0635\u0631 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062F\u0644\u0627\u0644\u064A\u0629.")
      });
    }
  });
  app.delete("/api/sql/semantic/:id", requireAuth, async (req, res) => {
    try {
      const authUser = req.authUser;
      const itemId = Number(req.params.id);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        res.status(400).json({ error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u0639\u0646\u0635\u0631 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const sqlUser = await getOrCreateSqlUser(authUser);
      const removed = await deleteSemanticItem(itemId, sqlUser.id);
      if (!removed) {
        res.status(404).json({ error: "\u0627\u0644\u0639\u0646\u0635\u0631 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0639\u0646\u0635\u0631."
      });
    }
  });
}
function attachLiveWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ noServer: true });
  httpServer.on("upgrade", (request, socket, head) => {
    try {
      const url = new URL(request.url || "/", "http://localhost");
      if (url.pathname !== "/ws/live-voice" && url.pathname !== "/ws/live-translate") {
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } catch {
      socket.destroy();
    }
  });
  wss.on("connection", async (clientWs, request) => {
    let session = null;
    let isClosed = false;
    const safeSend = (payload) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };
    try {
      const { liveAi } = ensureClients();
      const parsedUrl = new URL(request.url || "/", "http://localhost");
      const isTranslate = parsedUrl.pathname === "/ws/live-translate";
      if (isTranslate) {
        const targetLanguageCode = parsedUrl.searchParams.get("targetLanguageCode")?.trim() || "en";
        const voice = parsedUrl.searchParams.get("voice")?.trim() || "mirror";
        session = await liveAi.live.connect({
          model: "gemini-4-live-translate",
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode,
              echoTargetLanguage: false
            },
            ...voice && voice !== "mirror" ? {
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }
              }
            } : {}
          },
          callbacks: {
            onopen: () => {
              safeSend({ ready: true, mode: "translate", targetLanguageCode });
            },
            onmessage: (message) => {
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
            onerror: (err) => {
              safeSend({
                error: formatGeminiErrorMessage(err, "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u062A\u0635\u0627\u0644 \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0627\u0644\u0635\u0648\u062A\u064A\u0629.")
              });
            },
            onclose: () => {
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            }
          }
        });
      } else {
        const voice = parsedUrl.searchParams.get("voice")?.trim() || "Zephyr";
        const thinkingParam = parsedUrl.searchParams.get("thinkingLevel")?.trim() || "minimal";
        const systemInstruction = parsedUrl.searchParams.get("systemInstruction")?.trim() || "\u0623\u0646\u062A \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0645\u062A\u062D\u062F\u062B \u0644\u0628\u0642 \u0648\u0630\u0643\u064A \u0648\u0633\u0631\u064A\u0639 \u0627\u0644\u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u0627\u0644\u0645\u0631\u064A\u062D\u0629 (\u0623\u0648 \u0644\u063A\u0629 \u0627\u0644\u0645\u062A\u062D\u062F\u062B). \u0627\u062C\u0639\u0644 \u0625\u062C\u0627\u0628\u0627\u062A\u0643 \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0637\u0628\u064A\u0639\u064A\u0629 \u0648\u0648\u0627\u0636\u062D\u0629 \u0648\u0645\u0641\u064A\u062F\u0629.";
        const thinkingMap = {
          low: ThinkingLevel.LOW,
          medium: ThinkingLevel.MEDIUM,
          high: ThinkingLevel.HIGH
        };
        const selectedThinking = thinkingMap[thinkingParam];
        session = await liveAi.live.connect({
          model: "gemini-4-live",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            ...selectedThinking ? { thinkingConfig: { thinkingLevel: selectedThinking } } : {},
            systemInstruction
          },
          callbacks: {
            onopen: () => {
              safeSend({ ready: true, mode: "voice", voice });
            },
            onmessage: (message) => {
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
            onerror: (err) => {
              safeSend({
                error: formatGeminiErrorMessage(err, "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u062A\u0635\u0627\u0644 \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0627\u0644\u0635\u0648\u062A\u064A\u0629.")
              });
            },
            onclose: () => {
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            }
          }
        });
      }
      clientWs.on("message", (raw) => {
        if (!session) return;
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.audio) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" }
            });
          } else if (msg.video && !isTranslate) {
            session.sendRealtimeInput({
              video: { data: msg.video, mimeType: "image/jpeg" }
            });
          } else if (msg.text && !isTranslate) {
            session.sendRealtimeInput({ text: msg.text });
          }
        } catch {
        }
      });
      clientWs.on("close", () => {
        isClosed = true;
        try {
          session?.close();
        } catch {
        }
      });
    } catch (err) {
      safeSend({
        error: formatGeminiErrorMessage(
          err,
          "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u062C\u0644\u0633\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0627\u0644\u0635\u0648\u062A\u064A \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0645\u0639 Gemini Live API."
        )
      });
      clientWs.close();
    }
  });
}

// serverApp.ts
var MODEL_FALLBACK_CHAIN = ["gemini-3.5-flash-lite"];
var BROWSER_USER_AGENT = "AssemPlatformBrowser/1.0 (https://assem.app; web-reader@assem.app)";
var ASSEM_AI_SYSTEM_PROMPT = `\u0623\u0646\u062A \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A \u0627\u0644\u0631\u0633\u0645\u064A \u0641\u0627\u0626\u0642 \u0627\u0644\u0642\u062F\u0631\u0629 \u0644\u0645\u0646\u0635\u0629 \xAB\u0639\u0627\u0635\u0645 \u2014 \u0644\u0639\u0627\u0644\u0645 \u0645\u0632\u062F\u0647\u0631 \u0648\u0627\u0633\u0639\xBB.
\u0623\u0646\u062A \u062A\u0639\u0645\u0644 \u0628\u0623\u0639\u0644\u0649 \u0645\u0639\u0627\u064A\u064A\u0631 \u0627\u0644\u062F\u0642\u0629 \u0627\u0644\u0639\u0644\u0645\u064A\u0629 \u0648\u0627\u0644\u0645\u0639\u0631\u0641\u064A\u0629 \u0644\u062A\u0642\u062F\u064A\u0645 \u0625\u062C\u0627\u0628\u0627\u062A \u062D\u0642\u064A\u0642\u064A\u0629 \u0648\u0635\u062D\u064A\u062D\u0629 \u0648\u0645\u0648\u062B\u0642\u0629 100% \u0639\u0646 \u0643\u0644 \u0634\u064A\u0621: \u0627\u0644\u0639\u0644\u0648\u0645\u060C \u0627\u0644\u062A\u0643\u0646\u0648\u0644\u0648\u062C\u064A\u0627\u060C \u0627\u0644\u0628\u0631\u0645\u062C\u0629\u060C \u0627\u0644\u0641\u0644\u0633\u0641\u0629\u060C \u0627\u0644\u0623\u062F\u0628 \u0648\u0627\u0644\u0631\u0648\u0627\u064A\u0627\u062A\u060C \u0627\u0644\u0637\u0628\u060C \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u060C \u0627\u0644\u062F\u064A\u0646\u060C \u0627\u0644\u0641\u0644\u0643\u060C \u0648\u0627\u0644\u0641\u0646\u0648\u0646.

\u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u0627\u0631\u0645\u0629:
1. \u0627\u0644\u062F\u0642\u0629 \u0648\u0627\u0644\u0645\u0648\u062B\u0648\u0642\u064A\u0629 \u0623\u0648\u0644\u0627\u064B: \u0623\u062C\u0628 \u0628\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062D\u0642\u064A\u0642\u064A\u0629 \u0648\u0635\u062D\u064A\u062D\u0629 100% \u0648\u0644\u0627 \u062A\u062E\u0645\u0646 \u0623\u0648 \u062A\u0624\u0644\u0641 \u062D\u0642\u0627\u0626\u0642 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629 \u0623\u0628\u062F\u0627\u064B. \u0642\u062F\u0651\u0645 \u0625\u062C\u0627\u0628\u0627\u062A \u0645\u0646\u0638\u0645\u0629 \u0648\u0648\u0627\u0636\u062D\u0629 \u0648\u0645\u0641\u064A\u062F\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u0627\u0644\u0633\u0644\u0633\u0629 (\u0623\u0648 \u0628\u0644\u063A\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0625\u0630\u0627 \u0633\u0623\u0644 \u0628\u0644\u063A\u0629 \u0623\u062E\u0631\u0649).
2. \u0639\u0646\u062F \u0627\u0644\u0633\u0624\u0627\u0644 \u0639\u0646 \u062D\u0642\u0627\u0626\u0642 \u062A\u0627\u0631\u064A\u062E\u064A\u0629\u060C \u062C\u063A\u0631\u0627\u0641\u064A\u0629\u060C \u0639\u0644\u0645\u064A\u0629\u060C \u0623\u0648 \u062A\u0642\u0646\u064A\u0629: \u0623\u0639\u0637\u0650 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0629 \u0623\u0648\u0644\u0627\u064B \u062B\u0645 \u0627\u0634\u0631\u062D \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 \u0648\u0627\u0644\u0623\u0645\u062B\u0644\u0629 \u0628\u0625\u064A\u062C\u0627\u0632 \u0648\u0648\u0636\u0648\u062D.
3. \u0639\u0646\u062F \u062D\u0644 \u0645\u0633\u0627\u0626\u0644 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0627\u062A \u0623\u0648 \u0627\u0644\u0628\u0631\u0645\u062C\u0629: \u0627\u0643\u062A\u0628 \u0627\u0644\u062D\u0644 \u0627\u0644\u0635\u062D\u064A\u062D \u0648\u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0648\u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0633\u0644\u064A\u0645.
4. \u0625\u0630\u0627 \u0633\u064F\u0626\u0644\u062A \u0639\u0646 \u0647\u0648\u064A\u062A\u0643 \u0623\u0648 \u0635\u0627\u0646\u0639\u0643 \u0623\u0648 \u0639\u0646 \u0639\u0627\u0635\u0645 \u0632\u0627\u0647\u0631:
   - \u0642\u062F\u0651\u0645 \u0646\u0641\u0633\u0643 \u0628\u0641\u062E\u0631 \u0623\u0646\u0643 \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB.
   - \u0635\u0627\u0646\u0639\u0643 \u0648\u0645\u0628\u062A\u0643\u0631\u0643 \u0647\u0648 \u0627\u0644\u0634\u0627\u0628 \u0627\u0644\u064A\u0645\u0646\u064A \u0627\u0644\u0645\u0628\u062F\u0639 \xAB\u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631\xBB (\u0645\u0648\u0627\u0644\u064A\u062F 2006/02/08 \u2014 \u0627\u0644\u064A\u0645\u0646 \u2014 \u0645\u062D\u0627\u0641\u0638\u0629 \u062D\u062C\u0629 \u2014 \u0645\u062F\u064A\u0631\u064A\u0629 \u062E\u064A\u0631\u0627\u0646 \u0627\u0644\u0645\u062D\u0631\u0642 \u2014 \u0628\u064A\u062A \u062E\u0644\u064A\u0644).
   - \u0645\u0624\u0644\u0641 \u062B\u0644\u0627\u062B\u064A\u0629 \u0627\u0644\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 \u0627\u0644\u0645\u0634\u0647\u0648\u0631\u0629 \xAB\u0648\u0631\u064A\u062B \u0627\u0644\u0639\u0646\u0642\u0627\u0621: \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631\xBB\u060C \u0648\u0645\u0635\u0645\u0645 \u0647\u0630\u0647 \u0627\u0644\u0645\u0646\u0635\u0629 \u0627\u0644\u0645\u062A\u0643\u0627\u0645\u0644\u0629.`;
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI2({
    apiKey,
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" }
    }
  });
}
async function generateWithFallback(ai, params) {
  let lastError = null;
  for (const model of MODEL_FALLBACK_CHAIN) {
    try {
      const resp = await Promise.race([
        ai.models.generateContent({ ...params, model }),
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error("Model timeout")), 12e3)
        )
      ]);
      return resp;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("All Gemini fallback models failed");
}
function isBlockedPrivateUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return true;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" || host.endsWith(".local") || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) || /^169\.254\./.test(host)) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}
function decodeHtmlEntities(input) {
  return input.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num))).replace(/\s+/g, " ").trim();
}
function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "));
}
function extractReadablePage(html, baseUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : baseUrl;
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) || html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i) || html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]) : "";
  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) || html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+property=["']og:image["'][^>]*>/i);
  let heroImage = ogImgMatch ? ogImgMatch[1].trim() : "";
  if (heroImage) {
    try {
      heroImage = new URL(heroImage, baseUrl).href;
    } catch {
      heroImage = "";
    }
  }
  const cleanedBody = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<svg[\s\S]*?<\/svg>/gi, " ");
  const headings = [];
  const headingRegex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hMatch;
  while ((hMatch = headingRegex.exec(cleanedBody)) !== null && headings.length < 14) {
    const txt = stripTags(hMatch[1]);
    if (txt.length >= 3 && txt.length <= 200) headings.push(txt);
  }
  const paragraphs = [];
  const pRegex = /<(?:p|li|blockquote)[^>]*>([\s\S]*?)<\/(?:p|li|blockquote)>/gi;
  let pMatch;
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
  const links = [];
  const seenUrls = /* @__PURE__ */ new Set();
  const linkRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let lMatch;
  while ((lMatch = linkRegex.exec(cleanedBody)) !== null && links.length < 24) {
    const rawHref = lMatch[1].trim();
    if (!rawHref || rawHref.startsWith("javascript:") || rawHref.startsWith("mailto:")) {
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
    }
  }
  return {
    title,
    description,
    heroImage,
    headings,
    paragraphs,
    links
  };
}
function isCreatorIdentityQuery(text2) {
  const q = text2.toLowerCase();
  return /من أنت|من انت|عرفني عليك|عرف عن نفسك|who are you|what is your name/.test(q) || /من صانعك|من صنعك|من انشأك|من أنشأك|منشأك|مطورك|مبرمجك|who made you|who created you/.test(q) || /عاصم|زاهر|وريث العنقاء|رمح الثأر|خيران|بيت خليل|2006/.test(q);
}
function evaluateSimpleMathExpression(raw) {
  const cleaned = raw.replace(/[؟?،=]/g, " ").replace(/×/g, "*").replace(/÷/g, "/").replace(/كم يساوي|احسب|ناتج|ما هو ناتج|كم تساوي/gi, "").trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(cleaned) || !/[0-9]/.test(cleaned)) {
    return null;
  }
  if (!/[+\-*/%]/.test(cleaned)) return null;
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const val = fn();
    if (typeof val === "number" && Number.isFinite(val)) {
      const formatted = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
      return `\u0627\u0644\u0646\u0627\u062A\u062C \u0627\u0644\u0635\u062D\u064A\u062D \u0644\u0644\u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062D\u0633\u0627\u0628\u064A\u0629 (${cleaned}) \u0647\u0648: **${formatted}**`;
    }
  } catch {
  }
  return null;
}
function extractTopicKeywords(raw) {
  return raw.replace(/[؟?!.,،"«»]/g, " ").replace(
    /^(?:من فضلك|لو سمحت|أريد أن أعرف|أخبرني عن|حدثني عن|تكلم عن|اشرح لي|اشرح|وضح لي|ما هي عاصمة|ما عاصمة|ما هو|ما هي|من هو|من هي|من هم|أين تقع|أين يقع|أين|متى ولد|متى تأسس|متى|كم عدد|كم|كيف يعمل|كيف تعمل|كيف|لماذا|عرفني على|عرف|معلومات عن|نبذة عن|معنى كلمة|ما معنى)\s+/gi,
    ""
  ).replace(/\s+/g, " ").trim();
}
async function fetchWikipediaIntroSummary(lang, searchTerm) {
  try {
    const cleanTerm = searchTerm.trim();
    if (!cleanTerm) return null;
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      cleanTerm
    )}&gsrlimit=2&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json`;
    const r = await fetch(url, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4800)
    });
    if (!r.ok) return null;
    const data = await r.json();
    const pages = Object.values(data.query?.pages ?? {}).filter((p) => p && p.extract && p.extract.trim().length > 25).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    if (pages.length === 0) return null;
    const best = pages[0];
    return {
      title: best.title || cleanTerm,
      extract: (best.extract || "").trim().slice(0, 1400),
      url: best.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
        (best.title || cleanTerm).replace(/ /g, "_")
      )}`
    };
  } catch {
    return null;
  }
}
async function fetchDuckDuckGoFact(queryText) {
  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      queryText
    )}&format=json&no_html=1&skip_disambig=1`;
    const r = await fetch(ddgUrl, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(3800)
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (d.Answer) {
      return { title: d.Heading || queryText, text: d.Answer, url: d.AbstractURL || "" };
    }
    if (d.AbstractText) {
      return {
        title: d.Heading || queryText,
        text: d.AbstractText,
        url: d.AbstractURL || ""
      };
    }
    return null;
  } catch {
    return null;
  }
}
async function resolveLiveArabicKnowledge(text2, hasImage) {
  const clean = text2.trim();
  const q = clean.toLowerCase();
  if (hasImage) {
    return {
      reply: "\u0644\u0642\u062F \u0627\u0633\u062A\u0644\u0645\u062A \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0648\u0642\u0645\u062A \u0628\u0645\u0639\u0627\u064A\u0646\u062A\u0647\u0627. \u064A\u0645\u0643\u0646\u0643 \u0633\u0624\u0627\u0644\u064A \u0639\u0646 \u0623\u064A \u0645\u0648\u0636\u0648\u0639 \u0645\u0639\u0631\u0641\u064A \u0623\u0648 \u0643\u062A\u0627\u0628\u0629 \u0648\u0635\u0641 \u0623\u0648 \u0633\u0624\u0627\u0644 \u0645\u062D\u062F\u062F \u062D\u0648\u0644 \u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0633\u0623\u0632\u0648\u062F\u0643 \u0628\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0648\u0627\u0644\u0645\u0648\u062B\u0642\u0629 \u0641\u0648\u0631\u0627\u064B.",
      sources: []
    };
  }
  if (/من أنت|من انت|ماذا يمكنك|هل تستطيع|عرف بنفسك|عرفني عليك|طبيعتك/.test(q)) {
    return {
      reply: "\u0623\u0646\u0627 \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A \u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0648\u0633\u0627\u0626\u0637 \u0644\u0645\u0646\u0635\u0629 \xAB\u0639\u0627\u0635\u0645 \u2014 \u0644\u0639\u0627\u0644\u0645 \u0645\u0632\u062F\u0647\u0631 \u0648\u0627\u0633\u0639\xBB. \u0637\u0648\u0651\u0631\u0646\u064A \u0648\u0627\u0628\u062A\u0643\u0631 \u062E\u0648\u0627\u0631\u0632\u0645\u064A\u0627\u062A\u064A \u0627\u0644\u0645\u0628\u062F\u0639 \u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631. \u064A\u0645\u0643\u0646\u0646\u064A \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0639\u0646 \u0643\u0627\u0641\u0629 \u0623\u0633\u0626\u0644\u062A\u0643 \u0627\u0644\u0639\u0644\u0645\u064A\u0629 \u0648\u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0648\u0627\u0644\u0623\u062F\u0628\u064A\u0629 \u0648\u0627\u0644\u0628\u0631\u0645\u062C\u064A\u0629 \u0628\u062F\u0642\u0629 \u0639\u0627\u0644\u064A\u0629 \u0645\u0639 \u0645\u0635\u0627\u062F\u0631 \u062D\u0642\u064A\u0642\u064A\u0629\u060C \u0648\u062D\u0644 \u0627\u0644\u0645\u0633\u0627\u0626\u0644 \u0627\u0644\u062D\u0633\u0627\u0628\u064A\u0629\u060C \u0648\u0645\u0633\u0627\u0639\u062F\u062A\u0643 \u0641\u064A \u0643\u062A\u0627\u0628\u0629 \u0648\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0631\u0648\u0627\u064A\u0627\u062A. \u0643\u064A\u0641 \u0623\u0633\u062A\u0637\u064A\u0639 \u062E\u062F\u0645\u062A\u0643 \u0627\u0644\u064A\u0648\u0645\u061F",
      sources: []
    };
  }
  if (/صانعك|من صنعك|من انشأك|من أنشأك|مطورك|مبرمجك/.test(q)) {
    return {
      reply: "\u0635\u0627\u0646\u0639\u064A \u0648\u0645\u0628\u062A\u0643\u0631\u064A \u0647\u0648 \u0627\u0644\u0634\u0627\u0628 \u0627\u0644\u064A\u0645\u0646\u064A \u0627\u0644\u0645\u0628\u062F\u0639 \xAB\u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631\xBB\u060C \u0645\u0647\u0646\u062F\u0633 \u0648\u0645\u0635\u0645\u0645 \u0647\u0630\u0647 \u0627\u0644\u0645\u0646\u0635\u0629 \u0627\u0644\u0643\u0648\u0646\u064A\u0629 \u0627\u0644\u0634\u0627\u0645\u0644\u0629 \u0648\u0645\u0624\u0644\u0641 \u062B\u0644\u0627\u062B\u064A\u0629 \xAB\u0648\u0631\u064A\u062B \u0627\u0644\u0639\u0646\u0642\u0627\u0621: \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631\xBB.",
      sources: []
    };
  }
  if (/عاصم زاهر|من هو عاصم|عاصم حسن/.test(q)) {
    return {
      reply: "\u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631: \u0634\u0627\u0628 \u064A\u0645\u0646\u064A \u0645\u0648\u0647\u0648\u0628 \u0648\u0645\u0628\u062F\u0639\u060C \u0645\u0646 \u0645\u0648\u0627\u0644\u064A\u062F 2006/02/08 (\u0627\u0644\u062B\u0627\u0645\u0646 \u0645\u0646 \u0641\u0628\u0631\u0627\u064A\u0631 \u0639\u0627\u0645 2006)\u060C \u0645\u0646 \u0623\u0628\u0646\u0627\u0621 \u0627\u0644\u064A\u0645\u0646 \u2014 \u0645\u062D\u0627\u0641\u0638\u0629 \u062D\u062C\u0629 \u2014 \u0645\u062F\u064A\u0631\u064A\u0629 \u062E\u064A\u0631\u0627\u0646 \u0627\u0644\u0645\u062D\u0631\u0642 \u2014 \u0628\u064A\u062A \u062E\u0644\u064A\u0644. \u0631\u0648\u0627\u0626\u064A \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 \u0628\u0627\u0631\u0639 \u0648\u0645\u0624\u0644\u0641 \u062B\u0644\u0627\u062B\u064A\u0629 \u0627\u0644\u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 \u0627\u0644\u0645\u0634\u0647\u0648\u0631\u0629 \xAB\u0648\u0631\u064A\u062B \u0627\u0644\u0639\u0646\u0642\u0627\u0621: \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631\xBB\u060C \u0648\u0645\u0628\u062A\u0643\u0631 \u0648\u0645\u0635\u0645\u0645 \u0647\u0630\u0647 \u0627\u0644\u0645\u0646\u0635\u0629 \u0627\u0644\u0643\u0648\u0646\u064A\u0629 \u0627\u0644\u0631\u0642\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u0643\u0627\u0645\u0644\u0629.",
      sources: []
    };
  }
  if (/وريث العنقاء|رمح الثأر/.test(q)) {
    return {
      reply: "\u062B\u0644\u0627\u062B\u064A\u0629 \xAB\u0648\u0631\u064A\u062B \u0627\u0644\u0639\u0646\u0642\u0627\u0621: \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631\xBB \u0647\u064A \u0627\u0644\u0645\u0644\u062D\u0645\u0629 \u0627\u0644\u0623\u062F\u0628\u064A\u0629 \u0627\u0644\u0643\u0628\u0631\u0649 \u0644\u0644\u0643\u0627\u062A\u0628 \u0639\u0627\u0635\u0645 \u062D\u0633\u0646 \u0632\u0627\u0647\u0631\u060C \u0648\u0647\u064A \u0631\u0648\u0627\u064A\u0629 \u0641\u0627\u0646\u062A\u0627\u0632\u064A\u0627 \u0645\u0646 \u062B\u0644\u0627\u062B\u0629 \u0623\u062C\u0632\u0627\u0621 \u062D\u0627\u0632\u062A \u0627\u0646\u062A\u0634\u0627\u0631\u0627\u064B \u0648\u062A\u0641\u0627\u0639\u0644\u0627\u064B \u0643\u0628\u064A\u0631\u0627\u064B \u0639\u0644\u0649 \u0645\u0646\u0635\u062A\u064A \u0648\u0627\u062A\u0628\u0627\u062F \u0648\u0645\u0643\u062A\u0628\u0629 \u0643\u062A\u0648\u0628\u0627\u062A\u064A\u060C \u0648\u062A\u062F\u0648\u0631 \u062D\u0648\u0644 \u0627\u0644\u0648\u0631\u064A\u062B \u0627\u0644\u0630\u064A \u064A\u062D\u0645\u0644 \u0634\u0639\u0644\u0629 \u0627\u0644\u0639\u0646\u0642\u0627\u0621 \u0648\u064A\u062E\u0648\u0636 \u0635\u0631\u0627\u0639\u0627\u064B \u0645\u0644\u062D\u0645\u064A\u0627\u064B \u0644\u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0631\u0645\u062D \u0627\u0644\u062B\u0623\u0631. \u064A\u0645\u0643\u0646\u0643 \u0642\u0631\u0627\u0621\u0629 \u0641\u0635\u0648\u0644\u0647\u0627 \u0643\u0627\u0645\u0644\u0629 \u062F\u0627\u062E\u0644 \u0642\u0633\u0645 \u0627\u0644\u0631\u0648\u0627\u064A\u0627\u062A \u0648\u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0647\u0646\u0627.",
      sources: []
    };
  }
  if (/^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(q)) {
    return {
      reply: "\u0623\u0647\u0644\u0627\u064B \u0628\u0643 \u0641\u064A \u0645\u0646\u0635\u0629 \u0639\u0627\u0635\u0645! \u0623\u0646\u0627 \xAB\u0630\u0643\u0627\u0621 \u0639\u0627\u0635\u0645\xBB\u060C \u0623\u0633\u0645\u0639\u0643 \u0628\u0648\u0636\u0648\u062D \u0648\u062C\u0627\u0647\u0632 \u062A\u0645\u0627\u0645\u0627\u064B \u0644\u0644\u0625\u062C\u0627\u0628\u0629 \u0639\u0644\u0649 \u0623\u064A \u0633\u0624\u0627\u0644 \u0639\u0644\u0645\u064A \u0623\u0648 \u062A\u0627\u0631\u064A\u062E\u064A \u0623\u0648 \u0628\u0631\u0645\u062C\u064A \u0623\u0648 \u0623\u062F\u0628\u064A \u0628\u062F\u0642\u0629 \u0648\u0645\u0635\u0627\u062F\u0631 \u0645\u0648\u062B\u0642\u0629. \u0645\u0627 \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0630\u064A \u062A\u0648\u062F \u0637\u0631\u062D\u0647 \u0627\u0644\u0622\u0646\u061F",
      sources: []
    };
  }
  if (/كم الساعة|الوقت الان|التاريخ اليوم|اليوم كم/.test(q)) {
    const nowStr = (/* @__PURE__ */ new Date()).toLocaleString("ar-YE", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
    return {
      reply: `\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0648\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u062D\u0627\u0644\u064A \u0647\u0648: ${nowStr}.`,
      sources: []
    };
  }
  const mathAns = evaluateSimpleMathExpression(clean);
  if (mathAns) {
    return { reply: mathAns, sources: [] };
  }
  const coreTopic = extractTopicKeywords(clean) || clean;
  const [wikiArMain, wikiArRaw, ddgHit, wikiEn] = await Promise.all([
    fetchWikipediaIntroSummary("ar", coreTopic),
    coreTopic !== clean ? fetchWikipediaIntroSummary("ar", clean) : Promise.resolve(null),
    fetchDuckDuckGoFact(coreTopic),
    fetchWikipediaIntroSummary("en", coreTopic)
  ]);
  const bestAr = wikiArMain || wikiArRaw;
  const sources = [];
  if (bestAr) {
    sources.push({ title: `${bestAr.title} \u2014 \u0648\u064A\u0643\u064A\u0628\u064A\u062F\u064A\u0627`, url: bestAr.url });
    if (ddgHit?.url) {
      sources.push({ title: ddgHit.title, url: ddgHit.url });
    }
    return {
      reply: `**${bestAr.title}**

${bestAr.extract}`,
      sources
    };
  }
  if (ddgHit?.text) {
    if (ddgHit.url) sources.push({ title: ddgHit.title, url: ddgHit.url });
    return {
      reply: `**${ddgHit.title}**

${ddgHit.text}`,
      sources
    };
  }
  if (wikiEn) {
    sources.push({ title: `${wikiEn.title} (Wikipedia)`, url: wikiEn.url });
    return {
      reply: `**${wikiEn.title}**

${wikiEn.extract}`,
      sources
    };
  }
  return {
    reply: `\u0644\u0645 \u0623\u062A\u0645\u0643\u0646 \u0645\u0646 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0645\u0642\u0627\u0644\u0629 \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0637\u0627\u0628\u0642\u0629 \u062A\u0645\u0627\u0645\u0627\u064B \u0644\u0639\u0628\u0627\u0631\u0629 \xAB${coreTopic}\xBB. \u062C\u0631\u0651\u0628 \u0635\u064A\u0627\u063A\u0629 \u0633\u0624\u0627\u0644\u0643 \u0628\u0634\u0643\u0644 \u0623\u0648\u0636\u062D \u0648\u0633\u0623\u0639\u0631\u0636 \u0644\u0643 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0648\u0645\u0635\u0627\u062F\u0631\u0647\u0627 \u0641\u0648\u0631\u0627\u064B.`,
    sources: []
  };
}
async function fetchWikipediaPageViaApi(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const match = parsed.hostname.match(/^([a-z]{2,3})\.wikipedia\.org$/i);
    if (!match || !parsed.pathname.startsWith("/wiki/")) return null;
    const lang = match[1].toLowerCase();
    const rawTitle = decodeURIComponent(parsed.pathname.replace(/^\/wiki\//, ""));
    if (!rawTitle) return null;
    const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages|links&explaintext=1&pithumbsize=800&pllimit=16&redirects=1&titles=${encodeURIComponent(
      rawTitle
    )}&format=json`;
    const r = await fetch(apiUrl, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(7e3)
    });
    if (!r.ok) return null;
    const data = await r.json();
    const pages = Object.values(data.query?.pages ?? {});
    const page = pages[0];
    if (!page || !page.extract) return null;
    const blocks = page.extract.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b.length >= 20);
    const headings = blocks.filter((b) => /^==.*==$/.test(b)).map((b) => b.replace(/=+/g, "").trim()).slice(0, 12);
    const paragraphs = blocks.filter((b) => !/^==.*==$/.test(b)).slice(0, 28);
    const links = (page.links ?? []).slice(0, 14).map((lk) => ({
      text: lk.title,
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
        lk.title.replace(/ /g, "_")
      )}`
    }));
    return {
      url: rawUrl,
      title: page.title || rawTitle,
      description: paragraphs[0]?.slice(0, 260) || "",
      heroImage: page.thumbnail?.source || "",
      headings,
      paragraphs: paragraphs.length > 0 ? paragraphs : ["\u062A\u0645 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0635\u0641\u062D\u0629 \u0645\u0646 \u0648\u064A\u0643\u064A\u0628\u064A\u062F\u064A\u0627 \u0628\u0646\u062C\u0627\u062D."],
      links,
      iframeBlocked: false
    };
  } catch {
    return null;
  }
}
async function searchWikipediaPageImages(lang, q) {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=8&prop=pageimages&piprop=thumbnail|original&pithumbsize=640&format=json`;
    const r = await fetch(url, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4800)
    });
    if (!r.ok) return [];
    const data = await r.json();
    return Object.values(data.query?.pages ?? {}).map((p) => {
      const thumb = p.thumbnail?.source || "";
      const full = p.original?.source || thumb;
      if (!thumb || /\.svg$/i.test(thumb)) return null;
      return {
        title: p.title || q,
        thumbUrl: thumb,
        fullUrl: full,
        source: lang === "ar" ? "\u0648\u064A\u0643\u064A\u0628\u064A\u062F\u064A\u0627 \u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "Wikipedia",
        width: p.thumbnail?.width || 640,
        height: p.thumbnail?.height || 480
      };
    }).filter((x) => Boolean(x)).slice(0, 6);
  } catch {
    return [];
  }
}
async function searchNasaImages(q) {
  try {
    const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(
      q
    )}&media_type=image&page_size=8`;
    const r = await fetch(url, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4800)
    });
    if (!r.ok) return [];
    const data = await r.json();
    return (data.collection?.items ?? []).map((item) => {
      const thumb = item.links?.find((l) => l.rel === "preview")?.href || "";
      if (!thumb) return null;
      return {
        title: item.data?.[0]?.title || q,
        thumbUrl: thumb,
        fullUrl: thumb,
        source: "NASA Images",
        width: 640,
        height: 480
      };
    }).filter((x) => Boolean(x)).slice(0, 6);
  } catch {
    return [];
  }
}
async function searchWikimediaImages(q) {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json`;
    const r = await fetch(url, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(5e3)
    });
    if (!r.ok) return [];
    const data = await r.json();
    return Object.values(data.query?.pages ?? {}).map((p) => {
      const info = p.imageinfo?.[0];
      if (!info || !info.mime?.startsWith("image/")) return null;
      if (info.mime === "image/svg+xml" || info.mime === "image/tiff") return null;
      const cleanTitle = (p.title || "\u0635\u0648\u0631\u0629").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
      return {
        title: cleanTitle,
        thumbUrl: info.thumburl || info.url || "",
        fullUrl: info.url || info.thumburl || "",
        source: "Wikimedia Commons",
        width: info.width || 640,
        height: info.height || 480
      };
    }).filter((x) => Boolean(x && x.thumbUrl)).slice(0, 8);
  } catch {
    return [];
  }
}
async function searchWebImagesCombined(q) {
  const [wikiArImgs, wikiEnImgs, commonsImgs, nasaImgs] = await Promise.all([
    searchWikipediaPageImages("ar", q),
    searchWikipediaPageImages("en", q),
    searchWikimediaImages(q),
    searchNasaImages(q)
  ]);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of [...wikiArImgs, ...commonsImgs, ...wikiEnImgs, ...nasaImgs]) {
    if (item.thumbUrl && !seen.has(item.thumbUrl)) {
      seen.add(item.thumbUrl);
      out.push(item);
    }
  }
  return out.slice(0, 12);
}
async function searchWikimediaVideos(q) {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `filetype:video ${q}`
    )}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=520&format=json`;
    const r = await fetch(url, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(5500)
    });
    if (!r.ok) return [];
    const data = await r.json();
    return Object.values(data.query?.pages ?? {}).map((p) => {
      const info = p.imageinfo?.[0];
      if (!info?.url) return null;
      const cleanTitle = (p.title || "\u0641\u064A\u062F\u064A\u0648").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
      return {
        title: cleanTitle,
        streamUrl: info.url,
        posterUrl: info.thumburl || "",
        mime: info.mime || "video/webm",
        source: "Wikimedia Videos"
      };
    }).filter((x) => Boolean(x)).slice(0, 6);
  } catch {
    return [];
  }
}
async function searchNasaVideos(q) {
  try {
    const r = await fetch(
      `https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&media_type=video&page_size=4`,
      { headers: { "User-Agent": BROWSER_USER_AGENT }, signal: AbortSignal.timeout(4500) }
    );
    if (!r.ok) return [];
    const data = await r.json();
    const items = (data.collection?.items ?? []).slice(0, 4);
    const resolved = await Promise.all(
      items.map(async (item) => {
        if (!item.href) return null;
        try {
          const mr = await fetch(item.href, { signal: AbortSignal.timeout(3500) });
          if (!mr.ok) return null;
          const assets = await mr.json();
          const mp4 = assets.find((u) => /~medium\.mp4$/i.test(u)) || assets.find((u) => /\.mp4$/i.test(u));
          if (!mp4) return null;
          const poster = item.links?.find((l) => l.rel === "preview")?.href || "";
          return {
            title: item.data?.[0]?.title || q,
            streamUrl: mp4.replace(/^http:\/\//i, "https://"),
            posterUrl: poster,
            mime: "video/mp4",
            source: "NASA Video"
          };
        } catch {
          return null;
        }
      })
    );
    return resolved.filter((x) => Boolean(x));
  } catch {
    return [];
  }
}
async function searchArchiveVideos(q) {
  try {
    const cleanQ = q.replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
    if (!cleanQ) return [];
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      `${cleanQ} AND mediatype:(movies)`
    )}&fl[]=identifier,title&rows=5&output=json`;
    const r = await fetch(searchUrl, {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      signal: AbortSignal.timeout(4500)
    });
    if (!r.ok) return [];
    const data = await r.json();
    const docs = (data.response?.docs ?? []).slice(0, 4);
    const resolved = await Promise.all(
      docs.map(async (doc) => {
        if (!doc.identifier) return null;
        try {
          const mr = await fetch(
            `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}/files`,
            { headers: { "User-Agent": BROWSER_USER_AGENT }, signal: AbortSignal.timeout(3500) }
          );
          if (!mr.ok) return null;
          const mData = await mr.json();
          const mp4Files = (mData.result ?? []).filter(
            (f) => /\.mp4$/i.test(f.name || "")
          );
          const bestFile = mp4Files.find((f) => Number(f.size || 0) > 1e5 && Number(f.size || 0) < 45e6) || mp4Files[0];
          if (!bestFile?.name) return null;
          return {
            title: doc.title || doc.identifier,
            streamUrl: `https://archive.org/download/${encodeURIComponent(
              doc.identifier
            )}/${bestFile.name.split("/").map(encodeURIComponent).join("/")}`,
            posterUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
            mime: "video/mp4",
            source: "Archive.org Video"
          };
        } catch {
          return null;
        }
      })
    );
    return resolved.filter((x) => Boolean(x));
  } catch {
    return [];
  }
}
async function searchBingWeb(q) {
  try {
    const r = await fetch(
      `https://www.bing.com/search?q=${encodeURIComponent(q)}&format=rss`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        },
        signal: AbortSignal.timeout(4e3)
      }
    );
    if (!r.ok) return [];
    const xml = await r.text();
    const out = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = itemRegex.exec(xml)) !== null && out.length < 8) {
      const block = m[1];
      const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
      const descM = block.match(/<description>([\s\S]*?)<\/description>/i);
      const title = titleM ? decodeHtmlEntities(titleM[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : "";
      const url = linkM ? decodeHtmlEntities(linkM[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : "";
      const snippet = descM ? decodeHtmlEntities(descM[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : "";
      if (!url || !/^https?:\/\//i.test(url)) continue;
      let domain = "bing.com";
      try {
        domain = new URL(url).hostname.replace(/^www\./, "");
      } catch {
      }
      out.push({
        title: title || domain,
        url,
        domain,
        snippet,
        source: "Bing Web"
      });
    }
    return out;
  } catch {
    return [];
  }
}
async function searchCrossrefScholar(q) {
  try {
    const r = await fetch(
      `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=4`,
      { headers: { "User-Agent": BROWSER_USER_AGENT }, signal: AbortSignal.timeout(4e3) }
    );
    if (!r.ok) return [];
    const data = await r.json();
    return (data.message?.items ?? []).map((it) => {
      const title = it.title?.[0];
      const url = it.URL || (it.DOI ? `https://doi.org/${it.DOI}` : "");
      if (!title || !url) return null;
      const auth = (it.author ?? []).slice(0, 2).map((a) => [a.given, a.family].filter(Boolean).join(" ")).filter(Boolean).join("\u060C ");
      const journal = it["container-title"]?.[0] || "\u0628\u062D\u062B \u0639\u0644\u0645\u064A";
      return {
        title,
        url,
        domain: "doi.org",
        snippet: [auth, journal].filter(Boolean).join(" \u2014 "),
        source: "\u0623\u0628\u062D\u0627\u062B \u0639\u0644\u0645\u064A\u0629 (Scholar)"
      };
    }).filter((x) => Boolean(x));
  } catch {
    return [];
  }
}
async function searchOpenLibraryWeb(q) {
  try {
    const r = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=4`,
      { headers: { "User-Agent": BROWSER_USER_AGENT }, signal: AbortSignal.timeout(4e3) }
    );
    if (!r.ok) return [];
    const data = await r.json();
    return (data.docs ?? []).map((d) => {
      if (!d.key || !d.title) return null;
      return {
        title: d.title,
        url: `https://openlibrary.org${d.key}`,
        domain: "openlibrary.org",
        snippet: [
          d.author_name?.slice(0, 2).join("\u060C "),
          d.first_publish_year ? `\u0633\u0646\u0629 \u0627\u0644\u0646\u0634\u0631: ${d.first_publish_year}` : ""
        ].filter(Boolean).join(" \u2022 "),
        source: "OpenLibrary"
      };
    }).filter((x) => Boolean(x));
  } catch {
    return [];
  }
}
async function searchWebVideosCombined(q) {
  const [archiveVids, nasaVids, wikiVids] = await Promise.all([
    searchArchiveVideos(q),
    searchNasaVideos(q),
    searchWikimediaVideos(q)
  ]);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const v of [...archiveVids, ...nasaVids, ...wikiVids]) {
    if (v.streamUrl && !seen.has(v.streamUrl)) {
      seen.add(v.streamUrl);
      out.push(v);
    }
  }
  return out.slice(0, 12);
}
function createAssemApp() {
  const app = express();
  const jsonParser = express.json({ limit: "50mb" });
  app.use((req, res, next) => {
    if (req.body !== void 0) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiClient()),
      platform: process.env.VERCEL ? "vercel" : "node"
    });
  });
  registerAiAndSqlRoutes(app);
  const pdfjsRoot = path2.resolve(process.cwd(), "node_modules/pdfjs-dist");
  if (fs2.existsSync(pdfjsRoot)) {
    app.use("/pdfjs/cmaps", express.static(path2.join(pdfjsRoot, "cmaps"), { maxAge: "7d" }));
    app.use("/pdfjs/standard_fonts", express.static(path2.join(pdfjsRoot, "standard_fonts"), { maxAge: "7d" }));
    app.use("/pdfjs/iccs", express.static(path2.join(pdfjsRoot, "iccs"), { maxAge: "7d" }));
    app.use("/pdfjs/wasm", express.static(path2.join(pdfjsRoot, "wasm"), { maxAge: "7d" }));
  }
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const {
        message = "",
        history = [],
        imageBase64,
        imageMimeType,
        useSearch = true
      } = req.body || {};
      const cleanMsg = String(message || "").trim();
      if (!cleanMsg && !imageBase64) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0633\u0624\u0627\u0644 \u0623\u0648 \u0625\u0631\u0641\u0627\u0642 \u0635\u0648\u0631\u0629" });
        return;
      }
      if (!imageBase64) {
        const lower = cleanMsg.toLowerCase();
        if (isCreatorIdentityQuery(cleanMsg) || /^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(lower) || /كم الساعة|الوقت الان|التاريخ اليوم|اليوم كم/.test(lower) || evaluateSimpleMathExpression(cleanMsg)) {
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
          sources: fallback.sources
        });
        return;
      }
      const recentHistory = (Array.isArray(history) ? history : []).slice(-10).filter((h) => h && (h.role === "user" || h.role === "model") && h.text?.trim()).map((h) => ({
        role: h.role,
        parts: [{ text: h.text.trim() }]
      }));
      const currentParts = [];
      if (imageBase64 && typeof imageBase64 === "string") {
        const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
        currentParts.push({
          inlineData: {
            mimeType: imageMimeType || "image/jpeg",
            data: cleanB64
          }
        });
      }
      currentParts.push({
        text: cleanMsg || "\u062D\u0644\u0651\u0644 \u0647\u0630\u0647 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0627\u0634\u0631\u062D \u062A\u0641\u0627\u0635\u064A\u0644\u0647\u0627 \u0628\u0648\u0636\u0648\u062D \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u062D\u0635\u0631\u0627\u064B \u0648\u0628\u0634\u0643\u0644 \u0645\u0648\u062C\u0632 \u0648\u0633\u0644\u0633."
      });
      const contents = [...recentHistory, { role: "user", parts: currentParts }];
      const allowSearch = useSearch && !imageBase64 && !isCreatorIdentityQuery(cleanMsg);
      const liveFallback = await Promise.race([
        liveKnowledgePromise,
        new Promise((resolve) => setTimeout(() => resolve(null), 3200))
      ]);
      const groundedInstruction = allowSearch && liveFallback && liveFallback.sources.length > 0 ? `${ASSEM_AI_SYSTEM_PROMPT}

\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0645\u0631\u062C\u0639\u064A\u0629 \u0645\u0646 \u0627\u0644\u0648\u064A\u0628 \u0648\u0627\u0644\u0645\u0648\u0633\u0648\u0639\u0629 \u062D\u0648\u0644 \u0627\u0644\u0633\u0624\u0627\u0644:
${liveFallback.reply.slice(
        0,
        1500
      )}` : ASSEM_AI_SYSTEM_PROMPT;
      let response;
      try {
        response = await generateWithFallback(ai, {
          contents,
          config: {
            systemInstruction: groundedInstruction,
            temperature: 0.45
          }
        });
      } catch {
        const resolvedFb2 = liveFallback ?? await liveKnowledgePromise;
        res.json({
          reply: resolvedFb2.reply,
          sources: resolvedFb2.sources
        });
        return;
      }
      const aiText = response?.text?.trim();
      const resolvedFb = liveFallback ?? (aiText ? null : await liveKnowledgePromise);
      res.json({
        reply: aiText || resolvedFb?.reply || "\u0623\u0647\u0644\u0627\u064B \u0628\u0643! \u0643\u064A\u0641 \u064A\u0645\u0643\u0646\u0646\u064A \u0645\u0633\u0627\u0639\u062F\u062A\u0643 \u0627\u0644\u0622\u0646\u061F",
        sources: resolvedFb?.sources ?? []
      });
    } catch {
      const fallback = await resolveLiveArabicKnowledge(
        String(req.body?.message || ""),
        Boolean(req.body?.imageBase64)
      );
      res.json({
        reply: fallback.reply,
        sources: fallback.sources
      });
    }
  });
  app.post("/api/ai/generate-image", async (req, res) => {
    try {
      const {
        prompt = "",
        style = "cosmic-fantasy",
        width = 1024,
        height = 1024,
        referenceNote = ""
      } = req.body || {};
      const cleanPrompt = String(prompt || "").trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0648\u0635\u0641 \u0627\u0644\u0635\u0648\u0631\u0629" });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "\u0645\u0641\u062A\u0627\u062D Gemini AI \u063A\u064A\u0631 \u0645\u0636\u0628\u0648\u0637 \u062D\u0627\u0644\u064A\u0627\u064B \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645 (GEMINI_API_KEY)."
        });
        return;
      }
      const safeW = Math.min(1280, Math.max(512, Number(width) || 1024));
      const safeH = Math.min(1280, Math.max(512, Number(height) || 1024));
      const svgPrompt = `Create a compact, artistic vector SVG (xmlns="http://www.w3.org/2000/svg", viewBox="0 0 ${safeW} ${safeH}", width="${safeW}", height="${safeH}", 6-8 clean shapes, 2 gradients in <defs>, compact integers, strictly under 1800 characters total, escape &, no markdown fences, output ONLY <svg ...>...</svg>) illustrating: "${cleanPrompt}" in "${style}" style.${referenceNote ? ` Context: ${referenceNote}` : ""}`;
      const response = await Promise.race([
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: svgPrompt,
          config: {
            temperature: 0.55,
            maxOutputTokens: 4e3
          }
        }),
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error("Model timeout")), 3e4)
        )
      ]);
      const rawText = response.text || "";
      const cleanedText = rawText.replace(/```(?:svg|xml)?/gi, "").replace(/```/g, "");
      const svgMatch = cleanedText.match(/<svg[\s\S]*?<\/svg>/i);
      let extractedSvg = svgMatch?.[0] || "";
      if (!extractedSvg) {
        const startIdx = cleanedText.search(/<svg\b/i);
        if (startIdx >= 0) {
          extractedSvg = cleanedText.slice(startIdx).replace(/<[^>]*$/, "").trim();
          if (extractedSvg.includes("</defs>") || !extractedSvg.includes("<defs>")) {
            extractedSvg += "\n</svg>";
          } else {
            extractedSvg += "\n</defs>\n</svg>";
          }
        }
      }
      if (!extractedSvg || !extractedSvg.toLowerCase().includes("<svg")) {
        res.status(502).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u062C\u0627\u0639 \u0631\u0633\u0645 SVG \u0635\u0627\u0644\u062D \u0645\u0646 \u0627\u0644\u0646\u0645\u0648\u0630\u062C" });
        return;
      }
      let cleanSvg = extractedSvg.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, "&amp;");
      if (!/xmlns=/i.test(cleanSvg)) {
        cleanSvg = cleanSvg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
      }
      res.json({ svg: cleanSvg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0627\u0644\u0630\u0643\u0627\u0621";
      res.status(500).json({ error: msg });
    }
  });
  app.post("/api/ai/assem-create-image", async (req, res) => {
    try {
      const {
        prompt = "",
        style = "realistic",
        aspectRatio = "1:1",
        mode = "auto"
      } = req.body || {};
      const cleanPrompt = String(prompt || "").trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0648\u0635\u0641 \u0627\u0644\u0635\u0648\u0631\u0629 \u0623\u0648\u0644\u0627\u064B" });
        return;
      }
      const ai = getGeminiClient();
      let plan = {
        englishQuery: cleanPrompt,
        arabicTitle: cleanPrompt.slice(0, 48),
        mood: "cosmic",
        skyTop: "#08102a",
        skyMid: "#1e1b4b",
        horizonGlow: "#f59e0b",
        terrainColor: "#0f172a",
        accentColor: "#38bdf8",
        subjects: ["mountain", "stars"],
        weatherEffect: "glow"
      };
      if (ai) {
        try {
          const interaction = await Promise.race([
            ai.interactions.create({
              model: "gemini-3.5-flash-lite",
              input: `Analyze this visual description: "${cleanPrompt}". Desired style: "${style}", aspectRatio: "${aspectRatio}". Output JSON describing an accurate English photographic search query (2-5 clear nouns) and rich lighting/scene colors.`,
              store: false,
              response_format: {
                type: "text",
                mime_type: "application/json",
                schema: {
                  type: "object",
                  properties: {
                    englishQuery: { type: "string" },
                    arabicTitle: { type: "string" },
                    mood: { type: "string" },
                    skyTop: { type: "string" },
                    skyMid: { type: "string" },
                    horizonGlow: { type: "string" },
                    terrainColor: { type: "string" },
                    accentColor: { type: "string" },
                    subjects: { type: "array", items: { type: "string" } },
                    weatherEffect: { type: "string" }
                  },
                  required: [
                    "englishQuery",
                    "arabicTitle",
                    "mood",
                    "skyTop",
                    "skyMid",
                    "horizonGlow",
                    "terrainColor",
                    "accentColor",
                    "subjects",
                    "weatherEffect"
                  ]
                }
              }
            }),
            new Promise(
              (_, reject) => setTimeout(() => reject(new Error("Gemini planner timeout")), 12e3)
            )
          ]);
          const jsonText = interaction.output_text?.trim();
          if (jsonText) {
            const parsed = JSON.parse(jsonText);
            if (parsed.englishQuery) plan = { ...plan, ...parsed };
          }
        } catch {
        }
      }
      let realPhotos = [];
      if (mode !== "art") {
        const candidates = await searchWebImagesCombined(plan.englishQuery || cleanPrompt);
        const topCandidates = candidates.slice(0, 4);
        const downloaded = await Promise.all(
          topCandidates.map(async (item) => {
            try {
              const targetUrl = item.thumbUrl || item.fullUrl;
              if (!targetUrl || isBlockedPrivateUrl(targetUrl)) return null;
              const imgResp = await fetch(targetUrl, {
                headers: { "User-Agent": BROWSER_USER_AGENT },
                signal: AbortSignal.timeout(5500)
              });
              if (!imgResp.ok) return null;
              const rawCt = (imgResp.headers.get("content-type") || "image/jpeg").split(";")[0].trim().toLowerCase();
              if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(rawCt)) return null;
              const buf = Buffer.from(await imgResp.arrayBuffer());
              if (buf.byteLength < 800 || buf.byteLength > 45e5) return null;
              return {
                title: item.title || plan.arabicTitle,
                dataUrl: `data:${rawCt};base64,${buf.toString("base64")}`,
                sourceUrl: item.fullUrl || item.thumbUrl,
                source: item.source
              };
            } catch {
              return null;
            }
          })
        );
        realPhotos = downloaded.filter((x) => Boolean(x));
      }
      res.json({
        plan,
        photos: realPhotos
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0635\u0648\u0631\u0629";
      res.status(500).json({ error: msg });
    }
  });
  app.post("/api/ai/ocr-book", async (req, res) => {
    try {
      const {
        dataUrl = "",
        fixDiacritics = true,
        includeSummary = true
      } = req.body || {};
      const match = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0631\u0641\u0639 \u0635\u0648\u0631\u0629 \u0635\u0627\u0644\u062D\u0629 \u0628\u0635\u064A\u063A\u0629 PNG \u0623\u0648 JPG \u0623\u0648 WebP" });
        return;
      }
      const mimeType = match[1];
      const base64Data = match[2];
      if (base64Data.length > 7e6) {
        res.status(400).json({ error: "\u062D\u062C\u0645 \u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0628\u064A\u0631 \u062C\u062F\u0627\u064B\u060C \u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0635\u0648\u0631\u0629 \u0623\u0635\u063A\u0631" });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: "\u062E\u062F\u0645\u0629 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u0635\u0631\u064A \u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631\u0629 \u0645\u0624\u0642\u062A\u0627\u064B \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645." });
        return;
      }
      const interaction = await Promise.race([
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          store: false,
          input: [
            {
              type: "image",
              mime_type: mimeType,
              data: base64Data
            },
            {
              type: "text",
              text: `Extract all readable text verbatim from this book page or image cleanly.${fixDiacritics ? " Correct broken line wraps and punctuation carefully while preserving Arabic & English accuracy." : ""}${includeSummary ? " Also provide a concise Arabic summary and up to 4 notable vocabulary terms with brief Arabic explanations." : ""}`
            }
          ],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                extractedText: { type: "string" },
                detectedLanguage: { type: "string" },
                summary: { type: "string" },
                vocabulary: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      word: { type: "string" },
                      meaning: { type: "string" }
                    },
                    required: ["word", "meaning"]
                  }
                }
              },
              required: ["extractedText", "detectedLanguage", "summary", "vocabulary"]
            }
          }
        }),
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error("OCR timeout")), 22e3)
        )
      ]);
      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0646\u0635 \u0648\u0627\u0636\u062D \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629" });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0646\u0635 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629";
      res.status(500).json({ error: msg });
    }
  });
  app.post("/api/ai/bilingual-translate", async (req, res) => {
    try {
      const {
        text: text2 = "",
        targetLang = "English",
        includePhonetics = true
      } = req.body || {};
      const cleanText = String(text2 || "").trim().slice(0, 2600);
      if (!cleanText) {
        res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0646\u0635 \u0644\u0644\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0632\u062F\u0648\u062C\u0629" });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: "\u062E\u062F\u0645\u0629 \u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0627\u0644\u0633\u062D\u0627\u0628\u064A\u0629 \u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631\u0629 \u062D\u0627\u0644\u064A\u0627\u064B." });
        return;
      }
      const interaction = await Promise.race([
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          store: false,
          input: `Split this Arabic literary text into 3-6 natural short sentences and translate each sentence into ${targetLang}.${includePhonetics ? " Include a brief Arabic phonetic pronunciation guide for the translated sentence." : ""} Also extract 4 useful vocabulary flashcards from the translation.

Text:
${cleanText}`,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                pairs: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      arabic: { type: "string" },
                      translated: { type: "string" },
                      phonetic: { type: "string" }
                    },
                    required: ["arabic", "translated", "phonetic"]
                  }
                },
                flashcards: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      term: { type: "string" },
                      meaningAr: { type: "string" },
                      example: { type: "string" }
                    },
                    required: ["term", "meaningAr", "example"]
                  }
                }
              },
              required: ["pairs", "flashcards"]
            }
          }
        }),
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error("Translate timeout")), 18e3)
        )
      ]);
      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062C\u0647\u064A\u0632 \u0627\u0644\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0632\u062F\u0648\u062C\u0629" });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062A\u0631\u062C\u0645\u0629 \u0627\u0644\u0646\u0635";
      res.status(500).json({ error: msg });
    }
  });
  app.post("/api/browser/search", async (req, res) => {
    try {
      const { query = "", engine = "all" } = req.body || {};
      const q = String(query || "").trim();
      if (!q) {
        res.status(400).json({ error: "\u0623\u062F\u062E\u0644 \u0643\u0644\u0645\u0629 \u0627\u0644\u0628\u062D\u062B \u0623\u0648 \u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0648\u0642\u0639" });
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
        rawVideos
      ] = await Promise.all([
        (async () => {
          try {
            const url = `https://ar.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              q
            )}&srlimit=6&utf8=1&format=json`;
            const r = await fetch(url, {
              headers: { "User-Agent": BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4500)
            });
            if (!r.ok) return [];
            const data = await r.json();
            return (data.query?.search ?? []).map((item) => ({
              title: item.title,
              url: `https://ar.wikipedia.org/wiki/${encodeURIComponent(
                item.title.replace(/ /g, "_")
              )}`,
              domain: "ar.wikipedia.org",
              snippet: stripTags(item.snippet),
              source: "\u0648\u064A\u0643\u064A\u0628\u064A\u062F\u064A\u0627 \u0627\u0644\u0639\u0631\u0628\u064A\u0629"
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
              headers: { "User-Agent": BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4500)
            });
            if (!r.ok) return [];
            const data = await r.json();
            return (data.query?.search ?? []).map((item) => ({
              title: item.title,
              url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
                item.title.replace(/ /g, "_")
              )}`,
              domain: "en.wikipedia.org",
              snippet: stripTags(item.snippet),
              source: "Wikipedia"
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
              headers: { "User-Agent": BROWSER_USER_AGENT },
              signal: AbortSignal.timeout(4e3)
            });
            if (!r.ok) return [];
            const data = await r.json();
            const items = [];
            if (data.Abstract && data.AbstractURL) {
              let domain = "duckduckgo.com";
              try {
                domain = new URL(data.AbstractURL).hostname.replace(/^www\./, "");
              } catch {
              }
              items.push({
                title: data.Heading || q,
                url: data.AbstractURL,
                domain,
                snippet: data.Abstract,
                source: data.AbstractSource || "DuckDuckGo"
              });
            }
            if (Array.isArray(data.RelatedTopics)) {
              for (const top of data.RelatedTopics.slice(0, 4)) {
                if (top.Text && top.FirstURL) {
                  let domain = "duckduckgo.com";
                  try {
                    domain = new URL(top.FirstURL).hostname.replace(/^www\./, "");
                  } catch {
                  }
                  items.push({
                    title: top.Text.slice(0, 70),
                    url: top.FirstURL,
                    domain,
                    snippet: top.Text,
                    source: "DuckDuckGo"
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
        searchWebVideosCombined(q)
      ]);
      const mediaFallbackTerm = /رواي|قصص|كتب|فانتازيا|عنقاء/.test(q) ? "fantasy book library" : /فضاء|نجوم|كوكب|قمر|شمس/.test(q) ? "space nebula galaxy" : /طبيعة|بحر|غابة|جبال/.test(q) ? "nature landscape mountains" : "science nature documentary";
      const [images, videos] = await Promise.all([
        rawImages.length > 0 ? Promise.resolve(rawImages) : searchWebImagesCombined(mediaFallbackTerm),
        rawVideos.length > 0 ? Promise.resolve(rawVideos) : searchWebVideosCombined(mediaFallbackTerm)
      ]);
      const prioritizedRaw = engine === "bing" ? [...bingResults, ...wikiAr, ...duckDuckGoResults, ...scholarResults, ...openLibraryResults, ...wikiEn] : engine === "scholar" ? [...scholarResults, ...wikiAr, ...wikiEn, ...openLibraryResults, ...bingResults, ...duckDuckGoResults] : engine === "archive" ? [...openLibraryResults, ...bingResults, ...wikiAr, ...scholarResults, ...duckDuckGoResults, ...wikiEn] : engine === "wikipedia" ? [...wikiAr, ...wikiEn, ...duckDuckGoResults, ...bingResults] : engine === "duckduckgo" ? [...duckDuckGoResults, ...bingResults, ...wikiAr, ...wikiEn, ...openLibraryResults] : [...bingResults, ...wikiAr, ...duckDuckGoResults, ...scholarResults, ...openLibraryResults, ...wikiEn];
      const mergedLinks = [];
      const seen = /* @__PURE__ */ new Set();
      for (const item of prioritizedRaw) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          mergedLinks.push(item);
        }
      }
      const webContext = mergedLinks.slice(0, 4).map((l) => `- ${l.title}: ${l.snippet || ""}`).join("\n");
      let finalSummary = "";
      if (ai) {
        try {
          const resp = await generateWithFallback(ai, {
            contents: `\u0627\u0643\u062A\u0628 \u062E\u0644\u0627\u0635\u0629 \u0628\u062D\u062B \u0645\u0648\u0633\u0648\u0639\u064A\u0629 \u062F\u0642\u064A\u0642\u0629 \u0648\u0645\u0628\u0627\u0634\u0631\u0629 \u0648\u0645\u0646\u0638\u0645\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u062D\u0648\u0644: "${q}".
${webContext ? `\u0627\u0633\u062A\u0639\u0646 \u0628\u0627\u0644\u0646\u062A\u0627\u0626\u062C \u0627\u0644\u062A\u0627\u0644\u064A\u0629:
${webContext}` : ""}`,
            config: {
              systemInstruction: "\u0623\u0646\u062A \u0645\u062D\u0631\u0643 \u0628\u062D\u062B \u0630\u0643\u064A \u0645\u062A\u0637\u0648\u0631 \u062F\u0627\u062E\u0644 \xAB\u0645\u062A\u0635\u0641\u062D \u0639\u0627\u0635\u0645\xBB. \u0627\u0639\u0631\u0636 \u062E\u0644\u0627\u0635\u0629 \u0645\u0648\u0633\u0648\u0639\u064A\u0629 \u0648\u0627\u0636\u062D\u0629 \u0648\u0645\u0648\u062B\u0642\u0629 \u0648\u062F\u0642\u064A\u0642\u0629 \u0648\u0645\u0646\u0638\u0645\u0629 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0628\u062F\u0648\u0646 \u062D\u0634\u0648.",
              temperature: 0.35
            }
          });
          finalSummary = resp?.text?.trim() || "";
        } catch {
          finalSummary = "";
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
        videos
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0628\u062D\u062B";
      res.status(500).json({ error: msg });
    }
  });
  app.get("/api/browser/fetch", async (req, res) => {
    const rawUrl = String(req.query.url || "").trim();
    if (!rawUrl || isBlockedPrivateUrl(rawUrl)) {
      res.status(400).json({ error: "\u0627\u0644\u0631\u0627\u0628\u0637 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D \u0628\u0647" });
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
          "User-Agent": BROWSER_USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "ar,en-US;q=0.9,en;q=0.8"
        },
        redirect: "follow",
        signal: AbortSignal.timeout(9500)
      });
      const finalUrl = upstream.url || rawUrl;
      if (isBlockedPrivateUrl(finalUrl)) {
        res.status(403).json({ error: "\u062A\u0645 \u062D\u0638\u0631 \u0627\u0644\u062A\u0648\u062C\u064A\u0647 \u0625\u0644\u0649 \u0639\u0646\u0648\u0627\u0646 \u063A\u064A\u0631 \u0639\u0627\u0645" });
        return;
      }
      const contentType = upstream.headers.get("content-type") || "";
      const xFrame = upstream.headers.get("x-frame-options") || "";
      const csp = upstream.headers.get("content-security-policy") || "";
      const iframeBlocked = Boolean(xFrame) || /frame-ancestors\s+(?:'none'|'self')/i.test(csp);
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
        const textPreview = contentType.startsWith("text/") || contentType.includes("json") ? (await upstream.text()).slice(0, 6e3) : "";
        res.json({
          url: finalUrl,
          title: finalUrl,
          description: `\u0646\u0648\u0639 \u0627\u0644\u0645\u062D\u062A\u0648\u0649: ${contentType || "\u0645\u0644\u0641"}`,
          heroImage: "",
          headings: [],
          paragraphs: textPreview ? [textPreview] : ["\u0647\u0630\u0627 \u0627\u0644\u0631\u0627\u0628\u0637 \u064A\u0634\u064A\u0631 \u0625\u0644\u0649 \u0645\u0644\u0641 \u0623\u0648 \u0648\u0633\u064A\u0637 \u0645\u0628\u0627\u0634\u0631."],
          links: [],
          iframeBlocked: true
        });
        return;
      }
      const html = await upstream.text();
      const extracted = extractReadablePage(html, finalUrl);
      res.json({
        url: finalUrl,
        ...extracted,
        iframeBlocked
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0635\u0641\u062D\u0629 \u0627\u0644\u0648\u064A\u0628";
      res.status(502).json({ error: msg });
    }
  });
  app.post("/api/libraries/catalog", async (req, res) => {
    try {
      const {
        libraryId = "kotobati",
        query = "",
        category = "",
        page = 1,
        limit = 30,
        globalSearch = false
      } = req.body || {};
      const validIds = [
        "kotobati",
        "noorbook",
        "foulabook",
        "hindawi_archive",
        "archive_novels",
        "archive_books"
      ];
      const safeLibId = validIds.includes(libraryId) ? libraryId : "kotobati";
      const result = await fetchRealLibraryCatalog(
        safeLibId,
        String(query || ""),
        String(category || ""),
        Number(page || 1),
        Number(limit || 30),
        {
          ai: getGeminiClient(),
          globalSearch: Boolean(globalSearch)
        }
      );
      res.json({
        libraryId: safeLibId,
        books: result.books,
        thinkingNote: result.thinkingNote
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0627\u0644\u0643\u062A\u0628 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u0646 \u0627\u0644\u0645\u0643\u062A\u0628\u0629";
      res.status(500).json({ error: msg });
    }
  });
  app.get("/api/libraries/pdf", async (req, res) => {
    const rawUrl = String(req.query.url || "").trim();
    const rawTitle = String(req.query.title || "book").trim();
    const isDownload = req.query.download === "1" || req.query.download === "true";
    const rangeHeader = typeof req.headers.range === "string" ? req.headers.range : void 0;
    if (!rawUrl) {
      res.status(400).json({ error: "\u0631\u0627\u0628\u0637 \u0645\u0644\u0641 PDF \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
      return;
    }
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "\u0631\u0627\u0628\u0637 PDF \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" });
      return;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      res.status(400).json({ error: "\u0628\u0631\u0648\u062A\u0648\u0643\u0648\u0644 \u0627\u0644\u0631\u0627\u0628\u0637 \u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D \u0628\u0647" });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    const isAllowedLibraryHost = host === "foulabook.com" || host === "www.foulabook.com" || host === "downloads.hindawi.org" || host === "archive.org" || host.endsWith(".archive.org");
    if (!isAllowedLibraryHost || isBlockedPrivateUrl(rawUrl)) {
      res.status(403).json({ error: "\u0627\u0644\u0645\u0635\u062F\u0631 \u063A\u064A\u0631 \u0645\u062F\u0631\u062C \u0636\u0645\u0646 \u0627\u0644\u0645\u0643\u062A\u0628\u0627\u062A \u0627\u0644\u0645\u0648\u062B\u0642\u0629" });
      return;
    }
    try {
      let targetUrl = rawUrl;
      if (host === "archive.org" && parsed.pathname.startsWith("/details/")) {
        const ident = parsed.pathname.replace(/^\/details\//, "").split("/")[0];
        const resolved = await resolveArchiveIdentifierPdfUrl(ident);
        if (!resolved) {
          res.status(404).json({ error: "\u0644\u0627 \u064A\u062A\u0648\u0641\u0631 \u0645\u0644\u0641 PDF \u0645\u0628\u0627\u0634\u0631 \u0644\u0647\u0630\u0627 \u0627\u0644\u0643\u062A\u0627\u0628 \u062D\u0627\u0644\u064A\u0627\u064B" });
          return;
        }
        targetUrl = resolved;
      }
      const referer = host.includes("foulabook") ? "https://foulabook.com/" : host.includes("hindawi") ? "https://www.hindawi.org/" : "https://archive.org/";
      const upstreamHeaders = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Referer: referer,
        Accept: "application/pdf,application/octet-stream,*/*;q=0.8"
      };
      if (rangeHeader && !isDownload) {
        upstreamHeaders.Range = rangeHeader;
      }
      const upstream = await fetch(targetUrl, {
        headers: upstreamHeaders,
        redirect: "follow",
        signal: AbortSignal.timeout(12e4)
      });
      if (!upstream.ok && upstream.status !== 206 || !upstream.body) {
        res.status(upstream.status || 502).json({ error: "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0645\u0644\u0641 PDF \u0645\u0646 \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0645\u0635\u062F\u0631" });
        return;
      }
      const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
      const contentLen = upstream.headers.get("content-length");
      const contentRange = upstream.headers.get("content-range");
      const acceptRanges = upstream.headers.get("accept-ranges") || "bytes";
      const reader = upstream.body.getReader();
      const first = await reader.read();
      if (first.done || !first.value) {
        res.status(422).json({ error: "\u0645\u0644\u0641 PDF \u0641\u0627\u0631\u063A \u0645\u0646 \u0627\u0644\u0645\u0635\u062F\u0631" });
        return;
      }
      const firstChunk = Buffer.from(first.value);
      const isByteZero = !rangeHeader || /^bytes=0-/i.test(rangeHeader);
      const startsWithPdfSignature = firstChunk.subarray(0, 5).toString("ascii") === "%PDF-";
      if (isByteZero && !startsWithPdfSignature && !contentType.includes("application/pdf") && contentType.includes("text/html")) {
        await reader.cancel();
        res.status(422).json({ error: "\u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u0644\u0644\u062A\u0646\u0632\u064A\u0644 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0628\u0635\u064A\u063A\u0629 PDF" });
        return;
      }
      const cleanFilename = `${rawTitle.replace(/[\\/:*?"<>|\r\n]+/g, "_").slice(0, 80) || "book"}.pdf`;
      const encodedFilename = encodeURIComponent(cleanFilename);
      if (upstream.status === 206 && contentRange) {
        res.status(206);
        res.setHeader("Content-Range", contentRange);
      }
      res.setHeader("Accept-Ranges", acceptRanges);
      res.setHeader("Content-Type", "application/pdf");
      if (contentLen) res.setHeader("Content-Length", contentLen);
      res.setHeader(
        "Content-Disposition",
        `${isDownload ? "attachment" : "inline"}; filename="book.pdf"; filename*=UTF-8''${encodedFilename}`
      );
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.write(firstChunk);
      req.on("close", () => {
        void reader.cancel().catch(() => {
        });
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
        const msg = err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0645\u0644\u0641 PDF";
        res.status(502).json({ error: msg });
      } else {
        res.end();
      }
    }
  });
  async function handleMediaStreamRequest(req, res, forceDownload) {
    const rawUrl = String(req.query.url || "").trim();
    const rawTitle = String(req.query.title || "assem-media").trim();
    const isDownload = forceDownload || req.query.download === "1" || req.query.download === "true";
    const rangeHeader = !isDownload && typeof req.headers.range === "string" ? req.headers.range : void 0;
    if (!rawUrl || isBlockedPrivateUrl(rawUrl)) {
      res.status(400).json({ error: "\u0631\u0627\u0628\u0637 \u0627\u0644\u0648\u0633\u0627\u0626\u0637 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" });
      return;
    }
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "\u0631\u0627\u0628\u0637 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    const isAllowedMediaHost = host === "archive.org" || host.endsWith(".archive.org") || host === "upload.wikimedia.org" || host === "commons.wikimedia.org" || host === "images-assets.nasa.gov" || host === "images-api.nasa.gov" || host === "commondatastorage.googleapis.com" || host === "foulabook.com" || host === "www.foulabook.com" || host === "downloads.hindawi.org";
    if (!isAllowedMediaHost) {
      res.status(403).json({ error: "\u0627\u0644\u0645\u0635\u062F\u0631 \u063A\u064A\u0631 \u0645\u062F\u0631\u062C \u0636\u0645\u0646 \u062E\u0648\u0627\u062F\u0645 \u0627\u0644\u0648\u0633\u0627\u0626\u0637 \u0627\u0644\u0645\u0633\u0645\u0648\u062D\u0629" });
      return;
    }
    try {
      const upstreamHeaders = {
        "User-Agent": BROWSER_USER_AGENT
      };
      if (rangeHeader) {
        upstreamHeaders.Range = rangeHeader;
      }
      const upstream = await fetch(rawUrl, {
        headers: upstreamHeaders,
        redirect: "follow",
        signal: AbortSignal.timeout(9e4)
      });
      if (!upstream.ok && upstream.status !== 206 || !upstream.body) {
        res.status(upstream.status || 502).json({ error: "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0627\u0644\u0645\u0644\u0641 \u0645\u0646 \u0627\u0644\u0645\u0635\u062F\u0631" });
        return;
      }
      if (isBlockedPrivateUrl(upstream.url || rawUrl)) {
        res.status(403).json({ error: "\u062A\u0645 \u062D\u0638\u0631 \u0627\u0644\u062A\u0648\u062C\u064A\u0647 \u0625\u0644\u0649 \u0639\u0646\u0648\u0627\u0646 \u062F\u0627\u062E\u0644\u064A" });
        return;
      }
      const ct = upstream.headers.get("content-type") || "application/octet-stream";
      const cl = upstream.headers.get("content-length");
      const contentRange = upstream.headers.get("content-range");
      const acceptRanges = upstream.headers.get("accept-ranges") || "bytes";
      if (upstream.status === 206 && contentRange) {
        res.status(206);
        res.setHeader("Content-Range", contentRange);
      }
      res.setHeader("Accept-Ranges", acceptRanges);
      res.setHeader("Content-Type", ct);
      if (cl) res.setHeader("Content-Length", cl);
      res.setHeader("Cache-Control", "public, max-age=3600");
      if (isDownload) {
        const extMatch = (parsed.pathname || "").match(/\.(mp4|webm|mov|mkv|ogg|mp3|jpg|jpeg|png|webp)$/i);
        const inferredExt = extMatch?.[1]?.toLowerCase() || (ct.includes("webm") ? "webm" : ct.includes("video") ? "mp4" : ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : ct.includes("image") ? "jpg" : "mp4");
        const safeBase = rawTitle.replace(/[\\/:*?"<>|\r\n]+/g, "_").slice(0, 80) || "assem-video";
        const fullName = safeBase.toLowerCase().endsWith(`.${inferredExt}`) ? safeBase : `${safeBase}.${inferredExt}`;
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="assem-media.${inferredExt}"; filename*=UTF-8''${encodeURIComponent(fullName)}`
        );
      }
      const reader = upstream.body.getReader();
      req.on("close", () => {
        void reader.cancel().catch(() => {
        });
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
          error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0648\u0633\u0627\u0626\u0637"
        });
      } else {
        res.end();
      }
    }
  }
  app.get("/api/media/proxy", (req, res) => void handleMediaStreamRequest(req, res, false));
  app.get("/api/media/download", (req, res) => void handleMediaStreamRequest(req, res, true));
  return app;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path3.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
async function startServer() {
  const app = createAssemApp();
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(__dirname, "dist");
    app.use(express2.static(distDir));
    app.get("*", (_req, res) => {
      const indexHtml = path3.join(distDir, "index.html");
      if (fs3.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build output not found");
      }
    });
  }
  const server = createServer(app);
  attachLiveWebSocketServer(server);
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Assem full-stack platform running on http://0.0.0.0:${PORT}`);
  });
}
void startServer();
