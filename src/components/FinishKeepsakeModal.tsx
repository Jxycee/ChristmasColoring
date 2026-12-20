import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';


export interface FinishKeepsakePresetOption {
  id: string;
  label: string;
  description: string;
}


export interface FinishLineTintOption {
  id: string;
  label: string;
  hex: string;
}


export interface FinishKeepsakeModalProps {
  isOpen: boolean;
  title: string;
  timelapseFrames: string[];
  presets: FinishKeepsakePresetOption[];
  lineTints: FinishLineTintOption[];
  selectedPreset: string;
  selectedLineTint: string;
  signatureText: string;
  hasAnimatedFx?: boolean;
  videoSupported?: boolean;
  onSelectPreset: (id: string) => void;
  onSelectLineTint: (id: string) => void;
  onChangeSignature: (text: string) => void;
  renderPreviewDataUrl: () => string;
  onShareOrDownloadPng: () => Promise<void>;
  onExportTimelapseVideo: (speedMultiplier: number) => Promise<void>;
  onExportHdPhoto?: (format: 'png' | 'jpeg') => Promise<void>;
  onExportFxLoopVideo?: (onProgress: (pct: number) => void) => Promise<void>;
  onClose: () => void;
}


type ModalTab = 'keepsake' | 'timelapse' | 'hd-loop';
type BusyAction =
  | null
  | 'keepsake'
  | 'timelapse'
  | 'hd-png'
  | 'hd-jpeg'
  | 'fx-loop';


const SPEED_OPTIONS = [1, 2, 4] as const;


const TAB_ITEMS: ReadonlyArray<{ id: ModalTab; label: string }> = [
  { id: 'keepsake', label: 'Keepsake' },
  { id: 'timelapse', label: 'Timelapse' },
  { id: 'hd-loop', label: 'HD & Loop' },
];


/** Returns true if a hex color is light enough to need a dark check icon. */
function isLightHex(hex: string): boolean {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length !== 3 && cleaned.length !== 6) return false;
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}


