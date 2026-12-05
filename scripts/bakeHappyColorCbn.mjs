/**
 * Happy-Color-Grade Edge-Preserving SLIC + RAG Color-by-Number Baker
 *
 * Zero external npm dependencies (uses ImageMagick `convert` + Node built-in `zlib`).
 *
 * Key innovations over naive global K-means / vtracer baking:
 *  1. Black Top-Hat thin-ink detection separates thin ink outlines (<= 5px) from
 *     solid dark fills (black spiders, dark eyes, night skies) so dark subjects
 *     are NEVER erased or turned into scanline stripes.
 *  2. Edge-barrier-guided compact SLIC superpixels hug every object contour,
 *     leg, eye, dewdrop, petal, and bokeh orb tightly without crossing ink lines.
 *  3. Hierarchical Region Adjacency Graph (RAG) merging consolidates flat/shaded
 *     parts of the same object while strictly refusing to cross ink outlines or
 *     create giant 1-tap blobs.
 *  4. Scale2x/EPX + circular 5x5 disk majority smoothing at 1792x2400 yields
 *     silky, vector-smooth curved boundaries with zero staircases or confetti.
 *
 * Usage:
 *   node scripts/bakeHappyColorCbn.mjs --ids cbn-spider-dewy-leaf,cbn-spider-mossy-twig,...
 *   node scripts/bakeHappyColorCbn.mjs --spiders
 *   node scripts/bakeHappyColorCbn.mjs --fragmented
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_W = 896;
const SRC_H = 1200;
const TOTAL_S = SRC_W * SRC_H;
const W = 1792;
const H = 2400;
const TOTAL = W * H;

const TIER_CONFIG = {
  Cozy: {
    slicStep: 22,
    mergeThreshold: 14.5,
    maxRegionAreaS: 44000, // ~4.1% of 896x1200
    minAreaS: 105,
    minRS: 3.6,
    maxRegions: 290,
    minPalette: 16,
    maxPalette: 22,
  },
  Detailed: {
    slicStep: 19,
    mergeThreshold: 12.2,
    maxRegionAreaS: 34000, // ~3.2% of 896x1200
    minAreaS: 80,
    minRS: 3.2,
    maxRegions: 430,
    minPalette: 20,
    maxPalette: 27,
  },
  Masterpiece: {
    slicStep: 17,
    mergeThreshold: 10.6,
    maxRegionAreaS: 27000, // ~2.5% of 896x1200
    minAreaS: 68,
    minRS: 2.9,
    maxRegions: 580,
    minPalette: 22,
    maxPalette: 30,
  },
};

const NAMED_HUE_ANCHORS = [
  { name: 'Soft Paper Cream', rgb: [246, 239, 226] },
  { name: 'Snowflake White', rgb: [240, 244, 248] },
  { name: 'Obsidian Ink', rgb: [34, 34, 38] },
  { name: 'Charcoal Slate', rgb: [68, 68, 72] },
  { name: 'Silver Mist', rgb: [168, 174, 180] },
  { name: 'Buttercream Gold', rgb: [248, 212, 108] },
  { name: 'Sunflower Ochre', rgb: [238, 178, 46] },
  { name: 'Warm Honey', rgb: [226, 152, 62] },
  { name: 'Tangerine Glow', rgb: [238, 118, 48] },
  { name: 'Spiced Ginger', rgb: [190, 114, 62] },
  { name: 'Cinnamon Bark', rgb: [132, 82, 50] },
  { name: 'Espresso Cocoa', rgb: [72, 46, 33] },
  { name: 'Holly Crimson', rgb: [186, 48, 58] },
  { name: 'Ladybug Scarlet', rgb: [216, 58, 44] },
  { name: 'Blossom Rose', rgb: [228, 146, 162] },
  { name: 'Peach Whisper', rgb: [240, 194, 166] },
  { name: 'Evergreen Pine', rgb: [44, 96, 62] },
  { name: 'Forest Moss', rgb: [96, 134, 52] },
  { name: 'Meadow Chartreuse', rgb: [158, 188, 74] },
  { name: 'Mistletoe Sage', rgb: [118, 152, 118] },
  { name: 'Turquoise Gem', rgb: [54, 182, 170] },
  { name: 'Ice Mint', rgb: [168, 214, 200] },
  { name: 'Frost Sky', rgb: [122, 168, 208] },
  { name: 'Periwinkle Bloom', rgb: [118, 142, 198] },
  { name: 'Twilight Navy', rgb: [48, 76, 122] },
  { name: 'Hearth Stone', rgb: [132, 124, 118] },
];

function nameForRgb(r, g, b) {
  let best = 'Warm Tint';
  let bestDist = Infinity;
  for (const a of NAMED_HUE_ANCHORS) {
    const dr = r - a.rgb[0];
    const dg = g - a.rgb[1];
    const db = b - a.rgb[2];
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      best = a.name;
    }
  }
  return best;
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function rgbToLab(r, g, b) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const rl = toLin(r);
  const gl = toLin(g);
  const bl = toLin(b);
  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function labDistSq(a, b) {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return dl * dl + da * da + db * db;
}

function rgbHueSortKey(rgb) {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.15) return 1000 + (1 - l) * 100;
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return h;
}

// Pure Node lossless RGBA PNG encoder
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodeRgbaPng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function readRawRgb(filePath, width, height, extraArgs = []) {
  const args = [
    filePath,
    ...extraArgs,
    '-resize',
    `${width}x${height}^`,
    '-gravity',
    'center',
    '-extent',
    `${width}x${height}`,
    '-depth',
    '8',
    'rgb:-',
  ];
  return execFileSync('convert', args, { maxBuffer: width * height * 4 + 2 * 1024 * 1024 });
}

function computeDistanceToBoundary(targetMap, w, h) {
  const total = w * h;
  const dist = new Float32Array(total);
  const INF = 1e6;
  for (let i = 0; i < total; i++) {
    const r = targetMap[i];
    if (r <= 0) {
      dist[i] = 0;
      continue;
    }
    const x = i % w;
    const y = (i - x) / w;
    if (
      x === 0 || x === w - 1 || y === 0 || y === h - 1 ||
      targetMap[i - 1] !== r || targetMap[i + 1] !== r ||
      targetMap[i - w] !== r || targetMap[i + w] !== r
    ) {
      dist[i] = 1;
    } else {
      dist[i] = INF;
    }
  }
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      if (dist[i] <= 1) continue;
      const r = targetMap[i];
      let d = dist[i];
      if (targetMap[i - 1] === r) d = Math.min(d, dist[i - 1] + 1);
      if (targetMap[i - w] === r) d = Math.min(d, dist[i - w] + 1);
      if (targetMap[i - w - 1] === r) d = Math.min(d, dist[i - w - 1] + 1.414);
      if (targetMap[i - w + 1] === r) d = Math.min(d, dist[i - w + 1] + 1.414);
      dist[i] = d;
    }
  }
  for (let y = h - 2; y >= 1; y--) {
    const row = y * w;
    for (let x = w - 2; x >= 1; x--) {
      const i = row + x;
      if (dist[i] <= 1) continue;
      const r = targetMap[i];
      let d = dist[i];
      if (targetMap[i + 1] === r) d = Math.min(d, dist[i + 1] + 1);
      if (targetMap[i + w] === r) d = Math.min(d, dist[i + w] + 1);
      if (targetMap[i + w - 1] === r) d = Math.min(d, dist[i + w - 1] + 1.414);
      if (targetMap[i + w + 1] === r) d = Math.min(d, dist[i + w + 1] + 1.414);
      dist[i] = d;
    }
  }
  return dist;
}

function labelConnectedComponents(idMap, w, h) {
  const total = w * h;
  const out = new Int32Array(total);
  const queue = new Int32Array(total);
  const comps = [];
  for (let start = 0; start < total; start++) {
    const srcVal = idMap[start];
    if (srcVal <= 0 || out[start] !== 0) continue;
    const newId = comps.length + 1;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = start;
    out[start] = newId;
    while (qHead < qTail) {
      const cur = queue[qHead++];
      const x = cur % w;
      const y = (cur - x) / w;
      if (x > 0 && idMap[cur - 1] === srcVal && out[cur - 1] === 0) {
        out[cur - 1] = newId;
        queue[qTail++] = cur - 1;
      }
      if (x < w - 1 && idMap[cur + 1] === srcVal && out[cur + 1] === 0) {
        out[cur + 1] = newId;
        queue[qTail++] = cur + 1;
      }
      if (y > 0 && idMap[cur - w] === srcVal && out[cur - w] === 0) {
        out[cur - w] = newId;
        queue[qTail++] = cur - w;
      }
      if (y < h - 1 && idMap[cur + w] === srcVal && out[cur + w] === 0) {
        out[cur + w] = newId;
        queue[qTail++] = cur + w;
      }
    }
    comps.push({
      id: newId,
      area: qTail,
      pixels: queue.slice(0, qTail),
    });
  }
  return { labeled: out, comps };
}

/**
 * Separable 1D max/min filter for fast morphological closing (Black Top-Hat).
 * Black Top-Hat = closing(L) - L highlights THIN dark ink lines (<= 2*radius wide)
 * while leaving solid black spider bodies / dark eyes completely untouched (0)!
 */
