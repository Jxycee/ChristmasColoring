import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const { vectorizeRawSync, ColorMode, Hierarchical, PathSimplifyMode } = require('@neplex/vectorizer');
const { PNG } = require('pngjs');

const SRC_W = 896;
const SRC_H = 1200;
const W = 1792;
const H = 2400;
const TOTAL = W * H;

const TIER_CONFIG = {
  Cozy: { minArea: 430, minR: 8.6, maxRegions: 235, minPalette: 15, maxPalette: 20, layerDiff: 28, median: 5 },
  Detailed: { minArea: 260, minR: 7.2, maxRegions: 365, minPalette: 18, maxPalette: 24, layerDiff: 22, median: 3 },
  Masterpiece: { minArea: 205, minR: 6.4, maxRegions: 520, minPalette: 20, maxPalette: 28, layerDiff: 18, median: 3 },
};

const CORE_PAGES = [
  { id: 'cbn-cozy-fireplace-scene', title: 'Cozy Fireplace & Cat', category: 'Cozy Winter', src: 'src/assets/cbn/cbn_cozy_fireplace.jpg', tier: 'Detailed' },
  { id: 'cbn-gingerbread-bakery-scene', title: 'Gingerbread Bakery', category: 'Holiday Baking', src: 'src/assets/cbn/cbn_gingerbread_bakery.jpg', tier: 'Masterpiece' },
  { id: 'cbn-dachshund-sled-scene', title: 'Dachshund Winter Sled', category: 'Weenie Dogs', src: 'src/assets/cbn/cbn_dachshund_sled.jpg', tier: 'Cozy' },
  { id: 'cbn-snowglobe-express-scene', title: 'Snowglobe Winter Express', category: 'Christmas', src: 'src/assets/cbn/cbn_snowglobe_express.jpg', tier: 'Detailed' },
  { id: 'cbn-hot-cocoa-bar-scene', title: 'Hot Cocoa & Marshmallows', category: 'Cozy Winter', src: 'src/assets/cbn/cbn_cocoa_bar.jpg', tier: 'Cozy' },
  { id: 'cbn-stock-burrito-weenie', title: 'Burrito Blanket Weenie', category: 'Weenie Dogs', src: 'src/assets/cbn/ref_weenie_burrito.jpg', tier: 'Masterpiece' },
  { id: 'cbn-stock-teacup-hamster', title: 'Teacup Hamster Nap', category: 'Cozy Hamsters', src: 'src/assets/cbn/ref_hamster_teacup.jpg', tier: 'Masterpiece' },
  { id: 'cbn-stock-cookie-table', title: 'Holiday Cookie Decorating', category: 'Holiday Baking', src: 'src/assets/cbn/ref_bake_cookies.jpg', tier: 'Masterpiece' },
  { id: 'cbn-stock-fall-cafe', title: 'Autumn Corner Cafe', category: '2000s Fall', src: 'src/assets/cbn/ref_fall_cafe.jpg', tier: 'Detailed' },
  { id: 'cbn-stock-pumpkin-carving', title: 'Porch Pumpkin Carving', category: '2000s Halloween', src: 'src/assets/cbn/ref_pumpkin_carving.jpg', tier: 'Detailed' },
];

async function loadAllPages() {
  const pages = [...CORE_PAGES];
  const seen = new Set(pages.map((p) => p.id));
  for (const manifestName of ['stock_cbn_manifest.json', 'track_a_manifest.json']) {
    const manifestPath = path.join('src', 'assets', 'cbn', manifestName);
    try {
      const raw = await fs.readFile(manifestPath, 'utf8');
      const items = JSON.parse(raw);
      for (const item of items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        pages.push({
          id: item.id,
          title: item.title,
          category: item.category,
          src: path.join('src', 'assets', 'cbn', item.artFile),
          tier: item.tier || 'Detailed',
        });
      }
    } catch {
      // optional manifest
    }
  }
  return pages;
}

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

