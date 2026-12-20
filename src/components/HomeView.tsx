import { edition } from '../data/edition';
import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Clock,
  ImagePlus,
  Plus,
  Shuffle,
} from 'lucide-react';
import type {
  AppView,
  ColoringCategory,
  ProjectCard,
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
import { readCbnSavedMeta } from '../lib/colorByNumber';
import {
  MYSTERY_MOSAIC_ITEMS,
  readMosaicPreviewUrl,
  readMosaicSavedMeta,
  type MysteryMosaicItem,
} from '../lib/mysteryMosaic';
import type { ColorByNumberGalleryItem } from './ColorByNumberView';

interface HomeViewProps {
  user: User | null;
  recentProjects: ProjectCard[];
  totalSavedCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCategory: (category: ColoringCategory) => void;
  onOpenCbnCategory?: (category: string) => void;
  onOpenCbnPage?: (page: ColorByNumberGalleryItem) => void;
  onOpenMosaicCategory?: (category: string) => void;
  onOpenMosaic?: (item: MysteryMosaicItem) => void;
  onOpenProject: (project: ProjectCard) => void;
  onPreviewStockPage: (page: StockColoringPage) => void;
  onStartStockPage?: (page: StockColoringPage) => void;
  onStartBlankCanvas: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

type SurpriseMode = 'freehand' | 'numbers' | 'mystery';

type ContinueCardItem =
  | {
      kind: 'freehand-project';
      id: string;
      title: string;
      subtitle: string;
      updatedAtMs: number;
      thumbUrl: string;
      project: ProjectCard;
    }
  | {
      kind: 'cbn-progress';
      id: string;
      title: string;
      subtitle: string;
      updatedAtMs: number;
      percent: number;
      thumbUrl: string;
      page: ColorByNumberPageDef;
    }
  | {
      kind: 'mosaic-progress';
      id: string;
      title: string;
      subtitle: string;
      updatedAtMs: number;
      percent: number;
      thumbUrl: string | null;
      item: MysteryMosaicItem;
    }
  | {
      kind: 'starter-sheet';
      id: string;
      title: string;
      subtitle: string;
      thumbUrl: string;
      page: StockColoringPage;
    };

/** Deterministic daily index derived from local YYYY-MM-DD so every day unveils a fresh pick. */
function getDailySeedIndex(length: number): { index: number; dateLabel: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = length > 0 ? Math.abs(hash) % length : 0;
  let dateLabel = 'Today';
  try {
    dateLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    })
      .format(now)
      .toUpperCase();
  } catch {
    dateLabel = 'TODAY';
  }
  return { index, dateLabel };
}

function formatShortDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Recently';
  }
}

