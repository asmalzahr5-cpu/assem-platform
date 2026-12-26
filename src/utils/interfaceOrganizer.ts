import type { InterfaceLayout, PanelId } from '../types';

export interface InterfaceLayoutMeta {
  id: InterfaceLayout;
  name: string;
  shortName: string;
  desc: string;
  category: 'classic' | 'spatial' | 'grid' | 'creative';
  accent: string;
  isLauncher: boolean;
  defaultStatic?: boolean;
}

export const ALL_INTERFACE_LAYOUTS: InterfaceLayoutMeta[] = [
  {
    id: 'cosmic',
    name: 'واجهة عاصم رقم 1 (الكوني 3D)',
    shortName: 'عاصم 1',
    desc: 'الفضاء ثلاثي الأبعاد مع القوائم الطائرة والأبراج والمنصة السداسية السفلية',
    category: 'classic',
    accent: '#22d3ee',
    isLauncher: false,
  },
  {
    id: 'facebook',
    name: 'واجهة عاصم رقم 2',
    shortName: 'عاصم 2',
    desc: 'التصميم الاجتماعي المتكامل بثلاثة أعمدة والمنشورات والقصص والمحادثات',
    category: 'classic',
    accent: '#3b82f6',
    isLauncher: false,
  },
  {
    id: 'whatsapp',
    name: 'واجهة عاصم رقم 3',
    shortName: 'عاصم 3',
    desc: 'تصميم الدردشة السريع والمرتب مع شريط الحالات والمكالمات المباشرة',
    category: 'classic',
    accent: '#10b981',
    isLauncher: false,
  },
  {
    id: 'hex_float',
    name: 'السداسيات المحلقة',
    shortName: 'السداسيات',
    desc: 'أشكال سداسية مضيئة متداخلة كخلية النحل تطفو وتحت كل شكل اسمه المباشر',
    category: 'spatial',
    accent: '#38bdf8',
    isLauncher: true,
  },
  {
    id: 'orbit_solar',
    name: 'المدار الكوكبي',
    shortName: 'المدار',
    desc: 'شمس مركزية وحلقات مدارية واضحة تدور حولها الأقسام ككواكب مضيئة',
    category: 'spatial',
    accent: '#f59e0b',
    isLauncher: true,
  },
  {
    id: 'bubble_cloud',
    name: 'الفقاعات الزجاجية',
    shortName: 'الفقاعات',
    desc: 'فقاعات كروية شفافة بأحجام مختلفة متناثرة كسحابة ناعمة متلألئة',
    category: 'spatial',
    accent: '#a78bfa',
    isLauncher: true,
  },
  {
    id: 'bento_glass',
    name: 'بنتو التحريرية (ساكنة)',
    shortName: 'بنتو',
    desc: 'لوحة تحكم ثابتة هادئة ببطاقات كبيرة وصغيرة وإحصاءات حية واضحة',
    category: 'grid',
    accent: '#2dd4bf',
    isLauncher: true,
    defaultStatic: true,
  },
  {
    id: 'radial_fan',
    name: 'القوس المروحي (ساكنة)',
    shortName: 'القوس',
    desc: 'عجلة نصف دائرية ثابتة تتفرع منها أزرار مروحية فوق محورك الشخصي',
    category: 'creative',
    accent: '#fb7185',
    isLauncher: true,
    defaultStatic: true,
  },
  {
    id: 'metro_tiles',
    name: 'البلاطات الحادة (ساكنة)',
    shortName: 'البلاطات',
    desc: 'مربعات ومستطيلات ملونة صلبة بزوايا حادة وعناوين بارزة بدون حركة',
    category: 'grid',
    accent: '#0ea5e9',
    isLauncher: true,
    defaultStatic: true,
  },
  {
    id: 'pyramid_3d',
    name: 'الهرم الملكي (ساكنة)',
    shortName: 'الهرم',
    desc: 'معينات ملكية ذهبية متدرجة هرمياً من القمة للقاعدة بإطارات هندسية فاخرة',
    category: 'spatial',
    accent: '#eab308',
    isLauncher: true,
    defaultStatic: true,
  },
  {
    id: 'cyber_grid',
    name: 'الشبكة التخطيطية (ساكنة)',
    shortName: 'التخطيطية',
    desc: 'مصفوفة هندسية مفرغة بزوايا قياس وأرقام تسلسلية 01 و02 عالية الدقة',
    category: 'grid',
    accent: '#06b6d4',
    isLauncher: true,
    defaultStatic: true,
  },
  {
    id: 'wave_ribbon',
    name: 'الشريط الموجي',
    shortName: 'الموجة',
    desc: 'بطاقات طولية قابلة للسحب أفقياً تعلو وتهبط بانسيابية كموجة سينمائية',
    category: 'creative',
    accent: '#818cf8',
    isLauncher: true,
  },
  {
    id: 'cards_fan',
    name: 'مروحة البطاقات (ساكنة)',
    shortName: 'البطاقات',
    desc: 'أوراق كريستالية طولية متراكبة بإطار ذهبي تعتدل وترتفع عند لمسها فقط',
    category: 'creative',
    accent: '#f472b6',
    isLauncher: true,
    defaultStatic: true,
  },
  {
    id: 'spiral_galaxy',
    name: 'الخريطة الحلزونية',
    shortName: 'الحلزون',
    desc: 'كوكبة نجوم ماسية على مسار حلزوني رياضي مربوطة بخطوط مضيئة حقيقية',
    category: 'spatial',
    accent: '#c084fc',
    isLauncher: true,
  },
];

