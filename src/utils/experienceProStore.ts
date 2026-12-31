// Persistent store for Interface Automation, Oasis Pro (Scenes, Mixes, Journal, Breathing),
// and Reels Pro (Folders, Not-Interested filter, Eye-Rest Timer, Extra Permissions).

export interface OneClickThemePreset {
  id: 'cinema_night' | 'paper_day' | 'cosmic_luxury' | 'ultra_fast';
  label: string;
  desc: string;
  emoji: string;
  accentPalette: 'cyan-gold' | 'emerald-jade' | 'crimson-phoenix' | 'royal-amethyst';
  glassOpacity: number;
  uiScalePercent: 90 | 100 | 110 | 120;
  panelTilt3d: boolean;
  calmMotionMode: boolean;
  highContrastMode: boolean;
  uiUltraSmoothLiteMode: boolean;
}

export const INTERFACE_ONE_CLICK_PRESETS: OneClickThemePreset[] = [
  {
    id: 'cinema_night',
    label: 'ليلي سينمائي',
    desc: 'تباين مريح وألوان زمردية هادئة للمشاهدة والقراءة ليلاً',
    emoji: '🌙',
    accentPalette: 'emerald-jade',
    glassOpacity: 96,
    uiScalePercent: 100,
    panelTilt3d: false,
    calmMotionMode: true,
    highContrastMode: false,
    uiUltraSmoothLiteMode: false,
  },
  {
    id: 'paper_day',
    label: 'نهاري ورقي',
    desc: 'أوضح خط وتباين عالٍ ومثالي لقراءة الروايات الطويلة',
    emoji: '📖',
    accentPalette: 'cyan-gold',
    glassOpacity: 100,
    uiScalePercent: 110,
    panelTilt3d: false,
    calmMotionMode: true,
    highContrastMode: true,
    uiUltraSmoothLiteMode: false,
  },
  {
    id: 'cosmic_luxury',
    label: 'كوني فخم',
    desc: 'إمالة ثلاثية الأبعاد، شفافية زجاجية، ولمسة بنفسجية ملكية',
    emoji: '🌌',
    accentPalette: 'royal-amethyst',
    glassOpacity: 88,
    uiScalePercent: 100,
    panelTilt3d: true,
    calmMotionMode: false,
    highContrastMode: false,
    uiUltraSmoothLiteMode: false,
  },
  {
    id: 'ultra_fast',
    label: 'أداء فائق',
    desc: 'أسرع سلاسة 60fps للأجهزة الضعيفة وتوفير البطارية',
    emoji: '⚡',
    accentPalette: 'crimson-phoenix',
    glassOpacity: 100,
    uiScalePercent: 100,
    panelTilt3d: false,
    calmMotionMode: true,
    highContrastMode: false,
    uiUltraSmoothLiteMode: true,
  },
];

export type IndependentLayoutKey = 'cosmic' | 'facebook' | 'whatsapp';

export interface PerLayoutVisualConfig {
  glassOpacity: number; // 70..100
  borderRadiusPx: number; // 6..28
  fontScalePercent: number; // 90..115
}

export interface AutoThemeScheduleConfig {
  enabled: boolean;
  dayStartHour: number; // e.g. 7
  eveningStartHour: number; // e.g. 18
  bedtimeStartHour: number; // e.g. 22
}

export interface InterfaceAutomationStore {
  autoSchedule: AutoThemeScheduleConfig;
  perLayout: Record<IndependentLayoutKey, PerLayoutVisualConfig>;
  iconOnlyNav: boolean;
  showNavLabels: boolean;
  swipeBackEnabled: boolean;
  longPressShortcuts: boolean;
}

const IFACE_STORE_KEY = 'assem_interface_auto_v1';

