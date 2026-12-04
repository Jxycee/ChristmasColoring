/**
 * Pre-Baked Mask-Reveal Color-by-Number Engine
 *
 * Asset contract per curated page under `public/assets/cbn/<pageId>/`:
 *  - `art.jpg`   (existing precolored artwork: `cbn_*.jpg` / `ref_*.jpg`)
 *  - `idmap.png` (lossless RGBA PNG at `width x height`; `regionId = R | (G << 8)`, `0` = frame/gap)
 *  - `meta.json` (`BakedCbnMeta`: 1-based palette + per-region polylabel & bbox metadata)
 */

import {
  safeReadLocalStorage,
  safeRemoveLocalStorage,
  safeWriteLocalStorage,
} from './scratchMode';

export interface BakedCbnPaletteItem {
  num: number; // 1-based contiguous 1..K
  hex: string;
  name: string;
}

export type CbnPaletteEntry = BakedCbnPaletteItem;

export interface BakedCbnRegion {
  id: number; // 1-based matching idmap.png
  colorNum: number; // 1-based matching palette[k].num
  labelX: number;
  labelY: number;
  inscribedRadius: number;
  areaPx: number;
  bbox: [number, number, number, number]; // [x, y, w, h]
}

export interface BakedCbnMeta {
  width: number;
  height: number;
  palette: BakedCbnPaletteItem[];
  regions: BakedCbnRegion[];
}

export interface BakedCbnPuzzle {
  width: number;
  height: number;
  artImage: HTMLImageElement;
  regionIdMap: Uint16Array;
  palette: BakedCbnPaletteItem[];
  regions: BakedCbnRegion[];
  regionById: Map<number, BakedCbnRegion>;
  regionsByColor: Map<number, BakedCbnRegion[]>;
}

export interface CbnSavedMeta {
  filledCount: number;
  totalCount: number;
  percent: number;
  updatedAt: number;
}

// Warm cotton paper RGB (#FAF9F7)
const PAPER_R = 250;
const PAPER_G = 249;
const PAPER_B = 247;

// Crisp warm-charcoal frontier outline (#2C2622)
const OUTLINE_R = 44;
const OUTLINE_G = 38;
const OUTLINE_B = 34;
const OUTLINE_A = 215;

// Subtle active-swatch diagonal hatch highlight (Happy Color cue)
const HATCH_R = 30;
const HATCH_G = 77;
const HATCH_B = 59;
const HATCH_A = 46;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

/**
 * Loads the pre-baked artwork, lossless 16-bit Region ID Map PNG, and polylabel metadata JSON.
 * Zero external runtime dependencies — uses standard `fetch` + `Image` + `CanvasRenderingContext2D`.
 */
export async function loadBakedCbnPuzzle(
  artUrl: string,
  idMapUrl: string,
  metaUrl: string,
  signal?: AbortSignal
): Promise<BakedCbnPuzzle> {
  const [metaRes, artImage, idMapImage] = await Promise.all([
    fetch(metaUrl, { signal }),
    loadImage(artUrl),
    loadImage(idMapUrl),
  ]);

  if (!metaRes.ok) {
    throw new Error(`Failed to load Color-by-Number metadata (${metaRes.status}): ${metaUrl}`);
  }
  const meta = (await metaRes.json()) as BakedCbnMeta;

  const width = meta.width || idMapImage.naturalWidth;
  const height = meta.height || idMapImage.naturalHeight;

  // Decode idmap.png with anti-aliasing strictly disabled so 16-bit IDs remain exact
  const scratch = document.createElement('canvas');
  scratch.width = width;
  scratch.height = height;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D context to decode Region ID Map');
  }
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(idMapImage, 0, 0, width, height);

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const totalPixels = width * height;
  const regionIdMap = new Uint16Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    const off = i << 2;
    const r = rgba[off];
    const g = rgba[off + 1];
    regionIdMap[i] = r | (g << 8);
  }

  const regionById = new Map<number, BakedCbnRegion>();
  const regionsByColor = new Map<number, BakedCbnRegion[]>();
  for (const reg of meta.regions) {
    regionById.set(reg.id, reg);
    let bucket = regionsByColor.get(reg.colorNum);
    if (!bucket) {
      bucket = [];
      regionsByColor.set(reg.colorNum, bucket);
    }
    bucket.push(reg);
  }

  return {
    width,
    height,
    artImage,
    regionIdMap,
    palette: meta.palette,
    regions: meta.regions,
    regionById,
    regionsByColor,
  };
}