export function isLauncherLayout(layout: InterfaceLayout): boolean {
  return (
    layout !== 'cosmic' && layout !== 'facebook' && layout !== 'whatsapp'
  );
}

export function getLayoutMeta(layout: InterfaceLayout): InterfaceLayoutMeta {
  return (
    ALL_INTERFACE_LAYOUTS.find((l) => l.id === layout) ??
    ALL_INTERFACE_LAYOUTS[0]
  );
}

export interface PortalItemDef {
  id: PanelId;
  defaultLabel: string;
  defaultSubtitle: string;
  color: string;
}

export const DEFAULT_PORTAL_ITEMS: PortalItemDef[] = [
  { id: 'social', defaultLabel: 'المجتمع', defaultSubtitle: 'المنشورات والقصص', color: '#38bdf8' },
  { id: 'novels', defaultLabel: 'الروايات', defaultSubtitle: 'قارئ الروايات والكتب', color: '#a78bfa' },
  { id: 'library', defaultLabel: 'المكتبة', defaultSubtitle: 'آلاف الكتب المصنفة', color: '#f59e0b' },
  { id: 'chat', defaultLabel: 'الدردشة والأعضاء', defaultSubtitle: 'المتصلون والقدماء والأصدقاء', color: '#10b981' },
  { id: 'photos', defaultLabel: 'الصور', defaultSubtitle: 'معرض الصور والذكريات', color: '#f472b6' },
  { id: 'videos', defaultLabel: 'الفيديو', defaultSubtitle: 'المقاطع والمشاهدة', color: '#fb7185' },
  { id: 'vidmate', defaultLabel: 'مركز الفيديو', defaultSubtitle: 'بحث وتشغيل الفيديو', color: '#ef4444' },
  { id: 'creative', defaultLabel: 'الاستوديو', defaultSubtitle: 'التصميم والإبداع', color: '#2dd4bf' },
  { id: 'scene3d', defaultLabel: 'المشهد 3D', defaultSubtitle: 'عالم ثلاثي الأبعاد', color: '#6366f1' },
  { id: 'oasis', defaultLabel: 'الواحة', defaultSubtitle: 'الاقتباسات والتركيز', color: '#34d399' },
  { id: 'files', defaultLabel: 'الخزنة', defaultSubtitle: 'الملفات والتنزيلات', color: '#60a5fa' },
  { id: 'voice', defaultLabel: 'اتصال صوتي', defaultSubtitle: 'مكالمات صوتية مباشرة', color: '#22d3ee' },
  { id: 'video', defaultLabel: 'اتصال فيديو', defaultSubtitle: 'مكالمات مرئية مباشرة', color: '#c084fc' },
  { id: 'notifications', defaultLabel: 'الإشعارات', defaultSubtitle: 'التنبيهات والتحديثات', color: '#fbbf24' },
  { id: 'messages', defaultLabel: 'البريد', defaultSubtitle: 'الرسائل والوارد', color: '#818cf8' },
  { id: 'mega_hub', defaultLabel: 'مركز الميزات', defaultSubtitle: '10 أنظمة ضخمة وإعداداتها', color: '#22d3ee' },
  { id: 'settings', defaultLabel: 'الإعدادات', defaultSubtitle: 'تخصيص كامل للمنصة', color: '#94a3b8' },
  { id: 'help', defaultLabel: 'المساعدة', defaultSubtitle: 'الدليل والدعم', color: '#0ea5e9' },
];

export type MotionStyleId = 'float' | 'pulse' | 'sway' | 'spin_slow' | 'still';
export type HoverEffectId = 'lift' | 'zoom' | 'tilt' | 'glow_burst' | 'none';
export type LabelPositionId = 'below' | 'inside' | 'above';
export type LabelWeightId = 'normal' | 'bold' | 'black';
export type LabelStyleId = 'plain' | 'surface' | 'glow' | 'underline';
export type BadgeStyleId = 'number' | 'dot' | 'ring';
export type BackgroundStyleId =
  | 'starfield'
  | 'aurora'
  | 'hex_mesh'
  | 'radial_glow'
  | 'matrix_lines'
  | 'solid_dark'
  | 'sunset_mist'
  | 'dot_paper';
export type DockPositionId = 'bottom' | 'top' | 'hidden';
export type SurfaceStyleId =
  | 'glass'
  | 'solid_flat'
  | 'gradient'
  | 'wireframe'
  | 'metallic_gold';
export type ShadowStyleId = 'none' | 'soft' | 'deep' | 'neon';
export type TextAlignId = 'center' | 'right' | 'left';
export type SearchPositionId = 'top' | 'bottom' | 'hidden';
export type FontFamilyChoice =
  | 'Cairo'
  | 'Tajawal'
  | 'Alexandria'
  | 'Readex Pro'
  | 'Changa'
  | 'Amiri'
  | 'IBM Plex Sans Arabic'
  | 'Reem Kufi';

