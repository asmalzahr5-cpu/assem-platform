import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  User,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  Camera,
  KeyRound,
  Search,
  ChevronDown,
  Globe,
  WifiOff,
  Crown,
  Sparkles,
  X,
  Plus,
} from 'lucide-react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  updateProfile,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { AssemLogo3D, UserAvatar } from './Artwork';
import type { SavedAccountProfile } from '../types';
import { WORLD_COUNTRIES, type WorldCountry } from '../data/worldCountries';

export interface OnboardingResult {
  uid: string;
  contactType: 'email' | 'phone';
  contactValue: string;
  userName: string;
  bio: string;
  role: string;
  favoriteGenre: string;
  showCrown: boolean;
  photoUrl?: string;
}

interface LoginScreenProps {
  initialName?: string;
  savedAccounts?: SavedAccountProfile[];
  isAddingAccount?: boolean;
  onSwitchSavedAccount?: (slotId: string) => void;
  onCancelAddAccount?: () => void;
  onComplete: (result: OnboardingResult) => void;
}

type Step = 'auth' | 'phone-otp' | 'email-verify' | 'profile';

interface CachedGoogleAccount {
  uid?: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  slotId?: string;
  lastUsedAt: number;
}

const GOOGLE_ACCOUNTS_CACHE_KEY = 'assem_google_accounts_v1';

function loadCachedGoogleAccounts(): CachedGoogleAccount[] {
  try {
    const raw = localStorage.getItem(GOOGLE_ACCOUNTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CachedGoogleAccount =>
        Boolean(item) && typeof item.email === 'string' && item.email.includes('@')
    );
  } catch {
    return [];
  }
}

function saveCachedGoogleAccount(entry: CachedGoogleAccount): CachedGoogleAccount[] {
  const existing = loadCachedGoogleAccounts().filter(
    (a) => a.email.toLowerCase() !== entry.email.toLowerCase()
  );
  const next = [entry, ...existing].slice(0, 8);
  try {
    localStorage.setItem(GOOGLE_ACCOUNTS_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function mapFirebaseError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: string }).code)
      : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'هذه الطريقة غير مفعّلة بعد في لوحة Firebase (فعّل Phone أو Email/Password من Firebase Console أو ادخل بحساب Google مباشرة).';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد مسجل مسبقاً، اختر «تسجيل الدخول» وأدخل كلمة المرور.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة، يجب أن تتكون من 6 أحرف أو أرقام على الأقل.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/invalid-verification-code':
      return 'رمز التحقق المكون من 6 أرقام غير صحيح.';
    case 'auth/code-expired':
      return 'انتهت صلاحية الرمز، اطلب إرسال رمز جديد.';
    case 'auth/too-many-requests':
      return 'تم إرسال طلبات كثيرة، يُرجى الانتظار قليلاً والمحاولة مجدداً.';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    case 'auth/invalid-phone-number':
      return 'رقم الهاتف غير صالح، تأكد من رمز الدولة والرقم.';
    default:
      return err instanceof Error
        ? err.message
        : 'حدث خطأ أثناء التحقق، يُرجى المحاولة مجدداً.';
  }
}

