import { puzzlePercent } from '../lib/puzzlePercent';
import { validatePuzzle } from './puzzleValidation';
/**
 * Pre-Baked Mask-Reveal Color-by-Number Engine + Happy-Color-Grade Renderer
 *
 * Asset contract per curated page under `public/assets/cbn/<pageId>/`:
 *  - `art.jpg`   (precolored artwork)
 *  - `idmap.png` (lossless RGBA PNG at `width x height`; `regionId = R | (G << 8)`, `0` = frame/gap)
 *  - `meta.json` (`BakedCbnMeta`: 1-based palette + per-region polylabel & bbox metadata)
 */

import {
  safeReadLocalStorage,
  safeRemoveLocalStorage,
  safeWriteLocalStorage,
} from './scratchMode';

export type CbnDetailMode = 'standard' | 'masterpiece';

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
  detailMode?: CbnDetailMode;
  revision?: string;
}

export interface CbnSavedMeta {
  revision?: string;
  filledCount: number;
  totalCount: number;
  percent: number;
  updatedAt: number;
}

// Crisp luminous alabaster paper RGB (#FDFCFA) — airy Happy Color canvas feel
const PAPER_R = 253;
const PAPER_G = 252;
const PAPER_B = 250;

// Refined hairline stone-gray outline (#8E8880) — clean, light, never muddy
const OUTLINE_R = 142;
const OUTLINE_G = 136;
const OUTLINE_B = 128;
const OUTLINE_A = 178;

// Crisp slate contour around active-swatch unfilled shapes (#3A4F5C)
const ACTIVE_OUTLINE_R = 58;
const ACTIVE_OUTLINE_G = 79;
const ACTIVE_OUTLINE_B = 92;
const ACTIVE_OUTLINE_A = 228;

// Signature Happy Color soft slate diagonal hatch for active color targets
const HATCH_STRIPE_R = 191;
const HATCH_STRIPE_G = 202;
const HATCH_STRIPE_B = 213;
const HATCH_BASE_R = 223;
const HATCH_BASE_G = 230;
const HATCH_BASE_B = 238;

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

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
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

  const {width, height} = meta;
  if (width !== idMapImage.naturalWidth || height !== idMapImage.naturalHeight) {
    throw Error('Puzzle map dimensions changed. Progress was left untouched.');
  }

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
    if (rgba[off + 3] !== 255) throw Error('Puzzle ID map must be opaque.');
    regionIdMap[i] = r | (g << 8);
  }
  validatePuzzle(meta, regionIdMap);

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
    detailMode: 'standard',
    revision: [idMapUrl, metaUrl, artUrl].every(url => url.startsWith('/art/'))
      ? [idMapUrl, metaUrl, artUrl].join('|') : undefined,
  };
}

/**
 * Edge-Respecting Smooth Masterpiece+ Subdivision:
 * Splits ONLY genuinely large regions (>= 14,000 px) along real luminance & color contours
 * sampled from `artImage`, using Scale2x/EPX smooth upscaling so every new boundary is
 * organically curved and plump (never blocky 2x2 stairs or micro-confetti).
 */
