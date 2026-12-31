import React, { useEffect, useRef, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Contrast,
  Database,
  Download,
  Eye,
  Fingerprint,
  Globe,
  Grid3X3,
  HardDrive,
  KeyRound,
  Keyboard,
  Languages,
  Layers,
  Lock,
  LogOut,
  MessageCircle,
  Mic,
  Palette,
  RefreshCw,
  RotateCcw,
  ScanFace,
  Search,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Video,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { auth, testConnection } from '../../firebase';
import { DEFAULT_SETTINGS } from '../../data/initialData';
import { InterfaceDesignerStudio } from './InterfaceDesignerStudio';
import { InterfaceOrganizerSettings } from './InterfaceOrganizerSettings';
import { ALL_INTERFACE_LAYOUTS } from '../../utils/interfaceOrganizer';
import {
  averageFaceDescriptors,
  clearAppLockAuditLog,
  extractFaceDescriptorFromMedia,
  loadAppLockAuditLog,
  loadAppLockWallpaper,
  loadStoredBiometricCredentials,
  registerBiometricCredential,
  saveAppLockWallpaper,
  saveStoredBiometricCredentials,
  saveStoredFaceEnrollment,
  verifyBiometricCredential,
  type AppLockAuditEntry,
} from '../../utils/biometrics';
import { PatternLockPad } from '../PatternLockPad';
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
import { PWAInstallButton } from '../PWAInstallButton';
import {
  POPULAR_WORLD_LANGUAGES,
  WORLD_LANGUAGES,
  findWorldLanguage,
  getLanguageDirection,
  searchWorldLanguages,
} from '../../data/worldLanguages';
import {
  clearI18nCache,
  getI18nCacheCount,
  subscribeI18nState,
} from '../../utils/i18nEngine';
import {
  CallsAndLiveProSettingsCards,
  ChatsPlusSettingsCard,
  SmoothnessProSettingsCard,
  VideosAndAudioProSettingsCards,
} from './SettingsSuperSuiteSections';
import { LargeStorageVaultCard } from './LargeStorageVaultCard';
import { InterfaceProAutomationCard } from './InterfaceProAutomationCard';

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
  onLockAppNow?: () => void;
  onOpenMegaHub?: () => void;
  onReplayOnboarding?: () => void;
}

