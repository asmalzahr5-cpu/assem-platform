export type FontCategory = 'الكل' | 'النسخ' | 'الرقعة والفني' | 'الكوفي والهندسي' | '2050 عصري' | 'إعلاني وزخرفي';
export type ThemeCategory = 'الكل' | 'فضاء 2050' | 'ملكي وفاخر' | 'ورق وفاتح' | 'طبيعة وبحار' | 'دافئ وغروب';

export type QuoteFrameStyleId =
  | 'holo_2050'
  | 'double_gold'
  | 'royal_corners'
  | 'cyber_hud'
  | 'neon_glow'
  | 'geometric_ar'
  | 'glass_card'
  | 'brackets'
  | 'minimal'
  | 'portal_ring'
  | 'film_strip'
  | 'none';

export type QuotePatternStyleId =
  | 'stars_2050'
  | 'cyber_grid'
  | 'hex_mesh'
  | 'radial_rays'
  | 'floating_bokeh'
  | 'dots_matrix'
  | 'diagonal_silk'
  | 'rings_orbit'
  | 'waves_aurora'
  | 'islamic_stars'
  | 'noise_paper'
  | 'none';

export type QuoteEmblemStyleId =
  | 'circle_quote'
  | 'holo_hex'
  | 'diamond_star'
  | 'crown_royal'
  | 'crescent'
  | 'neon_bar'
  | 'double_guillemet'
  | 'none';

export type QuoteAspectRatioId = 'square' | 'story' | 'portrait' | 'landscape' | 'wide_banner';
export type QuoteMarksId = 'arabic' | 'curly' | 'guillemet_bold' | 'english' | 'none';
export type GradientMode = 'diagonal' | 'vertical' | 'horizontal' | 'radial' | 'mesh';

export interface QuoteFontPreset {
  id: string;
  label: string;
  category: Exclude<FontCategory, 'الكل'>;
  fontFamily: string;
  cssFallback: string;
  weight: 400 | 700;
  italic?: boolean;
  lineHeightMul: number;
  sizeScale: number;
  strokeWidth?: number;
  glowBoost?: number;
  shadowBoost?: number;
  badge?: string;
}

export interface QuoteColorTheme {
  id: string;
  label: string;
  category: Exclude<ThemeCategory, 'الكل'>;
  bgStops: [string, string, string];
  textColor: string;
  accentColor: string;
  metaColor: string;
  borderColor: string;
  gradientMode: GradientMode;
}

export interface QuoteDesignState {
  quoteText: string;
  quoteAuthor: string;
  quoteSignature: string;
  watermarkText: string;
  showWatermark: boolean;
  fontId: string;
  themeId: string;
  useCustomColors: boolean;
  customBg1: string;
  customBg2: string;
  customBg3: string;
  customTextColor: string;
  customAccentColor: string;
  gradientAngle: number;
  bgImageDataUrl: string | null;
  bgImageDim: number;
  bgImageBlur: number;
  aspectRatio: QuoteAspectRatioId;
  frameStyle: QuoteFrameStyleId;
  patternStyle: QuotePatternStyleId;
  patternOpacity: number;
  emblemStyle: QuoteEmblemStyleId;
  quoteMarks: QuoteMarksId;
  textAlign: 'center' | 'right' | 'left';
  verticalPos: 'top' | 'center' | 'bottom';
  fontSizeAdjust: number; // -20 .. +36
  lineHeightMul: number; // 1.2 .. 2.4
  paddingPct: number; // 7 .. 22
  textGlow: number; // 0 .. 45
  textShadow: number; // 0 .. 30
  textStroke: number; // 0 .. 6
  glassPanel: boolean;
  glassOpacity: number; // 10 .. 75
  vignette: number; // 0 .. 80
  showDivider: boolean;
  showDateStamp: boolean;
  showOrnament: boolean;
  exportFormat: 'png' | 'jpeg' | 'webp';
}

export interface SavedQuoteRecord {
  id: string;
  createdAtMs: number;
  favorite: boolean;
  design: QuoteDesignState;
}

