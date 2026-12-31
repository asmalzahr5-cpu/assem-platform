import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export type StoryAudience =
  | 'everyone'
  | 'friends'
  | 'close_friends'
  | 'except'
  | 'only_selected'
  | 'only_me';

export type StoryReplyPolicy = 'everyone' | 'friends' | 'close_friends' | 'none';

export type StoryExpiryOption = 1 | 6 | 12 | 24 | 48 | 168 | 0; // 0 = pinned / never expires

export type StoryBgEffect = 'none' | 'stars' | 'grid' | 'dots' | 'waves' | 'glow';

export type StoryTextAlign = 'center' | 'right' | 'left';

export type StoryTextSize = 'sm' | 'md' | 'lg' | 'xl';

export type StoryTextAnimation = 'none' | 'fade' | 'float' | 'glow' | 'slide';

export type StoryRingStyle = 'gradient' | 'neon' | 'gold' | 'minimal' | 'dashed';

export type StoryFilterId = 'normal' | 'cinema' | 'warm' | 'cool' | 'noir' | 'vivid' | 'vintage';

export type StoryAmbientSound = 'none' | 'rain' | 'cosmic' | 'chime';

export type StoryThemePresetId =
  | 'cosmic-nebula'
  | 'golden-phoenix'
  | 'emerald-night'
  | 'royal-sunset'
  | 'ocean-aurora'
  | 'crimson-silk'
  | 'midnight-velvet'
  | 'amber-desert'
  | 'quantum-teal'
  | 'velvet-orchid'
  | 'desert-rose'
  | 'arctic-glass';

export type StoryFontPresetId = 'cairo' | 'amiri' | 'tajawal';

export interface StorySettings {
  // 1. Privacy & Audience
  defaultAudience: StoryAudience;
  closeFriendIds: string[];
  excludedUserIds: string[];
  selectedViewerIds: string[];
  mutedAuthorNames: string[];
  stealthView: boolean;
  showViewReceipts: boolean;
  protectContent: boolean;
  hideExpiredAutomatically: boolean;
  showInPublicDiscovery: boolean;

  // 2. Expiry, Cloud & Archive
  defaultExpiryHours: StoryExpiryOption;
  autoArchive: boolean;
  syncLocalToCloud: boolean;
  keepHighlightsBackup: boolean;
  reminderBeforeExpiry: boolean;

  // 3. Interactions & Moderation
  replyPolicy: StoryReplyPolicy;
  allowReactions: boolean;
  allowReshare: boolean;
  allowStickerVotes: boolean;
  allowAnonymousQuestions: boolean;
  filterReplies: boolean;
  blockedReplyKeywords: string[];
  autoMuteSpamReplies: boolean;

  // 4. Visual Studio & Typography
  defaultThemeId: StoryThemePresetId;
  defaultBgEffect: StoryBgEffect;
  defaultFontId: StoryFontPresetId;
  defaultTextSize: StoryTextSize;
  defaultTextAlign: StoryTextAlign;
  defaultTextAnimation: StoryTextAnimation;
  ringStyle: StoryRingStyle;
  defaultFilter: StoryFilterId;
  showMoodBadge: boolean;
  showTimestamp: boolean;
  showExpiryTimer: boolean;
  showViewCount: boolean;
  showAuthorWatermark: boolean;
  showQuoteCard: boolean;
  highlightUnseenFirst: boolean;

  // 5. Playback, Audio & Accessibility
  slideDurationSec: number;
  autoAdvance: boolean;
  loopStories: boolean;
  holdToPause: boolean;
  tapZonesEnabled: boolean;
  keyboardShortcuts: boolean;
  muteVideoByDefault: boolean;
  ambientSoundOnOpen: StoryAmbientSound;
  autoNarrateText: boolean;
  dataSaver: boolean;
  reducedMotion: boolean;
  highContrastText: boolean;
  hapticFeedback: boolean;

