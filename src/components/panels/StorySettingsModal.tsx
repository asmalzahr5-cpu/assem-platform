import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Check,
  Clock,
  Download,
  Eye,
  EyeOff,
  Filter,
  Globe,
  Headphones,
  Lock,
  MessageSquare,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { RegisteredUser } from '../../types';
import { STORY_THEMES, getStoryTheme, type UserStory } from '../../utils/storiesStorage';
import {
  DEFAULT_STORY_SETTINGS,
  STORY_AUDIENCE_META,
  STORY_BG_EFFECT_META,
  STORY_EXPIRY_OPTIONS,
  STORY_FILTER_CSS,
  STORY_FONT_CLASSES,
  STORY_REPLY_POLICY_META,
  STORY_RING_CLASSES,
  getBgEffectSize,
  getBgEffectStyle,
  playStoryAmbientAudio,
  sanitizeStorySettings,
  stopStoryAmbientAudio,
  type StoryAmbientSound,
  type StoryAudience,
  type StoryBgEffect,
  type StoryFilterId,
  type StoryFontPresetId,
  type StoryReplyPolicy,
  type StoryRingStyle,
  type StorySettings,
  type StoryTextAlign,
  type StoryTextAnimation,
  type StoryTextSize,
} from '../../utils/storySettingsStore';

type SettingsTabId = 'privacy' | 'expiry' | 'interactions' | 'appearance' | 'playback' | 'insights';

interface StorySettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: StorySettings;
  onUpdate: (patch: Partial<StorySettings>) => void;
  onReset: () => void;
  onImport: (next: StorySettings) => void;
  registeredUsers?: RegisteredUser[];
  currentUid?: string;
  stories?: UserStory[];
  onToast?: (msg: string) => void;
}

const TABS: Array<{ id: SettingsTabId; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'privacy', label: 'الخصوصية والجمهور', Icon: Shield },
  { id: 'expiry', label: 'المدة والأرشيف', Icon: Clock },
  { id: 'interactions', label: 'التفاعل والحماية', Icon: MessageSquare },
  { id: 'appearance', label: 'المظهر والاستوديو', Icon: Palette },
  { id: 'playback', label: 'المشغل والصوت', Icon: Play },
  { id: 'insights', label: 'الذكي والإحصائيات', Icon: BarChart3 },
];

const ToggleCard: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  accent?: 'cyan' | 'emerald' | 'amber' | 'fuchsia';
}> = ({ title, description, checked, onChange, accent = 'cyan' }) => {
  const onBg =
    accent === 'emerald'
      ? 'bg-emerald-500 border-emerald-300'
      : accent === 'amber'
      ? 'bg-amber-400 border-amber-200'
      : accent === 'fuchsia'
      ? 'bg-fuchsia-500 border-fuchsia-300'
      : 'bg-cyan-400 border-cyan-200';
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-full text-right rounded-2xl border p-3 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
        checked
          ? 'bg-slate-900/90 border-white/20'
          : 'bg-slate-950/75 border-white/10 hover:border-white/20'
      }`}
    >
      <div className="min-w-0 space-y-0.5">
        <span className="text-xs font-extrabold text-white block">{title}</span>
        <span className="text-[11px] text-slate-400 leading-relaxed block">{description}</span>
      </div>
      <span
        className={`relative shrink-0 mt-0.5 w-11 h-6 rounded-full border transition-colors ${
          checked ? onBg : 'bg-slate-800 border-white/15'
        }`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'left-0.5' : 'right-0.5'
          }`}
        />
      </span>
    </button>
  );
};