// ============================================================================
// 56 OFFLINE ARABIC FONT PRESETS (Naskh, Ruq'ah, Kufic, Amiri, 2050, Display)
// ============================================================================
export const QUOTE_FONT_PRESETS: QuoteFontPreset[] = [
  // --- النسخ والتراثي (14 خطاً) ---
  { id: 'naskh-classic', label: 'النسخ الأصيل', category: 'النسخ', fontFamily: 'Noto Naskh Arabic', cssFallback: '"Traditional Arabic", "Sakkal Majalla", serif', weight: 400, lineHeightMul: 1.72, sizeScale: 1, badge: 'أصيل' },
  { id: 'naskh-bold', label: 'النسخ الملكي العريض', category: 'النسخ', fontFamily: 'Noto Naskh Arabic', cssFallback: '"Traditional Arabic", serif', weight: 700, lineHeightMul: 1.7, sizeScale: 0.98 },
  { id: 'naskh-mushaf', label: 'نسخ المخطوطات الذهبي', category: 'النسخ', fontFamily: 'Noto Naskh Arabic', cssFallback: 'serif', weight: 700, lineHeightMul: 1.78, sizeScale: 0.96, glowBoost: 14 },
  { id: 'naskh-ink', label: 'نسخ الحبر الهادئ', category: 'النسخ', fontFamily: 'Noto Naskh Arabic', cssFallback: 'serif', weight: 400, lineHeightMul: 1.85, sizeScale: 0.94, shadowBoost: 8 },
  { id: 'naskh-outline', label: 'نسخ منقوش بحواف', category: 'النسخ', fontFamily: 'Noto Naskh Arabic', cssFallback: 'serif', weight: 700, lineHeightMul: 1.72, sizeScale: 1, strokeWidth: 1.6 },
  { id: 'scheherazade-reg', label: 'شهرزاد التراثي', category: 'النسخ', fontFamily: 'Scheherazade New', cssFallback: '"Noto Naskh Arabic", serif', weight: 400, lineHeightMul: 1.68, sizeScale: 1.15, badge: 'تراثي' },
  { id: 'scheherazade-bold', label: 'شهرزاد الفاخر', category: 'النسخ', fontFamily: 'Scheherazade New', cssFallback: '"Noto Naskh Arabic", serif', weight: 700, lineHeightMul: 1.66, sizeScale: 1.12 },
  { id: 'scheherazade-royal', label: 'شهرزاد المذهّب', category: 'النسخ', fontFamily: 'Scheherazade New', cssFallback: 'serif', weight: 700, lineHeightMul: 1.7, sizeScale: 1.1, glowBoost: 16 },
  { id: 'amiri-literary', label: 'أميري الأدبي', category: 'النسخ', fontFamily: 'Amiri', cssFallback: '"Noto Naskh Arabic", serif', weight: 400, lineHeightMul: 1.72, sizeScale: 1.04, badge: 'مشهور' },
  { id: 'amiri-bold', label: 'أميري الكلاسيكي العريض', category: 'النسخ', fontFamily: 'Amiri', cssFallback: 'serif', weight: 700, lineHeightMul: 1.68, sizeScale: 1.02 },
  { id: 'amiri-italic', label: 'أميري مائل شاعري', category: 'النسخ', fontFamily: 'Amiri', cssFallback: 'serif', weight: 400, italic: true, lineHeightMul: 1.74, sizeScale: 1.05 },
  { id: 'amiri-glow', label: 'أميري متوهج', category: 'النسخ', fontFamily: 'Amiri', cssFallback: 'serif', weight: 700, lineHeightMul: 1.7, sizeScale: 1.02, glowBoost: 22 },
  { id: 'harmattan-soft', label: 'هرمتان الناعم', category: 'النسخ', fontFamily: 'Harmattan', cssFallback: '"Noto Naskh Arabic", sans-serif', weight: 400, lineHeightMul: 1.64, sizeScale: 1.12 },
  { id: 'harmattan-bold', label: 'هرمتان القوي', category: 'النسخ', fontFamily: 'Harmattan', cssFallback: '"Noto Naskh Arabic", sans-serif', weight: 700, lineHeightMul: 1.62, sizeScale: 1.1 },

  // --- الرقعة والفني (11 خطاً) ---
  { id: 'ruqaa-classic', label: 'الرقعة الأصيلة', category: 'الرقعة والفني', fontFamily: 'Aref Ruqaa', cssFallback: 'Amiri, serif', weight: 400, lineHeightMul: 1.82, sizeScale: 1.06, badge: 'رقعة' },
  { id: 'ruqaa-bold', label: 'الرقعة الفخمة العريضة', category: 'الرقعة والفني', fontFamily: 'Aref Ruqaa', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.8, sizeScale: 1.04 },
  { id: 'ruqaa-gold', label: 'رقعة الحبر المذهب', category: 'الرقعة والفني', fontFamily: 'Aref Ruqaa', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.82, sizeScale: 1.05, glowBoost: 18 },
  { id: 'ruqaa-shadow', label: 'رقعة بظل مجسم', category: 'الرقعة والفني', fontFamily: 'Aref Ruqaa', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.82, sizeScale: 1.03, shadowBoost: 18 },
  { id: 'mirza-diwani', label: 'ميرزا الديواني', category: 'الرقعة والفني', fontFamily: 'Mirza', cssFallback: 'Amiri, serif', weight: 400, lineHeightMul: 1.68, sizeScale: 1.1 },
  { id: 'mirza-bold', label: 'ميرزا الشرقي العريض', category: 'الرقعة والفني', fontFamily: 'Mirza', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.66, sizeScale: 1.08 },
  { id: 'mirza-glow', label: 'ميرزا القمري', category: 'الرقعة والفني', fontFamily: 'Mirza', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.7, sizeScale: 1.08, glowBoost: 15 },
  { id: 'ruqaa-outline', label: 'رقعة محفورة', category: 'الرقعة والفني', fontFamily: 'Aref Ruqaa', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.84, sizeScale: 1.04, strokeWidth: 1.8 },
  { id: 'mirza-shadow', label: 'ميرزا بارز ثلاثي', category: 'الرقعة والفني', fontFamily: 'Mirza', cssFallback: 'Amiri, serif', weight: 700, lineHeightMul: 1.68, sizeScale: 1.06, shadowBoost: 20 },
  { id: 'messiri-art', label: 'المسيري الفني', category: 'الرقعة والفني', fontFamily: 'El Messiri', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.65, sizeScale: 1 },
  { id: 'messiri-royal', label: 'المسيري الملكي', category: 'الرقعة والفني', fontFamily: 'El Messiri', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.62, sizeScale: 0.98, badge: 'فخم' },

  // --- الكوفي والهندسي (10 خطوط) ---
  { id: 'reem-kufi-reg', label: 'ريم الكوفي الأصيل', category: 'الكوفي والهندسي', fontFamily: 'Reem Kufi', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.68, sizeScale: 0.98, badge: 'كوفي' },
  { id: 'reem-kufi-bold', label: 'ريم الكوفي الهندسي', category: 'الكوفي والهندسي', fontFamily: 'Reem Kufi', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.66, sizeScale: 0.96 },
  { id: 'reem-kufi-neon', label: 'كوفي نيون 2050', category: 'الكوفي والهندسي', fontFamily: 'Reem Kufi', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.7, sizeScale: 0.95, glowBoost: 26 },
  { id: 'reem-kufi-outline', label: 'كوفي معماري مفرغ', category: 'الكوفي والهندسي', fontFamily: 'Reem Kufi', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.7, sizeScale: 0.96, strokeWidth: 2 },
  { id: 'reem-kufi-shadow', label: 'كوفي منحوت بارز', category: 'الكوفي والهندسي', fontFamily: 'Reem Kufi', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.68, sizeScale: 0.96, shadowBoost: 22 },
  { id: 'messiri-geo', label: 'المسيري الهندسي', category: 'الكوفي والهندسي', fontFamily: 'El Messiri', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.62, sizeScale: 0.98, glowBoost: 10 },
  { id: 'messiri-thin', label: 'المسيري الرقيق', category: 'الكوفي والهندسي', fontFamily: 'El Messiri', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.72, sizeScale: 0.96 },
  { id: 'messiri-stroke', label: 'المسيري المحدد', category: 'الكوفي والهندسي', fontFamily: 'El Messiri', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.64, sizeScale: 0.98, strokeWidth: 1.5 },
  { id: 'changa-kufi', label: 'تشانغا كوفي تقني', category: 'الكوفي والهندسي', fontFamily: 'Changa', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.58, sizeScale: 0.96 },
  { id: 'changa-block', label: 'تشانغا المعماري', category: 'الكوفي والهندسي', fontFamily: 'Changa', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.64, sizeScale: 0.98 },

  // --- 2050 عصري (12 خطاً) ---
  { id: 'changa-2050', label: 'تشانغا 2050 هولوغرام', category: '2050 عصري', fontFamily: 'Changa', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.56, sizeScale: 0.98, glowBoost: 28, badge: '2050' },
  { id: 'changa-cyber', label: 'تشانغا سايبر نيون', category: '2050 عصري', fontFamily: 'Changa', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.58, sizeScale: 0.96, strokeWidth: 1.8, glowBoost: 22 },
  { id: 'changa-soft', label: 'تشانغا الفضائي', category: '2050 عصري', fontFamily: 'Changa', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.64, sizeScale: 0.98, shadowBoost: 14 },
  { id: 'cairo-modern', label: 'القاهرة العصري', category: '2050 عصري', fontFamily: 'Cairo', cssFallback: 'Tajawal, sans-serif', weight: 400, lineHeightMul: 1.62, sizeScale: 0.98 },
  { id: 'cairo-bold', label: 'القاهرة العريض', category: '2050 عصري', fontFamily: 'Cairo', cssFallback: 'Tajawal, sans-serif', weight: 700, lineHeightMul: 1.6, sizeScale: 0.96, badge: 'واضح' },
  { id: 'cairo-neon', label: 'القاهرة نيون مستقبلي', category: '2050 عصري', fontFamily: 'Cairo', cssFallback: 'Tajawal, sans-serif', weight: 700, lineHeightMul: 1.6, sizeScale: 0.96, glowBoost: 25 },
  { id: 'cairo-3d', label: 'القاهرة ثلاثي الأبعاد', category: '2050 عصري', fontFamily: 'Cairo', cssFallback: 'Tajawal, sans-serif', weight: 700, lineHeightMul: 1.62, sizeScale: 0.96, shadowBoost: 24 },
  { id: 'tajawal-clean', label: 'تجوال الأنيق', category: '2050 عصري', fontFamily: 'Tajawal', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.65, sizeScale: 0.98 },
  { id: 'tajawal-bold', label: 'تجوال العريض', category: '2050 عصري', fontFamily: 'Tajawal', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.62, sizeScale: 0.96 },
  { id: 'tajawal-aurora', label: 'تجوال الشفق', category: '2050 عصري', fontFamily: 'Tajawal', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.64, sizeScale: 0.96, glowBoost: 18 },
  { id: 'tajawal-outline', label: 'تجوال المحدد', category: '2050 عصري', fontFamily: 'Tajawal', cssFallback: 'Cairo, sans-serif', weight: 700, lineHeightMul: 1.64, sizeScale: 0.96, strokeWidth: 1.4 },
  { id: 'system-ui-ar', label: 'خط النظام فائق الخفة', category: '2050 عصري', fontFamily: 'Tahoma', cssFallback: '"Segoe UI", Arial, sans-serif', weight: 700, lineHeightMul: 1.65, sizeScale: 0.92 },

  // --- إعلاني وزخرفي (9 خطوط) ---
  { id: 'lalezar-epic', label: 'لاله زار الملحمي', category: 'إعلاني وزخرفي', fontFamily: 'Lalezar', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.5, sizeScale: 1.04, badge: 'ملحمي' },
  { id: 'lalezar-gold', label: 'لاله زار الذهبي المتوهج', category: 'إعلاني وزخرفي', fontFamily: 'Lalezar', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.5, sizeScale: 1.02, glowBoost: 24 },
  { id: 'lalezar-stroke', label: 'لاله زار البوستر', category: 'إعلاني وزخرفي', fontFamily: 'Lalezar', cssFallback: 'Cairo, sans-serif', weight: 400, lineHeightMul: 1.52, sizeScale: 1.02, strokeWidth: 2.2, shadowBoost: 18 },
  { id: 'rakkas-bold', label: 'رقاص العريض الفني', category: 'إعلاني وزخرفي', fontFamily: 'Rakkas', cssFallback: 'Amiri, serif', weight: 400, lineHeightMul: 1.6, sizeScale: 1.02, badge: 'مميز' },
  { id: 'rakkas-shadow', label: 'رقاص الظلال العميقة', category: 'إعلاني وزخرفي', fontFamily: 'Rakkas', cssFallback: 'Amiri, serif', weight: 400, lineHeightMul: 1.62, sizeScale: 1, shadowBoost: 24 },
  { id: 'rakkas-glow', label: 'رقاص النجوم', category: 'إعلاني وزخرفي', fontFamily: 'Rakkas', cssFallback: 'Amiri, serif', weight: 400, lineHeightMul: 1.62, sizeScale: 1, glowBoost: 20 },
  { id: 'marhey-fun', label: 'مرحي الإبداعي', category: 'إعلاني وزخرفي', fontFamily: 'Marhey', cssFallback: 'Tajawal, sans-serif', weight: 400, lineHeightMul: 1.66, sizeScale: 0.96 },
  { id: 'marhey-bold', label: 'مرحي المبهج العريض', category: 'إعلاني وزخرفي', fontFamily: 'Marhey', cssFallback: 'Tajawal, sans-serif', weight: 700, lineHeightMul: 1.64, sizeScale: 0.94 },
  { id: 'marhey-neon', label: 'مرحي نيون مضيء', category: 'إعلاني وزخرفي', fontFamily: 'Marhey', cssFallback: 'Tajawal, sans-serif', weight: 700, lineHeightMul: 1.66, sizeScale: 0.94, glowBoost: 24 },
];

