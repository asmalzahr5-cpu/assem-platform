import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export type ReelsVisualFilterId =
  | 'none'
  | 'holo_cyan'
  | 'cinema_gold'
  | 'noir_ink'
  | 'vivid_2050'
  | 'warm_sunset';

export type ReelsViewMode = 'stage' | 'grid';
export type ReelsAspectFit = 'contain' | 'cover';
export type ReelsCaptionSize = 'sm' | 'md' | 'lg';
export type ReelsPlaybackSpeed = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

export interface Reels2050Settings {
  // Playback & Stage
  defaultSpeed: ReelsPlaybackSpeed;
  autoAdvance: boolean;
  loopMode: boolean;
  startMuted: boolean;
  defaultVolume: number; // 0..100
  aspectFitMode: ReelsAspectFit;
  viewMode: ReelsViewMode;

  // Visual Cinema 2050 Grading
  visualFilter: ReelsVisualFilterId;
  brightnessPercent: number; // 80..125
  contrastPercent: number; // 85..135
  spatialAmbientGlow: boolean;
  cleanCinemaHud: boolean;

  // Captions, Voice & Gestures
  showInteractiveCaptions: boolean;
  captionSize: ReelsCaptionSize;
  enableDoubleTapLike: boolean;
  enableKeyboardShortcuts: boolean;
  showSwipeHints: boolean;
  autoBookmarkOnLike: boolean;
  ttsRate: number; // 0.7..1.5
}

export interface Reels2050Stats {
  watchedIds: string[];
  totalWatchedCount: number;
  capturedSnapshots: number;
  aiAnalysesUsed: number;
  creatorReelsPublished: number;
}

export const DEFAULT_REELS_2050_SETTINGS: Reels2050Settings = {
  defaultSpeed: 1,
  autoAdvance: true,
  loopMode: true,
  startMuted: false,
  defaultVolume: 90,
  aspectFitMode: 'contain',
  viewMode: 'stage',

  visualFilter: 'none',
  brightnessPercent: 100,
  contrastPercent: 102,
  spatialAmbientGlow: true,
  cleanCinemaHud: false,

  showInteractiveCaptions: true,
  captionSize: 'md',
  enableDoubleTapLike: true,
  enableKeyboardShortcuts: true,
  showSwipeHints: true,
  autoBookmarkOnLike: false,
  ttsRate: 1.0,
};

export const DEFAULT_REELS_2050_STATS: Reels2050Stats = {
  watchedIds: [],
  totalWatchedCount: 0,
  capturedSnapshots: 0,
  aiAnalysesUsed: 0,
  creatorReelsPublished: 0,
};

export const REELS_VISUAL_FILTERS: Array<{
  id: ReelsVisualFilterId;
  label: string;
  cssFilter: string;
  glowClass: string;
  badgeClass: string;
}> = [
  {
    id: 'none',
    label: 'أصلي نقي',
    cssFilter: '',
    glowClass: 'from-cyan-500/20 via-indigo-500/15 to-fuchsia-500/20',
    badgeClass: 'bg-slate-800 text-slate-100 border-white/20',
  },
  {
    id: 'holo_cyan',
    label: 'هولو سماوي',
    cssFilter: 'saturate(1.18) hue-rotate(-8deg)',
    glowClass: 'from-cyan-400/35 via-sky-500/20 to-teal-400/25',
    badgeClass: 'bg-cyan-500/25 text-cyan-100 border-cyan-400/60',
  },
  {
    id: 'cinema_gold',
    label: 'ذهبي سينمائي',
    cssFilter: 'sepia(0.18) saturate(1.22)',
    glowClass: 'from-amber-400/30 via-orange-500/20 to-yellow-400/25',
    badgeClass: 'bg-amber-500/25 text-amber-100 border-amber-400/60',
  },
  {
    id: 'noir_ink',
    label: 'حبر نوار',
    cssFilter: 'grayscale(0.9) contrast(1.18)',
    glowClass: 'from-slate-400/25 via-zinc-600/20 to-slate-800/30',
    badgeClass: 'bg-zinc-700/60 text-zinc-100 border-zinc-400/50',
  },
  {
    id: 'vivid_2050',
    label: 'أطياف 2050',
    cssFilter: 'saturate(1.38) contrast(1.06)',
    glowClass: 'from-fuchsia-500/30 via-violet-500/25 to-cyan-400/30',
    badgeClass: 'bg-fuchsia-500/25 text-fuchsia-100 border-fuchsia-400/60',
  },
  {
    id: 'warm_sunset',
    label: 'غروب أدبي',
    cssFilter: 'sepia(0.24) hue-rotate(-14deg) saturate(1.24)',
    glowClass: 'from-rose-500/30 via-amber-500/20 to-purple-500/25',
    badgeClass: 'bg-rose-500/25 text-rose-100 border-rose-400/60',
  },
];

export type Reels2050PresetId = 'cinema_2050' | 'deep_focus' | 'vivid_motion';

