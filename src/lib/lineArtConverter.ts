export interface LineArtOptions {
  mode: 'fine' | 'bold';
  /** 1 to 5 */
  thickness: number;
  /** 10 to 100 — higher keeps more subtle details */
  detail: number;
  /** 10 to 100 — higher makes lines darker and cleaner */
  contrast: number;
}


export interface LineArtResult {
  previewWhiteDataUrl: string;
  transparentOverlayDataUrl: string;
  width: number;
  height: number;
}


/**
 * Fast separable edge-preserving bilateral filter on a single-channel Float32Array luminance buffer.
 * Flattens skin, hair, fabric, and shadow noise without blurring crisp object contours.
 */
function bilateralFilterGray(
  src: Float32Array,
  w: number,
  h: number,
  radius: number,
  sigmaSpatial: number,
  sigmaRange: number
): Float32Array {
  const total = w * h;
  if (radius <= 0) return new Float32Array(src);


  const spatialWeights = new Float32Array(radius + 1);
  const invTwoSpatialSq = 1 / (2 * sigmaSpatial * sigmaSpatial);
  for (let d = 0; d <= radius; d++) {
    spatialWeights[d] = Math.exp(-(d * d) * invTwoSpatialSq);
  }


  // Precomputed intensity-difference LUT for [0..255]
  const rangeLut = new Float32Array(256);
  const invTwoRangeSq = 1 / (2 * sigmaRange * sigmaRange);
  for (let d = 0; d < 256; d++) {
    rangeLut[d] = Math.exp(-(d * d) * invTwoRangeSq);
  }


  const tmp = new Float32Array(total);
  const dst = new Float32Array(total);


  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const center = src[row + x];
      let sum = center;
      let wSum = 1;
      for (let d = 1; d <= radius; d++) {
        const sw = spatialWeights[d];


        const lx = x - d >= 0 ? x - d : 0;
        const lv = src[row + lx];
        const lDiff = Math.abs(lv - center) | 0;
        const lw = sw * rangeLut[lDiff > 255 ? 255 : lDiff];
        sum += lv * lw;
        wSum += lw;


        const rx = x + d < w ? x + d : w - 1;
        const rv = src[row + rx];
        const rDiff = Math.abs(rv - center) | 0;
        const rw = sw * rangeLut[rDiff > 255 ? 255 : rDiff];
        sum += rv * rw;
        wSum += rw;
      }
      tmp[row + x] = sum / wSum;
    }
  }


  // Vertical pass
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const idx = y * w + x;
      const center = tmp[idx];
      let sum = center;
      let wSum = 1;
      for (let d = 1; d <= radius; d++) {
        const sw = spatialWeights[d];


        const ty = y - d >= 0 ? y - d : 0;
        const tv = tmp[ty * w + x];
        const tDiff = Math.abs(tv - center) | 0;
        const tw = sw * rangeLut[tDiff > 255 ? 255 : tDiff];
        sum += tv * tw;
        wSum += tw;


        const by = y + d < h ? y + d : h - 1;
        const bv = tmp[by * w + x];
        const bDiff = Math.abs(bv - center) | 0;
        const bw = sw * rangeLut[bDiff > 255 ? 255 : bDiff];
        sum += bv * bw;
        wSum += bw;
      }
      dst[idx] = sum / wSum;
    }
  }


  return dst;
}


/**
 * Scharr 3x3 gradient magnitude and raw (gx, gy) orientation components.
 * More rotationally isotropic and cleaner than standard Sobel.
 */
function computeScharrGradients(
  gray: Float32Array,
  w: number,
  h: number
): { mag: Float32Array; gxArr: Float32Array; gyArr: Float32Array } {
  const total = w * h;
  const mag = new Float32Array(total);
  const gxArr = new Float32Array(total);
  const gyArr = new Float32Array(total);


  for (let y = 1; y < h - 1; y++) {
    const rowPrev = (y - 1) * w;
    const row = y * w;
    const rowNext = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const tl = gray[rowPrev + x - 1];
      const tc = gray[rowPrev + x];
      const tr = gray[rowPrev + x + 1];
      const ml = gray[row + x - 1];
      const mr = gray[row + x + 1];
      const bl = gray[rowNext + x - 1];
      const bc = gray[rowNext + x];
      const br = gray[rowNext + x + 1];


      const gx = -3 * tl - 10 * ml - 3 * bl + 3 * tr + 10 * mr + 3 * br;
      const gy = -3 * tl - 10 * tc - 3 * tr + 3 * bl + 10 * bc + 3 * br;


      const idx = row + x;
      gxArr[idx] = gx;
      gyArr[idx] = gy;
      // Normalize by 16 so magnitude sits on an intuitive luminance-step scale
      mag[idx] = Math.sqrt(gx * gx + gy * gy) * 0.0625;
    }
  }


  return { mag, gxArr, gyArr };
}


