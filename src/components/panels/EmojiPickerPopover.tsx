import React, { useMemo, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';

interface EmojiEntry {
  char: string;
  keywords: string;
}

interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: EmojiEntry[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'faces',
    label: 'الوجوه والمشاعر',
    icon: '😊',
    emojis: [
      { char: '😀', keywords: 'ابتسامة سعيد فرح smile happy' },
      { char: '😃', keywords: 'ضحك فرح مبتسم smile' },
      { char: '😄', keywords: 'ضحكة سعادة فرح laugh' },
      { char: '😁', keywords: 'ابتسامة عريضة فرح grin' },
      { char: '😆', keywords: 'ضحك هستيري lol' },
      { char: '😅', keywords: 'ضحك محرج عرق' },
      { char: '😂', keywords: 'دموع الفرح ضحك مضحك haha' },
      { char: '🤣', keywords: 'ضحك شديد جدا lol' },
      { char: '😊', keywords: 'خجل سعادة ابتسامة لطيفة blush' },
      { char: '😇', keywords: 'بريء ملاك طيب angel' },
      { char: '🙂', keywords: 'ابتسامة خفيفة' },
      { char: '😉', keywords: 'غمزة مزاح wink' },
      { char: '😌', keywords: 'راحة هدوء سكينة calm' },
      { char: '😍', keywords: 'حب اعجاب عيون قلوب love' },
      { char: '🥰', keywords: 'مودة حب قلوب دافئ' },
      { char: '😘', keywords: 'قبلة مودة حب kiss' },
      { char: '😋', keywords: 'لذيذ شهي متذوق' },
      { char: '😜', keywords: 'مزاح مرح لسان' },
      { char: '🤪', keywords: 'جنون مرح' },
      { char: '🤩', keywords: 'انبهار نجوم روعة star' },
      { char: '🥳', keywords: 'احتفال عيد ميلاد مبروك party' },
      { char: '😎', keywords: 'رائع نظارة ثقة cool' },
      { char: '🤓', keywords: 'قراءة ذكاء نظارة دراسة كتاب' },
      { char: '🧐', keywords: 'تفكير تدقيق بحث' },
      { char: '🤔', keywords: 'تفكير تساؤل همم think' },
      { char: '🤗', keywords: 'عناق ترحيب مودة hug' },
      { char: '🤫', keywords: 'هدوء سر صمت' },
      { char: '🤭', keywords: 'خجل ضحك خفيف' },
      { char: '😏', keywords: 'ثقة ابتسامة جانبية' },
      { char: '😮', keywords: 'دهشة مفاجأة wow' },
      { char: '😲', keywords: 'اندهش صدمة' },
      { char: '🥺', keywords: 'رجاء لطيف عيون' },
      { char: '😢', keywords: 'حزن دمعة بكاء sad' },
      { char: '😭', keywords: 'بكاء شديد حزن' },
      { char: '😤', keywords: 'تحدي حماس' },
      { char: '😴', keywords: 'نوم نعاس تصبح على خير sleep' },
    ],
  },
  {
    id: 'hearts',
    label: 'القلوب والمودة',
    icon: '❤️',
    emojis: [
      { char: '❤️', keywords: 'قلب احمر حب مودة heart love' },
      { char: '🧡', keywords: 'قلب برتقالي دفء' },
      { char: '💛', keywords: 'قلب اصفر ذهب صداقة' },
      { char: '💚', keywords: 'قلب اخضر سلام امل' },
      { char: '💙', keywords: 'قلب ازرق ثقة وفاء' },
      { char: '💜', keywords: 'قلب بنفسجي فانتازيا سحر' },
      { char: '🩵', keywords: 'قلب سماوي نيون' },
      { char: '🤍', keywords: 'قلب ابيض نقاء سلام' },
      { char: '🖤', keywords: 'قلب اسود فخامة' },
      { char: '💖', keywords: 'قلب متلألئ لامع' },
      { char: '💗', keywords: 'قلب نابض حب' },
      { char: '💓', keywords: 'نبض قلب' },
      { char: '💞', keywords: 'قلوب متبادلة' },
      { char: '💕', keywords: 'قلبين حب' },
      { char: '💘', keywords: 'سهم حب' },
      { char: '💝', keywords: 'هدية قلب' },
      { char: '❤️‍🔥', keywords: 'حماس شغف نار قلب' },
      { char: '🫂', keywords: 'عناق دعم اخوة' },
      { char: '🕊️', keywords: 'حمامة سلام' },
      { char: '✨', keywords: 'لمعان سحر ابداع نجوم sparkle' },
      { char: '💫', keywords: 'نجمة ساطعة مدار' },
      { char: '🌟', keywords: 'نجمة مضيئة تميز star' },
      { char: '👑', keywords: 'تاج ملكي فوز قمة crown' },
      { char: '💎', keywords: 'جوهرة الماس نادر gem' },
    ],
  },
  {
    id: 'hands',
    label: 'الأيدي والإيماءات',
    icon: '👍',
    emojis: [
      { char: '👍', keywords: 'اعجاب موافق ممتاز تمام ok like' },
      { char: '👎', keywords: 'رفض غير موافق' },
      { char: '👏', keywords: 'تصفيق تشجيع برافو clap' },
      { char: '🙌', keywords: 'احتفال شكر حماس' },
      { char: '🤝', keywords: 'مصافحة اتفاق سلام تعاون' },
      { char: '🙏', keywords: 'شكر دعاء تقدير رجاء thanks' },
      { char: '✌️', keywords: 'نصر سلام تحية' },
      { char: '👌', keywords: 'مضبوط تمام ممتاز' },
      { char: '🤌', keywords: 'اتقان روعة' },
      { char: '👋', keywords: 'تحية سلام اهلا وداع wave' },
      { char: '🫶', keywords: 'قلب باليدين محبة' },
      { char: '💪', keywords: 'قوة حماس تشجيع بطل' },
      { char: '☝️', keywords: 'واحد تنبيه فكرة' },
      { char: '👉', keywords: 'يمين اشارة' },
      { char: '👈', keywords: 'يسار اشارة' },
      { char: '✍️', keywords: 'كتابة تأليف قلم كاتب write' },
      { char: '🫡', keywords: 'تحية احترام حاضر' },
      { char: '🤞', keywords: 'تمني امل' },
    ],
  },
  {
    id: 'fantasy',
    label: 'الخيال والكتب',
    icon: '📖',
    emojis: [
      { char: '📖', keywords: 'كتاب مفتوح قراءة رواية فصل book' },
      { char: '📚', keywords: 'كتب مكتبة روايات دراسة library' },
      { char: '📜', keywords: 'مخطوطة رسالة قديمة قصة' },
      { char: '✒️', keywords: 'قلم حبر كتابة ادب' },
      { char: '📝', keywords: 'ملاحظة كتابة تدوين' },
      { char: '🔮', keywords: 'كرة سحرية فانتازيا خيال' },
      { char: '🪄', keywords: 'عصا سحرية خيال إبداع' },
      { char: '🌌', keywords: 'مجرة فضاء سديم كوني galaxy' },
      { char: '🪐', keywords: 'كوكب زحل مدار فضاء planet' },
      { char: '🚀', keywords: 'صاروخ انطلاق مستقبل 2050' },
      { char: '🌙', keywords: 'قمر هلال ليل سهر moon' },
      { char: '☀️', keywords: 'شمس صباح نور' },
      { char: '⭐', keywords: 'نجمة تفوق تقييم' },
      { char: '🔥', keywords: 'نار حماس اسطوري fire' },
      { char: '⚡', keywords: 'برق طاقة سرعة' },
      { char: '🏰', keywords: 'قلعة قصر فانتازيا' },
      { char: '⚔️', keywords: 'سيوف مغامرة ملحمة' },
      { char: '🛡️', keywords: 'درع حماية' },
      { char: '🗝️', keywords: 'مفتاح سر لغز' },
      { char: '🧭', keywords: 'بوصلة رحلة استكشاف' },
      { char: '🦅', keywords: 'نسر عنقاء طائر' },
      { char: '🐉', keywords: 'تنين اسطورة خيال' },
    ],
  },
  {
    id: 'nature',
    label: 'الطبيعة والاحتفال',
    icon: '🌹',
    emojis: [
      { char: '🌹', keywords: 'وردة زهرة حمراء شكر rose' },
      { char: '🌸', keywords: 'زهرة كرز ربيع لطافة' },
      { char: '🌺', keywords: 'زهرة استوائية' },
      { char: '🌻', keywords: 'دوار الشمس امل' },
      { char: '🌷', keywords: 'توليب وردة' },
      { char: '💐', keywords: 'باقة ورد تهنئة' },
      { char: '🌿', keywords: 'اوراق خضراء طبيعة' },
      { char: '🌊', keywords: 'موج بحر هدوء' },
      { char: '🌈', keywords: 'قوس قزح الوان' },
      { char: '🎉', keywords: 'احتفال مبروك تهنئة party' },
      { char: '🎊', keywords: 'مفرقعات فرح' },
      { char: '🎈', keywords: 'بالون عيد' },
      { char: '🎁', keywords: 'هدية مفاجأة gift' },
      { char: '🏆', keywords: 'كأس فوز بطولة جائزة' },
      { char: '🥇', keywords: 'ميدالية ذهبية اول' },
      { char: '☕', keywords: 'قهوة شاي صباح استراحة coffee' },
      { char: '🍵', keywords: 'شاي اخضر استرخاء' },
      { char: '🍰', keywords: 'كعكة حلوى احتفال' },
    ],
  },
  {
    id: 'media',
    label: 'الرموز والأشياء',
    icon: '🎧',
    emojis: [
      { char: '📷', keywords: 'كاميرا صورة لقطة photo' },
      { char: '🖼️', keywords: 'صورة لوحة فن' },
      { char: '🎥', keywords: 'فيديو تصوير سينما' },
      { char: '🎤', keywords: 'ميكروفون صوت تسجيل mic' },
      { char: '🎧', keywords: 'سماعات استماع صوت موسيقى' },
      { char: '🎵', keywords: 'موسيقى نغمة لحن' },
      { char: '📞', keywords: 'اتصال هاتف مكالمة call' },
      { char: '💬', keywords: 'رسالة محادثة دردشة' },
      { char: '🔔', keywords: 'جرس تنبيه اشعار' },
      { char: '📌', keywords: 'دبوس تثبيت مهم' },
      { char: '✅', keywords: 'صح تم موافق جاهز done' },
      { char: '❌', keywords: 'خطأ الغاء لا' },
      { char: '❓', keywords: 'سؤال استفهام' },
      { char: '❗', keywords: 'تعجب مهم تنبيه' },
      { char: '💯', keywords: 'مئة بالمئة ممتاز كامل' },
      { char: '⏳', keywords: 'انتظار وقت ساعة رملية' },
      { char: '🕊️', keywords: 'سلام هدوء' },
      { char: '🌍', keywords: 'ارض عالم كوكب' },
    ],
  },
];