// ============================================================================
// 56 PREMIUM COLOR PALETTES & THEMES
// ============================================================================
export const QUOTE_COLOR_THEMES: QuoteColorTheme[] = [
  // --- فضاء 2050 (12 لوحة) ---
  { id: 'cosmic', label: 'السديم الكوني', category: 'فضاء 2050', bgStops: ['#060d2b', '#1b114d', '#04061a'], textColor: '#f8fafc', accentColor: '#38bdf8', metaColor: '#fde047', borderColor: '#22d3ee', gradientMode: 'diagonal' },
  { id: 'holo-2050', label: 'هولوغرام 2050', category: 'فضاء 2050', bgStops: ['#03081c', '#0f172a', '#240b36'], textColor: '#ecfeff', accentColor: '#22d3ee', metaColor: '#f0abfc', borderColor: '#67e8f9', gradientMode: 'mesh' },
  { id: 'cyber-matrix', label: 'سايبر ماتريكس', category: 'فضاء 2050', bgStops: ['#020c08', '#052e1e', '#010806'], textColor: '#d1fae5', accentColor: '#10b981', metaColor: '#6ee7b7', borderColor: '#34d399', gradientMode: 'vertical' },
  { id: 'neon-tokyo', label: 'نيون المستقبل', category: 'فضاء 2050', bgStops: ['#0d0221', '#261447', '#ff006e'], textColor: '#ffffff', accentColor: '#00f5d4', metaColor: '#ffbe0b', borderColor: '#00bbf9', gradientMode: 'diagonal' },
  { id: 'quantum-void', label: 'الفراغ الكمّي', category: 'فضاء 2050', bgStops: ['#020617', '#0f172a', '#1e1b4b'], textColor: '#e0e7ff', accentColor: '#818cf8', metaColor: '#38bdf8', borderColor: '#6366f1', gradientMode: 'radial' },
  { id: 'plasma-wave', label: 'موجة البلازما', category: 'فضاء 2050', bgStops: ['#120329', '#3b0764', '#083344'], textColor: '#f5f3ff', accentColor: '#e879f9', metaColor: '#22d3ee', borderColor: '#c084fc', gradientMode: 'mesh' },
  { id: 'aurora-borealis', label: 'الشفق القطبي', category: 'فضاء 2050', bgStops: ['#041c2c', '#0e4f5c', '#1e1b4b'], textColor: '#ecfeff', accentColor: '#2dd4bf', metaColor: '#a7f3d0', borderColor: '#5eead4', gradientMode: 'diagonal' },
  { id: 'orbital-chrome', label: 'كروم المدار', category: 'فضاء 2050', bgStops: ['#0f172a', '#334155', '#020617'], textColor: '#f8fafc', accentColor: '#38bdf8', metaColor: '#cbd5e1', borderColor: '#94a3b8', gradientMode: 'diagonal' },
  { id: 'ultraviolet', label: 'فوق البنفسجي', category: 'فضاء 2050', bgStops: ['#1e1033', '#4c1d95', '#090418'], textColor: '#faf5ff', accentColor: '#c084fc', metaColor: '#f5d0fe', borderColor: '#a855f7', gradientMode: 'radial' },
  { id: 'laser-cyan', label: 'ليزر السماوي', category: 'فضاء 2050', bgStops: ['#02131d', '#083344', '#041f2a'], textColor: '#ecfeff', accentColor: '#06b6d4', metaColor: '#fde047', borderColor: '#22d3ee', gradientMode: 'horizontal' },
  { id: 'hyper-indigo', label: 'نيلي فائق السرعة', category: 'فضاء 2050', bgStops: ['#0a0b2e', '#1e1b4b', '#312e81'], textColor: '#eef2ff', accentColor: '#60a5fa', metaColor: '#c7d2fe', borderColor: '#818cf8', gradientMode: 'diagonal' },
  { id: 'synth-horizon', label: 'أفق السينث ويف', category: 'فضاء 2050', bgStops: ['#190a2a', '#5b1866', '#d946ef'], textColor: '#fff1f2', accentColor: '#22d3ee', metaColor: '#fde047', borderColor: '#f472b6', gradientMode: 'vertical' },

  // --- ملكي وفاخر (12 لوحة) ---
  { id: 'obsidian', label: 'ليل الأوبسيديان', category: 'ملكي وفاخر', bgStops: ['#090d16', '#111827', '#030712'], textColor: '#f1f5f9', accentColor: '#a855f7', metaColor: '#e9d5ff', borderColor: '#c084fc', gradientMode: 'diagonal' },
  { id: 'royal-gold', label: 'الذهب الملكي الأسود', category: 'ملكي وفاخر', bgStops: ['#0a0908', '#1c1917', '#292116'], textColor: '#fef9c3', accentColor: '#f59e0b', metaColor: '#fde047', borderColor: '#fbbf24', gradientMode: 'radial' },
  { id: 'imperial-navy', label: 'كحلي إمبراطوري', category: 'ملكي وفاخر', bgStops: ['#050d24', '#0f2557', '#071436'], textColor: '#f8fafc', accentColor: '#facc15', metaColor: '#fde68a', borderColor: '#eab308', gradientMode: 'diagonal' },
  { id: 'velvet-wine', label: 'مخمل الياقوت', category: 'ملكي وفاخر', bgStops: ['#1c060c', '#4c0519', '#230713'], textColor: '#fff1f2', accentColor: '#fb7185', metaColor: '#fde68a', borderColor: '#f43f5e', gradientMode: 'radial' },
  { id: 'emerald-crown', label: 'تاج الزمرد الفاخر', category: 'ملكي وفاخر', bgStops: ['#031a15', '#064e3b', '#02221a'], textColor: '#fefce8', accentColor: '#eab308', metaColor: '#fde047', borderColor: '#facc15', gradientMode: 'diagonal' },
  { id: 'sapphire-throne', label: 'عرش الياقوت الأزرق', category: 'ملكي وفاخر', bgStops: ['#04122b', '#1e3a8a', '#091936'], textColor: '#eff6ff', accentColor: '#fbbf24', metaColor: '#93c5fd', borderColor: '#60a5fa', gradientMode: 'mesh' },
  { id: 'platinum-noir', label: 'بلاتين أسود', category: 'ملكي وفاخر', bgStops: ['#09090b', '#27272a', '#09090b'], textColor: '#fafafa', accentColor: '#e4e4e7', metaColor: '#fbbf24', borderColor: '#a1a1aa', gradientMode: 'diagonal' },
  { id: 'bronze-palace', label: 'قصر البرونز', category: 'ملكي وفاخر', bgStops: ['#1c1108', '#451a03', '#160c04'], textColor: '#fef3c7', accentColor: '#f59e0b', metaColor: '#fcd34d', borderColor: '#d97706', gradientMode: 'radial' },
  { id: 'amethyst-night', label: 'ليل الجمشت الملكي', category: 'ملكي وفاخر', bgStops: ['#170726', '#3b0764', '#13051f'], textColor: '#faf5ff', accentColor: '#facc15', metaColor: '#e9d5ff', borderColor: '#d8b4fe', gradientMode: 'diagonal' },
  { id: 'rose-gold-dark', label: 'ذهب وردي ليلي', category: 'ملكي وفاخر', bgStops: ['#1f0d16', '#3f1d2e', '#14080e'], textColor: '#fff1f2', accentColor: '#f9a8d4', metaColor: '#fde68a', borderColor: '#f472b6', gradientMode: 'diagonal' },
  { id: 'carbon-amber', label: 'كربون وعنبر', category: 'ملكي وفاخر', bgStops: ['#0b0b0c', '#18181b', '#2e1a05'], textColor: '#fffbeb', accentColor: '#f97316', metaColor: '#fdba74', borderColor: '#fb923c', gradientMode: 'diagonal' },
  { id: 'ottoman-crimson', label: 'قرمزي عثماني', category: 'ملكي وفاخر', bgStops: ['#2b0606', '#7f1d1d', '#1c0505'], textColor: '#fef2f2', accentColor: '#fde047', metaColor: '#fcd34d', borderColor: '#eab308', gradientMode: 'radial' },

  // --- ورق وفاتح (10 لوحات) ---
  { id: 'parchment', label: 'الرق الملكي', category: 'ورق وفاتح', bgStops: ['#fdf6e3', '#f5e6c4', '#ebd3a0'], textColor: '#2c1810', accentColor: '#b45309', metaColor: '#78350f', borderColor: '#d97706', gradientMode: 'diagonal' },
  { id: 'ivory-pearl', label: 'عاج ولؤلؤ', category: 'ورق وفاتح', bgStops: ['#ffffff', '#f8fafc', '#e2e8f0'], textColor: '#0f172a', accentColor: '#2563eb', metaColor: '#475569', borderColor: '#94a3b8', gradientMode: 'vertical' },
  { id: 'warm-linen', label: 'كتان دافئ', category: 'ورق وفاتح', bgStops: ['#faf7f2', '#f0e7d8', '#e3d5be'], textColor: '#292524', accentColor: '#92400e', metaColor: '#78716c', borderColor: '#a8a29e', gradientMode: 'diagonal' },
  { id: 'sandstone', label: 'حجر رملي أندلسي', category: 'ورق وفاتح', bgStops: ['#fef3c7', '#fde68a', '#f5d0a9'], textColor: '#451a03', accentColor: '#b45309', metaColor: '#78350f', borderColor: '#d97706', gradientMode: 'diagonal' },
  { id: 'blush-paper', label: 'ورق الورد الناعم', category: 'ورق وفاتح', bgStops: ['#fff1f2', '#ffe4e6', '#fce7f3'], textColor: '#4c0519', accentColor: '#be123c', metaColor: '#9f1239', borderColor: '#fb7185', gradientMode: 'diagonal' },
  { id: 'mint-cream', label: 'نعناع كريمي', category: 'ورق وفاتح', bgStops: ['#f0fdf4', '#dcfce7', '#d1fae5'], textColor: '#064e3b', accentColor: '#059669', metaColor: '#047857', borderColor: '#34d399', gradientMode: 'vertical' },
  { id: 'sky-cloud', label: 'سحابة سماوية', category: 'ورق وفاتح', bgStops: ['#f0f9ff', '#e0f2fe', '#dbeafe'], textColor: '#0c4a6e', accentColor: '#0284c7', metaColor: '#0369a1', borderColor: '#38bdf8', gradientMode: 'diagonal' },
  { id: 'lavender-mist', label: 'ضباب اللافندر', category: 'ورق وفاتح', bgStops: ['#faf5ff', '#f3e8ff', '#ede9fe'], textColor: '#3b0764', accentColor: '#7e22ce', metaColor: '#6b21a8', borderColor: '#c084fc', gradientMode: 'diagonal' },
  { id: 'sepia-book', label: 'صفحة كتاب عتيق', category: 'ورق وفاتح', bgStops: ['#f4ead5', '#e8d7b9', '#d8c29d'], textColor: '#3b2416', accentColor: '#8c4a1d', metaColor: '#5c3317', borderColor: '#a67c52', gradientMode: 'radial' },
  { id: 'minimal-snow', label: 'أبيض ثلجي صافي', category: 'ورق وفاتح', bgStops: ['#f9fafb', '#f3f4f6', '#e5e7eb'], textColor: '#111827', accentColor: '#111827', metaColor: '#4b5563', borderColor: '#9ca3af', gradientMode: 'horizontal' },

  // --- طبيعة وبحار (12 لوحة) ---
  { id: 'emerald', label: 'زمرد الواحة', category: 'طبيعة وبحار', bgStops: ['#042f2e', '#064e3b', '#022c22'], textColor: '#ecfdf5', accentColor: '#34d399', metaColor: '#fde68a', borderColor: '#10b981', gradientMode: 'diagonal' },
  { id: 'deep-ocean', label: 'أعماق المحيط', category: 'طبيعة وبحار', bgStops: ['#021b2b', '#064266', '#011524'], textColor: '#e0f2fe', accentColor: '#38bdf8', metaColor: '#7dd3fc', borderColor: '#0ea5e9', gradientMode: 'vertical' },
  { id: 'pine-forest', label: 'غابة الصنوبر', category: 'طبيعة وبحار', bgStops: ['#071e12', '#14532d', '#051a0f'], textColor: '#f0fdf4', accentColor: '#4ade80', metaColor: '#bbf7d0', borderColor: '#22c55e', gradientMode: 'diagonal' },
  { id: 'turquoise-lagoon', label: 'بحيرة الفيروز', category: 'طبيعة وبحار', bgStops: ['#042f2e', '#0f766e', '#115e59'], textColor: '#f0fdfa', accentColor: '#5eead4', metaColor: '#fef08a', borderColor: '#2dd4bf', gradientMode: 'mesh' },
  { id: 'olive-grove', label: 'بستان الزيتون', category: 'طبيعة وبحار', bgStops: ['#1a2e05', '#365314', '#142404'], textColor: '#f7fee7', accentColor: '#a3e635', metaColor: '#fef08a', borderColor: '#84cc16', gradientMode: 'diagonal' },
  { id: 'midnight-lake', label: 'بحيرة منتصف الليل', category: 'طبيعة وبحار', bgStops: ['#0b132b', '#1c2541', '#3a506b'], textColor: '#f0f9ff', accentColor: '#5bc0be', metaColor: '#e0fbfc', borderColor: '#6fffe9', gradientMode: 'vertical' },
  { id: 'arctic-ice', label: 'جليد القطب', category: 'طبيعة وبحار', bgStops: ['#0f2942', '#1e4e79', '#0a192f'], textColor: '#f0f9ff', accentColor: '#7dd3fc', metaColor: '#bae6fd', borderColor: '#38bdf8', gradientMode: 'diagonal' },
  { id: 'jade-mist', label: 'ضباب اليشم', category: 'طبيعة وبحار', bgStops: ['#0c2d27', '#134e4a', '#06201c'], textColor: '#ecfdf5', accentColor: '#6ee7b7', metaColor: '#a7f3d0', borderColor: '#34d399', gradientMode: 'radial' },
  { id: 'coral-reef', label: 'شعاب مرجانية', category: 'طبيعة وبحار', bgStops: ['#083344', '#0e7490', '#be123c'], textColor: '#fff1f2', accentColor: '#fda4af', metaColor: '#fef08a', borderColor: '#fb7185', gradientMode: 'diagonal' },
  { id: 'rainy-slate', label: 'مطر ورمادي هادئ', category: 'طبيعة وبحار', bgStops: ['#1e293b', '#334155', '#0f172a'], textColor: '#f1f5f9', accentColor: '#38bdf8', metaColor: '#cbd5e1', borderColor: '#64748b', gradientMode: 'vertical' },
  { id: 'moss-stone', label: 'حجر وطحلب', category: 'طبيعة وبحار', bgStops: ['#1c1f1a', '#2d3b2b', '#121612'], textColor: '#ecfccb', accentColor: '#bef264', metaColor: '#d9f99d', borderColor: '#84cc16', gradientMode: 'diagonal' },
  { id: 'storm-blue', label: 'أزرق العاصفة', category: 'طبيعة وبحار', bgStops: ['#0c192c', '#1e3a5f', '#070f1d'], textColor: '#e2e8f0', accentColor: '#7dd3fc', metaColor: '#fde68a', borderColor: '#38bdf8', gradientMode: 'mesh' },

  // --- دافئ وغروب (10 لوحات) ---
  { id: 'phoenix', label: 'شفق العنقاء', category: 'دافئ وغروب', bgStops: ['#3b0712', '#5b1320', '#18050d'], textColor: '#fff1f2', accentColor: '#fb923c', metaColor: '#fde047', borderColor: '#f97316', gradientMode: 'diagonal' },
  { id: 'desert-dusk', label: 'غسق الصحراء', category: 'دافئ وغروب', bgStops: ['#451a03', '#9a3412', '#270e02'], textColor: '#fffbeb', accentColor: '#fbbf24', metaColor: '#fed7aa', borderColor: '#f59e0b', gradientMode: 'vertical' },
  { id: 'sunset-blaze', label: 'لهيب الغروب', category: 'دافئ وغروب', bgStops: ['#7c2d12', '#c2410c', '#9d174d'], textColor: '#fff7ed', accentColor: '#fde047', metaColor: '#fed7aa', borderColor: '#fb923c', gradientMode: 'diagonal' },
  { id: 'cinnamon-coffee', label: 'قهوة وقرفة', category: 'دافئ وغروب', bgStops: ['#26140c', '#4a2511', '#1a0d08'], textColor: '#fef3c7', accentColor: '#d97706', metaColor: '#fde68a', borderColor: '#b45309', gradientMode: 'radial' },
  { id: 'cherry-twilight', label: 'شفق الكرز', category: 'دافئ وغروب', bgStops: ['#3b0764', '#831843', '#1f0618'], textColor: '#fdf2f8', accentColor: '#f472b6', metaColor: '#fde047', borderColor: '#ec4899', gradientMode: 'diagonal' },
  { id: 'terracotta-sun', label: 'شمس التيراكوتا', category: 'دافئ وغروب', bgStops: ['#431407', '#7c2d12', '#2b0d05'], textColor: '#ffedd5', accentColor: '#fdba74', metaColor: '#fef08a', borderColor: '#fb923c', gradientMode: 'diagonal' },
  { id: 'golden-autumn', label: 'خريف ذهبي', category: 'دافئ وغروب', bgStops: ['#2e1503', '#713f12', '#451a03'], textColor: '#fefce8', accentColor: '#facc15', metaColor: '#fde047', borderColor: '#eab308', gradientMode: 'mesh' },
  { id: 'ruby-ember', label: 'جمر الياقوت', category: 'دافئ وغروب', bgStops: ['#2a0409', '#881337', '#1a0206'], textColor: '#fff1f2', accentColor: '#fda4af', metaColor: '#fde047', borderColor: '#f43f5e', gradientMode: 'radial' },
  { id: 'copper-glow', label: 'توهّج النحاس', category: 'دافئ وغروب', bgStops: ['#20110a', '#5c2d16', '#160b06'], textColor: '#fff7ed', accentColor: '#fb923c', metaColor: '#fcd34d', borderColor: '#ea580c', gradientMode: 'diagonal' },
  { id: 'flamingo-night', label: 'ليل الفلامنغو', category: 'دافئ وغروب', bgStops: ['#2e1065', '#9d174d', '#be185d'], textColor: '#fdf2f8', accentColor: '#f9a8d4', metaColor: '#fef08a', borderColor: '#f472b6', gradientMode: 'diagonal' },
];

