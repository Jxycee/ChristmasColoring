import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Search, Star, X } from 'lucide-react';
import type { BrushCategory, BrushPreset, BrushSettings, BrushType } from '../types';
import { BRUSH_CATEGORIES, BRUSH_PRESETS } from '../data/palettes';
import {
  createBrushEngineState,
  renderBrushSegment,
  resetBrushStrokeState,
} from '../lib/brushEngine';
import {
  appendFxStrokeSegment,
  createFxRecorderState,
  createFxStroke,
  isAnimatedFxBrush,
  renderAnimatedFxLayer,
} from '../lib/animatedFx';
import { BRUSH_ICONS } from './brushIcons';

interface BrushLibraryDrawerProps {
  open: boolean;
  activeBrushType: BrushType;
  activeColor: string;
  favorites: BrushType[];
  onSelectBrush: (type: BrushType) => void;
  onToggleFavorite: (type: BrushType) => void;
  onResetFavorites: () => void;
  onClose: () => void;
}

type LibraryTab = 'favorites' | BrushCategory;

const CORE_TOOL_SET = new Set<BrushType>(['blender', 'fill', 'eraser', 'eyedropper']);

// Cache rendered stroke previews so re-opening or switching tabs is instantaneous on iPad
const previewCache = new Map<string, string>();

