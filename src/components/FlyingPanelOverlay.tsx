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

  useEffect(() => {
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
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

  // Majestic slow flight speed (moves to center first, then serenely expands to fullscreen)
  const duration =
    flightSpeed === 'ultra-slow' ? 2.4 : flightSpeed === 'slow' ? 1.75 : 0.95;

  const pad = viewport.w < 640 ? 8 : 14;
  const targetLeft = pad;
  const targetTop = pad;
  const targetWidth = Math.max(300, viewport.w - pad * 2);
  const targetHeight = Math.max(360, viewport.h - pad * 2);

  // Midpoint centered stage before full expansion ("تتحرك لمنتصف الشاشة ببطئ وهيبة وتكبر بهدوء سلس")
  const midWidth = Math.min(targetWidth * 0.72, Math.max(320, viewport.w * 0.72));
  const midHeight = Math.min(targetHeight * 0.68, Math.max(340, viewport.h * 0.68));
  const midLeft = (viewport.w - midWidth) / 2;
  const midTop = (viewport.h - midHeight) / 2;

  const fallbackRect: PanelRect = {
    left: viewport.w * 0.3,
    top: viewport.h * 0.34,
    width: viewport.w * 0.4,
    height: viewport.h * 0.32,
  };
  const start = originRect ?? fallbackRect;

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
          style={{ perspective: '1700px' }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          {/* Cosmic Backdrop Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: duration * 0.85, ease: 'easeInOut' }}
            onClick={onRestore}
            className="fixed inset-0 bg-[#020514]/82 backdrop-blur-md"
          />

          {/* Majestic 2-Phase Slow Flying 3D Window: Origin -> Center Screen -> Fullscreen (and reverse on return) */}
          <motion.div
            initial={{
              left: start.left,
              top: start.top,
              width: start.width,
              height: start.height,
              rotateY: 16,
              rotateX: 9,
              scale: 0.94,
              opacity: 0.75,
            }}
            animate={{
              left: [start.left, midLeft, targetLeft],
              top: [start.top, midTop, targetTop],
              width: [start.width, midWidth, targetWidth],
              height: [start.height, midHeight, targetHeight],
              rotateY: [16, 0, 0],
              rotateX: [9, 2, 0],
              scale: [0.94, 1.02, 1],
              opacity: [0.78, 1, 1],
            }}
            exit={{
              left: [targetLeft, midLeft, start.left],
              top: [targetTop, midTop, start.top],
              width: [targetWidth, midWidth, start.width],
              height: [targetHeight, midHeight, start.height],
              rotateY: [0, 0, -14],
              rotateX: [0, 2, 8],
              scale: [1, 1.01, 0.9],
              opacity: [1, 0.95, 0],
            }}
            transition={{
              duration,
              times: [0, 0.45, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              position: 'fixed',
              transformStyle: 'preserve-3d',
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
              className="flex-1 overflow-y-auto cosmic-scroll p-4 sm:p-6"
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
