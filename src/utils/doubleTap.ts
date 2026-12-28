import type React from 'react';

interface TapRecord {
  time: number;
  x: number;
  y: number;
}

// Persistent per-DOM-element tap history across React re-renders
const tapRecords = new WeakMap<EventTarget, TapRecord>();
let lastExpandedTimestamp = 0;

/**
 * Universal Double-Click & Double-Tap Handler
 * Uses a module-level WeakMap keyed by `currentTarget` so React re-renders
 * never reset tap timing, removes the 300ms mobile touch delay via
 * `touchAction: 'manipulation'`, and deduplicates touch + synthetic mouse events.
 */
export function createDoubleActionProps(onExpand?: () => void) {
  const fireExpand = () => {
    if (!onExpand) return;
    const now = performance.now();
    // Prevent double firing when touchEnd + synthetic dblclick both trigger
    if (now - lastExpandedTimestamp < 320) return;
    lastExpandedTimestamp = now;
    onExpand();
  };

  return {
    style: { touchAction: 'manipulation' } as React.CSSProperties,
    onDoubleClick: (e: React.MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      e.stopPropagation();
      fireExpand();
    },
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      const host = e.currentTarget;
      const touch = e.touches[0];
      const now = performance.now();
      const prev = tapRecords.get(host);

      if (
        prev &&
        now - prev.time <= 380 &&
        Math.hypot(touch.clientX - prev.x, touch.clientY - prev.y) <= 48
      ) {
        tapRecords.delete(host);
        e.stopPropagation();
        fireExpand();
      } else {
        tapRecords.set(host, {
          time: now,
          x: touch.clientX,
          y: touch.clientY,
        });
      }
    },
  };
}
