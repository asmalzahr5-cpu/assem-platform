import React, { useEffect, useRef, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  Bell,
  Camera,
  CheckCircle2,
  Database,
  Download,
  Eye,
  KeyRound,
  Layers,
  LogOut,
  MessageCircle,
  Mic,
  Palette,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  User,
  Users,
  Video,
  Volume2,
} from 'lucide-react';
import { auth, testConnection } from '../../firebase';
import type {
  AppSettings,
  CallRingtoneId,
  InterfaceLayout,
  NotificationSoundId,
  Novel,
  ReaderFontFamilyId,
  ReaderThemeId,
  SavedAccountProfile,
} from '../../types';
import {
  CALL_RINGTONE_OPTIONS,
  NOTIFICATION_SOUND_OPTIONS,
  playCallRingtone,
  playNotificationSound,
  setAmbientSpaceSound,
} from '../../utils/soundEngine';
import { UserAvatar } from '../Artwork';

interface SettingsPanelProps {
  settings: AppSettings;
  novels: Novel[];
  savedAccounts?: SavedAccountProfile[];
  activeSlotId?: string;
  onSwitchAccount?: (slotId: string) => void;
  onAddAccount?: () => void;
  onRemoveSavedAccount?: (slotId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetLocalCache: () => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

type SettingsTab =
  | 'account'
  | 'privacy'
  | 'chat'
  | 'calls'
  | 'appearance'
  | 'security';

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  novels,
  savedAccounts = [],
  activeSlotId = '[DEFAULT]',
  onSwitchAccount,
  onAddAccount,
  onRemoveSavedAccount,
  onUpdateSettings,
  onResetLocalCache,
  onLogout,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('account');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Audio / Video Hardware Enumeration & Self-Test
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [testingMedia, setTestingMedia] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const testVideoRef = useRef<HTMLVideoElement | null>(null);
  const testStreamRef = useRef<MediaStream | null>(null);

  // Security & Connection Check
  const [dbHealth, setDbHealth] = useState<'idle' | 'checking' | 'ok' | 'err'>(
    'idle'
  );
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const loadDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setMics(list.filter((d) => d.kind === 'audioinput'));
      setCams(list.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore if restricted
    }
  };

  useEffect(() => {
    if (activeTab === 'calls') {
      void loadDevices();
    }
    return () => {
      testStreamRef.current?.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
      setTestingMedia(false);
    };
  }, [activeTab]);