export const DEFAULT_INTERFACE_AUTOMATION: InterfaceAutomationStore = {
  autoSchedule: {
    enabled: false,
    dayStartHour: 7,
    eveningStartHour: 18,
    bedtimeStartHour: 22,
  },
  perLayout: {
    cosmic: { glassOpacity: 92, borderRadiusPx: 18, fontScalePercent: 100 },
    facebook: { glassOpacity: 98, borderRadiusPx: 12, fontScalePercent: 100 },
    whatsapp: { glassOpacity: 98, borderRadiusPx: 14, fontScalePercent: 100 },
  },
  iconOnlyNav: false,
  showNavLabels: true,
  swipeBackEnabled: true,
  longPressShortcuts: true,
};

const safeGet = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const safeSet = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
};

export function loadInterfaceAutomation(): InterfaceAutomationStore {
  const saved = safeGet<Partial<InterfaceAutomationStore>>(IFACE_STORE_KEY, {});
  return {
    ...DEFAULT_INTERFACE_AUTOMATION,
    ...saved,
    autoSchedule: {
      ...DEFAULT_INTERFACE_AUTOMATION.autoSchedule,
      ...(saved.autoSchedule || {}),
    },
    perLayout: {
      cosmic: {
        ...DEFAULT_INTERFACE_AUTOMATION.perLayout.cosmic,
        ...(saved.perLayout?.cosmic || {}),
      },
      facebook: {
        ...DEFAULT_INTERFACE_AUTOMATION.perLayout.facebook,
        ...(saved.perLayout?.facebook || {}),
      },
      whatsapp: {
        ...DEFAULT_INTERFACE_AUTOMATION.perLayout.whatsapp,
        ...(saved.perLayout?.whatsapp || {}),
      },
    },
  };
}

export function saveInterfaceAutomation(data: InterfaceAutomationStore): void {
  safeSet(IFACE_STORE_KEY, data);
}

export function resolveScheduledMood(
  cfg: AutoThemeScheduleConfig
): 'day' | 'evening' | 'bedtime' {
  const h = new Date().getHours();
  if (h >= cfg.bedtimeStartHour || h < cfg.dayStartHour) return 'bedtime';
  if (h >= cfg.eveningStartHour) return 'evening';
  return 'day';
}

/* ---------------- OASIS PRO ---------------- */

export type AmbientSceneId = 'none' | 'rain' | 'fireplace' | 'night' | 'library' | 'ocean';

export interface AmbientSceneMeta {
  id: AmbientSceneId;
  label: string;
  emoji: string;
  bgClass: string;
  hint: string;
}

export const AMBIENT_SCENES: AmbientSceneMeta[] = [
  { id: 'none', label: 'افتراضي', emoji: '✨', bgClass: 'from-slate-950/90 to-slate-900/90', hint: 'خلفية هادئة بسيطة' },
  { id: 'rain', label: 'مطر نافذة', emoji: '🌧️', bgClass: 'from-sky-950/90 via-slate-950 to-cyan-950/90', hint: 'أجواء باردة ومنعشة للتركيز' },
  { id: 'fireplace', label: 'دفء المدفأة', emoji: '🔥', bgClass: 'from-amber-950/90 via-orange-950/75 to-slate-950', hint: 'إضاءة دافئة للقراءة المسائية' },
  { id: 'night', label: 'ليل النجوم', emoji: '🌌', bgClass: 'from-indigo-950 via-violet-950/80 to-slate-950', hint: 'هدوء كوني عميق للتأمل' },
  { id: 'library', label: 'مكتبة كلاسيكية', emoji: '📚', bgClass: 'from-stone-900 via-amber-950/60 to-slate-950', hint: 'دفء الورق والخشب العتيق' },
  { id: 'ocean', label: 'ساحل هادئ', emoji: '🌊', bgClass: 'from-teal-950 via-cyan-950/80 to-slate-950', hint: 'مدّ وجزر لطيف للأعصاب' },
];

export interface SavedSoundMix {
  id: string;
  name: string;
  rain: number;
  cosmic: number;
  ocean: number;
  chimes: number;
}

const MIXES_KEY = 'assem_oasis_mixes_v1';
export const loadSavedSoundMixes = (): SavedSoundMix[] =>
  safeGet<SavedSoundMix[]>(MIXES_KEY, []);
