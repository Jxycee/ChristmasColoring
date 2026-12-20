import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

export async function ipadCheck(browser, origin) {
  const ctx = await browser.newContext({
    viewport: { width: 820, height: 1180 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const errors = [];
  await ctx.route('**/*', (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(8500);
  try {
    const scenes = await build({
      entryPoints: ['lab/p4-scenes.js'],
      write: false,
      bundle: true,
      globalName: 'Synthetic',
    });
    await page.addScriptTag({ content: scenes.outputFiles[0].text });
    const inputs = await page.evaluate(() =>
      [0, 1, 2, 3].map((i) => Synthetic.scene(i).c.canvas.toDataURL()),
    );
    const samples = '.scratch-qa/ipad-samples';
    mkdirSync(samples, { recursive: true });
    const paths = inputs.map((url, i) => {
      const path = samples + '/' + ['Portrait', 'Bear', 'Flower', 'House'][i] + '.png';
      writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
      return path;
    });
    const button = (name) => page.getByRole('button', { name, exact: true }).first();
    for (const [index, preset] of ['Portraits', 'Pets & Fur'].entries()) {
      await page.goto(origin);
      await button('Custom Art').tap();
      await page.getByText('Bold Cartoony', { exact: true }).tap();
      await button(preset).tap();
      await page.locator('input[type=file]').first().setInputFiles(paths[index]);
      const start = button('Start Coloring Page');
      await page.waitForFunction(
        () => document.querySelector('img[alt="Prepared coloring page preview"]')?.naturalWidth === 1200,
      );
      const preview = page.getByAltText('Prepared coloring page preview');
      assert.equal(await preview.evaluate((img) => img.naturalHeight), 1600);
      const original = await preview.getAttribute('src');
      await button('Original').tap();
      assert.equal(
        await page.getByAltText('Original uploaded image').getAttribute('src'),
        inputs[index],
      );
      await button('Line Art').tap();
      assert.equal(await preview.getAttribute('src'), original);
      for (const [width, height] of [
        [768, 1024],
        [820, 1180],
        [1024, 768],
        [1180, 820],
      ]) {
        await page.setViewportSize({ width, height });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (overflow > 1)
          console.log(
            await page.evaluate(() =>
              [...document.querySelectorAll('body *')]
                .filter((el) => el.getBoundingClientRect().right > innerWidth)
                .slice(0, 7)
                .map((el) => [
                  el.tagName,
                  el.className.toString().slice(0, 40),
                  el.getBoundingClientRect().right,
                ]),
            ),
          );
        assert(overflow <= 1, 'horizontal overflow ' + overflow + ' at ' + width);
      }
      await start.tap();
      const surface = page.locator('canvas.studio-canvas-surface');
      await surface.waitFor();
      await page.setViewportSize({ width: 1024, height: 660 });
      const bar = page
        .locator('[data-studio-overlay]')
        .filter({ has: page.locator('[title^="Tap to browse"]') });
      const paper = await surface.boundingBox(),
        panel = await bar.boundingBox();
      assert(paper.height > 120 && paper.y + paper.height <= panel.y + 1, 'paper hidden by brush bar');
      const clear = page.getByTitle('Clear all paint strokes');
      await clear.scrollIntoViewIfNeeded();
      const bounds = await clear.boundingBox();
      assert(bounds.y >= 0 && bounds.y + bounds.height <= 660, 'Clear clipped');
      await page.locator('[title^="Tap to browse"]').tap();
      await page.getByLabel('Search brushes').fill('pencil colored');
      const choose = button('Choose Colored Pencil from preview');
      await choose.tap();
      await choose.waitFor({ state: 'hidden' });
      if (index === 1) {
        await page.locator('[title^="Tap to browse"]').tap();
        await page
          .getByRole('button', { name: /^Recent(ly used)?\s*\d/ })
          .first()
          .tap();
        await choose.tap();
        await button('Enter Focus Mode').tap();
        await button('Show Tools').tap();
        console.log('PASS recent brush and freehand focus');
        const rect = await surface.boundingBox();
        await page.touchscreen.tap(rect.x + rect.width * 0.45, rect.y + rect.height * 0.42);
        await page.locator('[title^="Tap to browse"]').tap();
        await page.getByLabel('Search brushes').fill('Drifting Snowfall');
        await button('Choose Drifting Snowfall from preview').tap();
        const lock = page.locator('[title^="Color-Lock:"]');
        if (await lock.getAttribute('aria-pressed') !== 'true') await lock.tap();
        await button('Use Freehand for FX').tap();
        assert.equal(await page.evaluate(() => localStorage.getItem('hh_stay_in_lines')), 'true');
        assert.equal(await lock.getAttribute('aria-pressed'), 'false');
        await page.waitForTimeout(350);
        const fxRect = await surface.boundingBox();
        await page.touchscreen.tap(fxRect.x+fxRect.width/2,fxRect.y+fxRect.height/2);
        await page.getByLabel('Artwork title').fill('Synthetic bear drawing');
      }
      await page.goBack();
      await button('Start Coloring Page').waitFor();

      console.log('PASS touch upload, 1200x1600, source preserved, rotation and studio', preset);
      await page.setViewportSize({ width: 820, height: 1180 });
    }
    await page.goto(origin);
    await page.getByRole('heading', { name: 'The Coloring Bookshop' }).waitFor();
    await button('Sign In').waitFor();
    await button('Hearth & Hue').waitFor();
    await button('Quick tour').tap();
    await button('Next').tap();
    await button('Previous').tap();
    await button('Next').tap();
    await button('Next').tap();
    await button('Start exploring').tap();
    const sound = page.getByLabel('Reading nook sounds');
    await sound.selectOption('rain');
    await page.getByLabel('Ambience volume').waitFor();
    await sound.selectOption('off');
    console.log('PASS tour and optional audio controls');
    for (const tab of ['By number', 'Mysteries', 'Freehand']) {
      await button(tab).tap();
      assert.equal(await page.locator('.jacket > svg').count(), 4);
      assert.equal((await page.locator('.little-books .jacket svg path').count()) > 0, true);
    }
    for (const [width, height] of [
      [1440, 900],
      [820, 1180],
      [1180, 820],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page
        .locator('.jacket img')
        .evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
      assert(
        await page.evaluate(
          () =>
            document.querySelector('.nook-nav nav[aria-label="Mobile Navigation"]').scrollWidth <=
            innerWidth,
        ),
      );
      await page.screenshot({ path: '.scratch-qa/nook-' + width + '.png', scale: 'css' });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await page.setViewportSize({ width: 820, height: 1180 });
    const change = button('Change cover of Freehand Books');
    await change.tap();
    await page.getByRole('dialog').getByText('Synthetic bear drawing').tap();
    await page.reload();
    const jacket = button('Open Freehand Books');
    await jacket.locator('img').waitFor();
    const category = button('Open Cozy Winter').locator('img');
    const plate = button('Open Cozy Winter').locator('svg');
    const original = await plate.innerHTML();
    await button('Change cover of Cozy Winter').tap();
    await page.getByRole('dialog').getByText('Synthetic bear drawing').tap();
    assert.equal(await category.getAttribute('src'), await jacket.locator('img').getAttribute('src'));
    await button('Switch to Dark Mode').tap();
    await page.waitForTimeout(450);
    await page.screenshot({ path: '.scratch-qa/nook-custom.png', scale: 'css' });
    await button('Switch to Light Mode').tap();
    await change.tap();
    await button('Original cover').tap();
    await jacket.locator('img').waitFor({ state: 'detached' });
    await category.waitFor();
    await button('Change cover of Cozy Winter').tap();
    await button('Original cover').tap();
    await category.waitFor({ state: 'detached' });
    assert.equal(await plate.innerHTML(), original);
    console.log('PASS cover selection, reload and restoration');
    await button('Accessibility and comfort').tap();
    await page.getByText('Calm Motion', { exact: true }).waitFor();
    await button('Close accessibility and shortcuts modal').tap();
    await button('Color by Number').tap();
    await page.getByLabel('Sort puzzles').selectOption('few');
    await page.getByText('Two Panels', { exact: true }).first().tap();
    await page.locator('[aria-label="Find next region"]:enabled').waitFor();
    await page.getByText('#1 Clay', { exact: false }).first().waitFor();
    await button('Enter puzzle focus').tap();
    await button('Back to Color by Number gallery').waitFor({ state: 'hidden' });
    await button('Exit puzzle focus').tap();
    await page.waitForTimeout(350);
    await page.touchscreen.tap(235, 559);
    await page.getByText('50%', { exact: false }).first().waitFor();
    await button('Back to Color by Number gallery').tap();
    await button('Home').tap();
    await page.reload();
    await page.getByRole('button', { name: /Two Panels.*Resume.*50%/ }).tap();
    await page.getByText('50%', { exact: false }).first().waitFor();
    await button('Download PNG').waitFor();
    await button('Back to Color by Number gallery').tap();
    await button('Home').tap();
    console.log(
      'PASS brush keyword order, shape sort control, touch fill, resume after reload and export control',
    );
    await page.evaluate(() => {
      localStorage.setItem(
        'cbn_meta_sample-panels',
        JSON.stringify({ filledCount: 1, totalCount: 385, updatedAt: 3, percent: 0 }),
      );
      localStorage.setItem(
        'mosaic_meta_mystery-sample-panels',
        JSON.stringify({ filledCount: 1, totalCount: 7500, updatedAt: 4, percent: 0 }),
      );
    });
    await change.tap();
    const optionCount = () => page.locator('.cover-options button').count();
    await page.locator('.cover-options').waitFor();
    const incomplete = await optionCount();
    await button('Close cover picker').tap();
    await page.evaluate(() => {
      for (const key of ['cbn_meta_sample-panels', 'mosaic_meta_mystery-sample-panels']) {
        const data = JSON.parse(localStorage.getItem(key));
        localStorage.setItem(
          key,
          JSON.stringify({ ...data, filledCount: data.totalCount, percent: 100 }),
        );
      }
    });
    await change.tap();
    await page.locator('.cover-options').waitFor();
    assert.equal(await optionCount(), incomplete + 2);
    await button('Close cover picker').tap();
    await page.evaluate(() => {
      for (const key of ['cbn_meta_sample-panels', 'mosaic_meta_mystery-sample-panels']) {
        const data = JSON.parse(localStorage.getItem(key));
        localStorage.setItem(key, JSON.stringify({ ...data, filledCount: 1, percent: 0 }));
      }
    });
    await button('Saved Projects').tap();
    const saved = page.getByRole('region', { name: 'Saved puzzles' });
    await page.getByText('Synthetic bear drawing', { exact: true }).first().waitFor();
    await saved.getByText('1 of 385 shapes', { exact: false }).waitFor();
    await saved.getByText('Mystery #01', { exact: true }).waitFor();
    const card = page.getByRole('button', { name: 'Mark finished' }).first();
    await card.tap();
    await page.getByRole('button', { name: /Finished artwork/ }).tap();
    await page.reload();
    await button('Unmark finished').waitFor();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Editable file' }).first().tap();
    const path = await (await download).path();
    const data = JSON.parse(readFileSync(path, 'utf8'));
    assert.equal(data.projects.length, 1);
    assert.deepEqual(data.puzzles, {});
    assert(data.projects[0].paintLayerDataUrl);
    assert.equal(data.histories.length, 1);
    assert(JSON.parse(data.projects[0].fxLayerJson).some(stroke=>stroke.type==='snowfall'));
    await page.screenshot({path:'.scratch-qa/finished.png',scale:'css'});
    await page.getByTitle('Vault Backup & Restore').tap();
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'project.json', mimeType: 'application/json', buffer: readFileSync(path) });
    await button('Confirm Restore').tap();
    await page.getByText('Recovered copy', { exact: true }).first().waitFor();
    const recovered = page.locator('article').filter({hasText:'Recovered copy'}).first();
    const second = page.waitForEvent('download');
    await recovered.getByText('Editable file').tap();
    const restored=JSON.parse(readFileSync(await (await second).path(),'utf8'));
    for(const field of ['paintLayerDataUrl','customLineArtDataUrl','fxLayerJson','paper']){
      assert.equal(restored.projects[0][field]===data.projects[0][field],true,field);
    }
    assert.deepEqual(restored.histories[0].undoSnapshots===undefined,false);
    for(const field of ['undoSnapshots','redoSnapshots','undoFxSnapshots','redoFxSnapshots']){
      assert.equal(JSON.stringify(restored.histories[0][field])===JSON.stringify(data.histories[0][field]),true,field);
    }
    console.log('PASS finished bookmark and exact paint, paper, custom lines, snowfall FX and history round trip');
    await button('Color by Number').tap();
    await page.getByText('1 in progress', { exact: false }).first().waitFor();
    await page.goBack();
    await saved.waitFor();
    await page.goForward();
    await page.getByLabel('Search Color by Number puzzles').waitFor();
    await page.goto(origin + '/#/numbers/sample-panels');
    await page.getByRole('button', { name: 'Find next region' }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Find next region' }).waitFor();
    await page.goto(origin + '/#/mysteries/mystery-sample-panels');
    await button('More colors').waitFor();
    await button('Enter puzzle focus').tap();
    await button('Exit puzzle focus').tap();
    const strip = page.getByRole('group', { name: 'Mosaic colors' });
    await strip.evaluate((el) => (el.style.maxWidth = '62px'));
    await button('More colors').tap();
    await page.waitForFunction(
      () => document.querySelector('[aria-label="Mosaic colors"]').scrollLeft > 0,
    );
    console.log(
      'PASS studio layout and preview taps, comfort, gallery, first fill, history, puzzle links and palette scrolling',
    );
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(0, 820));
    throw e;
  } finally {
    await ctx.close();
  }
}