  useEffect(() => {
    if (!testingMedia) {
      testStreamRef.current?.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
      setMicLevel(0);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let ctx: AudioContext | null = null;

    navigator.mediaDevices
      ?.getUserMedia({
        audio: settings.preferredMicId
          ? { deviceId: { exact: settings.preferredMicId } }
          : true,
        video: settings.preferredCamId
          ? { deviceId: { exact: settings.preferredCamId } }
          : true,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        testStreamRef.current = stream;
        if (testVideoRef.current) testVideoRef.current.srcObject = stream;
        void loadDevices();

        try {
          ctx = new AudioContext();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(buf);
            const avg =
              buf.reduce((acc, v) => acc + v, 0) / Math.max(1, buf.length);
            setMicLevel(Math.min(100, Math.round((avg / 140) * 100)));
            rafId = requestAnimationFrame(tick);
          };
          tick();
        } catch {
          // AudioContext optional
        }
      })
      .catch(() => {
        setTestingMedia(false);
        onToast('يرجى السماح بصلاحية الميكروفون والكاميرا لاختبار الأجهزة');
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      void ctx?.close().catch(() => {});
      testStreamRef.current?.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
    };
  }, [testingMedia, settings.preferredMicId, settings.preferredCamId, onToast]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        onUpdateSettings({ photoUrl: canvas.toDataURL('image/jpeg', 0.82) });
        onToast('تم تحديث الصورة الشخصية');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSendPasswordReset = async () => {
    const email = auth.currentUser?.email || settings.contactValue;
    if (!email || !email.includes('@')) {
      onToast('إعادة تعيين كلمة المرور متاحة للحسابات المسجلة بالبريد الإلكتروني');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      onToast(`تم إرسال رابط تغيير كلمة المرور إلى ${email}`);
    } catch {
      onToast('تعذر إرسال رابط التغيير حالياً');
    }
  };

  const handleCheckFirestore = async () => {
    setDbHealth('checking');
    try {
      await testConnection(true);
      setDbHealth('ok');
      onToast('الاتصال بقاعدة البيانات نشط ومستقر');
    } catch {
      setDbHealth('err');
      onToast('تعذر الوصول للخادم حالياً');
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: {
        userName: settings.userName,
        role: settings.role,
        bio: settings.bio,
        favoriteGenre: settings.favoriteGenre,
        contactValue: settings.contactValue,
      },
      novelsCount: novels.length,
      novels,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('تم تصدير نسخة من بياناتك ومكتبتك');
  };

  const tabs: { id: SettingsTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'account', label: 'الحساب والملف الشخصي', icon: User },
    { id: 'privacy', label: 'الخصوصية والظهور', icon: Eye },
    { id: 'chat', label: 'الإشعارات والدردشة', icon: Bell },
    { id: 'calls', label: 'المكالمات والصوت والفيديو', icon: Video },
    { id: 'appearance', label: 'الواجهة والسمات والقراءة', icon: Palette },
    { id: 'security', label: 'الأمان وإدارة البيانات', icon: Shield },
  ];

  const ToggleRow: React.FC<{
    title: string;
    desc: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }> = ({ title, desc, checked, onChange }) => (
    <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/75 border border-white/10 hover:border-cyan-400/40 cursor-pointer transition-colors">
      <div>
        <p className="font-display font-bold text-xs sm:text-sm text-white">
          {title}
        </p>
        <p className="text-[11px] text-slate-300/80 mt-0.5">{desc}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-cyan-400 shrink-0"
      />
    </label>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {resetConfirmOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="cosmic-panel cosmic-panel-purple rounded-2xl max-w-md w-full p-5 space-y-4">
            <h4 className="font-display font-extrabold text-base text-white">
              تأكيد مسح ذاكرة التخزين المحلية
            </h4>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              سيتم إعادة ضبط الإعدادات البصرية والبيانات المؤقتة على هذا الجهاز فقط. لن يتم حذف حسابك أو سجل محادثاتك المحفوظ في السحابة نهائياً.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/20 text-xs font-bold text-slate-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetConfirmOpen(false);
                  onResetLocalCache();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white cursor-pointer"
              >
                تأكيد المسح المحلي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Top Interface Layout Switcher */}
      <div className="cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center">
            <Layers className="w-4 h-4 text-cyan-300" />
          </div>
          <div>
            <p className="font-display font-extrabold text-xs sm:text-sm text-white">
              نمط واجهة المنصة
            </p>
            <p className="text-[11px] text-sky-200/80">
              بدّل فوريّاً بين التصميم الكوني الثلاثي الأبعاد أو واتساب أو فيسبوك
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
          {(
            [
              { id: 'cosmic', label: 'الأصلي 3D', accent: 'border-cyan-400 bg-cyan-500/25 text-white' },
              { id: 'whatsapp', label: 'واجهة واتساب', accent: 'border-emerald-400 bg-emerald-500/25 text-white' },
              { id: 'facebook', label: 'واجهة فيسبوك', accent: 'border-blue-400 bg-blue-500/25 text-white' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                onUpdateSettings({ interfaceLayout: mode.id as InterfaceLayout });
                onToast(`تم تفعيل ${mode.label}`);
              }}
              className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                settings.interfaceLayout === mode.id
                  ? mode.accent
                  : 'bg-slate-900/85 border-white/10 text-slate-300 hover:border-white/30'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Settings Navigation Sidebar */}
        <aside className="lg:col-span-4 cosmic-panel cosmic-panel-cyan rounded-2xl p-3 space-y-1.5 h-fit">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                  active
                    ? 'bg-cyan-500/25 border-amber-300/80 text-white shadow-[0_0_18px_rgba(34,211,238,0.28)]'
                    : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-cyan-400/40 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-amber-300' : 'text-cyan-300'
                  }`}
                />
                <span className="font-display font-bold text-xs sm:text-sm">
                  {t.label}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Active Settings Content */}
        <section className="lg:col-span-8 cosmic-panel cosmic-panel-purple rounded-2xl p-5 space-y-5">
          {/* 1. ACCOUNT & PROFILE */}
          {activeTab === 'account' && (
            <div className="space-y-4">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  الحساب والملف الشخصي
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="btn-3d-cyan flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/60 text-cyan-100 text-xs font-bold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>تغيير الصورة</span>
                  </button>
                  {settings.photoUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ photoUrl: '' })}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-900/75 border border-cyan-400/25">
                <UserAvatar
                  size="lg"
                  withCrown={settings.showCrown !== false}
                  photoUrl={settings.photoUrl}
                />
                <div className="space-y-1">
                  <p className="font-display font-extrabold text-base text-white">
                    {settings.userName}
                  </p>
                  <p className="text-xs text-sky-200/80">
                    {settings.role || 'قارئ وكاتب'} •{' '}
                    {settings.favoriteGenre || 'الخيال والفانتازيا'}
                  </p>
                  {settings.contactValue && (
                    <p dir="ltr" className="text-xs text-cyan-300 font-semibold">
                      {settings.contactValue}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 block">
                  <span className="text-xs text-sky-200">الاسم المعروض</span>
                  <input
                    type="text"
                    value={settings.userName}
                    onChange={(e) =>
                      onUpdateSettings({ userName: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs text-sky-200">حالة الاتصال الظاهرة</span>
                  <input
                    type="text"
                    value={settings.onlineStatus}
                    onChange={(e) =>
                      onUpdateSettings({ onlineStatus: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs text-sky-200">الصفة الأدبية</span>
                  <input
                    type="text"
                    value={settings.role ?? ''}
                    onChange={(e) => onUpdateSettings({ role: e.target.value })}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs text-sky-200">التصنيف المفضل</span>
                  <input
                    type="text"
                    value={settings.favoriteGenre ?? ''}
                    onChange={(e) =>
                      onUpdateSettings({ favoriteGenre: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs text-sky-200">النبذة التعريفية</span>
                <textarea
                  rows={2}
                  value={settings.bio ?? ''}
                  onChange={(e) => onUpdateSettings({ bio: e.target.value })}
                  className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-400 resize-none"
                />
              </label>

              <ToggleRow
                title="إظهار التاج الذهبي فوق الصورة الشخصية"
                desc="يظهر التاج الملكي الذهبي بجوار اسمك في الدردشة والمجتمع"
                checked={settings.showCrown !== false}
                onChange={(v) => onUpdateSettings({ showCrown: v })}
              />

              {/* Multi-Account Switcher & Add Account */}
              <div className="rounded-2xl bg-slate-950/70 border border-cyan-400/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-extrabold text-sm text-cyan-200 flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      <span>الحسابات المسجلة والتبديل السلس</span>
                    </h4>
                    <p className="text-[11px] text-slate-300/80">
                      أضف أكثر من حساب وتنقل بينها بضغطة واحدة دون فقدان جلساتك
                    </p>
                  </div>
                  {onAddAccount && (
                    <button
                      type="button"
                      onClick={onAddAccount}
                      className="btn-3d-gold px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      + إضافة حساب جديد
                    </button>
                  )}
                </div>

                {savedAccounts.length > 0 && (
                  <div className="space-y-2">
                    {savedAccounts.map((acc) => {
                      const isActive = acc.slotId === activeSlotId;
                      return (
                        <div
                          key={acc.slotId}
                          className={`rounded-xl border p-2.5 flex items-center justify-between gap-2.5 ${
                            isActive
                              ? 'bg-cyan-500/15 border-amber-300/70'
                              : 'bg-slate-900/75 border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              size="sm"
                              withCrown={acc.showCrown !== false}
                              photoUrl={acc.photoUrl}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-display font-bold text-xs text-white truncate">
                                  {acc.displayName}
                                </span>
                                {isActive && (
                                  <span className="text-[10px] font-bold text-emerald-300">
                                    • نشط الآن
                                  </span>
                                )}
                              </div>
                              <p
                                dir="ltr"
                                className="text-[10.5px] text-sky-300/80 truncate text-right"
                              >
                                {acc.contactValue || acc.role || 'حساب مسجل'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isActive && onSwitchAccount && (
                              <button
                                type="button"
                                onClick={() => onSwitchAccount(acc.slotId)}
                                className="btn-3d-cyan px-3 py-1 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-100 text-[11px] font-bold cursor-pointer"
                              >
                                تبديل
                              </button>
                            )}
                            {!isActive && onRemoveSavedAccount && (
                              <button
                                type="button"
                                onClick={() => onRemoveSavedAccount(acc.slotId)}
                                aria-label="إزالة الحساب من القائمة"
                                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                {onAddAccount && (
                  <button
                    type="button"
                    onClick={onAddAccount}
                    className="btn-3d-cyan flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>إضافة حساب آخر</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. PRIVACY & PRESENCE */}
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <h3 className="font-display font-extrabold text-base text-white border-b border-white/10 pb-3">
                الخصوصية وحالة التواجد
              </h3>

              <ToggleRow
                title="إظهار حالة الاتصال للآخرين"
                desc="عرض نقطة الاتصال الخضراء للزملاء عند تواجدك على المنصة"
                checked={settings.showOnlineStatus}
                onChange={(v) => onUpdateSettings({ showOnlineStatus: v })}
              />

              <ToggleRow
                title="إرسال إشعارات القراءة (مقروءة ✓✓)"
                desc="إعلام الطرف الآخر فور قراءتك للرسائل داخل الدردشة الخاصة"
                checked={settings.readReceiptsEnabled}
                onChange={(v) => onUpdateSettings({ readReceiptsEnabled: v })}
              />

              <ToggleRow
                title="الظهور في دليل المستخدمين المسجلين"
                desc="السماح لأعضاء المنصة بالعثور عليك وبدء محادثة خاصة معك"
                checked={settings.discoverableInDirectory}
                onChange={(v) =>
                  onUpdateSettings({ discoverableInDirectory: v })
                }
              />

              <div className="space-y-2 pt-1">
                <span className="text-xs text-sky-200 block">
                  من يمكنه إجراء مكالمات صوتية أو فيديو معك؟
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['all', 'الجميع'],
                      ['chats', 'جهات المحادثة'],
                      ['none', 'لا أحد'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ allowIncomingCalls: val })
                      }
                      className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        settings.allowIncomingCalls === val
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. NOTIFICATIONS & CHAT */}
          {activeTab === 'chat' && (
            <div className="space-y-4">
              <h3 className="font-display font-extrabold text-base text-white border-b border-white/10 pb-3">
                الإشعارات وتفضيلات الدردشة
              </h3>

              <ToggleRow
                title="تنبيهات الرسائل الخاصة الجديدة"
                desc="إظهار شارة وإشعار فوري عند وصول رسالة من عضو آخر"
                checked={settings.chatNotifications}
                onChange={(v) => onUpdateSettings({ chatNotifications: v })}
              />

              <ToggleRow
                title="نغمات التنبيه والرنين"
                desc="تشغيل صوت تنبيه لطيف للرسائل والمكالمات الواردة"
                checked={settings.soundAlerts}
                onChange={(v) => onUpdateSettings({ soundAlerts: v })}
              />

              {/* Rich Notification & Community Sound Presets + Volume */}
              <div className="rounded-2xl bg-slate-950/75 border border-cyan-400/30 p-4 space-y-3.5">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-amber-300" />
                  <h4 className="font-display font-extrabold text-xs sm:text-sm text-white">
                    إعدادات أصوات الإشعارات والتنبيهات
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="text-xs text-sky-200 block">
                      نغمة إشعارات الدردشة والرسائل
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={settings.notificationSound}
                        onChange={(e) => {
                          const id = e.target.value as NotificationSoundId;
                          onUpdateSettings({ notificationSound: id });
                          playNotificationSound(id, settings.alertVolume);
                        }}
                        className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                      >
                        {NOTIFICATION_SOUND_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label} — {opt.desc}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          playNotificationSound(
                            settings.notificationSound,
                            settings.alertVolume
                          )
                        }
                        className="btn-3d-cyan px-3 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/55 text-cyan-100 text-xs font-bold shrink-0 cursor-pointer"
                      >
                        تجربة النغمة
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs text-sky-200 block">
                      نغمة إشعارات المجتمع والروايات
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={settings.communitySound}
                        onChange={(e) => {
                          const id = e.target.value as NotificationSoundId;
                          onUpdateSettings({ communitySound: id });
                          playNotificationSound(id, settings.alertVolume);
                        }}
                        className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                      >
                        {NOTIFICATION_SOUND_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          playNotificationSound(
                            settings.communitySound,
                            settings.alertVolume
                          )
                        }
                        className="btn-3d-purple px-3 py-2 rounded-xl bg-purple-500/20 border border-purple-400/55 text-purple-100 text-xs font-bold shrink-0 cursor-pointer"
                      >
                        تجربة
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-sky-200 font-bold">
                      مستوى صوت التنبيهات والرنين
                    </span>
                    <span className="text-amber-300 font-bold tabular-nums">
                      {settings.alertVolume}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.alertVolume}
                    onChange={(e) =>
                      onUpdateSettings({ alertVolume: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>

              <ToggleRow
                title="أصوات التفاعل والنقر الذكي"
                desc="تشغيل نقرة صوتية ناعمة عند فتح القوائم والتبديل بينها"
                checked={settings.uiSoundsEnabled}
                onChange={(v) => onUpdateSettings({ uiSoundsEnabled: v })}
              />

              <ToggleRow
                title="إشعارات المجتمع والمنشورات"
                desc="متابعة الردود والإعجابات الجديدة في قسم التواصل الاجتماعي"
                checked={settings.communityNotifications}
                onChange={(v) =>
                  onUpdateSettings({ communityNotifications: v })
                }
              />

              <ToggleRow
                title="الإرسال عبر مفتاح Enter"
                desc="اضغط Enter لإرسال الرسالة مباشرة و Shift+Enter لسطر جديد"
                checked={settings.enterToSend}
                onChange={(v) => onUpdateSettings({ enterToSend: v })}
              />

              <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-sky-200 font-bold">
                    حجم خط الرسائل في الدردشة
                  </span>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {settings.chatFontSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={22}
                  value={settings.chatFontSize}
                  onChange={(e) =>
                    onUpdateSettings({ chatFontSize: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          )}

          {/* 4. AUDIO & VIDEO CALL HARDWARE */}
          {activeTab === 'calls' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  أجهزة المكالمات الصوتية والفيديو
                </h3>
                <button
                  type="button"
                  onClick={() => void loadDevices()}
                  className="flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>تحديث الأجهزة</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1.5 block">
                  <span className="text-xs text-sky-200 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-cyan-300" />
                    <span>الميكروفون المفضل</span>
                  </span>
                  <select
                    value={settings.preferredMicId}
                    onChange={(e) =>
                      onUpdateSettings({ preferredMicId: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  >
                    <option value="">الافتراضي للنظام</option>
                    {mics.map((m, idx) => (
                      <option key={m.deviceId || idx} value={m.deviceId}>
                        {m.label || `ميكروفون ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs text-sky-200 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-purple-300" />
                    <span>الكاميرا المفضلة</span>
                  </span>
                  <select
                    value={settings.preferredCamId}
                    onChange={(e) =>
                      onUpdateSettings({ preferredCamId: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  >
                    <option value="">الافتراضي للنظام</option>
                    {cams.map((c, idx) => (
                      <option key={c.deviceId || idx} value={c.deviceId}>
                        {c.label || `كاميرا ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-sky-200 block">
                  جودة بث الفيديو المفضلة
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['low', '360p سريعة'],
                      ['medium', '720p متوازنة'],
                      ['high', '1080p فائقة'],
                    ] as const
                  ).map(([q, label]) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({ videoQuality: q })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        settings.videoQuality === q
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <ToggleRow
                title="إلغاء الصدى الذكي (Echo Cancellation)"
                desc="منع تداخل صوت السماعة مع الميكروفون أثناء المكالمات"
                checked={settings.echoCancellation}
                onChange={(v) => onUpdateSettings({ echoCancellation: v })}
              />

              <ToggleRow
                title="عزل الضوضاء المحيطة (Noise Suppression)"
                desc="تصفية الصوت لإبراز نبرة المتحدث بوضوح"
                checked={settings.noiseSuppression}
                onChange={(v) => onUpdateSettings({ noiseSuppression: v })}
              />

              <ToggleRow
                title="تشغيل الكاميرا تلقائياً عند مكالمات الفيديو"
                desc="يمكنك إيقاف هذا الخيار للانضمام بكاميرا مغلقة أولاً"
                checked={settings.autoEnableCamera}
                onChange={(v) => onUpdateSettings({ autoEnableCamera: v })}
              />

              {/* Call Ringtone & Dial Tone Controls */}
              <div className="rounded-2xl bg-slate-950/75 border border-purple-400/35 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-amber-300" />
                    <span>نغمات رنين المكالمات الصوتية والفيديو</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={settings.callRingtone}
                    onChange={(e) => {
                      const id = e.target.value as CallRingtoneId;
                      onUpdateSettings({ callRingtone: id });
                      playCallRingtone(id, settings.alertVolume);
                    }}
                    className="flex-1 min-w-[200px] bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
                  >
                    {CALL_RINGTONE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} — {opt.desc}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      playCallRingtone(settings.callRingtone, settings.alertVolume)
                    }
                    className="btn-3d-gold px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    تجربة الرنين
                  </button>
                </div>

                <ToggleRow
                  title="تكرار رنين المكالمة الواردة حتى الرد"
                  desc="إعادة تشغيل نغمة الرنين تلقائياً أثناء رنين المكالمة الواردة"
                  checked={settings.ringtoneLoop}
                  onChange={(v) => onUpdateSettings({ ringtoneLoop: v })}
                />

                <ToggleRow
                  title="نغمة انتظار الاتصال الصادر (Dial Tone)"
                  desc="تشغيل صوت انتظار متقطع عند الاتصال بعضو آخر حتى يرد"
                  checked={settings.dialToneEnabled}
                  onChange={(v) => onUpdateSettings({ dialToneEnabled: v })}
                />
              </div>

              {/* Live Hardware Self-Test */}
              <div className="rounded-xl bg-slate-950/75 border border-cyan-400/35 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-cyan-300" />
                    <span className="font-display font-bold text-xs text-white">
                      اختبار الميكروفون والكاميرا مباشرة
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTestingMedia((v) => !v)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      testingMedia
                        ? 'bg-rose-600 text-white'
                        : 'bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950'
                    }`}
                  >
                    {testingMedia ? 'إيقاف الاختبار' : 'بدء الاختبار'}
                  </button>
                </div>

                {testingMedia && (
                  <div className="space-y-3">
                    <div className="aspect-video max-h-48 mx-auto rounded-xl overflow-hidden bg-slate-900 border border-cyan-400/40">
                      <video
                        ref={testVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover scale-x-[-1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-cyan-200">
                        <span>مستوى التقاط الميكروفون:</span>
                        <span className="tabular-nums">{micLevel}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-amber-300 transition-all duration-75"
                          style={{ width: `${micLevel}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. APPEARANCE, COSMIC WORLD & READER */}
          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <h3 className="font-display font-extrabold text-base text-white border-b border-white/10 pb-3">
                الواجهة وتفضيلات العرض والقراءة
              </h3>

              {/* Full Interface Mode Selector */}
              <div className="space-y-2">
                <span className="text-xs text-sky-200 block font-bold">
                  اختيار شكل وتصميم الواجهة الكاملة
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'cosmic',
                        title: 'الخيار الأصلي (الكوني 3D)',
                        desc: 'خلفية فضائية ثلاثية الأبعاد، قوائم مضيئة طائرة وقوائم الصور والفيديو المحلقة',
                        icon: Sparkles,
                        activeCls: 'border-cyan-400 bg-cyan-500/20 shadow-[0_0_20px_rgba(34,211,238,0.25)]',
                        iconCls: 'text-cyan-300',
                      },
                      {
                        id: 'whatsapp',
                        title: 'نفس واجهة واتساب',
                        desc: 'تصميم واتساب ويب الأخضر الداكن مع شريط الدردشات والحالات والمكالمات',
                        icon: MessageCircle,
                        activeCls: 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.25)]',
                        iconCls: 'text-emerald-400',
                      },
                      {
                        id: 'facebook',
                        title: 'نفس واجهة فيسبوك',
                        desc: 'تصميم فيسبوك الأزرق بثلاثة أعمدة، قصص الروايات، منشورات الصور والفيديو',
                        icon: Users,
                        activeCls: 'border-blue-400 bg-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.25)]',
                        iconCls: 'text-blue-400',
                      },
                    ] as const
                  ).map((opt) => {
                    const OptIcon = opt.icon;
                    const active = settings.interfaceLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ interfaceLayout: opt.id });
                          onToast(`تم تغيير الواجهة إلى: ${opt.title}`);
                        }}
                        className={`p-3 rounded-xl border-2 text-right space-y-1.5 cursor-pointer transition-all ${
                          active
                            ? opt.activeCls
                            : 'bg-slate-900/80 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <OptIcon className={`w-4 h-4 ${opt.iconCls}`} />
                          {active && (
                            <CheckCircle2 className="w-4 h-4 text-amber-300" />
                          )}
                        </div>
                        <p className="font-display font-extrabold text-xs text-white">
                          {opt.title}
                        </p>
                        <p className="text-[10.5px] text-slate-300 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-sky-200 block">
                  سمة الفضاء والأبراج ثلاثية الأبعاد
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['cosmic-classic', 'الكون الأزرق والبنفسجي'],
                      ['obsidian-pro', 'الأوبسيديان العميق'],
                      ['royal-gold', 'السديم الملكي الذهبي'],
                    ] as const
                  ).map(([theme, label]) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => onUpdateSettings({ cosmicTheme: theme })}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        settings.cosmicTheme === theme
                          ? 'bg-cyan-500/25 border-amber-300 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['high', 'كثافة أبراج وجزر عالية'],
                    ['normal', 'كثافة أبراج متوازنة'],
                  ] as const
                ).map(([density, label]) => (
                  <button
                    key={density}
                    type="button"
                    onClick={() => onUpdateSettings({ towerDensity: density })}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      settings.towerDensity === density
                        ? 'bg-purple-500/25 border-purple-300 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <span className="text-xs text-sky-200 block">
                  سرعة طيران وتكبير القوائم
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['ultra-slow', 'بطيء مهيب'],
                      ['slow', 'بطيء سلس'],
                      ['normal', 'سريع'],
                    ] as const
                  ).map(([speed, label]) => (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => onUpdateSettings({ flightSpeed: speed })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        settings.flightSpeed === speed
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-sky-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>شدة التوهج الكوني</span>
                  </span>
                  <span className="tabular-nums text-amber-300 font-bold">
                    {settings.glowIntensity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={120}
                  value={settings.glowIntensity}
                  onChange={(e) =>
                    onUpdateSettings({ glowIntensity: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <ToggleRow
                title="تفعيل النجوم المتحركة والغبار الكوني"
                desc="عرض ١٥٠٠ نجم ثلاثي الأبعاد في الخلفية الفانتازية"
                checked={settings.starsEnabled}
                onChange={(v) => onUpdateSettings({ starsEnabled: v })}
              />

              <ToggleRow
                title="الأجواء الصوتية الكونية الهادئة"
                desc="تشغيل خلفية صوتية هادئة ومريحة أثناء التصفح والقراءة"
                checked={settings.ambientSound}
                onChange={(v) => {
                  onUpdateSettings({ ambientSound: v });
                  setAmbientSpaceSound(v, settings.alertVolume);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="space-y-2 p-3 rounded-xl bg-slate-900/75 border border-white/10">
                  <div className="flex justify-between text-xs">
                    <span className="text-sky-200">حجم خط قارئ الروايات</span>
                    <span className="text-amber-300 tabular-nums">
                      {settings.readerFontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={30}
                    value={settings.readerFontSize}
                    onChange={(e) =>
                      onUpdateSettings({
                        readerFontSize: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-sky-200 block">
                    نمط صفحة القارئ
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        ['cosmic', 'كوني'],
                        ['obsidian', 'ليلي'],
                        ['parchment', 'ورقي'],
                        ['emerald', 'زمردي'],
                      ] as [ReaderThemeId, string][]
                    ).map(([rt, label]) => (
                      <button
                        key={rt}
                        type="button"
                        onClick={() => onUpdateSettings({ readerTheme: rt })}
                        className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          settings.readerTheme === rt
                            ? 'bg-amber-500/25 border-amber-400 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 p-3 rounded-xl bg-slate-900/75 border border-white/10">
                  <div className="flex justify-between text-xs">
                    <span className="text-sky-200">تباعد الأسطر في القراءة</span>
                    <span className="text-amber-300 tabular-nums">
                      {settings.readerLineHeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={2.4}
                    step={0.1}
                    value={settings.readerLineHeight}
                    onChange={(e) =>
                      onUpdateSettings({
                        readerLineHeight: Number(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-sky-200 block">
                    نوع خط قارئ الروايات والملفات
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['cairo', 'Cairo'],
                        ['amiri', 'أميري الأدبي'],
                        ['tajawal', 'Tajawal'],
                      ] as [ReaderFontFamilyId, string][]
                    ).map(([ff, label]) => (
                      <button
                        key={ff}
                        type="button"
                        onClick={() => onUpdateSettings({ readerFontFamily: ff })}
                        className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          settings.readerFontFamily === ff
                            ? 'bg-cyan-500/25 border-cyan-400 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. SECURITY & DATA MANAGEMENT */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              <h3 className="font-display font-extrabold text-base text-white border-b border-white/10 pb-3">
                الأمان وإدارة البيانات السحابية
              </h3>

              <div className="rounded-xl bg-slate-900/80 border border-cyan-400/30 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-cyan-300" />
                    <span className="font-display font-bold text-sm text-white">
                      حالة المزامنة السحابية (Firebase)
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {dbHealth === 'ok'
                      ? 'متصل ومؤمن — سجل محادثاتك وبياناتك محفوظة بنجاح'
                      : dbHealth === 'err'
                      ? 'تعذر التحقق من الاتصال بالخادم'
                      : 'تحقق من جاهزية الاتصال بقاعدة البيانات السحابية'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCheckFirestore()}
                  className="btn-3d-cyan px-3.5 py-2 rounded-xl bg-slate-950 border border-cyan-400/60 text-xs font-bold text-cyan-100 flex items-center gap-1.5 cursor-pointer"
                >
                  {dbHealth === 'ok' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>
                    {dbHealth === 'checking' ? 'جاري الفحص...' : 'فحص الاتصال الآن'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void handleSendPasswordReset()}
                  className="btn-3d-purple flex items-center justify-center gap-2 p-3.5 rounded-xl bg-slate-900 border border-purple-400/45 text-purple-100 text-xs font-bold cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>إرسال رابط تغيير كلمة المرور</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportJson}
                  className="btn-3d-gold flex items-center justify-center gap-2 p-3.5 rounded-xl bg-gradient-to-r from-amber-500/25 to-yellow-500/20 border border-amber-400/55 text-amber-100 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تصدير نسخة احتياطية (JSON)</span>
                </button>
              </div>

              <div className="rounded-xl bg-rose-950/30 border border-rose-400/35 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-sm text-rose-200">
                    إعادة ضبط ذاكرة التخزين المحلية
                  </p>
                  <p className="text-xs text-rose-100/75 mt-0.5">
                    تنظيف الإعدادات المخزنة على هذا المتصفح فقط (لا يمس رسائل المحادثة الدائمة).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  مسح الذاكرة المحلية
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