/**
 * Canny Non-Maximum Suppression: thins gradient ridges to crisp 1px continuous peaks.
 */
function nonMaximumSuppression(
  mag: Float32Array,
  gxArr: Float32Array,
  gyArr: Float32Array,
  w: number,
  h: number
): Float32Array {
  const nms = new Float32Array(w * h);
  const TAN_22_5 = 0.41421356;
  const TAN_67_5 = 2.41421356;


  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const m = mag[idx];
      if (m <= 0.5) continue;


      const gx = gxArr[idx];
      const gy = gyArr[idx];
      const absGx = Math.abs(gx);
      const absGy = Math.abs(gy);


      let m1 = 0;
      let m2 = 0;


      if (absGy <= absGx * TAN_22_5) {
        // Horizontal gradient (0 deg) -> vertical edge ridge
        m1 = mag[idx - 1];
        m2 = mag[idx + 1];
      } else if (absGy >= absGx * TAN_67_5) {
        // Vertical gradient (90 deg) -> horizontal edge ridge
        m1 = mag[idx - w];
        m2 = mag[idx + w];
      } else if ((gx > 0 && gy > 0) || (gx < 0 && gy < 0)) {
        // 45 deg diagonal gradient
        m1 = mag[idx - w - 1];
        m2 = mag[idx + w + 1];
      } else {
        // 135 deg diagonal gradient
        m1 = mag[idx - w + 1];
        m2 = mag[idx + w - 1];
      }


      if (m >= m1 && m >= m2) {
        nms[idx] = m;
      }
    }
  }


  return nms;
}


/**
 * Hysteresis dual-thresholding + 8-connected isolated speckle cleanup.
 * Preserves continuous contour chains and removes stray 1-2px scanner dust.
 */
function hysteresisAndDespeckle(
  nms: Float32Array,
  w: number,
  h: number,
  lowThreshold: number,
  highThreshold: number,
  minComponentPixels: number
): Uint8Array {
  const total = w * h;
  const state = new Uint8Array(total); // 0 = none, 1 = weak, 2 = strong
  const stack = new Int32Array(total);
  let stackTop = 0;


  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const v = nms[idx];
      if (v >= highThreshold) {
        state[idx] = 2;
        stack[stackTop++] = idx;
      } else if (v >= lowThreshold) {
        state[idx] = 1;
      }
    }
  }


  // Promote 8-connected weak edge pixels attached to strong contours
  const offsets = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
  while (stackTop > 0) {
    const idx = stack[--stackTop];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x <= 0 || x >= w - 1 || y <= 0 || y >= h - 1) continue;


    for (let k = 0; k < 8; k++) {
      const nIdx = idx + offsets[k];
      if (state[nIdx] === 1) {
        state[nIdx] = 2;
        stack[stackTop++] = nIdx;
      }
    }
  }


  // Build binary edge mask from promoted strong pixels only
  const edges = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (state[i] === 2) edges[i] = 1;
  }


  if (minComponentPixels <= 1) return edges;


  // Connected-component speckle filter: discard tiny isolated edge fragments
  const visited = new Uint8Array(total);
  const compPixels = new Int32Array(total);


  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const start = row + x;
      if (edges[start] === 0 || visited[start] === 1) continue;


      let compSize = 0;
      stackTop = 0;
      visited[start] = 1;
      stack[stackTop++] = start;


      while (stackTop > 0) {
        const cur = stack[--stackTop];
        compPixels[compSize++] = cur;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx <= 0 || cx >= w - 1 || cy <= 0 || cy >= h - 1) continue;


        for (let k = 0; k < 8; k++) {
          const nIdx = cur + offsets[k];
          if (edges[nIdx] === 1 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            stack[stackTop++] = nIdx;
          }
        }
      }


      if (compSize < minComponentPixels) {
        for (let i = 0; i < compSize; i++) {
          edges[compPixels[i]] = 0;
        }
      }
    }
  }


  return edges;
}


/**
 * Bridges 1px diagonal/orthogonal micro-gaps along strong contours so coloring regions
 * stay cleanly enclosed for Tap-to-Fill without thickening background noise.
 */
