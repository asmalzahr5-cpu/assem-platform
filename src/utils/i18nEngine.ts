import {
  findWorldLanguage,
  getLanguageDirection,
  type LanguageDirection,
} from '../data/worldLanguages';
import { auth } from '../firebase';
import { lookupBuiltInTranslation } from './i18nDictionaries';

const CACHE_PREFIX = 'assem_i18n_cache_v1_';
const ARABIC_REGEX = /[\u0600-\u06FF]/;
const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'CODE',
  'PRE',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYGON',
  'MATH',
  'TITLE',
  'HEAD',
  'META',
  'LINK',
]);

const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

type AttrName = (typeof TRANSLATABLE_ATTRS)[number];

interface TranslationState {
  activeLang: string;
  activeDir: LanguageDirection;
  observer: MutationObserver | null;
  scanTimer: number | null;
  originalTexts: WeakMap<Text, string>;
  lastWrittenTexts: WeakMap<Text, string>;
  originalAttrs: WeakMap<Element, Partial<Record<AttrName, string>>>;
  lastWrittenAttrs: WeakMap<Element, Partial<Record<AttrName, string>>>;
  caches: Map<string, Map<string, string>>;
  pendingTexts: Map<string, Set<string>>;
  inflight: Map<string, Promise<string | null>>;
  queue: Array<{ lang: string; text: string }>;
  activeWorkers: number;
  listeners: Set<(state: { lang: string; dir: LanguageDirection; translating: boolean }) => void>;
}

const state: TranslationState = {
  activeLang: 'ar',
  activeDir: 'rtl',
  observer: null,
  scanTimer: null,
  originalTexts: new WeakMap(),
  lastWrittenTexts: new WeakMap(),
  originalAttrs: new WeakMap(),
  lastWrittenAttrs: new WeakMap(),
  caches: new Map(),
  pendingTexts: new Map(),
  inflight: new Map(),
  queue: [],
  activeWorkers: 0,
  listeners: new Set(),
};

let persistTimer: number | null = null;
const dirtyCacheLangs = new Set<string>();

function emitState() {
  const translating = state.activeWorkers > 0 || state.queue.length > 0;
  state.listeners.forEach((cb) => {
    try {
      cb({ lang: state.activeLang, dir: state.activeDir, translating });
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeI18nState(
  cb: (s: { lang: string; dir: LanguageDirection; translating: boolean }) => void
): () => void {
  state.listeners.add(cb);
  cb({
    lang: state.activeLang,
    dir: state.activeDir,
    translating: state.activeWorkers > 0 || state.queue.length > 0,
  });
  return () => {
    state.listeners.delete(cb);
  };
}

export function getActiveAppLanguage(): string {
  return state.activeLang;
}

export function getActiveAppDirection(): LanguageDirection {
  return state.activeDir;
}

function getLangCache(lang: string): Map<string, string> {
  let map = state.caches.get(lang);
  if (map) return map;
  map = new Map<string, string>();
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + lang);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            map.set(k, v);
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  state.caches.set(lang, map);
  return map;
}

function scheduleCachePersist(lang: string) {
  dirtyCacheLangs.add(lang);
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    dirtyCacheLangs.forEach((code) => {
      try {
        const map = state.caches.get(code);
        if (!map) return;
        // Keep cache compact (last ~1200 entries)
        const entries = Array.from(map.entries()).slice(-1200);
        const obj: Record<string, string> = {};
        for (const [k, v] of entries) obj[k] = v;
        localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(obj));
      } catch {
        // ignore quota errors
      }
    });
    dirtyCacheLangs.clear();
  }, 1200);
}

export function getI18nCacheCount(lang?: string): number {
  if (lang) {
    if (lang === 'ar') return 0;
    return getLangCache(lang).size;
  }
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        const code = key.slice(CACHE_PREFIX.length);
        total += getLangCache(code).size;
      }
    }
  } catch {
    // ignore
  }
  return total;
}

export function clearI18nCache(lang?: string): void {
  try {
    if (lang) {
      state.caches.delete(lang);
      localStorage.removeItem(CACHE_PREFIX + lang);
      return;
    }
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) keys.push(key);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    state.caches.clear();
  } catch {
    // ignore
  }
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest?.('[data-no-translate], .no-translate, [contenteditable="true"]')) {
    return true;
  }
  return false;
}

function isTranslatableSource(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 180) return false;
  if (!ARABIC_REGEX.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  return true;
}

function preserveWhitespace(original: string, translated: string): string {
  const lead = original.match(/^\s*/)?.[0] ?? '';
  const trail = original.match(/\s*$/)?.[0] ?? '';
  return `${lead}${translated}${trail}`;
}

