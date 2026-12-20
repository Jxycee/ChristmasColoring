import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { h } from './browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomInt } from 'node:crypto';

// The reviewed pre-integration baseline is only bundled for local comparisons.
const baseline = execFileSync(
  'git',
  ['show', '5dacf7b005598a83feb5078f37cf18bfb79c45c7:src/lib/lineArtConverter.ts'],
  { encoding: 'utf8' },
);
const bundle = await build({
  entryPoints: ['lab/p4-browser.js'],
  write: false,
  bundle: true,
  format: 'iife',
  globalName: 'P4',
  plugins: [
    {
      name: 'baseline',
      setup(b) {
        b.onResolve({ filter: /^baseline$/ }, () => ({ path: 'trial', namespace: 'p4' }));
        b.onLoad({ filter: /.*/, namespace: 'p4' }, () => ({
          contents: baseline,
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
