import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { PostPrivacy } from '../types';

export type CommunityFeedLens =
  | 'foryou'
  | 'latest'
  | 'following'
  | 'top'
  | 'polls'
  | 'media';

export type CommunityDensity = 'spacious' | 'balanced' | 'compact';
export type CommunityFontScale = 'sm' | 'md' | 'lg';
export type AiPolishTone = 'literary' | 'warm' | 'concise' | 'engaging';

export interface CommunitySettings {
  // 1. Feed & Ranking
  defaultLens: CommunityFeedLens;
  feedDensity: CommunityDensity;
  showFollowingBoost: boolean;
  hideShortPosts: boolean;
  showStoriesBar: boolean;
  showTrendingBar: boolean;
  showHashtagsRow: boolean;
  showBookCardsInline: boolean;
  showLatestCommentPreview: boolean;
  showViewCounts: boolean;

  // 2. Composer & Defaults
  defaultPrivacy: PostPrivacy;
  defaultCategory: 'عام' | 'مراجعات القراء' | 'إعلان المنصة';
  composerFontSize: CommunityFontScale;
  autoAddHashtagSuggestions: boolean;
  aiPolishTone: AiPolishTone;
  enableBackdropCards: boolean;
  voiceMaxDurationSec: 20 | 30 | 40;

  // 3. Media & TTS Audio
  autoLoadMedia: boolean;
  showAudioWaveforms: boolean;
  ttsVoiceRate: 0.85 | 1.0 | 1.15 | 1.3;
  ttsVoicePitch: 0.9 | 1.0 | 1.1;

  // 4. Privacy, Safety & Filtering
  mutedKeywords: string[];
  mutedAuthors: string[];
  sensitiveContentBlur: boolean;
  allowQuoteReposts: boolean;
  hidePinnedBanner: boolean;

  // 5. Interactions & Confirmations
  enableDoubleTapLike: boolean;
  confirmBeforeDelete: boolean;
  notifyOnMention: boolean;
}

export const DEFAULT_COMMUNITY_SETTINGS: CommunitySettings = {
  defaultLens: 'foryou',
  feedDensity: 'balanced',
  showFollowingBoost: true,
  hideShortPosts: false,
  showStoriesBar: true,
  showTrendingBar: true,
  showHashtagsRow: true,
  showBookCardsInline: true,
  showLatestCommentPreview: true,
  showViewCounts: true,

  defaultPrivacy: 'public',
  defaultCategory: 'عام',
  composerFontSize: 'md',
  autoAddHashtagSuggestions: true,
  aiPolishTone: 'literary',
  enableBackdropCards: true,
  voiceMaxDurationSec: 40,

  autoLoadMedia: true,
  showAudioWaveforms: true,
  ttsVoiceRate: 1.0,
  ttsVoicePitch: 1.0,

  mutedKeywords: [],
  mutedAuthors: [],
  sensitiveContentBlur: true,
  allowQuoteReposts: true,
  hidePinnedBanner: false,

  enableDoubleTapLike: true,
  confirmBeforeDelete: true,
  notifyOnMention: true,
};

export const COMMUNITY_PRESETS: Array<{
  id: string;
  label: string;
  description: string;
  patch: Partial<CommunitySettings>;
}> = [
  {
    id: 'writer',
    label: 'وضع الكاتب المبدع',
    description: 'نصوص مريحة أكبر، نبرة أدبية للصقل الذكي، وبطاقات ملونة مفعّلة',
    patch: {
      feedDensity: 'spacious',
      composerFontSize: 'lg',
      aiPolishTone: 'literary',
      enableBackdropCards: true,
      showStoriesBar: true,
      showBookCardsInline: true,
      voiceMaxDurationSec: 40,
    },
  },
  {
    id: 'reader',
    label: 'وضع القراءة الهادئة',
    description: 'تقليل المشتتات، إخفاء القصص والوسوم، وحجب الحرق التلقائي',
    patch: {
      feedDensity: 'balanced',
      showStoriesBar: false,
      showTrendingBar: false,
      showHashtagsRow: false,
      sensitiveContentBlur: true,
      enableBackdropCards: false,
      composerFontSize: 'lg',
    },
  },
  {
    id: 'pro',
    label: 'وضع الخبير المكثّف',
    description: 'أقصى عدد منشورات في الشاشة، وصول سريع، وإحصائيات كاملة',
    patch: {
      feedDensity: 'compact',
      composerFontSize: 'sm',
      showStoriesBar: true,
      showTrendingBar: true,
      showHashtagsRow: true,
      showViewCounts: true,
      confirmBeforeDelete: false,
    },
  },
];

function storageKey(uid: string): string {
  return `assem_community_settings_v2_${uid || 'guest'}`;
}

export function loadCommunitySettings(uid: string): CommunitySettings {
  try {
    const raw = localStorage.getItem(storageKey(uid));
    if (!raw) return { ...DEFAULT_COMMUNITY_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<CommunitySettings>;
    return {
      ...DEFAULT_COMMUNITY_SETTINGS,
      ...parsed,
      mutedKeywords: Array.isArray(parsed.mutedKeywords)
        ? parsed.mutedKeywords.filter((k) => typeof k === 'string')
        : [],
      mutedAuthors: Array.isArray(parsed.mutedAuthors)
        ? parsed.mutedAuthors.filter((a) => typeof a === 'string')
        : [],
    };
  } catch {
    return { ...DEFAULT_COMMUNITY_SETTINGS };
  }
}

export function saveCommunitySettingsLocal(
  uid: string,
  next: CommunitySettings
): void {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export async function syncCommunitySettingsCloud(
  uid: string,
  next: CommunitySettings
): Promise<void> {
  if (!uid) return;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'community_settings'),
      {
        ...next,
        mutedKeywords: next.mutedKeywords.slice(0, 60),
        mutedAuthors: next.mutedAuthors.slice(0, 60),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-fatal offline fallback
  }
}

export async function fetchCommunitySettingsCloud(
  uid: string
): Promise<CommunitySettings | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'community_settings'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<CommunitySettings>;
    return {
      ...DEFAULT_COMMUNITY_SETTINGS,
      ...data,
      mutedKeywords: Array.isArray(data.mutedKeywords) ? data.mutedKeywords : [],
      mutedAuthors: Array.isArray(data.mutedAuthors) ? data.mutedAuthors : [],
    };
  } catch {
    return null;
  }
}
