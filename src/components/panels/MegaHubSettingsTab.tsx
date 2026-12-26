import React from 'react';
import { RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  DEFAULT_MEGA_SETTINGS,
  updateMegaSettings,
  type AmbientMixId,
  type MegaSettings,
  type MegaState,
} from '../../utils/megaFeaturesStore';
import type { CoverTheme } from '../../types';

interface MegaHubSettingsTabProps {
  megaState: MegaState;
  onReplayOnboarding: () => void;
  onToast: (msg: string) => void;
}

const ToggleRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2.5 cursor-pointer">
    <div className="min-w-0">
      <p className="text-xs font-bold text-white">{label}</p>
      {desc && <p className="text-[10px] text-slate-400">{desc}</p>}
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="accent-cyan-400 w-4 h-4 shrink-0"
    />
  </label>
);

const SelectRow: React.FC<{
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (val: string) => void;
}> = ({ label, value, options, onChange }) => (
  <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs">
    <span className="font-bold text-white">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg bg-slate-900 border border-white/15 px-2.5 py-1 text-xs text-cyan-100 outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </label>
);

const RangeRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, suffix = '', onChange }) => (
  <label className="block rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 space-y-1 text-xs">
    <div className="flex items-center justify-between">
      <span className="font-bold text-white">{label}</span>
      <span className="text-cyan-300 font-bold">
        {value}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-cyan-400"
    />
  </label>
);

