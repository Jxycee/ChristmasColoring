import { drawPaper, type Paper } from './paper';
export type KeepsakePresetId =
  | 'none'
  | 'hearth-cardstock'
  | 'scrapbook-2000s'
  | 'frosted-postcard'
  | 'watercolor-press';


export type LineTintId = 'ink' | 'sepia' | 'gold' | 'midnight';


export const KEEPSAKE_PRESETS: Array<{ id: KeepsakePresetId; label: string; description: string }> = [
  {
    id: 'none',
    label: 'Clean Page',
    description: 'Crisp white studio page with no framing or color grading.',
  },
  {
    id: 'hearth-cardstock',
    label: 'Hearth Cardstock',
    description: 'Warm cream cotton cardstock, cozy amber vignette, and heirloom gold trim.',
  },
  {
    id: 'scrapbook-2000s',
    label: '2000s Scrapbook',
    description: 'Nostalgic cream mat border, warm glossy print tone, and corner tape accents.',
  },
  {
    id: 'frosted-postcard',
    label: 'Frosted Postcard',
    description: 'Winter ice-blue postcard frame with crystalline frost vignette and trim.',
  },
  {
    id: 'watercolor-press',
    label: 'Watercolor Press',
    description: 'Cold-press cotton grain, soft deckle impression, and airy studio warmth.',
  },
];


export const LINE_TINT_OPTIONS: Array<{ id: LineTintId; label: string; hex: string }> = [
  { id: 'ink', label: 'Classic Ink', hex: '#141414' },
  { id: 'sepia', label: 'Warm Sepia', hex: '#4A3222' },
  { id: 'gold', label: 'Gold Foil', hex: '#B8862D' },
  { id: 'midnight', label: 'Midnight', hex: '#1E2D45' },
];


interface PresetConfig {
  paperHex: string;
  grainAlpha: number;
  grainWarmth: number;
  insetRatioX: number;
  insetRatioTop: number;
  insetRatioBottom: number;
  vignetteColor: string;
  vignetteStrength: number;
  gradeTint: string;
  gradeAlpha: number;
  signatureColor: string;
}


const PRESET_CONFIGS: Record<KeepsakePresetId, PresetConfig> = {
  none: {
    paperHex: '#FFFFFF',
    grainAlpha: 0,
    grainWarmth: 0,
    insetRatioX: 0,
    insetRatioTop: 0,
    insetRatioBottom: 0,
    vignetteColor: 'rgba(0,0,0,0)',
    vignetteStrength: 0,
    gradeTint: 'rgba(0,0,0,0)',
    gradeAlpha: 0,
    signatureColor: '#3A342E',
  },
  'hearth-cardstock': {
    paperHex: '#FAF3E6',
    grainAlpha: 0.14,
    grainWarmth: 12,
    insetRatioX: 0.052,
    insetRatioTop: 0.052,
    insetRatioBottom: 0.088,
    vignetteColor: 'rgba(92, 54, 24, 0.24)',
    vignetteStrength: 0.24,
    gradeTint: '#F7C98B',
    gradeAlpha: 0.06,
    signatureColor: '#5B3D24',
  },
  'scrapbook-2000s': {
    paperHex: '#FBF8F1',
    grainAlpha: 0.07,
    grainWarmth: 6,
    insetRatioX: 0.06,
    insetRatioTop: 0.055,
    insetRatioBottom: 0.105,
    vignetteColor: 'rgba(84, 52, 62, 0.18)',
    vignetteStrength: 0.18,
    gradeTint: '#F5C2C7',
    gradeAlpha: 0.045,
    signatureColor: '#524044',
  },
  'frosted-postcard': {
    paperHex: '#F1F7FC',
    grainAlpha: 0.09,
    grainWarmth: -8,
    insetRatioX: 0.055,
    insetRatioTop: 0.055,
    insetRatioBottom: 0.095,
    vignetteColor: 'rgba(42, 82, 128, 0.2)',
    vignetteStrength: 0.2,
    gradeTint: '#CBE6FF',
    gradeAlpha: 0.06,
    signatureColor: '#294868',
  },
  'watercolor-press': {
    paperHex: '#F8F4EC',
    grainAlpha: 0.22,
    grainWarmth: 8,
    insetRatioX: 0.045,
    insetRatioTop: 0.045,
    insetRatioBottom: 0.08,
    vignetteColor: 'rgba(110, 92, 68, 0.14)',
    vignetteStrength: 0.14,
    gradeTint: '#FFF1D6',
    gradeAlpha: 0.04,
    signatureColor: '#4F4438',
  },
};


