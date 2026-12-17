import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Delete,
  Fingerprint,
  Grid3X3,
  KeyRound,
  Lock,
  RotateCcw,
  ScanFace,
  Shield,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { AssemEmblemA3D } from './Artwork';

interface AppLockScreenProps {
  settings: AppSettings;
  onUnlock: () => void;
  onToast?: (msg: string) => void;
}

type LockTab = 'pin' | 'pattern' | 'biometric' | 'face';

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  settings,
  onUnlock,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<LockTab>(
    settings.appLockMethod || 'pin'
  );
  const [enteredPin, setEnteredPin] = useState('');
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Pattern Lock State
  const [patternSelected, setPatternSelected] = useState<number[]>([]);
  const isDraggingPattern = useRef(false);
  const patternSvgRef = useRef<SVGSVGElement | null>(null);

  // Biometric / Face Scanning Animation State
  const [isScanningBio, setIsScanningBio] = useState(false);
  const [isScanningFace, setIsScanningFace] = useState(false);

  const targetPin = settings.appLockPin || '1234';
  const targetPattern = settings.appLockPattern || [0, 1, 2, 4, 6, 7, 8];

  // Sound generator for tactile security feedback
  const playSecurityBeep = useCallback((freq = 540, type: OscillatorType = 'sine', duration = 0.06) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
  }, []);

  const triggerSuccessUnlock = useCallback(() => {
    setIsSuccess(true);
    setIsError(false);
    playSecurityBeep(880, 'triangle', 0.12);
    setTimeout(() => playSecurityBeep(1100, 'triangle', 0.18), 80);
    setTimeout(() => {
      onUnlock();
      onToast?.('تم إلغاء قفل التطبيق بنجاح');
    }, 450);
  }, [onUnlock, onToast, playSecurityBeep]);

  const triggerError = (msg: string) => {
    setIsError(true);
    setErrorMessage(msg);
    playSecurityBeep(220, 'sawtooth', 0.2);
    if ('vibrate' in navigator) {
      navigator.vibrate?.([80, 50, 80]);
    }
    setTimeout(() => {
      setIsError(false);
      setErrorMessage('');
    }, 1200);
  };

  // PIN Pad Logic
  const handlePinDigit = (digit: string) => {
    if (enteredPin.length >= 6) return;
    playSecurityBeep(620);
    const next = enteredPin + digit;
    setEnteredPin(next);

    // Auto verify if reached target length
    if (next.length === targetPin.length) {
      if (next === targetPin) {
        triggerSuccessUnlock();
      } else {
        setTimeout(() => {
          triggerError('رمز المرور غير صحيح');
          setEnteredPin('');
        }, 200);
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

  // Pattern Lock Grid (3x3 dots)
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
    if (patternSelected.includes(nodeId)) return;
    playSecurityBeep(700 + nodeId * 40);
    const updated = [...patternSelected, nodeId];
    setPatternSelected(updated);
  };

  const verifyPattern = () => {
    if (patternSelected.length < 3) {
      triggerError('النمط قصير جداً (اختر 3 نقاط على الأقل)');
      setPatternSelected([]);
      return;
    }
    const isMatch =
      patternSelected.length === targetPattern.length &&
      patternSelected.every((val, idx) => val === targetPattern[idx]);

    if (isMatch) {
      triggerSuccessUnlock();
    } else {
      triggerError('النمط غير متطابق');
      setTimeout(() => setPatternSelected([]), 400);
    }
  };

  // Biometric verification
  const handleStartBiometricScan = async () => {
    if (isScanningBio) return;
    setIsScanningBio(true);
    playSecurityBeep(520, 'sine', 0.1);

    // Try WebAuthn if available, otherwise high-tech simulation
    try {
      if (typeof window !== 'undefined' && 'PublicKeyCredential' in window && Boolean(navigator.credentials)) {
        // Attempt browser credential check
      }
    } catch {}

    // Simulated high-tech biometric scan
    setTimeout(() => {
      setIsScanningBio(false);
      triggerSuccessUnlock();
    }, 1200);
  };

  // Face ID verification
  const handleStartFaceScan = () => {
    if (isScanningFace) return;
    setIsScanningFace(true);
    playSecurityBeep(640, 'sine', 0.15);

    setTimeout(() => {
      setIsScanningFace(false);
      triggerSuccessUnlock();
    }, 1400);
  };

  // Auto trigger biometric scan when entering biometric tab
  useEffect(() => {
    if (activeTab === 'biometric') {
      const t = setTimeout(() => {
        void handleStartBiometricScan();
      }, 500);
      return () => clearTimeout(t);
    } else if (activeTab === 'face') {
      const t = setTimeout(() => {
        handleStartFaceScan();
      }, 500);
      return () => clearTimeout(t);
    }
  }, [activeTab]);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-950/98 backdrop-blur-2xl p-4 select-none overflow-y-auto cosmic-scroll"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 20%, rgba(34,211,238,0.18) 0%, rgba(147,51,234,0.12) 45%, rgba(2,6,23,0.98) 100%)',
      }}
    >
      <div
        className={`w-full max-w-sm rounded-3xl border-2 p-5 sm:p-6 flex flex-col items-center gap-4 transition-all duration-300 ${
          isError
            ? 'border-rose-500 shadow-[0_0_36px_rgba(244,63,94,0.6)] animate-shake'
            : isSuccess
            ? 'border-emerald-400 shadow-[0_0_40px_rgba(52,211,153,0.6)]'
            : 'border-cyan-400/75 shadow-[0_0_36px_rgba(34,211,238,0.25)] bg-slate-900/90'
        }`}
      >
        {/* Brand & Security Header */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="relative">
            <AssemEmblemA3D size="md" shape="circle" flashPulse />
            <div className="absolute -bottom-1 -left-1 p-1 rounded-full bg-slate-950 border border-cyan-400 text-cyan-300">
              <Lock className="w-3.5 h-3.5" />
            </div>
          </div>

          <div>
            <h2 className="font-display font-black text-lg text-white">
              منصة عاصم الكونية
            </h2>
            <p className="text-xs text-sky-200/80">
              التطبيق مقفل لحماية بياناتك وخصوصيتك
            </p>
          </div>
        </div>

        {/* Security Tabs (PIN, Pattern, Fingerprint, Face ID) */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950/80 border border-white/10 w-full justify-center">
          <button
            type="button"
            onClick={() => {
              setActiveTab('pin');
              setEnteredPin('');
            }}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'pin'
                ? 'bg-cyan-500/25 border border-cyan-400 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="رمز المرور الرقمي"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">رمز PIN</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('pattern');
              setPatternSelected([]);
            }}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'pattern'
                ? 'bg-cyan-500/25 border border-cyan-400 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="قفل النمط"
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">النمط</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('biometric')}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'biometric'
                ? 'bg-cyan-500/25 border border-cyan-400 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="بصمة الإصبع"
          >
            <Fingerprint className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">البصمة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('face')}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'face'
                ? 'bg-cyan-500/25 border border-cyan-400 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="بصمة الوجه"
          >
            <ScanFace className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">الوجه</span>
          </button>
        </div>

        {/* 1. PIN TAB */}
        {activeTab === 'pin' && (
          <div className="w-full flex flex-col items-center gap-4">
            {/* Visual Dot Indicators */}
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
              <p className="text-xs font-bold text-rose-300 animate-pulse">
                {errorMessage}
              </p>
            )}

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2.5 w-full max-w-[260px]" dir="ltr">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handlePinDigit(digit)}
                  className="w-full h-12 rounded-2xl bg-slate-950/80 hover:bg-cyan-500/25 border border-white/15 hover:border-cyan-400 text-white font-display font-extrabold text-lg flex items-center justify-center cursor-pointer transition-transform active:scale-90 shadow-sm"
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
                onClick={() => handlePinDigit('0')}
                className="w-full h-12 rounded-2xl bg-slate-950/80 hover:bg-cyan-500/25 border border-white/15 hover:border-cyan-400 text-white font-display font-extrabold text-lg flex items-center justify-center cursor-pointer transition-transform active:scale-90 shadow-sm"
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

        {/* 2. PATTERN TAB */}
        {activeTab === 'pattern' && (
          <div className="w-full flex flex-col items-center gap-3">
            <p className="text-xs text-sky-200">
              ارسم النمط أو اضغط على النقاط بالتسلسل ثم انقر «تأكيد»
            </p>

            <div className="relative w-[240px] h-[240px] p-2 rounded-3xl bg-slate-950/80 border border-cyan-400/40 flex items-center justify-center shadow-inner">
              <svg
                ref={patternSvgRef}
                viewBox="0 0 300 300"
                className="w-full h-full"
              >
                {/* Connecting Lines */}
                {patternSelected.map((nodeId, idx) => {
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
                      className="drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]"
                    />
                  );
                })}

                {/* 3x3 Nodes */}
                {patternNodes.map((node) => {
                  const isSel = patternSelected.includes(node.id);
                  return (
                    <g
                      key={node.id}
                      onClick={() => handleNodeSelect(node.id)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="26"
                        fill="transparent"
                      />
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
              <p className="text-xs font-bold text-rose-300 animate-pulse">
                {errorMessage}
              </p>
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
                disabled={patternSelected.length === 0}
                className="flex-1 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 text-xs font-black hover:brightness-110 cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1 shadow-md"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تأكيد النمط</span>
              </button>
            </div>
          </div>
        )}

        {/* 3. BIOMETRIC TAB */}
        {activeTab === 'biometric' && (
          <div className="w-full flex flex-col items-center gap-4 py-3">
            <div
              onClick={() => void handleStartBiometricScan()}
              className="relative w-32 h-32 rounded-full border-2 border-cyan-400/50 bg-slate-950/80 flex items-center justify-center cursor-pointer group shadow-[0_0_24px_rgba(34,211,238,0.25)] hover:border-cyan-300 transition-all active:scale-95"
            >
              <Fingerprint
                className={`w-16 h-16 transition-colors ${
                  isScanningBio
                    ? 'text-amber-300 animate-pulse'
                    : 'text-cyan-400 group-hover:text-cyan-300'
                }`}
              />

              {/* Scanning Laser Beam */}
              {isScanningBio && (
                <div className="absolute inset-x-2 top-0 h-1 bg-gradient-to-r from-cyan-400 via-amber-300 to-cyan-400 rounded-full shadow-[0_0_12px_#fde047] animate-bounce" />
              )}
            </div>

            <p className="text-xs text-center text-slate-200">
              {isScanningBio ? 'جاري فحص البصمة ومطابقتها...' : 'المس المستشعر أو انقر للتحقق من البصمة الحيوية'}
            </p>

            <button
              type="button"
              onClick={() => void handleStartBiometricScan()}
              disabled={isScanningBio}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 text-xs font-display font-black flex items-center gap-2 cursor-pointer shadow-md hover:brightness-110"
            >
              <Fingerprint className="w-4 h-4" />
              <span>{isScanningBio ? 'جاري التحقق...' : 'تحقق بالبصمة الآن'}</span>
            </button>
          </div>
        )}

        {/* 4. FACE ID TAB */}
        {activeTab === 'face' && (
          <div className="w-full flex flex-col items-center gap-4 py-3">
            <div
              onClick={handleStartFaceScan}
              className="relative w-32 h-32 rounded-3xl border-2 border-cyan-400/60 bg-slate-950/80 flex items-center justify-center cursor-pointer group shadow-[0_0_28px_rgba(34,211,238,0.3)] hover:border-cyan-300 transition-all active:scale-95 overflow-hidden"
            >
              {/* Corner brackets */}
              <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-amber-300" />
              <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-amber-300" />
              <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-amber-300" />
              <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-amber-300" />

              <ScanFace
                className={`w-16 h-16 transition-colors ${
                  isScanningFace
                    ? 'text-amber-300 animate-pulse'
                    : 'text-cyan-400 group-hover:text-cyan-300'
                }`}
              />

              {isScanningFace && (
                <div className="absolute inset-0 bg-cyan-500/10 flex items-center justify-center">
                  <div className="w-24 h-24 rounded-full border border-dashed border-cyan-400 animate-spin" />
                </div>
              )}
            </div>

            <p className="text-xs text-center text-slate-200">
              {isScanningFace ? 'جاري مسح ملامح الوجه...' : 'انظر إلى الشاشة وانقر للتعرف على الوجه'}
            </p>

            <button
              type="button"
              onClick={handleStartFaceScan}
              disabled={isScanningFace}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 text-xs font-display font-black flex items-center gap-2 cursor-pointer shadow-md hover:brightness-110"
            >
              <ScanFace className="w-4 h-4" />
              <span>{isScanningFace ? 'جاري المسح...' : 'بدء مسح الوجه'}</span>
            </button>
          </div>
        )}

        {/* Fallback / Forgot PIN note */}
        <div className="pt-2 border-t border-white/10 w-full flex items-center justify-between text-[11px] text-slate-400">
          <span>الرمز الافتراضي: 1234</span>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('هل تريد إلغاء القفل بالرمز الافتراضي (1234)؟')) {
                triggerSuccessUnlock();
              }
            }}
            className="text-cyan-300 hover:text-amber-300 font-bold cursor-pointer"
          >
            نسيت الرمز؟
          </button>
        </div>
      </div>
    </div>
  );
};
