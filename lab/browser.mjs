import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Reuse the preparation kit input adapter and loopback-only network guard.
const folder = resolve(process.argv[2], 'visual');
const helper = resolve(folder, 'save-helpers-' + process.pid + '.mjs');
const source = readFileSync(resolve(folder, 'harness.mjs'), 'utf8');
const end = source.indexOf('async function runBaselineSuite');
assert(end > 0);
writeFileSync(
  helper,
  source
    .slice(0, end)
    .replace(
      '    return route.continue();',
      `    if (/^\\/(art|src\\/assets|assets\\/cbn)\\//.test(url.pathname))
      return route.fulfill({path: FIXTURE_PNG, contentType: 'image/png'});
    return route.continue();`,
    )
    .replace(
      "page.waitForSelector('canvas.studio-canvas-surface',",
      "page.locator('canvas.studio-canvas-surface').waitFor(",
    )
    .replace(
      "await page.goto(url, { waitUntil: 'load' });",
      "if (page.url() === 'about:blank') await page.goto(url, { waitUntil: 'load' });",
    )
    // Playwright's file input handles and waitForSelector result retained
    // detached subtrees through DevTools. Dispatch the same fixture in-page.
    .replace(
      'await fileInput.setInputFiles(FIXTURE_PNG);',
      `
      await page.evaluate(encoded=>{
        const input=document.querySelector('input[type=file]')
        const transfer = new DataTransfer()
        const bytes = Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
        transfer.items.add(new File([bytes],'fixture.png',{type:'image/png'}))
        input.files=transfer.files
        input.dispatchEvent(new Event('input',{bubbles:true}))
        input.dispatchEvent(new Event('change',{bubbles:true}))
      },readFileSync(FIXTURE_PNG).toString('base64'))`,
    ) +
    'export {chromium,webkit,createFreshContext,parseArgs,openSyntheticFixtureStudio,selectBrush,setColorLock,dispatchSyntheticPointerStroke,inspectStudioCanvases,navigateTop}',
  { flag: 'wx' },
);
export const h = await import(pathToFileURL(helper)).finally(() => unlinkSync(helper));
