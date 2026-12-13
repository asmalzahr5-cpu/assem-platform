import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Flame,
  HeartHandshake,
  HelpCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export type SuggestionCategoryId =
  | 'literary'
  | 'social'
  | 'motivational'
  | 'inquisitive';

interface SuggestionCategoryMeta {
  id: SuggestionCategoryId;
  label: string;
  accent: string;
}

const CATEGORIES: SuggestionCategoryMeta[] = [
  { id: 'literary', label: 'أدبية', accent: 'text-amber-300' },
  { id: 'social', label: 'اجتماعية', accent: 'text-cyan-300' },
  { id: 'motivational', label: 'تحفيزية', accent: 'text-emerald-300' },
  { id: 'inquisitive', label: 'تساؤلية', accent: 'text-purple-300' },
];

const POST_SUGGESTIONS: Record<SuggestionCategoryId, string[]> = {
  literary: [
    '«بعض الكلمات لا تُقرأ بالعين، بل تُعاش كأنها نافذة تطل على عالمٍ لم نزره بعد.» — مقطع أعجبني من قراءاتي اليوم 📖✨',
    'أنهيت لتوي فصلاً مذهلاً في الرواية؛ لحظة تحوّل البطل جعلتني أعيد قراءة الصفحة ثلاث مرات من شدة جمال السرد! 🪶🌟',
    'في الخيال الأدبي، لا تموت المدن المفقودة ما دام هناك قارئ يتذكر شوارعها وأبطالها. ما أكثر عالم روائي علق في ذاكرتك؟ 🌌📚',
    'بين سطور الليل الهادئ، تبدأ أجمل الحكايات حين يقرر الكاتب أن يكتب ما عجز عن قوله بصوتٍ مرتفع. ✒️🌙',
    'الرواية الجيدة لا تعطيك إجابات جاهزة، بل تزرع في قلبك دهشة تجعلك تنظر إلى الحياة بعين جديدة. 💫📖',
  ],
  social: [
    'أسعد الله أوقاتكم بكل خير يا أصدقاء منصة عاصم! يسعدني التعرف على أذواقكم في الكتب والروايات والمواضيع التي تفضلونها 🌹🤝',
    'الكلمة الطيبة والتشجيع الصادق قد يصنعان يوم إنسان كامل؛ شاركوني لحظة جميلة أسعدتكم هذا الأسبوع 💬🤍',
    'أهلاً بكل الأعضاء الجدد المنضمين إلينا حديثاً! نتمنى لكم رحلة ممتعة مليئة بالإبداع والصداقات الجميلة ✨🌟',
    'أجمل ما في القراءة الجماعية هو تبادل الآراء حول الشخصيات والنهايات المختلفة مع قراء يشاركونك الشغف نفسه ☕📚',
    'شكراً من القلب لكل من يترك تعليقاً إيجابياً أو يدعم كاتباً صاعداً بكلمة تشجيع صادقة 🙏❤️',
  ],
  motivational: [
    'لا تنتظر اللحظة المثالية لتبدأ مشروعك أو كتابك الأول؛ ابدأ بالخطوة الصغيرة اليوم، فالمثابرة تصنع المستحيل! 🚀🔥',
    'كل كاتب كبير كان يوماً ما متردداً أمام صفحة بيضاء، وكل قمة عظيمة بدأت بقرار شجاع بالمضي قدماً 💡💪',
    'استثمر كل يوم ولو بعشرين دقيقة في القراءة والتعلّم؛ ستندهش بعد عام من حجم التغيير في فكرك وأسلوبك 🌱✨',
    'التحديات ليست جداراً لإيقافك، بل اختبار لمدى إيمانك بحلمك. واصل السير بثقة وازدهار 🏆🌟',
    'اجعل شغفك بوصلتك، ولا تقارن بدايتك بمواسم حصاد الآخرين؛ لكل رحلة توقيتها المزدهر ☀️🎯',
  ],
  inquisitive: [
    'سؤال للنقاش: لو أتيحت لك فرصة العيش داخل رواية لمدة أسبوع واحد، أي عالم خيالي ستختار ولماذا؟ 🤔🔮',
    'ما الرواية أو الكتاب الذي غيّر طريقة تفكيرك تماماً وتنصح الجميع بقراءته ولو لمرة واحدة في الحياة؟ 📖❓',
    'عندما تبدؤون قراءة قصة جديدة، هل تفضلون البدايات الهادئة المتدرجة أم الأحداث المشوّقة من السطر الأول؟ 💬✨',
    'برأيكم: ما العنصر الأهم الذي يجعل الرواية خالدة في الذاكرة — عمق الشخصيات، أم قوة الحبكة، أم جمال الأسلوب؟ 🧐✍️',
    'كيف تحافظون على عادة القراءة اليومية وسط انشغالات العمل والدراسة؟ شاركونا أفضل طرقكم وتجاربكم ⏳📚',
  ],
};

