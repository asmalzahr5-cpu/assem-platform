import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Hexagon,
  LayoutGrid,
  Lock,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import type { AppSettings, InterfaceLayout, PanelId } from '../../types';
import { UserAvatar } from '../Artwork';
import { PWAInstallButton } from '../PWAInstallButton';
import {
  ALL_INTERFACE_LAYOUTS,
  DEFAULT_PORTAL_ITEMS,
  getLayoutMeta,
  hexToRgba,
  loadOrganizerStore,
  patchOrganizerConfig,
  playLauncherTapChime,
  resolveEffectiveConfig,
  subscribeOrganizerStore,
  type InterfaceOrganizerStore,
  type InterfaceStyleConfig,
} from '../../utils/interfaceOrganizer';
import {
  InterfaceOrganizerSettings,
  getPortalIcon,
} from '../panels/InterfaceOrganizerSettings';

interface MultiInterfaceLauncherProps {
  layout: InterfaceLayout;
  settings: AppSettings;
  unreadNotifs: number;
  unreadDirectCount: number;
  unreadMessagesCount: number;
  novelsCount: number;
  postsCount: number;
  registeredUsersCount: number;
  onlineUsersCount: number;
  onOpenPanel: (panelId: PanelId, sourceEl?: HTMLElement | null) => void;
  onSelectLayout: (layout: InterfaceLayout) => void;
  onLockApp: () => void;
  onOpenCommandPalette: () => void;
  onToast: (msg: string) => void;
}

interface ResolvedPortalItem {
  id: PanelId;
  index: number;
  label: string;
  subtitle: string;
  color: string;
  badgeCount: number;
  pinned: boolean;
  statText?: string;
}

const HEX_CLIP =
  'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)';
const OCT_CLIP =
  'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)';

const METRO_SOLID_COLORS: Record<string, string> = {
  social: '#0284c7',
  novels: '#7c3aed',
  library: '#d97706',
  chat: '#059669',
  photos: '#db2777',
  videos: '#e11d48',
  vidmate: '#dc2626',
  creative: '#0d9488',
  scene3d: '#4f46e5',
  oasis: '#16a34a',
  files: '#2563eb',
  voice: '#0891b2',
  video: '#9333ea',
  notifications: '#ca8a04',
  messages: '#6366f1',
  settings: '#475569',
  help: '#0369a1',
};

