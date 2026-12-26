import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { CoverTheme } from '../types';

export type MegaThemePresetId =
  | 'default'
  | 'midnight_cyan'
  | 'royal_gold'
  | 'emerald_oasis'
  | 'crimson_phoenix'
  | 'violet_nebula'
  | 'arctic_aurora'
  | 'desert_amber'
  | 'obsidian_stealth'
  | 'rose_quartz';

export type ProfileFrameId =
  | 'none'
  | 'cyan_halo'
  | 'royal_gold'
  | 'phoenix_fire'
  | 'emerald_aura'
  | 'nebula_ring'
  | 'diamond_prism';

export type AmbientMixId = 'none' | 'rain' | 'night' | 'library' | 'space';

export interface MegaSettings {
  // 1. Watch & Read Together
  watchAutoSync: boolean;
  watchSyncToleranceSec: number;
  watchShowReactions: boolean;
  watchShowSideChat: boolean;
  watchDefaultPrivacy: 'public' | 'invite_only';
  watchMaxParticipants: number;
  watchAutoJoinAudio: boolean;

  // 2. Author Studio
  authorAutoSaveSec: number;
  authorDefaultCover: CoverTheme;
  authorShowWordCount: boolean;
  authorSpellHighlight: boolean;
  authorDefaultFont: 'cairo' | 'amiri' | 'tajawal';
  authorExportFormat: 'html_epub' | 'txt' | 'print_pdf';
  authorAllowCommentsByDefault: boolean;

  // 3. Groups & Channels
  groupsDefaultSort: 'newest' | 'active' | 'members';
  groupsAutoPlayPolls: boolean;
  groupsShowPinnedBanner: boolean;
  groupsNotifyMentions: boolean;
  groupsCompactMessages: boolean;
  groupsDefaultPrivacy: 'public' | 'private';

  // 4. Assem Reels
  reelsAutoPlay: boolean;
  reelsLoop: boolean;
  reelsStartMuted: boolean;
  reelsShowCaptions: boolean;
  reelsQuality: 'auto' | 'high' | 'data_saver';
  reelsSwipeHints: boolean;

  // 5. Audiobook & Voice Assistant
  audioVoiceRate: number;
  audioVoicePitch: number;
  audioVoiceLang: 'ar-SA' | 'ar-EG' | 'ar';
  audioAmbientMix: AmbientMixId;
  audioAmbientVolume: number;
  audioSleepTimerMin: number;
  audioAutoAdvanceChapter: boolean;

  // 6. Gamification & Ranks
  xpEnabled: boolean;
  xpDailyGoal: number;
  xpShowRankBadge: boolean;
  xpShowLeaderboard: boolean;
  xpCelebrateLevelUp: boolean;
  xpStreakReminder: boolean;

  // 7. Highlights, Notes & Flashcards
  hlDefaultColor: 'gold' | 'cyan' | 'emerald' | 'rose' | 'violet';
  hlShowInReader: boolean;
  hlAutoFlashcard: boolean;
  hlQuizShuffle: boolean;
  hlQuizDailyTarget: number;

  // 8. Push Notifications
  pushEnabled: boolean;
  pushChat: boolean;
  pushGroups: boolean;
  pushWatchRooms: boolean;
  pushAchievements: boolean;
  pushDailyReminder: boolean;
  pushQuietStart: string; // HH:MM
  pushQuietEnd: string;   // HH:MM

  // 9. Theme & Frames Store
  themePresetId: MegaThemePresetId;
  profileFrameId: ProfileFrameId;
  frameAnimate: boolean;
  themeApplyToPanels: boolean;

  // 10. Encrypted Cloud Backup
  backupAutoWeekly: boolean;
  backupIncludeDrafts: boolean;
  backupIncludeHighlights: boolean;
  backupIncludeSettings: boolean;
  backupEncryptByDefault: boolean;

  // Onboarding Tutorial
  onboardingAutoShow: boolean;
  onboardingShowTips: boolean;
}

