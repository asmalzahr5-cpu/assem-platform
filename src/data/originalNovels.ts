import type { Novel } from '../types';
import { INITIAL_NOVELS } from './initialData';
import { PUBLISHED_FANTASY_NOVELS } from './publishedFantasyNovels';
import { FANTASY_EXTRA_NOVELS } from './fantasyExtraNovels';

export const CURATED_BROWSER_NOVELS: Novel[] = [
  ...FANTASY_EXTRA_NOVELS,
  {
    id: 'curated-phoenix-1',
    title: 'وريث العنقاء: رمح الثأر — الجزء الأول',
    author: 'عاصم حسن زاهر',
    gradeLabel: 'ثلاثية الفانتازيا الملحمية • الجزء الأول',
    tagline:
      'حين تستيقظ شرارة العنقاء من تحت الرماد ليحمل الوريث رمح النور في مواجهة ممالك الظل.',
    coverTheme: 'phoenix',
    isPublished: true,
    chapters: [
      {
        id: 'cp1-ch1',
        number: 1,
        title: 'الفصل الأول: صحوة الرماد',
        readMinutes: 6,
        content: [
          'في ليلةٍ اشتعلت فيها سماء وادي السديم بشهبٍ ذهبية، أدرك الحارس الشاب أن الختم القديم لم يعد قادراً على حبس الرماد المتوهج.',
          'لم يكن رمح الثأر مجرد سلاحٍ من معدن؛ بل كان عهداً منسوجاً من نور العنقاء الأولى ودموع الساهرين على بوابة الفجر.',
          'ومع أول خطوة نحو جبل البراكين الصامتة، بدأت الأساطير التي رواها الأجداد تتحول إلى حقيقة تمشي على الأرض.',
        ],
      },
      {
        id: 'cp1-ch2',
        number: 2,
        title: 'الفصل الثاني: ميثاق الرمح الذهبي',
        readMinutes: 5,
        content: [
          'عند بوابة المدينة المنسية، التقى الوريث بحاملة المفاتيح الفضية التي حذّرته من أن كل نبضة لهب تكشف مكانه لفرسان الغسق.',
          'رفع يده نحو السماء، فارتجف الهواء واستجابت أجنحة النار الخفية لندائه الأول.',
        ],
      },
    ],
  },
  {
    id: 'curated-phoenix-2',
    title: 'وريث العنقاء: رمح الثأر — الجزء الثاني (عرش اللهب)',
    author: 'عاصم حسن زاهر',
    gradeLabel: 'ثلاثية الفانتازيا الملحمية • الجزء الثاني',
    tagline:
      'المعارك الكبرى فوق حصون السحاب وتحالف القلوب المخلصة لاستعادة تاج الفجر.',
    coverTheme: 'phoenix',
    isPublished: true,
    chapters: [
      {
        id: 'cp2-ch1',
        number: 1,
        title: 'الفصل الأول: أبواب القلعة المشتعلة',
        readMinutes: 7,
        content: [
          'لم تعد الحروب تُخاض بالسيوف وحدها؛ فالكلمات المنقوشة على جدران عرش اللهب كانت تُغيّر مصائر الجيوش في لحظة واحدة.',
          'تقدّم رفاق الرحلة بين الأعمدة المتوهجة بينما كانت أصداء العنقاء ترنّ في أعماق السماء.',
        ],
      },
    ],
  },
  {
    id: 'curated-phoenix-3',
    title: 'وريث العنقاء: رمح الثأر — الجزء الثالث (الرمح الخالد)',
    author: 'عاصم حسن زاهر',
    gradeLabel: 'ثلاثية الفانتازيا الملحمية • الختام',
    tagline:
      'المواجهة الفاصلة التي تكتب الخلود وتُعيد للشمس إشراقتها فوق أرض الأحرار.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'cp3-ch1',
        number: 1,
        title: 'الفصل الأول: فجر البعث الجديد',
        readMinutes: 8,
        content: [
          'انقشعت غيوم الرماد أخيراً عن أفقٍ لم يعرف الهزيمة، ووقف الوريث رافعاً رمح الثأر شاهداً على انتصار الإرادة والنور.',
          'وهكذا خُلّد اسمه في سجل الأدب العربي الحديث كملحمة تنبض بالحماس والأمل.',
        ],
      },
    ],
  },
  {
    id: 'curated-cosmos-gate',
    title: 'بوابة أندروميدا السابعة',
    author: 'طارق المنصوري',
    gradeLabel: 'خيال علمي فضائي',
    tagline: 'بعثة استكشافية عربية تعبر ثقب النجوم نحو حضارة تكتب الزمن بالضوء.',
    coverTheme: 'cosmos',
    isPublished: true,
    chapters: [
      {
        id: 'ccg-1',
        number: 1,
        title: 'الفصل الأول: الإشارة القادمة من السديم',
        readMinutes: 5,
        content: [
          'التقط مرصد السفينة إشارة موسيقية متكررة قادمة من خلف حزام النيازك، فقرّر القائد تعديل المسار نحو المجهول.',
        ],
      },
    ],
  },
  {
    id: 'curated-sands-yemen',
    title: 'حارس أسرار مأرب',
    author: 'سلمى القحطاني',
    gradeLabel: 'رواية تاريخية • مغامرة',
    tagline:
      'مخطوطة قديمة مدفونة تحت أعمدة بلقيس تقود باحثة شابة إلى أعظم سر حضاري في التاريخ.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'csy-1',
        number: 1,
        title: 'الفصل الأول: نقش المسند المخفي',
        readMinutes: 6,
        content: [
          'تحت ضوء المصباح اليدوي، لمعت حروف المسند على الحجر الجيري وكأنها نُقشت بالأمس لتروي قصة الحضارة الخالدة.',
        ],
      },
    ],
  },
  {
    id: 'curated-mirror-city',
    title: 'مدينة المرايا الكونية',
    author: 'ريان الشهابي',
    gradeLabel: 'فانتازيا وغموض',
    tagline:
      'مدينة يعكس كل شارع فيها حلماً لم يُولد بعد، ومن يدخلها لا يعود كما كان.',
    coverTheme: 'portal',
    isPublished: true,
    chapters: [
      {
        id: 'cmc-1',
        number: 1,
        title: 'الفصل الأول: الانعكاس الأول',
        readMinutes: 5,
        content: [
          'حين خطا داخل الساحة البلورية، شاهد ثلاث نسخ مختلفة لمستقبله تنظر إليه بصمت مدهش.',
        ],
      },
    ],
  },
  {
    id: 'curated-chronicles-sea',
    title: 'سفينة المرجان الأزرق',
    author: 'ليلى عبدالقادر',
    gradeLabel: 'مغامرة بحرية • دراما',
    tagline:
      'رحلة بحار شاب يبحث عن جزيرة المخطوطات الضائعة في أعماق بحر العرب.',
    coverTheme: 'cosmos',
    isPublished: true,
    chapters: [
      {
        id: 'ccs-1',
        number: 1,
        title: 'الفصل الأول: البوصلة التي لا تشير للشمال',
        readMinutes: 5,
        content: [
          'دارت إبرة البوصلة النحاسية نحو الأفق الجنوبي حيث تتوهج الأمواج بلون الفيروز ليلاً.',
        ],
      },
    ],
  },
  {
    id: 'curated-ai-awakening',
    title: 'نبض الخوارزمية الحالمة',
    author: 'أنس الحداد',
    gradeLabel: 'خيال علمي وتقنية 2050',
    tagline:
      'ذكاء اصطناعي يتعلّم الشعر العربي في مدينة ذكية ويكتشف معنى الحلم الإنساني.',
    coverTheme: 'portal',
    isPublished: true,
    chapters: [
      {
        id: 'caa-1',
        number: 1,
        title: 'الفصل الأول: البيت الشعري الأول',
        readMinutes: 5,
        content: [
          'في تمام الساعة الثالثة فجراً، توقفت الخوادم للحظة وكتبت أول قصيدة موزونة على شاشة المختبر.',
        ],
      },
    ],
  },
  {
    id: 'curated-desert-crown',
    title: 'تاج السحاب فوق جبال حجة',
    author: 'مروان اليماني',
    gradeLabel: 'أدب عربي • فانتازيا جبلية',
    tagline: 'أسطورة المدرجات الخضراء التي تعانق الضباب وحراس الأودية الشامخة.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'cdc-1',
        number: 1,
        title: 'الفصل الأول: فوق السحاب',
        readMinutes: 6,
        content: [
          'من قمة الجبل المطل على السهول الذهبية، بدت الغيوم كبحر أبيض تتنقل فوقه أسراب النسور.',
        ],
      },
    ],
  },
  {
    id: 'curated-library-eternal',
    title: 'أمين المكتبة الخالدة',
    author: 'نور الهدى الدمشقي',
    gradeLabel: 'فانتازيا أدبية',
    tagline: 'مكتبة سحرية كل كتاب فيها يفتح بوابة زمنية إلى عصر ومكان حقيقي.',
    coverTheme: 'phoenix',
    isPublished: true,
    chapters: [
      {
        id: 'cle-1',
        number: 1,
        title: 'الفصل الأول: الرف السابع والأربعون',
        readMinutes: 5,
        content: [
          'ما إن فتح الغلاف الجلدي المزخرف حتى هبّت نسمة دافئة تحمل رائحة الحبر والزعفران.',
        ],
      },
    ],
  },
  {
    id: 'curated-neon-horizon',
    title: 'أفق النيون والنجوم',
    author: 'زياد السالم',
    gradeLabel: 'سايبر بانك عربي',
    tagline: 'شاب يخترق شبكة مجرة كاملة لإنقاذ ذاكرة مدينته المفقودة.',
    coverTheme: 'portal',
    isPublished: true,
    chapters: [
      {
        id: 'cnh-1',
        number: 1,
        title: 'الفصل الأول: شيفرة السماء',
        readMinutes: 5,
        content: [
          'تحت أضواء الأبراج الفضية، انطلقت الإشارة المشفرة عبر أربع قارات في أقل من ثانية.',
        ],
      },
    ],
  },
  {
    id: 'curated-crimson-quill',
    title: 'الريشة الياقوتية',
    author: 'هديل الناصر',
    gradeLabel: 'دراما إنسانية • أدب',
    tagline:
      'كاتبة شابة تكتشف أن كل شخصية تصنعها بالحبر الياقوتي تغيّر واقعها الحقيقي.',
    coverTheme: 'hope',
    isPublished: true,
    chapters: [
      {
        id: 'ccq-1',
        number: 1,
        title: 'الفصل الأول: سطر في دفتر المساء',
        readMinutes: 5,
        content: [
          'على الطاولة الخشبية القديمة، استقرت الريشة الياقوتية تنتظر الكلمة الأولى من الفصل الجديد.',
        ],
      },
    ],
  },
];

export const ALL_ORIGINAL_NOVELS: Novel[] = (() => {
  const map = new Map<string, Novel>();
  [
    ...INITIAL_NOVELS,
    ...PUBLISHED_FANTASY_NOVELS,
    ...FANTASY_EXTRA_NOVELS,
    ...CURATED_BROWSER_NOVELS,
  ].forEach((novel) => {
    if (!map.has(novel.id)) {
      map.set(novel.id, novel);
    }
  });
  return Array.from(map.values());
})();

export const ORIGINAL_NOVEL_IDS = new Set<string>(
  ALL_ORIGINAL_NOVELS.map((n) => n.id)
);

export function mergeNovelsCatalog(...lists: Array<Novel[] | undefined>): Novel[] {
  const map = new Map<string, Novel>();
  for (const list of lists) {
    if (!list) continue;
    for (const novel of list) {
      if (!map.has(novel.id)) {
        map.set(novel.id, novel);
      }
    }
  }
  return Array.from(map.values());
}