/**
 * Computes whether a pixel (x, y) is revealed (transparent on maskCanvas).
 * A pixel with `id === 0` (outline/gap) is revealed ONLY if all its non-zero 4-neighbors
 * are filled, so shared seams between two revealed regions vanish seamlessly while
 * unfilled frontiers stay razor-sharp.
 */
function isPixelRevealed(
  idMap: Uint16Array,
  width: number,
  height: number,
  x: number,
  y: number,
  filled: ReadonlySet<number>
): boolean {
  const id = idMap[y * width + x];
  if (id > 0) return filled.has(id);

  // Gap/boundary pixel (id === 0): reveal only when surrounded by filled regions
  let hasNonZeroNeighbor = false;
  if (x > 0) {
    const n = idMap[y * width + (x - 1)];
    if (n > 0) {
      hasNonZeroNeighbor = true;
      if (!filled.has(n)) return false;
    }
  }
  if (x + 1 < width) {
    const n = idMap[y * width + (x + 1)];
    if (n > 0) {
      hasNonZeroNeighbor = true;
      if (!filled.has(n)) return false;
    }
  }
  if (y > 0) {
    const n = idMap[(y - 1) * width + x];
    if (n > 0) {
      hasNonZeroNeighbor = true;
      if (!filled.has(n)) return false;
    }
  }
  if (y + 1 < height) {
    const n = idMap[(y + 1) * width + x];
    if (n > 0) {
      hasNonZeroNeighbor = true;
      if (!filled.has(n)) return false;
    }
  }
  return hasNonZeroNeighbor;
}

/**
 * Renders both the `#FAF9F7` paper mask (Layer 1) and frontier-only outlines + active-swatch
 * diagonal hatch highlight (Layer 2) inside an arbitrary dirty rectangle `[rx, ry, rw, rh]`.
 *
 * When 100% complete (`filled.size >= puzzle.regions.length`), clears both layers completely
 * so 100% pristine untouched `artImage` shows through with zero boundary artifacts.
 */
