import React from 'react';
import {
  LayoutGrid,
  BookOpen,
  MessagesSquare,
  Library,
  Wand2,
  FolderDown,
  Settings,
  HelpCircle,
  Maximize2,
  Film,
} from 'lucide-react';
import type { PanelId } from '../../types';

interface SidebarPanelProps {
  activeSection: PanelId | null;
  onSelectItem: (target: PanelId) => void;
  onExpandSidebar: () => void;
  expanded?: boolean;
}

const MENU_ITEMS: {
  id: PanelId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
  iconBg: string;
}[] = [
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
    label: 'الأدوات الإبداعية',
    shortLabel: 'الإبداع',
    desc: 'إنشاء الصور حسب الوصف وتحويل النص إلى فيديو متحرك',
    icon: Wand2,
    iconBg: 'from-fuchsia-500 via-purple-500 to-cyan-400 text-white shadow-[0_0_14px_rgba(217,70,239,0.65)]',
  },
  {
    id: 'vidmate',
    label: 'VidMate فيديو وتنزيل',
    shortLabel: 'VidMate',
    desc: 'ابحث في يوتيوب وقوقل وشغّل ونزّل الفيديوهات مباشرة على جهازك',
    icon: Film,
    iconBg: 'from-rose-600 via-red-600 to-orange-500 text-white shadow-[0_0_14px_rgba(225,29,72,0.65)]',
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
    return (
      <aside
        onDoubleClick={onExpandSidebar}
        className="sidebar-3d-tilt cosmic-panel cosmic-panel-cyan rounded-2xl p-2.5 relative group cursor-pointer select-none h-full flex flex-col justify-between"
        title="انقر على العنوان أو زر التكبير لفتح القائمة الرئيسية بملء الشاشة"
      >
        {/* Clickable Sidebar Header -> Single click smoothly expands main menu */}
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onExpandSidebar();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onExpandSidebar();
            }
          }}
          className="flex items-center justify-between gap-1.5 pb-2 border-b border-cyan-400/30 hover:border-amber-300/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-[0_0_14px_rgba(56,189,248,0.65)] shrink-0">
              <LayoutGrid className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-extrabold text-[13px] text-white truncate">
              القائمة الرئيسية
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExpandSidebar();
            }}
            aria-label="تكبير القائمة الرئيسية"
            title="تكبير القائمة الرئيسية"
            className="w-7 h-7 rounded-lg bg-slate-900/90 hover:bg-cyan-500/35 border border-cyan-400/60 text-cyan-200 flex items-center justify-center transition-all cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Always Vertical 3D Tilted List Matching Reference Image */}
        <nav className="flex-1 min-h-0 flex flex-col justify-evenly gap-1 py-1 overflow-y-auto cosmic-scroll">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectItem(item.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectItem(item.id);
                }}
                className={`w-full flex flex-row items-center gap-2 px-2 py-1.5 rounded-xl border-2 transition-all text-right cursor-pointer ${
                  isActive
                    ? 'bg-cyan-500/25 border-amber-300/75 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    : 'bg-slate-900/65 border-white/15 hover:border-cyan-400/55 hover:bg-slate-800/80'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg bg-gradient-to-br ${item.iconBg} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="font-display font-bold text-[11.5px] text-slate-100 leading-tight truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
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
