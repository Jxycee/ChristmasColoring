import { cloudEnabled } from '../lib/firebase';
import {edition} from '../data/edition';
import React, { useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Automatically hide once running inside the installed Home Screen app
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-3 py-2 rounded-xl border border-[#1E4D3B]/30 dark:border-[#74C6A3]/35 bg-[#1E4D3B]/8 dark:bg-[#74C6A3]/12 text-xs sm:text-sm font-semibold text-[#1E4D3B] dark:text-[#74C6A3] hover:bg-[#1E4D3B]/15 dark:hover:bg-[#74C6A3]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  // iPadOS / iOS Safari guided Home Screen installation
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install on iPad Home Screen"
          className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-3 py-2 rounded-xl border border-[#1E4D3B]/30 dark:border-[#74C6A3]/35 bg-[#1E4D3B]/8 dark:bg-[#74C6A3]/12 text-xs sm:text-sm font-semibold text-[#1E4D3B] dark:text-[#74C6A3] hover:bg-[#1E4D3B]/15 dark:hover:bg-[#74C6A3]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4" />
          <span className="hidden sm:inline">Install App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] bg-[#FAF9F7] dark:bg-[#1C1B19] p-6 shadow-2xl text-[#1F1D1B] dark:text-[#F3F0EA]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3
                    id="ios-install-title"
                    className="font-display text-lg font-semibold tracking-tight"
                  >
                    Install {edition.appName} on iPad
                  </h3>
                  <p className="mt-1 text-xs text-[#6B655D] dark:text-[#A8A196]">
                    One fullscreen app that auto-updates and syncs your drawings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="min-w-[36px] min-h-[36px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] flex items-center justify-center text-[#5C574F] dark:text-[#A8A196] hover:bg-[#EFECE5] dark:hover:bg-[#2A2825] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-3 text-sm text-[#3E3A35] dark:text-[#D9D3C7]">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1E4D3B] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1F1D1B] dark:text-white">
                      <Share className="w-3.5 h-3.5" /> Share
                    </span>{' '}
                    button in Safari’s top toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1E4D3B] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#1E4D3B] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    {cloudEnabled
                      ? 'Sign in with the same Google account in both places. Check Saved Projects before switching.'
                      : 'Open the new icon before drawing. Safari and the Home Screen app keep separate local saves.'}
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-600/95 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Drawings are saved locally and will sync when back online.</span>
    </div>
  );
};

interface PWAUpdateBannerProps {
  visible: boolean;
  onRefresh: () => void;
}

export const PWAUpdateBanner: React.FC<PWAUpdateBannerProps> = ({ visible, onRefresh }) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl border border-[#1E4D3B]/35 dark:border-[#74C6A3]/40 bg-[#1E4D3B] text-white px-4 py-2.5 text-xs sm:text-sm font-medium shadow-2xl"
    >
      <span>New studio update ready</span>
      <button
        type="button"
        onClick={onRefresh}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#1E4D3B] text-xs font-bold hover:bg-[#F3F0EA] transition-colors cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Update Now</span>
      </button>
    </div>
  );
};
