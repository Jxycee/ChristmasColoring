import { h } from './browser.mjs';
import { writeFileSync } from 'node:fs';
const browser = await h[process.argv[3] || 'webkit'].launch();
try {
  const page = await browser.newPage();
  const origin = 'http://127.0.0.1:4213';
  await page.route('**/*', (r) =>
    r.request().url() === origin + '/'
      ? r.fulfill({ contentType: 'text/html', body: '<body></body>' })
      : new URL(r.request().url()).origin === origin
        ? r.continue()
        : r.abort(),
  );
  await page.goto(origin);
  const crayon = process.argv[4] === 'crayon';
  const urls = await page.evaluate(async (crayon) => {
    const b = await import('/src/lib/brushEngine.ts');
    const { drawPencil } = await import('/lab/pencil-study.mjs');
    const labels = crayon
      ? ['A    Classic wax', 'B    Broad side', 'C    Creamy wax', 'Current crayon']
      : ['A    Fine lead', 'B    Dry shading', 'C    Soft wax', 'Current pencil'];
    const panels = labels.map((label, i) => {
      const c = document.createElement('canvas');
      c.width = 500;
      c.height = 440;
      const g = c.getContext('2d');
      g.fillStyle = '#fdf8ef';
      g.fillRect(0, 0, 500, 440);
      g.fillStyle = '#263b3b';
      g.font = 'bold 25px Georgia';
      g.fillText(label, 36, 42);
      g.strokeStyle = '#d8cbb8';
      g.strokeRect(0.5, 0.5, 499, 439);
      const paint = document.createElement('canvas');
      paint.width = 500;
      paint.height = 440;
      const ctx = paint.getContext('2d');
      const cfg = {
        type: crayon ? 'crayon' : 'pencil',
        color: '#9e3142',
        opacity: 0.79,
        flow: 0.94,
        size: 24,
        pressureSensitivity: true,
        blendStrength: 0.65,
      };
      function stroke(n, fn) {
        const state = b.createBrushEngineState();
        const points = Array.from({ length: n + 1 }, (_, j) => {
          const [x, y] = fn(j / n);
          return { x, y, pressure: 0.5, pointerType: 'touch', tiltX: 0, tiltY: 0, timestamp: j * 9 };
        });
        if (i === 3)
          points.forEach((pt, j) =>
            b.renderBrushSegment(ctx, points[Math.max(j - 1, 0)], pt, cfg, state),
          );
        else drawPencil(ctx, points, cfg, i);
      }
      stroke(115, (t) => [48 + 400 * t, 98 + 21 * Math.sin(t * Math.PI * 3)]);
      const body = new Path2D(
        'M108 191 Q110 320 142 365 Q214 392 286 365 Q318 320 320 191 Q214 227 108 191Z',
      );
      const handle = new Path2D('M317 221 C419 167 425 327 302 331 L309 304 C390 295 384 211 316 249Z');
      g.lineWidth = 3;
      g.strokeStyle = '#443735';
      g.fillStyle = '#edd0ae';
      g.fill(handle);
      g.stroke(handle);
      g.beginPath();
      g.ellipse(214, 191, 106, 19, 0, 0, Math.PI * 2);
      g.fillStyle = '#fffaf3';
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(214, 195, 84, 11, 0, 0, Math.PI * 2);
      g.fillStyle = '#855139';
      g.fill();
      g.stroke();
      g.drawImage(paint, 0, 0, 500, 140, 0, 0, 500, 140);
      ctx.clearRect(0, 0, 500, 440);
      for (let j = 0; j < 22; j++)
        stroke(54, (t) => [108 + j * 10 + 9 * Math.sin(t * Math.PI), 182 + 202 * t]);
      for (let j = 0; j < 9; j++) stroke(55, (t) => [105 + j * 6 + 37 * t * t, 182 + 202 * t]);
      g.save();
      g.clip(body);
      g.drawImage(paint, 0, 0);
      g.restore();
      g.stroke(body);
      const heart = new Path2D(
        'M224 320 C210 306 171 287 185 263 Q199 244 224 267 Q249 244 263 263 C277 287 238 306 224 320Z',
      );
      g.fillStyle = '#fff7e7';
      g.fill(heart);
      g.stroke(heart);
      g.font = '15px Segoe UI';
      g.fillStyle = '#5c5046';
      g.fillText('Two layers on the left, one on the right', 108, 416);
      return c;
    });
    function sheet(count, detail) {
      const c = document.createElement('canvas');
      c.width = 500 * count;
      c.height = detail ? 364 : 440;
      const g = c.getContext('2d');
      for (let i = 0; i < count; i++) {
        const panel = panels[i];
        if (detail) {
          g.drawImage(panel, 0, 0, 500, 60, 500 * i, 0, 500, 60);
          g.drawImage(panel, 105, 215, 125, 76, 500 * i, 60, 500, 304);
        } else g.drawImage(panel, 500 * i, 0);
      }
      return c.toDataURL();
    }
    return [sheet(3, false), sheet(3, true), sheet(4, false)];
  }, crayon);
  const engine = process.argv[3] || 'webkit';
  urls.forEach((u, i) =>
    writeFileSync(
      '.scratch-qa/' +
        (crayon ? 'crayon' : 'pencil') +
        '-' +
        engine +
        '-' +
        ['leads', 'detail', 'baseline'][i] +
        '.png',
      Buffer.from(u.split(',')[1], 'base64'),
    ),
  );
} finally {
  await browser.close();
}