export const MultiInterfaceLauncher: React.FC<MultiInterfaceLauncherProps> = ({
  layout,
  settings,
  unreadNotifs,
  unreadDirectCount,
  unreadMessagesCount,
  novelsCount,
  postsCount,
  registeredUsersCount,
  onlineUsersCount,
  onOpenPanel,
  onSelectLayout,
  onLockApp,
  onOpenCommandPalette,
  onToast,
}) => {
  const [store, setStore] = useState<InterfaceOrganizerStore>(() =>
    loadOrganizerStore()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    })
  );
  const dateText = useMemo(
    () =>
      new Date().toLocaleDateString('ar-SA', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
    []
  );

  useEffect(() => {
    return subscribeOrganizerStore((next) => setStore(next));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('ar-SA', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const cfg: InterfaceStyleConfig = useMemo(
    () => resolveEffectiveConfig(store, layout),
    [store, layout]
  );

  const layoutMeta = getLayoutMeta(layout);

  const allResolvedItems = useMemo<ResolvedPortalItem[]>(() => {
    const defMap = new Map(DEFAULT_PORTAL_ITEMS.map((i) => [i.id, i]));
    const pinnedSet = new Set(cfg.pinnedItemIds);
    const hiddenSet = new Set(cfg.hiddenItemIds);
    const q = searchQuery.trim().toLowerCase();

    return cfg.itemsOrder
      .map((id) => defMap.get(id))
      .filter((x): x is (typeof DEFAULT_PORTAL_ITEMS)[number] => Boolean(x))
      .filter((item) => !hiddenSet.has(item.id))
      .map((item, idx) => {
        const label = (cfg.customLabels[item.id] || item.defaultLabel).trim();
        let subtitle = (cfg.customSubtitles[item.id] || item.defaultSubtitle).trim();
        let statText: string | undefined;
        if (item.id === 'novels') {
          statText = `${novelsCount}`;
          if (!cfg.customSubtitles[item.id]) subtitle = `${novelsCount} رواية وكتاب`;
        } else if (item.id === 'social') {
          statText = `${postsCount}`;
          if (!cfg.customSubtitles[item.id]) subtitle = `${postsCount} منشور وتفاعل`;
        } else if (item.id === 'chat') {
          statText = `${registeredUsersCount}`;
          if (!cfg.customSubtitles[item.id]) {
            subtitle = `${registeredUsersCount} عضو • ${onlineUsersCount} متصل`;
          }
        }
        let badgeCount = 0;
        if (item.id === 'notifications') badgeCount = unreadNotifs;
        if (item.id === 'chat') badgeCount = unreadDirectCount;
        if (item.id === 'messages') badgeCount = unreadMessagesCount;
        return {
          id: item.id,
          index: idx + 1,
          label,
          subtitle,
          color: item.color,
          badgeCount,
          pinned: pinnedSet.has(item.id),
          statText,
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
        );
      });
  }, [
    cfg,
    searchQuery,
    unreadNotifs,
    unreadDirectCount,
    unreadMessagesCount,
    novelsCount,
    postsCount,
    registeredUsersCount,
    onlineUsersCount,
  ]);

  const dockItems = useMemo(() => {
    const pinned = allResolvedItems.filter((i) => i.pinned);
    const source = pinned.length > 0 ? pinned : allResolvedItems;
    return source.slice(0, cfg.dockMaxItems);
  }, [allResolvedItems, cfg.dockMaxItems]);

  const handleOpen = (panelId: PanelId, el?: HTMLElement | null) => {
    if (cfg.tapFeedbackSound) {
      playLauncherTapChime(panelId === 'settings' ? 420 : 560);
    }
    onOpenPanel(panelId, el ?? null);
  };

  const toggleMotionQuick = () => {
    const nextMotion = cfg.motionStyle === 'still' ? 'float' : 'still';
    patchOrganizerConfig(layout, { motionStyle: nextMotion }, 'per_layout');
    onToast(
      nextMotion === 'still'
        ? 'تم تفعيل الوضع الهادئ (إيقاف الحركة لهذه الواجهة)'
        : 'تم تشغيل حركة الطفو لهذه الواجهة'
    );
  };

  const motionClass =
    cfg.motionStyle === 'float'
      ? 'launcher-anim-float'
      : cfg.motionStyle === 'pulse'
      ? 'launcher-anim-pulse'
      : cfg.motionStyle === 'sway'
      ? 'launcher-anim-sway'
      : cfg.motionStyle === 'spin_slow'
      ? 'launcher-anim-spin'
      : '';

  const hoverClass =
    cfg.hoverEffect === 'lift'
      ? 'hover:-translate-y-1.5'
      : cfg.hoverEffect === 'zoom'
      ? 'hover:scale-105'
      : cfg.hoverEffect === 'tilt'
      ? 'hover:rotate-2 hover:-translate-y-1'
      : cfg.hoverEffect === 'glow_burst'
      ? 'hover:brightness-125'
      : '';

  const animDurationSec = Math.max(1.4, 5.0 / cfg.motionSpeed);
  const labelWeightClass =
    cfg.labelWeight === 'black'
      ? 'font-black'
      : cfg.labelWeight === 'bold'
      ? 'font-bold'
      : 'font-normal';

  const alignClass =
    cfg.textAlign === 'right'
      ? 'text-right items-start'
      : cfg.textAlign === 'left'
      ? 'text-left items-end'
      : 'text-center items-center';

  const glowAlpha = (cfg.glowIntensity / 100) * 0.65;
  const surfaceAlpha = cfg.surfaceOpacity / 100;
  const baseBgRgba = hexToRgba(cfg.surfaceColor, surfaceAlpha);

  const computeShadow = (accent: string): string => {
    if (cfg.shadowStyle === 'none') return 'none';
    if (cfg.shadowStyle === 'soft') return '0 8px 20px rgba(0,0,0,0.28)';
    if (cfg.shadowStyle === 'deep') return '0 18px 40px rgba(0,0,0,0.58)';
    return `0 10px 26px rgba(0,0,0,0.42), 0 0 ${Math.round(cfg.glowIntensity * 0.34)}px ${hexToRgba(accent, glowAlpha)}`;
  };

  const computeSurfaceBg = (accent: string): string => {
    if (cfg.surfaceStyle === 'solid_flat') return accent;
    if (cfg.surfaceStyle === 'wireframe') return hexToRgba(cfg.surfaceColor, 0.28);
    if (cfg.surfaceStyle === 'metallic_gold') {
      return `linear-gradient(155deg, ${hexToRgba('#fde047', 0.22)}, ${baseBgRgba} 45%, ${hexToRgba('#b45309', 0.24)})`;
    }
    if (cfg.surfaceStyle === 'gradient') {
      return `linear-gradient(145deg, ${hexToRgba(accent, 0.34)}, ${hexToRgba(cfg.secondaryColor, 0.28)} 55%, ${baseBgRgba})`;
    }
    return `linear-gradient(160deg, ${hexToRgba(accent, 0.2)}, ${baseBgRgba})`;
  };

  const labelBoxStyle = (accent: string): React.CSSProperties => {
    const common: React.CSSProperties = {
      fontSize: `${cfg.labelSize}px`,
      color: cfg.labelColor,
      fontFamily: `'${cfg.fontFamily}', 'Cairo', sans-serif`,
      textShadow:
        cfg.labelStyle === 'glow'
          ? `0 0 12px ${accent}, 0 0 22px ${cfg.primaryColor}`
          : '0 2px 6px rgba(0,0,0,0.55)',
    };
    if (cfg.labelStyle === 'surface') {
      return {
        ...common,
        backgroundColor: hexToRgba(cfg.surfaceColor, Math.min(0.94, surfaceAlpha + 0.14)),
        border: `1px solid ${hexToRgba(cfg.borderColor, 0.45)}`,
        padding: '3px 10px',
        borderRadius: '10px',
      };
    }
    if (cfg.labelStyle === 'underline') {
      return {
        ...common,
        borderBottom: `2px solid ${cfg.primaryColor}`,
        paddingBottom: '2px',
      };
    }
    return common;
  };

  const renderBadge = (count: number) => {
    if (!cfg.showBadges || count <= 0) return null;
    if (cfg.badgeStyle === 'dot') {
      return (
        <span
          className="absolute top-1.5 right-1.5 w-3 h-3 rounded-full bg-rose-500 border border-slate-950 z-20"
          style={{ boxShadow: '0 0 10px rgba(244,63,94,0.9)' }}
        />
      );
    }
    if (cfg.badgeStyle === 'ring') {
      return (
        <span className="absolute inset-0 pointer-events-none rounded-full border-2 border-rose-400 animate-ping opacity-60 z-10" />
      );
    }
    return (
      <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums border border-slate-950 z-20 shadow-lg">
        {count > 99 ? '99+' : count}
      </span>
    );
  };

  const renderPortalLabel = (item: ResolvedPortalItem) => {
    if (!cfg.showLabels) return null;
    return (
      <div className={`flex flex-col max-w-[144px] px-1 ${alignClass}`}>
        <span
          className={`inline-block leading-tight truncate max-w-full ${labelWeightClass}`}
          style={labelBoxStyle(item.color)}
        >
          {cfg.showIndexNumbers && (
            <span className="font-mono text-[10px] opacity-65 ml-1">
              {String(item.index).padStart(2, '0')}
            </span>
          )}
          {item.label}
        </span>
        {cfg.showSubtitles && item.subtitle && (
          <p className="text-[10px] text-slate-300/90 mt-0.5 truncate max-w-full">
            {item.subtitle}
          </p>
        )}
      </div>
    );
  };

  const renderBackgroundClass = () => {
    switch (cfg.bgStyle) {
      case 'hex_mesh':
        return 'launcher-bg-hex-mesh';
      case 'aurora':
        return 'launcher-bg-aurora';
      case 'matrix_lines':
        return 'launcher-bg-matrix';
      case 'sunset_mist':
        return 'launcher-bg-sunset';
      case 'radial_glow':
        return 'launcher-bg-radial';
      case 'dot_paper':
        return 'launcher-bg-dot-paper';
      case 'solid_dark':
        return '';
      default:
        return 'launcher-bg-starfield';
    }
  };

  const getMotionStyle = (idx: number): React.CSSProperties =>
    cfg.motionStyle === 'still'
      ? {}
      : ({
          animationDuration: `${animDurationSec}s`,
          animationDelay: `${(idx * 0.29) % 2.6}s`,
          '--launcher-amp': `${cfg.motionAmplitude}px`,
        } as React.CSSProperties);

  const renderSearchBar = () => {
    if (cfg.searchPosition === 'hidden') return null;
    return (
      <div className="w-full max-w-md mx-auto shrink-0">
        <div
          className="flex items-center gap-2 border px-3.5 py-2.5"
          style={{
            borderRadius: `${Math.min(20, Math.max(4, cfg.borderRadiusPct))}px`,
            backgroundColor: hexToRgba(cfg.surfaceColor, 0.78),
            borderColor: hexToRgba(cfg.borderColor, 0.35),
            backdropFilter: `blur(${Math.min(12, cfg.glassBlur)}px)`,
          }}
        >
          <Search className="w-4 h-4 text-slate-300 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن أي قسم (المجتمع، الروايات، الأعضاء...)"
            className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderDock = () => {
    if (cfg.dockPosition === 'hidden' || dockItems.length === 0) return null;
    return (
      <div className="flex items-center justify-center px-3 py-2 shrink-0 z-20">
        <div
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-2 border max-w-full overflow-x-auto cosmic-scroll"
          style={{
            borderRadius: `${Math.max(8, Math.min(24, cfg.borderRadiusPct))}px`,
            backgroundColor: hexToRgba(cfg.surfaceColor, Math.min(0.94, surfaceAlpha + 0.1)),
            borderColor: hexToRgba(cfg.borderColor, 0.45),
            backdropFilter: `blur(${Math.max(10, cfg.glassBlur)}px)`,
            boxShadow: computeShadow(cfg.primaryColor),
          }}
        >
          {dockItems.map((item) => {
            const Icon = getPortalIcon(item.id);
            return (
              <button
                key={`dock-${item.id}`}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                className="relative px-3 py-1.5 rounded-xl flex flex-col items-center gap-1 hover:bg-white/10 transition-colors cursor-pointer shrink-0 min-w-[54px]"
              >
                {renderBadge(item.badgeCount)}
                <Icon className="w-5 h-5" style={{ color: item.color }} />
                {cfg.dockShowLabels && (
                  <span
                    className="text-[10px] font-bold whitespace-nowrap"
                    style={{ color: cfg.labelColor }}
                  >
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  /* -------------------- 11 RADICALLY DISTINCT LAYOUT RENDERERS -------------------- */

  const renderHexNode = (
    item: ResolvedPortalItem,
    idx: number,
    customSize = 94,
    clipPath = HEX_CLIP
  ) => {
    const Icon = getPortalIcon(item.id);
    const size = Math.round(customSize * cfg.shapeScale);
    const iconPx = Math.round(28 * cfg.shapeScale * cfg.iconScale);
    const borderPx = Math.max(0, cfg.borderWidth);
    const accent = cfg.paletteId === 'custom' ? cfg.primaryColor : item.color;
    const borderHex = cfg.paletteId === 'custom' ? cfg.borderColor : item.color;

    return (
      <button
        key={item.id}
        type="button"
        onClick={(e) => handleOpen(item.id, e.currentTarget)}
        style={getMotionStyle(idx)}
        className={`relative flex flex-col items-center gap-2 cursor-pointer transition-transform duration-300 focus:outline-none ${motionClass} ${hoverClass}`}
      >
        {cfg.labelPosition === 'above' && renderPortalLabel(item)}
        <div
          className="relative flex items-center justify-center"
          style={{
            width: `${size}px`,
            height: `${clipPath === HEX_CLIP ? Math.round(size * 1.08) : size}px`,
            transform: `rotate(${cfg.rotationDeg}deg)`,
            filter:
              cfg.shadowStyle === 'neon' && cfg.glowIntensity > 0
                ? `drop-shadow(0 0 ${Math.round(14 * (cfg.glowIntensity / 60))}px ${hexToRgba(borderHex, glowAlpha)})`
                : cfg.shadowStyle === 'deep'
                ? 'drop-shadow(0 14px 20px rgba(0,0,0,0.6))'
                : undefined,
          }}
        >
          {renderBadge(item.badgeCount)}
          <div
            className="absolute inset-0"
            style={{
              clipPath,
              background:
                borderPx > 0
                  ? `linear-gradient(145deg, ${borderHex}, ${cfg.secondaryColor})`
                  : 'transparent',
            }}
          />
          <div
            className="absolute flex flex-col items-center justify-center gap-1"
            style={{
              inset: `${Math.max(0, borderPx)}px`,
              clipPath,
              background: computeSurfaceBg(accent),
              backdropFilter: `blur(${cfg.glassBlur}px)`,
            }}
          >
            {cfg.showIndexNumbers && (
              <span className="text-[9px] font-mono opacity-75 text-white">
                {String(item.index).padStart(2, '0')}
              </span>
            )}
            {cfg.showIcons && (
              <Icon
                style={{
                  width: `${iconPx}px`,
                  height: `${iconPx}px`,
                  color: cfg.surfaceStyle === 'solid_flat' ? '#ffffff' : accent,
                }}
              />
            )}
            {cfg.showLabels && cfg.labelPosition === 'inside' && (
              <span
                className={`px-1 text-center leading-tight line-clamp-2 ${labelWeightClass}`}
                style={{
                  fontSize: `${Math.max(9, cfg.labelSize - 2)}px`,
                  color: cfg.labelColor,
                }}
              >
                {item.label}
              </span>
            )}
          </div>
        </div>
        {cfg.labelPosition === 'below' && renderPortalLabel(item)}
      </button>
    );
  };

  const renderLayoutCanvas = () => {
    if (allResolvedItems.length === 0) {
      return (
        <div className="text-center py-16 space-y-3">
          <Hexagon className="w-12 h-12 text-cyan-400/60 mx-auto" />
          <p className="font-display font-bold text-base text-white">
            لا توجد أقسام تطابق البحث أو جميع الأقسام مخفية
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setOrganizerOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-cyan-500/25 border border-cyan-300 text-cyan-100 text-xs font-bold cursor-pointer"
          >
            فتح منظّم القوائم لإظهار الأقسام
          </button>
        </div>
      );
    }

    // 1. HEX_FLOAT — True Honeycomb Staggered Floating Glowing Hexagons
    if (layout === 'hex_float') {
      return (
        <div
          className="w-full max-w-5xl mx-auto flex flex-wrap items-start justify-center py-6 px-2"
          style={{
            gap: `${cfg.gapPx + 8}px ${cfg.gapPx}px`,
            perspective: `${cfg.perspectiveDepth}px`,
          }}
        >
          {allResolvedItems.map((item, idx) => (
            <div
              key={item.id}
              style={{ marginTop: idx % 2 === 1 ? '22px' : '0px' }}
            >
              {renderHexNode(item, idx, idx < 3 ? 104 : 90, HEX_CLIP)}
            </div>
          ))}
        </div>
      );
    }

    // 2. ORBIT_SOLAR — Concentric Orbital Rings with Glowing Planets around Central Sun Hub
    if (layout === 'orbit_solar') {
      const innerPlanets = allResolvedItems.slice(0, 6);
      const outerPlanets = allResolvedItems.slice(6, 14);
      const extraPlanets = allResolvedItems.slice(14);
      return (
        <div className="w-full max-w-5xl mx-auto py-4 px-2 space-y-6">
          <div className="relative mx-auto w-[320px] h-[320px] sm:w-[500px] sm:h-[500px] flex items-center justify-center">
            {/* Outer Orbital Ring */}
            <div
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                border: cfg.showConnections
                  ? `1px solid ${hexToRgba(cfg.secondaryColor, 0.35)}`
                  : undefined,
              }}
            />
            {/* Inner Orbital Ring */}
            <div
              className="absolute inset-[18%] rounded-full pointer-events-none"
              style={{
                border: cfg.showConnections
                  ? `1px dashed ${hexToRgba(cfg.primaryColor, 0.5)}`
                  : undefined,
              }}
            />

            {/* Central Glowing Sun Hub */}
            <button
              type="button"
              onClick={(e) => handleOpen('settings', e.currentTarget)}
              className="relative z-10 w-24 h-24 sm:w-32 sm:h-32 rounded-full flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-105"
              style={{
                background: `radial-gradient(circle, ${hexToRgba(cfg.primaryColor, 0.5)}, ${baseBgRgba})`,
                border: `2px solid ${cfg.borderColor}`,
                boxShadow: computeShadow(cfg.primaryColor),
              }}
            >
              <UserAvatar
                size="md"
                withCrown={settings.showCrown !== false}
                photoUrl={settings.photoUrl}
              />
              <span className="text-[10px] font-bold text-white truncate max-w-[84px]">
                {settings.userName}
              </span>
            </button>

            {/* Inner Ring Planets */}
            {innerPlanets.map((item, idx) => {
              const Icon = getPortalIcon(item.id);
              const angle = (idx / Math.max(1, innerPlanets.length)) * Math.PI * 2 - Math.PI / 2;
              const leftPct = 50 + Math.cos(angle) * 32;
              const topPct = 50 + Math.sin(angle) * 32;
              const sz = Math.round(54 * cfg.shapeScale);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => handleOpen(item.id, e.currentTarget)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 cursor-pointer ${motionClass} ${hoverClass}`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%`, ...getMotionStyle(idx) }}
                >
                  <div
                    className="relative rounded-full flex items-center justify-center border-2"
                    style={{
                      width: `${sz}px`,
                      height: `${sz}px`,
                      background: `radial-gradient(circle at 30% 30%, ${item.color}, ${hexToRgba(cfg.surfaceColor, 0.9)})`,
                      borderColor: item.color,
                      boxShadow: `0 0 18px ${hexToRgba(item.color, 0.5)}`,
                    }}
                  >
                    {renderBadge(item.badgeCount)}
                    {cfg.showIcons && <Icon className="w-5 h-5 text-white" />}
                  </div>
                  {cfg.showLabels && (
                    <span
                      className="text-[10px] font-bold text-white whitespace-nowrap drop-shadow"
                      style={{ fontSize: `${Math.max(9, cfg.labelSize - 3)}px` }}
                    >
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Outer Ring Satellites (Desktop & Wide Screens) */}
            {outerPlanets.map((item, idx) => {
              const Icon = getPortalIcon(item.id);
              const angle = (idx / Math.max(1, outerPlanets.length)) * Math.PI * 2 - Math.PI / 4;
              const leftPct = 50 + Math.cos(angle) * 49;
              const topPct = 50 + Math.sin(angle) * 49;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => handleOpen(item.id, e.currentTarget)}
                  className={`hidden sm:flex absolute -translate-x-1/2 -translate-y-1/2 z-20 flex-col items-center gap-1 cursor-pointer ${hoverClass}`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <div
                    className="relative w-11 h-11 rounded-full flex items-center justify-center border"
                    style={{
                      backgroundColor: hexToRgba(cfg.surfaceColor, 0.9),
                      borderColor: item.color,
                      boxShadow: `0 0 14px ${hexToRgba(item.color, 0.4)}`,
                    }}
                  >
                    {renderBadge(item.badgeCount)}
                    {cfg.showIcons && (
                      <Icon className="w-4 h-4" style={{ color: item.color }} />
                    )}
                  </div>
                  {cfg.showLabels && (
                    <span className="text-[9.5px] font-bold text-slate-200 whitespace-nowrap bg-slate-950/75 px-1.5 rounded">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Mobile Outer Orbits List */}
          <div className="flex sm:hidden flex-wrap justify-center gap-3 pt-2">
            {outerPlanets.map((item) => {
              const Icon = getPortalIcon(item.id);
              return (
                <button
                  key={`m-${item.id}`}
                  type="button"
                  onClick={(e) => handleOpen(item.id, e.currentTarget)}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center border"
                    style={{
                      backgroundColor: hexToRgba(cfg.surfaceColor, 0.9),
                      borderColor: item.color,
                    }}
                  >
                    <Icon className="w-5 h-5" style={{ color: item.color }} />
                  </div>
                  <span className="text-[10px] font-bold text-white">{item.label}</span>
                </button>
              );
            })}
          </div>

          {extraPlanets.length > 0 && (
            <div className="flex flex-wrap justify-center gap-4 pt-3">
              {extraPlanets.map((item) => {
                const Icon = getPortalIcon(item.id);
                return (
                  <button
                    key={`e-${item.id}`}
                    type="button"
                    onClick={(e) => handleOpen(item.id, e.currentTarget)}
                    className="px-4 py-2 rounded-full border flex items-center gap-2 cursor-pointer"
                    style={{
                      backgroundColor: baseBgRgba,
                      borderColor: item.color,
                    }}
                  >
                    <Icon className="w-4 h-4" style={{ color: item.color }} />
                    <span className="text-xs font-bold text-white">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // 3. BUBBLE_CLOUD — Multi-Size Organic Iridescent Glass Soap Bubbles
    if (layout === 'bubble_cloud') {
      const sizePattern = [118, 96, 82, 108, 76, 94, 112, 80, 90, 74];
      return (
        <div
          className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-center py-6 px-2"
          style={{ gap: `${cfg.gapPx + 2}px` }}
        >
          {allResolvedItems.map((item, idx) => {
            const Icon = getPortalIcon(item.id);
            const rawSz = sizePattern[idx % sizePattern.length];
            const sz = Math.round(rawSz * cfg.shapeScale);
            const accent = cfg.paletteId === 'custom' ? cfg.primaryColor : item.color;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                style={getMotionStyle(idx)}
                className={`relative flex flex-col items-center gap-1.5 cursor-pointer transition-transform duration-300 ${motionClass} ${hoverClass}`}
              >
                <div
                  className="relative rounded-full flex flex-col items-center justify-center gap-1 border"
                  style={{
                    width: `${sz}px`,
                    height: `${sz}px`,
                    borderColor: hexToRgba(accent, 0.65),
                    borderWidth: `${cfg.borderWidth}px`,
                    background: `radial-gradient(circle at 30% 24%, rgba(255,255,255,0.28), ${hexToRgba(accent, 0.25)} 34%, ${hexToRgba(cfg.surfaceColor, 0.65)} 78%)`,
                    backdropFilter: `blur(${cfg.glassBlur}px)`,
                    boxShadow: `inset -6px -10px 22px ${hexToRgba(accent, 0.24)}, 0 12px 28px rgba(0,0,0,0.32)`,
                  }}
                >
                  {renderBadge(item.badgeCount)}
                  {cfg.showIcons && (
                    <Icon
                      style={{
                        width: `${Math.round((rawSz * 0.3) * cfg.iconScale)}px`,
                        height: `${Math.round((rawSz * 0.3) * cfg.iconScale)}px`,
                        color: '#ffffff',
                      }}
                    />
                  )}
                  {cfg.showLabels && (
                    <span
                      className={`text-center px-2 leading-tight line-clamp-1 ${labelWeightClass}`}
                      style={{
                        fontSize: `${Math.max(10, Math.min(cfg.labelSize, rawSz > 95 ? 14 : 11))}px`,
                        color: cfg.labelColor,
                      }}
                    >
                      {item.label}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    // 4. BENTO_GLASS — Calm Static Asymmetric Editorial Dashboard Grid
    if (layout === 'bento_glass') {
      return (
        <div
          className="w-full max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 auto-rows-[minmax(108px,auto)] py-4 px-2"
          style={{ gap: `${cfg.gapPx}px` }}
        >
          {allResolvedItems.map((item, idx) => {
            const Icon = getPortalIcon(item.id);
            const isHero = idx === 0;
            const isWide = idx === 1 || idx === 3;
            const isTall = idx === 2;
            const accent = cfg.paletteId === 'custom' ? cfg.primaryColor : item.color;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                style={{
                  background: computeSurfaceBg(accent),
                  borderColor: hexToRgba(cfg.borderColor, 0.55),
                  borderWidth: `${cfg.borderWidth}px`,
                  borderRadius: `${cfg.borderRadiusPct}px`,
                  boxShadow: computeShadow(accent),
                }}
                className={`relative p-4 sm:p-5 flex flex-col justify-between text-right cursor-pointer transition-all duration-200 ${hoverClass} ${
                  isHero
                    ? 'col-span-2 row-span-2 min-h-[210px]'
                    : isTall
                    ? 'col-span-2 sm:col-span-1 sm:row-span-2'
                    : isWide
                    ? 'col-span-2'
                    : 'col-span-1'
                }`}
              >
                {renderBadge(item.badgeCount)}
                <div className="flex items-start justify-between gap-2 w-full">
                  {cfg.showIcons && (
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: hexToRgba(accent, 0.16),
                        color: accent,
                      }}
                    >
                      <Icon className={isHero ? 'w-6 h-6' : 'w-5 h-5'} />
                    </span>
                  )}
                  {item.statText && (
                    <span
                      className="font-mono font-black tabular-nums leading-none"
                      style={{
                        color: accent,
                        fontSize: isHero ? '28px' : '20px',
                      }}
                    >
                      {item.statText}
                    </span>
                  )}
                </div>

                <div className={`mt-4 flex flex-col w-full ${alignClass}`}>
                  {cfg.showLabels && (
                    <p
                      className={`${labelWeightClass} truncate max-w-full`}
                      style={{
                        fontSize: `${isHero ? cfg.labelSize + 6 : cfg.labelSize}px`,
                        color: cfg.labelColor,
                        fontFamily: `'${cfg.fontFamily}', 'Cairo', sans-serif`,
                      }}
                    >
                      {item.label}
                    </p>
                  )}
                  {cfg.showSubtitles && item.subtitle && (
                    <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    // 5. RADIAL_FAN — Static Semi-Circular Compass Wheel Above Bottom Center Hub
    if (layout === 'radial_fan') {
      const fanItems = allResolvedItems.slice(0, 9);
      const overflowItems = allResolvedItems.slice(9);
      return (
        <div className="w-full max-w-5xl mx-auto py-6 px-2 space-y-8">
          <div className="relative mx-auto w-[320px] h-[220px] sm:w-[620px] sm:h-[310px] flex items-end justify-center">
            {/* Curved Semi-Circle Backing Arch */}
            <div
              className="w-[92%] h-[92%] rounded-t-full border-t border-x pointer-events-none"
              style={{
                borderColor: hexToRgba(cfg.borderColor, 0.35),
                background: `radial-gradient(ellipse at bottom, ${hexToRgba(cfg.primaryColor, 0.16)}, transparent 70%)`,
              }}
            />

            {/* Bottom Center Avatar Hub */}
            <button
              type="button"
              onClick={(e) => handleOpen('settings', e.currentTarget)}
              className="absolute bottom-0 left-1/2 -translate-x-1/2 z-20 w-20 h-20 rounded-full flex flex-col items-center justify-center border-2 cursor-pointer"
              style={{
                backgroundColor: baseBgRgba,
                borderColor: cfg.borderColor,
                boxShadow: computeShadow(cfg.primaryColor),
              }}
            >
              <UserAvatar
                size="sm"
                withCrown={settings.showCrown !== false}
                photoUrl={settings.photoUrl}
              />
              <span className="text-[9.5px] font-bold text-white truncate max-w-[68px] mt-0.5">
                {settings.userName}
              </span>
            </button>

            {fanItems.map((item, idx) => {
              const Icon = getPortalIcon(item.id);
              const t = fanItems.length > 1 ? idx / (fanItems.length - 1) : 0.5;
              const angle = Math.PI + t * Math.PI; // Left (180°) -> Top (270°) -> Right (360°)
              const leftPct = 50 + Math.cos(angle) * 44;
              const topPct = 92 + Math.sin(angle) * 76;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => handleOpen(item.id, e.currentTarget)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-1 cursor-pointer transition-transform duration-200 ${hoverClass}`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <div
                    className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border"
                    style={{
                      background: computeSurfaceBg(item.color),
                      borderColor: item.color,
                      boxShadow: computeShadow(item.color),
                    }}
                  >
                    {renderBadge(item.badgeCount)}
                    <Icon className="w-5 h-5" style={{ color: item.color }} />
                  </div>
                  {cfg.showLabels && (
                    <span className="text-[10px] font-bold text-white whitespace-nowrap bg-slate-950/80 px-1.5 rounded">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {overflowItems.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2.5 pt-2 border-t border-white/10">
              {overflowItems.map((item) => {
                const Icon = getPortalIcon(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => handleOpen(item.id, e.currentTarget)}
                    className="px-4 py-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors hover:bg-white/10"
                    style={{
                      backgroundColor: baseBgRgba,
                      borderColor: hexToRgba(item.color, 0.55),
                    }}
                  >
                    <Icon className="w-4 h-4" style={{ color: item.color }} />
                    <span className="text-xs font-bold text-white">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // 6. METRO_TILES — Bold Static High-Contrast Flat Solid Color Mosaic Blocks
    if (layout === 'metro_tiles') {
      return (
        <div
          className="w-full max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 py-4 px-2"
          style={{ gap: `${Math.max(6, cfg.gapPx - 4)}px` }}
        >
          {allResolvedItems.map((item, idx) => {
            const Icon = getPortalIcon(item.id);
            const isWide = idx % 5 === 0 || idx % 7 === 0;
            const tileColor = METRO_SOLID_COLORS[item.id] || item.color;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                style={{
                  backgroundColor: tileColor,
                  borderRadius: `${cfg.borderRadiusPct}px`,
                }}
                className={`relative h-[112px] sm:h-[126px] p-3.5 flex flex-col justify-between text-right cursor-pointer transition-transform duration-150 ${hoverClass} ${
                  isWide ? 'col-span-2' : 'col-span-1'
                }`}
              >
                {renderBadge(item.badgeCount)}
                <div className="flex items-start justify-between w-full">
                  {cfg.showIcons && (
                    <Icon className="w-8 h-8 text-white/95" />
                  )}
                  {item.statText && (
                    <span className="font-mono font-black text-xl text-white/90 tabular-nums">
                      {item.statText}
                    </span>
                  )}
                </div>
                <div className="w-full">
                  {cfg.showLabels && (
                    <p
                      className={`text-white truncate ${labelWeightClass}`}
                      style={{
                        fontSize: `${cfg.labelSize}px`,
                        fontFamily: `'${cfg.fontFamily}', 'Cairo', sans-serif`,
                      }}
                    >
                      {item.label}
                    </p>
                  )}
                  {cfg.showSubtitles && item.subtitle && (
                    <p className="text-[10.5px] text-white/85 truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    // 7. PYRAMID_3D — Static Royal Golden Tiered Octagonal Pyramid
    if (layout === 'pyramid_3d') {
      const rows: ResolvedPortalItem[][] = [];
      let cursor = 0;
      let rowLen = 1;
      while (cursor < allResolvedItems.length) {
        rows.push(allResolvedItems.slice(cursor, cursor + rowLen));
        cursor += rowLen;
        rowLen = Math.min(5, rowLen + 1);
      }
      return (
        <div className="relative w-full max-w-5xl mx-auto flex flex-col items-center py-6 px-2">
          {/* Royal Triangular Guide Outline */}
          {cfg.showConnections && (
            <div
              className="pointer-events-none absolute inset-x-4 top-2 bottom-2 opacity-20"
              style={{
                clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)',
                borderBottom: `2px solid ${cfg.borderColor}`,
                background: `linear-gradient(to bottom, ${hexToRgba(cfg.primaryColor, 0.25)}, transparent)`,
              }}
            />
          )}
          <div
            className="relative z-10 flex flex-col items-center"
            style={{ gap: `${cfg.gapPx + 6}px` }}
          >
            {rows.map((row, rIdx) => (
              <div
                key={`pyr-${rIdx}`}
                className="flex flex-wrap items-start justify-center"
                style={{ gap: `${cfg.gapPx + 4}px` }}
              >
                {row.map((item, cIdx) =>
                  renderHexNode(
                    item,
                    rIdx * 5 + cIdx,
                    rIdx === 0 ? 112 : rIdx === 1 ? 96 : 86,
                    OCT_CLIP
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    // 8. CYBER_GRID — Static Tactical Wireframe Blueprint Matrix with L-Brackets & 01..17 Index
    if (layout === 'cyber_grid') {
      const colsCls =
        cfg.columns === 2
          ? 'grid-cols-2'
          : cfg.columns === 3
          ? 'grid-cols-2 sm:grid-cols-3'
          : cfg.columns === 5
          ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';
      return (
        <div
          className={`w-full max-w-5xl mx-auto grid py-4 px-2 ${colsCls}`}
          style={{ gap: `${cfg.gapPx}px` }}
        >
          {allResolvedItems.map((item) => {
            const Icon = getPortalIcon(item.id);
            const borderCol = cfg.paletteId === 'custom' ? cfg.borderColor : item.color;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                style={{
                  borderColor: hexToRgba(borderCol, 0.35),
                  backgroundColor: hexToRgba(cfg.surfaceColor, 0.55),
                }}
                className={`relative p-4 border text-right flex flex-col gap-3 cursor-pointer transition-colors hover:bg-white/[0.06] ${hoverClass}`}
              >
                {/* Precision Corner L-Brackets */}
                <span
                  className="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2"
                  style={{ borderColor: borderCol }}
                />
                <span
                  className="pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2"
                  style={{ borderColor: borderCol }}
                />
                {renderBadge(item.badgeCount)}

                <div className="flex items-center justify-between w-full">
                  <span
                    className="font-mono text-xs font-bold tabular-nums opacity-80"
                    style={{ color: borderCol }}
                  >
                    {String(item.index).padStart(2, '0')}
                  </span>
                  {cfg.showIcons && (
                    <Icon className="w-5 h-5" style={{ color: borderCol }} />
                  )}
                </div>

                <div>
                  {cfg.showLabels && (
                    <p
                      className={`${labelWeightClass} truncate`}
                      style={{
                        fontSize: `${cfg.labelSize}px`,
                        color: cfg.labelColor,
                        fontFamily: `'${cfg.fontFamily}', monospace`,
                      }}
                    >
                      {item.label}
                    </p>
                  )}
                  {cfg.showSubtitles && item.subtitle && (
                    <p className="text-[10.5px] text-slate-400 truncate mt-1">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    // 9. WAVE_RIBBON — Horizontal Swipeable Filmstrip of Tall Portrait Cards Along a Sine Wave
    if (layout === 'wave_ribbon') {
      return (
        <div className="w-full py-8 space-y-3">
          <div
            ref={waveRef}
            className="flex items-center overflow-x-auto cosmic-scroll px-6 py-8 snap-x snap-mandatory"
            style={{ gap: `${cfg.gapPx + 4}px` }}
          >
            {allResolvedItems.map((item, idx) => {
              const Icon = getPortalIcon(item.id);
              const waveY = Math.round(Math.sin(idx * 0.85) * 28);
              const accent = cfg.paletteId === 'custom' ? cfg.primaryColor : item.color;
              return (
                <div
                  key={item.id}
                  className="snap-center shrink-0"
                  style={{ transform: `translateY(${waveY}px)` }}
                >
                  <button
                    type="button"
                    onClick={(e) => handleOpen(item.id, e.currentTarget)}
                    style={{
                      ...getMotionStyle(idx),
                      width: `${Math.round(138 * cfg.shapeScale)}px`,
                      height: `${Math.round(196 * cfg.shapeScale)}px`,
                      borderRadius: `${cfg.borderRadiusPct}px`,
                      background: computeSurfaceBg(accent),
                      borderWidth: `${cfg.borderWidth}px`,
                      borderColor: hexToRgba(accent, 0.7),
                      boxShadow: computeShadow(accent),
                    }}
                    className={`relative p-4 flex flex-col items-center justify-between text-center cursor-pointer transition-transform duration-300 ${motionClass} ${hoverClass}`}
                  >
                    {renderBadge(item.badgeCount)}
                    <span className="text-[10px] font-mono opacity-60 text-white">
                      {String(item.index).padStart(2, '0')}
                    </span>
                    {cfg.showIcons && (
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center"
                        style={{ backgroundColor: hexToRgba(accent, 0.2) }}
                      >
                        <Icon className="w-7 h-7" style={{ color: accent }} />
                      </div>
                    )}
                    <div className="w-full">
                      {cfg.showLabels && (
                        <p
                          className={`${labelWeightClass} truncate`}
                          style={{
                            fontSize: `${cfg.labelSize}px`,
                            color: cfg.labelColor,
                            fontFamily: `'${cfg.fontFamily}', 'Cairo', sans-serif`,
                          }}
                        >
                          {item.label}
                        </p>
                      )}
                      {cfg.showSubtitles && item.subtitle && (
                        <p className="text-[10px] text-slate-300 truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
          <p className="text-center text-[11px] text-slate-400">
            اسحب أفقياً لتصفح جميع البطاقات
          </p>
        </div>
      );
    }

    // 10. CARDS_FAN — Static Tall Layered Crystal Playing Cards With Gold Inner Frame
    if (layout === 'cards_fan') {
      return (
        <div
          className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-center py-8 px-2"
          style={{ gap: `${cfg.gapPx}px` }}
        >
          {allResolvedItems.map((item, idx) => {
            const Icon = getPortalIcon(item.id);
            const tilt = (idx % 2 === 0 ? -1 : 1) * (3 + (idx % 3) * 2);
            const accent = cfg.paletteId === 'custom' ? cfg.primaryColor : item.color;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                style={{
                  width: `${Math.round(118 * cfg.shapeScale)}px`,
                  height: `${Math.round(168 * cfg.shapeScale)}px`,
                  transform: `rotate(${tilt}deg)`,
                  borderRadius: `${Math.max(10, cfg.borderRadiusPct)}px`,
                  background: computeSurfaceBg(accent),
                  border: `${Math.max(1, cfg.borderWidth)}px solid ${hexToRgba(cfg.borderColor, 0.7)}`,
                  boxShadow: computeShadow(accent),
                }}
                className="relative p-2.5 flex flex-col justify-between text-center cursor-pointer transition-all duration-200 hover:!rotate-0 hover:-translate-y-2 hover:z-20"
              >
                {renderBadge(item.badgeCount)}
                {/* Inner Playing-Card Hairline Frame */}
                <div
                  className="w-full h-full rounded-xl border p-2.5 flex flex-col items-center justify-between"
                  style={{ borderColor: hexToRgba(accent, 0.35) }}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono font-bold" style={{ color: accent }}>
                      {String(item.index).padStart(2, '0')}
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                  </div>
                  {cfg.showIcons && (
                    <Icon className="w-8 h-8" style={{ color: accent }} />
                  )}
                  <div className="w-full">
                    {cfg.showLabels && (
                      <p
                        className={`${labelWeightClass} truncate`}
                        style={{
                          fontSize: `${Math.max(11, cfg.labelSize - 1)}px`,
                          color: cfg.labelColor,
                          fontFamily: `'${cfg.fontFamily}', 'Cairo', sans-serif`,
                        }}
                      >
                        {item.label}
                      </p>
                    )}
                    {cfg.showSubtitles && item.subtitle && (
                      <p className="text-[9.5px] text-slate-300 truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    // 11. SPIRAL_GALAXY — Mathematical Golden-Angle Spiral Constellation With Real SVG Lines
    const spiralCoords = allResolvedItems.map((_, idx) => {
      const angle = idx * 0.85;
      const radius = 14 + idx * (32 / Math.max(1, allResolvedItems.length));
      const x = 50 + Math.cos(angle) * radius;
      const y = 50 + Math.sin(angle) * radius;
      return { x: Math.min(92, Math.max(8, x)), y: Math.min(92, Math.max(8, y)) };
    });

    return (
      <div className="w-full max-w-4xl mx-auto py-4 px-2">
        <div className="relative w-full aspect-square sm:aspect-[4/3] max-h-[640px] mx-auto">
          {cfg.showConnections && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              {spiralCoords.map((pt, idx) => {
                if (idx === 0) return null;
                const prev = spiralCoords[idx - 1];
                return (
                  <line
                    key={`ln-${idx}`}
                    x1={prev.x}
                    y1={prev.y}
                    x2={pt.x}
                    y2={pt.y}
                    stroke={hexToRgba(cfg.primaryColor, 0.45)}
                    strokeWidth="0.35"
                    strokeDasharray="1.2 1.2"
                  />
                );
              })}
            </svg>
          )}

          {allResolvedItems.map((item, idx) => {
            const Icon = getPortalIcon(item.id);
            const pt = spiralCoords[idx];
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleOpen(item.id, e.currentTarget)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-1 cursor-pointer ${motionClass} ${hoverClass}`}
                style={{ left: `${pt.x}%`, top: `${pt.y}%`, ...getMotionStyle(idx) }}
              >
                <div
                  className="relative w-11 h-11 sm:w-12 sm:h-12 rotate-45 rounded-lg flex items-center justify-center border"
                  style={{
                    backgroundColor: hexToRgba(cfg.surfaceColor, 0.92),
                    borderColor: item.color,
                    boxShadow: `0 0 16px ${hexToRgba(item.color, 0.6)}`,
                  }}
                >
                  <div className="-rotate-45">
                    {cfg.showIcons && (
                      <Icon className="w-4 h-4 sm:w-5 sm:h-5" style={{ color: item.color }} />
                    )}
                  </div>
                </div>
                {cfg.showLabels && (
                  <span className="text-[9.5px] sm:text-[10.5px] font-bold text-white whitespace-nowrap bg-slate-950/80 px-1.5 rounded">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      className={`relative h-[100lvh] w-screen overflow-hidden flex flex-col ${renderBackgroundClass()}`}
      style={{
        backgroundColor: cfg.surfaceColor,
        fontFamily: `'${cfg.fontFamily}', 'Cairo', sans-serif`,
      }}
    >
      {/* Ambient Floating Orbs */}
      {cfg.showOrbs && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: cfg.primaryColor }}
          />
          <div
            className="absolute -bottom-28 -left-20 w-96 h-96 rounded-full blur-3xl opacity-25"
            style={{ backgroundColor: cfg.secondaryColor }}
          />
        </div>
      )}

      {/* Subtle Vignette */}
      {cfg.vignetteIntensity > 0 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at center, transparent 40%, rgba(2,6,23,${cfg.vignetteIntensity / 120}) 100%)`,
          }}
        />
      )}

      {/* Top Navigation & Controls Bar */}
      <header
        className="relative z-30 shrink-0 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 border-b"
        style={{
          borderColor: hexToRgba(cfg.borderColor, 0.22),
          backgroundColor: hexToRgba(cfg.surfaceColor, 0.7),
          backdropFilter: 'blur(12px)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={(e) => handleOpen('settings', e.currentTarget)}
            className="shrink-0 cursor-pointer"
            title="الملف الشخصي والإعدادات"
          >
            <UserAvatar
              size="sm"
              withCrown={settings.showCrown !== false}
              photoUrl={settings.photoUrl}
            />
          </button>
          <div className="min-w-0">
            {cfg.showHeaderGreeting && (
              <p className="font-bold text-sm text-white truncate">
                {settings.userName}
              </p>
            )}
            <div className="flex items-center gap-1.5 text-[10.5px] text-slate-300 truncate">
              <span>{layoutMeta.shortName}</span>
              {cfg.showHeaderClock && <span>· {clockText}</span>}
              {cfg.showHeaderDate && <span className="hidden sm:inline">· {dateText}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Members Directory Shortcut with Real Counts */}
          {cfg.showHeaderMemberStats && (
            <button
              type="button"
              onClick={(e) => handleOpen('chat', e.currentTarget)}
              title="عرض جميع الأعضاء القدماء والمتصلين الآن"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 text-[11px] font-bold cursor-pointer hover:bg-emerald-500/20"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="tabular-nums">{registeredUsersCount} عضو</span>
              <span className="opacity-70">· {onlineUsersCount} متصل</span>
            </button>
          )}

          {/* One-Tap Calm/Static vs Animated Toggle */}
          <button
            type="button"
            onClick={toggleMotionQuick}
            title={
              cfg.motionStyle === 'still'
                ? 'تشغيل الحركة لهذه الواجهة'
                : 'إيقاف الحركة (وضع هادئ ساكن)'
            }
            className="w-9 h-9 rounded-xl bg-slate-900/80 border border-white/15 hover:border-cyan-400/60 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            {cfg.motionStyle === 'still' ? (
              <Play className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Pause className="w-3.5 h-3.5 text-amber-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSwitcherOpen((v) => !v);
              setOrganizerOpen(false);
            }}
            className="px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: hexToRgba(cfg.primaryColor, 0.16),
              borderColor: hexToRgba(cfg.primaryColor, 0.5),
              color: cfg.labelColor,
            }}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">الواجهات (14)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOrganizerOpen(true);
              setSwitcherOpen(false);
            }}
            title="إعدادات وتنظيم الواجهة بالكامل"
            className="px-2.5 sm:px-3 py-2 rounded-xl border border-amber-400/55 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">تنظيم</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="بحث سريع"
            className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-900/80 border border-white/15 hover:border-cyan-400/60 items-center justify-center text-slate-200 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onLockApp}
            aria-label="قفل التطبيق"
            className="w-9 h-9 rounded-xl bg-slate-900/80 border border-white/15 hover:border-cyan-400/60 flex items-center justify-center text-cyan-200 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Quick Switcher Popover (All 14 Distinct Interfaces!) */}
      {switcherOpen && (
        <div
          className="fixed top-16 left-3 right-3 sm:left-5 sm:right-auto sm:w-[490px] max-h-[75vh] overflow-y-auto cosmic-scroll z-50 rounded-2xl border p-3.5 shadow-2xl space-y-2.5"
          style={{
            backgroundColor: hexToRgba(cfg.surfaceColor, 0.97),
            borderColor: hexToRgba(cfg.borderColor, 0.55),
            backdropFilter: 'blur(16px)',
          }}
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <p className="font-display font-extrabold text-sm text-white">
              اختر واجهة الشاشة الرئيسية (14 واجهة مختلفة كلياً)
            </p>
            <button
              type="button"
              onClick={() => setSwitcherOpen(false)}
              className="w-7 h-7 rounded-lg bg-slate-900 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {ALL_INTERFACE_LAYOUTS.map((l) => {
              const active = l.id === layout;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onSelectLayout(l.id);
                    setSwitcherOpen(false);
                    onToast(`تم التحويل إلى ${l.name}`);
                  }}
                  className={`p-2.5 rounded-xl border text-right cursor-pointer transition-all ${
                    active
                      ? 'border-amber-300 bg-white/10'
                      : 'border-white/10 bg-slate-900/60 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: l.accent }}
                    />
                    <span className="text-[9.5px] text-slate-400">
                      {l.defaultStatic ? 'ساكنة' : l.isLauncher ? 'متحركة' : 'كاملة'}
                    </span>
                  </div>
                  <p className="font-display font-bold text-xs text-white truncate mt-1">
                    {l.name}
                  </p>
                  <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                    {l.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Top Dock */}
      {cfg.dockPosition === 'top' && renderDock()}

      {/* Main Scrollable Spatial Stage */}
      <main className="relative z-10 flex-1 overflow-y-auto cosmic-scroll px-3 sm:px-6 py-4 flex flex-col gap-4">
        {cfg.searchPosition === 'top' && renderSearchBar()}
        <div className="my-auto w-full">{renderLayoutCanvas()}</div>
        {cfg.searchPosition === 'bottom' && renderSearchBar()}
      </main>

      {/* Optional Bottom Dock */}
      {cfg.dockPosition === 'bottom' && renderDock()}

      {/* Live Slide-Over Organizer Drawer */}
      {organizerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
          onClick={() => setOrganizerOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] overflow-y-auto cosmic-scroll rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <InterfaceOrganizerSettings
              currentLayout={layout}
              onSelectLayout={(next) => onSelectLayout(next)}
              onToast={onToast}
              compactHeader
              onClose={() => setOrganizerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