export const saveSavedSoundMixes = (mixes: SavedSoundMix[]): void =>
  safeSet(MIXES_KEY, mixes.slice(0, 20));

export type JournalMoodId = 'calm' | 'inspired' | 'focused' | 'grateful' | 'reflective';

export interface OasisJournalEntry {
  id: string;
  text: string;
  bookRef?: string;
  pageRef?: string;
  mood: JournalMoodId;
  createdAtMs: number;
}

export const JOURNAL_MOOD_META: Record<JournalMoodId, { label: string; emoji: string }> = {
  calm: { label: 'هادئ', emoji: '🌿' },
  inspired: { label: 'مُلهَم', emoji: '✨' },
  focused: { label: 'مركّز', emoji: '🎯' },
  grateful: { label: 'ممتنّ', emoji: '🙏' },
  reflective: { label: 'متأمّل', emoji: '🌙' },
};

const JOURNAL_KEY = 'assem_oasis_journal_v1';
export const loadOasisJournal = (): OasisJournalEntry[] =>
  safeGet<OasisJournalEntry[]>(JOURNAL_KEY, []);
export const saveOasisJournal = (items: OasisJournalEntry[]): void =>
  safeSet(JOURNAL_KEY, items.slice(0, 200));

/* ---------------- REELS PRO ---------------- */

export type ReelFolderId = 'favorites' | 'novels' | 'inspiration' | 'learning';

export const REEL_FOLDER_OPTIONS: Array<{ id: ReelFolderId; label: string; emoji: string }> = [
  { id: 'favorites', label: 'المفضلة', emoji: '⭐' },
  { id: 'novels', label: 'روايات', emoji: '📚' },
  { id: 'inspiration', label: 'إلهام', emoji: '✨' },
  { id: 'learning', label: 'تعليم', emoji: '🎓' },
];

const REEL_FOLDERS_KEY = 'assem_reel_folders_v1';
const REEL_HIDE_KEY = 'assem_reel_not_interested_v1';
const REEL_EXTRA_KEY = 'assem_reel_extra_prefs_v1';

export const loadReelFolderMap = (): Record<string, ReelFolderId> =>
  safeGet<Record<string, ReelFolderId>>(REEL_FOLDERS_KEY, {});
export const saveReelFolderMap = (map: Record<string, ReelFolderId>): void =>
  safeSet(REEL_FOLDERS_KEY, map);

export const loadNotInterestedReels = (): string[] =>
  safeGet<string[]>(REEL_HIDE_KEY, []);
export const saveNotInterestedReels = (ids: string[]): void =>
  safeSet(REEL_HIDE_KEY, Array.from(new Set(ids)).slice(0, 300));

export interface ReelsExtraPrefs {
  eyeRestMinutes: 0 | 15 | 30 | 60;
  allowCommentsDefault: boolean;
  allowDownloadDefault: boolean;
  allowRepostDefault: boolean;
  autoCaptionsEnabled: boolean;
  dataSaverMode: boolean;
  trimStartSec: number;
  trimEndSec: number;
  coverNote: string;
}

export const DEFAULT_REELS_EXTRA_PREFS: ReelsExtraPrefs = {
  eyeRestMinutes: 30,
  allowCommentsDefault: true,
  allowDownloadDefault: true,
  allowRepostDefault: true,
  autoCaptionsEnabled: false,
  dataSaverMode: false,
  trimStartSec: 0,
  trimEndSec: 60,
  coverNote: '',
};

export const loadReelsExtraPrefs = (): ReelsExtraPrefs => ({
  ...DEFAULT_REELS_EXTRA_PREFS,
  ...safeGet<Partial<ReelsExtraPrefs>>(REEL_EXTRA_KEY, {}),
});
export const saveReelsExtraPrefs = (prefs: ReelsExtraPrefs): void =>
  safeSet(REEL_EXTRA_KEY, prefs);
