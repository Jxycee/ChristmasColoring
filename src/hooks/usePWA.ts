import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function detectIsIOSOrIPadOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return true;
  // iPadOS 13+ Safari identifies as MacIntel with multi-touch support
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function detectIsStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectIsStandalonePWA());
  const [isIOS, setIsIOS] = useState<boolean>(() => detectIsIOSOrIPadOS());

  useEffect(() => {
    setIsInstalled(detectIsStandalonePWA());
    setIsIOS(detectIsIOSOrIPadOS());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

/**
 * Registers the Workbox service worker and actively checks for new published updates
 * whenever an iPad Home Screen PWA resumes from background, so the app updates in place
 * without ever needing to delete or re-add the Home Screen icon.
 */
export function usePWAUpdate() {
  const [updateReady, setUpdateReady] = useState(false);
  const reloadRequested = useRef(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const regRef = useRef<ServiceWorkerRegistration | null>(null);
  const hadControllerRef = useRef<boolean>(
    typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller)
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const triggerUpdateCheck = () => {
      if (navigator.onLine && regRef.current) {
        void regRef.current.update().catch(() => {});
      }
    };

    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        regRef.current = registration;
        // Check for a fresh deploy immediately after registration
        void registration.update().catch(() => {});
      },
      onNeedReload() {
        // A different tab accepting the update must not reload this canvas.
        if (reloadRequested.current) window.location.reload();
        else setUpdateReady(true);
      },
      onNeedRefresh() {
        setUpdateReady(true);
      },
      onRegisterError(err) {
        console.warn('Service worker registration note:', err);
      },
    });
    updateSwRef.current = updateSW;

    // A different tab can accept an update while this tab is open.
    const onControllerChange = () => {
      if (hadControllerRef.current) {
        setUpdateReady(true);
      } else {
        hadControllerRef.current = true;
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    // Crucial for iPadOS Home Screen PWAs: check for updates every time the app resumes
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerUpdateCheck();
      }
    };
    const onFocus = () => triggerUpdateCheck();
    const intervalId = window.setInterval(triggerUpdateCheck, 30 * 60 * 1000);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(intervalId);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    setUpdateReady(false);
    if (regRef.current?.waiting && updateSwRef.current) {
      reloadRequested.current = true;
      try {
        await updateSwRef.current(true);
        return;
      } catch {
        // Fallback to clean reload below
      }
    }
    window.location.reload();
  }, []);

  const checkNow = useCallback(async (): Promise<boolean> => {
    if (!regRef.current) return false;
    try {
      await regRef.current.update();
      return Boolean(regRef.current.waiting || regRef.current.installing);
    } catch {
      return false;
    }
  }, []);

  return { updateReady, applyUpdate, checkNow };
}
