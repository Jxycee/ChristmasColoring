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
  const result = await page.evaluate(async () => {
    const { inkLine } = await import('/lab/pen-study.mjs');
    const canvas = document.createElement('canvas');
    canvas.width = 1500;
    canvas.height = 400;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fdf8ef';
    g.fillRect(0, 0, 1500, 400);
    const paper = document.createElement('canvas');
    paper.width = 500;
    paper.height = 400;
    const c = paper.getContext('2d');
    const draw = (i, fn, n = 220, size = 21, dt = 8, inkLoad) => {
      const pts = Array.from({ length: n + 1 }, (_, j) => {
        const [x, y, pressure] = fn(j / n);
        return { x, y, pressure, timestamp: j * dt };
      });
      inkLine(c, pts, { color: '#233c46', flow: 1, opacity: 1, size, inkLoad }, i);
    };
    for (const [i, label] of ['A    Fineliner', 'B    Dip Pen', 'C    Brush Pen'].entries()) {
      c.clearRect(0, 0, 500, 400);
      c.fillStyle = '#273f44';
      c.font = 'bold 24px Georgia';
      c.fillText(label, 32, 39);
      draw(
        i,
        (t) => [
          42 + 416 * t - 39 * Math.sin(t * 6 * Math.PI),
          132 - 54 * Math.cos(t * 6 * Math.PI),
          0.52 + 0.39 * Math.sin(6 * Math.PI * t),
        ],
        360,
        17,
      );
      draw(i, (t) => [36 + t * 425, 247 + 12 * Math.sin(7 * t), 0.91], 190, 26);
      for (let k = 0; k < 5; k++)
        draw(
          i,
          (t) => [49 + k * 84 + t * 60, 305 + 58 * t, 0.14 + 0.84 * Math.sin(Math.PI * t)],
          65,
          23,
          3 + k * 4,
        );
      g.drawImage(paper, 500 * i, 0);
    }
    const url = canvas.toDataURL();
    function measure(style, dt, n = 100, reverse = false, inkLoad) {
      c.clearRect(0, 0, 500, 400);
      draw(style, (t) => [220, 40 + 300 * (reverse ? 1 - t : t), 0.84], n, 17, (dt * 100) / n, inkLoad);
      const data = c.getImageData(0, 0, 500, 400).data;
      let total = 0,
        start = 0,
        end = 0;
      for (let k = 3; k < data.length; k += 4) {
        const y = Math.floor(k / 2000);
        total += data[k];
        if (y >= 50 && y < 120) start += data[k];
        if (y >= 250 && y < 320) end += data[k];
      }
      return { total, start, end };
    }
    const fast = measure(1, 4),
      slow = measure(1, 28),
      brush = measure(2, 8);
    if (
      measure(2, 8, 100, false, 0).total >= brush.total ||
      measure(2, 8, 100, false, 100).total <= brush.total ||
      slow.total <= fast.total ||
      fast.total <= measure(1, 4, 100, true).total ||
      brush.end >= brush.start
    )
      throw Error('Unexpected ink response');
    for (const i of [0, 1, 2]) {
      if (Math.abs(measure(i, 12, 200).total / measure(i, 12, 50).total - 1) > 0.03)
        throw Error('Sampling drift ' + i);
    }
    // A light return stroke must not cut through a broad existing downstroke.
    for (const style of [1, 2]) {
      const path = [
        [180, 80, 1],
        [180, 240, 1],
        [260, 240, 0.1],
        [260, 160, 0.1],
        [100, 160, 0.1],
      ].map(([x, y, pressure], k) => ({ x, y, pressure, timestamp: k * 120 }));
      const atCrossing = (pts) => {
        c.clearRect(0, 0, 500, 400);
        inkLine(c, pts, { size: 16, color: '#253e46', flow: 1, opacity: 1 }, style);
        return c.getImageData(184, 160, 1, 1).data[3];
      };
      const base = atCrossing(path.slice(0, 2));
      if (!base || atCrossing(path) < base) throw Error('Broken crossing ' + style);
    }
    return { url, fast, slow, brush };
  });
  const { url, ...metrics } = result;
  console.log(metrics);
  writeFileSync(
    '.scratch-qa/pen-flow-' + process.argv[3] + '.png',
    Buffer.from(url.split(',')[1], 'base64'),
  );
} finally {
  await browser.close();
}
