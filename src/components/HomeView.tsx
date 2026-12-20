import { edition } from '../data/edition';
import { ReadingTools } from './ReadingTools';
import { Bookshop } from './Bookshop';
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

export const HomeView: React.FC<HomeViewProps> = ({
  user, recentProjects,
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
  const [surpriseMode, setSurpriseMode] = useState<SurpriseMode>(STOCK_COLORING_PAGES.length ? 'freehand' : 'numbers');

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
          subtitle: latest === mp ? 'Color by Number (Masterpiece+)' : 'Color by Number (Standard)',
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
      const preferred = edition.starters.map(category => STOCK_COLORING_PAGES.find(p => p.category === category))
        .filter((page): page is StockColoringPage => Boolean(page));
      const starters = new Set([...preferred, ...STOCK_COLORING_PAGES]);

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
  const freehandCategoryBooks = useMemo(() => {
    return COLORING_CATEGORIES.map((category) => {
      const pages = STOCK_COLORING_PAGES.filter((p) => p.category === category);
      return {
        category,
        count: pages.length,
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

  const latest = continueItems[0];
  return (
    <main className="w-full pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-10 sm:space-y-12">
        <ReadingTools/>
        {latest && latest.kind !== 'starter-sheet' && (
          <button type="button" onClick={() => handleContinueClick(latest)}
            className="flex w-full items-center gap-4 rounded-2xl bg-[#194b40] px-5 py-3 text-left text-[#fff4d8] shadow-md">
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-[#f4d59a]">{latest.subtitle}</span>
              <span className="block font-display text-lg font-semibold break-words">{latest.title}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold">
              Resume{'percent' in latest ? ' · ' + latest.percent + '%' : ''} →
            </span>
          </button>
        )}
        <Bookshop
          key={user?.uid ?? 'local'}
          owner={user?.uid ?? 'local'}
          projects={recentProjects}
          volumes={[
            {
              id: 'freehand',
              title: 'Freehand Books',
              kind: 0,
              count: STOCK_COLORING_PAGES.length,
              open: () => onNavigate('library'),
            },
            {
              id: 'numbers',
              title: 'Color by Number',
              kind: 1,
              count: COLOR_BY_NUMBER_PAGES.length,
              open: () => onNavigate('numbers'),
            },
            {
              id: 'mystery',
              title: 'Mystery Mosaics',
              kind: 2,
              count: MYSTERY_MOSAIC_ITEMS.length,
              open: () => onNavigate('mysteries'),
            },
          ]}
          categories={[
            freehandCategoryBooks.map((b) => ({
              id: 'freehand/' + b.category,
              title: b.category,
              count: b.count,
              kind: 0,
              open: () => onOpenCategory(b.category),
            })),
            cbnCategoryBooks.map((b) => ({
              id: 'numbers/' + b.category,
              title: b.category,
              count: b.count,
              kind: 1,
              open: () => (onOpenCbnCategory ? onOpenCbnCategory(b.category) : onNavigate('numbers')),
            })),
            mosaicCategoryBooks.map((b) => ({
              id: 'mystery/' + b.category,
              title: b.category,
              count: b.count,
              kind: 2,
              open: () =>
                onOpenMosaicCategory ? onOpenMosaicCategory(b.category) : onNavigate('mysteries'),
            })),
          ]}
        />
        {/* ═══════════════════════════════════════════════════════════════════
            BEAT 1: ASYMMETRIC HERO STAGE (8:4) — DAILY PICK + SURPRISE ME
           ═══════════════════════════════════════════════════════════════════ */}
        {(dailyPick || STOCK_COLORING_PAGES.length > 0) && <section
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
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-semibold text-[#FAF6EE] leading-[1.08] tracking-tight">
                    {dailyPick.title}
                  </h2>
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
                    {
                      label: 'Squares',
                      accent: '#74C6A3',
                      pose: '-translate-x-10 translate-y-2 -rotate-12 z-10',
                    },
                    {
                      label: 'Dots',
                      accent: '#D4A259',
                      pose: 'translate-y-0.5 rotate-0 z-20 scale-105',
                    },
                    {
                      label: 'Diamonds',
                      accent: '#8AB4F8',
                      pose: 'translate-x-10 translate-y-2 rotate-12 z-10',
                    },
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
                  if (!uncoloredPools[tab.id].length && !(tab.id === 'freehand' ? STOCK_COLORING_PAGES : tab.id === 'numbers' ? COLOR_BY_NUMBER_PAGES : MYSTERY_MOSAIC_ITEMS).length) return null;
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
        </section>}

        {/* ═══════════════════════════════════════════════════════════════════
            BEAT 2: CONTINUE COLORING STRIP + STITCHED QUICK-START TILES
           ═══════════════════════════════════════════════════════════════════ */}
        <section aria-labelledby="continue-coloring-heading">
          <div className="flex items-end justify-between gap-4 mb-4">
            <h2
              id="continue-coloring-heading"
              className="font-display text-2xl sm:text-[26px] font-semibold text-[#1F1C18] dark:text-[#F2ECE2]"
            >
              {!continueItems.length ? 'Start Creating' : continueItems[0]?.kind === 'starter-sheet' ? 'Pick Your First Page' : 'Continue Coloring'}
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
            <div hidden={!continueItems.length} className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {continueItems.map((item) => {
                const pct =
                  item.kind === 'cbn-progress' || item.kind === 'mosaic-progress' ? item.percent : null;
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
                        <span className="text-xs text-[#7D7469] dark:text-[#9E9589]">Saved Sheet</span>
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
            <div className={`${continueItems.length ? "md:col-span-3" : "md:col-span-12"} grid grid-cols-2 gap-3`}>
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
      </div>
    </main>
  );
};