function createPaperGrainTile(warmth: number): HTMLCanvasElement {
  const tileSize = 144;
  const tile = document.createElement('canvas');
  tile.width = tileSize;
  tile.height = tileSize;
  const ctx = tile.getContext('2d');
  if (!ctx) return tile;


  const img = ctx.createImageData(tileSize, tileSize);
  const data = img.data;
  let state = 0x9e3779b9;


  const nextRand = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };


  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      const idx = (y * tileSize + x) * 4;
      // Combine fine tooth with gentle horizontal cotton fiber wave
      const fine = (nextRand() - 0.5) * 44;
      const fiber = Math.sin((y / tileSize) * Math.PI * 18 + Math.cos((x / tileSize) * Math.PI * 6)) * 7;
      const base = 128 + fine + fiber;
      data[idx] = Math.max(0, Math.min(255, Math.round(base + warmth)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(base + warmth * 0.45)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(base - warmth * 0.7)));
      data[idx + 3] = 255;
    }
  }


  ctx.putImageData(img, 0, 0);
  return tile;
}


function buildTintedLineArt(lineArtCanvas: HTMLCanvasElement, lineTint: LineTintId): HTMLCanvasElement {
  if (lineTint === 'ink') {
    return lineArtCanvas;
  }


  const w = lineArtCanvas.width;
  const h = lineArtCanvas.height;
  const tinted = document.createElement('canvas');
  tinted.width = w;
  tinted.height = h;
  const ctx = tinted.getContext('2d');
  if (!ctx) return lineArtCanvas;


  ctx.drawImage(lineArtCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';


  if (lineTint === 'gold') {
    // Rich gold foil sheen anchored on #B8862D
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#D4A847');
    grad.addColorStop(0.35, '#B8862D');
    grad.addColorStop(0.65, '#CFA143');
    grad.addColorStop(1, '#9A6D1F');
    ctx.fillStyle = grad;
  } else {
    const match = LINE_TINT_OPTIONS.find((opt) => opt.id === lineTint);
    ctx.fillStyle = match ? match.hex : '#141414';
  }


  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return tinted;
}


function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string
): void {
  const inner = radius * 0.28;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx + inner, cy - inner);
  ctx.lineTo(cx + radius, cy);
  ctx.lineTo(cx + inner, cy + inner);
  ctx.lineTo(cx, cy + radius);
  ctx.lineTo(cx - inner, cy + inner);
  ctx.lineTo(cx - radius, cy);
  ctx.lineTo(cx - inner, cy - inner);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}