export const DEFAULT_MEGA_SETTINGS: MegaSettings = {
  watchAutoSync: true,
  watchSyncToleranceSec: 2,
  watchShowReactions: true,
  watchShowSideChat: true,
  watchDefaultPrivacy: 'public',
  watchMaxParticipants: 25,
  watchAutoJoinAudio: false,

  authorAutoSaveSec: 15,
  authorDefaultCover: 'cosmos',
  authorShowWordCount: true,
  authorSpellHighlight: true,
  authorDefaultFont: 'amiri',
  authorExportFormat: 'html_epub',
  authorAllowCommentsByDefault: true,

  groupsDefaultSort: 'active',
  groupsAutoPlayPolls: true,
  groupsShowPinnedBanner: true,
  groupsNotifyMentions: true,
  groupsCompactMessages: false,
  groupsDefaultPrivacy: 'public',

  reelsAutoPlay: true,
  reelsLoop: true,
  reelsStartMuted: false,
  reelsShowCaptions: true,
  reelsQuality: 'auto',
  reelsSwipeHints: true,

  audioVoiceRate: 1.0,
  audioVoicePitch: 1.0,
  audioVoiceLang: 'ar-SA',
  audioAmbientMix: 'none',
  audioAmbientVolume: 0.25,
  audioSleepTimerMin: 0,
  audioAutoAdvanceChapter: true,

  xpEnabled: true,
  xpDailyGoal: 120,
  xpShowRankBadge: true,
  xpShowLeaderboard: true,
  xpCelebrateLevelUp: true,
  xpStreakReminder: true,

  hlDefaultColor: 'gold',
  hlShowInReader: true,
  hlAutoFlashcard: true,
  hlQuizShuffle: true,
  hlQuizDailyTarget: 10,

  pushEnabled: true,
  pushChat: true,
  pushGroups: true,
  pushWatchRooms: true,
  pushAchievements: true,
  pushDailyReminder: false,
  pushQuietStart: '23:00',
  pushQuietEnd: '07:00',

  themePresetId: 'default',
  profileFrameId: 'cyan_halo',
  frameAnimate: true,
  themeApplyToPanels: true,

  backupAutoWeekly: false,
  backupIncludeDrafts: true,
  backupIncludeHighlights: true,
  backupIncludeSettings: true,
  backupEncryptByDefault: true,

  onboardingAutoShow: true,
  onboardingShowTips: true,
};

export interface ThemeStorePreset {
  id: MegaThemePresetId;
  name: string;
  desc: string;
  swatch: string;
  bgCss: string;
  accentHex: string;
  badgeText: string;
  free?: boolean;
}

export const THEME_STORE_PRESETS: ThemeStorePreset[] = [
  {
    id: 'default',
    name: 'الفضاء الكلاسيكي',
    desc: 'السمة الأصلية المتوازنة لمنصة عاصم',
    swatch: 'linear-gradient(135deg,#0f172a,#0891b2,#6d28d9)',
    bgCss: '',
    accentHex: '#22d3ee',
    badgeText: 'أصلي',
    free: true,
  },
  {
    id: 'midnight_cyan',
    name: 'نيون منتصف الليل',
    desc: 'أزرق داكن عميق مع توهج سماوي كهربائي',
    swatch: 'linear-gradient(135deg,#020617,#0e7490,#38bdf8)',
    bgCss: 'radial-gradient(circle at 20% 15%, rgba(6,182,212,0.22), transparent 45%), linear-gradient(180deg, #020617 0%, #051324 100%)',
    accentHex: '#38bdf8',
    badgeText: 'شائع',
    free: true,
  },
  {
    id: 'royal_gold',
    name: 'الذهب الملكي',
    desc: 'فخامة ليلية مع لمسات ذهبية دافئة',
    swatch: 'linear-gradient(135deg,#0c0a09,#92400e,#f59e0b)',
    bgCss: 'radial-gradient(circle at 80% 10%, rgba(245,158,11,0.22), transparent 48%), linear-gradient(180deg, #090705 0%, #171109 100%)',
    accentHex: '#fbbf24',
    badgeText: 'فاخر',
    free: true,
  },
  {
    id: 'emerald_oasis',
    name: 'واحة الزمرد',
    desc: 'أخضر زمردي هادئ مريح للقراءة الطويلة',
    swatch: 'linear-gradient(135deg,#022c22,#047857,#34d399)',
    bgCss: 'radial-gradient(circle at 25% 20%, rgba(16,185,129,0.2), transparent 45%), linear-gradient(180deg, #021410 0%, #06281f 100%)',
    accentHex: '#34d399',
    badgeText: 'مريح للعين',
    free: true,
  },
  {
    id: 'crimson_phoenix',
    name: 'جناح العنقاء',
    desc: 'تدرج قرمزي وناري مستوحى من رواية طائر العنقاء',
    swatch: 'linear-gradient(135deg,#1c060c,#9f1239,#fb7185)',
    bgCss: 'radial-gradient(circle at 75% 20%, rgba(244,63,94,0.22), transparent 45%), linear-gradient(180deg, #120409 0%, #240914 100%)',
    accentHex: '#fb7185',
    badgeText: 'حصري',
    free: true,
  },
  {
    id: 'violet_nebula',
    name: 'سديم المجرة',
    desc: 'بنفسجي كوني عميق مع أضواء فوشيا خافتة',
    swatch: 'linear-gradient(135deg,#140826,#6d28d9,#e879f9)',
    bgCss: 'radial-gradient(circle at 50% 10%, rgba(168,85,247,0.24), transparent 50%), linear-gradient(180deg, #0b0518 0%, #1a0b33 100%)',
    accentHex: '#c084fc',
    badgeText: 'خيالي',
    free: true,
  },
  {
    id: 'arctic_aurora',
    name: 'الشفق القطبي',
    desc: 'مزيج تركوازي وزرقاوي ناعم مستوحى من الشمال',
    swatch: 'linear-gradient(135deg,#041f2a,#0f766e,#2dd4bf)',
    bgCss: 'radial-gradient(circle at 30% 10%, rgba(45,212,191,0.2), transparent 48%), radial-gradient(circle at 80% 80%, rgba(56,189,248,0.16), transparent 50%), linear-gradient(180deg, #03121a 0%, #06212c 100%)',
    accentHex: '#2dd4bf',
    badgeText: 'هادئ',
    free: true,
  },
  {
    id: 'desert_amber',
    name: 'غروب الصحراء',
    desc: 'دفء الكهرمان والطين العربي الأصيل',
    swatch: 'linear-gradient(135deg,#1c1108,#b45309,#fdba74)',
    bgCss: 'radial-gradient(circle at 70% 15%, rgba(251,146,60,0.22), transparent 48%), linear-gradient(180deg, #140c06 0%, #24160a 100%)',
    accentHex: '#fb923c',
    badgeText: 'دافئ',
    free: true,
  },
  {
    id: 'obsidian_stealth',
    name: 'الأوبسيديان الداكن',
    desc: 'سواد OLED نقي لتوفير البطارية وتركيز أقصى',
    swatch: 'linear-gradient(135deg,#000000,#1e293b,#64748b)',
    bgCss: 'linear-gradient(180deg, #000000 0%, #06090f 100%)',
    accentHex: '#94a3b8',
    badgeText: 'OLED',
    free: true,
  },
  {
    id: 'rose_quartz',
    name: 'كوارتز الورد',
    desc: 'لمسات وردية أنيقة مع تباين ليلي ناعم',
    swatch: 'linear-gradient(135deg,#1a0c18,#be185d,#f9a8d4)',
    bgCss: 'radial-gradient(circle at 25% 15%, rgba(244,114,182,0.2), transparent 45%), linear-gradient(180deg, #120812 0%, #220e1e 100%)',
    accentHex: '#f472b6',
    badgeText: 'أنيق',
    free: true,
  },
];

