import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock, Cookie,
  Flame,
  Gem,
  Grid2X2,
  Paintbrush,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trees,
  Wand2,
  X,
} from 'lucide-react';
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
  recent: BrushType[];
  onSelectBrush: (type: BrushType) => void;
  onToggleFavorite: (type: BrushType) => void;
  onResetFavorites: () => void;
  onClose: () => void;
}

type LibraryTab = 'recent' | 'favorites' | 'all' | BrushCategory;

const CORE_TOOL_SET = new Set<BrushType>(['blender', 'fill', 'eraser', 'eyedropper']);

interface CategoryTheme {
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentHex: string;
  lightBg: string;
  lightBorder: string;
  lightText: string;
  darkBg: string;
  darkBorder: string;
  darkText: string;
}

const CATEGORY_THEMES: Record<LibraryTab, CategoryTheme> = {
  favorites: {
    label: 'Favorites',
    shortLabel: 'Favorites',
    description: 'Your pinned quick-access rail brushes. Tap any star to customize.',
    icon: Star,
    accentHex: '#D98A16',
    lightBg: '#FEF6E4',
    lightBorder: '#F3D49B',
    lightText: '#9A5B06',
    darkBg: 'rgba(217, 138, 22, 0.18)',
    darkBorder: 'rgba(245, 184, 76, 0.42)',
    darkText: '#F8C96D',
  },
  recent: {
    label:'Recently used', shortLabel:'Recent', description:'Your last four brushes on this device.',
    icon:Clock,accentHex:'#237660',lightBg:'#edf6ee',lightBorder:'#b4d9c6',lightText:'#174438',
    darkBg:'#14392c',darkBorder:'#2d7458',darkText:'#a1e5ba',
  },
  all: {
    label: 'All Brushes',
    shortLabel: 'All',
    description: 'Every studio medium, texture, metallic foil, and 60 fps animated effect.',
    icon: Grid2X2,
    accentHex: '#1E5B43',
    lightBg: '#E7F5EE',
    lightBorder: '#B7DFCC',
    lightText: '#174835',
    darkBg: 'rgba(46, 148, 108, 0.18)',
    darkBorder: 'rgba(84, 196, 152, 0.4)',
    darkText: '#7BE0B8',
  },
  classic: {
    label: 'Classic & Art',
    shortLabel: 'Classic',
    description: 'Alcohol markers, pencils, gouache, airbrush, calligraphy, and fine media.',
    icon: Paintbrush,
    accentHex: '#B83B5E',
    lightBg: '#FDECF1',
    lightBorder: '#F2C1CF',
    lightText: '#8E2544',
    darkBg: 'rgba(214, 79, 117, 0.18)',
    darkBorder: 'rgba(240, 128, 160, 0.4)',
    darkText: '#F79CB5',
  },
  metals: {
    label: 'Metals & Gems',
    shortLabel: 'Metals',
    description: 'Liquid chrome, gold leaf, rose gold, iridescent pearl, glass, and sequins.',
    icon: Gem,
    accentHex: '#3563A8',
    lightBg: '#EAF2FE',
    lightBorder: '#BDD5F9',
    lightText: '#23477E',
    darkBg: 'rgba(78, 136, 224, 0.18)',
    darkBorder: 'rgba(122, 174, 248, 0.4)',
    darkText: '#9AC2FA',
  },
  nature: {
    label: 'Nature & Seasons',
    shortLabel: 'Nature',
    description: 'Pine boughs, autumn leaves, frost, starfields, fur, clouds, holly, and bats.',
    icon: Trees,
    accentHex: '#2B7A4B',
    lightBg: '#E9F7EE',
    lightBorder: '#B5E2C6',
    lightText: '#1D5936',
    darkBg: 'rgba(54, 158, 96, 0.18)',
    darkBorder: 'rgba(98, 206, 140, 0.4)',
    darkText: '#86E2AA',
  },
  cozy: {
    label: 'Cozy & Baking',
    shortLabel: 'Cozy',
    description: 'Cable knit, flannel, sherpa, velvet, stitches, frosting piping, and sprinkles.',
    icon: Cookie,
    accentHex: '#C25E2E',
    lightBg: '#FDF0E8',
    lightBorder: '#F2C9B2',
    lightText: '#8F3F19',
    darkBg: 'rgba(218, 112, 62, 0.18)',
    darkBorder: 'rgba(246, 156, 112, 0.4)',
    darkText: '#F9B38E',
  },
  whimsy: {
    label: 'Whimsy & 2000s',
    shortLabel: 'Whimsy',
    description: 'Peppermint candy, pearls, confetti, halftone, hearts, ribbons, and Y2K neon.',
    icon: Wand2,
    accentHex: '#8E44AD',
    lightBg: '#F6ECFB',
    lightBorder: '#DCC0EB',
    lightText: '#6A2B85',
    darkBg: 'rgba(168, 94, 204, 0.18)',
    darkBorder: 'rgba(202, 142, 234, 0.4)',
    darkText: '#D7A4F4',
  },
  fx: {
    label: 'Animated FX',
    shortLabel: 'FX',
    description: 'Living 60 fps fairy lights, snowfall, cocoa steam, aurora, glitter, and fire.',
    icon: Flame,
    accentHex: '#C97A12',
    lightBg: '#FFF4DC',
    lightBorder: '#F4D38B',
    lightText: '#8E5206',
    darkBg: 'rgba(232, 152, 36, 0.2)',
    darkBorder: 'rgba(250, 190, 88, 0.44)',
    darkText: '#FCCB6E',
  },
  tool: {
    label: 'Studio Tools',
    shortLabel: 'Tools',
    description: 'Smooth smudge blender, magic bucket fill, precision eraser, and eyedropper.',
    icon: SlidersHorizontal,
    accentHex: '#336B7D',
    lightBg: '#E9F4F8',
    lightBorder: '#B9DCE8',
    lightText: '#214D5C',
    darkBg: 'rgba(72, 148, 172, 0.18)',
    darkBorder: 'rgba(116, 192, 216, 0.4)',
    darkText: '#8ED2E6',
  },
};

