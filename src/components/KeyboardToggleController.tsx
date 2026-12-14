import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Keyboard, KeyboardOff, X } from 'lucide-react';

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

function isTextEditableField(target: EventTarget | null): target is TextFieldEl {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) {
    return !target.disabled && target.dataset.kbNativeOnly !== '1';
  }
  if (target instanceof HTMLInputElement) {
    const t = (target.type || 'text').toLowerCase();
    return (
      !NON_KEYBOARD_INPUT_TYPES.has(t) &&
      !target.disabled &&
      target.dataset.kbNativeOnly !== '1'
    );
  }
  return false;
}

function lockFieldKeyboard(el: TextFieldEl) {
  if (el.dataset.kbManaged === '1') return;
  el.dataset.kbOrigReadonly = el.readOnly ? '1' : '0';
  el.dataset.kbOrigInputmode = el.getAttribute('inputmode') ?? '';
  el.dataset.kbManaged = '1';
  if (!el.readOnly) {
    el.readOnly = true;
  }
  el.setAttribute('inputmode', 'none');
}

function restoreFieldAttributes(el: TextFieldEl | null) {
  if (!el) return;
  el.classList.remove('kb-armed-field');
  if (el.dataset.kbManaged === '1') {
    el.readOnly = el.dataset.kbOrigReadonly === '1';
    const origMode = el.dataset.kbOrigInputmode ?? '';
    if (origMode) {
      el.setAttribute('inputmode', origMode);
    } else {
      el.removeAttribute('inputmode');
    }
    delete el.dataset.kbManaged;
    delete el.dataset.kbOrigReadonly;
    delete el.dataset.kbOrigInputmode;
  }
}