function buildEdgeBarrier(artRawSmall, labL, labA, labB) {
  const lum = new Float32Array(TOTAL_S);
  for (let i = 0; i < TOTAL_S; i++) {
    const p = i * 3;
    lum[i] = 0.299 * artRawSmall[p] + 0.587 * artRawSmall[p + 1] + 0.114 * artRawSmall[p + 2];
  }

  // Radius 4 morphological closing on luminance (dilate then erode)
  const rad = 4;
  const tmp1 = new Float32Array(TOTAL_S);
  const dil = new Float32Array(TOTAL_S);
  const tmp2 = new Float32Array(TOTAL_S);
  const close = new Float32Array(TOTAL_S);

  // Horizontal max
  for (let y = 0; y < SRC_H; y++) {
    const row = y * SRC_W;
    for (let x = 0; x < SRC_W; x++) {
      let mx = 0;
      const x0 = Math.max(0, x - rad);
      const x1 = Math.min(SRC_W - 1, x + rad);
      for (let k = x0; k <= x1; k++) if (lum[row + k] > mx) mx = lum[row + k];
      tmp1[row + x] = mx;
    }
  }
  // Vertical max
  for (let y = 0; y < SRC_H; y++) {
    const y0 = Math.max(0, y - rad);
    const y1 = Math.min(SRC_H - 1, y + rad);
    for (let x = 0; x < SRC_W; x++) {
      let mx = 0;
      for (let k = y0; k <= y1; k++) {
        const v = tmp1[k * SRC_W + x];
        if (v > mx) mx = v;
      }
      dil[y * SRC_W + x] = mx;
    }
  }
  // Horizontal min
  for (let y = 0; y < SRC_H; y++) {
    const row = y * SRC_W;
    for (let x = 0; x < SRC_W; x++) {
      let mn = 255;
      const x0 = Math.max(0, x - rad);
      const x1 = Math.min(SRC_W - 1, x + rad);
      for (let k = x0; k <= x1; k++) if (dil[row + k] < mn) mn = dil[row + k];
      tmp2[row + x] = mn;
    }
  }
  // Vertical min
  for (let y = 0; y < SRC_H; y++) {
    const y0 = Math.max(0, y - rad);
    const y1 = Math.min(SRC_H - 1, y + rad);
    for (let x = 0; x < SRC_W; x++) {
      let mn = 255;
      for (let k = y0; k <= y1; k++) {
        const v = tmp2[k * SRC_W + x];
        if (v < mn) mn = v;
      }
      close[y * SRC_W + x] = mn;
    }
  }

  // Combine Black Top-Hat thin-ink score with Lab Sobel color/luminance gradient
  const edge = new Float32Array(TOTAL_S);
  for (let y = 1; y < SRC_H - 1; y++) {
    const row = y * SRC_W;
    for (let x = 1; x < SRC_W - 1; x++) {
      const i = row + x;
      const bth = Math.max(0, close[i] - lum[i]);
      // Only strong thin ink valleys (> 26 luminance drop) score high
      const inkScore = bth > 24 ? Math.min(1, (bth - 24) / 72) : 0;

      // CIE-Lab Sobel gradient on smoothed image
      const gxL = (labL[i - SRC_W + 1] + 2 * labL[i + 1] + labL[i + SRC_W + 1]) -
                  (labL[i - SRC_W - 1] + 2 * labL[i - 1] + labL[i + SRC_W - 1]);
      const gyL = (labL[i + SRC_W - 1] + 2 * labL[i + SRC_W] + labL[i + SRC_W + 1]) -
                  (labL[i - SRC_W - 1] + 2 * labL[i - SRC_W] + labL[i - SRC_W + 1]);
      const gxA = (labA[i - SRC_W + 1] + 2 * labA[i + 1] + labA[i + SRC_W + 1]) -
                  (labA[i - SRC_W - 1] + 2 * labA[i - 1] + labA[i + SRC_W - 1]);
      const gyA = (labA[i + SRC_W - 1] + 2 * labA[i + SRC_W] + labA[i + SRC_W + 1]) -
                  (labA[i - SRC_W - 1] + 2 * labA[i - SRC_W] + labA[i - SRC_W + 1]);
      const gxB = (labB[i - SRC_W + 1] + 2 * labB[i + 1] + labB[i + SRC_W + 1]) -
                  (labB[i - SRC_W - 1] + 2 * labB[i - 1] + labB[i + SRC_W - 1]);
      const gyB = (labB[i + SRC_W - 1] + 2 * labB[i + SRC_W] + labB[i + SRC_W + 1]) -
                  (labB[i - SRC_W - 1] + 2 * labB[i - SRC_W] + labB[i - SRC_W + 1]);

      const grad = Math.sqrt(
        (gxL * gxL + gyL * gyL) * 0.75 +
        (gxA * gxA + gyA * gyA) * 1.4 +
        (gxB * gxB + gyB * gyB) * 1.4
      ) * 0.25;
      const gradScore = grad > 6 ? Math.min(1, (grad - 6) / 28) : 0;

      edge[i] = Math.min(1, Math.max(inkScore, gradScore * 0.85));
    }
  }
  return edge;
}