// ============================================================================
// 24 CURATED OFFLINE ARABIC QUOTES
// ============================================================================
export const CURATED_QUOTES: Array<{ quote: string; source: string; tag: string }> = [
  { quote: 'الأدب ليس شيئاً يُقال ليُنسى، بل شعلة تُسلَّم من جيلٍ إلى جيل حين تنطفئ المصابيح.', source: 'وريث العنقاء — عاصم زاهر', tag: 'أدب' },
  { quote: 'حين تتأمل السماء تكتشف أن الصمت الكوني ليس فراغاً؛ إنه موسيقى هادئة من الإشارات الضوئية.', source: 'أسرار الكون — عاصم زاهر', tag: 'فضاء' },
  { quote: 'كل شجرة عظيمة بدأت ببذرة صغيرة وثقت بالضوء رغم ظلمة التراب.', source: 'رحلة الأمل — عاصم زاهر', tag: 'تحفيز' },
  { quote: 'الكلمة الصادقة أقوى من أي درع معدني، وبها يبدأ كل فجر جديد.', source: 'منصة عاصم الأدبية', tag: 'حكمة' },
  { quote: 'القراءة حياةٌ مضافة إلى أعمارنا، وبوابة سرية نطلّ منها على ألف عالم لم تطأه أقدامنا.', source: 'عاصم — لعالم مزدهر واسع', tag: 'أدب' },
  { quote: 'ما بين قهوةٍ دافئة وصفحةٍ مفتوحة، يجد القلب سكينته التي يبحث عنها منذ زمن.', source: 'خواطر قارئ', tag: 'هدوء' },
  { quote: 'لا تنتظر العاصفة حتى تهدأ، بل تعلّم كيف تُبحر وسط أمواجها بثبات.', source: 'حكمة اليوم', tag: 'تحفيز' },
  { quote: 'في أرض زيكولا لا تُشترى الأحلام بالذهب، بل بما يتبقى من ذكائك وإرادتك.', source: 'أرض زيكولا', tag: 'فانتازيا' },
  { quote: 'من ملكَ لغتَه ملكَ مفاتيح القلوب، ومن صقلَ فكرَه صنعَ مستقبله بيده.', source: 'أقوال خالدة', tag: 'حكمة' },
  { quote: 'الهدوء ليس ضعفاً؛ بل هو أعلى درجات القوة حين يضج العالم من حولك بالضوضاء.', source: 'تأملات مسائية', tag: 'هدوء' },
  { quote: 'النجوم لا تتنافس مع القمر، كلُّ نورٍ في السماء يعرف وقته ومكانه.', source: 'همسات كونية', tag: 'فضاء' },
  { quote: 'لا يُقاس عمر الإنسان بالسنوات التي عاشها، بل باللحظات التي شعر فيها بأنه حيٌ فعلاً.', source: 'أدب معاصر', tag: 'حكمة' },
  { quote: 'كل فكرة عظيمة بدأت بخربشة صغيرة على هامش دفترٍ متواضع.', source: 'صناعة الإبداع', tag: 'تحفيز' },
  { quote: 'اصنع من خيالك عالماً تحب العيش فيه، ثم اعمل بصدق حتى يغدو حقيقة.', source: 'رؤية 2050', tag: 'تحفيز' },
  { quote: 'أعظم الانتصارات تحدث في الصمت، حين تهزم كسلك وتختار الاستمرار.', source: 'انضباط وإرادة', tag: 'تحفيز' },
  { quote: 'إنّ الذي يسير وحده على طريق النور، يضيء خطاه للذين سيأتون بعده.', source: 'ملحمة الفجر', tag: 'فانتازيا' },
  { quote: 'ما أجمل الصدق حين يخرج بلا تكلّف، والكلمة الطيبة حين تصل بلا موعد.', source: 'لطائف عربية', tag: 'هدوء' },
  { quote: 'الكتب هي القناديل التي لا ينطفئ زيتها مهما اشتدت عتمة الليالي.', source: 'نادي القراءة', tag: 'أدب' },
  { quote: 'تعلّم أن تُغلق الأبواب التي استنزفتك، فالنوافذ المفتوحة تنتظر شجاعتك.', source: 'راحة نفسية', tag: 'هدوء' },
  { quote: 'كل خريطة كنز تبدأ بسؤال جريء لم يجرؤ أحدٌ غيرك على طرحه.', source: 'أساطير البحر', tag: 'فانتازيا' },
  { quote: 'المعرفة ضوءٌ لا ينقص إذا قاسمتَه غيرك، بل يزداد سطوعاً في الكون.', source: 'حكمة علمية', tag: 'فضاء' },
  { quote: 'امنح نفسك فرصةً جديدة كل صباح؛ فالشمس لا تسأل كم غابت بالأمس.', source: 'إشراقة أمل', tag: 'تحفيز' },
  { quote: 'حين يكتب القلب بصدق، تصبح أبسط الجمل أعظم قصيدة في الوجود.', source: 'رسائل أدبية', tag: 'أدب' },
  { quote: 'تلك الأماني التي تُسقيها بصبرك اليوم، ستزهر غداً أجمل مما تخيلت.', source: 'طمأنينة', tag: 'هدوء' },
];

