import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Clock,
  Coins,
  Compass,
  Gavel,
  GitBranch,
  HeartHandshake,
  Headphones,
  Landmark,
  Languages,
  LayoutGrid,
  MapPin,
  Palette,
  Radio,
  RotateCcw,
  ScanText,
  Scissors,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Ticket,
  Trees,
  Trophy,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import type { Novel, RegisteredUser, SocialPost } from '../../types';
import {
  DEFAULT_UNIVERSE_SETTINGS,
  loadUniverseHubState,
  saveUniverseHubState,
  type UniverseDetailedSettings,
  type UniverseFeatureId,
  type UniverseHubState,
} from '../../utils/universeHubStore';
import { UniverseFeaturesPart1 } from './UniverseFeaturesPart1';
import { UniverseFeaturesPart2 } from './UniverseFeaturesPart2';
import { UniverseFeaturesPart3 } from './UniverseFeaturesPart3';
import { UniverseFeaturesPart4 } from './UniverseFeaturesPart4';
import { UniverseFeaturesPart5 } from './UniverseFeaturesPart5';
import { UniverseFeaturesPart6 } from './UniverseFeaturesPart6';

interface UniverseHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  novels: Novel[];
  posts: SocialPost[];
  registeredUsers: RegisteredUser[];
  onOpenLiveStream?: () => void;
  onOpenChatWithUser?: (uid: string) => void;
  onOpenNovel?: (novelId: string) => void;
  onAddPost?: (content: string, category?: string) => void | Promise<void>;
  onToast: (msg: string) => void;
}