function computeDistanceToBoundary(targetMap) {
  const dist = new Float32Array(TOTAL);
  const INF = 1e6;
  for (let i = 0; i < TOTAL; i++) {
    const r = targetMap[i];
    if (r <= 0) {
      dist[i] = 0;
      continue;
    }
    const x = i % W;
    const y = (i - x) / W;
    if (
      x === 0 ||
      x === W - 1 ||
      y === 0 ||
      y === H - 1 ||
      targetMap[i - 1] !== r ||
      targetMap[i + 1] !== r ||
      targetMap[i - W] !== r ||
      targetMap[i + W] !== r
    ) {
      dist[i] = 1;
    } else {
      dist[i] = INF;
    }
  }

  for (let y = 1; y < H - 1; y++) {
    const row = y * W;
    for (let x = 1; x < W - 1; x++) {
      const i = row + x;
      if (dist[i] <= 1) continue;
      const r = targetMap[i];
      let d = dist[i];
      if (targetMap[i - 1] === r) d = Math.min(d, dist[i - 1] + 1);
      if (targetMap[i - W] === r) d = Math.min(d, dist[i - W] + 1);
      if (targetMap[i - W - 1] === r) d = Math.min(d, dist[i - W - 1] + 1.414);
      if (targetMap[i - W + 1] === r) d = Math.min(d, dist[i - W + 1] + 1.414);
      dist[i] = d;
    }
  }

  for (let y = H - 2; y >= 1; y--) {
    const row = y * W;
    for (let x = W - 2; x >= 1; x--) {
      const i = row + x;
      if (dist[i] <= 1) continue;
      const r = targetMap[i];
      let d = dist[i];
      if (targetMap[i + 1] === r) d = Math.min(d, dist[i + 1] + 1);
      if (targetMap[i + W] === r) d = Math.min(d, dist[i + W] + 1);
      if (targetMap[i + W - 1] === r) d = Math.min(d, dist[i + W - 1] + 1.414);
      if (targetMap[i + W + 1] === r) d = Math.min(d, dist[i + W + 1] + 1.414);
      dist[i] = d;
    }
  }
  return dist;
}

function labelConnectedComponents(idMap) {
  const out = new Int32Array(TOTAL);
  const queue = new Int32Array(TOTAL);
  const comps = [];

  for (let start = 0; start < TOTAL; start++) {
    const srcVal = idMap[start];
    if (srcVal <= 0 || out[start] !== 0) continue;

    const newId = comps.length + 1;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = start;
    out[start] = newId;

    let minX = W;
    let minY = H;
    let maxX = 0;
    let maxY = 0;

    while (qHead < qTail) {
      const cur = queue[qHead++];
      const x = cur % W;
      const y = (cur - x) / W;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0 && idMap[cur - 1] === srcVal && out[cur - 1] === 0) {
        out[cur - 1] = newId;
        queue[qTail++] = cur - 1;
      }
      if (x < W - 1 && idMap[cur + 1] === srcVal && out[cur + 1] === 0) {
        out[cur + 1] = newId;
        queue[qTail++] = cur + 1;
      }
      if (y > 0 && idMap[cur - W] === srcVal && out[cur - W] === 0) {
        out[cur - W] = newId;
        queue[qTail++] = cur - W;
      }
      if (y < H - 1 && idMap[cur + W] === srcVal && out[cur + W] === 0) {
        out[cur + W] = newId;
        queue[qTail++] = cur + W;
      }
    }

    comps.push({
      id: newId,
      area: qTail,
      minX,
      minY,
      maxX,
      maxY,
      pixels: queue.slice(0, qTail),
    });
  }

  return { labeled: out, comps };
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