  // 6. Smart Composer & Analytics
  aiPolishTone: 'literary' | 'warm' | 'concise' | 'engaging';
  defaultHighlightAlbum: string;
  customHighlightAlbums: string[];
  showInlineInsights: boolean;
  notifyOnStoryReply: boolean;
  notifyOnStoryReaction: boolean;
  notifyOnPollVote: boolean;
  saveDraftOnClose: boolean;
  confirmBeforeDelete: boolean;
  // 7. Pro 2050 Story Features (Voice, Quiz, Subtitles, Schedule, Analytics)
  defaultViewOnce?: boolean;
  enableSwipeGestures?: boolean;
  showSubtitlesByDefault?: boolean;
  autoTranscribeVoiceStory?: boolean;
  notifyOnQuizAnswer?: boolean;
  notifyOnMention?: boolean;
  allowScheduledStories?: boolean;
  trackCompletionRate?: boolean;
  allowPostPublishPrivacyEdit?: boolean;
  autoShareBestAnswers?: boolean;
  updatedAtMs: number;
}

export const DEFAULT_STORY_SETTINGS: StorySettings = {
  defaultAudience: 'everyone',
  closeFriendIds: [],
  excludedUserIds: [],
  selectedViewerIds: [],
  mutedAuthorNames: [],
  stealthView: false,
  showViewReceipts: true,
  protectContent: false,
  hideExpiredAutomatically: true,
  showInPublicDiscovery: true,

  defaultExpiryHours: 24,
  autoArchive: true,
  syncLocalToCloud: true,
  keepHighlightsBackup: true,
  reminderBeforeExpiry: false,

  replyPolicy: 'everyone',
  allowReactions: true,
  allowReshare: true,
  allowStickerVotes: true,
  allowAnonymousQuestions: false,
  filterReplies: true,
  blockedReplyKeywords: [],
  autoMuteSpamReplies: true,

  defaultThemeId: 'cosmic-nebula',
  defaultBgEffect: 'stars',
  defaultFontId: 'cairo',
  defaultTextSize: 'lg',
  defaultTextAlign: 'center',
  defaultTextAnimation: 'fade',
  ringStyle: 'gradient',
  defaultFilter: 'normal',
  showMoodBadge: true,
  showTimestamp: true,
  showExpiryTimer: true,
  showViewCount: true,
  showAuthorWatermark: false,
  showQuoteCard: true,
  highlightUnseenFirst: true,

  slideDurationSec: 7,
  autoAdvance: true,
  loopStories: false,
  holdToPause: true,
  tapZonesEnabled: true,
  keyboardShortcuts: true,
  muteVideoByDefault: false,
  ambientSoundOnOpen: 'none',
  autoNarrateText: false,
  dataSaver: false,
  reducedMotion: false,
  highContrastText: true,
  hapticFeedback: true,

  aiPolishTone: 'literary',
  defaultHighlightAlbum: 'مفضلاتي',
  customHighlightAlbums: ['مفضلاتي', 'اقتباسات', 'رحلات القراءة', 'إنجازات'],
  showInlineInsights: true,
  notifyOnStoryReply: true,
  notifyOnStoryReaction: true,
  notifyOnPollVote: true,
  saveDraftOnClose: true,
  confirmBeforeDelete: false,
  defaultViewOnce: false,
  enableSwipeGestures: true,
  showSubtitlesByDefault: true,
  autoTranscribeVoiceStory: true,
  notifyOnQuizAnswer: true,
  notifyOnMention: true,
  allowScheduledStories: true,
  trackCompletionRate: true,
  allowPostPublishPrivacyEdit: true,
  autoShareBestAnswers: false,
  updatedAtMs: 0,
};

export const STORY_AUDIENCE_META: Record<
  StoryAudience,
  { label: string; shortLabel: string; description: string; badgeColor: string }