async function fetchLiveTranslation(lang: string, text: string): Promise<string | null> {
  const key = `${lang}::${text}`;
  const existing = state.inflight.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<string | null> => {
    // 1. Google Translate public GTX endpoint (browser-side CORS)
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=${encodeURIComponent(
        lang
      )}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
      if (res.ok) {
        const data = (await res.json()) as unknown;
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const joined = data[0]
            .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
            .join('')
            .trim();
          if (joined && joined !== text) return joined;
        }
      }
    } catch {
      // fall through to MyMemory
    }

    // 2. MyMemory public CORS endpoint fallback
    try {
      const mmLang = lang.split('-')[0] || lang;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        text
      )}&langpair=ar|${encodeURIComponent(mmLang)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
      if (res.ok) {
        const data = (await res.json()) as {
          responseData?: { translatedText?: string };
        };
        const t = data?.responseData?.translatedText?.trim();
        if (t && t !== text && !t.toUpperCase().includes('MYMEMORY WARNING')) {
          return t;
        }
      }
    } catch {
      // silent fallback
    }

    return null;
  })().finally(() => {
    state.inflight.delete(key);
  });

  state.inflight.set(key, promise);
  return promise;
}

function enqueueTranslation(lang: string, text: string) {
  if (lang === 'ar' || lang.startsWith('ar-')) return;
  const cache = getLangCache(lang);
  if (cache.has(text)) return;

  let pending = state.pendingTexts.get(lang);
  if (!pending) {
    pending = new Set();
    state.pendingTexts.set(lang, pending);
  }
  if (pending.has(text)) return;
  if (state.queue.length > 160) return;

  pending.add(text);
  state.queue.push({ lang, text });
  pumpQueue();
}

function pumpQueue() {
  const MAX_CONCURRENCY = 3;
  while (state.activeWorkers < MAX_CONCURRENCY && state.queue.length > 0) {
    const job = state.queue.shift();
    if (!job) break;
    state.activeWorkers++;
    emitState();

    void fetchLiveTranslation(job.lang, job.text)
      .then((result) => {
        if (result) {
          const cache = getLangCache(job.lang);
          cache.set(job.text, result);
          scheduleCachePersist(job.lang);
          if (state.activeLang === job.lang) {
            scheduleScan(90);
          }
        }
      })
      .finally(() => {
        state.pendingTexts.get(job.lang)?.delete(job.text);
        state.activeWorkers = Math.max(0, state.activeWorkers - 1);
        if (state.queue.length > 0) {
          pumpQueue();
        } else {
          emitState();
        }
      });
  }
}

function lookupTranslation(lang: string, trimmed: string): string | null {
  const builtIn = lookupBuiltInTranslation(lang, trimmed);
  if (builtIn) return builtIn;
  const cached = getLangCache(lang).get(trimmed);
  if (cached) return cached;
  return null;
}

function processTextNode(node: Text, lang: string) {
  const parent = node.parentElement;
  if (shouldSkipElement(parent)) return;

  const currentVal = node.nodeValue ?? '';

  // Restore Arabic mode instantly
  if (lang === 'ar' || lang.startsWith('ar-')) {
    const orig = state.originalTexts.get(node);
    const written = state.lastWrittenTexts.get(node);
    if (orig !== undefined && written === currentVal && currentVal !== orig) {
      node.nodeValue = orig;
    }
    state.lastWrittenTexts.delete(node);
    return;
  }

  const lastWritten = state.lastWrittenTexts.get(node);
  let sourceText = state.originalTexts.get(node);

  // If React updated the text node to something new, treat current value as the new source
  if (sourceText === undefined || (lastWritten !== undefined && currentVal !== lastWritten)) {
    if (!isTranslatableSource(currentVal)) return;
    sourceText = currentVal;
    state.originalTexts.set(node, sourceText);
  }

  if (!isTranslatableSource(sourceText)) return;

  const trimmed = sourceText.trim();
  const translated = lookupTranslation(lang, trimmed);
  if (translated) {
    const nextVal = preserveWhitespace(sourceText, translated);
    if (node.nodeValue !== nextVal) {
      state.lastWrittenTexts.set(node, nextVal);
      node.nodeValue = nextVal;
    }
  } else {
    enqueueTranslation(lang, trimmed);
  }
}