export const StorySettingsModal: React.FC<StorySettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdate,
  onReset,
  onImport,
  registeredUsers = [],
  currentUid = '',
  stories = [],
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('privacy');
  const [searchQuery, setSearchQuery] = useState('');
  const [newKeyword, setNewKeyword] = useState('');
  const [newAlbum, setNewAlbum] = useState('');
  const [newMutedName, setNewMutedName] = useState('');
  const [peopleListMode, setPeopleListMode] = useState<'close' | 'excluded' | 'selected'>('close');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const otherUsers = useMemo(
    () => registeredUsers.filter((u) => u.uid !== currentUid).slice(0, 60),
    [registeredUsers, currentUid]
  );

  const analytics = useMemo(() => {
    const own = stories.filter((s) => s.isOwn);
    const totalViews = stories.reduce((sum, s) => sum + (s.views || 0), 0);
    const totalReactions = stories.reduce(
      (sum, s) => sum + Object.values(s.reactions || {}).reduce((a, b) => a + b, 0),
      0
    );
    const totalReplies = stories.reduce((sum, s) => sum + (s.replies?.length || 0), 0);
    const highlightsCount = stories.filter((s) => s.pinnedHighlight || s.archived).length;
    const pollVotes = stories.reduce(
      (sum, s) => sum + (s.poll?.options.reduce((a, o) => a + o.votes, 0) || 0),
      0
    );
    return {
      totalStories: stories.length,
      ownStories: own.length,
      totalViews,
      totalReactions,
      totalReplies,
      highlightsCount,
      pollVotes,
    };
  }, [stories]);

  if (!open) return null;

  const q = searchQuery.trim().toLowerCase();
  const matchSearch = (text: string) => !q || text.toLowerCase().includes(q);

  const toggleUidInList = (
    key: 'closeFriendIds' | 'excludedUserIds' | 'selectedViewerIds',
    uid: string
  ) => {
    const list = settings[key] || [];
    const next = list.includes(uid) ? list.filter((x) => x !== uid) : [...list, uid];
    onUpdate({ [key]: next });
  };

  const handleAddKeyword = () => {
    const clean = newKeyword.trim().slice(0, 40);
    if (!clean) return;
    if (!settings.blockedReplyKeywords.includes(clean)) {
      onUpdate({ blockedReplyKeywords: [...settings.blockedReplyKeywords, clean] });
    }
    setNewKeyword('');
  };

  const handleAddAlbum = () => {
    const clean = newAlbum.trim().slice(0, 28);
    if (!clean) return;
    if (!settings.customHighlightAlbums.includes(clean)) {
      onUpdate({ customHighlightAlbums: [...settings.customHighlightAlbums, clean] });
    }
    setNewAlbum('');
  };

  const handleAddMutedName = () => {
    const clean = newMutedName.trim().slice(0, 60);
    if (!clean) return;
    if (!settings.mutedAuthorNames.includes(clean)) {
      onUpdate({ mutedAuthorNames: [...settings.mutedAuthorNames, clean] });
    }
    setNewMutedName('');
  };

  const handleExportSettings = () => {
    try {
      const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `assem-story-settings-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast?.('تم تصدير إعدادات القصة بنجاح');
    } catch {
      onToast?.('تعذر تصدير الإعدادات');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<StorySettings>;
        const clean = sanitizeStorySettings(parsed);
        onImport(clean);
        onToast?.('تم استيراد إعدادات القصة وتطبيقها فوراً');
      } catch {
        onToast?.('ملف الإعدادات غير صالح');
      }
    };
    reader.readAsText(file);
  };

  const previewTheme = getStoryTheme(settings.defaultThemeId);
  const previewFilter = STORY_FILTER_CSS[settings.defaultFilter].css;
  const alignCls =
    settings.defaultTextAlign === 'right'
      ? 'text-right'
      : settings.defaultTextAlign === 'left'
      ? 'text-left'
      : 'text-center';

  const activeUidKey =
    peopleListMode === 'close'
      ? 'closeFriendIds'
      : peopleListMode === 'excluded'
      ? 'excludedUserIds'
      : 'selectedViewerIds';

  return (
    <div
      className="fixed inset-0 z-[145] bg-black/82 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => {
        stopStoryAmbientAudio();
        onClose();
      }}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-4xl h-[92vh] sm:h-[86vh] max-h-[820px] rounded-t-3xl sm:rounded-3xl bg-slate-950 border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
      >
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />

        {/* Mobile Grab Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                مركز إعدادات القصة والحالة المتقدم
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                الخصوصية · المدة والأرشيف · التفاعل والحماية · الاستوديو البصري · المشغل والصوت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportSettings}
              className="hidden sm:flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 hover:border-cyan-400/40 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopStoryAmbientAudio();
                onClose();
              }}
              className="w-10 h-10 rounded-xl bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="إغلاق إعدادات القصة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search + Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-white/10 bg-slate-950/90 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث داخل إعدادات القصة (مثلاً: التخفي، المدة، الصوت، الردود، الفلتر)..."
              className="w-full rounded-xl bg-slate-900 border border-white/10 pr-9 pl-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400/60"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 cosmic-scroll">
            {TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                    active
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-900/80 text-slate-300 border-white/10 hover:text-white hover:border-white/25'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto cosmic-scroll p-4 sm:p-6 space-y-5">
          {/* 1. PRIVACY & AUDIENCE */}
          {activeTab === 'privacy' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-white">من يمكنه مشاهدة قصصي وحالاتي افتراضياً؟</h3>
                  <span className="text-[11px] text-cyan-300 font-bold">
                    الحالي: {STORY_AUDIENCE_META[settings.defaultAudience].label}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(Object.keys(STORY_AUDIENCE_META) as StoryAudience[]).map((aud) => {
                    const meta = STORY_AUDIENCE_META[aud];
                    const selected = settings.defaultAudience === aud;
                    return (
                      <button
                        key={aud}
                        type="button"
                        onClick={() => onUpdate({ defaultAudience: aud })}
                        className={`text-right rounded-2xl border p-3.5 space-y-1 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-slate-900 border-cyan-400/70'
                            : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-extrabold ${selected ? 'text-white' : 'text-slate-200'}`}>
                            {meta.label}
                          </span>
                          {selected && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{meta.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {matchSearch('وضع التخفي الشبح مشاهدة بدون اسم stealth') && (
                  <ToggleCard
                    title="وضع التخفي الذكي (الشبح)"
                    description="شاهد قصص الآخرين دون تسجيل اسمك أو ظهورك في قائمة المشاهدات."
                    checked={settings.stealthView}
                    onChange={(v) => onUpdate({ stealthView: v })}
                    accent="emerald"
                  />
                )}
                {matchSearch('إيصالات المشاهدة read receipts') && (
                  <ToggleCard
                    title="إيصالات المشاهدة"
                    description="إظهار عدد وقائمة من شاهدوا قصتك داخل العارض."
                    checked={settings.showViewReceipts}
                    onChange={(v) => onUpdate({ showViewReceipts: v })}
                  />
                )}
                {matchSearch('حماية المحتوى منع النسخ screenshot protect') && (
                  <ToggleCard
                    title="حماية القصص من النسخ والحفظ"
                    description="تعطيل تحديد النص والحفظ السريع وإظهار شارة حماية داخل القصة."
                    checked={settings.protectContent}
                    onChange={(v) => onUpdate({ protectContent: v })}
                    accent="amber"
                  />
                )}
                {matchSearch('الظهور في الاستكشاف العام discovery') && (
                  <ToggleCard
                    title="الظهور في الاكتشاف العام"
                    description="السماح بعرض قصصك العامة في واجهة المجتمع واكتشاف الأعضاء."
                    checked={settings.showInPublicDiscovery}
                    onChange={(v) => onUpdate({ showInPublicDiscovery: v })}
                  />
                )}
              </div>

              {/* People Lists Manager */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-white">
                      إدارة قوائم الجمهور والمقربين
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      حدّد دائرة الأصدقاء المقربين، أو المستثنين، أو المختارين بدقة
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-white/10">
                    {(
                      [
                        { id: 'close', label: `المقربون (${settings.closeFriendIds.length})`, Icon: UserCheck },
                        { id: 'excluded', label: `المستثنون (${settings.excludedUserIds.length})`, Icon: UserMinus },
                        { id: 'selected', label: `المحددون (${settings.selectedViewerIds.length})`, Icon: Users },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPeopleListMode(id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          peopleListMode === id
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {otherUsers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    سجّل الدخول أو انتظر ظهور أعضاء المجتمع لاختيارهم في قائمة{' '}
                    {peopleListMode === 'close'
                      ? 'الأصدقاء المقربين'
                      : peopleListMode === 'excluded'
                      ? 'المستثنين'
                      : 'المحددين'}
                    .
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-44 overflow-y-auto cosmic-scroll">
                    {otherUsers.map((u) => {
                      const active = settings[activeUidKey].includes(u.uid);
                      return (
                        <button
                          key={u.uid}
                          type="button"
                          onClick={() => toggleUidInList(activeUidKey, u.uid)}
                          className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                              : 'bg-slate-950/80 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <span className="text-xs font-bold truncate">{u.displayName}</span>
                          {active ? (
                            <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                          ) : (
                            <Plus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Muted Authors */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-amber-300" />
                  <h4 className="text-xs sm:text-sm font-extrabold text-white">
                    إخفاء وكتم قصص أعضاء محددين ({settings.mutedAuthorNames.length})
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={newMutedName}
                    onChange={(e) => setNewMutedName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddMutedName()}
                    placeholder="اكتب اسم الحساب لكتم قصصه من الشريط..."
                    className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    onClick={handleAddMutedName}
                    className="min-h-[40px] px-4 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    كتم
                  </button>
                </div>
                {settings.mutedAuthorNames.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {settings.mutedAuthorNames.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() =>
                          onUpdate({
                            mutedAuthorNames: settings.mutedAuthorNames.filter((x) => x !== name),
                          })
                        }
                        className="px-3 py-1 rounded-xl bg-slate-950 border border-white/15 text-xs text-slate-200 hover:border-rose-400/50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{name}</span>
                        <X className="w-3 h-3 text-rose-300" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. EXPIRY & ARCHIVE */}
          {activeTab === 'expiry' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-white">مدة بقاء القصة الافتراضية قبل الاختفاء</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {STORY_EXPIRY_OPTIONS.map((opt) => {
                    const active = settings.defaultExpiryHours === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onUpdate({ defaultExpiryHours: opt.value })}
                        className={`min-h-[52px] rounded-2xl border p-3 text-right transition-colors cursor-pointer ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400 text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="text-sm font-extrabold block tabular-nums">{opt.short}</span>
                        <span className="text-[11px] text-slate-400 block">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <ToggleCard
                  title="أرشفة تلقائية بعد انتهاء الوقت"
                  description="احتفظ بنسخة من قصصك المنتهية في الأرشيف والملف الشخصي."
                  checked={settings.autoArchive}
                  onChange={(v) => onUpdate({ autoArchive: v })}
                  accent="emerald"
                />
                <ToggleCard
                  title="مزامنة القصص المحلية مع السحابة"
                  description="نسخ قصصك الجديدة تلقائياً إلى القصص السحابية الحية عند الاتصال."
                  checked={settings.syncLocalToCloud}
                  onChange={(v) => onUpdate({ syncLocalToCloud: v })}
                />
                <ToggleCard
                  title="إخفاء القصص المنتهية تلقائياً"
                  description="تنظيف شريط الحالات فوراً من القصص التي تجاوزت مدتها."
                  checked={settings.hideExpiredAutomatically}
                  onChange={(v) => onUpdate({ hideExpiredAutomatically: v })}
                />
                <ToggleCard
                  title="تذكير قبل انتهاء القصة"
                  description="تنبيه لطيف قبل حذف القصة بساعة لتثبيتها في الأبرز إن رغبت."
                  checked={settings.reminderBeforeExpiry}
                  onChange={(v) => onUpdate({ reminderBeforeExpiry: v })}
                  accent="amber"
                />
              </div>

              {/* Highlight Albums Manager */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Archive className="w-4 h-4 text-fuchsia-300" />
                  <h4 className="text-xs sm:text-sm font-extrabold text-white">
                    ألبومات القصص المميزة المثبّتة (Highlights)
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={newAlbum}
                    onChange={(e) => setNewAlbum(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddAlbum()}
                    placeholder="أضف ألبوماً جديداً (مثلاً: رحلاتي، مراجعات كتب)..."
                    className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-fuchsia-400/60"
                  />
                  <button
                    type="button"
                    onClick={handleAddAlbum}
                    className="min-h-[40px] px-4 rounded-xl bg-fuchsia-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    إضافة ألبوم
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {settings.customHighlightAlbums.map((album) => {
                    const isDef = settings.defaultHighlightAlbum === album;
                    return (
                      <div
                        key={album}
                        className={`rounded-xl border px-3 py-1.5 flex items-center gap-2 text-xs font-bold ${
                          isDef
                            ? 'bg-fuchsia-500/20 border-fuchsia-400 text-white'
                            : 'bg-slate-950 border-white/15 text-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onUpdate({ defaultHighlightAlbum: album })}
                          className="cursor-pointer"
                          title="تعيين كألبوم افتراضي"
                        >
                          {album} {isDef ? '(افتراضي)' : ''}
                        </button>
                        {settings.customHighlightAlbums.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = settings.customHighlightAlbums.filter((x) => x !== album);
                              onUpdate({
                                customHighlightAlbums: next,
                                defaultHighlightAlbum: isDef ? next[0] : settings.defaultHighlightAlbum,
                              });
                            }}
                            className="text-slate-400 hover:text-rose-300 cursor-pointer"
                            aria-label={`حذف ألبوم ${album}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. INTERACTIONS & MODERATION */}
          {activeTab === 'interactions' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-white">صلاحيات الرد على قصصك</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(Object.keys(STORY_REPLY_POLICY_META) as StoryReplyPolicy[]).map((pol) => {
                    const meta = STORY_REPLY_POLICY_META[pol];
                    const active = settings.replyPolicy === pol;
                    return (
                      <button
                        key={pol}
                        type="button"
                        onClick={() => onUpdate({ replyPolicy: pol })}
                        className={`rounded-2xl border p-3 text-right space-y-1 cursor-pointer transition-colors ${
                          active
                            ? 'bg-slate-900 border-cyan-400 text-white'
                            : 'bg-slate-950/75 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="text-xs font-extrabold block">{meta.label}</span>
                        <span className="text-[11px] text-slate-400 block leading-relaxed">{meta.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <ToggleCard
                  title="السماح بالتفاعلات السريعة (إيموجي)"
                  description="إظهار شريط التفاعلات الفورية داخل عارض القصة."
                  checked={settings.allowReactions}
                  onChange={(v) => onUpdate({ allowReactions: v })}
                />
                <ToggleCard
                  title="السماح بإعادة المشاركة والاقتباس"
                  description="تمكين الآخرين من نسخ أو إعادة نشر قصتك كحالة جديدة."
                  checked={settings.allowReshare}
                  onChange={(v) => onUpdate({ allowReshare: v })}
                />
                <ToggleCard
                  title="تفعيل ملصقات الاستطلاع والأسئلة"
                  description="السماح بالتصويت في الاستطلاعات وإرسال إجابات الأسئلة."
                  checked={settings.allowStickerVotes}
                  onChange={(v) => onUpdate({ allowStickerVotes: v })}
                  accent="emerald"
                />
                <ToggleCard
                  title="السماح بالأسئلة المجهولة افتراضياً"
                  description="إتاحة إرسال الأسئلة بصندوق القصة دون كشف اسم المرسل."
                  checked={settings.allowAnonymousQuestions}
                  onChange={(v) => onUpdate({ allowAnonymousQuestions: v })}
                  accent="fuchsia"
                />
                <ToggleCard
                  title="تصفية الردود المسيئة تلقائياً"
                  description="منع الردود التي تحتوي على كلمات محظورة حددتها بنفسك."
                  checked={settings.filterReplies}
                  onChange={(v) => onUpdate({ filterReplies: v })}
                  accent="amber"
                />
                <ToggleCard
                  title="كتم الردود المزعجة المتكررة"
                  description="تقييد الإرسال المتكرر السريع للحفاظ على راحة حسابك."
                  checked={settings.autoMuteSpamReplies}
                  onChange={(v) => onUpdate({ autoMuteSpamReplies: v })}
                />
              </div>

              {/* Blocked Keywords */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-rose-300" />
                  <h4 className="text-xs sm:text-sm font-extrabold text-white">
                    قائمة الكلمات المحظورة في الردود ({settings.blockedReplyKeywords.length})
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddKeyword()}
                    placeholder="أضف كلمة أو عبارة لمنعها من ردود قصتك..."
                    className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-rose-400/60"
                  />
                  <button
                    type="button"
                    onClick={handleAddKeyword}
                    className="min-h-[40px] px-4 rounded-xl bg-rose-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    حظر كلمة
                  </button>
                </div>
                {settings.blockedReplyKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {settings.blockedReplyKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() =>
                          onUpdate({
                            blockedReplyKeywords: settings.blockedReplyKeywords.filter((x) => x !== kw),
                          })
                        }
                        className="px-3 py-1 rounded-xl bg-rose-950/50 border border-rose-400/35 text-xs text-rose-100 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{kw}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. APPEARANCE & VISUAL STUDIO */}
          {activeTab === 'appearance' && (
            <div className="grid lg:grid-cols-[1fr_260px] gap-5 items-start">
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-slate-200">الخلفية اللونية الافتراضية (12 قالباً)</h3>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {STORY_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdate({ defaultThemeId: t.id })}
                        title={t.label}
                        className={`h-11 rounded-xl border-2 cursor-pointer transition-transform ${t.gradientClass} ${
                          settings.defaultThemeId === t.id
                            ? 'border-white scale-105'
                            : 'border-white/15 opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-300 block">تأثير الخلفية</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(Object.keys(STORY_BG_EFFECT_META) as StoryBgEffect[]).map((fx) => (
                        <button
                          key={fx}
                          type="button"
                          onClick={() => onUpdate({ defaultBgEffect: fx })}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                            settings.defaultBgEffect === fx
                              ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {STORY_BG_EFFECT_META[fx]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-300 block">الخط والحجم والمحاذاة</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['cairo', 'amiri', 'tajawal'] as StoryFontPresetId[]).map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => onUpdate({ defaultFontId: fid })}
                          className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                            settings.defaultFontId === fid
                              ? 'bg-fuchsia-500 text-white border-fuchsia-300'
                              : 'bg-slate-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {fid === 'cairo' ? 'حديث' : fid === 'amiri' ? 'أدبي' : 'ناعم'}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['sm', 'md', 'lg', 'xl'] as StoryTextSize[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => onUpdate({ defaultTextSize: sz })}
                          className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                            settings.defaultTextSize === sz
                              ? 'bg-white text-slate-950 border-white'
                              : 'bg-slate-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {sz === 'sm' ? 'صغير' : sz === 'md' ? 'وسط' : sz === 'lg' ? 'كبير' : 'ضخم'}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['right', 'center', 'left'] as StoryTextAlign[]).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => onUpdate({ defaultTextAlign: al })}
                          className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                            settings.defaultTextAlign === al
                              ? 'bg-cyan-500/30 text-cyan-100 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {al === 'right' ? 'يمين' : al === 'center' ? 'وسط' : 'يسار'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-300 block">فلتر الصور والعرض</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(STORY_FILTER_CSS) as StoryFilterId[]).map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => onUpdate({ defaultFilter: fid })}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                            settings.defaultFilter === fid
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-slate-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {STORY_FILTER_CSS[fid].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-300 block">نمط حلقة الصورة وحركة النص</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['gradient', 'طيف'],
                          ['neon', 'نيون'],
                          ['gold', 'ذهبي'],
                          ['minimal', 'هادئ'],
                          ['dashed', 'متقطع'],
                        ] as Array<[StoryRingStyle, string]>
                      ).map(([rid, rlabel]) => (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => onUpdate({ ringStyle: rid })}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer flex items-center gap-1.5 ${
                            settings.ringStyle === rid
                              ? 'bg-slate-800 border-white text-white'
                              : 'bg-slate-900 border-white/10 text-slate-300'
                          }`}
                        >
                          <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${STORY_RING_CLASSES[rid]}`} />
                          <span>{rlabel}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['none', 'ثابت'],
                          ['fade', 'ظهور'],
                          ['float', 'طفو'],
                          ['glow', 'توهج'],
                          ['slide', 'انزلاق'],
                        ] as Array<[StoryTextAnimation, string]>
                      ).map(([aid, alabel]) => (
                        <button
                          key={aid}
                          type="button"
                          onClick={() => onUpdate({ defaultTextAnimation: aid })}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                            settings.defaultTextAnimation === aid
                              ? 'bg-purple-500/35 border-purple-300 text-white'
                              : 'bg-slate-900 border-white/10 text-slate-400'
                          }`}
                        >
                          {alabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <ToggleCard
                    title="إظهار شارة المزاج"
                    description="عرض رمز وحالة المزاج في أعلى القصة."
                    checked={settings.showMoodBadge}
                    onChange={(v) => onUpdate({ showMoodBadge: v })}
                  />
                  <ToggleCard
                    title="إظهار عداد الوقت المتبقي"
                    description="عرض المدة المتبقية قبل اختفاء القصة."
                    checked={settings.showExpiryTimer}
                    onChange={(v) => onUpdate({ showExpiryTimer: v })}
                  />
                  <ToggleCard
                    title="إظهار علامة مائية باسمك"
                    description="إضافة توقيع خفيف أسفل قصتك لحماية الهوية."
                    checked={settings.showAuthorWatermark}
                    onChange={(v) => onUpdate({ showAuthorWatermark: v })}
                    accent="amber"
                  />
                  <ToggleCard
                    title="تقديم القصص غير المشاهَدة أولاً"
                    description="ترتيب شريط الحالات بحيث تظهر الجديدة في البداية."
                    checked={settings.highlightUnseenFirst}
                    onChange={(v) => onUpdate({ highlightUnseenFirst: v })}
                    accent="emerald"
                  />
                  <ToggleCard
                    title="إظهار بطاقة الاقتباس اليومي"
                    description="عرض الاقتباس الأدبي المُلهم أسفل شريط القصص."
                    checked={settings.showQuoteCard}
                    onChange={(v) => onUpdate({ showQuoteCard: v })}
                  />
                  <ToggleCard
                    title="إظهار عداد المشاهدات بالبطاقة"
                    description="عرض الرقم مباشرة على شريط القصة."
                    checked={settings.showViewCount}
                    onChange={(v) => onUpdate({ showViewCount: v })}
                  />
                </div>
              </div>

              {/* Live Preview Phone Card */}
              <div className="sticky top-0 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 block text-center">
                  معاينة حية لإعداداتك
                </span>
                <div
                  className={`relative rounded-3xl overflow-hidden border border-white/20 h-[380px] p-4 flex flex-col justify-between ${previewTheme.gradientClass}`}
                  style={{
                    filter: previewFilter,
                    backgroundImage: getBgEffectStyle(settings.defaultBgEffect),
                    backgroundSize: getBgEffectSize(settings.defaultBgEffect),
                  }}
                >
                  <div className="space-y-2">
                    <div className="h-1 rounded-full bg-white/30 overflow-hidden">
                      <div className="h-full w-2/3 bg-white" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-8 h-8 rounded-full p-[2px] bg-gradient-to-br ${STORY_RING_CLASSES[settings.ringStyle]}`}>
                          <span className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center text-[11px] font-extrabold text-white">
                            ع
                          </span>
                        </span>
                        <div>
                          <span className="text-xs font-extrabold text-white block">معاينة القصة</span>
                          <span className="text-[10px] text-white/75">
                            {settings.showTimestamp ? 'الآن' : ''}{' '}
                            {settings.showExpiryTimer ? `· ${settings.defaultExpiryHours === 0 ? 'مثبّتة' : `${settings.defaultExpiryHours}س`}` : ''}
                          </span>
                        </div>
                      </div>
                      {settings.showMoodBadge && (
                        <span className="text-[10px] font-bold text-white/90">✨ مستلهم</span>
                      )}
                    </div>
                  </div>

                  <p
                    className={`text-white leading-relaxed ${alignCls} ${STORY_FONT_CLASSES[settings.defaultFontId]} ${
                      settings.defaultTextSize === 'sm'
                        ? 'text-sm'
                        : settings.defaultTextSize === 'md'
                        ? 'text-base'
                        : settings.defaultTextSize === 'lg'
                        ? 'text-lg'
                        : 'text-xl'
                    } ${settings.defaultTextAnimation === 'glow' ? 'drop-shadow-[0_0_16px_rgba(255,255,255,0.75)]' : ''}`}
                  >
                    كل قصةٍ جميلة تبدأ بإعداداتٍ تعبّر عن ذوقك وخصوصيتك.
                  </p>

                  <div className="space-y-1.5 text-center">
                    {settings.showAuthorWatermark && (
                      <span className="text-[10px] text-white/60 block">© منصة عاصم</span>
                    )}
                    <div className="flex items-center justify-center gap-2 text-[10px] text-white/80">
                      {settings.stealthView && (
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" /> تخفي
                        </span>
                      )}
                      {settings.protectContent && (
                        <span className="flex items-center gap-1">
                          <Lock className="w-3 h-3" /> محمية
                        </span>
                      )}
                      <span className="tabular-nums">{settings.slideDurationSec} ثوانٍ</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. PLAYBACK, AUDIO & ACCESSIBILITY */}
          {activeTab === 'playback' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/10 bg-slate-900/65 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">مدة عرض كل شريحة تلقائياً</h3>
                    <p className="text-[11px] text-slate-400">من 3 ثوانٍ سريعة حتى 15 ثانية لقراءة مريحة</p>
                  </div>
                  <span className="text-lg font-extrabold text-cyan-300 tabular-nums">
                    {settings.slideDurationSec} ثانية
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={15}
                  step={1}
                  value={settings.slideDurationSec}
                  onChange={(e) => onUpdate({ slideDurationSec: Number(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              {/* Ambient Sound Picker */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/65 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-cyan-300" />
                    <h3 className="text-sm font-extrabold text-white">الأجواء الصوتية عند فتح القصة</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => stopStoryAmbientAudio()}
                    className="text-[11px] font-bold text-slate-400 hover:text-white cursor-pointer"
                  >
                    إيقاف المعاينة
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['none', 'صامت'],
                      ['rain', 'مطر هادئ'],
                      ['cosmic', 'فضاء عميق'],
                      ['chime', 'نغمة ترحيب'],
                    ] as Array<[StoryAmbientSound, string]>
                  ).map(([snd, label]) => (
                    <button
                      key={snd}
                      type="button"
                      onClick={() => {
                        onUpdate({ ambientSoundOnOpen: snd });
                        if (snd === 'none') stopStoryAmbientAudio();
                        else playStoryAmbientAudio(snd);
                      }}
                      className={`min-h-[44px] rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                        settings.ambientSoundOnOpen === snd
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <ToggleCard
                  title="الانتقال التلقائي بين القصص"
                  description="التحرك للشريحة التالية تلقائياً عند انتهاء المؤقت."
                  checked={settings.autoAdvance}
                  onChange={(v) => onUpdate({ autoAdvance: v })}
                />
                <ToggleCard
                  title="إعادة التشغيل المتواصل (Loop)"
                  description="العودة لأول قصة تلقائياً بعد نهاية القائمة."
                  checked={settings.loopStories}
                  onChange={(v) => onUpdate({ loopStories: v })}
                />
                <ToggleCard
                  title="الضغط المطوّل للإيقاف المؤقت"
                  description="إيقاف مؤقت سلس عند لمس الشاشة أو الضغط المستمر."
                  checked={settings.holdToPause}
                  onChange={(v) => onUpdate({ holdToPause: v })}
                />
                <ToggleCard
                  title="التنقل باللمس يميناً ويساراً"
                  description="النقر على طرفي الشاشة للانتقال بين القصص بسرعة."
                  checked={settings.tapZonesEnabled}
                  onChange={(v) => onUpdate({ tapZonesEnabled: v })}
                />
                <ToggleCard
                  title="اختصارات لوحة المفاتيح"
                  description="الأسهم للتنقل، المسافة للإيقاف، وEsc للإغلاق."
                  checked={settings.keyboardShortcuts}
                  onChange={(v) => onUpdate({ keyboardShortcuts: v })}
                />
                <ToggleCard
                  title="كتم الفيديو افتراضياً"
                  description="بدء قصص الفيديو بدون صوت حتى تضغط للتشغيل."
                  checked={settings.muteVideoByDefault}
                  onChange={(v) => onUpdate({ muteVideoByDefault: v })}
                />
                <ToggleCard
                  title="قراءة النص صوتياً تلقائياً"
                  description="نطق القصص النصية بصوت عربي هادئ عند الفتح."
                  checked={settings.autoNarrateText}
                  onChange={(v) => onUpdate({ autoNarrateText: v })}
                  accent="emerald"
                />
                <ToggleCard
                  title="وضع توفير البيانات والبطارية"
                  description="تقليل الحركة ومنع التشغيل التلقائي للوسائط الثقيلة."
                  checked={settings.dataSaver}
                  onChange={(v) => onUpdate({ dataSaver: v })}
                  accent="amber"
                />
                <ToggleCard
                  title="تباين عالٍ للنصوص"
                  description="تحسين وضوح الخط فوق الصور والخلفيات المضيئة."
                  checked={settings.highContrastText}
                  onChange={(v) => onUpdate({ highContrastText: v })}
                />
                <ToggleCard
                  title="اهتزاز لمسي خفيف (Haptics)"
                  description="استجابة لمسية عند التفاعل والتصويت على الهواتف."
                  checked={settings.hapticFeedback}
                  onChange={(v) => onUpdate({ hapticFeedback: v })}
                />
              </div>
            </div>
          )}

          {/* 6. SMART COMPOSER & INSIGHTS */}
          {activeTab === 'insights' && (
            <div className="space-y-5">
              {/* Real Computed Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {[
                  { label: 'إجمالي القصص', value: analytics.totalStories },
                  { label: 'قصصك المنشورة', value: analytics.ownStories },
                  { label: 'المشاهدات', value: analytics.totalViews },
                  { label: 'التفاعلات', value: analytics.totalReactions },
                  { label: 'الردود', value: analytics.totalReplies },
                  { label: 'أصوات الاستطلاعات', value: analytics.pollVotes },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-2xl border border-white/10 bg-slate-900/75 p-3 text-center space-y-1"
                  >
                    <span className="text-xl font-extrabold text-white tabular-nums block">{m.value}</span>
                    <span className="text-[11px] text-slate-400 block">{m.label}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-fuchsia-300" />
                  <span>نبرة التحسين الذكي لنصوص القصص</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['literary', 'أدبي بليغ'],
                      ['warm', 'دافئ وودود'],
                      ['concise', 'مختصر ومؤثر'],
                      ['engaging', 'مشوّق وتفاعلي'],
                    ] as const
                  ).map(([tone, label]) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => onUpdate({ aiPolishTone: tone })}
                      className={`min-h-[42px] rounded-xl border text-xs font-extrabold cursor-pointer ${
                        settings.aiPolishTone === tone
                          ? 'bg-fuchsia-500 text-white border-fuchsia-300'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <ToggleCard
                  title="إشعارات الردود على القصة"
                  description="تنبيهك فوراً عند وصول رد جديد على حالتك."
                  checked={settings.notifyOnStoryReply}
                  onChange={(v) => onUpdate({ notifyOnStoryReply: v })}
                />
                <ToggleCard
                  title="إشعارات التفاعلات"
                  description="إبلاغك عندما يتفاعل أحدهم برمز تعبيري مع قصتك."
                  checked={settings.notifyOnStoryReaction}
                  onChange={(v) => onUpdate({ notifyOnStoryReaction: v })}
                />
                <ToggleCard
                  title="إشعارات تصويت الاستطلاعات"
                  description="متابعة تفاعل القراء مع ملصقات التصويت."
                  checked={settings.notifyOnPollVote}
                  onChange={(v) => onUpdate({ notifyOnPollVote: v })}
                />
                <ToggleCard
                  title="حفظ المسودة تلقائياً"
                  description="الاحتفاظ بنص قصتك عند إغلاق المحرر قبل النشر."
                  checked={settings.saveDraftOnClose}
                  onChange={(v) => onUpdate({ saveDraftOnClose: v })}
                  accent="emerald"
                />
                <ToggleCard
                  title="إظهار إحصائيات القصة داخل العارض"
                  description="عرض ملخص المشاهدات والتفاعلات لصاحب القصة."
                  checked={settings.showInlineInsights}
                  onChange={(v) => onUpdate({ showInlineInsights: v })}
                />
                <ToggleCard
                  title="تأكيد قبل حذف القصة"
                  description="حماية إضافية تمنع الحذف غير المقصود."
                  checked={settings.confirmBeforeDelete}
                  onChange={(v) => onUpdate({ confirmBeforeDelete: v })}
                  accent="amber"
                />
                <ToggleCard
                  title="قصص المشاهدة لمرة واحدة افتراضياً"
                  description="إخفاء القصة تلقائياً عن المشاهد فور إغلاقها بعد الفتح الأول."
                  checked={settings.defaultViewOnce === true}
                  onChange={(v) => onUpdate({ defaultViewOnce: v })}
                  accent="amber"
                />
                <ToggleCard
                  title="السحب الأفقي للتنقل بين القصص"
                  description="التمرير بإصبعك يميناً أو يساراً للانتقال السريع داخل العارض."
                  checked={settings.enableSwipeGestures !== false}
                  onChange={(v) => onUpdate({ enableSwipeGestures: v })}
                />
                <ToggleCard
                  title="إظهار الترجمة النصية للقصص الصوتية"
                  description="عرض نص التفريغ الصوتي أسفل القصة تلقائياً عند توفره."
                  checked={settings.showSubtitlesByDefault !== false}
                  onChange={(v) => onUpdate({ showSubtitlesByDefault: v })}
                  accent="emerald"
                />
                <ToggleCard
                  title="تحويل القصة الصوتية إلى نص تلقائياً"
                  description="تفعيل التفريغ المباشر أثناء تسجيل القصص الصوتية."
                  checked={settings.autoTranscribeVoiceStory !== false}
                  onChange={(v) => onUpdate({ autoTranscribeVoiceStory: v })}
                  accent="emerald"
                />
                <ToggleCard
                  title="إشعارات إجابات الاختبار التفاعلي (Quiz)"
                  description="تنبيهك عندما يجيب الأصدقاء على سؤال الاختبار في قصتك."
                  checked={settings.notifyOnQuizAnswer !== false}
                  onChange={(v) => onUpdate({ notifyOnQuizAnswer: v })}
                />
                <ToggleCard
                  title="إشعارات الإشارات (@mention)"
                  description="إبلاغك فوراً عند ذكرك في قصة أحد المستخدمين."
                  checked={settings.notifyOnMention !== false}
                  onChange={(v) => onUpdate({ notifyOnMention: v })}
                />
                <ToggleCard
                  title="السماح بجدولة القصص للنشر لاحقاً"
                  description="إضافة زر جدولة وقت النشر داخل محرر القصة."
                  checked={settings.allowScheduledStories !== false}
                  onChange={(v) => onUpdate({ allowScheduledStories: v })}
                />
                <ToggleCard
                  title="قياس نسبة إكمال مشاهدة القصة"
                  description="حساب عدد المشاهدين الذين أتمّوا القصة حتى نهايتها."
                  checked={settings.trackCompletionRate !== false}
                  onChange={(v) => onUpdate({ trackCompletionRate: v })}
                />
                <ToggleCard
                  title="تعديل الخصوصية بعد النشر"
                  description="تغيير الجمهور أو الردود أو العلامة المائية بعد نشر القصة."
                  checked={settings.allowPostPublishPrivacyEdit !== false}
                  onChange={(v) => onUpdate({ allowPostPublishPrivacyEdit: v })}
                />
                <ToggleCard
                  title="إعادة مشاركة أفضل إجابة كقصة بضغطة واحدة"
                  description="إظهار زر مشاركة الإجابات داخل لوحة تحليلات القصة."
                  checked={settings.autoShareBestAnswers !== false}
                  onChange={(v) => onUpdate({ autoShareBestAnswers: v })}
                />
              </div>

              {/* Backup & Reset */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Globe className="w-4 h-4 text-cyan-300" />
                  <span>تُحفظ إعداداتك تلقائياً وتُزامَن مع حسابك السحابي.</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportSettings}
                    className="min-h-[40px] px-3.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-slate-200 hover:border-cyan-400/50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تصدير JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-slate-200 hover:border-emerald-400/50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>استيراد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      onToast?.('تمت إعادة إعدادات القصة إلى الوضع الافتراضي');
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-bold text-rose-200 hover:bg-rose-500/25 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة الافتراضي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onImport({ ...DEFAULT_STORY_SETTINGS, ...settings, updatedAtMs: Date.now() });
                      onClose();
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-cyan-500 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تم وحفظ</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
