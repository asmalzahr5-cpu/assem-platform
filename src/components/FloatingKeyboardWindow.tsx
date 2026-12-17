import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Globe,
  GripHorizontal,
  Keyboard,
  KeyboardOff,
  Minimize2,
  Move,
  RotateCcw,
  Smile,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types';

type TextFieldEl = HTMLInputElement | HTMLTextAreaElement;

const NON_KEYBOARD_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'file',
  'range',
  'color',
  'submit',
  'button',
  'reset',
  'image',
  'hidden',
]);

function isEditable(el: unknown): el is TextFieldEl {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) return !el.disabled;
  if (el instanceof HTMLInputElement) {
    const t = (el.type || 'text').toLowerCase();
    return !NON_KEYBOARD_INPUT_TYPES.has(t) && !el.disabled;
  }
  return false;
}

// Arabic Layout Keys
const ARABIC_ROW_1 = ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'];
const ARABIC_ROW_2 = ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'];
const ARABIC_ROW_3 = ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ', 'ذ'];
const ARABIC_HARAKAT = ['َ', 'ً', 'ُ', 'ٌ', 'ِ', 'ٍ', 'ْ', 'ّ', 'أ', 'إ', 'آ', 'ٱ'];

// English Layout Keys
const EN_ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const EN_ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const EN_ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

// Numbers & Symbols
const NUM_ROW_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const SYM_ROW_2 = ['!', '؟', '،', '.', ':', '؛', '@', '#', '$', '%', '&', '*'];
const SYM_ROW_3 = ['(', ')', '[', ']', '{', '}', '-', '_', '+', '=', '/', '\\'];

// Fast Emojis Row
const QUICK_EMOJIS = ['❤️', '✨', '📖', '🌟', '👏', '🔥', '🪐', '💫', '👍', '🤍', '🌙', '🖋️'];

// Shared lightweight AudioContext singleton (zero keystroke lag)
let sharedAudioCtx: AudioContext | null = null;

function playKeyClickSound(volume = 0.06) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.03);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  } catch {
    // Ignore audio context errors
  }
}

interface FloatingKeyboardWindowProps {
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onToast?: (msg: string) => void;
}

