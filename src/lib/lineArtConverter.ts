export type LineArtPreset = 'balanced' | 'portrait' | 'pets' | 'scene' | 'cleanup';

export interface LineArtOptions {
  mode: 'fine' | 'bold';
  /** 1 to 5 */
  thickness: number;
  /** 10 to 100 — higher keeps more subtle details */
  detail: number;
  /** 10 to 100 — higher makes lines darker and cleaner */
  contrast: number;
  /** Subject-aware tuning preset */
  preset?: LineArtPreset;
  /** Seal 1-2px contour micro-gaps so Tap-to-Fill never leaks */
  closeGaps?: boolean;
}

export interface LineArtResult {
  previewWhiteDataUrl: string;
  transparentOverlayDataUrl: string;
  width: number;
  height: number;
}

// Local linear regression against luminance. A sliding box keeps work independent of radius.
// Work in-place on the converter's disposable channels, processing luminance last.
function guidedSmooth(lum: Float32Array, rg: Float32Array, by: Float32Array,
  w: number, h: number, r: number, sigma: number) {
  const n = w * h,
    scratch = new Float32Array(n);
  function mean(src: Float32Array, dst: Float32Array) {
    function pass(input: Float32Array, out: Float32Array, lines: number, len: number, step: number, pitch: number) {
      for (let l = 0; l < lines; l++) {
        const base = l * pitch;
        let sum = 0;
        for (let i = -r; i < len; i++) {
          if (i + r < len) sum += input[base + (i + r) * step];
          if (i > r) sum -= input[base + (i - r - 1) * step];
          if (i >= 0) out[base + i * step] = sum / (1 + Math.min(i, r) + Math.min(len - 1 - i, r));
        }
      }
    }
    pass(src, scratch, h, w, 1, w);
    pass(scratch, dst, w, h, w, 1);
    return dst;
  }
  // The horizontal pass finishes in scratch before the vertical pass writes dst.
  const ml = mean(lum, new Float32Array(n));
  const variance = new Float32Array(n);
  const slope = new Float32Array(n);
  const offset = new Float32Array(n);
  function cross(ch: Float32Array, dst: Float32Array) {
    for (let i = 0; i < n; i++) dst[i] = ch[i] * lum[i];
    mean(dst, dst);
  }
  cross(lum, variance);
  for (let i = 0; i < n; i++) variance[i] = Math.max(0, variance[i] - ml[i] * ml[i]);
  for (const ch of [rg, by, lum]) {
    if (ch !== lum) {
      mean(ch, offset);
      cross(ch, slope);
    }
    for (let i = 0; i < n; i++) {
      const mu = ch === lum ? ml[i] : offset[i];
      const cov = ch === lum ? variance[i] : slope[i] - mu * ml[i];
      slope[i] = cov / (variance[i] + sigma * sigma * 2);
      offset[i] = mu - slope[i] * ml[i];
    }
    mean(slope, slope);
    mean(offset, offset);
    for (let i = 0; i < n; i++) ch[i] = slope[i] * lum[i] + offset[i];
  }
}

/**
 * Fast separable edge-preserving bilateral filter on a single-channel Float32Array buffer.
 * Flattens skin, hair, fabric, and shadow noise without blurring crisp object contours.
 */
function bilateralFilterChannel(
  src: Float32Array,
  guide: Float32Array,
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

  const rangeLut = new Float32Array(256);
  const invTwoRangeSq = 1 / (2 * sigmaRange * sigmaRange);
  for (let d = 0; d < 256; d++) {
    rangeLut[d] = Math.exp(-(d * d) * invTwoRangeSq);
  }

  const tmp = new Float32Array(total);
  const dst = new Float32Array(total);

  // Horizontal pass (guided by luminance so chroma edges align tightly)
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const centerG = guide[idx];
      let sum = src[idx];
      let wSum = 1;
      for (let d = 1; d <= radius; d++) {
        const sw = spatialWeights[d];

        const lx = x - d >= 0 ? x - d : 0;
        const lIdx = row + lx;
        const lDiff = Math.abs(guide[lIdx] - centerG) | 0;
        const lw = sw * rangeLut[lDiff > 255 ? 255 : lDiff];
        sum += src[lIdx] * lw;
        wSum += lw;

        const rx = x + d < w ? x + d : w - 1;
        const rIdx = row + rx;
        const rDiff = Math.abs(guide[rIdx] - centerG) | 0;
        const rw = sw * rangeLut[rDiff > 255 ? 255 : rDiff];
        sum += src[rIdx] * rw;
        wSum += rw;
      }
      tmp[idx] = sum / wSum;
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const idx = y * w + x;
      const centerG = guide[idx];
      let sum = tmp[idx];
      let wSum = 1;
      for (let d = 1; d <= radius; d++) {
        const sw = spatialWeights[d];

        const ty = y - d >= 0 ? y - d : 0;
        const tIdx = ty * w + x;
        const tDiff = Math.abs(guide[tIdx] - centerG) | 0;
        const tw = sw * rangeLut[tDiff > 255 ? 255 : tDiff];
        sum += tmp[tIdx] * tw;
        wSum += tw;

        const by = y + d < h ? y + d : h - 1;
        const bIdx = by * w + x;
        const bDiff = Math.abs(guide[bIdx] - centerG) | 0;
        const bw = sw * rangeLut[bDiff > 255 ? 255 : bDiff];
        sum += tmp[bIdx] * bw;
        wSum += bw;
      }
      dst[idx] = sum / wSum;
    }
  }

  return dst;
}