const SIDEBAR_ORDER: LibraryTab[] = [
  'favorites',
  'recent',
  'all',
  'classic',
  'metals',
  'nature',
  'cozy',
  'whimsy',
  'fx',
  'tool',
];

const DARK_PREVIEW_IDS = new Set<BrushType>([
  'snow',
  'clouds',
  'lace',
  'bokeh',
  'frost',
  'starfield',
  'pearl',
  'holographic',
  'piping',
  'pearls',
  'sherpa',
  'spookyweb',
  'neonmarker',
  'fairylights',
  'snowfall',
  'steam',
  'aurora',
  'frostedglass',
  'tinsel',
  'sugarfrost',
  'candlelight',
  'colordodge',
  'royalicing',
  'whippedcream',
  'meringue',
  'marshmallow',
  'eyeshine',
  'shearling',
  'icicles',
  'snowflake',
  'lantern',
  'jackoglow',
  'vhssparkle',
  'gelglitter',
  'lisafoil',
]);

// Bounded 2x retina stroke preview cache so switching tabs or colors stays instantaneous on iPad
const MAX_PREVIEW_CACHE = 180;
const previewCache = new Map<string, string>();
let sharedPreviewCanvas: HTMLCanvasElement | null = null;

function setPreviewCache(key: string, value: string): void {
  if (previewCache.size >= MAX_PREVIEW_CACHE) {
    const firstKey = previewCache.keys().next().value;
    if (firstKey !== undefined) previewCache.delete(firstKey);
  }
  previewCache.set(key, value);
}

function getSignatureColor(preset: BrushPreset): string {
  if (preset.suggestedColor) return preset.suggestedColor;
  switch (preset.id) {
    case 'marker':
      return '#B52B47';
    case 'pencil':
      return '#2B6E4E';
    case 'pen':
      return '#221F1D';
    case 'crayon':
      return '#D4662A';
    case 'oil':
      return '#2E5E99';
    case 'watercolor':
      return '#4F8CC9';
    case 'pastel':
      return '#DF7A8E';
    case 'airbrush':
      return '#C94B7C';
    case 'gouache':
      return '#2D6B5E';
    case 'calligraphy':
      return '#1F2633';
    case 'charcoal':
      return '#2E2B29';
    case 'highlighter':
      return '#F5C42F';
    case 'stipple':
      return '#4B3A66';
    case 'splatter':
      return '#D63D67';
    default:
      return '#235943';
  }
}