export interface ProfileFrameDef {
  id: ProfileFrameId;
  name: string;
  desc: string;
  ringClass: string;
  glowCss: string;
}

export const PROFILE_FRAMES: ProfileFrameDef[] = [
  {
    id: 'none',
    name: 'بدون إطار',
    desc: 'المظهر الطبيعي للصورة الشخصية',
    ringClass: 'ring-1 ring-white/20',
    glowCss: 'none',
  },
  {
    id: 'cyan_halo',
    name: 'الهالة السماوية',
    desc: 'حافة نيون سماوية نابضة بالحيوية',
    ringClass: 'ring-2 ring-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.65)]',
    glowCss: '0 0 18px rgba(34,211,238,0.65)',
  },
  {
    id: 'royal_gold',
    name: 'الإطار الملكي',
    desc: 'تاج ذهبي فاخر للمبدعين والقراء المميزين',
    ringClass: 'ring-[3px] ring-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.75)]',
    glowCss: '0 0 22px rgba(251,191,36,0.75)',
  },
  {
    id: 'phoenix_fire',
    name: 'لهب العنقاء',
    desc: 'هالة متوهجة تجمع القرمزي والبرتقالي',
    ringClass: 'ring-[3px] ring-rose-400 shadow-[0_0_22px_rgba(251,113,133,0.75)]',
    glowCss: '0 0 22px rgba(251,113,133,0.75)',
  },
  {
    id: 'emerald_aura',
    name: 'طاقة الزمرد',
    desc: 'توهج أخضر نقي لعشاق الهدوء والتركيز',
    ringClass: 'ring-[3px] ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.7)]',
    glowCss: '0 0 20px rgba(52,211,153,0.7)',
  },
  {
    id: 'nebula_ring',
    name: 'حلقة السديم',
    desc: 'طيف كوني بنفسجي وفوشيا متدرج',
    ringClass: 'ring-[3px] ring-fuchsia-400 shadow-[0_0_24px_rgba(232,121,249,0.7)]',
    glowCss: '0 0 24px rgba(232,121,249,0.7)',
  },
  {
    id: 'diamond_prism',
    name: 'منشور الماس',
    desc: 'بريق أبيض ثلجي عالي الفخامة',
    ringClass: 'ring-[3px] ring-sky-100 shadow-[0_0_24px_rgba(224,242,254,0.85)]',
    glowCss: '0 0 24px rgba(224,242,254,0.85)',
  },
];

export function getProfileFrameDef(id?: ProfileFrameId): ProfileFrameDef {
  return PROFILE_FRAMES.find((f) => f.id === id) ?? PROFILE_FRAMES[0];
}

export function applyMegaThemePreset(id: MegaThemePresetId): void {
  if (typeof document === 'undefined') return;
  const preset = THEME_STORE_PRESETS.find((t) => t.id === id) ?? THEME_STORE_PRESETS[0];
  const root = document.documentElement;
  root.setAttribute('data-mega-theme', preset.id);
  root.style.setProperty('--mega-accent', preset.accentHex);
  if (preset.bgCss) {
    root.style.setProperty('--mega-bg', preset.bgCss);
    document.body.style.backgroundImage = preset.bgCss;
    document.body.style.backgroundAttachment = 'fixed';
  } else {
    root.style.removeProperty('--mega-bg');
    document.body.style.backgroundImage = '';
    document.body.style.backgroundAttachment = '';
  }
}