export const MegaHubSettingsTab: React.FC<MegaHubSettingsTabProps> = ({
  megaState,
  onReplayOnboarding,
  onToast,
}) => {
  const s = megaState.settings;
  const set = <K extends keyof MegaSettings>(k: K, v: MegaSettings[K]) => {
    updateMegaSettings({ [k]: v } as Partial<MegaSettings>);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-display font-black text-white flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-cyan-300" />
            الإعدادات الشاملة للميزات الـ10 (45+ خياراً)
          </h3>
          <p className="text-xs text-slate-300">
            تحكّم بكل تفصيلة صغيرة في الغرف، التأليف، المجموعات، الريلز، الصوتيات، الرتب، الإشعارات، والثيمات.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold bg-gradient-to-l from-amber-400 to-cyan-400 text-slate-950 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            إعادة تشغيل دليل الاستخدام
          </button>
          <button
            type="button"
            onClick={() => {
              updateMegaSettings({ ...DEFAULT_MEGA_SETTINGS });
              onToast('تمت إعادة ضبط إعدادات الميزات الضخمة للوضع الافتراضي.');
            }}
            className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold bg-white/10 text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            إعادة ضبط
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Watch & Read */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2">
          <h4 className="text-sm font-bold text-cyan-200">1. غرف القراءة والمشاهدة الجماعية</h4>
          <ToggleRow label="مزامنة الفصول والتشغيل تلقائياً" checked={s.watchAutoSync} onChange={(v) => set('watchAutoSync', v)} />
          <ToggleRow label="إظهار الدردشة الجانبية" checked={s.watchShowSideChat} onChange={(v) => set('watchShowSideChat', v)} />
          <ToggleRow label="إظهار التفاعلات والرموز المباشرة" checked={s.watchShowReactions} onChange={(v) => set('watchShowReactions', v)} />
          <ToggleRow label="تفعيل الصوت عند الدخول للغرفة" checked={s.watchAutoJoinAudio} onChange={(v) => set('watchAutoJoinAudio', v)} />
          <RangeRow label="هامش التزامن بالثواني" value={s.watchSyncToleranceSec} min={1} max={10} step={1} suffix=" ث" onChange={(v) => set('watchSyncToleranceSec', v)} />
          <RangeRow label="أقصى عدد مشاركين افتراضياً" value={s.watchMaxParticipants} min={5} max={100} step={5} onChange={(v) => set('watchMaxParticipants', v)} />
          <SelectRow
            label="خصوصية الغرفة الافتراضية"
            value={s.watchDefaultPrivacy}
            options={[{ value: 'public', label: 'عامة للجميع' }, { value: 'invite_only', label: 'بدعوة فقط' }]}
            onChange={(v) => set('watchDefaultPrivacy', v as MegaSettings['watchDefaultPrivacy'])}
          />
        </section>

        {/* 2. Author Studio */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2">
          <h4 className="text-sm font-bold text-amber-200">2. استوديو تأليف ونشر الكتب</h4>
          <RangeRow label="الحفظ التلقائي كل" value={s.authorAutoSaveSec} min={5} max={60} step={5} suffix=" ث" onChange={(v) => set('authorAutoSaveSec', v)} />
          <ToggleRow label="عرض عداد الكلمات المباشر" checked={s.authorShowWordCount} onChange={(v) => set('authorShowWordCount', v)} />
          <ToggleRow label="تمييز الأخطاء الإملائية" checked={s.authorSpellHighlight} onChange={(v) => set('authorSpellHighlight', v)} />
          <ToggleRow label="السماح بالتعليقات افتراضياً" checked={s.authorAllowCommentsByDefault} onChange={(v) => set('authorAllowCommentsByDefault', v)} />
          <SelectRow
            label="الغلاف الافتراضي"
            value={s.authorDefaultCover}
            options={[
              { value: 'cosmos', label: 'الكون' },
              { value: 'phoenix', label: 'العنقاء' },
              { value: 'hope', label: 'الأمل' },
              { value: 'portal', label: 'البوابة' },
            ]}
            onChange={(v) => set('authorDefaultCover', v as CoverTheme)}
          />
          <SelectRow
            label="صيغة التصدير المفضلة"
            value={s.authorExportFormat}
            options={[
              { value: 'html_epub', label: 'كتاب HTML/EPUB' },
              { value: 'print_pdf', label: 'طباعة / PDF' },
              { value: 'txt', label: 'ملف نصي TXT' },
            ]}
            onChange={(v) => set('authorExportFormat', v as MegaSettings['authorExportFormat'])}
          />
        </section>

        {/* 3. Groups & Channels */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2">
          <h4 className="text-sm font-bold text-emerald-200">3. المجموعات والقنوات</h4>
          <SelectRow
            label="ترتيب المجموعات"
            value={s.groupsDefaultSort}
            options={[
              { value: 'active', label: 'الأكثر نشاطاً' },
              { value: 'newest', label: 'الأحدث' },
              { value: 'members', label: 'الأكثر أعضاءً' },
            ]}
            onChange={(v) => set('groupsDefaultSort', v as MegaSettings['groupsDefaultSort'])}
          />
          <SelectRow
            label="خصوصية الإنشاء الافتراضية"
            value={s.groupsDefaultPrivacy}
            options={[{ value: 'public', label: 'عامة' }, { value: 'private', label: 'خاصة' }]}
            onChange={(v) => set('groupsDefaultPrivacy', v as MegaSettings['groupsDefaultPrivacy'])}
          />
          <ToggleRow label="عرض الرسائل المثبتة في الأعلى" checked={s.groupsShowPinnedBanner} onChange={(v) => set('groupsShowPinnedBanner', v)} />
          <ToggleRow label="تفعيل استطلاعات الرأي الحية" checked={s.groupsAutoPlayPolls} onChange={(v) => set('groupsAutoPlayPolls', v)} />
          <ToggleRow label="عرض الرسائل بوضع مضغوط" checked={s.groupsCompactMessages} onChange={(v) => set('groupsCompactMessages', v)} />
          <ToggleRow label="تنبيه عند الإشارة إليّ" checked={s.groupsNotifyMentions} onChange={(v) => set('groupsNotifyMentions', v)} />
        </section>

        {/* 4. Reels */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2">
          <h4 className="text-sm font-bold text-fuchsia-200">4. ريلز عاصم (المقاطع القصيرة)</h4>
          <ToggleRow label="تشغيل تلقائي للمقطع" checked={s.reelsAutoPlay} onChange={(v) => set('reelsAutoPlay', v)} />
          <ToggleRow label="تكرار المقطع تلقائياً" checked={s.reelsLoop} onChange={(v) => set('reelsLoop', v)} />
          <ToggleRow label="البدء بكتم الصوت" checked={s.reelsStartMuted} onChange={(v) => set('reelsStartMuted', v)} />
          <ToggleRow label="إظهار الوصف والتفاصيل" checked={s.reelsShowCaptions} onChange={(v) => set('reelsShowCaptions', v)} />
          <ToggleRow label="إظهار تلميحات التنقل" checked={s.reelsSwipeHints} onChange={(v) => set('reelsSwipeHints', v)} />
          <SelectRow
            label="جودة التشغيل المفضلة"
            value={s.reelsQuality}
            options={[
              { value: 'auto', label: 'تلقائية' },
              { value: 'high', label: 'عالية' },
              { value: 'data_saver', label: 'توفير البيانات' },
            ]}
            onChange={(v) => set('reelsQuality', v as MegaSettings['reelsQuality'])}
          />
        </section>

        {/* 5. Audiobook */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2">
          <h4 className="text-sm font-bold text-indigo-200">5. المساعد الصوتي والكتب المسموعة</h4>
          <RangeRow label="سرعة القراءة" value={s.audioVoiceRate} min={0.6} max={1.6} step={0.05} suffix="x" onChange={(v) => set('audioVoiceRate', v)} />
          <RangeRow label="نبرة الصوت (Pitch)" value={s.audioVoicePitch} min={0.7} max={1.4} step={0.05} onChange={(v) => set('audioVoicePitch', v)} />
          <RangeRow label="شدة الصوت المحيطي" value={Math.round(s.audioAmbientVolume * 100)} min={5} max={45} step={5} suffix="%" onChange={(v) => set('audioAmbientVolume', v / 100)} />
          <RangeRow label="مؤقت النوم الافتراضي" value={s.audioSleepTimerMin} min={0} max={60} step={5} suffix=" د" onChange={(v) => set('audioSleepTimerMin', v)} />
          <SelectRow
            label="لهجة القارئ العربي"
            value={s.audioVoiceLang}
            options={[
              { value: 'ar-SA', label: 'فصحى (السعودية)' },
              { value: 'ar-EG', label: 'مصر' },
              { value: 'ar', label: 'عربي عام' },
            ]}
            onChange={(v) => set('audioVoiceLang', v as MegaSettings['audioVoiceLang'])}
          />
          <SelectRow
            label="الجو المحيطي الافتراضي"
            value={s.audioAmbientMix}
            options={[
              { value: 'none', label: 'صامت' },
              { value: 'rain', label: 'مطر' },
              { value: 'night', label: 'ليل' },
              { value: 'library', label: 'مكتبة' },
              { value: 'space', label: 'فضاء' },
            ]}
            onChange={(v) => set('audioAmbientMix', v as AmbientMixId)}
          />
          <ToggleRow label="الانتقال تلقائياً للفصل التالي" checked={s.audioAutoAdvanceChapter} onChange={(v) => set('audioAutoAdvanceChapter', v)} />
        </section>

        {/* 6. Gamification & Highlights */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2">
          <h4 className="text-sm font-bold text-rose-200">6. الإنجازات، الرتب، التظليل والبطاقات</h4>
          <ToggleRow label="تفعيل نظام نقاط الخبرة XP" checked={s.xpEnabled} onChange={(v) => set('xpEnabled', v)} />
          <RangeRow label="الهدف اليومي للنقاط" value={s.xpDailyGoal} min={30} max={500} step={10} suffix=" XP" onChange={(v) => set('xpDailyGoal', v)} />
          <ToggleRow label="إظهار شارة الرتبة" checked={s.xpShowRankBadge} onChange={(v) => set('xpShowRankBadge', v)} />
          <ToggleRow label="إظهار لوحة المتصدرين" checked={s.xpShowLeaderboard} onChange={(v) => set('xpShowLeaderboard', v)} />
          <ToggleRow label="إنشاء بطاقة حفظ تلقائياً مع كل تظليل" checked={s.hlAutoFlashcard} onChange={(v) => set('hlAutoFlashcard', v)} />
          <ToggleRow label="خلط البطاقات أثناء المراجعة" checked={s.hlQuizShuffle} onChange={(v) => set('hlQuizShuffle', v)} />
          <RangeRow label="هدف البطاقات اليومي" value={s.hlQuizDailyTarget} min={3} max={50} step={1} onChange={(v) => set('hlQuizDailyTarget', v)} />
        </section>

        {/* 7. Push, Themes & Backup */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <h4 className="md:col-span-2 text-sm font-bold text-sky-200">
            7. الإشعارات، الثيمات، النسخ المشفّر، ودليل الاستخدام
          </h4>
          <ToggleRow label="تفعيل الإشعارات الفورية" checked={s.pushEnabled} onChange={(v) => set('pushEnabled', v)} />
          <ToggleRow label="تحريك إطارات البروفايل" checked={s.frameAnimate} onChange={(v) => set('frameAnimate', v)} />
          <ToggleRow label="تطبيق الثيم على جميع النوافذ" checked={s.themeApplyToPanels} onChange={(v) => set('themeApplyToPanels', v)} />
          <ToggleRow label="تضمين المسودات في النسخ الاحتياطي" checked={s.backupIncludeDrafts} onChange={(v) => set('backupIncludeDrafts', v)} />
          <ToggleRow label="تضمين التظليلات والملاحظات" checked={s.backupIncludeHighlights} onChange={(v) => set('backupIncludeHighlights', v)} />
          <ToggleRow label="تضمين الإعدادات في النسخة" checked={s.backupIncludeSettings} onChange={(v) => set('backupIncludeSettings', v)} />
          <ToggleRow label="تشجيع التشفير بكلمة مرور افتراضياً" checked={s.backupEncryptByDefault} onChange={(v) => set('backupEncryptByDefault', v)} />
          <ToggleRow
            label="إظهار دليل الاستخدام تلقائياً للمستخدم الجديد"
            desc="يمكنك أيضاً إعادة تشغيله يدوياً من الزر في الأعلى"
            checked={s.onboardingAutoShow}
            onChange={(v) => set('onboardingAutoShow', v)}
          />
          <ToggleRow label="إظهار تلميحات الاستخدام السريعة" checked={s.onboardingShowTips} onChange={(v) => set('onboardingShowTips', v)} />
        </section>
      </div>
    </div>
  );
};
