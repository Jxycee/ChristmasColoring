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
 * Separable box blur on a single-channel Float32Array grayscale buffer.
 */
function boxBlurGray(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return new Float32Array(src);
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const inv = 1 / (radius * 2 + 1);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -radius; x <= radius; x++) {
      sum += src[row + Math.min(w - 1, Math.max(0, x))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum * inv;
      const addX = Math.min(w - 1, x + radius + 1);
      const subX = Math.max(0, x - radius);
      sum += src[row + addX] - src[row + subX];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) {
      sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum * inv;
      const addY = Math.min(h - 1, y + radius + 1);
      const subY = Math.max(0, y - radius);
      sum += tmp[addY * w + x] - tmp[subY * w + x];
    }
  }

  return dst;
}

/**
 * Morphological dilation (thickens dark ink strokes cleanly for bold cartoony coloring book lines).
 */
function dilateMask(src: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  if (radius <= 0) return src;
  const dst = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      let maxVal = 0;
      for (let ny = y0; ny <= y1; ny++) {
        const dy = ny - y;
        const row = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const dx = nx - x;
          if (dx * dx + dy * dy <= radius * radius + 0.5) {
            const v = src[row + nx];
            if (v > maxVal) {
              maxVal = v;
              if (maxVal === 255) break;
            }
          }
        }
        if (maxVal === 255) break;
      }
      dst[y * w + x] = maxVal;
    }
  }
  return dst;
}

/**
 * Converts an uploaded photo into either delicate Fine Line Art or chunky Bold Cartoony coloring pages.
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

  // Step 1: Luminance extraction
  const gray = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    gray[i] = 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2];
  }

  const isBold = options.mode === 'bold';

  // Step 2: Pre-smooth aggressively for cartoony mode to eliminate fine photo texture/noise
  const smooth = isBold
    ? boxBlurGray(boxBlurGray(gray, targetWidth, targetHeight, 2), targetWidth, targetHeight, 2)
    : boxBlurGray(gray, targetWidth, targetHeight, 1);

  // Step 3: Sobel gradient magnitude + Difference of Gaussians for rich artistic contours
  const broad = boxBlurGray(smooth, targetWidth, targetHeight, isBold ? 4 : 3);
  const inkMask = new Uint8Array(total);

  // Map user sliders cleanly to edge thresholds
  const detailNorm = Math.max(0.1, Math.min(1, options.detail / 100));
  const contrastNorm = Math.max(0.1, Math.min(1, options.contrast / 100));
  const sobelThreshold = isBold
    ? 68 - detailNorm * 44
    : 52 - detailNorm * 36;
  const dogThreshold = isBold
    ? 14 - detailNorm * 9
    : 10 - detailNorm * 7;

  for (let y = 1; y < targetHeight - 1; y++) {
    const row = y * targetWidth;
    for (let x = 1; x < targetWidth - 1; x++) {
      const idx = row + x;
      const tl = smooth[idx - targetWidth - 1];
      const tc = smooth[idx - targetWidth];
      const tr = smooth[idx - targetWidth + 1];
      const ml = smooth[idx - 1];
      const mr = smooth[idx + 1];
      const bl = smooth[idx + targetWidth - 1];
      const bc = smooth[idx + targetWidth];
      const br = smooth[idx + targetWidth + 1];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gx * gx + gy * gy) * 0.45;
      const dog = broad[idx] - smooth[idx];

      if (isBold) {
        // Bold cartoony mode: crisp binary contour thresholding
        if (mag > sobelThreshold || dog > dogThreshold + 3.5) {
          inkMask[idx] = 255;
        }
      } else {
        // Fine line art mode: delicate anti-aliased ink intensity
        const edgeStrength = Math.max(
          (mag - sobelThreshold) * (2.6 + contrastNorm * 3.4),
          (dog - dogThreshold) * (10 + contrastNorm * 14)
        );
        if (edgeStrength > 0) {
          inkMask[idx] = Math.min(255, Math.round(edgeStrength));
        }
      }
    }
  }

  // Step 4: Line thickening for bold cartoony look or thicker fine-art pens
  const dilateRadius = isBold
    ? Math.max(1, Math.round(options.thickness * 0.9))
    : Math.max(0, Math.round((options.thickness - 1) * 0.5));

  const thickened = dilateRadius > 0 ? dilateMask(inkMask, targetWidth, targetHeight, dilateRadius) : inkMask;

  // Step 5: Smooth slightly in bold mode so thickened lines feel hand-inked instead of blocky
  const finalAlpha = new Uint8Array(total);
  if (isBold) {
    const asFloat = new Float32Array(total);
    for (let i = 0; i < total; i++) asFloat[i] = thickened[i];
    const softened = boxBlurGray(asFloat, targetWidth, targetHeight, 1);
    const cutoff = 115 - contrastNorm * 35;
    for (let i = 0; i < total; i++) {
      const v = softened[i];
      if (v > cutoff) {
        finalAlpha[i] = Math.min(255, Math.round(((v - cutoff) / (255 - cutoff)) * 255 * 1.45));
      }
    }
  } else {
    for (let i = 0; i < total; i++) {
      const v = thickened[i];
      finalAlpha[i] = v > 22 ? Math.min(255, Math.round(v * (0.9 + contrastNorm * 0.4))) : 0;
    }
  }

  // Draw crisp decorative outer border frame for finished coloring page polish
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