function processElementAttrs(el: Element, lang: string) {
  if (shouldSkipElement(el)) return;

  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (val === null) continue;

    let origMap = state.originalAttrs.get(el);
    let writtenMap = state.lastWrittenAttrs.get(el);

    if (lang === 'ar' || lang.startsWith('ar-')) {
      const orig = origMap?.[attr];
      const written = writtenMap?.[attr];
      if (orig !== undefined && written === val && val !== orig) {
        el.setAttribute(attr, orig);
      }
      if (writtenMap) delete writtenMap[attr];
      continue;
    }

    let sourceVal = origMap?.[attr];
    if (sourceVal === undefined || (writtenMap?.[attr] !== undefined && val !== writtenMap[attr])) {
      if (!isTranslatableSource(val)) continue;
      sourceVal = val;
      if (!origMap) {
        origMap = {};
        state.originalAttrs.set(el, origMap);
      }
      origMap[attr] = sourceVal;
    }

    if (!isTranslatableSource(sourceVal)) continue;

    const trimmed = sourceVal.trim();
    const translated = lookupTranslation(lang, trimmed);
    if (translated) {
      const nextVal = preserveWhitespace(sourceVal, translated);
      if (val !== nextVal) {
        if (!writtenMap) {
          writtenMap = {};
          state.lastWrittenAttrs.set(el, writtenMap);
        }
        writtenMap[attr] = nextVal;
        el.setAttribute(attr, nextVal);
      }
    } else {
      enqueueTranslation(lang, trimmed);
    }
  }
}

function scanSubtree(root: Node, lang: string) {
  if (typeof document === 'undefined') return;
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text, lang);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) {
    return;
  }

  const rootEl = root.nodeType === Node.ELEMENT_NODE ? (root as Element) : document.body;
  if (!rootEl) return;

  if (rootEl !== document.body && shouldSkipElement(rootEl)) return;

  if (rootEl.nodeType === Node.ELEMENT_NODE) {
    processElementAttrs(rootEl, lang);
  }

  const attrSelector = TRANSLATABLE_ATTRS.map((a) => `[${a}]`).join(',');
  rootEl.querySelectorAll(attrSelector).forEach((el) => {
    processElementAttrs(el, lang);
  });

  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    processTextNode(node as Text, lang);
    node = walker.nextNode();
  }
}

function scheduleScan(delayMs = 120) {
  if (state.scanTimer !== null) {
    window.clearTimeout(state.scanTimer);
  }
  state.scanTimer = window.setTimeout(() => {
    state.scanTimer = null;
    if (document.body) {
      scanSubtree(document.body, state.activeLang);
    }
  }, delayMs);
}

function ensureObserver() {
  if (state.observer || typeof MutationObserver === 'undefined' || !document.body) return;
  state.observer = new MutationObserver((mutations) => {
    if (state.activeLang === 'ar' || state.activeLang.startsWith('ar-')) return;
    let needsScan = false;
    for (const m of mutations) {
      if (m.type === 'childList' && m.addedNodes.length > 0) {
        needsScan = true;
        break;
      }
      if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
        const textNode = m.target as Text;
        const written = state.lastWrittenTexts.get(textNode);
        if (textNode.nodeValue !== written) {
          needsScan = true;
          break;
        }
      }
    }
    if (needsScan) {
      scheduleScan(140);
    }
  });
  state.observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

export function applyAppLanguage(
  langCode = 'ar',
  dirOverride: 'auto' | 'rtl' | 'ltr' = 'auto'
): { lang: string; dir: LanguageDirection } {
  const matched = findWorldLanguage(langCode);
  const effectiveLang = matched.code || 'ar';
  const effectiveDir: LanguageDirection =
    dirOverride === 'auto' ? getLanguageDirection(effectiveLang) : dirOverride;

  const langChanged = state.activeLang !== effectiveLang;
  state.activeLang = effectiveLang;
  state.activeDir = effectiveDir;

  if (langChanged) {
    // Drop queued items from the previous language
    state.queue = state.queue.filter((item) => item.lang === effectiveLang);
  }

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.lang = effectiveLang;
    root.dir = effectiveDir;
    root.dataset.appLang = effectiveLang;
    root.dataset.appDir = effectiveDir;

    try {
      auth.languageCode = effectiveLang.split('-')[0] || 'ar';
    } catch {
      // ignore if auth not ready
    }

    if (effectiveLang === 'ar' || effectiveLang.startsWith('ar-')) {
      if (document.body) {
        scanSubtree(document.body, effectiveLang);
      }
    } else {
      ensureObserver();
      if (document.body) {
        scanSubtree(document.body, effectiveLang);
      }
      scheduleScan(350);
    }
  }

  emitState();
  return { lang: effectiveLang, dir: effectiveDir };
}