/**
 * Edge-Barrier-Guided Compact SLIC Superpixels in CIE-Lab space.
 * Superpixels snap cleanly to every ink outline and color edge while maintaining
 * organic, hand-drawn compactness (zero spiky strips or horizontal stripes).
 */
function runEdgeGuidedSlic(labL, labA, labB, edge, step) {
  const centers = [];
  const half = Math.floor(step / 2);

  // Initialize centers on hex-staggered grid & nudge each to lowest-edge pixel in 3x3 neighborhood
  for (let y = half, rowIdx = 0; y < SRC_H; y += step, rowIdx++) {
    const xOffset = (rowIdx & 1) ? Math.floor(step * 0.5) : 0;
    for (let x = half + xOffset; x < SRC_W; x += step) {
      let bestX = x;
      let bestY = y;
      let bestE = Infinity;
      for (let oy = -2; oy <= 2; oy++) {
        const ny = Math.max(1, Math.min(SRC_H - 2, y + oy));
        for (let ox = -2; ox <= 2; ox++) {
          const nx = Math.max(1, Math.min(SRC_W - 2, x + ox));
          const e = edge[ny * SRC_W + nx];
          if (e < bestE) {
            bestE = e;
            bestX = nx;
            bestY = ny;
          }
        }
      }
      const idx = bestY * SRC_W + bestX;
      centers.push({
        l: labL[idx],
        a: labA[idx],
        b: labB[idx],
        x: bestX,
        y: bestY,
      });
    }
  }

  const numC = centers.length;
  const labels = new Int32Array(TOTAL_S);
  const dists = new Float32Array(TOTAL_S);
  const compactness = 14.5; // lower = hugs edges tighter, higher = rounder facets
  const invS2 = (compactness * compactness) / (step * step);
  const searchR = Math.round(step * 1.45);

  // 7 SLIC iterations with line-of-sight edge barrier check!
  for (let iter = 0; iter < 7; iter++) {
    dists.fill(1e12);
    for (let c = 0; c < numC; c++) {
      const ctr = centers[c];
      const cx = Math.round(ctr.x);
      const cy = Math.round(ctr.y);
      const x0 = Math.max(0, cx - searchR);
      const x1 = Math.min(SRC_W - 1, cx + searchR);
      const y0 = Math.max(0, cy - searchR);
      const y1 = Math.min(SRC_H - 1, cy + searchR);

      for (let y = y0; y <= y1; y++) {
        const row = y * SRC_W;
        const dy = y - ctr.y;
        const dy2 = dy * dy;
        for (let x = x0; x <= x1; x++) {
          const idx = row + x;
          const dx = x - ctr.x;
          const dLab =
            (labL[idx] - ctr.l) ** 2 +
            (labA[idx] - ctr.a) ** 2 +
            (labB[idx] - ctr.b) ** 2;
          const dSpace = (dx * dx + dy2) * invS2;

          // Sample 3 points along segment (pixel -> center) to penalize crossing ink outlines!
          const mx1 = (x * 3 + cx) >> 2;
          const my1 = (y * 3 + cy) >> 2;
          const mx2 = (x + cx) >> 1;
          const my2 = (y + cy) >> 1;
          const mx3 = (x + cx * 3) >> 2;
          const my3 = (y + cy * 3) >> 2;
          const maxBarrier = Math.max(
            edge[my1 * SRC_W + mx1],
            edge[my2 * SRC_W + mx2],
            edge[my3 * SRC_W + mx3]
          );
          const barrierPenalty = maxBarrier > 0.25 ? maxBarrier * maxBarrier * 1400 : 0;

          const totalD = dLab + dSpace + barrierPenalty;
          if (totalD < dists[idx]) {
            dists[idx] = totalD;
            labels[idx] = c + 1;
          }
        }
      }
    }

    // Recompute centers
    const sL = new Float64Array(numC);
    const sA = new Float64Array(numC);
    const sB = new Float64Array(numC);
    const sX = new Float64Array(numC);
    const sY = new Float64Array(numC);
    const cnt = new Int32Array(numC);

    for (let y = 0; y < SRC_H; y++) {
      const row = y * SRC_W;
      for (let x = 0; x < SRC_W; x++) {
        const idx = row + x;
        const c = labels[idx] - 1;
        if (c < 0) continue;
        sL[c] += labL[idx];
        sA[c] += labA[idx];
        sB[c] += labB[idx];
        sX[c] += x;
        sY[c] += y;
        cnt[c]++;
      }
    }
    for (let c = 0; c < numC; c++) {
      if (cnt[c] > 0) {
        centers[c].l = sL[c] / cnt[c];
        centers[c].a = sA[c] / cnt[c];
        centers[c].b = sB[c] / cnt[c];
        centers[c].x = sX[c] / cnt[c];
        centers[c].y = sY[c] / cnt[c];
      }
    }
  }

  // Fill any rare unassigned pixels from nearest neighbor
  for (let i = 0; i < TOTAL_S; i++) {
    if (labels[i] === 0) {
      labels[i] = (i > 0 && labels[i - 1]) || (i >= SRC_W && labels[i - SRC_W]) || 1;
    }
  }
  return labels;
}