export type PalettePresetId =
  | 'cosmic'
  | 'gold_royal'
  | 'emerald_neon'
  | 'sunset_phoenix'
  | 'frost_cyan'
  | 'ruby_velvet'
  | 'obsidian_silver'
  | 'aurora_prism'
  | 'desert_amber'
  | 'ocean_abyss'
  | 'mint_slate'
  | 'crimson_night'
  | 'custom';

export interface PalettePreset {
  id: Exclude<PalettePresetId, 'custom'>;
  name: string;
  primary: string;
  secondary: string;
  border: string;
  label: string;
  surface: string;
}

export const ORGANIZER_PALETTES: PalettePreset[] = [
  { id: 'cosmic', name: 'السديم الأزرق', primary: '#22d3ee', secondary: '#8b5cf6', border: '#38bdf8', label: '#f8fafc', surface: '#0b1224' },
  { id: 'gold_royal', name: 'الملكي الذهبي', primary: '#f59e0b', secondary: '#b45309', border: '#fbbf24', label: '#fef3c7', surface: '#141008' },
  { id: 'emerald_neon', name: 'الزمرد المضيء', primary: '#10b981', secondary: '#0d9488', border: '#34d399', label: '#ecfdf5', surface: '#071713' },
  { id: 'sunset_phoenix', name: 'شفق العنقاء', primary: '#fb7185', secondary: '#f59e0b', border: '#fda4af', label: '#fff1f2', surface: '#1b0d12' },
  { id: 'frost_cyan', name: 'الجليد السماوي', primary: '#38bdf8', secondary: '#bae6fd', border: '#7dd3fc', label: '#f0f9ff', surface: '#081826' },
  { id: 'ruby_velvet', name: 'الياقوت المخملي', primary: '#e11d48', secondary: '#9333ea', border: '#f43f5e', label: '#ffe4e6', surface: '#190812' },
  { id: 'obsidian_silver', name: 'الأوبسيديان الفضي', primary: '#cbd5e1', secondary: '#64748b', border: '#94a3b8', label: '#f8fafc', surface: '#0a0d12' },
  { id: 'aurora_prism', name: 'الشفق الطيفي', primary: '#2dd4bf', secondary: '#c084fc', border: '#5eead4', label: '#f5f3ff', surface: '#0d0e20' },
  { id: 'desert_amber', name: 'الكهرمان الدافئ', primary: '#d97706', secondary: '#eab308', border: '#f59e0b', label: '#fffbeb', surface: '#1a1309' },
  { id: 'ocean_abyss', name: 'أعماق المحيط', primary: '#0ea5e9', secondary: '#1d4ed8', border: '#38bdf8', label: '#e0f2fe', surface: '#051120' },
  { id: 'mint_slate', name: 'النعناع الهادئ', primary: '#34d399', secondary: '#38bdf8', border: '#6ee7b7', label: '#f0fdfa', surface: '#0d191b' },
  { id: 'crimson_night', name: 'الليل القرمزي', primary: '#f43f5e', secondary: '#fb923c', border: '#fb7185', label: '#fff1f2', surface: '#18090c' },
];

export const ORGANIZER_FONTS: Array<{ id: FontFamilyChoice; label: string }> = [
  { id: 'Cairo', label: 'Cairo (عصري متوازن)' },
  { id: 'Tajawal', label: 'Tajawal (نظيف سلس)' },
  { id: 'Alexandria', label: 'Alexandria (هندسي حاد)' },
  { id: 'Readex Pro', label: 'Readex Pro (واضح جداً)' },
  { id: 'Changa', label: 'Changa (قوي بارز)' },
  { id: 'Amiri', label: 'Amiri (نسخ ملكي)' },
  { id: 'IBM Plex Sans Arabic', label: 'IBM Plex (تقني دقيق)' },
  { id: 'Reem Kufi', label: 'Reem Kufi (كوفي فني)' },
];

export interface InterfaceStyleConfig {
  // Geometry & Dimensions
  shapeScale: number; // 0.65 - 1.45
  gapPx: number; // 6 - 48
  columns: number; // 0 (auto) or 2 - 6
  borderWidth: number; // 0 - 5
  borderRadiusPct: number; // 0 - 50
  rotationDeg: number; // -35 - 35
  glassBlur: number; // 0 - 28
  surfaceOpacity: number; // 15 - 100
  perspectiveDepth: number; // 400 - 1600
  surfaceStyle: SurfaceStyleId;
  shadowStyle: ShadowStyleId;
  // Motion & Feel
  motionStyle: MotionStyleId;
  motionSpeed: number; // 0.3 - 2.8
  motionAmplitude: number; // 0 - 24
  hoverEffect: HoverEffectId;
  tapFeedbackSound: boolean;
  // Labels, Icons & Typography
  showLabels: boolean;
  labelPosition: LabelPositionId;
  labelSize: number; // 10 - 22
  labelWeight: LabelWeightId;
  labelStyle: LabelStyleId;
  fontFamily: FontFamilyChoice;
  textAlign: TextAlignId;
  showSubtitles: boolean;
  showIndexNumbers: boolean;
  showIcons: boolean;
  iconScale: number; // 0.65 - 1.5
  showBadges: boolean;
  badgeStyle: BadgeStyleId;
  // Colors & Background
  paletteId: PalettePresetId;
  primaryColor: string;
  secondaryColor: string;
  borderColor: string;
  labelColor: string;
  surfaceColor: string;
  bgStyle: BackgroundStyleId;
  glowIntensity: number; // 0 - 100
  vignetteIntensity: number; // 0 - 100
  showOrbs: boolean;
  showConnections: boolean;
  // Header, Search & Dock
  showHeaderGreeting: boolean;
  showHeaderClock: boolean;
  showHeaderDate: boolean;
  showHeaderMemberStats: boolean;
  searchPosition: SearchPositionId;
  dockPosition: DockPositionId;
  dockShowLabels: boolean;
  dockMaxItems: number; // 3 - 8
  // Menu Order & Customization
  itemsOrder: PanelId[];
  hiddenItemIds: PanelId[];
  pinnedItemIds: PanelId[];
  customLabels: Record<string, string>;
  customSubtitles: Record<string, string>;
}