export function renderMaskAndOverlayRect(
  puzzle: BakedCbnPuzzle,
  maskCtx: CanvasRenderingContext2D,
  overlayCtx: CanvasRenderingContext2D,
  filled: ReadonlySet<number>,
  selectedColorNum: number | null,
  rect?: [number, number, number, number]
): void {
  const { width, height, regionIdMap, regionById, regions } = puzzle;

  // 100% completion guarantee: pristine original artwork, zero leftover ink or mask pixels
  if (regions.length > 0 && filled.size >= regions.length) {
    maskCtx.clearRect(0, 0, width, height);
    overlayCtx.clearRect(0, 0, width, height);
    return;
  }

  const x0 = rect ? Math.max(0, Math.floor(rect[0])) : 0;
  const y0 = rect ? Math.max(0, Math.floor(rect[1])) : 0;
  const x1 = rect ? Math.min(width, Math.ceil(rect[0] + rect[2])) : width;
  const y1 = rect ? Math.min(height, Math.ceil(rect[1] + rect[3])) : height;
  const rw = x1 - x0;
  const rh = y1 - y0;
  if (rw <= 0 || rh <= 0) return;

  const maskImg = maskCtx.createImageData(rw, rh);
  const ovImg = overlayCtx.createImageData(rw, rh);
  const mData = maskImg.data;
  const oData = ovImg.data;

  for (let ly = 0; ly < rh; ly++) {
    const y = y0 + ly;
    const rowOff = y * width;
    const outRowOff = ly * rw;

    for (let lx = 0; lx < rw; lx++) {
      const x = x0 + lx;
      const idx = rowOff + x;
      const id = regionIdMap[idx];
      const pOff = (outRowOff + lx) << 2;

      const revealed = isPixelRevealed(regionIdMap, width, height, x, y, filled);

      // Layer 1: Warm cotton paper mask (#FAF9F7) where unfilled, transparent where revealed
      if (!revealed) {
        mData[pOff] = PAPER_R;
        mData[pOff + 1] = PAPER_G;
        mData[pOff + 2] = PAPER_B;
        mData[pOff + 3] = 255;
      }

      // Layer 2: Anti-aliased frontier-only outlines (drawn only when at least one side is unfilled)
      let outlineAlpha = 0;
      if (id === 0 && !revealed) {
        outlineAlpha = OUTLINE_A;
      } else {
        const diffLeft = x > 0 && regionIdMap[idx - 1] !== id && (!revealed || !(regionIdMap[idx - 1] > 0 && filled.has(regionIdMap[idx - 1])));
        const diffRight = x + 1 < width && regionIdMap[idx + 1] !== id && (!revealed || !(regionIdMap[idx + 1] > 0 && filled.has(regionIdMap[idx + 1])));
        const diffUp = y > 0 && regionIdMap[idx - width] !== id && (!revealed || !(regionIdMap[idx - width] > 0 && filled.has(regionIdMap[idx - width])));
        const diffDown = y + 1 < height && regionIdMap[idx + width] !== id && (!revealed || !(regionIdMap[idx + width] > 0 && filled.has(regionIdMap[idx + width])));

        if (diffLeft || diffRight || diffUp || diffDown) {
          outlineAlpha = OUTLINE_A;
        } else {
          // Soft anti-aliased feather on inner diagonal corners so zoomed curves have zero staircase aliasing
          const diagDiff =
            (x > 0 && y > 0 && regionIdMap[idx - width - 1] !== id && (!revealed || !(regionIdMap[idx - width - 1] > 0 && filled.has(regionIdMap[idx - width - 1])))) ||
            (x + 1 < width && y > 0 && regionIdMap[idx - width + 1] !== id && (!revealed || !(regionIdMap[idx - width + 1] > 0 && filled.has(regionIdMap[idx - width + 1])))) ||
            (x > 0 && y + 1 < height && regionIdMap[idx + width - 1] !== id && (!revealed || !(regionIdMap[idx + width - 1] > 0 && filled.has(regionIdMap[idx + width - 1])))) ||
            (x + 1 < width && y + 1 < height && regionIdMap[idx + width + 1] !== id && (!revealed || !(regionIdMap[idx + width + 1] > 0 && filled.has(regionIdMap[idx + width + 1]))));
          if (diagDiff) {
            outlineAlpha = 115;
          }
        }
      }

      if (outlineAlpha > 0) {
        oData[pOff] = OUTLINE_R;
        oData[pOff + 1] = OUTLINE_G;
        oData[pOff + 2] = OUTLINE_B;
        oData[pOff + 3] = outlineAlpha;
      } else if (!revealed && id > 0 && selectedColorNum !== null) {
        // Active-swatch diagonal hatch cue scaled cleanly for 2x HiDPI resolution
        const reg = regionById.get(id);
        if (reg && reg.colorNum === selectedColorNum && ((x + y) & 15) < 5) {
          oData[pOff] = HATCH_R;
          oData[pOff + 1] = HATCH_G;
          oData[pOff + 2] = HATCH_B;
          oData[pOff + 3] = HATCH_A;
        }
      }
    }
  }

  maskCtx.putImageData(maskImg, x0, y0);
  overlayCtx.putImageData(ovImg, x0, y0);
}

// ─── LOCALSTORAGE PERSISTENCE (NON-DESTRUCTIVE, PRESERVES EXISTING KEYS) ────

export function loadCbnProgress(pageId: string): Set<number> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = safeReadLocalStorage(`cbn_filled_${pageId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)));
    }
  } catch {
    // Ignore malformed storage
  }
  return new Set();
}

export function saveCbnProgress(pageId: string, filled: ReadonlySet<number>, totalCount: number): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(filled);
    safeWriteLocalStorage(`cbn_filled_${pageId}`, JSON.stringify(arr));
    const percent = totalCount > 0 ? Math.min(100, Math.round((arr.length / totalCount) * 100)) : 0;
    const meta: CbnSavedMeta = {
      filledCount: arr.length,
      totalCount,
      percent,
      updatedAt: Date.now(),
    };
    safeWriteLocalStorage(`cbn_meta_${pageId}`, JSON.stringify(meta));
  } catch {
    // Ignore quota errors
  }
}

export function readCbnSavedMeta(pageId: string): CbnSavedMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = safeReadLocalStorage(`cbn_meta_${pageId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CbnSavedMeta>;
    if (typeof parsed.percent === 'number' && typeof parsed.filledCount === 'number') {
      return {
        filledCount: parsed.filledCount,
        totalCount: typeof parsed.totalCount === 'number' ? parsed.totalCount : 0,
        percent: parsed.percent,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
      };
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function clearCbnProgress(pageId: string): void {
  if (typeof window === 'undefined') return;
  try {
    safeRemoveLocalStorage(`cbn_filled_${pageId}`);
    safeRemoveLocalStorage(`cbn_meta_${pageId}`);
  } catch {
    // Ignore storage errors
  }
}
