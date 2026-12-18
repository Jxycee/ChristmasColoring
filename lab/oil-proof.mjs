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
  const results = await page.evaluate(async () => {
    const { drawPencil, smudge } = await import('/lab/pencil-study.mjs');
    const canvas = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    const sheet = canvas(1000, 344),
      g = sheet.getContext('2d');
    g.fillStyle = '#fdf8ef';
    g.fillRect(0, 0, 1000, 344);
    const detail = canvas(1000, 300),
      z = detail.getContext('2d');
    z.fillStyle = '#fdf8ef';
    z.fillRect(0, 0, 1000, 300);
    for (const oilStudy of [false, true]) {
      const x0 = oilStudy ? 500 : 0;
      const ctx = canvas(500, 290).getContext('2d');
      const cfg = {
        type: 'pastel',
        oilStudy,
        flow: 0.94,
        pigment: new Uint8ClampedArray(500 * 290 * 4),
      };
      let seed = 4839;
      const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      function mark(color, size, opacity, x, y, endX, endY, wobble = 1, bend = 0) {
        const n = Math.max(3, Math.ceil(Math.hypot(endX - x, endY - y) / 4));
        const phase = rand() * 6.28;
        const pts = Array.from({ length: n + 1 }, (_, k) => {
          const t = k / n,
            arc = Math.sin(t * Math.PI);
          return {
            x: x + (endX - x) * t + arc * wobble * (rand() - 0.5),
            y: y + (endY - y) * t + arc * (bend + wobble * (Math.sin(k * 0.37 + phase) + rand() - 0.5)),
            pressure: 0.56 + 0.39 * arc,
            pointerType: 'pen',
            tiltX: 0,
            tiltY: 0,
            timestamp: k * 10,
          };
        });
        drawPencil(ctx, pts, { ...cfg, size, opacity, color }, 2);
      }
      const colors = ['#34365e', '#565390', '#995792', '#cb6282', '#ee875c', '#ffba68', '#ffda8c'];
      colors.forEach((color, n) => {
        for (let j = 0; j < 3; j++)
          mark(color, 43, 0.83, -14, n * 34 + j * 11, 514, n * 34 + j * 11 - 5, 2, 6 * Math.sin(n));
      });
      smudge(ctx, cfg, 2, 0, 0, 500, 244, true);
      for (let k = 0; k < 110; k++) {
        const x = rand() * 530 - 30,
          y = rand() * 176;
        mark(
          colors[Math.min(6, Math.floor(y / 34 + rand() * 1.9))],
          3 + rand() * 11,
          0.16 + rand() * 0.36,
          x,
          y,
          x + rand() * 93,
          y - 5 + rand() * 8,
          1.4,
        );
      }
      for (let k = -30; k <= 30; k += 3) {
        const dx = Math.sqrt(961 - k * k);
        mark('#fff2c6', 8, 0.99, 313 - dx, k + 163, 313 + dx, k + 163, 0.7);
      }
      for (const [color, peaks] of [
        [
          '#895879',
          [
            [0, 187],
            [61, 146],
            [99, 174],
            [142, 152],
            [209, 197],
            [261, 176],
            [288, 190],
            [384, 151],
            [401, 157],
            [469, 123],
            [500, 147],
          ],
        ],
        [
          '#503e66',
          [
            [0, 159],
            [96, 193],
            [149, 212],
            [221, 226],
            [287, 218],
            [418, 183],
            [500, 163],
          ],
        ],
        [
          '#242740',
          [
            [0, 206],
            [60, 211],
            [182, 252],
            [260, 264],
            [368, 246],
            [500, 204],
          ],
        ],
      ]) {
        for (let k = 1; k < peaks.length; k++) {
          const [a, b] = peaks[k - 1],
            [x, y] = peaks[k];
          for (let j = 0; j < 10; j++) {
            const dy = 6 + j * 12;
            if (Math.min(b, y) + dy > 306) break;
            mark(color, 24, 0.97, a - 6, b + dy, x + 5, y + dy, 2, rand() * 5 - 2);
          }
          for (let m = 0; m < 14; m++) {
            const t = rand(),
              u = a + t * (x - a),
              v = b + t * (y - b);
            mark(
              color,
              3 + rand() * 6,
              0.93,
              u,
              v - 5 * rand(),
              u - 6 - rand() * 15,
              v + 5 + rand() * 20,
              1,
            );
          }
        }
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
        mark('#242740', 5, 1, x, y - h, x + 1, y, 0.6);
        for (let j = 0; j < 38; j++) {
          const t = 0.04 + j * 0.023,
            sign = j % 2 ? 1 : -1;
          const branch = h * (0.02 + t * (0.1 + rand() * 0.13)),
            yy = y - h + t * h;
          mark(
            '#242740',
            3 + t * 5,
            0.99,
            x,
            yy,
            x + branch * sign,
            yy + branch * (0.32 + rand() * 0.46),
            1.5,
          );
          mark(
            '#242740',
            2,
            0.99,
            x + branch * sign * 0.48,
            yy + branch * 0.3,
            x + branch * sign * 0.95,
            yy + branch * 0.15,
            1,
          );
        }
      }
      g.fillStyle = '#303b40';
      g.font = 'bold 21px Georgia';
      g.fillText(oilStudy ? 'B    Revised oil pastel' : 'A    Previous oil pastel', x0 + 22, 34);
      g.drawImage(ctx.canvas, x0, 54);
      z.drawImage(ctx.canvas, 213, 92, 166, 100, x0, 0, 500, 300);
    }
    return [sheet.toDataURL(), detail.toDataURL()];
  });
  results.forEach((url, i) =>
    writeFileSync(
      '.scratch-qa/oil-' + process.argv[3] + (i ? '-detail' : '') + '.png',
      Buffer.from(url.split(',')[1], 'base64'),
    ),
  );
} finally {
  await browser.close();
}