export const DEFAULT_INTERFACE_STYLE_CONFIG: InterfaceStyleConfig = {
  shapeScale: 1,
  gapPx: 18,
  columns: 0,
  borderWidth: 2,
  borderRadiusPct: 22,
  rotationDeg: 0,
  glassBlur: 14,
  surfaceOpacity: 82,
  perspectiveDepth: 1000,
  surfaceStyle: 'glass',
  shadowStyle: 'neon',
  motionStyle: 'float',
  motionSpeed: 1,
  motionAmplitude: 9,
  hoverEffect: 'lift',
  tapFeedbackSound: true,
  showLabels: true,
  labelPosition: 'below',
  labelSize: 13,
  labelWeight: 'bold',
  labelStyle: 'plain',
  fontFamily: 'Cairo',
  textAlign: 'center',
  showSubtitles: false,
  showIndexNumbers: false,
  showIcons: true,
  iconScale: 1,
  showBadges: true,
  badgeStyle: 'number',
  paletteId: 'cosmic',
  primaryColor: '#22d3ee',
  secondaryColor: '#8b5cf6',
  borderColor: '#38bdf8',
  labelColor: '#f8fafc',
  surfaceColor: '#0b1224',
  bgStyle: 'starfield',
  glowIntensity: 60,
  vignetteIntensity: 45,
  showOrbs: true,
  showConnections: true,
  showHeaderGreeting: true,
  showHeaderClock: true,
  showHeaderDate: true,
  showHeaderMemberStats: true,
  searchPosition: 'top',
  dockPosition: 'bottom',
  dockShowLabels: true,
  dockMaxItems: 5,
  itemsOrder: DEFAULT_PORTAL_ITEMS.map((i) => i.id),
  hiddenItemIds: [],
  pinnedItemIds: ['social', 'novels', 'library', 'chat', 'settings'],
  customLabels: {},
  customSubtitles: {},
};

/**
 * DISTINCT per-layout default identities so EVERY interface looks and feels radically
 * different the instant you switch to it (some lively, some intentionally calm & static!).
 */
export const LAYOUT_DEFAULT_CONFIGS: Partial<
  Record<InterfaceLayout, Partial<InterfaceStyleConfig>>
