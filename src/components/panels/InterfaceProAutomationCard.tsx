import React, { useRef, useState } from 'react';
import {
  Clock,
  Download,
  Home,
  Moon,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import type { AppSettings } from '../../types';
import {
  INTERFACE_ONE_CLICK_PRESETS,
  loadInterfaceAutomation,
  resolveScheduledMood,
  saveInterfaceAutomation,
  type IndependentLayoutKey,
  type InterfaceAutomationStore,
} from '../../utils/experienceProStore';

interface InterfaceProAutomationCardProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToast: (msg: string) => void;
}

const LAYOUT_LABELS: Record<IndependentLayoutKey, string> = {
  cosmic: 'الواجهة الكونية',
  facebook: 'واجهة فيسبوك',
  whatsapp: 'واجهة واتساب',
};

export const InterfaceProAutomationCard: React.FC<InterfaceProAutomationCardProps> = ({
  settings,
  onUpdateSettings,
  onToast,
}) => {
  const [auto, setAuto] = useState<InterfaceAutomationStore>(() => loadInterfaceAutomation());
  const [activeLayoutCfg, setActiveLayoutCfg] = useState<IndependentLayoutKey>('cosmic');
  const importRef = useRef<HTMLInputElement | null>(null);

  const updateAuto = (next: InterfaceAutomationStore) => {
    setAuto(next);
    saveInterfaceAutomation(next);
  };

  const applyOneClickPreset = (presetId: string) => {
    const p = INTERFACE_ONE_CLICK_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    onUpdateSettings({
      accentPalette: p.accentPalette,
      glassOpacity: p.glassOpacity,
      uiScalePercent: p.uiScalePercent,
      panelTilt3d: p.panelTilt3d,
      calmMotionMode: p.calmMotionMode,
      highContrastMode: p.highContrastMode,
      uiUltraSmoothLiteMode: p.uiUltraSmoothLiteMode,
    });
    onToast(`تم تطبيق قالب الواجهة: ${p.label} ${p.emoji}`);
  };

  const handleExportDesign = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      appDesign: {
        accentPalette: settings.accentPalette,
        interfaceLayout: settings.interfaceLayout,
        glassOpacity: settings.glassOpacity,
        uiScalePercent: settings.uiScalePercent,
        panelTilt3d: settings.panelTilt3d,
        calmMotionMode: settings.calmMotionMode,
        highContrastMode: settings.highContrastMode,
        uiUltraSmoothLiteMode: settings.uiUltraSmoothLiteMode,
        appStartPanel: settings.appStartPanel,
        uiIdleDimMinutes: settings.uiIdleDimMinutes,
      },
      automation: auto,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem-interface-design-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onToast('تم تصدير ملف تصميم الواجهة بنجاح');
  };

  const handleImportDesign = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        appDesign?: Partial<AppSettings>;
        automation?: InterfaceAutomationStore;
      };
      if (parsed.appDesign) onUpdateSettings(parsed.appDesign);
      if (parsed.automation) updateAuto({ ...auto, ...parsed.automation });
      onToast('تم استيراد تصميم الواجهة وتطبيقه فوراً!');
    } catch {
      onToast('ملف التصميم غير صالح — يرجى اختيار ملف JSON صحيح');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  const layoutCfg = auto.perLayout[activeLayoutCfg];
  const scheduledMood = resolveScheduledMood(auto.autoSchedule);
  const moodLabel =
    scheduledMood === 'day'
      ? 'نهاري نشط ☀️'
      : scheduledMood === 'evening'
      ? 'مسائي هادئ 🌇'
      : 'ليلي عميق 🌙';

  return (
    <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-violet-950/55 to-slate-950 border border-violet-400/35 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <h4 className="font-display font-black text-sm text-violet-200 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-300" />
            أتمتة الواجهات والقوالب الجاهزة والإعدادات المستقلة
          </h4>
          <p className="text-[11px] text-slate-300">
            قوالب بنقرة واحدة، مؤقت نهاري/ليلي تلقائي، صفحة البداية، وتخصيص مستقل لكل واجهة
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportDesign(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportDesign}
            className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير التصميم
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            استيراد
          </button>
        </div>
      </div>

      {/* 1. One-Click Ready Theme Presets */}
      <div className="space-y-2">
        <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-amber-300" />
          قوالب تصميم جاهزة بنقرة واحدة
        </span>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {INTERFACE_ONE_CLICK_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyOneClickPreset(p.id)}
              className="rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/15 hover:border-violet-400/50 p-3 text-right transition-all cursor-pointer space-y-1"
            >
              <p className="text-xs font-black text-white">
                {p.emoji} {p.label}
              </p>
              <p className="text-[10.5px] text-slate-300 leading-snug">{p.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Auto Day/Night Scheduler + Start Page + Idle Dim */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              {scheduledMood === 'day' ? (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-cyan-300" />
              )}
              جدولة المظهر التلقائي
            </span>
            <input
              type="checkbox"
              checked={auto.autoSchedule.enabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                updateAuto({
                  ...auto,
                  autoSchedule: { ...auto.autoSchedule, enabled },
                });
                onToast(enabled ? 'تم تفعيل تبديل المظهر حسب وقت اليوم' : 'تم إيقاف الجدولة التلقائية');
              }}
              className="w-4 h-4 accent-violet-400 cursor-pointer"
            />
          </label>
          <p className="text-[10.5px] text-slate-300">الفترة الحالية: {moodLabel}</p>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <label className="block">
              <span className="text-slate-400">صباح</span>
              <input
                type="number"
                min={4}
                max={12}
                value={auto.autoSchedule.dayStartHour}
                onChange={(e) =>
                  updateAuto({
                    ...auto,
                    autoSchedule: {
                      ...auto.autoSchedule,
                      dayStartHour: Number(e.target.value) || 7,
                    },
                  })
                }
                className="w-full rounded-lg bg-slate-950 border border-white/15 px-1.5 py-1 text-white"
              />
            </label>
            <label className="block">
              <span className="text-slate-400">مساء</span>
              <input
                type="number"
                min={15}
                max={21}
                value={auto.autoSchedule.eveningStartHour}
                onChange={(e) =>
                  updateAuto({
                    ...auto,
                    autoSchedule: {
                      ...auto.autoSchedule,
                      eveningStartHour: Number(e.target.value) || 18,
                    },
                  })
                }
                className="w-full rounded-lg bg-slate-950 border border-white/15 px-1.5 py-1 text-white"
              />
            </label>
            <label className="block">
              <span className="text-slate-400">نوم</span>
              <input
                type="number"
                min={20}
                max={23}
                value={auto.autoSchedule.bedtimeStartHour}
                onChange={(e) =>
                  updateAuto({
                    ...auto,
                    autoSchedule: {
                      ...auto.autoSchedule,
                      bedtimeStartHour: Number(e.target.value) || 22,
                    },
                  })
                }
                className="w-full rounded-lg bg-slate-950 border border-white/15 px-1.5 py-1 text-white"
              />
            </label>
          </div>
        </div>

        <label className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2 block">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <Home className="w-3.5 h-3.5 text-emerald-300" />
            صفحة البداية عند فتح التطبيق
          </span>
          <select
            value={settings.appStartPanel ?? 'default'}
            onChange={(e) => {
              const v = e.target.value as AppSettings['appStartPanel'];
              onUpdateSettings({ appStartPanel: v });
              onToast('تم تحديث صفحة البداية بنجاح');
            }}
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
          >
            <option value="default">الافتراضية (الرئيسية)</option>
            <option value="novels">الروايات والكتب</option>
            <option value="social">المجتمع والمنشورات</option>
            <option value="chat">المحادثات الخاصة</option>
            <option value="oasis">الواحة والاقتباسات</option>
            <option value="mega_hub">الريلز والبث المباشر</option>
            <option value="library">المكتبة</option>
          </select>
          <p className="text-[10px] text-slate-400">
            يُفتح هذا القسم تلقائياً فور دخولك للمنصة.
          </p>
        </label>

        <label className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2 block">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            تعتيم الشاشة عند الخمول
          </span>
          <select
            value={settings.uiIdleDimMinutes ?? 0}
            onChange={(e) => {
              const val = Number(e.target.value) as 0 | 2 | 5 | 15;
              onUpdateSettings({ uiIdleDimMinutes: val });
              onToast(val === 0 ? 'تم إيقاف تعتيم الخمول' : `سيُعتّم العرض بعد ${val} دقيقة خمول`);
            }}
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
          >
            <option value={0}>معطّل</option>
            <option value={2}>بعد دقيقتين</option>
            <option value={5}>بعد 5 دقائق</option>
            <option value={15}>بعد 15 دقيقة</option>
          </select>
          <p className="text-[10px] text-slate-400">
            يحفظ البطارية ويحمي خصوصيتك عند ترك الجهاز.
          </p>
        </label>
      </div>

      {/* 3. Independent Per-Layout Customization */}
      <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
            إعدادات مستقلة لكل واجهة
          </span>
          <div className="flex items-center gap-1">
            {(['cosmic', 'facebook', 'whatsapp'] as IndependentLayoutKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveLayoutCfg(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  activeLayoutCfg === key
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-950 text-slate-300 hover:text-white'
                }`}
              >
                {LAYOUT_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">شفافية الزجاج</span>
              <span className="text-cyan-300 tabular-nums">{layoutCfg.glassOpacity}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={100}
              value={layoutCfg.glassOpacity}
              onChange={(e) => {
                const v = Number(e.target.value);
                updateAuto({
                  ...auto,
                  perLayout: {
                    ...auto.perLayout,
                    [activeLayoutCfg]: { ...layoutCfg, glassOpacity: v },
                  },
                });
                onUpdateSettings({ glassOpacity: v });
              }}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">استدارة الزوايا</span>
              <span className="text-amber-300 tabular-nums">{layoutCfg.borderRadiusPx}px</span>
            </div>
            <input
              type="range"
              min={6}
              max={28}
              value={layoutCfg.borderRadiusPx}
              onChange={(e) => {
                const v = Number(e.target.value);
                updateAuto({
                  ...auto,
                  perLayout: {
                    ...auto.perLayout,
                    [activeLayoutCfg]: { ...layoutCfg, borderRadiusPx: v },
                  },
                });
                document.documentElement.style.setProperty('--app-card-radius', `${v}px`);
              }}
              className="w-full accent-amber-400"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">مقياس الخط</span>
              <span className="text-violet-300 tabular-nums">{layoutCfg.fontScalePercent}%</span>
            </div>
            <input
              type="range"
              min={90}
              max={120}
              step={10}
              value={layoutCfg.fontScalePercent}
              onChange={(e) => {
                const raw = Number(e.target.value);
                const v: 90 | 100 | 110 | 120 =
                  raw <= 90 ? 90 : raw <= 100 ? 100 : raw <= 110 ? 110 : 120;
                updateAuto({
                  ...auto,
                  perLayout: {
                    ...auto.perLayout,
                    [activeLayoutCfg]: { ...layoutCfg, fontScalePercent: v },
                  },
                });
                onUpdateSettings({ uiScalePercent: v });
              }}
              className="w-full accent-violet-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
          <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-2 cursor-pointer">
            <span className="text-slate-200 font-bold">عرض أيقونات فقط بالشريط</span>
            <input
              type="checkbox"
              checked={auto.iconOnlyNav}
              onChange={(e) => {
                const iconOnlyNav = e.target.checked;
                updateAuto({ ...auto, iconOnlyNav, showNavLabels: !iconOnlyNav });
                document.documentElement.dataset.navIconOnly = iconOnlyNav ? '1' : '0';
                onToast(iconOnlyNav ? 'تم تفعيل وضع الأيقونات فقط' : 'تم إظهار أسماء الأقسام');
              }}
              className="w-4 h-4 accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-2 cursor-pointer">
            <span className="text-slate-200 font-bold">إيماءة السحب للرجوع</span>
            <input
              type="checkbox"
              checked={auto.swipeBackEnabled}
              onChange={(e) => {
                updateAuto({ ...auto, swipeBackEnabled: e.target.checked });
                onUpdateSettings({ uiSwipeBackEnabled: e.target.checked });
              }}
              className="w-4 h-4 accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-2 cursor-pointer">
            <span className="text-slate-200 font-bold">اختصارات الضغط المطوّل</span>
            <input
              type="checkbox"
              checked={auto.longPressShortcuts}
              onChange={(e) => {
                updateAuto({ ...auto, longPressShortcuts: e.target.checked });
                onUpdateSettings({ uiLongPressMenusEnabled: e.target.checked });
              }}
              className="w-4 h-4 accent-cyan-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
