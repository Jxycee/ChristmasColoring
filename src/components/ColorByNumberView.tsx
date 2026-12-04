import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Eye, Grid2x2, Sparkles, Upload } from 'lucide-react';
import {
  COLOR_BY_NUMBER_PAGES,
  type CbnCategory,
  type ColorByNumberPageDef,
} from '../data/colorByNumberPages';
import { convertImageToLineArt } from '../lib/lineArtConverter';

interface ColorByNumberViewProps {
  onStartColorByNumber: (page: ColorByNumberPageDef) => void;
}

const CATEGORIES: (CbnCategory | 'All')[] = [
  'All',
  'Christmas',
  'Holiday Baking',
  'Cute Pets',
  'Cozy Winter',
  '2000s Fall',
  '2000s Halloween',
];

function readSavedPercent(pageId: string): number {
  try {
    const raw = localStorage.getItem(`cbn_meta_${pageId}`);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { filled?: number; total?: number };
    if (!parsed.total || parsed.total <= 0) return 0;
    return Math.min(100, Math.round(((parsed.filled ?? 0) / parsed.total) * 100));
  } catch {
    return 0;
  }
}

export const ColorByNumberView: React.FC<ColorByNumberViewProps> = ({
  onStartColorByNumber,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CbnCategory | 'All'>('All');
  const [showColorPreview, setShowColorPreview] = useState(true);
  const [convertingCustom, setConvertingCustom] = useState(false);
  const [customError, setCustomError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filteredPages = useMemo(() => {
    if (selectedCategory === 'All') return COLOR_BY_NUMBER_PAGES;
    return COLOR_BY_NUMBER_PAGES.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  const handleCustomOptimizeFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCustomError('Please select a JPG, PNG, or WebP image.');
      return;
    }
    setCustomError('');
    setConvertingCustom(true);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setConvertingCustom(false);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          // Run through perfected bold line-art generator with gap closing so regions are Tap-to-Color ready
          const lineArt = convertImageToLineArt(
            img,
            {
              mode: 'bold',
              thickness: 2,
              detail: 48,
              contrast: 84,
              preset: 'scene',
              closeGaps: true,
            },
            900,
            1200
          );
          const cleanTitle =
            file.name
              .replace(/\.[^.]+$/, '')
              .replace(/[-_]+/g, ' ')
              .trim() || 'Custom Tap-to-Color';
          const customPage: ColorByNumberPageDef = {
            id: `cbn-custom-${Date.now()}`,
            title: `${cleanTitle} (Tap-Optimized)`,
            category: 'Christmas',
            difficulty: 'Detailed',
            kind: 'raster-optimized',
            stockImageUrl: lineArt.previewWhiteDataUrl,
            palette: COLOR_BY_NUMBER_PAGES[0].palette,
          };
          setConvertingCustom(false);
          onStartColorByNumber(customPage);
        } catch (err) {
          setConvertingCustom(false);
          setCustomError(err instanceof Error ? err.message : 'Failed to optimize image.');
        }
      };
      img.onerror = () => {
        setConvertingCustom(false);
        setCustomError('Could not load image.');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6E2DA] dark:border-[#2C2926] mb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3] text-xs font-semibold mb-2.5">
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>Tap-to-Color by Number · Region-Optimized</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tracking-tight">
            Color by Number
          </h1>
          <p className="text-sm text-[#5C574F] dark:text-[#A39C92] mt-1.5 max-w-2xl">
            Pick a number, watch matching shapes shimmer, and tap to fill with crisp zero-gap edges—every page is optimized with clean closed regions and smart number placement.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowColorPreview((v) => !v)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#1E1D1B] text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#292724] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
            <span>{showColorPreview ? 'Color Preview On' : 'Outlines Only'}</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleCustomOptimizeFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={convertingCustom}
            onClick={() => fileRef.current?.click()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{convertingCustom ? 'Optimizing…' : 'Convert Photo to Numbered'}</span>
          </button>
        </div>
      </div>

      {customError && (
        <div className="mb-5 rounded-xl border border-[#B5384B]/30 bg-[#B5384B]/8 px-4 py-2.5 text-xs text-[#B5384B] dark:text-[#F4909F]">
          {customError}
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-7">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#1E4D3B] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1E1D1B] border border-[#DFDBD2] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Pages Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredPages.map((page) => {
          const pct = readSavedPercent(page.id);
          const previewUrl =
            page.kind === 'vector' && page.vectorSpec
              ? page.previewThumbnailSvg && showColorPreview
                ? page.previewThumbnailSvg
                : undefined
              : showColorPreview
              ? page.referenceColorUrl || page.stockImageUrl
              : page.stockImageUrl;
          const isColoredOnlyOutlines =
            !showColorPreview &&
            (page.kind === 'vector' ||
              (page.referenceColorUrl && page.referenceColorUrl === page.stockImageUrl));

          return (
            <article
              key={page.id}
              className="group bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden shadow-xs hover:shadow-md hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/50 transition-all flex flex-col"
            >
              <button
                type="button"
                onClick={() => onStartColorByNumber(page)}
                className="relative aspect-[3/4] w-full bg-[#FAF9F7] dark:bg-[#242220] overflow-hidden cursor-pointer text-left"
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={page.title}
                    loading="lazy"
                    className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                      isColoredOnlyOutlines ? 'grayscale contrast-125 opacity-85' : ''
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#7A746B]">
                    Tap-to-Color Scene
                  </div>
                )}

                {/* Top badges */}
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#181715]/80 text-white backdrop-blur-xs">
                    {page.palette.length} colors · {page.difficulty}
                  </span>
                  {pct > 0 && (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#1E4D3B] text-white inline-flex items-center gap-1 shadow-xs">
                      {pct === 100 && <CheckCircle2 className="w-3 h-3" />}
                      {pct}%
                    </span>
                  )}
                </div>

                {/* Color swatches preview strip */}
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/90 dark:bg-[#181715]/88 backdrop-blur-xs border border-black/5 dark:border-white/10">
                  {page.palette.slice(0, 8).map((c) => (
                    <span
                      key={c.num}
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  {page.palette.length > 8 && (
                    <span className="text-[10px] font-semibold text-[#5C574F] dark:text-[#A8A196] ml-auto">
                      +{page.palette.length - 8}
                    </span>
                  )}
                </div>
              </button>

              <div className="p-4 flex items-center justify-between gap-3 mt-auto">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                    {page.title}
                  </h2>
                  <p className="text-[11px] text-[#7A746B] dark:text-[#9E978C] mt-0.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#1E4D3B] dark:text-[#74C6A3]" />
                    <span>{page.kind === 'vector' ? 'Crisp Vector Regions' : 'Region-Optimized'}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onStartColorByNumber(page)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors shrink-0 cursor-pointer"
                >
                  {pct > 0 && pct < 100 ? 'Resume' : 'Play'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
};
