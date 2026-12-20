import type { CallRingtoneId, NotificationSoundId } from '../types';

export interface SoundOption<T extends string> {
  id: T;
  label: string;
  desc: string;
  category?: string;
}

interface ToneStep {
  freq: number;
  offset: number;
  duration: number;
  type?: OscillatorType;
  slideTo?: number;
  gainScale?: number;
}

export const NOTIFICATION_SOUND_OPTIONS: SoundOption<NotificationSoundId>[] = [
  { id: 'cosmic-chime', label: 'رنين السديم الكوني', desc: 'نغمة ثنائية صافية وهادئة', category: 'كونية' },
  { id: 'crystal-bell', label: 'جرس الكريستال', desc: 'رنّة زجاجية لامعة عالية النقاء', category: 'كريستال' },
  { id: 'aurora-drop', label: 'قطرة الشفق', desc: 'تدرج موسيقي ناعم ومريح', category: 'هادئة' },
  { id: 'neon-pulse', label: 'نبضة النيون', desc: 'إشعار إلكتروني سريع وحديث', category: 'تقنية' },
  { id: 'royal-harp', label: 'قيثارة المدار الملكي', desc: 'توافق وتري دافئ ثلاثي النغمات', category: 'شرقية ووترية' },
  { id: 'star-spark', label: 'وميض النجوم', desc: 'نغمة متلألئة قصيرة للرسائل السريعة', category: 'كونية' },
  { id: 'cyber-ping', label: 'إشارة 2050 الفورية', desc: 'نغمة مستقبلية واضحة ودقيقة', category: 'تقنية' },
  { id: 'soft-whisper', label: 'همس المساء', desc: 'تنبيه خافت للمطالعة الهادئة', category: 'هادئة' },
  { id: 'emerald-drop', label: 'قطرة الزمرد', desc: 'رنّة مائية ناعمة ومشرقة', category: 'طبيعة' },
  { id: 'phoenix-trill', label: 'ترنيمة العنقاء', desc: 'نغمة صاعدة فخمة وسريعة', category: 'كونية' },
  { id: 'velvet-ding', label: 'جرس المخمل', desc: 'دقّة دافئة ومتزنة', category: 'كريستال' },
  { id: 'prism-pop', label: 'فرقعة المنشور', desc: 'إيقاع شبابي خفيف ومبهج', category: 'تقنية' },
  { id: 'oud-pluck', label: 'نبرة عود دافئة', desc: 'ضربة وتر شرقي رقيق', category: 'شرقية ووترية' },
  { id: 'nay-breath', label: 'نفحة الناي', desc: 'نغمة هوائية هادئة وأصيلة', category: 'شرقية ووترية' },
  { id: 'qanun-flick', label: 'لمسة القانون', desc: 'تتابع سريع بأسلوب القانون الشرقي', category: 'شرقية ووترية' },
  { id: 'desert-wind', label: 'نسيم الصحراء', desc: 'تنبيه واسع هادئ ومريح للأذن', category: 'طبيعة' },
  { id: 'rain-glass', label: 'مطر على الزجاج', desc: 'قطرات ناعمة متتالية', category: 'طبيعة' },
  { id: 'zen-bowl', label: 'وعاء التأمل', desc: 'رنين عميق للتركيز والقراءة', category: 'هادئة' },
  { id: 'silver-flute', label: 'الناي الفضي', desc: 'ثنائي نقي من نغمات الفلوت', category: 'هادئة' },
  { id: 'marimba-tap', label: 'نقرة الماريمبا', desc: 'طقطقة خشبية موسيقية مرحة', category: 'موسيقية' },
  { id: 'piano-twinkle', label: 'وميض البيانو', desc: 'نغمتا بيانو متناغمتان', category: 'موسيقية' },
  { id: 'synth-blip', label: 'بليب مستقبلي', desc: 'إشارة سينث خاطفة وأنيقة', category: 'تقنية' },
  { id: 'retro-coin', label: 'العملة الكلاسيكية', desc: 'نغمة ألعاب مرحة وسريعة', category: 'تقنية' },
  { id: 'laser-snap', label: 'وميض الليزر', desc: 'نزول صوتي حاد وخاطف', category: 'تقنية' },
  { id: 'bubble-rise', label: 'صعود الفقاعة', desc: 'فقاعة صوتية مرحة متصاعدة', category: 'طبيعة' },
  { id: 'double-knock', label: 'طرقة لطيفة', desc: 'نغمتا تنبيه واضحتان متتاليتان', category: 'هادئة' },
  { id: 'amber-glow', label: 'توهّج العنبر', desc: 'وتر دافئ بلمسة ذهبية', category: 'موسيقية' },
  { id: 'moon-echo', label: 'صدى القمر', desc: 'نغمة ليلية هادئة مع صدى رقيق', category: 'كونية' },
  { id: 'sonar-ping', label: 'سونار الأعماق', desc: 'رنّة استكشافية متميزة', category: 'تقنية' },
  { id: 'comet-zip', label: 'مرور المذنب', desc: 'انزلاق سريع عبر الترددات', category: 'كونية' },
  { id: 'dawn-chime', label: 'أجراس الفجر', desc: 'نغمة صباحية مشرقة ومنعشة', category: 'كريستال' },
  { id: 'night-owl', label: 'بومة الليل', desc: 'نغمة منخفضة وناعمة لوضع الليل', category: 'طبيعة' },
  { id: 'diamond-note', label: 'نغمة الألماس', desc: 'بريق ثلاثي عالي الوضوح', category: 'كريستال' },
  { id: 'gentle-breeze', label: 'هواء لطيف', desc: 'أخف إشعار صوتي للقراءة المتواصلة', category: 'هادئة' },
];