> = {
  everyone: {
    label: 'الجميع',
    shortLabel: 'عام',
    description: 'تظهر قصتك لجميع أعضاء المنصة.',
    badgeColor: 'text-cyan-300',
  },
  friends: {
    label: 'الأصدقاء وجهات الاتصال',
    shortLabel: 'أصدقاء',
    description: 'تظهر فقط لمن تتبادل معهم المتابعة أو الصداقة.',
    badgeColor: 'text-sky-300',
  },
  close_friends: {
    label: 'الأصدقاء المقربون',
    shortLabel: 'المقربون',
    description: 'دائرتك الخضراء الخاصة فقط.',
    badgeColor: 'text-emerald-300',
  },
  except: {
    label: 'الجميع باستثناء...',
    shortLabel: 'استثناء',
    description: 'إخفاء قصتك عن أعضاء تحددهم بنفسك.',
    badgeColor: 'text-amber-300',
  },
  only_selected: {
    label: 'أعضاء محددون فقط',
    shortLabel: 'محددون',
    description: 'المشاركة مع قائمة مختارة بدقة.',
    badgeColor: 'text-violet-300',
  },
  only_me: {
    label: 'أنا فقط (أرشيف خاص)',
    shortLabel: 'خاص',
    description: 'تُحفظ لك وحدك كمسودة أو مذكرة يومية.',
    badgeColor: 'text-rose-300',
  },
};

export const STORY_REPLY_POLICY_META: Record<StoryReplyPolicy, { label: string; desc: string }> = {
  everyone: { label: 'الجميع', desc: 'يسمح لأي مشاهد بالرد المباشر.' },
  friends: { label: 'الأصدقاء فقط', desc: 'تقتصر الردود على جهات الاتصال والأصدقاء.' },
  close_friends: { label: 'المقربون فقط', desc: 'تقتصر الردود على دائرتك المقربة.' },
  none: { label: 'إيقاف الردود', desc: 'عرض القصة دون استقبال ردود نصية.' },
};

export const STORY_EXPIRY_OPTIONS: Array<{ value: StoryExpiryOption; label: string; short: string }> = [
  { value: 1, label: 'ساعة واحدة (خاطفة)', short: '1س' },
  { value: 6, label: '6 ساعات', short: '6س' },
  { value: 12, label: '12 ساعة', short: '12س' },
  { value: 24, label: '24 ساعة (قياسي)', short: '24س' },
  { value: 48, label: '48 ساعة (ممتدة)', short: '48س' },
  { value: 168, label: 'أسبوع كامل (7 أيام)', short: '7ي' },
  { value: 0, label: 'مثبّتة (لا تختفي)', short: 'مثبّتة' },
];

export const STORY_FILTER_CSS: Record<StoryFilterId, { label: string; css: string }> = {
  normal: { label: 'طبيعي', css: 'none' },
  cinema: { label: 'سينمائي', css: 'contrast(1.12) saturate(1.15) brightness(0.96)' },
  warm: { label: 'دافئ', css: 'sepia(0.18) saturate(1.22) brightness(1.03)' },
  cool: { label: 'بارد', css: 'hue-rotate(12deg) saturate(1.08) brightness(0.98)' },
  noir: { label: 'أبيض وأسود', css: 'grayscale(1) contrast(1.22)' },
  vivid: { label: 'زاهي', css: 'saturate(1.42) contrast(1.08)' },
  vintage: { label: 'كلاسيكي', css: 'sepia(0.32) contrast(0.95) brightness(1.04)' },
};

export const STORY_BG_EFFECT_META: Record<StoryBgEffect, string> = {
  none: 'بدون تأثير',
  stars: 'نجوم كونية',
  grid: 'شبكة مستقبلية',
  dots: 'نقاط ضوئية',
  waves: 'أمواج ناعمة',
  glow: 'هالة مركزية',
};

export const STORY_RING_CLASSES: Record<StoryRingStyle, string> = {
  gradient: 'from-cyan-400 via-purple-500 to-fuchsia-500',
  neon: 'from-lime-400 via-emerald-400 to-cyan-400',
  gold: 'from-amber-200 via-yellow-400 to-orange-500',
  minimal: 'from-slate-300 via-white to-slate-400',
  dashed: 'from-fuchsia-400 via-rose-400 to-amber-300',
};

