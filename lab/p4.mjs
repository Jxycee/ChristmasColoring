import { build } from 'esbuild';
import { h } from './browser.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomInt } from 'node:crypto';

// Replace only the smoothing stage in an in-memory second copy of the current converter.
const original = readFileSync('src/lib/lineArtConverter.ts', 'utf8');
const start = original.indexOf('    let smoothL = bilateralFilterChannel');
const end = original.indexOf('    // Step 2: Di Zenzo', start);
if (start < 0 || end < start) throw Error('Review the conversion pipeline');
const stock = original.slice(start, end);
const trial =
  original.slice(0, start) +
  `
    const [smoothL,smoothRG,smoothBY] = isBold && (preset==='pets'||preset==='portrait') ?
      guided(lum,rg,by,targetWidth,targetHeight,radius1,sigmaRange*(preset==='pets'?1.85:1)) :
      (()=>{${stock} return [smoothL,smoothRG,smoothBY];})();

` +
  original.slice(end) +
  readFileSync('lab/p4-guided.js', 'utf8');
const bundle = await build({
  entryPoints: ['lab/p4-browser.js'],
  write: false,
  bundle: true,
  format: 'iife',
  globalName: 'P4',
  plugins: [
    {
      name: 'candidate',
      setup(b) {
        b.onResolve({ filter: /^candidate$/ }, () => ({ path: 'trial', namespace: 'p4' }));
        b.onLoad({ filter: /.*/, namespace: 'p4' }, () => ({
          contents: trial,
          loader: 'ts',
          resolveDir: resolve('src/lib'),
        }));
      },
    },
  ],
});
mkdirSync('.scratch-qa', { recursive: true });
const order = [randomInt(2), randomInt(2)];
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const { images, ...report } = await page.evaluate((o) => P4.run(o), order);
    for (const [name, url] of Object.entries(images))
      writeFileSync(
        '.scratch-qa/p4-' + name + '-' + engine + '.png',
        Buffer.from(url.split(',')[1], 'base64'),
      );
    writeFileSync('.scratch-qa/p4-' + engine + '.json', JSON.stringify({ order, ...report }, null, 2));
    console.log(engine, report.comparison, report.profile, report.gpu);
  } finally {
    await browser.close();
  }
}
