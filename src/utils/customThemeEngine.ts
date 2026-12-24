/**
 * Real Live Custom Interface Designer Engine.
 * Persists every visual setting locally in localStorage and applies real CSS custom properties
 * & data attributes onto `document.documentElement` across ALL 3 layouts (واجهة عاصم 1، 2، 3).
 */

export type UiFontFamily =
  | 'Cairo'
  | 'Tajawal'
  | 'Amiri'
  | 'Readex Pro'
  | 'Noto Naskh Arabic'
  | 'Alexandria'
  | 'IBM Plex Sans Arabic'
  | 'Changa'
  | 'El Messiri'
  | 'Reem Kufi'
  | 'Aref Ruqaa'
  | 'Lalezar';

export type UiButtonShape = 'sharp' | 'rounded' | 'pill';
export type UiPanelPadding = 'compact' | 'balanced' | 'spacious';
export type UiHeaderStyle = 'glass' | 'solid' | 'gradient' | 'minimal';
export type UiSidebarWidth = 'narrow' | 'normal' | 'wide';
export type UiBgStyle =
  | 'stars-3d'
  | 'aurora-mesh'
  | 'cyber-grid'
  | 'gradient-sunset'
  | 'solid-color';
export type UiAnimationStyle = 'smooth' | 'bouncy' | 'instant' | 'none';
export type UiGlowStyle = 'neon' | 'soft' | 'outline' | 'none';

export interface CustomUiDesign {
  // Colors
  primaryAccent: string;
  secondaryAccent: string;
  bgBase: string;
  surfaceColor: string;
  textPrimary: string;
  borderGlow: string;
  headerBg: string;
  // Typography
  fontFamily: UiFontFamily;
  headingWeight: 400 | 600 | 700 | 800 | 900;
  uiScale: number; // 85..125
  lineHeight: number; // 1.3..2.1
  letterSpacing: number; // -0.5..3
  // Geometry & Layout
  borderRadius: number; // 0..32
  borderWidth: number; // 0..4
  panelPadding: UiPanelPadding;
  buttonShape: UiButtonShape;
  shadowDepth: number; // 0..100
  glassBlur: number; // 0..28
  glassOpacity: number; // 55..100
  headerStyle: UiHeaderStyle;
  sidebarWidth: UiSidebarWidth;
  // Background & Visual Filters
  bgStyle: UiBgStyle;
  wallpaperDataUrl: string;
  wallpaperDim: number; // 0..85
  wallpaperBlur: number; // 0..24
  brightness: number; // 75..125
  contrast: number; // 85..135
  saturation: number; // 60..150
  hueRotate: number; // 0..360
  sepia: number; // 0..45
  // Effects & Details
  animationStyle: UiAnimationStyle;
  glowStyle: UiGlowStyle;
  showCrownIcons: boolean;
  showDecorBorders: boolean;
  enable3dTilt: boolean;
  enabled: boolean;
}

export interface NamedUiPreset {
  id: string;
  name: string;
  createdAt: number;
  design: CustomUiDesign;
}

const STORAGE_KEY = 'assem_custom_ui_design_v1';
const SAVED_THEMES_KEY = 'assem_saved_ui_presets_v1';

export const DEFAULT_CUSTOM_UI_DESIGN: CustomUiDesign = {
  primaryAccent: '#22d3ee',
  secondaryAccent: '#a855f7',
  bgBase: '#030616',
  surfaceColor: '#0e1a4e',
  textPrimary: '#f8fafc',
  borderGlow: '#38bdf8',
  headerBg: '#071130',
  fontFamily: 'Cairo',
  headingWeight: 800,
  uiScale: 100,
  lineHeight: 1.65,
  letterSpacing: 0,
  borderRadius: 18,
  borderWidth: 2,
  panelPadding: 'balanced',
  buttonShape: 'rounded',
  shadowDepth: 70,
  glassBlur: 12,
  glassOpacity: 92,
  headerStyle: 'glass',
  sidebarWidth: 'normal',
  bgStyle: 'stars-3d',
  wallpaperDataUrl: '',
  wallpaperDim: 45,
  wallpaperBlur: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hueRotate: 0,
  sepia: 0,
  animationStyle: 'smooth',
  glowStyle: 'neon',
  showCrownIcons: true,
  showDecorBorders: true,
  enable3dTilt: true,
  enabled: false,
};