export const FRAME_OPTIONS: Array<{ id: QuoteFrameStyleId; label: string }> = [
  { id: 'holo_2050', label: 'هولوغرام 2050' },
  { id: 'cyber_hud', label: 'واجهة سايبر HUD' },
  { id: 'double_gold', label: 'إطار ذهبي مزدوج' },
  { id: 'royal_corners', label: 'زوايا ملكية مزخرفة' },
  { id: 'neon_glow', label: 'حدود نيون مضيئة' },
  { id: 'geometric_ar', label: 'هندسي عربي' },
  { id: 'glass_card', label: 'إطار زجاجي حديث' },
  { id: 'brackets', label: 'أقواس عصرية' },
  { id: 'portal_ring', label: 'حلقة البوابة الكونية' },
  { id: 'film_strip', label: 'سينمائي فاخر' },
  { id: 'minimal', label: 'بسيط أنيق' },
  { id: 'none', label: 'بدون إطار' },
];

export const PATTERN_OPTIONS: Array<{ id: QuotePatternStyleId; label: string }> = [
  { id: 'stars_2050', label: 'نجوم وسديم 2050' },
  { id: 'cyber_grid', label: 'شبكة سايبر مستقبلية' },
  { id: 'hex_mesh', label: 'خلايا سداسية' },
  { id: 'radial_rays', label: 'أشعة ضوئية' },
  { id: 'floating_bokeh', label: 'بوكيه مضيء' },
  { id: 'dots_matrix', label: 'مصفوفة نقاط' },
  { id: 'rings_orbit', label: 'مدارات كونية' },
  { id: 'waves_aurora', label: 'موجات الشفق' },
  { id: 'islamic_stars', label: 'نجوم هندسية عربية' },
  { id: 'diagonal_silk', label: 'خطوط حريرية مائلة' },
  { id: 'noise_paper', label: 'ملمس ورق فاخر' },
  { id: 'none', label: 'خلفية صافية' },
];