type SettingsTab =
  | 'account'
  | 'language'
  | 'appearance'
  | 'ai_studio'
  | 'reader'
  | 'media_storage'
  | 'accessibility'
  | 'chat'
  | 'calls'
  | 'privacy'
  | 'friends_requests'
  | 'app_lock'
  | 'menu_performance'
  | 'keyboard'
  | 'browser'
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
  onLockAppNow,
  onOpenMegaHub,
  onReplayOnboarding,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('account');
  const [tabSearch, setTabSearch] = useState('');
  const [langSearch, setLangSearch] = useState('');
  const [i18nTranslating, setI18nTranslating] = useState(false);
  const [i18nCacheCount, setI18nCacheCount] = useState(0);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const importSettingsInputRef = useRef<HTMLInputElement | null>(null);

  const activeWorldLang = findWorldLanguage(settings.appLanguage || 'ar');
  const effectiveAppDir =
    settings.appDirOverride && settings.appDirOverride !== 'auto'
      ? settings.appDirOverride
      : getLanguageDirection(activeWorldLang.code);
  const filteredWorldLangs = searchWorldLanguages(langSearch);

  useEffect(() => {
    const unsub = subscribeI18nState((s) => {
      setI18nTranslating(s.translating);
      setI18nCacheCount(getI18nCacheCount(s.lang === 'ar' ? undefined : s.lang));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (activeTab === 'language') {
      setI18nCacheCount(
        getI18nCacheCount(activeWorldLang.code === 'ar' ? undefined : activeWorldLang.code)
      );
    }
  }, [activeTab, activeWorldLang.code]);

  // Audio / Video Hardware Enumeration & Self-Test
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [testingMedia, setTestingMedia] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const testVideoRef = useRef<HTMLVideoElement | null>(null);
  const testStreamRef = useRef<MediaStream | null>(null);

  // Storage Quota & Security Check
  const [storageStats, setStorageStats] = useState<{
    usedMB: string;
    quotaMB: string;
    localKB: number;
  }>({ usedMB: '0', quotaMB: '—', localKB: 0 });
  const [dbHealth, setDbHealth] = useState<'idle' | 'checking' | 'ok' | 'err'>(
    'idle'
  );
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Real Biometric & Face Recognition State
  const [faceEnrollModalOpen, setFaceEnrollModalOpen] = useState(false);
  const faceVideoRef = useRef<HTMLVideoElement | null>(null);
  const faceStreamRef = useRef<MediaStream | null>(null);
  const [isFaceCapturing, setIsFaceCapturing] = useState(false);
  const [isTestingBio, setIsTestingBio] = useState(false);
  const [newFingerLabel, setNewFingerLabel] = useState('');
  const [auditLog, setAuditLog] = useState<AppLockAuditEntry[]>(() => loadAppLockAuditLog());
  const [showAuditModal, setShowAuditModal] = useState(false);

  // Smartphone Pattern Recorder Modal State
  const [patternModalOpen, setPatternModalOpen] = useState(false);
  const [patternStep, setPatternStep] = useState<'draw' | 'confirm'>('draw');
  const [firstDrawnPattern, setFirstDrawnPattern] = useState<number[]>([]);
  const [recorderPattern, setRecorderPattern] = useState<number[]>([]);
  const [recorderStatus, setRecorderStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [recorderHint, setRecorderHint] = useState('ارسم النمط الجديد (3 نقاط على الأقل)');

  // Inline PIN Editor Modal State (replaces window.prompt)
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinLengthChoice, setPinLengthChoice] = useState<4 | 6 | 8>(4);
  const [pinStep, setPinStep] = useState<'enter' | 'confirm'>('enter');
  const [pinFirst, setPinFirst] = useState('');
  const [pinDraft, setPinDraft] = useState('');
  const [pinError, setPinError] = useState('');

  // Custom Lock Screen Wallpaper State
  const [lockWallpaper, setLockWallpaper] = useState<string | null>(() => loadAppLockWallpaper());
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);

  const openPatternRecorder = () => {
    setPatternStep('draw');
    setFirstDrawnPattern([]);
    setRecorderPattern([]);
    setRecorderStatus('idle');
    setRecorderHint('ارسم النمط الجديد (اسحب إصبعك بين 3 نقاط على الأقل)');
    setPatternModalOpen(true);
  };

  const handleRecorderComplete = (drawn: number[]) => {
    if (drawn.length < 3) {
      setRecorderStatus('error');
      setRecorderHint('النمط قصير جداً — اربط 3 نقاط على الأقل');
      window.setTimeout(() => {
        setRecorderPattern([]);
        setRecorderStatus('idle');
      }, 520);
      return;
    }
    if (patternStep === 'draw') {
      setFirstDrawnPattern(drawn);
      setRecorderStatus('success');
      setRecorderHint('ممتاز! أعد رسم نفس النمط للتأكيد');
      window.setTimeout(() => {
        setRecorderPattern([]);
        setRecorderStatus('idle');
        setPatternStep('confirm');
      }, 420);
    } else {
      const matches =
        drawn.length === firstDrawnPattern.length &&
        drawn.every((v, idx) => v === firstDrawnPattern[idx]);
      if (matches) {
        onUpdateSettings({ appLockPattern: drawn });
        setRecorderStatus('success');
        setRecorderHint('تم حفظ النمط الجديد بنجاح!');
        onToast('تم تحديث نمط قفل التطبيق بنجاح');
        window.setTimeout(() => setPatternModalOpen(false), 480);
      } else {
        setRecorderStatus('error');
        setRecorderHint('النمط غير متطابق — أعد رسم النمط للتأكيد');
        window.setTimeout(() => {
          setRecorderPattern([]);
          setRecorderStatus('idle');
        }, 550);
      }
    }
  };

  const openPinEditor = () => {
    const curLen = (settings.appLockPin || '1234').length;
    setPinLengthChoice(curLen === 8 ? 8 : curLen === 6 ? 6 : 4);
    setPinStep('enter');
    setPinFirst('');
    setPinDraft('');
    setPinError('');
    setPinModalOpen(true);
  };

  const handlePinEditorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.replace(/\D/g, '');
    if (cleaned.length !== pinLengthChoice) {
      setPinError(`أدخل ${pinLengthChoice} أرقام بالضبط`);
      return;
    }
    if (pinStep === 'enter') {
      setPinFirst(cleaned);
      setPinDraft('');
      setPinError('');
      setPinStep('confirm');
    } else {
      if (cleaned !== pinFirst) {
        setPinError('الرمزان غير متطابقين — أعد الإدخال للتأكيد');
        setPinDraft('');
        return;
      }
      onUpdateSettings({ appLockPin: cleaned });
      setPinModalOpen(false);
      onToast(`تم تحديث رمز المرور (${pinLengthChoice} أرقام) بنجاح`);
    }
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      saveAppLockWallpaper(dataUrl);
      setLockWallpaper(dataUrl);
      onToast('تم تعيين خلفية شاشة القفل المخصصة بنجاح');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const startFaceCaptureModal = async () => {
    setFaceEnrollModalOpen(true);
    setIsFaceCapturing(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 420 }, height: { ideal: 420 } },
      });
      faceStreamRef.current = stream;
      if (faceVideoRef.current) {
        faceVideoRef.current.srcObject = stream;
        await faceVideoRef.current.play().catch(() => {});
      }
    } catch {
      onToast('تعذر فتح الكاميرا، يرجى منح إذن الكاميرا للمتصفح');
      setFaceEnrollModalOpen(false);
    }
  };

  const closeFaceCaptureModal = () => {
    if (faceStreamRef.current) {
      faceStreamRef.current.getTracks().forEach((track) => track.stop());
      faceStreamRef.current = null;
    }
    setFaceEnrollModalOpen(false);
  };

  const handleCaptureAndSaveFace = async () => {
    if (!faceVideoRef.current || faceVideoRef.current.readyState < 2) {
      onToast('يرجى الانتظار حتى تظهر الكاميرا بوضوح');
      return;
    }
    setIsFaceCapturing(true);
    try {
      const samples: number[][] = [];
      let snapshotUrl = '';
      for (let i = 0; i < 3; i++) {
        if (!faceVideoRef.current || faceVideoRef.current.readyState < 2) break;
        const analysis = extractFaceDescriptorFromMedia(faceVideoRef.current);
        if (!analysis || analysis.brightness < 28) {
          onToast('الإضاءة خافتة، يُرجى التوجه نحو مصدر ضوء مناسب');
          setIsFaceCapturing(false);
          return;
        }
        if (analysis.isTooFlat) {
          onToast('لم يتم رصد ملامح واضحة داخل الإطار، وجّه وجهك للكاميرا');
          setIsFaceCapturing(false);
          return;
        }
        samples.push(analysis.descriptor);
        snapshotUrl = analysis.snapshotUrl;
        if (i < 2) await new Promise((r) => window.setTimeout(r, 170));
      }

      if (samples.length === 0) return;
      const averaged = averageFaceDescriptors(samples);

      onUpdateSettings({
        appLockFaceEnrolled: true,
        appLockFaceSnapshot: snapshotUrl,
        appLockFaceDescriptor: averaged,
      });
      saveStoredFaceEnrollment({
        enrolled: true,
        snapshot: snapshotUrl,
        descriptor: averaged,
      });

      closeFaceCaptureModal();
      onToast('تم تسجيل وحفظ بصمة وجهك الدقيقة (3 إطارات مدمجة) بنجاح!');
    } finally {
      setIsFaceCapturing(false);
    }
  };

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
    if (activeTab === 'media_storage') {
      let localBytes = 0;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || '';
          const v = localStorage.getItem(k) || '';
          localBytes += (k.length + v.length) * 2;
        }
      } catch {}
      const localKB = Math.round(localBytes / 1024);
      if (navigator.storage?.estimate) {
        void navigator.storage
          .estimate()
          .then((est) => {
            const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
            const quotaMB = est.quota ? Math.round(est.quota / (1024 * 1024)).toString() : '—';
            setStorageStats({ usedMB, quotaMB, localKB });
          })
          .catch(() => setStorageStats({ usedMB: '0', quotaMB: '—', localKB }));
      } else {
        setStorageStats({ usedMB: (localKB / 1024).toFixed(2), quotaMB: '—', localKB });
      }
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

  const handleExportSettingsOnly = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem_settings_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('تم تصدير ملف التفضيلات والإعدادات');
  };

  const handleImportSettingsFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppSettings>;
        if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
        const safePatch: Partial<AppSettings> = { ...parsed };
        delete safePatch.isAuthenticated;
        delete safePatch.contactValue;
        onUpdateSettings(safePatch);
        onToast('تم استيراد وتطبيق ملف الإعدادات بنجاح!');
      } catch {
        onToast('ملف الإعدادات غير صالح');
      }
    };
    reader.readAsText(file);
  };

  const applySettingPreset = (
    name: string,
    patch: Partial<AppSettings>
  ) => {
    onUpdateSettings(patch);
    onToast(`تم تطبيق وضع: ${name}`);
  };

  const tabs: {
    id: SettingsTab;
    label: string;
    keywords: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'account', label: 'الحساب والملف الشخصي', keywords: 'حساب ملف صورة اسم سيرة تبديل', icon: User },
    { id: 'language', label: 'اللغة والترجمة', keywords: 'لغة لغات ترجمة عربي انجليزي فرنسي اسباني صيني ياباني عالم language translate rtl ltr', icon: Languages },
    { id: 'appearance', label: 'مصمم الواجهة والسمات والألوان', keywords: 'واجهة الوان نجوم سطوع شفافية كوني عاصم 2 عاصم 3 تصميم خطوط خلفية', icon: Palette },
    { id: 'ai_studio', label: 'الذكاء الاصطناعي و3D والاستوديو', keywords: 'ذكاء نموذج صوت ترجمة تفكير مشهد ثلاثي sql', icon: Bot },
    { id: 'reader', label: 'الروايات والمكتبة والقراءة', keywords: 'قارئ خط ثيم مسطرة تمرير هدف قراءة حفظ', icon: BookOpen },
    { id: 'media_storage', label: 'الوسائط والتخزين والتحميلات', keywords: 'تخزين مساحة ضغط صور فيديو خزنة كاش', icon: HardDrive },
    { id: 'accessibility', label: 'إمكانية الوصول والراحة البصرية', keywords: 'وصول تباين حجم خط حركة دفء ليلي ارقام', icon: Contrast },
    { id: 'chat', label: 'الإشعارات وساعات الهدوء والدردشة', keywords: 'اشعارات نغمات هدوء صامت تنبيه وقت', icon: Bell },
    { id: 'calls', label: 'المكالمات والصوت والفيديو', keywords: 'مكالمات ميكروفون كاميرا رنين ضوضاء دقة', icon: Video },
    { id: 'privacy', label: 'الخصوصية والظهور', keywords: 'خصوصية متصل قراءة دليل مكالمات', icon: Eye },
    { id: 'friends_requests', label: 'طلبات الصداقة والرسائل', keywords: 'صداقة طلبات رسائل قبول', icon: Users },
    { id: 'app_lock', label: 'قفل التطبيق والأمان الحيوي', keywords: 'قفل رمز نقش بصمة وجه حماية', icon: Lock },
    { id: 'menu_performance', label: 'سلاسة القوائم والأداء', keywords: 'سرعة سلاسة بطاقة معالج ضبابية', icon: SlidersHorizontal },
    { id: 'keyboard', label: 'لوحة المفاتيح والشاشة', keywords: 'لوحة مفاتيح عائمة صوت اهتزاز', icon: Keyboard },
    { id: 'browser', label: 'متصفح عاصم والبحث', keywords: 'متصفح بحث تلخيص محرك سجل', icon: Globe },
    { id: 'security', label: 'الأمان والنسخ الاحتياطي', keywords: 'امان نسخ احتياطي سحابة كلمة مرور', icon: Shield },
  ];

  const visibleTabs = tabSearch.trim()
    ? tabs.filter((t) => {
        const q = tabSearch.trim().toLowerCase();
        return (
          t.label.toLowerCase().includes(q) ||
          t.keywords.toLowerCase().includes(q)
        );
      })
    : tabs;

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
    <div dir={effectiveAppDir} className="max-w-5xl mx-auto space-y-5">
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

      {/* Quick Top Interface Layout Switcher + Profiles + Export/Import */}
      <input
        ref={importSettingsInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportSettingsFile}
        className="hidden"
      />

      <div className="cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center">
              <Layers className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <p className="font-display font-extrabold text-xs sm:text-sm text-white">
                نمط واجهة المنصة والتبديل السريع
              </p>
              <p className="text-[11px] text-sky-200/80">
                بدّل التصميم فوراً أو اختر ملف تفضيلات جاهز مع إمكانية التصدير والاستيراد
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenMegaHub && (
              <button
                type="button"
                onClick={onOpenMegaHub}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold bg-gradient-to-l from-amber-400 to-cyan-400 text-slate-950 cursor-pointer shadow"
              >
                <Sparkles className="w-3.5 h-3.5" />
                إعدادات الميزات الـ10 الضخمة
              </button>
            )}
            {onReplayOnboarding && (
              <button
                type="button"
                onClick={onReplayOnboarding}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 text-cyan-200 cursor-pointer"
              >
                دليل الاستخدام
              </button>
            )}
            <PWAInstallButton alwaysShowInBrowser showInstalledBadge />
          </div>

          <div className="flex flex-wrap gap-1.5 w-full sm:w-auto sm:max-w-[520px] justify-end">
            {(
              [
                { id: 'cosmic', label: 'عاصم 1', accent: 'border-cyan-400 bg-cyan-500/25 text-white' },
                { id: 'facebook', label: 'عاصم 2', accent: 'border-blue-400 bg-blue-500/25 text-white' },
                { id: 'whatsapp', label: 'عاصم 3', accent: 'border-emerald-400 bg-emerald-500/25 text-white' },
                { id: 'hex_float', label: 'السداسيات ⬡', accent: 'border-sky-400 bg-sky-500/25 text-white' },
                { id: 'orbit_solar', label: 'المدار', accent: 'border-amber-400 bg-amber-500/25 text-white' },
                { id: 'bubble_cloud', label: 'الفقاعات', accent: 'border-purple-400 bg-purple-500/25 text-white' },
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

        {/* One-Click Experience Profiles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-amber-300 ml-1">أوضاع جاهزة:</span>
            <button
              type="button"
              onClick={() =>
                applySettingPreset('السينما الكونية الكاملة', {
                  starsEnabled: true,
                  glowIntensity: 105,
                  starSpeedMultiplier: 1.2,
                  panelTilt3d: true,
                  calmMotionMode: false,
                  warmSepiaPercent: 0,
                  menuAnimationSpeed: 'smooth',
                  towerDensity: 'high',
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-400/40 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/20 cursor-pointer"
            >
              سينما كونية كاملة
            </button>
            <button
              type="button"
              onClick={() =>
                applySettingPreset('القراءة العميقة والتركيز', {
                  readerTheme: 'parchment',
                  readerFontFamily: 'amiri',
                  readerFontSize: 21,
                  readerLineHeight: 2.1,
                  readerFocusGuide: true,
                  warmSepiaPercent: 18,
                  dndModeEnabled: true,
                  calmMotionMode: true,
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-400/40 text-[11px] font-bold text-amber-100 hover:bg-amber-500/20 cursor-pointer"
            >
              وضع القراءة العميقة
            </button>
            <button
              type="button"
              onClick={() =>
                applySettingPreset('الأداء الفائق وتوفير الطاقة', {
                  starsEnabled: false,
                  glowIntensity: 55,
                  panelTilt3d: false,
                  calmMotionMode: true,
                  menuAnimationSpeed: 'instant',
                  menuBackdropBlur: 'none',
                  autoPlayVideos: false,
                  callDataSaver: true,
                  towerDensity: 'normal',
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-emerald-400/40 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/20 cursor-pointer"
            >
              أداء أقصى وتوفير بطارية
            </button>
            <button
              type="button"
              onClick={() =>
                applySettingPreset('الافتراضي المتوازن', {
                  ...DEFAULT_SETTINGS,
                  isAuthenticated: settings.isAuthenticated,
                  userName: settings.userName,
                  photoUrl: settings.photoUrl,
                  contactType: settings.contactType,
                  contactValue: settings.contactValue,
                  interfaceLayout: settings.interfaceLayout,
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>استعادة الافتراضي</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportSettingsOnly}
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 hover:border-cyan-400/50 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3 text-cyan-300" />
              <span>تصدير</span>
            </button>
            <button
              type="button"
              onClick={() => importSettingsInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 hover:border-amber-400/50 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3 text-amber-300" />
              <span>استيراد</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Settings Navigation Sidebar with Live Filter */}
        <aside className="lg:col-span-4 cosmic-panel cosmic-panel-cyan rounded-2xl p-3 space-y-2 h-fit">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-cyan-400/35 focus-within:border-amber-300/70">
            <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <input
              type="text"
              value={tabSearch}
              onChange={(e) => setTabSearch(e.target.value)}
              placeholder="ابحث داخل أقسام الإعدادات..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none min-w-0"
            />
          </div>

          <div className="space-y-1.5 max-h-[62vh] overflow-y-auto cosmic-scroll pl-0.5">
            {visibleTabs.map((t) => {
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
                  <span className="font-display font-bold text-xs sm:text-sm truncate">
                    {t.label}
                  </span>
                </button>
              );
            })}
            {visibleTabs.length === 0 && (
              <p className="text-center text-xs text-slate-400 py-4">
                لا يوجد قسم مطابق لـ «{tabSearch}»
              </p>
            )}
          </div>

          <div className="pt-2.5 mt-2 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`flex items-center gap-2 min-w-0 flex-1 px-2 py-1.5 rounded-xl border transition cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-cyan-500/20 border-amber-300/60'
                  : 'bg-slate-950/70 border-white/10 hover:border-cyan-400/40'
              }`}
              title="الملف الشخصي"
            >
              <UserAvatar
                size="sm"
                withCrown={settings.showCrown !== false}
                photoUrl={settings.photoUrl}
              />
              <div className="min-w-0 text-start">
                <p className="font-display font-bold text-xs text-white truncate">
                  {settings.userName}
                </p>
                <p className="text-[10px] text-sky-300/80 truncate">
                  الملف الشخصي
                </p>
              </div>
            </button>
            <PWAInstallButton
              compact
              alwaysShowInBrowser
              showInstalledBadge
              className="shrink-0"
            />
          </div>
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
                <div className="space-y-1 flex-1 min-w-0">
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
                <button
                  type="button"
                  onClick={() => setActiveTab('language')}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950/80 hover:bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 text-xs font-bold cursor-pointer transition"
                  title="تغيير اللغة"
                >
                  <Languages className="w-3.5 h-3.5 text-amber-300" />
                  <span data-no-translate>{activeWorldLang.nativeName}</span>
                </button>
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
                <div className="flex flex-wrap items-center gap-2">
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
                  <PWAInstallButton alwaysShowInBrowser showInstalledBadge />
                </div>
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

          {/* 1.5. WORLD LANGUAGES & INSTANT TRANSLATION */}
          {activeTab === 'language' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                    <Languages className="w-5 h-5 text-cyan-300" />
                    <span>اختر لغة التطبيق من جميع لغات العالم</span>
                  </h3>
                  <p className="text-xs text-sky-200/80 mt-0.5">
                    يتوفر {WORLD_LANGUAGES.length}+ لغة عالمية مع ترجمة فورية لواجهة التطبيق وتعديل اتجاه الشاشة تلقائياً (RTL / LTR).
                  </p>
                </div>
                {activeWorldLang.code !== 'ar' && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ appLanguage: 'ar', appDirOverride: 'auto' });
                      onToast('تمت العودة إلى اللغة العربية الأصلية');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>العودة للعربية الأصلية</span>
                  </button>
                )}
              </div>

              {/* Active Language Summary Card */}
              <div className="rounded-2xl bg-gradient-to-l from-cyan-500/15 via-slate-900/85 to-purple-500/15 border border-cyan-400/40 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5 text-cyan-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        data-no-translate
                        className="font-display font-extrabold text-base text-white"
                      >
                        {activeWorldLang.nativeName}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/15 text-cyan-200 uppercase" data-no-translate>
                        {activeWorldLang.code}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-200" data-no-translate>
                        {effectiveAppDir.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-sky-200/80 mt-0.5" data-no-translate>
                      {activeWorldLang.nameAr} • {activeWorldLang.nameEn}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {i18nTranslating && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>جارٍ ترجمة الواجهة...</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      clearI18nCache();
                      setI18nCacheCount(0);
                      onToast('تم مسح ذاكرة الترجمة المؤقتة');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                    <span>مسح ذاكرة الترجمة</span>
                    {i18nCacheCount > 0 && (
                      <span className="text-[10px] text-cyan-300" data-no-translate>
                        ({i18nCacheCount})
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Direction Override Selector */}
              <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2.5">
                <p className="font-display font-bold text-xs sm:text-sm text-white">
                  اتجاه الواجهة
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'auto', label: 'تلقائي حسب اللغة' },
                      { id: 'rtl', label: 'من اليمين لليسار (RTL)' },
                      { id: 'ltr', label: 'من اليسار لليمين (LTR)' },
                    ] as const
                  ).map((opt) => {
                    const selected = (settings.appDirOverride || 'auto') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ appDirOverride: opt.id })}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          selected
                            ? 'bg-cyan-500/25 border-amber-300/75 text-white'
                            : 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-cyan-400/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Popular World Languages Quick Grid */}
              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-amber-200">
                  اللغات الأكثر استخداماً
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {POPULAR_WORLD_LANGUAGES.map((lang) => {
                    const isSelected = activeWorldLang.code === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ appLanguage: lang.code });
                          onToast(`تم تغيير اللغة إلى ${lang.nativeName} (${lang.nameAr})`);
                        }}
                        className={`p-2.5 rounded-xl border text-start transition cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-cyan-500/25 border-amber-300/80 shadow-[0_0_14px_rgba(34,211,238,0.22)]'
                            : 'bg-slate-900/75 border-white/10 hover:border-cyan-400/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            data-no-translate
                            className="font-display font-bold text-xs sm:text-sm text-white truncate"
                          >
                            {lang.nativeName}
                          </p>
                          <p
                            data-no-translate
                            className="text-[10.5px] text-sky-200/75 truncate"
                          >
                            {lang.nameAr}
                          </p>
                        </div>
                        {isSelected && (
                          <Check className="w-4 h-4 text-amber-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search & Complete World Languages Directory */}
              <div className="rounded-2xl bg-slate-950/70 border border-cyan-400/25 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display font-bold text-xs sm:text-sm text-white">
                    جميع لغات العالم
                  </p>
                  <span className="text-[11px] font-bold text-cyan-300" data-no-translate>
                    {filteredWorldLangs.length} / {WORLD_LANGUAGES.length}
                  </span>
                </div>

                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-900 border border-cyan-400/35 focus-within:border-amber-300/80">
                  <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                  <input
                    type="text"
                    value={langSearch}
                    onChange={(e) => setLangSearch(e.target.value)}
                    placeholder="ابحث عن أي لغة بالعربية أو الإنجليزية أو اسمها الأصلي..."
                    className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none min-w-0"
                  />
                  {langSearch && (
                    <button
                      type="button"
                      onClick={() => setLangSearch('')}
                      className="text-slate-400 hover:text-white cursor-pointer"
                      aria-label="إغلاق"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[340px] overflow-y-auto cosmic-scroll pl-0.5">
                  {filteredWorldLangs.map((lang) => {
                    const isSelected = activeWorldLang.code === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ appLanguage: lang.code });
                          onToast(`تم تغيير اللغة إلى ${lang.nativeName} (${lang.nameAr})`);
                        }}
                        className={`px-3 py-2 rounded-xl border text-start transition cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-cyan-500/25 border-amber-300/80 text-white'
                            : 'bg-slate-900/65 border-white/10 hover:border-cyan-400/45 text-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              data-no-translate
                              className="font-display font-bold text-xs sm:text-sm text-white truncate"
                            >
                              {lang.nativeName}
                            </span>
                            <span
                              data-no-translate
                              className="text-[10px] text-slate-400 uppercase shrink-0"
                            >
                              {lang.code}
                            </span>
                          </div>
                          <p
                            data-no-translate
                            className="text-[10.5px] text-sky-200/70 truncate"
                          >
                            {lang.nameAr} • {lang.nameEn}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            data-no-translate
                            className={`text-[9.5px] px-1.5 py-0.5 rounded font-bold ${
                              lang.dir === 'rtl'
                                ? 'bg-amber-500/15 text-amber-200'
                                : 'bg-cyan-500/15 text-cyan-200'
                            }`}
                          >
                            {lang.dir.toUpperCase()}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                  {filteredWorldLangs.length === 0 && (
                    <p className="col-span-full text-center text-xs text-slate-400 py-6">
                      لا توجد لغة مطابقة للبحث «{langSearch}»
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* APP LOCK & REAL BIOMETRICS */}
          {activeTab === 'app_lock' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-display font-extrabold text-base text-white">
                    قفل التطبيق والأمان الحيوي الحقيقي
                  </h3>
                  <p className="text-xs text-sky-200/80 mt-0.5">
                    حماية فتح التطبيق برمز PIN أو بمستشعر البصمة الفيزيائي للجهاز أو بالتعرف على الوجه عبر الكاميرا
                  </p>
                </div>
                {onLockAppNow && (
                  <button
                    type="button"
                    onClick={onLockAppNow}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-95"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>قفل التطبيق الآن</span>
                  </button>
                )}
              </div>

              <ToggleRow
                title="تفعيل قفل التطبيق وطلب الحماية عند الفتح"
                desc="عرض شاشة الأمان فور فتح التطبيق لحماية خصوصية محادثاتك ورواياتك وخزنة ملفاتك"
                checked={settings.appLockEnabled === true}
                onChange={(v) => {
                  onUpdateSettings({ appLockEnabled: v });
                  onToast(v ? 'تم تفعيل قفل التطبيق' : 'تم تعطيل قفل التطبيق');
                }}
              />

              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  طريقة فتح القفل الافتراضية
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      ['pin', 'رمز PIN الرقمي', KeyRound],
                      ['pattern', 'قفل النمط التفاعلي', Grid3X3],
                      ['biometric', 'بصمة الإصبع الحقيقية', Fingerprint],
                      ['face', 'بصمة الوجه بالكاميرا', ScanFace],
                    ] as const
                  ).map(([method, label, Icon]) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ appLockMethod: method });
                        onToast(`تم تعيين طريقة القفل: ${label}`);
                      }}
                      className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                        settings.appLockMethod === method
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                          : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-amber-300" />
                      <span className="font-display font-bold text-xs">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Real Hardware Fingerprint Enrollment Card */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-400/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.3)]">
                      <Fingerprint className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-xs sm:text-sm text-white">
                        بصمة الإصبع الحقيقية بمستشعر الجهاز الفيزيائي
                      </p>
                      <p className="text-[11px] text-slate-300">
                        {settings.appLockBiometricEnrolled
                          ? 'البصمة مسجلة وموثقة عبر مستشعر الجهاز'
                          : 'لم يتم تسجيل بصمة أصبع بعد'}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                      settings.appLockBiometricEnrolled
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                        : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    }`}
                  >
                    {settings.appLockBiometricEnrolled ? 'مفعلة بالمستشعر' : 'غير مسجلة'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setIsTestingBio(true);
                        const res = await registerBiometricCredential(
                          settings.userName || 'assem-user'
                        );
                        if (res.credentialId) {
                          const existing =
                            settings.appLockBiometricCredentials ||
                            loadStoredBiometricCredentials();
                          const nextCreds = [
                            ...existing,
                            {
                              id: res.credentialId,
                              rawId: res.rawId || res.credentialId,
                              label: `بصمة ${existing.length + 1}`,
                              createdAt: Date.now(),
                            },
                          ].slice(-6);
                          saveStoredBiometricCredentials(nextCreds);
                          onUpdateSettings({
                            appLockBiometricEnrolled: true,
                            appLockBiometricCredId: res.rawId || res.credentialId,
                            appLockBiometricCredentials: nextCreds,
                          });
                          onToast('تم تسجيل بصمة إصبعك الحقيقية بنجاح عبر المستشعر');
                        }
                      } catch {
                        onToast('تعذر التقاط البصمة من المستشعر أو تم إلغاء الطلب');
                      } finally {
                        setIsTestingBio(false);
                      }
                    }}
                    disabled={isTestingBio}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer hover:brightness-110 shadow-sm"
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>{isTestingBio ? 'جاري القراءة...' : 'تسجيل بصمة جديدة بمستشعر الجهاز'}</span>
                  </button>

                  {settings.appLockBiometricEnrolled && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const ok = await verifyBiometricCredential(
                              settings.appLockBiometricCredId
                            );
                            if (ok) {
                              onToast('نجح اختبار البصمة! المستشعر تعرّف على إصبعك بدقة.');
                            } else {
                              onToast('فشل التحقق: الإصبع غير مطابق');
                            }
                          } catch {
                            onToast('تم إلغاء الاختبار أو حدث خطأ في القراءة');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-950 border border-white/20 text-slate-200 text-xs font-bold hover:bg-slate-800 cursor-pointer"
                      >
                        اختبار المستشعر الآن
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          saveStoredBiometricCredentials([]);
                          onUpdateSettings({
                            appLockBiometricEnrolled: false,
                            appLockBiometricCredId: undefined,
                            appLockBiometricCredentials: [],
                          });
                          onToast('تم حذف البصمات المسجلة');
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold hover:bg-rose-500/35 cursor-pointer"
                      >
                        إلغاء البصمة
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* 2. Real Camera Face Recognition Card */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-purple-400/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/60 flex items-center justify-center text-purple-300 shadow-[0_0_14px_rgba(168,85,247,0.3)]">
                      <ScanFace className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-xs sm:text-sm text-white">
                        بصمة الوجه الحقيقية عبر كاميرا الجهاز
                      </p>
                      <p className="text-[11px] text-slate-300">
                        {settings.appLockFaceEnrolled
                          ? 'تم حفظ ملامح وجهك ولن يفتح إلا بمطابقتها بالكاميرا'
                          : 'لم يتم حفظ بصمة وجه بالكاميرا بعد'}
                      </p>
                    </div>
                  </div>

                  {settings.appLockFaceSnapshot ? (
                    <div className="w-10 h-10 rounded-full border-2 border-emerald-400 overflow-hidden shadow-[0_0_12px_rgba(52,211,153,0.4)]">
                      <img
                        src={settings.appLockFaceSnapshot}
                        alt="الوجه المسجل"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-amber-500/20 border-amber-400/50 text-amber-300">
                      غير مسجل
                    </span>
                  )}
                </div>

                {/* Sensitivity Selector */}
                <div className="space-y-1.5 pt-1 border-t border-white/10">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    مستوى حساسية ودقة مطابقة الوجه:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['balanced', 'متوازن (72%)'],
                        ['high', 'دقيق ومشدد (80%)'],
                        ['ultra', 'فائق الدقة (88%)'],
                      ] as const
                    ).map(([sensVal, sensLabel]) => (
                      <button
                        key={sensVal}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ appLockFaceSensitivity: sensVal });
                          onToast(`تم ضبط حساسية الوجه: ${sensLabel}`);
                        }}
                        className={`p-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                          (settings.appLockFaceSensitivity || 'balanced') === sensVal
                            ? 'bg-purple-500/30 border-purple-400 text-white shadow-sm'
                            : 'bg-slate-950 border-white/10 text-slate-300 hover:border-purple-400/40'
                        }`}
                      >
                        {sensLabel}
                      </button>
                    ))}
                  </div>
                  <div className="pt-1">
                    <ToggleRow
                      title="عكس معاينة الكاميرا الأمامية (وضع المرآة)"
                      desc="يعرض وجهك كما تراه في المرآة الطبيعية أثناء المسح"
                      checked={settings.appLockFaceMirror !== false}
                      onChange={(v) => onUpdateSettings({ appLockFaceMirror: v })}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => void startFaceCaptureModal()}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer hover:brightness-110 shadow-sm"
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {settings.appLockFaceEnrolled
                        ? 'إعادة التقاط وتحديث بصمة الوجه بالكاميرا'
                        : 'فتح الكاميرا وضبط بصمة الوجه الآن'}
                    </span>
                  </button>

                  {settings.appLockFaceEnrolled && (
                    <button
                      type="button"
                      onClick={() => {
                        saveStoredFaceEnrollment({ enrolled: false });
                        onUpdateSettings({
                          appLockFaceEnrolled: false,
                          appLockFaceSnapshot: undefined,
                          appLockFaceDescriptor: undefined,
                        });
                        onToast('تم حذف بصمة الوجه المسجلة');
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold hover:bg-rose-500/35 cursor-pointer"
                    >
                      إلغاء بصمة الوجه
                    </button>
                  )}
                </div>
              </div>

              {/* 3. Emergency Security Question Card */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-400/40 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.3)]">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-xs sm:text-sm text-white">
                      سؤال الأمان السري للطوارئ (استرجاع وإلغاء القفل)
                    </p>
                    <p className="text-[11px] text-slate-300">
                      يُستخدم لفتح القفل فوراً إذا لم تتوفر البصمة أو في حال نسيان الرمز
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-1 border-t border-white/10">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      اختر سؤال الأمان:
                    </label>
                    <select
                      value={settings.appLockSecurityQuestion || 'ما اسم مدينتك المفضلة؟'}
                      onChange={(e) => {
                        onUpdateSettings({ appLockSecurityQuestion: e.target.value });
                        onToast('تم تحديث سؤال الأمان');
                      }}
                      className="w-full bg-slate-950 border border-white/15 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-white outline-none cursor-pointer"
                    >
                      <option value="ما اسم مدينتك المفضلة؟">ما اسم مدينتك المفضلة؟</option>
                      <option value="ما هو كتابك أو روايتك المفضلة؟">ما هو كتابك أو روايتك المفضلة؟</option>
                      <option value="ما هو اسم أول مدرسة التحقت بها؟">ما هو اسم أول مدرسة التحقت بها؟</option>
                      <option value="ما هو لقبك الشخصي المفضل؟">ما هو لقبك الشخصي المفضل؟</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      الإجابة السرية المحفوظة:
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        defaultValue={settings.appLockSecurityAnswer || 'القدس'}
                        placeholder="اكتب إجابتك السرية..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val) {
                            onUpdateSettings({ appLockSecurityAnswer: val });
                            onToast('تم حفظ الإجابة السرية بنجاح');
                          }
                        }}
                        className="flex-1 bg-slate-950 border border-white/15 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. PIN Code & Interactive Pattern Lock Card */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-400/35 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="font-display font-bold text-xs sm:text-sm text-white">
                      رمز المرور الرقمي (PIN) — 4 / 6 / 8 أرقام
                    </p>
                    <p className="text-[11px] text-slate-400">
                      الطول الحالي: {(settings.appLockPin || '1234').length} أرقام • مشفّر داخل القفل
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openPinEditor}
                    className="px-3.5 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-bold hover:bg-cyan-500/35 cursor-pointer"
                  >
                    تغيير الرمز
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-2.5 border-t border-white/10">
                  <div>
                    <p className="font-display font-bold text-xs sm:text-sm text-white">
                      قفل النمط التفاعلي (بالسحب تماماً مثل الهاتف)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      النمط المحفوظ حالياً يتكون من {(settings.appLockPattern || [0, 1, 2, 4, 6, 7, 8]).length} نقاط متصلة
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openPatternRecorder}
                    className="px-3.5 py-2 rounded-xl bg-indigo-500/25 border border-indigo-400/55 text-indigo-100 text-xs font-bold hover:bg-indigo-500/40 cursor-pointer"
                  >
                    رسم وتغيير النمط
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <ToggleRow
                    title="التحقق التلقائي من النمط فور رفع الإصبع"
                    desc="يُفتح التطبيق مباشرة لحظة انتهاء رسم النمط تماماً مثل أندرويد"
                    checked={settings.appLockPatternAutoVerify !== false}
                    onChange={(v) => onUpdateSettings({ appLockPatternAutoVerify: v })}
                  />
                  <ToggleRow
                    title="إظهار أسهم اتجاه رسم النمط"
                    desc="يعرض أسهم اتجاه صغيرة على الخطوط أثناء السحب"
                    checked={settings.appLockPatternArrows !== false}
                    onChange={(v) => onUpdateSettings({ appLockPatternArrows: v })}
                  />
                  <ToggleRow
                    title="إظهار الحروف أسفل أرقام لوحة الهاتف (ABC / DEF)"
                    desc="مظهر لوحة مفاتيح الهاتف الكلاسيكية الحديثة"
                    checked={settings.appLockShowKeypadLetters !== false}
                    onChange={(v) => onUpdateSettings({ appLockShowKeypadLetters: v })}
                  />
                  <ToggleRow
                    title="عرض آخر رقم لحظياً قبل إخفائه"
                    desc="يعرض الرقم للحظة قصيرة ثم يتحول لنقطة للتأكد من الضغط الصحيح"
                    checked={settings.appLockPinShowDigits === true}
                    onChange={(v) => onUpdateSettings({ appLockPinShowDigits: v })}
                  />
                  <ToggleRow
                    title="السماح بالتبديل بين طرق القفل من الشاشة"
                    desc="إظهار شريط التبديل بين البصمة والوجه والرمز والنمط"
                    checked={settings.appLockAllowSwitchMethod !== false}
                    onChange={(v) => onUpdateSettings({ appLockAllowSwitchMethod: v })}
                  />
                </div>
              </div>

              {/* 5. Static Menus & Motion Lock */}
              <ToggleRow
                title="تثبيت القوائم تماماً ومنع الاهتزاز والطفو العائم"
                desc="القوائم والألواح تكون مستقرة وثابتة تماماً بدون أي حركة عائمة، وتتفاعل بالنقر المزدوج لملء الشاشة أو عند النقر على زر الرجوع"
                checked={settings.menuPanelsLockedStatic !== false}
                onChange={(v) => {
                  onUpdateSettings({ menuPanelsLockedStatic: v });
                  onToast(v ? 'تم تثبيت القوائم تماماً ومنع الحركة العائمة' : 'تم تفعيل الحركة الانسيابية');
                }}
              />

              <div className="space-y-2.5 pt-1">
                <ToggleRow
                  title="السماح بالفتح السريع عبر البصمة الحيوية وبصمة الوجه"
                  desc="إمكانية تجاوز الرمز بلمسة إصبع أو التعرف على الوجه متى كانت الأجهزة مدعومة"
                  checked={settings.appLockBiometricsAllowed !== false}
                  onChange={(v) => {
                    onUpdateSettings({ appLockBiometricsAllowed: v });
                    onToast(v ? 'تم تفعيل الفتح السريع بالبصمة' : 'تم تعطيل الفتح بالبصمة');
                  }}
                />

                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-white/10 space-y-2">
                  <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                    مؤقت القفل التلقائي للتطبيق
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {(
                      [
                        ['immediate', 'فوراً'],
                        ['1m', 'بعد دقيقة'],
                        ['5m', 'بعد 5 دقائق'],
                        ['15m', 'بعد 15 دقيقة'],
                        ['never', 'يدوي فقط'],
                      ] as const
                    ).map(([timerVal, label]) => (
                      <button
                        key={timerVal}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ appLockAutoTimer: timerVal });
                          onToast(`تم تعيين مؤقت القفل: ${label}`);
                        }}
                        className={`p-2 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                          settings.appLockAutoTimer === timerVal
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

              {/* 6. Auto-Prompt Biometric + Multi-Fingerprint Manager */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-400/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-xs sm:text-sm text-emerald-200">
                      إدارة البصمات المتعددة وسلوك المستشعر
                    </p>
                    <p className="text-[11px] text-slate-300">
                      اطلب لمس مستشعر البصمة تلقائياً في كل مرة تفتح فيها التطبيق
                    </p>
                  </div>
                </div>

                <ToggleRow
                  title="طلب لمس مستشعر البصمة تلقائياً عند كل فتح"
                  desc="يعرض نافذة مستشعر البصمة الحقيقي فور ظهور شاشة القفل في كل دخول أو عودة للتطبيق"
                  checked={settings.appLockAutoPromptBiometric !== false}
                  onChange={(v) => {
                    onUpdateSettings({ appLockAutoPromptBiometric: v });
                    onToast(v ? 'سيُطلب لمس البصمة تلقائياً في كل مرة' : 'تم التحويل للمس اليدوي');
                  }}
                />

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newFingerLabel}
                    onChange={(e) => setNewFingerLabel(e.target.value)}
                    placeholder="تسمية البصمة (مثال: الإبهام الأيمن)"
                    className="flex-1 bg-slate-950 border border-white/15 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="button"
                    disabled={isTestingBio}
                    onClick={async () => {
                      try {
                        setIsTestingBio(true);
                        const existing =
                          settings.appLockBiometricCredentials ||
                          loadStoredBiometricCredentials();
                        const label =
                          newFingerLabel.trim() || `بصمة ${existing.length + 1}`;
                        const res = await registerBiometricCredential(
                          settings.userName || 'assem-user',
                          label
                        );
                        if (res.credentialId) {
                          const nextCreds = [
                            ...existing,
                            {
                              id: res.credentialId,
                              rawId: res.rawId || res.credentialId,
                              label,
                              createdAt: Date.now(),
                            },
                          ].slice(-6);
                          saveStoredBiometricCredentials(nextCreds);
                          onUpdateSettings({
                            appLockBiometricEnrolled: true,
                            appLockBiometricCredId: res.rawId || res.credentialId,
                            appLockBiometricCredentials: nextCreds,
                          });
                          setNewFingerLabel('');
                          onToast(`تم تسجيل «${label}» بنجاح عبر المستشعر`);
                        }
                      } catch {
                        onToast('تعذر تسجيل البصمة أو تم الإلغاء');
                      } finally {
                        setIsTestingBio(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black cursor-pointer shrink-0 hover:brightness-110"
                  >
                    + إضافة بصمة
                  </button>
                </div>

                {((settings.appLockBiometricCredentials?.length || 0) > 0 ||
                  loadStoredBiometricCredentials().length > 0) && (
                  <div className="space-y-1.5 pt-1">
                    {(settings.appLockBiometricCredentials?.length
                      ? settings.appLockBiometricCredentials
                      : loadStoredBiometricCredentials()
                    ).map((cred) => (
                      <div
                        key={cred.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-white/10"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Fingerprint className="w-4 h-4 text-emerald-300 shrink-0" />
                          <span className="text-xs font-bold text-white truncate">
                            {cred.label}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const current = settings.appLockBiometricCredentials?.length
                              ? settings.appLockBiometricCredentials
                              : loadStoredBiometricCredentials();
                            const filtered = current.filter((c) => c.id !== cred.id);
                            saveStoredBiometricCredentials(filtered);
                            onUpdateSettings({
                              appLockBiometricEnrolled: filtered.length > 0,
                              appLockBiometricCredId: filtered[0]?.rawId,
                              appLockBiometricCredentials: filtered,
                            });
                            onToast(`تم حذف «${cred.label}»`);
                          }}
                          className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          title="حذف هذه البصمة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 7. Beautiful Lock Screen Themes, Custom Wallpaper & Smartphone Clock */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-400/35 space-y-3">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200 flex items-center gap-1.5">
                  <Palette className="w-4 h-4" />
                  <span>تصميم ومظهر وخلفية شاشة القفل (مثل الهاتف تماماً)</span>
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['aurora', 'الشفق الكوني'],
                      ['obsidian', 'السبج الأسود'],
                      ['royal-gold', 'الذهب الملكي'],
                      ['emerald', 'الزمرد'],
                      ['crimson', 'الياقوت'],
                      ['midnight-glass', 'زجاج الليل'],
                      ['cyber-2050', 'سايبر 2050'],
                    ] as const
                  ).map(([themeId, label]) => (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ appLockTheme: themeId });
                        onToast(`تم تطبيق ثيم القفل: ${label}`);
                      }}
                      className={`p-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                        (settings.appLockTheme || 'aurora') === themeId
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-sm'
                          : 'bg-slate-950 border-white/10 text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Custom Wallpaper Uploader */}
                <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      {lockWallpaper ? (
                        <img
                          src={lockWallpaper}
                          alt="خلفية القفل"
                          className="w-11 h-11 rounded-lg object-cover border border-cyan-400/60"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-slate-900 border border-dashed border-white/25 flex items-center justify-center text-slate-400 text-[10px]">
                          لا صورة
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold text-white">صورة خلفية شاشة القفل المخصصة</p>
                        <p className="text-[10.5px] text-slate-400">تُحفظ محلياً داخل جهازك دون إنترنت</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        ref={wallpaperInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleWallpaperUpload}
                      />
                      <button
                        type="button"
                        onClick={() => wallpaperInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-bold cursor-pointer hover:bg-cyan-500/35"
                      >
                        اختيار صورة
                      </button>
                      {lockWallpaper && (
                        <button
                          type="button"
                          onClick={() => {
                            saveAppLockWallpaper(null);
                            setLockWallpaper(null);
                            onToast('تمت إزالة خلفية شاشة القفل');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>

                  {lockWallpaper && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <label className="space-y-1 block">
                        <span className="text-[11px] text-slate-300">
                          ضبابية الخلفية: {settings.appLockWallpaperBlur ?? 8}px
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          value={settings.appLockWallpaperBlur ?? 8}
                          onChange={(e) =>
                            onUpdateSettings({ appLockWallpaperBlur: Number(e.target.value) })
                          }
                          className="w-full accent-cyan-400"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-[11px] text-slate-300">
                          تعتيم الخلفية: {settings.appLockWallpaperDim ?? 45}%
                        </span>
                        <input
                          type="range"
                          min={15}
                          max={85}
                          value={settings.appLockWallpaperDim ?? 45}
                          onChange={(e) =>
                            onUpdateSettings({ appLockWallpaperDim: Number(e.target.value) })
                          }
                          className="w-full accent-cyan-400"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Clock Style Selector */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-300 block">
                    نمط ساعة شاشة القفل:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['classic', 'كلاسيكي أفقي'],
                        ['stacked', 'رأسي ضخم (هاتف حديث)'],
                        ['minimal', 'بسيط ومصغر'],
                      ] as const
                    ).map(([styleId, label]) => (
                      <button
                        key={styleId}
                        type="button"
                        onClick={() => onUpdateSettings({ appLockClockStyle: styleId })}
                        className={`p-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                          (settings.appLockClockStyle || 'classic') === styleId
                            ? 'bg-cyan-500/25 border-cyan-400 text-white'
                            : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-300">رسالة الترحيب على شاشة القفل:</span>
                    <input
                      type="text"
                      value={settings.appLockGreetingText ?? ''}
                      onChange={(e) => onUpdateSettings({ appLockGreetingText: e.target.value })}
                      placeholder="أهلاً بك يا عاصم"
                      className="w-full bg-slate-950 border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-300">اقتباس أو عبارة ملهمة أسفل الترحيب:</span>
                    <input
                      type="text"
                      value={settings.appLockCustomQuote ?? ''}
                      onChange={(e) => onUpdateSettings({ appLockCustomQuote: e.target.value })}
                      placeholder="الأدب شعلة تُسلّم من جيل إلى جيل..."
                      className="w-full bg-slate-950 border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-300">
                    معلومات المالك / ملاحظة الطوارئ أسفل شاشة القفل:
                  </span>
                  <input
                    type="text"
                    value={settings.appLockOwnerNote ?? ''}
                    onChange={(e) => onUpdateSettings({ appLockOwnerNote: e.target.value })}
                    placeholder="مثال: هاتف عاصم — في حال العثور عليه تواصل عبر..."
                    className="w-full bg-slate-950 border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </label>

                <div className="space-y-2">
                  <ToggleRow
                    title="إظهار الساعة الرقمية"
                    desc="عرض الساعة الحية أعلى شاشة القفل"
                    checked={settings.appLockShowClock !== false}
                    onChange={(v) => onUpdateSettings({ appLockShowClock: v })}
                  />
                  <ToggleRow
                    title="إظهار الثواني مع الساعة"
                    desc="يعرض عدّاد الثواني بشكل مستمر"
                    checked={settings.appLockShowSeconds === true}
                    onChange={(v) => onUpdateSettings({ appLockShowSeconds: v })}
                  />
                  <ToggleRow
                    title="إظهار التاريخ أسفل الساعة"
                    desc="عرض اليوم والتاريخ أسفل الوقت"
                    checked={settings.appLockShowDate !== false}
                    onChange={(v) => onUpdateSettings({ appLockShowDate: v })}
                  />
                  <ToggleRow
                    title="إظهار نسبة البطارية أعلى الشاشة"
                    desc="عرض شريط البطارية وحالة الشحن عند دعم المتصفح"
                    checked={settings.appLockShowBattery !== false}
                    onChange={(v) => onUpdateSettings({ appLockShowBattery: v })}
                  />
                  <ToggleRow
                    title="إخفاء محتوى الإشعارات على شاشة القفل"
                    desc="يعرض شارة الخصوصية لإخفاء تفاصيل الرسائل حتى يتم فتح القفل"
                    checked={settings.appLockHideNotifications === true}
                    onChange={(v) => onUpdateSettings({ appLockHideNotifications: v })}
                  />
                </div>
              </div>

              {/* 8. Advanced Anti-Spying, Lockout & Intruder Selfie */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-rose-400/35 space-y-2.5">
                <p className="font-display font-bold text-xs sm:text-sm text-rose-200 flex items-center gap-1.5">
                  <Shield className="w-4 h-4" />
                  <span>حماية متقدمة ضد التجسس والمتطفلين</span>
                </p>

                <ToggleRow
                  title="تشتيت ترتيب أرقام لوحة PIN عشوائياً"
                  desc="يُعيد ترتيب الأرقام تلقائياً لمنع الآخرين من معرفة رمزك بالنظر"
                  checked={settings.appLockScrambleKeypad === true}
                  onChange={(v) => onUpdateSettings({ appLockScrambleKeypad: v })}
                />
                <ToggleRow
                  title="إخفاء مسار رسم النمط (النمط الشبح)"
                  desc="يخفي الخطوط المضيئة أثناء رسم النمط لحماية خصوصيتك"
                  checked={settings.appLockInvisiblePattern === true}
                  onChange={(v) => onUpdateSettings({ appLockInvisiblePattern: v })}
                />
                <ToggleRow
                  title="تعتيم المحتوى عند مغادرة التطبيق (Stealth Blur)"
                  desc="يُخفي الشاشة تماماً في قائمة التطبيقات المفتوحة لمنع اللقطات الخفية"
                  checked={settings.appLockStealthBlur !== false}
                  onChange={(v) => onUpdateSettings({ appLockStealthBlur: v })}
                />
                <ToggleRow
                  title="التقاط صورة سيلفي للمتطفل عند المحاولات الخاطئة"
                  desc="يحفظ صورة محلية في سجل الأمان فقط عند تكرار إدخال رمز خاطئ"
                  checked={settings.appLockIntruderSelfieEnabled === true}
                  onChange={(v) => onUpdateSettings({ appLockIntruderSelfieEnabled: v })}
                />
                <ToggleRow
                  title="أصوات القفل ولوحة المفاتيح"
                  desc="تشغيل نغمات خفيفة عند اللمس أو النجاح أو الخطأ"
                  checked={settings.appLockSoundEnabled !== false}
                  onChange={(v) => onUpdateSettings({ appLockSoundEnabled: v })}
                />
                <ToggleRow
                  title="الاهتزاز اللمسي التفاعلي (Haptic)"
                  desc="اهتزاز خفيف عند رسم كل نقطة أو لمس البصمة"
                  checked={settings.appLockHapticEnabled !== false}
                  onChange={(v) => onUpdateSettings({ appLockHapticEnabled: v })}
                />

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-300">أقصى محاولات قبل التجميد:</span>
                    <select
                      value={settings.appLockMaxAttempts || 5}
                      onChange={(e) =>
                        onUpdateSettings({ appLockMaxAttempts: Number(e.target.value) })
                      }
                      className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    >
                      {[3, 4, 5, 7, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} محاولات
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-300">مدة التجميد المؤقت:</span>
                    <select
                      value={settings.appLockLockoutSeconds || 30}
                      onChange={(e) =>
                        onUpdateSettings({ appLockLockoutSeconds: Number(e.target.value) })
                      }
                      className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    >
                      {[15, 30, 60, 120, 300].map((sec) => (
                        <option key={sec} value={sec}>
                          {sec >= 60 ? `${sec / 60} دقيقة` : `${sec} ثانية`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setAuditLog(loadAppLockAuditLog());
                      setShowAuditModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-bold cursor-pointer hover:bg-cyan-500/30"
                  >
                    عرض سجل الدخول والمحاولات ({auditLog.length})
                  </button>
                  {auditLog.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearAppLockAuditLog();
                        setAuditLog([]);
                        onToast('تم مسح سجل الدخول بنجاح');
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer hover:bg-rose-500/25"
                    >
                      مسح السجل
                    </button>
                  )}
                </div>
              </div>

              {showAuditModal && (
                <div className="fixed inset-0 z-[320] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
                  <div className="w-full max-w-md max-h-[80vh] rounded-3xl bg-slate-900 border border-cyan-400/50 p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <h4 className="font-display font-black text-sm text-white">
                        سجل الأمان ومحاولات فتح القفل
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowAuditModal(false)}
                        className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="overflow-y-auto cosmic-scroll space-y-2 flex-1">
                      {auditLog.length === 0 ? (
                        <p className="text-center text-xs text-slate-400 py-8">
                          لا توجد سجلات دخول بعد.
                        </p>
                      ) : (
                        auditLog.map((entry) => (
                          <div
                            key={entry.id}
                            className={`rounded-xl border p-2.5 flex items-center gap-3 ${
                              entry.success
                                ? 'bg-emerald-950/35 border-emerald-500/35'
                                : 'bg-rose-950/40 border-rose-500/40'
                            }`}
                          >
                            {entry.intruderPhoto && (
                              <img
                                src={entry.intruderPhoto}
                                alt="صورة محاولة فاشلة"
                                className="w-11 h-11 rounded-lg object-cover border border-rose-400/70 shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-xs font-bold ${
                                    entry.success ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {entry.success ? 'دخول ناجح' : 'محاولة غير مصرح بها'}
                                </span>
                                <span className="text-[10px] text-slate-400 tabular-nums">
                                  {new Date(entry.ts).toLocaleString('ar-SA')}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-200 truncate">
                                {entry.detail || entry.method}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MENU SMOOTHNESS & HARDWARE PERFORMANCE */}
          {activeTab === 'menu_performance' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  سلاسة القوائم والأداء ثلاثي الأبعاد
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  إزالة أي تعليق في القوائم وتسريع استجابة الألواح والنوافذ العائمة
                </p>
              </div>

              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  سرعة حركة وانتقال القوائم والألواح
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      ['fast', 'فائقة السرعة (120ms)', 'استجابة لحظية خاطفة بدون انتظار'],
                      ['smooth', 'انسيابية وناعمة (240ms)', 'حركة فيزيائية ناعمة متدرجة'],
                      ['instant', 'فورية مباشرة (0ms)', 'فتح فوري بدون رسوم متحركة'],
                    ] as const
                  ).map(([spd, label, sub]) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ menuAnimationSpeed: spd });
                        onToast(`تم تفعيل سرعة القوائم: ${label}`);
                      }}
                      className={`p-3 rounded-xl border text-right cursor-pointer transition-all ${
                        settings.menuAnimationSpeed === spd
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                          : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      <p className="font-display font-bold text-xs text-white">{label}</p>
                      <p className="text-[10.5px] text-sky-200/80 mt-0.5">{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <ToggleRow
                  title="التسريع العتادي الفائق (GPU Hardware Acceleration)"
                  desc="معالجة حركات القوائم والنوافذ عبر معالج الرسوميات مباشرة لمنع التعليق أو هبوط الإطارات"
                  checked={settings.menuHardwareAcceleration !== false}
                  onChange={(v) => {
                    onUpdateSettings({ menuHardwareAcceleration: v });
                    onToast(v ? 'تم تفعيل التسريع العتادي' : 'تم تعطيل التسريع العتادي');
                  }}
                />

                <div className="space-y-2">
                  <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                    شفافية وتعتيم خلفية الألواح (Backdrop Blur)
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['none', 'بدون تعتيم (أقصى سلاسة)'],
                        ['light', 'تعتيم خفيف ناعم'],
                        ['deep', 'تعتيم زجاجي سينمائي'],
                      ] as const
                    ).map(([blurVal, label]) => (
                      <button
                        key={blurVal}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ menuBackdropBlur: blurVal });
                          onToast(`تم تعيين التعتيم: ${label}`);
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                          settings.menuBackdropBlur === blurVal
                            ? 'bg-cyan-500/25 border-cyan-400 text-white'
                            : 'bg-slate-900/80 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                    شدة توهج حدود القوائم والنيون الكوني
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['subtle', 'هادئ وخافت'],
                        ['vibrant', 'متوازن وواضح'],
                        ['neon', 'نيون فائق التوهج'],
                      ] as const
                    ).map(([glowVal, label]) => (
                      <button
                        key={glowVal}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ menuGlowIntensity: glowVal });
                          onToast(`تم ضبط التوهج: ${label}`);
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                          settings.menuGlowIntensity === glowVal
                            ? 'bg-cyan-500/25 border-cyan-400 text-white'
                            : 'bg-slate-900/80 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <ToggleRow
                  title="الاهتزاز اللمسي الذكي عند التفاعل مع القوائم (Haptic Feedback)"
                  desc="نبضة لمسية مريحة وفورية عند النقر على الأزرار والقوائم في الهاتف"
                  checked={settings.menuHapticFeedback !== false}
                  onChange={(v) => {
                    onUpdateSettings({ menuHapticFeedback: v });
                    onToast(v ? 'تم تفعيل اهتزاز القوائم' : 'تم تعطيل الاهتزاز');
                  }}
                />

                <ToggleRow
                  title="أصوات فتح وإغلاق القوائم التكتيكية"
                  desc="نغمة إلكترونية خفيفة وسريعة عند فتح النوافذ أو إغلاقها"
                  checked={settings.menuOpenCloseSound !== false}
                  onChange={(v) => {
                    onUpdateSettings({ menuOpenCloseSound: v });
                    onToast(v ? 'تم تفعيل أصوات القوائم' : 'تم كتم أصوات القوائم');
                  }}
                />
              </div>

              <SmoothnessProSettingsCard
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onToast={onToast}
              />
            </div>
          )}

          {/* KEYBOARD & SCREEN STABILITY */}
          {activeTab === 'keyboard' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  لوحة المفاتيح والشاشة
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  التحكم في طريقة إدخال النصوص وحماية الشاشة من الانكماش أو الاهتزاز عند الكتابة
                </p>
              </div>

              {/* Mode Selection */}
              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  نمط لوحة المفاتيح الافتراضي
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => {
                      onUpdateSettings({ keyboardMode: 'floating-window' });
                      onToast('تم تفعيل نمط نافذة لوحة المفاتيح العائمة');
                    }}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                      settings.keyboardMode === 'floating-window'
                        ? 'bg-cyan-500/25 border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.35)]'
                        : 'bg-slate-900/75 border-white/10 hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <Keyboard className="w-4 h-4 text-amber-300" />
                      <span className="font-display font-black text-sm text-white">
                        نافذة عائمة فائقة السرعة
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      نافذة مستقلة تطفو فوق التطبيق يمكنك تحريكها والكتابة فيها دون التأثير مطلقاً على القوائم أو تصغير الشاشة.
                    </p>
                  </div>

                  <div
                    onClick={() => {
                      onUpdateSettings({ keyboardMode: 'native-overlay' });
                      onToast('تم تفعيل لوحة مفاتيح النظام المدمجة');
                    }}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                      settings.keyboardMode === 'native-overlay'
                        ? 'bg-cyan-500/25 border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.35)]'
                        : 'bg-slate-900/75 border-white/10 hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <Smartphone className="w-4 h-4 text-cyan-300" />
                      <span className="font-display font-black text-sm text-white">
                        لوحة مفاتيح النظام المدمجة
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      استخدام لوحة مفاتيح هاتفك أو حاسوبك الافتراضية مع تفعيل الحماية والتثبيت التلقائي للواجهة.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <ToggleRow
                  title="تجميد أبعاد الشاشة والقوائم أثناء الكتابة"
                  desc="منع انكماش القوائم أو تحرك الواجهة ثلاثية الأبعاد عند فتح لوحة المفاتيح في الهاتف أو المتصفح"
                  checked={settings.preventLayoutResizeOnKeyboard !== false}
                  onChange={(v) => {
                    onUpdateSettings({ preventLayoutResizeOnKeyboard: v });
                    onToast(v ? 'تم تفعيل حماية وتجميد أبعاد الشاشة' : 'تم تعطيل التجميد');
                  }}
                />

                <ToggleRow
                  title="أصوات نقرات المفاتيح الافتراضية"
                  desc="تشغيل نغمة صوتية تكتيكية خفيفة وممتعة عند النقر على مفاتيح لوحة عاصم"
                  checked={settings.floatingKeyboardSound !== false}
                  onChange={(v) => {
                    onUpdateSettings({ floatingKeyboardSound: v });
                    onToast(v ? 'تم تفعيل صوت النقرات' : 'تم كتم صوت النقرات');
                  }}
                />

                <ToggleRow
                  title="الاهتزاز اللمسي الذكي (Haptic Feedback)"
                  desc="اهتزاز هادئ مع كل حرف لزيادة الدقة والشعور باللمس"
                  checked={settings.floatingKeyboardHaptic !== false}
                  onChange={(v) => {
                    onUpdateSettings({ floatingKeyboardHaptic: v });
                    onToast(v ? 'تم تفعيل الاهتزاز اللمسي' : 'تم تعطيل الاهتزاز');
                  }}
                />
              </div>
            </div>
          )}

          {/* ASSEM BROWSER & RECORDING */}
          {activeTab === 'browser' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  متصفح عاصم والبحث الشامل
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  إعدادات محرك البحث، نافذة التصفح المتنقلة، وتسجيل سجل العمليات
                </p>
              </div>

              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  محرك البحث الافتراضي
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      ['assem-ai', 'ذكاء عاصم الفوري', 'خلاصات ذكية دقيقة'],
                      ['wikipedia', 'ويكيبيديا العربية', 'الموسوعة الحرة المفتوحة'],
                      ['google', 'محرك Google', 'بحث الويب العالمي الشامل'],
                    ] as const
                  ).map(([eng, label, sub]) => (
                    <button
                      key={eng}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ browserDefaultEngine: eng });
                        onToast(`تم تعيين ${label} كمحرك افتراضي`);
                      }}
                      className={`p-3 rounded-xl border text-right cursor-pointer transition-all ${
                        settings.browserDefaultEngine === eng
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                          : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      <p className="font-display font-bold text-xs text-white">{label}</p>
                      <p className="text-[10.5px] text-sky-200/80 mt-0.5">{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <ToggleRow
                  title="تسجيل وحفظ سجل عمليات البحث (Search Recording)"
                  desc="تسجيل الكلمات والروابط التي تبحث عنها لتسهيل العودة إليها وتثبيتها بنقرة واحدة"
                  checked={settings.browserRecordHistory !== false}
                  onChange={(v) => {
                    onUpdateSettings({ browserRecordHistory: v });
                    onToast(v ? 'تم تفعيل تسجيل عمليات البحث' : 'تم تعطيل تسجيل البحث');
                  }}
                />

                <ToggleRow
                  title="تشغيل متصفح عاصم كنافذة متنقلة عائمة (Picture-in-Picture)"
                  desc="فتح المتصفح في نافذة تطفو بحرية فوق أي محادثة أو رواية أو منشور في أي واجهة"
                  checked={settings.browserFloatingWindow === true}
                  onChange={(v) => {
                    onUpdateSettings({ browserFloatingWindow: v });
                    onToast(v ? 'تم تفعيل النافذة المتنقلة للمتصفح' : 'تم تعطيل النافذة المتنقلة');
                  }}
                />

                <ToggleRow
                  title="التلخيص المعرفي الذكي الفوري للموضوعات"
                  desc="عرض خلاصة معرفية شاملة ومباشرة من ذكاء عاصم في أعلى نتائج البحث"
                  checked={settings.browserAutoSummarize !== false}
                  onChange={(v) => {
                    onUpdateSettings({ browserAutoSummarize: v });
                    onToast(v ? 'تم تفعيل التلخيص الذكي' : 'تم تعطيل التلخيص');
                  }}
                />

                <ToggleRow
                  title="البحث الآمن والموثوق"
                  desc="تصفية النتائج غير المناسبة والتركيز على المحتوى الأدبي والمعرفي النقي"
                  checked={settings.browserSafeSearch !== false}
                  onChange={(v) => {
                    onUpdateSettings({ browserSafeSearch: v });
                    onToast(v ? 'تم تفعيل البحث الآمن' : 'تم تعطيل البحث الآمن');
                  }}
                />
              </div>
            </div>
          )}

          {/* FRIEND REQUESTS & MESSAGE REQUESTS */}
          {activeTab === 'friends_requests' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  طلبات الصداقة وطلبات الرسائل
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  إدارة طلبات الإضافة ورسائل الأعضاء الجدد وتنظيم الخصوصية في كل الواجهات
                </p>
              </div>

              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  من يمكنه إرسال طلبات الصداقة إليك؟
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      ['everyone', 'الجميع', 'أي عضو مسجل بالمنصة'],
                      ['friends_of_friends', 'أصدقاء الأصدقاء', 'المعارف المشتركون'],
                      ['none', 'لا أحد', 'إيقاف استقبال الطلبات'],
                    ] as const
                  ).map(([who, label, sub]) => (
                    <button
                      key={who}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ whoCanSendFriendRequests: who });
                        onToast(`تم التعيين: ${label}`);
                      }}
                      className={`p-3 rounded-xl border text-right cursor-pointer transition-all ${
                        settings.whoCanSendFriendRequests === who
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                          : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/40'
                      }`}
                    >
                      <p className="font-display font-bold text-xs text-white">{label}</p>
                      <p className="text-[10.5px] text-sky-200/80 mt-0.5">{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <ToggleRow
                  title="تفعيل صندوق طلبات الرسائل (Message Requests)"
                  desc="عزل الرسائل الواردة من غير الأصدقاء في قسم منفصل لحمايتك من الإزعاج وتجنب إشعارات الغرباء"
                  checked={settings.messageRequestsEnabled !== false}
                  onChange={(v) => {
                    onUpdateSettings({ messageRequestsEnabled: v });
                    onToast(v ? 'تم تفعيل صندوق طلبات الرسائل' : 'تم تعطيل صندوق طلبات الرسائل');
                  }}
                />

                <ToggleRow
                  title="القبول التلقائي لطلبات الصداقة من الأعضاء المسجلين"
                  desc="الموافقة الفورية على طلبات الصداقة المتبادلة دون الحاجة لتأكيد يدوي"
                  checked={settings.autoAcceptFriendRequests === true}
                  onChange={(v) => {
                    onUpdateSettings({ autoAcceptFriendRequests: v });
                    onToast(v ? 'تم تفعيل القبول التلقائي' : 'تم تعطيل القبول التلقائي');
                  }}
                />
              </div>

              <div className="rounded-xl bg-slate-900/80 border border-cyan-400/30 p-3.5 flex items-center gap-3">
                <Users className="w-5 h-5 text-cyan-300 shrink-0" />
                <p className="text-xs text-slate-200 leading-relaxed">
                  تظهر طلبات الصداقة والرسائل موحدة في جميع واجهات التطبيق: واجهة عاصم رقم 1، واجهة عاصم رقم 2، وواجهة عاصم رقم 3، ويمكنك قبولها أو رفضها بضغطة زر واحدة.
                </p>
              </div>
            </div>
          )}

          {/* NOVELS & DIGITAL LIBRARY READER */}
          {activeTab === 'reader' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  الروايات والمكتبة الرقمية والقراءة
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  تخصيص تجربة القراءة والخطوط والمزامنة والحفظ التلقائي في مكتبتك
                </p>
              </div>

              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  نوع خط قراءة الروايات
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      ['cairo', 'Cairo (عصري وواضح)'],
                      ['amiri', 'أميري (أدبي وكلاسيكي)'],
                      ['tajawal', 'Tajawal (ناعم وهادئ)'],
                    ] as [ReaderFontFamilyId, string][]
                  ).map(([ff, label]) => (
                    <button
                      key={ff}
                      type="button"
                      onClick={() => onUpdateSettings({ readerFontFamily: ff })}
                      className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                        settings.readerFontFamily === ff
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900/80 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  سمة شاشة القراءة
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['cosmic', 'كوني (أزرق)', 'bg-slate-900 border-cyan-400 text-cyan-100'],
                      ['obsidian', 'ليلي (داكن)', 'bg-black border-slate-700 text-slate-100'],
                      ['parchment', 'ورقي (دافئ)', 'bg-[#f8f1e3] border-amber-600 text-slate-900'],
                      ['emerald', 'زمردي (مريح)', 'bg-[#071f1a] border-emerald-500 text-emerald-100'],
                    ] as [ReaderThemeId, string, string][]
                  ).map(([themeKey, label, styling]) => (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => onUpdateSettings({ readerTheme: themeKey })}
                      className={`p-2.5 rounded-xl border-2 text-xs font-bold cursor-pointer transition-all ${styling} ${
                        settings.readerTheme === themeKey ? 'ring-2 ring-amber-300 shadow-md' : 'opacity-80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <ToggleRow
                  title="الحفظ التلقائي في مكتبتي الخاصة عند القراءة"
                  desc="إضافة أي رواية منشورة تقرؤها فوراً إلى رفوف مكتبتك الشخصية دون الحاجة للنقر يدوياً"
                  checked={settings.readerAutoSave !== false}
                  onChange={(v) => {
                    onUpdateSettings({ readerAutoSave: v });
                    onToast(v ? 'تم تفعيل الحفظ التلقائي' : 'تم تعطيل الحفظ التلقائي');
                  }}
                />

                <ToggleRow
                  title="مرشح القراءة الليلية (Night Reading Filter)"
                  desc="تقليل الضوء الأزرق لتقليل إجهاد العين أثناء جلسات القراءة الطويلة"
                  checked={settings.readerNightModeFilter === true}
                  onChange={(v) => {
                    onUpdateSettings({ readerNightModeFilter: v });
                    onToast(v ? 'تم تفعيل مرشح القراءة الليلية' : 'تم تعطيل المرشح');
                  }}
                />

                <ToggleRow
                  title="شريط التركيز المضيء للسطر الحالي (Reading Ruler Guide)"
                  desc="إبراز وتظليل خلفية كل فقرة عند التمرير لتتبع القراءة بتركيز عالٍ"
                  checked={settings.readerFocusGuide === true}
                  onChange={(v) => {
                    onUpdateSettings({ readerFocusGuide: v });
                    onToast(v ? 'تم تفعيل مسطرة القراءة' : 'تم تعطيل مسطرة القراءة');
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                    <div className="flex justify-between text-xs">
                      <span className="text-sky-200 font-bold">هدف القراءة والتركيز اليومي</span>
                      <span className="text-amber-300 font-bold tabular-nums">
                        {settings.readerReadingGoalMinutes ?? 30} دقيقة
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={120}
                      step={5}
                      value={settings.readerReadingGoalMinutes ?? 30}
                      onChange={(e) =>
                        onUpdateSettings({ readerReadingGoalMinutes: Number(e.target.value) })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>

                  <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                    <div className="flex justify-between text-xs">
                      <span className="text-sky-200 font-bold">التمرير التلقائي أثناء القراءة</span>
                      <span className="text-cyan-300 font-bold tabular-nums">
                        {(settings.readerAutoScrollSpeed ?? 0) === 0
                          ? 'متوقف'
                          : `سرعة ${settings.readerAutoScrollSpeed}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={1}
                      value={settings.readerAutoScrollSpeed ?? 0}
                      onChange={(e) =>
                        onUpdateSettings({ readerAutoScrollSpeed: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-display font-bold text-xs text-cyan-200">
                    نمط الانتقال بين فصول الرواية
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['fade', 'تلاشي ناعم'],
                        ['slide', 'انزلاق كتابي'],
                        ['instant', 'انتقال فوري'],
                      ] as const
                    ).map(([tr, label]) => (
                      <button
                        key={tr}
                        type="button"
                        onClick={() => onUpdateSettings({ readerPageTransition: tr })}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                          (settings.readerPageTransition ?? 'fade') === tr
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

          {/* NEW TAB: AI, 3D STUDIO & CREATIVE DEFAULTS */}
          {activeTab === 'ai_studio' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  إعدادات الذكاء الاصطناعي و3D والاستوديو الإبداعي
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  اضبط النموذج الافتراضي، عمق التفكير، نبرة الرد، صوت البث المباشر، وإضاءة مشاهد 3D
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-xs text-sky-200 font-bold block">
                    محرك ذكاء عاصم الافتراضي
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['gemini-4-hydrogen', 'الأقوى والأدق (4.0)'],
                        ['gemini-3.5-flash-lite', 'الأسرع (Flash Lite)'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onUpdateSettings({ aiDefaultModel: m })}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          (settings.aiDefaultModel ?? 'gemini-4-hydrogen') === m
                            ? 'bg-cyan-500/25 border-cyan-400 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-sky-200 font-bold block">
                    مستوى التفكير والتحليل المنطقي
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        ['low', 'سريع'],
                        ['medium', 'متوازن'],
                        ['high', 'عميق'],
                        ['xhigh', 'أقصى'],
                      ] as const
                    ).map(([lvl, label]) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onUpdateSettings({ aiDefaultThinking: lvl })}
                        className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          (settings.aiDefaultThinking ?? 'medium') === lvl
                            ? 'bg-purple-500/25 border-purple-400 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-xs text-sky-200 font-bold block">
                    أسلوب ونبرة ردود الذكاء الاصطناعي
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['literary', 'أدبي فصيح'],
                        ['friendly', 'ودود وتفاعلي'],
                        ['concise', 'مباشر ومختصر'],
                      ] as const
                    ).map(([tone, label]) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => onUpdateSettings({ aiTone: tone })}
                        className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          settings.aiTone === tone
                            ? 'bg-amber-500/25 border-amber-400 text-white'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1.5 block">
                  <span className="text-xs text-sky-200 font-bold block">
                    الصوت الافتراضي في المحادثة الصوتية الحية
                  </span>
                  <select
                    value={settings.aiDefaultVoice ?? 'Zephyr'}
                    onChange={(e) => onUpdateSettings({ aiDefaultVoice: e.target.value })}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  >
                    <option value="Zephyr">Zephyr — نبرة دافئة وواضحة</option>
                    <option value="Puck">Puck — نبرة حيوية وسريعة</option>
                    <option value="Charon">Charon — نبرة عميقة ووقورة</option>
                    <option value="Kore">Kore — نبرة ناعمة ومشرقة</option>
                    <option value="Fenrir">Fenrir — نبرة حازمة وقوية</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs text-sky-200 font-bold block">
                    لغة الترجمة الفورية الافتراضية
                  </span>
                  <select
                    value={settings.aiDefaultTranslateLang ?? 'en'}
                    onChange={(e) => onUpdateSettings({ aiDefaultTranslateLang: e.target.value })}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  >
                    <option value="en">الإنجليزية (English)</option>
                    <option value="ar">العربية (Arabic)</option>
                    <option value="fr">الفرنسية (Français)</option>
                    <option value="es">الإسبانية (Español)</option>
                    <option value="de">الألمانية (Deutsch)</option>
                    <option value="tr">التركية (Türkçe)</option>
                    <option value="ja">اليابانية (日本語)</option>
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs text-sky-200 font-bold block">
                    إضاءة استوديو مشاهد 3D الافتراضية
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['cosmic-dawn', 'فجر كوني'],
                        ['royal-gold', 'شفق ذهبي'],
                        ['deep-indigo', 'ليلة سحيقة'],
                      ] as const
                    ).map(([mood, label]) => (
                      <button
                        key={mood}
                        type="button"
                        onClick={() => onUpdateSettings({ scene3dDefaultMood: mood })}
                        className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          (settings.scene3dDefaultMood ?? 'cosmic-dawn') === mood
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

              <ToggleRow
                title="تفعيل البحث الشبكي التلقائي مع ذكاء عاصم (Web Grounding)"
                desc="دعم الإجابات بمصادر وروابط حديثة ومباشرة من الويب تلقائياً"
                checked={settings.aiAutoWebSearch !== false}
                onChange={(v) => onUpdateSettings({ aiAutoWebSearch: v })}
              />

              <ToggleRow
                title="تدوير مجسمات استوديو 3D تلقائياً عند الفتح"
                desc="بدء دوران المجسم الفضائي والمعماري تلقائياً مع إمكانية الإيقاف بأي وقت"
                checked={settings.scene3dAutoRotate !== false}
                onChange={(v) => onUpdateSettings({ scene3dAutoRotate: v })}
              />

              <ToggleRow
                title="اقتراحات الرد السريع الذكية في المحادثات"
                desc="توليد ردود ذكية مقترحة بنقرة واحدة داخل الدردشة الخاصة"
                checked={settings.aiAutoReply === true}
                onChange={(v) => onUpdateSettings({ aiAutoReply: v })}
              />

              <ToggleRow
                title="الحفظ التلقائي لمخرجات الذكاء في أرشيف Cloud SQL"
                desc="توثيق نتائج الأبحاث والتحليلات تلقائياً في قاعدة بياناتك السحابية عند توفر الدخول"
                checked={settings.aiAutoSaveSql === true}
                onChange={(v) => onUpdateSettings({ aiAutoSaveSql: v })}
              />
            </div>
          )}

          {/* NEW TAB: MEDIA, STORAGE & CACHE */}
          {activeTab === 'media_storage' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  إدارة الوسائط والتخزين والتحميلات
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  راقب مساحة التخزين المستخدمة واضبط جودة ضغط الصور وتشغيل الفيديو
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/85 border border-cyan-400/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-cyan-300" />
                    <span className="font-display font-bold text-sm text-white">
                      حالة مساحة التخزين على هذا الجهاز
                    </span>
                  </div>
                  <span className="text-xs font-bold text-amber-300 tabular-nums">
                    المتصفح: {storageStats.usedMB} MB • الإعدادات المحلية: {storageStats.localKB} KB
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  السعة الكلية المتاحة للتخزين المؤقت:{' '}
                  {storageStats.quotaMB !== '—' && Number(storageStats.quotaMB) >= 1024
                    ? `${(Number(storageStats.quotaMB) / 1024).toFixed(1)} GB (${storageStats.quotaMB} MB)`
                    : `${storageStats.quotaMB} MB`}
                </p>
              </div>

              <LargeStorageVaultCard onToast={onToast} />

              <ToggleRow
                title="التشغيل التلقائي لمقاطع الفيديو في المنشورات والمعرض"
                desc="تشغيل الفيديوهات بصمت تلقائياً عند التمرير، أو إيقافه لتوفير البيانات"
                checked={settings.autoPlayVideos !== false}
                onChange={(v) => onUpdateSettings({ autoPlayVideos: v })}
              />

              <ToggleRow
                title="ضغط الصور الذكي قبل الرفع والمشاركة"
                desc="تقليل حجم الصور المرفوعة مع الحفاظ على نقاء الألوان لتسريع الإرسال والمزامنة"
                checked={settings.mediaUploadCompression !== false}
                onChange={(v) => onUpdateSettings({ mediaUploadCompression: v })}
              />

              <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                <div className="flex justify-between text-xs">
                  <span className="text-sky-200 font-bold">جودة ضغط الصور المرفوعة</span>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {settings.mediaCompressionQuality ?? 84}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={2}
                  value={settings.mediaCompressionQuality ?? 84}
                  onChange={(e) =>
                    onUpdateSettings({ mediaCompressionQuality: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <ToggleRow
                title="حفظ الإبداعات والبطاقات المولدة تلقائياً في خزنة الملفات"
                desc="إضافة نسخة احتياطية فورية إلى قسم «ملفات ووسائط» لكل صورة أو بطاقة اقتباس تصممها"
                checked={settings.autoSaveCreationsToVault === true}
                onChange={(v) => onUpdateSettings({ autoSaveCreationsToVault: v })}
              />

              <VideosAndAudioProSettingsCards
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onToast={onToast}
              />
            </div>
          )}

          {/* NEW TAB: ACCESSIBILITY & VISUAL COMFORT */}
          {activeTab === 'accessibility' && (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <h3 className="font-display font-extrabold text-base text-white">
                  إمكانية الوصول والراحة البصرية
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  خيارات دقيقة لمقاس العرض، التباين العالي، تقليل الحركة، ومرشح دفء الشاشة
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-sky-200 font-bold block">
                  مقياس حجم الواجهة والنصوص العام (UI Zoom)
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {([90, 100, 110, 120] as const).map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onUpdateSettings({ uiScalePercent: pct })}
                      className={`py-2 rounded-xl border text-xs font-bold cursor-pointer tabular-nums ${
                        (settings.uiScalePercent ?? 100) === pct
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                <div className="flex justify-between text-xs">
                  <span className="text-sky-200 font-bold">
                    فلتر دفء الشاشة لحماية العين (Eye Care Sepia)
                  </span>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {settings.warmSepiaPercent ?? 0}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={5}
                  value={settings.warmSepiaPercent ?? 0}
                  onChange={(e) =>
                    onUpdateSettings({ warmSepiaPercent: Number(e.target.value) })
                  }
                  className="w-full accent-amber-400"
                />
              </div>

              <ToggleRow
                title="وضع التباين العالي ووضوح الحدود (High Contrast)"
                desc="زيادة تباين الألوان وسطوع النصوص والحدود لسهولة القراءة والتمييز"
                checked={settings.highContrastMode === true}
                onChange={(v) => onUpdateSettings({ highContrastMode: v })}
              />

              <ToggleRow
                title="تقليل الحركات والانيميشن السريع (Calm Motion)"
                desc="إيقاف الاهتزازات والانتقالات الحركية الزائدة لتجربة أكثر هدوءاً وثباتاً"
                checked={settings.calmMotionMode === true}
                onChange={(v) => onUpdateSettings({ calmMotionMode: v })}
              />

              <ToggleRow
                title="استخدام الأرقام العربية الشرقية (١ ٢ ٣) في الأوقات والإحصائيات"
                desc="تحويل عرض التوقيت والأعداد من الأرقام اللاتينية إلى العربية الشرقية"
                checked={settings.arabicNumerals === true}
                onChange={(v) => onUpdateSettings({ arabicNumerals: v })}
              />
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
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-sky-200 font-bold">
                        نغمة إشعارات الدردشة والرسائل
                      </span>
                      <span className="text-[11px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-400/35 px-2 py-0.5 rounded-lg">
                        {NOTIFICATION_SOUND_OPTIONS.length} صوتاً
                      </span>
                    </div>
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
                    <div className="max-h-44 overflow-y-auto cosmic-scroll grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 pr-0.5">
                      {NOTIFICATION_SOUND_OPTIONS.map((opt) => {
                        const active = settings.notificationSound === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onUpdateSettings({ notificationSound: opt.id });
                              playNotificationSound(opt.id, settings.alertVolume);
                            }}
                            title={opt.desc}
                            className={`text-right px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer truncate ${
                              active
                                ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                                : 'bg-slate-900/75 border-white/10 text-slate-300 hover:border-cyan-400/45 hover:text-white'
                            }`}
                          >
                            {active ? '♪ ' : ''}{opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-sky-200 font-bold">
                        نغمة إشعارات المجتمع والروايات
                      </span>
                      <span className="text-[11px] font-bold text-purple-300 bg-purple-500/15 border border-purple-400/35 px-2 py-0.5 rounded-lg">
                        {NOTIFICATION_SOUND_OPTIONS.length} صوتاً
                      </span>
                    </div>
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
                title="إشعارات المتصفح والنظام الفورية (Push Web Notifications)"
                desc="استقبال تنبيهات الدردشة والمكالمات حتى عند تصغير المتصفح أو قفل شاشة الهاتف"
                checked={settings.pushNotificationsEnabled !== false}
                onChange={(v) => {
                  onUpdateSettings({ pushNotificationsEnabled: v });
                  onToast(v ? 'تم تفعيل إشعارات المتصفح' : 'تم تعطيل إشعارات المتصفح');
                }}
              />

              <ToggleRow
                title="تنبيهات فصول الروايات الجديدة والحصرية"
                desc="إشعار فوري لحظة نشر عاصم زاهر فصلاً جديداً من وريث العنقاء أو الروايات الأخرى"
                checked={settings.novelUpdatesNotification !== false}
                onChange={(v) => {
                  onUpdateSettings({ novelUpdatesNotification: v });
                  onToast(v ? 'تم تفعيل تنبيهات الروايات' : 'تم تعطيل التنبيهات');
                }}
              />

              <ToggleRow
                title="تنبيهات طلبات الصداقة والرسائل المباشرة"
                desc="إشعار عند تلقي طلب صداقة جديد أو رسالة من أعضاء المنصة"
                checked={settings.friendRequestsNotification !== false}
                onChange={(v) => {
                  onUpdateSettings({ friendRequestsNotification: v });
                  onToast(v ? 'تم تفعيل تنبيهات الصداقة' : 'تم تعطيل التنبيهات');
                }}
              />

              <ToggleRow
                title="إظهار معاينة محتوى الرسالة في الإشعارات"
                desc="عرض نص الرسالة واسم المرسل في الإشعار أو إخفائها للخصوصية"
                checked={settings.messagePreviewOnLock !== false}
                onChange={(v) => onUpdateSettings({ messagePreviewOnLock: v })}
              />

              <div className="space-y-2 p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
                <p className="font-display font-bold text-xs sm:text-sm text-cyan-200">
                  نمط الاهتزاز عند استلام التنبيهات (Vibration Pattern)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['default', 'افتراضي متزن'],
                      ['subtle', 'نبضات ناعمة'],
                      ['heartbeat', 'نبض قلب مركب'],
                      ['off', 'صامت بدون اهتزاز'],
                    ] as const
                  ).map(([pat, label]) => (
                    <button
                      key={pat}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ vibrationPattern: pat });
                        if (pat !== 'off' && 'vibrate' in navigator) {
                          navigator.vibrate?.([60, 40, 60]);
                        }
                        onToast(`تم تعيين نمط الاهتزاز: ${label}`);
                      }}
                      className={`p-2 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                        settings.vibrationPattern === pat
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
                title="نمط عدم الإزعاج الصامت (Do Not Disturb)"
                desc="كتم جميع الأصوات والاهتزازات مؤقتاً للتركيز في القراءة والكتابة"
                checked={settings.dndModeEnabled === true}
                onChange={(v) => {
                  onUpdateSettings({ dndModeEnabled: v });
                  onToast(v ? 'تم تفعيل نمط عدم الإزعاج' : 'تم تعطيل نمط عدم الإزعاج');
                }}
              />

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

              {/* Quiet Hours & Time Format */}
              <div className="rounded-2xl bg-slate-950/75 border border-purple-400/30 p-4 space-y-3">
                <ToggleRow
                  title="تفعيل ساعات الهدوء المجدولة تلقائياً (Quiet Hours)"
                  desc="كتم إشعارات الأصوات تلقائياً خلال الساعات المحددة ليلاً للراحة والنوم"
                  checked={settings.quietHoursEnabled === true}
                  onChange={(v) => onUpdateSettings({ quietHoursEnabled: v })}
                />

                {settings.quietHoursEnabled && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="space-y-1 block">
                      <span className="text-xs text-sky-200">بداية الهدوء</span>
                      <input
                        type="time"
                        value={settings.quietHoursStart ?? '23:00'}
                        onChange={(e) =>
                          onUpdateSettings({ quietHoursStart: e.target.value })
                        }
                        className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs text-sky-200">نهاية الهدوء</span>
                      <input
                        type="time"
                        value={settings.quietHoursEnd ?? '07:00'}
                        onChange={(e) =>
                          onUpdateSettings({ quietHoursEnd: e.target.value })
                        }
                        className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                      />
                    </label>
                  </div>
                )}

                <ToggleRow
                  title="تنسيق الوقت بنظام 24 ساعة في المحادثات"
                  desc="عرض الساعة بنظام 24 ساعة بدلاً من صباحاً / مساءً"
                  checked={settings.timeFormat24h === true}
                  onChange={(v) => onUpdateSettings({ timeFormat24h: v })}
                />
              </div>

              {/* Pro Chat Features Settings */}
              <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/35 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h4 className="font-display font-extrabold text-sm text-cyan-200">
                    إعدادات المحادثات المتقدمة
                  </h4>
                  <span className="text-[11px] font-bold text-emerald-300">14 خياراً ذكياً</span>
                </div>

                <ToggleRow
                  title="مؤشر الكتابة والتسجيل الحي"
                  desc="إظهار وإرسال حالة «يكتب الآن...» أو «يسجل صوتاً...» داخل المحادثة"
                  checked={settings.chatTypingIndicatorEnabled !== false}
                  onChange={(v) => onUpdateSettings({ chatTypingIndicatorEnabled: v })}
                />
                <ToggleRow
                  title="السحب للرد السريع على الرسائل"
                  desc="سحب أي رسالة أفقياً للرد عليها مباشرة على الهاتف"
                  checked={settings.chatSwipeToReplyEnabled !== false}
                  onChange={(v) => onUpdateSettings({ chatSwipeToReplyEnabled: v })}
                />
                <ToggleRow
                  title="الترجمة التلقائية للرسائل الواردة"
                  desc="ترجمة الرسائل النصية الواردة تلقائياً إلى لغة التطبيق المختارة"
                  checked={settings.chatAutoTranslateEnabled === true}
                  onChange={(v) => onUpdateSettings({ chatAutoTranslateEnabled: v })}
                />
                <ToggleRow
                  title="تحويل التسجيل الصوتي إلى نص تلقائياً"
                  desc="تفريغ الصوت مباشرة إلى نص عربي/مترجم أثناء التسجيل"
                  checked={settings.chatAutoTranscribeVoice !== false}
                  onChange={(v) => onUpdateSettings({ chatAutoTranscribeVoice: v })}
                />
                <ToggleRow
                  title="إظهار مجلد الأرشيف وإخفاء المؤرشف من الكل"
                  desc="فصل المحادثات المؤرشفة في تبويب الأرشيف لتنظيم القائمة"
                  checked={settings.chatShowArchiveFolder !== false}
                  onChange={(v) => onUpdateSettings({ chatShowArchiveFolder: v })}
                />
                <ToggleRow
                  title="تمييز الإشارات (@mention) داخل الرسائل"
                  desc="إبراز الأسماء المذكورة بلون مميز داخل فقاعات الدردشة"
                  checked={settings.chatHighlightMentions !== false}
                  onChange={(v) => onUpdateSettings({ chatHighlightMentions: v })}
                />
                <ToggleRow
                  title="اقتراحات الرد السريعة الذكية"
                  desc="إظهار زر الاقتراحات السريعة في شريط الكتابة"
                  checked={settings.chatSmartSuggestionsEnabled !== false}
                  onChange={(v) => onUpdateSettings({ chatSmartSuggestionsEnabled: v })}
                />
                <ToggleRow
                  title="فقاعات المحادثة المدمجة (Compact)"
                  desc="عرض عدد أكبر من الرسائل في الشاشة بمسافات أقل"
                  checked={settings.chatCompactBubbles === true}
                  onChange={(v) => onUpdateSettings({ chatCompactBubbles: v })}
                />
                <ToggleRow
                  title="معاينة الروابط تلقائياً"
                  desc="تحويل الروابط إلى بطاقات سريعة قابلة للنقر داخل الرسائل"
                  checked={settings.chatLinkPreviewEnabled !== false}
                  onChange={(v) => onUpdateSettings({ chatLinkPreviewEnabled: v })}
                />
                <ToggleRow
                  title="تأكيد قبل فتح وسائط المشاهدة لمرة واحدة"
                  desc="إظهار تنبيه لطيف بأن الوسائط ستُخفى بعد الإغلاق"
                  checked={settings.chatConfirmBeforeViewOnce !== false}
                  onChange={(v) => onUpdateSettings({ chatConfirmBeforeViewOnce: v })}
                />
                <ToggleRow
                  title="إظهار شارة «مُعاد توجيهها»"
                  desc="توضيح مصدر الرسالة عند إعادة توجيهها لمحادثة أخرى"
                  checked={settings.chatAllowForwardedTag !== false}
                  onChange={(v) => onUpdateSettings({ chatAllowForwardedTag: v })}
                />

                <div className="grid sm:grid-cols-3 gap-3 pt-1">
                  <label className="space-y-1 block">
                    <span className="text-xs text-sky-200 font-bold">السرعة الافتراضية للصوتيات</span>
                    <select
                      value={settings.chatDefaultAudioSpeed ?? 1}
                      onChange={(e) =>
                        onUpdateSettings({
                          chatDefaultAudioSpeed: Number(e.target.value) as 1 | 1.5 | 2,
                        })
                      }
                      className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                    >
                      <option value={1}>1x (عادي)</option>
                      <option value={1.5}>1.5x (سريع)</option>
                      <option value={2}>2x (مضاعف)</option>
                    </select>
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-xs text-sky-200 font-bold">تفاعل النقر المزدوج</span>
                    <select
                      value={settings.chatDoubleTapReaction ?? '❤️'}
                      onChange={(e) =>
                        onUpdateSettings({ chatDoubleTapReaction: e.target.value })
                      }
                      className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                    >
                      {['❤️', '🔥', '😂', '👏', '😮', '👍', '✨'].map((em) => (
                        <option key={em} value={em}>
                          {em}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-xs text-sky-200 font-bold">اختفاء الرسائل الافتراضي</span>
                    <select
                      value={settings.chatDefaultDisappearHours ?? 0}
                      onChange={(e) =>
                        onUpdateSettings({
                          chatDefaultDisappearHours: Number(e.target.value) as 0 | 1 | 24 | 168,
                        })
                      }
                      className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                    >
                      <option value={0}>معطّل (دائم)</option>
                      <option value={1}>ساعة واحدة</option>
                      <option value={24}>24 ساعة</option>
                      <option value={168}>7 أيام</option>
                    </select>
                  </label>
                </div>
              </div>

              <ChatsPlusSettingsCard
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onToast={onToast}
              />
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
                <span className="text-xs text-sky-200 block font-bold">
                  دقة بث الفيديو وجودة الصورة
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['480p', '480p (توفير البيانات)'],
                      ['720p', '720p HD (متوازن)'],
                      ['1080p', '1080p Full HD (أعلى دقة)'],
                    ] as const
                  ).map(([res, label]) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onUpdateSettings({ callResolution: res })}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                        settings.callResolution === res
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-sm'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-sky-200 block font-bold">
                  معدل الإطارات وسلاسة حركة الفيديو
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['60fps', '60 FPS (فائق السلاسة والواقعية)'],
                      ['30fps', '30 FPS (قياسي وموفر للطاقة)'],
                    ] as const
                  ).map(([fps, label]) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => onUpdateSettings({ callFrameRate: fps })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                        settings.callFrameRate === fps
                          ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-sm'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <ToggleRow
                title="عزل الضوضاء المتقدم بالذكاء الاصطناعي (AI Deep Noise Cancellation)"
                desc="إزالة أصوات الرياح والضوضاء المحيطة وضجيج الغرفة تلقائياً"
                checked={settings.callNoiseCancellationAi !== false}
                onChange={(v) => {
                  onUpdateSettings({ callNoiseCancellationAi: v });
                  onToast(v ? 'تم تفعيل عزل الضوضاء بالذكاء' : 'تم تعطيل عزل الضوضاء');
                }}
              />

              <ToggleRow
                title="تعتيم الخلفية الافتراضية في مكالمات الفيديو (Virtual Background Blur)"
                desc="تمويه الغرفة المحيطة بك لزيادة الخصوصية والتركيز على وجه المتحدث"
                checked={settings.callVirtualBackgroundBlur === true}
                onChange={(v) => {
                  onUpdateSettings({ callVirtualBackgroundBlur: v });
                  onToast(v ? 'تم تفعيل تعتيم الخلفية' : 'تم تعطيل تعتيم الخلفية');
                }}
              />

              <ToggleRow
                title="تعزيز حساسية الميكروفون ونقاء الصوت (Mic Gain Boost)"
                desc="رفع وضوح الصوت الخافت تلقائياً لضمان سماعك بوضوح تام"
                checked={settings.callMicGainBoost !== false}
                onChange={(v) => onUpdateSettings({ callMicGainBoost: v })}
              />

              <ToggleRow
                title="نمط توفير استهلاك باقة الإنترنت أثناء المكالمات"
                desc="ضغط حزم البيانات الصوتية والمرئية لتقليل استهلاك الإنترنت بنسبة تصل إلى 40%"
                checked={settings.callDataSaver === true}
                onChange={(v) => {
                  onUpdateSettings({ callDataSaver: v });
                  onToast(v ? 'تم تفعيل نمط توفير البيانات' : 'تم تعطيل توفير البيانات');
                }}
              />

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
                    تجربة الرنين ({CALL_RINGTONE_OPTIONS.length})
                  </button>
                </div>

                <div className="max-h-52 overflow-y-auto cosmic-scroll grid grid-cols-2 sm:grid-cols-3 gap-1.5 pr-0.5">
                  {CALL_RINGTONE_OPTIONS.map((opt) => {
                    const active = settings.callRingtone === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ callRingtone: opt.id });
                          playCallRingtone(opt.id, settings.alertVolume);
                        }}
                        title={opt.desc}
                        className={`text-right px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer truncate ${
                          active
                            ? 'bg-amber-400/25 border-amber-300 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                            : 'bg-slate-900/75 border-white/10 text-slate-300 hover:border-amber-400/45 hover:text-white'
                        }`}
                      >
                        {active ? '♫ ' : ''}{opt.label}
                      </button>
                    );
                  })}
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

              <CallsAndLiveProSettingsCards
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onToast={onToast}
              />
            </div>
          )}

          {/* 5. APPEARANCE, COSMIC WORLD & READER */}
          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <h3 className="font-display font-extrabold text-base text-white border-b border-white/10 pb-3">
                الواجهة وتفضيلات العرض والقراءة
              </h3>

              {/* FULL 14-INTERFACE ORGANIZER & DEEP PER-LAYOUT SETTINGS */}
              <InterfaceOrganizerSettings
                currentLayout={settings.interfaceLayout}
                onSelectLayout={(next) =>
                  onUpdateSettings({ interfaceLayout: next })
                }
                onToast={onToast}
              />

              <InterfaceProAutomationCard
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onToast={onToast}
              />

              {/* Compact Quick Grid Summary of All 14 Layouts */}
              <div className="space-y-2">
                <span className="text-xs text-sky-200 block font-bold">
                  التبديل المباشر بين جميع الواجهات ({ALL_INTERFACE_LAYOUTS.length} واجهة)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {ALL_INTERFACE_LAYOUTS.map((opt) => {
                    const active = settings.interfaceLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ interfaceLayout: opt.id });
                          onToast(`تم تغيير الواجهة إلى: ${opt.name}`);
                        }}
                        className={`p-2.5 rounded-xl border text-right space-y-1 cursor-pointer transition-all ${
                          active
                            ? 'border-amber-300 bg-slate-900 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                            : 'bg-slate-900/70 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: opt.accent }}
                          />
                          {active && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          )}
                        </div>
                        <p className="font-display font-extrabold text-[11px] text-white truncate">
                          {opt.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FULL LIVE CUSTOM INTERFACE DESIGNER STUDIO */}
              <InterfaceDesignerStudio onToast={onToast} />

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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['turbo', 'فائق السلاسة'],
                      ['normal', 'سريع سلس'],
                      ['slow', 'متوسط سلس'],
                      ['ultra-slow', 'مهيب'],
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

              <div className="space-y-2">
                <span className="text-xs text-sky-200 block font-bold">
                  لوحة ألوان التمييز واللمسات المضيئة (Accent Palette)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['cyan-gold', 'سماوي وذهبي', 'from-cyan-400 to-amber-400'],
                      ['emerald-jade', 'زمردي وفيروزي', 'from-emerald-400 to-teal-300'],
                      ['crimson-phoenix', 'ياقوتي وعنقاء', 'from-rose-500 to-orange-400'],
                      ['royal-amethyst', 'بنفسجي ملكي', 'from-fuchsia-500 to-indigo-400'],
                    ] as const
                  ).map(([pal, label, grad]) => (
                    <button
                      key={pal}
                      type="button"
                      onClick={() => onUpdateSettings({ accentPalette: pal })}
                      className={`p-2 rounded-xl border text-right flex items-center gap-2 cursor-pointer ${
                        (settings.accentPalette ?? 'cyan-gold') === pal
                          ? 'bg-cyan-500/20 border-amber-300 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${grad} shrink-0`} />
                      <span className="text-[11px] font-bold truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-2 p-3 rounded-xl bg-slate-900/75 border border-white/10">
                  <div className="flex justify-between text-xs">
                    <span className="text-sky-200 font-bold">سرعة دوران النجوم والأفلاك 3D</span>
                    <span className="text-amber-300 tabular-nums font-bold">
                      {(settings.starSpeedMultiplier ?? 1).toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    value={settings.starSpeedMultiplier ?? 1}
                    onChange={(e) =>
                      onUpdateSettings({ starSpeedMultiplier: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div className="space-y-2 p-3 rounded-xl bg-slate-900/75 border border-white/10">
                  <div className="flex justify-between text-xs">
                    <span className="text-sky-200 font-bold">شفافية الألواح الزجاجية (Glass Opacity)</span>
                    <span className="text-amber-300 tabular-nums font-bold">
                      {settings.glassOpacity ?? 95}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={100}
                    step={1}
                    value={settings.glassOpacity ?? 95}
                    onChange={(e) =>
                      onUpdateSettings({ glassOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-purple-400"
                  />
                </div>
              </div>

              <ToggleRow
                title="تفعيل الميلان الثلاثي الأبعاد للقوائم والألواح (3D Tilt)"
                desc="إعطاء عمق مجسم للقائمة الجانبية والبطاقات في التصميم الكوني"
                checked={settings.panelTilt3d !== false}
                onChange={(v) => onUpdateSettings({ panelTilt3d: v })}
              />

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

      {/* Persistent Bottom Settings Footer: Profile + Language + Always-Visible Install App */}
      <div className="cosmic-panel cosmic-panel-cyan rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('account')}
          className="flex items-center gap-3 min-w-0 hover:opacity-90 transition cursor-pointer"
          title="الملف الشخصي"
        >
          <UserAvatar
            size="sm"
            withCrown={settings.showCrown !== false}
            photoUrl={settings.photoUrl}
          />
          <div className="min-w-0 text-start">
            <p className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
              {settings.userName}
            </p>
            <p className="text-[11px] text-sky-200/80 truncate">
              {settings.contactValue || settings.role || 'الملف الشخصي'}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('language')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/85 hover:bg-cyan-500/20 border border-white/15 hover:border-cyan-400/50 text-slate-100 text-xs font-bold cursor-pointer transition"
            title="تغيير اللغة"
          >
            <Languages className="w-4 h-4 text-amber-300" />
            <span data-no-translate>{activeWorldLang.nativeName}</span>
          </button>
          <PWAInstallButton alwaysShowInBrowser showInstalledBadge />
        </div>
      </div>

      {/* Real Face ID Camera Capture Modal */}
      {faceEnrollModalOpen && (
        <div
          dir="rtl"
          onClick={closeFaceCaptureModal}
          className="fixed inset-0 z-[260] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-slate-950 border-2 border-purple-400 p-5 flex flex-col items-center gap-4 shadow-[0_0_40px_rgba(168,85,247,0.4)]"
          >
            <div className="w-full flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-purple-200 font-display font-bold text-sm">
                <ScanFace className="w-5 h-5 text-purple-400" />
                <span>ضبط وتسجيل بصمة الوجه بالكاميرا</span>
              </div>
              <button
                type="button"
                onClick={closeFaceCaptureModal}
                className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative w-56 h-56 rounded-3xl border-2 border-purple-400/80 bg-black overflow-hidden shadow-inner flex items-center justify-center">
              <video
                ref={faceVideoRef}
                playsInline
                muted
                autoPlay
                className="w-full h-full object-cover transform -scale-x-100"
              />

              {/* Target Guide Reticle */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-amber-300" />
                <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-amber-300" />
                <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-amber-300" />
                <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-amber-300" />
                <div className="absolute inset-6 rounded-full border border-dashed border-cyan-400/60 animate-pulse" />
              </div>
            </div>

            <p className="text-xs text-center text-slate-200">
              وجّه وجهك داخل الإطار الدائري مع إضاءة جيدة ثم انقر زر الالتقاط
            </p>

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={closeFaceCaptureModal}
                className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/20 text-slate-300 text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleCaptureAndSaveFace()}
                disabled={isFaceCapturing}
                className="flex-1 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white text-xs font-black hover:brightness-110 cursor-pointer shadow-md disabled:opacity-50"
              >
                {isFaceCapturing ? 'جاري التقاط 3 إطارات...' : 'التقاط وحفظ الوجه'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Smartphone Pattern Recorder Modal */}
      {patternModalOpen && (
        <div
          dir="rtl"
          onClick={() => setPatternModalOpen(false)}
          className="fixed inset-0 z-[270] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-slate-950 border-2 border-indigo-400 p-5 flex flex-col items-center gap-3.5 shadow-[0_0_40px_rgba(99,102,241,0.4)]"
          >
            <div className="w-full flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-indigo-200 font-display font-bold text-sm">
                <Grid3X3 className="w-5 h-5 text-indigo-300" />
                <span>
                  {patternStep === 'draw' ? 'رسم النمط الجديد' : 'تأكيد النمط الجديد'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPatternModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p
              className={`text-xs font-bold text-center ${
                recorderStatus === 'error'
                  ? 'text-rose-300'
                  : recorderStatus === 'success'
                  ? 'text-emerald-300'
                  : 'text-sky-200'
              }`}
            >
              {recorderHint}
            </p>

            <PatternLockPad
              size={252}
              status={recorderStatus}
              showArrows={settings.appLockPatternArrows !== false}
              controlledPattern={recorderPattern}
              onChange={(next) => {
                if (recorderStatus === 'idle') setRecorderPattern(next);
              }}
              onComplete={handleRecorderComplete}
            />

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => {
                  setPatternStep('draw');
                  setFirstDrawnPattern([]);
                  setRecorderPattern([]);
                  setRecorderStatus('idle');
                  setRecorderHint('ارسم النمط الجديد (اسحب إصبعك بين 3 نقاط على الأقل)');
                }}
                className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/20 text-slate-300 text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                إعادة البدء
              </button>
              <button
                type="button"
                onClick={() => setPatternModalOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline PIN Editor Modal (4 / 6 / 8 Digits — No window.prompt) */}
      {pinModalOpen && (
        <div
          dir="rtl"
          onClick={() => setPinModalOpen(false)}
          className="fixed inset-0 z-[270] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <form
            onSubmit={handlePinEditorSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-slate-950 border-2 border-cyan-400 p-5 flex flex-col gap-3.5 shadow-[0_0_40px_rgba(34,211,238,0.35)]"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-cyan-200 font-display font-bold text-sm">
                <KeyRound className="w-5 h-5 text-cyan-300" />
                <span>
                  {pinStep === 'enter' ? 'تعيين رمز مرور جديد' : 'تأكيد رمز المرور'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pinStep === 'enter' && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-300 block">طول الرمز:</span>
                <div className="grid grid-cols-3 gap-2">
                  {([4, 6, 8] as const).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => {
                        setPinLengthChoice(len);
                        setPinDraft((p) => p.slice(0, len));
                        setPinError('');
                      }}
                      className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        pinLengthChoice === len
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {len} أرقام
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="space-y-1.5 block">
              <span className="text-[11px] text-slate-300 block">
                {pinStep === 'enter'
                  ? `أدخل ${pinLengthChoice} أرقام للرمز الجديد:`
                  : `أعد إدخال الـ ${pinLengthChoice} أرقام للتأكيد:`}
              </span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={pinLengthChoice}
                autoFocus
                value={pinDraft}
                onChange={(e) => {
                  setPinDraft(e.target.value.replace(/\D/g, '').slice(0, pinLengthChoice));
                  setPinError('');
                }}
                placeholder={'•'.repeat(pinLengthChoice)}
                className="w-full text-center tracking-[0.45em] font-display font-black text-xl bg-slate-900 border border-white/20 focus:border-cyan-400 rounded-2xl px-4 py-3 text-white outline-none"
                dir="ltr"
              />
            </label>

            {pinError && <p className="text-xs font-bold text-rose-300 text-center">{pinError}</p>}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (pinStep === 'confirm') {
                    setPinStep('enter');
                    setPinDraft('');
                    setPinError('');
                  } else {
                    setPinModalOpen(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 border border-white/20 text-slate-300 text-xs font-bold cursor-pointer"
              >
                {pinStep === 'confirm' ? 'رجوع' : 'إلغاء'}
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 text-xs font-black hover:brightness-110 cursor-pointer"
              >
                {pinStep === 'enter' ? 'التالي' : 'حفظ الرمز'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