const RECENT_KEY = 'assem_recent_emojis_v1';

function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return ['❤️', '✨', '🌹', '👍', '😊', '📖', '🎉', '🙏'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length
      ? parsed.slice(0, 12)
      : ['❤️', '✨', '🌹', '👍', '😊', '📖', '🎉', '🙏'];
  } catch {
    return ['❤️', '✨', '🌹', '👍', '😊', '📖', '🎉', '🙏'];
  }
}

function saveRecentEmoji(emoji: string): string[] {
  const prev = loadRecentEmojis().filter((e) => e !== emoji);
  const next = [emoji, ...prev].slice(0, 12);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

interface EmojiPickerPopoverProps {
  isOpen: boolean;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  onSelectEmoji: (emoji: string) => void;
  onClose: () => void;
}

export const EmojiPickerPopover: React.FC<EmojiPickerPopoverProps> = ({
  isOpen,
  variant = 'cosmic',
  onSelectEmoji,
  onClose,
}) => {
  const [activeCatId, setActiveCatId] = useState<string>('faces');
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState<string[]>(() => loadRecentEmojis());

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return (
        EMOJI_CATEGORIES.find((c) => c.id === activeCatId)?.emojis ??
        EMOJI_CATEGORIES[0].emojis
      );
    }
    const all: EmojiEntry[] = [];
    const seen = new Set<string>();
    EMOJI_CATEGORIES.forEach((cat) => {
      cat.emojis.forEach((em) => {
        if (
          !seen.has(em.char) &&
          (em.keywords.toLowerCase().includes(q) || em.char.includes(q))
        ) {
          seen.add(em.char);
          all.push(em);
        }
      });
    });
    return all;
  }, [search, activeCatId]);

  if (!isOpen) return null;

  const containerCls = isWA
    ? 'bg-[#202c33] border border-[#2a3942] shadow-2xl'
    : isFB
    ? 'bg-[#242526] border border-[#3e4042] shadow-2xl'
    : 'cosmic-panel cosmic-panel-cyan shadow-[0_18px_50px_rgba(0,0,0,0.85)]';

  const handlePick = (char: string) => {
    setRecent(saveRecentEmoji(char));
    onSelectEmoji(char);
  };

  return (
    <div
      dir="rtl"
      className={`absolute bottom-full right-0 mb-2 z-50 w-[300px] sm:w-[336px] max-w-[calc(100vw-2rem)] rounded-2xl p-3 space-y-2.5 ${containerCls}`}
    >
      {/* Top Search & Close */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-slate-950/80 border border-white/15 px-2.5 py-1.5">
          <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن إيموجي (قلب، ضحك، كتاب...)"
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none min-w-0"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق لوحة الإيموجي"
          className="w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Category Tabs */}
      {!search.trim() && (
        <div className="flex items-center justify-between gap-1 bg-slate-950/60 border border-white/10 rounded-xl p-1 overflow-x-auto">
          {EMOJI_CATEGORIES.map((cat) => {
            const active = activeCatId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCatId(cat.id)}
                title={cat.label}
                className={`flex-1 min-w-[38px] py-1 rounded-lg text-base flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? isWA
                      ? 'bg-[#00a884]/30 ring-1 ring-[#00a884]'
                      : isFB
                      ? 'bg-[#1877f2]/35 ring-1 ring-[#1877f2]'
                      : 'bg-cyan-500/25 ring-1 ring-amber-300/70'
                    : 'hover:bg-white/10 opacity-75 hover:opacity-100'
                }`}
              >
                {cat.icon}
              </button>
            );
          })}
        </div>
      )}

      {/* Recent Emojis */}
      {!search.trim() && recent.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 px-1">
            <Clock className="w-3 h-3" />
            <span>المستخدمة حديثاً</span>
          </div>
          <div className="grid grid-cols-8 gap-1">
            {recent.slice(0, 8).map((char, idx) => (
              <button
                key={`recent-${idx}-${char}`}
                type="button"
                onClick={() => handlePick(char)}
                className="h-8 rounded-lg hover:bg-white/15 text-lg flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
              >
                {char}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Header */}
      <div className="text-[11px] font-bold text-cyan-200 px-1">
        {search.trim()
          ? `نتائج البحث (${filteredList.length})`
          : EMOJI_CATEGORIES.find((c) => c.id === activeCatId)?.label}
      </div>

      {/* Emoji Grid */}
      <div className="max-h-44 overflow-y-auto cosmic-scroll grid grid-cols-7 gap-1 pr-0.5">
        {filteredList.length === 0 ? (
          <p className="col-span-7 py-6 text-center text-xs text-slate-400">
            لا توجد رموز مطابقة لبحثك
          </p>
        ) : (
          filteredList.map((em) => (
            <button
              key={`${activeCatId}-${em.char}`}
              type="button"
              onClick={() => handlePick(em.char)}
              title={em.keywords.split(' ').slice(0, 2).join(' ')}
              className="h-9 rounded-lg hover:bg-white/15 text-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-115"
            >
              {em.char}
            </button>
          ))
        )}
      </div>
    </div>
  );
};