/** Curated cloth-cover palettes for per-category hardcover books */
const CATEGORY_BOOK_PALETTES = [
  {
    coverBg: 'bg-[#DCE5DF] dark:bg-[#223029]',
    spineBg: 'bg-[#C4D4CA] dark:bg-[#19241F]',
    border: 'border-[#C5D3C9] dark:border-[#32463C]',
    title: 'text-[#193427] dark:text-[#DDEAE3]',
    meta: 'text-[#426152] dark:text-[#96B7A6]',
    ribbon: 'bg-[#1E4D3B] dark:bg-[#74C6A3]',
  },
  {
    coverBg: 'bg-[#EADFD0] dark:bg-[#2F271F]',
    spineBg: 'bg-[#D8C8B3] dark:bg-[#231D17]',
    border: 'border-[#D9CBB7] dark:border-[#43372C]',
    title: 'text-[#3A281A] dark:text-[#F0E4D4]',
    meta: 'text-[#6F5844] dark:text-[#BBA791]',
    ribbon: 'bg-[#B77F32] dark:bg-[#D4A259]',
  },
  {
    coverBg: 'bg-[#EDDCD8] dark:bg-[#312322]',
    spineBg: 'bg-[#DFC6C0] dark:bg-[#261B1A]',
    border: 'border-[#DFC8C2] dark:border-[#473332]',
    title: 'text-[#432220] dark:text-[#F4DFDC]',
    meta: 'text-[#78514D] dark:text-[#C59E9A]',
    ribbon: 'bg-[#9E4A42] dark:bg-[#D6827A]',
  },
  {
    coverBg: 'bg-[#DAE2EA] dark:bg-[#212932]',
    spineBg: 'bg-[#C4D0DD] dark:bg-[#181F26]',
    border: 'border-[#C5D2DF] dark:border-[#333F4D]',
    title: 'text-[#1E2E3E] dark:text-[#DCE6F0]',
    meta: 'text-[#4B6177] dark:text-[#98AFC5]',
    ribbon: 'bg-[#3A5A78] dark:bg-[#7CA4C7]',
  },
  {
    coverBg: 'bg-[#ECE4CF] dark:bg-[#2D2A1E]',
    spineBg: 'bg-[#DDD1B4] dark:bg-[#221F16]',
    border: 'border-[#DDD3B8] dark:border-[#413C2B]',
    title: 'text-[#3B3219] dark:text-[#EFE7D1]',
    meta: 'text-[#6E6241] dark:text-[#B9AD8A]',
    ribbon: 'bg-[#9C762B] dark:bg-[#D4AD5A]',
  },
  {
    coverBg: 'bg-[#E5DFEC] dark:bg-[#282330]',
    spineBg: 'bg-[#D2C8DF] dark:bg-[#1E1A25]',
    border: 'border-[#D3CAE0] dark:border-[#3C3548]',
    title: 'text-[#2D223B] dark:text-[#E8E0F2]',
    meta: 'text-[#5E5070] dark:text-[#AE9FC2]',
    ribbon: 'bg-[#5A4573] dark:bg-[#A48CC2]',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  recentProjects,
  onNavigate,
  onOpenCategory,
  onOpenCbnCategory,
  onOpenCbnPage,
  onOpenMosaicCategory,
  onOpenMosaic,
  onOpenProject,
  onPreviewStockPage,
  onStartStockPage,
  onStartBlankCanvas,
}) => {
  const [surpriseMode, setSurpriseMode] = useState<SurpriseMode>('freehand');
  const [booksTab, setBooksTab] = useState<SurpriseMode>('freehand');
  const [dealingFeedback, setDealingFeedback] = useState(false);

  // 1. Date-seeded Today's Daily Pick (Color-by-Number masterpiece with automatic painted/sketch split)
  const { dailyPick, dailyDateLabel, dailyMeta } = useMemo(() => {
    const { index, dateLabel } = getDailySeedIndex(COLOR_BY_NUMBER_PAGES.length);
    const pick = COLOR_BY_NUMBER_PAGES[index] || COLOR_BY_NUMBER_PAGES[0];
    const meta = pick
      ? readCbnSavedMeta(pick.id, 'standard') || readCbnSavedMeta(pick.id, 'masterpiece')
      : null;
    return { dailyPick: pick, dailyDateLabel: dateLabel, dailyMeta: meta };
  }, []);

  // 2. Real uncolored / unstarted pools across all 3 modes for "Surprise Me"
  const uncoloredPools = useMemo(() => {
    const startedStockIds = new Set(
      recentProjects.map((p) => p.stockPageId).filter((id): id is string => Boolean(id))
    );
    const uncoloredFreehand = STOCK_COLORING_PAGES.filter((p) => !startedStockIds.has(p.id));

    const uncoloredNumbers = COLOR_BY_NUMBER_PAGES.filter((p) => {
      const std = readCbnSavedMeta(p.id, 'standard');
      const mp = readCbnSavedMeta(p.id, 'masterpiece');
      return (!std || std.filledCount === 0) && (!mp || mp.filledCount === 0);
    });

    const uncoloredMysteries = MYSTERY_MOSAIC_ITEMS.filter((item) => {
      const meta = readMosaicSavedMeta(item.id);
      return !meta || meta.filledCount === 0;
    });

    return {
      freehand: uncoloredFreehand,
      numbers: uncoloredNumbers,
      mystery: uncoloredMysteries,
    };
  }, [recentProjects]);

  const activeUncoloredCount = uncoloredPools[surpriseMode].length;
  const activeModeUnit =
    surpriseMode === 'freehand'
      ? activeUncoloredCount === 1
        ? 'page'
        : 'pages'
      : surpriseMode === 'numbers'
      ? activeUncoloredCount === 1
        ? 'puzzle'
        : 'puzzles'
      : activeUncoloredCount === 1
      ? 'mystery'
      : 'mysteries';

  // Fanned mini-deck previews behind "Surprise Me" (dynamically matches selected mode)
  const fannedFreehandPages = useMemo(() => {
    const pool =
      uncoloredPools.freehand.length >= 3 ? uncoloredPools.freehand : STOCK_COLORING_PAGES;
    const picks: StockColoringPage[] = [];
    const seen = new Set<ColoringCategory>();
    for (const p of pool) {
      if (!seen.has(p.category)) {
        picks.push(p);
        seen.add(p.category);
      }
      if (picks.length === 3) break;
    }
    return picks.length === 3 ? picks : pool.slice(0, 3);
  }, [uncoloredPools.freehand]);

  const fannedNumberPages = useMemo(() => {
    const pool =
      uncoloredPools.numbers.length >= 3 ? uncoloredPools.numbers : COLOR_BY_NUMBER_PAGES;
    const picks: ColorByNumberPageDef[] = [];
    const seen = new Set<string>();
    for (const p of pool) {
      if (!seen.has(p.category)) {
        picks.push(p);
        seen.add(p.category);
      }
      if (picks.length === 3) break;
    }
    return picks.length === 3 ? picks : pool.slice(0, 3);
  }, [uncoloredPools.numbers]);

  // 3. Unified "Continue Coloring" strip (real Freehand saves + active CBN + zero-spoiler active Mysteries)
  const continueItems = useMemo<ContinueCardItem[]>(() => {
    const active: ContinueCardItem[] = [];

    for (const project of recentProjects.slice(0, 4)) {
      active.push({
        kind: 'freehand-project',
        id: `proj_${project.id}`,
        title: project.title,
        subtitle: `Freehand · ${formatShortDate(project.updatedAtMs)}`,
        updatedAtMs: project.updatedAtMs,
        thumbUrl: project.thumbnailDataUrl || '',
        project,
      });
    }

    for (const page of COLOR_BY_NUMBER_PAGES) {
      const std = readCbnSavedMeta(page.id, 'standard');
      const mp = readCbnSavedMeta(page.id, 'masterpiece');
      const latest =
        std?.filledCount && mp?.filledCount
          ? std.updatedAt >= mp.updatedAt
            ? std
            : mp
          : std?.filledCount ? std : mp;
      if (latest && latest.filledCount > 0 && latest.percent < 100) {
        active.push({
          kind: 'cbn-progress',
          id: `cbn_${page.id}`,
          title: page.title,
          subtitle: 'Color by Number',
          updatedAtMs: latest.updatedAt || 1,
          percent: Math.max(1, Math.min(99, Math.round(latest.percent))),
          thumbUrl: page.thumbUrl,
          page,
        });
      }
    }

    for (const item of MYSTERY_MOSAIC_ITEMS) {
      const meta = readMosaicSavedMeta(item.id);
      if (meta && meta.filledCount > 0 && !meta.completed && meta.percent < 100) {
        active.push({
          kind: 'mosaic-progress',
          id: `mosaic_${item.id}`,
          title: `Mystery #${String(item.mysteryNumber).padStart(2, '0')}`,
          subtitle: `${item.category} · Hidden`,
          updatedAtMs: meta.updatedAt || 1,
          percent: Math.max(1, Math.min(99, Math.round(meta.percent))),
          thumbUrl: readMosaicPreviewUrl(item.id),
          item,
        });
      }
    }

    active.sort((a, b) => {
      const aTime = 'updatedAtMs' in a ? a.updatedAtMs : 0;
      const bTime = 'updatedAtMs' in b ? b.updatedAtMs : 0;
      return bTime - aTime;
    });

    const top = active.slice(0, 3);
    if (!top.length) {
      const starters = [
        STOCK_COLORING_PAGES.find((p) => p.category === 'Cozy Winter'),
        STOCK_COLORING_PAGES.find((p) => p.category === 'Weenie Dogs'),
        STOCK_COLORING_PAGES.find((p) => p.category === 'Cute Couples'),
      ].filter((p): p is StockColoringPage => Boolean(p));

      for (const page of starters) {
        if (top.length >= 3) break;
        if (top.some((item) => item.kind === 'freehand-project' && item.project.stockPageId === page.id)) {
          continue;
        }
        top.push({
          kind: 'starter-sheet',
          id: `starter_${page.id}`,
          title: page.title,
          subtitle: `${page.category} · Ready to start`,
          thumbUrl: getStockPagePreviewUrl(page),
          page,
        });
      }
    }

    return top;
  }, [recentProjects]);

  // 4. Primary Studio Book covers + Category Bookshop collections
  const freehandBookCover = useMemo(() => {
    return (
      STOCK_COLORING_PAGES.find((p) => p.featured && p.category === 'Cozy Winter') ||
      STOCK_COLORING_PAGES.find((p) => p.featured) ||
      STOCK_COLORING_PAGES[0]
    );
  }, []);

  const cbnBookCover = useMemo(() => {
    return (
      COLOR_BY_NUMBER_PAGES.find((p) => p.id === 'cbn-gingerbread-bakery-scene') ||
      COLOR_BY_NUMBER_PAGES.find((p) => p.id === 'cbn-cozy-fireplace-scene') ||
      COLOR_BY_NUMBER_PAGES[0]
    );
  }, []);

  const freehandCategoryBooks = useMemo(() => {
    return COLORING_CATEGORIES.map((category) => {
      const pages = STOCK_COLORING_PAGES.filter((p) => p.category === category);
      const cover = pages.find((p) => p.featured) || pages[0];
      return {
        category,
        count: pages.length,
        coverUrl: cover ? getStockPagePreviewUrl(cover) : '',
      };
    });
  }, []);

  const cbnCategoryBooks = useMemo(() => {
    const grouped = new Map<string, ColorByNumberPageDef[]>();
    for (const p of COLOR_BY_NUMBER_PAGES) {
      const list = grouped.get(p.category) || [];
      list.push(p);
      grouped.set(p.category, list);
    }
    return Array.from(grouped.entries()).map(([category, items]) => ({
      category,
      count: items.length,
      coverUrl: items[0]?.thumbUrl || '',
    }));
  }, []);

  const mosaicCategoryBooks = useMemo(() => {
    const grouped = new Map<string, MysteryMosaicItem[]>();
    for (const m of MYSTERY_MOSAIC_ITEMS) {
      const list = grouped.get(m.category) || [];
      list.push(m);
      grouped.set(m.category, list);
    }
    return Array.from(grouped.entries()).map(([category, items]) => ({
      category,
      count: items.length,
    }));
  }, []);

  const openCbnItem = (item: ColorByNumberPageDef) => {
    if (onOpenCbnPage) {
      onOpenCbnPage(item as unknown as ColorByNumberGalleryItem);
    } else {
      onNavigate('numbers');
    }
  };

  const handleDealSurprise = () => {
    setDealingFeedback(true);
    window.setTimeout(() => setDealingFeedback(false), 260);

    if (surpriseMode === 'freehand') {
      const pool =
        uncoloredPools.freehand.length > 0 ? uncoloredPools.freehand : STOCK_COLORING_PAGES;
      if (pool.length === 0) return;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (onStartStockPage) {
        onStartStockPage(picked);
      } else {
        onPreviewStockPage(picked);
      }
      return;
    }

    if (surpriseMode === 'numbers') {
      const pool =
        uncoloredPools.numbers.length > 0 ? uncoloredPools.numbers : COLOR_BY_NUMBER_PAGES;
      if (pool.length === 0) return;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      openCbnItem(picked);
      return;
    }

    const pool =
      uncoloredPools.mystery.length > 0 ? uncoloredPools.mystery : MYSTERY_MOSAIC_ITEMS;
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (onOpenMosaic) {
      onOpenMosaic(picked);
    } else {
      onNavigate('mysteries');
    }
  };

  const handleContinueClick = (item: ContinueCardItem) => {
    if (item.kind === 'freehand-project') {
      onOpenProject(item.project);
    } else if (item.kind === 'cbn-progress') {
      openCbnItem(item.page);
    } else if (item.kind === 'mosaic-progress') {
      if (onOpenMosaic) onOpenMosaic(item.item);
      else onNavigate('mysteries');
    } else {
      onPreviewStockPage(item.page);
    }
  };

  return (
    <main className="w-full pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-10 sm:space-y-12">
        {/* ═══════════════════════════════════════════════════════════════════
            BEAT 1: ASYMMETRIC HERO STAGE (8:4) — DAILY PICK + SURPRISE ME
           ═══════════════════════════════════════════════════════════════════ */}
        <section
          aria-label="Daily Pick and Randomizer"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch"
        >
          {/* Left 8 Cols: Today's Daily Pick with Automatic Diagonal Painted/Sketch Reveal */}
          {dailyPick && (
            <div className="lg:col-span-8 relative rounded-3xl overflow-hidden border border-[#1B4233]/25 dark:border-[#342F29] bg-[#1E4636] dark:bg-[#1E1C19] shadow-[0_14px_38px_rgba(31,26,20,0.12)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.52)] min-h-[270px] sm:min-h-[300px] flex">
              {/* Right Artwork Stage (Full bleed behind smooth left gradient) */}
              <div className="absolute inset-0">
                {/* Layer A: Real Full-Color Painted Artwork */}
                <img
                  src={dailyPick.artImageUrl}
                  alt={dailyPick.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center sm:object-[68%_center]"
                />

                {/* Layer B: Automatic Diagonal Uncolored Sketch Half (zero extra assets needed!) */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[#F7F3EA]"
                  style={{
                    clipPath: 'polygon(74% 0%, 100% 0%, 100% 100%, 56% 100%)',
                  }}
                >
                  <img
                    src={dailyPick.artImageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center sm:object-[68%_center] grayscale contrast-[1.45] brightness-[1.28] opacity-75 mix-blend-multiply"
                  />
                </div>

                {/* Crisp Diagonal Split Seam Line */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <line
                    x1="74"
                    y1="0"
                    x2="56"
                    y2="100"
                    stroke="rgba(255,250,240,0.85)"
                    strokeWidth="0.35"
                  />
                </svg>

                {/* Atmospheric Forest-Pine (Light) / Fireside Espresso (Dark) Editorial Scrim */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#173B2D] via-[#1B4333]/94 via-[44%] to-transparent dark:from-[#171512] dark:via-[#1C1915]/94 dark:via-[44%] dark:to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent sm:hidden"
                />
              </div>

              {/* Left Editorial Overlay Content */}
              <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:p-9 max-w-md">
                <div>
                  <p className="text-[11px] sm:text-xs font-semibold tracking-[0.14em] text-[#E4B872] uppercase mb-2.5">
                    Today’s Daily Pick · {dailyDateLabel}
                  </p>
                  <p className="text-xs text-white">{edition.dedication}</p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-semibold text-[#FAF6EE] leading-[1.08] tracking-tight">
                    {dailyPick.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#DFD8CA]/90 mt-3 leading-relaxed line-clamp-2">
                    {dailyPick.description}
                  </p>
                </div>

                <div className="mt-6 flex flex-col items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => openCbnItem(dailyPick)}
                    className="min-h-[46px] px-5 sm:px-6 rounded-xl bg-[#FAF6EE] hover:bg-white text-[#1C1A17] text-sm font-semibold inline-flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.2)] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {dailyMeta && dailyMeta.filledCount > 0 && dailyMeta.percent < 100
                        ? `Continue (${Math.round(dailyMeta.percent)}%)`
                        : 'Color Today’s Page'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#1E4D3B]" />
                  </button>

                  <p className="text-xs text-[#D4CEC0]/85 tabular-nums">
                    Color by Number · {dailyPick.palette.length} colors · {dailyPick.difficulty}
                    {dailyMeta && dailyMeta.percent >= 100 ? ' · Completed' : ''}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Right 4 Cols: Playful "Surprise Me" Fanned-Deck Randomizer */}
          <div className="lg:col-span-4 rounded-3xl border border-[#DFD6C7] dark:border-[#312D28] bg-[#FAF7F0] dark:bg-[#201E1B] shadow-[0_10px_28px_rgba(31,26,20,0.06)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.4)] overflow-hidden flex flex-col justify-between">
            {/* Top Fanned Card-Deck Preview Shelf (Mode-Aware) */}
            <div className="relative h-28 sm:h-32 bg-[#ECE4D6]/85 dark:bg-[#191714] border-b border-[#E3DACB] dark:border-[#2C2824] flex items-end justify-center pt-4 overflow-hidden">
              <div
                className={`relative w-48 h-24 flex items-end justify-center transition-transform duration-200 ${
                  dealingFeedback ? 'scale-95 -translate-y-1' : ''
                }`}
              >
                {surpriseMode === 'freehand' &&
                  fannedFreehandPages.map((page, idx) => {
                    const pose =
                      idx === 0
                        ? '-translate-x-10 translate-y-2 -rotate-12 z-10'
                        : idx === 1
                        ? 'translate-y-0.5 rotate-0 z-20 scale-105'
                        : 'translate-x-10 translate-y-2 rotate-12 z-10';
                    return (
                      <div
                        key={page.id}
                        className={`absolute bottom-0 w-16 h-[88px] rounded-lg bg-white p-1 border border-[#DDD4C5] shadow-[0_4px_12px_rgba(31,26,20,0.14)] transition-transform duration-200 ${pose}`}
                      >
                        <img
                          src={getStockPagePreviewUrl(page)}
                          alt={page.title}
                          referrerPolicy="no-referrer"
                          className="block w-full h-full object-cover rounded-sm"
                        />
                      </div>
                    );
                  })}

                {surpriseMode === 'numbers' &&
                  fannedNumberPages.map((page, idx) => {
                    const pose =
                      idx === 0
                        ? '-translate-x-10 translate-y-2 -rotate-12 z-10'
                        : idx === 1
                        ? 'translate-y-0.5 rotate-0 z-20 scale-105'
                        : 'translate-x-10 translate-y-2 rotate-12 z-10';
                    return (
                      <div
                        key={page.id}
                        className={`absolute bottom-0 w-16 h-[88px] rounded-lg bg-white p-0.5 border border-[#DDD4C5] shadow-[0_4px_12px_rgba(31,26,20,0.16)] overflow-hidden transition-transform duration-200 ${pose}`}
                      >
                        <img
                          src={page.thumbUrl}
                          alt={page.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-[5px]"
                        />
                      </div>
                    );
                  })}

                {surpriseMode === 'mystery' &&
                  [
                    { label: 'Squares', accent: '#74C6A3', pose: '-translate-x-10 translate-y-2 -rotate-12 z-10' },
                    { label: 'Dots', accent: '#D4A259', pose: 'translate-y-0.5 rotate-0 z-20 scale-105' },
                    { label: 'Diamonds', accent: '#8AB4F8', pose: 'translate-x-10 translate-y-2 rotate-12 z-10' },
                  ].map((tile) => (
                    <div
                      key={tile.label}
                      className={`absolute bottom-0 w-16 h-[88px] rounded-lg bg-[#16161B] border border-white/15 shadow-[0_6px_14px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center gap-0.5 transition-transform duration-200 ${tile.pose}`}
                    >
                      <span
                        className="font-display text-lg font-semibold leading-none"
                        style={{ color: tile.accent }}
                      >
                        ?
                      </span>
                      <span className="text-[8px] text-white/55 tracking-wide">{tile.label}</span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="p-5 sm:p-6 flex flex-col items-center text-center gap-3.5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1F1C18] dark:text-[#F2ECE2]">
                  Surprise Me
                </h2>
                <p className="text-xs text-[#6B6358] dark:text-[#A49B8F] mt-0.5">
                  Pick a mode for a fresh, uncolored sheet
                </p>
              </div>

              {/* 3-Way Segmented Mode Selector */}
              <div
                role="tablist"
                aria-label="Random mode selector"
                className="w-full grid grid-cols-3 p-1 rounded-xl bg-[#EFE9DC] dark:bg-[#161513] border border-[#E2D9C9] dark:border-[#2E2A26]"
              >
                {(
                  [
                    { id: 'freehand', label: 'Freehand' },
                    { id: 'numbers', label: 'Numbers' },
                    { id: 'mystery', label: 'Mystery' },
                  ] as const
                ).map((tab) => {
                  const active = surpriseMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSurpriseMode(tab.id)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#FAF7F0] dark:bg-[#282521] text-[#1F1C18] dark:text-[#F2ECE2] shadow-xs'
                          : 'text-[#6B6358] dark:text-[#9E9589] hover:text-[#1F1C18] dark:hover:text-[#F2ECE2]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Deal CTA */}
              <button
                type="button"
                onClick={handleDealSurprise}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#1E4D3B] hover:bg-[#173D2E] dark:bg-[#74C6A3] dark:hover:bg-[#86D2B2] text-white dark:text-[#12261E] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(30,77,59,0.2)] dark:shadow-none active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4" />
                <span>Deal a Fresh Page</span>
              </button>

              <p className="text-xs text-[#736B60] dark:text-[#9B9286] tabular-nums">
                {activeUncoloredCount > 0
                  ? `${activeUncoloredCount} uncolored ${activeModeUnit} waiting`
                  : 'All colored — tap to replay a random favorite'}
              </p>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
            BEAT 2: CONTINUE COLORING STRIP + STITCHED QUICK-START TILES
           ═══════════════════════════════════════════════════════════════════ */}
        <section aria-labelledby="continue-coloring-heading">
          <div className="flex items-end justify-between gap-4 mb-4">
            <h2
              id="continue-coloring-heading"
              className="font-display text-2xl sm:text-[26px] font-semibold text-[#1F1C18] dark:text-[#F2ECE2]"
            >
              {continueItems[0]?.kind === 'starter-sheet' ? 'Pick Your First Page' : 'Continue Coloring'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="min-h-[40px] px-2 text-xs sm:text-sm font-medium text-[#1E4D3B] dark:text-[#74C6A3] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Open My Book</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            {/* Left 9 Cols: 3 Tactile Art-Mat Progress Cards */}
            <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {continueItems.map((item) => {
                const pct =
                  item.kind === 'cbn-progress' || item.kind === 'mosaic-progress'
                    ? item.percent
                    : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleContinueClick(item)}
                    className="group text-left rounded-2xl border border-[#DFD6C7] dark:border-[#312D28] bg-[#FAF7F0] dark:bg-[#201E1B] hover:border-[#1E4D3B]/55 dark:hover:border-[#74C6A3]/55 p-3 flex flex-col justify-between gap-2.5 shadow-[0_4px_14px_rgba(31,26,20,0.04)] transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    {/* Archival Paper Thumbnail Frame */}
                    <div
                      className={`aspect-[16/10] w-full shrink-0 rounded-xl overflow-hidden border border-[#E7DFD2] dark:border-[#2E2A25] flex items-center justify-center ${
                        item.kind === 'mosaic-progress'
                          ? 'bg-[#131317]'
                          : 'bg-[#F3EDE2] dark:bg-[#282521]'
                      }`}
                    >
                      {item.thumbUrl ? (
                        <img
                          src={item.thumbUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full transition-transform duration-200 group-hover:scale-[1.04] ${
                            item.kind === 'cbn-progress'
                              ? 'object-cover'
                              : 'object-contain p-1.5 dark:brightness-90'
                          }`}
                        />
                      ) : item.kind === 'mosaic-progress' ? (
                        <div className="flex flex-col items-center justify-center gap-1">
                          <span className="font-display text-2xl font-semibold text-[#74C6A3] leading-none">
                            ?
                          </span>
                          <span className="text-[10px] text-white/60">Zero-Spoiler Grid</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#7D7469] dark:text-[#9E9589]">
                          Saved Sheet
                        </span>
                      )}
                    </div>

                    {/* Title + Progress Hairline */}
                    <div className="space-y-1.5 px-0.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[#1F1C18] dark:text-[#F2ECE2] truncate group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] transition-colors">
                          {item.title}
                        </p>
                        {pct !== null && (
                          <span className="text-[11px] font-semibold text-[#1E4D3B] dark:text-[#74C6A3] tabular-nums shrink-0">
                            {pct}%
                          </span>
                        )}
                      </div>

                      {pct !== null ? (
                        <div className="w-full h-1.5 rounded-full bg-[#E8E0D2] dark:bg-[#2E2A25] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#B77F32] to-[#1E4D3B] dark:from-[#D4A259] dark:to-[#74C6A3]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#736B60] dark:text-[#9B9286] inline-flex items-center gap-1 truncate max-w-full">
                          {item.kind === 'freehand-project' && <Clock className="w-3 h-3 shrink-0" />}
                          <span className="truncate">{item.subtitle}</span>
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right 3 Cols: Stitched-Notebook Quick-Start Tiles (Blank Sheet & Photo to Ink) */}
            <div className="md:col-span-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onStartBlankCanvas}
                className="group relative rounded-2xl border border-[#DDD4C5] dark:border-[#312D28] bg-[#FAF7F0] dark:bg-[#201E1B] hover:border-[#1E4D3B]/60 dark:hover:border-[#74C6A3]/60 pl-5 pr-3 py-4 flex flex-col items-center justify-center gap-2 text-center shadow-[0_4px_14px_rgba(31,26,20,0.04)] transition-all hover:-translate-y-0.5 cursor-pointer min-h-[120px]"
              >
                {/* Stitched Notebook Seam */}
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 inset-y-3 border-l border-dashed border-[#CBBFA9] dark:border-[#3F3A33]"
                />
                <span className="w-9 h-9 rounded-xl bg-[#EFE9DC] dark:bg-[#2A2622] text-[#1E4D3B] dark:text-[#74C6A3] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Plus className="w-4 h-4" />
                </span>
                <span className="text-xs sm:text-[13px] font-semibold text-[#1F1C18] dark:text-[#F2ECE2] leading-tight">
                  Blank Sheet
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('custom')}
                className="group relative rounded-2xl border border-[#DDD4C5] dark:border-[#312D28] bg-[#FAF7F0] dark:bg-[#201E1B] hover:border-[#1E4D3B]/60 dark:hover:border-[#74C6A3]/60 pl-5 pr-3 py-4 flex flex-col items-center justify-center gap-2 text-center shadow-[0_4px_14px_rgba(31,26,20,0.04)] transition-all hover:-translate-y-0.5 cursor-pointer min-h-[120px]"
              >
                {/* Stitched Notebook Seam */}
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 inset-y-3 border-l border-dashed border-[#CBBFA9] dark:border-[#3F3A33]"
                />
                <span className="w-9 h-9 rounded-xl bg-[#EFE9DC] dark:bg-[#2A2622] text-[#1E4D3B] dark:text-[#74C6A3] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ImagePlus className="w-4 h-4" />
                </span>
                <span className="text-xs sm:text-[13px] font-semibold text-[#1F1C18] dark:text-[#F2ECE2] leading-tight">
                  Photo to Ink
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
            BEAT 3: THE COLORING BOOKSHOP — UPRIGHT HARDCOVERS ON A SHELF LEDGE
           ═══════════════════════════════════════════════════════════════════ */}
        <section
          aria-labelledby="bookshop-heading"
          className="pt-2 space-y-10"
        >
          {/* Primary 3 Studio Hardcover Volumes resting on a Warm Oak/Walnut Shelf */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
              <div>
                <h2
                  id="bookshop-heading"
                  className="font-display text-2xl sm:text-[28px] font-semibold text-[#1F1C18] dark:text-[#F2ECE2]"
                >
                  The Coloring Bookshop
                </h2>
                <p className="text-xs sm:text-sm text-[#6B6358] dark:text-[#A49B8F] mt-0.5">
                  Pick up a studio volume or pull a category book straight off the shelf
                </p>
              </div>
            </div>

            <div className="relative pt-2 pb-5">
              {/* Upright Portrait Hardcover Books Row */}
              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 lg:gap-10 max-w-4xl mx-auto px-2 sm:px-6 items-end">
                {/* VOLUME 1: Freehand Books (Warm Cream Linen Hardcover) */}
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="group relative mx-auto w-full max-w-[240px] aspect-[3/4] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D3B] rounded-r-2xl rounded-l-md transition-transform duration-200 hover:-translate-y-2"
                >
                  {/* Silk Bookmark Ribbon peeking below the cover */}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-3.5 left-8 w-3.5 h-6 bg-[#B77F32] dark:bg-[#D4A259] shadow-sm transition-transform duration-200 group-hover:translate-y-0.5"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }}
                  />

                  {/* Physical Hardcover Shell */}
                  <div className="relative w-full h-full rounded-r-2xl rounded-l-[5px] bg-[#F4ECE0] border border-[#D8CEBC] shadow-[6px_12px_24px_rgba(31,26,20,0.16),inset_12px_0_16px_-10px_rgba(31,26,20,0.16)] overflow-hidden flex flex-col justify-between p-4 pl-6">
                    {/* Embossed Spine Groove */}
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-[#DDD2BF] via-[#ECE2D1] to-transparent border-r border-[#D1C5B0]/70"
                    />
                    {/* Stacked Page Edge Accent */}
                    <span
                      aria-hidden="true"
                      className="absolute right-0 top-2 bottom-2 w-[3px] bg-gradient-to-b from-[#FAF6EE] via-[#E5DAC8] to-[#FAF6EE]"
                    />

                    <div className="relative z-10 text-center pt-1">
                      <p className="font-display text-xl font-semibold text-[#1F1C18] leading-tight">
                        Freehand
                        <br />
                        Books
                      </p>
                    </div>

                    {/* Framed Hand-Inked Artwork on Cloth Cover */}
                    <div className="relative z-10 my-2 flex-1 rounded-lg bg-white/85 border border-[#DDD3C2] p-2 overflow-hidden flex items-center justify-center">
                      {freehandBookCover && (
                        <img
                          src={getStockPagePreviewUrl(freehandBookCover)}
                          alt="Freehand coloring books"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>

                    <p className="relative z-10 text-center text-[11px] font-medium text-[#6B6256] tabular-nums">
                      {STOCK_COLORING_PAGES.length} hand-inked sheets
                    </p>
                  </div>
                </button>

                {/* VOLUME 2: Color by Number (Botanical Forest Hardcover with Storybook Art) */}
                <button
                  type="button"
                  onClick={() => onNavigate('numbers')}
                  className="group relative mx-auto w-full max-w-[240px] aspect-[3/4] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D3B] rounded-r-2xl rounded-l-md transition-transform duration-200 hover:-translate-y-2"
                >
                  {/* Silk Bookmark Ribbon */}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-3.5 left-8 w-3.5 h-6 bg-[#1E4D3B] dark:bg-[#74C6A3] shadow-sm transition-transform duration-200 group-hover:translate-y-0.5"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }}
                  />

                  <div className="relative w-full h-full rounded-r-2xl rounded-l-[5px] bg-[#244A39] border border-[#1B3A2C] shadow-[6px_12px_24px_rgba(31,26,20,0.22),inset_12px_0_16px_-10px_rgba(0,0,0,0.3)] overflow-hidden flex flex-col justify-between p-3.5 pl-6">
                    {/* Spine Groove */}
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-[#173326] via-[#2B5744] to-transparent border-r border-white/10"
                    />
                    {/* Gold Foil Inner Frame */}
                    <span
                      aria-hidden="true"
                      className="absolute inset-2.5 left-5 rounded-r-xl rounded-l-[3px] border border-[#D4A259]/45 pointer-events-none"
                    />

                    <div className="relative z-10 text-center pt-1.5">
                      <p className="font-display text-xl font-semibold text-[#FAF6EE] leading-tight">
                        Color by
                        <br />
                        Number
                      </p>
                    </div>

                    {/* Full-Color Painted Illustration Plate */}
                    <div className="relative z-10 my-2 flex-1 rounded-lg overflow-hidden border border-[#D4A259]/40 shadow-inner">
                      {cbnBookCover && (
                        <img
                          src={cbnBookCover.thumbUrl}
                          alt="Color by Number puzzles"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>

                    <p className="relative z-10 text-center text-[11px] font-medium text-[#D8E2DC] tabular-nums">
                      {COLOR_BY_NUMBER_PAGES.length} painted puzzles
                    </p>
                  </div>
                </button>

                {/* VOLUME 3: Mystery Mosaics (Matte Obsidian Gold-Foil Hardcover) */}
                <button
                  type="button"
                  onClick={() => onNavigate('mysteries')}
                  className="group relative mx-auto w-full max-w-[240px] aspect-[3/4] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#74C6A3] rounded-r-2xl rounded-l-md transition-transform duration-200 hover:-translate-y-2"
                >
                  {/* Silk Bookmark Ribbon */}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-3.5 left-8 w-3.5 h-6 bg-[#C48B3B] shadow-sm transition-transform duration-200 group-hover:translate-y-0.5"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }}
                  />

                  <div className="relative w-full h-full rounded-r-2xl rounded-l-[5px] bg-[#16161B] border border-[#2D2B33] shadow-[6px_12px_26px_rgba(0,0,0,0.32),inset_12px_0_16px_-10px_rgba(255,255,255,0.06)] overflow-hidden flex flex-col justify-between p-4 pl-6">
                    {/* Spine Groove */}
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-[#0B0B0E] via-[#23222A] to-transparent border-r border-white/10"
                    />

                    <div className="relative z-10 text-center pt-1">
                      <p className="font-display text-xl font-semibold text-[#E8C589] leading-tight">
                        Mystery
                        <br />
                        Mosaics
                      </p>
                    </div>

                    {/* Zero-Spoiler Geometric Pixel Grid & Embossed ? Emblem */}
                    <div className="relative z-10 my-2 flex-1 flex items-center justify-center">
                      <div className="relative w-28 h-28 rounded-xl border border-[#D4A259]/30 bg-[#111116] p-2.5 flex items-center justify-center overflow-hidden">
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 opacity-35"
                          style={{
                            backgroundImage:
                              'linear-gradient(to right, rgba(212,162,89,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(212,162,89,0.28) 1px, transparent 1px)',
                            backgroundSize: '12px 12px',
                          }}
                        />
                        <div className="relative z-10 w-14 h-14 rounded-lg bg-[#16161B]/95 border border-[#74C6A3]/40 flex items-center justify-center shadow-[0_0_18px_rgba(116,198,163,0.18)]">
                          <span className="font-display text-3xl font-semibold text-[#74C6A3] leading-none">
                            ?
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="relative z-10 text-center text-[11px] font-medium text-[#A9A39A] tabular-nums">
                      {MYSTERY_MOSAIC_ITEMS.length} hidden grids
                    </p>
                  </div>
                </button>
              </div>

              {/* Architectural Warm Oak / Walnut Bookshop Shelf Ledge */}
              <div
                aria-hidden="true"
                className="relative z-0 -mt-1.5 mx-auto max-w-5xl h-3.5 rounded-full bg-gradient-to-b from-[#DFD3BF] via-[#CEBE9F] to-[#BBA988] dark:from-[#302B25] dark:via-[#25211C] dark:to-[#1A1714] shadow-[0_8px_18px_rgba(31,26,20,0.14)] dark:shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
              />
            </div>
          </div>

          {/* ─────────────────────────────────────────────────────────────────
              CATEGORY BOOKS SHELF — Dedicated Miniature Hardcover per Category
             ───────────────────────────────────────────────────────────────── */}
          <div className="pt-4 border-t border-[#E3DACB] dark:border-[#2C2824]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1C18] dark:text-[#F2ECE2]">
                  Browse by Category Book
                </h3>
                <p className="text-xs sm:text-sm text-[#6B6358] dark:text-[#A49B8F] mt-0.5">
                  {booksTab === 'freehand'
                    ? `${freehandCategoryBooks.length} hand-inked category books ready to open`
                    : booksTab === 'numbers'
                    ? `${cbnCategoryBooks.length} painted Color-by-Number collections`
                    : `${mosaicCategoryBooks.length} zero-spoiler Mystery Mosaic themes`}
                </p>
              </div>

              {/* Mode Filter Segmented Tabs */}
              <div className="inline-flex items-center p-1 rounded-xl bg-[#EAE2D3] dark:bg-[#1E1C19] border border-[#DDD3C1] dark:border-[#302C27] self-start sm:self-auto">
                {(
                  [
                    { id: 'freehand', label: `Freehand (${STOCK_COLORING_PAGES.length})` },
                    { id: 'numbers', label: `Numbers (${COLOR_BY_NUMBER_PAGES.length})` },
                    { id: 'mystery', label: `Mystery (${MYSTERY_MOSAIC_ITEMS.length})` },
                  ] as const
                ).map((tab) => {
                  const active = booksTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBooksTab(tab.id)}
                      className={`min-h-[36px] px-3 sm:px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? tab.id === 'mystery'
                            ? 'bg-[#16161B] text-[#FAF6EE] shadow-xs'
                            : 'bg-[#FAF7F0] dark:bg-[#2A2622] text-[#1F1C18] dark:text-[#F2ECE2] shadow-xs'
                          : 'text-[#6B6358] dark:text-[#A49B8F] hover:text-[#1F1C18] dark:hover:text-[#F2ECE2]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Mini Hardcover Books Grid */}
            {booksTab === 'freehand' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {freehandCategoryBooks.map((book, idx) => {
                  const palette = CATEGORY_BOOK_PALETTES[idx % CATEGORY_BOOK_PALETTES.length];
                  return (
                    <button
                      key={book.category}
                      type="button"
                      onClick={() => onOpenCategory(book.category)}
                      className={`group relative aspect-[3/4] rounded-r-2xl rounded-l-[5px] border ${palette.border} ${palette.coverBg} shadow-[4px_8px_16px_rgba(31,26,20,0.09)] dark:shadow-[4px_8px_18px_rgba(0,0,0,0.35)] p-3 pl-5 flex flex-col justify-between text-left transition-transform duration-200 hover:-translate-y-1.5 cursor-pointer overflow-hidden`}
                    >
                      {/* Spine Crease */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-0 bottom-0 w-3 ${palette.spineBg} border-r border-black/10 dark:border-white/10`}
                      />
                      <div className="relative z-10">
                        <p className={`font-display text-sm sm:text-[15px] font-semibold leading-tight line-clamp-2 ${palette.title}`}>
                          {book.category}
                        </p>
                      </div>

                      <div className="relative z-10 my-2 flex-1 rounded-lg bg-white/90 border border-black/8 p-1.5 overflow-hidden flex items-center justify-center">
                        {book.coverUrl && (
                          <img
                            src={book.coverUrl}
                            alt={book.category}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                          />
                        )}
                      </div>

                      <p className={`relative z-10 text-[11px] font-medium tabular-nums ${palette.meta}`}>
                        {book.count} {book.count === 1 ? 'page' : 'pages'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {booksTab === 'numbers' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {cbnCategoryBooks.map((book, idx) => {
                  const palette = CATEGORY_BOOK_PALETTES[(idx + 1) % CATEGORY_BOOK_PALETTES.length];
                  return (
                    <button
                      key={book.category}
                      type="button"
                      onClick={() => {
                        if (onOpenCbnCategory) onOpenCbnCategory(book.category);
                        else onNavigate('numbers');
                      }}
                      className={`group relative aspect-[3/4] rounded-r-2xl rounded-l-[5px] border ${palette.border} ${palette.coverBg} shadow-[4px_8px_16px_rgba(31,26,20,0.09)] dark:shadow-[4px_8px_18px_rgba(0,0,0,0.35)] p-3 pl-5 flex flex-col justify-between text-left transition-transform duration-200 hover:-translate-y-1.5 cursor-pointer overflow-hidden`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-0 bottom-0 w-3 ${palette.spineBg} border-r border-black/10 dark:border-white/10`}
                      />
                      <div className="relative z-10">
                        <p className={`font-display text-sm sm:text-[15px] font-semibold leading-tight line-clamp-2 ${palette.title}`}>
                          {book.category}
                        </p>
                      </div>

                      <div className="relative z-10 my-2 flex-1 rounded-lg overflow-hidden border border-black/10">
                        {book.coverUrl && (
                          <img
                            src={book.coverUrl}
                            alt={book.category}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        )}
                      </div>

                      <p className={`relative z-10 text-[11px] font-medium tabular-nums ${palette.meta}`}>
                        {book.count} {book.count === 1 ? 'puzzle' : 'puzzles'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {booksTab === 'mystery' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {mosaicCategoryBooks.map((book, idx) => {
                  const accent =
                    idx % 3 === 0 ? '#74C6A3' : idx % 3 === 1 ? '#D4A259' : '#8AB4F8';
                  const styleName =
                    idx % 3 === 0 ? 'Squares' : idx % 3 === 1 ? 'Dots' : 'Diamonds';
                  return (
                    <button
                      key={book.category}
                      type="button"
                      onClick={() => {
                        if (onOpenMosaicCategory) onOpenMosaicCategory(book.category);
                        else onNavigate('mysteries');
                      }}
                      className="group relative aspect-[3/4] rounded-r-2xl rounded-l-[5px] border border-[#2E2C34] bg-[#16161B] shadow-[4px_8px_18px_rgba(0,0,0,0.28)] p-3 pl-5 flex flex-col justify-between text-left transition-transform duration-200 hover:-translate-y-1.5 cursor-pointer overflow-hidden"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-0 bottom-0 w-3 bg-[#0E0E12] border-r border-white/10"
                      />
                      <div className="relative z-10">
                        <p className="font-display text-sm sm:text-[15px] font-semibold leading-tight text-[#F2ECE2] line-clamp-2">
                          {book.category}
                        </p>
                      </div>

                      <div className="relative z-10 my-2 flex-1 rounded-lg bg-[#101015] border border-white/10 flex flex-col items-center justify-center gap-1">
                        <span
                          className="font-display text-3xl font-semibold leading-none transition-transform duration-200 group-hover:scale-110"
                          style={{ color: accent }}
                        >
                          ?
                        </span>
                        <span className="text-[10px] text-white/50">{styleName}</span>
                      </div>

                      <p className="relative z-10 text-[11px] font-medium text-[#A6A096] tabular-nums">
                        {book.count} hidden {book.count === 1 ? 'mystery' : 'mysteries'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
