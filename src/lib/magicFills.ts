export type MagicFillMode = 'solid' | 'pillow' | 'fade' | 'metallic' | 'glitter';


export interface MagicFillParams {
  paintCtx: CanvasRenderingContext2D;
  lineArtCanvas: HTMLCanvasElement;
  startX: number;
  startY: number;
  endX?: number;
  endY?: number;
  primaryHex: string;
  secondaryHex?: string;
  opacity: number;
  mode: MagicFillMode;
}


interface RgbColor {
  r: number;
  g: number;
  b: number;
}


interface HslColor {
  h: number;
  s: number;
  l: number;
}


const INK_ALPHA_THRESHOLD = 110;
const CHAMFER_ORTHO = 3;
const CHAMFER_DIAG = 4;
const CHAMFER_INF = 1_000_000;


function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}


function clamp255(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}


function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}


function parseHex(hex: string): RgbColor {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  } else if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return { r: 214, g: 58, b: 64 };
}


function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;


  if (max === min) {
    return { h: 0, s: 0, l };
  }


  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h /= 6;
  return { h, s, l };
}


function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = ((h % 1) + 1) % 1;
  const sn = clamp(s, 0, 1);
  const ln = clamp(l, 0, 1);


  if (sn === 0) {
    const v = clamp255(ln * 255);
    return { r: v, g: v, b: v };
  }


  const hue2rgb = (p: number, q: number, tIn: number): number => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };


  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;


  return {
    r: clamp255(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: clamp255(hue2rgb(p, q, hn) * 255),
    b: clamp255(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}


function deriveCompanionSecondary(primary: RgbColor): RgbColor {
  const hsl = rgbToHsl(primary.r, primary.g, primary.b);
  const shiftedHue = (hsl.h + 0.075) % 1;
  const nextL = hsl.l > 0.65 ? clamp(hsl.l - 0.24, 0.14, 0.92) : clamp(hsl.l + 0.24, 0.14, 0.94);
  const nextS = clamp(hsl.s + 0.06, 0, 1);
  return hslToRgb(shiftedHue, nextS, nextL);
}


/**
 * Fast deterministic 32-bit PRNG (Mulberry32) for consistent glitter and micro-grain.
 */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


function hash2d(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}


function readLineArtPixels(lineArtCanvas: HTMLCanvasElement, targetW: number, targetH: number): Uint8ClampedArray | null {
  if (lineArtCanvas.width === targetW && lineArtCanvas.height === targetH) {
    const ctx = lineArtCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    return ctx.getImageData(0, 0, targetW, targetH).data;
  }


  const scratch = document.createElement('canvas');
  scratch.width = targetW;
  scratch.height = targetH;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!sctx) return null;
  sctx.drawImage(lineArtCanvas, 0, 0, targetW, targetH);
  return sctx.getImageData(0, 0, targetW, targetH).data;
}


interface RegionMaskResult {
  mask: Uint8Array;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  filledCount: number;
}


/**
 * Fast non-recursive scanline flood fill against the line-art alpha channel,
 * followed by a 1px dilation so anti-aliased ink edges fill cleanly with zero white halo.
 */
function computeRegionMask(
  lineData: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number
): RegionMaskResult | null {
  const sx = Math.round(startX);
  const sy = Math.round(startY);
  if (sx < 0 || sx >= width || sy < 0 || sy >= height) {
    return null;
  }


  const startIdx = sy * width + sx;
  if (lineData[startIdx * 4 + 3] > INK_ALPHA_THRESHOLD) {
    return null;
  }


  const mask = new Uint8Array(width * height);
  const stackX: number[] = [sx];
  const stackY: number[] = [sy];


  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  let filledCount = 0;


  while (stackX.length > 0) {
    const x0 = stackX.pop()!;
    const y = stackY.pop()!;
    const rowOffset = y * width;


    if (mask[rowOffset + x0] !== 0 || lineData[(rowOffset + x0) * 4 + 3] > INK_ALPHA_THRESHOLD) {
      continue;
    }


    // Expand left
    let left = x0;
    while (left > 0) {
      const idx = rowOffset + left - 1;
      if (mask[idx] !== 0 || lineData[idx * 4 + 3] > INK_ALPHA_THRESHOLD) break;
      left--;
    }


    // Expand right
    let right = x0;
    while (right < width - 1) {
      const idx = rowOffset + right + 1;
      if (mask[idx] !== 0 || lineData[idx * 4 + 3] > INK_ALPHA_THRESHOLD) break;
      right++;
    }


    if (left < minX) minX = left;
    if (right > maxX) maxX = right;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;


    // Fill horizontal span and scan adjacent rows
    let spanAbove = false;
    let spanBelow = false;
    const aboveOffset = (y - 1) * width;
    const belowOffset = (y + 1) * width;


    for (let x = left; x <= right; x++) {
      mask[rowOffset + x] = 1;
      filledCount++;


      if (y > 0) {
        const upIdx = aboveOffset + x;
        const upOpen = mask[upIdx] === 0 && lineData[upIdx * 4 + 3] <= INK_ALPHA_THRESHOLD;
        if (!spanAbove && upOpen) {
          stackX.push(x);
          stackY.push(y - 1);
          spanAbove = true;
        } else if (spanAbove && !upOpen) {
          spanAbove = false;
        }
      }


      if (y < height - 1) {
        const dnIdx = belowOffset + x;
        const dnOpen = mask[dnIdx] === 0 && lineData[dnIdx * 4 + 3] <= INK_ALPHA_THRESHOLD;
        if (!spanBelow && dnOpen) {
          stackX.push(x);
          stackY.push(y + 1);
          spanBelow = true;
        } else if (spanBelow && !dnOpen) {
          spanBelow = false;
        }
      }
    }
  }


  if (filledCount === 0) {
    return null;
  }


  // 1px 8-connected dilation in-place (value = 2) within expanded bounding box
  const dMinX = Math.max(0, minX - 1);
  const dMinY = Math.max(0, minY - 1);
  const dMaxX = Math.min(width - 1, maxX + 1);
  const dMaxY = Math.min(height - 1, maxY + 1);


  for (let y = dMinY; y <= dMaxY; y++) {
    const rowOffset = y * width;
    const yPrev = y > 0 ? (y - 1) * width : -1;
    const yNext = y < height - 1 ? (y + 1) * width : -1;


    for (let x = dMinX; x <= dMaxX; x++) {
      const idx = rowOffset + x;
      if (mask[idx] !== 0) continue;


      let touchesRegion = false;
      if (x > 0 && mask[idx - 1] === 1) touchesRegion = true;
      else if (x < width - 1 && mask[idx + 1] === 1) touchesRegion = true;
      else if (yPrev >= 0) {
        if (
          mask[yPrev + x] === 1 ||
          (x > 0 && mask[yPrev + x - 1] === 1) ||
          (x < width - 1 && mask[yPrev + x + 1] === 1)
        ) {
          touchesRegion = true;
        }
      }
      if (!touchesRegion && yNext >= 0) {
        if (
          mask[yNext + x] === 1 ||
          (x > 0 && mask[yNext + x - 1] === 1) ||
          (x < width - 1 && mask[yNext + x + 1] === 1)
        ) {
          touchesRegion = true;
        }
      }


      if (touchesRegion) {
        mask[idx] = 2;
      }
    }
  }


  return {
    mask,
    minX: dMinX,
    minY: dMinY,
    maxX: dMaxX,
    maxY: dMaxY,
    filledCount,
  };
}


/**
 * 2-pass Chamfer (3,4) Distance Transform restricted to the region bounding box.
 */
function computeChamferDistanceBox(
  mask: Uint8Array,
  canvasWidth: number,
  minX: number,
  minY: number,
  bw: number,
  bh: number
): { dist: Int32Array; maxDist: number } {
  const dist = new Int32Array(bw * bh);


  for (let ly = 0; ly < bh; ly++) {
    const srcRow = (minY + ly) * canvasWidth + minX;
    const dstRow = ly * bw;
    for (let lx = 0; lx < bw; lx++) {
      dist[dstRow + lx] = mask[srcRow + lx] > 0 ? CHAMFER_INF : 0;
    }
  }


  // Forward pass (top-left -> bottom-right)
  for (let ly = 0; ly < bh; ly++) {
    const row = ly * bw;
    const prevRow = (ly - 1) * bw;
    for (let lx = 0; lx < bw; lx++) {
      const idx = row + lx;
      let d = dist[idx];
      if (d === 0) continue;


      // Treat bounding-box edges that sit on the canvas perimeter as boundary distance
      if (lx === 0 || ly === 0) {
        d = Math.min(d, CHAMFER_ORTHO);
      }


      if (lx > 0) {
        const left = dist[idx - 1] + CHAMFER_ORTHO;
        if (left < d) d = left;
      }
      if (ly > 0) {
        const up = dist[prevRow + lx] + CHAMFER_ORTHO;
        if (up < d) d = up;
        if (lx > 0) {
          const upLeft = dist[prevRow + lx - 1] + CHAMFER_DIAG;
          if (upLeft < d) d = upLeft;
        }
        if (lx < bw - 1) {
          const upRight = dist[prevRow + lx + 1] + CHAMFER_DIAG;
          if (upRight < d) d = upRight;
        }
      }
      dist[idx] = d;
    }
  }


  // Backward pass (bottom-right -> top-left)
  let maxDist = 1;
  for (let ly = bh - 1; ly >= 0; ly--) {
    const row = ly * bw;
    const nextRow = (ly + 1) * bw;
    for (let lx = bw - 1; lx >= 0; lx--) {
      const idx = row + lx;
      let d = dist[idx];
      if (d === 0) continue;


      if (lx === bw - 1 || ly === bh - 1) {
        d = Math.min(d, CHAMFER_ORTHO);
      }


      if (lx < bw - 1) {
        const right = dist[idx + 1] + CHAMFER_ORTHO;
        if (right < d) d = right;
      }
      if (ly < bh - 1) {
        const down = dist[nextRow + lx] + CHAMFER_ORTHO;
        if (down < d) d = down;
        if (lx < bw - 1) {
          const downRight = dist[nextRow + lx + 1] + CHAMFER_DIAG;
          if (downRight < d) d = downRight;
        }
        if (lx > 0) {
          const downLeft = dist[nextRow + lx - 1] + CHAMFER_DIAG;
          if (downLeft < d) d = downLeft;
        }
      }
      dist[idx] = d;
      if (d > maxDist) maxDist = d;
    }
  }


  return { dist, maxDist };
}


function renderSolidFill(
  outData: Uint8ClampedArray,
  mask: Uint8Array,
  canvasWidth: number,
  minX: number,
  minY: number,
  bw: number,
  bh: number,
  primary: RgbColor
): void {
  for (let ly = 0; ly < bh; ly++) {
    const srcRow = (minY + ly) * canvasWidth + minX;
    const dstRow = ly * bw;
    for (let lx = 0; lx < bw; lx++) {
      if (mask[srcRow + lx] === 0) continue;
      const p = (dstRow + lx) * 4;
      outData[p] = primary.r;
      outData[p + 1] = primary.g;
      outData[p + 2] = primary.b;
      outData[p + 3] = 255;
    }
  }
}


function renderPillowFill(
  outData: Uint8ClampedArray,
  mask: Uint8Array,
  canvasWidth: number,
  minX: number,
  minY: number,
  bw: number,
  bh: number,
  primary: RgbColor
): void {
  const { dist, maxDist } = computeChamferDistanceBox(mask, canvasWidth, minX, minY, bw, bh);
  const baseHsl = rgbToHsl(primary.r, primary.g, primary.b);
  const invMax = 1 / Math.max(1, maxDist);
  const invBw = 1 / Math.max(1, bw - 1);
  const invBh = 1 / Math.max(1, bh - 1);


  // Precompute rich shadow and luminous highlight endpoints for fast per-pixel blending
  const shadowColor = hslToRgb(
    baseHsl.h - 0.012,
    clamp(baseHsl.s + (1 - baseHsl.s) * 0.22, 0, 1),
    clamp(baseHsl.l * 0.64, 0.05, 0.88)
  );
  const highlightColor = hslToRgb(
    baseHsl.h + 0.01,
    clamp(baseHsl.s * 0.86, 0, 1),
    clamp(baseHsl.l + (1 - baseHsl.l) * 0.36, 0.12, 0.98)
  );


  for (let ly = 0; ly < bh; ly++) {
    const srcRow = (minY + ly) * canvasWidth + minX;
    const dstRow = ly * bw;
    const ny = ly * invBh;


    for (let lx = 0; lx < bw; lx++) {
      if (mask[srcRow + lx] === 0) continue;
      const localIdx = dstRow + lx;
      const dNorm = clamp(dist[localIdx] * invMax, 0, 1);


      // Rounded spherical cushion curve: soft AO near ink edges, plush dome in center
      const cushion = Math.pow(dNorm, 0.58);
      // Gentle upper-left studio light bias so pillows feel 3D like glossy ornaments
      const lightBias = clamp(1 - (lx * invBw * 0.65 + ny * 0.65), 0, 1) * 0.16 * cushion;
      const shade = clamp(cushion + lightBias, 0, 1);


      let r: number;
      let g: number;
      let b: number;
      if (shade < 0.5) {
        const t = shade * 2;
        r = lerp(shadowColor.r, primary.r, t);
        g = lerp(shadowColor.g, primary.g, t);
        b = lerp(shadowColor.b, primary.b, t);
      } else {
        const t = (shade - 0.5) * 2;
        r = lerp(primary.r, highlightColor.r, t);
        g = lerp(primary.g, highlightColor.g, t);
        b = lerp(primary.b, highlightColor.b, t);
      }


      const p = localIdx * 4;
      outData[p] = clamp255(r);
      outData[p + 1] = clamp255(g);
      outData[p + 2] = clamp255(b);
      outData[p + 3] = 255;
    }
  }
}


function renderFadeFill(
  outData: Uint8ClampedArray,
  mask: Uint8Array,
  canvasWidth: number,
  minX: number,
  minY: number,
  bw: number,
  bh: number,
  primary: RgbColor,
  secondary: RgbColor,
  startX: number,
  startY: number,
  endX?: number,
  endY?: number
): void {
  let x0 = startX;
  let y0 = startY;
  let x1 = endX ?? minX + bw - 1;
  let y1 = endY ?? minY + bh - 1;


  if (endX === undefined || endY === undefined) {
    x0 = minX;
    y0 = minY;
    x1 = minX + bw - 1;
    y1 = minY + bh - 1;
  }


  let dx = x1 - x0;
  let dy = y1 - y0;
  let lenSq = dx * dx + dy * dy;
  if (lenSq < 4) {
    x0 = minX;
    y0 = minY;
    dx = Math.max(1, bw - 1);
    dy = Math.max(1, bh - 1);
    lenSq = dx * dx + dy * dy;
  }


  const invLenSq = 1 / lenSq;


  for (let ly = 0; ly < bh; ly++) {
    const gy = minY + ly;
    const srcRow = gy * canvasWidth + minX;
    const dstRow = ly * bw;
    const py = (gy - y0) * dy;


    for (let lx = 0; lx < bw; lx++) {
      if (mask[srcRow + lx] === 0) continue;
      const gx = minX + lx;
      const t = clamp(((gx - x0) * dx + py) * invLenSq, 0, 1);


      const p = (dstRow + lx) * 4;
      outData[p] = clamp255(lerp(primary.r, secondary.r, t));
      outData[p + 1] = clamp255(lerp(primary.g, secondary.g, t));
      outData[p + 2] = clamp255(lerp(primary.b, secondary.b, t));
      outData[p + 3] = 255;
    }
  }
}


function renderMetallicFill(
  outData: Uint8ClampedArray,
  mask: Uint8Array,
  canvasWidth: number,
  minX: number,
  minY: number,
  bw: number,
  bh: number,
  primary: RgbColor
): void {
  const hsl = rgbToHsl(primary.r, primary.g, primary.b);
  const invBw = 1 / Math.max(1, bw - 1);
  const invBh = 1 / Math.max(1, bh - 1);


  // Build studio satin metallic palette stops anchored to primaryHex
  const deepTone = hslToRgb(hsl.h - 0.015, clamp(hsl.s * 0.95 + 0.05, 0, 1), clamp(hsl.l * 0.42, 0.06, 0.45));
  const midTone = hslToRgb(hsl.h, clamp(hsl.s * 0.92, 0, 1), clamp(hsl.l * 0.92, 0.16, 0.72));
  const specularTone = hslToRgb(
    hsl.h + 0.015,
    clamp(hsl.s * 0.48, 0, 0.55),
    clamp(Math.max(0.84, hsl.l + (1 - hsl.l) * 0.72), 0.75, 0.98)
  );
  const horizonTone = hslToRgb(
    (hsl.h + 0.04) % 1,
    clamp(hsl.s * 0.85, 0, 1),
    clamp(hsl.l * 0.58, 0.1, 0.55)
  );
  const bounceTone = hslToRgb(
    hsl.h + 0.01,
    clamp(hsl.s * 0.76, 0, 1),
    clamp(hsl.l + (1 - hsl.l) * 0.34, 0.25, 0.88)
  );


  for (let ly = 0; ly < bh; ly++) {
    const gy = minY + ly;
    const srcRow = gy * canvasWidth + minX;
    const dstRow = ly * bw;
    const ny = ly * invBh;


    for (let lx = 0; lx < bw; lx++) {
      if (mask[srcRow + lx] === 0) continue;
      const nx = lx * invBw;


      // Diagonal sheen coordinate with subtle curved studio sweep
      const curve = Math.sin(ny * Math.PI) * 0.06 - Math.sin(nx * Math.PI) * 0.03;
      const u = clamp(nx * 0.72 + ny * 0.28 + curve, 0, 1);


      let r: number;
      let g: number;
      let b: number;


      if (u < 0.22) {
        const t = u / 0.22;
        r = lerp(deepTone.r, midTone.r, t);
        g = lerp(deepTone.g, midTone.g, t);
        b = lerp(deepTone.b, midTone.b, t);
      } else if (u < 0.37) {
        const t = (u - 0.22) / 0.15;
        const s = t * t * (3 - 2 * t);
        r = lerp(midTone.r, specularTone.r, s);
        g = lerp(midTone.g, specularTone.g, s);
        b = lerp(midTone.b, specularTone.b, s);
      } else if (u < 0.54) {
        const t = (u - 0.37) / 0.17;
        const s = t * t * (3 - 2 * t);
        r = lerp(specularTone.r, horizonTone.r, s);
        g = lerp(specularTone.g, horizonTone.g, s);
        b = lerp(specularTone.b, horizonTone.b, s);
      } else if (u < 0.76) {
        const t = (u - 0.54) / 0.22;
        const s = t * t * (3 - 2 * t);
        r = lerp(horizonTone.r, bounceTone.r, s);
        g = lerp(horizonTone.g, bounceTone.g, s);
        b = lerp(horizonTone.b, bounceTone.b, s);
      } else {
        const t = (u - 0.76) / 0.24;
        r = lerp(bounceTone.r, deepTone.r, t);
        g = lerp(bounceTone.g, deepTone.g, t);
        b = lerp(bounceTone.b, deepTone.b, t);
      }


      // Soft Gaussian specular ridge boost
      const ridgeDist = (u - 0.355) / 0.065;
      const ridge = Math.exp(-ridgeDist * ridgeDist) * 0.28;
      // Subtle satin foil grain to prevent 8-bit banding
      const grain = (hash2d(minX + lx, gy) - 0.5) * 6;


      const p = (dstRow + lx) * 4;
      outData[p] = clamp255(r + (255 - r) * ridge + grain);
      outData[p + 1] = clamp255(g + (255 - g) * ridge + grain);
      outData[p + 2] = clamp255(b + (255 - b) * ridge + grain);
      outData[p + 3] = 255;
    }
  }
}


function renderGlitterFill(
  outCanvas: HTMLCanvasElement,
  outCtx: CanvasRenderingContext2D,
  mask: Uint8Array,
  canvasWidth: number,
  minX: number,
  minY: number,
  bw: number,
  bh: number,
  filledCount: number,
  primary: RgbColor,
  primaryHex: string
): void {
  const hsl = rgbToHsl(primary.r, primary.g, primary.b);
  const deepBase = hslToRgb(hsl.h - 0.01, clamp(hsl.s * 1.05, 0, 1), clamp(hsl.l * 0.76, 0.08, 0.82));
  const brightBase = hslToRgb(hsl.h + 0.01, clamp(hsl.s * 0.94, 0, 1), clamp(hsl.l + (1 - hsl.l) * 0.16, 0.16, 0.92));


  // Build exact alpha mask canvas + rich tinted base in one pass
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = bw;
  maskCanvas.height = bh;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) return;


  const baseImg = outCtx.createImageData(bw, bh);
  const maskImg = maskCtx.createImageData(bw, bh);
  const baseData = baseImg.data;
  const maskData = maskImg.data;
  const invBw = 1 / Math.max(1, bw - 1);
  const invBh = 1 / Math.max(1, bh - 1);


  for (let ly = 0; ly < bh; ly++) {
    const srcRow = (minY + ly) * canvasWidth + minX;
    const dstRow = ly * bw;
    const ny = ly * invBh;
    for (let lx = 0; lx < bw; lx++) {
      if (mask[srcRow + lx] === 0) continue;
      const p = (dstRow + lx) * 4;
      const t = clamp(lx * invBw * 0.55 + ny * 0.45, 0, 1);


      baseData[p] = clamp255(lerp(brightBase.r, deepBase.r, t));
      baseData[p + 1] = clamp255(lerp(brightBase.g, deepBase.g, t));
      baseData[p + 2] = clamp255(lerp(brightBase.b, deepBase.b, t));
      baseData[p + 3] = 255;


      maskData[p] = 255;
      maskData[p + 1] = 255;
      maskData[p + 2] = 255;
      maskData[p + 3] = 255;
    }
  }


  outCtx.putImageData(baseImg, 0, 0);
  maskCtx.putImageData(maskImg, 0, 0);


  // Facet color palette for multi-faceted holiday glitter
  const jewelFacet = hslToRgb(hsl.h - 0.02, clamp(hsl.s + 0.14, 0, 1), clamp(hsl.l * 0.58, 0.08, 0.7));
  const midFacet = hslToRgb(hsl.h + 0.025, clamp(hsl.s + 0.1, 0, 1), clamp(hsl.l * 1.06, 0.18, 0.85));
  const pastelFacet = hslToRgb(hsl.h + 0.015, clamp(hsl.s * 0.65, 0, 0.85), clamp(hsl.l + (1 - hsl.l) * 0.58, 0.55, 0.95));
  const warmWhite = hslToRgb(hsl.h, clamp(hsl.s * 0.25, 0, 0.3), 0.98);


  const facetColors = [
    `rgb(${jewelFacet.r},${jewelFacet.g},${jewelFacet.b})`,
    `rgb(${midFacet.r},${midFacet.g},${midFacet.b})`,
    `rgb(${pastelFacet.r},${pastelFacet.g},${pastelFacet.b})`,
    `rgb(${warmWhite.r},${warmWhite.g},${warmWhite.b})`,
  ];


  let hexSeed = 0;
  for (let i = 0; i < primaryHex.length; i++) {
    hexSeed = ((hexSeed << 5) - hexSeed + primaryHex.charCodeAt(i)) | 0;
  }
  const rng = createSeededRng((minX * 73856093) ^ (minY * 19349663) ^ (bw * 83492791) ^ hexSeed);


  // Dense micro-glitter facets scaled to bounding box area with a fast upper bound
  const boxArea = bw * bh;
  const fillRatio = clamp(filledCount / Math.max(1, boxArea), 0.05, 1);
  const targetFacets = clamp(Math.round(filledCount / 14), 45, 4200);
  const maxAttempts = Math.min(24000, Math.round((targetFacets / fillRatio) * 1.4));


  let placed = 0;
  for (let attempt = 0; attempt < maxAttempts && placed < targetFacets; attempt++) {
    const lx = Math.floor(rng() * bw);
    const ly = Math.floor(rng() * bh);
    if (mask[(minY + ly) * canvasWidth + (minX + lx)] === 0) continue;


    placed++;
    const roll = rng();
    const colorIdx = roll < 0.22 ? 0 : roll < 0.52 ? 1 : roll < 0.82 ? 2 : 3;
    const size = 1.1 + rng() * 2.5;
    const angle = rng() * Math.PI;
    const isDiamond = rng() > 0.45;


    outCtx.save();
    outCtx.translate(lx + 0.5, ly + 0.5);
    outCtx.rotate(angle);
    outCtx.fillStyle = facetColors[colorIdx];
    outCtx.globalAlpha = colorIdx === 3 ? 0.82 + rng() * 0.18 : 0.62 + rng() * 0.34;


    if (isDiamond) {
      const rx = size * 0.72;
      const ry = size * 1.12;
      outCtx.beginPath();
      outCtx.moveTo(0, -ry);
      outCtx.lineTo(rx, 0);
      outCtx.lineTo(0, ry);
      outCtx.lineTo(-rx, 0);
      outCtx.closePath();
      outCtx.fill();
    } else {
      outCtx.fillRect(-size * 0.5, -size * 0.5, size, size);
    }
    outCtx.restore();
  }


  // Add crisp 4-point specular star glints inside the region
  const glintTarget = clamp(Math.round(filledCount / 520), 6, 140);
  const glintMaxAttempts = Math.min(3000, Math.round((glintTarget / fillRatio) * 2));
  let glintsPlaced = 0;


  outCtx.save();
  outCtx.fillStyle = '#FFFFFF';
  for (let attempt = 0; attempt < glintMaxAttempts && glintsPlaced < glintTarget; attempt++) {
    const lx = Math.floor(rng() * bw);
    const ly = Math.floor(rng() * bh);
    if (mask[(minY + ly) * canvasWidth + (minX + lx)] === 0) continue;


    glintsPlaced++;
    const arm = 2.4 + rng() * 3.8;
    const waist = arm * 0.22;
    outCtx.globalAlpha = 0.72 + rng() * 0.28;
    outCtx.beginPath();
    outCtx.moveTo(lx, ly - arm);
    outCtx.lineTo(lx + waist, ly - waist);
    outCtx.lineTo(lx + arm, ly);
    outCtx.lineTo(lx + waist, ly + waist);
    outCtx.lineTo(lx, ly + arm);
    outCtx.lineTo(lx - waist, ly + waist);
    outCtx.lineTo(lx - arm, ly);
    outCtx.lineTo(lx - waist, ly - waist);
    outCtx.closePath();
    outCtx.fill();
  }
  outCtx.restore();


  // Clip all glitter facets and star glints strictly inside the region mask
  outCtx.save();
  outCtx.globalCompositeOperation = 'destination-in';
  outCtx.drawImage(maskCanvas, 0, 0);
  outCtx.restore();
}


