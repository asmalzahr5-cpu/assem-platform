import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  BellOff,
  Camera,
  Check,
  Delete,
  Fingerprint,
  FlipHorizontal2,
  Grid3X3,
  HelpCircle,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  ScanFace,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  Timer,
  UserRound,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { AssemEmblemA3D } from './Artwork';
import { PatternLockPad } from './PatternLockPad';
import {
  appendAppLockAuditLog,
  averageFaceDescriptors,
  captureIntruderSnapshot,
  classifyBiometricError,
  compareFaceDescriptors,
  extractFaceDescriptorFromMedia,
  isPlatformAuthenticatorAvailable,
  loadAppLockWallpaper,
  loadStoredBiometricCredentials,
  loadStoredFaceEnrollment,
  registerBiometricCredential,
  saveStoredBiometricCredentials,
  saveStoredFaceEnrollment,
  verifyBiometricCredential,
} from '../utils/biometrics';

interface AppLockScreenProps {
  settings: AppSettings;
  onUnlock: () => void;
  onToast?: (msg: string) => void;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
}

type LockTab = 'pin' | 'pattern' | 'biometric' | 'face';

interface BatteryInfo {
  level: number;
  charging: boolean;
}

const KEYPAD_LETTERS: Record<string, string> = {
  '1': '',
  '2': 'ABC',
  '3': 'DEF',
  '4': 'GHI',
  '5': 'JKL',
  '6': 'MNO',
  '7': 'PQRS',
  '8': 'TUV',
  '9': 'WXYZ',
  '0': '+',
};

const THEME_CONFIG: Record<
  NonNullable<AppSettings['appLockTheme']>,
  {
    bg: string;
    cardBorder: string;
    accentText: string;
    accentHex: string;
    glow: string;
    badgeBg: string;
  }
> = {
  aurora: {
    bg: 'radial-gradient(circle at 50% 15%, rgba(34,211,238,0.24) 0%, rgba(147,51,234,0.18) 45%, rgba(2,6,23,0.99) 100%)',
    cardBorder: 'border-cyan-400/60',
    accentText: 'text-cyan-300',
    accentHex: '#22d3ee',
    glow: 'shadow-[0_0_46px_rgba(34,211,238,0.24)]',
    badgeBg: 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100',
  },
  obsidian: {
    bg: 'radial-gradient(circle at 50% 12%, rgba(148,163,184,0.18) 0%, rgba(15,23,42,0.95) 55%, rgba(2,6,23,1) 100%)',
    cardBorder: 'border-slate-500/60',
    accentText: 'text-slate-200',
    accentHex: '#cbd5e1',
    glow: 'shadow-[0_0_38px_rgba(148,163,184,0.18)]',
    badgeBg: 'bg-slate-800/90 border-slate-400/50 text-slate-100',
  },
  'royal-gold': {
    bg: 'radial-gradient(circle at 50% 14%, rgba(251,191,36,0.24) 0%, rgba(120,53,15,0.22) 48%, rgba(8,6,4,0.99) 100%)',
    cardBorder: 'border-amber-400/65',
    accentText: 'text-amber-300',
    accentHex: '#fbbf24',
    glow: 'shadow-[0_0_44px_rgba(251,191,36,0.24)]',
    badgeBg: 'bg-amber-500/20 border-amber-400/60 text-amber-100',
  },
  emerald: {
    bg: 'radial-gradient(circle at 50% 15%, rgba(16,185,129,0.24) 0%, rgba(6,78,59,0.22) 48%, rgba(2,12,10,0.99) 100%)',
    cardBorder: 'border-emerald-400/60',
    accentText: 'text-emerald-300',
    accentHex: '#34d399',
    glow: 'shadow-[0_0_44px_rgba(16,185,129,0.24)]',
    badgeBg: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100',
  },
  crimson: {
    bg: 'radial-gradient(circle at 50% 15%, rgba(244,63,94,0.24) 0%, rgba(136,19,55,0.22) 48%, rgba(10,3,8,0.99) 100%)',
    cardBorder: 'border-rose-400/60',
    accentText: 'text-rose-300',
    accentHex: '#fb7185',
    glow: 'shadow-[0_0_44px_rgba(244,63,94,0.24)]',
    badgeBg: 'bg-rose-500/20 border-rose-400/60 text-rose-100',
  },
  'midnight-glass': {
    bg: 'radial-gradient(circle at 20% 20%, rgba(56,189,248,0.22) 0%, rgba(59,130,246,0.16) 35%, rgba(15,23,42,0.98) 80%)',
    cardBorder: 'border-sky-300/45',
    accentText: 'text-sky-200',
    accentHex: '#7dd3fc',
    glow: 'shadow-[0_0_50px_rgba(56,189,248,0.2)]',
    badgeBg: 'bg-sky-500/20 border-sky-300/55 text-sky-100',
  },
  'cyber-2050': {
    bg: 'radial-gradient(circle at 80% 10%, rgba(232,121,249,0.26) 0%, rgba(34,211,238,0.2) 40%, rgba(3,7,18,0.99) 92%)',
    cardBorder: 'border-fuchsia-400/65',
    accentText: 'text-fuchsia-300',
    accentHex: '#e879f9',
    glow: 'shadow-[0_0_52px_rgba(232,121,249,0.28)]',
    badgeBg: 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-100',
  },
};

