import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const require = createRequire(resolve(process.argv[2], 'firebase-lab/package.json'));
require('fake-indexeddb/auto');
const { initializeTestEnvironment, assertFails } = require('@firebase/rules-unit-testing');
const {
  doc,
  collection,
  getDocs,
  getDocFromServer,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
  setLogLevel,
} = require('firebase/firestore');
setLogLevel('silent');
// A loopback TCP gate also blocks transaction RPCs that can bypass SDK disableNetwork.
let offlineMode = false;
const net = await import('node:net');
const sockets = new Set();
const gate = net.createServer((socket) => {
  if (offlineMode) return socket.destroy();
  const upstream = net.connect(8185, '127.0.0.1');
  sockets.add(socket);
  socket.on('close', () => {
    sockets.delete(socket);
    upstream.destroy();
  });
  socket.on('error', () => upstream.destroy());
  upstream.on('error', () => socket.destroy());
  socket.pipe(upstream).pipe(socket);
});
await new Promise((resolve) => gate.listen(0, '127.0.0.1', resolve));
const env = await initializeTestEnvironment({
  projectId: 'demo-hearth',
  firestore: {
    host: '127.0.0.1',
    port: gate.address().port,
    rules: readFileSync('firestore.rules', 'utf8'),
  },
});
try {
  const client = (id, verified = true) =>
    env.authenticatedContext(id, { email_verified: verified }).firestore();
  const db = client('alpha'),
    other = client('beta'),
    unverified = client('alpha', false);
  const result = await build({
    entryPoints: ['src/lib/storage.ts'],
    write: false,
    bundle: true,
    platform: 'node',
    external: ['firebase/firestore'],
    plugins: [
      {
        name: 'demo',
        setup(b) {
          b.onResolve({ filter: /^\.\/firebase$/ }, () => ({ namespace: 'demo', path: 'db' }));
          b.onLoad({ filter: /.*/, namespace: 'demo' }, () => ({
            contents:
              'export const db=globalThis.demoDatabase,OperationType={},handleFirestoreError=null',
          }));
        },
      },
    ],
  });
  globalThis.demoDatabase = db;
  const m = { exports: {} };
  new Function('module', 'require', result.outputFiles[0].text)(m, require);
  const s = m.exports;
  const id = 'synthetic_' + crypto.randomUUID(),
    user = { uid: 'alpha', emailVerified: true };
  const ref = doc(db, 'projects', id),
    forbidden = doc(other, 'projects', id);
  const base = {
    id,
    title: 'First',
    category: 'Winter',
    sourceType: 'custom',
    stockPageId: '',
    customLineArtDataUrl: 'x'.repeat(250000),
    lineStyle: 'fine',
    paintLayerDataUrl: 'layer',
    thumbnailDataUrl: '',
    fxLayerJson: '[]',
  };
  const history = {
    undoSnapshots: ['before'],
    redoSnapshots: [],
    undoFxSnapshots: ['[]'],
    redoFxSnapshots: [],
  };
  const save = (title, expected) =>
    s.commitStudioProject({ ...base, title }, user, 1, history, expected);
  const row = async () => (await s.loadLocalProjects()).find((p) => p.id === id);
  const remote = async () => (await getDocFromServer(ref)).data();
  assert.equal((await getDocFromServer(ref)).exists(), false);
  const first = await save('First');
  assert(await s.uploadCommittedProject(first, user));
  assert.equal((await remote()).title, 'First');
  await s.renameProjectHybrid(await row(), 'Rename', user);
  assert.equal((await remote()).title, 'Rename');
  const { DIRTY_DOZEN_PAYLOADS } = await import('../firestore.rules.test.ts');
  await env.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    await setDoc(doc(seed, 'projects', 'proj_alice_1'), { ...(await remote()), ownerId: 'alice_uid' });
    await setDoc(doc(seed, 'users', 'alice_uid'), { uid: 'alice_uid' });
  });
  for (const t of DIRTY_DOZEN_PAYLOADS) {
    const c = t.auth
      ? client(t.auth.uid, t.auth.email_verified)
      : env.unauthenticatedContext().firestore();
    const target = t.operation === 'list' ? collection(c, t.path) : doc(c, t.path);
    const denied = await assertFails(
      t.operation === 'list'
        ? getDocs(target)
        : t.operation === 'get'
          ? getDocFromServer(target)
          : t.operation === 'update'
            ? updateDoc(target, { ...t.payload, updatedAt: serverTimestamp() })
            : setDoc(target, {
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                ...t.payload,
              }),
    );
    assert.equal(denied.code, 'permission-denied');
  }
  console.log('PASS repository Dirty Dozen', DIRTY_DOZEN_PAYLOADS.length);
  const bad = [
    getDocFromServer(forbidden),
    getDocs(collection(other, 'projects')),
    deleteDoc(forbidden),
    updateDoc(forbidden, { title: 'bad', updatedAt: serverTimestamp() }),
    getDocFromServer(doc(env.unauthenticatedContext().firestore(), 'projects', id)),
    getDocFromServer(doc(unverified, 'projects', id + 'missing')),
    ...[
      { ownerId: 'beta' },
      { extra: 1 },
      { paintLayerDataUrl: 'a'.repeat(450001) },
      { fxLayerJson: 'x'.repeat(180001) },
      { title: '' },
      { createdAt: serverTimestamp() },
      { customLineArtDataUrl: 'changed' },
      { stockPageId: 'changed' },
      { lineStyle: 'bad' },
      { category: '' },
    ].map((fields) => updateDoc(ref, { ...fields, updatedAt: serverTimestamp() })),
  ];
  await Promise.all(bad.map((op) => assertFails(op)));
  console.log('PASS create, rename with 250k art, denied', bad.length);
  const prior = await row();
  const [a, b] = await Promise.all([
    save('Tab one', prior.localRevision),
    save('Tab two', prior.localRevision),
  ]);
  assert.equal([a, b].filter((p) => p.recovered).length, 1);
  const local = await row();
  await updateDoc(ref, { title: 'Remote edit', updatedAt: serverTimestamp() });
  assert.equal(await s.uploadCommittedProject(local, user), false);
  assert.equal((await remote()).title, 'Remote edit');
  const copy = (await s.loadLocalProjects()).find((p) => p.title === 'Local copy · ' + local.title);
  assert(copy?.recovered);
  assert.deepEqual((await s.loadLocalProjectHistory(copy.id)).undoSnapshots, ['before']);
  await s.cacheCloudProjectsLocally([{ ...local, title: 'Remote edit', syncedToCloud: true }]);
  await updateDoc(ref, { title: 'Concurrent edit', updatedAt: serverTimestamp() });
  await s.deleteProjectHybrid(await row(), user);
  assert.equal((await remote()).title, 'Concurrent edit');
  await s.cacheCloudProjectsLocally([{ ...local, title: 'Concurrent edit', syncedToCloud: true }]);
  await s.deleteProjectHybrid(await row(), user);
  assert.equal((await getDocFromServer(ref)).exists(), false);
  const offline = await save('Offline before reconnect');
  offlineMode = true;
  for (const socket of sockets) socket.destroy();
  try {
    await assert.rejects(s.uploadCommittedProject(offline, user));
    assert.equal((await row()).syncedToCloud, false);
  } finally {
    offlineMode = false;
  }
  await s.syncAllLocalProjectsToCloud(user);
  assert.equal((await remote()).title, offline.title);
  console.log('PASS disabled network and reconnect');
  const queued = await row();
  await s.deleteProjectHybrid(queued, { ...user, emailVerified: false });
  assert((await row()).pendingDelete);
  await s.syncAllLocalProjectsToCloud({ ...user, uid: 'beta' });
  assert((await row()).pendingDelete);
  await s.syncAllLocalProjectsToCloud(user);
  assert.equal(await row(), undefined);
  const huge = await s.commitStudioProject(
    {
      ...base,
      paintLayerDataUrl: 'a'.repeat(450000),
      customLineArtDataUrl: 'a'.repeat(260000),
      thumbnailDataUrl: 'b'.repeat(160000),
      fxLayerJson: 'x'.repeat(180000),
    },
    user,
    1,
    history,
  );
  assert.equal(await s.uploadCommittedProject(huge, user), false);
  assert.equal((await getDocFromServer(ref)).exists(), false);
  console.log('PASS scoped pending delete, oversize guard');
  // Independent IndexedDB stores, independent Firestore clients, one account.
  globalThis.demoDatabase = client(user.uid);
  globalThis.indexedDB = new (require('fake-indexeddb').IDBFactory)();
  const peer = { exports: {} };
  new Function('module', 'require', result.outputFiles[0].text)(peer, require);
  const second = peer.exports;
  const raceId = 'race_' + crypto.randomUUID();
  const raceRef = doc(db, 'projects', raceId);
  const original = await s.commitStudioProject(
    { ...base, id: raceId, title: 'Initial' },
    user,
    1,
    history,
  );
  assert(await s.uploadCommittedProject(original, user));
  const shared = (await s.loadLocalProjects()).find((p) => p.id === raceId);
  await second.cacheCloudProjectsLocally([shared]);
  const devices = [s, second];
  const attempts = await Promise.all(
    devices.map(async (device, i) => {
      const row = await device.commitStudioProject(
        { ...base, id: raceId, title: 'Device ' + i },
        user,
        1,
        history,
      );
      return device.uploadCommittedProject(row, user);
    }),
  );
  assert.equal(attempts.filter(Boolean).length, 1);
  const winner = attempts.indexOf(true);
  assert.equal((await getDocFromServer(raceRef)).data().title, 'Device ' + winner);
  const loser = 1 - winner;
  const retained = (await devices[loser].loadLocalProjects()).find(
    (p) => p.title === 'Local copy · Device ' + loser,
  );
  assert(retained?.recovered);
  assert.deepEqual((await devices[loser].loadLocalProjectHistory(retained.id)).undoSnapshots, [
    'before',
  ]);
  console.log('PASS concurrent Firestore clients, both edits retained');

  console.log(
    'PASS concurrent local revisions, edit conflict, paired history, delete conflict, clean delete',
  );
} finally {
  await env.cleanup();
  gate.close();
  for (const socket of sockets) socket.destroy();
}
