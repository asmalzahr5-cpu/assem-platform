import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Compass,
  FolderDown,
  Globe,
  Headphones,
  Library,
  MessageCircle,
  Phone,
  Radio,
  Search,
  Settings,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { Novel, PanelId } from '../types';

export interface QuickActionItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: React.FC<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  novels: Novel[];
  onNavigatePanel: (panelId: PanelId) => void;
  onOpenNovel: (novelId: string) => void;
  onOpenSettings: () => void;
  onOpenLiveStream?: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  novels,
  onNavigatePanel,
  onOpenNovel,
  onOpenSettings,
  onOpenLiveStream,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const actions = useMemo<QuickActionItem[]>(() => {
    const base: QuickActionItem[] = [
      {
        id: 'go-mega-hub',
        title: 'مركز الميزات الضخمة (10 أنظمة + 45 إعداد)',
        subtitle: 'غرف القراءة، المجموعات، الريلز، استوديو التأليف، صوتيات، أوسمة، ثيمات ونسخ مشفّر',
        category: 'جديد وضخم',
        icon: Sparkles,
        onSelect: () => {
          onNavigatePanel('mega_hub');
          onClose();
        },
      },
      {
        id: 'go-oasis',
        title: 'واحة الاقتباسات والتركيز والأجواء',
        subtitle: 'تصميم بطاقات الاقتباس + مؤقت التركيز + مازج الأصوات المحيطية',
        category: 'ميزات جديدة',
        icon: Headphones,
        onSelect: () => {
          onNavigatePanel('oasis');
          onClose();
        },
      },
      {
        id: 'go-ai',
        title: 'مركز ذكاء عاصم والأدوات الشاملة',
        subtitle: 'المحادثة الذكية، الصوت الفوري، الترجمة، تحليل الملفات وSQL',
        category: 'أدوات الذكاء',
        icon: Wand2,
        onSelect: () => {
          onNavigatePanel('creative');
          onClose();
        },
      },
      {
        id: 'go-3d',
        title: 'استوديو مشاهد 3D التفاعلي',
        subtitle: 'مجسمات Three.js وتغيير الإضاءة والزوايا الكونية',
        category: '3D والخيال',
        icon: Box,
        onSelect: () => {
          onNavigatePanel('scene3d');
          onClose();
        },
      },
      {
        id: 'go-novels',
        title: 'الروايات وفصولها — القارئ التفاعلي',
        subtitle: 'قراءة الروايات المنشورة والمحفوظة والتحكم بالخطوط والسمات',
        category: 'الأدب',
        icon: BookOpen,
        onSelect: () => {
          onNavigatePanel('novels');
          onClose();
        },
      },
      {
        id: 'go-library',
        title: 'مكتبة عاصم والمكتبات المتصلة',
        subtitle: 'إدارة الكتب، استيراد PDF، والبحث في المكتبات',
        category: 'المكتبة',
        icon: Library,
        onSelect: () => {
          onNavigatePanel('library');
          onClose();
        },
      },
      {
        id: 'go-social',
        title: 'المجتمع والمنشورات',
        subtitle: 'مشاركة الآراء والصور والفيديو مع أعضاء المنصة',
        category: 'التواصل',
        icon: Users,
        onSelect: () => {
          onNavigatePanel('social');
          onClose();
        },
      },
      {
        id: 'go-chat',
        title: 'الدردشة الخاصة والمكالمات',
        subtitle: 'محادثات فورية مشفرة ومكالمات صوتية ومرئية',
        category: 'التواصل',
        icon: MessageCircle,
        onSelect: () => {
          onNavigatePanel('chat');
          onClose();
        },
      },
      {
        id: 'go-browser',
        title: 'متصفح عاصم الشامل',
        subtitle: 'محرك بحث ذكي وتصفح مباشر للروايات والمحتوى',
        category: 'التصفح',
        icon: Globe,
        onSelect: () => {
          onNavigatePanel('vidmate');
          onClose();
        },
      },
      {
        id: 'go-files',
        title: 'خزنة الملفات والوسائط',
        subtitle: 'عرض وإدارة جميع الملفات والصور والمستندات المرفوعة',
        category: 'الخزنة',
        icon: FolderDown,
        onSelect: () => {
          onNavigatePanel('files');
          onClose();
        },
      },
      {
        id: 'go-live',
        title: 'استوديو البث المباشر (فيديو • صوت • قراءة)',
        subtitle: 'بث مباشر مع استطلاعات، هدف إعجابات، ضيوف، تذكيرات وأرشيف إعادات',
        category: 'بث مباشر',
        icon: Radio,
        onSelect: () => {
          if (onOpenLiveStream) {
            onOpenLiveStream();
          } else {
            onNavigatePanel('mega_hub');
          }
          onClose();
        },
      },
      {
        id: 'go-calls-settings',
        title: 'إعدادات المكالمات والبث والسلاسة المتقدمة',
        subtitle: 'سجل المكالمات، روابط الدعوة، الجدولة، الصوتيات والانتقالات السلسة',
        category: 'الإعدادات',
        icon: Phone,
        onSelect: () => {
          onOpenSettings();
          onClose();
        },
      },
      {
        id: 'go-settings',
        title: 'مركز الإعدادات الكاملة والمفصلة (15 قسماً)',
        subtitle: 'تخصيص الواجهة، الذكاء، التخزين، إمكانية الوصول، الأمان، القفل والمزيد',
        category: 'الإعدادات',
        icon: Settings,
        onSelect: () => {
          onOpenSettings();
          onClose();
        },
      },
    ];

    novels.slice(0, 8).forEach((n) => {
      base.push({
        id: `novel-${n.id}`,
        title: `فتح رواية: ${n.title}`,
        subtitle: `${n.author} • ${n.gradeLabel}`,
        category: 'رواية',
        icon: Sparkles,
        onSelect: () => {
          onOpenNovel(n.id);
          onClose();
        },
      });
    });

    return base;
  }, [novels, onClose, onNavigatePanel, onOpenLiveStream, onOpenNovel, onOpenSettings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-start justify-center pt-16 sm:pt-24 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl cosmic-panel cosmic-panel-cyan rounded-2xl overflow-hidden shadow-[0_30px_80px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10 bg-slate-950/60">
          <Compass className="w-5 h-5 text-amber-300 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="انتقل فوراً إلى أي أداة، إعداد، ميزة، أو رواية..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-slate-900 border border-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto cosmic-scroll p-2.5 space-y-1">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 flex flex-col items-center gap-2">
              <Search className="w-6 h-6 opacity-60" />
              <span>لا توجد نتائج مطابقة للبحث الحالي</span>
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onSelect}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl hover:bg-cyan-500/20 border border-transparent hover:border-cyan-400/40 text-right cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-900 border border-white/15 flex items-center justify-center text-cyan-300 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-300 truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-slate-900 border border-white/10 text-amber-300 shrink-0">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