async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas غير متاح'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialName = 'عاصم',
  savedAccounts = [],
  isAddingAccount = false,
  onSwitchSavedAccount,
  onCancelAddAccount,
  onComplete,
}) => {
  const [step, setStep] = useState<Step>('auth');
  const [contactType, setContactType] = useState<'email' | 'phone'>('email');
  const [emailMode, setEmailMode] = useState<'signup' | 'signin'>('signup');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [selectedCountry, setSelectedCountry] = useState<WorldCountry>(
    WORLD_COUNTRIES[0]
  );
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const countryDropdownRef = useRef<HTMLDivElement | null>(null);
  const [phone, setPhone] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Real Firebase Phone SMS Confirmation
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  // Authenticated Firebase User & In-App Google Account Chooser Popup
  const [authedUser, setAuthedUser] = useState<FirebaseUser | null>(null);
  const [googlePickerOpen, setGooglePickerOpen] = useState(false);
  const [cachedGoogleAccounts, setCachedGoogleAccounts] = useState<
    CachedGoogleAccount[]
  >(() => loadCachedGoogleAccounts());

  // Profile Setup State (Step 3)
  const [userName, setUserName] = useState(initialName || 'عاصم');
  const [bio, setBio] = useState('قارئ ومبدع في عالم السرد المستقبلي');
  const [role, setRole] = useState('قارئ وكاتب');
  const [favoriteGenre, setFavoriteGenre] = useState('الخيال والفانتازيا');
  const [showCrown, setShowCrown] = useState(true);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!countryPickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target as Node)
      ) {
        setCountryPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [countryPickerOpen]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  useEffect(() => {
    return () => {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const filteredCountries = React.useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return WORLD_COUNTRIES;
    return WORLD_COUNTRIES.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.dial.includes(q) ||
        c.iso.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const formattedPhone = `${selectedCountry.dial}${phone.trim().replace(/^0+/, '').replace(/\s+/g, '')}`;

  const hydrateExistingProfileOrProceed = async (
    fbUser: FirebaseUser,
    cType: 'email' | 'phone',
    cVal: string
  ) => {
    setAuthedUser(fbUser);
    try {
      const snap = await getDoc(doc(db, 'users', fbUser.uid));
      if (snap.exists()) {
        const data = snap.data();
        onComplete({
          uid: fbUser.uid,
          contactType: cType,
          contactValue: cVal,
          userName: String(data.displayName || fbUser.displayName || 'عاصم'),
          bio: String(data.bio || 'قارئ في منصة عاصم'),
          role: String(data.role || 'قارئ وكاتب'),
          favoriteGenre: String(data.favoriteGenre || 'الخيال والفانتازيا'),
          showCrown: data.showCrown !== false,
          photoUrl:
            typeof data.photoDataUrl === 'string' && data.photoDataUrl
              ? data.photoDataUrl
              : fbUser.photoURL ?? undefined,
        });
        return;
      }
    } catch {
      // Proceed to profile setup if profile doc doesn't exist yet
    }
    if (fbUser.displayName) setUserName(fbUser.displayName);
    if (fbUser.photoURL) setPhotoUrl(fbUser.photoURL);
    setStep('profile');
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isOnline) {
      setErrorMsg('أنت غير متصل بالإنترنت حالياً. أدخل عبر حسابك المحفوظ بالأسفل أو اتصل بالشبكة لإتمام الدخول.');
      return;
    }

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('يُرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل.');
      return;
    }

    setLoading(true);
    try {
      if (emailMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        await sendEmailVerification(cred.user);
        setAuthedUser(cred.user);
        setResendTimer(45);
        setStep('email-verify');
      } else {
        const cred = await signInWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setAuthedUser(cred.user);
          setResendTimer(45);
          setStep('email-verify');
        } else {
          await hydrateExistingProfileOrProceed(cred.user, 'email', cleanEmail);
        }
      }
    } catch (err) {
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('اكتب بريدك الإلكتروني أولاً لإرسال رابط استعادة كلمة المرور.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfoMsg('تم إرسال رابط تغيير كلمة المرور إلى بريدك الإلكتروني الحقيقي.');
    } catch (err) {
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!authedUser) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await authedUser.reload();
      const refreshed = auth.currentUser;
      if (refreshed?.emailVerified) {
        await hydrateExistingProfileOrProceed(
          refreshed,
          'email',
          refreshed.email ?? email.trim()
        );
      } else {
        setErrorMsg(
          'لم يتم النقر على رابط التفعيل في بريدك الإلكتروني بعد. افتح بريدك ثم أعد المحاولة.'
        );
      }
    } catch (err) {
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneSms = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isOnline) {
      setErrorMsg('أنت غير متصل بالإنترنت حالياً. أدخل عبر حسابك المحفوظ بالأسفل أو اتصل بالشبكة لإرسال رمز SMS.');
      return;
    }

    if (phone.replace(/\D/g, '').length < 7) {
      setErrorMsg('يُرجى إدخال رقم هاتف صحيح.');
      return;
    }

    setLoading(true);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(
          auth,
          'firebase-recaptcha-container',
          { size: 'invisible' }
        );
      }
      const result = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        recaptchaRef.current
      );
      setConfirmationResult(result);
      setOtpDigits(['', '', '', '', '', '']);
      setResendTimer(45);
      setStep('phone-otp');
      setTimeout(() => otpRefs.current[0]?.focus(), 300);
    } catch (err) {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (idx: number, rawVal: string) => {
    const digits = rawVal.replace(/\D/g, '');
    if (!digits) {
      const next = [...otpDigits];
      next[idx] = '';
      setOtpDigits(next);
      return;
    }
    if (digits.length > 1) {
      const pasted = digits.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setOtpDigits(next);
      otpRefs.current[Math.min(5, pasted.length - 1)]?.focus();
      setErrorMsg(null);
      return;
    }
    const next = [...otpDigits];
    next[idx] = digits;
    setOtpDigits(next);
    setErrorMsg(null);
    if (idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (
    idx: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 6 || !confirmationResult) {
      setErrorMsg('أدخل الرمز المكون من 6 أرقام الذي وصلك عبر الرسائل النصية.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const cred = await confirmationResult.confirm(code);
      await hydrateExistingProfileOrProceed(
        cred.user,
        'phone',
        cred.user.phoneNumber ?? formattedPhone
      );
    } catch (err) {
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const availableGoogleAccounts = React.useMemo(() => {
    const map = new Map<string, CachedGoogleAccount>();
    const addOrMerge = (item: CachedGoogleAccount) => {
      const key = item.email.trim().toLowerCase();
      if (!key || !key.includes('@')) return;
      const prev = map.get(key);
      map.set(key, {
        ...prev,
        ...item,
        slotId: item.slotId || prev?.slotId,
        photoUrl: item.photoUrl || prev?.photoUrl,
        lastUsedAt: Math.max(item.lastUsedAt, prev?.lastUsedAt ?? 0),
      });
    };

    cachedGoogleAccounts.forEach(addOrMerge);

    savedAccounts.forEach((acc) => {
      if (acc.contactType === 'email' && acc.contactValue.includes('@')) {
        addOrMerge({
          uid: acc.uid,
          email: acc.contactValue,
          displayName: acc.displayName,
          photoUrl: acc.photoUrl,
          slotId: acc.slotId,
          lastUsedAt: acc.lastUsedAt || Date.now(),
        });
      }
    });

    const cur = auth.currentUser;
    if (cur?.email) {
      addOrMerge({
        uid: cur.uid,
        email: cur.email,
        displayName: cur.displayName || cur.email.split('@')[0],
        photoUrl: cur.photoURL ?? undefined,
        lastUsedAt: Date.now(),
      });
    }

    return Array.from(map.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  }, [cachedGoogleAccounts, savedAccounts]);

  const handleGoogleLogin = async (loginHintEmail?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      googleProvider.setCustomParameters(
        loginHintEmail
          ? { login_hint: loginHintEmail, prompt: 'select_account' }
          : { prompt: 'select_account' }
      );
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email) {
        const updated = saveCachedGoogleAccount({
          uid: cred.user.uid,
          email: cred.user.email,
          displayName:
            cred.user.displayName || cred.user.email.split('@')[0] || 'مستخدم Google',
          photoUrl: cred.user.photoURL ?? undefined,
          lastUsedAt: Date.now(),
        });
        setCachedGoogleAccounts(updated);
      }
      setGooglePickerOpen(false);
      await hydrateExistingProfileOrProceed(
        cred.user,
        'email',
        cred.user.email ?? 'Google Account'
      );
    } catch (err) {
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoUrl(compressed);
    } catch {
      setErrorMsg('تعذر تحميل الصورة الشخصية المختارة.');
    }
    e.target.value = '';
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = userName.trim();
    if (!cleanName) {
      setErrorMsg('يُرجى كتابة اسمك المعروض.');
      return;
    }
    const user = authedUser ?? auth.currentUser;
    if (!user) {
      setErrorMsg('انتهت جلسة الدخول، يُرجى إعادة تسجيل الدخول.');
      setStep('auth');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      await updateProfile(user, { displayName: cleanName });

      const userPath = `users/${user.uid}`;
      try {
        await setDoc(
          doc(db, 'users', user.uid),
          {
            uid: user.uid,
            displayName: cleanName,
            bio: bio.trim() || 'قارئ في منصة عاصم',
            role,
            favoriteGenre,
            photoDataUrl: photoUrl ?? '',
            showCrown,
            onlineStatus: 'متصل الآن',
            isOnline: true,
            discoverable: true,
            allowIncomingCalls: 'all',
            readReceiptsEnabled: true,
            lastSeenAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      const privatePath = `users/${user.uid}/private/contact`;
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'private', 'contact'),
          {
            uid: user.uid,
            email: user.email ?? '',
            phone: user.phoneNumber ?? (contactType === 'phone' ? formattedPhone : ''),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, privatePath);
      }

      onComplete({
        uid: user.uid,
        contactType: user.phoneNumber ? 'phone' : contactType,
        contactValue:
          user.email ?? user.phoneNumber ?? (contactType === 'phone' ? formattedPhone : email),
        userName: cleanName,
        bio: bio.trim() || 'قارئ في منصة عاصم',
        role,
        favoriteGenre,
        showCrown,
        photoUrl,
      });
    } catch (err) {
      setErrorMsg(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="relative z-20 min-h-[100lvh] w-full flex flex-col items-center justify-center px-3 sm:px-6 py-4 overflow-y-auto cosmic-scroll"
      style={{ perspective: '1300px' }}
    >
      <div id="firebase-recaptcha-container" />

      {/* Center 3D Logo */}
      <motion.div
        initial={{ opacity: 0, y: -18, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="mb-3 scale-90 sm:scale-100"
      >
        <AssemLogo3D />
      </motion.div>

      {/* Main 3D Fantasy-Neon Portal Card */}
      <motion.div
        initial={{ opacity: 0, rotateX: 14, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformStyle: 'preserve-3d' }}
        className="w-full max-w-[470px] cosmic-panel cosmic-panel-cyan rounded-3xl p-5 sm:p-6 relative"
      >
        {isAddingAccount && onCancelAddAccount && (
          <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-cyan-400/20">
            <span className="text-xs font-bold text-amber-200">
              إضافة حساب جديد للمنصة
            </span>
            <button
              type="button"
              onClick={onCancelAddAccount}
              className="flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/45 text-xs font-bold text-cyan-100 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>الرجوع للحساب السابق</span>
            </button>
          </div>
        )}

        {!isOnline && (
          <div className="mb-3 rounded-2xl bg-amber-500/15 border border-amber-400/55 px-3.5 py-2.5 flex items-start gap-2.5 text-right">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-display font-bold text-xs text-amber-100">
                أنت غير متصل بالإنترنت حالياً
              </p>
              <p className="text-[11px] text-amber-200/85 leading-relaxed">
                {savedAccounts.length > 0
                  ? 'يمكنك الدخول مباشرة بحسابك المحفوظ بالأسفل لتصفح رواياتك المحفوظة وملفاتك دون إنترنت.'
                  : 'يتطلب إنشاء حساب جديد أو تلقي رمز التحقق اتصالاً بالإنترنت.'}
              </p>
            </div>
          </div>
        )}

        {/* Step Progress Indicator */}
        <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-cyan-400/25">
          {[
            { id: 'auth', label: '1. الحساب وكلمة السر' },
            { id: 'verify', label: '2. التحقق الحقيقي' },
            { id: 'profile', label: '3. الاسم والصورة' },
          ].map((item, idx) => {
            const currentIdx =
              step === 'auth'
                ? 0
                : step === 'phone-otp' || step === 'email-verify'
                ? 1
                : 2;
            const isDone = idx < currentIdx;
            const isActive = idx === currentIdx;
            return (
              <div
                key={item.id}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-display font-bold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/35 to-purple-500/35 border border-cyan-300/75 text-white shadow-[0_0_16px_rgba(34,211,238,0.3)]'
                    : isDone
                    ? 'bg-emerald-500/20 border border-emerald-400/55 text-emerald-200'
                    : 'bg-slate-900/65 border border-white/10 text-slate-400'
                }`}
              >
                {isDone && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </div>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {step === 'auth' && (
            <motion.div
              key="step-auth"
              initial={{ opacity: 0, x: 24, rotateY: 8 }}
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={{ opacity: 0, x: -24, rotateY: -8 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3.5"
            >
              <div className="text-center space-y-1">
                <h1 className="font-display font-black text-xl sm:text-2xl text-white drop-shadow-[0_0_14px_rgba(56,189,248,0.5)]">
                  بوابة الدخول الحقيقية
                </h1>
                <p className="text-xs text-sky-200/85">
                  سجّل بالبريد الإلكتروني وكلمة السر أو برقم الهاتف برسالة SMS حقيقية
                </p>
              </div>

              {/* Email / Phone Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-950/85 border border-purple-400/45">
                <button
                  type="button"
                  onClick={() => {
                    setContactType('email');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl font-display font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    contactType === 'email'
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_18px_rgba(34,211,238,0.45)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Mail className="w-4 h-4" />
                  <span>البريد وكلمة السر</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContactType('phone');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl font-display font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    contactType === 'phone'
                      ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-[0_0_18px_rgba(168,85,247,0.5)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  <span>رقم الهاتف (SMS)</span>
                </button>
              </div>

              {contactType === 'email' ? (
                <form onSubmit={handleEmailAuth} className="space-y-3">
                  {/* Sign Up vs Sign In */}
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setEmailMode('signup')}
                      className={`flex-1 py-1.5 rounded-xl border font-bold cursor-pointer ${
                        emailMode === 'signup'
                          ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                          : 'bg-slate-900/50 border-white/10 text-slate-400'
                      }`}
                    >
                      إنشاء حساب جديد
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailMode('signin')}
                      className={`flex-1 py-1.5 rounded-xl border font-bold cursor-pointer ${
                        emailMode === 'signin'
                          ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                          : 'bg-slate-900/50 border-white/10 text-slate-400'
                      }`}
                    >
                      تسجيل الدخول
                    </button>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-cyan-200">
                      البريد الإلكتروني
                    </span>
                    <div className="flex items-center gap-2 rounded-2xl bg-slate-950/90 border-2 border-cyan-400/50 focus-within:border-amber-300 px-3.5 py-2.5">
                      <Mail className="w-4 h-4 text-cyan-300 shrink-0" />
                      <input
                        type="email"
                        dir="ltr"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 outline-none text-left"
                      />
                    </div>
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-cyan-200">
                        كلمة المرور
                      </span>
                      {emailMode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                        >
                          نسيت كلمة السر؟
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl bg-slate-950/90 border-2 border-cyan-400/50 focus-within:border-amber-300 px-3.5 py-2.5">
                      <Lock className="w-4 h-4 text-purple-300 shrink-0" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 outline-none text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label="إظهار أو إخفاء كلمة المرور"
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  {errorMsg && (
                    <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-400/50 rounded-xl px-3 py-2 leading-relaxed">
                      {errorMsg}
                    </p>
                  )}
                  {infoMsg && (
                    <p className="text-xs text-emerald-200 bg-emerald-950/75 border border-emerald-400/50 rounded-xl px-3 py-2 leading-relaxed">
                      {infoMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="shimmer-sweep w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-display font-black text-sm shadow-[0_5px_0_rgba(146,64,14,0.95),0_0_24px_rgba(251,191,36,0.5)] active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'جاري المعالجة...'
                        : emailMode === 'signup'
                        ? 'إنشاء الحساب وإرسال تحقق حقيقي للبريد'
                        : 'تسجيل الدخول'}
                    </span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSendPhoneSms} className="space-y-3">
                  <div className="block space-y-1">
                    <span className="text-xs font-semibold text-purple-200 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-300" />
                      <span>رقم الهاتف ورمز الدولة العالمي (يصلك رمز SMS حقيقي)</span>
                    </span>
                    <div
                      dir="ltr"
                      ref={countryDropdownRef}
                      className="relative flex items-center gap-2 rounded-2xl bg-slate-950/90 border-2 border-purple-400/55 focus-within:border-amber-300 px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => setCountryPickerOpen((v) => !v)}
                        aria-label="اختيار رمز الدولة"
                        className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-bold text-amber-200 shrink-0 cursor-pointer"
                      >
                        <span className="text-sm">{selectedCountry.flag}</span>
                        <span>{selectedCountry.dial}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-cyan-300" />
                      </button>

                      {countryPickerOpen && (
                        <div
                          dir="rtl"
                          className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl bg-slate-950/95 border-2 border-cyan-400/65 shadow-[0_20px_50px_rgba(0,0,0,0.9)] backdrop-blur-xl overflow-hidden"
                        >
                          {/* Top Sticky Search Inside World Country Picker */}
                          <div className="sticky top-0 z-10 p-2.5 bg-slate-900/95 border-b border-cyan-400/30">
                            <div className="flex items-center gap-2 rounded-xl bg-slate-950 border border-cyan-400/45 focus-within:border-amber-300 px-3 py-1.5">
                              <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                              <input
                                type="text"
                                autoFocus
                                value={countrySearch}
                                onChange={(e) => setCountrySearch(e.target.value)}
                                placeholder="ابحث باسم الدولة أو الرمز (+966, مصر, USA)..."
                                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
                              />
                            </div>
                          </div>

                          <div className="max-h-60 overflow-y-auto cosmic-scroll p-1.5 space-y-1">
                            {filteredCountries.length === 0 ? (
                              <p className="text-xs text-slate-400 text-center py-4">
                                لم يتم العثور على دولة مطابقة.
                              </p>
                            ) : (
                              filteredCountries.map((country) => {
                                const isSel =
                                  country.iso === selectedCountry.iso &&
                                  country.dial === selectedCountry.dial;
                                return (
                                  <button
                                    key={`${country.iso}-${country.dial}`}
                                    type="button"
                                    onClick={() => {
                                      setSelectedCountry(country);
                                      setCountryPickerOpen(false);
                                      setCountrySearch('');
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                                      isSel
                                        ? 'bg-cyan-500/25 border border-amber-300/60 text-white'
                                        : 'hover:bg-white/10 text-slate-200'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-base shrink-0">
                                        {country.flag}
                                      </span>
                                      <span className="font-bold truncate">
                                        {country.nameAr}
                                      </span>
                                      <span className="text-[10px] text-slate-400 truncate hidden sm:inline">
                                        ({country.nameEn})
                                      </span>
                                    </div>
                                    <span
                                      dir="ltr"
                                      className="font-bold text-amber-300 shrink-0 tabular-nums"
                                    >
                                      {country.dial}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}

                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="55 123 4567"
                        className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 outline-none min-w-0"
                      />
                      <Phone className="w-4 h-4 text-purple-300 shrink-0" />
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-400/50 rounded-xl px-3 py-2 leading-relaxed">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="shimmer-sweep w-full py-2.5 rounded-2xl bg-gradient-to-r from-purple-500 via-fuchsia-500 to-cyan-500 hover:brightness-110 text-white font-display font-black text-sm shadow-[0_5px_0_rgba(88,28,135,0.95),0_0_24px_rgba(168,85,247,0.5)] active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {loading ? 'جاري إرسال SMS...' : 'إرسال رمز التحقق الحقيقي (6 أرقام)'}
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* Divider + Instant Real Google Sign-In */}
              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-white/15" />
                <span className="px-3 text-[11px] text-slate-400">أو</span>
                <div className="flex-1 border-t border-white/15" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setErrorMsg(null);
                  setGooglePickerOpen(true);
                }}
                className="w-full py-2.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border-2 border-cyan-400/50 hover:border-amber-300/75 text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 cursor-pointer transition-all disabled:opacity-50"
              >
                <span className="w-5 h-5 rounded-full bg-white text-slate-950 font-black text-xs flex items-center justify-center">
                  G
                </span>
                <span>الدخول المباشر بحساب Google</span>
                {availableGoogleAccounts.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/45 text-[10px] text-cyan-200 tabular-nums">
                    {availableGoogleAccounts.length}
                  </span>
                )}
              </button>

              {savedAccounts.length > 0 && onSwitchSavedAccount && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <p className="text-[11px] font-bold text-cyan-200">
                    {isOnline
                      ? 'أو التبديل السريع لحساب مسجل مسبقاً:'
                      : 'الدخول دون إنترنت بالحسابات المحفوظة:'}
                  </p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto cosmic-scroll">
                    {savedAccounts.map((acc) => (
                      <button
                        key={acc.slotId}
                        type="button"
                        onClick={() => onSwitchSavedAccount(acc.slotId)}
                        className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-slate-950/80 hover:bg-cyan-500/20 border border-cyan-400/45 text-right cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <UserAvatar
                            size="sm"
                            withCrown={acc.showCrown !== false}
                            photoUrl={acc.photoUrl}
                          />
                          <div className="min-w-0">
                            <p className="font-display font-bold text-xs text-white truncate">
                              {acc.displayName}
                            </p>
                            <p
                              dir="ltr"
                              className="text-[10px] text-sky-300/80 truncate"
                            >
                              {acc.contactValue}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-amber-300 shrink-0">
                          {isOnline ? 'دخول فوري' : 'دخول دون نت'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {step === 'phone-otp' && (
            <motion.form
              key="step-phone-otp"
              initial={{ opacity: 0, x: 24, rotateY: 8 }}
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={{ opacity: 0, x: -24, rotateY: -8 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleVerifyPhoneOtp}
              className="space-y-4"
            >
              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-cyan-500/30 to-purple-500/30 border-2 border-cyan-300/60 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-cyan-200" />
                </div>
                <h2 className="font-display font-black text-xl text-white">
                  أدخل رمز SMS الحقيقي
                </h2>
                <p className="text-xs text-sky-200/85">
                  أرسلنا رسالة نصية من 6 أرقام إلى{' '}
                  <span dir="ltr" className="font-bold text-amber-200">
                    {formattedPhone}
                  </span>
                </p>
              </div>

              <div dir="ltr" className="grid grid-cols-6 gap-2 pt-1">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    aria-label={`الرقم ${idx + 1}`}
                    className="h-12 sm:h-14 rounded-2xl bg-slate-950/90 border-2 border-cyan-400/60 focus:border-amber-300 text-center font-display font-black text-xl text-white shadow-[0_4px_0_rgba(12,74,110,0.9)] outline-none"
                  />
                ))}
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-400/50 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="shimmer-sweep w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 font-display font-black text-sm shadow-[0_5px_0_rgba(12,74,110,0.95)] flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{loading ? 'جاري التحقق...' : 'تأكيد الرمز ومتابعة'}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('auth');
                    setErrorMsg(null);
                  }}
                  className="flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>تغيير الرقم</span>
                </button>
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={() => handleSendPhoneSms()}
                  className="flex items-center gap-1 text-amber-300 disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {resendTimer > 0
                      ? `إعادة الإرسال (${resendTimer})`
                      : 'إعادة إرسال الرمز'}
                  </span>
                </button>
              </div>
            </motion.form>
          )}

          {step === 'email-verify' && (
            <motion.div
              key="step-email-verify"
              initial={{ opacity: 0, x: 24, rotateY: 8 }}
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={{ opacity: 0, x: -24, rotateY: -8 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4 text-center"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-400/30 to-cyan-500/30 border-2 border-amber-300/70 flex items-center justify-center">
                <Mail className="w-7 h-7 text-amber-200" />
              </div>
              <h2 className="font-display font-black text-xl text-white">
                تحقق من بريدك الإلكتروني الحقيقي
              </h2>
              <p className="text-xs sm:text-sm text-sky-200/90 leading-relaxed">
                أرسلنا رسالة تفعيل حقيقية إلى{' '}
                <span dir="ltr" className="font-bold text-amber-200">
                  {authedUser?.email ?? email}
                </span>
                . افتح صندوق الوارد (أو الرسائل غير المرغوب فيها) واضغط على رابط التفعيل، ثم اضغط الزر بالأسفل:
              </p>

              {errorMsg && (
                <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-400/50 rounded-xl px-3 py-2 text-right">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleCheckEmailVerified}
                className="shimmer-sweep w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-black text-sm shadow-[0_5px_0_rgba(6,95,70,0.95)] cursor-pointer"
              >
                {loading ? 'جاري الفحص...' : 'تم التفعيل — الانتقال لإعداد الملف الشخصي'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('auth');
                    setErrorMsg(null);
                  }}
                  className="flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>رجوع</span>
                </button>
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={async () => {
                    if (!authedUser) return;
                    await sendEmailVerification(authedUser);
                    setResendTimer(45);
                  }}
                  className="flex items-center gap-1 text-amber-300 disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {resendTimer > 0
                      ? `إعادة الإرسال (${resendTimer})`
                      : 'إعادة إرسال رابط التفعيل'}
                  </span>
                </button>
              </div>
            </motion.div>
          )}

          {step === 'profile' && (
            <motion.form
              key="step-profile"
              initial={{ opacity: 0, x: 24, rotateY: 8 }}
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={{ opacity: 0, x: -24, rotateY: -8 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleCompleteProfile}
              className="space-y-3.5"
            >
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />

              {/* Profile Photo Upload + Name Header */}
              <div className="flex items-center gap-3.5 pb-2 border-b border-white/10">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="relative group cursor-pointer shrink-0"
                  title="إضافة أو تغيير الصورة الشخصية"
                >
                  <UserAvatar
                    size="lg"
                    withCrown={showCrown}
                    photoUrl={photoUrl}
                  />
                  <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-cyan-400 text-slate-950 border-2 border-slate-950 flex items-center justify-center shadow">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </button>
                <div className="min-w-0">
                  <h2 className="font-display font-black text-lg text-white">
                    إعدادات الاسم والصورة الشخصية
                  </h2>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="text-xs text-cyan-300 hover:text-amber-300 underline cursor-pointer mt-0.5"
                  >
                    {photoUrl ? 'تغيير الصورة الشخصية' : '+ إضافة صورة شخصية من جهازك'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-cyan-200 flex items-center gap-1">
                    <User className="w-3.5 h-3.5" /> الاسم في المنصة
                  </span>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="أدخل اسمك..."
                    className="w-full rounded-xl bg-slate-950/85 border-2 border-cyan-400/45 focus:border-amber-300 px-3 py-2 text-sm text-white outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-purple-200 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" /> الاهتمام المفضل
                  </span>
                  <select
                    value={favoriteGenre}
                    onChange={(e) => setFavoriteGenre(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/85 border-2 border-purple-400/45 focus:border-amber-300 px-3 py-2 text-sm text-white outline-none"
                  >
                    <option value="الخيال والفانتازيا">الخيال والفانتازيا</option>
                    <option value="الأدب المتسلسل">الأدب المتسلسل</option>
                    <option value="الخيال العلمي">الخيال العلمي</option>
                    <option value="السرد الإنساني">السرد الإنساني</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-sky-200">الصفة في المجتمع</span>
                <div className="grid grid-cols-3 gap-2">
                  {['قارئ', 'قارئ وكاتب', 'مؤلف وناقد'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                        role === r
                          ? 'bg-purple-500/35 border-amber-300 text-white shadow-[0_0_12px_rgba(168,85,247,0.4)]'
                          : 'bg-slate-900/70 border-white/15 text-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-sky-200">نبذة تعريفية</span>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl bg-slate-950/85 border border-white/20 focus:border-cyan-400 px-3 py-2 text-xs sm:text-sm text-white outline-none"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/75 border border-amber-400/35 cursor-pointer">
                <span className="text-xs font-semibold text-amber-100 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>إظهار التاج الذهبي بجانب صورتك</span>
                </span>
                <input
                  type="checkbox"
                  checked={showCrown}
                  onChange={(e) => setShowCrown(e.target.checked)}
                  className="w-4 h-4 accent-amber-400"
                />
              </label>

              {errorMsg && (
                <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-400/50 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="shimmer-sweep w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-purple-500 to-cyan-400 hover:brightness-110 text-slate-950 font-display font-black text-sm sm:text-base shadow-[0_6px_0_rgba(88,28,135,0.95),0_0_32px_rgba(168,85,247,0.55)] active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{loading ? 'جاري حفظ البيانات...' : 'إكمال التسجيل ودخول المنصة'}</span>
                <Sparkles className="w-4 h-4" />
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>

      {/* In-App Google Accounts Picker Popup Modal */}
      <AnimatePresence>
        {googlePickerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => !loading && setGooglePickerOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="اختيار حساب Google"
              className="w-full max-w-md cosmic-panel cosmic-panel-cyan rounded-3xl p-5 space-y-4 shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-cyan-400/25">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-white text-slate-950 font-black text-lg flex items-center justify-center shadow shrink-0">
                    G
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-black text-base text-white truncate">
                      اختر حساب Google للدخول
                    </h3>
                    <p className="text-[11px] text-sky-200/80 truncate">
                      اختر من حساباتك المتاحة داخل التطبيق مباشرة
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setGooglePickerOpen(false)}
                  aria-label="إغلاق نافذة حسابات قوقل"
                  className="w-9 h-9 rounded-xl bg-slate-900/90 hover:bg-rose-500/25 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-200 bg-rose-950/75 border border-rose-400/50 rounded-xl px-3 py-2 leading-relaxed">
                  {errorMsg}
                </p>
              )}

              <div className="space-y-2 max-h-64 overflow-y-auto cosmic-scroll">
                {availableGoogleAccounts.length === 0 ? (
                  <div className="rounded-2xl bg-slate-950/75 border border-dashed border-cyan-400/35 p-5 text-center space-y-1.5">
                    <p className="font-display font-bold text-xs text-cyan-100">
                      لا توجد حسابات Google محفوظة على هذا الجهاز بعد
                    </p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      اضغط على «اختيار أو إضافة حساب Google» أدناه لتظهر جميع حساباتك المسجلة هنا مستقبلاً بنقرة واحدة.
                    </p>
                  </div>
                ) : (
                  availableGoogleAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading || (!isOnline && !acc.slotId)}
                      onClick={() => {
                        if (acc.slotId && onSwitchSavedAccount) {
                          setGooglePickerOpen(false);
                          onSwitchSavedAccount(acc.slotId);
                          return;
                        }
                        void handleGoogleLogin(acc.email);
                      }}
                      className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-950/85 hover:bg-cyan-500/20 border-2 border-cyan-400/35 hover:border-amber-300/80 text-right transition-all cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          size="sm"
                          withCrown
                          photoUrl={acc.photoUrl}
                        />
                        <div className="min-w-0">
                          <p className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
                            {acc.displayName}
                          </p>
                          <p
                            dir="ltr"
                            className="text-[11px] text-sky-300/90 truncate"
                          >
                            {acc.email}
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/45 text-[11px] font-bold text-cyan-100 shrink-0">
                        {loading
                          ? 'جاري...'
                          : acc.slotId
                          ? 'دخول فوري'
                          : 'اختيار'}
                      </span>
                    </button>
                  ))
                )}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <button
                  type="button"
                  disabled={loading || !isOnline}
                  onClick={() => void handleGoogleLogin()}
                  className="shimmer-sweep w-full py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_4px_0_rgba(12,74,110,0.95)] cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {loading
                      ? 'جاري فتح قائمة حسابات Google...'
                      : 'اختيار أو إضافة حساب Google آخر'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setGooglePickerOpen(false)}
                  className="w-full py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