/**
 * Applies a region-clipped Magic Fill (solid, 3D pillow shading, 2-color fade,
 * studio metallic sheen, or multi-faceted micro-glitter) onto `paintCtx` using
 * `lineArtCanvas` alpha barriers.
 */
export function applyMagicRegionFill(params: MagicFillParams): boolean {
  const {
    paintCtx,
    lineArtCanvas,
    startX,
    startY,
    endX,
    endY,
    primaryHex,
    secondaryHex,
    opacity,
    mode,
  } = params;


  const paintCanvas = paintCtx.canvas;
  const width = paintCanvas.width;
  const height = paintCanvas.height;
  if (width <= 0 || height <= 0 || lineArtCanvas.width <= 0 || lineArtCanvas.height <= 0) {
    return false;
  }


  const lineData = readLineArtPixels(lineArtCanvas, width, height);
  if (!lineData) return false;


  const region = computeRegionMask(lineData, width, height, startX, startY);
  if (!region) return false;


  const { mask, minX, minY, maxX, maxY, filledCount } = region;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;


  const offscreen = document.createElement('canvas');
  offscreen.width = bw;
  offscreen.height = bh;
  const offCtx = offscreen.getContext('2d');
  if (!offCtx) return false;


  const primary = parseHex(primaryHex);


  if (mode === 'glitter') {
    renderGlitterFill(offscreen, offCtx, mask, width, minX, minY, bw, bh, filledCount, primary, primaryHex);
  } else {
    const outImg = offCtx.createImageData(bw, bh);
    const outData = outImg.data;


    switch (mode) {
      case 'solid':
        renderSolidFill(outData, mask, width, minX, minY, bw, bh, primary);
        break;
      case 'pillow':
        renderPillowFill(outData, mask, width, minX, minY, bw, bh, primary);
        break;
      case 'fade': {
        const secondary =
          secondaryHex && secondaryHex.trim().length > 0
            ? parseHex(secondaryHex)
            : deriveCompanionSecondary(primary);
        renderFadeFill(outData, mask, width, minX, minY, bw, bh, primary, secondary, startX, startY, endX, endY);
        break;
      }
      case 'metallic':
        renderMetallicFill(outData, mask, width, minX, minY, bw, bh, primary);
        break;
    }


    offCtx.putImageData(outImg, 0, 0);
  }


  paintCtx.save();
  paintCtx.setTransform(1, 0, 0, 1, 0, 0);
  paintCtx.globalCompositeOperation = 'source-over';
  paintCtx.globalAlpha = clamp(opacity, 0, 1);
  paintCtx.drawImage(offscreen, minX, minY);
  paintCtx.restore();


  return true;
}