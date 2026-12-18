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
  const urls = await page.evaluate(async () => {
    const b = await import('/src/lib/brushEngine.ts');
    const { wetPass, organicPass } = await import('/lab/ink-study.mjs');
    const { getPooledStrokeBuffer } = await import('/src/lib/brushStrokeBuffer.ts');
    const labels = [
      'A    Alcohol',
      'B    Felt Tip',
      'C    Chisel',
      'Current watercolor',
      'A    First study',
      'B    Delicate edge',
      'C    Diffused edge',
      'D    Organic wash',
    ];
    const panels = labels.map((label, i) => {
      const c = document.createElement('canvas');
      c.width = 500;
      c.height = i >= 6 ? 760 : 610;
      const g = c.getContext('2d');
      g.fillStyle = '#fdf8ef';
      g.fillRect(0, 0, 500, c.height);
      g.fillStyle = '#263b3b';
      g.font = 'bold 25px Georgia';
      g.fillText(label, 36, 42);
      g.strokeStyle = '#d8cbb8';
      g.strokeRect(0.5, 0.5, 499, c.height - 1);
      const paint = document.createElement('canvas');
      paint.width = 500;
      paint.height = 440;
      const ctx = paint.getContext('2d');

      const cfg = {
        type: 'watercolor',
        color: '#9e3142',
        opacity: 0.79,
        flow: 0.94,
        size: 24,
        pressureSensitivity: true,
        blendStrength: 0.65,
      };
      const kind = ['alcohol', 'felt', 'chisel', 'old', 'wash', 'delicate', 'diffuse', 'organic'][i];
      const path = (n, fn) =>
        Array.from({ length: n + 1 }, (_, j) => {
          const [x, y] = fn(j / n);
          return { x, y, pressure: 0.5, pointerType: 'touch', tiltX: 0, tiltY: 0, timestamp: j * 9 };
        });
      function pass(...paths) {
        if (kind === 'organic') return organicPass(ctx, [{ paths, color: cfg.color }], cfg);
        if (kind !== 'old') return wetPass(ctx, paths, cfg, kind);
        for (const points of paths) {
          const buf = getPooledStrokeBuffer(),
            state = b.createBrushEngineState();
          buf.beginStroke(500, 440, null);
          points.forEach((pt, j) =>
            b.renderBufferedBrushSegment(buf, points[Math.max(0, j - 1)], pt, cfg, state),
          );
          buf.commitTo(ctx, cfg.opacity);
        }
      }
      pass(path(115, (t) => [48 + 400 * t, 98 + 21 * Math.sin(t * Math.PI * 3)]));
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
      ctx.clearRect(0, 0, 500, 610);

      pass(
        ...Array.from({ length: 22 }, (_, j) =>
          path(54, (t) => [108 + j * 10 + 9 * Math.sin(t * Math.PI), 182 + 202 * t]),
        ),
      );
      pass(
        ...Array.from({ length: 9 }, (_, j) =>
          path(55, (t) => [105 + j * 6 + 37 * t * t, 182 + 202 * t]),
        ),
      );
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

      g.textAlign = 'center';
      g.fillText('Second coat on the left', 250, 413);
      ctx.clearRect(0, 0, 500, 440);
      pass(path(128, (t) => [82 + 60 * Math.sin(t * 2 * Math.PI), 62 + 25 * Math.sin(t * 4 * Math.PI)]));
      const cross = (x, dir) => path(42, (t) => [x - 60 + 120 * t, 62 + dir * 29 * (2 * t - 1)]);
      pass(cross(250, 1), cross(250, -1));
      pass(cross(418, 1));
      pass(cross(418, -1));
      g.drawImage(paint, 0, 0, 500, 125, 0, 434, 500, 125);
      g.font = '600 16px Segoe UI';
      ['One stroke', 'Wet overlap', 'Dry overlap'].forEach((label, k) =>
        g.fillText(label, 82 + 168 * k, 579),
      );
      const alpha = (x) => ctx.getImageData(x, 62, 1, 1).data[3];
      const values = [82, 250, 418].map(alpha);
      if (i < 3 && !(values[0] > 0 && values[0] < values[1] && values[1] < values[2]))
        throw Error(kind + values);
      if (i >= 6) {
        ctx.clearRect(0, 0, 500, 440);
        const groups = [cfg.color, '#235d99'].map((color, k) => ({
          color,
          paths: Array.from({ length: 5 }, (_, j) =>
            path(60, (t) => [54 + 166 * k + 222 * t, 32 + j * 10 + 8 * Math.sin(5 * t + k)]),
          ),
        }));
        if (i === 6)
          for (const group of groups) wetPass(ctx, group.paths, { ...cfg, color: group.color }, kind);
        else organicPass(ctx, groups, cfg);
        g.drawImage(paint, 0, 0, 500, 110, 0, 602, 500, 110);
        g.fillText('Rose and blue', 250, 733);
      }
      return { c, values };
    });
    function sheet(items) {
      const canvas = document.createElement('canvas');
      canvas.width = items.length * 500;
      canvas.height = items[0].c.height;
      items.forEach(({ c }, i) => canvas.getContext('2d').drawImage(c, 500 * i, 0));
      return canvas.toDataURL();
    }
    return {
      markers: sheet(panels.slice(0, 3)),
      wash: sheet(panels.slice(3, 5)),
      edges: sheet(panels.slice(4, 7)),
      organic: sheet(panels.slice(6)),
      values: panels.map((p) => p.values),
    };
  });
  const engine = process.argv[3] || 'webkit';
  console.log(engine, urls.values);
  for (const name of ['markers', 'wash', 'edges', 'organic'])
    writeFileSync(
      '.scratch-qa/' + name + '-' + engine + '.png',
      Buffer.from(urls[name].split(',')[1], 'base64'),
    );
} finally {
  await browser.close();
}
