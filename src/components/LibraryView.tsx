import { OfflinePack } from './OfflinePack';
import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Search, X } from 'lucide-react';
import type { ColoringCategory, StockColoringPage } from '../types';
import {
  COLORING_CATEGORIES,
  STOCK_COLORING_PAGES,
  getStockPagePreviewUrl,
} from '../data/stockPages';

interface LibraryViewProps {
  initialCategory?: ColoringCategory | 'All';
  onPreviewPage: (page: StockColoringPage) => void;
  onQuickColorPage: (page: StockColoringPage) => void;
}

const PAGE_BATCH_SIZE = 24;

export const LibraryView: React.FC<LibraryViewProps> = ({
  initialCategory = 'All',
  onPreviewPage,
  onQuickColorPage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ColoringCategory | 'All'>(
    initialCategory
  );
  const [lineFilter, setLineFilter] = useState<'all' | 'bold' | 'fine'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  useEffect(() => {
    setSelectedCategory(initialCategory);
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [initialCategory]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STOCK_COLORING_PAGES.filter((page) => {
      if (selectedCategory !== 'All' && page.category !== selectedCategory) {
        return false;
      }
      if (lineFilter !== 'all' && page.lineStyle !== lineFilter) {
        return false;
      }
      if (!q) return true;
      return (
        page.title.toLowerCase().includes(q) ||
        page.category.toLowerCase().includes(q) ||
        page.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedCategory, lineFilter]);

  const displayedPages = filteredPages.slice(0, visibleCount);
  const hasMore = visibleCount < filteredPages.length;

  const handleCategoryChange = (cat: ColoringCategory | 'All') => {
    setSelectedCategory(cat);
    setVisibleCount(PAGE_BATCH_SIZE);
  };

  if (!STOCK_COLORING_PAGES.length) return <main className="max-w-7xl mx-auto px-6 py-12"><h1 className="text-2xl font-bold mb-3">Freehand Books</h1><p>This book is waiting for its first pages. Start a blank sheet from Home or import a picture in Custom Art.</p></main>;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header & Search Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#E6E2DA] dark:border-[#2C2926]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tracking-tight">
            Coloring Book Library
          </h1>
          <p className="text-sm text-[#5C574F] dark:text-[#A39C92] mt-1.5 tabular-nums">
            Showing {filteredPages.length} of {STOCK_COLORING_PAGES.length} cozy pages · Tap any illustration to preview before coloring
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#7A746B] dark:text-[#8E877D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              placeholder="Search pages"
              aria-label="Search coloring pages"
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#35312D] bg-white dark:bg-[#1E1D1B] text-sm text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#8E877D] dark:placeholder:text-[#7A746B] focus:outline-none focus:ring-2 focus:ring-[#1E4D3B]/30 dark:focus:ring-[#74C6A3]/30 focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7A746B] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Line Weight Segmented Control */}
          <div
            role="group"
            aria-label="Line weight filter"
            className="flex items-center p-1 bg-[#EFECE6] dark:bg-[#22201E] rounded-xl shrink-0"
          >
            {(
              [
                { id: 'all', label: 'All Lines' },
                { id: 'bold', label: 'Bold' },
                { id: 'fine', label: 'Fine' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setLineFilter(opt.id);
                  setVisibleCount(PAGE_BATCH_SIZE);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  lineFilter === opt.id
                    ? 'bg-white dark:bg-[#312E2A] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-sm'
                    : 'text-[#5C574F] dark:text-[#A8A196] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 flex-wrap py-5">
        <button
          type="button"
          onClick={() => handleCategoryChange('All')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategory === 'All'
              ? 'bg-[#1E4D3B] text-white'
              : 'bg-white dark:bg-[#1E1D1B] border border-[#E6E2DA] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#282623]'
          }`}
        >
          All ({STOCK_COLORING_PAGES.length})
        </button>
        {COLORING_CATEGORIES.map((category) => {
          const count = STOCK_COLORING_PAGES.filter((p) => p.category === category).length;
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => handleCategoryChange(category)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1E4D3B] text-white'
                  : 'bg-white dark:bg-[#1E1D1B] border border-[#E6E2DA] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#282623]'
              }`}
            >
              {category} ({count})
            </button>
          );
        })}
      </div>

      {selectedCategory !== 'All' && (
        <OfflinePack key={selectedCategory} category={selectedCategory}
          files={STOCK_COLORING_PAGES.filter(p => p.category === selectedCategory).map(p => p.imageUrl)} />
      )}

      {/* Coloring Pages Grid */}
      {displayedPages.length === 0 ? (
        <div className="bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] p-12 text-center my-6">
          <h2 className="font-display text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] mb-2">
            No matching pages found
          </h2>
          <p className="text-sm text-[#5C574F] dark:text-[#A39C92] mb-5">
            Try searching for cookies, snowman, couple, wreath, or clear your active filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setLineFilter('all');
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E4D3B] text-white text-sm font-medium hover:bg-[#173D2E] dark:hover:bg-[#256049] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {displayedPages.map((page) => (
              <article
                key={page.id}
                className="group bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/50 transition-all flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onPreviewPage(page)}
                  className="relative aspect-[3/4] bg-[#F5F2EC] dark:bg-[#262421] p-3 overflow-hidden cursor-pointer text-left"
                >
                  <img
                    src={getStockPagePreviewUrl(page)}
                    alt={page.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  <span className="absolute right-4 bottom-4 opacity-0 group-hover:opacity-100 transition-opacity bg-[#1F1D1B]/85 text-white text-xs font-medium px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </span>
                </button>

                <div className="p-4 border-t border-[#F0ECE4] dark:border-[#2C2926] flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] leading-snug line-clamp-1">
                      {page.title}
                    </h3>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                      {page.category}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {page.lineStyle === 'bold' ? 'Bold & Cozy' : 'Fine Detail'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onPreviewPage(page)}
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] text-xs font-medium text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickColorPage(page)}
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Color
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {hasMore && (
            <div className="mt-10 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                className="min-h-[48px] px-7 py-3 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-white dark:bg-[#1E1D1B] text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] transition-colors cursor-pointer tabular-nums"
              >
                Load More Pages ({filteredPages.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
};
