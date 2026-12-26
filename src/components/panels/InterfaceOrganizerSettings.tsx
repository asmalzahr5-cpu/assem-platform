import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  Box,
  Check,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  FolderDown,
  Headphones,
  HelpCircle,
  Hexagon,
  Image as ImageIcon,
  LayoutGrid,
  Library,
  Mail,
  MessageCircle,
  Palette,
  Pin,
  RotateCcw,
  Save,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Users,
  Video,
  Phone,
  Wand2,
  X,
} from 'lucide-react';
import type { InterfaceLayout, PanelId } from '../../types';
import {
  ALL_INTERFACE_LAYOUTS,
  DEFAULT_PORTAL_ITEMS,
  INSTANT_ORGANIZER_PRESETS,
  ORGANIZER_FONTS,
  ORGANIZER_PALETTES,
  copyLayoutToAll,
  deleteOrganizerProfile,
  exportOrganizerJson,
  generateSurpriseConfig,
  getLayoutMeta,
  importOrganizerJson,
  loadOrganizerStore,
  patchOrganizerConfig,
  resetAllOrganizerSettings,
  resetLayoutOrganizer,
  resolveEffectiveConfig,
  saveNamedOrganizerProfile,
  saveOrganizerStore,
  subscribeOrganizerStore,
  type BackgroundStyleId,
  type BadgeStyleId,
  type DockPositionId,
  type FontFamilyChoice,
  type HoverEffectId,
  type InterfaceOrganizerStore,
  type InterfaceStyleConfig,
  type LabelPositionId,
  type LabelStyleId,
  type LabelWeightId,
  type MotionStyleId,
  type SearchPositionId,
  type ShadowStyleId,
  type SurfaceStyleId,
  type TextAlignId,
} from '../../utils/interfaceOrganizer';

export function getPortalIcon(id: PanelId) {
  switch (id) {
    case 'social':
      return Users;
    case 'novels':
      return BookOpen;
    case 'library':
      return Library;
    case 'chat':
      return MessageCircle;
    case 'photos':
      return ImageIcon;
    case 'videos':
      return Film;
    case 'vidmate':
      return Compass;
    case 'creative':
      return Wand2;
    case 'scene3d':
      return Box;
    case 'oasis':
      return Headphones;
    case 'files':
      return FolderDown;
    case 'voice':
      return Phone;
    case 'video':
      return Video;
    case 'notifications':
      return Bell;
    case 'messages':
      return Mail;
    case 'settings':
      return Settings;
    case 'mega_hub':
      return Sparkles;
    case 'help':
      return HelpCircle;
    default:
      return Hexagon;
  }
}

interface InterfaceOrganizerSettingsProps {
  currentLayout: InterfaceLayout;
  onSelectLayout: (layout: InterfaceLayout) => void;
  onToast: (msg: string) => void;
  compactHeader?: boolean;
  onClose?: () => void;
}

type OrganizerTab =
  | 'layouts'
  | 'menus'
  | 'geometry'
  | 'labels'
  | 'colors'
  | 'profiles';

export const InterfaceOrganizerSettings: React.FC<
  InterfaceOrganizerSettingsProps
