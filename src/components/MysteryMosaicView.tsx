import { OfflinePack } from './OfflinePack';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Diamond,
  EyeOff,
  Play,
  Search,
  Shuffle,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  MYSTERY_MOSAIC_ITEMS,
  readMosaicPreviewUrl,
  readMosaicSavedMeta,
  type MosaicGridStyle,
  type MosaicSavedMeta,
  type MysteryMosaicItem,
} from '../lib/mysteryMosaic';

interface MysteryMosaicViewProps {
  initialCategory?: string;
  onOpenMosaic: (item: MysteryMosaicItem) => void;
}

type ProgressFilter = 'all' | 'in-progress' | 'unsolved' | 'revealed';
type StyleFilter = 'all' | MosaicGridStyle;

const STYLE_LABELS: Record<MosaicGridStyle, string> = {
  squares: 'Squares',
  dots: 'Dots',
  diamonds: 'Diamonds',
};

/**
 * Spoiler-free matte obsidian mosaic cover for unsolved mysteries.
 * Displays an authentic geometric grid pattern matching the puzzle's default tile style
 * (Squares, Dots, or Diamonds) without leaking any hint of the hidden image.
 */
const UnsolvedMosaicCover: React.FC<{
  mysteryNumber: number;
  gridStyle: MosaicGridStyle;
  tier: string;
}> = ({ mysteryNumber, gridStyle, tier }) => {
  const numStr = String(mysteryNumber).padStart(2, '0');
  const patternId = `mosaic-pat-${gridStyle}-${mysteryNumber}`;

  // Subtle deterministic accent hue for the geometric corner highlight (never derived from image colors!)
  const accentHues = ['#74C6A3', '#E8B86D', '#8AB4F8', '#E58A9B', '#B89DF2', '#7AD0C6'];
  const accent = accentHues[mysteryNumber % accentHues.length];

  return (
    <div className="relative w-full h-full bg-[#111115] overflow-hidden flex flex-col items-center justify-center select-none">
      {/* Subtle geometric tile grid background */}
      <svg
        className="absolute inset-0 w-full h-full opacity-55"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {gridStyle === 'squares' && (
            <pattern id={patternId} width="18" height="18" patternUnits="userSpaceOnUse">
              <rect
                x="1.5"
                y="1.5"
                width="15"
                height="15"
                rx="2"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="1"
              />
            </pattern>
          )}
          {gridStyle === 'dots' && (
            <pattern id={patternId} width="18" height="18" patternUnits="userSpaceOnUse">
              <circle
                cx="9"
                cy="9"
                r="6.2"
                fill="none"
                stroke="rgba(255,255,255,0.13)"
                strokeWidth="1"
              />
            </pattern>
          )}
          {gridStyle === 'diamonds' && (
            <pattern id={patternId} width="20" height="20" patternUnits="userSpaceOnUse">
              <polygon
                points="10,2 18,10 10,18 2,10"
                fill="none"
                stroke="rgba(255,255,255,0.13)"
                strokeWidth="1"
              />
            </pattern>
          )}
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {/* Soft center vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_0%,rgba(12,12,15,0.82)_80%)]"
      />

      {/* Decorative book-inspired Mystery Crest */}
      <div className="relative z-10 flex flex-col items-center text-center px-3">
        <div
          className="w-14 h-14 rounded-2xl border border-white/15 bg-white/[0.04] backdrop-blur-[2px] flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.45)] mb-3"
          style={{ boxShadow: `0 0 0 1px ${accent}33, 0 10px 24px rgba(0,0,0,0.5)` }}
        >
          <span
            className="font-display text-2xl font-semibold tracking-tight"
            style={{ color: accent }}
          >
            ?
          </span>
        </div>
        <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-white/55">
          Mystery
        </span>
        <span className="font-display text-3xl font-semibold text-white tracking-tight leading-none mt-0.5 tabular-nums">
          #{numStr}
        </span>
        <span className="mt-2.5 text-[10px] font-medium text-white/55 tracking-wide">
          {STYLE_LABELS[gridStyle]} · {tier}
        </span>
      </div>
    </div>
  );
};