> = {
  hex_float: {
    motionStyle: 'float',
    motionAmplitude: 10,
    surfaceStyle: 'glass',
    bgStyle: 'hex_mesh',
    paletteId: 'cosmic',
    primaryColor: '#38bdf8',
    secondaryColor: '#8b5cf6',
    borderColor: '#38bdf8',
    surfaceColor: '#071124',
    shadowStyle: 'neon',
    glowIntensity: 75,
    fontFamily: 'Cairo',
    labelPosition: 'below',
    dockPosition: 'bottom',
  },
  orbit_solar: {
    motionStyle: 'pulse',
    motionSpeed: 0.7,
    surfaceStyle: 'gradient',
    bgStyle: 'starfield',
    paletteId: 'gold_royal',
    primaryColor: '#f59e0b',
    secondaryColor: '#38bdf8',
    borderColor: '#fbbf24',
    surfaceColor: '#090c18',
    shadowStyle: 'neon',
    showConnections: true,
    showOrbs: true,
    fontFamily: 'Alexandria',
    dockPosition: 'hidden',
  },
  bubble_cloud: {
    motionStyle: 'float',
    motionSpeed: 0.65,
    motionAmplitude: 12,
    surfaceStyle: 'glass',
    bgStyle: 'aurora',
    paletteId: 'aurora_prism',
    primaryColor: '#a78bfa',
    secondaryColor: '#2dd4bf',
    borderColor: '#c4b5fd',
    surfaceColor: '#0d1022',
    glassBlur: 20,
    surfaceOpacity: 60,
    shadowStyle: 'soft',
    fontFamily: 'Tajawal',
    dockPosition: 'bottom',
  },
  bento_glass: {
    motionStyle: 'still',
    hoverEffect: 'lift',
    surfaceStyle: 'glass',
    bgStyle: 'dot_paper',
    paletteId: 'mint_slate',
    primaryColor: '#2dd4bf',
    secondaryColor: '#38bdf8',
    borderColor: '#334155',
    surfaceColor: '#0c1218',
    borderWidth: 1,
    borderRadiusPct: 20,
    showSubtitles: true,
    showOrbs: false,
    showConnections: false,
    shadowStyle: 'soft',
    glowIntensity: 15,
    textAlign: 'right',
    fontFamily: 'Readex Pro',
    dockPosition: 'hidden',
  },
  radial_fan: {
    motionStyle: 'still',
    hoverEffect: 'zoom',
    surfaceStyle: 'gradient',
    bgStyle: 'radial_glow',
    paletteId: 'sunset_phoenix',
    primaryColor: '#fb7185',
    secondaryColor: '#f59e0b',
    borderColor: '#fda4af',
    surfaceColor: '#160b10',
    shadowStyle: 'deep',
    glowIntensity: 50,
    fontFamily: 'Changa',
    dockPosition: 'hidden',
  },
  metro_tiles: {
    motionStyle: 'still',
    hoverEffect: 'zoom',
    surfaceStyle: 'solid_flat',
    bgStyle: 'solid_dark',
    paletteId: 'ocean_abyss',
    primaryColor: '#0ea5e9',
    secondaryColor: '#1d4ed8',
    borderColor: '#0f172a',
    surfaceColor: '#090b10',
    borderWidth: 0,
    borderRadiusPct: 0,
    gapPx: 10,
    showSubtitles: true,
    showOrbs: false,
    showConnections: false,
    shadowStyle: 'none',
    glowIntensity: 0,
    vignetteIntensity: 0,
    fontFamily: 'Alexandria',
    textAlign: 'right',
    dockPosition: 'hidden',
  },
  pyramid_3d: {
    motionStyle: 'still',
    hoverEffect: 'glow_burst',
    surfaceStyle: 'metallic_gold',
    bgStyle: 'radial_glow',
    paletteId: 'gold_royal',
    primaryColor: '#eab308',
    secondaryColor: '#b45309',
    borderColor: '#fde047',
    labelColor: '#fef9c3',
    surfaceColor: '#120d06',
    borderWidth: 2,
    shadowStyle: 'deep',
    glowIntensity: 55,
    fontFamily: 'Amiri',
    labelWeight: 'black',
    dockPosition: 'hidden',
  },
  cyber_grid: {
    motionStyle: 'still',
    hoverEffect: 'glow_burst',
    surfaceStyle: 'wireframe',
    bgStyle: 'matrix_lines',
    paletteId: 'frost_cyan',
    primaryColor: '#22d3ee',
    secondaryColor: '#06b6d4',
    borderColor: '#22d3ee',
    surfaceColor: '#050a0f',
    borderWidth: 1,
    borderRadiusPct: 0,
    gapPx: 12,
    showSubtitles: true,
    showIndexNumbers: true,
    showOrbs: false,
    shadowStyle: 'none',
    glowIntensity: 25,
    fontFamily: 'IBM Plex Sans Arabic',
    textAlign: 'right',
    dockPosition: 'top',
  },
  wave_ribbon: {
    motionStyle: 'sway',
    motionSpeed: 0.75,
    motionAmplitude: 6,
    surfaceStyle: 'gradient',
    bgStyle: 'sunset_mist',
    paletteId: 'crimson_night',
    primaryColor: '#f43f5e',
    secondaryColor: '#fb923c',
    borderColor: '#fb7185',
    surfaceColor: '#120912',
    borderRadiusPct: 28,
    showSubtitles: true,
    shadowStyle: 'deep',
    fontFamily: 'Tajawal',
    dockPosition: 'bottom',
  },
  cards_fan: {
    motionStyle: 'still',
    hoverEffect: 'lift',
    surfaceStyle: 'metallic_gold',
    bgStyle: 'solid_dark',
    paletteId: 'ruby_velvet',
    primaryColor: '#f472b6',
    secondaryColor: '#a855f7',
    borderColor: '#f9a8d4',
    surfaceColor: '#140812',
    borderWidth: 1.5,
    borderRadiusPct: 16,
    showSubtitles: true,
    showIndexNumbers: true,
    showOrbs: false,
    shadowStyle: 'deep',
    glowIntensity: 35,
    fontFamily: 'Reem Kufi',
    dockPosition: 'hidden',
  },
  spiral_galaxy: {
    motionStyle: 'pulse',
    motionSpeed: 0.85,
    surfaceStyle: 'glass',
    bgStyle: 'starfield',
    paletteId: 'aurora_prism',
    primaryColor: '#c084fc',
    secondaryColor: '#38bdf8',
    borderColor: '#d8b4fe',
    surfaceColor: '#070614',
    showConnections: true,
    showOrbs: true,
    shadowStyle: 'neon',
    glowIntensity: 80,
    fontFamily: 'Cairo',
    dockPosition: 'hidden',
  },
};

export interface SavedOrganizerProfile {
  id: string;
  name: string;
  createdAtMs: number;
  config: InterfaceStyleConfig;
}

export interface InterfaceOrganizerStore {
  scopeMode: 'per_layout' | 'global';
  global: InterfaceStyleConfig;
  perLayout: Partial<Record<InterfaceLayout, Partial<InterfaceStyleConfig>>>;
  savedProfiles: SavedOrganizerProfile[];
}

