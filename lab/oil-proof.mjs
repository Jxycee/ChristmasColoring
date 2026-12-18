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
      const { sunset } = await import('/lab/sunset.mjs');
      sunset(
        (pts, size, opacity, color) => drawPencil(ctx, pts, { ...cfg, size, opacity, color }, 2),
        () => smudge(ctx, cfg, 2, 0, 0, 500, 244, true),
      );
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
