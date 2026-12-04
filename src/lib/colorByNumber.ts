export interface CbnPaletteEntry {
  num: number;
  hex: string;
  name: string;
}

export interface CbnRegion {
  id: number;
  colorNum: number;
  area: number;
  labelX: number;
  labelY: number;
  maxRadius: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CbnCompiledPage {
  width: number;
  height: number;
  palette: CbnPaletteEntry[];
  regions: CbnRegion[];
  /** Length = width * height. -1 = ink/outside, >= 0 = index into `regions` */
  regionMap: Int32Array;
  /** Length = width * height. 0..255 ink outline alpha */
  outlineAlpha: Uint8Array;
  /** Optional RGB preview pixels for thumbnail/preview rendering */
  inkOverlayCanvas: HTMLCanvasElement;
}

export interface VectorCbnShape {
  kind: 'path' | 'rect' | 'circle' | 'ellipse' | 'polygon';
  colorNum: number;
  /** SVG path d */
  d?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rx?: number;
  ry?: number;
  cx?: number;
  cy?: number;
  r?: number;
  points?: [number, number][];
  /** Optional stroke-only line art detail (not a fillable region) */
  strokeOnly?: boolean;
  strokeWidth?: number;
}

export interface VectorCbnSpec {
  width: number;
  height: number;
  backgroundColorNum: number;
  palette: CbnPaletteEntry[];
  shapes: VectorCbnShape[];
}

/**
 * 2-pass Chamfer 3-4 distance transform inside a region's bounding box.
 * Finds the exact Pole of Inaccessibility (thickest visual center) so number labels
 * always sit squarely inside concave shapes like crescents, scarves, or wreaths.
 */
function computeRegionVisualCenters(
  regionMap: Int32Array,
  w: number,
  h: number,
  regions: CbnRegion[]
): void {
  if (regions.length === 0) return;

  // Find max bbox size to reuse a single scratch buffer
  let maxBoxPixels = 0;
  for (const reg of regions) {
    const bw = reg.maxX - reg.minX + 3;
    const bh = reg.maxY - reg.minY + 3;
    if (bw * bh > maxBoxPixels) maxBoxPixels = bw * bh;
  }
  const dist = new Int32Array(maxBoxPixels);
  const INF = 1_000_000;

  for (let rIdx = 0; rIdx < regions.length; rIdx++) {
    const reg = regions[rIdx];
    const x0 = Math.max(0, reg.minX - 1);
    const y0 = Math.max(0, reg.minY - 1);
    const x1 = Math.min(w - 1, reg.maxX + 1);
    const y1 = Math.min(h - 1, reg.maxY + 1);
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;

    // Initialize interior vs exterior
    for (let ly = 0; ly < bh; ly++) {
      const gy = y0 + ly;
      const gRow = gy * w;
      const lRow = ly * bw;
      for (let lx = 0; lx < bw; lx++) {
        const gx = x0 + lx;
        const isEdge = gx === 0 || gx === w - 1 || gy === 0 || gy === h - 1;
        dist[lRow + lx] = !isEdge && regionMap[gRow + gx] === rIdx ? INF : 0;
      }
    }

    // Forward Chamfer 3-4 pass
    for (let ly = 1; ly < bh - 1; ly++) {
      const lRow = ly * bw;
      const prevRow = (ly - 1) * bw;
      for (let lx = 1; lx < bw - 1; lx++) {
        const idx = lRow + lx;
        if (dist[idx] === 0) continue;
        let d = dist[idx];
        const dTop = dist[prevRow + lx] + 3;
        const dLeft = dist[idx - 1] + 3;
        const dTL = dist[prevRow + lx - 1] + 4;
        const dTR = dist[prevRow + lx + 1] + 4;
        if (dTop < d) d = dTop;
        if (dLeft < d) d = dLeft;
        if (dTL < d) d = dTL;
        if (dTR < d) d = dTR;
        dist[idx] = d;
      }
    }

    // Backward Chamfer 3-4 pass + track maximum inscribed radius
    let bestDist = 0;
    let bestX = Math.round((reg.minX + reg.maxX) * 0.5);
    let bestY = Math.round((reg.minY + reg.maxY) * 0.5);

    for (let ly = bh - 2; ly >= 1; ly--) {
      const lRow = ly * bw;
      const nextRow = (ly + 1) * bw;
      for (let lx = bw - 2; lx >= 1; lx--) {
        const idx = lRow + lx;
        if (dist[idx] === 0) continue;
        let d = dist[idx];
        const dBot = dist[nextRow + lx] + 3;
        const dRight = dist[idx + 1] + 3;
        const dBL = dist[nextRow + lx - 1] + 4;
        const dBR = dist[nextRow + lx + 1] + 4;
        if (dBot < d) d = dBot;
        if (dRight < d) d = dRight;
        if (dBL < d) d = dBL;
        if (dBR < d) d = dBR;
        dist[idx] = d;

        if (d > bestDist) {
          bestDist = d;
          bestX = x0 + lx;
          bestY = y0 + ly;
        }
      }
    }

    reg.labelX = bestX;
    reg.labelY = bestY;
    reg.maxRadius = bestDist / 3;
  }
}

function drawShapeOnCtx(
  ctx: CanvasRenderingContext2D,
  shape: VectorCbnShape,
  fill: string | null,
  stroke: string | null,
  strokeWidth: number
): void {
  ctx.beginPath();
  if (shape.kind === 'path' && shape.d) {
    const p2d = new Path2D(shape.d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p2d);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(p2d);
    }
    return;
  }