/**
 * Fast separable 1D Gaussian blur used by XDoG (Extended Difference of Gaussians)
 * and adaptive background normalization.
 */
function gaussianBlurChannel(
  src: Float32Array,
  w: number,
  h: number,
  sigma: number
): Float32Array {
  const total = w * h;
  if (sigma <= 0.2) return new Float32Array(src);
  const radius = Math.max(1, Math.ceil(sigma * 2.5));
  const kernel = new Float32Array(radius + 1);
  const invTwoSigmaSq = 1 / (2 * sigma * sigma);
  let kSum = 1;
  kernel[0] = 1;
  for (let d = 1; d <= radius; d++) {
    const v = Math.exp(-(d * d) * invTwoSigmaSq);
    kernel[d] = v;
    kSum += 2 * v;
  }
  for (let d = 0; d <= radius; d++) kernel[d] /= kSum;

  const tmp = new Float32Array(total);
  const dst = new Float32Array(total);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let sum = src[row + x] * kernel[0];
      for (let d = 1; d <= radius; d++) {
        const lx = x - d >= 0 ? x - d : 0;
        const rx = x + d < w ? x + d : w - 1;
        sum += (src[row + lx] + src[row + rx]) * kernel[d];
      }
      tmp[row + x] = sum;
    }
  }

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let sum = tmp[y * w + x] * kernel[0];
      for (let d = 1; d <= radius; d++) {
        const ty = y - d >= 0 ? y - d : 0;
        const by = y + d < h ? y + d : h - 1;
        sum += (tmp[ty * w + x] + tmp[by * w + x]) * kernel[d];
      }
      dst[y * w + x] = sum;
    }
  }

  return dst;
}

/**
 * Di Zenzo multi-channel color structure tensor using 3x3 Scharr gradients across
 * perceptual opponent channels (L luminance, RG red-green, BY blue-yellow).
 * Captures both brightness steps AND isoluminant color boundaries (e.g., red scarf on green pine).
 */
