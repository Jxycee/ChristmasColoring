import React, { useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FolderHeart,
  ImagePlus,
  LogIn,
  LogOut,
  Palette,
} from 'lucide-react';
import type {
  AppView,
  ColoringCategory,
  SavedProject,
  StockColoringPage,
} from '../types';
import {
  COLORING_CATEGORIES,
  HERO_STUDIO_IMAGE,
  STOCK_COLORING_PAGES,
  getStockPagePreviewUrl,
} from '../data/stockPages';

interface HomeViewProps {
  user: User | null;
  recentProjects: SavedProject[];
  totalSavedCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCategory: (category: ColoringCategory) => void;
  onOpenProject: (project: SavedProject) => void;
  onPreviewStockPage: (page: StockColoringPage) => void;
  onStartBlankCanvas: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function formatShortDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'Recently';
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  user,
  recentProjects,
  totalSavedCount,
  onNavigate,
  onOpenCategory,
  onOpenProject,
  onPreviewStockPage,
  onStartBlankCanvas,
  onSignIn,
  onSignOut,
}) => {
  const collectionPreviews = useMemo(() => {
    return COLORING_CATEGORIES.map((category) => {
      const pages = STOCK_COLORING_PAGES.filter((p) => p.category === category);
      const cover = pages.find((p) => p.featured) || pages[0];
      return {
        category,
        count: pages.length,
        cover,
      };
    });
  }, []);

  const featuredHighlights = useMemo(() => {
    const featured = STOCK_COLORING_PAGES.filter((p) => p.featured);
    // Pick a balanced spread across themes for the 5-card signature row
    const picks: StockColoringPage[] = [];
    const seenCats = new Set<ColoringCategory>();
    for (const page of featured) {
      if (!seenCats.has(page.category)) {
        picks.push(page);
        seenCats.add(page.category);
      }
      if (picks.length === 5) break;
    }
    return picks.length === 5 ? picks : STOCK_COLORING_PAGES.slice(0, 5);
  }, []);

  const topThreeRecents = recentProjects.slice(0, 3);
  const starterSuggestions = useMemo(() => {
    const firstCouple = STOCK_COLORING_PAGES.find((p) => p.category === 'Cute Couples');
    const firstWeenie = STOCK_COLORING_PAGES.find((p) => p.category === 'Weenie Dogs');
    const firstFall = STOCK_COLORING_PAGES.find((p) => p.category === '2000s Fall');
    const picked = [firstCouple, firstWeenie, firstFall].filter(
      (p): p is StockColoringPage => Boolean(p)
    );
    return picked.length === 3 ? picked : STOCK_COLORING_PAGES.slice(0, 3);
  }, []);

  return (
    <main className="w-full pb-12">
      {/* Full-Art Atmospheric Editorial Hero (Non-distracting scrim + luminous tab clarity) */}
      <section className="relative w-full overflow-hidden bg-[#221E1A]">
        {/* Full-bleed Studio Desk Artwork */}
        <div className="absolute inset-0">
          <img
            src={HERO_STUDIO_IMAGE}
            alt="Sunlit coloring studio desk with botanical sketchbook, alcohol markers, colored pencils, and a ceramic mug of cocoa"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center scale-[1.01]"
          />
          {/* Measured left-to-right contrast scrim for effortless reading without hiding the art */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(102deg, rgba(24,20,17,0.82) 0%, rgba(24,20,17,0.64) 40%, rgba(24,20,17,0.28) 72%, rgba(24,20,17,0.14) 100%)',
            }}
          />
          {/* Soft bottom veil melting the artwork smoothly into the warm studio canvas */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-36 sm:h-44 bg-gradient-to-t from-[#FAF9F7] via-[#FAF9F7]/72 to-transparent dark:from-[#141312] dark:via-[#141312]/72 dark:to-transparent"
          />
        </div>

        {/* Hero Typography & Primary Action */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-28 sm:pt-20 sm:pb-36 lg:pt-24 lg:pb-40">
          <div className="max-w-2xl">
            <p className="text-sm font-medium tracking-wide text-[#EFE6D7] mb-3.5">
              Jaycee &amp; Liz’s Coloring Studio
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold text-white tracking-tight leading-[1.08] [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(0,0,0,0.28)] mb-4">
              A calm corner to color, blend, and unwind.
            </h1>
            <p className="text-base sm:text-[17px] text-[#F5EFE6]/92 leading-relaxed max-w-xl mb-8 drop-shadow-[0_1px_8px_rgba(0,0,0,0.25)]">
              Explore {STOCK_COLORING_PAGES.length} hand-inked pages across holiday baking, cozy
              winter, dachshunds, hamsters, and nostalgic 2000s scenes—with automatic step saving
              and pressure-sensitive Apple Pencil blending.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#FAF9F7] text-[#1E4D3B] text-sm font-semibold hover:bg-white active:scale-[0.99] transition-all inline-flex items-center gap-2.5 shadow-[0_6px_20px_rgba(0,0,0,0.2)] cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>Browse {STOCK_COLORING_PAGES.length} Coloring Pages</span>
              </button>
              <button
                type="button"
                onClick={onStartBlankCanvas}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-white/35 bg-[#1F1D1B]/35 backdrop-blur-md text-white text-sm font-medium hover:bg-[#1F1D1B]/52 transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Palette className="w-4 h-4 text-[#EFE6D7]" />
                <span>Blank Sketchpad</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Elevated Studio Destinations Strip (Anchored seamlessly over hero fade) */}
        <section
          aria-label="Studio Shortcuts"
          className="-mt-16 sm:-mt-20 relative z-20"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="group text-left bg-[#FAF9F7]/96 dark:bg-[#1D1C1A]/96 backdrop-blur-md rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] p-5 sm:p-6 hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/55 hover:bg-white dark:hover:bg-[#242220] transition-all shadow-[0_10px_28px_rgba(31,29,27,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] cursor-pointer flex flex-col justify-between min-h-[138px]"
            >
              <div className="w-11 h-11 rounded-xl bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3] flex items-center justify-center mb-3.5">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                  Coloring Library
                </h2>
                <p className="text-xs text-[#5C574F] dark:text-[#A39C92] mt-1 tabular-nums">
                  {STOCK_COLORING_PAGES.length} hand-inked pages · {COLORING_CATEGORIES.length} collections
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="group text-left bg-[#FAF9F7]/96 dark:bg-[#1D1C1A]/96 backdrop-blur-md rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] p-5 sm:p-6 hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/55 hover:bg-white dark:hover:bg-[#242220] transition-all shadow-[0_10px_28px_rgba(31,29,27,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] cursor-pointer flex flex-col justify-between min-h-[138px]"
            >
              <div className="w-11 h-11 rounded-xl bg-[#B5384B]/10 dark:bg-[#E07A8B]/18 text-[#B5384B] dark:text-[#F099A8] flex items-center justify-center mb-3.5">
                <FolderHeart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                  Saved Projects
                </h2>
                <p className="text-xs text-[#5C574F] dark:text-[#A39C92] mt-1 tabular-nums">
                  {totalSavedCount} {totalSavedCount === 1 ? 'artwork' : 'artworks'} · Autosaved history
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('custom')}
              className="group text-left bg-[#FAF9F7]/96 dark:bg-[#1D1C1A]/96 backdrop-blur-md rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] p-5 sm:p-6 hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/55 hover:bg-white dark:hover:bg-[#242220] transition-all shadow-[0_10px_28px_rgba(31,29,27,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] cursor-pointer flex flex-col justify-between min-h-[138px]"
            >
              <div className="w-11 h-11 rounded-xl bg-[#8E6B3A]/12 dark:bg-[#D9A043]/18 text-[#7A592D] dark:text-[#E8BD6C] flex items-center justify-center mb-3.5">
                <ImagePlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                  Upload &amp; Custom Art
                </h2>
                <p className="text-xs text-[#5C574F] dark:text-[#A39C92] mt-1">
                  Direct coloring sheets or photo-to-line
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={user ? onSignOut : onSignIn}
              className="group text-left bg-[#FAF9F7]/96 dark:bg-[#1D1C1A]/96 backdrop-blur-md rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] p-5 sm:p-6 hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/55 hover:bg-white dark:hover:bg-[#242220] transition-all shadow-[0_10px_28px_rgba(31,29,27,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] cursor-pointer flex flex-col justify-between min-h-[138px]"
            >
              <div className="w-11 h-11 rounded-xl bg-[#2E3846]/10 dark:bg-[#91A4BE]/18 text-[#2E3846] dark:text-[#BDD0E8] flex items-center justify-center mb-3.5">
                {user ? <LogOut className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                  {user ? 'Sign Out' : 'Sign In & Sync'}
                </h2>
                <p className="text-xs text-[#5C574F] dark:text-[#A39C92] mt-1 truncate">
                  {user
                    ? `${user.displayName || user.email} · Cloud sync active`
                    : 'Keep saved pages synced across iPad'}
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Browse by Collection (Direct entry to all 8 themed collections) */}
        <section aria-labelledby="collections-heading">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2
                id="collections-heading"
                className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
              >
                Explore Collections
              </h2>
              <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-0.5">
                Jump straight into any theme across all {STOCK_COLORING_PAGES.length} pages
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="min-h-[44px] px-3 text-sm font-medium text-[#1E4D3B] dark:text-[#74C6A3] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>All Pages</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {collectionPreviews.map(({ category, count, cover }) => (
              <button
                key={category}
                type="button"
                onClick={() => onOpenCategory(category)}
                className="group text-left bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/50 transition-all cursor-pointer flex items-center gap-3.5 p-3"
              >
                <div className="w-16 h-20 rounded-xl bg-[#F5F2EC] dark:bg-[#272522] p-1 shrink-0 overflow-hidden border border-[#ECE8E0] dark:border-[#35312D]">
                  {cover ? (
                    <img
                      src={getStockPagePreviewUrl(cover)}
                      alt={category}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full rounded-lg bg-white" />
                  )}
                </div>
                <div className="min-w-0 flex-1 pr-1">
                  <h3 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                    {category}
                  </h3>
                  <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1 tabular-nums">
                    {count} {count === 1 ? 'page' : 'pages'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 3 Recent Sketches */}
        <section
          aria-labelledby="recent-sketches-heading"
          className="pt-2 border-t border-[#ECE8E0] dark:border-[#2C2926]"
        >
          <div className="flex items-center justify-between mb-5 pt-6">
            <div>
              <h2
                id="recent-sketches-heading"
                className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
              >
                Recent Sketches
              </h2>
              <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-0.5">
                {topThreeRecents.length > 0
                  ? 'Pick up right where your Apple Pencil left off with saved undo history'
                  : 'Your latest sketches appear here automatically — tap a starter page below to begin'}
              </p>
            </div>
            {totalSavedCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="min-h-[44px] px-3 text-sm font-medium text-[#1E4D3B] dark:text-[#74C6A3] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>View Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {topThreeRecents.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {topThreeRecents.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project)}
                  className="group text-left bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/50 transition-all cursor-pointer"
                >
                  <div className="aspect-[3/4] bg-[#F5F2EC] dark:bg-[#262421] p-3 flex items-center justify-center overflow-hidden">
                    {project.thumbnailDataUrl ? (
                      <img
                        src={project.thumbnailDataUrl}
                        alt={project.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full rounded-lg bg-white dark:bg-[#2D2A27] border border-[#ECE8E0] dark:border-[#3A3631] flex items-center justify-center text-xs text-[#7A746B] dark:text-[#A39C92]">
                        Saved Sketch
                      </div>
                    )}
                  </div>
                  <div className="p-4 border-t border-[#F0ECE4] dark:border-[#2C2926]">
                    <h3 className="font-medium text-base text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                      {project.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                      <span>{project.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {formatShortDate(project.updatedAtMs)}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {starterSuggestions.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => onPreviewStockPage(page)}
                  className="group text-left bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/50 transition-all cursor-pointer"
                >
                  <div className="aspect-[3/4] bg-[#F5F2EC] dark:bg-[#262421] p-3 flex items-center justify-center overflow-hidden">
                    <img
                      src={getStockPagePreviewUrl(page)}
                      alt={page.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-4 border-t border-[#F0ECE4] dark:border-[#2C2926]">
                    <h3 className="font-medium text-base text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                      {page.title}
                    </h3>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                      {page.category}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      Ready to color
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Signature Highlights Across Collections */}
        <section
          aria-labelledby="featured-collection-heading"
          className="pt-2 border-t border-[#ECE8E0] dark:border-[#2C2926]"
        >
          <div className="flex items-center justify-between mb-5 pt-6">
            <div>
              <h2
                id="featured-collection-heading"
                className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
              >
                Studio Highlights
              </h2>
              <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-0.5">
                Tap any illustration to preview full screen before coloring
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="min-h-[44px] px-3 text-sm font-medium text-[#1E4D3B] dark:text-[#74C6A3] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>All {STOCK_COLORING_PAGES.length} Pages</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {featuredHighlights.map((page) => (
              <button
                key={page.id}
                type="button"
                onClick={() => onPreviewStockPage(page)}
                className="group text-left bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden hover:border-[#1E4D3B]/45 dark:hover:border-[#74C6A3]/50 transition-all cursor-pointer"
              >
                <div className="aspect-[3/4] bg-[#F5F2EC] dark:bg-[#262421] p-2.5 overflow-hidden">
                  <img
                    src={getStockPagePreviewUrl(page)}
                    alt={page.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-3.5 border-t border-[#F0ECE4] dark:border-[#2C2926]">
                  <h3 className="text-sm font-medium text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3]">
                    {page.title}
                  </h3>
                  <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-0.5 truncate">
                    {page.category}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