export const CALL_RINGTONE_OPTIONS: SoundOption<CallRingtoneId>[] = [
  { id: 'galactic-symphony', label: 'سيمفونية المجرة', desc: 'لحن فانتازي متصاعد للمكالمات', category: 'كونية' },
  { id: 'royal-horizon', label: 'أفق عاصم الملكي', desc: 'نغمة ذهبية واضحة ومهيبة', category: 'ملكية' },
  { id: 'neon-orbit', label: 'المدار النيوني', desc: 'إيقاع مستقبلي متوازن', category: 'تقنية' },
  { id: 'golden-harp', label: 'القيثارة الذهبية', desc: 'تآلف موسيقي دافئ ومستمر', category: 'وترية' },
  { id: 'crystal-cascade', label: 'شلال البلور', desc: 'تتابع نغمات نقية متلألئة', category: 'كريستال' },
  { id: 'classic-ring', label: 'الرنين الكلاسيكي الحديث', desc: 'رنين هاتفي متعارف عليه وواضح', category: 'كلاسيكية' },
  { id: 'oriental-oud', label: 'تقاسيم العود', desc: 'لحن شرقي أصيل لمكالمات الفيديو والصوت', category: 'شرقية' },
  { id: 'andalusian-breeze', label: 'نسيم الأندلس', desc: 'مقطوعة مقامية ساحرة ودافئة', category: 'شرقية' },
  { id: 'arabian-nights', label: 'ليالي الشرق', desc: 'تتابع شرقي غني وواضح', category: 'شرقية' },
  { id: 'desert-mirage', label: 'سراب الصحراء', desc: 'إيقاع حجازي شاعري ومميز', category: 'شرقية' },
  { id: 'phoenix-rising', label: 'نهوض العنقاء', desc: 'مقدمة ملحمية متدرجة القوة', category: 'ملكية' },
  { id: 'aurora-waltz', label: 'فالس الشفق', desc: 'إيقاع ثلاثي أنيق ومريح', category: 'موسيقية' },
  { id: 'velvet-piano', label: 'بيانو المساء', desc: 'أوتار بيانو هادئة وعصرية', category: 'موسيقية' },
  { id: 'midnight-jazz', label: 'جاز منتصف الليل', desc: 'تآلف ناعم ومختلف تماماً', category: 'موسيقية' },
  { id: 'sunrise-bells', label: 'أجراس الشروق', desc: 'رنين صباحي مفعم بالحيوية', category: 'كريستال' },
  { id: 'prism-wave', label: 'موجة المنشور', desc: 'تتابع إلكتروني صاعد وواضح', category: 'تقنية' },
  { id: 'cyber-march', label: 'مسيرة المستقبل', desc: 'إيقاع رقمي قوي لمكالمات الفيديو', category: 'تقنية' },
  { id: 'retro-phone', label: 'الهاتف العتيق', desc: 'رنين مزدوج تقليدي عالي الوضوح', category: 'كلاسيكية' },
  { id: 'digital-trill', label: 'ترجيع رقمي', desc: 'تذبذب سريع نقي وسهل التمييز', category: 'تقنية' },
  { id: 'space-odyssey', label: 'رحلة الفضاء', desc: 'نغمة واسعة مستوحاة من المجرات', category: 'كونية' },
  { id: 'diamond-echo', label: 'صدى الألماس', desc: 'أجراس ماسية متكررة برقة', category: 'كريستال' },
  { id: 'emerald-chimes', label: 'أجراس الزمرد', desc: 'سلم موسيقي متوازن ومشرق', category: 'كريستال' },
  { id: 'starlight-dance', label: 'رقصة النجوم', desc: 'نغمة متراقصة خفيفة ومبهجة', category: 'كونية' },
  { id: 'royal-fanfare', label: 'النداء الملكي', desc: 'مقدمة نحاسية مهيبة واضحة', category: 'ملكية' },
  { id: 'ocean-pulse', label: 'نبض المحيط', desc: 'موجة هادئة متصاعدة وناعمة', category: 'موسيقية' },
  { id: 'calm-guitar', label: 'جيتار هادئ', desc: 'أربيجيو دافئ ومريح للأذن', category: 'وترية' },
  { id: 'mystic-flute', label: 'ناي الأسرار', desc: 'لحن هوائي حالم ومميز', category: 'شرقية' },
  { id: 'soft-lullaby', label: 'تهويدة ناعمة', desc: 'نغمة رقيقة لمكالمات المساء', category: 'موسيقية' },
  { id: 'cosmic-tempo', label: 'إيقاع الكون', desc: 'تسارع موسيقي لطيف وجذاب', category: 'كونية' },
  { id: 'amber-sunrise', label: 'شروق العنبر', desc: 'تدرج دافئ بأسلوب السينما', category: 'ملكية' },
  { id: 'sapphire-drop', label: 'قطرة الياقوت', desc: 'تتابع كريستالي متألق وقصير', category: 'كريستال' },
  { id: 'grand-finale', label: 'الختام الكبير', desc: 'نغمة أوركسترالية فخمة ومكتملة', category: 'ملكية' },
];

