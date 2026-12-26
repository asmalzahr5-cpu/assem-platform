import React from 'react';
import {
  Box,
  Headphones,
  LayoutGrid,
  BookOpen,
  MessagesSquare,
  Library,
  Wand2,
  FolderDown,
  Settings,
  HelpCircle,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import type { PanelId } from '../../types';
import { AssemEmblemA3D } from '../Artwork';
import { createDoubleActionProps } from '../../utils/doubleTap';

interface SidebarPanelProps {
  activeSection: PanelId | null;
  onSelectItem: (target: PanelId) => void;
  onExpandSidebar: () => void;
  expanded?: boolean;
}

const AssemBrowserIcon: React.FC<{ className?: string }> = () => (
  <AssemEmblemA3D size="xs" />
);

const MENU_ITEMS: {
  id: PanelId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
  iconBg: string;
  rawEmblem?: boolean;
}[] = [
  {
    id: 'mega_hub',
    label: 'مركز الميزات الضخمة',
    shortLabel: 'الميزات',
    desc: 'غرف القراءة، المجموعات، الريلز، استوديو التأليف، كتب مسموعة، الأوسمة والثيمات',
    icon: Sparkles,
    iconBg: 'from-amber-400 via-cyan-400 to-fuchsia-500 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.65)]',
  },
  {
    id: 'novels',
    label: 'الروايات وفصولها',
    shortLabel: 'الروايات',
    desc: 'تصفح الفصول المتسلسلة واقرأ في وضع القارئ الكامل',
    icon: BookOpen,
    iconBg: 'from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.65)]',
  },
  {
    id: 'social',
    label: 'التواصل الاجتماعي',
    shortLabel: 'التواصل',
    desc: 'شارك منشوراتك وتفاعل مع آراء وتعليقات المجتمع',
    icon: MessagesSquare,
    iconBg: 'from-sky-400 to-indigo-500 text-white shadow-[0_0_14px_rgba(56,189,248,0.6)]',
  },
  {
    id: 'creative',
    label: 'ذكاء عاصم والأدوات',
    shortLabel: 'الذكاء',
    desc: 'محادثة، صوت وترجمة، تحليل مستندات، بحث دلالي، تقييم وSQL',
    icon: Wand2,
    iconBg: 'from-fuchsia-500 via-purple-500 to-cyan-400 text-white shadow-[0_0_14px_rgba(217,70,239,0.65)]',
  },
  {
    id: 'scene3d',
    label: 'استوديو مشاهد 3D',
    shortLabel: '3D',
    desc: 'مجسمات ثلاثية الأبعاد تفاعلية مع تحكم حر بالإضاءة والكاميرا',
    icon: Box,
    iconBg: 'from-cyan-400 via-sky-500 to-indigo-600 text-white shadow-[0_0_14px_rgba(34,211,238,0.65)]',
  },
  {
    id: 'oasis',
    label: 'واحة الاقتباسات والتركيز',
    shortLabel: 'الواحة',
    desc: 'مصمم بطاقات الاقتباس ومؤقت القراءة ومازج الأصوات المحيطية وإنجازاتك',
    icon: Headphones,
    iconBg: 'from-amber-400 via-emerald-400 to-cyan-500 text-slate-950 shadow-[0_0_14px_rgba(52,211,153,0.6)]',
  },
  {
    id: 'vidmate',
    label: 'متصفح عاصم 𝓐',
    shortLabel: 'المتصفح',
    desc: 'متصفح إنترنت حقيقي للبحث وفتح المواقع والمحتوى مباشرة',
    icon: AssemBrowserIcon,
    iconBg: '',
    rawEmblem: true,
  },
  {
    id: 'library',
    label: 'مكتبة عاصم الزاهر',
    shortLabel: 'المكتبة',
    desc: 'مجموعة الكتب الحقيقية مع استيراد وتحميل الروايات',
    icon: Library,
    iconBg: 'from-amber-400 via-rose-500 to-cyan-500 text-white shadow-[0_0_14px_rgba(244,63,94,0.5)]',
  },
  {
    id: 'files',
    label: 'ملفات ووسائط',
    shortLabel: 'الملفات',
    desc: 'إدارة المخطوطات والملفات الصوتية والصور المرفوعة',
    icon: FolderDown,
    iconBg: 'from-cyan-400 to-blue-600 text-white shadow-[0_0_14px_rgba(34,211,238,0.6)]',
  },
  {
    id: 'settings',
    label: 'الإعدادات',
    shortLabel: 'الإعدادات',
    desc: 'تخصيص سرعة الطيران والإضاءة الكونية وخط القراءة',
    icon: Settings,
    iconBg: 'from-fuchsia-500 to-purple-700 text-white shadow-[0_0_14px_rgba(168,85,247,0.65)]',
  },
  {
    id: 'help',
    label: 'المساعدة',
    shortLabel: 'المساعدة',
    desc: 'دليل الاستخدام والاختصارات والدعم المباشر',
    icon: HelpCircle,
    iconBg: 'from-sky-400 to-cyan-500 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.6)]',
  },
];

export const SidebarPanel: React.FC<SidebarPanelProps> = ({
  activeSection,
  onSelectItem,
  onExpandSidebar,
  expanded = false,
}) => {
  if (!expanded) {
    const doubleProps = createDoubleActionProps(onExpandSidebar);

    return (
      <aside
        {...doubleProps}
        onClick={(e) => {
          // Clicking anywhere on the panel card frame/empty space also expands smoothly
          if ((e.target as HTMLElement).closest('button[data-sidebar-item="1"]')) {
            return;
          }
          onExpandSidebar();
        }}
        className="sidebar-3d-tilt cosmic-panel cosmic-panel-cyan rounded-2xl p-2 sm:p-2.5 relative z-20 group cursor-pointer select-none h-full flex flex-col justify-between pointer-events-auto"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة مباشرة"
      >
        {/* Clickable Sidebar Header -> Smoothly expands main menu */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandSidebar();
          }}
          className="relative z-20 w-full flex items-center justify-between gap-1.5 pb-2 border-b border-cyan-400/35 hover:border-amber-300/80 transition-colors cursor-pointer text-right shrink-0"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-[0_0_14px_rgba(56,189,248,0.65)] shrink-0">
              <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            </div>
            <span className="font-display font-extrabold text-[12px] sm:text-[13px] text-white truncate">
              القائمة الرئيسية
            </span>
          </div>

          <span
            aria-label="تكبير القائمة الرئيسية"
            title="تكبير القائمة الرئيسية"
            className="w-7 h-7 rounded-lg bg-slate-900/95 hover:bg-cyan-500/35 border border-cyan-400/70 text-cyan-200 flex items-center justify-center transition-all shrink-0 shadow-[0_0_10px_rgba(34,211,238,0.35)]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </span>
        </button>

        {/* Always Vertical 3D Tilted List Matching Reference Image */}
        <nav className="relative z-20 flex-1 min-h-0 flex flex-col justify-evenly gap-1 py-1 overflow-y-auto cosmic-scroll">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-sidebar-item="1"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectItem(item.id);
                }}
                className={`w-full flex-1 max-h-[68px] flex flex-row items-center gap-2 px-2 py-1 rounded-xl border-2 transition-all text-right cursor-pointer ${
                  isActive
                    ? 'bg-cyan-500/25 border-amber-300/75 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    : 'bg-slate-900/65 border-white/15 hover:border-cyan-400/55 hover:bg-slate-800/80'
                }`}
              >
                {item.rawEmblem ? (
                  <AssemEmblemA3D size="xs" />
                ) : (
                  <div
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br ${item.iconBg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                )}
                <span className="font-display font-bold text-[11px] sm:text-[11.5px] text-slate-100 leading-tight truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandSidebar();
          }}
          className="relative z-20 mt-1 w-full py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-[10.5px] font-display font-extrabold text-cyan-100 flex items-center justify-center gap-1 cursor-pointer shrink-0 transition-colors"
        >
          <Maximize2 className="w-3 h-3" />
          <span>تكبير القائمة</span>
        </button>
      </aside>
    );
  }

  // EXPANDED FULLSCREEN NAVIGATION HUB
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="text-center space-y-1.5">
        <h3 className="font-display font-extrabold text-2xl text-white">
          مركز التحكم والقائمة الرئيسية
        </h3>
        <p className="text-sm text-sky-200/80">
          اختر أي قسم للانتقال والطيران إليه مباشرة بملء الشاشة
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item.id)}
              className="rounded-2xl bg-slate-950/75 border-2 border-cyan-400/35 hover:border-amber-300/75 p-5 text-right flex flex-col gap-3 transition-all hover:-translate-y-1 hover:shadow-[0_0_30px_rgba(34,211,238,0.28)] cursor-pointer"
            >
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.iconBg} flex items-center justify-center`}
              >
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-display font-extrabold text-base text-white">
                  {item.label}
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