const FEATURES_CATALOG: Array<{
  id: UniverseFeatureId;
  title: string;
  shortDesc: string;
  icon: React.FC<{ className?: string }>;
  badgeColor: string;
}> = [
  { id: 'branching', title: '1. الروايات التفاعلية', shortDesc: 'قصص متعددة النهايات وقرارات مصيرية', icon: GitBranch, badgeColor: 'from-cyan-400 to-sky-500 text-slate-950' },
  { id: 'audio_drama', title: '2. الدراما الصوتية', shortDesc: 'أصوات متعددة + مازج مطر ونار وتشويق', icon: Volume2, badgeColor: 'from-fuchsia-400 to-purple-500 text-white' },
  { id: 'world_wiki', title: '3. موسوعة العوالم', shortDesc: 'خرائط وشخصيات وعلاقات وخط زمني', icon: MapPin, badgeColor: 'from-emerald-400 to-teal-500 text-slate-950' },
  { id: 'coins_vip', title: '4. متجر العملات والـ VIP', shortDesc: 'مهام يومية وعضويات ذهبية وماسيّة', icon: Coins, badgeColor: 'from-amber-300 to-yellow-500 text-slate-950' },
  { id: 'pk_battles', title: '5. تحديات البث (PK)', shortDesc: 'مبارزات حية بالهدايا ومضاعفة النقاط', icon: Swords, badgeColor: 'from-rose-400 to-red-600 text-white' },
  { id: 'avatar_3d', title: '6. بث الأفتار 3D', shortDesc: 'شخصية ثلاثية الأبعاد تتحرك بصوتك', icon: Sparkles, badgeColor: 'from-cyan-300 to-indigo-500 text-white' },
  { id: 'events_tickets', title: '7. مسرح الفعاليات', shortDesc: 'تذاكر رقمية PNG لحفلات التوقيع والأمسيات', icon: Ticket, badgeColor: 'from-amber-400 to-orange-500 text-slate-950' },
  { id: 'highlights_clip', title: '8. مونتاج اللقطات', shortDesc: 'استخلاص وقص مقاطع البث بضغطة زر', icon: Scissors, badgeColor: 'from-sky-400 to-blue-600 text-white' },
  { id: 'guilds', title: '9. العائلات والقبائل', shortDesc: 'أندية أدبية بدردشة وتحديات أسبوعية', icon: Shield, badgeColor: 'from-amber-300 to-rose-500 text-slate-950' },
  { id: 'podcasts', title: '10. بودكاست بالفصول', shortDesc: 'انتقال زمني ذكي وتحكم بالسرعة', icon: Headphones, badgeColor: 'from-sky-300 to-cyan-500 text-slate-950' },
  { id: 'twin_match', title: '11. توأم القراءة', shortDesc: 'مطابقة الأصدقاء حسب الذوق الأدبي', icon: HeartHandshake, badgeColor: 'from-pink-400 to-fuchsia-600 text-white' },
  { id: 'tournaments', title: '12. البطولات الموسمية', shortDesc: 'مسابقات كتابة وتصويت جمهور وتحكيم', icon: Trophy, badgeColor: 'from-yellow-300 to-amber-500 text-slate-950' },
  { id: 'offline_sync', title: '13. العمل دون إنترنت', shortDesc: 'تثبيت الكتب ومزامنة السحابة التلقائية', icon: Wifi, badgeColor: 'from-emerald-300 to-cyan-500 text-slate-950' },
  { id: 'cover_3d', title: '14. أغلفة الكتب 3D', shortDesc: 'مجسم كتاب دوّار بتأثيرات ذهبية وتصدير PNG', icon: Palette, badgeColor: 'from-amber-300 to-cyan-400 text-slate-950' },
  { id: 'year_review', title: '15. رحلتي السنوية', shortDesc: 'بطاقة إحصائياتك البصرية القابلة للمشاركة', icon: BarChart3, badgeColor: 'from-cyan-400 to-violet-500 text-white' },
  { id: 'safety_verify', title: '16. التوثيق والأمان', shortDesc: 'شارة التوثيق + PIN الدردشة + وضع الناشئة', icon: BadgeCheck, badgeColor: 'from-emerald-400 to-sky-500 text-slate-950' },
  { id: 'virtual_museum', title: '17. المتحف الأدبي 3D', shortDesc: 'جولة تفاعلية بين منصات الروايات والمخطوطات', icon: Landmark, badgeColor: 'from-amber-300 to-orange-500 text-slate-950' },
  { id: 'time_capsules', title: '18. كبسولات الزمن', shortDesc: 'رسائل وعهود مقفلة بعداد تنازلي حي', icon: Clock, badgeColor: 'from-cyan-400 to-blue-600 text-white' },
  { id: 'comic_studio', title: '19. استوديو المانجا', shortDesc: 'تأليف قصص مصورة عربية وتصدير PNG', icon: LayoutGrid, badgeColor: 'from-rose-400 to-pink-600 text-white' },
  { id: 'character_court', title: '20. محكمة الشخصيات', shortDesc: 'مناظرات وتصويت هيئة المحلفين الأدبية', icon: Gavel, badgeColor: 'from-amber-400 to-yellow-600 text-slate-950' },
  { id: 'radio_channels', title: '21. الإذاعة الحية 24/7', shortDesc: 'قنوات صوتية مستمرة وطابور مداخلات الجمهور', icon: Radio, badgeColor: 'from-cyan-300 to-emerald-500 text-slate-950' },
  { id: 'reading_garden', title: '22. حديقة القراءة 3D', shortDesc: 'جزيرة تنمو فيها الأشجار مع مؤقت التركيز', icon: Trees, badgeColor: 'from-emerald-400 to-teal-500 text-slate-950' },
  { id: 'book_ocr', title: '23. قارئ صفحات الكتب', shortDesc: 'استخراج النصوص من الصور بالكاميرا وتلخيصها', icon: ScanText, badgeColor: 'from-sky-400 to-indigo-600 text-white' },
  { id: 'bilingual_reader', title: '24. القارئ المزدوج', shortDesc: 'قراءة متوازية مترجمة وبطاقات حفظ ذكية', icon: Languages, badgeColor: 'from-amber-300 to-cyan-400 text-slate-950' },
  { id: 'spatial_audio', title: '25. الصوت المحيطي 3D', shortDesc: 'تحريك مصادر الصوت في الفراغ بالسماعات', icon: Headphones, badgeColor: 'from-emerald-300 to-cyan-500 text-slate-950' },
  { id: 'treasure_hunt', title: '26. خريطة الكنوز', shortDesc: 'ألغاز وشيفرات أدبية متسلسلة وجوائز عملات', icon: Compass, badgeColor: 'from-yellow-300 to-amber-600 text-slate-950' },
];