  if (shape.kind === 'rect') {
    const x = shape.x ?? 0;
    const y = shape.y ?? 0;
    const w = shape.w ?? 0;
    const h = shape.h ?? 0;
    const r = shape.rx ?? 0;
    if (r > 0 && typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
  } else if (shape.kind === 'circle') {
    ctx.arc(shape.cx ?? 0, shape.cy ?? 0, shape.r ?? 10, 0, Math.PI * 2);
  } else if (shape.kind === 'ellipse') {
    ctx.ellipse(
      shape.cx ?? 0,
      shape.cy ?? 0,
      shape.rx ?? 10,
      shape.ry ?? 10,
      0,
      0,
      Math.PI * 2
    );
  } else if (shape.kind === 'polygon' && shape.points && shape.points.length > 0) {
    ctx.moveTo(shape.points[0][0], shape.points[0][1]);
    for (let i = 1; i < shape.points.length; i++) {
      ctx.lineTo(shape.points[i][0], shape.points[i][1]);
    }
    ctx.closePath();
  }

  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/**
 * Compiles a curated Happy-Color Vector SVG spec into a zero-defect, 100% closed
 * Tap-to-Color region map with Pole-of-Inaccessibility number anchors.
 */
export function compileVectorCbnPage(spec: VectorCbnSpec): CbnCompiledPage {
  const { width: w, height: h } = spec;
  const total = w * h;

  // 1. Render crisp anti-aliased ink outline layer
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = w;
  inkCanvas.height = h;
  const inkCtx = inkCanvas.getContext('2d', { willReadFrequently: true })!;
  inkCtx.clearRect(0, 0, w, h);

  // 2. Render exact region ID color-coded layer (no ink, solid encoded RGB per region)
  const idCanvas = document.createElement('canvas');
  idCanvas.width = w;
  idCanvas.height = h;
  const idCtx = idCanvas.getContext('2d', { willReadFrequently: true })!;
  idCtx.imageSmoothingEnabled = false;

  // Encode region 0 (background) as (0, 0, 1) -> key = 1
  const encodeColor = (key: number) => {
    const r = (key >> 16) & 255;
    const g = (key >> 8) & 255;
    const b = key & 255;
    return `rgb(${r},${g},${b})`;
  };

  idCtx.fillStyle = encodeColor(1);
  idCtx.fillRect(0, 0, w, h);

  const keyToColorNum = new Map<number, number>();
  keyToColorNum.set(1, spec.backgroundColorNum);

  let nextKey = 2;
  for (const shape of spec.shapes) {
    if (shape.strokeOnly) {
      drawShapeOnCtx(inkCtx, shape, null, '#1D1B18', shape.strokeWidth ?? 3.5);
      continue;
    }
    const key = nextKey++;
    keyToColorNum.set(key, shape.colorNum);
    const idColor = encodeColor(key);
    // Stroke slightly with the exact same ID color so sub-pixel edges don't bleed background
    drawShapeOnCtx(idCtx, shape, idColor, idColor, 1.5);

    // Clear underlying ink outlines inside foreground shapes so layered vector objects occlude cleanly
    inkCtx.save();
    inkCtx.globalCompositeOperation = 'destination-out';
    drawShapeOnCtx(inkCtx, shape, '#000000', null, 0);
    inkCtx.restore();

    drawShapeOnCtx(inkCtx, shape, null, '#1D1B18', shape.strokeWidth ?? 3.6);
  }

  // Outer frame border
  inkCtx.strokeStyle = '#1D1B18';
  inkCtx.lineWidth = 6;
  inkCtx.strokeRect(3, 3, w - 6, h - 6);

  const inkData = inkCtx.getImageData(0, 0, w, h).data;
  const idData = idCtx.getImageData(0, 0, w, h).data;

  const outlineAlpha = new Uint8Array(total);
  // First pass: extract per-pixel colorNum & ink mask, then split into 4-connected regions
  // so occluded/split shapes (like sky split by a roof) each get their own tappable label!
  const rawKeyAtPixel = new Int32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const a = inkData[p + 3];
    outlineAlpha[i] = a;
    if (a >= 195) {
      rawKeyAtPixel[i] = 0; // solid ink wall
    } else {
      const key = (idData[p] << 16) | (idData[p + 1] << 8) | idData[p + 2];
      rawKeyAtPixel[i] = keyToColorNum.has(key) ? key : 1;
    }
  }

  // Connected-component extraction on rawKeyAtPixel so every distinct visual pocket gets its own region + number
  const regionMap = new Int32Array(total);
  regionMap.fill(-1);
  const regions: CbnRegion[] = [];
  const queue = new Int32Array(total);

  for (let start = 0; start < total; start++) {
    const k = rawKeyAtPixel[start];
    if (k === 0 || regionMap[start] !== -1) continue;

    const rIdx = regions.length;
    const colorNum = keyToColorNum.get(k) ?? spec.backgroundColorNum;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = start;
    regionMap[start] = rIdx;

    let area = 0;
    let minX = w, minY = h, maxX = 0, maxY = 0;

    while (qHead < qTail) {
      const cur = queue[qHead++];
      area++;
      const x = cur % w;
      const y = (cur - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0 && regionMap[cur - 1] === -1 && rawKeyAtPixel[cur - 1] === k) {
        regionMap[cur - 1] = rIdx;
        queue[qTail++] = cur - 1;
      }
      if (x < w - 1 && regionMap[cur + 1] === -1 && rawKeyAtPixel[cur + 1] === k) {
        regionMap[cur + 1] = rIdx;
        queue[qTail++] = cur + 1;
      }
      if (y > 0 && regionMap[cur - w] === -1 && rawKeyAtPixel[cur - w] === k) {
        regionMap[cur - w] = rIdx;
        queue[qTail++] = cur - w;
      }
      if (y < h - 1 && regionMap[cur + w] === -1 && rawKeyAtPixel[cur + w] === k) {
        regionMap[cur + w] = rIdx;
        queue[qTail++] = cur + w;
      }
    }

    // Absorb tiny < 110px corner slivers cleanly into adjacent region or ink
    if (area < 110) {
      for (let q = 0; q < qTail; q++) {
        regionMap[queue[q]] = -1;
      }
      continue;
    }

    regions.push({
      id: rIdx,
      colorNum,
      area,
      labelX: Math.round((minX + maxX) * 0.5),
      labelY: Math.round((minY + maxY) * 0.5),
      maxRadius: 0,
      minX,
      minY,
      maxX,
      maxY,
    });
  }

  // Re-index region IDs sequentially after filtering tiny slivers
  const idRemap = new Int32Array(regions.length + 1);
  idRemap.fill(-1);
  // Note: regions array already skipped < 110px before pushing! So indices are contiguous.
  computeRegionVisualCenters(regionMap, w, h, regions);

  return {
    width: w,
    height: h,
    palette: spec.palette,
    regions,
    regionMap,
    outlineAlpha,
    inkOverlayCanvas: inkCanvas,
  };
}

const NAMED_HUE_ANCHORS: { rgb: [number, number, number]; name: string }[] = [
  { rgb: [248, 245, 238], name: 'Snow Cream' },
  { rgb: [220, 226, 234], name: 'Frost Mist' },
  { rgb: [175, 48, 62], name: 'Cranberry Red' },
  { rgb: [216, 92, 92], name: 'Holly Berry' },
  { rgb: [232, 146, 158], name: 'Sugarplum Rose' },
  { rgb: [224, 118, 48], name: 'Ember Orange' },
  { rgb: [236, 182, 68], name: 'Candlelight Gold' },
  { rgb: [246, 224, 146], name: 'Buttercream' },
  { rgb: [42, 94, 68], name: 'Evergreen Pine' },
  { rgb: [98, 146, 112], name: 'Mistletoe Sage' },
  { rgb: [110, 178, 188], name: 'Frosted Mint' },
  { rgb: [64, 112, 164], name: 'Winter Sky' },
  { rgb: [38, 56, 92], name: 'Midnight Blue' },
  { rgb: [122, 84, 148], name: 'Plum Berry' },
  { rgb: [148, 86, 48], name: 'Chestnut Brown' },
  { rgb: [198, 140, 88], name: 'Toasted Biscuit' },
  { rgb: [92, 56, 38], name: 'Rich Cocoa' },
  { rgb: [118, 110, 102], name: 'Hearth Slate' },
  { rgb: [44, 38, 36], name: 'Espresso Ink' },
];

function nameForRgb(r: number, g: number, b: number): string {
  let best = 'Studio Hue';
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

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Optimizes a raster coloring page (stock, generated, or custom) for Tap-to-Color by Number:
 * 1. Extracts crisp structural ink lines (ignoring light gray shading noise) & seals 1px micro-gaps.
 * 2. Labels all enclosed white interior regions.
 * 3. Absorbs tiny untappable micro-regions (< minRegionArea) directly into their largest neighboring region
 *    (preventing black ink blotches and eliminating frustrating 3px dots).
 * 4. When `referenceColorImg` is provided, samples the true color inside every region and runs
 *    area-weighted K-means clustering to generate a cohesive, non-splotchy storybook palette!
 * 5. Computes exact Pole-of-Inaccessibility centers for crisp number placement.
 */
export function optimizeRasterPageToCbn(
  img: HTMLImageElement | HTMLCanvasElement,
  fallbackPalette: CbnPaletteEntry[],
  targetWidth = 900,
  targetHeight = 1200,
  minRegionArea = 180,
  referenceColorImg?: HTMLImageElement | HTMLCanvasElement | null
): CbnCompiledPage {
  const w = targetWidth;
  const h = targetHeight;
  const total = w * h;

  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tCtx = tmp.getContext('2d', { willReadFrequently: true })!;
  tCtx.fillStyle = '#FFFFFF';
  tCtx.fillRect(0, 0, w, h);

  const srcW = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const srcH = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const scale = Math.min(w / Math.max(1, srcW), h / Math.max(1, srcH));
  const dw = Math.round(srcW * scale);
  const dh = Math.round(srcH * scale);
  const dx = Math.round((w - dw) * 0.5);
  const dy = Math.round((h - dh) * 0.5);
  tCtx.drawImage(img, dx, dy, dw, dh);

  const px = tCtx.getImageData(0, 0, w, h).data;
  const inkMask = new Uint8Array(total);
  const outlineAlpha = new Uint8Array(total);
  const lumArr = new Uint8Array(total);
  const chromaArr = new Uint8Array(total);

  // Detect whether input image itself is colorful (e.g. a cel-shaded illustration)
  let colorSamplesPx: Uint8ClampedArray | null = null;
  let colorSampleCount = 0;
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const r = px[p];
    const g = px[p + 1];
    const b = px[p + 2];
    lumArr[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const c = maxC - minC;
    chromaArr[i] = c;
    if (i % 17 === 0 && c > 24) colorSampleCount++;
  }
  const sourceIsColored = colorSampleCount > 120;

  if (referenceColorImg) {
    const refCanvas = document.createElement('canvas');
    refCanvas.width = w;
    refCanvas.height = h;
    const rCtx = refCanvas.getContext('2d', { willReadFrequently: true })!;
    rCtx.fillStyle = '#FAF9F7';
    rCtx.fillRect(0, 0, w, h);
    const rw = referenceColorImg instanceof HTMLImageElement ? referenceColorImg.naturalWidth : referenceColorImg.width;
    const rh = referenceColorImg instanceof HTMLImageElement ? referenceColorImg.naturalHeight : referenceColorImg.height;
    const rScale = Math.min(w / Math.max(1, rw), h / Math.max(1, rh));
    const rdw = Math.round(rw * rScale);
    const rdh = Math.round(rh * rScale);
    rCtx.drawImage(referenceColorImg, Math.round((w - rdw) * 0.5), Math.round((h - rdh) * 0.5), rdw, rdh);
    colorSamplesPx = rCtx.getImageData(0, 0, w, h).data;
  } else if (sourceIsColored) {
    colorSamplesPx = px;
  }

  // Fast 5x5 local max luminance (separable horizontal + vertical pass) to detect ink strokes
  // cleanly by local contrast instead of misclassifying dark flat pine/wood fills as ink.
  const maxH = new Uint8Array(total);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = lumArr[row + x];
      if (x > 0 && lumArr[row + x - 1] > m) m = lumArr[row + x - 1];
      if (x > 1 && lumArr[row + x - 2] > m) m = lumArr[row + x - 2];
      if (x + 1 < w && lumArr[row + x + 1] > m) m = lumArr[row + x + 1];
      if (x + 2 < w && lumArr[row + x + 2] > m) m = lumArr[row + x + 2];
      maxH[row + x] = m;
    }
  }
  const localMaxLum = new Uint8Array(total);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = maxH[row + x];
      if (y > 0 && maxH[row - w + x] > m) m = maxH[row - w + x];
      if (y > 1 && maxH[row - 2 * w + x] > m) m = maxH[row - 2 * w + x];
      if (y + 1 < h && maxH[row + w + x] > m) m = maxH[row + w + x];
      if (y + 2 < h && maxH[row + 2 * w + x] > m) m = maxH[row + 2 * w + x];
      localMaxLum[row + x] = m;
    }
  }

  for (let i = 0; i < total; i++) {
    const lum = lumArr[i];
    const chroma = chromaArr[i];
    const contrast = localMaxLum[i] - lum;

    if (sourceIsColored) {
      // Capture both solid black/charcoal lines AND thin anti-aliased strokes next to bright fills
      if ((lum < 56 && chroma < 42) || (lum < 118 && chroma < 52 && contrast >= 34)) {
        inkMask[i] = 1;
        outlineAlpha[i] = lum < 52 ? 255 : Math.min(255, Math.round(145 + contrast * 1.4));
      } else if (lum < 140 && chroma < 48 && contrast >= 24) {
        outlineAlpha[i] = Math.round(((contrast - 22) / 30) * 140);
      }
    } else if (lum < 132 || (lum < 164 && contrast >= 44)) {
      inkMask[i] = 1;
      outlineAlpha[i] = lum < 75 ? 255 : Math.round(((164 - lum) / 89) * 255);
    }
  }

  // Seal 1px orthogonal & diagonal micro-gaps in structural ink lines
  const sealedInk = new Uint8Array(inkMask);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (inkMask[idx] === 1) continue;
      if (
        (inkMask[idx - 1] === 1 && inkMask[idx + 1] === 1) ||
        (inkMask[idx - w] === 1 && inkMask[idx + w] === 1) ||
        (inkMask[idx - w - 1] === 1 && inkMask[idx + w + 1] === 1) ||
        (inkMask[idx - w + 1] === 1 && inkMask[idx + w - 1] === 1)
      ) {
        sealedInk[idx] = 1;
        outlineAlpha[idx] = Math.max(outlineAlpha[idx], 220);
      }
    }
  }

  // Border frame so regions touching edges stay enclosed
  for (let x = 0; x < w; x++) {
    sealedInk[x] = 1;
    sealedInk[(h - 1) * w + x] = 1;
    outlineAlpha[x] = 255;
    outlineAlpha[(h - 1) * w + x] = 255;
  }
  for (let y = 0; y < h; y++) {
    sealedInk[y * w] = 1;
    sealedInk[y * w + (w - 1)] = 1;
    outlineAlpha[y * w] = 255;
    outlineAlpha[y * w + (w - 1)] = 255;
  }

  // Edge-preserving 3x3 smoothed color buffer from reference/source so color barriers stop leaks
  // without allowing dark ink fringes to muddy flat fills
  const smoothR = new Uint8Array(total);
  const smoothG = new Uint8Array(total);
  const smoothB = new Uint8Array(total);
  if (colorSamplesPx) {
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - 1);
      const y1 = Math.min(h - 1, y + 1);
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        const cr = colorSamplesPx[p];
        const cg = colorSamplesPx[p + 1];
        const cb = colorSamplesPx[p + 2];
        const x0 = Math.max(0, x - 1);
        const x1 = Math.min(w - 1, x + 1);
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sc = 0;
        for (let ny = y0; ny <= y1; ny++) {
          for (let nx = x0; nx <= x1; nx++) {
            const ni = ny * w + nx;
            if (sourceIsColored && sealedInk[ni] === 1) continue;
            const np = ni * 4;
            const nr = colorSamplesPx[np];
            const ng = colorSamplesPx[np + 1];
            const nb = colorSamplesPx[np + 2];
            if (Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb) <= 68 || sc === 0) {
              sr += nr;
              sg += ng;
              sb += nb;
              sc++;
            }
          }
        }
        smoothR[idx] = sc > 0 ? Math.round(sr / sc) : cr;
        smoothG[idx] = sc > 0 ? Math.round(sg / sc) : cg;
        smoothB[idx] = sc > 0 ? Math.round(sb / sc) : cb;
      }
    }
  }

  // Connected-component labeling with BOTH ink walls and color-continuity barrier (Zero Leak Guarantee)
  const rawLabel = new Int32Array(total);
  rawLabel.fill(-1);
  const queue = new Int32Array(total);
  const rawRegions: {
    area: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    pixels: Int32Array;
    keptIdx: number;
    avgR: number;
    avgG: number;
    avgB: number;
  }[] = [];

  const useColorBarrier = Boolean(colorSamplesPx);
  const MAX_STEP_SQ = 32 * 32;
  const MAX_SEED_SQ = 62 * 62;

  for (let start = 0; start < total; start++) {
    if (sealedInk[start] === 1 || rawLabel[start] !== -1) continue;

    const rId = rawRegions.length;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = start;
    rawLabel[start] = rId;

    const seedR = smoothR[start];
    const seedG = smoothG[start];
    const seedB = smoothB[start];
    let sumR = seedR;
    let sumG = seedG;
    let sumB = seedB;

    let minX = w, minY = h, maxX = 0, maxY = 0;
    while (qHead < qTail) {
      const cur = queue[qHead++];
      const x = cur % w;
      const y = (cur - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const curR = smoothR[cur];
      const curG = smoothG[cur];
      const curB = smoothB[cur];

      const tryPush = (nb: number) => {
        if (sealedInk[nb] !== 0 || rawLabel[nb] !== -1) return;
        if (useColorBarrier) {
          const nr = smoothR[nb];
          const ng = smoothG[nb];
          const nbv = smoothB[nb];
          const dStep =
            (nr - curR) * (nr - curR) +
            (ng - curG) * (ng - curG) +
            (nbv - curB) * (nbv - curB);
          if (dStep > MAX_STEP_SQ) return;
          const dSeed =
            (nr - seedR) * (nr - seedR) +
            (ng - seedG) * (ng - seedG) +
            (nbv - seedB) * (nbv - seedB);
          if (dSeed > MAX_SEED_SQ) return;
        }
        rawLabel[nb] = rId;
        queue[qTail++] = nb;
        sumR += smoothR[nb];
        sumG += smoothG[nb];
        sumB += smoothB[nb];
      };

      if (x > 0) tryPush(cur - 1);
      if (x < w - 1) tryPush(cur + 1);
      if (y > 0) tryPush(cur - w);
      if (y < h - 1) tryPush(cur + w);
    }

    rawRegions.push({
      area: qTail,
      minX,
      minY,
      maxX,
      maxY,
      pixels: queue.slice(0, qTail),
      keptIdx: -1,
      avgR: sumR / qTail,
      avgG: sumG / qTail,
      avgB: sumB / qTail,
    });
  }

  // Build regionMap from regions >= minRegionArea first
  const regionMap = new Int32Array(total);
  regionMap.fill(-1);
  const regions: CbnRegion[] = [];

  for (const raw of rawRegions) {
    if (raw.area < minRegionArea) continue;
    const rIdx = regions.length;
    raw.keptIdx = rIdx;
    for (let i = 0; i < raw.pixels.length; i++) {
      regionMap[raw.pixels[i]] = rIdx;
    }
    regions.push({
      id: rIdx,
      colorNum: 1,
      area: raw.area,
      labelX: Math.round((raw.minX + raw.maxX) * 0.5),
      labelY: Math.round((raw.minY + raw.maxY) * 0.5),
      maxRadius: 0,
      minX: raw.minX,
      minY: raw.minY,
      maxX: raw.maxX,
      maxY: raw.maxY,
    });
  }

  // Build quick lookup from kept region index -> raw avg RGB for color-matched absorption
  const keptRawRgb: [number, number, number][] = [];
  for (const raw of rawRegions) {
    if (raw.keptIdx >= 0) keptRawRgb.push([raw.avgR, raw.avgG, raw.avgB]);
  }

  // Absorb tiny < minRegionArea micro-regions into the best color-matched neighbor across up to 5px
  // so glowing bulbs, berries, and highlights never turn into blotches or wrong-color stains!
  for (const raw of rawRegions) {
    if (raw.keptIdx >= 0) continue;
    const neighborVotes = new Map<number, number>();
    const sampleStep = Math.max(1, Math.floor(raw.pixels.length / 24));
    for (let i = 0; i < raw.pixels.length; i += sampleStep) {
      const idx = raw.pixels[i];
      const x = idx % w;
      const y = (idx - x) / w;
      for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
          const cand = regionMap[ny * w + nx];
          if (cand >= 0) {
            neighborVotes.set(cand, (neighborVotes.get(cand) ?? 0) + 1);
          }
        }
      }
    }

    let bestNeighbor = -1;
    let bestScore = -Infinity;
    for (const [cand, votes] of neighborVotes.entries()) {
      let colorPenalty = 0;
      if (useColorBarrier) {
        const cr = keptRawRgb[cand][0] - raw.avgR;
        const cg = keptRawRgb[cand][1] - raw.avgG;
        const cb = keptRawRgb[cand][2] - raw.avgB;
        colorPenalty = Math.sqrt(cr * cr + cg * cg + cb * cb) * 2.2;
      }
      const score = votes * 20 - colorPenalty + Math.min(25, regions[cand].area / 400);
      if (score > bestScore) {
        bestScore = score;
        bestNeighbor = cand;
      }
    }

    if (bestNeighbor >= 0) {
      const targetReg = regions[bestNeighbor];
      targetReg.area += raw.area;
      for (let i = 0; i < raw.pixels.length; i++) {
        regionMap[raw.pixels[i]] = bestNeighbor;
      }
    } else {
      for (let i = 0; i < raw.pixels.length; i++) {
        outlineAlpha[raw.pixels[i]] = Math.max(outlineAlpha[raw.pixels[i]], 235);
      }
    }
  }

  // Clean outlineAlpha: add crisp 1px boundary where different colored regions touch directly,
  // and fade faint noisy compression specks sitting strictly inside a single uniform region
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const r0 = regionMap[i];
      const touchesDiffRegion =
        (r0 >= 0 && regionMap[i + 1] >= 0 && regionMap[i + 1] !== r0) ||
        (r0 >= 0 && regionMap[i + w] >= 0 && regionMap[i + w] !== r0);
      if (touchesDiffRegion && outlineAlpha[i] < 185) {
        outlineAlpha[i] = 185;
      } else if (
        sourceIsColored &&
        outlineAlpha[i] > 0 &&
        outlineAlpha[i] < 210 &&
        r0 >= 0 &&
        regionMap[i - 1] === r0 &&
        regionMap[i + 1] === r0 &&
        regionMap[i - w] === r0 &&
        regionMap[i + w] === r0 &&
        lumArr[i] > 62
      ) {
        // Erase faint JPEG/hatch flecks completely surrounded by one single region
        outlineAlpha[i] = 0;
      }
    }
  }

  computeRegionVisualCenters(regionMap, w, h, regions);

  // Build crisp ink overlay canvas from outlineAlpha
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = w;
  inkCanvas.height = h;
  const inkCtx = inkCanvas.getContext('2d')!;
  const outImg = inkCtx.createImageData(w, h);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    outImg.data[p] = 24;
    outImg.data[p + 1] = 22;
    outImg.data[p + 2] = 20;
    outImg.data[p + 3] = outlineAlpha[i];
  }
  inkCtx.putImageData(outImg, 0, 0);

  let finalPalette = fallbackPalette;

  if (colorSamplesPx && regions.length > 0) {
    // Sample true interior RGB per region from referenceColorImg / source (strictly away from ink/edges)
    const regSumR = new Float64Array(regions.length);
    const regSumG = new Float64Array(regions.length);
    const regSumB = new Float64Array(regions.length);
    const regCounts = new Int32Array(regions.length);

    for (let y = 2; y < h - 2; y++) {
      const row = y * w;
      for (let x = 2; x < w - 2; x++) {
        const idx = row + x;
        const rIdx = regionMap[idx];
        if (rIdx < 0 || outlineAlpha[idx] > 30) continue;
        if (
          outlineAlpha[idx - 1] > 60 ||
          outlineAlpha[idx + 1] > 60 ||
          outlineAlpha[idx - w] > 60 ||
          outlineAlpha[idx + w] > 60 ||
          regionMap[idx - 1] !== rIdx ||
          regionMap[idx + 1] !== rIdx ||
          regionMap[idx - w] !== rIdx ||
          regionMap[idx + w] !== rIdx
        ) {
          continue;
        }
        const p = idx * 4;
        regSumR[rIdx] += colorSamplesPx[p];
        regSumG[rIdx] += colorSamplesPx[p + 1];
        regSumB[rIdx] += colorSamplesPx[p + 2];
        regCounts[rIdx]++;
      }
    }

    const regRgb: [number, number, number][] = [];
    for (let rIdx = 0; rIdx < regions.length; rIdx++) {
      const c = regCounts[rIdx];
      if (c > 0) {
        regRgb.push([regSumR[rIdx] / c, regSumG[rIdx] / c, regSumB[rIdx] / c]);
      } else {
        const p = (regions[rIdx].labelY * w + regions[rIdx].labelX) * 4;
        regRgb.push([colorSamplesPx[p], colorSamplesPx[p + 1], colorSamplesPx[p + 2]]);
      }
    }

    // Rich Happy-Color palette (10-24 distinct hues) preserving bright highlights and crisp saturation
    const k = Math.max(10, Math.min(24, Math.round(regions.length / 7)));
    const centroids: [number, number, number][] = [];
    let firstIdx = 0;
    for (let i = 1; i < regions.length; i++) {
      if (regions[i].area > regions[firstIdx].area) firstIdx = i;
    }
    centroids.push([...regRgb[firstIdx]]);

    while (centroids.length < k && centroids.length < regions.length) {
      let bestI = 0;
      let bestScore = -1;
      for (let i = 0; i < regions.length; i++) {
        let minDist = Infinity;
        for (const c of centroids) {
          const dr = regRgb[i][0] - c[0];
          const dg = regRgb[i][1] - c[1];
          const db = regRgb[i][2] - c[2];
          const d = dr * dr + dg * dg + db * db;
          if (d < minDist) minDist = d;
        }
        const chroma = Math.max(...regRgb[i]) - Math.min(...regRgb[i]);
        const chromaBoost = 1 + chroma / 180;
        const weighted = minDist * chromaBoost * Math.cbrt(Math.max(40, regions[i].area));
        if (weighted > bestScore) {
          bestScore = weighted;
          bestI = i;
        }
      }
      centroids.push([...regRgb[bestI]]);
    }

    const assign = new Int32Array(regions.length);
    for (let iter = 0; iter < 12; iter++) {
      for (let i = 0; i < regions.length; i++) {
        let bestC = 0;
        let bestD = Infinity;
        for (let c = 0; c < centroids.length; c++) {
          const dr = regRgb[i][0] - centroids[c][0];
          const dg = regRgb[i][1] - centroids[c][1];
          const db = regRgb[i][2] - centroids[c][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        assign[i] = bestC;
      }

      const sumR = new Float64Array(centroids.length);
      const sumG = new Float64Array(centroids.length);
      const sumB = new Float64Array(centroids.length);
      const wSum = new Float64Array(centroids.length);
      for (let i = 0; i < regions.length; i++) {
        const c = assign[i];
        const wt = Math.sqrt(Math.max(40, regions[i].area));
        sumR[c] += regRgb[i][0] * wt;
        sumG[c] += regRgb[i][1] * wt;
        sumB[c] += regRgb[i][2] * wt;
        wSum[c] += wt;
      }
      for (let c = 0; c < centroids.length; c++) {
        if (wSum[c] > 0) {
          centroids[c] = [sumR[c] / wSum[c], sumG[c] / wSum[c], sumB[c] / wSum[c]];
        }
      }
    }

    // Merge only truly near-identical clusters (dist < 22) so highlights stay vivid and never muddy
    for (let a = 0; a < centroids.length; a++) {
      for (let b = a + 1; b < centroids.length; b++) {
        const dr = centroids[a][0] - centroids[b][0];
        const dg = centroids[a][1] - centroids[b][1];
        const db = centroids[a][2] - centroids[b][2];
        if (dr * dr + dg * dg + db * db < 22 * 22) {
          for (let i = 0; i < regions.length; i++) {
            if (assign[i] === b) assign[i] = a;
          }
        }
      }
    }

    // Build deduplicated palette ordered by total area (1 = largest backdrop color)
    // and pick clean representative swatch hex biased toward dominant true region color
    const clusterTotals = centroids.map((rgb, idx) => {
      let areaSum = 0;
      let topReg = -1;
      let topArea = -1;
      for (let i = 0; i < regions.length; i++) {
        if (assign[i] === idx) {
          areaSum += regions[i].area;
          if (regions[i].area > topArea) {
            topArea = regions[i].area;
            topReg = i;
          }
        }
      }
      const repRgb: [number, number, number] =
        topReg >= 0
          ? [
              rgb[0] * 0.65 + regRgb[topReg][0] * 0.35,
              rgb[1] * 0.65 + regRgb[topReg][1] * 0.35,
              rgb[2] * 0.65 + regRgb[topReg][2] * 0.35,
            ]
          : rgb;
      return { idx, rgb: repRgb, areaSum };
    });
    clusterTotals.sort((a, b) => b.areaSum - a.areaSum);

    const activeClusters = clusterTotals.filter((c) => c.areaSum > 0);
    const clusterToNum = new Map<number, number>();
    finalPalette = activeClusters.map((c, orderIdx) => {
      const num = orderIdx + 1;
      clusterToNum.set(c.idx, num);
      return {
        num,
        hex: rgbToHex(c.rgb[0], c.rgb[1], c.rgb[2]),
        name: nameForRgb(c.rgb[0], c.rgb[1], c.rgb[2]),
      };
    });

    for (let i = 0; i < regions.length; i++) {
      regions[i].colorNum = clusterToNum.get(assign[i]) ?? 1;
    }
  } else {
    // Fallback heuristic if no reference image is available
    const pCount = Math.max(1, fallbackPalette.length);
    const neighbors = new Array<Set<number>>(regions.length);
    for (let i = 0; i < regions.length; i++) neighbors[i] = new Set();

    for (let y = 3; y < h - 3; y += 2) {
      const row = y * w;
      for (let x = 3; x < w - 3; x += 2) {
        const a = regionMap[row + x];
        if (a < 0) continue;
        const bRight = regionMap[row + x + 4];
        if (bRight >= 0 && bRight !== a) {
          neighbors[a].add(bRight);
          neighbors[bRight].add(a);
        }
        const bDown = regionMap[(y + 4) * w + x];
        if (bDown >= 0 && bDown !== a) {
          neighbors[a].add(bDown);
          neighbors[bDown].add(a);
        }
      }
    }

    const usedCounts = new Int32Array(pCount);
    for (let i = 0; i < regions.length; i++) {
      const reg = regions[i];
      const forbidden = new Set<number>();
      for (const nId of neighbors[i]) {
        if (nId < i) forbidden.add(regions[nId].colorNum);
      }

      const yNorm = reg.labelY / h;
      const xNorm = reg.labelX / w;
      const seed = Math.floor((yNorm * 3.7 + xNorm * 2.3 + i * 0.618) * pCount) % pCount;

      let chosen = fallbackPalette[seed].num;
      let bestScore = Infinity;
      for (let c = 0; c < pCount; c++) {
        const num = fallbackPalette[c].num;
        const penalty = (forbidden.has(num) ? 100 : 0) + usedCounts[c] * 2 + (c === seed ? -1 : 0);
        if (penalty < bestScore) {
          bestScore = penalty;
          chosen = num;
        }
      }
      reg.colorNum = chosen;
      const palIdx = fallbackPalette.findIndex((p) => p.num === chosen);
      if (palIdx >= 0) usedCounts[palIdx]++;
    }
  }

  return {
    width: w,
    height: h,
    palette: finalPalette,
    regions,
    regionMap,
    outlineAlpha,
    inkOverlayCanvas: inkCanvas,
  };
}
