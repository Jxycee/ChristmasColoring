import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_W = 896;
const SRC_H = 1200;
const W = 1792;
const H = 2400;
const TOTAL = W * H;

const NAMED_HUE_ANCHORS = [
  { name: 'Soft Paper Cream', rgb: [244, 236, 222] },
  { name: 'Snowflake White', rgb: [236, 243, 249] },
  { name: 'Buttercream Gold', rgb: [245, 206, 98] },
  { name: 'Warm Honey', rgb: [224, 152, 62] },
  { name: 'Spiced Ginger', rgb: [188, 114, 64] },
  { name: 'Cinnamon Bark', rgb: [130, 82, 50] },
  { name: 'Espresso Cocoa', rgb: [72, 46, 33] },
  { name: 'Holly Crimson', rgb: [182, 48, 58] },
  { name: 'Candy Pink', rgb: [228, 146, 162] },
  { name: 'Tangerine Glow', rgb: [236, 114, 48] },
  { name: 'Evergreen Pine', rgb: [44, 96, 62] },
  { name: 'Mistletoe Sage', rgb: [110, 146, 112] },
  { name: 'Ice Mint', rgb: [162, 212, 198] },
  { name: 'Frost Sky', rgb: [122, 168, 206] },
  { name: 'Twilight Navy', rgb: [48, 76, 122] },
  { name: 'Hearth Stone', rgb: [132, 124, 118] },
  { name: 'Charcoal Slate', rgb: [64, 62, 64] },
  { name: 'Forest Moss', rgb: [98, 134, 52] },
  { name: 'Meadow Chartreuse', rgb: [158, 186, 74] },
  { name: 'Turquoise Gem', rgb: [54, 178, 168] },
  { name: 'Ladybug Scarlet', rgb: [212, 56, 42] },
  { name: 'Sunflower Ochre', rgb: [238, 178, 44] },
];

const TIER_CONFIG = {
  Cozy: { minArea: 380, minR: 7.5, maxRegions: 290, minPalette: 16, maxPalette: 22, kQuant: 26 },
  Detailed: { minArea: 250, minR: 6.4, maxRegions: 420, minPalette: 20, maxPalette: 26, kQuant: 30 },
  Masterpiece: { minArea: 190, minR: 5.8, maxRegions: 560, minPalette: 22, maxPalette: 28, kQuant: 34 },
};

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
  if (s < 0.16) return 1000 + (1 - l) * 100;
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
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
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
    raw[rowStart] = 0; // filter None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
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
  return execFileSync('convert', args, { maxBuffer: width * height * 4 + 1024 * 1024 });
}

/**
 * Removes small isolated dark printed numerals sitting inside flat gouache regions
 * by finding tiny connected dark components (matching printed digit size) and
 * seamlessly inpainting them from their surrounding non-dark boundary ring.
 */