/**
 * Min-Heap for blazing-fast O(E log E) Hierarchical Region Adjacency Graph merging.
 */
class MinHeap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      const tmp = a[p];
      a[p] = a[i];
      a[i] = tmp;
      i = p;
    }
  }
  pop() {
    const a = this.a;
    if (a.length === 0) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let best = i;
        const l = i * 2 + 1;
        const r = i * 2 + 2;
        if (l < n && a[l].cost < a[best].cost) best = l;
        if (r < n && a[r].cost < a[best].cost) best = r;
        if (best === i) break;
        const tmp = a[i];
        a[i] = a[best];
        a[best] = tmp;
        i = best;
      }
    }
    return top;
  }
}

/**
 * Edge-Weighted Hierarchical RAG Merging:
 *  - Consolidates superpixels belonging to the same illustrated object/facet
 *  - Strictly respects thin ink outlines & color edges
 *  - Enforces maxRegionArea so blurred backgrounds/skies stay engagingly faceted
 *  - Absorbs tiny slivers ONLY into their lowest-cost (same-side-of-ink) neighbor
 */
function mergeRegionsRag(labeled, comps, labL, labA, labB, edge, cfg) {
  const N = comps.length;
  // Union-Find + Region Node Stats (1-based IDs)
  const parent = new Int32Array(N + 1);
  const alive = new Uint8Array(N + 1);
  const area = new Int32Array(N + 1);
  const sumL = new Float64Array(N + 1);
  const sumA = new Float64Array(N + 1);
  const sumB = new Float64Array(N + 1);
  const adj = Array.from({ length: N + 1 }, () => new Map()); // nb -> { len, edgeSum }

  for (const c of comps) {
    const id = c.id;
    parent[id] = id;
    alive[id] = 1;
    area[id] = c.area;
    let sL = 0, sA = 0, sB = 0;
    for (let k = 0; k < c.pixels.length; k++) {
      const idx = c.pixels[k];
      sL += labL[idx];
      sA += labA[idx];
      sB += labB[idx];
    }
    sumL[id] = sL;
    sumA[id] = sA;
    sumB[id] = sB;
  }

  // Build exact border adjacency graph with border edge barrier strength
  const addBorder = (u, v, eVal) => {
    if (u === v || u <= 0 || v <= 0) return;
    let rec = adj[u].get(v);
    if (!rec) {
      rec = { len: 0, edgeSum: 0 };
      adj[u].set(v, rec);
    }
    rec.len++;
    rec.edgeSum += eVal;

    let rec2 = adj[v].get(u);
    if (!rec2) {
      rec2 = { len: 0, edgeSum: 0 };
      adj[v].set(u, rec2);
    }
    rec2.len++;
    rec2.edgeSum += eVal;
  };

  for (let y = 0; y < SRC_H; y++) {
    const row = y * SRC_W;
    for (let x = 0; x < SRC_W; x++) {
      const i = row + x;
      const u = labeled[i];
      if (x + 1 < SRC_W) {
        const v = labeled[i + 1];
        if (u !== v) addBorder(u, v, Math.max(edge[i], edge[i + 1]));
      }
      if (y + 1 < SRC_H) {
        const v = labeled[i + SRC_W];
        if (u !== v) addBorder(u, v, Math.max(edge[i], edge[i + SRC_W]));
      }
    }
  }

  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };

  const pairCost = (u, v, rec, ignoreAreaCap = false) => {
    const combArea = area[u] + area[v];
    if (!ignoreAreaCap && combArea > cfg.maxRegionAreaS) return Infinity;
    const meanEdge = rec.edgeSum / Math.max(1, rec.len);
    const dl = sumL[u] / area[u] - sumL[v] / area[v];
    const da = sumA[u] / area[u] - sumA[v] / area[v];
    const db = sumB[u] / area[u] - sumB[v] / area[v];
    const labD = Math.sqrt(dl * dl + da * da + db * db);
    // Strong ink/edge barrier prevents merging a subject with its background!
    const edgeMult = 1 + meanEdge * meanEdge * 6.5;
    const inkWall = meanEdge > 0.44 ? 26 * (meanEdge - 0.35) : 0;
    // Slight area bonus for balanced facets so tiny/medium pieces consolidate cleanly first
    const sizeFactor = 1 + Math.min(0.45, Math.sqrt(combArea / cfg.maxRegionAreaS) * 0.35);
    return (labD * edgeMult + inkWall) * sizeFactor;
  };

  let aliveCount = N;
  const doMerge = (u, v) => {
    // Merge smaller into larger (keep u as survivor)
    if (area[u] < area[v]) {
      const tmp = u;
      u = v;
      v = tmp;
    }
    parent[v] = u;
    alive[v] = 0;
    aliveCount--;
    area[u] += area[v];
    sumL[u] += sumL[v];
    sumA[u] += sumA[v];
    sumB[u] += sumB[v];

    adj[u].delete(v);
    for (const [nb, rec] of adj[v].entries()) {
      if (nb === u || !alive[nb]) continue;
      adj[nb].delete(v);
      let existing = adj[u].get(nb);
      if (!existing) {
        existing = { len: 0, edgeSum: 0 };
        adj[u].set(nb, existing);
      }
      existing.len += rec.len;
      existing.edgeSum += rec.edgeSum;

      let existingBack = adj[nb].get(u);
      if (!existingBack) {
        existingBack = { len: 0, edgeSum: 0 };
        adj[nb].set(u, existingBack);
      }
      existingBack.len += rec.len;
      existingBack.edgeSum += rec.edgeSum;
    }
    adj[v].clear();
    return u;
  };

  // PASS 1: Absorb micro-fragments (< minAreaS) immediately into lowest-cost same-side neighbor
  const smallHeap = new MinHeap();
  for (let u = 1; u <= N; u++) {
    if (!alive[u] || area[u] >= cfg.minAreaS) continue;
    for (const [v, rec] of adj[u].entries()) {
      const cost = pairCost(u, v, rec, true);
      smallHeap.push({ u, v, cost });
    }
  }
  while (smallHeap.size > 0) {
    const item = smallHeap.pop();
    const u = find(item.u);
    const v = find(item.v);
    if (u === v || !alive[u] || !alive[v]) continue;
    if (area[u] >= cfg.minAreaS && area[v] >= cfg.minAreaS) continue;
    const rec = adj[u].get(v);
    if (!rec) continue;
    const fresh = pairCost(u, v, rec, true);
    if (fresh > item.cost + 0.5) {
      smallHeap.push({ u, v, cost: fresh });
      continue;
    }
    const surv = doMerge(u, v);
    if (area[surv] < cfg.minAreaS) {
      for (const [nb, nbRec] of adj[surv].entries()) {
        if (alive[nb]) smallHeap.push({ u: surv, v: nb, cost: pairCost(surv, nb, nbRec, true) });
      }
    }
  }

  // PASS 2: Main Happy Color object consolidation (up to mergeThreshold or target maxRegions)
  const heap = new MinHeap();
  for (let u = 1; u <= N; u++) {
    if (!alive[u]) continue;
    for (const [v, rec] of adj[u].entries()) {
      if (v <= u || !alive[v]) continue;
      const cost = pairCost(u, v, rec, false);
      if (Number.isFinite(cost)) heap.push({ u, v, cost });
    }
  }

  while (heap.size > 0) {
    const item = heap.pop();
    const u = find(item.u);
    const v = find(item.v);
    if (u === v || !alive[u] || !alive[v]) continue;
    const rec = adj[u].get(v);
    if (!rec) continue;
    const fresh = pairCost(u, v, rec, false);
    if (!Number.isFinite(fresh)) continue;
    if (fresh > item.cost + 0.35) {
      heap.push({ u, v, cost: fresh });
      continue;
    }
    // Stop when cost exceeds natural mergeThreshold AND we're within maxRegions budget
    if (fresh > cfg.mergeThreshold && aliveCount <= cfg.maxRegions) break;
    // Never merge drastically contrasting objects across strong ink even if slightly over maxRegions
    if (fresh > 36 && aliveCount <= cfg.maxRegions * 1.15) break;

    const surv = doMerge(u, v);
    for (const [nb, nbRec] of adj[surv].entries()) {
      if (!alive[nb]) continue;
      const c2 = pairCost(surv, nb, nbRec, false);
      if (Number.isFinite(c2)) heap.push({ u: surv, v: nb, cost: c2 });
    }
  }

  // Remap pixel labels through Union-Find
  const out = new Int32Array(TOTAL_S);
  for (let i = 0; i < TOTAL_S; i++) {
    out[i] = find(labeled[i]);
  }
  return out;
}