function computeColorStructureGradients(
  lum: Float32Array,
  rg: Float32Array,
  by: Float32Array,
  w: number,
  h: number
): { mag: Float32Array; gxArr: Float32Array; gyArr: Float32Array } {
  const total = w * h;
  const mag = new Float32Array(total);
  const gxArr = new Float32Array(total);
  const gyArr = new Float32Array(total);

  const chromaWeight = 0.72;

  for (let y = 1; y < h - 1; y++) {
    const rowPrev = (y - 1) * w;
    const row = y * w;
    const rowNext = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;

      // Luminance Scharr
      const lTL = lum[rowPrev + x - 1], lTC = lum[rowPrev + x], lTR = lum[rowPrev + x + 1];
      const lML = lum[row + x - 1], lMR = lum[row + x + 1];
      const lBL = lum[rowNext + x - 1], lBC = lum[rowNext + x], lBR = lum[rowNext + x + 1];
      const gxL = (-3 * lTL - 10 * lML - 3 * lBL + 3 * lTR + 10 * lMR + 3 * lBR) * 0.0625;
      const gyL = (-3 * lTL - 10 * lTC - 3 * lTR + 3 * lBL + 10 * lBC + 3 * lBR) * 0.0625;

      // Red-Green Scharr
      const rTL = rg[rowPrev + x - 1], rTC = rg[rowPrev + x], rTR = rg[rowPrev + x + 1];
      const rML = rg[row + x - 1], rMR = rg[row + x + 1];
      const rBL = rg[rowNext + x - 1], rBC = rg[rowNext + x], rBR = rg[rowNext + x + 1];
      const gxR = (-3 * rTL - 10 * rML - 3 * rBL + 3 * rTR + 10 * rMR + 3 * rBR) * 0.0625 * chromaWeight;
      const gyR = (-3 * rTL - 10 * rTC - 3 * rTR + 3 * rBL + 10 * rBC + 3 * rBR) * 0.0625 * chromaWeight;

      // Blue-Yellow Scharr
      const bTL = by[rowPrev + x - 1], bTC = by[rowPrev + x], bTR = by[rowPrev + x + 1];
      const bML = by[row + x - 1], bMR = by[row + x + 1];
      const bBL = by[rowNext + x - 1], bBC = by[rowNext + x], bBR = by[rowNext + x + 1];
      const gxB = (-3 * bTL - 10 * bML - 3 * bBL + 3 * bTR + 10 * bMR + 3 * bBR) * 0.0625 * chromaWeight;
      const gyB = (-3 * bTL - 10 * bTC - 3 * bTR + 3 * bBL + 10 * bBC + 3 * bBR) * 0.0625 * chromaWeight;

      const gxx = gxL * gxL + gxR * gxR + gxB * gxB;
      const gyy = gyL * gyL + gyR * gyR + gyB * gyB;
      const gxy = gxL * gyL + gxR * gyR + gxB * gyB;

      const diff = gxx - gyy;
      const disc = Math.sqrt(diff * diff + 4 * gxy * gxy);
      const lambdaMax = 0.5 * (gxx + gyy + disc);
      mag[idx] = Math.sqrt(Math.max(0, lambdaMax));

      // Dominant eigenvector direction for NMS
      const angle = 0.5 * Math.atan2(2 * gxy, diff);
      gxArr[idx] = Math.cos(angle);
      gyArr[idx] = Math.sin(angle);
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
        m1 = mag[idx - 1];
        m2 = mag[idx + 1];
      } else if (absGy >= absGx * TAN_67_5) {
        m1 = mag[idx - w];
        m2 = mag[idx + w];
      } else if ((gx > 0 && gy > 0) || (gx < 0 && gy < 0)) {
        m1 = mag[idx - w - 1];
        m2 = mag[idx + w + 1];
      } else {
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
  const state = new Uint8Array(total);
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

  const edges = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (state[i] === 2) edges[i] = 1;
  }

  if (minComponentPixels <= 1) return edges;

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
 * Bridges 1px and 2px contour gaps between opposing edge pixels/endpoints
 * so coloring regions stay cleanly enclosed for Tap-to-Fill without thickening noise.
 */
function bridgeContourGaps(
  edges: Uint8Array,
  w: number,
  h: number,
  sealTwoPixelGaps: boolean
): Uint8Array {
  const pass1 = new Uint8Array(edges);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (edges[idx] === 1) continue;
      const hPair = edges[idx - 1] === 1 && edges[idx + 1] === 1;
      const vPair = edges[idx - w] === 1 && edges[idx + w] === 1;
      const d1Pair = edges[idx - w - 1] === 1 && edges[idx + w + 1] === 1;
      const d2Pair = edges[idx - w + 1] === 1 && edges[idx + w - 1] === 1;
      if (hPair || vPair || d1Pair || d2Pair) {
        pass1[idx] = 1;
      }
    }
  }

  if (!sealTwoPixelGaps) return pass1;

  // Second pass: seal 2px collinear breaks along endpoints
  const pass2 = new Uint8Array(pass1);
  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const idx = row + x;
      if (pass1[idx] === 1) continue;
      // Check if an edge ends at neighbor and resumes 2px across
      if (pass1[idx - 1] === 1 && pass1[idx + 2] === 1 && pass1[idx + 1] === 0) {
        pass2[idx] = 1;
        pass2[idx + 1] = 1;
      } else if (pass1[idx - w] === 1 && pass1[idx + 2 * w] === 1 && pass1[idx + w] === 0) {
        pass2[idx] = 1;
        pass2[idx + w] = 1;
      } else if (pass1[idx - w - 1] === 1 && pass1[idx + 2 * w + 2] === 1 && pass1[idx + w + 1] === 0) {
        pass2[idx] = 1;
        pass2[idx + w + 1] = 1;
      } else if (pass1[idx - w + 1] === 1 && pass1[idx + 2 * w - 2] === 1 && pass1[idx + w - 1] === 0) {
        pass2[idx] = 1;
        pass2[idx + w - 1] = 1;
      }
    }
  }

  return pass2;
}

