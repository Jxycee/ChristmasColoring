import React, { useMemo, useState } from 'react';
import { CheckCircle2, Palette, Search, Sparkles, X } from 'lucide-react';
import { COLOR_BY_NUMBER_PAGES } from '../data/colorByNumberPages';
import { readCbnSavedMeta } from '../lib/colorByNumber';
import { ColorByNumberStudio, type ColorByNumberPageItem } from './ColorByNumberStudio';

export interface ColorByNumberGalleryItem extends ColorByNumberPageItem {
  thumbUrl?: string;
  tags?: string[];
  regionCount?: number;
}

interface ColorByNumberViewProps {
  onOpenPage?: (page: ColorByNumberGalleryItem) => void;
  onStartColorByNumber?: (page: ColorByNumberGalleryItem) => void;
  extraPages?: ColorByNumberGalleryItem[];
}

type ProgressFilter = 'all' | 'in_progress' | 'unstarted' | 'completed';
const PAGE_CHUNK_SIZE = 24;

export const ColorByNumberView: React.FC<ColorByNumberViewProps> = ({
  onOpenPage,
  onStartColorByNumber,
  extraPages,
}) => {
  const [activePage, setActivePage] = useState<ColorByNumberGalleryItem | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_CHUNK_SIZE);

  // Deduplicated page list supporting both static TS array and dynamic manifest pages
  const pages = useMemo<ColorByNumberGalleryItem[]>(() => {
    const base = COLOR_BY_NUMBER_PAGES as unknown as ColorByNumberGalleryItem[];
    if (!extraPages || extraPages.length === 0) return base;
    const seen = new Set(base.map((p) => p.id));
    return [...base, ...extraPages.filter((p) => !seen.has(p.id))];
  }, [extraPages]);

  const progressMap = useMemo(() => {
    const map = new Map<string, { percent: number; filledCount: number; totalCount: number }>();
    for (const p of pages) {
      const meta = readCbnSavedMeta(p.id);
      if (meta) {
        map.set(p.id, {
          percent: meta.percent,
          filledCount: meta.filledCount,
          totalCount: meta.totalCount,
        });
      }
    }
    return map;
  }, [pages, refreshTick]);

  // Dynamic category & difficulty lists (scales automatically from 10 -> 100+ puzzles)
  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of pages) {
      if (p.category) set.add(p.category);
    }
    return ['All', ...Array.from(set)];
  }, [pages]);

  const difficulties = useMemo(() => {
    const order = ['Cozy', 'Detailed', 'Masterpiece'];
    const present = new Set<string>();
    for (const p of pages) {
      if (p.difficulty) present.add(p.difficulty);
    }
    const sorted = [
      ...order.filter((d) => present.has(d)),
      ...Array.from(present).filter((d) => !order.includes(d)),
    ];
    return ['All', ...sorted];
  }, [pages]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pages.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'All' && p.difficulty !== selectedDifficulty) return false;

      const pct = progressMap.get(p.id)?.percent ?? 0;
      if (progressFilter === 'completed' && pct < 100) return false;
      if (progressFilter === 'in_progress' && (pct <= 0 || pct >= 100)) return false;
      if (progressFilter === 'unstarted' && pct > 0) return false;

      if (q) {
        const hay = `${p.title} ${p.subtitle || ''} ${p.category || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pages, selectedCategory, selectedDifficulty, progressFilter, searchQuery, progressMap]);

  const visiblePages = useMemo(
    () => filteredPages.slice(0, visibleLimit),
    [filteredPages, visibleLimit]
  );

  const completedTotal = useMemo(() => {
    let c = 0;
    for (const p of pages) {
      if ((progressMap.get(p.id)?.percent ?? 0) >= 100) c++;
    }
    return c;
  }, [pages, progressMap]);

  const handleSelect = (page: ColorByNumberGalleryItem) => {
    const openHandler = onOpenPage ?? onStartColorByNumber;
    if (openHandler) {
      openHandler(page);
      return;
    }
    setActivePage(page);
  };

  if (activePage) {
    return (
      <ColorByNumberStudio
        page={activePage}
        onExit={() => {
          setActivePage(null);
          setRefreshTick((t) => t + 1);
        }}
      />
    );
  }

  return (
    <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5 overflow-x-hidden">
      {/* Header + Stats */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3] text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tap-to-Reveal Studio</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
            Color by Number
          </h1>
          <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-1">
            Tap or hold-and-drag numbered shapes to reveal full-resolution artwork, warm glow, and cozy textures.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#6B655D] dark:text-[#A39C92] bg-[#FAF9F7] dark:bg-[#1E1C1A] border border-[#E6E2DA] dark:border-[#322F2B] rounded-full px-3.5 py-2 self-start sm:self-auto">
          <Palette className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
          <span>
            {pages.length} puzzles · {completedTotal} completed
          </span>
        </div>
      </div>

      {/* Filter & Search Bar (Scales cleanly to 100+ puzzles on iPad) */}
      <div className="min-w-0 max-w-full space-y-3 bg-[#FAF9F7] dark:bg-[#1A1917] border border-[#E6E2DA] dark:border-[#2F2C28] rounded-3xl p-3.5 sm:p-4 overflow-hidden">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8378] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(PAGE_CHUNK_SIZE);
              }}
              placeholder="Search flowers, cats, spider, cozy rooms, winter…"
              aria-label="Search Color by Number puzzles"
              className="w-full min-h-[44px] pl-10 pr-10 rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-base sm:text-sm text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#8E877D] focus:outline-none focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#8A8378] hover:text-[#1F1D1B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Progress Filter Segmented Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto studio-scroll shrink-0">
            {(
              [
                ['all', 'All'],
                ['in_progress', 'In Progress'],
                ['unstarted', 'New'],
                ['completed', 'Done'],
              ] as Array<[ProgressFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setProgressFilter(key);
                  setVisibleLimit(PAGE_CHUNK_SIZE);
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  progressFilter === key
                    ? 'bg-[#1E4D3B] text-white'
                    : 'bg-white dark:bg-[#22201E] border border-[#DFDBD2] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B8B1A6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Category & Difficulty Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.length > 2 && (
            <div className="flex items-center gap-1.5 overflow-x-auto studio-scroll max-w-full">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setVisibleLimit(PAGE_CHUNK_SIZE);
                  }}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#1F1D1B] dark:bg-[#F3F0EA] text-white dark:text-[#181715]'
                      : 'bg-white dark:bg-[#22201E] border border-[#E6E2DA] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B8B1A6] hover:border-[#1E4D3B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {difficulties.length > 2 && (
            <div className="flex items-center gap-1.5 ml-auto">
              {difficulties.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => {
                    setSelectedDifficulty(diff);
                    setVisibleLimit(PAGE_CHUNK_SIZE);
                  }}
                  className={`min-h-[36px] px-2.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedDifficulty === diff
                      ? 'bg-amber-600 text-white'
                      : 'bg-white dark:bg-[#22201E] border border-[#E6E2DA] dark:border-[#322F2B] text-[#6B655D] dark:text-[#A39C92]'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Empty Filter State */}
      {filteredPages.length === 0 && (
        <div className="rounded-3xl border border-[#E6E2DA] dark:border-[#2F2C28] bg-[#FAF9F7] dark:bg-[#1A1917] p-10 text-center space-y-2">
          <p className="font-display text-lg font-semibold">No matching puzzles</p>
          <p className="text-sm text-[#6B655D] dark:text-[#A39C92]">
            Try clearing your search or switching category filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSelectedDifficulty('All');
              setProgressFilter('all');
              setSearchQuery('');
            }}
            className="mt-2 min-h-[44px] px-4 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Lazy-Loaded Puzzle Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {visiblePages.map((page) => {
          const prog = progressMap.get(page.id);
          const pct = prog?.percent ?? 0;
          const done = pct >= 100;
          // Prefer lightweight 360x480 thumbUrl for 100-puzzle iPad Safari memory safety
          const thumbSrc =
            page.thumbUrl ||
            (done
              ? page.artImageUrl || page.referenceColorUrl || page.stockImageUrl || ''
              : page.previewOutlineUrl || page.artImageUrl || page.referenceColorUrl || page.stockImageUrl || '');

          return (
            <button
              key={page.id}
              type="button"
              onClick={() => handleSelect(page)}
              className="group text-left rounded-3xl overflow-hidden border border-[#E6E2DA] dark:border-[#322F2B] bg-[#FAF9F7] dark:bg-[#1C1A18] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] shadow-sm hover:shadow-xl transition-all flex flex-col cursor-pointer"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F1ECE2] dark:bg-[#242220]">
                {thumbSrc && (
                  <img
                    src={thumbSrc}
                    alt={page.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                )}
                {done && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#1E4D3B] text-white text-xs font-semibold inline-flex items-center gap-1 shadow-md">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Complete
                  </span>
                )}
                {!done && pct > 0 && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#1F1D1B]/85 text-white text-xs font-semibold tabular-nums shadow-md">
                    {pct}%
                  </span>
                )}
                {page.difficulty && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#FAF9F7]/90 dark:bg-[#181715]/88 text-[#1F1D1B] dark:text-[#F3F0EA] text-[11px] font-semibold border border-black/10 dark:border-white/10">
                    {page.difficulty}
                  </span>
                )}
              </div>

              <div className="p-4 flex flex-col gap-2.5">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors truncate">
                    {page.title}
                  </h2>
                  {page.subtitle && (
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] line-clamp-1 mt-0.5">
                      {page.subtitle}
                    </p>
                  )}
                </div>

                <div className="w-full h-1.5 rounded-full bg-[#E6E2DA] dark:bg-[#2E2B27] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E4D3B] dark:bg-[#74C6A3] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#1E4D3B] dark:text-[#74C6A3]">
                    {done ? 'View Masterpiece' : pct > 0 ? 'Continue Coloring' : 'Start Coloring'}
                  </span>
                  <span className="text-[11px] font-medium text-[#6B655D] dark:text-[#A39C92]">
                    {page.regionCount
                      ? `${page.regionCount} shapes`
                      : page.palette && page.palette.length > 0
                      ? `${page.palette.length} colors`
                      : page.category || ''}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Chunked Pagination Button for 100+ Puzzles */}
      {visibleLimit < filteredPages.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + PAGE_CHUNK_SIZE)}
            className="min-h-[48px] px-6 rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] bg-[#FAF9F7] dark:bg-[#1E1C1A] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] text-sm font-semibold cursor-pointer shadow-sm"
          >
            Load More Puzzles ({filteredPages.length - visibleLimit} remaining)
          </button>
        </div>
      )}
    </section>
  );
};