export interface InstantOrganizerPreset {
  id: string;
  name: string;
  desc: string;
  patch: Partial<InterfaceStyleConfig>;
}

export const INSTANT_ORGANIZER_PRESETS: InstantOrganizerPreset[] = [
  {
    id: 'royal_gold',
    name: 'ملكي ذهبي ساكن',
    desc: 'إطار معدني ذهبي فاخر وخط نسخ أميري بدون حركة مزعجة',
    patch: {
      paletteId: 'gold_royal',
      primaryColor: '#f59e0b',
      secondaryColor: '#b45309',
      borderColor: '#fde047',
      labelColor: '#fef9c3',
      surfaceColor: '#120d06',
      surfaceStyle: 'metallic_gold',
      bgStyle: 'radial_glow',
      fontFamily: 'Amiri',
      motionStyle: 'still',
      shadowStyle: 'deep',
      glowIntensity: 55,
      borderWidth: 2,
      labelWeight: 'black',
    },
  },
  {
    id: 'neon_future',
    name: 'مستقبلي 2050',
    desc: 'خطوط هندسية وتوهج نيون متكامل وحركة نبض سريعة',
    patch: {
      paletteId: 'aurora_prism',
      primaryColor: '#2dd4bf',
      secondaryColor: '#c084fc',
      borderColor: '#5eead4',
      labelColor: '#f5f3ff',
      surfaceColor: '#0d0e20',
      surfaceStyle: 'glass',
      bgStyle: 'hex_mesh',
      fontFamily: 'Alexandria',
      shadowStyle: 'neon',
      glowIntensity: 90,
      showConnections: true,
      motionStyle: 'pulse',
      motionSpeed: 1.1,
      hoverEffect: 'glow_burst',
    },
  },
  {
    id: 'calm_editorial',
    name: 'تحريري هادئ',
    desc: 'بلا حركة، ألوان مطفأة، وخط Readex Pro مريح للعين',
    patch: {
      paletteId: 'obsidian_silver',
      primaryColor: '#cbd5e1',
      secondaryColor: '#64748b',
      borderColor: '#334155',
      labelColor: '#f8fafc',
      surfaceColor: '#0c1015',
      surfaceStyle: 'solid_flat',
      bgStyle: 'dot_paper',
      fontFamily: 'Readex Pro',
      motionStyle: 'still',
      shadowStyle: 'soft',
      glowIntensity: 0,
      borderWidth: 1,
      showOrbs: false,
      showConnections: false,
    },
  },
  {
    id: 'blueprint',
    name: 'مخطط هندسي',
    desc: 'إطارات رفيعة مفرغة وأرقام تسلسلية واضحة بدون خلفية صاخبة',
    patch: {
      paletteId: 'frost_cyan',
      primaryColor: '#22d3ee',
      secondaryColor: '#06b6d4',
      borderColor: '#22d3ee',
      labelColor: '#e0f2fe',
      surfaceColor: '#050a0f',
      surfaceStyle: 'wireframe',
      bgStyle: 'matrix_lines',
      fontFamily: 'IBM Plex Sans Arabic',
      showIndexNumbers: true,
      showSubtitles: true,
      motionStyle: 'still',
      borderWidth: 1,
      borderRadiusPct: 0,
      shadowStyle: 'none',
    },
  },
  {
    id: 'large_clear',
    name: 'كبير وواضح جداً',
    desc: 'أيقونات وعناوين ضخمة مع تباعد واسع ووصف تحت كل قسم',
    patch: {
      shapeScale: 1.25,
      iconScale: 1.25,
      labelSize: 16,
      labelWeight: 'black',
      showSubtitles: true,
      gapPx: 26,
      borderWidth: 2,
      labelStyle: 'surface',
      motionStyle: 'still',
    },
  },
  {
    id: 'vivid_sunset',
    name: 'شفق دافئ حيوي',
    desc: 'تدرجات دافئة وحركة تأرجح لطيفة وظلال عميقة',
    patch: {
      paletteId: 'sunset_phoenix',
      primaryColor: '#fb7185',
      secondaryColor: '#f59e0b',
      borderColor: '#fda4af',
      labelColor: '#fff1f2',
      surfaceColor: '#1b0d12',
      surfaceStyle: 'gradient',
      bgStyle: 'sunset_mist',
      motionStyle: 'sway',
      motionSpeed: 0.85,
      shadowStyle: 'deep',
      glowIntensity: 70,
      showOrbs: true,
    },
  },
];

const STORAGE_KEY = 'assem_interface_organizer_v2';
const EVENT_NAME = 'assem:organizer-updated';