const NOTIFICATION_RECIPES: Record<NotificationSoundId, ToneStep[]> = {
  'cosmic-chime': [
    { freq: 540, offset: 0, duration: 0.16, type: 'sine', slideTo: 720 },
    { freq: 810, offset: 0.1, duration: 0.22, type: 'triangle', gainScale: 0.85 },
  ],
  'crystal-bell': [
    { freq: 1046.5, offset: 0, duration: 0.28, type: 'triangle', slideTo: 1318.5 },
    { freq: 1567.98, offset: 0.09, duration: 0.32, type: 'sine', gainScale: 0.85 },
  ],
  'aurora-drop': [
    { freq: 440, offset: 0, duration: 0.16, type: 'sine', slideTo: 660 },
    { freq: 660, offset: 0.11, duration: 0.24, type: 'sine', slideTo: 880, gainScale: 0.9 },
  ],
  'neon-pulse': [
    { freq: 740, offset: 0, duration: 0.1, type: 'sawtooth', slideTo: 980 },
    { freq: 980, offset: 0.09, duration: 0.14, type: 'triangle', gainScale: 0.8 },
  ],
  'royal-harp': [
    { freq: 523.25, offset: 0, duration: 0.22, type: 'triangle' },
    { freq: 659.25, offset: 0.08, duration: 0.22, type: 'triangle' },
    { freq: 783.99, offset: 0.16, duration: 0.3, type: 'sine' },
  ],
  'star-spark': [
    { freq: 880, offset: 0, duration: 0.09, type: 'sine' },
    { freq: 1174.66, offset: 0.07, duration: 0.1, type: 'sine' },
    { freq: 1479.98, offset: 0.14, duration: 0.2, type: 'sine', gainScale: 0.9 },
  ],
  'cyber-ping': [
    { freq: 920, offset: 0, duration: 0.08, type: 'square', gainScale: 0.7 },
    { freq: 1280, offset: 0.07, duration: 0.16, type: 'sine', gainScale: 0.8 },
  ],
  'soft-whisper': [
    { freq: 392, offset: 0, duration: 0.24, type: 'sine', slideTo: 440, gainScale: 0.6 },
  ],
  'emerald-drop': [
    { freq: 620, offset: 0, duration: 0.14, type: 'sine', slideTo: 980 },
    { freq: 1240, offset: 0.08, duration: 0.22, type: 'sine', gainScale: 0.65 },
  ],
  'phoenix-trill': [
    { freq: 587.33, offset: 0, duration: 0.09, type: 'triangle' },
    { freq: 739.99, offset: 0.06, duration: 0.09, type: 'triangle' },
    { freq: 880, offset: 0.12, duration: 0.1, type: 'sine' },
    { freq: 1174.66, offset: 0.18, duration: 0.26, type: 'sine' },
  ],
  'velvet-ding': [
    { freq: 493.88, offset: 0, duration: 0.26, type: 'triangle', gainScale: 0.9 },
    { freq: 739.99, offset: 0.05, duration: 0.3, type: 'sine', gainScale: 0.55 },
  ],
  'prism-pop': [
    { freq: 520, offset: 0, duration: 0.07, type: 'sine', slideTo: 1040 },
    { freq: 780, offset: 0.09, duration: 0.08, type: 'sine', slideTo: 1320, gainScale: 0.8 },
  ],
  'oud-pluck': [
    { freq: 293.66, offset: 0, duration: 0.28, type: 'sawtooth', gainScale: 0.55 },
    { freq: 349.23, offset: 0.11, duration: 0.28, type: 'triangle', gainScale: 0.8 },
    { freq: 440, offset: 0.22, duration: 0.34, type: 'triangle', gainScale: 0.7 },
  ],
  'nay-breath': [
    { freq: 587.33, offset: 0, duration: 0.24, type: 'sine', slideTo: 622.25, gainScale: 0.75 },
    { freq: 659.25, offset: 0.18, duration: 0.3, type: 'sine', slideTo: 587.33, gainScale: 0.7 },
  ],
  'qanun-flick': [
    { freq: 440, offset: 0, duration: 0.07, type: 'triangle' },
    { freq: 466.16, offset: 0.05, duration: 0.07, type: 'triangle' },
    { freq: 554.37, offset: 0.1, duration: 0.09, type: 'triangle' },
    { freq: 659.25, offset: 0.15, duration: 0.24, type: 'sine' },
  ],
  'desert-wind': [
    { freq: 329.63, offset: 0, duration: 0.3, type: 'sine', slideTo: 415.3, gainScale: 0.7 },
    { freq: 493.88, offset: 0.14, duration: 0.34, type: 'sine', gainScale: 0.6 },
  ],
  'rain-glass': [
    { freq: 1318.5, offset: 0, duration: 0.08, type: 'sine', gainScale: 0.65 },
    { freq: 1174.66, offset: 0.08, duration: 0.08, type: 'sine', gainScale: 0.6 },
    { freq: 1567.98, offset: 0.16, duration: 0.18, type: 'sine', gainScale: 0.75 },
  ],
  'zen-bowl': [
    { freq: 256, offset: 0, duration: 0.52, type: 'sine', gainScale: 0.9 },
    { freq: 512, offset: 0.02, duration: 0.45, type: 'sine', gainScale: 0.45 },
  ],
  'silver-flute': [
    { freq: 783.99, offset: 0, duration: 0.16, type: 'sine' },
    { freq: 1046.5, offset: 0.14, duration: 0.24, type: 'sine', gainScale: 0.85 },
  ],
  'marimba-tap': [
    { freq: 523.25, offset: 0, duration: 0.09, type: 'triangle' },
    { freq: 659.25, offset: 0.09, duration: 0.09, type: 'triangle' },
    { freq: 523.25, offset: 0.18, duration: 0.12, type: 'triangle', gainScale: 0.85 },
  ],
  'piano-twinkle': [
    { freq: 659.25, offset: 0, duration: 0.22, type: 'triangle' },
    { freq: 987.77, offset: 0.12, duration: 0.3, type: 'sine', gainScale: 0.9 },
  ],
  'synth-blip': [
    { freq: 1100, offset: 0, duration: 0.06, type: 'square', slideTo: 1540, gainScale: 0.5 },
    { freq: 880, offset: 0.07, duration: 0.12, type: 'triangle', gainScale: 0.7 },
  ],
  'retro-coin': [
    { freq: 987.77, offset: 0, duration: 0.07, type: 'square', gainScale: 0.45 },
    { freq: 1318.51, offset: 0.07, duration: 0.22, type: 'square', gainScale: 0.42 },
  ],
  'laser-snap': [
    { freq: 1480, offset: 0, duration: 0.13, type: 'sawtooth', slideTo: 320, gainScale: 0.55 },
  ],
  'bubble-rise': [
    { freq: 340, offset: 0, duration: 0.09, type: 'sine', slideTo: 760 },
    { freq: 480, offset: 0.1, duration: 0.11, type: 'sine', slideTo: 1080, gainScale: 0.85 },
  ],
  'double-knock': [
    { freq: 310, offset: 0, duration: 0.06, type: 'triangle', slideTo: 190 },
    { freq: 390, offset: 0.12, duration: 0.07, type: 'triangle', slideTo: 220 },
  ],
  'amber-glow': [
    { freq: 392, offset: 0, duration: 0.24, type: 'triangle' },
    { freq: 493.88, offset: 0.06, duration: 0.26, type: 'sine', gainScale: 0.75 },
    { freq: 587.33, offset: 0.12, duration: 0.3, type: 'sine', gainScale: 0.7 },
  ],
  'moon-echo': [
    { freq: 698.46, offset: 0, duration: 0.2, type: 'sine' },
    { freq: 698.46, offset: 0.22, duration: 0.22, type: 'sine', gainScale: 0.45 },
    { freq: 523.25, offset: 0.4, duration: 0.28, type: 'sine', gainScale: 0.35 },
  ],
  'sonar-ping': [
    { freq: 1020, offset: 0, duration: 0.36, type: 'sine', gainScale: 0.85 },
    { freq: 1020, offset: 0.28, duration: 0.25, type: 'sine', gainScale: 0.35 },
  ],
  'comet-zip': [
    { freq: 1600, offset: 0, duration: 0.16, type: 'sine', slideTo: 420 },
    { freq: 840, offset: 0.1, duration: 0.16, type: 'triangle', slideTo: 1260, gainScale: 0.7 },
  ],
  'dawn-chime': [
    { freq: 587.33, offset: 0, duration: 0.18, type: 'sine' },
    { freq: 783.99, offset: 0.1, duration: 0.18, type: 'triangle' },
    { freq: 1046.5, offset: 0.2, duration: 0.28, type: 'sine', gainScale: 0.85 },
  ],
  'night-owl': [
    { freq: 349.23, offset: 0, duration: 0.18, type: 'sine', slideTo: 311.13, gainScale: 0.65 },
    { freq: 293.66, offset: 0.2, duration: 0.22, type: 'sine', gainScale: 0.6 },
  ],
  'diamond-note': [
    { freq: 1396.91, offset: 0, duration: 0.1, type: 'triangle' },
    { freq: 1760, offset: 0.08, duration: 0.1, type: 'sine' },
    { freq: 2093, offset: 0.16, duration: 0.24, type: 'sine', gainScale: 0.7 },
  ],
  'gentle-breeze': [
    { freq: 440, offset: 0, duration: 0.26, type: 'sine', slideTo: 523.25, gainScale: 0.5 },
  ],
};

