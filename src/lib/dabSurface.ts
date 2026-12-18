// Compositing operators such as source-in can touch the entire backing
// surface. Keep that surface close to the dab size instead of the browser's
// default 300 x 150. Calls are synchronous and consume the result immediately.
let surface: CanvasRenderingContext2D | null = null;

export function dabSurface(size: number) {
  if (!surface) {
    if (typeof document === 'undefined') return null;
    surface = document.createElement('canvas').getContext('2d');
    if (!surface) return null;
    surface.canvas.width = surface.canvas.height = 0;
  }
  const canvas = surface.canvas;
  const side = Math.min(256, Math.max(16, Math.ceil(size / 16) * 16));
  if (canvas.width < side || canvas.width > side * 2) {
    canvas.width = canvas.height = side;
  } else {
    surface.clearRect(0, 0, side, side);
  }
  return { canvas, ctx: surface };
}
