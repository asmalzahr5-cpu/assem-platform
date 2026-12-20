import type React from 'react';

/**
 * Universal Double-Click & Double-Tap Handler
 * Ensures that double-clicking on desktop or double-tapping on mobile/touch screens
 * anywhere on a menu or panel immediately triggers expansion to fill the screen.
 */
export function createDoubleActionProps(onExpand?: () => void) {
  let lastTapTime = 0;

  return {
    onDoubleClick: (e: React.MouseEvent) => {
      // If clicking directly on an inner interactive button/input, don't hijack unless double-clicked
      e.stopPropagation();
      onExpand?.();
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const target = e.target as HTMLElement | null;
      // Skip if user was interacting with an input or form button
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const now = Date.now();
      if (now - lastTapTime < 340) {
        e.stopPropagation();
        onExpand?.();
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    },
  };
}
