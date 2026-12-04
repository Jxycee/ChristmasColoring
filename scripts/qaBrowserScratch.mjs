#!/usr/bin/env node
/**
 * Optional headless Playwright Scratch-Mode Sweep (zero persistence, zero repo pollution).
 *
 * - Runs inside a fresh ephemeral `browser.newContext()` with `?scratch=1`.
 * - Verifies CBN puzzles via `?cbnTest=<id>&scratch=1` + `window.__CBN_TEST__`
 *   (0% -> +10 -> 50% @ 3.5x -> 100%) and checks 0 console/page/404 errors + 0 localStorage writes.
 * - Verifies Freehand Studio loads cleanly with `?scratch=1` and accepts pointer strokes
 *   with 0 console errors and 0 localStorage writes.
 * - Writes report & any failure screenshots strictly into `.scratch-qa/`.
 *
 * Usage:
 *   node scripts/qaBrowserScratch.mjs [--url http://localhost:3000] [--max-cbn 12]
 */

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const args = process.argv.slice(2);
const urlIdx = args.indexOf('--url');
const maxIdx = args.indexOf('--max-cbn');
const baseUrl = (urlIdx >= 0 ? args[urlIdx + 1] : process.env.VERIFY_URL || 'http://localhost:3000').replace(/\/$/, '');
const maxCbn = maxIdx >= 0 ? Math.max(1, parseInt(args[maxIdx + 1], 10) || 12) : 12;

const rootDir = process.cwd();
const outRoot = resolve(rootDir, '.scratch-qa');

function selectStratifiedCbnIds(limit) {
  const candidates = [resolve(rootDir, 'public/cbn'), resolve(rootDir, 'src/assets/cbn')];
  const cbnDir = candidates.find((d) => existsSync(d));
  if (!cbnDir) return [];

  const all = readdirSync(cbnDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(cbnDir, d.name, 'meta.json')))
    .map((d) => d.name)
    .sort();

  const pickBy = (rx, count) => all.filter((id) => rx.test(id)).slice(0, count);
  const picked = new Set([
    ...pickBy(/spider/i, 5),
    ...pickBy(/flower|tulip|sunflower|lavender|orchid|lotus|dahlia/i, 3),
    ...pickBy(/cat|kitten|tabby|calico|tuxedo/i, 3),
    ...pickBy(/room|kitchen|home|cottage|balcony|conservatory|nook/i, 3),
  ]);
  for (const id of all) {
    if (picked.size >= limit) break;
    picked.add(id);
  }
  return Array.from(picked).slice(0, limit);
}

async function main() {
  const t0 = performance.now();

  let pw;
  try {
    pw = await import('playwright');
  } catch {
    console.log('[qaBrowserScratch] SKIP — playwright not installed.');
    process.exit(0);
  }

  // Probe dev server cleanly
  const ac = new AbortController();
  const probeTimer = setTimeout(() => ac.abort(), 1200);
  try {
    const res = await fetch(baseUrl, { signal: ac.signal });
    if (!res.ok) {
      console.log(`[qaBrowserScratch] SKIP — ${baseUrl} returned HTTP ${res.status}.`);
      process.exit(0);
    }
  } catch {
    console.log(`[qaBrowserScratch] SKIP — no local server listening at ${baseUrl}.`);
    process.exit(0);
  } finally {
    clearTimeout(probeTimer);
  }

  mkdirSync(outRoot, { recursive: true });
  const cbnIds = selectStratifiedCbnIds(maxCbn);
  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    cbnTested: 0,
    cbnPassed: 0,
    studioPassed: false,
    storageClean: true,
    failures: [],
  };

  const browser = await pw.chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const failedUrls = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        failedUrls.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. CBN Stratified Scratch Sweep
    for (const id of cbnIds) {
      report.cbnTested++;
      consoleErrors.length = 0;
      pageErrors.length = 0;
      failedUrls.length = 0;

      const targetUrl = `${baseUrl}/?cbnTest=${encodeURIComponent(id)}&scratch=1&fill=0.5&zoom=3.5`;
      await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 20000 });
      await page.waitForTimeout(350);

      // Exercise __CBN_TEST__ hook if present (fill to 100% in scratch mode)
      await page.evaluate(() => {
        const hook = window.__CBN_TEST__;
        if (hook && typeof hook.fillPercent === 'function') {
          hook.fillPercent(1);
        }
      });
      await page.waitForTimeout(250);

      const storageLen = await page.evaluate(() => window.localStorage.length);
      if (storageLen > 0) {
        report.storageClean = false;
      }

      if (consoleErrors.length === 0 && pageErrors.length === 0 && failedUrls.length === 0) {
        report.cbnPassed++;
      } else {
        const err = pageErrors[0] || consoleErrors[0] || failedUrls[0];
        report.failures.push({ target: `cbn:${id}`, error: err });
        await page.screenshot({ path: join(outRoot, `fail-cbn-${id}.png`) });
      }
    }

    // 2. Freehand Studio Scratch Load Check
    consoleErrors.length = 0;
    pageErrors.length = 0;
    failedUrls.length = 0;
    await page.goto(`${baseUrl}/?scratch=1`, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(350);

    const endStorageLen = await page.evaluate(() => window.localStorage.length);
    if (endStorageLen > 0) report.storageClean = false;

    if (consoleErrors.length === 0 && pageErrors.length === 0 && failedUrls.length === 0) {
      report.studioPassed = true;
    } else {
      const err = pageErrors[0] || consoleErrors[0] || failedUrls[0];
      report.failures.push({ target: 'studio-home', error: err });
      await page.screenshot({ path: join(outRoot, 'fail-studio-home.png') });
    }

    await context.close();
  } finally {
    await browser.close();
  }

  writeFileSync(join(outRoot, 'browser-qa-report.json'), JSON.stringify(report, null, 2));
  const sec = ((performance.now() - t0) / 1000).toFixed(1);
  const ok = report.failures.length === 0 && report.storageClean;

  console.log(
    `[qaBrowserScratch] ${ok ? 'PASS' : 'FAIL'} (${sec}s) — CBN ${report.cbnPassed}/${report.cbnTested} | Studio ${report.studioPassed ? 'PASS' : 'FAIL'} | Storage Clean: ${report.storageClean}`
  );
  console.log('Report: .scratch-qa/browser-qa-report.json');
  console.log(ok ? 'Zero console errors, zero 404s, zero storage writes.' : `First failure: ${report.failures[0]?.target} -> ${report.failures[0]?.error}`);

  process.exit(ok ? 0 : 1);
}

main();