export interface HighlightItem {
  id: string;
  quote: string;
  note: string;
  bookTitle: string;
  chapterTitle: string;
  color: 'gold' | 'cyan' | 'emerald' | 'rose' | 'violet';
  flashcardFront?: string;
  flashcardBack?: string;
  mastery: number; // 0..3
  createdAt: number;
}

export interface AuthorChapterDraft {
  id: string;
  title: string;
  body: string;
}

export interface AuthorCharacter {
  id: string;
  name: string;
  role: string;
  notes: string;
}

export interface AuthorDraft {
  id: string;
  title: string;
  tagline: string;
  genre: string;
  coverTheme: CoverTheme;
  scheduledDate?: string;
  worldNotes: string;
  chapters: AuthorChapterDraft[];
  characters: AuthorCharacter[];
  updatedAt: number;
  publishedNovelId?: string;
}

export interface GamificationBadge {
  id: string;
  title: string;
  desc: string;
  icon: string;
  xpReward: number;
  condition: (state: MegaState) => boolean;
}

export interface MegaState {
  xp: number;
  dailyXp: number;
  dailyDate: string;
  streakDays: number;
  lastActiveDate: string;
  unlockedBadgeIds: string[];
  stats: {
    chaptersRead: number;
    highlightsAdded: number;
    flashcardsReviewed: number;
    watchRoomsJoined: number;
    groupsJoined: number;
    groupMessagesSent: number;
    draftsPublished: number;
    reelsWatched: number;
    audioMinutes: number;
    backupsCompleted: number;
    themesTried: number;
    onboardingDone: number;
  };
  settings: MegaSettings;
  highlights: HighlightItem[];
  authorDrafts: AuthorDraft[];
  lastCloudBackupAt?: string;
  likedReelIds: string[];
  savedReelIds: string[];
  joinedGroupIds: string[];
}

export interface RankTier {
  level: number;
  title: string;
  minXp: number;
  maxXp: number;
  color: string;
}

export const RANK_TIERS: RankTier[] = [
  { level: 1, title: 'رحّال المبتدئ', minXp: 0, maxXp: 150, color: '#94a3b8' },
  { level: 2, title: 'قارئ النجوم', minXp: 150, maxXp: 350, color: '#38bdf8' },
  { level: 3, title: 'مستكشف المجرة', minXp: 350, maxXp: 650, color: '#34d399' },
  { level: 4, title: 'صديق الحرف', minXp: 650, maxXp: 1050, color: '#fbbf24' },
  { level: 5, title: 'حارس المكتبة', minXp: 1050, maxXp: 1600, color: '#fb923c' },
  { level: 6, title: 'حكيم الفضاء', minXp: 1600, maxXp: 2300, color: '#c084fc' },
  { level: 7, title: 'أديب السديم', minXp: 2300, maxXp: 3200, color: '#f472b6' },
  { level: 8, title: 'أسطورة العنقاء', minXp: 3200, maxXp: 4500, color: '#fb7185' },
  { level: 9, title: 'سيد الأكوان', minXp: 4500, maxXp: 6500, color: '#22d3ee' },
  { level: 10, title: 'تاج عاصم الخالد', minXp: 6500, maxXp: 10000, color: '#fde047' },
];

export function getRankForXp(xp: number): RankTier & { progressPct: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  let matched = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (safeXp >= tier.minXp) matched = tier;
  }
  const span = Math.max(1, matched.maxXp - matched.minXp);
  const pct =
    matched.level === RANK_TIERS[RANK_TIERS.length - 1].level
      ? 100
      : Math.min(100, Math.round(((safeXp - matched.minXp) / span) * 100));
  return { ...matched, progressPct: pct };
}

export const GAMIFICATION_BADGES: GamificationBadge[] = [
  { id: 'first_step', title: 'الخطوة الأولى', desc: 'إكمال أو بدء دليل الاستخدام', icon: '🚀', xpReward: 25, condition: (s) => s.stats.onboardingDone > 0 },
  { id: 'note_keeper', title: 'صائد الاقتباسات', desc: 'حفظ أول تظليل أو ملاحظة', icon: '✨', xpReward: 40, condition: (s) => s.stats.highlightsAdded >= 1 },
  { id: 'memory_master', title: 'ذاكرة فولاذية', desc: 'مراجعة 5 بطاقات حفظ', icon: '🧠', xpReward: 60, condition: (s) => s.stats.flashcardsReviewed >= 5 },
  { id: 'watch_host', title: 'رفيق القراءة', desc: 'الانضمام إلى غرفة قراءة أو مشاهدة', icon: '🎬', xpReward: 50, condition: (s) => s.stats.watchRoomsJoined >= 1 },
  { id: 'community_star', title: 'نجم المجموعات', desc: 'إرسال 3 رسائل في المجموعات والقنوات', icon: '👥', xpReward: 55, condition: (s) => s.stats.groupMessagesSent >= 3 },
  { id: 'author_debut', title: 'ميلاد كاتب', desc: 'نشر أول رواية من استوديو التأليف', icon: '✍️', xpReward: 120, condition: (s) => s.stats.draftsPublished >= 1 },
  { id: 'reel_explorer', title: 'مستكشف الريلز', desc: 'مشاهدة 5 مقاطع قصيرة', icon: '📱', xpReward: 40, condition: (s) => s.stats.reelsWatched >= 5 },
  { id: 'audio_lover', title: 'مُصغي الأجواء', desc: 'تشغيل الكتب المسموعة لمدة دقيقة أو أكثر', icon: '🎧', xpReward: 45, condition: (s) => s.stats.audioMinutes >= 1 },
  { id: 'style_icon', title: 'مصمم الهوية', desc: 'تجربة ثيمين أو أكثر من المتجر', icon: '🎨', xpReward: 35, condition: (s) => s.stats.themesTried >= 2 },
  { id: 'vault_guardian', title: 'حارس الخزنة', desc: 'إنشاء نسخة احتياطية مشفرة', icon: '🔐', xpReward: 80, condition: (s) => s.stats.backupsCompleted >= 1 },
  { id: 'streak_3', title: 'شعلة المثابرة', desc: 'الاستمرار 3 أيام متتالية', icon: '🔥', xpReward: 90, condition: (s) => s.streakDays >= 3 },
  { id: 'xp_500', title: 'نخبة المنصة', desc: 'الوصول إلى 500 نقطة خبرة XP', icon: '👑', xpReward: 100, condition: (s) => s.xp >= 500 },
];