> = ({ currentLayout, onSelectLayout, onToast, compactHeader = false, onClose }) => {
  const [store, setStore] = useState<InterfaceOrganizerStore>(() =>
    loadOrganizerStore()
  );
  const [tab, setTab] = useState<OrganizerTab>('layouts');
  const [profileName, setProfileName] = useState('');
  const [layoutFilter, setLayoutFilter] = useState<
    'all' | 'spatial' | 'grid' | 'creative' | 'classic' | 'static'
  >('all');
  const importRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    return subscribeOrganizerStore((next) => setStore(next));
  }, []);

  const cfg: InterfaceStyleConfig = useMemo(
    () => resolveEffectiveConfig(store, currentLayout),
    [store, currentLayout]
  );

  const layoutMeta = getLayoutMeta(currentLayout);

  const update = (patch: Partial<InterfaceStyleConfig>) => {
    const next = patchOrganizerConfig(currentLayout, patch);
    setStore(next);
  };

  const toggleScopeMode = (mode: 'per_layout' | 'global') => {
    const next: InterfaceOrganizerStore = { ...store, scopeMode: mode };
    saveOrganizerStore(next);
    setStore(next);
    onToast(
      mode === 'per_layout'
        ? `الوضع الحالي: تعديل «${layoutMeta.shortName}» فقط`
        : 'الوضع الحالي: تطبيق التعديلات على جميع الواجهات معاً'
    );
  };

  const handleSurprise = () => {
    const { layout, patch } = generateSurpriseConfig();
    const next = patchOrganizerConfig(layout, patch, 'per_layout');
    setStore(next);
    onSelectLayout(layout);
    onToast(`تم اختيار تصميم مفاجئ جديد: ${getLayoutMeta(layout).name}`);
  };

  const handleExportJson = () => {
    const data = exportOrganizerJson();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem-layouts-backup-${Date.now()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('تم تصدير ملف إعدادات الواجهات بنجاح');
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const ok = importOrganizerJson(text);
      if (ok) {
        setStore(loadOrganizerStore());
        onToast('تم استيراد جميع إعدادات وتصاميم الواجهات بنجاح');
      } else {
        onToast('ملف الإعدادات غير صالح');
      }
    } catch {
      onToast('تعذر قراءة الملف المحدد');
    }
  };

  const moveItem = (panelId: PanelId, dir: -1 | 1) => {
    const order = [...cfg.itemsOrder];
    const idx = order.indexOf(panelId);
    if (idx === -1) return;
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    [order[idx], order[target]] = [order[target], order[idx]];
    update({ itemsOrder: order });
  };

  const toggleHidden = (panelId: PanelId) => {
    const hidden = new Set(cfg.hiddenItemIds);
    if (hidden.has(panelId)) hidden.delete(panelId);
    else hidden.add(panelId);
    update({ hiddenItemIds: Array.from(hidden) });
  };

  const togglePinned = (panelId: PanelId) => {
    const pinned = new Set(cfg.pinnedItemIds);
    if (pinned.has(panelId)) pinned.delete(panelId);
    else pinned.add(panelId);
    update({ pinnedItemIds: Array.from(pinned) });
  };

  const updateCustomLabel = (panelId: PanelId, value: string) => {
    const nextLabels = { ...cfg.customLabels };
    if (!value.trim()) delete nextLabels[panelId];
    else nextLabels[panelId] = value.slice(0, 32);
    update({ customLabels: nextLabels });
  };

  const updateCustomSubtitle = (panelId: PanelId, value: string) => {
    const nextSubs = { ...cfg.customSubtitles };
    if (!value.trim()) delete nextSubs[panelId];
    else nextSubs[panelId] = value.slice(0, 48);
    update({ customSubtitles: nextSubs });
  };

  const orderedItems = useMemo(() => {
    const map = new Map(DEFAULT_PORTAL_ITEMS.map((i) => [i.id, i]));
    return cfg.itemsOrder
      .map((id) => map.get(id))
      .filter((x): x is (typeof DEFAULT_PORTAL_ITEMS)[number] => Boolean(x));
  }, [cfg.itemsOrder]);

  const filteredLayouts = useMemo(() => {
    if (layoutFilter === 'all') return ALL_INTERFACE_LAYOUTS;
    if (layoutFilter === 'static') return ALL_INTERFACE_LAYOUTS.filter((l) => l.defaultStatic);
    return ALL_INTERFACE_LAYOUTS.filter((l) => l.category === layoutFilter);
  }, [layoutFilter]);

  const tabs: Array<{ id: OrganizerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'layouts', label: 'الواجهات (14)', icon: LayoutGrid },
    { id: 'menus', label: 'ترتيب القوائم', icon: SlidersHorizontal },
    { id: 'geometry', label: 'الشكل والمادة والحركة', icon: Hexagon },
    { id: 'labels', label: 'الخطوط والأسماء', icon: Type },
    { id: 'colors', label: 'الألوان والخلفيات', icon: Palette },
    { id: 'profiles', label: 'الأنماط والنسخ', icon: Save },
  ];

  const renderRange = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    onChange: (v: number) => void
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-200 font-bold">{label}</span>
        <span className="text-cyan-300 font-mono tabular-nums">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan-400 cursor-pointer"
      />
    </div>
  );

  return (
    <div
      dir="rtl"
      className="rounded-2xl border border-cyan-400/35 bg-slate-950/92 p-3.5 sm:p-4 space-y-4 text-right"
    >
      <input
        ref={importRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={(e) => void handleImportJsonFile(e)}
      />

      {/* Header + Scope Toggle + Surprise Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-cyan-300 shrink-0" />
            <h4 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
              {compactHeader
                ? 'إعدادات وتنظيم الواجهة الحالية'
                : 'منظّم الواجهات والقوائم الشامل (14 واجهة مختلفة كلياً)'}
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            الواجهة النشطة: <span className="text-amber-300 font-bold">{layoutMeta.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleSurprise}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-l from-fuchsia-500/30 to-cyan-500/30 border border-fuchsia-300/60 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>فاجئني بتصميم</span>
          </button>

          <div className="inline-flex rounded-xl border border-white/10 bg-slate-900 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => toggleScopeMode('per_layout')}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                store.scopeMode === 'per_layout'
                  ? 'bg-cyan-500/30 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              هذه الواجهة
            </button>
            <button
              type="button"
              onClick={() => toggleScopeMode('global')}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                store.scopeMode === 'global'
                  ? 'bg-amber-500/30 text-amber-100'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              الكل
            </button>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة التنظيم"
              className="w-8 h-8 rounded-xl bg-slate-900 border border-white/15 hover:border-rose-400/60 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                active
                  ? 'bg-cyan-500/25 border-cyan-300 text-white'
                  : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: 14 Interface Layouts */}
      {tab === 'layouts' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'الكل (14)'],
                ['static', 'الساكنة الهادئة (6)'],
                ['spatial', 'فضائية وحرة'],
                ['grid', 'شبكية ومنظمة'],
                ['creative', 'إبداعية ومتموجة'],
                ['classic', 'عاصم الكلاسيكية'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setLayoutFilter(k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  layoutFilter === k
                    ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredLayouts.map((l) => {
              const active = currentLayout === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onSelectLayout(l.id);
                    onToast(`تم تفعيل: ${l.name}`);
                  }}
                  className={`p-3 rounded-xl border text-right space-y-1.5 cursor-pointer transition-all ${
                    active
                      ? 'bg-slate-900 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                      : 'bg-slate-900/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border"
                      style={{
                        borderColor: l.accent,
                        backgroundColor: `${l.accent}22`,
                        color: l.accent,
                      }}
                    >
                      {l.id === 'hex_float' ? (
                        <Hexagon className="w-4 h-4" />
                      ) : l.id === 'orbit_solar' || l.id === 'spiral_galaxy' ? (
                        <Sparkles className="w-4 h-4" />
                      ) : (
                        <LayoutGrid className="w-4 h-4" />
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">
                        {l.defaultStatic ? 'ساكنة' : l.isLauncher ? 'متحركة' : 'كاملة'}
                      </span>
                      {active && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                    </div>
                  </div>
                  <p className="font-display font-extrabold text-xs text-white">
                    {l.name}
                  </p>
                  <p className="text-[10.5px] text-slate-300 leading-relaxed">
                    {l.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Menu Order, Visibility, Pinning & Custom Renaming */}
      {tab === 'menus' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-300">
              رتّب الأقسام، أخفِ أو أظهر أي عنصر، ثبّته في الشريط السريع، أو غيّر اسمه ووصفه بحرية كاملة.
            </p>
            <button
              type="button"
              onClick={() => {
                update({
                  itemsOrder: DEFAULT_PORTAL_ITEMS.map((i) => i.id),
                  hiddenItemIds: [],
                  customLabels: {},
                  customSubtitles: {},
                });
                onToast('تمت إعادة ترتيب وأسماء القوائم للوضع الافتراضي');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 hover:border-cyan-300/60 text-[11px] font-bold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إعادة الترتيب</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[360px] overflow-y-auto cosmic-scroll pr-1">
            {orderedItems.map((item, idx) => {
              const Icon = getPortalIcon(item.id);
              const isHidden = cfg.hiddenItemIds.includes(item.id);
              const isPinned = cfg.pinnedItemIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-2 transition-opacity ${
                    isHidden
                      ? 'bg-slate-900/35 border-white/5 opacity-60'
                      : 'bg-slate-900/80 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 w-5 text-center">
                      {idx + 1}
                    </span>
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${item.color}22`,
                        color: item.color,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0">
                    <input
                      type="text"
                      value={cfg.customLabels[item.id] ?? ''}
                      onChange={(e) => updateCustomLabel(item.id, e.target.value)}
                      placeholder={item.defaultLabel}
                      aria-label={`اسم ${item.defaultLabel}`}
                      className="bg-slate-950/85 border border-white/10 focus:border-cyan-400/60 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none"
                    />
                    <input
                      type="text"
                      value={cfg.customSubtitles[item.id] ?? ''}
                      onChange={(e) => updateCustomSubtitle(item.id, e.target.value)}
                      placeholder={item.defaultSubtitle}
                      aria-label={`وصف ${item.defaultLabel}`}
                      className="bg-slate-950/65 border border-white/10 focus:border-cyan-400/60 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-500 outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1 shrink-0 justify-end">
                    <button
                      type="button"
                      onClick={() => moveItem(item.id, -1)}
                      disabled={idx === 0}
                      title="تحريك لأعلى"
                      className="w-7 h-7 rounded-lg bg-slate-950 border border-white/10 text-slate-300 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(item.id, 1)}
                      disabled={idx === orderedItems.length - 1}
                      title="تحريك لأسفل"
                      className="w-7 h-7 rounded-lg bg-slate-950 border border-white/10 text-slate-300 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinned(item.id)}
                      title={isPinned ? 'إلغاء التثبيت' : 'تثبيت في الشريط السريع'}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                        isPinned
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleHidden(item.id)}
                      title={isHidden ? 'إظهار' : 'إخفاء'}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                        isHidden
                          ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                          : 'bg-slate-950 border-white/10 text-emerald-300 hover:text-white'
                      }`}
                    >
                      {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Geometry, Material Surface, Shadow & Motion */}
      {tab === 'geometry' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-sky-200">نوع خامة الأسطح والأشكال</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['glass', 'زجاجي شفاف'],
                  ['solid_flat', 'صلب مسطّح'],
                  ['gradient', 'تدرّج حيوي'],
                  ['wireframe', 'هندسي مفرّغ'],
                  ['metallic_gold', 'معدني ذهبي'],
                ] as [SurfaceStyleId, string][]
              ).map(([s, lbl]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => update({ surfaceStyle: s })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    cfg.surfaceStyle === s
                      ? 'bg-cyan-500/25 border-cyan-300 text-white'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-sky-200">نمط الظل والعمق</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['none', 'بدون ظل'],
                  ['soft', 'ناعم'],
                  ['deep', 'عميق ثلاثي'],
                  ['neon', 'توهّج نيون'],
                ] as [ShadowStyleId, string][]
              ).map(([s, lbl]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => update({ shadowStyle: s })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    cfg.shadowStyle === s
                      ? 'bg-amber-500/25 border-amber-300 text-white'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
            {renderRange('حجم الأشكال والأيقونات', cfg.shapeScale, 0.65, 1.45, 0.05, '×', (v) =>
              update({ shapeScale: v })
            )}
            {renderRange('المسافة بين الأشكال', cfg.gapPx, 6, 48, 2, 'px', (v) =>
              update({ gapPx: v })
            )}
            {renderRange('سماكة الإطار الخارجي', cfg.borderWidth, 0, 5, 0.5, 'px', (v) =>
              update({ borderWidth: v })
            )}
            {renderRange('استدارة الحواف', cfg.borderRadiusPct, 0, 50, 2, '%', (v) =>
              update({ borderRadiusPct: v })
            )}
            {renderRange('زاوية ميل الأشكال', cfg.rotationDeg, -35, 35, 1, '°', (v) =>
              update({ rotationDeg: v })
            )}
            {renderRange('ضبابية الزجاج الخلفي', cfg.glassBlur, 0, 28, 1, 'px', (v) =>
              update({ glassBlur: v })
            )}
            {renderRange('شفافية الأسطح', cfg.surfaceOpacity, 15, 100, 1, '%', (v) =>
              update({ surfaceOpacity: v })
            )}
            {renderRange('العمق ثلاثي الأبعاد', cfg.perspectiveDepth, 400, 1600, 50, 'px', (v) =>
              update({ perspectiveDepth: v })
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-sky-200">نمط الحركة والطفو</p>
              <button
                type="button"
                onClick={() => update({ motionStyle: 'still' })}
                className="text-[11px] font-bold text-emerald-300 hover:underline cursor-pointer"
              >
                إيقاف الحركة (وضع ساكن)
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['still', 'ثابت ساكن'],
                  ['float', 'طفو هادئ'],
                  ['pulse', 'نبض ضوئي'],
                  ['sway', 'تأرجح جانبي'],
                  ['spin_slow', 'دوران بطيء'],
                ] as [MotionStyleId, string][]
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => update({ motionStyle: m })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    cfg.motionStyle === m
                      ? 'bg-purple-500/25 border-purple-300 text-white'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {renderRange('سرعة الحركة', cfg.motionSpeed, 0.3, 2.8, 0.1, '×', (v) =>
              update({ motionSpeed: v })
            )}
            {renderRange('مدى ارتفاع الطفو', cfg.motionAmplitude, 0, 24, 1, 'px', (v) =>
              update({ motionAmplitude: v })
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-sky-200">تأثير اللمس أو التمرير</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['lift', 'ارتفاع لأعلى'],
                  ['zoom', 'تكبير ناعم'],
                  ['tilt', 'ميلان 3D'],
                  ['glow_burst', 'سطوع وتوهج'],
                  ['none', 'بدون'],
                ] as [HoverEffectId, string][]
              ).map(([h, lbl]) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => update({ hoverEffect: h })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    cfg.hoverEffect === h
                      ? 'bg-emerald-500/25 border-emerald-300 text-white'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
              <span className="text-xs font-bold text-slate-200">صوت نقرة لطيف عند الضغط</span>
              <input
                type="checkbox"
                checked={cfg.tapFeedbackSound}
                onChange={(e) => update({ tapFeedbackSound: e.target.checked })}
                className="accent-cyan-400 w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
              <span className="text-xs font-bold text-slate-200">إظهار خطوط الربط والمسارات الهندسية</span>
              <input
                type="checkbox"
                checked={cfg.showConnections}
                onChange={(e) => update({ showConnections: e.target.checked })}
                className="accent-cyan-400 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 4: Fonts, Labels, Alignment, Icons, Search & Dock */}
      {tab === 'labels' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-sky-200">نوع الخط العربي للواجهة</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ORGANIZER_FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => update({ fontFamily: f.id as FontFamilyChoice })}
                  style={{ fontFamily: `'${f.id}', 'Cairo', sans-serif` }}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer truncate ${
                    cfg.fontFamily === f.id
                      ? 'bg-cyan-500/25 border-cyan-300 text-white'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
            {(
              [
                ['showLabels', 'إظهار الأسماء لكل شكل'],
                ['showSubtitles', 'إظهار الوصف المختصر أسفل الاسم'],
                ['showIndexNumbers', 'إظهار الأرقام التسلسلية (01، 02...)'],
                ['showIcons', 'إظهار الأيقونات داخل الأشكال'],
                ['showBadges', 'إظهار شارات التنبيهات غير المقروءة'],
                ['showHeaderGreeting', 'إظهار الاسم والترحيب العلوي'],
                ['showHeaderClock', 'إظهار الساعة'],
                ['showHeaderDate', 'إظهار التاريخ'],
                ['showHeaderMemberStats', 'إظهار عداد الأعضاء القدماء والمتصلين'],
                ['dockShowLabels', 'إظهار الأسماء في الشريط السريع'],
              ] as [keyof InterfaceStyleConfig, string][]
            ).map(([key, lbl]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-200">{lbl}</span>
                <input
                  type="checkbox"
                  checked={Boolean(cfg[key])}
                  onChange={(e) => update({ [key]: e.target.checked })}
                  className="accent-cyan-400 w-4 h-4 cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {renderRange('حجم خط الأسماء', cfg.labelSize, 10, 22, 1, 'px', (v) =>
              update({ labelSize: v })
            )}
            {renderRange('حجم الأيقونات', cfg.iconScale, 0.65, 1.5, 0.05, '×', (v) =>
              update({ iconScale: v })
            )}
            {renderRange('عدد أيقونات الشريط السريع', cfg.dockMaxItems, 3, 8, 1, '', (v) =>
              update({ dockMaxItems: v })
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-sky-200">موضع الاسم</p>
              <div className="flex flex-wrap gap-1">
                {([['below', 'تحت'], ['inside', 'داخل'], ['above', 'فوق']] as [LabelPositionId, string][]).map(([pos, lbl]) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => update({ labelPosition: pos })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      cfg.labelPosition === pos
                        ? 'bg-cyan-500/25 border-cyan-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-sky-200">محاذاة النص</p>
              <div className="flex flex-wrap gap-1">
                {([['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']] as [TextAlignId, string][]).map(([a, lbl]) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => update({ textAlign: a })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      cfg.textAlign === a
                        ? 'bg-amber-500/25 border-amber-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-sky-200">وزن الخط</p>
              <div className="flex flex-wrap gap-1">
                {([['normal', 'عادي'], ['bold', 'عريض'], ['black', 'سميك']] as [LabelWeightId, string][]).map(([w, lbl]) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => update({ labelWeight: w })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      cfg.labelWeight === w
                        ? 'bg-purple-500/25 border-purple-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-sky-200">موقع البحث</p>
              <div className="flex flex-wrap gap-1">
                {([['top', 'أعلى'], ['bottom', 'أسفل'], ['hidden', 'مخفي']] as [SearchPositionId, string][]).map(([p, lbl]) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => update({ searchPosition: p })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      cfg.searchPosition === p
                        ? 'bg-emerald-500/25 border-emerald-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-sky-200">الشريط السريع</p>
              <div className="flex flex-wrap gap-1">
                {([['bottom', 'أسفل'], ['top', 'أعلى'], ['hidden', 'مخفي']] as [DockPositionId, string][]).map(([p, lbl]) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => update({ dockPosition: p })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      cfg.dockPosition === p
                        ? 'bg-emerald-500/25 border-emerald-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-sky-200">تنسيق الاسم والشارة</p>
              <div className="flex flex-wrap gap-1">
                {([['plain', 'نظيف'], ['surface', 'بخلفية'], ['glow', 'متوهج'], ['underline', 'بخط']] as [LabelStyleId, string][]).map(([s, lbl]) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => update({ labelStyle: s })}
                    className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                      cfg.labelStyle === s
                        ? 'bg-cyan-500/25 border-cyan-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
                {([['number', 'رقم'], ['dot', 'نقطة'], ['ring', 'حلقة']] as [BadgeStyleId, string][]).map(([b, lbl]) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => update({ badgeStyle: b })}
                    className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                      cfg.badgeStyle === b
                        ? 'bg-rose-500/25 border-rose-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Colors, 12 Palettes & 8 Backgrounds */}
      {tab === 'colors' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-sky-200">لوحات الألوان الجاهزة (12 لوحة)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
              {ORGANIZER_PALETTES.map((pal) => {
                const active = cfg.paletteId === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() =>
                      update({
                        paletteId: pal.id,
                        primaryColor: pal.primary,
                        secondaryColor: pal.secondary,
                        borderColor: pal.border,
                        labelColor: pal.label,
                        surfaceColor: pal.surface,
                      })
                    }
                    className={`p-2 rounded-xl border text-right space-y-1.5 cursor-pointer transition-all ${
                      active
                        ? 'border-amber-300 bg-slate-900'
                        : 'border-white/10 bg-slate-900/60 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: pal.primary }} />
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: pal.secondary }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: pal.surface }} />
                    </div>
                    <p className="text-[10px] font-bold text-white truncate">{pal.name}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-white/10">
            {(
              [
                ['primaryColor', 'الأساسي'],
                ['secondaryColor', 'الثانوي'],
                ['borderColor', 'الإطار'],
                ['labelColor', 'الأسماء'],
                ['surfaceColor', 'السطح'],
              ] as [keyof InterfaceStyleConfig, string][]
            ).map(([k, lbl]) => (
              <label
                key={k}
                className="flex flex-col gap-1 p-2 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer"
              >
                <span className="text-[10px] font-bold text-slate-300">{lbl}</span>
                <input
                  type="color"
                  value={String(cfg[k])}
                  onChange={(e) =>
                    update({
                      paletteId: 'custom',
                      [k]: e.target.value,
                    })
                  }
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </label>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <p className="text-xs font-bold text-sky-200">خلفية الشاشة الرئيسية (8 خامات)</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['starfield', 'نجوم وفضاء'],
                  ['aurora', 'شفق قطبي'],
                  ['hex_mesh', 'شبكة سداسية'],
                  ['radial_glow', 'إشعاع مركزي'],
                  ['matrix_lines', 'خطوط هندسية'],
                  ['dot_paper', 'ورق منقط هادئ'],
                  ['sunset_mist', 'ضباب شفق'],
                  ['solid_dark', 'داكن صافي'],
                ] as [BackgroundStyleId, string][]
              ).map(([bg, lbl]) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => update({ bgStyle: bg })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    cfg.bgStyle === bg
                      ? 'bg-cyan-500/25 border-cyan-300 text-white'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {renderRange('قوة التوهج والإضاءة', cfg.glowIntensity, 0, 100, 5, '%', (v) =>
              update({ glowIntensity: v })
            )}
            {renderRange('تعتيم الأطراف', cfg.vignetteIntensity, 0, 100, 5, '%', (v) =>
              update({ vignetteIntensity: v })
            )}
          </div>

          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">إظهار هالات الإضاءة الخلفية العائمة</span>
            <input
              type="checkbox"
              checked={cfg.showOrbs}
              onChange={(e) => update({ showOrbs: e.target.checked })}
              className="accent-cyan-400 w-4 h-4 cursor-pointer"
            />
          </label>
        </div>
      )}

      {/* TAB 6: Presets, Save/Load Profiles, Export/Import JSON & Reset */}
      {tab === 'profiles' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-sky-200">أنماط احترافية بضغطة واحدة</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {INSTANT_ORGANIZER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    update(preset.patch);
                    onToast(`تم تطبيق نمط «${preset.name}»`);
                  }}
                  className="p-3 rounded-xl border border-white/10 hover:border-amber-300/70 bg-slate-900/80 text-right space-y-1 cursor-pointer transition-colors"
                >
                  <p className="font-display font-extrabold text-xs text-white">{preset.name}</p>
                  <p className="text-[10.5px] text-slate-300">{preset.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <p className="text-xs font-bold text-sky-200">حفظ إعداداتك الحالية كملف دائم</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="مثال: تصميمي السداسي الذهبي"
                className="flex-1 bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const next = saveNamedOrganizerProfile(
                    profileName || `نمط ${layoutMeta.shortName}`,
                    currentLayout
                  );
                  setStore(next);
                  setProfileName('');
                  onToast('تم حفظ ملف الإعدادات المخصص بأمان');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ النمط</span>
              </button>
            </div>

            {store.savedProfiles.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {store.savedProfiles.map((prof) => (
                  <div
                    key={prof.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/75 border border-white/10"
                  >
                    <p className="text-xs font-bold text-white truncate">{prof.name}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          update(prof.config);
                          onToast(`تم تطبيق «${prof.name}»`);
                        }}
                        className="px-3 py-1 rounded-lg bg-cyan-500/25 border border-cyan-300/60 text-cyan-100 text-[11px] font-bold cursor-pointer"
                      >
                        تطبيق
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = deleteOrganizerProfile(prof.id);
                          setStore(next);
                          onToast('تم حذف النمط المحفوظ');
                        }}
                        aria-label="حذف النمط"
                        className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير نسخة احتياطية</span>
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-purple-500/20 border border-purple-400/50 text-purple-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>استيراد ملف إعدادات</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = copyLayoutToAll(currentLayout);
                setStore(next);
                onToast('تم نسخ إعدادات هذه الواجهة إلى جميع الواجهات بنجاح');
              }}
              className="px-3.5 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>تطبيق على جميع الواجهات</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = resetLayoutOrganizer(currentLayout);
                setStore(next);
                onToast(`تمت إعادة ضبط «${layoutMeta.shortName}»`);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ضبط هذه الواجهة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = resetAllOrganizerSettings();
                setStore(next);
                onToast('تمت إعادة ضبط جميع الواجهات للوضع الافتراضي');
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ضبط الكل</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
