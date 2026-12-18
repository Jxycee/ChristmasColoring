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
  const family = process.argv[4] || 'pencil';
  const urls = await page.evaluate(async (family) => {
    const crayon = family === 'crayon',
      pastel = family === 'pastel';
    const b = await import('/src/lib/brushEngine.ts');
    const { drawPencil } = await import('/lab/pencil-study.mjs');
    const labels = pastel
      ? [
          'A    Soft pastel',
          'B    Chalk pastel',
          'C    Oil pastel',
          'Current soft pastel',
          'Current chalk pastel',
        ]
      : crayon
        ? ['A    Classic wax', 'B    Broad side', 'C    Creamy wax', 'Current crayon']
        : ['A    Fine lead', 'B    Dry shading', 'C    Soft wax', 'Current pencil'];
    const render = (label, i, second = false, material = family) => {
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
        pigment: pastel && i < 3 ? new Uint8ClampedArray(500 * 440 * 4) : undefined,
        waxBed: second ? new Uint8Array(500 * 440) : undefined,
        type: pastel && i === 4 ? 'chalkpastel' : material,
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
        if (i >= 3)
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
      cfg.waxBed?.fill(0);
      cfg.pigment?.fill(0);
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
      if (second || (pastel && i < 3)) {
        const layers = document.createElement('canvas');
        layers.width = 500;
        layers.height = 294;
        const panel = layers.getContext('2d');
        panel.fillStyle = '#fdf8ef';
        panel.fillRect(0, 0, 500, 294);
        panel.drawImage(c, 0, 0, 500, 55, 0, 0, 500, 55);
        panel.font = '15px Segoe UI';
        panel.fillStyle = '#5c5046';
        ctx.clearRect(0, 0, 500, 440);
        cfg.waxBed?.fill(0);
        cfg.pigment?.fill(0);
        let last = 0;
        for (let pass = 1; pass <= 4; pass++) {
          for (let j = 0; j < 3; j++)
            stroke(94, (t) => [130 + t * 326, 74 + j * 10 + 3 * Math.sin(5 * t)]);
          const alpha = ctx
            .getImageData(130, 70, 326, 28)
            .data.reduce((a, v, k) => a + (k % 4 === 3 ? v : 0), 0);
          if (alpha <= last) throw Error('Coverage did not increase: ' + label);
          last = alpha;
          if (pass === 3) continue;
          const y = 60 + 74 * (pass === 4 ? 2 : pass - 1);
          panel.drawImage(paint, 0, 50, 500, 70, 0, y, 500, 70);
          panel.fillText(pass === 1 ? '1 pass' : pass + ' passes', 36, y + 39);
        }
        c.layers = layers;
        if (material === 'pastel') {
          ctx.clearRect(0, 0, 500, 440);
          cfg.pigment.fill(0);
          for (let j = 0; j < 5; j++)
            stroke(64, (t) => [56 + t * 232, 40 + 11 * j + 7 * Math.sin(t * 4)]);
          cfg.color = '#20588c';
          for (let j = 0; j < 5; j++)
            stroke(64, (t) => [200 + t * 236, 40 + 11 * j - 7 * Math.sin(t * 4)]);
          c.mix = document.createElement('canvas');
          c.mix.width = 500;
          c.mix.height = 128;
          c.mix.getContext('2d').drawImage(paint, 0, 0);
          if (i !== 1) {
            // Measure red carried beyond the end of a red patch by a blue pass.
            const pickup = (reverse) => {
              cfg.pigment.fill(0);
              ctx.clearRect(0, 0, 500, 440);
              cfg.color = '#9e3142';
              stroke(60, (t) => [60 + t * 150, 160]);
              cfg.color = '#20588c';
              stroke(80, (t) => [120 + 220 * (reverse ? 1 - t : t), 160]);
              return ctx.getImageData(222, 160, 1, 1).data[0];
            };
            if (pickup(false) <= pickup(true)) throw Error('Missing directional pickup: ' + label);
          }
        }
      }
      return c;
    };
    const panels = labels.map((label, i) => render(label, i));
    const updated = crayon ? labels.slice(0, 3).map((label, i) => render(label, i, true)) : [];
    function sheet(count, detail, source = panels) {
      const c = document.createElement('canvas');
      c.width = 500 * count;
      c.height = detail ? 364 : 440;
      const g = c.getContext('2d');
      for (let i = 0; i < count; i++) {
        const panel = source[i];
        if (detail) {
          g.drawImage(panel, 0, 0, 500, 60, 500 * i, 0, 500, 60);
          g.drawImage(panel, 105, 215, 125, 76, 500 * i, 60, 500, 304);
        } else g.drawImage(panel, 500 * i, 0);
      }
      return c.toDataURL();
    }
    const urls = [sheet(3, false), sheet(3, true), sheet(4, false)];
    if (pastel) {
      const c = document.createElement('canvas');
      c.width = 1500;
      c.height = 294;
      const g = c.getContext('2d');
      panels.slice(0, 3).forEach((p, i) => g.drawImage(p.layers, 500 * i, 0));
      const layers = c.toDataURL();
      c.height = 186;
      g.fillStyle = '#fdf8ef';
      g.fillRect(0, 0, c.width, c.height);
      panels.slice(0, 3).forEach((p, i) => {
        g.drawImage(p, 0, 0, 500, 55, 500 * i, 0, 500, 55);
        g.drawImage(p.mix, i * 500, 55);
      });
      const mix = c.toDataURL();
      c.height = 880;
      ['Classic wax', 'Broad side', 'Creamy wax'].forEach((name, i) => {
        g.drawImage(render('Crayon / ' + name, i, true, 'crayon'), i * 500, 0);
        g.drawImage(panels[i], i * 500, 440);
      });
      return [urls[0], urls[1], sheet(2, false, panels.slice(3)), layers, mix, c.toDataURL()];
    }
    if (crayon) {
      const c = document.createElement('canvas');
      c.width = 1500;
      c.height = 880;
      const g = c.getContext('2d');
      for (let i = 0; i < 3; i++) {
        for (const [row, source] of [panels, updated].entries()) {
          g.drawImage(source[i], 500 * i, 440 * row);
          g.fillStyle = '#6a5443';
          g.font = '600 15px Segoe UI';
          g.fillText(row ? '2nd generation' : '1st generation', 500 * i + 350, 440 * row + 40);
        }
      }
      urls.push(c.toDataURL(), sheet(3, true, updated), sheet(3, false, updated));
      c.height = 294;
      updated.forEach((canvas, i) => g.drawImage(canvas.layers, i * 500, 0));
      urls.push(c.toDataURL());
    }
    return urls;
  }, family);
  const engine = process.argv[3] || 'webkit';
  urls.forEach((u, i) =>
    writeFileSync(
      '.scratch-qa/' +
        family +
        '-' +
        engine +
        '-' +
        (family === 'pastel'
          ? ['styles', 'detail', 'current', 'layers', 'mix', 'vs-wax']
          : ['leads', 'detail', 'baseline', 'compare', 'wax-detail', 'wax', 'layers'])[i] +
        '.png',
      Buffer.from(u.split(',')[1], 'base64'),
    ),
  );
} finally {
  await browser.close();
}