export const EMBLEM_OPTIONS: Array<{ id: QuoteEmblemStyleId; label: string }> = [
  { id: 'holo_hex', label: 'سداسي هولوغرام' },
  { id: 'circle_quote', label: 'دائرة الاقتباس' },
  { id: 'diamond_star', label: 'نجمة ألماسية' },
  { id: 'crown_royal', label: 'تاج ملكي' },
  { id: 'crescent', label: 'هلال مضيء' },
  { id: 'neon_bar', label: 'شريط نيون' },
  { id: 'double_guillemet', label: 'علامتا اقتباس' },
  { id: 'none', label: 'بدون شعار' },
];

export const ASPECT_RATIO_OPTIONS: Array<{
  id: QuoteAspectRatioId;
  label: string;
  w: number;
  h: number;
  ratioLabel: string;
}> = [
  { id: 'square', label: 'مربع', w: 1080, h: 1080, ratioLabel: '1:1' },
  { id: 'portrait', label: 'بوست عمودي', w: 1080, h: 1350, ratioLabel: '4:5' },
  { id: 'story', label: 'ستوري / حالة', w: 1080, h: 1920, ratioLabel: '9:16' },
  { id: 'landscape', label: 'أفقي عالي', w: 1920, h: 1080, ratioLabel: '16:9' },
  { id: 'wide_banner', label: 'بانر عريض', w: 1600, h: 900, ratioLabel: '16:9' },
];

