import { h } from './browser.mjs';
import assert from 'node:assert/strict';

const opts = h.parseArgs(['node', 'effects', '--url', 'http://127.0.0.1:4211']);
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    for (const blank of [true, false]) {
      const { page, logs } = await h.createFreshContext(browser, opts);
      page.setDefaultTimeout(6000);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.addInitScript(() => localStorage.setItem('hh_stay_in_lines', 'true'));
      await page.goto(opts.url);
      await page
        .getByText(blank ? 'Blank Sketchpad' : 'Open Library', { exact: true })
        .first()
        .click();
      if (!blank) await page.getByRole('button', { name: 'Color', exact: true }).first().click();
      const surface = page.locator('canvas.studio-canvas-surface');
      await surface.waitFor();
      const frame = () =>
        surface.evaluate((c) => {
          const fx = c.parentElement.querySelectorAll('canvas')[2];
          const pixels = fx.getContext('2d').getImageData(0, 0, fx.width, fx.height).data;
          let alpha = 0;
          for (let i = 3; i < pixels.length; i += 4) alpha += pixels[i];
          return alpha;
        });
      await h.selectBrush(page, 'Starlight Sparkles');
      const stroke = () =>
        h.dispatchSyntheticPointerStroke(page, [
          [0.2, 0.4, 0.75],
          [0.35, 0.4, 0.75],
          [0.5, 0.4, 0.75],
        ]);
      if (blank) {
        await page.keyboard.press('l');
        assert.equal(await page.getByLabel('Stay Inside the Lines Color-Lock').count(), 0);
      } else {
        await stroke();
        assert.equal(await frame(), 0);
        await page.getByRole('button', { name: 'Use Freehand for FX' }).click();
      }
      await stroke();
      await page.waitForTimeout(350);
      const a = await frame();
      assert.ok(a > 0, 'missing FX');
      await page.waitForTimeout(350);
      assert.notEqual(await frame(), a, 'static FX');
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      await page.waitForTimeout(250);
      assert.equal(await frame(), 0);
      await page.getByRole('button', { name: 'Redo', exact: true }).click();
      await page.waitForTimeout(250);
      assert.ok((await frame()) > 0);
      assert.equal(await page.evaluate(() => localStorage.getItem('hh_stay_in_lines')), String(blank));
      const extras = {
        glitter: 'Diamond Glitter',
        glow: 'Light Glow',
        fire: 'Candle & Hearth Fire',
        water: 'Water Ripples',
        butterflies: 'Fluttering Butterflies',
        fairylights: 'Twinkling Fairy Lights',
        snowfall: 'Drifting Snowfall',
        steam: 'Cozy Cocoa Steam',
        aurora: 'Northern Lights',
      };
      let y = 0.1;
      for (const label of Object.values(extras)) {
        await h.selectBrush(page, label);
        await h.dispatchSyntheticPointerStroke(page, [
          [0.55, y, 0.75],
          [0.7, y, 0.75],
          [0.8, y, 0.75],
        ]);
        y += 0.09;
      }
      const back = page.getByRole('button', { name: 'Back to Home' });
      await back.click();
      await back.waitFor({ state: 'detached' });
      await page.reload();
      const types = await page.evaluate(async () => {
        const db = await new Promise((resolve, reject) => {
          const req = indexedDB.open('hearth_and_hue_studio_db');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        const projects = await new Promise((resolve, reject) => {
          const req = db.transaction('projects').objectStore('projects').getAll();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        db.close();
        return JSON.parse(projects[0].fxLayerJson).map((s) => s.type);
      });
      assert.deepEqual(types, ['sparkles', ...Object.keys(extras)]);
      await h.navigateTop(page, 'Saved Projects');
      await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).click();
      await surface.waitFor();
      await page.waitForTimeout(600);
      assert.ok((await frame()) > 0, 'empty reopened effects');
      assert.deepEqual(logs.pageerrors, []);
      console.log(
        engine,
        blank ? 'sketchpad' : 'book',
        'PASS animated freehand, lock preference, undo, redo, all 10 saved and reopened',
      );
      await page.context().close();
    }
  } finally {
    await browser.close();
  }
}
