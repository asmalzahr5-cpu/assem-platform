import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  applyCustomUiDesign,
  BUILT_IN_DESIGN_PRESETS,
  DEFAULT_CUSTOM_UI_DESIGN,
  deleteNamedCustomTheme,
  exportCustomUiDesignJson,
  loadCustomUiDesign,
  loadSavedCustomThemes,
  parseCustomUiDesignJson,
  saveCustomUiDesign,
  saveNamedCustomTheme,
  UI_FONT_OPTIONS,
  type CustomUiDesign,
  type NamedUiPreset,
  type UiAnimationStyle,
  type UiBgStyle,
  type UiButtonShape,
  type UiFontFamily,
  type UiGlowStyle,
  type UiHeaderStyle,
  type UiPanelPadding,
  type UiSidebarWidth,
} from '../../utils/customThemeEngine';

interface InterfaceDesignerStudioProps {
  onToast: (msg: string) => void;
}

type StudioTab =
  | 'presets'
  | 'colors'
  | 'typography'
  | 'geometry'
  | 'background'
  | 'effects';

const COLOR_QUICK_SWATCHES = [
  '#22d3ee',
  '#38bdf8',
  '#60a5fa',
  '#818cf8',
  '#a855f7',
  '#e879f9',
  '#f43f5e',
  '#fb7185',
  '#f97316',
  '#fbbf24',
  '#34d399',
  '#14b8a6',
];