export const QUOTE_MARKS_OPTIONS: Array<{ id: QuoteMarksId; label: string; open: string; close: string }> = [
  { id: 'arabic', label: '« » عربية', open: '« ', close: ' »' },
  { id: 'curly', label: '❝ ❞ زخرفية', open: '❝ ', close: ' ❞' },
  { id: 'guillemet_bold', label: '‹ › رقيقة', open: '‹ ', close: ' ›' },
  { id: 'english', label: '“ ” حديثة', open: '“', close: '”' },
  { id: 'none', label: 'بدون', open: '', close: '' },
];

export const QUICK_DESIGN_PRESETS: Array<{
  id: string;
  label: string;
  desc: string;
  patch: Partial<QuoteDesignState>;
}> = [
  {
    id: 'preset-2050-holo',
    label: 'هولوغرام 2050',
    desc: 'نيون سماوي وزجاج مستقبلي',
    patch: {
      themeId: 'holo-2050',
      fontId: 'changa-2050',
      frameStyle: 'holo_2050',
      patternStyle: 'cyber_grid',
      emblemStyle: 'holo_hex',
      glassPanel: true,
      glassOpacity: 32,
      textGlow: 20,
      useCustomColors: false,
    },
  },
  {
    id: 'preset-andalus-gold',
    label: 'مخطوطة مذهّبة',
    desc: 'خط نسخ أصيل وزخرفة ملكية',
    patch: {
      themeId: 'royal-gold',
      fontId: 'naskh-mushaf',
      frameStyle: 'royal_corners',
      patternStyle: 'islamic_stars',
      emblemStyle: 'crown_royal',
      glassPanel: false,
      textGlow: 14,
      useCustomColors: false,
    },
  },
  {
    id: 'preset-cyber-hud',
    label: 'سايبر ماتريكس',
    desc: 'واجهة HUD رقمية خضراء',
    patch: {
      themeId: 'cyber-matrix',
      fontId: 'reem-kufi-neon',
      frameStyle: 'cyber_hud',
      patternStyle: 'hex_mesh',
      emblemStyle: 'neon_bar',
      glassPanel: true,
      glassOpacity: 38,
      textGlow: 24,
      useCustomColors: false,
    },
  },
  {
    id: 'preset-parchment',
    label: 'رقّ أندلسي دافئ',
    desc: 'فاتح كلاسيكي بخط الرقعة',
    patch: {
      themeId: 'parchment',
      fontId: 'ruqaa-bold',
      frameStyle: 'double_gold',
      patternStyle: 'noise_paper',
      emblemStyle: 'circle_quote',
      glassPanel: false,
      textGlow: 0,
      textShadow: 2,
      useCustomColors: false,
    },
  },
  {
    id: 'preset-oasis',
    label: 'زمرد الواحة الهادئة',
    desc: 'أميري أدبي مع مدارات مضيئة',
    patch: {
      themeId: 'emerald-crown',
      fontId: 'amiri-literary',
      frameStyle: 'geometric_ar',
      patternStyle: 'rings_orbit',
      emblemStyle: 'crescent',
      glassPanel: true,
      glassOpacity: 24,
      textGlow: 10,
      useCustomColors: false,
    },
  },
  {
    id: 'preset-phoenix',
    label: 'شفق العنقاء الملحمي',
    desc: 'خط عريض مع أشعة ذهبية',
    patch: {
      themeId: 'phoenix',
      fontId: 'lalezar-gold',
      frameStyle: 'neon_glow',
      patternStyle: 'radial_rays',
      emblemStyle: 'diamond_star',
      glassPanel: false,
      textGlow: 22,
      textShadow: 18,
      useCustomColors: false,
    },
  },
];