const MEGA_STORAGE_KEY = 'assem_mega_state_v1';
const ONBOARDING_STORAGE_KEY = 'assem_onboarding_tour_v1';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createInitialState(): MegaState {
  const today = todayIso();
  return {
    xp: 35,
    dailyXp: 0,
    dailyDate: today,
    streakDays: 1,
    lastActiveDate: today,
    unlockedBadgeIds: [],
    stats: {
      chaptersRead: 0,
      highlightsAdded: 1,
      flashcardsReviewed: 0,
      watchRoomsJoined: 0,
      groupsJoined: 0,
      groupMessagesSent: 0,
      draftsPublished: 0,
      reelsWatched: 0,
      audioMinutes: 0,
      backupsCompleted: 0,
      themesTried: 1,
      onboardingDone: 0,
    },
    settings: { ...DEFAULT_MEGA_SETTINGS },
    highlights: [
      {
        id: 'hl-welcome-1',
        quote: 'الأملُ ليس انتظارُ أن تتوقف العاصفة، بل أن تتعلّم التحليق وسط السماء رغم الغيوم.',
        note: 'اقتباس ترحيبي — يمكنك إضافة ملاحظاتك وبطاقات الحفظ من أي رواية أو كتاب.',
        bookTitle: 'عالم الأمل',
        chapterTitle: 'مدخل الرحلة',
        color: 'gold',
        flashcardFront: 'ما معنى الأمل الحقيقي في عالم الأمل؟',
        flashcardBack: 'أن تتعلم التحليق وسط السماء رغم الغيوم، لا أن تنتظر توقف العاصفة.',
        mastery: 0,
        createdAt: Date.now(),
      },
    ],
    authorDrafts: [
      {
        id: 'draft-welcome-1',
        title: 'مخطوطتي الأولى',
        tagline: 'مسودة قابلة للتعديل والتصدير والنشر في المنصة',
        genre: 'خيال عربي',
        coverTheme: 'cosmos',
        worldNotes: 'اكتب هنا قوانين عالم روايتك، الأماكن الرئيسية، والأجواء العامة.',
        characters: [
          { id: 'ch-1', name: 'البطل الأول', role: 'الشخصية المحورية', notes: 'طموحه وشغفه ودوافعه في القصة.' },
        ],
        chapters: [
          {
            id: 'chap-1',
            title: 'الفصل الأول: البداية',
            body: 'هنا تبدأ حكايتك... اكتب أفكارك ومشاهدك بحرية تامة، ثم احفظها أو صدّرها ككتاب إلكتروني أو انشرها مباشرة للمجتمع.',
          },
        ],
        updatedAt: Date.now(),
      },
    ],
    likedReelIds: [],
    savedReelIds: [],
    joinedGroupIds: ['grp-readers-lounge'],
  };
}

let cachedState: MegaState | null = null;
const listeners = new Set<(state: MegaState) => void>();

function notifyListeners(state: MegaState): void {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch {
      // ignore listener errors
    }
  });
}

export function loadMegaState(): MegaState {
  if (cachedState) return cachedState;
  try {
    const raw = localStorage.getItem(MEGA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MegaState>;
      const base = createInitialState();
      const merged: MegaState = {
        ...base,
        ...parsed,
        stats: { ...base.stats, ...(parsed.stats ?? {}) },
        settings: { ...DEFAULT_MEGA_SETTINGS, ...(parsed.settings ?? {}) },
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : base.highlights,
        authorDrafts: Array.isArray(parsed.authorDrafts) && parsed.authorDrafts.length > 0 ? parsed.authorDrafts : base.authorDrafts,
        unlockedBadgeIds: Array.isArray(parsed.unlockedBadgeIds) ? parsed.unlockedBadgeIds : [],
        likedReelIds: Array.isArray(parsed.likedReelIds) ? parsed.likedReelIds : [],
        savedReelIds: Array.isArray(parsed.savedReelIds) ? parsed.savedReelIds : [],
        joinedGroupIds: Array.isArray(parsed.joinedGroupIds) ? parsed.joinedGroupIds : base.joinedGroupIds,
      };
      // Update streak if a new day started
      const today = todayIso();
      if (merged.dailyDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
        merged.streakDays = merged.lastActiveDate === yIso ? merged.streakDays + 1 : 1;
        merged.dailyXp = 0;
        merged.dailyDate = today;
        merged.lastActiveDate = today;
      }
      cachedState = merged;
      return merged;
    }
  } catch {
    // ignore storage errors
  }
  cachedState = createInitialState();
  return cachedState;
}