export const UI_FONT_OPTIONS: Array<{ id: UiFontFamily; label: string }> = [
  { id: 'Cairo', label: 'Cairo (عصري متوازن)' },
  { id: 'Tajawal', label: 'Tajawal (ناعم وواضح)' },
  { id: 'Amiri', label: 'أميري (نسخ أدبي)' },
  { id: 'Readex Pro', label: 'Readex Pro (تقني أنيق)' },
  { id: 'Noto Naskh Arabic', label: 'نوتو نسخ (كلاسيكي)' },
  { id: 'Alexandria', label: 'إسكندرية (حديث جريء)' },
  { id: 'IBM Plex Sans Arabic', label: 'IBM العربي (احترافي)' },
  { id: 'Changa', label: 'Changa (هندسي قوي)' },
  { id: 'El Messiri', label: 'المسيري (فاخر ملكي)' },
  { id: 'Reem Kufi', label: 'ريم كوفي (زخرفي)' },
  { id: 'Aref Ruqaa', label: 'عارف رقعة (فني)' },
  { id: 'Lalezar', label: 'لاليزار (عناوين بارزة)' },
];

export const BUILT_IN_DESIGN_PRESETS: Array<{
  id: string;
  name: string;
  swatch: string;
  design: Partial<CustomUiDesign>;
}> = [
  {
    id: 'cosmic-default',
    name: 'الكوني الكلاسيكي',
    swatch: 'from-cyan-400 to-purple-500',
    design: { ...DEFAULT_CUSTOM_UI_DESIGN, enabled: false },
  },
  {
    id: 'royal-gold',
    name: 'الذهب الملكي',
    swatch: 'from-amber-300 to-orange-600',
    design: {
      enabled: true,
      primaryAccent: '#fbbf24',
      secondaryAccent: '#f97316',
      bgBase: '#120d06',
      surfaceColor: '#261a0a',
      textPrimary: '#fef3c7',
      borderGlow: '#f59e0b',
      headerBg: '#1c1207',
      fontFamily: 'El Messiri',
      borderRadius: 20,
      glowStyle: 'neon',
      bgStyle: 'aurora-mesh',
    },
  },
  {
    id: 'obsidian-luxury',
    name: 'الأوبسيديان الفاخر',
    swatch: 'from-slate-500 to-slate-900',
    design: {
      enabled: true,
      primaryAccent: '#e2e8f0',
      secondaryAccent: '#64748b',
      bgBase: '#050507',
      surfaceColor: '#121318',
      textPrimary: '#f8fafc',
      borderGlow: '#475569',
      headerBg: '#0a0b0e',
      fontFamily: 'IBM Plex Sans Arabic',
      borderRadius: 14,
      borderWidth: 1,
      glowStyle: 'soft',
      bgStyle: 'solid-color',
    },
  },
  {
    id: 'oasis-emerald',
    name: 'زمرد الواحة',
    swatch: 'from-emerald-400 to-teal-600',
    design: {
      enabled: true,
      primaryAccent: '#34d399',
      secondaryAccent: '#14b8a6',
      bgBase: '#03120e',
      surfaceColor: '#082720',
      textPrimary: '#ecfdf5',
      borderGlow: '#10b981',
      headerBg: '#041b16',
      fontFamily: 'Tajawal',
      borderRadius: 22,
      glowStyle: 'soft',
      bgStyle: 'aurora-mesh',
    },
  },
  {
    id: 'phoenix-crimson',
    name: 'ياقوت العنقاء',
    swatch: 'from-rose-500 to-amber-500',
    design: {
      enabled: true,
      primaryAccent: '#fb7185',
      secondaryAccent: '#f59e0b',
      bgBase: '#15050b',
      surfaceColor: '#2d0c19',
      textPrimary: '#fff1f2',
      borderGlow: '#f43f5e',
      headerBg: '#200812',
      fontFamily: 'Alexandria',
      borderRadius: 18,
      glowStyle: 'neon',
      bgStyle: 'gradient-sunset',
    },
  },
  {
    id: 'future-2050',
    name: 'نيون 2050 المستقبلي',
    swatch: 'from-fuchsia-500 to-cyan-400',
    design: {
      enabled: true,
      primaryAccent: '#00f5ff',
      secondaryAccent: '#ff2bd6',
      bgBase: '#060318',
      surfaceColor: '#130b36',
      textPrimary: '#f5f3ff',
      borderGlow: '#00f5ff',
      headerBg: '#0c0626',
      fontFamily: 'Changa',
      borderRadius: 10,
      borderWidth: 2,
      buttonShape: 'sharp',
      glowStyle: 'neon',
      bgStyle: 'cyber-grid',
    },
  },
  {
    id: 'calm-night',
    name: 'ليل الهدوء المريح',
    swatch: 'from-indigo-400 to-sky-700',
    design: {
      enabled: true,
      primaryAccent: '#818cf8',
      secondaryAccent: '#38bdf8',
      bgBase: '#090d1a',
      surfaceColor: '#141c33',
      textPrimary: '#e2e8f0',
      borderGlow: '#6366f1',
      headerBg: '#0f1526',
      fontFamily: 'Readex Pro',
      borderRadius: 24,
      borderWidth: 1,
      buttonShape: 'pill',
      glowStyle: 'soft',
      sepia: 8,
      brightness: 95,
      bgStyle: 'solid-color',
    },
  },
  {
    id: 'warm-parchment',
    name: 'القراءة الورقية الدافئة',
    swatch: 'from-amber-200 to-stone-500',
    design: {
      enabled: true,
      primaryAccent: '#d97706',
      secondaryAccent: '#b45309',
      bgBase: '#1d160e',
      surfaceColor: '#2c2216',
      textPrimary: '#fef3c7',
      borderGlow: '#b45309',
      headerBg: '#241b11',
      fontFamily: 'Amiri',
      borderRadius: 16,
      sepia: 22,
      glowStyle: 'none',
      bgStyle: 'solid-color',
    },
  },
];