/**
 * Computes soft XDoG (Extended Difference of Gaussians) contour probability in [0..1]
 * on bilateral-smoothed luminance, capturing natural hand-inked line weight variation
 * (eyes, smiles, folds, fur tufts) without noisy surface grain.
 */
function computeXdogContourWeight(
  smoothedLum: Float32Array,
  w: number,
  h: number,
  sigma: number,
  detailNorm: number,
  contrastNorm: number
): Float32Array {
  const g1 = gaussianBlurChannel(smoothedLum, w, h, sigma);
  const g2 = gaussianBlurChannel(smoothedLum, w, h, sigma * 1.65);

  // p controls crispness of edges; phi controls soft ramp slope
  const p = 14 + detailNorm * 14;
  const eps = 2.2 + (1 - detailNorm) * 4.5;
  const phi = 0.08 + contrastNorm * 0.1;

  const total = w * h;
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const diff = (1 + p) * g1[i] - p * g2[i];
    // Dark ridge when diff < eps
    if (diff < eps) {
      const ink = Math.tanh(phi * (eps - diff));
      out[i] = Math.max(0, Math.min(1, ink));
    }
  }
  return out;
}

/**
 * Renders crisp anti-aliased ink weight combining 1px thinned Chroma-Canny contour skeletons
 * with expressive XDoG tonal ink (suppressed in flat background noise).
 */
function renderAntiAliasedInkAlpha(
  edges: Uint8Array,
  nms: Float32Array,
  xdog: Float32Array,
  w: number,
  h: number,
  options: LineArtOptions,
  lowThreshold: number,
  highThreshold: number,
  innerX0: number,
  innerY0: number,
  innerX1: number,
  innerY1: number
): Uint8Array {
  const total = w * h;
  const finalAlpha = new Uint8Array(total);
  const isBold = options.mode === 'bold';
  const thickness = Math.max(1, Math.min(5, options.thickness));
  const contrastNorm = Math.max(0.1, Math.min(1, options.contrast / 100));

  const strokeRadius = isBold
    ? 0.9 + (thickness - 1) * 0.56
    : 0.38 + (thickness - 1) * 0.36;
  const aaFeather = isBold ? 0.92 : 0.85;
  const stampRad = Math.ceil(strokeRadius + aaFeather);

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
    ? 0.86 + contrastNorm * 0.14
    : 0.56 + contrastNorm * 0.42;
  const inkBoost = isBold
    ? 1.04 + contrastNorm * 0.2
    : 0.88 + contrastNorm * 0.35;

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (edges[idx] === 0) continue;

      const relStrength = Math.max(0, Math.min(1, (nms[idx] - lowThreshold) / strengthSpan));
      // Modulate peak opacity slightly with XDoG so strong real strokes feel tapered and lush
      const xdogBoost = 0.88 + 0.12 * xdog[idx];
      const peakAlpha = Math.min(
        255,
        Math.round(
          255 * Math.min(1, (minInkOpacity + (1 - minInkOpacity) * relStrength) * inkBoost * xdogBoost)
        )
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

  // Blend subtle XDoG facial/fine detail ink where it sits adjacent to real contours or high-confidence dark ink
  const xdogWeight = isBold ? 0.45 : 0.62;
  for (let y = innerY0; y <= innerY1; y++) {
    const row = y * w;
    for (let x = innerX0; x <= innerX1; x++) {
      const idx = row + x;
      const xv = xdog[idx];
      if (xv <= 0.38) continue;
      // Only reinforce crisp tonal strokes that exceed high confidence
      const xAlpha = Math.round(((xv - 0.38) / 0.62) * 255 * xdogWeight * (0.65 + 0.35 * contrastNorm));
      if (xAlpha > finalAlpha[idx]) {
        finalAlpha[idx] = xAlpha;
      }
    }
  }

  return finalAlpha;
}

/**
 * Specialized Sketch / Scanned Line-Art Cleanup pipeline:
 * Estimates uneven lighting / paper gray via large Gaussian background normalization,
 * strips paper grain & faint shadow casts, and produces razor-sharp dark ink on white.
 */
function runSketchCleanupPipeline(
  lum: Float32Array,
  w: number,
  h: number,
  options: LineArtOptions,
  offsetX: number,
  offsetY: number,
  drawW: number,
  drawH: number
): Uint8Array {
  const total = w * h;
  const bg = gaussianBlurChannel(lum, w, h, 18);
  const contrastNorm = Math.max(0.1, Math.min(1, options.contrast / 100));
  const detailNorm = Math.max(0.1, Math.min(1, options.detail / 100));

  const whitePoint = 0.86 - detailNorm * 0.1; // Pixels brighter than this relative to local bg become transparent
  const blackPoint = 0.35 + contrastNorm * 0.25;

  const finalAlpha = new Uint8Array(total);
  const x0 = Math.max(0, offsetX);
  const y0 = Math.max(0, offsetY);
  const x1 = Math.min(w - 1, offsetX + drawW - 1);
  const y1 = Math.min(h - 1, offsetY + drawH - 1);

  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    for (let x = x0; x <= x1; x++) {
      const idx = row + x;
      const localWhite = Math.max(95, bg[idx]);
      const ratio = lum[idx] / localWhite;
      if (ratio >= whitePoint) {
        finalAlpha[idx] = 0;
      } else if (ratio <= blackPoint) {
        finalAlpha[idx] = 255;
      } else {
        const t = (whitePoint - ratio) / Math.max(0.05, whitePoint - blackPoint);
        finalAlpha[idx] = Math.round(Math.min(1, Math.max(0, t)) * 255);
      }
    }
  }

  // Optional slight boldening if thickness > 2
  const extraRadius = Math.max(0, options.thickness - 2);
  if (extraRadius > 0) {
    const dilated = new Uint8Array(finalAlpha);
    for (let y = y0 + 1; y < y1; y++) {
      const row = y * w;
      for (let x = x0 + 1; x < x1; x++) {
        const idx = row + x;
        const m = Math.max(
          finalAlpha[idx],
          finalAlpha[idx - 1],
          finalAlpha[idx + 1],
          finalAlpha[idx - w],
          finalAlpha[idx + w]
        );
        if (extraRadius >= 2) {
          dilated[idx] = Math.max(m, finalAlpha[idx - w - 1], finalAlpha[idx + w + 1]);
        } else {
          dilated[idx] = m;
        }
      }
    }
    return dilated;
  }

  return finalAlpha;
}

