#!/usr/bin/env node
/**
 * Single-command verification gate for Hearth & Hue (ChristmasColoring):
 *   1. TypeScript check (`tsc --noEmit`)
 *   2. Production bundle (`vite build`)
 *   3. Color-by-Number bake integrity (`scripts/verifyCbnBake.mjs --quiet`, if present)
 *   4. Optional headless Playwright smoke check (only when `playwright` is installed
 *      and a local dev/preview server responds on VERIFY_URL or http://localhost:3000)
 *
 * Prints a compact 3-line summary and exits 0 on pass / 1 on failure.
 * Flags:
 *   --skip-smoke   Skip optional Playwright smoke check
 *   --skip-build   Skip vite build (useful for fast lint-only checks)
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const args = new Set(process.argv.slice(2));
const skipSmoke = args.has('--skip-smoke');
const skipBuild = args.has('--skip-build');
const smokeUrl = process.env.VERIFY_URL || 'http://localhost:3000';
const rootDir = process.cwd();
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const results = [];
let firstFailure = null;
const totalStart = performance.now();

function runStep(name, cmd, cmdArgs) {
  const t0 = performance.now();
  const res = spawnSync(cmd, cmdArgs, {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: 'pipe',
    shell: isWin && cmd.endsWith('.cmd'),
  });
  const sec = ((performance.now() - t0) / 1000).toFixed(1);
  if (res.status === 0) {
    results.push(`${name}: PASS (${sec}s)`);
    return true;
  }
  const combined = `${res.stderr || ''}\n${res.stdout || ''}`.trim();
  const firstLine =
    combined
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0) || `exit code ${res.status ?? 1}`;
  results.push(`${name}: FAIL (${sec}s)`);
  if (!firstFailure) {
    firstFailure = `${name} -> ${firstLine.slice(0, 160)}`;
  }
  return false;
}

async function runOptionalPlaywrightSmoke() {
  if (skipSmoke) {
    results.push('smoke: SKIP (--skip-smoke)');
    return true;
  }

  // Check if Playwright is installed
  let pw;
  try {
    pw = await import('playwright');
  } catch {
    results.push('smoke: SKIP (playwright not installed)');
    return true;
  }

  // Check if local server is reachable (fast 900ms probe)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 900);
  try {
    const resp = await fetch(smokeUrl, { signal: controller.signal });
    if (!resp.ok) {
      results.push(`smoke: SKIP (${smokeUrl} HTTP ${resp.status})`);
      return true;
    }
  } catch {
    results.push(`smoke: SKIP (no server at ${smokeUrl})`);
    return true;
  } finally {
    clearTimeout(timer);
  }

  const t0 = performance.now();
  const consoleErrors = [];
  const pageErrors = [];
  let browser;
  try {
    browser = await pw.chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(smokeUrl, { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(400);

    const sec = ((performance.now() - t0) / 1000).toFixed(1);
    if (consoleErrors.length === 0 && pageErrors.length === 0) {
      results.push(`smoke: PASS (${sec}s)`);
      return true;
    }
    const errMsg = pageErrors[0] || consoleErrors[0] || 'console error';
    results.push(`smoke: FAIL (${sec}s)`);
    if (!firstFailure) {
      firstFailure = `smoke -> ${errMsg.slice(0, 160)}`;
    }
    return false;
  } catch (err) {
    const sec = ((performance.now() - t0) / 1000).toFixed(1);
    results.push(`smoke: FAIL (${sec}s)`);
    if (!firstFailure) {
      firstFailure = `smoke -> ${(err && err.message ? err.message : String(err)).slice(0, 160)}`;
    }
    return false;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

async function main() {
  // 1. TypeScript check
  const tscBin = resolve(
    rootDir,
    'node_modules',
    '.bin',
    isWin ? 'tsc.cmd' : 'tsc'
  );
  const lintOk = existsSync(tscBin)
    ? runStep('tsc', tscBin, ['--noEmit'])
    : runStep('tsc', npmCmd, ['run', 'lint']);

  // 2. Vite production build
  let buildOk = true;
  if (skipBuild) {
    results.push('build: SKIP (--skip-build)');
  } else if (lintOk) {
    buildOk = runStep('build', npmCmd, ['run', 'build']);
  } else {
    results.push('build: SKIP (tsc failed)');
  }

  // 3. CBN bake integrity check
  const cbnScript = resolve(rootDir, 'scripts', 'verifyCbnBake.mjs');
  let cbnOk = true;
  if (existsSync(cbnScript)) {
    cbnOk = runStep('cbn-bake', process.execPath, [cbnScript, '--quiet']);
  } else {
    results.push('cbn-bake: SKIP (script not found)');
  }

  // 4. Optional Playwright smoke check
  const smokeOk = lintOk && buildOk ? await runOptionalPlaywrightSmoke() : true;

  const allOk = lintOk && buildOk && cbnOk && smokeOk;
  const totalSec = ((performance.now() - totalStart) / 1000).toFixed(1);

  // Compact 3-line summary
  console.log(`[verifyAll] ${allOk ? 'PASS' : 'FAIL'} (${totalSec}s)`);
  console.log(`Gates: ${results.join(' | ')}`);
  console.log(allOk ? 'Ready to commit & push.' : `First failure: ${firstFailure}`);

  process.exit(allOk ? 0 : 1);
}

main();