export function loadCustomUiDesign(): CustomUiDesign {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_CUSTOM_UI_DESIGN };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM_UI_DESIGN };
    const parsed = JSON.parse(raw) as Partial<CustomUiDesign>;
    return { ...DEFAULT_CUSTOM_UI_DESIGN, ...parsed };
  } catch {
    return { ...DEFAULT_CUSTOM_UI_DESIGN };
  }
}

export function saveCustomUiDesign(design: CustomUiDesign): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(design));
    } catch {
      // If wallpaper pushes quota, save without wallpaper dataUrl
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...design, wallpaperDataUrl: '' })
        );
      } catch {
        // Ignore
      }
    }
  }
  applyCustomUiDesign(design);
}

/** Converts hex color to "r, g, b" string for translucent rgba() rules. */
function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if ([r, g, b].every((n) => Number.isFinite(n))) return `${r}, ${g}, ${b}`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].every((n) => Number.isFinite(n))) return `${r}, ${g}, ${b}`;
  }
  return '14, 26, 78';
}

export function applyCustomUiDesign(design: CustomUiDesign): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (!design.enabled) {
    root.removeAttribute('data-custom-ui');
    root.removeAttribute('data-ui-bg');
    root.removeAttribute('data-ui-glow');
    root.removeAttribute('data-ui-btn');
    root.removeAttribute('data-ui-density');
    root.removeAttribute('data-ui-header');
    root.removeAttribute('data-ui-anim');
    root.removeAttribute('data-ui-sidebar');
    root.style.removeProperty('--font-display');
    root.style.removeProperty('--font-body');
    root.style.removeProperty('--ui-accent-primary');
    root.style.removeProperty('--ui-accent-secondary');
    root.style.removeProperty('--ui-bg-base');
    root.style.removeProperty('--ui-surface');
    root.style.removeProperty('--ui-surface-rgb');
    root.style.removeProperty('--ui-text-primary');
    root.style.removeProperty('--ui-border-glow');
    root.style.removeProperty('--ui-border-rgb');
    root.style.removeProperty('--ui-header-bg');
    root.style.removeProperty('--ui-heading-weight');
    root.style.removeProperty('--ui-scale');
    root.style.removeProperty('--ui-line-height');
    root.style.removeProperty('--ui-letter-spacing');
    root.style.removeProperty('--ui-radius');
    root.style.removeProperty('--ui-border-width');
    root.style.removeProperty('--ui-shadow-depth');
    root.style.removeProperty('--ui-glass-blur');
    root.style.removeProperty('--ui-glass-opacity');
    root.style.removeProperty('--ui-wallpaper');
    root.style.removeProperty('--ui-wallpaper-dim');
    root.style.removeProperty('--ui-wallpaper-blur');
    root.style.removeProperty('--ui-filter');
    root.style.removeProperty('font-size');
    return;
  }

  root.setAttribute('data-custom-ui', 'true');
  root.setAttribute('data-ui-bg', design.bgStyle);
  root.setAttribute('data-ui-glow', design.glowStyle);
  root.setAttribute('data-ui-btn', design.buttonShape);
  root.setAttribute('data-ui-density', design.panelPadding);
  root.setAttribute('data-ui-header', design.headerStyle);
  root.setAttribute('data-ui-anim', design.animationStyle);
  root.setAttribute('data-ui-sidebar', design.sidebarWidth);

  root.style.setProperty('--font-display', `'${design.fontFamily}', 'Cairo', sans-serif`);
  root.style.setProperty('--font-body', `'${design.fontFamily}', 'Tajawal', sans-serif`);
  root.style.setProperty('--ui-accent-primary', design.primaryAccent);
  root.style.setProperty('--ui-accent-secondary', design.secondaryAccent);
  root.style.setProperty('--ui-bg-base', design.bgBase);
  root.style.setProperty('--ui-surface', design.surfaceColor);
  root.style.setProperty('--ui-surface-rgb', hexToRgbTuple(design.surfaceColor));
  root.style.setProperty('--ui-text-primary', design.textPrimary);
  root.style.setProperty('--ui-border-glow', design.borderGlow);
  root.style.setProperty('--ui-border-rgb', hexToRgbTuple(design.borderGlow));
  root.style.setProperty('--ui-header-bg', design.headerBg);
  root.style.setProperty('--ui-heading-weight', String(design.headingWeight));
  root.style.setProperty('--ui-scale', String(design.uiScale / 100));
  root.style.setProperty('--ui-line-height', String(design.lineHeight));
  root.style.setProperty('--ui-letter-spacing', `${design.letterSpacing}px`);
  root.style.setProperty('--ui-radius', `${design.borderRadius}px`);
  root.style.setProperty('--ui-border-width', `${design.borderWidth}px`);
  root.style.setProperty('--ui-shadow-depth', String(design.shadowDepth / 100));
  root.style.setProperty('--ui-glass-blur', `${design.glassBlur}px`);
  root.style.setProperty('--ui-glass-opacity', String(design.glassOpacity / 100));
  root.style.setProperty('--ui-wallpaper-dim', String(design.wallpaperDim / 100));
  root.style.setProperty('--ui-wallpaper-blur', `${design.wallpaperBlur}px`);

  if (design.wallpaperDataUrl) {
    root.style.setProperty('--ui-wallpaper', `url("${design.wallpaperDataUrl}")`);
  } else {
    root.style.removeProperty('--ui-wallpaper');
  }

  const filterParts = [
    `brightness(${design.brightness}%)`,
    `contrast(${design.contrast}%)`,
    `saturate(${design.saturation}%)`,
    design.hueRotate ? `hue-rotate(${design.hueRotate}deg)` : '',
    design.sepia ? `sepia(${design.sepia}%)` : '',
  ]
    .filter(Boolean)
    .join(' ');
  root.style.setProperty('--ui-filter', filterParts);
  root.style.fontSize = `${Math.max(13, Math.min(20, (design.uiScale / 100) * 16))}px`;
}

export function loadSavedCustomThemes(): NamedUiPreset[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_THEMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNamedCustomTheme(
  name: string,
  design: CustomUiDesign
): NamedUiPreset[] {
  const cleanName = name.trim().slice(0, 40) || 'تصميمي المخصص';
  const list = loadSavedCustomThemes();
  const next: NamedUiPreset[] = [
    {
      id: `theme_${Date.now()}`,
      name: cleanName,
      createdAt: Date.now(),
      design: { ...design, enabled: true },
    },
    ...list,
  ].slice(0, 20);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SAVED_THEMES_KEY, JSON.stringify(next));
    } catch {
      // Quota safe
    }
  }
  return next;
}

export function deleteNamedCustomTheme(id: string): NamedUiPreset[] {
  const next = loadSavedCustomThemes().filter((t) => t.id !== id);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SAVED_THEMES_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function exportCustomUiDesignJson(design: CustomUiDesign): string {
  return JSON.stringify(design, null, 2);
}

export function parseCustomUiDesignJson(raw: string): CustomUiDesign | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return { ...DEFAULT_CUSTOM_UI_DESIGN, ...parsed, enabled: true };
  } catch {
    return null;
  }
}