async function bakePage(page) {
  const cfg = TIER_CONFIG[page.tier];

  const { data: artRaw } = await sharp(page.src)
    .resize(W, H, { fit: 'contain', kernel: sharp.kernel.lanczos3, background: { r: 250, g: 249, b: 247, alpha: 1 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data: smoothRaw } = await sharp(page.src)
    .resize(SRC_W, SRC_H, { fit: 'contain', background: { r: 250, g: 249, b: 247, alpha: 1 } })
    .median(cfg.median)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const svg = vectorizeRawSync(
    smoothRaw,
    { width: SRC_W, height: SRC_H },
    {
      colorMode: ColorMode.Color,
      hierarchical: Hierarchical.Cutout,
      filterSpeckle: 26,
      colorPrecision: 5,
      layerDifference: cfg.layerDiff,
      mode: PathSimplifyMode.Spline,
      cornerThreshold: 60,
      lengthThreshold: 4,
      maxIterations: 10,
      spliceThreshold: 45,
      pathPrecision: 2,
    }
  );

  let rawPathId = 0;
  const idSvg = svg
    .replace(
      /<svg[^>]*>/,
      `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${SRC_W} ${SRC_H}" shape-rendering="crispEdges">`
    )
    .replace(/fill="#([0-9a-fA-F]{6})"/g, () => {
      rawPathId++;
      const r = rawPathId & 0xff;
      const g = (rawPathId >> 8) & 0xff;
      return `fill="rgb(${r},${g},0)"`;
    });

  const { data: svgBuf } = await sharp(Buffer.from(idSvg))
    .resize(W, H)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rawMap = new Int32Array(TOTAL);
  for (let i = 0, p = 0; i < TOTAL; i++, p += 4) {
    rawMap[i] = svgBuf[p] + (svgBuf[p + 1] << 8);
  }

  for (let pass = 0; pass < 4; pass++) {
    for (let y = 1; y < H - 1; y++) {
      const row = y * W;
      for (let x = 1; x < W - 1; x++) {
        const i = row + x;
        if (rawMap[i] !== 0) continue;
        const p = i * 4;
        const lum = 0.299 * artRaw[p] + 0.587 * artRaw[p + 1] + 0.114 * artRaw[p + 2];
        if (lum < 62) continue;
        if (rawMap[i - 1] > 0) rawMap[i] = rawMap[i - 1];
        else if (rawMap[i + 1] > 0) rawMap[i] = rawMap[i + 1];
        else if (rawMap[i - W] > 0) rawMap[i] = rawMap[i - W];
        else if (rawMap[i + W] > 0) rawMap[i] = rawMap[i + W];
      }
    }
  }

  let { labeled, comps } = labelConnectedComponents(rawMap);
  let dt = computeDistanceToBoundary(labeled);

  const compInfo = new Map();
  for (const c of comps) {
    let sr = 0, sg = 0, sb = 0, maxR = 0, thickCount = 0;
    for (let k = 0; k < c.pixels.length; k++) {
      const idx = c.pixels[k];
      const p = idx * 4;
      sr += artRaw[p];
      sg += artRaw[p + 1];
      sb += artRaw[p + 2];
      const d = dt[idx];
      if (d > maxR) maxR = d;
      if (d >= 4.2) thickCount++;
    }
    const r = sr / c.area;
    const g = sg / c.area;
    const b = sb / c.area;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const isInkRibbon = lum < 64 && chroma < 38 && maxR < 8.5;
    const plumpFraction = thickCount / Math.max(1, c.area);
    compInfo.set(c.id, { rgb: [r, g, b], lab: rgbToLab(r, g, b), maxR, plumpFraction, isInkRibbon });
    if (isInkRibbon) {
      for (let k = 0; k < c.pixels.length; k++) labeled[c.pixels[k]] = 0;
    }
  }

  let minArea = cfg.minArea;
  let minR = cfg.minR;
  const countPlump = (a, r) => {
    let cnt = 0;
    for (const c of comps) {
      const info = compInfo.get(c.id);
      if (!info.isInkRibbon && c.area >= a && info.maxR >= r && info.plumpFraction >= 0.14) cnt++;
    }
    return cnt;
  };
  while (countPlump(minArea, minR) > cfg.maxRegions && minArea < 900) {
    minArea = Math.round(minArea * 1.2);
    minR = +(minR + 0.6).toFixed(1);
  }

  const keptIds = new Set();
  for (const c of comps) {
    const info = compInfo.get(c.id);
    if (!info.isInkRibbon && c.area >= minArea && info.maxR >= minR && info.plumpFraction >= 0.14) {
      keptIds.add(c.id);
    }
  }

  const smallComps = comps.filter((c) => !compInfo.get(c.id).isInkRibbon && !keptIds.has(c.id));
  for (const c of smallComps) {
    for (let k = 0; k < c.pixels.length; k++) labeled[c.pixels[k]] = 0;
  }

  for (const c of smallComps) {
    const cLab = compInfo.get(c.id).lab;
    const votes = new Map();
    const step = Math.max(1, Math.floor(c.pixels.length / 40));
    for (let k = 0; k < c.pixels.length; k += step) {
      const idx = c.pixels[k];
      const x = idx % W;
      const y = (idx - x) / W;
      for (const [ox, oy] of [
        [-3, 0], [3, 0], [0, -3], [0, 3],
        [-7, 0], [7, 0], [0, -7], [0, 7],
        [-12, 0], [12, 0], [0, -12], [0, 12],
      ]) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
          const nb = labeled[ny * W + nx];
          if (nb > 0 && keptIds.has(nb)) {
            votes.set(nb, (votes.get(nb) ?? 0) + 1);
          }
        }
      }
    }

    let bestNb = 0;
    let bestScore = -Infinity;
    for (const [nb, vCount] of votes.entries()) {
      const nLab = compInfo.get(nb).lab;
      const dLab = Math.sqrt(labDistSq(cLab, nLab));
      const score = vCount * 8 - dLab * 2.8;
      if (score > bestScore) {
        bestScore = score;
        bestNb = nb;
      }
    }
    if (bestNb > 0) {
      for (let k = 0; k < c.pixels.length; k++) labeled[c.pixels[k]] = bestNb;
    }
  }

  // Dilate kept shapes gently into thick dark seams leaving clean 1-2px frontier gaps
  for (let pass = 0; pass < 4; pass++) {
    const next = new Int32Array(labeled);
    for (let y = 1; y < H - 1; y++) {
      const row = y * W;
      for (let x = 1; x < W - 1; x++) {
        const i = row + x;
        if (labeled[i] !== 0) continue;
        let a = 0;
        let conflict = false;
        const nbs = [labeled[i - 1], labeled[i + 1], labeled[i - W], labeled[i + W]];
        for (const n of nbs) {
          if (n > 0) {
            if (a === 0) a = n;
            else if (a !== n) conflict = true;
          }
        }
        if (a > 0 && !conflict) {
          next[i] = a;
        }
      }
    }
    labeled = next;
  }

  const { labeled: cleanLabeled, comps: finalComps } = labelConnectedComponents(labeled);
  const keptFinal = new Set();
  for (const c of finalComps) {
    if (c.area >= Math.max(160, Math.round(minArea * 0.65))) keptFinal.add(c.id);
    else {
      for (let k = 0; k < c.pixels.length; k++) cleanLabeled[c.pixels[k]] = 0;
    }
  }
  for (const c of finalComps) {
    if (keptFinal.has(c.id)) continue;
    let fallbackNb = 0;
    for (let k = 0; k < c.pixels.length && !fallbackNb; k++) {
      const idx = c.pixels[k];
      const x = idx % W;
      const y = (idx - x) / W;
      for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-5, 0], [5, 0], [0, -5], [0, 5]]) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
          const cand = cleanLabeled[ny * W + nx];
          if (cand > 0 && keptFinal.has(cand)) {
            fallbackNb = cand;
            break;
          }
        }
      }
    }
    if (fallbackNb > 0) {
      for (let k = 0; k < c.pixels.length; k++) cleanLabeled[c.pixels[k]] = fallbackNb;
    }
  }

  const finalMap = new Int32Array(TOTAL);
  const remap = new Map();
  let nextId = 0;
  for (let i = 0; i < TOTAL; i++) {
    const vId = cleanLabeled[i];
    if (vId <= 0) continue;
    let m = remap.get(vId);
    if (!m) {
      m = ++nextId;
      remap.set(vId, m);
    }
    finalMap[i] = m;
  }
  for (let x = 0; x < W; x++) {
    finalMap[x] = 0;
    finalMap[(H - 1) * W + x] = 0;
  }
  for (let y = 0; y < H; y++) {
    finalMap[y * W] = 0;
    finalMap[y * W + W - 1] = 0;
  }

  const finalDt = computeDistanceToBoundary(finalMap);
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
        const p = i * 4;
        st.sumR += artRaw[p];
        st.sumG += artRaw[p + 1];
        st.sumB += artRaw[p + 2];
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
    const p = (s.labelY * W + s.labelX) * 4;
    return [artRaw[p], artRaw[p + 1], artRaw[p + 2]];
  });
  const regLab = regRgb.map(([r, g, b]) => rgbToLab(r, g, b));

  const k = Math.max(cfg.minPalette, Math.min(cfg.maxPalette, Math.round(validRegions.length / 10)));
  const centroidsLab = [];
  let maxAreaIdx = 0;
  for (let i = 1; i < validRegions.length; i++) {
    if (validRegions[i].areaPx > validRegions[maxAreaIdx].areaPx) maxAreaIdx = i;
  }
  centroidsLab.push([...regLab[maxAreaIdx]]);

  while (centroidsLab.length < k && centroidsLab.length < validRegions.length) {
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

  for (let a = 0; a < centroidsLab.length; a++) {
    for (let b = a + 1; b < centroidsLab.length; b++) {
      if (labDistSq(centroidsLab[a], centroidsLab[b]) < 8.0 * 8.0) {
        for (let i = 0; i < validRegions.length; i++) {
          if (assign[i] === b) assign[i] = a;
        }
      }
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
  // Ensure every final swatch pair is >= 20 RGB apart so players never confuse swatches
  let merged = true;
  while (merged && swatches.length > 10) {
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

  const outDir = path.join('public', 'assets', 'cbn', page.id);
  await fs.mkdir(outDir, { recursive: true });

  const png = new PNG({ width: W, height: H, colorType: 6 });
  for (let i = 0, p = 0; i < TOTAL; i++, p += 4) {
    const id = finalMap[i];
    png.data[p] = id & 0xff;
    png.data[p + 1] = (id >> 8) & 0xff;
    png.data[p + 2] = 0;
    png.data[p + 3] = 255;
  }
  await fs.writeFile(path.join(outDir, 'idmap.png'), PNG.sync.write(png));
  await fs.writeFile(
    path.join(outDir, 'meta.json'),
    JSON.stringify({ width: W, height: H, tier: page.tier, palette, regions })
  );
  await sharp(page.src).resize(SRC_W, SRC_H, { fit: 'cover' }).jpeg({ quality: 92, mozjpeg: true }).toFile(path.join(outDir, 'art.jpg'));
  await sharp(page.src).resize(360, 480, { fit: 'cover' }).webp({ quality: 82 }).toFile(path.join(outDir, 'thumb.webp'));

  console.log(
    `${page.id} [${page.tier}]: ${regions.length} regions, ${palette.length} colors, minR=${Math.min(...regions.map((r) => r.inscribedRadius))}`
  );
}

async function exists(p) {
  try { await fs.access(p); return true; } catch { return false; }
}

(async () => {
  const onlyMissing = process.argv.includes('--only-missing');
  const onlyWarns = process.argv.includes('--only-warns');
  let warnIds = null;
  if (onlyWarns) {
    try {
      const report = JSON.parse(await fs.readFile(path.join('.scratch-qa', 'cbn-qa-report.json'), 'utf8'));
      warnIds = new Set((report.puzzles || []).filter((p) => p.status !== 'PASS').map((p) => p.id));
    } catch {
      warnIds = null;
    }
  }
  const pages = await loadAllPages();
  for (const page of pages) {
    if (warnIds && !warnIds.has(page.id)) continue;
    const outDir = path.join('public', 'assets', 'cbn', page.id);
    const hasCore = (await exists(path.join(outDir, 'idmap.png'))) && (await exists(path.join(outDir, 'meta.json')));
    if (onlyMissing && hasCore) {
      if (!(await exists(path.join(outDir, 'art.jpg')))) {
        await fs.mkdir(outDir, { recursive: true });
        await sharp(page.src).resize(SRC_W, SRC_H, { fit: 'cover' }).jpeg({ quality: 92, mozjpeg: true }).toFile(path.join(outDir, 'art.jpg'));
      }
      if (!(await exists(path.join(outDir, 'thumb.webp')))) {
        await fs.mkdir(outDir, { recursive: true });
        await sharp(page.src).resize(360, 480, { fit: 'cover' }).webp({ quality: 82 }).toFile(path.join(outDir, 'thumb.webp'));
      }
      continue;
    }
    await bakePage(page);
  }
})();