export const REELS_2050_PRESETS: Array<{
  id: Reels2050PresetId;
  title: string;
  subtitle: string;
  patch: Partial<Reels2050Settings>;
}> = [
  {
    id: 'cinema_2050',
    title: 'سينما 2050',
    subtitle: 'توهج مكاني، ألوان ذهبية، وتمرير تلقائي للمقطع التالي',
    patch: {
      visualFilter: 'cinema_gold',
      brightnessPercent: 102,
      contrastPercent: 108,
      spatialAmbientGlow: true,
      cleanCinemaHud: false,
      autoAdvance: true,
      defaultSpeed: 1,
      captionSize: 'md',
    },
  },
  {
    id: 'deep_focus',
    title: 'تركيز أدبي صامت',
    subtitle: 'واجهة صافية بلا تشتيت مع خط كبير للوصف الأدبي',
    patch: {
      visualFilter: 'none',
      brightnessPercent: 98,
      contrastPercent: 100,
      spatialAmbientGlow: false,
      cleanCinemaHud: true,
      autoAdvance: false,
      loopMode: true,
      captionSize: 'lg',
    },
  },
  {
    id: 'vivid_motion',
    title: 'طاقة وحركة 2050',
    subtitle: 'أطياف لونية زاهية، ملء الإطار، ونقر مزدوج للإعجاب السريع',
    patch: {
      visualFilter: 'vivid_2050',
      brightnessPercent: 105,
      contrastPercent: 110,
      spatialAmbientGlow: true,
      cleanCinemaHud: false,
      aspectFitMode: 'cover',
      autoAdvance: true,
      enableDoubleTapLike: true,
    },
  },
];

const SETTINGS_KEY = 'assem_reels_2050_settings_v1';
const STATS_KEY = 'assem_reels_2050_stats_v1';
const SETTINGS_EVENT = 'assem:reels2050-settings-updated';

export function buildVideoCssFilter(s: Reels2050Settings): string {
  const parts: string[] = [];
  if (s.brightnessPercent !== 100) {
    parts.push(`brightness(${(s.brightnessPercent / 100).toFixed(2)})`);
  }
  if (s.contrastPercent !== 100) {
    parts.push(`contrast(${(s.contrastPercent / 100).toFixed(2)})`);
  }
  const preset = REELS_VISUAL_FILTERS.find((f) => f.id === s.visualFilter);
  if (preset?.cssFilter) {
    parts.push(preset.cssFilter);
  }
  return parts.join(' ');
}

export function loadReels2050Settings(): Reels2050Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_REELS_2050_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Reels2050Settings>;
    return { ...DEFAULT_REELS_2050_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_REELS_2050_SETTINGS };
  }
}

export function saveReels2050Settings(
  next: Partial<Reels2050Settings>,
  uid?: string
): Reels2050Settings {
  const merged = { ...loadReels2050Settings(), ...next };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: merged }));
  } catch {
    // Ignore storage limits
  }
  if (uid) {
    void saveReelsSettingsToCloud(uid, merged);
  }
  return merged;
}

export function resetReels2050Settings(uid?: string): Reels2050Settings {
  const fresh = { ...DEFAULT_REELS_2050_SETTINGS };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(fresh));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: fresh }));
  } catch {
    // Ignore
  }
  if (uid) {
    void saveReelsSettingsToCloud(uid, fresh);
  }
  return fresh;
}

export function subscribeLocalReels2050Settings(
  cb: (settings: Reels2050Settings) => void
): () => void {
  const onEvent = (ev: Event) => {
    const detail = (ev as CustomEvent<Reels2050Settings>).detail;
    cb(detail ? { ...DEFAULT_REELS_2050_SETTINGS, ...detail } : loadReels2050Settings());
  };
  window.addEventListener(SETTINGS_EVENT, onEvent);
  return () => window.removeEventListener(SETTINGS_EVENT, onEvent);
}

export async function saveReelsSettingsToCloud(
  uid: string,
  settings: Reels2050Settings
): Promise<void> {
  if (!uid) return;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'reels_settings'),
      {
        ...settings,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Fail gracefully if offline
  }
}

export function subscribeCloudReelsSettings(
  uid: string,
  onSync: (settings: Reels2050Settings) => void
): () => void {
  if (!uid) return () => {};
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'reels_settings'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Partial<Reels2050Settings> & { updatedAt?: unknown };
      const clean: Partial<Reels2050Settings> = {};
      (Object.keys(DEFAULT_REELS_2050_SETTINGS) as Array<keyof Reels2050Settings>).forEach(
        (key) => {
          if (data[key] !== undefined) {
            (clean as Record<string, unknown>)[key] = data[key];
          }
        }
      );
      const merged = { ...loadReels2050Settings(), ...clean };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      } catch {
        // Ignore
      }
      onSync(merged);
    },
    () => {}
  );
}

export function loadReels2050Stats(): Reels2050Stats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_REELS_2050_STATS };
    const parsed = JSON.parse(raw) as Partial<Reels2050Stats>;
    return {
      ...DEFAULT_REELS_2050_STATS,
      ...parsed,
      watchedIds: Array.isArray(parsed.watchedIds) ? parsed.watchedIds : [],
    };
  } catch {
    return { ...DEFAULT_REELS_2050_STATS };
  }
}

function saveReels2050Stats(stats: Reels2050Stats): Reels2050Stats {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
  return stats;
}

export function recordReelWatched(reelId: string): Reels2050Stats {
  const cur = loadReels2050Stats();
  const watchedIds = cur.watchedIds.includes(reelId)
    ? cur.watchedIds
    : [reelId, ...cur.watchedIds].slice(0, 150);
  return saveReels2050Stats({
    ...cur,
    watchedIds,
    totalWatchedCount: cur.totalWatchedCount + 1,
  });
}

export function incrementReelStat(
  field: 'capturedSnapshots' | 'aiAnalysesUsed' | 'creatorReelsPublished'
): Reels2050Stats {
  const cur = loadReels2050Stats();
  return saveReels2050Stats({
    ...cur,
    [field]: cur[field] + 1,
  });
}

export function clearReelsWatchHistory(): Reels2050Stats {
  const cur = loadReels2050Stats();
  return saveReels2050Stats({
    ...cur,
    watchedIds: [],
    totalWatchedCount: 0,
  });
}
