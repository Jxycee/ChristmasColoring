import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Columns2,
  Download,
  ImagePlus,
  Paintbrush,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  convertImageToLineArt,
  prepareDirectColoringImage,
  type LineArtOptions,
  type LineArtPreset,
  type LineArtResult,
} from '../lib/lineArtConverter';
import { HERO_STUDIO_IMAGE, STOCK_COLORING_PAGES } from '../data/stockPages';
import type { LineStyle } from '../types';

type CustomUploadMode = 'direct' | 'fine' | 'bold';
type PreviewViewMode = 'line' | 'split' | 'original';

const PRESET_LABELS: { id: LineArtPreset; label: string; hint: string }[] = [
  { id: 'balanced', label: 'Balanced', hint: 'All-around photo & color edge detection' },
  { id: 'portrait', label: 'Portraits', hint: 'Smooth skin tones, crisp eyes & smiles' },
  { id: 'pets', label: 'Pets & Fur', hint: 'Crisp whiskers, noses & cozy fur tufts' },
  { id: 'scene', label: 'Cozy Scene', hint: 'Clean rooms, baking & holiday props' },
  { id: 'cleanup', label: 'Sketch Cleanup', hint: 'Whitens paper & sharpens pencil/ink scans' },
];

interface CustomArtViewProps {
  onStartCustomColoring: (payload: {
    title: string;
    lineStyle: LineStyle;
    transparentOverlayDataUrl: string;
    previewWhiteDataUrl: string;
  }) => void;
}

