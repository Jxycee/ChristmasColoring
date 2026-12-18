import { storageBundle, storageDrill } from './storage.mjs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { vaultDrill } from './vault.mjs';
const pw = createRequire(resolve(process.argv[2], 'visual/harness.mjs'))('playwright');
for (const engine of ['chromium', 'webkit']) {
  const browser = await pw[engine].launch();
  try {
    const bundle = await storageBundle();
    async function fresh(context) {
      const page = await (context || (await browser.newContext({ serviceWorkers: 'block' }))).newPage();
      await page.route('**/*', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
      await page.route('**/fixture.png', (r) =>
        r.fulfill({
          path: resolve(process.argv[2], 'visual/fixtures/synthetic_lineart.png'),
          contentType: 'image/png',
        }),
      );
      await page.goto('http://127.0.0.1:4210');
      await page.addScriptTag({ content: bundle });
      return page;
    }
    const source = await fresh();
    const backup = await source.evaluate(vaultDrill);
    await source.close();
    // Inject one suspension into the disposable test bundle only. Closing
    // the document here prevents cleanup code from running after write one.
    const point = 'inserted.push(key);';
    if (bundle.split(point).length !== 2) throw Error('Review recovery instrumentation');
    const partial = await fresh();
    const partition = partial.context();
    await partial.addScriptTag({
      content: bundle.replace(point, point + ' await new Promise(()=>{});'),
    });
    const interrupted = partial
      .evaluate((file) => studio.importLocalVaultBackup(file, 'local'), backup)
      .catch(() => {});
    await partial.waitForFunction(() => localStorage.getItem('cbn_filled_fixture') !== null, null, {
      timeout: 6000,
    });
    const observer = await fresh(partition);
    await observer.evaluate(() => {
      if (
        studio.pendingPuzzles().length !== 6 ||
        !localStorage.getItem('cbn_filled_fixture') ||
        localStorage.getItem('cbn_meta_fixture')
      )
        throw Error('wrong interruption point');
      if (studio.safeReadLocalStorage('cbn_filled_fixture') !== null)
        throw Error('staged progress visible in another tab');
    });
    await partial.close();
    await interrupted;
    const resumed = await fresh(partition);
    await resumed.evaluate(async (file) => {
      const staged = studio.pendingPuzzles();
      if (staged.length !== 6 || !localStorage.getItem('cbn_filled_fixture'))
        throw Error('partial progress without marker');
      if (studio.safeReadLocalStorage('cbn_filled_fixture') !== null)
        throw Error('partial progress visible');
      if ((await studio.loadLocalProjects()).length !== 2) throw Error('missing artwork');
      if ((await studio.importLocalVaultBackup(file, 'local')) !== 0)
        throw Error('retry duplicated projects');
      if (studio.pendingPuzzles().length) throw Error('restore still pending');
      for (const [key, value] of Object.entries(JSON.parse(file).puzzles)) {
        if (studio.safeReadLocalStorage(key) !== value) throw Error('puzzle retry failed');
      }
    }, backup);
    await partition.close();
    console.log(engine, 'PASS interrupted tab, hidden partial progress and restart');
    const page = await fresh();
    console.log(engine, await page.evaluate(vaultDrill, backup));
    await page.reload();
    await page.addScriptTag({ content: bundle });
    await page.evaluate(async () => {
      if ((await studio.loadLocalProjects()).length !== 3) throw Error('lost records after reload');
    });
    const sibling = await page.context().newPage();
    await sibling.route('**/*', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
    await sibling.goto('http://127.0.0.1:4210');
    await sibling.addScriptTag({ content: bundle });
    const prior = await page.evaluate(async () =>
      (await studio.loadLocalProjects()).find((p) => p.id === 'custom'),
    );
    const results = await Promise.all(
      [page, sibling].map((tab, i) =>
        tab.evaluate(
          async ({ prior, i }) => {
            const history = await studio.loadLocalProjectHistory(prior.id);
            return studio.commitStudioProject(
              { ...prior, title: 'tab ' + i },
              null,
              1,
              history,
              prior.localRevision,
            );
          },
          { prior, i },
        ),
      ),
    );
    if (new Set(results.map((p) => p.id)).size !== 2) throw Error('stale tab overwrote drawing');
    await sibling.close();
    const legacy = await fresh();
    await legacy.evaluate(async (backup) => {
      const projects = JSON.parse(backup).projects;
      const restored = await studio.importLocalVaultBackup(
        JSON.stringify({ version: 1, projects }),
        'local',
      );
      if (restored !== 2) throw Error('v1 import failed');
      if (
        await studio.importLocalVaultBackup(backup, 'beta').then(
          () => true,
          () => false,
        )
      )
        throw Error('wrong owner');
    }, backup);
    console.log(engine, 'PASS separate tabs, v1 import, wrong owner denied');
    const isolated = await fresh();
    console.log(engine, await isolated.evaluate(storageDrill));
    await page.reload();
    await page.addScriptTag({ content: await storageBundle() });
    await page.evaluate(async () => {
      indexedDB.open = () => {
        throw Error('failed open');
      };
      if (
        await studio.exportLocalVaultBackup('local').then(
          () => true,
          () => false,
        )
      )
        throw Error('false empty backup');
      try {
        await studio.saveLocalProject({});
      } catch (e) {
        if (e.message === 'failed open') return;
        throw e;
      }
      throw Error('false success');
    });
  } finally {
    await browser.close();
  }
}