const RINGTONE_RECIPES: Record<CallRingtoneId, ToneStep[]> = {
  'galactic-symphony': [587.33, 739.99, 880, 1174.66].map((f, i) => ({
    freq: f,
    offset: i * 0.14,
    duration: 0.3,
    type: 'sine' as const,
    slideTo: f * 1.03,
  })),
  'royal-horizon': [523.25, 659.25, 783.99, 1046.5].map((f, i) => ({
    freq: f,
    offset: i * 0.13,
    duration: 0.26,
    type: 'triangle' as const,
  })),
  'neon-orbit': [622.25, 783.99, 932.33, 783.99, 1046.5].map((f, i) => ({
    freq: f,
    offset: i * 0.11,
    duration: 0.18,
    type: 'sine' as const,
  })),
  'golden-harp': [440, 554.37, 659.25, 880, 659.25].map((f, i) => ({
    freq: f,
    offset: i * 0.12,
    duration: 0.28,
    type: 'triangle' as const,
  })),
  'crystal-cascade': [1046.5, 987.77, 880, 1046.5, 1318.5].map((f, i) => ({
    freq: f,
    offset: i * 0.1,
    duration: 0.2,
    type: 'sine' as const,
    gainScale: 0.9,
  })),
  'classic-ring': [
    { freq: 440, offset: 0, duration: 0.24, type: 'sine' },
    { freq: 480, offset: 0, duration: 0.24, type: 'sine', gainScale: 0.8 },
    { freq: 440, offset: 0.34, duration: 0.24, type: 'sine' },
    { freq: 480, offset: 0.34, duration: 0.24, type: 'sine', gainScale: 0.8 },
  ],
  'oriental-oud': [293.66, 311.13, 369.99, 392, 440, 392, 369.99].map((f, i) => ({
    freq: f,
    offset: i * 0.12,
    duration: 0.24,
    type: 'sawtooth' as const,
    gainScale: 0.45,
  })),
  'andalusian-breeze': [440, 392, 349.23, 329.63, 349.23, 440].map((f, i) => ({
    freq: f,
    offset: i * 0.14,
    duration: 0.26,
    type: 'triangle' as const,
  })),
  'arabian-nights': [329.63, 349.23, 415.3, 440, 493.88, 440, 415.3].map((f, i) => ({
    freq: f,
    offset: i * 0.11,
    duration: 0.22,
    type: 'triangle' as const,
  })),
  'desert-mirage': [293.66, 349.23, 415.3, 440, 523.25].map((f, i) => ({
    freq: f,
    offset: i * 0.16,
    duration: 0.32,
    type: 'sine' as const,
    slideTo: f * 1.02,
  })),
  'phoenix-rising': [392, 493.88, 587.33, 783.99, 987.77, 1174.66].map((f, i) => ({
    freq: f,
    offset: i * 0.11,
    duration: 0.26,
    type: 'triangle' as const,
  })),
  'aurora-waltz': [523.25, 659.25, 783.99, 659.25, 587.33, 783.99].map((f, i) => ({
    freq: f,
    offset: i * 0.14,
    duration: 0.24,
    type: 'sine' as const,
  })),
  'velvet-piano': [392, 493.88, 587.33, 493.88, 659.25, 587.33].map((f, i) => ({
    freq: f,
    offset: i * 0.15,
    duration: 0.3,
    type: 'triangle' as const,
  })),
  'midnight-jazz': [349.23, 440, 523.25, 622.25, 587.33, 440].map((f, i) => ({
    freq: f,
    offset: i * 0.14,
    duration: 0.24,
    type: 'sine' as const,
  })),
  'sunrise-bells': [659.25, 783.99, 987.77, 1318.5, 987.77].map((f, i) => ({
    freq: f,
    offset: i * 0.12,
    duration: 0.25,
    type: 'sine' as const,
  })),
  'prism-wave': [520, 650, 780, 910, 1040, 780].map((f, i) => ({
    freq: f,
    offset: i * 0.09,
    duration: 0.18,
    type: 'triangle' as const,
  })),
  'cyber-march': [440, 440, 554.37, 659.25, 554.37, 880].map((f, i) => ({
    freq: f,
    offset: i * 0.11,
    duration: 0.16,
    type: 'square' as const,
    gainScale: 0.38,
  })),
  'retro-phone': [
    { freq: 800, offset: 0, duration: 0.07, type: 'square', gainScale: 0.4 },
    { freq: 1000, offset: 0.07, duration: 0.07, type: 'square', gainScale: 0.4 },
    { freq: 800, offset: 0.14, duration: 0.07, type: 'square', gainScale: 0.4 },
    { freq: 1000, offset: 0.21, duration: 0.07, type: 'square', gainScale: 0.4 },
    { freq: 800, offset: 0.4, duration: 0.07, type: 'square', gainScale: 0.4 },
    { freq: 1000, offset: 0.47, duration: 0.07, type: 'square', gainScale: 0.4 },
  ],
  'digital-trill': [880, 1174.66, 880, 1174.66, 1318.5, 1174.66].map((f, i) => ({
    freq: f,
    offset: i * 0.08,
    duration: 0.11,
    type: 'sine' as const,
  })),
  'space-odyssey': [261.63, 392, 523.25, 659.25, 783.99].map((f, i) => ({
    freq: f,
    offset: i * 0.17,
    duration: 0.4,
    type: 'sine' as const,
    slideTo: f * 1.015,
  })),
  'diamond-echo': [1174.66, 1396.91, 1760, 1396.91, 1174.66].map((f, i) => ({
    freq: f,
    offset: i * 0.11,
    duration: 0.22,
    type: 'sine' as const,
    gainScale: 0.72,
  })),
  'emerald-chimes': [523.25, 587.33, 659.25, 783.99, 1046.5].map((f, i) => ({
    freq: f,
    offset: i * 0.12,
    duration: 0.24,
    type: 'triangle' as const,
  })),
  'starlight-dance': [783.99, 987.77, 880, 1174.66, 1046.5, 1318.5].map((f, i) => ({
    freq: f,
    offset: i * 0.1,
    duration: 0.18,
    type: 'sine' as const,
  })),
  'royal-fanfare': [392, 523.25, 523.25, 659.25, 783.99].map((f, i) => ({
    freq: f,
    offset: i * 0.13,
    duration: i === 4 ? 0.4 : 0.2,
    type: 'sawtooth' as const,
    gainScale: 0.42,
  })),
  'ocean-pulse': [293.66, 369.99, 440, 587.33, 440, 369.99].map((f, i) => ({
    freq: f,
    offset: i * 0.16,
    duration: 0.34,
    type: 'sine' as const,
  })),
  'calm-guitar': [329.63, 440, 523.25, 659.25, 523.25, 440].map((f, i) => ({
    freq: f,
    offset: i * 0.12,
    duration: 0.26,
    type: 'triangle' as const,
  })),
  'mystic-flute': [587.33, 659.25, 739.99, 659.25, 587.33, 493.88].map((f, i) => ({
    freq: f,
    offset: i * 0.15,
    duration: 0.28,
    type: 'sine' as const,
  })),
  'soft-lullaby': [523.25, 440, 392, 440, 523.25].map((f, i) => ({
    freq: f,
    offset: i * 0.17,
    duration: 0.32,
    type: 'sine' as const,
    gainScale: 0.78,
  })),
  'cosmic-tempo': [440, 523.25, 659.25, 783.99, 880, 1046.5].map((f, i) => ({
    freq: f,
    offset: i * 0.085,
    duration: 0.17,
    type: 'triangle' as const,
  })),
  'amber-sunrise': [349.23, 440, 523.25, 698.46, 523.25].map((f, i) => ({
    freq: f,
    offset: i * 0.14,
    duration: 0.32,
    type: 'triangle' as const,
  })),
  'sapphire-drop': [987.77, 1174.66, 1479.98, 1174.66].map((f, i) => ({
    freq: f,
    offset: i * 0.11,
    duration: 0.22,
    type: 'sine' as const,
    gainScale: 0.8,
  })),
  'grand-finale': [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].map((f, i) => ({
    freq: f,
    offset: i * 0.095,
    duration: i === 6 ? 0.45 : 0.22,
    type: 'triangle' as const,
  })),
};