export const FloatingKeyboardWindow: React.FC<FloatingKeyboardWindowProps> = ({
  settings,
  onUpdateSettings,
  onToast,
}) => {
  const [isFieldFocused, setIsFieldFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [keyboardLang, setKeyboardLang] = useState<'ar' | 'en'>('ar');
  const [mode, setMode] = useState<'alpha' | 'num' | 'emoji'>('alpha');
  const [shiftEn, setShiftEn] = useState(false);
  const [showHarakat, setShowHarakat] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(settings?.floatingKeyboardSound ?? true);

  // Position state (draggable window)
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const draggingRef = useRef(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({
    mouseX: 0,
    mouseY: 0,
    startX: 0,
    startY: 0,
  });

  // Track the active editable element & keyboard containers
  const targetFieldRef = useRef<TextFieldEl | null>(null);
  const keyboardWrapperRef = useRef<HTMLDivElement | null>(null);
  const watermarkPillRef = useRef<HTMLDivElement | null>(null);

  // Show watermark ONLY when an editable field is focused; hide BOTH watermark & keyboard when leaving the field
  useEffect(() => {
    let blurTimer: number | null = null;

    const isInsideKeyboardUi = (node: EventTarget | null) => {
      if (!(node instanceof Node)) return false;
      return Boolean(
        keyboardWrapperRef.current?.contains(node) ||
          watermarkPillRef.current?.contains(node)
      );
    };

    const onFocusIn = (e: FocusEvent) => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      const target = e.target;
      if (isInsideKeyboardUi(target)) return;

      if (isEditable(target)) {
        targetFieldRef.current = target;
        setIsFieldFocused(true);
      } else {
        targetFieldRef.current = null;
        setIsFieldFocused(false);
        setIsOpen(false);
        setIsMinimized(false);
      }
    };

    const onFocusOut = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        const active = document.activeElement;
        if (!isEditable(active) && !isInsideKeyboardUi(active)) {
          targetFieldRef.current = null;
          setIsFieldFocused(false);
          setIsOpen(false);
          setIsMinimized(false);
        }
      }, 60);
    };

    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target;
      if (isInsideKeyboardUi(target)) return;
      if (isEditable(target)) return;
      // User tapped outside any text field & outside keyboard/watermark -> hide both
      targetFieldRef.current = null;
      setIsFieldFocused(false);
      setIsOpen(false);
      setIsMinimized(false);
    };

    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    document.addEventListener('pointerdown', onPointerDownOutside, true);
    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.removeEventListener('pointerdown', onPointerDownOutside, true);
    };
  }, []);

  // Insert text into target element smoothly without triggering layout collapse or scroll jump
  const insertText = useCallback((text: string) => {
    if (soundEnabled) {
      playKeyClickSound();
    }
    const el = targetFieldRef.current;
    if (!el || !document.contains(el)) return;

    try {
      if (document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const val = el.value;

      const nextVal = val.slice(0, start) + text + val.slice(end);
      const nextPos = start + text.length;

      // Update value and fire standard React input tracking
      const nativeSetter = Object.getOwnPropertyDescriptor(
        el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
        'value'
      )?.set;

      if (nativeSetter) {
        nativeSetter.call(el, nextVal);
      } else {
        el.value = nextVal;
      }

      el.setSelectionRange?.(nextPos, nextPos);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } catch {
      // Fallback
      if (el) {
        el.value += text;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }, [soundEnabled]);

  // Handle backspace
  const handleBackspace = useCallback(() => {
    if (soundEnabled) playKeyClickSound();
    const el = targetFieldRef.current;
    if (!el || !document.contains(el)) return;

    try {
      if (document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const val = el.value;

      if (start === end && start > 0) {
        const nextVal = val.slice(0, start - 1) + val.slice(end);
        const nextPos = start - 1;

        const nativeSetter = Object.getOwnPropertyDescriptor(
          el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
          'value'
        )?.set;

        if (nativeSetter) {
          nativeSetter.call(el, nextVal);
        } else {
          el.value = nextVal;
        }

        el.setSelectionRange?.(nextPos, nextPos);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (start !== end) {
        const nextVal = val.slice(0, start) + val.slice(end);
        const nativeSetter = Object.getOwnPropertyDescriptor(
          el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
          'value'
        )?.set;

        if (nativeSetter) {
          nativeSetter.call(el, nextVal);
        } else {
          el.value = nextVal;
        }

        el.setSelectionRange?.(start, start);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } catch {
      // Ignore
    }
  }, [soundEnabled]);

  // Handle Enter key
  const handleEnter = useCallback(() => {
    if (soundEnabled) playKeyClickSound();
    const el = targetFieldRef.current;
    if (!el) return;

    if (el instanceof HTMLTextAreaElement) {
      insertText('\n');
      return;
    }

    // Try finding closest form and submitting
    const form = el.form;
    if (form) {
      form.requestSubmit ? form.requestSubmit() : form.submit();
      return;
    }

    // Fire simulated Enter keydown
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
  }, [insertText, soundEnabled]);

  // Clear text
  const handleClear = useCallback(() => {
    if (soundEnabled) playKeyClickSound();
    const el = targetFieldRef.current;
    if (!el) return;
    const nativeSetter = Object.getOwnPropertyDescriptor(
      el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      'value'
    )?.set;
    if (nativeSetter) {
      nativeSetter.call(el, '');
    } else {
      el.value = '';
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, [soundEnabled]);

  // Dragging logic
  const handlePointerDownHeader = (e: React.PointerEvent) => {
    // Only allow left click / single touch
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    const el = keyboardWrapperRef.current;
    const rect = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2 - 240, top: window.innerHeight - 320 };
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: position?.x ?? rect.left,
      startY: position?.y ?? rect.top,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMoveHeader = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.mouseX;
    const dy = e.clientY - dragStartRef.current.mouseY;
    const newX = Math.max(10, Math.min(window.innerWidth - 300, dragStartRef.current.startX + dx));
    const newY = Math.max(10, Math.min(window.innerHeight - 140, dragStartRef.current.startY + dy));
    setPosition({ x: newX, y: newY });
  };

  const handlePointerUpHeader = (e: React.PointerEvent) => {
    draggingRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  // Switch to native keyboard if desired
  const switchToNativeKeyboard = () => {
    setIsOpen(false);
    const el = targetFieldRef.current;
    if (el) {
      el.focus();
    }
    onToast?.('تم الانتقال إلى لوحة مفاتيح النظام');
  };

  if (typeof document === 'undefined' || !isFieldFocused) return null;

  return createPortal(
    <>
      {/* 1. Translucent Watermark Pill: Appears ONLY when an editable field is focused */}
      {(!isOpen || isMinimized) && (
        <div
          ref={watermarkPillRef}
          dir="rtl"
          onMouseDown={(e) => e.preventDefault()}
          className="fixed bottom-14 left-3 sm:bottom-5 sm:left-5 z-[130] flex items-center gap-1.5"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-full border border-cyan-400/60 bg-slate-950/65 hover:bg-slate-950/90 hover:border-amber-300 text-cyan-200/90 hover:text-white text-xs font-display font-black shadow-[0_6px_20px_rgba(34,211,238,0.3)] backdrop-blur-md transition-all cursor-pointer hover:scale-105 active:scale-95"
            title="اضغط لفتح نافذة لوحة المفاتيح والكتابة دون تحريك الشاشة"
          >
            <Keyboard className="w-4 h-4 text-amber-300 shrink-0" />
            <span>لوحة المفاتيح</span>
          </button>
        </div>
      )}

      {/* 2. Floating Ultra-Fast Keyboard Window */}
      {isOpen && !isMinimized && (
        <div
          ref={keyboardWrapperRef}
          dir="rtl"
          onMouseDown={(e) => e.preventDefault()}
          style={
            position
              ? { left: position.x, top: position.y, transform: 'none' }
              : undefined
          }
          className={`fixed z-[135] select-none touch-manipulation transition-shadow ${
            position
              ? 'w-[94vw] max-w-[620px]'
              : 'bottom-2 left-1/2 -translate-x-1/2 w-[96vw] max-w-[640px]'
          } rounded-2xl border-2 border-cyan-400/75 bg-slate-950/95 p-2 sm:p-2.5 shadow-[0_16px_48px_rgba(2,6,23,0.95),0_0_32px_rgba(34,211,238,0.35)] backdrop-blur-xl`}
        >
          {/* Draggable Title Header Bar */}
          <div
            onPointerDown={handlePointerDownHeader}
            onPointerMove={handlePointerMoveHeader}
            onPointerUp={handlePointerUpHeader}
            className="flex items-center justify-between gap-2 px-2 py-1.5 mb-1.5 rounded-xl bg-slate-900/90 border border-white/15 cursor-grab active:cursor-grabbing text-xs font-bold"
          >
            <div className="flex items-center gap-1.5 text-cyan-200">
              <GripHorizontal className="w-4 h-4 text-cyan-400 shrink-0" />
              <Keyboard className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-display font-extrabold text-[11px] sm:text-xs text-white">
                نافذة لوحة مفاتيح عاصم الفائقة
              </span>
              <span className="text-[10px] text-amber-300/80 px-1.5 py-0.2 rounded-full bg-amber-500/15 hidden sm:inline">
                ثابتة لا تحرّك الشاشة
              </span>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1"
            >
              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => {
                  const n = !soundEnabled;
                  setSoundEnabled(n);
                  onUpdateSettings?.({ floatingKeyboardSound: n });
                }}
                className="w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-200 flex items-center justify-center cursor-pointer"
                title={soundEnabled ? 'كتم صوت النقرات' : 'تفعيل صوت النقرات'}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              {/* Language Switcher */}
              <button
                type="button"
                onClick={() => {
                  setKeyboardLang((v) => (v === 'ar' ? 'en' : 'ar'));
                  setMode('alpha');
                }}
                className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer hover:bg-cyan-500/35"
              >
                <Globe className="w-3 h-3 text-cyan-300" />
                <span>{keyboardLang === 'ar' ? 'EN' : 'عربي'}</span>
              </button>

              {/* Native Switcher */}
              <button
                type="button"
                onClick={switchToNativeKeyboard}
                title="التحويل للوحة النظام"
                className="p-1 rounded-lg bg-slate-800 hover:bg-amber-500/25 text-slate-300 hover:text-amber-200 text-[10px] hidden sm:flex items-center gap-1 cursor-pointer"
              >
                <span>لوحة النظام</span>
              </button>

              {/* Minimize */}
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                title="تصغير"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>

              {/* Close */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                title="إغلاق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Emojis Strip */}
          <div className="flex items-center gap-1 overflow-x-auto cosmic-scroll py-1 px-1 mb-1 bg-slate-900/60 rounded-xl border border-white/10">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertText(emoji)}
                className="w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-cyan-500/30 text-sm flex items-center justify-center cursor-pointer shrink-0 transition-transform active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Harakat Row for Arabic */}
          {keyboardLang === 'ar' && showHarakat && (
            <div className="flex items-center justify-center gap-1 py-1 mb-1 bg-cyan-950/40 rounded-xl border border-cyan-400/30 overflow-x-auto">
              {ARABIC_HARAKAT.map((h, i) => (
                <button
                  key={`${h}-${i}`}
                  type="button"
                  onClick={() => insertText(h)}
                  className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-cyan-500/30 border border-white/15 text-amber-200 font-bold text-sm flex items-center justify-center cursor-pointer"
                >
                  {h}
                </button>
              ))}
            </div>
          )}

          {/* KEYBOARD BODY */}
          <div className="space-y-1 sm:space-y-1.5" dir="ltr">
            {mode === 'alpha' ? (
              keyboardLang === 'ar' ? (
                <>
                  {/* Arabic Row 1 */}
                  <div className="flex items-center justify-center gap-1 sm:gap-1.5" dir="rtl">
                    {ARABIC_ROW_1.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => insertText(k)}
                        className="flex-1 max-w-[46px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-white font-display font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-sm"
                      >
                        {k}
                      </button>
                    ))}
                  </div>

                  {/* Arabic Row 2 */}
                  <div className="flex items-center justify-center gap-1 sm:gap-1.5" dir="rtl">
                    {ARABIC_ROW_2.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => insertText(k)}
                        className="flex-1 max-w-[48px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-white font-display font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-sm"
                      >
                        {k}
                      </button>
                    ))}
                  </div>

                  {/* Arabic Row 3 */}
                  <div className="flex items-center justify-center gap-1 sm:gap-1.5" dir="rtl">
                    <button
                      type="button"
                      onClick={() => setShowHarakat((v) => !v)}
                      className={`px-2 h-9 sm:h-11 rounded-xl border text-[11px] font-black flex items-center justify-center cursor-pointer transition-colors ${
                        showHarakat
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-900/90 border-cyan-400/40 text-amber-300'
                      }`}
                    >
                      َ ً ُ تشكيل
                    </button>

                    {ARABIC_ROW_3.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => insertText(k)}
                        className="flex-1 max-w-[44px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-white font-display font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-sm"
                      >
                        {k}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={handleBackspace}
                      className="px-2.5 h-9 sm:h-11 rounded-xl bg-rose-600/30 hover:bg-rose-600 border border-rose-400/50 text-rose-100 text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
                      title="حذف"
                    >
                      ⌫
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* English Row 1 */}
                  <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                    {EN_ROW_1.map((k) => {
                      const displayKey = shiftEn ? k.toUpperCase() : k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => insertText(displayKey)}
                          className="flex-1 max-w-[52px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-white font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-sm"
                        >
                          {displayKey}
                        </button>
                      );
                    })}
                  </div>

                  {/* English Row 2 */}
                  <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                    {EN_ROW_2.map((k) => {
                      const displayKey = shiftEn ? k.toUpperCase() : k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => insertText(displayKey)}
                          className="flex-1 max-w-[54px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-white font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-sm"
                        >
                          {displayKey}
                        </button>
                      );
                    })}
                  </div>

                  {/* English Row 3 */}
                  <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShiftEn((v) => !v)}
                      className={`px-3 h-9 sm:h-11 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer transition-colors ${
                        shiftEn
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900/90 border-cyan-400/40 text-cyan-200'
                      }`}
                    >
                      ⇧ Shift
                    </button>

                    {EN_ROW_3.map((k) => {
                      const displayKey = shiftEn ? k.toUpperCase() : k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => insertText(displayKey)}
                          className="flex-1 max-w-[52px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-white font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-sm"
                        >
                          {displayKey}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={handleBackspace}
                      className="px-3 h-9 sm:h-11 rounded-xl bg-rose-600/30 hover:bg-rose-600 border border-rose-400/50 text-rose-100 text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
                      title="Backspace"
                    >
                      ⌫
                    </button>
                  </div>
                </>
              )
            ) : (
              /* Numbers & Symbols View */
              <>
                <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                  {NUM_ROW_1.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => insertText(k)}
                      className="flex-1 max-w-[50px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-amber-200 font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90"
                    >
                      {k}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                  {SYM_ROW_2.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => insertText(k)}
                      className="flex-1 max-w-[48px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90"
                    >
                      {k}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                  {SYM_ROW_3.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => insertText(k)}
                      className="flex-1 max-w-[48px] h-9 sm:h-11 rounded-xl bg-slate-900/90 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-extrabold text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer active:scale-90"
                    >
                      {k}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleBackspace}
                    className="px-2.5 h-9 sm:h-11 rounded-xl bg-rose-600/30 hover:bg-rose-600 border border-rose-400/50 text-rose-100 text-xs font-bold flex items-center justify-center cursor-pointer"
                  >
                    ⌫
                  </button>
                </div>
              </>
            )}

            {/* Bottom Actions Row (Space, Mode, Clear, Enter) */}
            <div className="flex items-center gap-1.5 pt-1" dir="rtl">
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'alpha' ? 'num' : 'alpha'))}
                className="px-3 h-10 rounded-xl bg-slate-900 border border-white/20 text-cyan-300 text-xs font-extrabold cursor-pointer shrink-0"
              >
                {mode === 'alpha' ? '123؟#' : 'أبجد / ABC'}
              </button>

              <button
                type="button"
                onClick={() => insertText(' ')}
                className="flex-1 h-10 rounded-xl bg-slate-900/95 hover:bg-cyan-500/20 border border-cyan-400/50 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center cursor-pointer transition-colors shadow-inner"
              >
                مسافة (Space)
              </button>

              <button
                type="button"
                onClick={() => insertText('.')}
                className="w-10 h-10 rounded-xl bg-slate-900 border border-white/20 text-white text-base font-bold flex items-center justify-center cursor-pointer"
              >
                .
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 h-10 rounded-xl bg-slate-900/80 hover:bg-rose-500/25 border border-white/15 text-slate-300 text-[11px] font-bold cursor-pointer shrink-0"
                title="مسح الحقل كاملاً"
              >
                مسح
              </button>

              <button
                type="button"
                onClick={handleEnter}
                className="btn-3d-cyan px-4 h-10 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>إدخال</span>
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
};

// Re-export as KeyboardToggleController for clean drop-in compatibility
export const KeyboardToggleController = FloatingKeyboardWindow;