function renderPresetStrokePreview(preset: BrushPreset): string {
  const cached = previewCache.get(preset.id);
  if (cached) return cached;

  const w = 220;
  const h = 44;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  const isDarkPreview =
    preset.isLightFx ||
    preset.id === 'snow' ||
    preset.id === 'clouds' ||
    preset.id === 'lace' ||
    preset.id === 'bokeh';

  // Background paper swatch — deep botanical charcoal for luminous/white brushes, warm cotton for pigments
  if (isDarkPreview) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1D2724');
    bg.addColorStop(1, '#2B3833');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, w, h);
  }

  const demoColor =
    preset.suggestedColor ||
    (preset.id === 'marker'
      ? '#9E2A3B'
      : preset.id === 'pencil'
      ? '#2E6249'
      : preset.id === 'pen'
      ? '#272420'
      : preset.id === 'crayon'
      ? '#C86733'
      : preset.id === 'oil'
      ? '#355E8C'
      : preset.id === 'watercolor'
      ? '#5B8FB9'
      : preset.id === 'pastel'
      ? '#D9818B'
      : '#234E3C');

  if (preset.id === 'fill') {
    ctx.fillStyle = '#234E3C';
    ctx.beginPath();
    ctx.roundRect(14, 9, w - 28, h - 18, 9);
    ctx.fill();
    ctx.strokeStyle = '#1F1D1B';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (preset.id === 'eyedropper') {
    const swatches = ['#9E2A3B', '#D9A043', '#234E3C', '#5B8FB9', '#8B5A38'];
    swatches.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(36 + idx * 37, h / 2, 11, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (preset.id === 'eraser') {
    // Show clean painted band with an erased diagonal swath through the middle
    ctx.fillStyle = '#C96F5B';
    ctx.fillRect(14, 11, w - 28, h - 22);
    ctx.fillStyle = '#FAF8F3';
    ctx.beginPath();
    ctx.moveTo(86, 6);
    ctx.lineTo(138, 6);
    ctx.lineTo(122, h - 6);
    ctx.lineTo(70, h - 6);
    ctx.closePath();
    ctx.fill();
  } else if (preset.id === 'blender') {
    const grad = ctx.createLinearGradient(16, 0, w - 16, 0);
    grad.addColorStop(0, '#9E2A3B');
    grad.addColorStop(0.5, '#D9A043');
    grad.addColorStop(1, '#234E3C');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(16, 11, w - 32, h - 22, 11);
    ctx.fill();
  } else if (isAnimatedFxBrush(preset.id)) {
    const strokeSize = Math.min(20, Math.max(12, preset.defaultSize * 0.56));
    const fxStroke = createFxStroke(preset.id, demoColor, strokeSize, preset.defaultOpacity);
    fxStroke.seed = 421;
    const rec = createFxRecorderState();
    const steps = 32;
    let prev = { x: 18, y: h / 2, pressure: 0.72 };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = 18 + (w - 36) * t;
      const y = h / 2 + Math.sin(t * Math.PI * 2) * 8.5;
      const pressure = 0.48 + Math.sin(t * Math.PI) * 0.48;
      const next = { x, y, pressure };
      appendFxStrokeSegment(fxStroke, prev, next, rec);
      prev = next;
    }
    renderAnimatedFxLayer(ctx, [fxStroke], 0.85, 1);
  } else {
    const engineState = createBrushEngineState();
    resetBrushStrokeState(engineState);
    engineState.fxSeed = 137;
    const previewSettings: BrushSettings = {
      type: preset.id,
      size: Math.min(22, Math.max(6, preset.defaultSize * 0.62)),
      opacity: Math.max(0.65, preset.defaultOpacity),
      flow: preset.defaultFlow,
      blendStrength: 0.65,
      color: demoColor,
      pressureSensitivity: true,
    };
    const steps = 38;
    let prev = {
      x: 16,
      y: h / 2 + 2,
      pressure: 0.45,
      tiltX: 0,
      tiltY: 0,
      pointerType: 'pen',
    };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const next = {
        x: 16 + (w - 32) * t,
        y: h / 2 + Math.sin(t * Math.PI * 2) * 8.5,
        pressure: 0.35 + Math.sin(t * Math.PI) * 0.62,
        tiltX: 0,
        tiltY: 0,
        pointerType: 'pen',
      };
      renderBrushSegment(ctx, prev, next, previewSettings, engineState);
      prev = next;
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  previewCache.set(preset.id, dataUrl);
  return dataUrl;
}

const BrushPreviewThumb: React.FC<{ preset: BrushPreset }> = React.memo(({ preset }) => {
  const [src, setSrc] = useState<string>(() => previewCache.get(preset.id) || '');

  useEffect(() => {
    if (src) return;
    const url = renderPresetStrokePreview(preset);
    setSrc(url);
  }, [preset, src]);

  return (
    <div className="w-full h-11 rounded-lg overflow-hidden border border-[#E6E2DA] dark:border-[#34302C] bg-[#FAF8F3]">
      {src && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover block"
        />
      )}
    </div>
  );
});
BrushPreviewThumb.displayName = 'BrushPreviewThumb';

export const BrushLibraryDrawer: React.FC<BrushLibraryDrawerProps> = ({
  open,
  activeBrushType,
  favorites,
  onSelectBrush,
  onToggleFavorite,
  onResetFavorites,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LibraryTab>('favorites');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return BRUSH_PRESETS.filter((p) => {
        const hay = [
          p.label,
          p.shortLabel,
          p.description,
          p.category,
          ...(p.keywords || []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }
    if (activeTab === 'favorites') {
      return favorites
        .map((id) => BRUSH_PRESETS.find((b) => b.id === id))
        .filter((b): b is BrushPreset => Boolean(b));
    }
    return BRUSH_PRESETS.filter((b) => b.category === activeTab);
  }, [activeTab, favorites, searchQuery]);

  const activeCategoryMeta = useMemo(() => {
    if (searchQuery.trim()) {
      return {
        label: `Search Results (${filteredPresets.length})`,
        description: 'Tap any brush to start coloring, or star it to pin to your left rail.',
      };
    }
    if (activeTab === 'favorites') {
      return {
        label: `Pinned Favorites (${favorites.length})`,
        description: 'Your quick-access rail brushes. Star any brush in the library to pin it here.',
      };
    }
    const found = BRUSH_CATEGORIES.find((c) => c.id === activeTab);
    return {
      label: found?.label || 'Brushes',
      description: found?.description || '',
    };
  }, [activeTab, favorites.length, filteredPresets.length, searchQuery]);

  if (!open) return null;

  return (
    <>
      {/* Quiet click-away scrim on smaller widths */}
      <div
        className="absolute inset-0 z-20 bg-[#1F1D1B]/12 dark:bg-black/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-label="Brush Library"
        className="absolute top-0 bottom-0 left-[76px] sm:left-[88px] z-30 w-[min(372px,calc(100vw-88px))] bg-[#FAF9F7] dark:bg-[#1A1917] border-r border-[#DFDBD2] dark:border-[#2F2C28] shadow-[12px_0_32px_rgba(31,29,27,0.12)] dark:shadow-[12px_0_40px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-[#E6E2DA] dark:border-[#2F2C28] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] leading-tight">
                Brush Library
              </h2>
              <p className="text-[11px] text-[#6B655D] dark:text-[#A39C92]">
                36 studio brushes · Tap star to pin to rail
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Brush Library"
              className="min-w-[44px] min-h-[44px] rounded-xl text-[#5C574F] dark:text-[#A8A196] hover:bg-[#EFECE6] dark:hover:bg-[#292724] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A8378] dark:text-[#8E877D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chrome, rust, knit, fire, fur…"
              aria-label="Search brushes"
              className="w-full min-h-[40px] pl-9 pr-9 rounded-xl bg-white dark:bg-[#242220] border border-[#E0DBD1] dark:border-[#37332E] text-xs text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#969086] dark:placeholder:text-[#7F786E] focus:outline-none focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear brush search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#7A746B] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Single-Line Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto studio-scroll pb-0.5 -mx-1 px-1">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTab('favorites');
              }}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors cursor-pointer ${
                !searchQuery && activeTab === 'favorites'
                  ? 'bg-[#1E4D3B] text-white'
                  : 'bg-white dark:bg-[#242220] border border-[#E6E2DA] dark:border-[#34302C] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
              }`}
            >
              <Star className="w-3 h-3 fill-current" />
              <span>Favorites</span>
            </button>
            {BRUSH_CATEGORIES.map((cat) => {
              const isCurrent = !searchQuery && activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab(cat.id);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isCurrent
                      ? cat.id === 'fx'
                        ? 'bg-[#8F5B14] text-white'
                        : 'bg-[#1E4D3B] text-white'
                      : 'bg-white dark:bg-[#242220] border border-[#E6E2DA] dark:border-[#34302C] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Subtitle & Optional Reset */}
        <div className="px-4 py-2.5 bg-[#F4F1EB]/70 dark:bg-[#201E1C] border-b border-[#ECE8E0] dark:border-[#2F2C28] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
              {activeCategoryMeta.label}
            </p>
            <p className="text-[11px] text-[#6B655D] dark:text-[#A39C92] leading-snug line-clamp-1">
              {activeCategoryMeta.description}
            </p>
          </div>
          {!searchQuery && activeTab === 'favorites' && (
            <button
              type="button"
              onClick={onResetFavorites}
              title="Reset Favorites rail to curated starter set"
              className="min-h-[32px] px-2 rounded-lg text-[11px] font-medium text-[#5C574F] dark:text-[#B5AEA4] hover:bg-white dark:hover:bg-[#2A2724] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Brush Cards List */}
        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-2.5">
          {filteredPresets.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#1F1D1B] dark:text-[#F3F0EA]">
                No matching brushes
              </p>
              <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                Try searching for &ldquo;chrome&rdquo;, &ldquo;rust&rdquo;, &ldquo;knit&rdquo;,
                &ldquo;fire&rdquo;, or &ldquo;snow&rdquo;.
              </p>
            </div>
          ) : (
            filteredPresets.map((preset) => {
              const Icon = BRUSH_ICONS[preset.id];
              const isSelected = activeBrushType === preset.id;
              const isPinned = favoriteSet.has(preset.id);
              const isCoreTool = CORE_TOOL_SET.has(preset.id);

              return (
                <div
                  key={preset.id}
                  className={`rounded-xl border transition-colors bg-white dark:bg-[#22201E] ${
                    isSelected
                      ? preset.isLightFx
                        ? 'border-[#8F5B14] dark:border-[#D9A043] ring-1 ring-[#8F5B14]/30 dark:ring-[#D9A043]/35'
                        : 'border-[#1E4D3B] dark:border-[#74C6A3] ring-1 ring-[#1E4D3B]/25 dark:ring-[#74C6A3]/30'
                      : 'border-[#E6E2DA] dark:border-[#312E2A] hover:border-[#CFC9BE] dark:hover:border-[#49443E]'
                  }`}
                >
                  <div className="p-2.5 flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBrush(preset.id);
                        onClose();
                      }}
                      className="flex-1 min-w-0 text-left space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? preset.isLightFx
                                ? 'bg-[#8F5B14] text-white'
                                : 'bg-[#1E4D3B] text-white'
                              : preset.isLightFx
                              ? 'bg-[#F5EBD6] dark:bg-[#3A2D18] text-[#8F5B14] dark:text-[#F0C16B]'
                              : 'bg-[#F3F0EA] dark:bg-[#2E2B28] text-[#45413B] dark:text-[#D9D3C9]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                              {preset.label}
                            </span>
                            {preset.isAnimatedFx && (
                              <span className="text-[10px] font-medium text-[#8F5B14] dark:text-[#F0C16B] whitespace-nowrap shrink-0">
                                · Animated
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#6B655D] dark:text-[#A39C92] leading-snug line-clamp-1">
                            {preset.description}
                          </p>
                        </div>
                      </div>

                      <BrushPreviewThumb preset={preset} />
                    </button>

                    {!isCoreTool && (
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(preset.id)}
                        aria-label={
                          isPinned
                            ? `Remove ${preset.label} from Favorites rail`
                            : `Pin ${preset.label} to Favorites rail`
                        }
                        title={
                          isPinned ? 'Pinned to Favorites rail' : 'Pin to Favorites rail'
                        }
                        className={`min-w-[44px] min-h-[44px] -mr-1 -mt-1 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          isPinned
                            ? 'text-[#B87D1E] dark:text-[#F0C16B] hover:bg-[#F5EBD6]/70 dark:hover:bg-[#3A2D18]/70'
                            : 'text-[#B5AEA4] dark:text-[#787167] hover:text-[#6B655D] dark:hover:text-[#D9D3C9] hover:bg-[#F3F0EA] dark:hover:bg-[#2E2B28]'
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`}
                        />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </>
  );
};