let sharedAudioCtx: AudioContext | null = null;
let ambientNodes: {
  gain: GainNode;
  oscs: OscillatorNode[];
} | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  slideToFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freq), now);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + duration * 0.85);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.008, volume), now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNotificationSound(
  soundId: NotificationSoundId = 'cosmic-chime',
  volumePct = 75
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const baseVol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.16;
    const recipe = NOTIFICATION_RECIPES[soundId] || NOTIFICATION_RECIPES['cosmic-chime'];
    recipe.forEach((step) => {
      scheduleTone(
        ctx,
        step.freq,
        step.offset,
        step.duration,
        baseVol * (step.gainScale ?? 1),
        step.type || 'sine',
        step.slideTo
      );
    });
  } catch {
    // Ignore audio context restrictions before user gesture
  }
}

export function playCallRingtone(
  ringtoneId: CallRingtoneId = 'galactic-symphony',
  volumePct = 75
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const baseVol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.18;
    const recipe = RINGTONE_RECIPES[ringtoneId] || RINGTONE_RECIPES['galactic-symphony'];
    recipe.forEach((step) => {
      scheduleTone(
        ctx,
        step.freq,
        step.offset,
        step.duration,
        baseVol * (step.gainScale ?? 1),
        step.type || 'sine',
        step.slideTo
      );
    });
  } catch {
    // Ignore blocked audio
  }
}

export function playDialTone(volumePct = 70): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.1;
    scheduleTone(ctx, 425, 0, 0.35, vol, 'sine');
  } catch {
    // Ignore
  }
}

export function playUiFeedbackClick(volumePct = 60): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.06;
    scheduleTone(ctx, 760, 0, 0.05, vol, 'sine', 960);
  } catch {
    // Ignore
  }
}

export function setAmbientSpaceSound(enabled: boolean, volumePct = 70): void {
  try {
    if (!enabled) {
      if (ambientNodes) {
        ambientNodes.oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // Ignore
          }
        });
        ambientNodes = null;
      }
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;
    const targetGain = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.035;

    if (ambientNodes) {
      ambientNodes.gain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.2);
      return;
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 1.2);
    masterGain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(110, ctx.currentTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(164.81, ctx.currentTime);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(220, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, ctx.currentTime);

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(filter);
    filter.connect(masterGain);

    osc1.start();
    osc2.start();
    osc3.start();

    ambientNodes = { gain: masterGain, oscs: [osc1, osc2, osc3] };
  } catch {
    // Ignore blocked Web Audio
  }
}