export const CustomArtView: React.FC<CustomArtViewProps> = ({
  onStartCustomColoring,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>('');
  const [artworkTitle, setArtworkTitle] = useState('My Custom Coloring Page');
  const [previewMode, setPreviewMode] = useState<PreviewViewMode>('line');
  const [splitPercent, setSplitPercent] = useState(50);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [uploadMode, setUploadMode] = useState<CustomUploadMode>('direct');
  const [options, setOptions] = useState<LineArtOptions>({
    mode: 'bold',
    thickness: 2,
    detail: 62,
    contrast: 78,
    preset: 'balanced',
    closeGaps: true,
  });

  const [result, setResult] = useState<LineArtResult | null>(null);

  const loadImageFromSrc = (
    src: string,
    titleSuggestion: string,
    suggestedMode?: CustomUploadMode
  ) => {
    setErrorMsg('');
    setProcessing(true);
    if (suggestedMode) {
      setUploadMode(suggestedMode);
      if (suggestedMode === 'fine' || suggestedMode === 'bold') {
        setOptions((prev) => ({ ...prev, mode: suggestedMode }));
      }
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setSourceImage(img);
      setSourcePreviewUrl(src);
      setArtworkTitle(titleSuggestion);
      setPreviewMode('line');
    };
    img.onerror = () => {
      setProcessing(false);
      setErrorMsg('Could not read that image file. Please try a JPG, PNG, or WebP image.');
    };
    img.src = src;
  };

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (JPG, PNG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const cleanName = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        loadImageFromSrc(reader.result, cleanName || 'My Custom Coloring Page');
      }
    };
    reader.readAsDataURL(file);
  };

  // Re-run preparation automatically whenever image, mode, or line settings change
  useEffect(() => {
    if (!sourceImage) return;
    setErrorMsg('');
    setProcessing(true);
    const timer = window.setTimeout(() => {
      try {
        const prepared =
          uploadMode === 'direct'
            ? prepareDirectColoringImage(sourceImage, 1200, 1600)
            : convertImageToLineArt(
                sourceImage,
                { ...options, mode: uploadMode },
                1200,
                1600
              );
        setResult(prepared);
      } catch (err) {
        // Never enable Start or Download with a stale preview after a failed conversion.
        setResult(null);
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to prepare image right now.'
        );
      } finally {
        setProcessing(false);
      }
    }, 50);
    return () => window.clearTimeout(timer);
  }, [sourceImage, uploadMode, options]);

  const selectMode = (mode: CustomUploadMode) => {
    setUploadMode(mode);
    if (mode === 'fine') {
      setOptions((prev) => ({
        ...prev,
        mode: 'fine',
        thickness: 1,
        detail: 74,
        contrast: 82,
      }));
    } else if (mode === 'bold') {
      setOptions((prev) => ({
        ...prev,
        mode: 'bold',
        thickness: 2,
        detail: 58,
        contrast: 80,
      }));
    }
  };

  const handleDownloadLineArt = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.previewWhiteDataUrl;
    link.download = `${artworkTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${uploadMode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const sampleColoringPage = STOCK_COLORING_PAGES[0];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="pb-6 border-b border-[#E6E2DA] dark:border-[#2C2926] mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tracking-tight">
          Upload &amp; Custom Coloring Art
        </h1>
        <p className="text-sm text-[#5C574F] dark:text-[#A39C92] mt-1.5 max-w-2xl">
          Import any ready-to-color coloring page with zero edits, or convert a personal photo into
          delicate fine line art or bold cartoony outlines.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Controls Panel */}
        <section className="lg:col-span-5 bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] p-6 space-y-6">
          {/* Upload Area */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className="w-full min-h-[120px] rounded-2xl border-2 border-dashed border-[#D6D0C4] dark:border-[#3E3A34] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] bg-[#FAF9F7] dark:bg-[#242220] hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition-colors p-5 flex flex-col items-center justify-center text-center cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3] flex items-center justify-center mb-2.5">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                {sourceImage ? 'Upload a Different Image' : 'Choose an image or drop it here'}
              </span>
              <span className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                Existing coloring pages, line drawings, or photos · Private on-device
              </span>
            </button>

            {!sourceImage && (
              <div className="grid grid-cols-2 gap-2.5 mt-3">
                <button
                  type="button"
                  onClick={() =>
                    loadImageFromSrc(
                      sampleColoringPage.imageUrl,
                      sampleColoringPage.title,
                      'direct'
                    )
                  }
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E2DA] dark:border-[#34302C] text-xs font-medium text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4D3B] dark:text-[#74C6A3] shrink-0" />
                  <span>Try Direct Page</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    loadImageFromSrc(HERO_STUDIO_IMAGE, 'Cozy Desk Sketch', 'bold')
                  }
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E2DA] dark:border-[#34302C] text-xs font-medium text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1E4D3B] dark:text-[#74C6A3] shrink-0" />
                  <span>Try Photo to Line</span>
                </button>
              </div>
            )}

            {processing && <p role="status" className="flex items-center gap-2 text-sm"><span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"/>Preparing your preview…</p>}
            {errorMsg && (
              <p className="mt-3 text-xs text-[#B5384B] dark:text-[#F4909F] font-medium">{errorMsg}</p>
            )}
          </div>

          {/* 3-Mode Import Selector: Direct Ready-to-Color vs Fine Line Art vs Bold Cartoony */}
          <div>
            <label className="block text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] mb-2.5">
              Import Mode
            </label>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => selectMode('direct')}
                className={`w-full min-h-[68px] p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  uploadMode === 'direct'
                    ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/6 dark:bg-[#1E4D3B]/25 ring-1 ring-[#1E4D3B] dark:ring-[#74C6A3]'
                    : 'border-[#E6E2DA] dark:border-[#322F2B] bg-white dark:bg-[#242220] hover:bg-[#FAF9F7] dark:hover:bg-[#2B2926]'
                }`}
              >
                <span className="block text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                  Ready-to-Color Page (No Edits)
                </span>
                <span className="block text-xs text-[#6B655D] dark:text-[#A39C92] mt-1 leading-snug">
                  Keep your uploaded coloring sheet exactly as drawn — skips line generation so you
                  can color straight away
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => selectMode('fine')}
                  className={`min-h-[76px] p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    uploadMode === 'fine'
                      ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/6 dark:bg-[#1E4D3B]/25 ring-1 ring-[#1E4D3B] dark:ring-[#74C6A3]'
                      : 'border-[#E6E2DA] dark:border-[#322F2B] bg-white dark:bg-[#242220] hover:bg-[#FAF9F7] dark:hover:bg-[#2B2926]'
                  }`}
                >
                  <span className="block text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                    Fine Line Art
                  </span>
                  <span className="block text-xs text-[#6B655D] dark:text-[#A39C92] mt-1 leading-snug">
                    Convert a photo into delicate ink contours
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectMode('bold')}
                  className={`min-h-[76px] p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    uploadMode === 'bold'
                      ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/6 dark:bg-[#1E4D3B]/25 ring-1 ring-[#1E4D3B] dark:ring-[#74C6A3]'
                      : 'border-[#E6E2DA] dark:border-[#322F2B] bg-white dark:bg-[#242220] hover:bg-[#FAF9F7] dark:hover:bg-[#2B2926]'
                  }`}
                >
                  <span className="block text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                    Bold Cartoony
                  </span>
                  <span className="block text-xs text-[#6B655D] dark:text-[#A39C92] mt-1 leading-snug">
                    Convert a photo into chunky cozy outlines
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Line Refinements — Only shown when converting a photo into line art */}
          {uploadMode === 'direct' ? (
            <div className="pt-2 border-t border-[#ECE8E0] dark:border-[#2C2926]">
              <div className="rounded-xl bg-[#FAF9F7] dark:bg-[#242220] border border-[#E6E2DA] dark:border-[#322F2B] p-3.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3] shrink-0 mt-0.5" />
                <p className="text-xs text-[#5C574F] dark:text-[#B5AEA4] leading-relaxed">
                  Original line art preserved untouched. White paper becomes transparent in the
                  studio so every brush, blend, and tap-to-fill flows cleanly underneath your lines.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-2 border-t border-[#ECE8E0] dark:border-[#2C2926]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#5C574F] dark:text-[#B5AEA4]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Photo Line Refinements</span>
              </div>

              <div>
                <span className="block text-xs text-[#5C574F] dark:text-[#A8A196] mb-1.5">
                  Subject Optimization Preset
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_LABELS.map((preset) => {
                    const active = (options.preset ?? 'balanced') === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.hint}
                        onClick={() =>
                          setOptions((prev) => ({ ...prev, preset: preset.id }))
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                            : 'bg-[#FAF9F7] dark:bg-[#242220] text-[#5C574F] dark:text-[#B5AEA4] border-[#DFDBD2] dark:border-[#34302C] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#7A746B] dark:text-[#9E978C] mt-1.5">
                  {PRESET_LABELS.find((p) => p.id === (options.preset ?? 'balanced'))?.hint}
                </p>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#5C574F] dark:text-[#A8A196]">Line Thickness</span>
                  <span className="font-medium text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                    {options.thickness} / 5
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={options.thickness}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, thickness: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#5C574F] dark:text-[#A8A196]">Detail Sensitivity</span>
                  <span className="font-medium text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                    {options.detail}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={95}
                  step={1}
                  value={options.detail}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, detail: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[#5C574F] dark:text-[#A8A196]">Ink Contrast</span>
                  <span className="font-medium text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                    {options.contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={1}
                  value={options.contrast}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer select-none">
                <div>
                  <span className="block text-xs font-medium text-[#1F1D1B] dark:text-[#F3F0EA]">
                    Seal Micro-Gaps for Tap-to-Fill
                  </span>
                  <span className="block text-[11px] text-[#7A746B] dark:text-[#9E978C]">
                    Closes tiny 1–2px contour breaks so fill paint stays inside regions
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={options.closeGaps !== false}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, closeGaps: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#1E4D3B] rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
          )}

          {/* Editable Title + Launch CTA */}
          <div className="pt-2 border-t border-[#ECE8E0] dark:border-[#2C2926] space-y-4">
            <div>
              <label
                htmlFor="custom-art-title"
                className="block text-xs font-semibold text-[#5C574F] dark:text-[#A8A196] mb-1.5"
              >
                Page Title
              </label>
              <input
                id="custom-art-title"
                type="text"
                maxLength={120}
                value={artworkTitle}
                onChange={(e) => setArtworkTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-[#FAF9F7] dark:bg-[#242220] text-sm text-[#1F1D1B] dark:text-[#F3F0EA] focus:outline-none focus:ring-2 focus:ring-[#1E4D3B]/30 dark:focus:ring-[#74C6A3]/30 focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={!result || processing}
                onClick={() => {
                  if (!result) return;
                  onStartCustomColoring({
                    title: artworkTitle.trim() || 'Custom Coloring Page',
                    lineStyle: uploadMode === 'direct' ? 'standard' : uploadMode,
                    transparentOverlayDataUrl: result.transparentOverlayDataUrl,
                    previewWhiteDataUrl: result.previewWhiteDataUrl,
                  });
                }}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] disabled:opacity-45 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Paintbrush className="w-4 h-4" />
                <span>Start Coloring Page</span>
              </button>

              <button
                type="button"
                disabled={!result || processing}
                onClick={handleDownloadLineArt}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-white dark:bg-[#242220] text-[#1F1D1B] dark:text-[#F3F0EA] text-sm font-medium hover:bg-[#F3F0EA] dark:hover:bg-[#2E2B28] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: Live Preview Canvas */}
        <section className="lg:col-span-7 bg-[#F2EFE9] dark:bg-[#11100F] rounded-3xl border border-[#E6E2DA] dark:border-[#2C2926] p-5 sm:p-8 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-4">
            <span className="text-xs font-medium text-[#5C574F] dark:text-[#A8A196]">
              {result
                ? uploadMode === 'direct'
                  ? 'Ready-to-Color Page Preview (Original Lines)'
                  : `${uploadMode === 'bold' ? 'Bold Cartoony' : 'Fine Line Art'} Preview`
                : 'Live Coloring Page Preview'}
            </span>
            {sourceImage && uploadMode !== 'direct' && (
              <div className="flex items-center p-1 bg-white/80 dark:bg-[#22201E] rounded-xl border border-[#DFDBD2] dark:border-[#34302C]">
                <button
                  type="button"
                  onClick={() => setPreviewMode('line')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    previewMode === 'line'
                      ? 'bg-[#1E4D3B] text-white'
                      : 'text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  Line Art
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('split')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                    previewMode === 'split'
                      ? 'bg-[#1E4D3B] text-white'
                      : 'text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Compare</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('original')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    previewMode === 'original'
                      ? 'bg-[#1E4D3B] text-white'
                      : 'text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  Original
                </button>
              </div>
            )}
          </div>

          <div
            className="w-full max-w-[480px] aspect-[3/4] bg-white rounded-2xl border border-[#DFDBD2] dark:border-white/50 shadow-sm dark:shadow-[0_0_0_1px_rgba(255,255,255,0.45),0_0_24px_rgba(255,255,255,0.18),0_18px_40px_rgba(0,0,0,0.7)] p-3 flex items-center justify-center relative overflow-hidden"
            onPointerMove={(e) => {
              if (previewMode !== 'split' || e.buttons !== 1) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
              setSplitPercent(pct);
            }}
            onPointerDown={(e) => {
              if (previewMode !== 'split') return;
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
              setSplitPercent(pct);
            }}
          >
            {!sourceImage ? (
              <div className="text-center p-8 max-w-xs">
                <div className="w-14 h-14 rounded-2xl bg-[#F5F2EC] text-[#7A746B] flex items-center justify-center mx-auto mb-4">
                  <ImagePlus className="w-7 h-7" />
                </div>
                <h2 className="font-display text-xl font-semibold text-[#1F1D1B] mb-1.5">
                  {processing ? 'Preparing your preview…' : 'Upload any page or photo'}
                </h2>
                <p className="text-xs text-[#6B655D] leading-relaxed">
                  Import your favorite printable coloring sheets directly with no edits, or turn
                  personal photos into fine-line or bold cartoony art.
                </p>
              </div>
            ) : previewMode === 'split' && uploadMode !== 'direct' ? (
              <>
                <img
                  src={result?.previewWhiteDataUrl || sourcePreviewUrl}
                  alt="Generated coloring page preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-lg select-none pointer-events-none"
                />
                <div
                  className="absolute inset-3 overflow-hidden rounded-lg pointer-events-none"
                  style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                >
                  <img
                    src={sourcePreviewUrl}
                    alt="Original photo side"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain bg-white select-none"
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute top-3 bottom-3 w-0.5 bg-[#1E4D3B] shadow-[0_0_8px_rgba(0,0,0,0.35)] pointer-events-none"
                  style={{ left: `${splitPercent}%` }}
                >
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#1E4D3B] text-white text-[10px] font-bold flex items-center justify-center shadow-md">
                    ↔
                  </div>
                </div>
                {processing && (
                  <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="text-sm font-medium text-[#1E4D3B]">
                      Refining ink lines…
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <img
                  src={
                    previewMode === 'original'
                      ? sourcePreviewUrl
                      : result?.previewWhiteDataUrl || sourcePreviewUrl
                  }
                  alt={previewMode === 'original' ? 'Original uploaded image' : 'Prepared coloring page preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-lg"
                />
                {processing && (
                  <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="text-sm font-medium text-[#1E4D3B]">
                      {uploadMode === 'direct' ? 'Preparing coloring sheet…' : 'Refining ink lines…'}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