function sanitizeConfig(raw: Partial<InterfaceStyleConfig> | undefined): InterfaceStyleConfig {
  const allIds = DEFAULT_PORTAL_ITEMS.map((i) => i.id);
  const base = { ...DEFAULT_INTERFACE_STYLE_CONFIG, ...(raw || {}) };
  const validOrder = Array.isArray(base.itemsOrder)
    ? base.itemsOrder.filter((id) => allIds.includes(id))
    : [];
  const mergedOrder = [...new Set([...validOrder, ...allIds])];
  const hidden = Array.isArray(base.hiddenItemIds)
    ? base.hiddenItemIds.filter((id) => allIds.includes(id))
    : [];
  const pinned = Array.isArray(base.pinnedItemIds)
    ? base.pinnedItemIds.filter((id) => allIds.includes(id))
    : DEFAULT_INTERFACE_STYLE_CONFIG.pinnedItemIds;

  return {
    ...base,
    shapeScale: Math.min(1.45, Math.max(0.65, Number(base.shapeScale) || 1)),
    gapPx: Math.min(48, Math.max(6, Math.round(Number(base.gapPx) || 18))),
    columns: Math.min(6, Math.max(0, Math.round(Number(base.columns) || 0))),
    borderWidth: Math.min(5, Math.max(0, Number(base.borderWidth) || 0)),
    borderRadiusPct: Math.min(50, Math.max(0, Number(base.borderRadiusPct) || 0)),
    rotationDeg: Math.min(35, Math.max(-35, Number(base.rotationDeg) || 0)),
    glassBlur: Math.min(28, Math.max(0, Number(base.glassBlur) || 0)),
    surfaceOpacity: Math.min(100, Math.max(15, Number(base.surfaceOpacity) || 82)),
    perspectiveDepth: Math.min(1600, Math.max(400, Number(base.perspectiveDepth) || 1000)),
    motionSpeed: Math.min(2.8, Math.max(0.3, Number(base.motionSpeed) || 1)),
    motionAmplitude: Math.min(24, Math.max(0, Number(base.motionAmplitude) || 0)),
    labelSize: Math.min(22, Math.max(10, Math.round(Number(base.labelSize) || 13))),
    iconScale: Math.min(1.5, Math.max(0.65, Number(base.iconScale) || 1)),
    glowIntensity: Math.min(100, Math.max(0, Number(base.glowIntensity) || 0)),
    vignetteIntensity: Math.min(100, Math.max(0, Number(base.vignetteIntensity) || 0)),
    dockMaxItems: Math.min(8, Math.max(3, Math.round(Number(base.dockMaxItems) || 5))),
    itemsOrder: mergedOrder,
    hiddenItemIds: hidden,
    pinnedItemIds: pinned,
    customLabels:
      base.customLabels && typeof base.customLabels === 'object'
        ? base.customLabels
        : {},
    customSubtitles:
      base.customSubtitles && typeof base.customSubtitles === 'object'
        ? base.customSubtitles
        : {},
  };
}

export function loadOrganizerStore(): InterfaceOrganizerStore {
  if (typeof localStorage === 'undefined') {
    return {
      scopeMode: 'per_layout',
      global: { ...DEFAULT_INTERFACE_STYLE_CONFIG },
      perLayout: {},
      savedProfiles: [],
    };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        scopeMode: 'per_layout',
        global: { ...DEFAULT_INTERFACE_STYLE_CONFIG },
        perLayout: {},
        savedProfiles: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<InterfaceOrganizerStore>;
    return {
      scopeMode: parsed.scopeMode === 'global' ? 'global' : 'per_layout',
      global: sanitizeConfig(parsed.global),
      perLayout:
        parsed.perLayout && typeof parsed.perLayout === 'object'
          ? parsed.perLayout
          : {},
      savedProfiles: Array.isArray(parsed.savedProfiles)
        ? parsed.savedProfiles
        : [],
    };
  } catch {
    return {
      scopeMode: 'per_layout',
      global: { ...DEFAULT_INTERFACE_STYLE_CONFIG },
      perLayout: {},
      savedProfiles: [],
    };
  }
}

export function saveOrganizerStore(store: InterfaceOrganizerStore): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Safe on full quota
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: store }));
  }
}

