import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Headphones,
  Layers,
  Lock,
  MessageCircle,
  Palette,
  PenTool,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { PanelId } from '../types';
import { markOnboardingCompleted, updateMegaSettings } from '../utils/megaFeaturesStore';

interface OnboardingTourModalProps {
  isOpen: boolean;
  userUid: string;
  userName?: string;
  onClose: () => void;
  onJumpToPanel?: (panelId: PanelId) => void;
  onToast?: (msg: string) => void;
}

interface TourStep {
  id: string;
  badge: string;
  title: string;
  summary: string;
  tips: string[];
  accent: string;
  icon: React.FC<{ className?: string }>;
  targetPanel?: PanelId;
  targetLabel?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    badge: 'الخطوة 1 من 8',
    title: 'أهلاً بك في منصة عاصم الكونية',
    summary:
      'منصة عربية شاملة تجمع القراءة، التواصل، التأليف، المجموعات، البث الجماعي، والذكاء في تجربة واحدة أنيقة وسريعة. هذا الدليل السريع يعلّمك أهم الأزرار والميزات ويمكنك تخطّيه في أي لحظة.',
    tips: [
      'اضغط على أي لوحة أو أيقونة عائمة لفتحها بملء الشاشة، وزر العودة يُرجعك للفضاء.',
      'يمكنك تبديل تصميم الواجهة بالكامل بين 14 واجهة مختلفة (مثل عاصم 1 وعاصم 2 وعاصم 3 والسداسية).',
      'يمكنك إعادة فتح هذا الدليل في أي وقت من الإعدادات.',
    ],
    accent: 'from-cyan-400 to-indigo-500',
    icon: Sparkles,
  },
  {
    id: 'layouts',
    badge: 'الخطوة 2 من 8',
    title: 'التنقّل السريع والواجهات الـ14',
    summary:
      'استخدم زر الطبقات في الأعلى لتبديل شكل المنصة فوراً، أو اضغط (Ctrl+K) لفتح البحث السريع والانتقال لأي رواية أو قسم خلال ثانية.',
    tips: [
      'افتح «منظّم الواجهات» داخل الإعدادات لإخفاء أو إعادة ترتيب القوائم وتعديل الألوان والحركة.',
      'كل واجهة لها طابعها الخاص: سداسية محلّقة، مدارية، شبكية، شريطية، وغيرها.',
    ],
    accent: 'from-sky-400 to-cyan-500',
    icon: Layers,
    targetPanel: 'settings',
    targetLabel: 'استكشف الواجهات والإعدادات',
  },
  {
    id: 'library',
    badge: 'الخطوة 3 من 8',
    title: 'الروايات والمكتبة والقراءة بلا إنترنت',
    summary:
      'تصفّح الروايات العربية المنشورة وافتح أي فصل في القارئ التفاعلي، مع التحكم بحجم الخط والسمة المريحة للعين وحفظ الكتب في مكتبتك.',
    tips: [
      'يمكنك تحميل أي رواية أو كتاب لقراءته لاحقاً حتى عند انقطاع الإنترنت.',
      'أضف ملاحظاتك وتظليلاتك وحوّلها إلى بطاقات حفظ ومراجعة من مركز الميزات الضخمة.',
    ],
    accent: 'from-amber-400 to-orange-500',
    icon: BookOpen,
    targetPanel: 'novels',
    targetLabel: 'افتح الروايات الآن',
  },
  {
    id: 'chat',
    badge: 'الخطوة 4 من 8',
    title: 'الدردشة الخاصة وطلبات المراسلة الآمنة',
    summary:
      'جميع الأعضاء المسجلين ظاهرون في الدردشة (متصل الآن بدائرة خضراء أو غير متصل بدائرة حمراء). لحماية خصوصيتك، لا يتم إرسال الرسائل الأولى إلا بعد موافقة الطرف الآخر على طلب المراسلة.',
    tips: [
      'أرسل طلب صداقة أو مراسلة وانتظر القبول، وبعدها تتراسل بحرية في أي وقت.',
      'يدعم إرسال الصور والمقاطع الصوتية والفيديو بسلاسة لجميع المستخدمين عبر التقطيع السحابي.',
    ],
    accent: 'from-emerald-400 to-teal-500',
    icon: MessageCircle,
    targetPanel: 'chat',
    targetLabel: 'افتح الدردشة والأعضاء',
  },
  {
    id: 'community',
    badge: 'الخطوة 5 من 8',
    title: 'المجتمع ومشاركة الفيديو السلس',
    summary:
      'انشر خواطرك وصورك ومقاطع الفيديو (حتى 14 ميجابايت) مع اختيار الخصوصية (الجميع / الأصدقاء / أنا فقط)، وتفاعل بالإعجابات والتعليقات.',
    tips: [
      'تتم مزامنة الفيديو تلقائياً بجودة سلسة لكل المستخدمين مع ذاكرة مؤقتة داخلية لإعادة التشغيل الفوري.',
      'شاهد المقاطع القصيرة العمودية في قسم «الريلز» داخل مركز الميزات الضخمة.',
    ],
    accent: 'from-fuchsia-400 to-purple-500',
    icon: Users,
    targetPanel: 'social',
    targetLabel: 'افتح المجتمع',
  },
  {
    id: 'watch_groups',
    badge: 'الخطوة 6 من 8',
    title: 'غرف القراءة والمشاهدة والمجموعات والقنوات',
    summary:
      'افتح «مركز الميزات الضخمة» لإنشاء غرفة قراءة أو مشاهدة متزامنة مع أصدقائك، أو الانضمام إلى المجموعات والقنوات ذات التصويت والرسائل المثبتة.',
    tips: [
      'في غرف القراءة: تتزامن الفصول والمشاهدات مع الدردشة الجانبية والتفاعلات الفورية.',
      'في المجموعات: أنشئ استطلاع رأي، ثبّت إعلاناً، وتفاعل مع المجتمع لحظياً.',
    ],
    accent: 'from-rose-400 to-pink-500',
    icon: Play,
    targetPanel: 'mega_hub',
    targetLabel: 'افتح مركز الميزات الضخمة',
  },
  {
    id: 'studio_audio',
    badge: 'الخطوة 7 من 8',
    title: 'استوديو التأليف والكتب المسموعة وبطاقات الحفظ',
    summary:
      'اكتب روايتك الكاملة بفصولها وشخصياتها وصدّرها ككتاب جاهز للطباعة أو PDF، أو استمع لأي رواية بصوت عربي هادئ مع أصوات مطر أو ليل ومؤقت نوم.',
    tips: [
      'اختبر حفظك للمعلومات والاقتباسات عبر بطاقات التقليب ثلاثية الأبعاد واربح نقاط خبرة XP.',
      'تابع رتبتك والأوسمة الـ12 وترتيبك في لوحة المتصدرين.',
    ],
    accent: 'from-violet-400 to-indigo-500',
    icon: Headphones,
    targetPanel: 'mega_hub',
    targetLabel: 'جرّب الاستوديو والصوتيات',
  },
  {
    id: 'security_themes',
    badge: 'الخطوة 8 من 8',
    title: 'الثيمات، الإطارات، النسخ المشفّر، والأمان',
    summary:
      'خصّص المنصة بـ10 ثيمات فاخرة و6 إطارات متوهجة لصورتك الشخصية، واحفظ بياناتك بنسخة احتياطية سحابية مشفّرة بكلمة مرور سرية.',
    tips: [
      'فعّل قفل التطبيق (الرمز/النمط/البصمة) من الإعدادات لحماية خصوصيتك.',
      'ثبّت المنصة كتطبيق على هاتفك عبر زر «تثبيت التطبيق» للوصول الفوري والعمل دون إنترنت.',
    ],
    accent: 'from-amber-300 to-cyan-400',
    icon: ShieldCheck,
    targetPanel: 'mega_hub',
    targetLabel: 'ابدأ استكشاف كل الميزات',
  },
];

