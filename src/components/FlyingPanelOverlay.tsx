import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CornerUpRight } from 'lucide-react';
import type { PanelRect } from '../types';

interface FlyingPanelOverlayProps {
  isOpen: boolean;
  originRect: PanelRect | null;
  accent?: 'cyan' | 'purple' | 'gold';
  title: string;
  icon?: React.ReactNode;
  flightSpeed?: 'slow' | 'ultra-slow' | 'normal';
  onRestore: () => void;
  children: React.ReactNode;
}

export const FlyingPanelOverlay: React.FC<FlyingPanelOverlayProps> = ({
  isOpen,
  originRect,
  accent = 'cyan',
  title,
  icon,
  flightSpeed = 'slow',
  onRestore,
  children,
}) => {
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  const baseSizeRef = React.useRef({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  useEffect(() => {
    const onResize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      const prev = baseSizeRef.current;
      const active = document.activeElement;
      const isTyping =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable);

      // Ignore software keyboard shrinking height on mobile when width stays essentially unchanged
      if (Math.abs(nextW - prev.w) <= 12 && (isTyping || prev.h - nextH > 75)) {
        return;
      }

      baseSizeRef.current = { w: nextW, h: nextH };
      setViewport({ w: nextW, h: nextH });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onRestore();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onRestore]);

  // Smooth 60fps GPU-accelerated two-stage fly-to-center-then-fullscreen timing
  const duration =
    flightSpeed === 'ultra-slow' ? 0.78 : flightSpeed === 'slow' ? 0.54 : 0.34;

  const pad = viewport.w < 640 ? 6 : 12;
  const targetLeft = pad;
  const targetTop = pad;
  const targetWidth = Math.max(296, viewport.w - pad * 2);
  const targetHeight = Math.max(340, viewport.h - pad * 2);

  const fallbackRect: PanelRect = {
    left: viewport.w * 0.3,
    top: viewport.h * 0.34,
    width: viewport.w * 0.4,
    height: viewport.h * 0.32,
  };
  const start =
    originRect && originRect.width > 10 && originRect.height > 10
      ? originRect
      : fallbackRect;

  const startCenterX = start.left + start.width / 2;
  const startCenterY = start.top + start.height / 2;
  const targetCenterX = targetLeft + targetWidth / 2;
  const targetCenterY = targetTop + targetHeight / 2;
  const offsetX = startCenterX - targetCenterX;
  const offsetY = startCenterY - targetCenterY;
  const initialScale = Math.max(
    0.22,
    Math.min(0.88, Math.min(start.width / targetWidth, start.height / targetHeight))
  );
  const midScale = Math.max(initialScale + 0.08, Math.min(0.62, 0.56));

  const borderGlowClass =
    accent === 'gold'
      ? 'cosmic-panel-gold'
      : accent === 'purple'
      ? 'cosmic-panel-purple'
      : 'cosmic-panel-cyan';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden"
          style={{ perspective: '1600px' }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          {/* Cosmic Backdrop Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: duration * 0.85, ease: 'easeOut' }}
            onClick={onRestore}
            className="fixed inset-0 bg-[#020514]/82 backdrop-blur-md"
          />

          {/* Silky Two-Stage GPU-Composited Flying 3D Window (Origin -> Half-Screen Center -> Full Fit) */}
          <motion.div
            initial={{
              x: offsetX,
              y: offsetY,
              scale: initialScale,
              rotateY: 10,
              opacity: 0.45,
            }}
            animate={{
              x: [offsetX, 0, 0],
              y: [offsetY, 0, 0],
              scale: [initialScale, midScale, 1],
              rotateY: [10, 2, 0],
              opacity: [0.45, 0.96, 1],
            }}
            exit={{
              x: [0, 0, offsetX],
              y: [0, 0, offsetY],
              scale: [1, midScale, initialScale],
              rotateY: [0, -3, -8],
              opacity: [1, 0.85, 0],
            }}
            transition={{
              duration,
              times: [0, 0.44, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              position: 'fixed',
              left: targetLeft,
              top: targetTop,
              width: targetWidth,
              height: targetHeight,
              transformOrigin: 'center center',
              willChange: 'transform, opacity',
            }}
            className={`cosmic-panel ${borderGlowClass} rounded-2xl flex flex-col overflow-hidden shadow-[0_35px_100px_rgba(0,0,0,0.92)]`}
          >
            {/* Top Bar Inside Expanded Flying Panel */}
            <div
              dir="rtl"
              className="relative flex items-center justify-between px-4 sm:px-6 py-3 border-b border-cyan-400/30 bg-slate-950/75 shrink-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                {icon && (
                  <div className="w-9 h-9 rounded-xl bg-slate-900/95 border border-cyan-400/45 flex items-center justify-center shadow-[0_0_16px_rgba(34,211,238,0.3)] shrink-0">
                    {icon}
                  </div>
                )}
                <h2 className="font-display font-extrabold text-sm sm:text-lg text-white truncate">
                  {title}
                </h2>
              </div>

              {/* Small Corner Return Button */}
              <button
                type="button"
                onClick={onRestore}
                title="رجوع إلى المكان السابق"
                aria-label="رجوع"
                className="group flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 hover:bg-amber-500/25 border border-cyan-400/60 hover:border-amber-300 text-cyan-200 hover:text-amber-200 text-xs font-bold transition-all duration-200 shadow-[0_0_18px_rgba(34,211,238,0.28)] cursor-pointer shrink-0"
              >
                <CornerUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                <span>رجوع</span>
              </button>
            </div>

            {/* Interactive Fullscreen Content Area */}
            <div
              dir="rtl"
              className="flex-1 overflow-y-auto cosmic-scroll menu-contain-scroll p-4 sm:p-6"
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
