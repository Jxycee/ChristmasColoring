export const papers = {
  cotton: 'Warm cotton',
  white: 'Smooth white',
  coldpress: 'Watercolor paper',
  canvas: 'Woven canvas',
  construction: 'Construction paper',
  kraft: 'Kraft paper',
};
export type Paper = keyof typeof papers;
export function isPaper(value: unknown): value is Paper {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(papers, value);
}
export function paperOrDefault(value: unknown): Paper {
  return isPaper(value) ? value : 'cotton';
}

const tiles = new Map<Paper, HTMLCanvasElement>();
// Fixed page coordinates keep texture registered across zoom, thumbnails and high-res exports.
function tile(paper: Paper) {
  const cached = tiles.get(paper);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 240;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = {
    cotton: '#FCFBF8',
    white: '#FFFFFF',
    coldpress: '#f8f5ec',
    canvas: '#ede4cd',
    construction: '#b5ced8',
    kraft: '#c59b6d',
  }[paper];
  ctx.fillRect(0, 0, 240, 240);
  let seed = 578;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  if (paper !== 'white') {
    const image = ctx.getImageData(0, 0, 240, 240);
    const coarse = Float32Array.from({ length: 80 * 80 }, noise);
    const at = (x: number, y: number) => coarse[(y % 80) * 80 + (x % 80)];
    for (let y = 0; y < 240; y++)
      for (let x = 0; x < 240; x++) {
        const i = (y * 240 + x) * 4,
          u = Math.floor(x / 3),
          v = Math.floor(y / 3),
          a = (x % 3) / 3,
          b = (y % 3) / 3;
        const bump =
          (1 - b) * ((1 - a) * at(u, v) + a * at(u + 1, v)) +
          b * ((1 - a) * at(u, v + 1) + a * at(u + 1, v + 1));
        const warp = Math.cos((x * Math.PI) / 2),
          weft = Math.cos((y * Math.PI) / 2);
        const shade =
          paper === 'cotton'
            ? noise() * 4 + bump * 3
            : paper === 'canvas'
              ? noise() * 10 + 7 * (warp + weft) + 8 * warp * weft
              : paper === 'coldpress'
                ? noise() * 11 + bump * 27
                : noise() * 22 + bump * 12;
        for (let k = 0; k < 3; k++) image.data[i + k] += shade;
      }
    ctx.putImageData(image, 0, 0);
    if (paper === 'construction' || paper === 'kraft') {
      for (let i = 0; i < 1400; i++) {
        const x = (noise() + 0.5) * 240,
          y = (noise() + 0.5) * 240;
        ctx.strokeStyle = noise() > 0 ? '#fff9' : '#40240b55';
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + noise() * 9, y + noise() * 6);
        ctx.stroke();
      }
    }
  }
  tiles.set(paper, c);
  return c;
}
export function paperBackground(paper: Paper) {
  return {
    backgroundImage: 'url(' + tile(paper).toDataURL() + ')',
    backgroundSize: (240 / 900) * 100 + '% auto',
  };
}
export function drawPaper(ctx: CanvasRenderingContext2D, paper: Paper, w: number, h: number) {
  ctx.save();
  ctx.scale(w / 900, h / 1200);
  ctx.fillStyle = ctx.createPattern(tile(paper), 'repeat')!;
  ctx.fillRect(0, 0, 900, 1200);
  ctx.restore();
}