export function subscribeOrganizerStore(
  cb: (store: InterfaceOrganizerStore) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<InterfaceOrganizerStore>;
    cb(custom.detail || loadOrganizerStore());
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

/**
 * Merges: base defaults -> per-layout signature identity -> global user tweaks -> explicit per-layout user tweaks.
 * This guarantees every layout starts radically distinct while honoring every user customization!
 */
export function resolveEffectiveConfig(
  store: InterfaceOrganizerStore,
  layout: InterfaceLayout
): InterfaceStyleConfig {
  const layoutPreset = LAYOUT_DEFAULT_CONFIGS[layout] || {};
  const override = store.perLayout[layout] || {};
  return sanitizeConfig({
    ...DEFAULT_INTERFACE_STYLE_CONFIG,
    ...layoutPreset,
    ...(store.scopeMode === 'global' ? store.global : {}),
    ...override,
  });
}

export function patchOrganizerConfig(
  layout: InterfaceLayout,
  patch: Partial<InterfaceStyleConfig>,
  forceScope?: 'per_layout' | 'global'
): InterfaceOrganizerStore {
  const store = loadOrganizerStore();
  const mode = forceScope ?? store.scopeMode;
  const next: InterfaceOrganizerStore =
    mode === 'global'
      ? {
          ...store,
          global: sanitizeConfig({ ...store.global, ...patch }),
        }
      : {
          ...store,
          perLayout: {
            ...store.perLayout,
            [layout]: {
              ...(store.perLayout[layout] || {}),
              ...patch,
            },
          },
        };
  saveOrganizerStore(next);
  return next;
}

export function resetLayoutOrganizer(layout: InterfaceLayout): InterfaceOrganizerStore {
  const store = loadOrganizerStore();
  const nextPer = { ...store.perLayout };
  delete nextPer[layout];
  const next: InterfaceOrganizerStore = { ...store, perLayout: nextPer };
  saveOrganizerStore(next);
  return next;
}

export function copyLayoutToAll(layout: InterfaceLayout): InterfaceOrganizerStore {
  const store = loadOrganizerStore();
  const effective = resolveEffectiveConfig(store, layout);
  const next: InterfaceOrganizerStore = {
    ...store,
    scopeMode: 'global',
    global: effective,
    perLayout: {},
  };
  saveOrganizerStore(next);
  return next;
}

export function resetAllOrganizerSettings(): InterfaceOrganizerStore {
  const next: InterfaceOrganizerStore = {
    scopeMode: 'per_layout',
    global: { ...DEFAULT_INTERFACE_STYLE_CONFIG },
    perLayout: {},
    savedProfiles: loadOrganizerStore().savedProfiles,
  };
  saveOrganizerStore(next);
  return next;
}

export function saveNamedOrganizerProfile(
  name: string,
  layout: InterfaceLayout
): InterfaceOrganizerStore {
  const store = loadOrganizerStore();
  const config = resolveEffectiveConfig(store, layout);
  const cleanName = name.trim().slice(0, 48) || 'نمط مخصص';
  const entry: SavedOrganizerProfile = {
    id: `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    createdAtMs: Date.now(),
    config,
  };
  const next: InterfaceOrganizerStore = {
    ...store,
    savedProfiles: [entry, ...store.savedProfiles].slice(0, 24),
  };
  saveOrganizerStore(next);
  return next;
}

export function deleteOrganizerProfile(id: string): InterfaceOrganizerStore {
  const store = loadOrganizerStore();
  const next: InterfaceOrganizerStore = {
    ...store,
    savedProfiles: store.savedProfiles.filter((p) => p.id !== id),
  };
  saveOrganizerStore(next);
  return next;
}

/** Generate a harmonious random visual theme ("فاجئني بتصميم!") */
export function generateSurpriseConfig(): {
  layout: InterfaceLayout;
  patch: Partial<InterfaceStyleConfig>;
} {
  const launchers = ALL_INTERFACE_LAYOUTS.filter((l) => l.isLauncher);
  const layout = launchers[Math.floor(Math.random() * launchers.length)].id;
  const pal =
    ORGANIZER_PALETTES[Math.floor(Math.random() * ORGANIZER_PALETTES.length)];
  const font =
    ORGANIZER_FONTS[Math.floor(Math.random() * ORGANIZER_FONTS.length)].id;
  const bgs: BackgroundStyleId[] = [
    'starfield',
    'aurora',
    'hex_mesh',
    'radial_glow',
    'matrix_lines',
    'sunset_mist',
    'dot_paper',
  ];
  const surfaces: SurfaceStyleId[] = [
    'glass',
    'solid_flat',
    'gradient',
    'wireframe',
    'metallic_gold',
  ];
  const motions: MotionStyleId[] = ['still', 'still', 'float', 'pulse', 'sway'];

  return {
    layout,
    patch: {
      paletteId: pal.id,
      primaryColor: pal.primary,
      secondaryColor: pal.secondary,
      borderColor: pal.border,
      labelColor: pal.label,
      surfaceColor: pal.surface,
      fontFamily: font,
      bgStyle: bgs[Math.floor(Math.random() * bgs.length)],
      surfaceStyle: surfaces[Math.floor(Math.random() * surfaces.length)],
      motionStyle: motions[Math.floor(Math.random() * motions.length)],
      glowIntensity: Math.floor(Math.random() * 80) + 10,
      showIndexNumbers: Math.random() > 0.5,
      showSubtitles: Math.random() > 0.45,
    },
  };
}

export function exportOrganizerJson(): string {
  return JSON.stringify(loadOrganizerStore(), null, 2);
}

export function importOrganizerJson(jsonText: string): boolean {
  try {
    const parsed = JSON.parse(jsonText) as Partial<InterfaceOrganizerStore>;
    if (!parsed || typeof parsed !== 'object') return false;
    const next: InterfaceOrganizerStore = {
      scopeMode: parsed.scopeMode === 'global' ? 'global' : 'per_layout',
      global: sanitizeConfig(parsed.global),
      perLayout:
        parsed.perLayout && typeof parsed.perLayout === 'object'
          ? parsed.perLayout
          : {},
      savedProfiles: Array.isArray(parsed.savedProfiles)
        ? parsed.savedProfiles
        : [],
    };
    saveOrganizerStore(next);
    return true;
  } catch {
    return false;
  }
}

/** Plays a soft zero-dependency synthesized chime when tapping floating shapes. */
export function playLauncherTapChime(primaryFreq = 540): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(primaryFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      primaryFreq * 1.35,
      ctx.currentTime + 0.08
    );
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    window.setTimeout(() => void ctx.close().catch(() => {}), 260);
  } catch {
    // Silent fallback
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return `rgba(11, 18, 36, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(11, 18, 36, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
