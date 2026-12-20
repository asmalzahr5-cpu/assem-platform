export type StoryKind = 'text' | 'image' | 'video';

export type StoryThemeId =
  | 'cosmic-nebula'
  | 'golden-phoenix'
  | 'emerald-night'
  | 'royal-sunset'
  | 'ocean-aurora'
  | 'crimson-silk'
  | 'midnight-velvet'
  | 'amber-desert';

export type StoryFontId = 'cairo' | 'amiri' | 'tajawal';

export interface StoryReply {
  id: string;
  author: string;
  text: string;
  createdAtMs: number;
}

export interface UserStory {
  id: string;
  authorName: string;
  authorPhoto?: string;
  isOwn?: boolean;
  kind: StoryKind;
  text: string;
  mediaUrl?: string;
  themeId: StoryThemeId;
  fontId?: StoryFontId;
  moodLabel?: string;
  moodEmoji?: string;
  createdAtMs: number;
  views: number;
  reactions: Record<string, number>;
  replies: StoryReply[];
  viewed?: boolean;
}

export interface StoryTheme {
  id: StoryThemeId;
  label: string;
  gradientClass: string;
  ringClass: string;
}

export const STORY_THEMES: StoryTheme[] = [
  {
    id: 'cosmic-nebula',
    label: 'سديم كوني',
    gradientClass: 'bg-gradient-to-br from-indigo-950 via-purple-900 to-cyan-900',
    ringClass: 'from-cyan-400 via-purple-500 to-fuchsia-500',
  },
  {
    id: 'golden-phoenix',
    label: 'عنقاء ذهبية',
    gradientClass: 'bg-gradient-to-br from-amber-900 via-orange-700 to-yellow-600',
    ringClass: 'from-amber-300 via-yellow-400 to-orange-500',
  },
  {
    id: 'emerald-night',
    label: 'ليل الزمرد',
    gradientClass: 'bg-gradient-to-br from-slate-950 via-emerald-900 to-teal-700',
    ringClass: 'from-emerald-400 via-teal-300 to-cyan-400',
  },
  {
    id: 'royal-sunset',
    label: 'غروب ملكي',
    gradientClass: 'bg-gradient-to-br from-rose-900 via-fuchsia-800 to-amber-700',
    ringClass: 'from-rose-400 via-fuchsia-400 to-amber-300',
  },
  {
    id: 'ocean-aurora',
    label: 'شفق المحيط',
    gradientClass: 'bg-gradient-to-br from-slate-900 via-sky-900 to-indigo-700',
    ringClass: 'from-sky-300 via-cyan-400 to-indigo-400',
  },
  {
    id: 'crimson-silk',
    label: 'حرير قرمزي',
    gradientClass: 'bg-gradient-to-br from-rose-950 via-red-900 to-purple-900',
    ringClass: 'from-rose-400 via-red-400 to-purple-400',
  },
  {
    id: 'midnight-velvet',
    label: 'مخمل منتصف الليل',
    gradientClass: 'bg-gradient-to-br from-zinc-950 via-slate-900 to-violet-950',
    ringClass: 'from-violet-400 via-indigo-400 to-cyan-300',
  },
  {
    id: 'amber-desert',
    label: 'رمال العنبر',
    gradientClass: 'bg-gradient-to-br from-stone-900 via-amber-900 to-yellow-800',
    ringClass: 'from-yellow-300 via-amber-400 to-stone-400',
  },
];

export const STORY_MOODS: Array<{ emoji: string; label: string }> = [
  { emoji: '📚', label: 'يقرأ الآن' },
  { emoji: '✍️', label: 'يكتب فصلاً' },
  { emoji: '☕', label: 'قهوة مسائية' },
  { emoji: '✨', label: 'مستلهم' },
  { emoji: '🌙', label: 'هدوء الليل' },
  { emoji: '🎧', label: 'يستمع' },
  { emoji: '🚀', label: 'إنجاز جديد' },
  { emoji: '💛', label: 'ممتن' },
];

export const STORY_REACTIONS = ['❤️', '🔥', '✨', '👏', '📚', '😮'];

export interface DailyQuote {
  text: string;
  author: string;
  source: string;
}