function bridgeContourGaps(edges: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(edges);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (edges[idx] === 1) continue;
      // Bridge opposite-side edge pairs (horizontal, vertical, or diagonal)
      const hPair = edges[idx - 1] === 1 && edges[idx + 1] === 1;
      const vPair = edges[idx - w] === 1 && edges[idx + w] === 1;
      const d1Pair = edges[idx - w - 1] === 1 && edges[idx + w + 1] === 1;
      const d2Pair = edges[idx - w + 1] === 1 && edges[idx + w - 1] === 1;
      if (hPair || vPair || d1Pair || d2Pair) {
        out[idx] = 1;
      }
    }
  }
  return out;
}


/**
 * Renders crisp anti-aliased ink weight from 1px thinned Canny ridges using a smooth radial stamp.
 */
function renderAntiAliasedInkAlpha(
  edges: Uint8Array,
  nms: Float32Array,
  w: number,
  h: number,
  options: LineArtOptions,
  lowThreshold: number,
  highThreshold: number
): Uint8Array {
  const total = w * h;
  const finalAlpha = new Uint8Array(total);
  const isBold = options.mode === 'bold';
  const thickness = Math.max(1, Math.min(5, options.thickness));
  const contrastNorm = Math.max(0.1, Math.min(1, options.contrast / 100));


  // Half-width of ink stroke in pixels
  const strokeRadius = isBold
    ? 0.85 + (thickness - 1) * 0.55
    : 0.35 + (thickness - 1) * 0.36;
  const aaFeather = isBold ? 0.95 : 0.85;
  const stampRad = Math.ceil(strokeRadius + aaFeather);


  // Precompute circular radial alpha falloff kernel for fast anti-aliased stamping
  const kSize = stampRad * 2 + 1;
  const kernel = new Float32Array(kSize * kSize);
  for (let dy = -stampRad; dy <= stampRad; dy++) {
    for (let dx = -stampRad; dx <= stampRad; dx++) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      const t = (strokeRadius + aaFeather - dist) / aaFeather;
      const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
      kernel[(dy + stampRad) * kSize + (dx + stampRad)] = clamped;
    }
  }


  const strengthSpan = Math.max(1, highThreshold - lowThreshold);
  const minInkOpacity = isBold
    ? 0.82 + contrastNorm * 0.18
    : 0.52 + contrastNorm * 0.44;
  const inkBoost = isBold
    ? 1.0 + contrastNorm * 0.2
    : 0.85 + contrastNorm * 0.35;


  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (edges[idx] === 0) continue;


      const relStrength = Math.max(0, Math.min(1, (nms[idx] - lowThreshold) / strengthSpan));
      const peakAlpha = Math.min(
        255,
        Math.round(255 * Math.min(1, (minInkOpacity + (1 - minInkOpacity) * relStrength) * inkBoost))
      );


      const y0 = Math.max(0, y - stampRad);
      const y1 = Math.min(h - 1, y + stampRad);
      const x0 = Math.max(0, x - stampRad);
      const x1 = Math.min(w - 1, x + stampRad);


      for (let ny = y0; ny <= y1; ny++) {
        const kRow = (ny - y + stampRad) * kSize;
        const outRow = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const wVal = kernel[kRow + (nx - x + stampRad)];
          if (wVal <= 0) continue;
          const a = Math.round(peakAlpha * wVal);
          const outIdx = outRow + nx;
          if (a > finalAlpha[outIdx]) {
            finalAlpha[outIdx] = a;
          }
        }
      }
    }
  }


  return finalAlpha;
}


/**
 * Converts an uploaded photo into either delicate Fine Line Art or chunky Bold Cartoony coloring pages
 * using an edge-preserving bilateral filter, Scharr gradients, Canny NMS edge thinning,
 * hysteresis dual-thresholding with speckle cleanup, and anti-aliased ink weight rendering.
 */