export const STORY_FONT_CLASSES: Record<StoryFontPresetId, string> = {
  cairo: 'font-display font-extrabold',
  amiri: 'font-serif font-bold',
  tajawal: 'font-sans font-bold',
};

export const STORY_TEXT_SIZE_CLASSES: Record<StoryTextSize, string> = {
  sm: 'text-base sm:text-lg',
  md: 'text-lg sm:text-xl',
  lg: 'text-xl sm:text-2xl',
  xl: 'text-2xl sm:text-3xl',
};

export const STORY_SETTINGS_STORAGE_KEY = 'assem_story_settings_v2';
export const STORY_SETTINGS_EVENT = 'assem-story-settings-updated';

function getStorageKey(uid?: string): string {
  return uid ? `${STORY_SETTINGS_STORAGE_KEY}_${uid}` : STORY_SETTINGS_STORAGE_KEY;
}

export function sanitizeStorySettings(raw: Partial<StorySettings> | null | undefined): StorySettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STORY_SETTINGS };
  const merged = { ...DEFAULT_STORY_SETTINGS, ...raw };
  const duration = Number(merged.slideDurationSec);
  merged.slideDurationSec = Number.isFinite(duration)
    ? Math.max(3, Math.min(15, Math.round(duration)))
    : DEFAULT_STORY_SETTINGS.slideDurationSec;
  merged.closeFriendIds = Array.isArray(merged.closeFriendIds)
    ? merged.closeFriendIds.filter((x) => typeof x === 'string').slice(0, 120)
    : [];
  merged.excludedUserIds = Array.isArray(merged.excludedUserIds)
    ? merged.excludedUserIds.filter((x) => typeof x === 'string').slice(0, 120)
    : [];
  merged.selectedViewerIds = Array.isArray(merged.selectedViewerIds)
    ? merged.selectedViewerIds.filter((x) => typeof x === 'string').slice(0, 120)
    : [];
  merged.mutedAuthorNames = Array.isArray(merged.mutedAuthorNames)
    ? merged.mutedAuthorNames.filter((x) => typeof x === 'string').slice(0, 120)
    : [];
  merged.blockedReplyKeywords = Array.isArray(merged.blockedReplyKeywords)
    ? merged.blockedReplyKeywords
        .filter((x) => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim().slice(0, 40))
        .slice(0, 50)
    : [];
  merged.customHighlightAlbums = Array.isArray(merged.customHighlightAlbums)
    ? Array.from(
        new Set(
          merged.customHighlightAlbums
            .filter((x) => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 32))
        )
      ).slice(0, 20)
    : [...DEFAULT_STORY_SETTINGS.customHighlightAlbums];
  if (merged.customHighlightAlbums.length === 0) {
    merged.customHighlightAlbums = ['مفضلاتي'];
  }
  return merged;
}

export function loadStorySettings(uid?: string): StorySettings {
  try {
    const raw =
      localStorage.getItem(getStorageKey(uid)) ||
      localStorage.getItem(STORY_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STORY_SETTINGS };
    return sanitizeStorySettings(JSON.parse(raw) as Partial<StorySettings>);
  } catch {
    return { ...DEFAULT_STORY_SETTINGS };
  }
}

export function saveStorySettingsLocal(settings: StorySettings, uid?: string): void {
  const stamped: StorySettings = { ...sanitizeStorySettings(settings), updatedAtMs: Date.now() };
  try {
    localStorage.setItem(getStorageKey(uid), JSON.stringify(stamped));
    localStorage.setItem(STORY_SETTINGS_STORAGE_KEY, JSON.stringify(stamped));
    window.dispatchEvent(new CustomEvent(STORY_SETTINGS_EVENT, { detail: stamped }));
  } catch {
    // Ignore quota errors
  }
}

export async function syncStorySettingsCloud(uid: string, settings: StorySettings): Promise<void> {
  if (!uid) return;
  try {
    const clean = sanitizeStorySettings(settings);
    await setDoc(
      doc(db, 'users', uid, 'private', 'story_settings'),
      {
        uid,
        ...clean,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Keep local copy intact
  }
}

export async function fetchStorySettingsCloud(uid: string): Promise<StorySettings | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'story_settings'));
    if (!snap.exists()) return null;
    return sanitizeStorySettings(snap.data() as Partial<StorySettings>);
  } catch {
    return null;
  }
}

