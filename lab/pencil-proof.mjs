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
    const { drawPencil, smudge } = await import('/lab/pencil-study.mjs');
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
          const before = cfg.pigment.slice();
          smudge(ctx, cfg, i, 0, 0, 500, 128);
          if (!before.some((v, k) => v !== cfg.pigment[k])) throw Error('No pigment mixed');
          if (before.some((v, k) => k % 4 === 3 && v !== cfg.pigment[k]))
            throw Error('Smudge altered coverage');
          c.blend = document.createElement('canvas');
          c.blend.width = 500;
          c.blend.height = 128;
          c.blend.getContext('2d').drawImage(paint, 0, 0);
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
          // Matched horizontal strokes across a synthetic mountain sunset.
          cfg.pigment.fill(0);
          ctx.clearRect(0, 0, 500, 440);
          cfg.size = 48;
          const colors = ['#34365e', '#565390', '#995792', '#cb6282', '#ee875c', '#ffba68', '#ffda8c'];
          colors.forEach((color, n) => {
            cfg.color = color;
            for (let j = 0; j < 3; j++)
              stroke(115, (t) => [
                -8 + 516 * t,
                n * 34 + j * 11 + 6 * Math.sin(t * 5 + n * 0.6) + 3 * Math.sin(t * 12 + j * 0.7),
              ]);
          });
          smudge(ctx, cfg, i, 0, 0, 500, 244, true);
          c.scene = document.createElement('canvas');
          c.scene.width = 500;
          c.scene.height = 345;
          const s = c.scene.getContext('2d');
          s.fillStyle = '#fdf8ef';
          s.fillRect(0, 0, 500, 345);
          s.drawImage(c, 0, 0, 500, 55, 0, 0, 500, 55);
          s.translate(0, 55);
          s.drawImage(paint, 0, 0);
          s.fillStyle = '#fff2c6';
          s.beginPath();
          s.arc(313, 163, 32, 0, Math.PI * 2);
          s.fill();
          for (const [color, path] of [
            [
              '#895879',
              'M0 187 L61 146 99 174 142 152 209 197 261 176 288 190 384 151 401 157 469 123 500 147',
            ],
            ['#503e66', 'M0 159 Q81 180 149 212 T287 218 Q363 196 418 183 L500 163'],
            ['#242740', 'M0 206 Q64 202 182 252 T500 204'],
          ]) {
            s.fillStyle = color;
            s.fill(new Path2D(path + ' L500 290 0 290Z'));
          }
          for (const [x, y, h] of [
            [21, 222, 87],
            [48, 228, 129],
            [77, 229, 75],
            [111, 247, 60],
            [149, 260, 71],
            [395, 262, 64],
            [431, 249, 96],
            [466, 238, 132],
            [495, 226, 85],
          ]) {
            s.fillRect(x - 2, y - h, 4, h);
            for (let k = 1; k <= 16; k++) {
              const yy = y - h + h * k * 0.05,
                half = h * (0.01 + 0.01 * k);
              s.beginPath();
              s.moveTo(x, yy - h * 0.12);
              s.lineTo(x - half, yy + 3);
              s.lineTo(x, yy - 1);
              s.lineTo(x + half, yy + 2);
              s.fill();
            }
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
      c.height = 330;
      g.fillStyle = '#fdf8ef';
      g.fillRect(0, 0, c.width, c.height);
      panels.slice(0, 3).forEach((p, i) => {
        g.drawImage(p, 0, 0, 500, 55, 500 * i, 0, 500, 55);
        g.drawImage(p.mix, i * 500, 45);
        g.drawImage(p.blend, i * 500, 187);
        g.font = '15px Segoe UI';
        g.fillStyle = '#5c5046';
        g.fillText('Fresh strokes', i * 500 + 193, 171);
        g.fillText('One blending pass', i * 500 + 178, 315);
      });
      const comparison = c.toDataURL();
      c.height = 345;
      panels.slice(0, 3).forEach((p, i) => g.drawImage(p.scene, 500 * i, 0));
      const scene = c.toDataURL();
      c.height = 880;
      ['Classic wax', 'Broad side', 'Creamy wax'].forEach((name, i) => {
        g.drawImage(render('Crayon / ' + name, i, true, 'crayon'), i * 500, 0);
        g.drawImage(panels[i], i * 500, 440);
      });
      return [
        urls[0],
        urls[1],
        sheet(2, false, panels.slice(3)),
        layers,
        mix,
        c.toDataURL(),
        comparison,
        scene,
      ];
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
          ? ['styles', 'detail', 'current', 'layers', 'mix', 'vs-wax', 'blend', 'sunset']
          : ['leads', 'detail', 'baseline', 'compare', 'wax-detail', 'wax', 'layers'])[i] +
        '.png',
      Buffer.from(u.split(',')[1], 'base64'),
    ),
  );
} finally {
  await browser.close();
}
