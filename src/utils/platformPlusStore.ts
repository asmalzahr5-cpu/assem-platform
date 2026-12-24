/**
 * Assem Platform Plus — Offline Storage & Utilities for:
 * 1. Reading Stats, Streaks & Badges
 * 2. Colored Reader Highlights & Notes (+ handoff to Quote Studio 2050)
 * 3. Encrypted Secret Notebook & Voice Memos
 * 4. Offline Travel Bundle & Reading Position Sync
 * 5. Single-File Full Backup & Restore (JSON)
 * 6. Quick WhatsApp Send URL Builder (wa.me)
 */

// ---------------------------------------------------------------------------
// 1. READING STATS, DAILY STREAKS & ACHIEVEMENT BADGES
// ---------------------------------------------------------------------------
export interface ReadingStats {
  streakDays: number;
  bestStreak: number;
  lastReadDate: string; // YYYY-MM-DD
  totalChaptersFinished: number;
  totalPagesRead: number;
  totalMinutesRead: number;
  monthlyGoalChapters: number;
  monthlyChaptersDone: number;
  currentMonthKey: string; // YYYY-MM
  finishedChapterIds: string[];
}

const READING_STATS_KEY = 'assem_reading_stats_v1';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function loadReadingStats(): ReadingStats {
  const curMonth = monthKey();
  const base: ReadingStats = {
    streakDays: 0,
    bestStreak: 0,
    lastReadDate: '',
    totalChaptersFinished: 0,
    totalPagesRead: 0,
    totalMinutesRead: 0,
    monthlyGoalChapters: 20,
    monthlyChaptersDone: 0,
    currentMonthKey: curMonth,
    finishedChapterIds: [],
  };
  try {
    const raw = localStorage.getItem(READING_STATS_KEY);
    if (!raw) return base;
    const p = JSON.parse(raw) as Partial<ReadingStats>;
    return {
      ...base,
      ...p,
      monthlyChaptersDone: p.currentMonthKey === curMonth ? Number(p.monthlyChaptersDone) || 0 : 0,
      currentMonthKey: curMonth,
      finishedChapterIds: Array.isArray(p.finishedChapterIds) ? p.finishedChapterIds : [],
    };
  } catch {
    return base;
  }
}

export function saveReadingStats(stats: ReadingStats): void {
  try {
    localStorage.setItem(READING_STATS_KEY, JSON.stringify(stats));
  } catch {}
}

export function recordFinishedChapter(
  chapterId: string,
  estimatedPages = 14,
  estimatedMinutes = 12
): ReadingStats {
  const stats = loadReadingStats();
  const today = todayKey();
  const yesterday = yesterdayKey();

  const already = stats.finishedChapterIds.includes(chapterId);
  const nextStreak =
    stats.lastReadDate === today
      ? Math.max(1, stats.streakDays)
      : stats.lastReadDate === yesterday
      ? stats.streakDays + 1
      : 1;

  const next: ReadingStats = {
    ...stats,
    streakDays: nextStreak,
    bestStreak: Math.max(stats.bestStreak, nextStreak),
    lastReadDate: today,
    totalChaptersFinished: already
      ? stats.totalChaptersFinished
      : stats.totalChaptersFinished + 1,
    totalPagesRead: already ? stats.totalPagesRead : stats.totalPagesRead + estimatedPages,
    totalMinutesRead: stats.totalMinutesRead + estimatedMinutes,
    monthlyChaptersDone: already
      ? stats.monthlyChaptersDone
      : stats.monthlyChaptersDone + 1,
    currentMonthKey: monthKey(),
    finishedChapterIds: already
      ? stats.finishedChapterIds
      : [...stats.finishedChapterIds, chapterId].slice(-500),
  };
  saveReadingStats(next);
  return next;
}

export function updateMonthlyReadingGoal(goal: number): ReadingStats {
  const stats = loadReadingStats();
  const next = { ...stats, monthlyGoalChapters: Math.max(5, Math.min(200, goal)) };
  saveReadingStats(next);
  return next;
}

export interface AchievementBadge {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progress: string;
}