export const UniverseHubModal: React.FC<UniverseHubModalProps> = ({
  isOpen,
  onClose,
  userName,
  novels,
  posts,
  registeredUsers,
  onOpenLiveStream,
  onOpenChatWithUser,
  onOpenNovel,
  onAddPost,
  onToast,
}) => {
  const [state, setState] = useState<UniverseHubState>(() => loadUniverseHubState());
  const [activeFeature, setActiveFeature] = useState<UniverseFeatureId>('branching');
  const [filterText, setFilterText] = useState('');
  const [globalSettingsOpen, setGlobalSettingsOpen] = useState(false);

  const updateState = (updater: (prev: UniverseHubState) => UniverseHubState) => {
    setState((prev) => {
      const next = updater(prev);
      saveUniverseHubState(next);
      return next;
    });
  };

  const updateSettings = <K extends keyof UniverseDetailedSettings>(
    key: K,
    val: UniverseDetailedSettings[K]
  ) => {
    updateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [key]: val,
      },
    }));
  };

  const visibleFeatures = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return FEATURES_CATALOG;
    return FEATURES_CATALOG.filter(
      (f) => f.title.toLowerCase().includes(q) || f.shortDesc.toLowerCase().includes(q)
    );
  }, [filterText]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isPart1 = ['branching', 'audio_drama', 'world_wiki', 'coins_vip', 'pk_battles'].includes(
    activeFeature
  );
  const isPart2 = [
    'avatar_3d',
    'events_tickets',
    'highlights_clip',
    'guilds',
    'podcasts',
    'twin_match',
  ].includes(activeFeature);
  const isPart3 = [
    'tournaments',
    'offline_sync',
    'cover_3d',
    'year_review',
    'safety_verify',
  ].includes(activeFeature);
  const isPart4 = ['virtual_museum', 'reading_garden'].includes(activeFeature);
  const isPart5 = [
    'time_capsules',
    'comic_studio',
    'character_court',
    'radio_channels',
  ].includes(activeFeature);

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[220] bg-slate-950/88 backdrop-blur-xl flex items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-[92vh] rounded-3xl border-2 border-cyan-400/50 bg-[#050819]/98 shadow-[0_0_60px_rgba(34,211,238,0.28)] flex flex-col overflow-hidden"
      >
        {/* Top Modal Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-gradient-to-r from-indigo-950/80 via-slate-950 to-cyan-950/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-cyan-400 to-fuchsia-500 flex items-center justify-center text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.5)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-black text-sm sm:text-base text-white">
                الكون الشامل لمنصة عاصم — الـ 26 ميزة وإعداداتها المفصلة
              </h2>
              <p className="text-[11px] text-cyan-200/80">
                كل ميزة متكاملة وتعمل مباشرة بأداء سلس مع لوحة إعدادات متقدمة خاصة بها
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGlobalSettingsOpen((v) => !v)}
              className="px-3 py-1.5 rounded-xl border border-amber-300/45 bg-amber-500/15 text-xs font-extrabold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>الإعدادات العامة</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-rose-500/25 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional Global Quick Settings Drawer */}
        {globalSettingsOpen && (
          <div className="px-5 py-3 border-b border-white/10 bg-slate-900/95 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.branchingAutoSave}
                  onChange={(e) => updateSettings('branchingAutoSave', e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>حفظ تلقائي لكل التفاعلات</span>
              </label>
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.youthSafeMode}
                  onChange={(e) => updateSettings('youthSafeMode', e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>وضع الأمان العائلي</span>
              </label>
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.coinsDailyNotify}
                  onChange={(e) => updateSettings('coinsDailyNotify', e.target.checked)}
                  className="accent-amber-400"
                />
                <span>تنبيهات العملات والمكافآت</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                updateState((p) => ({ ...p, settings: DEFAULT_UNIVERSE_SETTINGS }));
                onToast('تمت استعادة الإعدادات الافتراضية لجميع الميزات الـ 26');
              }}
              className="px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الإعدادات الافتراضية</span>
            </button>
          </div>
        )}

        {/* Body: Right Grid Selector + Left Active Feature Workspace */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Features List */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-white/10 bg-slate-950/80 p-3 flex flex-col min-h-0 max-h-[38vh] lg:max-h-none">
            <div className="relative mb-2.5 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="ابحث بين الـ 26 ميزة..."
                className="w-full rounded-xl border border-white/15 bg-slate-900 pr-9 pl-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex-1 overflow-y-auto cosmic-scroll grid grid-cols-2 lg:grid-cols-1 gap-1.5 pr-0.5">
              {visibleFeatures.map((feat) => {
                const Icon = feat.icon;
                const active = activeFeature === feat.id;
                return (
                  <button
                    key={feat.id}
                    type="button"
                    onClick={() => setActiveFeature(feat.id)}
                    className={`w-full text-right p-2.5 rounded-xl border transition-all flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? 'border-amber-300 bg-cyan-500/20 shadow-[0_0_16px_rgba(34,211,238,0.28)]'
                        : 'border-white/10 bg-slate-900/75 hover:border-cyan-400/40'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg bg-gradient-to-br ${feat.badgeColor} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-extrabold text-xs text-white truncate">
                        {feat.title}
                      </p>
                      <p className="text-[10px] text-slate-300 truncate">{feat.shortDesc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Feature View */}
          <div className="lg:col-span-8 p-4 sm:p-5 overflow-y-auto cosmic-scroll min-h-0">
            {isPart1 ? (
              <UniverseFeaturesPart1
                activeFeature={activeFeature}
                state={state}
                updateState={updateState}
                updateSettings={updateSettings}
                userName={userName}
                onToast={onToast}
                onOpenLiveStream={onOpenLiveStream}
              />
            ) : isPart2 ? (
              <UniverseFeaturesPart2
                activeFeature={activeFeature}
                state={state}
                updateState={updateState}
                updateSettings={updateSettings}
                userName={userName}
                registeredUsers={registeredUsers}
                onToast={onToast}
                onOpenChatWithUser={onOpenChatWithUser}
                onAddPost={onAddPost}
              />
            ) : isPart3 ? (
              <UniverseFeaturesPart3
                activeFeature={activeFeature}
                state={state}
                updateState={updateState}
                updateSettings={updateSettings}
                userName={userName}
                novels={novels}
                posts={posts}
                onToast={onToast}
                onAddPost={onAddPost}
              />
            ) : isPart4 ? (
              <UniverseFeaturesPart4
                activeFeature={activeFeature}
                state={state}
                updateState={updateState}
                updateSettings={updateSettings}
                userName={userName}
                novels={novels}
                onOpenNovel={onOpenNovel}
                onAddPost={onAddPost}
                onToast={onToast}
              />
            ) : isPart5 ? (
              <UniverseFeaturesPart5
                activeFeature={activeFeature}
                state={state}
                updateState={updateState}
                updateSettings={updateSettings}
                userName={userName}
                onAddPost={onAddPost}
                onToast={onToast}
              />
            ) : (
              <UniverseFeaturesPart6
                activeFeature={activeFeature}
                state={state}
                updateState={updateState}
                updateSettings={updateSettings}
                userName={userName}
                onAddPost={onAddPost}
                onToast={onToast}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