/**
 * 5x5 Circular Disk Majority Filter (21 pixels) for silky vector-smooth curves at 1792x2400.
 * Eliminates every pixel staircase while strictly preserving crisp junctions.
 */
const DISK_OFFSETS = [];
for (let oy = -2; oy <= 2; oy++) {
  for (let ox = -2; ox <= 2; ox++) {
    if (ox * ox + oy * oy <= 5) DISK_OFFSETS.push([ox, oy]);
  }
}

function smoothCurvesFullRes(map, w, h, passes = 2) {
  let cur = map;
  const vals = new Int32Array(DISK_OFFSETS.length);
  const cnts = new Int32Array(DISK_OFFSETS.length);

  for (let pass = 0; pass < passes; pass++) {
    const next = new Int32Array(cur);
    for (let y = 2; y < h - 2; y++) {
      const row = y * w;
      for (let x = 2; x < w - 2; x++) {
        const i = row + x;
        const center = cur[i];
        // Fast skip interior pixels far from any boundary
        if (
          cur[i - 1] === center &&
          cur[i + 1] === center &&
          cur[i - w] === center &&
          cur[i + w] === center &&
          cur[i - w - 1] === center &&
          cur[i - w + 1] === center &&
          cur[i + w - 1] === center &&
          cur[i + w + 1] === center
        ) {
          continue;
        }
        let uLen = 0;
        for (let k = 0; k < DISK_OFFSETS.length; k++) {
          const v = cur[(y + DISK_OFFSETS[k][1]) * w + (x + DISK_OFFSETS[k][0])];
          if (v <= 0) continue;
          let found = -1;
          for (let j = 0; j < uLen; j++) {
            if (vals[j] === v) {
              found = j;
              break;
            }
          }
          if (found >= 0) cnts[found]++;
          else {
            vals[uLen] = v;
            cnts[uLen] = 1;
            uLen++;
          }
        }
        let bestV = center;
        let bestC = 0;
        for (let j = 0; j < uLen; j++) {
          if (cnts[j] > bestC) {
            bestC = cnts[j];
            bestV = vals[j];
          }
        }
        if (bestC >= 11) next[i] = bestV;
      }
    }
    cur = next;
  }
  return cur;
}