function drawPresetBorder(
  ctx: CanvasRenderingContext2D,
  preset: KeepsakePresetId,
  width: number,
  height: number,
  artX: number,
  artY: number,
  artW: number,
  artH: number
): void {
  if (preset === 'none') return;


  const minDim = Math.min(width, height);
  const strokeUnit = Math.max(1, minDim * 0.0022);


  if (preset === 'hearth-cardstock') {
    ctx.save();
    // Outer warm heirloom gold double rule
    const pad = Math.max(8, minDim * 0.02);
    ctx.strokeStyle = 'rgba(184, 134, 45, 0.72)';
    ctx.lineWidth = strokeUnit * 1.3;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);


    ctx.strokeStyle = 'rgba(184, 134, 45, 0.38)';
    ctx.lineWidth = strokeUnit * 0.85;
    ctx.strokeRect(artX - strokeUnit * 2, artY - strokeUnit * 2, artW + strokeUnit * 4, artH + strokeUnit * 4);


    // Subtle corner diamond accents
    const starR = Math.max(4, minDim * 0.0085);
    const starColor = 'rgba(184, 134, 45, 0.78)';
    drawFourPointStar(ctx, pad, pad, starR, starColor);
    drawFourPointStar(ctx, width - pad, pad, starR, starColor);
    drawFourPointStar(ctx, pad, height - pad, starR, starColor);
    drawFourPointStar(ctx, width - pad, height - pad, starR, starColor);
    ctx.restore();
  } else if (preset === 'scrapbook-2000s') {
    ctx.save();
    // Crisp photo-print border around artwork
    ctx.strokeStyle = 'rgba(120, 98, 92, 0.34)';
    ctx.lineWidth = strokeUnit * 1.1;
    ctx.strokeRect(artX, artY, artW, artH);


    // Subtle dashed scrapbook stitch along outer edge
    const stitchPad = Math.max(10, minDim * 0.022);
    ctx.strokeStyle = 'rgba(176, 132, 138, 0.48)';
    ctx.lineWidth = strokeUnit;
    ctx.setLineDash([strokeUnit * 4.5, strokeUnit * 3.2]);
    ctx.strokeRect(stitchPad, stitchPad, width - stitchPad * 2, height - stitchPad * 2);
    ctx.setLineDash([]);


    // Translucent diagonal washi-tape corners at top-left & top-right
    const tapeW = Math.max(36, minDim * 0.105);
    const tapeH = Math.max(12, minDim * 0.028);
    const drawTape = (cx: number, cy: number, angle: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(232, 186, 178, 0.52)';
      ctx.fillRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
      ctx.restore();
    };


    drawTape(artX + tapeW * 0.28, artY + tapeH * 0.15, -0.58);
    drawTape(artX + artW - tapeW * 0.28, artY + tapeH * 0.15, 0.58);
    ctx.restore();
  } else if (preset === 'frosted-postcard') {
    ctx.save();
    const outerPad = Math.max(10, minDim * 0.022);
    // Frosted winter blue outer border
    ctx.strokeStyle = 'rgba(72, 118, 166, 0.55)';
    ctx.lineWidth = strokeUnit * 1.4;
    ctx.strokeRect(outerPad, outerPad, width - outerPad * 2, height - outerPad * 2);


    // Crisp silver-ice inner mat frame
    ctx.strokeStyle = 'rgba(130, 172, 212, 0.65)';
    ctx.lineWidth = strokeUnit;
    ctx.strokeRect(artX - strokeUnit * 1.5, artY - strokeUnit * 1.5, artW + strokeUnit * 3, artH + strokeUnit * 3);


    // Delicate icy corner stars
    const starR = Math.max(4.5, minDim * 0.009);
    const iceColor = 'rgba(92, 146, 198, 0.72)';
    drawFourPointStar(ctx, outerPad + starR * 1.6, outerPad + starR * 1.6, starR, iceColor);
    drawFourPointStar(ctx, width - outerPad - starR * 1.6, outerPad + starR * 1.6, starR, iceColor);
    drawFourPointStar(ctx, outerPad + starR * 1.6, height - outerPad - starR * 1.6, starR, iceColor);
    drawFourPointStar(ctx, width - outerPad - starR * 1.6, height - outerPad - starR * 1.6, starR, iceColor);
    ctx.restore();
  } else if (preset === 'watercolor-press') {
    ctx.save();
    // Subtle museum-press debossed bevel around artwork
    ctx.strokeStyle = 'rgba(128, 112, 92, 0.26)';
    ctx.lineWidth = strokeUnit * 1.1;
    ctx.strokeRect(artX - strokeUnit, artY - strokeUnit, artW + strokeUnit * 2, artH + strokeUnit * 2);


    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = strokeUnit * 0.9;
    ctx.strokeRect(artX + strokeUnit * 0.5, artY + strokeUnit * 0.5, artW - strokeUnit, artH - strokeUnit);
    ctx.restore();
  }
}