function shuffleDigits(): string[] {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  return digits;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  settings,
  onUnlock,
  onToast,
  onUpdateSettings,
}) => {
  const storedCreds = useMemo(() => loadStoredBiometricCredentials(), []);
  const storedFace = useMemo(() => loadStoredFaceEnrollment(), []);
  const customWallpaper = useMemo(() => loadAppLockWallpaper(), []);

  const effectiveBiometricCreds = useMemo(() => {
    const fromSettings = settings.appLockBiometricCredentials || [];
    if (fromSettings.length > 0) return fromSettings;
    if (settings.appLockBiometricCredId) {
      return [
        {
          id: settings.appLockBiometricCredId,
          rawId: settings.appLockBiometricCredId,
          label: 'البصمة الرئيسية',
          createdAt: Date.now(),
        },
      ];
    }
    return storedCreds;
  }, [
    settings.appLockBiometricCredentials,
    settings.appLockBiometricCredId,
    storedCreds,
  ]);

  const isBiometricEnrolled =
    Boolean(settings.appLockBiometricEnrolled) || effectiveBiometricCreds.length > 0;
  const effectiveFaceDescriptor =
    settings.appLockFaceDescriptor && settings.appLockFaceDescriptor.length > 0
      ? settings.appLockFaceDescriptor
      : storedFace.descriptor;
  const isFaceEnrolled =
    Boolean(settings.appLockFaceEnrolled && effectiveFaceDescriptor?.length) ||
    Boolean(storedFace.enrolled && effectiveFaceDescriptor?.length);

  const biometricsAllowed = settings.appLockBiometricsAllowed !== false;
  const resolveInitialTab = (): LockTab => {
    const preferred = settings.appLockMethod;
    if (preferred === 'pattern') return 'pattern';
    if (preferred === 'pin') return 'pin';
    if (preferred === 'face') return biometricsAllowed ? 'face' : 'pin';
    if (preferred === 'biometric') return biometricsAllowed ? 'biometric' : 'pin';
    return biometricsAllowed && isBiometricEnrolled ? 'biometric' : 'pin';
  };

  const [activeTab, setActiveTab] = useState<LockTab>(resolveInitialTab);
  const [enteredPin, setEnteredPin] = useState('');
  const [peekIndex, setPeekIndex] = useState<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Battery status (real Battery API when supported)
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  useEffect(() => {
    if (settings.appLockShowBattery === false) return;
    type BatteryManagerLike = {
      level: number;
      charging: boolean;
      addEventListener?: (e: string, cb: () => void) => void;
      removeEventListener?: (e: string, cb: () => void) => void;
    };
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (!nav.getBattery) return;
    let bat: BatteryManagerLike | null = null;
    const sync = () => {
      if (bat) setBattery({ level: Math.round(bat.level * 100), charging: bat.charging });
    };
    nav
      .getBattery()
      .then((b) => {
        bat = b;
        sync();
        b.addEventListener?.('levelchange', sync);
        b.addEventListener?.('chargingchange', sync);
      })
      .catch(() => {});
    return () => {
      bat?.removeEventListener?.('levelchange', sync);
      bat?.removeEventListener?.('chargingchange', sync);
    };
  }, [settings.appLockShowBattery]);

  // Live Clock State
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (settings.appLockShowClock === false) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [settings.appLockShowClock]);

  // Scrambled PIN Keypad
  const [keypadDigits, setKeypadDigits] = useState<string[]>(() =>
    settings.appLockScrambleKeypad
      ? shuffleDigits()
      : ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  );
  useEffect(() => {
    setKeypadDigits(
      settings.appLockScrambleKeypad
        ? shuffleDigits()
        : ['1', '2', '3', '4', '5', '6', '7', '8', '9']
    );
  }, [settings.appLockScrambleKeypad]);

  // Failed Attempts & Lockout Cooldown
  const maxAttempts = Math.max(3, Math.min(10, settings.appLockMaxAttempts || 5));
  const lockoutDurationSec = Math.max(10, Math.min(300, settings.appLockLockoutSeconds || 30));
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);

  useEffect(() => {
    if (lockoutSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSecondsLeft]);

  // Pattern Lock State
  const [patternDraft, setPatternDraft] = useState<number[]>([]);
  const [patternStatus, setPatternStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const patternAutoVerify = settings.appLockPatternAutoVerify !== false;

  // Real Hardware Biometric (WebAuthn) State
  const [isBioSupported, setIsBioSupported] = useState<boolean | null>(null);
  const [isScanningBio, setIsScanningBio] = useState(false);
  const [bioStatusMsg, setBioStatusMsg] = useState<string>('');
  const bioPromptedForOpenRef = useRef(false);

  // Real Camera Face Recognition State
  const [isFaceCameraActive, setIsFaceCameraActive] = useState(false);
  const [faceMatchScore, setFaceMatchScore] = useState<number>(0);
  const [faceLightingWarn, setFaceLightingWarn] = useState<string>('');
  const [isAnalyzingFace, setIsAnalyzingFace] = useState(false);
  const [isEnrollingFace, setIsEnrollingFace] = useState(false);
  const [faceErrorMsg, setFaceErrorMsg] = useState<string>('');
  const [faceMirror, setFaceMirror] = useState<boolean>(settings.appLockFaceMirror !== false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const faceAnalysisIntervalRef = useRef<number | null>(null);
  const faceStreakRef = useRef<number>(0);

  // Emergency Security Question State
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [securityAnswerInput, setSecurityAnswerInput] = useState('');

  const targetPin = settings.appLockPin || '1234';
  const targetPattern =
    settings.appLockPattern && settings.appLockPattern.length >= 3
      ? settings.appLockPattern
      : [0, 1, 2, 4, 6, 7, 8];
  const theme = THEME_CONFIG[settings.appLockTheme || 'aurora'] || THEME_CONFIG.aurora;

  // Calibrated thresholds for real v2 zero-mean Pearson correlation + edge gradient + chroma
  const faceSensitivityThreshold =
    settings.appLockFaceSensitivity === 'ultra'
      ? 88
      : settings.appLockFaceSensitivity === 'high'
      ? 80
      : 72;

  const isLegacyFaceDescriptor = Boolean(
    effectiveFaceDescriptor && effectiveFaceDescriptor.length === 256
  );

  const playSecurityBeep = useCallback(
    (freq = 540, type: OscillatorType = 'sine', duration = 0.06) => {
      if (settings.appLockSoundEnabled === false) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.07, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration + 0.01);
      } catch {}
    },
    [settings.appLockSoundEnabled]
  );

  const vibrateDevice = useCallback(
    (pattern: number | number[]) => {
      if (settings.appLockHapticEnabled === false) return;
      if ('vibrate' in navigator) {
        navigator.vibrate?.(pattern);
      }
    },
    [settings.appLockHapticEnabled]
  );

  const stopCameraStream = useCallback(() => {
    if (faceAnalysisIntervalRef.current) {
      window.clearInterval(faceAnalysisIntervalRef.current);
      faceAnalysisIntervalRef.current = null;
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    faceStreakRef.current = 0;
    setIsFaceCameraActive(false);
  }, []);

  const triggerSuccessUnlock = useCallback(
    (method: 'biometric' | 'face' | 'pin' | 'pattern' | 'security_question') => {
      setIsSuccess(true);
      setIsError(false);
      setFailedAttempts(0);
      if (method === 'pattern') setPatternStatus('success');
      playSecurityBeep(880, 'triangle', 0.11);
      setTimeout(() => playSecurityBeep(1180, 'triangle', 0.16), 80);
      vibrateDevice([30, 28, 50]);
      appendAppLockAuditLog({
        method,
        success: true,
        detail:
          method === 'biometric'
            ? 'تم الفتح عبر مستشعر البصمة الفيزيائي'
            : method === 'face'
            ? 'تم الفتح عبر التعرف الهيكلي على الوجه'
            : method === 'pin'
            ? 'تم الفتح عبر رمز PIN'
            : method === 'pattern'
            ? 'تم الفتح عبر رسم النمط'
            : 'تم الفتح عبر سؤال الأمان',
      });
      stopCameraStream();

      setTimeout(() => {
        onUnlock();
        onToast?.('تم التحقق بنجاح وفتح القفل');
      }, 360);
    },
    [onUnlock, onToast, playSecurityBeep, stopCameraStream, vibrateDevice]
  );

  const triggerError = useCallback(
    async (
      msg: string,
      method: 'biometric' | 'face' | 'pin' | 'pattern' | 'security_question' = 'pin'
    ) => {
      setIsError(true);
      setErrorMessage(msg);
      playSecurityBeep(220, 'sawtooth', 0.18);
      vibrateDevice([70, 45, 70]);

      const nextCount = failedAttempts + 1;
      setFailedAttempts(nextCount);

      let intruderPhoto: string | undefined = undefined;
      if (settings.appLockIntruderSelfieEnabled && nextCount >= 2) {
        intruderPhoto = await captureIntruderSnapshot();
      }

      if (nextCount >= maxAttempts) {
        setLockoutSecondsLeft(lockoutDurationSec);
        setFailedAttempts(0);
        appendAppLockAuditLog({
          method: 'lockout',
          success: false,
          detail: `تجميد مؤقت لمدة ${lockoutDurationSec} ثانية بعد ${nextCount} محاولات فاشلة`,
          intruderPhoto,
        });
      } else {
        appendAppLockAuditLog({
          method,
          success: false,
          detail: msg,
          intruderPhoto,
        });
      }

      if (settings.appLockScrambleKeypad) {
        setKeypadDigits(shuffleDigits());
      }

      setTimeout(() => {
        setIsError(false);
        setErrorMessage('');
      }, 1700);
    },
    [
      failedAttempts,
      lockoutDurationSec,
      maxAttempts,
      playSecurityBeep,
      settings.appLockIntruderSelfieEnabled,
      settings.appLockScrambleKeypad,
      vibrateDevice,
    ]
  );

  useEffect(() => {
    void isPlatformAuthenticatorAvailable().then(setIsBioSupported);
    return () => {
      stopCameraStream();
      if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
    };
  }, [stopCameraStream]);

  // =========================================================================
  // REAL HARDWARE BIOMETRICS (WebAuthn — requires physical sensor touch)
  // =========================================================================
  const handleStartRealBiometricScan = useCallback(async () => {
    if (isScanningBio || lockoutSecondsLeft > 0 || isSuccess) return;
    if (!isBiometricEnrolled) {
      setBioStatusMsg('لم يتم تسجيل بصمة بعد — اضغط زر التسجيل بالأسفل');
      return;
    }

    setIsScanningBio(true);
    setBioStatusMsg('المس مستشعر البصمة الآن بإصبعك المسجل...');
    playSecurityBeep(520, 'sine', 0.08);

    try {
      const credIds = effectiveBiometricCreds.map((c) => c.rawId || c.id).filter(Boolean);
      const verified = await verifyBiometricCredential(credIds);
      if (verified) {
        setBioStatusMsg('تمت مطابقة البصمة بنجاح عبر المستشعر');
        triggerSuccessUnlock('biometric');
      } else {
        setBioStatusMsg('البصمة غير مطابقة — المس المستشعر بالإصبع الصحيح');
        void triggerError('البصمة غير متطابقة مع الإصبع المسجل', 'biometric');
      }
    } catch (err) {
      const classified = classifyBiometricError(err);
      setBioStatusMsg(classified.message);
      if (classified.code !== 'cancelled') {
        void triggerError(classified.message, 'biometric');
      } else {
        vibrateDevice([35, 35]);
      }
    } finally {
      setIsScanningBio(false);
    }
  }, [
    effectiveBiometricCreds,
    isBiometricEnrolled,
    isScanningBio,
    isSuccess,
    lockoutSecondsLeft,
    playSecurityBeep,
    triggerError,
    triggerSuccessUnlock,
    vibrateDevice,
  ]);

  useEffect(() => {
    if (
      activeTab === 'biometric' &&
      settings.appLockAutoPromptBiometric !== false &&
      biometricsAllowed &&
      isBiometricEnrolled &&
      lockoutSecondsLeft === 0 &&
      !bioPromptedForOpenRef.current
    ) {
      bioPromptedForOpenRef.current = true;
      const timer = window.setTimeout(() => {
        void handleStartRealBiometricScan();
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [
    activeTab,
    biometricsAllowed,
    handleStartRealBiometricScan,
    isBiometricEnrolled,
    lockoutSecondsLeft,
    settings.appLockAutoPromptBiometric,
  ]);

  const handleQuickEnrollFingerprint = async () => {
    if (lockoutSecondsLeft > 0) return;
    try {
      setIsScanningBio(true);
      setBioStatusMsg('المس المستشعر بإصبعك لتسجيله كبصمة رئيسية...');
      const label = `بصمة ${effectiveBiometricCreds.length + 1}`;
      const res = await registerBiometricCredential(settings.userName || 'assem-user', label);
      if (res.credentialId) {
        const nextCreds = [
          ...effectiveBiometricCreds,
          {
            id: res.credentialId,
            rawId: res.rawId || res.credentialId,
            label,
            createdAt: Date.now(),
          },
        ].slice(-6);
        saveStoredBiometricCredentials(nextCreds);
        onUpdateSettings?.({
          appLockBiometricEnrolled: true,
          appLockBiometricCredId: res.rawId || res.credentialId,
          appLockBiometricCredentials: nextCreds,
          appLockBiometricUserName: settings.userName || 'assem-user',
        });
        setBioStatusMsg('تم تسجيل بصمة إصبعك الحقيقية! المس المستشعر الآن لفتح التطبيق');
        onToast?.('تم تسجيل بصمة إصبعك الحقيقية بنجاح');
        playSecurityBeep(880, 'sine', 0.14);
      }
    } catch (err) {
      const classified = classifyBiometricError(err);
      setBioStatusMsg(classified.message);
      void triggerError(classified.message, 'biometric');
    } finally {
      setIsScanningBio(false);
    }
  };

  // =========================================================================
  // REAL CAMERA-BASED FACE RECOGNITION (v2 Structural + 3-Frame Enrollment)
  // =========================================================================
  const startFaceRecognitionCamera = useCallback(async () => {
    stopCameraStream();
    setFaceErrorMsg('');
    setFaceLightingWarn('');
    setIsAnalyzingFace(false);
    setFaceMatchScore(0);
    faceStreakRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 420 }, height: { ideal: 420 } },
      });

      cameraStreamRef.current = stream;
      setIsFaceCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      if (isFaceEnrolled && effectiveFaceDescriptor) {
        setIsAnalyzingFace(true);
        faceAnalysisIntervalRef.current = window.setInterval(() => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          const analysis = extractFaceDescriptorFromMedia(videoRef.current);
          if (!analysis) return;

          if (analysis.brightness < 28) {
            setFaceLightingWarn('الإضاءة منخفضة — وجّه وجهك نحو الضوء');
            setFaceMatchScore(0);
            faceStreakRef.current = 0;
            return;
          }
          if (analysis.isTooFlat) {
            setFaceLightingWarn('ضع وجهك بوضوح داخل الإطار البيضاوي');
            setFaceMatchScore(0);
            faceStreakRef.current = 0;
            return;
          }
          setFaceLightingWarn('');

          const similarity = compareFaceDescriptors(
            analysis.descriptor,
            effectiveFaceDescriptor
          );
          setFaceMatchScore(similarity);

          if (similarity >= faceSensitivityThreshold) {
            faceStreakRef.current += 1;
            // Require 2 consecutive matching frames to avoid accidental blurry unlocks
            if (faceStreakRef.current >= 2) {
              if (faceAnalysisIntervalRef.current) {
                window.clearInterval(faceAnalysisIntervalRef.current);
                faceAnalysisIntervalRef.current = null;
              }
              triggerSuccessUnlock('face');
            }
          } else {
            faceStreakRef.current = 0;
          }
        }, 280);
      }
    } catch {
      setFaceErrorMsg('تعذر الوصول إلى الكاميرا — يرجى منح إذن الكاميرا');
      setIsFaceCameraActive(false);
    }
  }, [
    effectiveFaceDescriptor,
    faceSensitivityThreshold,
    isFaceEnrolled,
    stopCameraStream,
    triggerSuccessUnlock,
  ]);

  useEffect(() => {
    if (activeTab !== 'face') {
      stopCameraStream();
    } else if (lockoutSecondsLeft === 0) {
      void startFaceRecognitionCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleQuickEnrollFace = async () => {
    if (!videoRef.current || videoRef.current.readyState < 2 || isEnrollingFace) {
      void triggerError('انتظر حتى تظهر الكاميرا بوضوح أمام وجهك', 'face');
      return;
    }

    setIsEnrollingFace(true);
    try {
      const samples: number[][] = [];
      let bestSnapshot = '';
      for (let i = 0; i < 3; i++) {
        if (!videoRef.current || videoRef.current.readyState < 2) break;
        const analysis = extractFaceDescriptorFromMedia(videoRef.current);
        if (!analysis || analysis.brightness < 28) {
          void triggerError('الإضاءة ضعيفة جداً، يرجى التوجه نحو ضوء مناسب', 'face');
          setIsEnrollingFace(false);
          return;
        }
        if (analysis.isTooFlat) {
          void triggerError('لم يتم رصد ملامح واضحة داخل الإطار، اقترب من الكاميرا', 'face');
          setIsEnrollingFace(false);
          return;
        }
        samples.push(analysis.descriptor);
        bestSnapshot = analysis.snapshotUrl;
        if (i < 2) await new Promise((r) => window.setTimeout(r, 170));
      }

      if (samples.length === 0) {
        setIsEnrollingFace(false);
        return;
      }

      const averaged = averageFaceDescriptors(samples);
      saveStoredFaceEnrollment({
        enrolled: true,
        snapshot: bestSnapshot,
        descriptor: averaged,
      });
      onUpdateSettings?.({
        appLockFaceEnrolled: true,
        appLockFaceSnapshot: bestSnapshot,
        appLockFaceDescriptor: averaged,
      });

      onToast?.('تم التقاط وحفظ بصمة وجهك الدقيقة (3 إطارات مدمجة) بنجاح!');
      playSecurityBeep(880, 'sine', 0.14);
      setTimeout(() => void startFaceRecognitionCamera(), 320);
    } finally {
      setIsEnrollingFace(false);
    }
  };

  // =========================================================================
  // PIN PAD LOGIC (+ Desktop Keyboard Support)
  // =========================================================================
  const handlePinDigit = useCallback(
    (digit: string) => {
      if (lockoutSecondsLeft > 0 || isSuccess || enteredPin.length >= targetPin.length) return;
      playSecurityBeep(600 + Number(digit) * 18);
      vibrateDevice(14);
      const next = enteredPin + digit;
      const newIdx = next.length - 1;
      setEnteredPin(next);

      if (settings.appLockPinShowDigits) {
        setPeekIndex(newIdx);
        if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
        peekTimerRef.current = window.setTimeout(() => setPeekIndex(null), 420);
      }

      if (next.length === targetPin.length) {
        if (next === targetPin) {
          triggerSuccessUnlock('pin');
        } else {
          window.setTimeout(() => {
            setPeekIndex(null);
            void triggerError('رمز المرور غير صحيح', 'pin');
            setEnteredPin('');
          }, 160);
        }
      }
    },
    [
      enteredPin,
      isSuccess,
      lockoutSecondsLeft,
      playSecurityBeep,
      settings.appLockPinShowDigits,
      targetPin,
      triggerError,
      triggerSuccessUnlock,
      vibrateDevice,
    ]
  );

  const handlePinBackspace = useCallback(() => {
    playSecurityBeep(420);
    setPeekIndex(null);
    setEnteredPin((prev) => prev.slice(0, -1));
  }, [playSecurityBeep]);

  const handlePinClear = useCallback(() => {
    playSecurityBeep(360);
    setPeekIndex(null);
    setEnteredPin('');
  }, [playSecurityBeep]);

  useEffect(() => {
    if (activeTab !== 'pin' || securityModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handlePinDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlePinBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handlePinClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handlePinBackspace, handlePinClear, handlePinDigit, securityModalOpen]);

  // =========================================================================
  // TRUE SMARTPHONE PATTERN LOCK LOGIC (Drag + Auto-verify on lift)
  // =========================================================================
  const verifyDrawnPattern = useCallback(
    (drawn: number[]) => {
      if (lockoutSecondsLeft > 0 || isSuccess) return;
      if (drawn.length < 3) {
        setPatternStatus('error');
        void triggerError('النمط قصير جداً (اربط 3 نقاط على الأقل)', 'pattern');
        window.setTimeout(() => {
          setPatternDraft([]);
          setPatternStatus('idle');
        }, 520);
        return;
      }

      const isMatch =
        drawn.length === targetPattern.length &&
        drawn.every((val, idx) => val === targetPattern[idx]);

      if (isMatch) {
        triggerSuccessUnlock('pattern');
      } else {
        setPatternStatus('error');
        void triggerError('النمط غير متطابق — أعد المحاولة', 'pattern');
        window.setTimeout(() => {
          setPatternDraft([]);
          setPatternStatus('idle');
        }, 580);
      }
    },
    [isSuccess, lockoutSecondsLeft, targetPattern, triggerError, triggerSuccessUnlock]
  );

  // =========================================================================
  // EMERGENCY SECURITY QUESTION UNLOCK (NO HARDCODED BYPASS)
  // =========================================================================
  const handleVerifySecurityQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSecondsLeft > 0) return;
    const cleanAnswer = securityAnswerInput.trim().toLowerCase();
    const targetAnswer = (settings.appLockSecurityAnswer || '').trim().toLowerCase();

    if (!targetAnswer) {
      void triggerError('لم يتم ضبط إجابة أمان في الإعدادات بعد', 'security_question');
      return;
    }

    if (cleanAnswer === targetAnswer) {
      setSecurityModalOpen(false);
      triggerSuccessUnlock('security_question');
    } else {
      void triggerError('إجابة سؤال الأمان غير صحيحة', 'security_question');
      setSecurityAnswerInput('');
    }
  };

  // Formatted clock strings
  const hours = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    hour12: settings.timeFormat24h !== true,
  }).replace(/[^\d]/g, '').padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const timeString = now.toLocaleTimeString('ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
    ...(settings.appLockShowSeconds ? { second: '2-digit' as const } : {}),
    hour12: settings.timeFormat24h !== true,
  });
  const dateString = now.toLocaleDateString('ar-SA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const handleSelectTab = (tab: LockTab) => {
    setActiveTab(tab);
    setErrorMessage('');
    setPatternStatus('idle');
    setPatternDraft([]);
    if (tab === 'pin') {
      setEnteredPin('');
      setPeekIndex(null);
    }
    if (tab === 'biometric') {
      bioPromptedForOpenRef.current = false;
    }
  };

  const wallpaperBlur = settings.appLockWallpaperBlur ?? 8;
  const wallpaperDim = (settings.appLockWallpaperDim ?? 45) / 100;
  const clockStyle = settings.appLockClockStyle || 'classic';
  const showSwitchTabs = settings.appLockAllowSwitchMethod !== false;

  const BatteryIcon = battery?.charging
    ? BatteryCharging
    : (battery?.level ?? 100) <= 20
    ? BatteryLow
    : (battery?.level ?? 100) <= 60
    ? BatteryMedium
    : BatteryFull;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[250] flex flex-col items-center justify-between bg-slate-950 select-none overflow-y-auto cosmic-scroll"
      style={!customWallpaper ? { backgroundImage: theme.bg } : undefined}
    >
      {/* Optional Custom Smartphone Wallpaper Backdrop */}
      {customWallpaper && (
        <>
          <img
            src={customWallpaper}
            alt="خلفية القفل"
            className="fixed inset-0 w-full h-full object-cover pointer-events-none"
            style={{ filter: `blur(${wallpaperBlur}px)`, transform: 'scale(1.06)' }}
          />
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              backgroundColor: `rgba(2, 6, 23, ${Math.min(0.88, Math.max(0.15, wallpaperDim))})`,
            }}
          />
        </>
      )}

      {/* Top Smartphone Status Bar */}
      <div className="relative z-10 w-full max-w-md px-5 pt-3.5 pb-1 flex items-center justify-between text-[11px] font-bold text-slate-200/90">
        <div className="flex items-center gap-1.5">
          {isSuccess ? (
            <LockOpen className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Lock className={`w-3.5 h-3.5 ${theme.accentText}`} />
          )}
          <span className="tracking-wide">
            {isSuccess ? 'مفتوح' : 'مقفل'}
          </span>
          {settings.appLockStealthBlur !== false && (
            <span className="px-1.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-[9.5px] text-slate-200">
              محمي
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          {settings.appLockShowBattery !== false && battery && (
            <span
              className={`flex items-center gap-1 ${
                battery.charging
                  ? 'text-emerald-300'
                  : battery.level <= 20
                  ? 'text-rose-300'
                  : 'text-slate-200'
              }`}
            >
              <span>{battery.level}%</span>
              <BatteryIcon className="w-4 h-4" />
            </span>
          )}
        </div>
      </div>

      {/* Main Centered Lock Container */}
      <div className="relative z-10 w-full max-w-sm px-4 py-3 my-auto flex flex-col items-center gap-3.5">
        {/* Smartphone Clock & Date */}
        {settings.appLockShowClock !== false && (
          <div className="text-center flex flex-col items-center gap-0.5">
            {clockStyle === 'stacked' ? (
              <div className="flex flex-col items-center leading-[0.88] font-display font-black text-white drop-shadow-[0_6px_26px_rgba(0,0,0,0.6)] tabular-nums">
                <span className="text-6xl sm:text-7xl tracking-tight">{hours}</span>
                <span className={`text-6xl sm:text-7xl tracking-tight ${theme.accentText}`}>
                  {minutes}
                </span>
                {settings.appLockShowSeconds && (
                  <span className="text-xs font-bold text-slate-300 mt-1.5 tracking-widest">
                    :{seconds}
                  </span>
                )}
              </div>
            ) : clockStyle === 'minimal' ? (
              <div className="px-4 py-1.5 rounded-full bg-slate-950/55 backdrop-blur-md border border-white/15 font-display font-black text-2xl text-white tabular-nums tracking-wider">
                {timeString}
              </div>
            ) : (
              <div className="font-display font-black text-4xl sm:text-5xl text-white tracking-wider tabular-nums drop-shadow-[0_4px_22px_rgba(0,0,0,0.55)]">
                {timeString}
              </div>
            )}

            {settings.appLockShowDate !== false && (
              <p className={`text-xs font-bold ${theme.accentText} mt-1 drop-shadow`}>
                {dateString}
              </p>
            )}
          </div>
        )}

        {/* Hidden Notification Privacy Pill */}
        {settings.appLockHideNotifications && (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 text-[11px] font-bold text-slate-200 shadow-lg">
            <BellOff className={`w-3.5 h-3.5 ${theme.accentText}`} />
            <span>المحتوى والإشعارات مخفية حتى يتم فتح القفل</span>
          </div>
        )}

        {/* Glass Lock Panel */}
        <div
          className={`w-full rounded-[2rem] border-2 p-5 flex flex-col items-center gap-3.5 transition-all duration-300 relative bg-slate-950/72 backdrop-blur-2xl ${
            isError
              ? 'border-rose-500 shadow-[0_0_40px_rgba(244,63,94,0.55)] animate-shake'
              : isSuccess
              ? 'border-emerald-400 shadow-[0_0_48px_rgba(52,211,153,0.55)]'
              : `${theme.cardBorder} ${theme.glow}`
          }`}
        >
          {/* Compact Greeting & Avatar */}
          <div className="flex items-center gap-2.5 w-full">
            <div className="relative shrink-0">
              <AssemEmblemA3D size="sm" shape="circle" flashPulse />
              <div
                className={`absolute -bottom-0.5 -left-0.5 p-0.5 rounded-full bg-slate-950 border ${theme.cardBorder} ${theme.accentText}`}
              >
                {isSuccess ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Lock className="w-3 h-3" />
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1 text-right">
              <h2 className="font-display font-black text-sm text-white truncate">
                {settings.appLockGreetingText?.trim() ||
                  `أهلاً بك يا ${settings.userName || 'عاصم'}`}
              </h2>
              {settings.appLockCustomQuote?.trim() ? (
                <p className="text-[10.5px] text-sky-200/80 truncate">
                  «{settings.appLockCustomQuote.trim()}»
                </p>
              ) : (
                <p className="text-[10.5px] text-slate-400">
                  {activeTab === 'biometric'
                    ? 'افتح بمستشعر البصمة'
                    : activeTab === 'face'
                    ? 'افتح بالتعرف على الوجه'
                    : activeTab === 'pattern'
                    ? 'ارسم نمطك لفتح التطبيق'
                    : 'أدخل رمز المرور الرقمي'}
                </p>
              )}
            </div>
          </div>

          {/* Lockout Cooldown Banner */}
          {lockoutSecondsLeft > 0 && (
            <div className="w-full rounded-2xl border border-rose-400/70 bg-rose-950/75 p-2.5 flex items-center justify-center gap-2 text-rose-200 text-xs font-bold">
              <Timer className="w-4 h-4 text-rose-300 animate-spin" />
              <span>تم تجميد المحاولات — انتظر {lockoutSecondsLeft} ثانية</span>
            </div>
          )}

          {/* Switch Authentication Method Tabs */}
          {showSwitchTabs && (
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-950/85 border border-white/10 w-full">
              {(
                [
                  ['biometric', 'البصمة', Fingerprint],
                  ['face', 'الوجه', ScanFace],
                  ['pin', 'PIN', KeyRound],
                  ['pattern', 'النمط', Grid3X3],
                ] as const
              ).map(([tabId, label, Icon]) => {
                if ((tabId === 'biometric' || tabId === 'face') && !biometricsAllowed) {
                  return null;
                }
                const active = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => handleSelectTab(tabId)}
                    className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? `${theme.badgeBg} border shadow-sm`
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 1. REAL HARDWARE FINGERPRINT SENSOR */}
          {activeTab === 'biometric' && (
            <div className="w-full flex flex-col items-center gap-3.5 py-2 text-center">
              <button
                type="button"
                onClick={() => void handleStartRealBiometricScan()}
                disabled={isScanningBio || lockoutSecondsLeft > 0 || isSuccess}
                className={`relative w-32 h-32 rounded-full border-2 bg-slate-950/90 flex items-center justify-center cursor-pointer group transition-all active:scale-95 ${
                  isSuccess
                    ? 'border-emerald-400 shadow-[0_0_40px_rgba(52,211,153,0.6)]'
                    : isScanningBio
                    ? 'border-amber-400 shadow-[0_0_38px_rgba(251,191,36,0.5)]'
                    : isBiometricEnrolled
                    ? 'border-emerald-400/80 shadow-[0_0_30px_rgba(52,211,153,0.3)] hover:border-emerald-300'
                    : 'border-cyan-400/60 shadow-[0_0_24px_rgba(34,211,238,0.22)] hover:border-cyan-300'
                }`}
                aria-label="لمس مستشعر البصمة"
              >
                {!isScanningBio && !isSuccess && isBiometricEnrolled && (
                  <>
                    <span className="absolute inset-0 rounded-full border border-emerald-400/35 animate-ping" />
                    <span className="absolute -inset-2 rounded-full border border-emerald-400/20" />
                  </>
                )}
                <Fingerprint
                  className={`w-16 h-16 transition-all ${
                    isSuccess
                      ? 'text-emerald-300 scale-110'
                      : isScanningBio
                      ? 'text-amber-300 animate-pulse'
                      : isBiometricEnrolled
                      ? 'text-emerald-400 group-hover:text-emerald-300'
                      : 'text-cyan-400 group-hover:text-cyan-300'
                  }`}
                />
                {isScanningBio && (
                  <div className="absolute inset-x-4 top-1 h-1 bg-gradient-to-r from-transparent via-amber-300 to-transparent rounded-full shadow-[0_0_14px_#fde047] animate-bounce" />
                )}
              </button>

              <div className="space-y-1">
                <p className="text-xs font-bold text-white leading-relaxed">
                  {bioStatusMsg ||
                    (isBiometricEnrolled
                      ? 'المس مستشعر البصمة بإصبعك المسجل للفتح'
                      : 'لم يتم تسجيل بصمة لهذا الجهاز بعد')}
                </p>
                <p className="text-[10.5px] text-slate-300/90">
                  {isBioSupported === false
                    ? 'هذا المتصفح لا يدعم المستشعر الفيزيائي — استخدم الوجه أو PIN أو النمط'
                    : isBiometricEnrolled
                    ? `${effectiveBiometricCreds.length} بصمة مسجلة • يُتحقق من المستشعر في كل دخول`
                    : 'سجّل إصبعك الآن لفتح القفل بلمسة مستشعر حقيقية'}
                </p>
              </div>

              <div className="flex flex-col gap-2 w-full max-w-[250px]">
                <button
                  type="button"
                  onClick={() =>
                    void (isBiometricEnrolled
                      ? handleStartRealBiometricScan()
                      : handleQuickEnrollFingerprint())
                  }
                  disabled={isScanningBio || lockoutSecondsLeft > 0 || isSuccess}
                  className={`w-full py-2.5 rounded-2xl text-slate-950 text-xs font-display font-black flex items-center justify-center gap-2 cursor-pointer shadow-md hover:brightness-110 disabled:opacity-55 ${
                    isBiometricEnrolled
                      ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                      : 'bg-gradient-to-r from-amber-300 to-amber-500'
                  }`}
                >
                  {isBiometricEnrolled ? (
                    <Fingerprint className="w-4 h-4" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>
                    {isScanningBio
                      ? 'بانتظار لمس المستشعر...'
                      : isBiometricEnrolled
                      ? 'لمس المستشعر والتحقق الآن'
                      : 'تسجيل بصمتك الآن'}
                  </span>
                </button>

                {isBiometricEnrolled && (
                  <button
                    type="button"
                    onClick={() => void handleQuickEnrollFingerprint()}
                    className="text-[11px] text-cyan-300 hover:text-amber-300 cursor-pointer"
                  >
                    + إضافة بصمة إصبع أخرى
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 2. UPGRADED CAMERA FACE RECOGNITION (v2 Structural Matching) */}
          {activeTab === 'face' && (
            <div className="w-full flex flex-col items-center gap-3 py-1 text-center">
              <div className="relative w-44 h-52 rounded-[2.2rem] border-2 border-cyan-400/65 bg-black overflow-hidden shadow-[0_0_30px_rgba(34,211,238,0.28)] flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${
                    faceMirror ? 'transform -scale-x-100' : ''
                  }`}
                />

                {/* Smartphone Oval Face Framing HUD */}
                <div className="absolute inset-0 pointer-events-none">
                  <div
                    className={`absolute inset-x-6 inset-y-5 rounded-full border-2 transition-colors ${
                      faceMatchScore >= faceSensitivityThreshold
                        ? 'border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.7)]'
                        : faceLightingWarn
                        ? 'border-amber-400 border-dashed'
                        : 'border-cyan-300/75 border-dashed'
                    }`}
                  />
                  {isAnalyzingFace && !faceLightingWarn && (
                    <div className="absolute inset-x-5 top-4 h-0.5 bg-cyan-300 shadow-[0_0_12px_#22d3ee] animate-bounce" />
                  )}
                </div>

                {/* Mirror Toggle Button */}
                {isFaceCameraActive && (
                  <button
                    type="button"
                    onClick={() => setFaceMirror((m) => !m)}
                    title="عكس اتجاه الكاميرا"
                    className="absolute top-2.5 left-2.5 w-7 h-7 rounded-full bg-slate-950/75 border border-white/20 text-white flex items-center justify-center cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                  </button>
                )}

                {!isFaceCameraActive && (
                  <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-3 gap-2">
                    <Camera className="w-8 h-8 text-cyan-400 animate-pulse" />
                    <p className="text-[11px] text-slate-200">
                      {faceErrorMsg || 'جاري تشغيل الكاميرا الأمامية...'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void startFaceRecognitionCamera()}
                      className="px-3 py-1 rounded-lg bg-cyan-500/25 border border-cyan-400 text-xs font-bold text-white cursor-pointer"
                    >
                      إعادة التشغيل
                    </button>
                  </div>
                )}
              </div>

              {isLegacyFaceDescriptor && (
                <div className="w-full rounded-xl bg-amber-500/15 border border-amber-400/45 px-2.5 py-1.5 text-[10.5px] text-amber-200">
                  يُنصح بإعادة التقاط وجهك مرة واحدة لتفعيل المطابقة الهيكلية المطورة
                </div>
              )}

              {faceLightingWarn && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                  <Sun className="w-3.5 h-3.5" />
                  <span>{faceLightingWarn}</span>
                </div>
              )}

              {isFaceEnrolled && (
                <div className="w-full max-w-[240px] space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-300">دقة مطابقة الملامح:</span>
                    <span
                      className={`tabular-nums ${
                        faceMatchScore >= faceSensitivityThreshold
                          ? 'text-emerald-300 font-black'
                          : 'text-amber-300'
                      }`}
                    >
                      {faceMatchScore}% / {faceSensitivityThreshold}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-950 border border-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        faceMatchScore >= faceSensitivityThreshold
                          ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                          : 'bg-gradient-to-r from-cyan-500 to-amber-400'
                      }`}
                      style={{ width: `${Math.min(100, faceMatchScore)}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleQuickEnrollFace()}
                disabled={!isFaceCameraActive || isEnrollingFace}
                className={`w-full max-w-[240px] py-2 rounded-2xl text-xs font-display font-black flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 ${
                  isFaceEnrolled
                    ? 'bg-slate-900/90 border border-cyan-400/40 text-cyan-200 hover:bg-slate-800'
                    : 'bg-gradient-to-r from-amber-300 to-amber-500 text-slate-950 shadow-md'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>
                  {isEnrollingFace
                    ? 'جاري التقاط 3 إطارات دقيقة...'
                    : isFaceEnrolled
                    ? 'إعادة التقاط وتحديث الوجه (دقة مضاعفة)'
                    : 'التقاط وحفظ بصمة وجهي الآن'}
                </span>
              </button>
            </div>
          )}

          {/* 3. SMARTPHONE ROUND PIN KEYPAD */}
          {activeTab === 'pin' && (
            <div className="w-full flex flex-col items-center gap-3">
              {/* PIN Indicator Dots (or brief digit peek) */}
              <div className="flex items-center justify-center gap-3 my-1 min-h-[28px]" dir="ltr">
                {Array.from({ length: targetPin.length }).map((_, idx) => {
                  const filled = idx < enteredPin.length;
                  const showDigit =
                    filled && settings.appLockPinShowDigits && peekIndex === idx;
                  return showDigit ? (
                    <span
                      key={idx}
                      className="w-5 h-6 flex items-center justify-center font-display font-black text-base text-white"
                    >
                      {enteredPin[idx]}
                    </span>
                  ) : (
                    <div
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-150 ${
                        isError
                          ? 'bg-rose-500 border-rose-300 scale-110 shadow-[0_0_10px_#f43f5e]'
                          : isSuccess
                          ? 'bg-emerald-400 border-emerald-300 scale-110 shadow-[0_0_12px_#34d399]'
                          : filled
                          ? 'bg-white border-white scale-110 shadow-[0_0_12px_rgba(255,255,255,0.65)]'
                          : 'border-white/35 bg-transparent'
                      }`}
                    />
                  );
                })}
              </div>

              {errorMessage && (
                <p className="text-xs font-bold text-rose-300 text-center">{errorMessage}</p>
              )}

              <div className="grid grid-cols-3 gap-3 w-full max-w-[248px]" dir="ltr">
                {keypadDigits.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={lockoutSecondsLeft > 0 || isSuccess}
                    onClick={() => handlePinDigit(digit)}
                    className="mx-auto w-[68px] h-[68px] rounded-full bg-white/[0.08] hover:bg-white/[0.16] active:bg-white/[0.26] border border-white/15 text-white flex flex-col items-center justify-center cursor-pointer transition-all active:scale-90 disabled:opacity-40 backdrop-blur-md"
                  >
                    <span className="font-display font-bold text-2xl leading-none">
                      {digit}
                    </span>
                    {settings.appLockShowKeypadLetters !== false && KEYPAD_LETTERS[digit] && (
                      <span className="text-[8.5px] font-bold tracking-[0.14em] text-slate-300/80 mt-0.5">
                        {KEYPAD_LETTERS[digit]}
                      </span>
                    )}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handlePinClear}
                  className="mx-auto w-[68px] h-[68px] rounded-full bg-transparent hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold flex items-center justify-center cursor-pointer active:scale-90"
                >
                  مسح
                </button>

                <button
                  type="button"
                  disabled={lockoutSecondsLeft > 0 || isSuccess}
                  onClick={() => handlePinDigit('0')}
                  className="mx-auto w-[68px] h-[68px] rounded-full bg-white/[0.08] hover:bg-white/[0.16] active:bg-white/[0.26] border border-white/15 text-white flex flex-col items-center justify-center cursor-pointer transition-all active:scale-90 disabled:opacity-40 backdrop-blur-md"
                >
                  <span className="font-display font-bold text-2xl leading-none">0</span>
                  {settings.appLockShowKeypadLetters !== false && (
                    <span className="text-[9px] font-bold text-slate-300/80 leading-none mt-0.5">
                      +
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handlePinBackspace}
                  className="mx-auto w-[68px] h-[68px] rounded-full bg-transparent hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer active:scale-90"
                  aria-label="حذف آخر رقم"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* 4. TRUE SMARTPHONE DRAG-TO-DRAW PATTERN LOCK */}
          {activeTab === 'pattern' && (
            <div className="w-full flex flex-col items-center gap-2.5">
              <p className="text-[11.5px] font-bold text-sky-200 text-center">
                {settings.appLockInvisiblePattern
                  ? 'وضع النمط المخفي — اسحب إصبعك لرسم نمطك'
                  : patternAutoVerify
                  ? 'اسحب إصبعك بين النقاط — يُفتح تلقائياً فور رفع إصبعك'
                  : 'اسحب إصبعك بين النقاط ثم اضغط «تأكيد»'}
              </p>

              <PatternLockPad
                size={246}
                status={patternStatus}
                invisible={settings.appLockInvisiblePattern === true}
                showArrows={settings.appLockPatternArrows !== false}
                disabled={lockoutSecondsLeft > 0 || isSuccess}
                accentColor={theme.accentHex}
                controlledPattern={patternDraft}
                onChange={(next) => {
                  if (patternStatus === 'idle') setPatternDraft(next);
                }}
                onNodeHit={(_, step) => {
                  playSecurityBeep(640 + step * 55, 'sine', 0.045);
                  vibrateDevice(14);
                }}
                onComplete={(drawn) => {
                  setPatternDraft(drawn);
                  if (patternAutoVerify) {
                    verifyDrawnPattern(drawn);
                  }
                }}
              />

              {errorMessage && (
                <p className="text-xs font-bold text-rose-300 text-center">{errorMessage}</p>
              )}

              {!patternAutoVerify && (
                <div className="flex items-center gap-2 w-full max-w-[246px]">
                  <button
                    type="button"
                    onClick={() => {
                      setPatternDraft([]);
                      setPatternStatus('idle');
                    }}
                    className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-slate-300 text-xs font-bold hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>مسح</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyDrawnPattern(patternDraft)}
                    disabled={patternDraft.length === 0 || lockoutSecondsLeft > 0}
                    className="flex-1 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 text-xs font-black hover:brightness-110 cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تأكيد النمط</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Footer Bar inside Glass Card */}
          <div className="pt-2 border-t border-white/10 w-full flex items-center justify-between text-[11px] text-slate-300">
            <span className="flex items-center gap-1">
              <Shield className={`w-3.5 h-3.5 ${theme.accentText}`} />
              <span>
                {failedAttempts > 0
                  ? `المحاولات: ${failedAttempts}/${maxAttempts}`
                  : 'حماية هاتفية كاملة'}
              </span>
            </span>

            <button
              type="button"
              onClick={() => {
                setErrorMessage('');
                setSecurityModalOpen(true);
              }}
              className={`${theme.accentText} hover:text-amber-300 font-bold cursor-pointer flex items-center gap-1`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>نسيت القفل؟</span>
            </button>
          </div>

          {/* Emergency Security Question Overlay */}
          {securityModalOpen && (
            <div
              dir="rtl"
              className="absolute inset-0 z-30 rounded-[2rem] bg-slate-950/98 backdrop-blur-xl p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-1.5 text-amber-300 font-display font-bold text-xs">
                  <ShieldAlert className="w-4 h-4" />
                  <span>إلغاء القفل عبر سؤال الأمان السري</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-slate-900 border border-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleVerifySecurityQuestion} className="space-y-3.5 my-auto">
                <div className="rounded-2xl bg-slate-900/90 border border-cyan-400/40 p-3 space-y-1">
                  <p className="text-[11px] text-slate-400">سؤال الأمان السري:</p>
                  <p className="text-xs font-bold text-cyan-200">
                    {settings.appLockSecurityQuestion || 'ما اسم مدينتك المفضلة؟'}
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-300 block">
                    أدخل إجابتك السرية المسجلة:
                  </label>
                  <input
                    type="text"
                    value={securityAnswerInput}
                    onChange={(e) => setSecurityAnswerInput(e.target.value)}
                    placeholder="اكتب الإجابة هنا..."
                    autoFocus
                    className="w-full bg-slate-900 border border-white/20 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                {errorMessage && (
                  <p className="text-[11px] font-bold text-rose-300">{errorMessage}</p>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 text-xs font-black hover:brightness-110 cursor-pointer shadow-md"
                >
                  التحقق وإلغاء القفل
                </button>
              </form>

              <p className="pt-2 border-t border-white/10 text-center text-[10.5px] text-slate-400">
                يُقبل فقط الجواب السري المضبوط مسبقاً في إعدادات الأمان.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Owner / Emergency Note */}
      <div className="relative z-10 w-full max-w-md px-5 pb-4 pt-1 flex flex-col items-center gap-1.5 text-center">
        {settings.appLockOwnerNote?.trim() && (
          <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/12 text-[11px] text-slate-200/90">
            <UserRound className="w-3 h-3 text-amber-300 shrink-0" />
            <span className="truncate max-w-[260px]">{settings.appLockOwnerNote.trim()}</span>
          </div>
        )}
        <div className="w-28 h-1 rounded-full bg-white/30 mt-1" />
      </div>
    </div>
  );
};
