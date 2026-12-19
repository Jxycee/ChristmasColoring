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
  const family = process.argv[4];
  const result = await page.evaluate(async (family) => {
    const { sunset } = await import('/lab/sunset.mjs');
    const { drawPencil, smudge } = await import('/lab/pencil-study.mjs');
    const { wetPass, organicPass } = await import('/lab/ink-study.mjs');
    const { inkLine, botanical } = await import('/lab/pen-study.mjs');
    const { oilBed } = await import('/lab/oil-study.mjs');
    const { OilStroke } = await import('/src/lib/oilStroke.ts');
    const { airbrushBed } = await import('/lab/airbrush-study.mjs');
    const { gouacheBed } = await import('/lab/gouache-study.mjs');
    const { calligraphyBed, giftTag } = await import('/lab/calligraphy-study.mjs');
    const pair = ['italic', 'broad', 'pointed'].indexOf(family);
    const { charcoalBed } = await import('/lab/charcoal-study.mjs');
    const charcoal = ['A    Pressed Charcoal', 'B    Vine Charcoal', 'C    Broad Side'];
    const labels = {
      charcoal,
      carbon: charcoal,
      italic: ['A1    Original Soft Italic', 'A2    Refined Soft Italic'],
      broad: ['B1    Original Broad Edge', 'B2    Refined Broad Edge'],
      pointed: ['C1    Original Pointed Pen', 'C2    Refined Pointed Pen'],
      calligraphy: ['A    Soft Italic', 'B    Broad Edge', 'C    Pointed Pen'],
      studio: ['A    Classic Oils', 'B2    Glaze', 'C    Impasto'],
      velvet: ['A1    Original Velvet', 'A2    Refined Velvet'],
      focused: ['B1    Original Focused', 'B2    Refined Focused'],
      airbrush: ['A    Velvet Airbrush', 'B    Focused Airbrush'],
      dry: ['C1    Original Dry Brush', 'C2    Refined Dry Brush'],
      gouache: ['A    Creamy Gouache', 'B    Flat Gouache', 'C    Dry Brush'],
      glaze: ['B1    Original Glaze', 'B2    Refined Glaze'],
      oil: ['A    Classic Oils', 'B    Glaze', 'C    Impasto'],
      pen: ['A    Fineliner', 'B    Dip Pen', 'C    Brush Pen'],
      pencil: ['Fine', 'Classic', 'Soft'],
      crayon: ['Classic Wax', 'Broad Side', 'Creamy Wax'],
      pastel: ['Soft Pastel', 'Chalk Pastel', 'Oil Pastel'],
      marker: ['Alcohol', 'Felt Tip', 'Chisel'],
      watercolor: ['Soft Wash', 'Organic', 'Defined'],
    }[family];
    const sheet = document.createElement('canvas');
    sheet.width = 500 * labels.length;
    sheet.height = 344;
    const g = sheet.getContext('2d');
    g.fillStyle = '#fdf8ef';
    g.fillRect(0, 0, 1500, 344);
    const c = document.createElement('canvas');
    c.width = 500;
    c.height = 290;
    const ctx = c.getContext('2d');
    const counts = [];
    labels.forEach((label, i) => {
      ctx.clearRect(0, 0, 500, 290);
      const cfg = {
        type: family,
        flow: 0.94,
        oilStudy: i === 2 && family === 'pastel',
        pigment: family === 'pastel' ? new Uint8ClampedArray(500 * 290 * 4) : undefined,
        waxBed: family === 'crayon' ? new Uint8Array(500 * 290) : undefined,
      };
      const layer = document.createElement('canvas');
      layer.width = 500;
      layer.height = 290;
      const ink = layer.getContext('2d');
      const bed =
        labels === charcoal
          ? charcoalBed(ctx, i, family === 'carbon')
          : pair >= 0
            ? calligraphyBed(ctx, pair, i === 1)
            : family === 'calligraphy'
              ? calligraphyBed(ctx, i)
              : family === 'velvet' || family === 'focused'
                ? airbrushBed(ctx, family === 'focused', i === 1)
                : family === 'airbrush'
                  ? airbrushBed(ctx, i === 1)
                  : family === 'dry'
                    ? gouacheBed(ctx, i + 2)
                    : family === 'gouache'
                      ? gouacheBed(ctx, i)
                      : family === 'glaze'
                        ? oilBed(ctx, 1, i === 1)
                        : family === 'oil'
                          ? oilBed(ctx, i, i === 1)
                          : null;
      let count = 0;
      sunset(
        (pts, size, opacity, color) => {
          count++;
          const options = { ...cfg, size, opacity, color };
          if (family === 'studio') {
            ink.clearRect(0, 0, 500, 290);
            const brush = new OilStroke(ctx.getImageData(0, 0, 500, 290));
            for (let j = 1; j < pts.length; j++)
              brush.draw(ink, pts[j - 1], pts[j], {
                ...options,
                oilStyle: ['classic', 'glaze', 'impasto'][i],
              });
            ctx.globalAlpha = opacity;
            ctx.drawImage(layer, 0, 0);
            ctx.globalAlpha = 1;
          } else if (bed) bed.stroke(pts, size, opacity, color);
          else if (family === 'pen') inkLine(ctx, pts, options, i);
          else if (family === 'marker') wetPass(ctx, [pts], options, ['alcohol', 'felt', 'chisel'][i]);
          else if (family === 'watercolor') {
            if (i === 1) organicPass(ctx, [{ paths: [pts], color }], options);
            else wetPass(ctx, [pts], options, i === 0 ? 'diffuse' : 'delicate');
          } else drawPencil(ctx, pts, options, i);
        },
        () => {
          if (family === 'pastel') smudge(ctx, cfg, i, 0, 0, 500, 244, true);
        },
      );
      bed?.finish();
      const pixels = ctx.getImageData(0, 0, 500, 290).data;
      if (!pixels.some((v, j) => j % 4 === 3 && v > 128)) throw Error('Empty ' + label);
      if (
        family === 'watercolor' &&
        i === 1 &&
        [0, 499, 500 * 289, 500 * 290 - 1].some((j) => !pixels[j * 4 + 3])
      )
        throw Error('Unpainted corner');
      counts.push(count);
      g.fillStyle = '#303b40';
      g.font = 'bold 21px Georgia';
      g.fillText(label, 500 * i + 22, 34);
      g.drawImage(c, 500 * i, 54);
    });
    if (new Set(counts).size !== 1) throw Error('Mismatched brush paths');
    const url = sheet.toDataURL();
    if (
      labels === charcoal ||
      ['oil', 'studio', 'glaze', 'gouache', 'dry', 'airbrush', 'velvet', 'focused'].includes(family)
    ) {
      for (let i = 0; i < labels.length; i++)
        g.drawImage(sheet, 500 * i + 230, 174, 160, 93, 500 * i, 54, 500, 290);
      return { url, count: counts[0], detail: sheet.toDataURL() };
    }
    if (pair >= 0) {
      const sheetPair = document.createElement('canvas');
      sheetPair.width = 1000;
      sheetPair.height = 634;
      const out = sheetPair.getContext('2d');
      out.fillStyle = '#fdf8ef';
      out.fillRect(0, 0, 1000, 634);
      out.drawImage(sheet, 0, 0, 1000, 54, 0, 0, 1000, 54);
      out.drawImage(sheet, 0, 54, 1000, 290, 0, 344, 1000, 290);
      labels.forEach((_, i) => {
        giftTag(ctx, pair, i === 1);
        out.drawImage(c, i * 500, 54);
      });
      return { url, count: counts[0], detail: sheetPair.toDataURL() };
    }
    if (family === 'calligraphy') {
      g.fillStyle = '#fdf8ef';
      g.fillRect(0, 54, 1500, 290);
      labels.forEach((_, i) => {
        giftTag(ctx, i);
        g.drawImage(c, i * 500, 54);
      });
      return { url, count: counts[0], detail: sheet.toDataURL() };
    }
    if (family === 'pen') {
      c.height = 430;
      sheet.height = 484;
      g.fillStyle = '#fdf8ef';
      g.fillRect(0, 0, 1500, 484);
      labels.forEach((label, i) => {
        ctx.clearRect(0, 0, 500, 430);
        botanical(ctx, i);
        g.fillStyle = '#303b40';
        g.font = 'bold 23px Georgia';
        g.fillText(label, 500 * i + 36, 38);
        g.drawImage(c, 500 * i, 54);
      });
    }
    return { url, count: counts[0], flowers: family === 'pen' ? sheet.toDataURL() : null };
  }, family);
  console.log(family, result.count);
  if (result.detail)
    writeFileSync(
      '.scratch-qa/' + family + '-detail-' + process.argv[3] + '.png',
      Buffer.from(result.detail.split(',')[1], 'base64'),
    );
  if (result.flowers)
    writeFileSync(
      '.scratch-qa/pen-flowers-' + process.argv[3] + '.png',
      Buffer.from(result.flowers.split(',')[1], 'base64'),
    );
  writeFileSync(
    '.scratch-qa/' + family + '-sunset-' + process.argv[3] + '.png',
    Buffer.from(result.url.split(',')[1], 'base64'),
  );
} finally {
  await browser.close();
}