export const DAILY_LITERARY_QUOTES: DailyQuote[] = [
  {
    text: 'القراءة حياةٌ مضافة إلى أعمارنا، وبوابةٌ سرية نطل منها على ألف عالمٍ لا تطؤه أقدامنا.',
    author: 'عاصم زاهر',
    source: 'أفق المنصة',
  },
  {
    text: 'أحياناً يكون أعظم ما في الرحلة هو السؤال الذي لا تجد إجابته إلا بعد أن تتجاوز مخاوفك.',
    author: 'مقتطف روائي',
    source: 'أدب الفانتازيا',
  },
  {
    text: 'الكتب هي القناديل التي لا ينطفئ ضوؤها مهما اشتدّت عتمة الطريق.',
    author: 'حكمة أدبية',
    source: 'مكتبة عاصم',
  },
  {
    text: 'كل فكرة عظيمة بدأت بكلمةٍ كُتبت في لحظة هدوء وصدق.',
    author: 'مقتطف ثقافي',
    source: 'مجتمع القراء',
  },
  {
    text: 'لا تقرأ لتكون نسخةً من غيرك، اقرأ لتكتشف صوتك الحقيقي بين السطور.',
    author: 'تأمل مسائي',
    source: 'نادي الكتاب',
  },
  {
    text: 'في قلب كل روايةٍ صادقة، مرآةٌ خفيّة تعكس أمانينا القديمة.',
    author: 'من الأدب العربي',
    source: 'قراءات مختارة',
  },
  {
    text: 'الخيال ليس هروباً من الواقع، بل هو المختبر الذي نصنع فيه واقعنا الأجمل.',
    author: 'حكمة معاصرة',
    source: 'أفق الإبداع',
  },
  {
    text: 'ما بين قهوةٍ دافئة وصفحةٍ مفتوحة، يجد القلبُ سكينته التي يبحث عنها.',
    author: 'خواطر قارئ',
    source: 'حالات المجتمع',
  },
];

const STORIES_STORAGE_KEY = 'assem_stories_v1';
const STORY_TTL_MS = 48 * 60 * 60 * 1000;

function createSeedStories(): UserStory[] {
  const now = Date.now();
  return [
    {
      id: 'seed-story-1',
      authorName: 'عاصم زاهر',
      isOwn: false,
      kind: 'text',
      text: 'أهلاً بكم في مساحة القصص والحالات ✨\nشاركوا لحظاتكم، اقتباساتكم المفضلة، وصور كتبكم اليومية!',
      themeId: 'cosmic-nebula',
      fontId: 'cairo',
      moodEmoji: '✨',
      moodLabel: 'مستلهم',
      createdAtMs: now - 25 * 60 * 1000,
      views: 128,
      reactions: { '❤️': 42, '✨': 29, '🔥': 18 },
      replies: [
        {
          id: 'seed-rep-1',
          author: 'قارئ عاصم',
          text: 'إضافة رائعة جداً والواجهة فخمة!',
          createdAtMs: now - 12 * 60 * 1000,
        },
      ],
      viewed: false,
    },
    {
      id: 'seed-story-2',
      authorName: 'نادي الفانتازيا',
      isOwn: false,
      kind: 'text',
      text: '«في أرض زيكولا لا تُشترى الأحلام بالذهب، بل بما يبقى من ذكائك...»\nما الرواية الخيالية التي لا تُنسى لديك؟',
      themeId: 'golden-phoenix',
      fontId: 'amiri',
      moodEmoji: '📚',
      moodLabel: 'يقرأ الآن',
      createdAtMs: now - 95 * 60 * 1000,
      views: 94,
      reactions: { '📚': 37, '❤️': 24 },
      replies: [],
      viewed: false,
    },
    {
      id: 'seed-story-3',
      authorName: 'ليالي الأدب',
      isOwn: false,
      kind: 'text',
      text: 'أجمل ساعة في اليوم: هدوء المساء + كوب قهوة + فصل جديد من رواية دافئة ☕🌙',
      themeId: 'emerald-night',
      fontId: 'tajawal',
      moodEmoji: '☕',
      moodLabel: 'قهوة مسائية',
      createdAtMs: now - 3 * 60 * 60 * 1000,
      views: 76,
      reactions: { '❤️': 31, '👏': 12 },
      replies: [],
      viewed: false,
    },
    {
      id: 'seed-story-4',
      authorName: 'همسات القمر',
      isOwn: false,
      kind: 'text',
      text: 'أكثر من ١٧ ألف كتاب ورواية صارت بين أيديكم الآن في مكتبات المنصة. ابدأ رحلتك القادمة!',
      themeId: 'royal-sunset',
      fontId: 'cairo',
      moodEmoji: '🚀',
      moodLabel: 'إنجاز جديد',
      createdAtMs: now - 5 * 60 * 60 * 1000,
      views: 112,
      reactions: { '🔥': 45, '👏': 28 },
      replies: [],
      viewed: false,
    },
  ];
}

export function loadStories(): UserStory[] {
  try {
    const raw = localStorage.getItem(STORIES_STORAGE_KEY);
    if (!raw) return createSeedStories();
    const parsed = JSON.parse(raw) as UserStory[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createSeedStories();
    const now = Date.now();
    const active = parsed.filter(
      (s) => s && typeof s.id === 'string' && (!s.isOwn || now - s.createdAtMs < STORY_TTL_MS)
    );
    return active.length > 0 ? active : createSeedStories();
  } catch {
    return createSeedStories();
  }
}

export function saveStories(stories: UserStory[]): void {
  try {
    localStorage.setItem(STORIES_STORAGE_KEY, JSON.stringify(stories.slice(0, 40)));
  } catch {
    // Ignore quota errors (e.g., large data URLs)
  }
}

export function getStoryTheme(themeId: StoryThemeId): StoryTheme {
  return STORY_THEMES.find((t) => t.id === themeId) || STORY_THEMES[0];
}

export function formatStoryTimeAgo(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} د`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${hrs} س`;
  return 'أمس';
}