export function convertImageToLineArt(
  img: HTMLImageElement | HTMLCanvasElement,
  options: LineArtOptions,
  targetWidth = 900,
  targetHeight = 1200
): LineArtResult {
  const workCanvas = document.createElement('canvas');
  workCanvas.width = targetWidth;
  workCanvas.height = targetHeight;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) {
    throw new Error('Could not initialize 2D canvas context.');
  }


  // Fit source image cleanly inside 3:4 portrait coloring page with crisp white margins
  wCtx.fillStyle = '#FFFFFF';
  wCtx.fillRect(0, 0, targetWidth, targetHeight);


  const srcW = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const srcH = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const pad = Math.round(targetWidth * 0.04);
  const availW = targetWidth - pad * 2;
  const availH = targetHeight - pad * 2;
  const scale = Math.min(availW / Math.max(1, srcW), availH / Math.max(1, srcH));
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const offsetX = Math.round((targetWidth - drawW) / 2);
  const offsetY = Math.round((targetHeight - drawH) / 2);


  wCtx.drawImage(img, offsetX, offsetY, drawW, drawH);


  const imgData = wCtx.getImageData(0, 0, targetWidth, targetHeight);
  const px = imgData.data;
  const total = targetWidth * targetHeight;


  // Luminance extraction
  const gray = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    gray[i] = 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2];
  }


  const isBold = options.mode === 'bold';
  const detailNorm = Math.max(0.1, Math.min(1, options.detail / 100));
  const contrastNorm = Math.max(0.1, Math.min(1, options.contrast / 100));


  // Step 1: Fast Edge-Preserving Bilateral Filter
  // Dual-pass smoothing flattens background foliage/gravel/skin noise while keeping crisp silhouettes
  const sigmaRange = isBold ? 34 - detailNorm * 9 : 26 - detailNorm * 7;
  let filtered = bilateralFilterGray(
    gray,
    targetWidth,
    targetHeight,
    isBold ? 4 : 3,
    isBold ? 3.4 : 2.5,
    sigmaRange
  );
  filtered = bilateralFilterGray(
    filtered,
    targetWidth,
    targetHeight,
    isBold ? 3 : 2,
    isBold ? 2.8 : 2.0,
    sigmaRange * 0.88
  );


  // Step 2: Scharr Gradient Magnitude & Orientation
  const { mag, gxArr, gyArr } = computeScharrGradients(filtered, targetWidth, targetHeight);


  // Step 3: Canny Non-Maximum Suppression (crisp 1px ridges)
  const nms = nonMaximumSuppression(mag, gxArr, gyArr, targetWidth, targetHeight);


  // Suppress artificial gradient along the white letterbox margin so only interior artwork is traced
  const innerX0 = Math.max(1, offsetX + 2);
  const innerY0 = Math.max(1, offsetY + 2);
  const innerX1 = Math.min(targetWidth - 2, offsetX + drawW - 3);
  const innerY1 = Math.min(targetHeight - 2, offsetY + drawH - 3);


  let nonZeroSum = 0;
  let nonZeroCount = 0;
  for (let y = 0; y < targetHeight; y++) {
    const row = y * targetWidth;
    for (let x = 0; x < targetWidth; x++) {
      const idx = row + x;
      if (x < innerX0 || x > innerX1 || y < innerY0 || y > innerY1) {
        nms[idx] = 0;
      } else if (nms[idx] > 2.5) {
        nonZeroSum += nms[idx];
        nonZeroCount++;
      }
    }
  }


  // Adaptive + slider-driven dual thresholds for hysteresis
  const meanRidge = nonZeroCount > 0 ? nonZeroSum / nonZeroCount : 24;
  const baseHigh = isBold
    ? 44 - detailNorm * 28
    : 34 - detailNorm * 23;
  const adaptiveScale = Math.max(0.65, Math.min(1.45, meanRidge / 24));
  const contrastTighten = 1 + (contrastNorm - 0.5) * 0.25;
  const highThreshold = Math.max(7, baseHigh * adaptiveScale * contrastTighten);
  const lowThreshold = highThreshold * (isBold ? 0.42 : 0.38);


  // Step 4: Hysteresis Dual-Thresholding + Isolated Speckle Cleanup
  const minComponentPixels = isBold
    ? Math.max(14, Math.round(30 - detailNorm * 14))
    : Math.max(10, Math.round(20 - detailNorm * 9));
  const rawEdges = hysteresisAndDespeckle(
    nms,
    targetWidth,
    targetHeight,
    lowThreshold,
    highThreshold,
    minComponentPixels
  );
  const edges = bridgeContourGaps(rawEdges, targetWidth, targetHeight);


  // Step 5: Clean Anti-Aliased Ink Weight
  const finalAlpha = renderAntiAliasedInkAlpha(
    edges,
    nms,
    targetWidth,
    targetHeight,
    options,
    lowThreshold,
    highThreshold
  );


  // Render white preview and transparent ink overlay
  const whiteCanvas = document.createElement('canvas');
  whiteCanvas.width = targetWidth;
  whiteCanvas.height = targetHeight;
  const whiteCtx = whiteCanvas.getContext('2d')!;
  const whiteImgData = whiteCtx.createImageData(targetWidth, targetHeight);


  const transCanvas = document.createElement('canvas');
  transCanvas.width = targetWidth;
  transCanvas.height = targetHeight;
  const transCtx = transCanvas.getContext('2d')!;
  const transImgData = transCtx.createImageData(targetWidth, targetHeight);


  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const a = finalAlpha[i];
    const inkShade = 22;


    // White preview
    const inv = 1 - a / 255;
    const grayVal = Math.round(inkShade * (a / 255) + 255 * inv);
    whiteImgData.data[p] = grayVal;
    whiteImgData.data[p + 1] = grayVal;
    whiteImgData.data[p + 2] = grayVal;
    whiteImgData.data[p + 3] = 255;


    // Transparent ink overlay
    transImgData.data[p] = inkShade;
    transImgData.data[p + 1] = inkShade - 2;
    transImgData.data[p + 2] = inkShade - 4;
    transImgData.data[p + 3] = a;
  }


  whiteCtx.putImageData(whiteImgData, 0, 0);
  transCtx.putImageData(transImgData, 0, 0);


  // Subtle clean ink border frame around artwork
  const frameStroke = isBold ? 4 : 2;
  for (const c of [whiteCtx, transCtx]) {
    c.strokeStyle = '#181614';
    c.lineWidth = frameStroke;
    c.strokeRect(offsetX, offsetY, drawW, drawH);
  }


  return {
    previewWhiteDataUrl: whiteCanvas.toDataURL('image/png'),
    transparentOverlayDataUrl: transCanvas.toDataURL('image/png'),
    width: targetWidth,
    height: targetHeight,
  };
}