const MESSAGE_SUGGESTIONS: Record<SuggestionCategoryId, string[]> = {
  literary: [
    'قرأت اليوم عبارة جميلة وتذكرتك: «تبقى الأرواح الصافية كالنجوم لا يطفئها مرور الزمن» ✨📖',
    'أرشح لك قراءة أحدث فصول الرواية في المنصة؛ أسلوب السرد فيها آسر ومليء بالتشويق 🌟🪶',
    'أعجبني جداً ذوقك الأدبي وطريقة تعبيرك، لديك حسّ كاتب مبدع بالفطرة! ✒️💫',
    'تخيّل لو نكتب معاً قصة قصيرة تكون بدايتها رسالة في زجاجة تطفو بين الكواكب 🌌📜',
    'هدوء المساء وكتاب شيّق وفنجان قهوة… وصفة مثالية لرحلة خيالية لا تُنسى ☕🌙',
  ],
  social: [
    'السلام عليكم ورحمة الله وبركاته، أتمنى أن تكون بأتم الصحة والعافية، أحببت أن أطمئن عليك اليوم 🌹🤍',
    'أهلاً يا صديقي! اشتقنا لحديثك الجميل، كيف تسير أمورك هذا الأسبوع؟ 😊✨',
    'شكراً جزيلاً لك على وقتك ولطفك الدائم، أقدّر تواصلك الطيب كثيراً 🙏🌟',
    'هل أنت متاح لمكالمة صوتية قصيرة أو دردشة سريعة لنتبادل الأخبار والأفكار؟ 📞💬',
    'أتمنى لك يوماً مليئاً بالخير والسكينة واللحظات السعيدة مع من تحب 🌸☀️',
  ],
  motivational: [
    'أثق تماماً بقدراتك وإصرارك؛ الخطوة القادمة ستكون بداية نجاح رائع تستحقه بكل جدارة! 🚀💪',
    'لا تتوقف مهما بدت الطريق طويلة، فأنت أقرب إلى هدفك مما تتخيل — استمر بثقة! 🔥🌟',
    'أنت مصدر إلهام لمن حولك بهدوئك وعزيمتك، واصل إبداعك ولا تلتفت لأي إحباط ✨🏆',
    'يوم جديد يعني فرصة جديدة لتحقيق ما تطمح إليه، أتمنى لك التوفيق والازدهار في كل خطوة ☀️🎯',
    'تذكّر دائماً أن الإنجازات الكبيرة تبدأ بفكرة بسيطة وإرادة لا تستسلم 🌱💡',
  ],
  inquisitive: [
    'كيف حالك اليوم؟ وما أكثر شيء أسعدك أو شغل تفكيرك مؤخراً؟ 😊💬',
    'ما رأيك في الفكرة التي طرحناها سابقاً؟ أحب كثيراً أن أسمع وجهة نظرك فيها 🤔✨',
    'هل قرأت شيئاً مميزاً هذا الأسبوع تنصحني بالاطلاع عليه؟ 📚❓',
    'أي وقت يناسبك أكثر لنتحدث ونتابع ترتيب تفاصيلنا معاً؟ ⏳🤝',
    'إذا أتيح لنا تطوير ميزة أو فكرة جديدة معاً، ما أول شيء تقترح البدء به؟ 💡🧐',
  ],
};

interface WritingSuggestionsModalProps {
  isOpen: boolean;
  mode: 'post' | 'message';
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  onSelectSuggestion: (text: string, insertMode: 'replace' | 'append') => void;
  onClose: () => void;
}