export function subscribeStorySettingsEvent(
  onUpdate: (next: StorySettings) => void
): () => void {
  const handler = (e: Event) => {
    const custom = e as CustomEvent<StorySettings>;
    if (custom.detail) {
      onUpdate(sanitizeStorySettings(custom.detail));
    } else {
      onUpdate(loadStorySettings());
    }
  };
  window.addEventListener(STORY_SETTINGS_EVENT, handler);
  return () => window.removeEventListener(STORY_SETTINGS_EVENT, handler);
}

export function containsBlockedReplyKeyword(text: string, blocked: string[]): boolean {
  if (!text || blocked.length === 0) return false;
  const lower = text.toLowerCase();
  return blocked.some((kw) => kw.trim().length > 0 && lower.includes(kw.trim().toLowerCase()));
}

export function getBgEffectStyle(effect: StoryBgEffect): string | undefined {
  switch (effect) {
    case 'stars':
      return 'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.45) 1px, transparent 1.5px), radial-gradient(circle at 75% 18%, rgba(165,243,252,0.45) 1.5px, transparent 2px), radial-gradient(circle at 60% 72%, rgba(240,171,252,0.38) 1px, transparent 1.5px), radial-gradient(circle at 30% 80%, rgba(255,255,255,0.35) 1px, transparent 1.5px)';
    case 'grid':
      return 'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)';
    case 'dots':
      return 'radial-gradient(rgba(255,255,255,0.12) 1.2px, transparent 1.2px)';
    case 'waves':
      return 'repeating-linear-gradient(135deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 2px, transparent 2px, transparent 18px)';
    case 'glow':
      return 'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.18), transparent 62%)';
    default:
      return undefined;
  }
}

export function getBgEffectSize(effect: StoryBgEffect): string | undefined {
  switch (effect) {
    case 'grid':
      return '28px 28px';
    case 'dots':
      return '18px 18px';
    case 'stars':
      return '160px 160px';
    default:
      return undefined;
  }
}

let ambientCtx: AudioContext | null = null;
let ambientStopTimer: number | null = null;
let ambientNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];

export function stopStoryAmbientAudio(): void {
  if (ambientStopTimer) {
    window.clearTimeout(ambientStopTimer);
    ambientStopTimer = null;
  }
  ambientNodes.forEach((n) => {
    try {
      n.stop?.();
    } catch {
      // ignore
    }
    try {
      n.disconnect();
    } catch {
      // ignore
    }
  });
  ambientNodes = [];
}

export function playStoryAmbientAudio(sound: StoryAmbientSound): void {
  stopStoryAmbientAudio();
  if (sound === 'none') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ambientCtx || ambientCtx.state === 'closed') {
      ambientCtx = new AudioCtx();
    }
    const ctx = ambientCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.5);
    master.connect(ctx.destination);
    ambientNodes.push(master);

    if (sound === 'chime') {
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
        g.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
        g.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + idx * 0.14 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 1.4);
        osc.connect(g);
        g.connect(master);
        osc.start(ctx.currentTime + idx * 0.14);
        osc.stop(ctx.currentTime + idx * 0.14 + 1.5);
        ambientNodes.push(osc, g);
      });
      return;
    }

    if (sound === 'rain') {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const out = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, ctx.currentTime);
      noise.connect(filter);
      filter.connect(master);
      noise.start();
      ambientNodes.push(noise, filter);
      return;
    }

    // cosmic drone
    [136.1, 204.15].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(master);
      osc.start();
      ambientNodes.push(osc);
    });
  } catch {
    // Ignore audio context blocks
  }
}

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 14): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

export function speakStoryTextArabic(text: string): void {
  try {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.slice(0, 480));
    u.lang = /[\u0600-\u06FF]/.test(text) ? 'ar-SA' : 'en-US';
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}