export function computeReadingBadges(
  stats: ReadingStats,
  highlightsCount: number,
  focusMinutes: number
): AchievementBadge[] {
  return [
    {
      id: 'first-chapter',
      title: 'أول فصل مكتمل',
      desc: 'أكمل قراءة فصل واحد من أي رواية',
      unlocked: stats.totalChaptersFinished >= 1,
      progress: `${Math.min(1, stats.totalChaptersFinished)}/1`,
    },
    {
      id: 'streak-3',
      title: 'مواظب 3 أيام',
      desc: 'اقرأ لمدة 3 أيام متتالية',
      unlocked: stats.bestStreak >= 3,
      progress: `${Math.min(3, stats.bestStreak)}/3`,
    },
    {
      id: 'streak-7',
      title: 'أسطورة الأسبوع',
      desc: 'سلسلة قراءة متواصلة لمدة 7 أيام',
      unlocked: stats.bestStreak >= 7,
      progress: `${Math.min(7, stats.bestStreak)}/7`,
    },
    {
      id: 'pages-100',
      title: 'قارئ المئة صفحة',
      desc: 'اقرأ 100 صفحة داخل المنصة',
      unlocked: stats.totalPagesRead >= 100,
      progress: `${Math.min(100, stats.totalPagesRead)}/100`,
    },
    {
      id: 'highlights-5',
      title: 'صيّاد الاقتباسات',
      desc: 'احفظ 5 تظليلات أو ملاحظات ملونة',
      unlocked: highlightsCount >= 5,
      progress: `${Math.min(5, highlightsCount)}/5`,
    },
    {
      id: 'focus-60',
      title: 'ساعة تركيز عميق',
      desc: 'أنجز 60 دقيقة في غرفة القراءة والتركيز',
      unlocked: focusMinutes >= 60,
      progress: `${Math.min(60, focusMinutes)}/60`,
    },
  ];
}

// ---------------------------------------------------------------------------
// 2. COLORED READER HIGHLIGHTS & NOTES (+ QUOTE STUDIO 2050 HANDOFF)
// ---------------------------------------------------------------------------
export type HighlightColorId = 'gold' | 'cyan' | 'emerald' | 'rose' | 'violet';

export interface ReaderHighlight {
  id: string;
  novelId: string;
  novelTitle: string;
  chapterId: string;
  chapterTitle: string;
  quote: string;
  note: string;
  color: HighlightColorId;
  createdAt: number;
}

const HIGHLIGHTS_KEY = 'assem_reader_highlights_v1';
const QUOTE_HANDOFF_KEY = 'assem_quote_handoff_v1';

export const HIGHLIGHT_COLOR_META: Record<
  HighlightColorId,
  { label: string; bg: string; border: string; text: string; hex: string }
> = {
  gold: {
    label: 'ذهبي',
    bg: 'bg-amber-500/20',
    border: 'border-amber-400/60',
    text: 'text-amber-200',
    hex: '#fbbf24',
  },
  cyan: {
    label: 'سماوي',
    bg: 'bg-cyan-500/20',
    border: 'border-cyan-400/60',
    text: 'text-cyan-200',
    hex: '#22d3ee',
  },
  emerald: {
    label: 'زمردي',
    bg: 'bg-emerald-500/20',
    border: 'border-emerald-400/60',
    text: 'text-emerald-200',
    hex: '#34d399',
  },
  rose: {
    label: 'وردي',
    bg: 'bg-rose-500/20',
    border: 'border-rose-400/60',
    text: 'text-rose-200',
    hex: '#fb7185',
  },
  violet: {
    label: 'بنفسجي',
    bg: 'bg-violet-500/20',
    border: 'border-violet-400/60',
    text: 'text-violet-200',
    hex: '#a78bfa',
  },
};