export function buildMasterpiecePuzzle(base: BakedCbnPuzzle): BakedCbnPuzzle {
  const { width, height, artImage, palette } = base;
  const totalPixels = width * height;

  const sw = Math.max(1, width >> 1);
  const sh = Math.max(1, height >> 1);
  const artScratch = document.createElement('canvas');
  artScratch.width = sw;
  artScratch.height = sh;
  const artCtx = artScratch.getContext('2d', { willReadFrequently: true });
  if (!artCtx) return base;

  artCtx.fillStyle = '#FDFCFA';
  artCtx.fillRect(0, 0, sw, sh);
  const imgW = artImage.naturalWidth || sw;
  const imgH = artImage.naturalHeight || sh;
  const sc = Math.min(sw / imgW, sh / imgH);
  const dw = imgW * sc;
  const dh = imgH * sc;
  artCtx.drawImage(artImage, (sw - dw) * 0.5, (sh - dh) * 0.5, dw, dh);
  const artData = artCtx.getImageData(0, 0, sw, sh).data;

  const paletteRgb = palette.map((p) => ({
    num: p.num,
    rgb: hexToRgb(p.hex),
  }));

  const newIdMap = new Uint16Array(base.regionIdMap);
  const newRegions: BakedCbnRegion[] = [];
  let nextRegionId = 0;
  for (const r of base.regions) {
    if (r.id > nextRegionId) nextRegionId = r.id;
  }

  // Only split genuinely broad regions so fine illustrated details stay completely intact
  const MIN_SPLIT_AREA = 14000;
  const MIN_SUB_AREA_FULL = 2400;
  const MAX_TOTAL_REGIONS = Math.min(920, Math.max(680, Math.round(base.regions.length * 1.65)));
  let runningCount = base.regions.length;

  const splitPriority = new Set<number>();
  const sortedByArea = [...base.regions]
    .filter((r) => r.areaPx >= MIN_SPLIT_AREA && r.inscribedRadius >= 22)
    .sort((a, b) => b.areaPx - a.areaPx);
  for (const cand of sortedByArea) {
    if (runningCount >= MAX_TOTAL_REGIONS) break;
    const estAdded = Math.min(4, Math.max(1, Math.floor(Math.sqrt(cand.areaPx / 14000))));
    splitPriority.add(cand.id);
    runningCount += estAdded;
  }

  for (const reg of base.regions) {
    if (!splitPriority.has(reg.id) || nextRegionId >= 65000) {
      newRegions.push(reg);
      continue;
    }

    const [bx, by, bw, bh] = reg.bbox;
    const sx0 = Math.max(0, bx >> 1);
    const sy0 = Math.max(0, by >> 1);
    const sx1 = Math.min(sw - 1, (bx + bw) >> 1);
    const sy1 = Math.min(sh - 1, (by + bh) >> 1);
    const lbw = sx1 - sx0 + 1;
    const lbh = sy1 - sy0 + 1;
    if (lbw < 12 || lbh < 12) {
      newRegions.push(reg);
      continue;
    }

    const localMask = new Uint8Array(lbw * lbh);
    const pixIdx: number[] = [];
    for (let ly = 0; ly < lbh; ly++) {
      const fy = Math.min(height - 1, (sy0 + ly) << 1);
      const fRow = fy * width;
      for (let lx = 0; lx < lbw; lx++) {
        const fx = Math.min(width - 1, (sx0 + lx) << 1);
        if (base.regionIdMap[fRow + fx] === reg.id) {
          const li = ly * lbw + lx;
          localMask[li] = 1;
          pixIdx.push(li);
        }
      }
    }

    const k = Math.min(5, Math.max(2, Math.round(Math.sqrt(reg.areaPx / 16000)) + 1));
    if (pixIdx.length < k * 280) {
      newRegions.push(reg);
      continue;
    }

    // Balance color tonal bands with smooth spatial compactness
    const diag = Math.max(20, Math.hypot(lbw, lbh));
    const spatialWeight = 135 / diag;
    const getFeat = (li: number): [number, number, number, number, number] => {
      const lx = li % lbw;
      const ly = (li - lx) / lbw;
      const ap = ((sy0 + ly) * sw + (sx0 + lx)) << 2;
      return [
        artData[ap],
        artData[ap + 1],
        artData[ap + 2],
        lx * spatialWeight,
        ly * spatialWeight,
      ];
    };

    const seeds: Array<[number, number, number, number, number]> = [getFeat(pixIdx[0])];
    const sampleStride = Math.max(1, Math.floor(pixIdx.length / 260));
    while (seeds.length < k) {
      let bestLi = pixIdx[0];
      let bestD = -1;
      for (let s = 0; s < pixIdx.length; s += sampleStride) {
        const li = pixIdx[s];
        const f = getFeat(li);
        let minD = Infinity;
        for (const c of seeds) {
          const dr = f[0] - c[0];
          const dg = f[1] - c[1];
          const db = f[2] - c[2];
          const dx = f[3] - c[3];
          const dy = f[4] - c[4];
          const d = (dr * dr + dg * dg + db * db) * 1.45 + (dx * dx + dy * dy);
          if (d < minD) minD = d;
        }
        if (minD > bestD) {
          bestD = minD;
          bestLi = li;
        }
      }
      seeds.push(getFeat(bestLi));
    }

    const subLabel = new Uint8Array(lbw * lbh);
    for (let iter = 0; iter < 6; iter++) {
      const sums = Array.from({ length: k }, () => [0, 0, 0, 0, 0, 0]);
      for (let p = 0; p < pixIdx.length; p++) {
        const li = pixIdx[p];
        const f = getFeat(li);
        let bestC = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const s = seeds[c];
          const dr = f[0] - s[0];
          const dg = f[1] - s[1];
          const db = f[2] - s[2];
          const dx = f[3] - s[3];
          const dy = f[4] - s[4];
          const d = (dr * dr + dg * dg + db * db) * 1.45 + (dx * dx + dy * dy);
          if (d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        subLabel[li] = bestC + 1;
        const acc = sums[bestC];
        acc[0] += f[0];
        acc[1] += f[1];
        acc[2] += f[2];
        acc[3] += f[3];
        acc[4] += f[4];
        acc[5] += 1;
      }
      for (let c = 0; c < k; c++) {
        const cnt = sums[c][5];
        if (cnt > 0) {
          seeds[c] = [
            sums[c][0] / cnt,
            sums[c][1] / cnt,
            sums[c][2] / cnt,
            sums[c][3] / cnt,
            sums[c][4] / cnt,
          ];
        }
      }
    }

    // 4 passes of 3x3 majority smoothing inside localMask for silky curved contours
    for (let pass = 0; pass < 4; pass++) {
      const next = new Uint8Array(subLabel);
      for (let ly = 1; ly < lbh - 1; ly++) {
        const row = ly * lbw;
        for (let lx = 1; lx < lbw - 1; lx++) {
          const li = row + lx;
          if (!localMask[li]) continue;
          const counts = new Uint8Array(k + 1);
          for (let oy = -1; oy <= 1; oy++) {
            const nr = (ly + oy) * lbw;
            for (let ox = -1; ox <= 1; ox++) {
              const v = subLabel[nr + lx + ox];
              if (v > 0) counts[v]++;
            }
          }
          let bestV = subLabel[li];
          let bestCnt = 0;
          for (let c = 1; c <= k; c++) {
            if (counts[c] > bestCnt) {
              bestCnt = counts[c];
              bestV = c;
            }
          }
          if (bestCnt >= 5) next[li] = bestV;
        }
      }
      subLabel.set(next);
    }

    const compId = new Int32Array(lbw * lbh);
    const q = new Int32Array(pixIdx.length);
    const subComps: Array<{ id: number; pixels: number[]; area: number }> = [];
    for (let p = 0; p < pixIdx.length; p++) {
      const start = pixIdx[p];
      if (compId[start] !== 0 || subLabel[start] === 0) continue;
      const targetVal = subLabel[start];
      const cid = subComps.length + 1;
      let qh = 0;
      let qt = 0;
      q[qt++] = start;
      compId[start] = cid;
      while (qh < qt) {
        const cur = q[qh++];
        const lx = cur % lbw;
        const ly = (cur - lx) / lbw;
        if (lx > 0 && subLabel[cur - 1] === targetVal && compId[cur - 1] === 0) {
          compId[cur - 1] = cid;
          q[qt++] = cur - 1;
        }
        if (lx + 1 < lbw && subLabel[cur + 1] === targetVal && compId[cur + 1] === 0) {
          compId[cur + 1] = cid;
          q[qt++] = cur + 1;
        }
        if (ly > 0 && subLabel[cur - lbw] === targetVal && compId[cur - lbw] === 0) {
          compId[cur - lbw] = cid;
          q[qt++] = cur - lbw;
        }
        if (ly + 1 < lbh && subLabel[cur + lbw] === targetVal && compId[cur + lbw] === 0) {
          compId[cur + lbw] = cid;
          q[qt++] = cur + lbw;
        }
      }
      subComps.push({ id: cid, pixels: Array.from(q.subarray(0, qt)), area: qt });
    }

    const minSubS = Math.round(MIN_SUB_AREA_FULL / 4);
    const keptCids = new Set<number>();
    for (const scItem of subComps) {
      if (scItem.area >= minSubS) keptCids.add(scItem.id);
    }
    if (keptCids.size <= 1) {
      newRegions.push(reg);
      continue;
    }

    for (const scItem of subComps) {
      if (keptCids.has(scItem.id)) continue;
      for (const li of scItem.pixels) compId[li] = 0;
    }
    for (let pass = 0; pass < 24; pass++) {
      let changed = 0;
      for (let p = 0; p < pixIdx.length; p++) {
        const li = pixIdx[p];
        if (compId[li] !== 0) continue;
        const lx = li % lbw;
        const ly = (li - lx) / lbw;
        const nb =
          (lx > 0 ? compId[li - 1] : 0) ||
          (lx + 1 < lbw ? compId[li + 1] : 0) ||
          (ly > 0 ? compId[li - lbw] : 0) ||
          (ly + 1 < lbh ? compId[li + lbw] : 0);
        if (nb > 0) {
          compId[li] = nb;
          changed++;
        }
      }
      if (changed === 0) break;
    }

    const keptList = Array.from(keptCids);
    const cidToFinalId = new Map<number, number>();
    keptList.forEach((cid, idx) => {
      cidToFinalId.set(cid, idx === 0 ? reg.id : ++nextRegionId);
    });

    const subStats = new Map<
      number,
      {
        id: number;
        areaPx: number;
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
        sumR: number;
        sumG: number;
        sumB: number;
        cnt: number;
      }
    >();
    for (const finalId of cidToFinalId.values()) {
      subStats.set(finalId, {
        id: finalId,
        areaPx: 0,
        minX: width,
        minY: height,
        maxX: 0,
        maxY: 0,
        sumR: 0,
        sumG: 0,
        sumB: 0,
        cnt: 0,
      });
    }

    // Write full-res newIdMap with EPX/Scale2x corner smoothing (eliminates 2x2 staircases!)
    const fxEnd = Math.min(width - 1, bx + bw);
    const fyEnd = Math.min(height - 1, by + bh);
    for (let fy = by; fy <= fyEnd; fy++) {
      const fRow = fy * width;
      const ly = Math.min(lbh - 1, Math.max(0, (fy >> 1) - sy0));
      const subY = fy & 1;
      for (let fx = bx; fx <= fxEnd; fx++) {
        const fIdx = fRow + fx;
        if (base.regionIdMap[fIdx] !== reg.id) continue;
        const lx = Math.min(lbw - 1, Math.max(0, (fx >> 1) - sx0));
        const subX = fx & 1;
        const li = ly * lbw + lx;
        const P = compId[li];
        const A = ly > 0 && compId[li - lbw] > 0 ? compId[li - lbw] : P;
        const B = lx + 1 < lbw && compId[li + 1] > 0 ? compId[li + 1] : P;
        const C = lx > 0 && compId[li - 1] > 0 ? compId[li - 1] : P;
        const D = ly + 1 < lbh && compId[li + lbw] > 0 ? compId[li + lbw] : P;

        let chosen = P;
        if (subX === 0 && subY === 0 && C === A && C !== D && A !== B) chosen = A;
        else if (subX === 1 && subY === 0 && A === B && A !== C && B !== D) chosen = B;
        else if (subX === 0 && subY === 1 && D === C && D !== B && C !== A) chosen = C;
        else if (subX === 1 && subY === 1 && B === D && B !== A && D !== C) chosen = D;

        const finalId = cidToFinalId.get(chosen) ?? reg.id;
        newIdMap[fIdx] = finalId;
        const st = subStats.get(finalId)!;
        st.areaPx++;
        if (fx < st.minX) st.minX = fx;
        if (fx > st.maxX) st.maxX = fx;
        if (fy < st.minY) st.minY = fy;
        if (fy > st.maxY) st.maxY = fy;
        if ((fx & 3) === 0 && (fy & 3) === 0) {
          const ap = ((sy0 + ly) * sw + (sx0 + lx)) << 2;
          st.sumR += artData[ap];
          st.sumG += artData[ap + 1];
          st.sumB += artData[ap + 2];
          st.cnt++;
        }
      }
    }

    // Distance transform at 1/2 scale inside bbox for exact interior polylabel placement
    const localDist = new Float32Array(lbw * lbh);
    const INF = 1e6;
    for (let ly = 0; ly < lbh; ly++) {
      const row = ly * lbw;
      for (let lx = 0; lx < lbw; lx++) {
        const li = row + lx;
        const c = compId[li];
        if (c <= 0) continue;
        if (
          lx === 0 ||
          lx === lbw - 1 ||
          ly === 0 ||
          ly === lbh - 1 ||
          compId[li - 1] !== c ||
          compId[li + 1] !== c ||
          compId[li - lbw] !== c ||
          compId[li + lbw] !== c
        ) {
          localDist[li] = 1;
        } else {
          localDist[li] = INF;
        }
      }
    }
    for (let ly = 1; ly < lbh - 1; ly++) {
      const row = ly * lbw;
      for (let lx = 1; lx < lbw - 1; lx++) {
        const li = row + lx;
        if (localDist[li] <= 1) continue;
        const c = compId[li];
        let d = localDist[li];
        if (compId[li - 1] === c) d = Math.min(d, localDist[li - 1] + 1);
        if (compId[li - lbw] === c) d = Math.min(d, localDist[li - lbw] + 1);
        if (compId[li - lbw - 1] === c) d = Math.min(d, localDist[li - lbw - 1] + 1.414);
        if (compId[li - lbw + 1] === c) d = Math.min(d, localDist[li - lbw + 1] + 1.414);
        localDist[li] = d;
      }
    }
    for (let ly = lbh - 2; ly >= 1; ly--) {
      const row = ly * lbw;
      for (let lx = lbw - 2; lx >= 1; lx--) {
        const li = row + lx;
        if (localDist[li] <= 1) continue;
        const c = compId[li];
        let d = localDist[li];
        if (compId[li + 1] === c) d = Math.min(d, localDist[li + 1] + 1);
        if (compId[li + lbw] === c) d = Math.min(d, localDist[li + lbw] + 1);
        if (compId[li + lbw - 1] === c) d = Math.min(d, localDist[li + lbw - 1] + 1.414);
        if (compId[li + lbw + 1] === c) d = Math.min(d, localDist[li + lbw + 1] + 1.414);
        localDist[li] = d;
      }
    }

    const bestPoint = new Map<number, { d: number; fx: number; fy: number }>();
    for (let ly = 0; ly < lbh; ly++) {
      const row = ly * lbw;
      for (let lx = 0; lx < lbw; lx++) {
        const li = row + lx;
        const cid = compId[li];
        if (cid <= 0) continue;
        const finalId = cidToFinalId.get(cid);
        if (!finalId) continue;
        const d = localDist[li];
        const prev = bestPoint.get(finalId);
        if (!prev || d > prev.d) {
          bestPoint.set(finalId, {
            d,
            fx: Math.min(width - 1, (sx0 + lx) * 2 + 1),
            fy: Math.min(height - 1, (sy0 + ly) * 2 + 1),
          });
        }
      }
    }

    for (const [finalId, st] of subStats.entries()) {
      if (st.areaPx <= 0) continue;
      const bp = bestPoint.get(finalId);
      const labelX = bp ? bp.fx : Math.round((st.minX + st.maxX) * 0.5);
      const labelY = bp ? bp.fy : Math.round((st.minY + st.maxY) * 0.5);
      const inscribedRadius = Math.max(6, Math.round((bp ? bp.d * 2 : 9) * 10) / 10);

      let colorNum = reg.colorNum;
      if (st.cnt > 0 && paletteRgb.length > 0) {
        const mr = st.sumR / st.cnt;
        const mg = st.sumG / st.cnt;
        const mb = st.sumB / st.cnt;
        let bestNum = reg.colorNum;
        let bestDist = Infinity;
        for (const p of paletteRgb) {
          const dr = mr - p.rgb[0];
          const dg = mg - p.rgb[1];
          const db = mb - p.rgb[2];
          const dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          const weighted = p.num === reg.colorNum ? dist * 0.85 : dist;
          if (weighted < bestDist) {
            bestDist = weighted;
            bestNum = p.num;
          }
        }
        colorNum = bestNum;
      }

      newRegions.push({
        id: finalId,
        colorNum,
        labelX,
        labelY,
        inscribedRadius,
        areaPx: st.areaPx,
        bbox: [st.minX, st.minY, st.maxX - st.minX + 1, st.maxY - st.minY + 1],
      });
    }
  }

  const regionById = new Map<number, BakedCbnRegion>();
  const regionsByColor = new Map<number, BakedCbnRegion[]>();
  for (const r of newRegions) {
    regionById.set(r.id, r);
    let bucket = regionsByColor.get(r.colorNum);
    if (!bucket) {
      bucket = [];
      regionsByColor.set(r.colorNum, bucket);
    }
    bucket.push(r);
  }

  const activePalette = palette.filter((sw) => (regionsByColor.get(sw.num)?.length ?? 0) > 0);
  validatePuzzle({width,height,palette,regions:newRegions},newIdMap);

  return {
    width,
    height,
    artImage,
    regionIdMap: newIdMap,
    palette: activePalette.length > 0 ? activePalette : palette,
    regions: newRegions,
    regionById,
    regionsByColor,
    detailMode: 'masterpiece',
    revision: base.revision,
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

export interface ActiveWaveState {
  regionId: number;
  originX: number;
  originY: number;
  currentRadius: number;
  featherPx: number;
}

/**
 * Renders both the luminous alabaster paper mask + Happy Color 45° diagonal slate hatch (Layer 1)
 * and crisp architectural hairline frontier outlines (Layer 2) inside `[rx, ry, rw, rh]`.
 *
 * Optionally accepts `wave` to render a silky region-clipped radial reveal animation spreading
 * outward from the exact tap point inside a newly tapped region!
 *
 * When 100% complete (`filled.size >= puzzle.regions.length` and no wave active), clears both
 * layers completely so 100% pristine untouched `artImage` shows through with zero artifacts.
 */
export function renderMaskAndOverlayRect(
  puzzle: BakedCbnPuzzle,
  maskCtx: CanvasRenderingContext2D,
  overlayCtx: CanvasRenderingContext2D,
  filled: ReadonlySet<number>,
  selectedColorNum: number | null,
  rect?: [number, number, number, number],
  wave?: ActiveWaveState | null
): void {
  const { width, height, regionIdMap, regionById, regions } = puzzle;

  // 100% completion guarantee: pristine original artwork, zero leftover ink or mask pixels
  if (!wave && regions.length > 0 && filled.size >= regions.length) {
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

  // Fine 12px-pitch 45° diagonal pinstripe on 1792x2400 -> effortless Happy Color highlight!
  const hatchPitch = width >= 1400 ? 12 : 8;
  const hatchStripeW = width >= 1400 ? 3 : 2;

  const waveId = wave ? wave.regionId : -1;
  const waveOx = wave ? wave.originX : 0;
  const waveOy = wave ? wave.originY : 0;
  const waveR = wave ? wave.currentRadius : 0;
  const waveFeather = wave ? Math.max(8, wave.featherPx) : 16;

  for (let ly = 0; ly < rh; ly++) {
    const y = y0 + ly;
    const rowOff = y * width;
    const outRowOff = ly * rw;

    for (let lx = 0; lx < rw; lx++) {
      const x = x0 + lx;
      const idx = rowOff + x;
      const id = regionIdMap[idx];
      const pOff = (outRowOff + lx) << 2;

      let revealed = isPixelRevealed(regionIdMap, width, height, x, y, filled);
      let maskAlpha = 255;

      // Region-clipped silky radial reveal wave for the freshly tapped shape!
      if (waveId > 0 && id === waveId) {
        const dist = Math.hypot(x - waveOx, y - waveOy);
        if (dist <= waveR - waveFeather) {
          revealed = true;
          maskAlpha = 0;
        } else if (dist < waveR) {
          revealed = false;
          const t = (dist - (waveR - waveFeather)) / waveFeather;
          maskAlpha = Math.round(t * t * 255);
        } else {
          revealed = false;
          maskAlpha = 255;
        }
      }

      const reg = id > 0 ? regionById.get(id) : undefined;
      const isSelectedUnfilled =
        !revealed && reg !== undefined && selectedColorNum !== null && reg.colorNum === selectedColorNum;

      // Layer 1: Luminous alabaster paper (#FDFCFA), or crisp Happy Color diagonal slate hatch!
      if (!revealed && maskAlpha > 0) {
        if (isSelectedUnfilled) {
          const isStripe = (x + y) % hatchPitch < hatchStripeW;
          mData[pOff] = isStripe ? HATCH_STRIPE_R : HATCH_BASE_R;
          mData[pOff + 1] = isStripe ? HATCH_STRIPE_G : HATCH_BASE_G;
          mData[pOff + 2] = isStripe ? HATCH_STRIPE_B : HATCH_BASE_B;
          mData[pOff + 3] = maskAlpha;
        } else {
          mData[pOff] = PAPER_R;
          mData[pOff + 1] = PAPER_G;
          mData[pOff + 2] = PAPER_B;
          mData[pOff + 3] = maskAlpha;
        }
      }

      // Layer 2: Crisp 1px architectural hairline frontier outlines (only where at least one side is unfilled)
      let outlineAlpha = 0;
      if (id === 0 && !revealed) {
        outlineAlpha = OUTLINE_A;
      } else {
        const isNeighborUnfilled = (nid: number) =>
          nid !== id && (!revealed || !(nid > 0 && filled.has(nid)));

        // Subtle single-side check keeps lines ultra-fine (1px crisp instead of heavy 2px!)
        const diffRight = x + 1 < width && isNeighborUnfilled(regionIdMap[idx + 1]);
        const diffDown = y + 1 < height && isNeighborUnfilled(regionIdMap[idx + width]);
        const diffLeft =
          isSelectedUnfilled && x > 0 && isNeighborUnfilled(regionIdMap[idx - 1]);
        const diffUp =
          isSelectedUnfilled && y > 0 && isNeighborUnfilled(regionIdMap[idx - width]);

        if (diffRight || diffDown || diffLeft || diffUp) {
          outlineAlpha = isSelectedUnfilled ? ACTIVE_OUTLINE_A : OUTLINE_A;
        } else {
          // Ultra-delicate diagonal feather for silky vector curves at up to 800% zoom
          const diagDiff =
            (x + 1 < width && y + 1 < height && isNeighborUnfilled(regionIdMap[idx + width + 1])) ||
            (x > 0 && y + 1 < height && isNeighborUnfilled(regionIdMap[idx + width - 1]));
          if (diagDiff) {
            outlineAlpha = isSelectedUnfilled ? 92 : 62;
          }
        }
      }

      if (outlineAlpha > 0) {
        if (isSelectedUnfilled) {
          oData[pOff] = ACTIVE_OUTLINE_R;
          oData[pOff + 1] = ACTIVE_OUTLINE_G;
          oData[pOff + 2] = ACTIVE_OUTLINE_B;
        } else {
          oData[pOff] = OUTLINE_R;
          oData[pOff + 1] = OUTLINE_G;
          oData[pOff + 2] = OUTLINE_B;
        }
        oData[pOff + 3] = outlineAlpha;
      }
    }
  }

  maskCtx.putImageData(maskImg, x0, y0);
  overlayCtx.putImageData(ovImg, x0, y0);
}

// ─── LOCALSTORAGE PERSISTENCE (NON-DESTRUCTIVE, PRESERVES EXISTING KEYS) ────

function keySuffix(detailMode: CbnDetailMode = 'standard'): string {
  return detailMode === 'masterpiece' ? '__mp' : '';
}

export function loadCbnProgress(pageId: string, detailMode: CbnDetailMode = 'standard'): Set<number> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = safeReadLocalStorage(`cbn_filled_${pageId}${keySuffix(detailMode)}`);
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

export function loadCbnFillOrder(pageId: string, detailMode: CbnDetailMode = 'standard'): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = safeReadLocalStorage(`cbn_order_${pageId}${keySuffix(detailMode)}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return Array.from(loadCbnProgress(pageId, detailMode));
}

export function saveCbnProgress(
  pageId: string,
  filled: ReadonlySet<number>,
  totalCount: number,
  detailMode: CbnDetailMode = 'standard',
  fillOrder?: number[],
  revision?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const suffix = keySuffix(detailMode);
    const arr = Array.from(filled);
    safeWriteLocalStorage(`cbn_filled_${pageId}${suffix}`, JSON.stringify(arr));
    if (fillOrder && fillOrder.length > 0) {
      safeWriteLocalStorage(`cbn_order_${pageId}${suffix}`, JSON.stringify(fillOrder));
    } else if (arr.length === 0) {
      safeRemoveLocalStorage(`cbn_order_${pageId}${suffix}`);
    }
    const percent = puzzlePercent(arr.length, totalCount);
    const meta: CbnSavedMeta = {
      revision,
      filledCount: arr.length,
      totalCount,
      percent,
      updatedAt: Date.now(),
    };
    safeWriteLocalStorage(`cbn_meta_${pageId}${suffix}`, JSON.stringify(meta));
  } catch {
    // Ignore quota errors
  }
}

export function readCbnSavedMeta(
  pageId: string,
  detailMode: CbnDetailMode = 'standard'
): CbnSavedMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = safeReadLocalStorage(`cbn_meta_${pageId}${keySuffix(detailMode)}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CbnSavedMeta>;
    if (typeof parsed.percent === 'number' && typeof parsed.filledCount === 'number') {
      return {
        revision: parsed.revision,
        filledCount: parsed.filledCount,
        totalCount: typeof parsed.totalCount === 'number' ? parsed.totalCount : 0,
        percent: parsed.totalCount ? puzzlePercent(parsed.filledCount, parsed.totalCount)
          : parsed.filledCount > 0 ? Math.min(99, Math.max(1, parsed.percent)) : 0,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
      };
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function clearCbnProgress(pageId: string, detailMode: CbnDetailMode = 'standard'): void {
  if (typeof window === 'undefined') return;
  try {
    const suffix = keySuffix(detailMode);
    safeRemoveLocalStorage(`cbn_filled_${pageId}${suffix}`);
    safeRemoveLocalStorage(`cbn_order_${pageId}${suffix}`);
    safeRemoveLocalStorage(`cbn_meta_${pageId}${suffix}`);
  } catch {
    // Ignore storage errors
  }
}

export function restorePuzzle(pageId: string, puzzle: BakedCbnPuzzle) {
  const mode = puzzle.detailMode ?? 'standard';
  const saved = loadCbnProgress(pageId, mode);
  const meta = readCbnSavedMeta(pageId, mode);
  // Older builds copied the detailed summary into the standard slot, so a
  // legacy count alone cannot identify the grid. Check each actual ID.
  if ((meta?.revision && meta.revision !== puzzle.revision) ||
      [...saved].some(id => !puzzle.regionById.has(id))) {
    throw Error('Saved progress needs the original puzzle. No changes were made.');
  }
  const order = new Set(loadCbnFillOrder(pageId, mode).filter(id => saved.has(id)));
  for (const id of saved) order.add(id);
  return {filled: saved, order:[...order]};
}
