import { h } from './browser.mjs';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

// Isolated same-origin profiles model Safari and a separately installed Home Screen app.
const code = await build({
  write: false,
  bundle: true,
  globalName: 'test',
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {app,db} from './firebase';
import {getAuth,connectAuthEmulator,GoogleAuthProvider,signInWithCredential} from 'firebase/auth';
import {connectFirestoreEmulator} from 'firebase/firestore';
export * from './src/lib/storage';
export * from './src/lib/accountState';
import {connectState} from './src/lib/cloudState';
export function connect(edition='sample'){
 window.sessionSync=connectState(db,auth.currentUser.uid,edition,()=>{},s=>window.syncMessage=s,c=>window.conflict=c,()=>false);
}

export const auth=getAuth(app);
connectAuthEmulator(auth,'http://127.0.0.1:9195',{disableWarnings:true});

connectFirestoreEmulator(db,'127.0.0.1',8185);
export async function login(sub){
 const credential=GoogleAuthProvider.credential(JSON.stringify({sub,email:sub+'@example.test',email_verified:true}));
 const {user}=await signInWithCredential(auth,credential);
 if(!user.emailVerified)throw Error('Unverified fixture');
 return user.uid;
}
`,
  },
  plugins: [
    {
      name: 'loopback',
      setup(b) {
        b.onResolve({ filter: /^\.\/firebase$|stockPages$/ }, (args) => ({
          path: args.path,
          namespace: 'stub',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents:
            'import {initializeApp} from "firebase/app";import {getFirestore} from "firebase/firestore";export const app=initializeApp({projectId:"demo-hearth",apiKey:"fake",appId:"demo"}),db=getFirestore(app),OperationType={},handleFirestoreError=e=>{throw e},findStockPageById=()=>undefined,getStockPagePreviewUrl=()=>""',
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end('<title>Isolated sync</title>');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browsers = [];
try {
  const pages = [];
  for (const engine of ['chromium', 'webkit', 'webkit']) {
    const browser = await h[engine].launch();
    browsers.push(browser);
    const page = await browser.newPage();
    await page.route('**/*', (r) =>
      new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort(),
    );
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addScriptTag({ content: code.outputFiles[0].text });
    pages.push(page);
  }
  const [web, safari, installed] = pages;
  const id = 'book_' + Date.now();
  const login = (p, sub) => p.evaluate((sub) => test.login(sub), sub);
  const uid = await login(web, id);
  assert.equal(await login(safari, id), uid);
  await safari.evaluate(() => localStorage.setItem('onlySafari', '1'));
  assert(
    await installed.evaluate(async () => {
      await test.auth.authStateReady();
      return (
        !test.auth.currentUser && !localStorage.onlySafari && !(await test.loadLocalProjects()).length
      );
    }),
  );
  const save = (p, color) =>
    p.evaluate(
      async ({ color, id }) => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const ctx = c.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 64, 64);
        const image = c.toDataURL();
        const row = await test.commitStudioProject(
          {
            id,
            title: 'Synthetic',
            category: 'Winter',
            sourceType: 'blank',
            stockPageId: '',
            customLineArtDataUrl: '',
            lineStyle: 'fine',
            paintLayerDataUrl: image,
            thumbnailDataUrl: image,
            fxLayerJson: '[]',
          },
          test.auth.currentUser,
          1,
        );
        if (!(await test.uploadCommittedProject(row, test.auth.currentUser)))
          throw Error('Synthetic upload rejected');
        return image;
      },
      { color, id },
    );
  const watch = (p) =>
    p.evaluate(() => {
      window.stopSync = test.subscribeUserCloudProjects(test.auth.currentUser.uid, async (rows) => {
        await test.cacheCloudProjectsLocally(rows);
        window.received = rows.length;
      });
    });
  const check = async (p, image) => {
    for (let n = 0; n < 100; n++) {
      if (
        await p.evaluate(
          async ({ id, image }) =>
            (await test.loadLocalProjects()).some(
              (x) => x.id === id && x.paintLayerDataUrl === image && x.syncedToCloud,
            ),
          { id, image },
        )
      )
        return;
      await p.waitForTimeout(120);
    }
    throw Error('No matching synced PNG in profile ' + pages.indexOf(p));
  };
  await web.evaluate(async () => {
    const guest = await test.commitStudioProject(
      {
        title: 'Synthetic guest',
        category: 'Winter',
        sourceType: 'blank',
        stockPageId: '',
        customLineArtDataUrl: '',
        lineStyle: 'fine',
        paintLayerDataUrl: 'synthetic',
        thumbnailDataUrl: '',
        fxLayerJson: '[]',
      },
      null,
      1,
      { undoSnapshots: ['first'], redoSnapshots: [], undoFxSnapshots: [], redoFxSnapshots: [] },
    );
    const copy = await test.copyGuestDrawing(guest, test.auth.currentUser.uid);
    if (
      copy.id === guest.id ||
      copy.ownerId !== test.auth.currentUser.uid ||
      (await test.resolveProject(guest)).ownerId !== 'local' ||
      (await test.loadLocalProjectHistory(copy.id)).undoSnapshots[0] !== 'first'
    )
      throw Error('Guest copy failed');
    if (!(await test.uploadCommittedProject(copy, test.auth.currentUser)))
      throw Error('Guest upload failed');
  });
  console.log('PASS guest drawing copy, preserved original, history and cloud upload');
  await watch(safari);
  const first = await save(web, '#118833');
  await check(safari, first);
  assert.equal(await login(installed, id), uid);
  await watch(installed);
  await check(installed, first);
  await watch(web);
  const second = await save(installed, '#992255');
  await check(web, second);
  await check(safari, second);
  await installed.reload();
  await installed.addScriptTag({ content: code.outputFiles[0].text });
  assert.equal(
    await installed.evaluate(async () => {
      await test.auth.authStateReady();
      return test.auth.currentUser?.uid;
    }),
    uid,
  );
  await check(installed, second);
  for (const page of pages) {
    await page.evaluate(() => test.connect());
    await page.waitForFunction(() => window.syncMessage?.includes('checked'));
  }
  await web.evaluate(() => {
    test.writeSetting('cbn_filled_page__mp', '[2,3]');
    test.writeSetting('mosaic_order_test', '[1,2,3]');
    test.writeSetting('hearth_hue_theme_pref_v1', 'dark');
    test.writeSetting('hearth_hue_a11y_v1', '{"calmMotion":true}');
    test.writeSetting('["book-jackets-v1","sample","guest"]', '{"freehand":"draw/sample"}');
    window.sessionSync.resume();
  });
  await installed.waitForFunction(
    () =>
      test.readSetting('cbn_filled_page__mp') === '[2,3]' &&
      test.readSetting('mosaic_order_test') === '[1,2,3]' &&
      test.readSetting('hearth_hue_theme_pref_v1') === 'dark' &&
      JSON.parse(test.readSetting('hearth_hue_a11y_v1') || '{}').calmMotion &&
      JSON.parse(test.readSetting('["book-jackets-v1","sample","guest"]') || '{}').freehand ===
        'draw/sample',
  );
  await installed.evaluate(() => {
    test.writeSetting('mosaic_order_test', '[1,2,3,4]');
    window.sessionSync.resume();
  });
  await web.waitForFunction(() => test.readSetting('mosaic_order_test') === '[1,2,3,4]');
  await safari.evaluate(() => {
    localStorage.setItem('cbn_meta_guest', '{"totalCount":3,"filledCount":1}');
    localStorage.setItem('cbn_filled_guest', '[1]');
    if (window.sessionSync.importGuest() !== 1 || window.sessionSync.importGuest() !== 0)
      throw Error('Guest import');
  });
  await installed.waitForFunction(() => test.readSetting('cbn_filled_guest') === '[1]');
  await installed.context().setOffline(true);
  await installed.evaluate(() => test.writeSetting('mosaic_order_test', '[1,2,3,4,5]'));
  await web.evaluate(() => {
    test.writeSetting('mosaic_order_test', '[1,2,3,4,6]');
    window.sessionSync.resume();
  });
  await safari.waitForFunction(() => test.readSetting('mosaic_order_test') === '[1,2,3,4,6]');
  await installed.context().setOffline(false);
  await installed.waitForFunction(() => !!window.conflict, null, { timeout: 18000 });
  await installed.evaluate(() => window.conflict.choose(false));
  await web.waitForFunction(() => test.readSetting('mosaic_order_test') === '[1,2,3,4,5]');
  console.log('PASS guest puzzle import, offline conflict detection and explicit resolution');
  await installed.evaluate(() => {
    window.sessionSync.close();
    test.connect('other');
  });
  assert.equal(await installed.evaluate(() => test.readSetting('mosaic_order_test')), null);
  await installed.evaluate(() => {
    window.sessionSync.close();
    return test.auth.signOut();
  });
  assert.notEqual(await login(installed, id + 'other'), uid);
  await installed.evaluate(() => test.connect());
  await installed.waitForFunction(() => window.syncMessage?.includes('checked'));
  assert.equal(await installed.evaluate(() => test.readSetting('mosaic_order_test')), null);
  console.log('PASS puzzle, cover, comfort, theme, reverse update and account isolation');
  await watch(installed);
  await installed.waitForFunction(() => window.received === 0, null, { timeout: 10000 });
  console.log(
    'PASS isolated stores, matching Google emulator UID, two-way PNG sync, reload and separate account query',
  );
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  server.close();
}