export const OnboardingTourModal: React.FC<OnboardingTourModalProps> = ({
  isOpen,
  userUid,
  userName,
  onClose,
  onJumpToPanel,
  onToast,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);

  const step = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const Icon = step.icon;

  const finishTour = (skipped: boolean, jumpTarget?: PanelId) => {
    if (dontShowAgain) {
      updateMegaSettings({ onboardingAutoShow: false });
    }
    markOnboardingCompleted(userUid, skipped);
    onClose();
    if (skipped) {
      onToast?.('تم تخطي دليل الاستخدام — يمكنك إعادة تشغيله من الإعدادات في أي وقت.');
    } else {
      onToast?.('رائع! أتممت دليل الاستخدام وحصلت على +25 نقطة خبرة XP');
    }
    if (jumpTarget && onJumpToPanel) {
      onJumpToPanel(jumpTarget);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          dir="rtl"
          className="fixed inset-0 z-[320] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-xl"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="relative w-full max-w-2xl rounded-3xl border border-cyan-400/35 bg-gradient-to-br from-slate-950 via-slate-900/95 to-indigo-950/90 shadow-[0_30px_90px_rgba(0,0,0,0.8),0_0_45px_rgba(34,211,238,0.18)] overflow-hidden"
          >
            {/* Top accent bar */}
            <div className="h-1.5 w-full bg-slate-800/80">
              <div
                className={`h-full bg-gradient-to-l ${step.accent} transition-all duration-300`}
                style={{ width: `${((stepIdx + 1) / TOUR_STEPS.length) * 100}%` }}
              />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[11px] font-bold text-cyan-200">
                  <Compass className="w-3.5 h-3.5" />
                  {step.badge}
                </span>
                {userName && stepIdx === 0 && (
                  <span className="text-xs text-amber-200 font-semibold hidden sm:inline">
                    مرحباً يا {userName}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => finishTour(true)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
              >
                تخطي الدليل
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 sm:px-7 py-4">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`shrink-0 w-14 h-14 rounded-2xl bg-gradient-to-br ${step.accent} flex items-center justify-center shadow-lg text-slate-950`}
                    >
                      <Icon className="w-7 h-7" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="text-xl sm:text-2xl font-display font-black text-white leading-snug">
                        {step.title}
                      </h2>
                      <p className="text-sm text-slate-200/90 leading-relaxed">
                        {step.summary}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4 space-y-2.5">
                    {step.tips.map((tip, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{tip}</span>
                      </div>
                    ))}
                  </div>

                  {step.targetPanel && onJumpToPanel && (
                    <button
                      type="button"
                      onClick={() => finishTour(false, step.targetPanel)}
                      className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold bg-white/10 hover:bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      {step.targetLabel || 'افتح القسم مباشرة'}
                    </button>
                  )}

                  {/* Quick feature preview pills on welcome */}
                  {stepIdx === 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {[
                        { icon: PenTool, label: 'استوديو التأليف' },
                        { icon: Award, label: 'أوسمة ورتب XP' },
                        { icon: Palette, label: '10 ثيمات وإطارات' },
                        { icon: Lock, label: 'نسخ سحابي مشفّر' },
                      ].map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <div
                            key={item.label}
                            className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-2.5 py-2 text-[11px] font-bold text-slate-200"
                          >
                            <ItemIcon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Step Dots */}
            <div className="flex items-center justify-center gap-1.5 py-2">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={s.title}
                  onClick={() => setStepIdx(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === stepIdx
                      ? 'w-7 bg-cyan-400'
                      : idx < stepIdx
                      ? 'w-2 bg-emerald-400/80'
                      : 'w-2 bg-white/20 hover:bg-white/40'
                  }`}
                />
              ))}
            </div>

            {/* Footer Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-7 py-4 border-t border-white/10 bg-slate-950/60">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => setDontShowAgain(e.target.checked)}
                  className="accent-cyan-400 w-3.5 h-3.5 rounded"
                />
                لا تُظهر الدليل تلقائياً مرة أخرى
              </label>

              <div className="flex items-center justify-end gap-2">
                {stepIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                    السابق
                  </button>
                )}

                {!isLast ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold bg-gradient-to-l from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 text-slate-950 shadow-lg cursor-pointer"
                  >
                    التالي
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => finishTour(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold bg-gradient-to-l from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 shadow-lg cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    ابدأ رحلتي الآن (+25 XP)
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
