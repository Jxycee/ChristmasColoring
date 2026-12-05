import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Clock,
  EyeOff,
  FolderHeart,
  Grid2x2,
  Grid3x3,
  ImagePlus,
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
  STOCK_COLORING_PAGES,
  getStockPagePreviewUrl,
} from '../data/stockPages';
import {
  COLOR_BY_NUMBER_PAGES,
  type ColorByNumberPageDef,
} from '../data/colorByNumberPages';
import { MYSTERY_MOSAIC_ITEMS } from '../lib/mysteryMosaic';
import type { ColorByNumberGalleryItem } from './ColorByNumberView';

const ATELIER_HERO_IMAGE = '/src/assets/images/hero_atelier_spread_1796418614599.jpg';

interface HomeViewProps {
  user: User | null;
  recentProjects: SavedProject[];
  totalSavedCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCategory: (category: ColoringCategory) => void;
  onOpenCbnCategory?: (category: string) => void;
  onOpenCbnPage?: (page: ColorByNumberGalleryItem) => void;
  onOpenMosaicCategory?: (category: string) => void;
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
  recentProjects,
  totalSavedCount,
  onNavigate,
  onOpenCategory,
  onOpenCbnCategory,
  onOpenCbnPage,
  onOpenMosaicCategory,
  onOpenProject,
  onPreviewStockPage,
  onStartBlankCanvas,
}) => {
  const [worldsTab, setWorldsTab] = useState<'freehand' | 'numbers' | 'mysteries'>('freehand');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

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

  const cbnCategoryPreviews = useMemo(() => {
    const grouped = new Map<string, ColorByNumberPageDef[]>();
    for (const p of COLOR_BY_NUMBER_PAGES) {
      const list = grouped.get(p.category) || [];
      list.push(p);
      grouped.set(p.category, list);
    }
    return Array.from(grouped.entries()).map(([category, items]) => ({
      category,
      count: items.length,
      cover: items[0],
    }));
  }, []);

  // Curated CBN showcase trio featuring diverse masterpieces including refreshed Jumping Spiders
  const cbnSpotlightTrio = useMemo(() => {
    const preferredIds = [
      'cbn-spider-dewy-leaf',
      'cbn-gingerbread-bakery-scene',
      'cbn-spider-mossy-twig',
    ];
    const picked = preferredIds
      .map((id) => COLOR_BY_NUMBER_PAGES.find((p) => p.id === id))
      .filter((p): p is ColorByNumberPageDef => Boolean(p));
    return picked.length === 3 ? picked : COLOR_BY_NUMBER_PAGES.slice(0, 3);
  }, []);

  const freehandFanPages = useMemo(() => {
    const picks: StockColoringPage[] = [];
    const seen = new Set<ColoringCategory>();
    for (const page of STOCK_COLORING_PAGES) {
      if (page.featured && !seen.has(page.category)) {
        picks.push(page);
        seen.add(page.category);
      }
      if (picks.length === 3) break;
    }
    return picks.length === 3 ? picks : STOCK_COLORING_PAGES.slice(0, 3);
  }, []);

  const featuredHighlights = useMemo(() => {
    const featured = STOCK_COLORING_PAGES.filter((p) => p.featured);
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

  const openCbnItem = (item: ColorByNumberPageDef) => {
    if (onOpenCbnPage) {
      onOpenCbnPage(item as unknown as ColorByNumberGalleryItem);
    } else {
      onNavigate('numbers');
    }
  };

  return (
    <main className="w-full pb-16">
      {/* 1. Split Editorial Atelier Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 lg:pt-14 pb-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Editorial Proposition */}
          <div className="lg:col-span-6 flex flex-col justify-between py-1">
            <div>
              <p className="text-xs sm:text-sm font-medium text-[#1E4D3B] dark:text-[#74C6A3] tracking-wide mb-4">
                Jaycee &amp; Liz’s Studio · Freehand &amp; Color by Number
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tracking-tight leading-[1.06] [text-wrap:balance] mb-5">
                Hand-inked pages and numbered masterpieces, built for unhurried coloring.
              </h1>

              <p className="text-base sm:text-[17px] text-[#57524A] dark:text-[#B3ACA2] leading-relaxed max-w-xl mb-8">
                Blend wet watercolor, alcohol markers, and living light effects with Apple Pencil
                pressure across {STOCK_COLORING_PAGES.length} hand-inked sheets—or unwind with{' '}
                {COLOR_BY_NUMBER_PAGES.length} curated Color-by-Number mask-reveal puzzles in
                Standard and Masterpiece+ detail.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="min-h-[48px] px-5 sm:px-6 py-3 rounded-xl bg-[#1E4D3B] hover:bg-[#173D2E] text-white text-sm font-semibold active:scale-[0.99] transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_6px_20px_rgba(30,77,59,0.22)]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Coloring Library</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('numbers')}
                  className="min-h-[48px] px-4 sm:px-5 py-3 rounded-xl border border-[#D8D3C9] dark:border-[#34302B] bg-white dark:bg-[#1D1C1A] hover:border-[#1E4D3B]/60 dark:hover:border-[#74C6A3]/60 text-[#1F1D1B] dark:text-[#F3F0EA] text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Grid2x2 className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
                  <span>Color by Number</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('mysteries')}
                  className="min-h-[48px] px-4 sm:px-5 py-3 rounded-xl border border-[#2C2A32] bg-[#141418] hover:bg-[#1D1D24] text-[#F4F1EA] text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Grid3x3 className="w-4 h-4 text-[#74C6A3]" />
                  <span>Mystery Mosaics</span>
                </button>
              </div>
            </div>

            {/* Quiet Real-Data Studio Ledger (No Pill Enclosures) */}
            <div className="mt-10 pt-6 border-t border-[#E6E2DA] dark:border-[#2C2926] grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                  {STOCK_COLORING_PAGES.length}
                </p>
                <p className="text-xs text-[#6B655D] dark:text-[#9E978C] mt-0.5">
                  Hand-inked sheets
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                  {COLOR_BY_NUMBER_PAGES.length}
                </p>
                <p className="text-xs text-[#6B655D] dark:text-[#9E978C] mt-0.5">
                  Numbered puzzles
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                  {MYSTERY_MOSAIC_ITEMS.length}
                </p>
                <p className="text-xs text-[#6B655D] dark:text-[#9E978C] mt-0.5">
                  Mystery mosaics
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                  {totalSavedCount > 0 ? totalSavedCount : '76+'}
                </p>
                <p className="text-xs text-[#6B655D] dark:text-[#9E978C] mt-0.5">
                  {totalSavedCount > 0 ? 'Saved in book' : 'Artisan brushes'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Dominant Visual Anchor: Sunlit Atelier Spread */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[300px] sm:min-h-[380px] lg:h-full rounded-2xl overflow-hidden border border-[#E2DDD4] dark:border-white/20 bg-[#231F1B] shadow-[0_18px_46px_rgba(31,29,27,0.12)] dark:shadow-[0_0_32px_rgba(255,255,255,0.08),0_22px_50px_rgba(0,0,0,0.6)]">
              {!heroImgFailed ? (
                <img
                  src={ATELIER_HERO_IMAGE}
                  alt="Open linen coloring book on a walnut desk with winter botanical pages, Apple Pencil, ceramic watercolor wells, and tea"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#2B3A32] via-[#231F1B] to-[#3A2E24] flex items-center justify-center p-8 text-[#EFE6D7] font-display text-xl">
                  Hearth &amp; Hue Atelier
                </div>
              )}

              {/* Measured bottom contrast scrim + single tactile quick-entry */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/75 via-black/35 to-transparent pointer-events-none"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#EAE2D6]/90">
                    1200% focal zoom · Wet pigment blending · Dark mode canvas
                  </p>
                  <p className="font-display text-lg text-white font-semibold mt-0.5 truncate">
                    Ready whenever inspiration strikes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onStartBlankCanvas}
                  className="shrink-0 min-h-[42px] px-4 rounded-xl bg-[#FAF9F7]/95 hover:bg-white text-[#1F1D1B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-sm"
                >
                  <Palette className="w-3.5 h-3.5 text-[#1E4D3B]" />
                  <span>Blank Sketchpad</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* 2. Asymmetric Studio Capabilities Bento */}
        <section
          aria-labelledby="studio-pillars-heading"
          className="pt-10 border-t border-[#E6E2DA] dark:border-[#2C2926]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
            <div>
              <h2
                id="studio-pillars-heading"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
              >
                Inside the Studio
              </h2>
              <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-1">
                Every workflow in one calm workspace—from pressure-sensitive painting to keepsake
                framing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 01. Freehand Studio (Wide Marquee Card) */}
            <div className="lg:col-span-7 bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="max-w-md">
                  <p className="text-xs font-medium text-[#1E4D3B] dark:text-[#74C6A3] mb-1.5">
                    01. Freehand Studio
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                    76+ Tactile Brushes &amp; Living Light FX
                  </h3>
                  <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-2 leading-relaxed">
                    Layer alcohol markers, wet watercolor, liquid chrome, weathered rust, and
                    animated fairy-light accents under crisp multiply ink—then frame your finished
                    piece or export a painting timelapse.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="shrink-0 min-h-[42px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#34302B] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] inline-flex items-center gap-1.5 cursor-pointer self-start whitespace-nowrap transition-colors"
                >
                  <span>Open Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Live 3-Sheet Hand-Inked Visual Preview */}
              <div className="grid grid-cols-3 gap-3">
                {freehandFanPages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => onPreviewStockPage(page)}
                    className="group text-left rounded-xl overflow-hidden border border-[#ECE8E0] dark:border-[#302D29] bg-[#F6F3ED] dark:bg-[#242220] p-2 hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/55 transition-colors cursor-pointer"
                  >
                    <div className="aspect-[3/4] rounded-lg overflow-hidden bg-white">
                      <img
                        src={getStockPagePreviewUrl(page)}
                        alt={page.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-[1.04]"
                      />
                    </div>
                    <p className="text-[11px] font-medium text-[#1F1D1B] dark:text-[#F3F0EA] truncate mt-2 px-0.5">
                      {page.title}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* 02. Color-by-Number Puzzles (High-Craft Companion Card) */}
            <div className="lg:col-span-5 bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-xs font-medium text-[#1E4D3B] dark:text-[#74C6A3]">
                    02. Color by Number
                  </p>
                  <span className="text-xs text-[#6B655D] dark:text-[#9E978C] tabular-nums">
                    {COLOR_BY_NUMBER_PAGES.length} puzzles
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                  Mask-Reveal Masterpieces
                </h3>
                <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-2 leading-relaxed">
                  Tap or swipe numbered facets to uncover full gouache artwork. Switch any puzzle to
                  Masterpiece+ for up to 950+ intricate shapes, 800% retina zoom, and guided hints.
                </p>
              </div>

              {/* Direct-Launch CBN Trio */}
              <div className="grid grid-cols-3 gap-2.5">
                {cbnSpotlightTrio.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openCbnItem(item)}
                    className="group text-left rounded-xl overflow-hidden border border-[#ECE8E0] dark:border-[#302D29] bg-[#F6F3ED] dark:bg-[#242220] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] transition-colors cursor-pointer"
                  >
                    <div className="aspect-[3/4] overflow-hidden">
                      <img
                        src={item.thumbUrl}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#6B655D] dark:text-[#9E978C]">
                  Includes refreshed Jumping Spiders &amp; Cozy Homes
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('numbers')}
                  className="text-xs font-semibold text-[#1E4D3B] dark:text-[#74C6A3] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Explore All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 03. Mystery Pixel Mosaics (Full-Width Zero-Spoiler Obsidian Feature Strip) */}
            <div className="lg:col-span-12 rounded-2xl border border-[#2C2A32] bg-[#131317] text-[#F4F1EA] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(rgba(255,255,255,0.2) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              />
              <div className="relative z-10 max-w-xl">
                <p className="text-xs font-medium text-[#74C6A3] inline-flex items-center gap-1.5 mb-1.5">
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>03. Mystery Mosaics · Zero Spoilers</span>
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  100 Hidden Pixel Mysteries — Squares, Dots &amp; Diamonds
                </h3>
                <p className="text-sm text-[#B7B2A8] mt-2 leading-relaxed">
                  Inspired by black-background mosaic coloring books. Only the category shows before
                  you start—paint tile by tile or sweep clusters with the wand until the hidden
                  picture and its title emerge, then replay your slow timelapse.
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
                {[
                  { num: '#01', label: 'Squares', accent: '#74C6A3' },
                  { num: '#02', label: 'Dots', accent: '#E8B86D' },
                  { num: '#03', label: 'Diamonds', accent: '#8AB4F8' },
                ].map((tile) => (
                  <button
                    key={tile.num}
                    type="button"
                    onClick={() => onNavigate('mysteries')}
                    className="w-[74px] h-[94px] rounded-xl border border-white/15 bg-white/[0.04] hover:border-[#74C6A3] transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <span
                      className="font-display text-xl font-semibold leading-none"
                      style={{ color: tile.accent }}
                    >
                      ?
                    </span>
                    <span className="text-[11px] font-semibold text-white tabular-nums">
                      {tile.num}
                    </span>
                    <span className="text-[10px] text-white/60">{tile.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onNavigate('mysteries')}
                  className="min-h-[46px] px-5 rounded-xl bg-[#1E4D3B] hover:bg-[#256049] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ml-1"
                >
                  <span>Start a Mystery</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 04. Photo-to-Line-Art & Custom Sheets */}
            <div className="lg:col-span-5 bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div>
                <p className="text-xs font-medium text-[#1E4D3B] dark:text-[#74C6A3] mb-1.5">
                  04. Custom Sheets
                </p>
                <h3 className="font-display text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                  Turn Any Photo or Drawing Into Line Art
                </h3>
                <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-2 leading-relaxed">
                  Import a clean printable coloring page directly, or convert a family snapshot,
                  pet portrait, or travel photo into crisp transparent ink ready for coloring.
                </p>
              </div>

              <div className="pt-4 border-t border-[#EFECE4] dark:border-[#2B2825] flex items-center justify-between gap-3">
                <span className="text-xs text-[#6B655D] dark:text-[#9E978C]">
                  Bold, fine, or direct ink modes
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('custom')}
                  className="min-h-[42px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#34302B] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#1E4D3B] dark:text-[#74C6A3]" />
                  <span>Upload Image</span>
                </button>
              </div>
            </div>

            {/* 04. Your Living Coloring Book (Recent Projects / Starter Spread) */}
            <div className="lg:col-span-7 bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#1E4D3B] dark:text-[#74C6A3] mb-1.5">
                    05. Your Coloring Book
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                    {topThreeRecents.length > 0 ? 'Pick Up Where You Left Off' : 'Start Your First Page'}
                  </h3>
                  <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                    {topThreeRecents.length > 0
                      ? 'Chronological page-flip opening with automatic cloud & local backups'
                      : 'Every finished and in-progress sheet saves chronologically into your book'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('gallery')}
                  className="shrink-0 min-h-[40px] px-3.5 rounded-xl border border-[#DFDBD2] dark:border-[#34302B] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <FolderHeart className="w-3.5 h-3.5 text-[#1E4D3B] dark:text-[#74C6A3]" />
                  <span>Open Book</span>
                </button>
              </div>

              {topThreeRecents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {topThreeRecents.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="group text-left rounded-xl border border-[#ECE8E0] dark:border-[#302D29] bg-[#FAF9F7] dark:bg-[#22201E] overflow-hidden hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/55 transition-colors cursor-pointer"
                    >
                      <div className="aspect-[4/3] bg-[#F3EFE7] dark:bg-[#292623] p-2 flex items-center justify-center overflow-hidden">
                        {project.thumbnailDataUrl ? (
                          <img
                            src={project.thumbnailDataUrl}
                            alt={project.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain rounded bg-white transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <span className="text-xs text-[#7A746B] dark:text-[#A39C92]">
                            Saved Sketch
                          </span>
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                          {project.title}
                        </p>
                        <p className="text-[11px] text-[#6B655D] dark:text-[#9E978C] mt-0.5 inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatShortDate(project.updatedAtMs)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {starterSuggestions.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => onPreviewStockPage(page)}
                      className="group text-left rounded-xl border border-[#ECE8E0] dark:border-[#302D29] bg-[#FAF9F7] dark:bg-[#22201E] overflow-hidden hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/55 transition-colors cursor-pointer"
                    >
                      <div className="aspect-[4/3] bg-[#F3EFE7] dark:bg-[#292623] p-2 overflow-hidden">
                        <img
                          src={getStockPagePreviewUrl(page)}
                          alt={page.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain rounded bg-white transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                          {page.title}
                        </p>
                        <p className="text-[11px] text-[#6B655D] dark:text-[#9E978C] mt-0.5 truncate">
                          {page.category} · Ready to color
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Unified Collections & Worlds Browser */}
        <section
          aria-labelledby="worlds-heading"
          className="pt-10 border-t border-[#E6E2DA] dark:border-[#2C2926]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2
                id="worlds-heading"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
              >
                Explore Curated Worlds
              </h2>
              <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-1">
                {worldsTab === 'freehand'
                  ? `Jump straight into any of our ${COLORING_CATEGORIES.length} hand-inked collections`
                  : worldsTab === 'numbers'
                  ? `Browse ${cbnCategoryPreviews.length} illustrated Color-by-Number worlds`
                  : `Choose a hidden theme — zero previews until you uncover every tile`}
              </p>
            </div>

            {/* Interactive Segmented Control */}
            <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#EFECE5] dark:bg-[#1F1E1C] border border-[#E2DDD4] dark:border-[#2F2C28] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setWorldsTab('freehand')}
                className={`min-h-[38px] px-3.5 sm:px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  worldsTab === 'freehand'
                    ? 'bg-white dark:bg-[#141312] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-xs'
                    : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                Freehand ({STOCK_COLORING_PAGES.length})
              </button>
              <button
                type="button"
                onClick={() => setWorldsTab('numbers')}
                className={`min-h-[38px] px-3.5 sm:px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  worldsTab === 'numbers'
                    ? 'bg-white dark:bg-[#141312] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-xs'
                    : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                Color by Number ({COLOR_BY_NUMBER_PAGES.length})
              </button>
              <button
                type="button"
                onClick={() => setWorldsTab('mysteries')}
                className={`min-h-[38px] px-3.5 sm:px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  worldsTab === 'mysteries'
                    ? 'bg-[#141418] text-white shadow-xs'
                    : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                Mysteries ({MYSTERY_MOSAIC_ITEMS.length})
              </button>
            </div>
          </div>

          {worldsTab === 'freehand' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {collectionPreviews.map(({ category, count, cover }) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => onOpenCategory(category)}
                  className="group text-left bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/55 transition-colors cursor-pointer flex items-center gap-3.5 p-3"
                >
                  <div className="w-16 h-20 rounded-xl bg-[#F5F2EC] dark:bg-[#262421] p-1 shrink-0 overflow-hidden border border-[#ECE8E0] dark:border-[#34302C]">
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
          ) : worldsTab === 'numbers' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {cbnCategoryPreviews.map(({ category, count, cover }) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    if (onOpenCbnCategory) onOpenCbnCategory(category);
                    else onNavigate('numbers');
                  }}
                  className="group text-left bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/55 transition-colors cursor-pointer flex items-center gap-3.5 p-3"
                >
                  <div className="w-16 h-20 rounded-xl bg-[#F5F2EC] dark:bg-[#262421] shrink-0 overflow-hidden border border-[#ECE8E0] dark:border-[#34302C]">
                    {cover && (
                      <img
                        src={cover.thumbUrl}
                        alt={category}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 pr-1">
                    <h3 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                      {category}
                    </h3>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1 tabular-nums">
                      {count} {count === 1 ? 'puzzle' : 'puzzles'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {cbnCategoryPreviews.map(({ category, count }, idx) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    if (onOpenMosaicCategory) onOpenMosaicCategory(category);
                    else onNavigate('mysteries');
                  }}
                  className="group text-left bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden hover:border-[#1E4D3B]/60 dark:hover:border-[#74C6A3]/60 transition-colors cursor-pointer flex items-center gap-3.5 p-3"
                >
                  <div className="w-16 h-20 rounded-xl bg-[#121216] shrink-0 overflow-hidden border border-[#2C2A32] flex flex-col items-center justify-center relative">
                    <span className="font-display text-xl font-semibold text-[#74C6A3] leading-none">
                      ?
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-white/55 mt-1">
                      {idx % 3 === 0 ? 'Squares' : idx % 3 === 1 ? 'Dots' : 'Diamonds'}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 pr-1">
                    <h3 className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                      {category}
                    </h3>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-1 tabular-nums">
                      {count} hidden {count === 1 ? 'mystery' : 'mysteries'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 4. Signature Studio Highlights Strip */}
        <section
          aria-labelledby="featured-collection-heading"
          className="pt-10 border-t border-[#E6E2DA] dark:border-[#2C2926]"
        >
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2
                id="featured-collection-heading"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]"
              >
                Signature Sheets
              </h2>
              <p className="text-sm text-[#6B655D] dark:text-[#A39C92] mt-1">
                Tap any illustration to preview full screen before opening the canvas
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
                className="group text-left bg-white dark:bg-[#1B1A18] rounded-2xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden hover:border-[#1E4D3B]/50 dark:hover:border-[#74C6A3]/55 transition-colors cursor-pointer"
              >
                <div className="aspect-[3/4] bg-[#F5F2EC] dark:bg-[#252320] p-2.5 overflow-hidden">
                  <img
                    src={getStockPagePreviewUrl(page)}
                    alt={page.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-3.5 border-t border-[#F0ECE4] dark:border-[#2B2825]">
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