function drawSignatureAndDate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  artX: number,
  artY: number,
  artW: number,
  artH: number,
  preset: KeepsakePresetId,
  lineTint: LineTintId,
  signatureText?: string,
  dateText?: string
): void {
  const sig = signatureText?.trim() ?? '';
  const date = dateText?.trim() ?? '';
  if (!sig && !date) return;


  const minDim = Math.min(width, height);
  const sigFontSize = Math.max(16, Math.round(minDim * 0.032));
  const dateFontSize = Math.max(11, Math.round(minDim * 0.017));


  const config = PRESET_CONFIGS[preset];
  let inkColor = config.signatureColor;
  if (lineTint !== 'ink') {
    const tintOpt = LINE_TINT_OPTIONS.find((opt) => opt.id === lineTint);
    if (tintOpt) inkColor = tintOpt.hex;
  }


  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';


  const rightX = preset === 'none' ? width - Math.max(20, minDim * 0.032) : artX + artW;
  const bottomZoneTop = artY + artH;
  const bottomZoneHeight = height - bottomZoneTop;


  let baselineY: number;
  if (preset === 'none') {
    baselineY = height - Math.max(18, minDim * 0.028);
  } else {
    baselineY = bottomZoneTop + bottomZoneHeight * 0.62;
  }


  if (preset === 'none') {
    // Soft paper halo behind handwritten text when there is no bottom mat margin
    ctx.shadowColor = 'rgba(255, 255, 255, 0.88)';
    ctx.shadowBlur = Math.max(4, minDim * 0.008);
  }


  ctx.fillStyle = inkColor;


  if (sig && date) {
    ctx.font = `italic 500 ${sigFontSize}px "Snell Roundhand", "Apple Chancery", "Brush Script MT", "Segoe Script", Georgia, cursive`;
    ctx.globalAlpha = 0.88;
    ctx.fillText(sig, rightX, baselineY - dateFontSize * 0.55);


    ctx.font = `400 ${dateFontSize}px Georgia, "Times New Roman", serif`;
    ctx.globalAlpha = 0.68;
    ctx.fillText(date, rightX, baselineY + dateFontSize * 0.72);
  } else if (sig) {
    ctx.font = `italic 500 ${sigFontSize}px "Snell Roundhand", "Apple Chancery", "Brush Script MT", "Segoe Script", Georgia, cursive`;
    ctx.globalAlpha = 0.88;
    ctx.fillText(sig, rightX, baselineY + sigFontSize * 0.16);
  } else if (date) {
    ctx.font = `400 ${dateFontSize}px Georgia, "Times New Roman", serif`;
    ctx.globalAlpha = 0.74;
    ctx.fillText(date, rightX, baselineY + dateFontSize * 0.25);
  }


  ctx.restore();
}


/**
 * Composites a print- and share-ready keepsake canvas combining paper base,
 * procedural paper grain, painted artwork, optional FX canvas, tinted line art,
 * cozy vignette/lighting grade, framed preset border, and corner signature/date.
 */
