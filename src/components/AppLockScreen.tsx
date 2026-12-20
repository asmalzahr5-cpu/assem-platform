import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Delete,
  Fingerprint,
  Grid3X3,
  HelpCircle,
  KeyRound,
  Lock,
  RotateCcw,
  ScanFace,
  Shield,
  ShieldAlert,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { AssemEmblemA3D } from './Artwork';
import {
  appendAppLockAuditLog,
  captureIntruderSnapshot,
  classifyBiometricError,
  compareFaceDescriptors,
  extractFaceDescriptorFromMedia,
  isPlatformAuthenticatorAvailable,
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

const THEME_CONFIG: Record<
  NonNullable<AppSettings['appLockTheme']>,
  {
    bg: string;
    cardBorder: string;
    accentText: string;
    glow: string;
    badgeBg: string;
  }
> = {
  aurora: {
    bg: 'radial-gradient(circle at 50% 15%, rgba(34,211,238,0.22) 0%, rgba(147,51,234,0.16) 45%, rgba(2,6,23,0.99) 100%)',
    cardBorder: 'border-cyan-400/70',
    accentText: 'text-cyan-300',
    glow: 'shadow-[0_0_40px_rgba(34,211,238,0.26)]',
    badgeBg: 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200',
  },
  obsidian: {
    bg: 'radial-gradient(circle at 50% 12%, rgba(148,163,184,0.16) 0%, rgba(15,23,42,0.94) 55%, rgba(2,6,23,1) 100%)',
    cardBorder: 'border-slate-500/60',
    accentText: 'text-slate-200',
    glow: 'shadow-[0_0_36px_rgba(148,163,184,0.18)]',
    badgeBg: 'bg-slate-800 border-slate-500/50 text-slate-200',
  },
  'royal-gold': {
    bg: 'radial-gradient(circle at 50% 14%, rgba(251,191,36,0.22) 0%, rgba(120,53,15,0.22) 48%, rgba(8,6,4,0.99) 100%)',
    cardBorder: 'border-amber-400/75',
    accentText: 'text-amber-300',
    glow: 'shadow-[0_0_40px_rgba(251,191,36,0.24)]',
    badgeBg: 'bg-amber-500/20 border-amber-400/60 text-amber-200',
  },
  emerald: {
    bg: 'radial-gradient(circle at 50% 15%, rgba(16,185,129,0.22) 0%, rgba(6,78,59,0.22) 48%, rgba(2,12,10,0.99) 100%)',
    cardBorder: 'border-emerald-400/70',
    accentText: 'text-emerald-300',
    glow: 'shadow-[0_0_40px_rgba(16,185,129,0.24)]',
    badgeBg: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
  },
  crimson: {
    bg: 'radial-gradient(circle at 50% 15%, rgba(244,63,94,0.22) 0%, rgba(136,19,55,0.2) 48%, rgba(10,3,8,0.99) 100%)',
    cardBorder: 'border-rose-400/70',
    accentText: 'text-rose-300',
    glow: 'shadow-[0_0_40px_rgba(244,63,94,0.24)]',
    badgeBg: 'bg-rose-500/20 border-rose-400/60 text-rose-200',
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
  // Hydrate backup credentials from localStorage immediately so biometrics work even before Firestore finishes loading
  const storedCreds = useMemo(() => loadStoredBiometricCredentials(), []);
  const storedFace = useMemo(() => loadStoredFaceEnrollment(), []);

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

  const initialTab: LockTab =
    settings.appLockMethod === 'biometric' && settings.appLockBiometricsAllowed !== false
      ? 'biometric'
      : settings.appLockMethod || (isBiometricEnrolled ? 'biometric' : 'pin');

  const [activeTab, setActiveTab] = useState<LockTab>(initialTab);
  const [enteredPin, setEnteredPin] = useState('');
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Live Clock State
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (settings.appLockShowClock === false) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [settings.appLockShowClock]);

  // Scrambled PIN Keypad
  const [keypadDigits, setKeypadDigits] = useState<string[]>(() =>
    settings.appLockScrambleKeypad ? shuffleDigits() : ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  );
  useEffect(() => {
    setKeypadDigits(
      settings.appLockScrambleKeypad ? shuffleDigits() : ['1', '2', '3', '4', '5', '6', '7', '8', '9']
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
  const [patternSelected, setPatternSelected] = useState<number[]>([]);
  const patternSvgRef = useRef<SVGSVGElement | null>(null);

  // Real Hardware Biometric (WebAuthn) State
  const [isBioSupported, setIsBioSupported] = useState<boolean | null>(null);
  const [isScanningBio, setIsScanningBio] = useState(false);
  const [bioStatusMsg, setBioStatusMsg] = useState<string>('');
  const bioPromptedForOpenRef = useRef(false);

  // Real Camera Face Recognition State
  const [isFaceCameraActive, setIsFaceCameraActive] = useState(false);
  const [faceMatchScore, setFaceMatchScore] = useState<number>(0);
  const [isAnalyzingFace, setIsAnalyzingFace] = useState(false);
  const [faceErrorMsg, setFaceErrorMsg] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const faceAnalysisIntervalRef = useRef<number | null>(null);

  // Emergency Security Question State
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [securityAnswerInput, setSecurityAnswerInput] = useState('');

  const targetPin = settings.appLockPin || '1234';
  const targetPattern = settings.appLockPattern || [0, 1, 2, 4, 6, 7, 8];
  const theme = THEME_CONFIG[settings.appLockTheme || 'aurora'] || THEME_CONFIG.aurora;

  const faceSensitivityThreshold =
    settings.appLockFaceSensitivity === 'ultra'
      ? 90
      : settings.appLockFaceSensitivity === 'high'
      ? 85
      : 78;

  const playSecurityBeep = useCallback(
    (freq = 540, type: OscillatorType = 'sine', duration = 0.06) => {
      if (settings.appLockSoundEnabled === false) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (
            window as unknown as {
              webkitAudioContext: typeof AudioContext;
            }
          ).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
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
    setIsFaceCameraActive(false);
  }, []);

  const triggerSuccessUnlock = useCallback(
    (method: 'biometric' | 'face' | 'pin' | 'pattern' | 'security_question') => {
      setIsSuccess(true);
      setIsError(false);
      setFailedAttempts(0);
      playSecurityBeep(880, 'triangle', 0.12);
      setTimeout(() => playSecurityBeep(1140, 'triangle', 0.18), 80);
      vibrateDevice([35, 30, 55]);
      appendAppLockAuditLog({
        method,
        success: true,
        detail:
          method === 'biometric'
            ? 'تم الفتح عبر مستشعر البصمة الفيزيائي'
            : method === 'face'
            ? 'تم الفتح عبر بصمة الوجه'
            : method === 'pin'
            ? 'تم الفتح عبر رمز PIN'
            : method === 'pattern'
            ? 'تم الفتح عبر النمط'
            : 'تم الفتح عبر سؤال الأمان',
      });
      stopCameraStream();

      setTimeout(() => {
        onUnlock();
        onToast?.('تم التحقق بنجاح وإلغاء قفل التطبيق');
      }, 380);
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
      playSecurityBeep(220, 'sawtooth', 0.2);
      vibrateDevice([80, 50, 80]);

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
      }, 1800);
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

  // Check hardware biometric platform support on mount
  useEffect(() => {
    void isPlatformAuthenticatorAvailable().then((supported) => {
      setIsBioSupported(supported);
    });
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // =========================================================================
  // REAL HARDWARE BIOMETRICS (ALWAYS REQUIRES SENSOR TOUCH EVERY UNLOCK)
  // =========================================================================
  const handleStartRealBiometricScan = useCallback(async () => {
    if (isScanningBio || lockoutSecondsLeft > 0 || isSuccess) return;
    if (!isBiometricEnrolled) {
      setBioStatusMsg('لم يتم تسجيل بصمة بعد — اضغط زر تسجيل بصمتك بالأسفل');
      return;
    }

    setIsScanningBio(true);
    setBioStatusMsg('المس مستشعر البصمة الآن بإصبعك المسجل...');
    playSecurityBeep(520, 'sine', 0.1);

    try {
      const credIds = effectiveBiometricCreds.map((c) => c.rawId || c.id).filter(Boolean);
      const verified = await verifyBiometricCredential(credIds);

      if (verified) {
        setBioStatusMsg('تمت مطابقة البصمة بنجاح عبر المستشعر');
        triggerSuccessUnlock('biometric');
      } else {
        setBioStatusMsg('فشلت مطابقة البصمة، المس المستشعر بالإصبع الصحيح');
        void triggerError('البصمة غير متطابقة مع الإصبع المسجل', 'biometric');
      }
    } catch (err) {
      const classified = classifyBiometricError(err);
      setBioStatusMsg(classified.message);
      if (classified.code !== 'cancelled') {
        void triggerError(classified.message, 'biometric');
      } else {
        vibrateDevice([40, 40]);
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

  // Auto-trigger real hardware fingerprint prompt every time the lock screen opens on the biometric tab
  useEffect(() => {
    if (
      activeTab === 'biometric' &&
      settings.appLockAutoPromptBiometric !== false &&
      settings.appLockBiometricsAllowed !== false &&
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
    handleStartRealBiometricScan,
    isBiometricEnrolled,
    lockoutSecondsLeft,
    settings.appLockAutoPromptBiometric,
    settings.appLockBiometricsAllowed,
  ]);

  const handleQuickEnrollFingerprint = async () => {
    if (lockoutSecondsLeft > 0) return;
    try {
      setIsScanningBio(true);
      setBioStatusMsg('المس المستشعر بإصبعك لتسجيله كبصمة رئيسية...');
      const label = `بصمة ${effectiveBiometricCreds.length + 1}`;
      const res = await registerBiometricCredential(
        settings.userName || 'assem-user',
        label
      );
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

        setBioStatusMsg('تم تسجيل بصمة إصبعك الحقيقية بنجاح! المس المستشعر الآن لفتح التطبيق');
        onToast?.('تم تسجيل بصمة إصبعك الحقيقية بنجاح بالمستشعر');
        playSecurityBeep(880, 'sine', 0.15);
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
  // CAMERA-BASED FACE RECOGNITION
  // =========================================================================
  const startFaceRecognitionCamera = useCallback(async () => {
    stopCameraStream();
    setFaceErrorMsg('');
    setIsAnalyzingFace(false);
    setFaceMatchScore(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 360 },
          height: { ideal: 360 },
        },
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
          if (analysis && effectiveFaceDescriptor) {
            const similarity = compareFaceDescriptors(
              analysis.descriptor,
              effectiveFaceDescriptor
            );
            setFaceMatchScore(similarity);

            if (similarity >= faceSensitivityThreshold) {
              if (faceAnalysisIntervalRef.current) {
                window.clearInterval(faceAnalysisIntervalRef.current);
                faceAnalysisIntervalRef.current = null;
              }
              triggerSuccessUnlock('face');
            }
          }
        }, 320);
      }
    } catch {
      setFaceErrorMsg('تعذر الوصول إلى الكاميرا. يرجى منح إذن الكاميرا لمسح الوجه');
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

  const handleQuickEnrollFace = () => {
    if (!videoRef.current || videoRef.current.readyState < 2) {
      void triggerError('انتظر حتى تظهر الكاميرا بوضوح أمام وجهك', 'face');
      return;
    }

    const analysis = extractFaceDescriptorFromMedia(videoRef.current);
    if (!analysis || analysis.brightness < 20) {
      void triggerError('الإضاءة ضعيفة جداً، يرجى التوجه نحو مصدر إضاءة مناسب', 'face');
      return;
    }

    saveStoredFaceEnrollment({
      enrolled: true,
      snapshot: analysis.snapshotUrl,
      descriptor: analysis.descriptor,
    });
    onUpdateSettings?.({
      appLockFaceEnrolled: true,
      appLockFaceSnapshot: analysis.snapshotUrl,
      appLockFaceDescriptor: analysis.descriptor,
    });

    onToast?.('تم تسجيل وحفظ بصمة وجهك الحقيقية بنجاح!');
    playSecurityBeep(880, 'sine', 0.15);

    setTimeout(() => {
      void startFaceRecognitionCamera();
    }, 350);
  };

  // =========================================================================
  // PIN PAD LOGIC
  // =========================================================================
  const handlePinDigit = (digit: string) => {
    if (lockoutSecondsLeft > 0 || enteredPin.length >= 6) return;
    playSecurityBeep(620);
    vibrateDevice(14);
    const next = enteredPin + digit;
    setEnteredPin(next);

    if (next.length === targetPin.length) {
      if (next === targetPin) {
        triggerSuccessUnlock('pin');
      } else {
        setTimeout(() => {
          void triggerError('رمز المرور غير صحيح', 'pin');
          setEnteredPin('');
        }, 160);
      }
    }
  };

  const handlePinBackspace = () => {
    playSecurityBeep(420);
    setEnteredPin((prev) => prev.slice(0, -1));
  };

  const handlePinClear = () => {
    playSecurityBeep(360);
    setEnteredPin('');
  };

  // =========================================================================
  // PATTERN LOCK LOGIC
  // =========================================================================
  const patternNodes = [
    { id: 0, x: 50, y: 50 },
    { id: 1, x: 150, y: 50 },
    { id: 2, x: 250, y: 50 },
    { id: 3, x: 50, y: 150 },
    { id: 4, x: 150, y: 150 },
    { id: 5, x: 250, y: 150 },
    { id: 6, x: 50, y: 250 },
    { id: 7, x: 150, y: 250 },
    { id: 8, x: 250, y: 250 },
  ];

  const handleNodeSelect = (nodeId: number) => {
    if (lockoutSecondsLeft > 0 || patternSelected.includes(nodeId)) return;
    playSecurityBeep(700 + nodeId * 40);
    vibrateDevice(16);
    setPatternSelected((prev) => [...prev, nodeId]);
  };

  const verifyPattern = () => {
    if (lockoutSecondsLeft > 0) return;
    if (patternSelected.length < 3) {
      void triggerError('النمط قصير جداً (اختر 3 نقاط على الأقل)', 'pattern');
      setPatternSelected([]);
      return;
    }
    const isMatch =
      patternSelected.length === targetPattern.length &&
      patternSelected.every((val, idx) => val === targetPattern[idx]);

    if (isMatch) {
      triggerSuccessUnlock('pattern');
    } else {
      void triggerError('النمط غير متطابق', 'pattern');
      setTimeout(() => setPatternSelected([]), 380);
    }
  };

  // =========================================================================
  // EMERGENCY SECURITY QUESTION UNLOCK (NO HARDCODED BYPASS!)
  // =========================================================================
  const handleVerifySecurityQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSecondsLeft > 0) return;
    const cleanAnswer = securityAnswerInput.trim().toLowerCase();
    const targetAnswer = (settings.appLockSecurityAnswer || '').trim().toLowerCase();

    if (!targetAnswer) {
      void triggerError('لم يتم ضبط إجابة أمان بعد في الإعدادات', 'security_question');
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

  const timeString = now.toLocaleTimeString('ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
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
    if (tab === 'pin') setEnteredPin('');
    if (tab === 'pattern') setPatternSelected([]);
    if (tab === 'biometric') {
      bioPromptedForOpenRef.current = false;
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-950/98 backdrop-blur-2xl p-4 select-none overflow-y-auto cosmic-scroll"
      style={{ backgroundImage: theme.bg }}
    >
      <div
        className={`w-full max-w-sm rounded-3xl border-2 p-5 sm:p-6 flex flex-col items-center gap-3.5 transition-all duration-300 relative bg-slate-900/88 ${
          isError
            ? 'border-rose-500 shadow-[0_0_38px_rgba(244,63,94,0.65)] animate-shake'
            : isSuccess
            ? 'border-emerald-400 shadow-[0_0_44px_rgba(52,211,153,0.65)]'
            : `${theme.cardBorder} ${theme.glow}`
        }`}
      >
        {/* Live Clock & Greeting Header */}
        {settings.appLockShowClock !== false && (
          <div className="text-center space-y-0.5 pt-0.5">
            <div className="font-display font-black text-3xl sm:text-4xl text-white tracking-wider tabular-nums drop-shadow-[0_0_16px_rgba(255,255,255,0.25)]">
              {timeString}
            </div>
            <p className={`text-[11px] font-bold ${theme.accentText}`}>{dateString}</p>
          </div>
        )}

        {/* Brand & Personalized Greeting */}
        <div className="flex flex-col items-center gap-1.5 text-center">
          <div className="relative">
            <AssemEmblemA3D size="md" shape="circle" flashPulse />
            <div
              className={`absolute -bottom-1 -left-1 p-1 rounded-full bg-slate-950 border ${theme.cardBorder} ${theme.accentText}`}
            >
              <Lock className="w-3.5 h-3.5" />
            </div>
          </div>

          <div>
            <h2 className="font-display font-black text-base text-white">
              {settings.appLockGreetingText?.trim() || `أهلاً بك يا ${settings.userName || 'عاصم'}`}
            </h2>
            {settings.appLockCustomQuote?.trim() && (
              <p className="text-[11px] text-sky-200/80 line-clamp-2 max-w-[260px] mt-0.5">
                «{settings.appLockCustomQuote.trim()}»
              </p>
            )}
          </div>
        </div>

        {/* Cooldown Lockout Banner */}
        {lockoutSecondsLeft > 0 && (
          <div className="w-full rounded-2xl border border-rose-400/70 bg-rose-950/75 p-3 flex items-center justify-center gap-2 text-rose-200 text-xs font-bold">
            <Timer className="w-4 h-4 text-rose-300 animate-spin" />
            <span>
              تم تجميد المحاولات مؤقتاً — انتظر {lockoutSecondsLeft} ثانية
            </span>
          </div>
        )}

        {/* Security Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-950/80 border border-white/10 w-full justify-center">
          {(
            [
              ['biometric', 'البصمة', Fingerprint],
              ['face', 'الوجه', ScanFace],
              ['pin', 'PIN', KeyRound],
              ['pattern', 'النمط', Grid3X3],
            ] as const
          ).map(([tabId, label, Icon]) => {
            if (
              (tabId === 'biometric' || tabId === 'face') &&
              settings.appLockBiometricsAllowed === false
            ) {
              return null;
            }
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleSelectTab(tabId)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? `${theme.badgeBg} border shadow-sm`
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. REAL HARDWARE BIOMETRICS TAB */}
        {activeTab === 'biometric' && (
          <div className="w-full flex flex-col items-center gap-3.5 py-1 text-center">
            <button
              type="button"
              onClick={() => void handleStartRealBiometricScan()}
              disabled={isScanningBio || lockoutSecondsLeft > 0}
              className={`relative w-32 h-32 rounded-full border-2 bg-slate-950/90 flex items-center justify-center cursor-pointer group transition-all active:scale-95 ${
                isScanningBio
                  ? 'border-amber-400 shadow-[0_0_36px_rgba(251,191,36,0.55)]'
                  : isBiometricEnrolled
                  ? 'border-emerald-400/85 shadow-[0_0_28px_rgba(52,211,153,0.35)] hover:border-emerald-300'
                  : 'border-cyan-400/55 shadow-[0_0_24px_rgba(34,211,238,0.25)] hover:border-cyan-300'
              }`}
              aria-label="لمس مستشعر البصمة"
            >
              {/* Animated breathing rings */}
              {!isScanningBio && isBiometricEnrolled && (
                <span className="absolute inset-0 rounded-full border border-emerald-400/40 animate-ping" />
              )}
              <Fingerprint
                className={`w-16 h-16 transition-colors ${
                  isScanningBio
                    ? 'text-amber-300 animate-pulse'
                    : isBiometricEnrolled
                    ? 'text-emerald-400 group-hover:text-emerald-300'
                    : 'text-cyan-400 group-hover:text-cyan-300'
                }`}
              />
              {isScanningBio && (
                <div className="absolute inset-x-3 top-0 h-1.5 bg-gradient-to-r from-cyan-400 via-amber-300 to-cyan-400 rounded-full shadow-[0_0_14px_#fde047] animate-bounce" />
              )}
            </button>

            <div className="space-y-1">
              <p className="text-xs font-bold text-white">
                {bioStatusMsg ||
                  (isBiometricEnrolled
                    ? 'المس مستشعر البصمة بإصبعك المضبوط لفتح التطبيق'
                    : 'لم يتم تسجيل بصمة لهذا الجهاز بعد')}
              </p>
              <p className="text-[11px] text-slate-300">
                {isBioSupported === false
                  ? 'هذا المتصفح لا يدعم المستشعر الفيزيائي، استخدم الوجه أو رمز PIN'
                  : isBiometricEnrolled
                  ? `عدد البصمات المسجلة: ${effectiveBiometricCreds.length} • يُطلب لمس المستشعر في كل مرة`
                  : 'سجّل إصبعك الآن لفتح القفل بلمسة مستشعر حقيقية في كل دخول'}
              </p>
            </div>

            <div className="flex flex-col gap-2 w-full max-w-[260px]">
              {isBiometricEnrolled ? (
                <button
                  type="button"
                  onClick={() => void handleStartRealBiometricScan()}
                  disabled={isScanningBio || lockoutSecondsLeft > 0}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-display font-black flex items-center justify-center gap-2 cursor-pointer shadow-md hover:brightness-110 disabled:opacity-60"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>
                    {isScanningBio ? 'بانتظار لمس المستشعر...' : 'لمس المستشعر والتحقق الآن'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleQuickEnrollFingerprint()}
                  disabled={isScanningBio || lockoutSecondsLeft > 0}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 text-xs font-display font-black flex items-center justify-center gap-2 cursor-pointer shadow-md hover:brightness-110 disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>تسجيل بصمتك الحقيقية الآن بالمستشعر</span>
                </button>
              )}

              {isBiometricEnrolled && (
                <button
                  type="button"
                  onClick={() => void handleQuickEnrollFingerprint()}
                  className="text-[11px] text-cyan-300 hover:text-amber-300 cursor-pointer text-center"
                >
                  + إضافة بصمة إصبع إضافية أو إعادة التسجيل
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2. REAL CAMERA-BASED FACE RECOGNITION TAB */}
        {activeTab === 'face' && (
          <div className="w-full flex flex-col items-center gap-3 py-1 text-center">
            <div className="relative w-44 h-44 rounded-3xl border-2 border-cyan-400/70 bg-black overflow-hidden shadow-[0_0_30px_rgba(34,211,238,0.35)] flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="w-full h-full object-cover transform -scale-x-100"
              />
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-amber-300" />
                <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-amber-300" />
                <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-amber-300" />
                <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-amber-300" />
                <div className="absolute inset-5 rounded-full border border-dashed border-cyan-400/60 animate-pulse" />
                {isAnalyzingFace && (
                  <div className="absolute inset-x-2 top-0 h-1 bg-cyan-400 rounded-full shadow-[0_0_12px_#22d3ee] animate-bounce" />
                )}
              </div>

              {!isFaceCameraActive && (
                <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center p-3 gap-2">
                  <Camera className="w-8 h-8 text-cyan-400 animate-pulse" />
                  <p className="text-[11px] text-slate-200">
                    {faceErrorMsg || 'جاري تشغيل الكاميرا الأمامية لمسح الوجه...'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void startFaceRecognitionCamera()}
                    className="px-3 py-1 rounded-lg bg-cyan-500/25 border border-cyan-400 text-xs font-bold text-white cursor-pointer"
                  >
                    إعادة محاولة فتح الكاميرا
                  </button>
                </div>
              )}
            </div>

            {isFaceEnrolled && (
              <div className="w-full max-w-[240px] space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-300">مطابقة الملامح الحية:</span>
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

            <p className="text-xs font-bold text-white">
              {isFaceEnrolled
                ? faceMatchScore >= faceSensitivityThreshold
                  ? 'تم التعرف على الوجه المسجل بنجاح!'
                  : 'انظر مباشرة إلى الكاميرا لمطابقة ملامح وجهك'
                : 'لم يتم حفظ بصمة وجه بعد'}
            </p>

            {!isFaceEnrolled ? (
              <button
                type="button"
                onClick={handleQuickEnrollFace}
                disabled={!isFaceCameraActive}
                className="w-full max-w-[240px] py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 text-xs font-display font-black flex items-center justify-center gap-2 cursor-pointer shadow-md hover:brightness-110 disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                <span>التقاط وحفظ بصمة وجهي الآن</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleQuickEnrollFace}
                disabled={!isFaceCameraActive}
                className="text-[11px] text-cyan-300 hover:text-amber-300 cursor-pointer"
              >
                إعادة التقاط وتحديث بصمة الوجه بالكاميرا
              </button>
            )}
          </div>
        )}

        {/* 3. PIN TAB */}
        {activeTab === 'pin' && (
          <div className="w-full flex flex-col items-center gap-3.5">
            <div className="flex items-center gap-3 my-1">
              {Array.from({ length: targetPin.length }).map((_, idx) => {
                const filled = idx < enteredPin.length;
                return (
                  <div
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                      isError
                        ? 'bg-rose-500 border-rose-300 scale-110 shadow-[0_0_10px_#f43f5e]'
                        : isSuccess
                        ? 'bg-emerald-400 border-emerald-300 scale-110 shadow-[0_0_12px_#34d399]'
                        : filled
                        ? 'bg-cyan-400 border-cyan-300 scale-110 shadow-[0_0_12px_#22d3ee]'
                        : 'border-white/30 bg-transparent'
                    }`}
                  />
                );
              })}
            </div>

            {errorMessage && (
              <p className="text-xs font-bold text-rose-300 animate-pulse text-center">
                {errorMessage}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2.5 w-full max-w-[260px]" dir="ltr">
              {keypadDigits.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={lockoutSecondsLeft > 0}
                  onClick={() => handlePinDigit(digit)}
                  className="w-full h-12 rounded-2xl bg-slate-950/80 hover:bg-cyan-500/25 border border-white/15 hover:border-cyan-400 text-white font-display font-extrabold text-lg flex items-center justify-center cursor-pointer transition-transform active:scale-90 disabled:opacity-40"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                onClick={handlePinClear}
                className="w-full h-12 rounded-2xl bg-slate-950/60 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white text-xs font-bold flex items-center justify-center cursor-pointer active:scale-90"
              >
                مسح
              </button>

              <button
                type="button"
                disabled={lockoutSecondsLeft > 0}
                onClick={() => handlePinDigit('0')}
                className="w-full h-12 rounded-2xl bg-slate-950/80 hover:bg-cyan-500/25 border border-white/15 hover:border-cyan-400 text-white font-display font-extrabold text-lg flex items-center justify-center cursor-pointer transition-transform active:scale-90 disabled:opacity-40"
              >
                0
              </button>

              <button
                type="button"
                onClick={handlePinBackspace}
                className="w-full h-12 rounded-2xl bg-slate-950/60 hover:bg-rose-500/25 border border-white/10 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer active:scale-90"
                title="حذف"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* 4. PATTERN TAB */}
        {activeTab === 'pattern' && (
          <div className="w-full flex flex-col items-center gap-3">
            <p className="text-xs text-sky-200">
              {settings.appLockInvisiblePattern
                ? 'وضع النمط المخفي مفعّل — ارسم نمطك ثم اضغط تأكيد'
                : 'ارسم النمط المسجل ثم انقر «تأكيد»'}
            </p>

            <div className="relative w-[240px] h-[240px] p-2 rounded-3xl bg-slate-950/80 border border-cyan-400/40 flex items-center justify-center shadow-inner">
              <svg ref={patternSvgRef} viewBox="0 0 300 300" className="w-full h-full">
                {!settings.appLockInvisiblePattern &&
                  patternSelected.map((nodeId, idx) => {
                    if (idx === 0) return null;
                    const prevId = patternSelected[idx - 1];
                    const p1 = patternNodes[prevId];
                    const p2 = patternNodes[nodeId];
                    return (
                      <line
                        key={`${prevId}-${nodeId}`}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={isError ? '#f43f5e' : isSuccess ? '#34d399' : '#22d3ee'}
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                    );
                  })}

                {patternNodes.map((node) => {
                  const isSel =
                    !settings.appLockInvisiblePattern && patternSelected.includes(node.id);
                  return (
                    <g
                      key={node.id}
                      onClick={() => handleNodeSelect(node.id)}
                      className="cursor-pointer"
                    >
                      <circle cx={node.x} cy={node.y} r="26" fill="transparent" />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="18"
                        className="transition-all"
                        fill={isSel ? 'rgba(34,211,238,0.25)' : 'rgba(255,255,255,0.05)'}
                        stroke={
                          isSel
                            ? isError
                              ? '#f43f5e'
                              : isSuccess
                              ? '#34d399'
                              : '#22d3ee'
                            : 'rgba(255,255,255,0.25)'
                        }
                        strokeWidth={isSel ? '3' : '1.5'}
                      />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="6"
                        fill={
                          isSel
                            ? isError
                              ? '#f43f5e'
                              : isSuccess
                              ? '#34d399'
                              : '#22d3ee'
                            : '#94a3b8'
                        }
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {errorMessage && (
              <p className="text-xs font-bold text-rose-300 animate-pulse">{errorMessage}</p>
            )}

            <div className="flex items-center gap-2 w-full max-w-[240px]">
              <button
                type="button"
                onClick={() => setPatternSelected([])}
                className="flex-1 py-2 rounded-xl bg-slate-950 border border-white/15 text-slate-300 text-xs font-bold hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة رسم</span>
              </button>

              <button
                type="button"
                onClick={verifyPattern}
                disabled={patternSelected.length === 0 || lockoutSecondsLeft > 0}
                className="flex-1 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 text-xs font-black hover:brightness-110 cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1 shadow-md"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تأكيد النمط</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-white/10 w-full flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <Shield className={`w-3.5 h-3.5 ${theme.accentText}`} />
            <span>
              {failedAttempts > 0
                ? `المحاولات: ${failedAttempts}/${maxAttempts}`
                : 'حماية حيوية نشطة'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setSecurityModalOpen(true)}
            className={`${theme.accentText} hover:text-amber-300 font-bold cursor-pointer flex items-center gap-1`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>سؤال الأمان</span>
          </button>
        </div>

        {/* Emergency Security Question Modal */}
        {securityModalOpen && (
          <div
            dir="rtl"
            className="absolute inset-0 z-30 rounded-3xl bg-slate-950/98 backdrop-blur-xl p-5 flex flex-col justify-between"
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
              <div className="rounded-xl bg-slate-900/90 border border-cyan-400/40 p-3 space-y-1">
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
                <p className="text-[11px] font-bold text-rose-300 animate-pulse">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 text-xs font-black hover:brightness-110 cursor-pointer shadow-md"
              >
                التحقق وإلغاء القفل
              </button>
            </form>

            <div className="pt-2 border-t border-white/10 text-center text-[10.5px] text-slate-400">
              يُقبل فقط الجواب السري الحقيقي الذي قمت بضبطه في إعدادات القفل.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