export function saveMegaState(next: MegaState): MegaState {
  cachedState = next;
  try {
    localStorage.setItem(MEGA_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  notifyListeners(next);
  return next;
}

export function subscribeMegaState(fn: (state: MegaState) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function updateMegaSettings(patch: Partial<MegaSettings>): MegaState {
  const cur = loadMegaState();
  const nextSettings = { ...cur.settings, ...patch };
  let themesTried = cur.stats.themesTried;
  if (patch.themePresetId && patch.themePresetId !== cur.settings.themePresetId) {
    applyMegaThemePreset(patch.themePresetId);
    themesTried += 1;
  }
  const next = saveMegaState({
    ...cur,
    settings: nextSettings,
    stats: { ...cur.stats, themesTried },
  });
  return next;
}

export interface XpAwardResult {
  state: MegaState;
  unlockedBadges: GamificationBadge[];
  leveledUp: boolean;
  newLevel: number;
}

export function awardMegaXp(
  amount: number,
  statPatch?: Partial<MegaState['stats']>
): XpAwardResult {
  const cur = loadMegaState();
  const today = todayIso();
  const prevLevel = getRankForXp(cur.xp).level;

  const nextStats = { ...cur.stats };
  if (statPatch) {
    (Object.keys(statPatch) as Array<keyof MegaState['stats']>).forEach((k) => {
      nextStats[k] = (nextStats[k] || 0) + (statPatch[k] || 0);
    });
  }

  const gained = cur.settings.xpEnabled ? Math.max(0, amount) : 0;
  const working: MegaState = {
    ...cur,
    xp: cur.xp + gained,
    dailyXp: cur.dailyDate === today ? cur.dailyXp + gained : gained,
    dailyDate: today,
    lastActiveDate: today,
    stats: nextStats,
  };

  const newlyUnlocked: GamificationBadge[] = [];
  const unlockedSet = new Set(working.unlockedBadgeIds);
  for (const badge of GAMIFICATION_BADGES) {
    if (!unlockedSet.has(badge.id) && badge.condition(working)) {
      unlockedSet.add(badge.id);
      newlyUnlocked.push(badge);
      if (working.settings.xpEnabled) {
        working.xp += badge.xpReward;
        working.dailyXp += badge.xpReward;
      }
    }
  }
  working.unlockedBadgeIds = Array.from(unlockedSet);

  const saved = saveMegaState(working);
  const newLevel = getRankForXp(saved.xp).level;
  return {
    state: saved,
    unlockedBadges: newlyUnlocked,
    leveledUp: newLevel > prevLevel,
    newLevel,
  };
}

// Onboarding Tour state
interface OnboardingRecord {
  completedByUid: Record<string, boolean>;
  skippedOnce?: boolean;
}

function readOnboardingRecord(): OnboardingRecord {
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as OnboardingRecord;
  } catch {
    // ignore
  }
  return { completedByUid: {} };
}

export function shouldAutoShowOnboarding(uid: string): boolean {
  const s = loadMegaState();
  if (!s.settings.onboardingAutoShow) return false;
  const rec = readOnboardingRecord();
  const key = uid || '__guest__';
  return !rec.completedByUid[key];
}

export function markOnboardingCompleted(uid: string, skipped = false): void {
  const rec = readOnboardingRecord();
  const key = uid || '__guest__';
  rec.completedByUid[key] = true;
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // ignore
  }
  if (!skipped) {
    awardMegaXp(25, { onboardingDone: 1 });
  }
}

export function resetOnboardingTour(uid?: string): void {
  const rec = readOnboardingRecord();
  if (uid) {
    delete rec.completedByUid[uid];
  } else {
    rec.completedByUid = {};
  }
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // ignore
  }
  updateMegaSettings({ onboardingAutoShow: true });
}

// Push Notifications helpers
export function isWithinQuietHours(startHHMM: string, endHHMM: string): boolean {
  const parse = (v: string) => {
    const [h, m] = v.split(':').map((n) => parseInt(n, 10));
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return h * 60 + m;
  };
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = parse(startHHMM);
  const e = parse(endHHMM);
  if (s === e) return false;
  if (s < e) return cur >= s && cur < e;
  return cur >= s || cur < e;
}

export type PushPermissionState = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<PushPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch {
    return Notification.permission;
  }
}