function inpaintPrintedDigits(inputPath, outputPath) {
  const W0 = 896;
  const H0 = 1200;
  const rgb = Buffer.from(readRawRgb(inputPath, W0, H0));

  // Manual normalized bounding boxes [x0, y0, x1, y1] covering ONLY the stray printed numerals on daisy image
  const digitZones = [
    [0.74, 0.06, 0.81, 0.11], // 1 (top right petal)
    [0.51, 0.04, 0.56, 0.09], // 2 (daisy center)
    [0.64, 0.12, 0.70, 0.17], // 3 (right petal)
    [0.42, 0.25, 0.48, 0.30], // 4 (silk thread)
    [0.33, 0.37, 0.40, 0.43], // 6 (spider abdomen)
    [0.40, 0.43, 0.46, 0.48], // 7 (spider abdomen)
    [0.50, 0.54, 0.56, 0.59], // 9 (spider head)
    [0.33, 0.63, 0.38, 0.68], // 8 (spider leg left)
    [0.39, 0.64, 0.44, 0.69], // 8 (spider leg mid)
    [0.60, 0.34, 0.66, 0.39], // 15 (yellow pollen area)
    [0.84, 0.26, 0.90, 0.31], // 11 (right leaf)
    [0.89, 0.42, 0.96, 0.47], // 17 (blue flower)
    [0.94, 0.58, 0.99, 0.63], // 13 (right stem)
    [0.08, 0.75, 0.15, 0.80], // 14 (bottom left)
    [0.41, 0.78, 0.47, 0.83], // 13 (center stem)
    [0.58, 0.72, 0.64, 0.77], // 5 (leaf left of ladybug)
    [0.68, 0.71, 0.74, 0.76], // 5 (on ladybug wing)
    [0.52, 0.79, 0.59, 0.84], // 10 (leaf)
    [0.65, 0.80, 0.71, 0.85], // 11 (leaf)
    [0.72, 0.79, 0.78, 0.84], // 10 (leaf)
    [0.57, 0.84, 0.64, 0.89], // 12 (leaf)
    [0.50, 0.88, 0.57, 0.93], // 11 (leaf)
    [0.78, 0.87, 0.85, 0.92], // 16 (bottom right)
  ];

  for (const [nx0, ny0, nx1, ny1] of digitZones) {
    const x0 = Math.max(2, Math.floor(nx0 * W0));
    const y0 = Math.max(2, Math.floor(ny0 * H0));
    const x1 = Math.min(W0 - 3, Math.ceil(nx1 * W0));
    const y1 = Math.min(H0 - 3, Math.ceil(ny1 * H0));

    // Compute median bright background RGB in this local box (ignoring darkest 25% pixels)
    const samples = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = (y * W0 + x) * 3;
        const lum = 0.299 * rgb[p] + 0.587 * rgb[p + 1] + 0.114 * rgb[p + 2];
        samples.push({ lum, r: rgb[p], g: rgb[p + 1], b: rgb[p + 2] });
      }
    }
    samples.sort((a, b) => a.lum - b.lum);
    const medSample = samples[Math.floor(samples.length * 0.65)];
    const darkThresh = Math.min(115, medSample.lum - 48);

    // Mask dark pixels inside the interior of the box (strictly avoiding edge outlines)
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const mask = new Uint8Array(bw * bh);
    for (let ly = 2; ly < bh - 2; ly++) {
      for (let lx = 2; lx < bw - 2; lx++) {
        const p = ((y0 + ly) * W0 + (x0 + lx)) * 3;
        const lum = 0.299 * rgb[p] + 0.587 * rgb[p + 1] + 0.114 * rgb[p + 2];
        if (lum < darkThresh) {
          mask[ly * bw + lx] = 1;
        }
      }
    }

    // Only remove connected dark components that do NOT touch the box border (so real ink outlines are untouched!)
    const visited = new Uint8Array(bw * bh);
    const toHeal = new Uint8Array(bw * bh);
    for (let ly = 2; ly < bh - 2; ly++) {
      for (let lx = 2; lx < bw - 2; lx++) {
        const si = ly * bw + lx;
        if (!mask[si] || visited[si]) continue;
        const q = [si];
        visited[si] = 1;
        let touchesEdge = false;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi];
          const cx = cur % bw;
          const cy = (cur - cx) / bw;
          if (cx <= 2 || cx >= bw - 3 || cy <= 2 || cy >= bh - 3) touchesEdge = true;
          for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const nx = cx + ox;
            const ny = cy + oy;
            if (nx >= 0 && nx < bw && ny >= 0 && ny < bh) {
              const ni = ny * bw + nx;
              if (mask[ni] && !visited[ni]) {
                visited[ni] = 1;
                q.push(ni);
              }
            }
          }
        }
        if (!touchesEdge && q.length >= 6 && q.length <= 420) {
          for (const idx of q) {
            const cx = idx % bw;
            const cy = (idx - cx) / bw;
            // Dilate heal mask by 2px to catch anti-aliased gray halos around digits
            for (let oy = -2; oy <= 2; oy++) {
              for (let ox = -2; ox <= 2; ox++) {
                const nx = cx + ox;
                const ny = cy + oy;
                if (nx >= 1 && nx < bw - 1 && ny >= 1 && ny < bh - 1) {
                  toHeal[ny * bw + nx] = 1;
                }
              }
            }
          }
        }
      }
    }

    // Smooth iterative diffusion from unmasked neighbors into healed digit pixels
    for (let iter = 0; iter < 18; iter++) {
      for (let ly = 1; ly < bh - 1; ly++) {
        for (let lx = 1; lx < bw - 1; lx++) {
          if (!toHeal[ly * bw + lx]) continue;
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = lx + ox;
            const ny = ly + oy;
            const nIdx = ny * bw + nx;
            if (iter === 0 && toHeal[nIdx]) continue;
            const np = ((y0 + ny) * W0 + (x0 + nx)) * 3;
            sr += rgb[np];
            sg += rgb[np + 1];
            sb += rgb[np + 2];
            cnt++;
          }
          if (cnt > 0) {
            const p = ((y0 + ly) * W0 + (x0 + lx)) * 3;
            rgb[p] = Math.round(sr / cnt);
            rgb[p + 1] = Math.round(sg / cnt);
            rgb[p + 2] = Math.round(sb / cnt);
          }
        }
      }
    }
  }

  execFileSync(
    'convert',
    ['-size', `${W0}x${H0}`, '-depth', '8', 'rgb:-', '-quality', '94', outputPath],
    { input: rgb }
  );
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