export function createDefaultQuoteDesign(userName: string): QuoteDesignState {
  return {
    quoteText: CURATED_QUOTES[0].quote,
    quoteAuthor: CURATED_QUOTES[0].source,
    quoteSignature: `انتقاء: ${userName}`,
    watermarkText: 'عاصم — لعالم مزدهر واسع',
    showWatermark: true,
    fontId: 'naskh-bold',
    themeId: 'holo-2050',
    useCustomColors: false,
    customBg1: '#050b24',
    customBg2: '#1b114d',
    customBg3: '#032b38',
    customTextColor: '#f8fafc',
    customAccentColor: '#22d3ee',
    gradientAngle: 135,
    bgImageDataUrl: null,
    bgImageDim: 55,
    bgImageBlur: 4,
    aspectRatio: 'square',
    frameStyle: 'holo_2050',
    patternStyle: 'stars_2050',
    patternOpacity: 48,
    emblemStyle: 'holo_hex',
    quoteMarks: 'arabic',
    textAlign: 'center',
    verticalPos: 'center',
    fontSizeAdjust: 0,
    lineHeightMul: 1.7,
    paddingPct: 12,
    textGlow: 16,
    textShadow: 12,
    textStroke: 0,
    glassPanel: true,
    glassOpacity: 28,
    vignette: 32,
    showDivider: true,
    showDateStamp: false,
    showOrnament: true,
    exportFormat: 'png',
  };
}