export const WritingSuggestionsModal: React.FC<WritingSuggestionsModalProps> = ({
  isOpen,
  mode,
  variant = 'cosmic',
  onSelectSuggestion,
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<'all' | SuggestionCategoryId>('all');
  const [search, setSearch] = useState('');
  const [insertMode, setInsertMode] = useState<'replace' | 'append'>('replace');

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const sourceMap = mode === 'post' ? POST_SUGGESTIONS : MESSAGE_SUGGESTIONS;

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const catsToShow =
      activeCat === 'all' ? CATEGORIES.map((c) => c.id) : [activeCat];
    const items: Array<{ category: SuggestionCategoryMeta; text: string }> = [];

    catsToShow.forEach((catId) => {
      const meta = CATEGORIES.find((c) => c.id === catId)!;
      sourceMap[catId].forEach((text) => {
        if (!q || text.toLowerCase().includes(q) || meta.label.includes(q)) {
          items.push({ category: meta, text });
        }
      });
    });

    return items;
  }, [activeCat, search, sourceMap]);

  if (!isOpen) return null;

  const renderCategoryIcon = (id: SuggestionCategoryId, className = 'w-3.5 h-3.5') => {
    if (id === 'literary') return <BookOpen className={className} />;
    if (id === 'social') return <HeartHandshake className={className} />;
    if (id === 'motivational') return <Flame className={className} />;
    return <HelpCircle className={className} />;
  };

  const panelClass = isWA
    ? 'bg-[#111b21] border border-[#2a3942] shadow-2xl'
    : isFB
    ? 'bg-[#242526] border border-[#3e4042] shadow-2xl'
    : 'cosmic-panel cosmic-panel-cyan shadow-[0_24px_80px_rgba(0,0,0,0.88)]';

  const modalContent = (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-2xl max-h-[86vh] rounded-2xl flex flex-col overflow-hidden ${panelClass}`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3.5 border-b shrink-0 ${
            isWA
              ? 'bg-[#202c33] border-[#2a3942]'
              : isFB
              ? 'bg-[#242526] border-[#3e4042]'
              : 'bg-slate-950/80 border-cyan-400/30'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isWA
                  ? 'bg-[#00a884]/20 text-[#00a884]'
                  : isFB
                  ? 'bg-[#1877f2]/25 text-[#1877f2]'
                  : 'bg-gradient-to-br from-amber-500/30 to-cyan-500/25 border border-amber-300/60 text-amber-300'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                {mode === 'post' ? 'اقتراحات منشورات' : 'اقتراحات رسائل'}
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                اختر أي اقتراح لإدراجه مباشرة في حقل الكتابة وتعديله بحرية قبل الإرسال
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الاقتراحات"
            className="w-8 h-8 rounded-xl bg-slate-900/90 hover:bg-rose-500/25 border border-white/15 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Insert Mode + Category Filter */}
        <div className="p-3.5 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[180px] flex items-center gap-2 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2">
              <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  mode === 'post'
                    ? 'ابحث داخل اقتراحات المنشورات...'
                    : 'ابحث داخل اقتراحات الرسائل...'
                }
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none min-w-0"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-950/80 border border-white/15 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setInsertMode('replace')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                  insertMode === 'replace'
                    ? 'bg-cyan-500/25 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                استبدال النص
              </button>
              <button
                type="button"
                onClick={() => setInsertMode('append')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                  insertMode === 'append'
                    ? 'bg-cyan-500/25 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                إضافة للنص
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCat('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                activeCat === 'all'
                  ? 'bg-amber-500/25 border border-amber-300 text-amber-100'
                  : 'bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              الكل ({CATEGORIES.length * 5})
            </button>
            {CATEGORIES.map((cat) => {
              const active = activeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'bg-cyan-500/25 border border-cyan-300 text-white shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                      : 'bg-slate-900/80 border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <span className={cat.accent}>{renderCategoryIcon(cat.id)}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Suggestions List */}
        <div className="flex-1 overflow-y-auto cosmic-scroll p-3.5 space-y-2.5">
          {visibleItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              لا توجد اقتراحات مطابقة لعبارة البحث الحالية.
            </div>
          ) : (
            visibleItems.map((item, idx) => (
              <button
                key={`${item.category.id}-${idx}`}
                type="button"
                onClick={() => {
                  onSelectSuggestion(item.text, insertMode);
                  onClose();
                }}
                className={`w-full text-right rounded-xl p-3.5 border transition-all cursor-pointer group space-y-1.5 ${
                  isWA
                    ? 'bg-[#202c33] hover:bg-[#2a3942] border-[#2a3942] hover:border-[#00a884]'
                    : isFB
                    ? 'bg-[#3a3b3c] hover:bg-[#4e4f50] border-[#4e4f50] hover:border-[#1877f2]'
                    : 'bg-slate-950/75 hover:bg-cyan-500/15 border-white/15 hover:border-amber-300/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold ${item.category.accent}`}
                  >
                    {renderCategoryIcon(item.category.id, 'w-3 h-3')}
                    <span>{item.category.label}</span>
                  </span>
                  <span className="text-[11px] font-bold text-cyan-300 opacity-80 group-hover:opacity-100">
                    إدراج في حقل الكتابة ←
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                  {item.text}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