export const KeyboardToggleController: React.FC = () => {
  const [armedEl, setArmedEl] = useState<TextFieldEl | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const armedRef = useRef<TextFieldEl | null>(null);
  const unlockedRef = useRef<TextFieldEl | null>(null);
  const keyboardOpenRef = useRef(false);
  const controllerRef = useRef<HTMLDivElement | null>(null);

  const clearArmed = useCallback(() => {
    if (unlockedRef.current) {
      restoreFieldAttributes(unlockedRef.current);
      unlockedRef.current.blur();
      unlockedRef.current = null;
    }
    if (armedRef.current) {
      restoreFieldAttributes(armedRef.current);
      armedRef.current.blur();
      armedRef.current = null;
    }
    keyboardOpenRef.current = false;
    setKeyboardOpen(false);
    setArmedEl(null);
  }, []);

  const openKeyboardForArmed = useCallback(() => {
    const el = armedRef.current;
    if (!el || !document.contains(el)) {
      clearArmed();
      return;
    }
    restoreFieldAttributes(el);
    unlockedRef.current = el;
    keyboardOpenRef.current = true;
    setKeyboardOpen(true);

    try {
      el.focus({ preventScroll: false });
      const len = el.value.length;
      if (typeof el.setSelectionRange === 'function') {
        try {
          el.setSelectionRange(len, len);
        } catch {
          // Email / number inputs may throw on setSelectionRange
        }
      }
    } catch {
      el.focus();
    }
  }, [clearArmed]);

  const hideKeyboardOnly = useCallback(() => {
    const el = armedRef.current ?? unlockedRef.current;
    if (el && document.contains(el)) {
      lockFieldKeyboard(el);
      el.blur();
      el.classList.add('kb-armed-field');
      armedRef.current = el;
      setArmedEl(el);
    } else {
      clearArmed();
      return;
    }
    unlockedRef.current = null;
    keyboardOpenRef.current = false;
    setKeyboardOpen(false);
  }, [clearArmed]);

  const handleToggleButtonClick = () => {
    if (keyboardOpenRef.current) {
      hideKeyboardOnly();
    } else {
      openKeyboardForArmed();
    }
  };

  useEffect(() => {
    const onPointerDownCapture = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (controllerRef.current && target && controllerRef.current.contains(target)) {
        return;
      }

      if (isTextEditableField(e.target)) {
        const el = e.target;
        // If user already unlocked THIS field for active typing, keep keyboard open
        if (unlockedRef.current === el && keyboardOpenRef.current) {
          return;
        }

        // Switching to a different input while previous one was unlocked -> lock previous cleanly
        if (armedRef.current && armedRef.current !== el) {
          restoreFieldAttributes(armedRef.current);
        }
        unlockedRef.current = null;
        keyboardOpenRef.current = false;
        setKeyboardOpen(false);

        // If field wasn't genuinely readOnly by design, lock keyboard before focus triggers OS keyboard
        if (!el.readOnly || el.dataset.kbManaged === '1') {
          lockFieldKeyboard(el);
        }
        el.classList.add('kb-armed-field');
        armedRef.current = el;
        setArmedEl(el);
        return;
      }

      // Tapped outside any input & outside the keyboard toggle pill -> dismiss cleanly if keyboard wasn't intentionally open, or blur if tapped elsewhere
      if (
        target instanceof HTMLElement &&
        target.closest('button, a, select, label')
      ) {
        if (keyboardOpenRef.current || armedRef.current) {
          clearArmed();
        }
        return;
      }

      if (armedRef.current || keyboardOpenRef.current) {
        clearArmed();
      }
    };

    const onFocusInCapture = (e: FocusEvent) => {
      if (!isTextEditableField(e.target)) return;
      const el = e.target;
      if (unlockedRef.current === el && keyboardOpenRef.current) {
        return;
      }
      // Prevent OS keyboard popup if focus happened via tap or tab before user clicked the Keyboard Toggle button
      if (!el.readOnly || el.dataset.kbManaged === '1') {
        lockFieldKeyboard(el);
      }
      el.classList.add('kb-armed-field');
      armedRef.current = el;
      setArmedEl(el);
    };

    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (keyboardOpenRef.current || armedRef.current)) {
        clearArmed();
        return;
      }
      // Hardware keyboard convenience: if user physically presses a character key while armed, unlock automatically
      const el = armedRef.current;
      if (
        el &&
        !keyboardOpenRef.current &&
        e.key.length === 1 &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        restoreFieldAttributes(el);
        unlockedRef.current = el;
        keyboardOpenRef.current = true;
        setKeyboardOpen(true);
        el.focus();
      }
    };

    document.addEventListener('pointerdown', onPointerDownCapture, true);
    document.addEventListener('focusin', onFocusInCapture, true);
    document.addEventListener('keydown', onKeyDownCapture, true);

    return () => {
      document.removeEventListener('pointerdown', onPointerDownCapture, true);
      document.removeEventListener('focusin', onFocusInCapture, true);
      document.removeEventListener('keydown', onKeyDownCapture, true);
      if (armedRef.current) restoreFieldAttributes(armedRef.current);
      if (unlockedRef.current) restoreFieldAttributes(unlockedRef.current);
    };
  }, [clearArmed]);

  // Clean up if armed element gets removed from DOM (e.g. closing a modal/tab)
  useEffect(() => {
    if (!armedEl) return;
    const id = window.setInterval(() => {
      if (armedRef.current && !document.contains(armedRef.current)) {
        clearArmed();
      }
    }, 600);
    return () => window.clearInterval(id);
  }, [armedEl, clearArmed]);

  if (!armedEl) return null;

  const buttonNode = (
    <div
      ref={controllerRef}
      dir="rtl"
      className="fixed bottom-16 left-3 sm:bottom-5 sm:left-5 z-[140] flex items-center gap-1.5"
    >
      <button
        type="button"
        onClick={handleToggleButtonClick}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full border-2 text-xs font-display font-extrabold shadow-[0_8px_28px_rgba(0,0,0,0.75)] backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
          keyboardOpen
            ? 'bg-amber-500/95 border-amber-200 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.6)]'
            : 'bg-slate-950/95 border-cyan-400/85 hover:border-amber-300 text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.55)]'
        }`}
        title={keyboardOpen ? 'إخفاء لوحة المفاتيح' : 'إظهار لوحة المفاتيح للكتابة'}
      >
        {keyboardOpen ? (
          <>
            <KeyboardOff className="w-4 h-4 shrink-0" />
            <span>إخفاء لوحة المفاتيح</span>
          </>
        ) : (
          <>
            <Keyboard className="w-4 h-4 text-amber-300 shrink-0" />
            <span>لوحة المفاتيح</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={clearArmed}
        aria-label="خروج من حقل الكتابة"
        title="خروج"
        className="w-8 h-8 rounded-full bg-slate-950/95 hover:bg-rose-600 border border-white/25 text-slate-200 hover:text-white flex items-center justify-center shadow-lg cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  if (typeof document === 'undefined') return buttonNode;
  return createPortal(buttonNode, document.body);
};
