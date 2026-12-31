import type { ChatMessageType, DirectChatMessage } from '../types';

export const QUICK_CHAT_REACTIONS = ['❤️', '👍', '😂', '😮', '🔥', '👏', '😢', '🙏'];

const CHAT_TRANSLATE_CACHE_KEY = 'assem_chat_tr_v1_';

function readTrCache(targetLang: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(CHAT_TRANSLATE_CACHE_KEY + targetLang);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeTrCache(targetLang: string, cache: Record<string, string>): void {
  try {
    const entries = Object.entries(cache).slice(-250);
    localStorage.setItem(
      CHAT_TRANSLATE_CACHE_KEY + targetLang,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // ignore quota errors
  }
}

export async function translateChatText(
  text: string,
  targetLang = 'ar'
): Promise<string | null> {
  const clean = text.trim();
  if (!clean) return null;
  const normLang = targetLang.trim() || 'ar';
  const cache = readTrCache(normLang);
  if (cache[clean]) return cache[clean];

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      normLang
    )}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const data = (await res.json()) as unknown;
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0]
          .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
          .join('')
          .trim();
        if (joined) {
          cache[clean] = joined;
          writeTrCache(normLang, cache);
          return joined;
        }
      }
    }
  } catch {
    // fallback to MyMemory
  }

  try {
    const mmLang = normLang.split('-')[0] || 'en';
    const srcPair = /[\u0600-\u06FF]/.test(clean) ? `ar|${mmLang}` : `en|${mmLang}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean.slice(0, 450)
    )}&langpair=${encodeURIComponent(srcPair)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const data = (await res.json()) as { responseData?: { translatedText?: string } };
      const t = data?.responseData?.translatedText?.trim();
      if (t && !t.toUpperCase().includes('MYMEMORY WARNING')) {
        cache[clean] = t;
        writeTrCache(normLang, cache);
        return t;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function extractLinksFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

export function extractChatMentions(text: string): string[] {
  const matches = text.match(/@[\p{L}\p{N}_]{2,40}/gu) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1)))).slice(0, 8);
}

export interface ScheduledChatMessage {
  id: string;
  peerId: string;
  peerName: string;
  text: string;
  sendAtMs: number;
  createdAtMs: number;
  messageType?: ChatMessageType;
}

const SCHED_CHAT_PREFIX = 'assem_scheduled_chats_v1_';

export function loadScheduledChatMessages(uid: string): ScheduledChatMessage[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(SCHED_CHAT_PREFIX + uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScheduledChatMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScheduledChatMessages(uid: string, items: ScheduledChatMessage[]): void {
  if (!uid) return;
  try {
    localStorage.setItem(SCHED_CHAT_PREFIX + uid, JSON.stringify(items.slice(0, 50)));
  } catch {
    // ignore
  }
}

export interface ScheduledStoryItem {
  id: string;
  publishAtMs: number;
  createdAtMs: number;
  payload: {
    kind: 'text' | 'image' | 'voice';
    text: string;
    themeGradient: string;
    themeId?: string;
    mediaUrl?: string;
    audioUrl?: string;
    audioDurationSec?: number;
    subtitleText?: string;
    expiryHours?: number;
    audience?: 'everyone' | 'friends' | 'close_friends' | 'except' | 'only_selected' | 'only_me';
    replyPolicy?: 'everyone' | 'friends' | 'close_friends' | 'none';
    allowReactions?: boolean;
    allowReshare?: boolean;
    protectContent?: boolean;
    showWatermark?: boolean;
    viewOnce?: boolean;
    pollQuestion?: string;
    pollOptions?: string[];
    quizQuestion?: string;
    quizOptions?: string[];
    quizCorrectIndex?: number;
    questionPrompt?: string;
    questionAllowAnon?: boolean;
    locationLabel?: string;
    bookLabel?: string;
    musicLabel?: string;
    linkUrl?: string;
  };
}

const SCHED_STORIES_PREFIX = 'assem_scheduled_stories_v1_';

export function loadScheduledStories(uid: string): ScheduledStoryItem[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(SCHED_STORIES_PREFIX + uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScheduledStoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScheduledStories(uid: string, items: ScheduledStoryItem[]): void {
  if (!uid) return;
  try {
    localStorage.setItem(SCHED_STORIES_PREFIX + uid, JSON.stringify(items.slice(0, 25)));
  } catch {
    // ignore
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechTranscriptSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startLiveVoiceTranscript(
  langCode: string,
  onText: (transcript: string) => void
): () => void {
  try {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return () => {};
    const rec = new Ctor();
    rec.lang = langCode === 'en' ? 'en-US' : langCode === 'fr' ? 'fr-FR' : 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    let finalText = '';
    rec.onresult = (ev) => {
      let interim = '';
      finalText = '';
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        const part = res[0]?.transcript || '';
        if (res.isFinal) finalText += `${part} `;
        else interim += part;
      }
      const combined = `${finalText}${interim}`.trim();
      if (combined) onText(combined);
    };
    rec.onerror = () => {};
    rec.start();
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

export function buildMessageGalleryStats(messages: DirectChatMessage[]) {
  const images = messages.filter((m) => m.messageType === 'image' && m.mediaDataUrl && !m.viewOnce);
  const videos = messages.filter((m) => m.messageType === 'video' && !m.viewOnce);
  const audios = messages.filter((m) => m.messageType === 'audio' && m.mediaDataUrl);
  const polls = messages.filter((m) => m.messageType === 'poll' && m.poll);
  const pinned = messages.filter((m) => m.pinned);
  const links: Array<{ url: string; msgId: string; senderName: string; atMs: number }> = [];
  messages.forEach((m) => {
    extractLinksFromText(m.text).forEach((url) => {
      links.push({ url, msgId: m.id, senderName: m.senderName, atMs: m.createdAtMs });
    });
  });
  return { images, videos, audios, polls, pinned, links };
}