async function bakeSinglePage(page) {
  const cfg = TIER_CONFIG[page.tier] || TIER_CONFIG.Detailed;
  const artRawSmall = readRawRgb(page.src, SRC_W, SRC_H);
  // Pre-smooth with ImageMagick Kuwahara / median for crisp painterly flat regions before Lab quantization
  const smoothSmall = readRawRgb(page.src, SRC_W, SRC_H, ['-statistic', 'median', '5x5', '-kuwahara', '2']);
  const totalS = SRC_W * SRC_H;

  // Compute Lab per pixel on smoothed 896x1200 + identify dark ink strokes from original
  const labL = new Float32Array(totalS);
  const labA = new Float32Array(totalS);
  const labB = new Float32Array(totalS);
  const isInk = new Uint8Array(totalS);

  for (let i = 0; i < totalS; i++) {
    const p = i * 3;
    const r0 = artRawSmall[p];
    const g0 = artRawSmall[p + 1];
    const b0 = artRawSmall[p + 2];
    const lum0 = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
    const chroma0 = Math.max(r0, g0, b0) - Math.min(r0, g0, b0);
    if (lum0 < 52 && chroma0 < 34) {
      isInk[i] = 1;
    }
    const lab = rgbToLab(smoothSmall[p], smoothSmall[p + 1], smoothSmall[p + 2]);
    labL[i] = lab[0];
    labA[i] = lab[1];
    labB[i] = lab[2];
  }

  // K-means++ quantization on sampled non-ink pixels
  const sampleStep = 13;
  const samples = [];
  for (let i = 0; i < totalS; i += sampleStep) {
    if (!isInk[i]) samples.push(i);
  }
  const K = cfg.kQuant;
  const centroids = [[labL[samples[0]], labA[samples[0]], labB[samples[0]]]];
  while (centroids.length < K) {
    let bestIdx = samples[0];
    let bestD = -1;
    for (let s = 0; s < samples.length; s += 3) {
      const idx = samples[s];
      const pt = [labL[idx], labA[idx], labB[idx]];
      let minD = Infinity;
      for (const c of centroids) {
        const d = labDistSq(pt, c);
        if (d < minD) minD = d;
      }
      if (minD > bestD) {
        bestD = minD;
        bestIdx = idx;
      }
    }
    centroids.push([labL[bestIdx], labA[bestIdx], labB[bestIdx]]);
  }

  for (let iter = 0; iter < 8; iter++) {
    const sL = new Float64Array(K);
    const sA = new Float64Array(K);
    const sB = new Float64Array(K);
    const cnt = new Int32Array(K);
    for (let s = 0; s < samples.length; s++) {
      const idx = samples[s];
      const pt = [labL[idx], labA[idx], labB[idx]];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < K; c++) {
        const d = labDistSq(pt, centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      sL[bestC] += pt[0];
      sA[bestC] += pt[1];
      sB[bestC] += pt[2];
      cnt[bestC]++;
    }
    for (let c = 0; c < K; c++) {
      if (cnt[c] > 0) centroids[c] = [sL[c] / cnt[c], sA[c] / cnt[c], sB[c] / cnt[c]];
    }
  }

  // Assign every pixel (ink -> 0, else 1..K)
  let quantMap = new Int32Array(totalS);
  for (let i = 0; i < totalS; i++) {
    if (isInk[i]) continue;
    const pt = [labL[i], labA[i], labB[i]];
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < K; c++) {
      const d = labDistSq(pt, centroids[c]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    quantMap[i] = bestC + 1;
  }

  // 2 passes of 3x3 majority filter (only among non-zero labels) for silky smooth curved boundaries
  for (let pass = 0; pass < 2; pass++) {
    const next = new Int32Array(quantMap);
    for (let y = 1; y < SRC_H - 1; y++) {
      const row = y * SRC_W;
      for (let x = 1; x < SRC_W - 1; x++) {
        const i = row + x;
        if (quantMap[i] === 0) continue;
        const nbs = [
          quantMap[i - SRC_W - 1], quantMap[i - SRC_W], quantMap[i - SRC_W + 1],
          quantMap[i - 1], quantMap[i], quantMap[i + 1],
          quantMap[i + SRC_W - 1], quantMap[i + SRC_W], quantMap[i + SRC_W + 1],
        ];
        let bestL = quantMap[i];
        let bestCnt = 0;
        for (let a = 0; a < 9; a++) {
          const val = nbs[a];
          if (val === 0) continue;
          let c = 0;
          for (let b = 0; b < 9; b++) if (nbs[b] === val) c++;
          if (c > bestCnt) {
            bestCnt = c;
            bestL = val;
          }
        }
        if (bestCnt >= 5) next[i] = bestL;
      }
    }
    quantMap = next;
  }

  // Connected components on 896x1200
  let { labeled, comps } = labelConnectedComponents(quantMap, SRC_W, SRC_H);
  const dtS = computeDistanceToBoundary(labeled, SRC_W, SRC_H);

  const compInfo = new Map();
  for (const c of comps) {
    let sr = 0, sg = 0, sb = 0, maxR = 0;
    for (let k = 0; k < c.pixels.length; k++) {
      const idx = c.pixels[k];
      const p = idx * 3;
      sr += artRawSmall[p];
      sg += artRawSmall[p + 1];
      sb += artRawSmall[p + 2];
      if (dtS[idx] > maxR) maxR = dtS[idx];
    }
    const r = sr / c.area;
    const g = sg / c.area;
    const b = sb / c.area;
    compInfo.set(c.id, { rgb: [r, g, b], lab: rgbToLab(r, g, b), maxR });
  }

  // Thresholds at 1x resolution (area / 4, radius / 2 compared to 2x)
  let minAreaS = Math.round(cfg.minArea / 4);
  let minRS = cfg.minR / 2;
  const countKept = (a, r) => {
    let cnt = 0;
    for (const c of comps) {
      if (c.area >= a && compInfo.get(c.id).maxR >= r) cnt++;
    }
    return cnt;
  };
  while (countKept(minAreaS, minRS) > cfg.maxRegions && minAreaS < 320) {
    minAreaS = Math.round(minAreaS * 1.18);
    minRS = +(minRS + 0.25).toFixed(2);
  }

  const keptIds = new Set();
  for (const c of comps) {
    if (c.area >= minAreaS && compInfo.get(c.id).maxR >= minRS) keptIds.add(c.id);
  }

  // Absorb tiny regions into most color-similar adjacent kept region
  const smallComps = comps.filter((c) => !keptIds.has(c.id));
  for (const c of smallComps) {
    for (let k = 0; k < c.pixels.length; k++) labeled[c.pixels[k]] = 0;
  }

  // Multi-pass Voronoi dilation of kept regions into 0 gaps (so zeroPct stays < 1.5%)
  for (let pass = 0; pass < 18; pass++) {
    const next = new Int32Array(labeled);
    let changed = 0;
    for (let y = 1; y < SRC_H - 1; y++) {
      const row = y * SRC_W;
      for (let x = 1; x < SRC_W - 1; x++) {
        const i = row + x;
        if (labeled[i] !== 0) continue;
        const pLab = [labL[i], labA[i], labB[i]];
        let bestNb = 0;
        let bestD = Infinity;
        for (const nb of [labeled[i - 1], labeled[i + 1], labeled[i - SRC_W], labeled[i + SRC_W]]) {
          if (nb > 0) {
            const d = labDistSq(pLab, compInfo.get(nb).lab);
            if (d < bestD) {
              bestD = d;
              bestNb = nb;
            }
          }
        }
        if (bestNb > 0) {
          next[i] = bestNb;
          changed++;
        }
      }
    }
    labeled = next;
    if (changed === 0) break;
  }

  // Fill any remaining isolated border/interior 0s
  for (let y = 0; y < SRC_H; y++) {
    for (let x = 0; x < SRC_W; x++) {
      const i = y * SRC_W + x;
      if (labeled[i] !== 0) continue;
      if (x > 0 && labeled[i - 1] > 0) labeled[i] = labeled[i - 1];
      else if (y > 0 && labeled[i - SRC_W] > 0) labeled[i] = labeled[i - SRC_W];
    }
  }
  for (let y = SRC_H - 1; y >= 0; y--) {
    for (let x = SRC_W - 1; x >= 0; x--) {
      const i = y * SRC_W + x;
      if (labeled[i] !== 0) continue;
      if (x + 1 < SRC_W && labeled[i + 1] > 0) labeled[i] = labeled[i + 1];
      else if (y + 1 < SRC_H && labeled[i + SRC_W] > 0) labeled[i] = labeled[i + SRC_W];
    }
  }

  // Clean connected components once more & upscale 2x with smooth corner rounding to 1792x2400
  const { labeled: cleanS, comps: finalCompsS } = labelConnectedComponents(labeled, SRC_W, SRC_H);
  const keptS = new Set();
  for (const c of finalCompsS) {
    if (c.area >= Math.max(40, Math.round(minAreaS * 0.6))) keptS.add(c.id);
    else {
      for (let k = 0; k < c.pixels.length; k++) cleanS[c.pixels[k]] = 0;
    }
  }
  for (let pass = 0; pass < 10; pass++) {
    const next = new Int32Array(cleanS);
    let ch = 0;
    for (let y = 1; y < SRC_H - 1; y++) {
      const row = y * SRC_W;
      for (let x = 1; x < SRC_W - 1; x++) {
        const i = row + x;
        if (cleanS[i] !== 0) continue;
        const nb = cleanS[i - 1] || cleanS[i + 1] || cleanS[i - SRC_W] || cleanS[i + SRC_W];
        if (nb > 0) {
          next[i] = nb;
          ch++;
        }
      }
    }
    cleanS.set(next);
    if (ch === 0) break;
  }

  // Upscale 2x into 1792x2400 with Scale2x/EPX corner smoothing so curves are silky smooth!
  const finalMap = new Int32Array(TOTAL);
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
      finalMap[y2 * W + x2] = p1;
      finalMap[y2 * W + x2 + 1] = p2;
      finalMap[(y2 + 1) * W + x2] = p3;
      finalMap[(y2 + 1) * W + x2 + 1] = p4;
    }
  }

  // 1px frame border = 0 (matches bakeCbnRegions contract)
  for (let x = 0; x < W; x++) {
    finalMap[x] = 0;
    finalMap[(H - 1) * W + x] = 0;
  }
  for (let y = 0; y < H; y++) {
    finalMap[y * W] = 0;
    finalMap[y * W + W - 1] = 0;
  }

  // Re-label densely at 1792x2400
  const { labeled: denseLabeled, comps: denseComps } = labelConnectedComponents(finalMap, W, H);
  // Absorb any tiny EPX corner islands (< 120px) into neighbor
  const bigSet = new Set();
  for (const c of denseComps) {
    if (c.area >= 120) bigSet.add(c.id);
    else {
      for (let k = 0; k < c.pixels.length; k++) denseLabeled[c.pixels[k]] = 0;
    }
  }
  for (let pass = 0; pass < 6; pass++) {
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

  const remap = new Map();
  let nextId = 0;
  for (let i = 0; i < TOTAL; i++) {
    const v = denseLabeled[i];
    if (v <= 0) {
      finalMap[i] = 0;
      continue;
    }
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

  const validRegions = stats.filter((s) => s.areaPx >= 120 && s.bestDist >= 4.0);
  const denseRemap = new Int32Array(nextId + 1);
  validRegions.forEach((r, idx) => {
    denseRemap[r.id] = idx + 1;
    r.id = idx + 1;
  });
  for (let i = 0; i < TOTAL; i++) {
    finalMap[i] = denseRemap[finalMap[i]];
  }

  const regRgb = validRegions.map((s) => {
    if (s.intCount > 0) return [s.sumR / s.intCount, s.sumG / s.intCount, s.sumB / s.intCount];
    const p = (s.labelY * W + s.labelX) * 3;
    return [artRawFull[p], artRawFull[p + 1], artRawFull[p + 2]];
  });
  const regLab = regRgb.map(([r, g, b]) => rgbToLab(r, g, b));

  const kPal = Math.max(cfg.minPalette, Math.min(cfg.maxPalette, Math.round(validRegions.length / 12)));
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
      const sc = minD * Math.cbrt(Math.max(100, validRegions[i].areaPx));
      if (sc > bestScore) {
        bestScore = sc;
        bestI = i;
      }
    }
    centroidsLab.push([...regLab[bestI]]);
  }

  const assign = new Int32Array(validRegions.length);
  for (let iter = 0; iter < 12; iter++) {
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
      const w = Math.sqrt(Math.max(60, validRegions[i].areaPx));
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
  let merged = true;
  while (merged && swatches.length > 12) {
    merged = false;
    for (let i = 0; i < swatches.length && !merged; i++) {
      for (let j = i + 1; j < swatches.length; j++) {
        const a = swatches[i].rgb;
        const b = swatches[j].rgb;
        if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 20) {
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

  // Verify label landing and zeroPct before writing
  let zeroCount = 0;
  for (let i = 0; i < TOTAL; i++) if (finalMap[i] === 0) zeroCount++;
  const zeroPct = (zeroCount / TOTAL) * 100;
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

  execFileSync('convert', [
    page.src,
    '-resize', `${SRC_W}x${SRC_H}^`,
    '-gravity', 'center',
    '-extent', `${SRC_W}x${SRC_H}`,
    '-quality', '92',
    path.join(outDir, 'art.jpg'),
  ]);
  execFileSync('convert', [
    page.src,
    '-resize', '360x480^',
    '-gravity', 'center',
    '-extent', '360x480',
    '-quality', '84',
    path.join(outDir, 'thumb.webp'),
  ]);

  console.log(
    `BAKED ${page.id} [${page.tier}]: ${regions.length} regions, ${palette.length} colors, gap=${zeroPct.toFixed(2)}%, minR=${Math.min(...regions.map((r) => r.inscribedRadius))}`
  );
}

(async () => {
  // 1. Prepare clean full-bleed source artwork in src/assets/cbn/
  // Crop 5.5% border off spider_mossy_twig_leap so the illustration is edge-to-edge
  execFileSync('convert', [
    'src/assets/images/spider_mossy_twig_leap_1796418609263.jpg',
    '-gravity', 'center',
    '-crop', '88%x89%+0+0',
    '+repage',
    '-resize', `${SRC_W}x${SRC_H}^`,
    '-gravity', 'center',
    '-extent', `${SRC_W}x${SRC_H}`,
    '-quality', '94',
    'src/assets/cbn/cbn_spider_mossy_twig.jpg',
  ]);

  // Crop slight bottom-right paper slant off terrarium so full-bleed glass jar fills frame
  execFileSync('convert', [
    'src/assets/images/spider_fern_terrarium_climb_1796418610571.jpg',
    '-gravity', 'center',
    '-crop', '92%x94%+0-8',
    '+repage',
    '-resize', `${SRC_W}x${SRC_H}^`,
    '-gravity', 'center',
    '-extent', `${SRC_W}x${SRC_H}`,
    '-quality', '94',
    'src/assets/cbn/cbn_spider_fern_terrarium.jpg',
  ]);

  // Copy dewdrop crown spider full-bleed
  execFileSync('convert', [
    'src/assets/images/spider_dewy_leaf_crown_1796418613101.jpg',
    '-resize', `${SRC_W}x${SRC_H}^`,
    '-gravity', 'center',
    '-extent', `${SRC_W}x${SRC_H}`,
    '-quality', '94',
    'src/assets/cbn/cbn_spider_dewy_leaf.jpg',
  ]);

  // Copy spotless upside-down daisy spider full-bleed
  execFileSync('convert', [
    'src/assets/images/spider_daisy_clean_1796418806570.jpg',
    '-resize', `${SRC_W}x${SRC_H}^`,
    '-gravity', 'center',
    '-extent', `${SRC_W}x${SRC_H}`,
    '-quality', '94',
    'src/assets/cbn/cbn_spider_daisy_petal.jpg',
  ]);

  // 2. Bake updated daisy spider CBN puzzle (or all 4 when --all is passed)
  const targets = process.argv.includes('--all')
    ? [
        { id: 'cbn-spider-mossy-twig', src: 'src/assets/cbn/cbn_spider_mossy_twig.jpg', tier: 'Detailed' },
        { id: 'cbn-spider-fern-terrarium', src: 'src/assets/cbn/cbn_spider_fern_terrarium.jpg', tier: 'Masterpiece' },
        { id: 'cbn-spider-dewy-leaf', src: 'src/assets/cbn/cbn_spider_dewy_leaf.jpg', tier: 'Detailed' },
        { id: 'cbn-spider-daisy-petal', src: 'src/assets/cbn/cbn_spider_daisy_petal.jpg', tier: 'Detailed' },
      ]
    : [{ id: 'cbn-spider-daisy-petal', src: 'src/assets/cbn/cbn_spider_daisy_petal.jpg', tier: 'Detailed' }];
  for (const t of targets) {
    await bakeSinglePage(t);
  }
})();
