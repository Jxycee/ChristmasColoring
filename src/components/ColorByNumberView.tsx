import { OfflinePack } from './OfflinePack';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Search, X } from 'lucide-react';
import { COLOR_BY_NUMBER_PAGES } from '../data/colorByNumberPages';
import { readCbnSavedMeta } from '../lib/colorByNumber';
import { ColorByNumberStudio, type ColorByNumberPageItem } from './ColorByNumberStudio';

export interface ColorByNumberGalleryItem extends ColorByNumberPageItem {
  thumbUrl?: string;
  tags?: string[];
  regionCount?: number;
}

interface ColorByNumberViewProps {
  initialCategory?: string;
  onOpenPage?: (page: ColorByNumberGalleryItem) => void;
  onStartColorByNumber?: (page: ColorByNumberGalleryItem) => void;
  extraPages?: ColorByNumberGalleryItem[];
}

type ProgressFilter = 'all' | 'in_progress' | 'unstarted' | 'completed';
const PAGE_CHUNK_SIZE = 24;

export const ColorByNumberView: React.FC<ColorByNumberViewProps> = ({
  initialCategory = 'All',
  onOpenPage,
  onStartColorByNumber,
  extraPages,
}) => {
  const [activePage, setActivePage] = useState<ColorByNumberGalleryItem | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [shapeSort, setShapeSort] = useState('default');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_CHUNK_SIZE);

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
      setVisibleLimit(PAGE_CHUNK_SIZE);
    }
  }, [initialCategory]);

  // Deduplicated page list supporting both static TS array and dynamic manifest pages
  const pages = useMemo<ColorByNumberGalleryItem[]>(() => {
    const base = COLOR_BY_NUMBER_PAGES as unknown as ColorByNumberGalleryItem[];
    if (!extraPages || extraPages.length === 0) return base;
    const seen = new Set(base.map((p) => p.id));
    return [...base, ...extraPages.filter((p) => !seen.has(p.id))];
  }, [extraPages]);

  const progressMap = useMemo(() => {
    const map = new Map<
      string,
      { mode: 'Standard' | 'Masterpiece+'; percent: number; filledCount: number; totalCount: number; updatedAt: number }
    >();
    for (const p of pages) {
      const stdMeta = readCbnSavedMeta(p.id, 'standard');
      const mpMeta = readCbnSavedMeta(p.id, 'masterpiece');
      const best =
        mpMeta?.filledCount && (!stdMeta?.filledCount || mpMeta.updatedAt > stdMeta.updatedAt) ? mpMeta : stdMeta;
      if (best) {
        map.set(p.id, {
          mode: best === mpMeta ? 'Masterpiece+' : 'Standard',
          percent: best.percent,
          filledCount: best.filledCount,
          totalCount: best.totalCount,
          updatedAt: best.updatedAt,
        });
      }
    }
    return map;
  }, [pages, refreshTick]);

  // Quick-resume strip for active in-progress puzzles
  const continueItems = useMemo(() => {
    return pages
      .map((p) => ({ page: p, meta: progressMap.get(p.id) }))
      .filter((x) => x.meta && x.meta.percent > 0 && x.meta.percent < 100)
      .sort((a, b) => (b.meta?.updatedAt ?? 0) - (a.meta?.updatedAt ?? 0))
      .slice(0, 3);
  }, [pages, progressMap]);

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
    const results = pages.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'All' && p.difficulty !== selectedDifficulty) return false;

      const pct = progressMap.get(p.id)?.percent ?? 0;
      if (progressFilter === 'completed' && pct < 100) return false;
      if (progressFilter === 'in_progress' && (pct <= 0 || pct >= 100)) return false;
      if (progressFilter === 'unstarted' && pct > 0) return false;

      if (q) {
        const hay =
          `${p.title} ${p.subtitle || ''} ${p.category || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (shapeSort !== 'default') {
      results.sort((a, b) => {
        if (!a.regionCount || !b.regionCount) return Number(!a.regionCount) - Number(!b.regionCount);
        return (a.regionCount - b.regionCount) * (shapeSort === 'few' ? 1 : -1);
      });
    }
    return results;
  }, [pages, selectedCategory, selectedDifficulty, progressFilter, searchQuery, progressMap, shapeSort]);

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

  if (!pages.length) return <main className="max-w-7xl mx-auto px-6 py-12"><h1 className="text-2xl font-bold mb-3">Color by Number</h1><p>This book is waiting for its first pages. Start a blank sheet from Home or import a picture in Custom Art.</p></main>;

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7 overflow-x-hidden">
      {/* Clean Editorial Header (Zero Pill Clutter) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#1E4D3B] dark:text-[#74C6A3] mb-1.5">
            Pick a picture to begin
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
            Color by Number
          </h1>
          <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-1.5 max-w-2xl">
            Choose a color, then tap or drag across the matching numbers. Try Hint to find a missing shape.
            For smaller shapes, switch to Masterpiece+.
          </p>
        </div>

        <p className="text-xs font-medium text-[#6B655D] dark:text-[#A39C92] tabular-nums whitespace-nowrap">
          {pages.length} {pages.length === 1 ? 'puzzle' : 'puzzles'} · {completedTotal} completed
        </p>
      </div>

      {/* Quick-Resume Strip when In-Progress Puzzles Exist */}
      {continueItems.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
              Continue Coloring
            </h2>
            <span className="text-xs text-[#6B655D] dark:text-[#9E978C] tabular-nums">
              {continueItems.length} in progress
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {continueItems.map(({ page, meta }) => (
              <button
                key={page.id}
                type="button"
                onClick={() => handleSelect(page)}
                className="group text-left rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] bg-white dark:bg-[#1B1A18] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] p-3 flex items-center gap-3.5 transition-colors cursor-pointer"
              >
                <div className="w-16 h-20 rounded-xl overflow-hidden bg-[#F1ECE2] dark:bg-[#252320] shrink-0">
                  {page.thumbUrl && (
                    <img
                      src={page.thumbUrl}
                      alt={page.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="font-display text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                    {page.title}
                  </p>
                  <div className="w-full h-1.5 rounded-full bg-[#EAE6DD] dark:bg-[#2E2B27] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1E4D3B] dark:bg-[#74C6A3]"
                      style={{ width: `${meta?.percent ?? 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#6B655D] dark:text-[#A39C92] tabular-nums">
                    <span>{meta?.percent ?? 0}% complete</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#1E4D3B] dark:text-[#74C6A3]">
                      Resume {meta?.mode} <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Clean Filter & Search Toolbar */}
      <div className="min-w-0 max-w-full space-y-3 bg-white dark:bg-[#1A1917] border border-[#E6E2DA] dark:border-[#2F2C28] rounded-2xl p-3.5 sm:p-4 overflow-hidden">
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
              placeholder="Search pictures"
              aria-label="Search Color by Number puzzles"
              className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-[#FAF9F7] dark:bg-[#22201E] text-base sm:text-sm text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#8E877D] focus:outline-none focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[44px] rounded-lg flex items-center justify-center text-[#8A8378] hover:text-[#1F1D1B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Progress Filter Segmented Bar */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EFE8] dark:bg-[#242220] overflow-x-auto studio-scroll shrink-0">
            {(
              [
                ['all', 'All'],
                ['in_progress', 'In Progress'],
                ['unstarted', 'New'],
                ['completed', 'Done'],
              ] as Array<[ProgressFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key} aria-pressed={progressFilter === key}
                type="button"
                onClick={() => {
                  setProgressFilter(key);
                  setVisibleLimit(PAGE_CHUNK_SIZE);
                }}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  progressFilter === key
                    ? 'bg-[#1E4D3B] text-white'
                    : 'text-[#5C574F] dark:text-[#B8B1A6] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Category & Difficulty Interactive Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 flex-wrap max-w-full">
              {categories.map((cat) => (
                <button
                  key={cat} aria-pressed={selectedCategory === cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setVisibleLimit(PAGE_CHUNK_SIZE);
                  }}
                  className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#1F1D1B] dark:bg-[#F3F0EA] text-white dark:text-[#181715]'
                      : 'bg-[#FAF9F7] dark:bg-[#22201E] border border-[#E6E2DA] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B8B1A6] hover:border-[#1E4D3B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-semibold">
            Sort
            <select value={shapeSort} aria-label="Sort puzzles" className="min-h-[44px] rounded-xl border px-3 bg-[#FAF9F7] dark:bg-[#22201E]"
              onChange={(event) => {
                setShapeSort(event.target.value);
                setVisibleLimit(PAGE_CHUNK_SIZE);
              }}>
              <option value="default">Book order</option>
              <option value="few">Fewest shapes first</option>
              <option value="many">Most shapes first</option>
            </select>
          </label>
          {difficulties.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <span className="px-2 text-xs font-semibold">Difficulty</span>
              {difficulties.map((diff) => (
                <button
                  key={diff} aria-pressed={selectedDifficulty === diff}
                  type="button"
                  onClick={() => {
                    setSelectedDifficulty(diff);
                    setVisibleLimit(PAGE_CHUNK_SIZE);
                  }}
                  className={`min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedDifficulty === diff
                      ? 'bg-[#1E4D3B] text-white'
                      : 'bg-[#FAF9F7] dark:bg-[#22201E] border border-[#E6E2DA] dark:border-[#322F2B] text-[#6B655D] dark:text-[#A39C92]'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedCategory !== 'All' && (
        <OfflinePack key={selectedCategory} category={selectedCategory}
          files={COLOR_BY_NUMBER_PAGES.filter(p => p.category === selectedCategory).flatMap(p => [p.artImageUrl, p.thumbUrl, p.idMapUrl, p.metaUrl, p.referenceColorUrl, p.stockImageUrl])} />
      )}

      {/* Empty Filter State */}
      {filteredPages.length === 0 && (
        <div className="rounded-2xl border border-[#E6E2DA] dark:border-[#2F2C28] bg-white dark:bg-[#1A1917] p-10 text-center space-y-2">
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

      {/* Clean Editorial Puzzle Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {visiblePages.map((page) => {
          const prog = progressMap.get(page.id);
          const pct = prog?.percent ?? 0;
          const done = pct >= 100;
          const thumbSrc =
            page.thumbUrl ||
            (done
              ? page.artImageUrl || page.referenceColorUrl || page.stockImageUrl || ''
              : page.previewOutlineUrl ||
                page.artImageUrl ||
                page.referenceColorUrl ||
                page.stockImageUrl ||
                '');

          return (
            <button
              key={page.id}
              type="button"
              onClick={() => handleSelect(page)}
              className="group text-left rounded-2xl overflow-hidden border border-[#E6E2DA] dark:border-[#302D29] bg-white dark:bg-[#1B1A18] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] transition-colors flex flex-col cursor-pointer"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F1ECE2] dark:bg-[#242220]">
                {thumbSrc && (
                  <img
                    src={thumbSrc}
                    alt={page.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                )}
                {done && (
                  <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#1E4D3B]/92 text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Complete
                  </span>
                )}
                {!done && pct > 0 && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-[#1F1D1B]/85 text-white text-[11px] font-semibold tabular-nums">
                    In progress · {pct}%
                  </span>
                )}
              </div>

              <div className="p-4 flex flex-col gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors truncate">
                    {page.title}
                  </h2>
                  <p className="text-xs text-[#6B655D] dark:text-[#9E978C] mt-0.5 tabular-nums truncate">
                    {page.difficulty || 'Detailed'}
                    <span aria-hidden="true" className="mx-1.5">
                      ·
                    </span>
                    {page.regionCount
                      ? `${page.regionCount} shapes`
                      : page.palette && page.palette.length > 0
                      ? `${page.palette.length} colors`
                      : page.category || ''}
                  </p>
                </div>

                {pct > 0 && (
                  <div className="w-full h-1 rounded-full bg-[#EAE6DD] dark:bg-[#2E2B27] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1E4D3B] dark:bg-[#74C6A3] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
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
            className="min-h-[46px] px-6 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#1E1C1A] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] text-sm font-semibold cursor-pointer transition-colors"
          >
            Load More Puzzles ({filteredPages.length - visibleLimit} remaining)
          </button>
        </div>
      )}
    </section>
  );
};