export const InterfaceDesignerStudio: React.FC<InterfaceDesignerStudioProps> = ({
  onToast,
}) => {
  const [design, setDesign] = useState<CustomUiDesign>(() =>
    loadCustomUiDesign()
  );
  const [savedThemes, setSavedThemes] = useState<NamedUiPreset[]>(() =>
    loadSavedCustomThemes()
  );
  const [tab, setTab] = useState<StudioTab>('presets');
  const [themeNameDraft, setThemeNameDraft] = useState('');
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const importJsonRef = useRef<HTMLInputElement | null>(null);

  const patchDesign = (patch: Partial<CustomUiDesign>, forceEnable = true) => {
    setDesign((prev) => {
      const next: CustomUiDesign = {
        ...prev,
        ...patch,
        enabled: forceEnable ? true : patch.enabled ?? prev.enabled,
      };
      saveCustomUiDesign(next);
      return next;
    });
  };

  const handleResetAll = () => {
    const fresh = { ...DEFAULT_CUSTOM_UI_DESIGN, enabled: false };
    setDesign(fresh);
    saveCustomUiDesign(fresh);
    onToast('تمت إعادة تصميم الواجهة إلى الشكل الافتراضي الأصلي');
  };

  const handleSaveNamed = () => {
    const label = themeNameDraft.trim();
    if (!label) {
      onToast('اكتب اسماً لتصميمك أولاً ثم اضغط حفظ');
      return;
    }
    const next = saveNamedCustomTheme(label, design);
    setSavedThemes(next);
    setThemeNameDraft('');
    onToast(`تم حفظ تصميم «${label}» في قوالبك الخاصة`);
  };

  const handleExportJson = () => {
    const json = exportCustomUiDesignJson(design);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem-ui-design-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    onToast('تم تصدير ملف تصميم الواجهة بنجاح');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCustomUiDesignJson(text);
      if (!parsed) {
        onToast('ملف التصميم غير صالح');
        return;
      }
      setDesign(parsed);
      saveCustomUiDesign(parsed);
      onToast('تم استيراد تصميم الواجهة وتطبيقه فوراً');
    } catch {
      onToast('تعذر قراءة ملف التصميم');
    }
  };

  const handleUploadWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('يرجى اختيار ملف صورة للخلفية');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        patchDesign({ wallpaperDataUrl: result });
        onToast('تم تطبيق صورة الخلفية على كامل المنصة');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleEnabled = () => {
    const nextEnabled = !design.enabled;
    const next = { ...design, enabled: nextEnabled };
    setDesign(next);
    saveCustomUiDesign(next);
    applyCustomUiDesign(next);
    onToast(
      nextEnabled
        ? 'تم تفعيل مصمم الواجهة المخصص — كل تعديل يظهر فوراً'
        : 'تم إيقاف التصميم المخصص مؤقتاً والعودة للوضع الافتراضي'
    );
  };

  const previewBtnRadius =
    design.buttonShape === 'sharp'
      ? '4px'
      : design.buttonShape === 'pill'
      ? '9999px'
      : `${Math.min(18, Math.max(8, design.borderRadius * 0.75))}px`;

  return (
    <div className="rounded-2xl bg-slate-950/75 border border-cyan-400/35 p-3.5 sm:p-4 space-y-4">
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadWallpaper}
        className="hidden"
      />
      <input
        ref={importJsonRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportJson(e)}
        className="hidden"
      />

      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/30 to-purple-500/30 border border-cyan-400/50 flex items-center justify-center shrink-0">
            <Wand2 className="w-4 h-4 text-cyan-200" />
          </div>
          <div>
            <h4 className="font-display font-extrabold text-sm text-white">
              استوديو تصميم الواجهة الكامل (تحكم حي فوري)
            </h4>
            <p className="text-[11px] text-sky-200/80">
              صمّم الألوان والخطوط والزوايا والظلال والخلفية والفلاتر والزجاج بنفسك وتُحفظ أوفلاين للأبد
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleEnabled}
            className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
              design.enabled
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                : 'bg-slate-900 border-white/20 text-slate-300'
            }`}
          >
            {design.enabled ? 'التصميم المخصص: مُفعّل' : 'تفعيل التصميم المخصص'}
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            title="إعادة للافتراضي"
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-rose-500/25 border border-white/15 text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Mini Preview Card */}
      <div
        className="rounded-2xl p-3.5 transition-all overflow-hidden relative"
        style={{
          backgroundColor: design.surfaceColor,
          color: design.textPrimary,
          borderRadius: `${design.borderRadius}px`,
          borderWidth: `${design.borderWidth}px`,
          borderStyle: 'solid',
          borderColor: design.borderGlow,
          fontFamily: `'${design.fontFamily}', Cairo, sans-serif`,
          boxShadow:
            design.glowStyle === 'neon'
              ? `0 0 ${Math.round(design.shadowDepth * 0.35)}px ${design.borderGlow}66`
              : design.glowStyle === 'soft'
              ? `0 12px 28px rgba(0,0,0,${(design.shadowDepth / 140).toFixed(2)})`
              : 'none',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p
              className="text-sm sm:text-base"
              style={{ fontWeight: design.headingWeight, color: design.textPrimary }}
            >
              معاينة حية لتصميمك الحالي — منصة عاصم
            </p>
            <p
              className="text-[11px] opacity-80"
              style={{
                lineHeight: design.lineHeight,
                letterSpacing: `${design.letterSpacing}px`,
              }}
            >
              الخط: {design.fontFamily} · الزوايا: {design.borderRadius}px · المقياس: {design.uiScale}%
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="px-3 py-1 text-[11px] font-bold text-slate-950"
              style={{
                backgroundColor: design.primaryAccent,
                borderRadius: previewBtnRadius,
              }}
            >
              زر أساسي
            </span>
            <span
              className="px-3 py-1 text-[11px] font-bold text-white"
              style={{
                backgroundColor: design.secondaryAccent,
                borderRadius: previewBtnRadius,
              }}
            >
              زر ثانوي
            </span>
          </div>
        </div>
      </div>

      {/* Studio Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['presets', 'القوالب وحفظ تصميمك', Layers],
            ['colors', 'الألوان الكاملة', Palette],
            ['typography', 'الخطوط والأحجام', Type],
            ['geometry', 'الزوايا والأبعاد', Sliders],
            ['background', 'الخلفية والفلاتر', ImageIcon],
            ['effects', 'الحركة والتأثيرات', Sparkles],
          ] as Array<[StudioTab, string, React.ComponentType<{ className?: string }>]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              tab === id
                ? 'bg-cyan-500/25 border-cyan-300 text-white shadow'
                : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/30'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Presets & Named Save/Export */}
      {tab === 'presets' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BUILT_IN_DESIGN_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const next: CustomUiDesign = {
                    ...DEFAULT_CUSTOM_UI_DESIGN,
                    ...preset.design,
                    wallpaperDataUrl: design.wallpaperDataUrl,
                  };
                  setDesign(next);
                  saveCustomUiDesign(next);
                  onToast(`تم تطبيق قالب: ${preset.name}`);
                }}
                className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 hover:border-cyan-300 text-right space-y-1.5 cursor-pointer transition-all"
              >
                <span
                  className={`block h-6 w-full rounded-lg bg-gradient-to-l ${preset.swatch}`}
                />
                <span className="block text-[11px] font-bold text-white truncate">
                  {preset.name}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            <input
              type="text"
              value={themeNameDraft}
              onChange={(e) => setThemeNameDraft(e.target.value)}
              placeholder="اسم تصميمك الجديد لحفظه..."
              className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={handleSaveNamed}
              className="px-3 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/50 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>حفظ باسم</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير</span>
            </button>
            <button
              type="button"
              onClick={() => importJsonRef.current?.click()}
              className="px-3 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/45 text-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>استيراد</span>
            </button>
          </div>

          {savedThemes.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-amber-300">تصاميمك المحفوظة:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {savedThemes.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/15"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDesign(st.design);
                        saveCustomUiDesign(st.design);
                        onToast(`تم تطبيق تصميم «${st.name}»`);
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: st.design.primaryAccent }}
                      />
                      <span className="text-xs font-bold text-white truncate">
                        {st.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedThemes(deleteNamedCustomTheme(st.id))}
                      aria-label="حذف التصميم"
                      className="text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Full Colors */}
      {tab === 'colors' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                ['primaryAccent', 'اللون الأساسي للأزرار والعناوين المميزة'],
                ['secondaryAccent', 'اللون الثانوي والتدرجات'],
                ['bgBase', 'لون خلفية المنصة الرئيسية'],
                ['surfaceColor', 'لون البطاقات والنوافذ'],
                ['textPrimary', 'لون النصوص الأساسية'],
                ['borderGlow', 'لون الإطارات والتوهج المحيط'],
                ['headerBg', 'لون الشريط العلوي'],
              ] as Array<[keyof CustomUiDesign, string]>
            ).map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900 border border-white/10"
              >
                <span className="text-[11px] font-bold text-slate-200">{label}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span dir="ltr" className="text-[10px] font-mono text-cyan-200">
                    {String(design[key])}
                  </span>
                  <input
                    type="color"
                    value={String(design[key])}
                    onChange={(e) => patchDesign({ [key]: e.target.value })}
                    className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-sky-200 block">
              تبديل سريع للون الأساسي:
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_QUICK_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    patchDesign({ primaryAccent: hex, borderGlow: hex })
                  }
                  aria-label={hex}
                  className="w-7 h-7 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                  style={{
                    backgroundColor: hex,
                    borderColor: design.primaryAccent === hex ? '#fff' : 'transparent',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Typography */}
      {tab === 'typography' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {UI_FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => patchDesign({ fontFamily: f.id as UiFontFamily })}
                className={`p-2 rounded-xl border text-right text-xs cursor-pointer transition-all ${
                  design.fontFamily === f.id
                    ? 'bg-cyan-500/25 border-cyan-300 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
                style={{ fontFamily: `'${f.id}', Cairo, sans-serif` }}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <RangeControl
              label="حجم الواجهة العام (Scale)"
              value={design.uiScale}
              min={85}
              max={125}
              suffix="%"
              onChange={(v) => patchDesign({ uiScale: v })}
            />
            <RangeControl
              label="تباعد الأسطر"
              value={design.lineHeight}
              min={1.3}
              max={2.1}
              step={0.05}
              onChange={(v) => patchDesign({ lineHeight: v })}
            />
            <RangeControl
              label="تباعد الحروف"
              value={design.letterSpacing}
              min={-0.5}
              max={3}
              step={0.1}
              suffix="px"
              onChange={(v) => patchDesign({ letterSpacing: v })}
            />
            <div className="p-2.5 rounded-xl bg-slate-900 border border-white/10 space-y-1.5">
              <span className="text-[11px] font-bold text-sky-200 block">
                سُمك العناوين
              </span>
              <div className="grid grid-cols-5 gap-1">
                {([400, 600, 700, 800, 900] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => patchDesign({ headingWeight: w })}
                    className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      design.headingWeight === w
                        ? 'bg-cyan-500/35 text-white border border-cyan-300'
                        : 'bg-slate-950 text-slate-300'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Geometry & Layout */}
      {tab === 'geometry' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <RangeControl
              label="استدارة زوايا البطاقات والنوافذ"
              value={design.borderRadius}
              min={0}
              max={32}
              suffix="px"
              onChange={(v) => patchDesign({ borderRadius: v })}
            />
            <RangeControl
              label="سماكة الإطارات والحدود"
              value={design.borderWidth}
              min={0}
              max={4}
              step={0.5}
              suffix="px"
              onChange={(v) => patchDesign({ borderWidth: v })}
            />
            <RangeControl
              label="عمق الظلال والمجسم 3D"
              value={design.shadowDepth}
              min={0}
              max={100}
              suffix="%"
              onChange={(v) => patchDesign({ shadowDepth: v })}
            />
            <RangeControl
              label="ضبابية الزجاج (Glass Blur)"
              value={design.glassBlur}
              min={0}
              max={28}
              suffix="px"
              onChange={(v) => patchDesign({ glassBlur: v })}
            />
            <RangeControl
              label="شفافية البطاقات"
              value={design.glassOpacity}
              min={55}
              max={100}
              suffix="%"
              onChange={(v) => patchDesign({ glassOpacity: v })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ChoiceGroup<UiButtonShape>
              title="شكل الأزرار"
              value={design.buttonShape}
              options={[
                ['sharp', 'حاد'],
                ['rounded', 'دائري ناعم'],
                ['pill', 'كبسولة'],
              ]}
              onChange={(v) => patchDesign({ buttonShape: v })}
            />
            <ChoiceGroup<UiPanelPadding>
              title="كثافة المسافات الداخلية"
              value={design.panelPadding}
              options={[
                ['compact', 'مضغوط'],
                ['balanced', 'متوازن'],
                ['spacious', 'واسع مريح'],
              ]}
              onChange={(v) => patchDesign({ panelPadding: v })}
            />
            <ChoiceGroup<UiHeaderStyle>
              title="نمط الشريط العلوي"
              value={design.headerStyle}
              options={[
                ['glass', 'زجاجي'],
                ['solid', 'صلب'],
                ['gradient', 'متدرج'],
                ['minimal', 'بسيط'],
              ]}
              onChange={(v) => patchDesign({ headerStyle: v })}
            />
            <ChoiceGroup<UiSidebarWidth>
              title="عرض القوائم الجانبية"
              value={design.sidebarWidth}
              options={[
                ['narrow', 'نحيف'],
                ['normal', 'متوسط'],
                ['wide', 'عريض'],
              ]}
              onChange={(v) => patchDesign({ sidebarWidth: v })}
            />
          </div>
        </div>
      )}

      {/* TAB 5: Background & Filters */}
      {tab === 'background' && (
        <div className="space-y-3">
          <ChoiceGroup<UiBgStyle>
            title="نمط خلفية المنصة"
            value={design.bgStyle}
            options={[
              ['stars-3d', 'نجوم 3D'],
              ['aurora-mesh', 'شفق متموج'],
              ['cyber-grid', 'شبكة مستقبلية'],
              ['gradient-sunset', 'تدرج غروب'],
              ['solid-color', 'لون صافي'],
            ]}
            onChange={(v) => patchDesign({ bgStyle: v })}
          />

          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-white/10">
            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-xs font-bold text-cyan-100 flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>رفع صورة خلفية من جهازك</span>
            </button>
            {design.wallpaperDataUrl && (
              <button
                type="button"
                onClick={() => patchDesign({ wallpaperDataUrl: '' })}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-xs font-bold text-rose-200 cursor-pointer"
              >
                إزالة الخلفية
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <RangeControl
              label="تعتيم صورة الخلفية"
              value={design.wallpaperDim}
              min={0}
              max={85}
              suffix="%"
              onChange={(v) => patchDesign({ wallpaperDim: v })}
            />
            <RangeControl
              label="طمس صورة الخلفية (Blur)"
              value={design.wallpaperBlur}
              min={0}
              max={24}
              suffix="px"
              onChange={(v) => patchDesign({ wallpaperBlur: v })}
            />
            <RangeControl
              label="السطوع العام"
              value={design.brightness}
              min={75}
              max={125}
              suffix="%"
              onChange={(v) => patchDesign({ brightness: v })}
            />
            <RangeControl
              label="التباين (Contrast)"
              value={design.contrast}
              min={85}
              max={135}
              suffix="%"
              onChange={(v) => patchDesign({ contrast: v })}
            />
            <RangeControl
              label="تشبّع الألوان"
              value={design.saturation}
              min={60}
              max={150}
              suffix="%"
              onChange={(v) => patchDesign({ saturation: v })}
            />
            <RangeControl
              label="تدوير الألوان (Hue)"
              value={design.hueRotate}
              min={0}
              max={360}
              suffix="°"
              onChange={(v) => patchDesign({ hueRotate: v })}
            />
            <RangeControl
              label="فلتر القراءة الدافئ (Sepia)"
              value={design.sepia}
              min={0}
              max={45}
              suffix="%"
              onChange={(v) => patchDesign({ sepia: v })}
            />
          </div>
        </div>
      )}

      {/* TAB 6: Effects & Motion */}
      {tab === 'effects' && (
        <div className="space-y-3">
          <ChoiceGroup<UiAnimationStyle>
            title="سرعة وطابع الحركة"
            value={design.animationStyle}
            options={[
              ['smooth', 'سلس'],
              ['bouncy', 'حيوي'],
              ['instant', 'فوري'],
              ['none', 'بدون حركة'],
            ]}
            onChange={(v) => patchDesign({ animationStyle: v })}
          />
          <ChoiceGroup<UiGlowStyle>
            title="نمط التوهج والحدود المضيئة"
            value={design.glowStyle}
            options={[
              ['neon', 'نيون ساطع'],
              ['soft', 'توهج ناعم'],
              ['outline', 'إطار واضح فقط'],
              ['none', 'مطفأ هادئ'],
            ]}
            onChange={(v) => patchDesign({ glowStyle: v })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                ['showCrownIcons', 'إظهار التيجان والرموز الملكية'],
                ['showDecorBorders', 'إظهار الإطارات الزخرفية'],
                ['enable3dTilt', 'تفعيل العمق والميلان 3D'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => patchDesign({ [key]: !design[key] })}
                className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                  design[key]
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                    : 'bg-slate-900 border-white/10 text-slate-400'
                }`}
              >
                {label}: {design[key] ? 'مُفعّل' : 'مُعطل'}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------- Small reusable UI controls inside studio ---------- */

const RangeControl: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, suffix = '', onChange }) => (
  <div className="p-2.5 rounded-xl bg-slate-900 border border-white/10 space-y-1.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-bold text-sky-200">{label}</span>
      <span dir="ltr" className="tabular-nums text-amber-300 font-bold">
        {Number.isInteger(step) ? Math.round(value) : value.toFixed(step < 0.1 ? 2 : 1)}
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
  </div>
);

function ChoiceGroup<T extends string>({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (next: T) => void;
}) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-900 border border-white/10 space-y-1.5">
      <span className="text-[11px] font-bold text-sky-200 block">{title}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
              value === id
                ? 'bg-cyan-500/30 border-cyan-300 text-white'
                : 'bg-slate-950 border-white/10 text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