/**
 * Prepares an already-drawn coloring page image directly for coloring with ZERO line-generation edits.
 * Keeps original black ink lines intact and converts white paper to transparent so paint flows cleanly underneath.
 */
export function prepareDirectColoringImage(
  img: HTMLImageElement | HTMLCanvasElement,
  targetWidth = 900,
  targetHeight = 1200
): LineArtResult {
  const whiteCanvas = document.createElement('canvas');
  whiteCanvas.width = targetWidth;
  whiteCanvas.height = targetHeight;
  const wCtx = whiteCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) {
    throw new Error('Could not initialize 2D canvas context.');
  }


  wCtx.fillStyle = '#FFFFFF';
  wCtx.fillRect(0, 0, targetWidth, targetHeight);


  const srcW = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const srcH = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const scale = Math.min(targetWidth / Math.max(1, srcW), targetHeight / Math.max(1, srcH));
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const offsetX = Math.round((targetWidth - drawW) / 2);
  const offsetY = Math.round((targetHeight - drawH) / 2);


  wCtx.drawImage(img, offsetX, offsetY, drawW, drawH);


  const transCanvas = document.createElement('canvas');
  transCanvas.width = targetWidth;
  transCanvas.height = targetHeight;
  renderRasterLineArtToOverlay(whiteCanvas, transCanvas);


  return {
    previewWhiteDataUrl: whiteCanvas.toDataURL('image/png'),
    transparentOverlayDataUrl: transCanvas.toDataURL('image/png'),
    width: targetWidth,
    height: targetHeight,
  };
}


/**
 * Converts a black-on-white raster coloring page image into pure dark ink on transparent background
 * so colors painted underneath stay 100% vivid and free of gray paper haze or pastel tints.
 */
export function renderRasterLineArtToOverlay(
  img: HTMLImageElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement
): void {
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;


  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tCtx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tCtx) return;


  tCtx.fillStyle = '#FFFFFF';
  tCtx.fillRect(0, 0, w, h);


  const srcW = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const srcH = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const scale = Math.min(w / Math.max(1, srcW), h / Math.max(1, srcH));
  const dw = srcW * scale;
  const dh = srcH * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  tCtx.drawImage(img, dx, dy, dw, dh);


  const srcData = tCtx.getImageData(0, 0, w, h);
  const outData = ctx.createImageData(w, h);
  const s = srcData.data;
  const o = outData.data;


  // Threshold off-white paper & faint pastel color tints cleanly to transparent while keeping crisp dark ink
  for (let i = 0; i < s.length; i += 4) {
    const r = s[i];
    const g = s[i + 1];
    const b = s[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;


    // Light pastel tint (e.g., pale blue/yellow wash) becomes clean transparent paper
    if (lum >= 216 || (lum >= 145 && chroma > 28)) {
      o[i] = 20;
      o[i + 1] = 18;
      o[i + 2] = 16;
      o[i + 3] = 0;
    } else if (lum <= 95) {
      o[i] = 20;
      o[i + 1] = 18;
      o[i + 2] = 16;
      o[i + 3] = 255;
    } else {
      const alpha = Math.round(((216 - lum) / (216 - 95)) * 255);
      o[i] = 20;
      o[i + 1] = 18;
      o[i + 2] = 16;
      o[i + 3] = alpha;
    }
  }


  ctx.clearRect(0, 0, w, h);
  ctx.putImageData(outData, 0, 0);
}