export function loadReaderHighlights(): ReaderHighlight[] {
  try {
    const raw = localStorage.getItem(HIGHLIGHTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ReaderHighlight[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReaderHighlights(list: ReaderHighlight[]): void {
  try {
    localStorage.setItem(HIGHLIGHTS_KEY, JSON.stringify(list.slice(0, 250)));
  } catch {}
}

export function addReaderHighlight(
  item: Omit<ReaderHighlight, 'id' | 'createdAt'>
): ReaderHighlight[] {
  const prev = loadReaderHighlights();
  const next: ReaderHighlight[] = [
    {
      ...item,
      id: `hl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: Date.now(),
    },
    ...prev,
  ];
  saveReaderHighlights(next);
  return next;
}

export function deleteReaderHighlight(id: string): ReaderHighlight[] {
  const next = loadReaderHighlights().filter((h) => h.id !== id);
  saveReaderHighlights(next);
  return next;
}

export function queueQuoteStudioHandoff(quoteText: string, sourceText: string): void {
  try {
    localStorage.setItem(
      QUOTE_HANDOFF_KEY,
      JSON.stringify({ quoteText, sourceText, ts: Date.now() })
    );
  } catch {}
}

export function consumeQuoteStudioHandoff(): {
  quoteText: string;
  sourceText: string;
} | null {
  try {
    const raw = localStorage.getItem(QUOTE_HANDOFF_KEY);
    if (!raw) return null;
    localStorage.removeItem(QUOTE_HANDOFF_KEY);
    const parsed = JSON.parse(raw) as { quoteText?: string; sourceText?: string };
    if (!parsed.quoteText) return null;
    return {
      quoteText: parsed.quoteText,
      sourceText: parsed.sourceText || '',
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 3. ENCRYPTED SECRET NOTEBOOK & VOICE MEMOS
// ---------------------------------------------------------------------------
export interface SecretNoteItem {
  id: string;
  title: string;
  kind: 'text' | 'voice';
  /** Encrypted payload (AES-GCM JSON or obfuscated base64 fallback) */
  cipherText: string;
  tag?: string;
  durationSec?: number;
  createdAt: number;
}

interface SecretVaultFile {
  pinHash: string;
  notes: SecretNoteItem[];
}

const SECRET_VAULT_KEY = 'assem_secret_vault_v1';

async function sha256Hex(text: string): Promise<string> {
  try {
    if (window.crypto?.subtle) {
      const buf = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}
  // Simple fallback hash for non-secure contexts
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = (h * 33) ^ text.charCodeAt(i);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const raw = new TextEncoder().encode(passphrase);
  const keyMat = await window.crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']);
  const saltBuf = new ArrayBuffer(salt.byteLength);
  new Uint8Array(saltBuf).set(salt);
  return window.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBuf, iterations: 60000, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSecretText(plain: string, pin: string): Promise<string> {
  try {
    if (window.crypto?.subtle) {
      const salt = window.crypto.getRandomValues(new Uint8Array(12));
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveAesKey(pin, salt);
      const encoded = new TextEncoder().encode(plain);
      const cipher = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
      const toB64 = (bytes: Uint8Array) => {
        let s = '';
        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return window.btoa(s);
      };
      return JSON.stringify({
        v: 2,
        salt: toB64(salt),
        iv: toB64(iv),
        data: toB64(new Uint8Array(cipher)),
      });
    }
  } catch {}
  return JSON.stringify({
    v: 1,
    data: window.btoa(unescape(encodeURIComponent(plain))),
  });
}

export async function decryptSecretText(payload: string, pin: string): Promise<string> {
  try {
    const parsed = JSON.parse(payload) as {
      v: number;
      salt?: string;
      iv?: string;
      data: string;
    };
    const fromB64 = (b64: string) => {
      const bin = window.atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    };
    if (parsed.v === 2 && parsed.salt && parsed.iv && window.crypto?.subtle) {
      const key = await deriveAesKey(pin, fromB64(parsed.salt));
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromB64(parsed.iv) },
        key,
        fromB64(parsed.data)
      );
      return new TextDecoder().decode(plainBuf);
    }
    return decodeURIComponent(escape(window.atob(parsed.data)));
  } catch {
    return 'تعذر فك تشفير هذه الملاحظة';
  }
}

export function loadSecretVault(): SecretVaultFile | null {
  try {
    const raw = localStorage.getItem(SECRET_VAULT_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as SecretVaultFile;
    if (!p || !Array.isArray(p.notes)) return null;
    return p;
  } catch {
    return null;
  }
}

export function saveSecretVault(file: SecretVaultFile): void {
  try {
    localStorage.setItem(SECRET_VAULT_KEY, JSON.stringify(file));
  } catch {}
}

export async function hashVaultPin(pin: string): Promise<string> {
  return sha256Hex(`assem-vault::${pin.trim()}`);
}

// ---------------------------------------------------------------------------
// 4. OFFLINE TRAVEL BUNDLE & READING CHECKPOINTS
// ---------------------------------------------------------------------------
export interface OfflineNovelBundleItem {
  novelId: string;
  title: string;
  chaptersCount: number;
  estimatedKB: number;
  lastChapterId?: string;
  lastChapterTitle?: string;
  downloadedAt: number;
}

const OFFLINE_BUNDLE_KEY = 'assem_offline_bundle_v1';

export function loadOfflineBundle(): OfflineNovelBundleItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_BUNDLE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineNovelBundleItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineBundle(items: OfflineNovelBundleItem[]): void {
  try {
    localStorage.setItem(OFFLINE_BUNDLE_KEY, JSON.stringify(items));
  } catch {}
}

export function toggleOfflineBundleNovel(item: OfflineNovelBundleItem): {
  list: OfflineNovelBundleItem[];
  saved: boolean;
} {
  const prev = loadOfflineBundle();
  const exists = prev.some((x) => x.novelId === item.novelId);
  const next = exists
    ? prev.filter((x) => x.novelId !== item.novelId)
    : [item, ...prev];
  saveOfflineBundle(next);
  return { list: next, saved: !exists };
}

export function updateOfflineBundleCheckpoint(
  novelId: string,
  chapterId: string,
  chapterTitle: string
): void {
  const prev = loadOfflineBundle();
  const idx = prev.findIndex((x) => x.novelId === novelId);
  if (idx === -1) return;
  const next = [...prev];
  next[idx] = { ...next[idx], lastChapterId: chapterId, lastChapterTitle: chapterTitle };
  saveOfflineBundle(next);
}

// ---------------------------------------------------------------------------
// 5. SINGLE-FILE BACKUP & RESTORE (JSON)
// ---------------------------------------------------------------------------
export interface PlatformBackupFile {
  app: 'AssemPlatform';
  version: 2;
  exportedAt: number;
  keysCount: number;
  entries: Record<string, string>;
}

export function exportFullPlatformBackup(): { fileName: string; keysCount: number } {
  const entries: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    // Include all Assem platform data (skip giant transient caches if any)
    if (key.startsWith('assem_')) {
      const val = localStorage.getItem(key);
      if (val !== null) entries[key] = val;
    }
  }
  const payload: PlatformBackupFile = {
    app: 'AssemPlatform',
    version: 2,
    exportedAt: Date.now(),
    keysCount: Object.keys(entries).length,
    entries,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const dateTag = new Date().toISOString().slice(0, 10);
  const fileName = `assem-backup-${dateTag}.json`;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { fileName, keysCount: payload.keysCount };
}

export async function importFullPlatformBackup(file: File): Promise<{
  ok: boolean;
  restoredKeys: number;
  message: string;
}> {
  try {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<PlatformBackupFile>;
    if (parsed.app !== 'AssemPlatform' || !parsed.entries || typeof parsed.entries !== 'object') {
      return {
        ok: false,
        restoredKeys: 0,
        message: 'الملف غير صالح — اختر ملف نسخة احتياطية صادر من منصة عاصم',
      };
    }
    let count = 0;
    for (const [k, v] of Object.entries(parsed.entries)) {
      if (k.startsWith('assem_') && typeof v === 'string') {
        try {
          localStorage.setItem(k, v);
          count++;
        } catch {
          // Skip keys exceeding quota
        }
      }
    }
    return {
      ok: true,
      restoredKeys: count,
      message: `تمت استعادة ${count} عنصراً من النسخة الاحتياطية بنجاح!`,
    };
  } catch {
    return {
      ok: false,
      restoredKeys: 0,
      message: 'تعذر قراءة ملف النسخة الاحتياطية',
    };
  }
}

// ---------------------------------------------------------------------------
// 6. QUICK WHATSAPP SEND LINK BUILDER (SAFE DIRECT wa.me LINK)
// ---------------------------------------------------------------------------
export function normalizeWhatsAppPhone(input: string): string {
  return input.replace(/[^\d]/g, '');
}

export function buildWhatsAppSendUrl(phone: string, message: string): string {
  const digits = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message.trim());
  if (!digits) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}