async function bakeSinglePage(page) {
  const t0 = Date.now();
  const cfg = TIER_CONFIG[page.tier] || TIER_CONFIG.Detailed;

  const artRawSmall = readRawRgb(page.src, SRC_W, SRC_H);
  // Edge-preserving Kuwahara smoothing removes brush grain without blurring outlines
  const smoothSmall = readRawRgb(page.src, SRC_W, SRC_H, ['-kuwahara', '2']);

  const labL = new Float32Array(TOTAL_S);
  const labA = new Float32Array(TOTAL_S);
  const labB = new Float32Array(TOTAL_S);
  for (let i = 0; i < TOTAL_S; i++) {
    const p = i * 3;
    const lab = rgbToLab(smoothSmall[p], smoothSmall[p + 1], smoothSmall[p + 2]);
    labL[i] = lab[0];
    labA[i] = lab[1];
    labB[i] = lab[2];
  }

  // 1. Thin-ink + Lab-gradient edge barrier (NEVER erases solid black subjects!)
  const edge = buildEdgeBarrier(artRawSmall, labL, labA, labB);

  // 2. Edge-barrier-guided compact SLIC superpixels
  const slicLabels = runEdgeGuidedSlic(labL, labA, labB, edge, cfg.slicStep);
  const { labeled: atomicLabeled, comps: atomicComps } = labelConnectedComponents(slicLabels, SRC_W, SRC_H);

  // 3. Edge-weighted Hierarchical RAG Merging
  const mergedS = mergeRegionsRag(atomicLabeled, atomicComps, labL, labA, labB, edge, cfg);

  // 4. Clean connected components & absorb any thin/small leftover slivers along lowest-edge border
  let { labeled: cleanS, comps: compsS } = labelConnectedComponents(mergedS, SRC_W, SRC_H);
  const dtS = computeDistanceToBoundary(cleanS, SRC_W, SRC_H);

  const compMeta = new Map();
  for (const c of compsS) {
    let sL = 0, sA = 0, sB = 0, maxR = 0;
    for (let k = 0; k < c.pixels.length; k++) {
      const idx = c.pixels[k];
      sL += labL[idx];
      sA += labA[idx];
      sB += labB[idx];
      if (dtS[idx] > maxR) maxR = dtS[idx];
    }
    compMeta.set(c.id, {
      lab: [sL / c.area, sA / c.area, sB / c.area],
      maxR,
      area: c.area,
    });
  }

  const keptS = new Set();
  for (const c of compsS) {
    const m = compMeta.get(c.id);
    if (c.area >= cfg.minAreaS && m.maxR >= cfg.minRS) keptS.add(c.id);
  }

  // Absorb unkept slivers into their closest-color adjacent kept region (multi-pass BFS, ZERO scanline stripes!)
  for (const c of compsS) {
    if (keptS.has(c.id)) continue;
    const cLab = compMeta.get(c.id).lab;
    const borderCounts = new Map();
    for (let k = 0; k < c.pixels.length; k++) {
      const idx = c.pixels[k];
      const x = idx % SRC_W;
      const y = (idx - x) / SRC_W;
      const nbs = [];
      if (x > 0) nbs.push(idx - 1);
      if (x + 1 < SRC_W) nbs.push(idx + 1);
      if (y > 0) nbs.push(idx - SRC_W);
      if (y + 1 < SRC_H) nbs.push(idx + SRC_W);
      for (const ni of nbs) {
        const nid = cleanS[ni];
        if (nid > 0 && nid !== c.id && keptS.has(nid)) {
          let rec = borderCounts.get(nid);
          if (!rec) {
            rec = { len: 0, edgeSum: 0 };
            borderCounts.set(nid, rec);
          }
          rec.len++;
          rec.edgeSum += Math.max(edge[idx], edge[ni]);
        }
      }
    }
    let bestNb = 0;
    let bestScore = Infinity;
    for (const [nid, rec] of borderCounts.entries()) {
      const nLab = compMeta.get(nid).lab;
      const dLab = Math.sqrt(labDistSq(cLab, nLab));
      const meanE = rec.edgeSum / Math.max(1, rec.len);
      const sc = dLab + meanE * 55 - Math.min(8, rec.len * 0.15);
      if (sc < bestScore) {
        bestScore = sc;
        bestNb = nid;
      }
    }
    if (bestNb > 0) {
      for (let k = 0; k < c.pixels.length; k++) cleanS[c.pixels[k]] = bestNb;
    } else {
      for (let k = 0; k < c.pixels.length; k++) cleanS[c.pixels[k]] = 0;
    }
  }

  // Multi-source Lab-aware dilation for any isolated unattached 0s (never scanline!)
  for (let pass = 0; pass < 40; pass++) {
    const next = new Int32Array(cleanS);
    let ch = 0;
    for (let y = 0; y < SRC_H; y++) {
      const row = y * SRC_W;
      for (let x = 0; x < SRC_W; x++) {
        const i = row + x;
        if (cleanS[i] !== 0) continue;
        const pLab = [labL[i], labA[i], labB[i]];
        let bestNb = 0;
        let bestD = Infinity;
        if (x > 0 && cleanS[i - 1] > 0) {
          const nb = cleanS[i - 1];
          const d = labDistSq(pLab, compMeta.get(nb).lab);
          if (d < bestD) { bestD = d; bestNb = nb; }
        }
        if (x + 1 < SRC_W && cleanS[i + 1] > 0) {
          const nb = cleanS[i + 1];
          const d = labDistSq(pLab, compMeta.get(nb).lab);
          if (d < bestD) { bestD = d; bestNb = nb; }
        }
        if (y > 0 && cleanS[i - SRC_W] > 0) {
          const nb = cleanS[i - SRC_W];
          const d = labDistSq(pLab, compMeta.get(nb).lab);
          if (d < bestD) { bestD = d; bestNb = nb; }
        }
        if (y + 1 < SRC_H && cleanS[i + SRC_W] > 0) {
          const nb = cleanS[i + SRC_W];
          const d = labDistSq(pLab, compMeta.get(nb).lab);
          if (d < bestD) { bestD = d; bestNb = nb; }
        }
        if (bestNb > 0) {
          next[i] = bestNb;
          ch++;
        }
      }
    }
    cleanS = next;
    if (ch === 0) break;
  }

  // 5. Scale2x/EPX upscale 896x1200 -> 1792x2400 + 2 passes of 5x5 circular disk curve smoothing!
  let fullMap = new Int32Array(TOTAL);
  for (let y = 0; y < SRC_H; y++) {
    for (let x = 0; x < SRC_W; x++) {
      const P = cleanS[y * SRC_W + x];
      const A = y > 0 ? cleanS[(y - 1) * SRC_W + x] : P;
      const B = x + 1 < SRC_W ? cleanS[y * SRC_W + x + 1] : P;
      const C = x > 0 ? cleanS[y * SRC_W + x - 1] : P;
      const D = y + 1 < SRC_H ? cleanS[(y + 1) * SRC_W + x] : P;

      let p1 = P, p2 = P, p3 = P, p4 = P;
      if (C === A && C !== D && A !== B) p1 = A;
      if (A === B && A !== C && B !== D) p2 = B;
      if (D === C && D !== B && C !== A) p3 = C;
      if (B === D && B !== A && D !== C) p4 = D;

      const x2 = x * 2;
      const y2 = y * 2;
      fullMap[y2 * W + x2] = p1;
      fullMap[y2 * W + x2 + 1] = p2;
      fullMap[(y2 + 1) * W + x2] = p3;
      fullMap[(y2 + 1) * W + x2 + 1] = p4;
    }
  }

  fullMap = smoothCurvesFullRes(fullMap, W, H, 2);

  // 1px frame border = 0
  for (let x = 0; x < W; x++) {
    fullMap[x] = 0;
    fullMap[(H - 1) * W + x] = 0;
  }
  for (let y = 0; y < H; y++) {
    fullMap[y * W] = 0;
    fullMap[y * W + W - 1] = 0;
  }

  // Re-label exact connected components at 1792x2400 and remove tiny corner islands
  const { labeled: denseLabeled, comps: denseComps } = labelConnectedComponents(fullMap, W, H);
  for (const c of denseComps) {
    if (c.area < 240) {
      for (let k = 0; k < c.pixels.length; k++) denseLabeled[c.pixels[k]] = 0;
    }
  }
  for (let pass = 0; pass < 10; pass++) {
    let ch = 0;
    for (let y = 1; y < H - 1; y++) {
      const row = y * W;
      for (let x = 1; x < W - 1; x++) {
        const i = row + x;
        if (denseLabeled[i] !== 0) continue;
        const nb = denseLabeled[i - 1] || denseLabeled[i + 1] || denseLabeled[i - W] || denseLabeled[i + W];
        if (nb > 0) {
          denseLabeled[i] = nb;
          ch++;
        }
      }
    }
    if (ch === 0) break;
  }

  const finalMap = new Int32Array(TOTAL);
  const remap = new Map();
  let nextId = 0;
  for (let i = 0; i < TOTAL; i++) {
    const v = denseLabeled[i];
    if (v <= 0) continue;
    let m = remap.get(v);
    if (!m) {
      m = ++nextId;
      remap.set(v, m);
    }
    finalMap[i] = m;
  }

  const artRawFull = readRawRgb(page.src, W, H);
  const finalDt = computeDistanceToBoundary(finalMap, W, H);
  const stats = Array.from({ length: nextId }, (_, idx) => ({
    id: idx + 1,
    areaPx: 0,
    minX: W,
    minY: H,
    maxX: 0,
    maxY: 0,
    bestDist: -1,
    labelX: 0,
    labelY: 0,
    sumR: 0,
    sumG: 0,
    sumB: 0,
    intCount: 0,
  }));

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const i = row + x;
      const id = finalMap[i];
      if (id <= 0) continue;
      const st = stats[id - 1];
      st.areaPx++;
      if (x < st.minX) st.minX = x;
      if (x > st.maxX) st.maxX = x;
      if (y < st.minY) st.minY = y;
      if (y > st.maxY) st.maxY = y;
      const d = finalDt[i];
      if (d > st.bestDist) {
        st.bestDist = d;
        st.labelX = x;
        st.labelY = y;
      }
      if (d >= 3) {
        const p = i * 3;
        st.sumR += artRawFull[p];
        st.sumG += artRawFull[p + 1];
        st.sumB += artRawFull[p + 2];
        st.intCount++;
      }
    }
  }

  const validRegions = stats.filter((s) => s.areaPx >= 180 && s.bestDist >= 5.0);
  const denseRemap = new Int32Array(nextId + 1);
  validRegions.forEach((r, idx) => {
    denseRemap[r.id] = idx + 1;
    r.id = idx + 1;
  });
  for (let i = 0; i < TOTAL; i++) {
    finalMap[i] = denseRemap[finalMap[i]];
  }

  // 6. Perceptual CIE-Lab Palette Clustering (preserving dark/light & vivid focal accents!)
  const regRgb = validRegions.map((s) => {
    if (s.intCount > 0) return [s.sumR / s.intCount, s.sumG / s.intCount, s.sumB / s.intCount];
    const p = (s.labelY * W + s.labelX) * 3;
    return [artRawFull[p], artRawFull[p + 1], artRawFull[p + 2]];
  });
  const regLab = regRgb.map(([r, g, b]) => rgbToLab(r, g, b));

  const kPal = Math.max(cfg.minPalette, Math.min(cfg.maxPalette, Math.round(validRegions.length / 14)));
  const centroidsLab = [];
  let maxAreaIdx = 0;
  for (let i = 1; i < validRegions.length; i++) {
    if (validRegions[i].areaPx > validRegions[maxAreaIdx].areaPx) maxAreaIdx = i;
  }
  centroidsLab.push([...regLab[maxAreaIdx]]);

  while (centroidsLab.length < kPal && centroidsLab.length < validRegions.length) {
    let bestI = 0;
    let bestScore = -1;
    for (let i = 0; i < validRegions.length; i++) {
      let minD = Infinity;
      for (const c of centroidsLab) {
        const d = labDistSq(regLab[i], c);
        if (d < minD) minD = d;
      }
      // Boost vivid focal accents and very dark/bright anchors so they get dedicated swatches
      const chromaBoost = 1 + Math.hypot(regLab[i][1], regLab[i][2]) * 0.008;
      const sc = minD * chromaBoost * Math.cbrt(Math.max(120, validRegions[i].areaPx));
      if (sc > bestScore) {
        bestScore = sc;
        bestI = i;
      }
    }
    centroidsLab.push([...regLab[bestI]]);
  }

  const assign = new Int32Array(validRegions.length);
  for (let iter = 0; iter < 14; iter++) {
    for (let i = 0; i < validRegions.length; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < centroidsLab.length; c++) {
        const d = labDistSq(regLab[i], centroidsLab[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      assign[i] = bestC;
    }
    const sl = new Float64Array(centroidsLab.length);
    const sa = new Float64Array(centroidsLab.length);
    const sb = new Float64Array(centroidsLab.length);
    const ws = new Float64Array(centroidsLab.length);
    for (let i = 0; i < validRegions.length; i++) {
      const c = assign[i];
      const w = Math.sqrt(Math.max(80, validRegions[i].areaPx));
      sl[c] += regLab[i][0] * w;
      sa[c] += regLab[i][1] * w;
      sb[c] += regLab[i][2] * w;
      ws[c] += w;
    }
    for (let c = 0; c < centroidsLab.length; c++) {
      if (ws[c] > 0) centroidsLab[c] = [sl[c] / ws[c], sa[c] / ws[c], sb[c] / ws[c]];
    }
  }

  const clusterGroups = new Map();
  for (let i = 0; i < validRegions.length; i++) {
    const cid = assign[i];
    let g = clusterGroups.get(cid);
    if (!g) {
      g = { sr: 0, sg: 0, sb: 0, ws: 0, topR: regRgb[i], topA: -1 };
      clusterGroups.set(cid, g);
    }
    const wt = Math.sqrt(validRegions[i].areaPx);
    g.sr += regRgb[i][0] * wt;
    g.sg += regRgb[i][1] * wt;
    g.sb += regRgb[i][2] * wt;
    g.ws += wt;
    if (validRegions[i].areaPx > g.topA) {
      g.topA = validRegions[i].areaPx;
      g.topR = regRgb[i];
    }
  }

  const swatches = [];
  for (const [cid, g] of clusterGroups.entries()) {
    const rgb = [
      (g.sr / g.ws) * 0.65 + g.topR[0] * 0.35,
      (g.sg / g.ws) * 0.65 + g.topR[1] * 0.35,
      (g.sb / g.ws) * 0.65 + g.topR[2] * 0.35,
    ];
    swatches.push({ cid, rgb, weight: g.ws, hueKey: rgbHueSortKey(rgb) });
  }

  // Merge overly similar swatch pairs (< 18 RGB distance) so every paint well is distinct
  let merged = true;
  while (merged && swatches.length > 12) {
    merged = false;
    for (let i = 0; i < swatches.length && !merged; i++) {
      for (let j = i + 1; j < swatches.length; j++) {
        const a = swatches[i].rgb;
        const b = swatches[j].rgb;
        if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 18) {
          const keep = swatches[i].weight >= swatches[j].weight ? i : j;
          const drop = keep === i ? j : i;
          const keepCid = swatches[keep].cid;
          const dropCid = swatches[drop].cid;
          for (let r = 0; r < assign.length; r++) {
            if (assign[r] === dropCid) assign[r] = keepCid;
          }
          swatches[keep].weight += swatches[drop].weight;
          swatches.splice(drop, 1);
          merged = true;
          break;
        }
      }
    }
  }
  swatches.sort((a, b) => a.hueKey - b.hueKey);

  const cidToColorNum = new Map();
  const palette = swatches.map((sw, idx) => {
    const num = idx + 1;
    cidToColorNum.set(sw.cid, num);
    return {
      num,
      hex: rgbToHex(sw.rgb[0], sw.rgb[1], sw.rgb[2]),
      name: nameForRgb(sw.rgb[0], sw.rgb[1], sw.rgb[2]),
    };
  });

  const regions = validRegions.map((s, idx) => ({
    id: s.id,
    colorNum: cidToColorNum.get(assign[idx]) ?? 1,
    labelX: s.labelX,
    labelY: s.labelY,
    inscribedRadius: Math.round(s.bestDist * 10) / 10,
    areaPx: s.areaPx,
    bbox: [s.minX, s.minY, s.maxX - s.minX + 1, s.maxY - s.minY + 1],
  }));

  // Strict label & coverage verification
  let zeroCount = 0;
  for (let i = 0; i < TOTAL; i++) if (finalMap[i] === 0) zeroCount++;
  const zeroPct = (zeroCount / TOTAL) * 100;
  const maxPct = (Math.max(...regions.map((r) => r.areaPx)) / TOTAL) * 100;
  for (const r of regions) {
    const hit = finalMap[r.labelY * W + r.labelX];
    if (hit !== r.id) {
      throw new Error(`Label verification failed for ${page.id} region ${r.id}: landed on ${hit}`);
    }
  }

  const outDir = path.join('public', 'assets', 'cbn', page.id);
  await fs.mkdir(outDir, { recursive: true });

  const rgba = Buffer.alloc(TOTAL * 4);
  for (let i = 0, p = 0; i < TOTAL; i++, p += 4) {
    const id = finalMap[i];
    rgba[p] = id & 0xff;
    rgba[p + 1] = (id >> 8) & 0xff;
    rgba[p + 2] = 0;
    rgba[p + 3] = 255;
  }
  await fs.writeFile(path.join(outDir, 'idmap.png'), encodeRgbaPng(W, H, rgba));
  await fs.writeFile(
    path.join(outDir, 'meta.json'),
    JSON.stringify({ width: W, height: H, tier: page.tier, palette, regions })
  );

  // Only overwrite art.jpg / thumb.webp when baking from a distinct source file
  const artOut = path.join(outDir, 'art.jpg');
  if (path.resolve(page.src) !== path.resolve(artOut)) {
    execFileSync('convert', [
      page.src,
      '-resize', `${SRC_W}x${SRC_H}^`,
      '-gravity', 'center',
      '-extent', `${SRC_W}x${SRC_H}`,
      '-quality', '92',
      artOut,
    ]);
    execFileSync('convert', [
      page.src,
      '-resize', '360x480^',
      '-gravity', 'center',
      '-extent', '360x480',
      '-quality', '84',
      path.join(outDir, 'thumb.webp'),
    ]);
  }

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(
    `HAPPY-BAKED ${page.id} [${page.tier}] in ${elapsed}s: ${regions.length} regions, ${palette.length} colors, max=${maxPct.toFixed(1)}%, gap=${zeroPct.toFixed(2)}%, minR=${Math.min(...regions.map((r) => r.inscribedRadius))}`
  );
}