export function renderKeepsakeComposite(params: {
  paper?: Paper;
  paintCanvas: HTMLCanvasElement;
  lineArtCanvas: HTMLCanvasElement;
  fxCanvas?: HTMLCanvasElement | null;
  preset: KeepsakePresetId;
  lineTint: LineTintId;
  signatureText?: string;
  dateText?: string;
}): HTMLCanvasElement {
  const { paintCanvas, lineArtCanvas, fxCanvas, preset, lineTint, signatureText, dateText } = params;


  const width = paintCanvas.width || lineArtCanvas.width || 900;
  const height = paintCanvas.height || lineArtCanvas.height || 1200;


  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return out;


  const config = PRESET_CONFIGS[preset] ?? PRESET_CONFIGS.none;


  // 1. Paper base
  ctx.fillStyle = config.paperHex;
  ctx.fillRect(0, 0, width, height);


  // Compute artwork rect (full-bleed for 'none', matted for framed presets)
  const insetX = Math.round(width * config.insetRatioX);
  const insetTop = Math.round(height * config.insetRatioTop);
  const insetBottom = Math.round(height * config.insetRatioBottom);
  const artX = insetX;
  const artY = insetTop;
  const artW = Math.max(1, width - insetX * 2);
  const artH = Math.max(1, height - insetTop - insetBottom);


  // Subtle recessed paper window for framed presets
  if (preset !== 'none') {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(35, 25, 18, 0.12)';
    ctx.shadowBlur = Math.max(6, Math.min(width, height) * 0.014);
    ctx.shadowOffsetY = Math.max(2, Math.min(width, height) * 0.004);
    ctx.fillRect(artX, artY, artW, artH);
    ctx.restore();
  }


  // 2. Paint layer + optional FX layer + tinted line art inside artwork window
  ctx.save();
  ctx.beginPath();
  ctx.rect(artX, artY, artW, artH);
  ctx.clip();


  if (params.paper) {
    ctx.save();
    ctx.translate(artX, artY);
    drawPaper(ctx, params.paper, artW, artH);
    ctx.restore();
  } else {
    ctx.fillStyle = preset === 'none' ? '#FFFFFF' : config.paperHex;
    ctx.fillRect(artX, artY, artW, artH);
  }


  ctx.drawImage(paintCanvas, artX, artY, artW, artH);


  if (fxCanvas && fxCanvas.width > 0 && fxCanvas.height > 0) {
    ctx.drawImage(fxCanvas, artX, artY, artW, artH);
  }


  const tintedLineArt = buildTintedLineArt(lineArtCanvas, lineTint);
  ctx.drawImage(tintedLineArt, artX, artY, artW, artH);
  ctx.restore();


  // 3. Procedural paper grain overlay (subtle cotton/cardstock tooth across entire print)
  if (config.grainAlpha > 0) {
    const grainTile = createPaperGrainTile(config.grainWarmth);
    const pattern = ctx.createPattern(grainTile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = config.grainAlpha;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }


  // 4. Cozy lighting grade wash + soft radial vignette
  if (config.gradeAlpha > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = config.gradeAlpha;
    ctx.fillStyle = config.gradeTint;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }


  if (config.vignetteStrength > 0) {
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.48;
    const innerR = Math.min(width, height) * 0.36;
    const outerR = Math.hypot(width * 0.58, height * 0.58);
    const vignette = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.72, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, config.vignetteColor);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }


  // 5. Preset border & frame details
  drawPresetBorder(ctx, preset, width, height, artX, artY, artW, artH);


  // 6. Handwritten corner signature & date
  drawSignatureAndDate(
    ctx,
    width,
    height,
    artX,
    artY,
    artW,
    artH,
    preset,
    lineTint,
    signatureText,
    dateText
  );


  return out;
}


/**
 * Shares an exported image/video blob via iPadOS native share sheet when supported,
 * falling back cleanly to a browser file download. Never throws on user cancel.
 */
export async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  title: string
): Promise<'shared' | 'downloaded'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    const shareData: ShareData = { files: [file], title };


    let canNativeShare = false;
    try {
      canNativeShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    } catch {
      canNativeShare = false;
    }


    if (canNativeShare) {
      try {
        await navigator.share(shareData);
        return 'shared';
      } catch (err) {
        const errorName =
          err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : '';
        // User dismissed the iPadOS share sheet: exit gracefully without throwing
        if (errorName === 'AbortError') {
          return 'shared';
        }
        // Any other share failure falls through to <a download>
      }
    }
  }


  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 4000);
  }


  return 'downloaded';
}