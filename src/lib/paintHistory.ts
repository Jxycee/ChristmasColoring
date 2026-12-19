// Share identical bands between immutable snapshots. Each entry is self-contained,
// so dropping an old entry or branching after Undo needs no replay or rebasing.
export type PaintFrame = readonly ImageData[];
const HEIGHT = 32;

// Read a channel offset within an immutable band, without assembling a full canvas.
export function paintBand(frame: PaintFrame, y: number) {
  return frame[Math.floor(y / HEIGHT)];
}
export function paintOffset(width:number,x:number,y:number){
  return ((y%HEIGHT)*width+x)*4;
}

export interface PaintRows {
  top: number;
  bottom: number;
}

export function capturePaint(
  ctx: CanvasRenderingContext2D,
  previous?: PaintFrame,
  rows?: PaintRows,
): PaintFrame {
  const { width, height } = ctx.canvas;
  const bands: ImageData[] = [];
  for (let y = 0; y < height; y += HEIGHT) {
    const old = previous?.[bands.length];
    // Only the buffered compositor has exact destination bounds. For fills,
    // direct rendering and decoded PNGs, inspect every row.
    if (old && rows && (y >= rows.bottom || y + HEIGHT <= rows.top)) {
      bands.push(old);
      continue;
    }
    const next = ctx.getImageData(0, y, width, Math.min(HEIGHT, height - y));
    bands.push(old && equalPixels(next, old) ? old : next);
  }
  return bands;
}

function equalPixels(a: ImageData, b: ImageData) {
  if (a.width !== b.width || a.height !== b.height) return false;
  const left = new Uint32Array(a.data.buffer);
  const right = new Uint32Array(b.data.buffer);
  for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
  return true;
}

export function restoreFrame(ctx: CanvasRenderingContext2D, frame: PaintFrame, previous?: PaintFrame) {
  frame.forEach((band, i) => {
    if (previous?.[i] !== band) ctx.putImageData(band, 0, HEIGHT * i);
  });
}