export function sendLocalPushAlert(
  title: string,
  body: string,
  category: 'chat' | 'groups' | 'watch' | 'achievements' | 'test' = 'test'
): { delivered: boolean; reason?: string } {
  const s = loadMegaState().settings;
  if (category !== 'test') {
    if (!s.pushEnabled) return { delivered: false, reason: 'disabled' };
    if (category === 'chat' && !s.pushChat) return { delivered: false, reason: 'cat_off' };
    if (category === 'groups' && !s.pushGroups) return { delivered: false, reason: 'cat_off' };
    if (category === 'watch' && !s.pushWatchRooms) return { delivered: false, reason: 'cat_off' };
    if (category === 'achievements' && !s.pushAchievements) return { delivered: false, reason: 'cat_off' };
    if (isWithinQuietHours(s.pushQuietStart, s.pushQuietEnd)) {
      return { delivered: false, reason: 'quiet_hours' };
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { delivered: false, reason: 'unsupported' };
  }
  if (Notification.permission !== 'granted') {
    return { delivered: false, reason: 'no_permission' };
  }
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      dir: 'rtl',
      lang: 'ar',
    });
    return { delivered: true };
  } catch {
    return { delivered: false, reason: 'iframe_blocked' };
  }
}

// Author Studio Export helpers (100% iframe-safe Downloads)
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildAuthorBookHtml(draft: AuthorDraft, authorName: string): string {
  const chaptersHtml = draft.chapters
    .map(
      (c, i) => `
      <section style="page-break-before:${i === 0 ? 'auto' : 'always'}; margin-bottom:40px;">
        <h2 style="color:#0e7490; font-size:22px; margin-bottom:12px;">${escapeHtml(c.title)}</h2>
        <div style="white-space:pre-wrap; line-height:2; font-size:16px; color:#1e293b;">${escapeHtml(c.body)}</div>
      </section>`
    )
    .join('\n');

  const charsHtml = draft.characters.length
    ? `<section style="margin-top:40px; border-top:1px solid #cbd5e1; padding-top:20px;">
        <h3 style="color:#334155;">دليل الشخصيات</h3>
        <ul>${draft.characters
          .map(
            (ch) =>
              `<li><strong>${escapeHtml(ch.name)}</strong> (${escapeHtml(ch.role)}): ${escapeHtml(ch.notes)}</li>`
          )
          .join('')}</ul>
       </section>`
    : '';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(draft.title)}</title>
