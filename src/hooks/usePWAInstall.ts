import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type BrowserKind =
  | 'chrome'
  | 'edge'
  | 'safari'
  | 'firefox'
  | 'samsung'
  | 'opera'
  | 'other';

interface PWASnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  browserName: BrowserKind;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectEnvironment(): Omit<PWASnapshot, 'deferredPrompt' | 'isInstalled'> {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isInAppBrowser: false,
      browserName: 'other',
    };
  }
  const ua = window.navigator.userAgent || '';
  const l = ua.toLowerCase();
  const isIPadOS =
    /macintosh/.test(l) &&
    typeof window.navigator.maxTouchPoints === 'number' &&
    window.navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(l) || isIPadOS;
  const isAndroid = /android/.test(l);
  const isInAppBrowser =
    /fban|fbav|instagram|whatsapp|telegram|snapchat|line\/|tiktok|bytedance|twitter|micromessenger|; wv\)/i.test(
      ua
    );

  let browserName: BrowserKind = 'other';
  if (/samsungbrowser/i.test(ua)) browserName = 'samsung';
  else if (/edg|edga|edgios/i.test(ua)) browserName = 'edge';
  else if (/opr\/|opera/i.test(ua)) browserName = 'opera';
  else if (/firefox|fxios/i.test(ua)) browserName = 'firefox';
  else if (/chrome|crios/i.test(ua)) browserName = 'chrome';
  else if (/safari/i.test(ua)) browserName = 'safari';

  return { isIOS, isAndroid, isInAppBrowser, browserName };
}

let listenerInitialized = false;
let snapshot: PWASnapshot = {
  deferredPrompt: null,
  isInstalled: false,
  isIOS: false,
  isAndroid: false,
  isInAppBrowser: false,
  browserName: 'other',
};

const listeners = new Set<(next: PWASnapshot) => void>();

function notify() {
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore
    }
  });
}

export function initPWAInstallListener(): void {
  if (typeof window === 'undefined' || listenerInitialized) return;
  listenerInitialized = true;

  snapshot = {
    ...snapshot,
    ...detectEnvironment(),
    isInstalled: detectStandalone(),
  };

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    snapshot = {
      ...snapshot,
      deferredPrompt: e as BeforeInstallPromptEvent,
    };
    notify();
  });

  window.addEventListener('appinstalled', () => {
    snapshot = {
      ...snapshot,
      deferredPrompt: null,
      isInstalled: true,
    };
    notify();
  });

  const mm = window.matchMedia?.('(display-mode: standalone)');
  mm?.addEventListener?.('change', () => {
    snapshot = {
      ...snapshot,
      isInstalled: detectStandalone(),
    };
    notify();
  });
}

// Capture `beforeinstallprompt` as early as module evaluation
initPWAInstallListener();

export function usePWAInstall() {
  const [state, setState] = useState<PWASnapshot>(() => {
    initPWAInstallListener();
    return snapshot;
  });

  useEffect(() => {
    initPWAInstallListener();
    const handleUpdate = (next: PWASnapshot) => setState(next);
    listeners.add(handleUpdate);
    setState(snapshot);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = snapshot.deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        snapshot = {
          ...snapshot,
          deferredPrompt: null,
          isInstalled: true,
        };
        notify();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    isInAppBrowser: state.isInAppBrowser,
    browserName: state.browserName,
    install,
  };
}
