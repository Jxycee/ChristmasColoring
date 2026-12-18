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
    const { OilStroke } = await import('/src/lib/oilStroke.ts');
    const w = 128,
      h = 48;
    const canvas = () =>
      Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', {
        willReadFrequently: true,
      });
    const point = (x, y) => ({ x, y, pressure: 0.85 });
    function render(
      style = 'glaze',
      times = 1,
      band = false,
      reverse = false,
      lock = false,
      color = '#295ec2',
      start = 10,
    ) {
      const base = canvas(),
        layer = canvas();
      if (band) {
        base.fillStyle = '#ef3c28';
        base.fillRect(54, 0, 12, h);
      }
      const mask = lock ? Uint8Array.from({ length: w * h }, (_, p) => Number(p % w > 65)) : undefined;
      for (let n = 0; n < times; n++) {
        layer.clearRect(0, 0, w, h);
        const brush = new OilStroke(base.getImageData(0, 0, w, h));
        const pts = [point(start, 24), point(118, 24)];
        if (reverse) pts.reverse();
        brush.draw(layer, ...pts, { size: 28, color, flow: 0.82, opacity: 0.88, oilStyle: style }, mask);
        base.globalAlpha = 0.88;
        base.drawImage(layer.canvas, 0, 0);
      }
      const data = base.getImageData(0, 0, w, h).data;
      return (x, y = 24, c = 0) => data[(y * w + x) * 4 + c];
    }
    function check(value, name) {
      if (!value) throw Error(name);
    }
    const single = render(),
      layered = render('glaze', 4);
    const row = Array.from({ length: 70 }, (_, i) => i + 30);
    const mean = (values) => values.reduce((a, b) => a + b) / values.length;
    const variation = (f) => mean(row.map((x) => Math.abs(f(x) - f(x + 1))));
    const grain = variation((x) => single(x, 24, 3));
    const shifted = render('glaze', 1, false, false, false, '#295ec2', 16);
    check(
      mean(row.map((x) => Math.abs(shifted(x, 24, 3) - single(x, 24, 3)))) < grain,
      'page registration',
    );
    const filled = variation((x) => layered(x, 24, 3));
    check(grain > 1 && filled < grain, 'tooth recedes');
    check(
      row.every((x) => layered(x, 24, 3) > single(x, 24, 3)),
      'accumulation',
    );
    const forward = render('classic', 1, true),
      back = render('classic', 1, true, true);
    const clean = render('classic'),
      locked = render('classic', 1, true, false, true);
    check(
      forward(72) > clean(72) + 30 && back(47) > forward(47) + 30 && forward(60) < 200,
      'directional transport',
    );
    check(locked(72) === clean(72) && locked(60) === 239, 'mask');
    const relief = render('impasto', 1, false, false, false, '#808080');
    const matte = render('classic', 1, false, false, false, '#808080');
    const changes = Array.from({ length: 20 }, (_, i) => relief(70, 14 + i) - matte(70, 14 + i));
    check(Math.max(...changes) > 4 && Math.min(...changes) < -4, 'ridge contrast');
    const mix = render('glaze', 1, true);
    const neutral = render('glaze', 1, false, false, false, '#818181');
    check(
      mix(60) > single(60) && mix(60) < 239 && mix(60, 24, 2) > 40 && mix(60, 24, 2) < 194,
      'overlap',
    );
    check(
      row.every((x) => neutral(x) === neutral(x, 24, 1) && neutral(x) === neutral(x, 24, 2)),
      'neutral',
    );
    const large = Object.assign(document.createElement('canvas'), {
      width: 900,
      height: 1200,
    }).getContext('2d', { willReadFrequently: true });
    const preview = Object.assign(document.createElement('canvas'), {
      width: 900,
      height: 1200,
    }).getContext('2d');
    const timing = {};
    for (const size of [32, 96]) {
      const times = [];
      const start = performance.now();
      const stroke = new OilStroke(large.getImageData(0, 0, 900, 1200));
      const snapshot = performance.now() - start;
      for (let j = 0; j < 90; j++) {
        const now = performance.now();
        stroke.draw(preview, point(80 + j * 8, 120 + j * 7), point(88 + j * 8, 127 + j * 7), {
          size,
          color: '#295ec2',
          oilStyle: 'impasto',
          flow: 0.82,
          opacity: 0.88,
        });
        times.push(performance.now() - now);
      }
      timing[size] = { snapshot, p95: times.sort((a, b) => a - b)[85] };
    }
    return {
      timing,
      grain,
      filled,
      carry: forward(72) - clean(72),
      relief: [Math.min(...changes), Math.max(...changes)],
      mix: [mix(60), mix(60, 24, 1), mix(60, 24, 2)],
    };
  });
  console.log(process.argv[3], result);
} finally {
  await browser.close();
}
