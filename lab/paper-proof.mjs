import { writeFileSync } from 'node:fs';
import { h } from './browser.mjs';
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
  const result = await page.evaluate(async () => {
    const { papers, drawPaper } = await import('/src/lib/paper.ts');
    const { calligraphyBed } = await import('/lab/calligraphy-study.mjs');
    const sheet = document.createElement('canvas');
    sheet.width = 1080;
    sheet.height = 448;
    const out = sheet.getContext('2d');
    out.fillStyle = '#f8f6f1';
    out.fillRect(0, 0, 1080, 448);
    const paint = document.createElement('canvas');
    paint.width = 340;
    paint.height = 160;
    const bed = calligraphyBed(paint.getContext('2d'), 0, true);
    for (const [i, color] of ['#215849', '#ac373e', '#bc8831'].entries()) {
      bed.stroke(
        Array.from({ length: 201 }, (_, k) => {
          const t = k / 200;
          return {
            x: 32 + 276 * t,
            y: 54 + 26 * i + 27 * Math.sin(t * 6.28 + i * 0.92),
            pressure: 0.21 + 0.74 * Math.sin(t * 3.14),
          };
        }),
        21,
        0.84,
        color,
      );
    }
    bed.finish();
    for (const [i, [id, label]] of Object.entries(papers).entries()) {
      const x = 10 + (i % 3) * 360,
        y = 10 + Math.floor(i / 3) * 222;
      out.save();
      out.translate(x, y);
      out.fillStyle = '#263934';
      out.font = 'bold 21px Georgia';
      out.fillText(label, 5, 26);
      out.translate(0, 41);
      out.beginPath();
      out.rect(0, 0, 340, 160);
      out.clip();
      drawPaper(out, id, 900, 1200);
      out.drawImage(paint, 0, 0);
      out.restore();
    }
    return sheet.toDataURL();
  });
  writeFileSync('.scratch-qa/papers.png', Buffer.from(result.split(',')[1], 'base64'));
} finally {
  await browser.close();
}