function renderPresetStrokePreview(
  preset: BrushPreset,
  overrideColor: string | null
): string {
  const colorKey = overrideColor && preset.supportsColor ? overrideColor.toLowerCase() : 'default';
  const cacheKey = `${preset.id}::${colorKey}`;
  const cached = previewCache.get(cacheKey);
  if (cached) return cached;

  const w = 240;
  const h = 58;
  const dpr = 2;
  if (!sharedPreviewCanvas) {
    sharedPreviewCanvas = document.createElement('canvas');
    sharedPreviewCanvas.width = w * dpr;
    sharedPreviewCanvas.height = h * dpr;
  }
  const canvas = sharedPreviewCanvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const isDarkPreview = Boolean(preset.isLightFx || DARK_PREVIEW_IDS.has(preset.id));

  if (isDarkPreview) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#182026');
    bg.addColorStop(0.55, '#202A32');
    bg.addColorStop(1, '#1A2422');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#FCFBF8');
    bg.addColorStop(1, '#F5F1E9');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  const demoColor =
    overrideColor && preset.supportsColor ? overrideColor : getSignatureColor(preset);

  if (preset.id === 'fill') {
    const grad = ctx.createLinearGradient(18, 12, w - 18, h - 12);
    grad.addColorStop(0, demoColor);
    grad.addColorStop(1, '#367A5E');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(18, 11, w - 36, h - 22, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (preset.id === 'eyedropper') {
    const swatches = ['#C43252', '#E09B2D', '#256B4E', '#3D78B8', '#8F4FA8'];
    swatches.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(38 + idx * 41, h / 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  } else if (preset.id === 'eraser') {
    ctx.fillStyle = '#D96B59';
    ctx.beginPath();
    ctx.roundRect(16, 14, w - 32, h - 28, 10);
    ctx.fill();
    ctx.fillStyle = '#FAF8F3';
    ctx.beginPath();
    ctx.moveTo(92, 6);
    ctx.lineTo(150, 6);
    ctx.lineTo(132, h - 6);
    ctx.lineTo(74, h - 6);
    ctx.closePath();
    ctx.fill();
  } else if (preset.id === 'blender') {
    const grad = ctx.createLinearGradient(18, 0, w - 18, 0);
    grad.addColorStop(0, '#C43252');
    grad.addColorStop(0.5, '#E4A438');
    grad.addColorStop(1, '#2B6E4E');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(18, 14, w - 36, h - 28, 14);
    ctx.fill();
  } else if (isAnimatedFxBrush(preset.id)) {
    const strokeSize = Math.min(22, Math.max(13, preset.defaultSize * 0.58));
    const fxStroke = createFxStroke(preset.id, demoColor, strokeSize, preset.defaultOpacity);
    fxStroke.seed = 421;
    const rec = createFxRecorderState();
    const steps = 34;
    let prev = { x: 20, y: h / 2, pressure: 0.76 };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = 20 + (w - 40) * t;
      const y = h / 2 + Math.sin(t * Math.PI * 2) * 10.5;
      const pressure = 0.5 + Math.sin(t * Math.PI) * 0.48;
      const next = { x, y, pressure };
      appendFxStrokeSegment(fxStroke, prev, next, rec);
      prev = next;
    }
    renderAnimatedFxLayer(ctx, [fxStroke], 0.9, 1);
  } else {
    const engineState = createBrushEngineState();
    resetBrushStrokeState(engineState);
    engineState.fxSeed = 137;
    engineState.extraState.seed = 137;
    engineState.wave2State.seed = 137;
    engineState.wave3State.seed = 137;
    engineState.wave4State.seed = 137;
    const previewSettings: BrushSettings = {
      type: preset.id,
      size: Math.min(24, Math.max(7, preset.defaultSize * 0.65)),
      opacity: Math.max(0.7, preset.defaultOpacity),
      flow: preset.defaultFlow,
      blendStrength: 0.65,
      color: demoColor,
      pressureSensitivity: true,
    };
    const steps = 40;
    let prev = {
      x: 18,
      y: h / 2 + 2,
      pressure: 0.48,
      tiltX: 0,
      tiltY: 0,
      pointerType: 'pen',
    };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const next = {
        x: 18 + (w - 36) * t,
        y: h / 2 + Math.sin(t * Math.PI * 2) * 10.5,
        pressure: 0.36 + Math.sin(t * Math.PI) * 0.62,
        tiltX: 0,
        tiltY: 0,
        pointerType: 'pen',
      };
      renderBrushSegment(ctx, prev, next, previewSettings, engineState);
      prev = next;
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  setPreviewCache(cacheKey, dataUrl);
  return dataUrl;
}

/**
 * Automatically detects whether the host app is currently in Dark Mode
 * (via `.dark` class, `data-theme="dark"`, or OS prefers-color-scheme).
 */
function useStudioDarkMode(active: boolean): boolean {
  const detect = (): boolean => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  };

  const [isDark, setIsDark] = useState<boolean>(detect);

  useEffect(() => {
    if (!active) return;
    setIsDark(detect());

    const observer = new MutationObserver(() => setIsDark(detect()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMqChange = () => setIsDark(detect());
    mq?.addEventListener?.('change', onMqChange);

    return () => {
      observer.disconnect();
      mq?.removeEventListener?.('change', onMqChange);
    };
  }, [active]);

  return isDark;
}

const BrushPreviewThumb: React.FC<{
  preset: BrushPreset;
  overrideColor: string | null;
  isDark: boolean;
}> = React.memo(({ preset, overrideColor, isDark }) => {
  const colorKey = overrideColor && preset.supportsColor ? overrideColor.toLowerCase() : 'default';
  const cacheKey = `${preset.id}::${colorKey}`;
  const [src, setSrc] = useState<string>(() => previewCache.get(cacheKey) || '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState<boolean>(() => Boolean(previewCache.get(cacheKey)));

  useEffect(() => {
    if (inView || previewCache.has(cacheKey)) {
      setInView(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [inView, cacheKey]);

  useEffect(() => {
    if (!inView) return;
    const hit = previewCache.get(cacheKey);
    if (hit) {
      setSrc(hit);
      return;
    }
    const raf = requestAnimationFrame(() => {
      const url = renderPresetStrokePreview(preset, overrideColor);
      setSrc(url);
    });
    return () => cancelAnimationFrame(raf);
  }, [preset, overrideColor, cacheKey, inView]);

  const isDarkSwatch = Boolean(preset.isLightFx || DARK_PREVIEW_IDS.has(preset.id));

  return (
    <div
      ref={containerRef}
      className={`w-full h-[58px] rounded-xl overflow-hidden border transition-colors ${
        isDarkSwatch
          ? isDark
            ? 'border-white/15 bg-[#182026]'
            : 'border-[#2D3940]/30 bg-[#182026]'
          : isDark
          ? 'border-white/10 bg-[#F7F4EC]'
          : 'border-[#E6E0D6] bg-[#FAF8F3]'
      }`}
    >
      {src && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover block select-none pointer-events-none"
        />
      )}
    </div>
  );
});
BrushPreviewThumb.displayName = 'BrushPreviewThumb';

export const BrushLibraryDrawer: React.FC<BrushLibraryDrawerProps> = ({
  open,
  activeBrushType,
  activeColor,
  favorites, recent,
  onSelectBrush,
  onToggleFavorite,
  onResetFavorites,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LibraryTab>('favorites');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewInMyColor, setPreviewInMyColor] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isDark = useStudioDarkMode(open);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  // Close on Escape key for iPad Magic Keyboard / desktop polish
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const categoryCounts = useMemo(() => {
    const counts: Record<LibraryTab, number> = {
      favorites: favorites.length, recent: recent.length,
      all: BRUSH_PRESETS.length,
      classic: 0,
      metals: 0,
      nature: 0,
      cozy: 0,
      whimsy: 0,
      fx: 0,
      tool: 0,
    };
    for (const p of BRUSH_PRESETS) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [favorites.length,recent.length]);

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
        return q.split(/\s+/).every((word) => hay.includes(word));
      });
    }
    if (activeTab === 'favorites'||activeTab==='recent') {
      return (activeTab==='recent'?recent:favorites)
        .map((id) => BRUSH_PRESETS.find((b) => b.id === id))
        .filter((b): b is BrushPreset => Boolean(b));
    }
    if (activeTab === 'all') {
      return BRUSH_PRESETS;
    }
    return BRUSH_PRESETS.filter((b) => b.category === activeTab);
  }, [activeTab, favorites, recent, searchQuery]);

  const currentTheme = CATEGORY_THEMES[activeTab];

  const activeHeaderMeta = useMemo(() => {
    if (searchQuery.trim()) {
      return {
        title: `Search Results`,
        count: filteredPresets.length,
        description: 'Tap any brush to start coloring, or tap the star to pin it to your left rail.',
        accentHex: '#1E5B43',
      };
    }
    const foundCat = BRUSH_CATEGORIES.find((c) => c.id === activeTab);
    return {
      title: currentTheme.label,
      count: filteredPresets.length,
      description: currentTheme.description || foundCat?.description || '',
      accentHex: currentTheme.accentHex,
    };
  }, [activeTab, currentTheme, filteredPresets.length, searchQuery]);

  if (!open) return null;

  const overrideColor = previewInMyColor ? activeColor : null;

  return (
    <>
      {/* Soft frosted click-away scrim */}
      <div
        className={`fixed inset-0 z-30 transition-opacity ${
          isDark ? 'bg-black/55' : 'bg-[#1D1A16]/22'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Detached AAA Floating Brush Studio (Safe-area & Split View aware) */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Brush Studio"
        className={`fixed z-40 top-[max(0.75rem,env(safe-area-inset-top))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 md:left-[98px] md:right-auto md:w-[min(760px,calc(100vw-114px))] rounded-[28px] border flex flex-col overflow-hidden transition-colors ${
          isDark
            ? 'bg-[#1A1917]/98 border-[#2F2C28] text-[#F3F0EA] shadow-[0_28px_72px_rgba(0,0,0,0.72)]'
            : 'bg-[#FBF9F5]/98 border-[#D9D3C7] text-[#1F1D1B] shadow-[0_24px_64px_rgba(25,22,18,0.22)]'
        }`}
      >
        {/* Top Studio Bar */}
        <div
          className={`px-4 sm:px-5 py-3 border-b shrink-0 flex flex-wrap md:flex-nowrap items-center gap-2.5 ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-[#EAE4D9] bg-white/65'
          }`}
        >
          {/* Brand Title */}
          <div className="flex items-center gap-2.5 min-w-0 mr-auto">
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-white shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${activeHeaderMeta.accentHex}, #2A7B5C)`,
              }}
            >
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-semibold leading-tight truncate">
                  Brush Studio
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    isDark
                      ? 'bg-white/10 text-[#D8D3C8]'
                      : 'bg-[#EFEAE0] text-[#575148]'
                  }`}
                >
                  {BRUSH_PRESETS.length} brushes
                </span>
              </div>
              <p
                className={`text-xs truncate ${
                  isDark ? 'text-[#A39C92]' : 'text-[#6E675E]'
                }`}
              >
                Tap a brush to paint · Star favorites to pin to your rail
              </p>
            </div>
          </div>

          {/* Live Color Preview Toggle */}
          <button
            type="button"
            onClick={() => setPreviewInMyColor((v) => !v)}
            aria-pressed={previewInMyColor}
            title="Preview brush strokes in your currently selected color"
            className={`min-h-[40px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-2 border transition-all cursor-pointer active:scale-95 ${
              previewInMyColor
                ? isDark
                  ? 'bg-white/14 border-white/30 text-white shadow-sm'
                  : 'bg-[#1E4D3B] border-[#1E4D3B] text-white shadow-sm'
                : isDark
                ? 'bg-white/[0.05] border-white/12 text-[#C8CDD6] hover:bg-white/10'
                : 'bg-white border-[#E2DCD0] text-[#4E4840] hover:border-[#C7BFB1]'
            }`}
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/70 shadow-xs shrink-0"
              style={{ backgroundColor: activeColor }}
            />
            <Palette className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
            <span className="whitespace-nowrap">My Color</span>
          </button>

          {/* Search Input */}
          <div className="relative w-full sm:w-[172px] shrink-0">
            <Search
              className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isDark ? 'text-[#8C93A0]' : 'text-[#8A8378]'
              }`}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search brushes"
              aria-label="Search brushes"
              className={`w-full min-h-[40px] pl-10 pr-9 rounded-full border text-base transition-colors focus:outline-none ${
                isDark
                  ? 'bg-white/[0.06] border-white/12 text-[#F5F3EE] placeholder:text-[#7E8594] focus:border-[#7BE0B8]'
                  : 'bg-white border-[#DFD9CD] text-[#1F1D1B] placeholder:text-[#969086] focus:border-[#1E4D3B]'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className={`absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                  isDark
                    ? 'text-[#A39C92] hover:text-white hover:bg-white/10'
                    : 'text-[#7A746B] hover:text-[#1F1D1B] hover:bg-[#EFECE6]'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Close Button (44x44 pt) */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brush Studio"
            className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
              isDark
                ? 'bg-white/[0.06] text-[#C8CDD6] hover:bg-white/14 hover:text-white'
                : 'bg-[#F1EDE5] text-[#575148] hover:bg-[#E5DFD3] hover:text-[#1F1D1B]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Category Strip (Only on narrow Split View < 640px) */}
        <div
          className={`flex md:hidden items-center gap-1.5 overflow-x-auto studio-scroll px-3.5 py-2.5 border-b shrink-0 ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-[#EAE4D9] bg-[#F6F2EA]/70'
          }`}
        >
          {SIDEBAR_ORDER.map((tabId) => {
            const theme = CATEGORY_THEMES[tabId];
            const TabIcon = theme.icon;
            const isSelected = !searchQuery && activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveTab(tabId);
                }}
                style={
                  isSelected
                    ? {
                        backgroundColor: theme.accentHex,
                        color: '#FFFFFF',
                        borderColor: theme.accentHex,
                      }
                    : undefined
                }
                className={`min-h-[38px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-all cursor-pointer ${
                  isSelected
                    ? 'shadow-sm'
                    : isDark
                    ? 'bg-white/[0.05] border-white/10 text-[#C8CDD6]'
                    : 'bg-white border-[#E4DED3] text-[#4E4840]'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span>{theme.shortLabel}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    isSelected
                      ? 'bg-white/25 text-white'
                      : isDark
                      ? 'bg-white/10 text-[#A39C92]'
                      : 'bg-[#F0ECE4] text-[#6E675E]'
                  }`}
                >
                  {categoryCounts[tabId]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main 2-Column Studio Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Colorful Category Rail (Tablet / Desktop) */}
          <aside
            aria-label="Brush categories"
            className={`hidden md:flex flex-col w-[196px] shrink-0 border-r p-3 gap-1.5 overflow-y-auto studio-scroll ${
              isDark
                ? 'border-white/10 bg-white/[0.02]'
                : 'border-[#EAE4D9] bg-[#F5F1E9]/65'
            }`}
          >
            {SIDEBAR_ORDER.map((tabId) => {
              const theme = CATEGORY_THEMES[tabId];
              const TabIcon = theme.icon;
              const isSelected = !searchQuery && activeTab === tabId;
              const count = categoryCounts[tabId];

              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab(tabId);
                  }}
                  style={
                    isSelected
                      ? {
                          backgroundColor: isDark ? theme.darkBg : theme.lightBg,
                          borderColor: isDark ? theme.darkBorder : theme.lightBorder,
                          color: isDark ? theme.darkText : theme.lightText,
                        }
                      : undefined
                  }
                  className={`w-full min-h-[44px] px-2.5 py-2 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'font-semibold shadow-xs'
                      : isDark
                      ? 'border-transparent text-[#B8BFC9] hover:bg-white/[0.05] hover:text-white'
                      : 'border-transparent text-[#524C44] hover:bg-white/80 hover:text-[#1F1D1B]'
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform"
                    style={{
                      backgroundColor: isSelected
                        ? theme.accentHex
                        : isDark
                        ? theme.darkBg
                        : theme.lightBg,
                      color: isSelected
                        ? '#FFFFFF'
                        : isDark
                        ? theme.darkText
                        : theme.accentHex,
                    }}
                  >
                    <TabIcon
                      className={`w-4 h-4 ${
                        tabId === 'favorites' && isSelected ? 'fill-current' : ''
                      }`}
                    />
                  </span>
                  <span className="text-[13px] leading-tight whitespace-normal break-words flex-1">
                    {theme.label}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                      isSelected
                        ? isDark
                          ? 'bg-white/15 text-white'
                          : 'bg-white/85 text-[#1F1D1B]'
                        : isDark
                        ? 'bg-white/[0.06] text-[#8E96A4]'
                        : 'bg-[#EAE4D9]/80 text-[#6E675E]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Right Visual Brush Grid */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Category Context Banner */}
            <div
              className={`px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-3 shrink-0 ${
                isDark ? 'border-white/8 bg-white/[0.015]' : 'border-[#EFEAE0] bg-white/45'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeHeaderMeta.accentHex }}
                  />
                  <h3 className="text-sm font-semibold whitespace-normal break-words">
                    {activeHeaderMeta.title}
                  </h3>
                  <span
                    className={`text-xs font-medium ${
                      isDark ? 'text-[#8E96A4]' : 'text-[#7C756B]'
                    }`}
                  >
                    ({activeHeaderMeta.count})
                  </span>
                </div>
                <p
                  className={`text-xs mt-0.5 line-clamp-1 ${
                    isDark ? 'text-[#A39C92]' : 'text-[#6E675E]'
                  }`}
                >
                  {activeHeaderMeta.description}
                </p>
              </div>

              {!searchQuery && activeTab === 'favorites' && (
                <button
                  type="button"
                  onClick={onResetFavorites}
                  title="Reset Favorites rail to curated starter set"
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-white/[0.06] border-white/12 text-[#D8D3C8] hover:bg-white/12'
                      : 'bg-white border-[#E4DED3] text-[#575148] hover:border-[#C7BFB1] hover:text-[#1F1D1B]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Starter Set</span>
                </button>
              )}
            </div>

            {/* 2-Column Visual Swatch Grid */}
            <div className="flex-1 overflow-y-auto studio-scroll p-4 sm:p-5">
              {filteredPresets.length === 0 ? (
                <div className="py-16 text-center max-w-xs mx-auto">
                  <div
                    className={`w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center ${
                      isDark ? 'bg-white/[0.06] text-[#A39C92]' : 'bg-[#F1EDE5] text-[#7A746B]'
                    }`}
                  >
                    <Search className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold">{activeTab==='recent'&&!searchQuery?'Choose a brush to start your recent list.':'No matching brushes'}</p>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      isDark ? 'text-[#A39C92]' : 'text-[#6E675E]'
                    }`}
                  >
                    Try searching for &ldquo;glitter&rdquo;, &ldquo;neon&rdquo;, &ldquo;baking&rdquo;,
                    &ldquo;chrome&rdquo;, &ldquo;knit&rdquo;, or &ldquo;snow&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {filteredPresets.map((preset) => {
                    const Icon = BRUSH_ICONS[preset.id];
                    const catTheme = CATEGORY_THEMES[preset.category];
                    const isSelected = activeBrushType === preset.id;
                    const isPinned = favoriteSet.has(preset.id);
                    const isCoreTool = CORE_TOOL_SET.has(preset.id);
                    const sigColor = getSignatureColor(preset);

                    return (
                      <div
                        key={preset.id}
                        style={
                          isSelected
                            ? {
                                borderColor: catTheme.accentHex,
                                boxShadow: `0 0 0 2px ${catTheme.accentHex}33`,
                              }
                            : undefined
                        }
                        className={`group rounded-2xl border transition-all duration-150 ${
                          isSelected
                            ? isDark
                              ? 'bg-[#242220]'
                              : 'bg-white'
                            : isDark
                            ? 'bg-white/[0.04] border-white/10 hover:bg-white/[0.07] hover:border-white/20'
                            : 'bg-white border-[#E7E1D6] hover:border-[#CFC7B9] hover:shadow-[0_6px_20px_rgba(31,29,27,0.06)]'
                        }`}
                      >
                        <div className="p-3 h-full flex flex-col gap-2.5 cursor-pointer"
                          onClick={e => {
                            if ((e.target as Element).closest('button')) return;
                            onSelectBrush(preset.id);
                            onClose();
                          }}>
                          {/* Card Header Row */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectBrush(preset.id);
                                onClose();
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                            >
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                                style={{
                                  backgroundColor: isSelected
                                    ? catTheme.accentHex
                                    : isDark
                                    ? catTheme.darkBg
                                    : catTheme.lightBg,
                                  color: isSelected
                                    ? '#FFFFFF'
                                    : isDark
                                    ? catTheme.darkText
                                    : catTheme.accentHex,
                                }}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[13px] font-semibold whitespace-normal break-words">
                                    {preset.label}
                                  </span>
                                  {preset.isAnimatedFx && (
                                    <span
                                      className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide shrink-0"
                                      style={{
                                        backgroundColor: isDark
                                          ? 'rgba(245, 184, 76, 0.22)'
                                          : '#FFF0CC',
                                        color: isDark ? '#FCD074' : '#9E5C05',
                                      }}
                                    >
                                      Live
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`text-[11px] whitespace-normal mt-0.5 ${
                                    isDark ? 'text-[#9BA3B0]' : 'text-[#736C62]'
                                  }`}
                                >
                                  {preset.description}
                                </p>
                              </div>
                            </button>

                            {/* 44x44 pt Favorite Star Button */}
                            {!isCoreTool && (
                              <button
                                type="button"
                                onClick={() => onToggleFavorite(preset.id)}
                                aria-label={
                                  isPinned
                                    ? `Remove ${preset.label} from Favorites`
                                    : `Add ${preset.label} to Favorites`
                                }
                                title={
                                  isPinned
                                    ? 'Pinned to Favorites rail'
                                    : 'Pin to Favorites rail'
                                }
                                className={`min-w-[44px] min-h-[44px] -mr-1.5 -my-1 rounded-xl flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0 ${
                                  isPinned
                                    ? isDark
                                      ? 'text-[#F8C458] hover:bg-[#F8C458]/15'
                                      : 'text-[#D98A16] hover:bg-[#FEF3D6]'
                                    : isDark
                                    ? 'text-white/25 hover:text-[#F8C458] hover:bg-white/10'
                                    : 'text-[#C8C1B5] hover:text-[#D98A16] hover:bg-[#F5F1E9]'
                                }`}
                              >
                                <Star
                                  className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`}
                                />
                              </button>
                            )}
                          </div>

                          {/* Large 2x Retina Live Stroke Swatch */}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBrush(preset.id);
                              onClose();
                            }}
                            aria-label={`Choose ${preset.label} from preview`}
                            className="w-full flex-1 text-left cursor-pointer group/swatch"
                          >
                            <BrushPreviewThumb
                              preset={preset}
                              overrideColor={overrideColor}
                              isDark={isDark}
                            />
                            <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
                              <span
                                className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider"
                                style={{
                                  color: isDark ? catTheme.darkText : catTheme.lightText,
                                }}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: sigColor }}
                                />
                                {catTheme.shortLabel}
                              </span>
                              <span
                                className={`text-[10px] font-medium ${
                                  isSelected
                                    ? isDark
                                      ? 'text-[#7BE0B8]'
                                      : 'text-[#1E5B43]'
                                    : isDark
                                    ? 'text-[#838B99]'
                                    : 'text-[#8F887D]'
                                }`}
                              >
                                {isSelected ? 'Active Brush' : 'Tap to use'}
                              </span>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