export const FinishKeepsakeModal: React.FC<FinishKeepsakeModalProps> = ({
  isOpen,
  title,
  timelapseFrames,
  presets,
  lineTints,
  selectedPreset,
  selectedLineTint,
  signatureText,
  hasAnimatedFx = false,
  videoSupported = true,
  onSelectPreset,
  onSelectLineTint,
  onChangeSignature,
  renderPreviewDataUrl,
  onShareOrDownloadPng,
  onExportTimelapseVideo,
  onExportHdPhoto,
  onExportFxLoopVideo,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('keepsake');
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [actionError, setActionError] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');


  // Timelapse player state
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(2);


  // FX Loop export progress (0..100)
  const [fxLoopProgress, setFxLoopProgress] = useState<number>(0);


  const isBusy = busyAction !== null;
  const statusTimerRef = useRef<number | null>(null);


  const clearStatusTimer = useCallback(() => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
  }, []);


  const flashNotice = useCallback(
    (msg: string) => {
      clearStatusTimer();
      setStatusNotice(msg);
      statusTimerRef.current = window.setTimeout(() => {
        setStatusNotice('');
        statusTimerRef.current = null;
      }, 3200);
    },
    [clearStatusTimer],
  );


  // Reset transient state whenever the modal opens or closes
  useEffect(() => {
    if (!isOpen) {
      setIsPlaying(false);
      setActionError('');
      setStatusNotice('');
      setFxLoopProgress(0);
      clearStatusTimer();
      return;
    }
    setActiveTab('keepsake');
    setFrameIndex(Math.max(0, timelapseFrames.length - 1));
    setIsPlaying(false);
    setActionError('');
    setStatusNotice('');
    setFxLoopProgress(0);
  }, [isOpen, timelapseFrames.length, clearStatusTimer]);


  // Cleanup timer on unmount
  useEffect(() => clearStatusTimer, [clearStatusTimer]);


  // Clamp frameIndex if timelapseFrames array shrinks
  useEffect(() => {
    if (timelapseFrames.length === 0) {
      setFrameIndex(0);
      setIsPlaying(false);
    } else if (frameIndex >= timelapseFrames.length) {
      setFrameIndex(timelapseFrames.length - 1);
    }
  }, [timelapseFrames.length, frameIndex]);


  // Escape key dismissal (blocked while busy)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBusy, onClose]);


  // Timelapse playback loop — only runs when modal is open AND Timelapse tab is active
  useEffect(() => {
    if (
      !isOpen ||
      activeTab !== 'timelapse' ||
      !isPlaying ||
      timelapseFrames.length < 2
    ) {
      return;
    }


    const intervalMs = Math.max(40, Math.round(240 / speedMultiplier));
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => {
        if (prev + 1 >= timelapseFrames.length) {
          setIsPlaying(false);
          return timelapseFrames.length - 1;
        }
        return prev + 1;
      });
    }, intervalMs);


    return () => window.clearInterval(timer);
  }, [isOpen, activeTab, isPlaying, speedMultiplier, timelapseFrames.length]);


  // Lazy keepsake composite preview — only computed when Keepsake tab is mounted
  const keepsakePreviewUrl = useMemo(() => {
    if (!isOpen || activeTab !== 'keepsake') return '';
    try {
      return renderPreviewDataUrl();
    } catch {
      return '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    activeTab,
    selectedPreset,
    selectedLineTint,
    signatureText,
    renderPreviewDataUrl,
  ]);


  const activeTintOption = useMemo(
    () => lineTints.find((t) => t.id === selectedLineTint) ?? lineTints[0],
    [lineTints, selectedLineTint],
  );


  const activePresetOption = useMemo(
    () => presets.find((p) => p.id === selectedPreset) ?? presets[0],
    [presets, selectedPreset],
  );


  const handleTabChange = (nextTab: ModalTab) => {
    if (isBusy || nextTab === activeTab) return;
    if (activeTab === 'timelapse') {
      setIsPlaying(false);
    }
    setActionError('');
    setActiveTab(nextTab);
  };


  const handleBackdropClick = () => {
    if (!isBusy) {
      onClose();
    }
  };


  const handleTogglePlay = () => {
    if (timelapseFrames.length < 2) return;
    if (!isPlaying && frameIndex >= timelapseFrames.length - 1) {
      setFrameIndex(0);
    }
    setIsPlaying((prev) => !prev);
  };


  const handleShareKeepsake = async () => {
    if (isBusy) return;
    setBusyAction('keepsake');
    setActionError('');
    try {
      await onShareOrDownloadPng();
      flashNotice('Keepsake ready.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not prepare keepsake image. Please try again.',
      );
    } finally {
      setBusyAction(null);
    }
  };


  const handleExportTimelapse = async () => {
    if (isBusy || timelapseFrames.length < 2 || !videoSupported) return;
    setIsPlaying(false);
    setBusyAction('timelapse');
    setActionError('');
    try {
      await onExportTimelapseVideo(speedMultiplier);
      flashNotice('Timelapse video exported.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not export timelapse video. Please try again.',
      );
    } finally {
      setBusyAction(null);
    }
  };


  const handleExportHd = async (format: 'png' | 'jpeg') => {
    if (isBusy || !onExportHdPhoto) return;
    setBusyAction(format === 'png' ? 'hd-png' : 'hd-jpeg');
    setActionError('');
    try {
      await onExportHdPhoto(format);
      flashNotice(
        format === 'png' ? 'HD PNG downloaded.' : 'HD JPG downloaded.',
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : `Could not export HD ${format.toUpperCase()}. Please try again.`,
      );
    } finally {
      setBusyAction(null);
    }
  };


  const handleExportFxLoop = async () => {
    if (isBusy || !onExportFxLoopVideo || !hasAnimatedFx || !videoSupported) {
      return;
    }
    setBusyAction('fx-loop');
    setFxLoopProgress(0);
    setActionError('');
    try {
      await onExportFxLoopVideo((pct) => {
        const clamped = Math.max(0, Math.min(100, Math.round(pct)));
        setFxLoopProgress(clamped);
      });
      setFxLoopProgress(100);
      flashNotice('4-second FX loop video exported.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not export FX loop video. Please try again.',
      );
    } finally {
      setBusyAction(null);
    }
  };


  if (!isOpen) return null;


  const canExportFxLoop =
    Boolean(onExportFxLoopVideo) && hasAnimatedFx && videoSupported;
  const currentFrameUrl =
    timelapseFrames.length > 0
      ? timelapseFrames[Math.min(frameIndex, timelapseFrames.length - 1)]
      : '';


  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="finish-keepsake-modal-title"
      className="fixed inset-0 z-50 bg-[#1F1D1B]/65 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[#FAF9F7] dark:bg-[#1A1917] rounded-3xl border border-[#DFDBD2] dark:border-[#34302C] max-w-4xl w-full max-h-[calc(100dvh-2rem)] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Title + 3-Tab Segmented Control + Close */}
        <div className="bg-white dark:bg-[#1E1D1B] border-b border-[#E6E2DA] dark:border-[#2F2C28] px-4 sm:px-6 py-3.5 flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#6B655D] dark:text-[#A39C92] uppercase tracking-wider">
                Finish &amp; Export
              </p>
              <h2
                id="finish-keepsake-modal-title"
                className="font-display text-xl sm:text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate"
              >
                {title.trim() || 'Untitled Artwork'}
              </h2>
            </div>


            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              aria-label="Close finish sheet"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5C574F] dark:text-[#A8A196] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>


          {/* 3-Tab iPad Segmented Control */}
          <div
            role="tablist"
            aria-label="Finish and export modes"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F2EFE9] dark:bg-[#262421] border border-[#E6E2DA] dark:border-[#322F2B]"
          >
            {TAB_ITEMS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`finish-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`finish-panel-${tab.id}`}
                  disabled={isBusy}
                  onClick={() => handleTabChange(tab.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:cursor-not-allowed ${
                    selected
                      ? 'bg-white dark:bg-[#33302B] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-sm ring-1 ring-[#DFDBD2] dark:ring-[#46423C]'
                      : 'text-[#5C574F] dark:text-[#A8A196] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-white/50 dark:hover:bg-[#2D2A27]'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>


        {/* Status / Error Banner */}
        {(actionError || statusNotice) && (
          <div
            role={actionError ? 'alert' : 'status'}
            aria-live="polite"
            className={`px-5 py-2.5 text-sm font-medium border-b shrink-0 ${
              actionError
                ? 'bg-[#FDF2F2] dark:bg-[#351B1F] text-[#9B1C1C] dark:text-[#F4A5B0] border-[#F8D7DA] dark:border-[#5C2B33]'
                : 'bg-[#EEF6F2] dark:bg-[#172B23] text-[#1E4D3B] dark:text-[#8AD5B5] border-[#D3E7DC] dark:border-[#244738]'
            }`}
          >
            {actionError || statusNotice}
          </div>
        )}


        {/* Active Tab Content (Lazy-rendered: only the active tab mounts) */}
        <div className="flex-1 overflow-y-auto studio-scroll">
          {activeTab === 'keepsake' && (
            <div
              id="finish-panel-keepsake"
              role="tabpanel"
              aria-labelledby="finish-tab-keepsake"
              className="flex flex-col md:flex-row min-h-full"
            >
              {/* Left: Live Composite Preview */}
              <div className="flex-1 bg-[#F2EFE9] dark:bg-[#11100F] p-5 sm:p-7 flex flex-col items-center justify-center gap-3">
                <div className="bg-white rounded-2xl border border-[#DFDBD2] dark:border-white/50 shadow-sm dark:shadow-[0_0_0_1px_rgba(255,255,255,0.42),0_0_24px_rgba(255,255,255,0.18),0_18px_40px_rgba(0,0,0,0.7)] p-2.5 max-w-[380px] w-full aspect-[3/4] flex items-center justify-center overflow-hidden">
                  {keepsakePreviewUrl ? (
                    <img
                      src={keepsakePreviewUrl}
                      alt={`${title || 'Artwork'} keepsake preview`}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center p-6 text-[#6B655D]">
                      <ImageIcon className="w-8 h-8 mb-2 opacity-50" />
                      <p className="text-sm font-medium">
                        Preview unavailable
                      </p>
                    </div>
                  )}
                </div>
                {activePresetOption && (
                  <p className="text-xs text-[#6B655D] dark:text-[#A39C92] text-center max-w-xs">
                    <span className="font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                      {activePresetOption.label}:
                    </span>{' '}
                    {activePresetOption.description}
                  </p>
                )}
              </div>


              {/* Right: Keepsake Controls */}
              <div className="w-full md:w-80 lg:w-96 p-5 sm:p-6 bg-white dark:bg-[#1D1C1A] border-t md:border-t-0 md:border-l border-[#E6E2DA] dark:border-[#2F2C28] flex flex-col justify-between gap-6">
                <div className="space-y-6">
                  {/* Finish Preset */}
                  <div>
                    <p className="text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] uppercase tracking-wider mb-2.5">
                      Keepsake Frame
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {presets.map((preset) => {
                        const isSelected = preset.id === selectedPreset;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={isBusy}
                            aria-pressed={isSelected}
                            onClick={() => onSelectPreset(preset.id)}
                            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 disabled:opacity-50 ${
                              isSelected
                                ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#F2F7F4] dark:bg-[#183027] text-[#1F1D1B] dark:text-[#F3F0EA] ring-1 ring-[#1E4D3B] dark:ring-[#74C6A3]'
                                : 'border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#242220] text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#FAF9F7] dark:hover:bg-[#2B2926]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold leading-snug">
                                {preset.label}
                              </div>
                              <div className="text-xs text-[#6B655D] dark:text-[#A39C92] leading-snug mt-0.5">
                                {preset.description}
                              </div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#1E4D3B] text-white'
                                  : 'border border-[#D0C9BE] dark:border-[#4A453E] bg-transparent'
                              }`}
                            >
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>


                  {/* Line-Art Tint Swatches (44x44pt hit targets + inner Check icon) */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] uppercase tracking-wider">
                        Line-Art Tint
                      </p>
                      {activeTintOption && (
                        <span className="text-xs font-medium text-[#1F1D1B] dark:text-[#F3F0EA]">
                          {activeTintOption.label}
                        </span>
                      )}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Line-art ink tint"
                      className="flex flex-wrap items-center gap-2.5"
                    >
                      {lineTints.map((tint) => {
                        const isSelected = tint.id === selectedLineTint;
                        const lightSwatch = isLightHex(tint.hex);
                        return (
                          <button
                            key={tint.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={`${tint.label} line-art tint`}
                            title={tint.label}
                            disabled={isBusy}
                            onClick={() => onSelectLineTint(tint.id)}
                            className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
                              isSelected
                                ? 'bg-[#F2F7F4] dark:bg-[#183027] ring-2 ring-[#1E4D3B] dark:ring-[#74C6A3]'
                                : 'bg-[#FAF9F7] dark:bg-[#242220] border border-[#E6E2DA] dark:border-[#34302C] hover:bg-[#F2EFE9] dark:hover:bg-[#2C2A26]'
                            }`}
                          >
                            <span
                              style={{ backgroundColor: tint.hex }}
                              className="w-7 h-7 rounded-full border border-black/15 dark:border-white/20 shadow-inner flex items-center justify-center"
                            >
                              {isSelected && (
                                <Check
                                  className={`w-4 h-4 stroke-[2.75] ${
                                    lightSwatch
                                      ? 'text-[#1F1D1B]'
                                      : 'text-white'
                                  }`}
                                />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>


                  {/* Corner Signature Input (text-base = 16px floor for iPadOS Safari) */}
                  <div>
                    <label
                      htmlFor="keepsake-signature-input"
                      className="block text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] uppercase tracking-wider mb-2"
                    >
                      Corner Signature
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="keepsake-signature-input"
                        type="text"
                        value={signatureText}
                        onChange={(e) => onChangeSignature(e.target.value)}
                        disabled={isBusy}
                        maxLength={40}
                        placeholder="Signed by you, 2026"
                        autoComplete="off"
                        className="w-full min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-[#FAF9F7] dark:bg-[#242220] px-3.5 pr-11 py-2 text-base text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#969087] dark:placeholder:text-[#7A746B] focus:outline-none focus:bg-white dark:focus:bg-[#2A2825] focus:border-[#1E4D3B] dark:focus:border-[#74C6A3] focus:ring-2 focus:ring-[#1E4D3B]/15 dark:focus:ring-[#74C6A3]/20 disabled:opacity-50"
                      />
                      {signatureText.length > 0 && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onChangeSignature('')}
                          aria-label="Clear signature"
                          className="absolute right-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] cursor-pointer disabled:opacity-40"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>


                {/* Single Primary CTA */}
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleShareKeepsake}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    {busyAction === 'keepsake' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Preparing Keepsake…</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span>Share / Save Keepsake</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}


          {activeTab === 'timelapse' && (
            <div
              id="finish-panel-timelapse"
              role="tabpanel"
              aria-labelledby="finish-tab-timelapse"
              className="flex flex-col md:flex-row min-h-full"
            >
              {/* Left: Timelapse Frame Stage */}
              <div className="flex-1 bg-[#F2EFE9] dark:bg-[#11100F] p-5 sm:p-7 flex flex-col items-center justify-center gap-3">
                <div className="bg-white rounded-2xl border border-[#DFDBD2] dark:border-white/50 shadow-sm dark:shadow-[0_0_0_1px_rgba(255,255,255,0.42),0_0_24px_rgba(255,255,255,0.18),0_18px_40px_rgba(0,0,0,0.7)] p-2.5 max-w-[380px] w-full aspect-[3/4] flex items-center justify-center overflow-hidden">
                  {currentFrameUrl ? (
                    <img
                      src={currentFrameUrl}
                      alt={`Timelapse frame ${frameIndex + 1} of ${timelapseFrames.length}`}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center p-6 text-[#6B655D]">
                      <Film className="w-9 h-9 mb-2.5 opacity-45" />
                      <p className="text-sm font-semibold text-[#1F1D1B]">
                        No timelapse frames yet
                      </p>
                      <p className="text-xs text-[#6B655D] mt-1 max-w-[220px]">
                        Color a few strokes on your page and your progress will
                        be captured automatically.
                      </p>
                    </div>
                  )}
                </div>


                {timelapseFrames.length > 0 && (
                  <p className="text-xs font-medium text-[#5C574F] dark:text-[#A8A196] tabular-nums">
                    Frame {frameIndex + 1} of {timelapseFrames.length}
                  </p>
                )}
              </div>


              {/* Right: Playback, Scrubber, Speed, Export */}
              <div className="w-full md:w-80 lg:w-96 p-5 sm:p-6 bg-white dark:bg-[#1D1C1A] border-t md:border-t-0 md:border-l border-[#E6E2DA] dark:border-[#2F2C28] flex flex-col justify-between gap-6">
                <div className="space-y-6">
                  <div>
                    <p className="text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] uppercase tracking-wider mb-1">
                      Stroke Replay
                    </p>
                    <p className="text-sm text-[#5C574F] dark:text-[#A8A196] leading-relaxed">
                      Watch your coloring come to life from first brushstroke to
                      final finish, then export a shareable video.
                    </p>
                  </div>


                  {/* Play / Pause + Restart + Scrubber */}
                  <div className="space-y-3 rounded-2xl bg-[#FAF9F7] dark:bg-[#242220] border border-[#E6E2DA] dark:border-[#322F2B] p-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={timelapseFrames.length < 2 || isBusy}
                        onClick={handleTogglePlay}
                        aria-label={
                          isPlaying ? 'Pause timelapse' : 'Play timelapse'
                        }
                        className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#1F1D1B] dark:bg-[#F3F0EA] text-white dark:text-[#141312] text-sm font-semibold hover:bg-[#33302D] dark:hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Play</span>
                          </>
                        )}
                      </button>


                      <button
                        type="button"
                        disabled={timelapseFrames.length < 2 || isBusy}
                        onClick={() => {
                          setIsPlaying(false);
                          setFrameIndex(0);
                        }}
                        aria-label="Restart timelapse from first frame"
                        className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#3A3631] bg-white dark:bg-[#1E1D1B] text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2D2A27] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>


                    {/* Scrubber */}
                    <div className="pt-1">
                      <div className="flex items-center justify-between text-xs text-[#6B655D] dark:text-[#A39C92] mb-1 tabular-nums">
                        <label htmlFor="timelapse-scrubber">Timeline</label>
                        <span>
                          {timelapseFrames.length > 0
                            ? `${Math.round(
                                ((frameIndex + 1) / timelapseFrames.length) *
                                  100,
                              )}%`
                            : '0%'}
                        </span>
                      </div>
                      <div className="min-h-[44px] flex items-center">
                        <input
                          id="timelapse-scrubber"
                          type="range"
                          min={0}
                          max={Math.max(0, timelapseFrames.length - 1)}
                          value={frameIndex}
                          disabled={timelapseFrames.length < 2 || isBusy}
                          onChange={(e) => {
                            setIsPlaying(false);
                            setFrameIndex(Number(e.target.value));
                          }}
                          aria-label="Scrub timelapse frames"
                          className="w-full studio-slider disabled:opacity-40"
                        />
                      </div>
                    </div>
                  </div>


                  {/* Speed Selector (1x / 2x / 4x) */}
                  <div>
                    <p className="text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] uppercase tracking-wider mb-2.5">
                      Playback &amp; Export Speed
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {SPEED_OPTIONS.map((speed) => {
                        const selected = speedMultiplier === speed;
                        return (
                          <button
                            key={speed}
                            type="button"
                            disabled={isBusy}
                            aria-pressed={selected}
                            onClick={() => setSpeedMultiplier(speed)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold tabular-nums transition-all cursor-pointer disabled:opacity-50 ${
                              selected
                                ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#F2F7F4] dark:bg-[#183027] text-[#1E4D3B] dark:text-[#74C6A3] ring-1 ring-[#1E4D3B] dark:ring-[#74C6A3]'
                                : 'border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#242220] text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#FAF9F7] dark:hover:bg-[#2B2926]'
                            }`}
                          >
                            {speed}×
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>


                {/* Export Timelapse Video CTA */}
                <div className="space-y-2">
                  {!videoSupported && (
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92]">
                      Video recording isn&apos;t supported in this browser.
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={
                      isBusy || timelapseFrames.length < 2 || !videoSupported
                    }
                    onClick={handleExportTimelapse}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    {busyAction === 'timelapse' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Exporting Timelapse…</span>
                      </>
                    ) : (
                      <>
                        <Film className="w-4 h-4" />
                        <span>Export Timelapse Video</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}


          {activeTab === 'hd-loop' && (
            <div
              id="finish-panel-hd-loop"
              role="tabpanel"
              aria-labelledby="finish-tab-hd-loop"
              className="p-5 sm:p-7 max-w-2xl mx-auto space-y-5"
            >
              {/* Print-Ready HD Photo Card */}
              <section className="rounded-2xl bg-white dark:bg-[#1D1C1A] border border-[#E6E2DA] dark:border-[#302D29] p-5 sm:p-6 space-y-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                      Print-Ready HD Photo
                    </h3>
                    <p className="text-sm text-[#5C574F] dark:text-[#A8A196] mt-1">
                      Full-resolution artwork exported cleanly without framing
                      margins, ready for printing or archiving.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F2EFE9] dark:bg-[#282623] text-[#5C574F] dark:text-[#B5AEA4] text-xs font-semibold tabular-nums shrink-0">
                    2400 × 3200
                  </span>
                </div>


                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={isBusy || !onExportHdPhoto}
                    onClick={() => handleExportHd('png')}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {busyAction === 'hd-png' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Rendering PNG…</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download HD PNG</span>
                      </>
                    )}
                  </button>


                  <button
                    type="button"
                    disabled={isBusy || !onExportHdPhoto}
                    onClick={() => handleExportHd('jpeg')}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-[#FAF9F7] dark:bg-[#242220] text-[#1F1D1B] dark:text-[#F3F0EA] text-sm font-semibold hover:bg-[#F2EFE9] dark:hover:bg-[#2E2B28] active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {busyAction === 'hd-jpeg' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Rendering JPG…</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-4 h-4" />
                        <span>Download HD JPG</span>
                      </>
                    )}
                  </button>
                </div>


                {!onExportHdPhoto && (
                  <p className="text-xs text-[#6B655D] dark:text-[#A39C92]">
                    HD photo export is not connected in this view.
                  </p>
                )}
              </section>


              {/* 4-Second Seamless FX Loop Video Card */}
              <section className="rounded-2xl bg-white dark:bg-[#1D1C1A] border border-[#E6E2DA] dark:border-[#302D29] p-5 sm:p-6 space-y-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
                      <span>4-Second Seamless FX Loop</span>
                    </h3>
                    <p className="text-sm text-[#5C574F] dark:text-[#A8A196] mt-1">
                      Capture twinkling lights, falling snow, and animated
                      shimmer strokes in a 4-second video (MP4 or WebM, depending on your browser). PNG and JPEG save a still image.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F2EFE9] dark:bg-[#282623] text-[#5C574F] dark:text-[#B5AEA4] text-xs font-semibold tabular-nums shrink-0">
                    4s Loop
                  </span>
                </div>


                {canExportFxLoop ? (
                  <div className="space-y-3 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleExportFxLoop}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {busyAction === 'fx-loop' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="tabular-nums">
                            Rendering FX Loop ({fxLoopProgress}%)…
                          </span>
                        </>
                      ) : (
                        <>
                          <Film className="w-4 h-4" />
                          <span>Export 4s FX Loop Video</span>
                        </>
                      )}
                    </button>


                    {(busyAction === 'fx-loop' || fxLoopProgress > 0) && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-[#5C574F] dark:text-[#A8A196] tabular-nums">
                          <span>
                            {busyAction === 'fx-loop'
                              ? 'Recording seamless animation…'
                              : 'Render complete'}
                          </span>
                          <span className="font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                            {fxLoopProgress}%
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label="FX loop export progress"
                          aria-valuenow={fxLoopProgress}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="w-full h-2.5 rounded-full bg-[#ECE8E0] dark:bg-[#2C2926] overflow-hidden"
                        >
                          <div
                            className="h-full bg-[#1E4D3B] dark:bg-[#74C6A3] rounded-full transition-[width] duration-150 ease-out"
                            style={{ width: `${fxLoopProgress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#FAF9F7] dark:bg-[#242220] border border-[#E6E2DA] dark:border-[#322F2B] px-4 py-3.5 text-sm text-[#5C574F] dark:text-[#A8A196] leading-relaxed">
                    {!hasAnimatedFx ? (
                      <p>
                        No animated FX strokes painted yet. Add a few touches
                        with an animated brush (like sparkle, snowfall, or
                        twinkle) to unlock the 4-second seamless loop video.
                      </p>
                    ) : !videoSupported ? (
                      <p>
                        Loop video recording isn&apos;t supported in this
                        browser. You can still download print-ready 2400 × 3200
                        HD PNG and JPG files above.
                      </p>
                    ) : (
                      <p>
                        FX loop video export is not available in this view.
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


export default FinishKeepsakeModal;