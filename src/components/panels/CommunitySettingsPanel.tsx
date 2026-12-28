import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  Download,
  Eye,
  EyeOff,
  Filter,
  Flame,
  LayoutGrid,
  MessageCircle,
  Palette,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { SocialPost } from '../../types';
import {
  COMMUNITY_PRESETS,
  DEFAULT_COMMUNITY_SETTINGS,
  type AiPolishTone,
  type CommunityDensity,
  type CommunityFeedLens,
  type CommunityFontScale,
  type CommunitySettings,
} from '../../utils/communitySettingsStore';

type SettingsSection = 'all' | 'feed' | 'composer' | 'media' | 'safety' | 'backup';

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ title, description, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full rounded-xl bg-slate-900/75 hover:bg-slate-900 border border-white/10 p-3 flex items-center justify-between gap-3 text-right cursor-pointer transition-colors"
  >
    <div className="min-w-0">
      <p className="text-xs sm:text-sm font-bold text-white">{title}</p>
      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{description}</p>
    </div>
    <span
      className={`shrink-0 w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
        checked ? 'bg-cyan-500 justify-start' : 'bg-slate-700 justify-end'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow" />
    </span>
  </button>
);

export const CommunitySettingsWorkspace: React.FC<{
  settings: CommunitySettings;
  posts: SocialPost[];
  userName: string;
  isWA?: boolean;
  onUpdate: (patch: Partial<CommunitySettings>) => void;
  onReset: () => void;
  onToast: (msg: string) => void;
}> = ({ settings, posts, userName, isWA = false, onUpdate, onReset, onToast }) => {
  const [section, setSection] = useState<SettingsSection>('all');
  const [query, setQuery] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const q = query.trim().toLowerCase();
  const matches = (keywords: string) => !q || keywords.toLowerCase().includes(q);

  const surface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/85 border-purple-400/30';

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = keywordInput.trim();
    if (!clean) return;
    if (settings.mutedKeywords.includes(clean)) {
      setKeywordInput('');
      return;
    }
    onUpdate({ mutedKeywords: [...settings.mutedKeywords, clean].slice(0, 50) });
    setKeywordInput('');
    onToast(`تم كتم الكلمة «${clean}» من التغذية`);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      userName,
      communitySettings: settings,
      myPosts: posts.filter((p) => p.author === userName),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem-community-backup-${Date.now()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onToast('تم تصدير إعداداتك ومنشوراتك بنجاح');
  };

  const handleImportSettings = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { communitySettings?: Partial<CommunitySettings> };
      const incoming = parsed.communitySettings ?? (parsed as Partial<CommunitySettings>);
      if (!incoming || typeof incoming !== 'object') throw new Error('invalid');
      onUpdate({ ...DEFAULT_COMMUNITY_SETTINGS, ...incoming });
      onToast('تم استيراد وتطبيق إعدادات المجتمع بنجاح!');
    } catch {
      onToast('ملف الإعدادات غير صالح.');
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        onChange={(e) => void handleImportSettings(e)}
        className="hidden"
      />

      {/* Settings Header & Instant Presets */}
      <div className={`rounded-2xl border p-4 space-y-3.5 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-bold text-base text-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
              <span>مركز إعدادات المجتمع والتحكم الشامل</span>
            </h4>
            <p className="text-xs text-slate-300 mt-0.5">
              خصص خوارزمية العرض، كثافة البطاقات، الذكاء الاصطناعي، القراءة الصوتية، وفلاتر الأمان لحظياً.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onReset();
              onToast('تمت استعادة إعدادات المجتمع الافتراضية');
            }}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/50 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط</span>
          </button>
        </div>

        {/* One-Click Experience Presets */}
        <div className="grid sm:grid-cols-3 gap-2">
          {COMMUNITY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onUpdate(preset.patch);
                onToast(`تم تفعيل ${preset.label}`);
              }}
              className="rounded-xl bg-slate-900/80 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/50 p-3 text-right cursor-pointer transition-colors"
            >
              <p className="text-xs font-extrabold text-cyan-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{preset.label}</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                {preset.description}
              </p>
            </button>
          ))}
        </div>

        {/* Search & Section Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1 flex items-center gap-2 rounded-xl bg-slate-900 border border-white/15 px-3 py-2">
            <Search className="w-4 h-4 text-cyan-300 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث داخل إعدادات المجتمع (الخط، الصوت، الخوارزمية، الحرق، الكتم...)"
              className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 cosmic-scroll">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'feed', label: 'التغذية' },
                { id: 'composer', label: 'النشر والذكاء' },
                { id: 'media', label: 'الصوت والوسائط' },
                { id: 'safety', label: 'الأمان والفلترة' },
                { id: 'backup', label: 'النسخ الاحتياطي' },
              ] as { id: SettingsSection; label: string }[]
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  section === s.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-900/70 border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 1: FEED & DISPLAY */}
      {(section === 'all' || section === 'feed') &&
        matches('تغذية عرض عدسة كثافة قصص وسوم روايات تعليقات مشاهدات متابعة') && (
          <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
            <h5 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-2">
              <LayoutGrid className="w-4 h-4" />
              <span>التغذية الذكية ومظهر البطاقات</span>
            </h5>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
                <label className="text-xs font-bold text-white block">
                  العدسة الافتراضية عند فتح المجتمع
                </label>
                <select
                  value={settings.defaultLens}
                  onChange={(e) =>
                    onUpdate({ defaultLens: e.target.value as CommunityFeedLens })
                  }
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-2 text-xs text-cyan-200 font-bold outline-none cursor-pointer"
                >
                  <option value="foryou">مُختار لك (ترتيب ذكي)</option>
                  <option value="latest">الأحدث أولاً</option>
                  <option value="following">المتابَعون فقط</option>
                  <option value="top">الأكثر تفاعلاً</option>
                  <option value="polls">الاستطلاعات</option>
                  <option value="media">صوت ووسائط</option>
                </select>
              </div>

              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
                <label className="text-xs font-bold text-white block">
                  كثافة البطاقات والتباعد
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'spacious', label: 'مريح' },
                      { id: 'balanced', label: 'متوازن' },
                      { id: 'compact', label: 'مكثّف' },
                    ] as { id: CommunityDensity; label: string }[]
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onUpdate({ feedDensity: d.id })}
                      className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        settings.feedDensity === d.id
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-300 border-white/10'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <ToggleRow
                title="إبراز منشورات المتابَعين"
                description="رفع ترتيب الكتّاب الذين تتابعهم في عدسة مُختار لك."
                checked={settings.showFollowingBoost}
                onChange={(v) => onUpdate({ showFollowingBoost: v })}
              />
              <ToggleRow
                title="إظهار شريط القصص (24 ساعة)"
                description="عرض حالات الأعضاء والاقتباس الأدبي اليومي أعلى المجتمع."
                checked={settings.showStoriesBar}
                onChange={(v) => onUpdate({ showStoriesBar: v })}
              />
              <ToggleRow
                title="إظهار شريط الوسوم المتداولة"
                description="عرض أبرز #الوسوم النشطة للوصول الفوري للمواضيع."
                checked={settings.showTrendingBar}
                onChange={(v) => onUpdate({ showTrendingBar: v })}
              />
              <ToggleRow
                title="إظهار صف الوسوم أسفل المنشورات"
                description="عرض اختصارات #الوسوم القابلة للنقر تحت كل منشور."
                checked={settings.showHashtagsRow}
                onChange={(v) => onUpdate({ showHashtagsRow: v })}
              />
              <ToggleRow
                title="إظهار بطاقات الروايات المرتبطة"
                description="عرض معاينة الرواية المرفقة وزر القراءة السريع."
                checked={settings.showBookCardsInline}
                onChange={(v) => onUpdate({ showBookCardsInline: v })}
              />
              <ToggleRow
                title="معاينة آخر تعليق أسفل المنشور"
                description="عرض أحدث رد مباشرة قبل فتح شجرة التعليقات."
                checked={settings.showLatestCommentPreview}
                onChange={(v) => onUpdate({ showLatestCommentPreview: v })}
              />
              <ToggleRow
                title="إظهار عداد القراءات"
                description="عرض عدد المشاهدات في تذييل المنشورات."
                checked={settings.showViewCounts}
                onChange={(v) => onUpdate({ showViewCounts: v })}
              />
              <ToggleRow
                title="إخفاء المنشورات النصية القصيرة جداً"
                description="تصفية النصوص التي تقل عن 15 حرفاً بدون وسائط أو استطلاع."
                checked={settings.hideShortPosts}
                onChange={(v) => onUpdate({ hideShortPosts: v })}
              />
            </div>
          </div>
        )}

      {/* SECTION 2: COMPOSER & AI */}
      {(section === 'all' || section === 'composer') &&
        matches('نشر محرر ذكاء اصطناعي خصوصية تصنيف خط بطاقة ملونة تسجيل صوت') && (
          <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
            <h5 className="font-display font-bold text-sm text-purple-200 flex items-center gap-2">
              <Palette className="w-4 h-4" />
              <span>إعدادات النشر والذكاء الاصطناعي</span>
            </h5>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
                <label className="text-xs font-bold text-white block">الخصوصية الافتراضية</label>
                <select
                  value={settings.defaultPrivacy}
                  onChange={(e) =>
                    onUpdate({
                      defaultPrivacy: e.target.value as 'public' | 'friends' | 'only_me',
                    })
                  }
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white outline-none cursor-pointer"
                >
                  <option value="public">عامة للجميع</option>
                  <option value="friends">الأصدقاء فقط</option>
                  <option value="only_me">أنا فقط (خاصة)</option>
                </select>
              </div>

              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
                <label className="text-xs font-bold text-white block">نبرة الصقل الذكي</label>
                <select
                  value={settings.aiPolishTone}
                  onChange={(e) =>
                    onUpdate({ aiPolishTone: e.target.value as AiPolishTone })
                  }
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-emerald-200 font-bold outline-none cursor-pointer"
                >
                  <option value="literary">أدبية رفيعة وبليغة</option>
                  <option value="warm">دافئة وودّية</option>
                  <option value="concise">مختصرة ومباشرة</option>
                  <option value="engaging">مشوّقة وتفاعلية</option>
                </select>
              </div>

              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
                <label className="text-xs font-bold text-white block">حجم خط المنشورات</label>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'sm', label: 'صغير' },
                      { id: 'md', label: 'متوسط' },
                      { id: 'lg', label: 'كبير' },
                    ] as { id: CommunityFontScale; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onUpdate({ composerFontSize: f.id })}
                      className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        settings.composerFontSize === f.id
                          ? 'bg-purple-500 text-white border-purple-300'
                          : 'bg-slate-950 text-slate-300 border-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <ToggleRow
                title="الإكمال التلقائي لـ @الأعضاء و #الوسوم"
                description="فتح قائمة اقتراحات سريعة أثناء الكتابة عند كتابة @ أو #."
                checked={settings.autoAddHashtagSuggestions}
                onChange={(v) => onUpdate({ autoAddHashtagSuggestions: v })}
              />
              <ToggleRow
                title="تفعيل بطاقات الخلفية الملوّنة"
                description="عرض منشورات البطاقات المتدرجة بتصميمها الكامل."
                checked={settings.enableBackdropCards}
                onChange={(v) => onUpdate({ enableBackdropCards: v })}
              />
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-white">أقصى مدة لتسجيل البصمة الصوتية</p>
                <p className="text-[11px] text-slate-400">
                  يتحكم في المدة المسموحة قبل التوقف التلقائي للميكروفون.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {([20, 30, 40] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdate({ voiceMaxDurationSec: sec })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                      settings.voiceMaxDurationSec === sec
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                        : 'bg-slate-950 text-slate-300 border-white/10'
                    }`}
                  >
                    {sec} ثانية
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

      {/* SECTION 3: MEDIA & TTS AUDIO */}
      {(section === 'all' || section === 'media') &&
        matches('وسائط صوت قراءة سرعة نبرة تحميل توفير بيانات') && (
          <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
            <h5 className="font-display font-bold text-sm text-amber-200 flex items-center gap-2">
              <Volume2 className="w-4 h-4" />
              <span>الوسائط والقراءة الصوتية الذكية</span>
            </h5>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <ToggleRow
                title="التحميل التلقائي للصور والفيديو"
                description="عند الإيقاف يتفعّل وضع توفير البيانات وتُفتح الوسائط عند الضغط فقط."
                checked={settings.autoLoadMedia}
                onChange={(v) => onUpdate({ autoLoadMedia: v })}
              />
              <ToggleRow
                title="مؤثرات موجات البصمة الصوتية"
                description="إظهار الأعمدة التفاعلية داخل مشغل المقاطع الصوتية."
                checked={settings.showAudioWaveforms}
                onChange={(v) => onUpdate({ showAudioWaveforms: v })}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">سرعة القارئ الصوتي</span>
                <div className="flex items-center gap-1">
                  {([0.85, 1.0, 1.15, 1.3] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onUpdate({ ttsVoiceRate: r })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                        settings.ttsVoiceRate === r
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-300 border-white/10'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">حدة الصوت</span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { val: 0.9, label: 'هادئ' },
                      { val: 1.0, label: 'متزن' },
                      { val: 1.1, label: 'مشرق' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => onUpdate({ ttsVoicePitch: p.val })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        settings.ttsVoicePitch === p.val
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-300 border-white/10'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

      {/* SECTION 4: SAFETY, SPOILERS, MUTED WORDS & INTERACTIONS */}
      {(section === 'all' || section === 'safety') &&
        matches('أمان حرق كتم كلمات مؤلفين اقتباس حذف نقر مزدوج إشعارات') && (
          <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
            <h5 className="font-display font-bold text-sm text-emerald-200 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              <span>الأمان، حماية الحرق، والفلترة الذكية</span>
            </h5>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <ToggleRow
                title="درع حرق الأحداث التلقائي"
                description="تغطية أي منشور موسوم بتحذير حرق أو يحتوي #حرق حتى تضغط لعرضه."
                checked={settings.sensitiveContentBlur}
                onChange={(v) => onUpdate({ sensitiveContentBlur: v })}
              />
              <ToggleRow
                title="النقر المزدوج للإعجاب السريع"
                description="اضغط مرتين على أي منشور لتسجيل إعجابك فوراً."
                checked={settings.enableDoubleTapLike}
                onChange={(v) => onUpdate({ enableDoubleTapLike: v })}
              />
              <ToggleRow
                title="تأكيد قبل حذف المنشور"
                description="إظهار شريط تأكيد داخل البطاقة لمنع الحذف بالخطأ."
                checked={settings.confirmBeforeDelete}
                onChange={(v) => onUpdate({ confirmBeforeDelete: v })}
              />
              <ToggleRow
                title="إتاحة إعادة النشر بالاقتباس"
                description="إظهار زر اقتباس المنشورات للتعليق عليها وإعادة نشرها."
                checked={settings.allowQuoteReposts}
                onChange={(v) => onUpdate({ allowQuoteReposts: v })}
              />
              <ToggleRow
                title="إخفاء شارة التثبيت العلوية"
                description="عدم إظهار المنشورات المثبتة أولاً في الترتيب."
                checked={settings.hidePinnedBanner}
                onChange={(v) => onUpdate({ hidePinnedBanner: v })}
              />
              <ToggleRow
                title="تنبيهات الإشارة والتفاعل"
                description="تفعيل تنبيهات الإشارة @ داخل المجتمع."
                checked={settings.notifyOnMention}
                onChange={(v) => onUpdate({ notifyOnMention: v })}
              />
            </div>

            {/* Muted Keywords Manager */}
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-rose-300" />
                  <span>الكلمات والوسوم المكتومة ({settings.mutedKeywords.length})</span>
                </span>
              </div>
              <form onSubmit={handleAddKeyword} className="flex items-center gap-2">
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder="أضف كلمة أو وسماً لإخفاء منشوراته تلقائياً..."
                  className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={!keywordInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  كتم
                </button>
              </form>
              {settings.mutedKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {settings.mutedKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() =>
                        onUpdate({
                          mutedKeywords: settings.mutedKeywords.filter((x) => x !== kw),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 cursor-pointer hover:bg-rose-500/25"
                    >
                      <span>{kw}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Muted Authors Manager */}
            {settings.mutedAuthors.length > 0 && (
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 text-amber-300" />
                  <span>الكتّاب المكتومون ({settings.mutedAuthors.length})</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {settings.mutedAuthors.map((author) => (
                    <button
                      key={author}
                      type="button"
                      onClick={() => {
                        onUpdate({
                          mutedAuthors: settings.mutedAuthors.filter((a) => a !== author),
                        });
                        onToast(`تم إلغاء كتم ${author}`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 cursor-pointer"
                    >
                      <span>{author}</span>
                      <Eye className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

      {/* SECTION 5: BACKUP & EXPORT */}
      {(section === 'all' || section === 'backup') &&
        matches('نسخ احتياطي تصدير استيراد ملف json بيانات') && (
          <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
            <h5 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-2">
              <Bell className="w-4 h-4" />
              <span>النسخ الاحتياطي وتصدير بيانات المجتمع</span>
            </h5>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تصدير إعداداتي ومنشوراتي (JSON)</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>استيراد ملف إعدادات</span>
              </button>
            </div>
          </div>
        )}
    </div>
  );
};

// =========================================================================
// LIVE PERSONAL & COMMUNITY ANALYTICS WIDGET
// =========================================================================
export const CommunityAnalyticsOverview: React.FC<{
  posts: SocialPost[];
  userName: string;
  currentUid: string;
  followingCount: number;
  followersCount: number;
  isWA?: boolean;
}> = ({ posts, userName, currentUid, followingCount, followersCount, isWA = false }) => {
  const stats = useMemo(() => {
    const mine = posts.filter(
      (p) => (currentUid && p.authorId === currentUid) || p.author === userName
    );
    const totalLikes = mine.reduce((s, p) => s + p.likes, 0);
    const totalComments = mine.reduce(
      (s, p) => s + Math.max(p.commentsCount ?? 0, p.comments.length),
      0
    );
    const totalShares = mine.reduce((s, p) => s + (p.sharesCount ?? 0), 0);
    const topPost = [...mine].sort(
      (a, b) =>
        b.likes + (b.commentsCount ?? b.comments.length) -
        (a.likes + (a.commentsCount ?? a.comments.length))
    )[0];

    const categoryMap = new Map<string, number>();
    posts.forEach((p) =>
      categoryMap.set(p.category || 'عام', (categoryMap.get(p.category || 'عام') ?? 0) + 1)
    );
    const categories = Array.from(categoryMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      myCount: mine.length,
      totalLikes,
      totalComments,
      totalShares,
      topPost,
      categories,
    };
  }, [posts, userName, currentUid]);

  const surface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : 'bg-slate-950/85 border-purple-400/30';

  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-cyan-300" />
          <span>نبضك وإحصائياتك الحقيقية في المجتمع</span>
        </h4>
        <span className="text-xs text-slate-400 tabular-nums">
          إجمالي منشورات المجتمع: {posts.length}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
          <p className="text-[11px] text-slate-400">منشوراتك</p>
          <p className="font-display font-extrabold text-lg text-white mt-0.5">
            {stats.myCount}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
          <p className="text-[11px] text-slate-400">إعجابات حصدتها</p>
          <p className="font-display font-extrabold text-lg text-rose-300 mt-0.5">
            {stats.totalLikes}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
          <p className="text-[11px] text-slate-400">نقاشات على منشوراتك</p>
          <p className="font-display font-extrabold text-lg text-cyan-300 mt-0.5">
            {stats.totalComments}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
          <p className="text-[11px] text-slate-400">المتابِعون / تتابع</p>
          <p className="font-display font-extrabold text-lg text-amber-300 mt-0.5">
            {followersCount} / {followingCount}
          </p>
        </div>
      </div>

      {stats.topPost && (
        <div className="rounded-xl bg-slate-900/75 border border-amber-400/30 p-3 space-y-1">
          <p className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" />
            <span>أقوى منشوراتك تفاعلاً</span>
          </p>
          <p className="text-xs text-slate-200 line-clamp-2">{stats.topPost.content}</p>
          <p className="text-[11px] text-slate-400 tabular-nums">
            {stats.topPost.likes} إعجاب ·{' '}
            {Math.max(stats.topPost.commentsCount ?? 0, stats.topPost.comments.length)} تعليق
          </p>
        </div>
      )}

      {stats.categories.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-purple-300" />
            <span>نشاط التصنيفات في المجتمع</span>
          </p>
          {stats.categories.map(([cat, count]) => {
            const pct = posts.length > 0 ? Math.round((count / posts.length) * 100) : 0;
            return (
              <div key={cat} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-200 font-semibold">{cat}</span>
                  <span className="text-slate-400">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-cyan-400 to-purple-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// =========================================================================
// WRITING TEMPLATES & WEEKLY COMMUNITY PROMPTS
// =========================================================================
export const COMMUNITY_POST_TEMPLATES: Array<{
  id: string;
  title: string;
  category: 'عام' | 'مراجعات القراء' | 'إعلان المنصة';
  template: string;
}> = [
  {
    id: 'review',
    title: 'مراجعة رواية احترافية',
    category: 'مراجعات القراء',
    template:
      '📖 مراجعتي لرواية: «اكتب اسم الرواية»\n• الفكرة والبناء السردي: ...\n• أكثر شخصية لفتت انتباهي: ...\n• التقييم الشخصي: 9/10\n#مراجعات_القراء #أدب_عاصم',
  },
  {
    id: 'quote',
    title: 'اقتباس أعجبني',
    category: 'عام',
    template:
      '✨ «اكتب الاقتباس المؤثر هنا»\n— من أجمل ما قرأت اليوم، شاركوني اقتباسكم المفضل في التعليقات!\n#اقتباسات #قراءة',
  },
  {
    id: 'challenge',
    title: 'تحدي كتابة 60 كلمة',
    category: 'عام',
    template:
      '✍️ مشاركتي في تحدي المشهد القصير:\n"في تلك الليلة التي انطفأت فيها مصابيح الميناء..."\nمن يكمل القصة بجملة واحدة في الردود؟\n#تحدي_الكتابة #سرد',
  },
  {
    id: 'debate',
    title: 'سؤال نقاشي للمجتمع',
    category: 'عام',
    template:
      '💬 سؤال للنقاش الأدبي:\nهل تفضلون النهايات المفتوحة التي تترك مساحة للخيال أم النهايات المحسومة التي تجيب عن كل الأسئلة؟ ولماذا؟\n#نقاش_القراء',
  },
];

export const CommunityTemplatesBar: React.FC<{
  onApplyTemplate: (
    text: string,
    category: 'عام' | 'مراجعات القراء' | 'إعلان المنصة'
  ) => void;
}> = ({ onApplyTemplate }) => (
  <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5 space-y-2">
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-bold text-amber-200 flex items-center gap-1.5">
        <Flame className="w-3.5 h-3.5" />
        <span>قوالب جاهزة للنشر السريع:</span>
      </span>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {COMMUNITY_POST_TEMPLATES.map((tpl) => (
        <button
          key={tpl.id}
          type="button"
          onClick={() => onApplyTemplate(tpl.template, tpl.category)}
          className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/50 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
        >
          {tpl.title}
        </button>
      ))}
    </div>
  </div>
);
