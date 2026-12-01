import React from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  FolderHeart,
  ImagePlus,
  LogIn,
  LogOut,
  Palette,
  ArrowRight,
  Clock,
} from 'lucide-react';
import type { AppView, SavedProject, StockColoringPage } from '../types';
import {
  HERO_STUDIO_IMAGE,
  STOCK_COLORING_PAGES,
  getStockPagePreviewUrl,
} from '../data/stockPages';

interface HomeViewProps {
  user: User | null;
  recentProjects: SavedProject[];
  totalSavedCount: number;
  onNavigate: (view: AppView) => void;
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
  onOpenProject,
  onPreviewStockPage,
  onStartBlankCanvas,
  onSignIn,
  onSignOut,
}) => {
  const featuredHighlights = STOCK_COLORING_PAGES.slice(0, 5);
  const topThreeRecents = recentProjects.slice(0, 3);
  const starterSuggestions = STOCK_COLORING_PAGES.slice(0, 3);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      {/* Editorial Studio Welcome Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center py-2">
          <p className="text-sm font-medium text-[#1E4D3B] mb-3">
            iPad &amp; Apple Pencil Coloring Studio
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1F1D1B] tracking-tight leading-[1.1] mb-4">
            A calm corner to color, blend, and unwind.
          </h1>
          <p className="text-base text-[#5C574F] leading-relaxed max-w-xl mb-8">
            Explore {STOCK_COLORING_PAGES.length} hand-inked Jaycee &amp; Liz holiday, baking, and
            cozy winter coloring pages—or upload any coloring sheet directly with no edits for
            pressure-sensitive markers, pencils, oils, and smooth blending.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] active:scale-[0.99] transition-all inline-flex items-center gap-2.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Browse {STOCK_COLORING_PAGES.length} Detailed Pages</span>
            </button>
            <button
              type="button"
              onClick={onStartBlankCanvas}
              className="min-h-[48px] px-5 py-3 rounded-xl border border-[#DFDBD2] bg-white text-[#1F1D1B] text-sm font-medium hover:bg-[#F3F0EA] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Palette className="w-4 h-4 text-[#1E4D3B]" />
              <span>Blank Sketchpad</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative w-full h-full min-h-[260px] sm:min-h-[340px] rounded-3xl overflow-hidden border border-[#E6E2DA] bg-[#EFECE6]">
            <img
              src={HERO_STUDIO_IMAGE}
              alt="Sunlit coloring studio desk with alcohol markers, colored pencils, and a ceramic mug of cocoa"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Primary Home Navigation Icons (Large iPad-friendly touch destinations) */}
      <section aria-labelledby="quick-nav-heading">
        <div className="flex items-baseline justify-between mb-5">
          <h2
            id="quick-nav-heading"
            className="font-display text-2xl font-semibold text-[#1F1D1B]"
          >
            Studio Shortcuts
          </h2>
          <p className="text-xs text-[#6B655D]">Tap any tile to begin</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="group text-left bg-white rounded-2xl border border-[#E6E2DA] p-6 hover:border-[#1E4D3B]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[148px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#1E4D3B]/10 text-[#1E4D3B] flex items-center justify-center mb-4">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1F1D1B] group-hover:text-[#1E4D3B] transition-colors">
                Coloring Library
              </h3>
              <p className="text-xs text-[#6B655D] mt-1 tabular-nums">
                {STOCK_COLORING_PAGES.length} detailed pages · Search &amp; preview
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="group text-left bg-white rounded-2xl border border-[#E6E2DA] p-6 hover:border-[#1E4D3B]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[148px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#B5384B]/10 text-[#B5384B] flex items-center justify-center mb-4">
              <FolderHeart className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1F1D1B] group-hover:text-[#1E4D3B] transition-colors">
                Saved Projects
              </h3>
              <p className="text-xs text-[#6B655D] mt-1 tabular-nums">
                {totalSavedCount} {totalSavedCount === 1 ? 'artwork' : 'artworks'} · High-res export
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('custom')}
            className="group text-left bg-white rounded-2xl border border-[#E6E2DA] p-6 hover:border-[#1E4D3B]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[148px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#8E6B3A]/12 text-[#7A592D] flex items-center justify-center mb-4">
              <ImagePlus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1F1D1B] group-hover:text-[#1E4D3B] transition-colors">
                Upload &amp; Custom Art
              </h3>
              <p className="text-xs text-[#6B655D] mt-1">
                Direct coloring sheets or photo-to-line
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={user ? onSignOut : onSignIn}
            className="group text-left bg-white rounded-2xl border border-[#E6E2DA] p-6 hover:border-[#1E4D3B]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between min-h-[148px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#2E3846]/10 text-[#2E3846] flex items-center justify-center mb-4">
              {user ? <LogOut className="w-6 h-6" /> : <LogIn className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1F1D1B] group-hover:text-[#1E4D3B] transition-colors">
                {user ? 'Sign Out' : 'Sign In & Sync'}
              </h3>
              <p className="text-xs text-[#6B655D] mt-1 truncate">
                {user
                  ? `${user.displayName || user.email} · Cloud sync active`
                  : 'Keep saved pages synced across iPad'}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 3 Last Recent Sketches */}
      <section aria-labelledby="recent-sketches-heading">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              id="recent-sketches-heading"
              className="font-display text-2xl font-semibold text-[#1F1D1B]"
            >
              3 Recent Sketches
            </h2>
            <p className="text-xs text-[#6B655D] mt-0.5">
              {topThreeRecents.length > 0
                ? 'Pick up right where your Apple Pencil left off'
                : 'Your latest sketches will appear here — tap a starter page below to begin'}
            </p>
          </div>
          {totalSavedCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="min-h-[44px] px-3 text-sm font-medium text-[#1E4D3B] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
                className="group text-left bg-white rounded-2xl border border-[#E6E2DA] overflow-hidden hover:border-[#1E4D3B]/45 transition-all cursor-pointer"
              >
                <div className="aspect-[3/4] bg-[#F5F2EC] p-3 flex items-center justify-center overflow-hidden">
                  {project.thumbnailDataUrl ? (
                    <img
                      src={project.thumbnailDataUrl}
                      alt={project.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full rounded-lg bg-white border border-[#ECE8E0] flex items-center justify-center text-xs text-[#7A746B]">
                      Saved Sketch
                    </div>
                  )}
                </div>
                <div className="p-4 border-t border-[#F0ECE4]">
                  <h3 className="font-medium text-base text-[#1F1D1B] truncate group-hover:text-[#1E4D3B] transition-colors">
                    {project.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[#6B655D] mt-1">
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
                className="group text-left bg-white rounded-2xl border border-[#E6E2DA] overflow-hidden hover:border-[#1E4D3B]/45 transition-all cursor-pointer"
              >
                <div className="aspect-[3/4] bg-[#F5F2EC] p-3 flex items-center justify-center overflow-hidden">
                  <img
                    src={getStockPagePreviewUrl(page)}
                    alt={page.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-4 border-t border-[#F0ECE4]">
                  <h3 className="font-medium text-base text-[#1F1D1B] truncate group-hover:text-[#1E4D3B] transition-colors">
                    {page.title}
                  </h3>
                  <p className="text-xs text-[#6B655D] mt-1">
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

      {/* Featured Seasonal Collection Strip */}
      <section aria-labelledby="featured-collection-heading" className="pt-2 border-t border-[#ECE8E0]">
        <div className="flex items-center justify-between mb-5 pt-6">
          <div>
            <h2
              id="featured-collection-heading"
              className="font-display text-2xl font-semibold text-[#1F1D1B]"
            >
              Signature Holiday Pages
            </h2>
            <p className="text-xs text-[#6B655D] mt-0.5">
              Tap any illustration to preview full screen before coloring
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="min-h-[44px] px-3 text-sm font-medium text-[#1E4D3B] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
              className="group text-left bg-white rounded-2xl border border-[#E6E2DA] overflow-hidden hover:border-[#1E4D3B]/45 transition-all cursor-pointer"
            >
              <div className="aspect-[3/4] bg-[#F5F2EC] p-2.5 overflow-hidden">
                <img
                  src={getStockPagePreviewUrl(page)}
                  alt={page.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-3.5 border-t border-[#F0ECE4]">
                <h3 className="text-sm font-medium text-[#1F1D1B] truncate group-hover:text-[#1E4D3B]">
                  {page.title}
                </h3>
                <p className="text-xs text-[#6B655D] mt-0.5 truncate">
                  {page.category}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};