/**
 * Converts an uploaded photo or sketch into crisp coloring-book line art using:
 * - Edge-preserving bilateral smoothing across perceptual opponent channels (L, RG, BY)
 * - Di Zenzo color structure tensor gradients (captures hue + brightness edges)
 * - Canny NMS + hysteresis + morphological gap closing (for leak-free Tap-to-Fill)
 * - Soft XDoG expressive tonal ink synthesis
 * - Dedicated Sketch Cleanup mode for scanned drawings / faint pencil pages
 */
export function convertImageToLineArt(
  img: HTMLImageElement | HTMLCanvasElement,
  options: LineArtOptions,
  targetWidth = 1200,
  targetHeight = 1600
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

  // Perceptual opponent color extraction: L (luminance), RG, BY
  const lum = new Float32Array(total);
  const rg = new Float32Array(total);
  const by = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const r = px[p];
    const g = px[p + 1];
    const b = px[p + 2];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    rg[i] = r - g;
    by[i] = 0.5 * (r + g) - b;
  }

  const preset: LineArtPreset = options.preset ?? 'balanced';
  const isBold = options.mode === 'bold';
  const detailNorm = Math.max(0.1, Math.min(1, options.detail / 100));
  const contrastNorm = Math.max(0.1, Math.min(1, options.contrast / 100));

  let finalAlpha: Uint8Array;

  if (preset === 'cleanup') {
    finalAlpha = runSketchCleanupPipeline(
      lum,
      targetWidth,
      targetHeight,
      options,
      offsetX,
      offsetY,
      drawW,
      drawH
    );
  } else {
    // Preset-tuned edge-preserving bilateral parameters
    const portraitBoost = preset === 'portrait' ? 1.25 : preset === 'pets' ? 0.92 : 1.0;
    const sigmaRange = (isBold ? 34 - detailNorm * 9 : 25 - detailNorm * 7) * portraitBoost;
    const radius1 = preset === 'portrait' ? 5 : isBold ? 4 : 3;
    const sigmaS1 = preset === 'portrait' ? 3.8 : isBold ? 3.4 : 2.5;

    let smoothL: Float32Array = lum;
    let smoothRG: Float32Array = rg;
    let smoothBY: Float32Array = by;
    if (isBold && (preset === 'portrait' || preset === 'pets')) {
      // Stronger regularization suppresses tiny fur contours. Fine retains its line detail.
      guidedSmooth(lum, rg, by, targetWidth, targetHeight, radius1, sigmaRange * (preset === 'pets' ? 1.85 : 1));
    } else {
      smoothL = bilateralFilterChannel(lum, lum, targetWidth, targetHeight, radius1, sigmaS1, sigmaRange);
      smoothL = bilateralFilterChannel(
        smoothL,
        smoothL,
        targetWidth,
        targetHeight,
        isBold ? 3 : 2,
        isBold ? 2.8 : 2.0,
        sigmaRange * 0.85
      );
      smoothRG = bilateralFilterChannel(rg, smoothL, targetWidth, targetHeight, 3, 2.5, sigmaRange * 0.9);
      smoothBY = bilateralFilterChannel(by, smoothL, targetWidth, targetHeight, 3, 2.5, sigmaRange * 0.9);
    }

    // Step 2: Di Zenzo Multi-Channel Color Structure Gradients
    const { mag, gxArr, gyArr } = computeColorStructureGradients(
      smoothL,
      smoothRG,
      smoothBY,
      targetWidth,
      targetHeight
    );

    // Step 3: Canny Non-Maximum Suppression
    const nms = nonMaximumSuppression(mag, gxArr, gyArr, targetWidth, targetHeight);

    // Suppress artificial gradient along the white letterbox margin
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

    const meanRidge = nonZeroCount > 0 ? nonZeroSum / nonZeroCount : 24;
    const presetThresholdMult =
      preset === 'portrait' ? 1.08 : preset === 'pets' ? 0.94 : 1.0;
    const baseHigh = (isBold ? 44 - detailNorm * 28 : 34 - detailNorm * 23) * presetThresholdMult;
    const adaptiveScale = Math.max(0.65, Math.min(1.48, meanRidge / 24));
    const contrastTighten = 1 + (contrastNorm - 0.5) * 0.26;
    const highThreshold = Math.max(7, baseHigh * adaptiveScale * contrastTighten);
    const lowThreshold = highThreshold * (isBold ? 0.42 : 0.38);

    const minComponentPixels = Math.max(
      10,
      Math.round((isBold ? 32 - detailNorm * 14 : 22 - detailNorm * 9) * (preset === 'portrait' ? 1.25 : 1))
    );
    const rawEdges = hysteresisAndDespeckle(
      nms,
      targetWidth,
      targetHeight,
      lowThreshold,
      highThreshold,
      minComponentPixels
    );
    const edges = bridgeContourGaps(
      rawEdges,
      targetWidth,
      targetHeight,
      options.closeGaps !== false
    );

    const xdogSigma = isBold ? 1.35 : 0.95;
    const xdog = computeXdogContourWeight(
      smoothL,
      targetWidth,
      targetHeight,
      xdogSigma,
      detailNorm,
      contrastNorm
    );

    finalAlpha = renderAntiAliasedInkAlpha(
      edges,
      nms,
      xdog,
      targetWidth,
      targetHeight,
      options,
      lowThreshold,
      highThreshold,
      innerX0,
      innerY0,
      innerX1,
      innerY1
    );
  }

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
    const inkShade = 20;

    const inv = 1 - a / 255;
    const grayVal = Math.round(inkShade * (a / 255) + 255 * inv);
    whiteImgData.data[p] = grayVal;
    whiteImgData.data[p + 1] = grayVal;
    whiteImgData.data[p + 2] = grayVal;
    whiteImgData.data[p + 3] = 255;

    transImgData.data[p] = inkShade;
    transImgData.data[p + 1] = inkShade - 2;
    transImgData.data[p + 2] = inkShade - 4;
    transImgData.data[p + 3] = a;
  }

  whiteCtx.putImageData(whiteImgData, 0, 0);
  transCtx.putImageData(transImgData, 0, 0);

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
  targetWidth = 1200,
  targetHeight = 1600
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

  for (let i = 0; i < s.length; i += 4) {
    const r = s[i];
    const g = s[i + 1];
    const b = s[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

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