<style>
  body { font-family: 'Cairo', 'Amiri', Tahoma, sans-serif; max-width: 780px; margin: 40px auto; padding: 24px; background: #fffdf7; color: #0f172a; }
  header { text-align:center; padding: 36px 20px; border-bottom: 3px double #0e7490; margin-bottom: 36px; }
  @media print { body { margin: 0; background: #fff; } .no-print { display:none; } }
</style>
</head>
<body>
  <div class="no-print" style="text-align:left; margin-bottom:12px;">
    <button onclick="window.print()" style="padding:8px 16px; background:#0e7490; color:#fff; border:none; border-radius:8px; cursor:pointer;">طباعة / حفظ كـ PDF</button>
  </div>
  <header>
    <p style="color:#64748b; font-size:13px;">${escapeHtml(draft.genre || 'رواية')}</p>
    <h1 style="font-size:34px; margin:8px 0;">${escapeHtml(draft.title)}</h1>
    <p style="font-size:16px; color:#475569;">${escapeHtml(draft.tagline || '')}</p>
    <p style="font-size:14px; color:#0e7490; margin-top:12px;">تأليف: ${escapeHtml(authorName)}</p>
  </header>
  ${chaptersHtml}
  ${charsHtml}
</body>
</html>`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Encrypted Cloud Backup (AES-GCM via Web Crypto API)
function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x2000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buf = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface BackupEnvelope {
  encrypted: boolean;
  version: number;
  createdAt: string;
  salt?: string;
  iv?: string;
  payload: string;
}

export async function buildBackupEnvelope(state: MegaState, passphrase: string): Promise<BackupEnvelope> {
  const subset = {
    xp: state.xp,
    streakDays: state.streakDays,
    stats: state.stats,
    unlockedBadgeIds: state.unlockedBadgeIds,
    likedReelIds: state.likedReelIds,
    savedReelIds: state.savedReelIds,
    joinedGroupIds: state.joinedGroupIds,
    settings: state.settings.backupIncludeSettings ? state.settings : undefined,
    highlights: state.settings.backupIncludeHighlights ? state.highlights : undefined,
    authorDrafts: state.settings.backupIncludeDrafts ? state.authorDrafts : undefined,
  };
  const json = JSON.stringify(subset);
  const createdAt = new Date().toISOString();

  if (passphrase.trim().length > 0 && typeof crypto !== 'undefined' && crypto.subtle) {
    const saltBuf = new ArrayBuffer(16);
    const salt = new Uint8Array(saltBuf);
    crypto.getRandomValues(salt);
    const ivBuf = new ArrayBuffer(12);
    const iv = new Uint8Array(ivBuf);
    crypto.getRandomValues(iv);
    const key = await deriveAesKey(passphrase.trim(), salt);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json));
    return {
      encrypted: true,
      version: 1,
      createdAt,
      salt: bytesToB64(salt),
      iv: bytesToB64(iv),
      payload: bytesToB64(new Uint8Array(cipher)),
    };
  }

  return {
    encrypted: false,
    version: 1,
    createdAt,
    payload: json,
  };
}

export async function parseBackupEnvelope(
  envelope: BackupEnvelope,
  passphrase: string
): Promise<Partial<MegaState>> {
  if (envelope.encrypted) {
    if (!passphrase.trim()) {
      throw new Error('النسخة مشفرة — يرجى إدخال كلمة المرور السرية للاستعادة.');
    }
    if (!envelope.salt || !envelope.iv) {
      throw new Error('بيانات التشفير غير مكتملة.');
    }
    const salt = b64ToBytes(envelope.salt);
    const iv = b64ToBytes(envelope.iv);
    const key = await deriveAesKey(passphrase.trim(), salt);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      b64ToBytes(envelope.payload)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf)) as Partial<MegaState>;
  }
  return JSON.parse(envelope.payload) as Partial<MegaState>;
}

export async function saveMegaCloudBackup(uid: string, passphrase: string): Promise<string> {
  const cur = loadMegaState();
  const envelope = await buildBackupEnvelope(cur, passphrase);
  await setDoc(doc(db, 'users', uid, 'private', 'mega_backup'), {
    ...envelope,
    uid,
    updatedAt: serverTimestamp(),
  });
  const stamp = envelope.createdAt;
  const next = saveMegaState({ ...cur, lastCloudBackupAt: stamp });
  awardMegaXp(40, { backupsCompleted: 1 });
  return next.lastCloudBackupAt ?? stamp;
}

export async function restoreMegaCloudBackup(uid: string, passphrase: string): Promise<MegaState> {
  const snap = await getDoc(doc(db, 'users', uid, 'private', 'mega_backup'));
  if (!snap.exists()) {
    throw new Error('لا توجد نسخة احتياطية سحابية محفوظة لهذا الحساب بعد.');
  }
  const data = snap.data() as BackupEnvelope;
  const restored = await parseBackupEnvelope(data, passphrase);
  const cur = loadMegaState();
  const merged: MegaState = {
    ...cur,
    xp: typeof restored.xp === 'number' ? Math.max(cur.xp, restored.xp) : cur.xp,
    streakDays: typeof restored.streakDays === 'number' ? Math.max(cur.streakDays, restored.streakDays) : cur.streakDays,
    stats: { ...cur.stats, ...(restored.stats ?? {}) },
    unlockedBadgeIds: Array.isArray(restored.unlockedBadgeIds)
      ? Array.from(new Set([...cur.unlockedBadgeIds, ...restored.unlockedBadgeIds]))
      : cur.unlockedBadgeIds,
    settings: restored.settings ? { ...DEFAULT_MEGA_SETTINGS, ...restored.settings } : cur.settings,
    highlights: Array.isArray(restored.highlights) ? restored.highlights : cur.highlights,
    authorDrafts: Array.isArray(restored.authorDrafts) && restored.authorDrafts.length > 0 ? restored.authorDrafts : cur.authorDrafts,
    likedReelIds: Array.isArray(restored.likedReelIds) ? restored.likedReelIds : cur.likedReelIds,
    savedReelIds: Array.isArray(restored.savedReelIds) ? restored.savedReelIds : cur.savedReelIds,
    joinedGroupIds: Array.isArray(restored.joinedGroupIds) ? restored.joinedGroupIds : cur.joinedGroupIds,
    lastCloudBackupAt: data.createdAt,
  };
  if (merged.settings.themePresetId) {
    applyMegaThemePreset(merged.settings.themePresetId);
  }
  return saveMegaState(merged);
}

export function applyRestoredJsonState(restored: Partial<MegaState>): MegaState {
  const cur = loadMegaState();
  const merged: MegaState = {
    ...cur,
    xp: typeof restored.xp === 'number' ? restored.xp : cur.xp,
    streakDays: typeof restored.streakDays === 'number' ? restored.streakDays : cur.streakDays,
    stats: { ...cur.stats, ...(restored.stats ?? {}) },
    unlockedBadgeIds: Array.isArray(restored.unlockedBadgeIds) ? restored.unlockedBadgeIds : cur.unlockedBadgeIds,
    settings: restored.settings ? { ...DEFAULT_MEGA_SETTINGS, ...restored.settings } : cur.settings,
    highlights: Array.isArray(restored.highlights) ? restored.highlights : cur.highlights,
    authorDrafts: Array.isArray(restored.authorDrafts) && restored.authorDrafts.length > 0 ? restored.authorDrafts : cur.authorDrafts,
    likedReelIds: Array.isArray(restored.likedReelIds) ? restored.likedReelIds : cur.likedReelIds,
    savedReelIds: Array.isArray(restored.savedReelIds) ? restored.savedReelIds : cur.savedReelIds,
    joinedGroupIds: Array.isArray(restored.joinedGroupIds) ? restored.joinedGroupIds : cur.joinedGroupIds,
  };
  if (merged.settings.themePresetId) {
    applyMegaThemePreset(merged.settings.themePresetId);
  }
  return saveMegaState(merged);
}