async function resolveTargetPages() {
  const args = process.argv.slice(2);
  const pages = [];

  const getTierForId = async (id) => {
    try {
      const m = JSON.parse(await fs.readFile(path.join('public', 'assets', 'cbn', id, 'meta.json'), 'utf8'));
      return m.tier || 'Detailed';
    } catch {
      return 'Detailed';
    }
  };

  if (args.includes('--spiders')) {
    const spiderList = [
      { id: 'cbn-spider-dewy-leaf', tier: 'Detailed' },
      { id: 'cbn-spider-mossy-twig', tier: 'Detailed' },
      { id: 'cbn-spider-acorn-cap', tier: 'Detailed' },
      { id: 'cbn-spider-fern-terrarium', tier: 'Masterpiece' },
      { id: 'cbn-spider-daisy-petal', tier: 'Detailed' },
    ];
    for (const s of spiderList) {
      pages.push({
        id: s.id,
        tier: s.tier,
        src: path.join('public', 'assets', 'cbn', s.id, 'art.jpg'),
      });
    }
  }

  if (args.includes('--fragmented')) {
    const dirs = await fs.readdir(path.join('public', 'assets', 'cbn'));
    const seen = new Set(pages.map((p) => p.id));
    for (const d of dirs) {
      if (seen.has(d)) continue;
      const metaPath = path.join('public', 'assets', 'cbn', d, 'meta.json');
      const artPath = path.join('public', 'assets', 'cbn', d, 'art.jpg');
      try {
        const m = JSON.parse(await fs.readFile(metaPath, 'utf8'));
        const maxPct = (Math.max(...m.regions.map((r) => r.areaPx)) / (m.width * m.height)) * 100;
        if (m.regions.length < 180 || maxPct > 20) {
          seen.add(d);
          pages.push({ id: d, tier: m.tier || 'Detailed', src: artPath });
        }
      } catch {
        // skip non-puzzle dirs
      }
    }
  }

  const idsArgIdx = args.indexOf('--ids');
  if (idsArgIdx >= 0 && args[idsArgIdx + 1]) {
    const ids = args[idsArgIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);
    const seen = new Set(pages.map((p) => p.id));
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      pages.push({
        id,
        tier: await getTierForId(id),
        src: path.join('public', 'assets', 'cbn', id, 'art.jpg'),
      });
    }
  }

  return pages;
}

(async () => {
  const targets = await resolveTargetPages();
  if (targets.length === 0) {
    console.log('No targets specified. Use --spiders, --fragmented, or --ids id1,id2');
    process.exit(0);
  }
  console.log(`Baking ${targets.length} puzzle(s) with Happy Color Edge-Preserving SLIC+RAG pipeline...`);
  for (const t of targets) {
    await bakeSinglePage(t);
  }
})();