export const MysteryMosaicView: React.FC<MysteryMosaicViewProps> = ({
  initialCategory = 'All',
  onOpenMosaic,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('all');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSelectedCategory(initialCategory || 'All');
  }, [initialCategory]);

  // Read saved spoiler-free metadata & user-colored-only thumbnails
  const savedMap = useMemo(() => {
    const map = new Map<string, { meta: MosaicSavedMeta; previewUrl: string | null }>();
    for (const item of MYSTERY_MOSAIC_ITEMS) {
      const meta = readMosaicSavedMeta(item.id);
      if (meta && meta.filledCount > 0) {
        map.set(item.id, { meta, previewUrl: readMosaicPreviewUrl(item.id) });
      }
    }
    return map;
  }, []);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of MYSTERY_MOSAIC_ITEMS) {
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    }
    return [
      { name: 'All', count: MYSTERY_MOSAIC_ITEMS.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count })),
    ];
  }, []);

  const stats = useMemo(() => {
    let revealed = 0;
    let inProgress = 0;
    for (const { meta } of savedMap.values()) {
      if (meta.completed) revealed++;
      else if (meta.filledCount > 0) inProgress++;
    }
    return {
      total: MYSTERY_MOSAIC_ITEMS.length,
      revealed,
      inProgress,
    };
  }, [savedMap]);

  const inProgressItems = useMemo(() => {
    return MYSTERY_MOSAIC_ITEMS.filter((item) => {
      const rec = savedMap.get(item.id);
      return rec && rec.meta.filledCount > 0 && !rec.meta.completed;
    }).sort((a, b) => {
      const ma = savedMap.get(a.id)?.meta.updatedAt ?? 0;
      const mb = savedMap.get(b.id)?.meta.updatedAt ?? 0;
      return mb - ma;
    });
  }, [savedMap]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MYSTERY_MOSAIC_ITEMS.filter((item) => {
      const rec = savedMap.get(item.id);
      const isRevealed = Boolean(rec?.meta.completed);
      const isInProgress = Boolean(rec && rec.meta.filledCount > 0 && !rec.meta.completed);

      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (styleFilter !== 'all' && item.defaultGridStyle !== styleFilter) return false;
      if (progressFilter === 'in-progress' && !isInProgress) return false;
      if (progressFilter === 'unsolved' && (isInProgress || isRevealed)) return false;
      if (progressFilter === 'revealed' && !isRevealed) return false;

      if (q) {
        const numLabel = `mystery #${String(item.mysteryNumber).padStart(2, '0')} #${item.mysteryNumber}`;
        const matchesPublic =
          numLabel.includes(q) ||
          item.category.toLowerCase().includes(q) ||
          STYLE_LABELS[item.defaultGridStyle].toLowerCase().includes(q) ||
          item.tier.toLowerCase().includes(q);
        // Zero-spoiler search: only match secretTitle if the user has already 100% solved it!
        const matchesSecret = isRevealed && item.secretTitle.toLowerCase().includes(q);
        if (!matchesPublic && !matchesSecret) return false;
      }

      return true;
    });
  }, [selectedCategory, styleFilter, progressFilter, searchQuery, savedMap]);

  const handleOpenRandomMystery = () => {
    const unsolved = MYSTERY_MOSAIC_ITEMS.filter((item) => !savedMap.get(item.id)?.meta.completed);
    const pool = unsolved.length > 0 ? unsolved : MYSTERY_MOSAIC_ITEMS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) onOpenMosaic(pick);
  };

  const renderStyleIcon = (style: MosaicGridStyle) => {
    if (style === 'dots') return <Circle className="w-3 h-3" />;
    if (style === 'diamonds') return <Diamond className="w-3 h-3" />;
    return <Square className="w-3 h-3" />;
  };

  if (!MYSTERY_MOSAIC_ITEMS.length) return <main className="max-w-7xl mx-auto px-6 py-12"><h1 className="text-2xl font-bold mb-3">Mystery Mosaics</h1><p>This book is waiting for its first pages. Start a blank sheet from Home or import a picture in Custom Art.</p></main>;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Editorial Zero-Spoiler Hero Banner */}
      <section className="rounded-2xl border border-[#2C2A32] bg-[#131317] text-[#F4F1EA] p-6 sm:p-8 shadow-[0_18px_46px_rgba(12,12,16,0.22)] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#74C6A3] mb-2.5">
              <EyeOff className="w-3.5 h-3.5" />
              <span>Zero-Spoiler Pixel Color by Number · Squares, Dots &amp; Diamonds</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Mystery Mosaics
            </h1>
            <p className="text-sm sm:text-base text-[#B7B2A8] mt-2 leading-relaxed">
              Every page starts as a hidden numbered grid on a rich black or paper background—no
              preview and no title until the final tile clicks into place. Pick a category, choose
              Squares, Dots, or Diamonds, and watch the surprise image emerge color by color.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-left">
              <p className="text-[11px] text-[#A8A39A]">Revealed</p>
              <p className="font-display text-xl font-semibold text-white tabular-nums">
                {stats.revealed}
                <span className="text-sm font-normal text-[#8E8980]"> / {stats.total}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenRandomMystery}
              className="min-h-[48px] px-5 rounded-xl bg-[#1E4D3B] hover:bg-[#256049] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-[0_6px_20px_rgba(30,77,59,0.35)]"
            >
              <Shuffle className="w-4 h-4" />
              <span>Surprise Me</span>
            </button>
          </div>
        </div>
      </section>

      {/* Quick-Resume In-Progress Strip (Strictly Partial Colored Tiles Only) */}
      {inProgressItems.length > 0 && (
        <section aria-labelledby="resume-mysteries-heading" className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2
              id="resume-mysteries-heading"
              className="font-display text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
            >
              Continue Uncovering
            </h2>
            <span className="text-xs text-[#6B655D] dark:text-[#9E978C] tabular-nums">
              {inProgressItems.length} in progress
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {inProgressItems.slice(0, 4).map((item) => {
              const rec = savedMap.get(item.id)!;
              const numStr = String(item.mysteryNumber).padStart(2, '0');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenMosaic(item)}
                  className="group text-left rounded-2xl border border-[#E3DFD6] dark:border-[#2E2B27] bg-white dark:bg-[#1B1A18] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] p-3 flex items-center gap-3.5 transition-colors cursor-pointer"
                >
                  <div className="w-16 h-20 rounded-xl overflow-hidden bg-[#111115] border border-[#2A2830] shrink-0">
                    {rec.previewUrl ? (
                      <img
                        src={rec.previewUrl}
                        alt={`Mystery #${numStr} progress`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UnsolvedMosaicCover
                        mysteryNumber={item.mysteryNumber}
                        gridStyle={rec.meta.gridStyle}
                        tier={item.tier}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                      Mystery #{numStr}
                    </p>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] truncate mt-0.5">
                      {item.category}
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#EAE6DE] dark:bg-[#2C2926] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1E4D3B] dark:bg-[#74C6A3]"
                          style={{ width: `${rec.meta.percent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-[#1E4D3B] dark:text-[#74C6A3] tabular-nums">
                        {rec.meta.percent}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Bar: Search, Grid Style, Progress Status, and Theme Categories */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Spoiler-Safe Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#847D73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Mystery #, category, or grid style…"
              className="w-full min-h-[42px] pl-10 pr-9 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#1B1A18] text-sm text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#8C857B] focus:outline-none focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7A746B] hover:text-[#1F1D1B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Grid Style Filter */}
            <div className="inline-flex items-center p-1 rounded-xl bg-[#EFECE5] dark:bg-[#1F1E1C] border border-[#E2DDD4] dark:border-[#2F2C28]">
              {(['all', 'squares', 'dots', 'diamonds'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStyleFilter(st)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    styleFilter === st
                      ? 'bg-white dark:bg-[#141312] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-xs'
                      : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  {st !== 'all' && renderStyleIcon(st)}
                  <span>{st === 'all' ? 'All Grids' : STYLE_LABELS[st]}</span>
                </button>
              ))}
            </div>

            {/* Progress Filter */}
            <div className="inline-flex items-center p-1 rounded-xl bg-[#EFECE5] dark:bg-[#1F1E1C] border border-[#E2DDD4] dark:border-[#2F2C28]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unsolved', label: 'Unsolved' },
                  { id: 'in-progress', label: 'In Progress' },
                  { id: 'revealed', label: 'Revealed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProgressFilter(tab.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    progressFilter === tab.id
                      ? 'bg-white dark:bg-[#141312] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-xs'
                      : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Strip (Spoiler-Free Theme Filters) */}
        <div className="flex items-center gap-2 flex-wrap pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B] dark:bg-[#74C6A3] text-white dark:text-[#121614]'
                    : 'border-[#DFDBD2] dark:border-[#302D29] bg-white dark:bg-[#1B1A18] text-[#4B4640] dark:text-[#B5AEA4] hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/50'
                }`}
              >
                {cat.name}{' '}
                <span className={active ? 'opacity-80' : 'opacity-60'}>({cat.count})</span>
              </button>
            );
          })}
        </div>
      </section>

      {selectedCategory !== 'All' && (
        <OfflinePack key={selectedCategory} category={selectedCategory}
          files={MYSTERY_MOSAIC_ITEMS.filter(p => p.category === selectedCategory).map(p => p.artImageUrl)} />
      )}

      {/* Mystery Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] bg-white dark:bg-[#1B1A18] p-12 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
            No mystery pages match these filters
          </p>
          <p className="text-sm text-[#6B655D] dark:text-[#A39C92]">
            Try clearing your search or switching back to All Categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setStyleFilter('all');
              setProgressFilter('all');
              setSearchQuery('');
            }}
            className="mt-2 min-h-[40px] px-4 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {filteredItems.map((item) => {
            const rec = savedMap.get(item.id);
            const isRevealed = Boolean(rec?.meta.completed);
            const isInProgress = Boolean(rec && rec.meta.filledCount > 0 && !rec.meta.completed);
            const numStr = String(item.mysteryNumber).padStart(2, '0');
            const activeStyle = rec?.meta.gridStyle || item.defaultGridStyle;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenMosaic(item)}
                className="group text-left rounded-2xl border border-[#E3DFD6] dark:border-[#2E2B27] bg-white dark:bg-[#1B1A18] overflow-hidden hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] hover:shadow-[0_12px_30px_rgba(31,29,27,0.09)] dark:hover:shadow-[0_14px_34px_rgba(0,0,0,0.55)] transition-all cursor-pointer flex flex-col"
              >
                {/* Aspect 3:4 Cover — STRICT ZERO SPOILER BEFORE 100% */}
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#111115]">
                  {rec?.previewUrl ? (
                    <img
                      src={rec.previewUrl}
                      alt={isRevealed ? item.secretTitle : `Mystery #${numStr} progress`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <UnsolvedMosaicCover
                      mysteryNumber={item.mysteryNumber}
                      gridStyle={activeStyle}
                      tier={item.tier}
                    />
                  )}

                  {/* Subtle corner status marker */}
                  {isRevealed ? (
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#1E4D3B]/92 text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-md">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Revealed</span>
                    </div>
                  ) : isInProgress && rec ? (
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#141317]/88 border border-white/15 text-[#74C6A3] text-[11px] font-semibold tabular-nums shadow-md">
                      {rec.meta.percent}%
                    </div>
                  ) : (
                    <div className="absolute top-2.5 right-2.5 px-2 py-1 rounded-lg bg-black/55 border border-white/10 text-white/75 text-[10px] font-semibold inline-flex items-center gap-1">
                      {renderStyleIcon(activeStyle)}
                      <span>{STYLE_LABELS[activeStyle]}</span>
                    </div>
                  )}

                  {/* Hover Action Cue */}
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between text-white text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      {isRevealed ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-[#74C6A3]" />
                          <span>View &amp; Timelapse</span>
                        </>
                      ) : isInProgress ? (
                        <>
                          <Play className="w-3.5 h-3.5 text-[#74C6A3]" />
                          <span>Resume Mystery</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 text-[#74C6A3]" />
                          <span>Start Mystery</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Metadata Footer — Category ONLY until 100% solved! */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                        {isRevealed ? item.secretTitle : `Mystery #${numStr}`}
                      </h3>
                    </div>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] truncate mt-0.5">
                      {item.category}
                    </p>
                  </div>

                  {isInProgress && rec ? (
                    <div className="space-y-1">
                      <div className="w-full h-1.5 rounded-full bg-[#ECE8E0] dark:bg-[#2C2926] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1E4D3B] dark:bg-[#74C6A3]"
                          style={{ width: `${rec.meta.percent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#6B655D] dark:text-[#9E978C] tabular-nums">
                        {rec.meta.filledCount.toLocaleString()} / {rec.meta.totalCount.toLocaleString()} tiles
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#7A746B] dark:text-[#968F85] tabular-nums">
                      {item.cols}×{item.rows} · ~{item.targetColors} colors · {item.tier}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </section>
      )}
    </main>
  );
};
