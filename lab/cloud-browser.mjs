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
  await installed.evaluate(() => test.auth.signOut());
  assert.notEqual(await login(installed, id + 'other'), uid);
  await watch(installed);
  await installed.waitForFunction(() => window.received === 0, null, { timeout: 10000 });
  console.log(
    'PASS isolated stores, matching Google emulator UID, two-way PNG sync, reload and separate account query',
  );
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  server.close();
}
