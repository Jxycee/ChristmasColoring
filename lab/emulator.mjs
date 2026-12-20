import { execFileSync } from 'node:child_process';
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
  const stateId='cbn_'+crypto.randomUUID();
  const state = (client, key=stateId) => doc(client,'users','alpha','editions','sample','state',key);
  const initial = {payload:'{}',version:1,updatedAt:serverTimestamp()};
  await setDoc(state(db),initial);
  await assertFails(getDocFromServer(state(other)));
  await assertFails(getDocFromServer(state(unverified)));
  await assertFails(setDoc(state(other),{...initial,version:2}));
  await assertFails(setDoc(state(db),initial));
  await assertFails(setDoc(state(db,'unknown'),initial));
  await assertFails(setDoc(state(db,'covers'),{...initial, extra:true}));
  await assertFails(deleteDoc(state(db)));
  await setDoc(state(db),{...initial,version:2});
  console.log('PASS scoped state, invalid schema, stale update and cross-account denial');
  const bundle = (entry) =>
    build({
      ...entry,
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
                'export const db=globalThis.demoDatabase,OperationType={},handleFirestoreError=(e)=>{throw e}',
            }));
          },
        },
      ],
    });
  const result = await bundle({ entryPoints: ['src/lib/storage.ts'] });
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
  for (const paper of ['canvas', 'cotton']) {
    const changed = await s.commitStudioProject({...base,paper},user,1,history,(await row()).localRevision);
    assert(await s.uploadCommittedProject(changed,user));
    assert.equal((await remote()).paper,paper);
  }
  await s.renameProjectHybrid(await row(), 'Rename', user);
  assert.equal((await remote()).title, 'Rename');
  // Use the actual pre-vault writer in an independent browser database.
  const legacy = await bundle({
    stdin: {
      contents: execFileSync(
        'git',
        ['show', '61919be4d68787dd0cc12afc6887ccb042429500:src/lib/storage.ts'],
        { encoding: 'utf8' },
      ),
      resolveDir: resolve('src/lib'),
      loader: 'ts',
    },
  });
  const v1 = { exports: {} };
  globalThis.demoDatabase = client(user.uid);
  globalThis.indexedDB = new (require('fake-indexeddb').IDBFactory)();
  new Function('module', 'require', legacy.outputFiles[0].text)(v1, require);
  const old = v1.exports;
  const oldId = 'legacy_' + crypto.randomUUID();
  const oldRef = doc(db, 'projects', oldId);
  const oldSave = (title) => old.saveProjectHybrid({ ...base, id: oldId, title }, user);
  assert((await oldSave('Legacy create')).syncedToCloud);
  const legacyRow = await oldSave('Legacy edit');
  assert(legacyRow.syncedToCloud);
  await s.cacheCloudProjectsLocally([legacyRow]);
  const upgraded = await s.commitStudioProject(
    { ...base, id: oldId, title: 'Upgraded', paintLayerDataUrl: 'new paint' },
    user,
    1,
    history,
  );
  assert(await s.uploadCommittedProject(upgraded, user));
  const stale = await oldSave('Stale writer').then(
    () => 'accepted',
    (e) => e.code,
  );
  const after = (await getDocFromServer(oldRef)).data();
  console.log('legacy write after upgrade:', stale, 'remote paint:', after.paintLayerDataUrl);
  assert.equal(stale, 'permission-denied');
  assert.equal(after.paintLayerDataUrl, 'new paint');
  assert.equal((await old.loadLocalProjects())[0].syncedToCloud, false);
  console.log('PASS legacy create/edit, upgrade, stale write denied, old device copy retained');
  await assertFails(deleteDoc(oldRef));
  const proof = doc(db, 'projectDeletes', oldId);
  await assertFails(setDoc(proof, { previousUpdatedAt: after.updatedAt, deletedAt: serverTimestamp() }));
  await assertFails(
    updateDoc(oldRef, {
      title: 'Stale CAS',
      previousUpdatedAt: after.previousUpdatedAt,
      updatedAt: serverTimestamp(),
    }),
  );
  const upgradedRow = (await s.loadLocalProjects()).find((p) => p.id === oldId);
  await s.deleteProjectHybrid(upgradedRow, user);
  assert.equal((await getDocFromServer(oldRef)).exists(), false);
  await assertFails(getDocFromServer(proof));
  await assertFails(oldSave('Resurrect'));
  console.log('PASS stale delete, detached receipt, stale CAS, receipt read and resurrection denied');
  const { DIRTY_DOZEN_PAYLOADS } = await import('../firestore.rules.test.ts');
  await env.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    // Exercise field validation independently of the upgrade precondition.
    const { previousUpdatedAt, ...legacyFields } = await remote();
    await setDoc(doc(seed, 'projects', 'proj_alice_1'), { ...legacyFields, ownerId: 'alice_uid' });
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
  const previousUpdatedAt = (await remote()).updatedAt;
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
      { paper: 'unknown' },
      { fxLayerJson: 'x'.repeat(180001) },
      { title: '' },
      { createdAt: serverTimestamp() },
      { customLineArtDataUrl: 'changed' },
      { stockPageId: 'changed' },
      { lineStyle: 'bad' },
      { category: '' },
    ].map((fields) => updateDoc(ref, { ...fields, previousUpdatedAt, updatedAt: serverTimestamp() })),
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
  await updateDoc(ref, {
    previousUpdatedAt: (await remote()).updatedAt,
    title: 'Remote edit',
    updatedAt: serverTimestamp(),
  });
  assert.equal(await s.uploadCommittedProject(local, user), false);
  assert.equal((await remote()).title, 'Remote edit');
  const copy = (await s.loadLocalProjects()).find((p) => p.title === 'Local copy · ' + local.title);
  assert(copy?.recovered);
  assert.deepEqual((await s.loadLocalProjectHistory(copy.id)).undoSnapshots, ['before']);
  await s.cacheCloudProjectsLocally([{ ...local, title: 'Remote edit', syncedToCloud: true }]);
  await updateDoc(ref, {
    previousUpdatedAt: (await remote()).updatedAt,
    title: 'Concurrent edit',
    updatedAt: serverTimestamp(),
  });
  await s.deleteProjectHybrid(await row(), user);
  assert.equal((await remote()).title, 'Concurrent edit');
  await s.cacheCloudProjectsLocally([{ ...local, title: 'Concurrent edit', syncedToCloud: true }]);
  await s.deleteProjectHybrid(await row(), user);
  assert.equal((await getDocFromServer(ref)).exists(), false);
  const offline = await s.commitStudioProject(
    { ...base, id: 'offline_' + crypto.randomUUID(), title: 'Offline before reconnect' },
    user,
    1,
    history,
  );
  const offlineRow = async () => (await s.loadLocalProjects()).find((p) => p.id === offline.id);
  const offlineRef = doc(db, 'projects', offline.id);
  offlineMode = true;
  for (const socket of sockets) socket.destroy();
  try {
    await assert.rejects(s.uploadCommittedProject(offline, user));
    assert.equal((await offlineRow()).syncedToCloud, false);
  } finally {
    offlineMode = false;
  }
  await s.syncAllLocalProjectsToCloud(user);
  assert.equal((await getDocFromServer(offlineRef)).data().title, offline.title);
  console.log('PASS disabled network and reconnect');
  const queued = await offlineRow();
  await s.deleteProjectHybrid(queued, { ...user, emailVerified: false });
  assert((await offlineRow()).pendingDelete);
  await s.syncAllLocalProjectsToCloud({ ...user, uid: 'beta' });
  assert((await offlineRow()).pendingDelete);
  await s.syncAllLocalProjectsToCloud(user);
  assert.equal(await offlineRow(), undefined);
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
  // A client can load before its matching rules. Verify the original policy
  // leaves the local revision dirty and candidate rules can drain it later.
  const loadRules = async (rules) => {
    const tmp = await initializeTestEnvironment({
      projectId: 'demo-hearth',
      firestore: { host: '127.0.0.1', port: gate.address().port, rules },
    });
    await tmp.cleanup();
  };
  const waiting = await s.commitStudioProject(
    { ...base, id: 'waiting_' + crypto.randomUUID() },
    user,
    1,
    history,
  );
  try {
    await loadRules(execFileSync('git', ['show', '61919be:firestore.rules'], { encoding: 'utf8' }));
    await assert.rejects(s.uploadCommittedProject(waiting, user), (e) => e.code === 'permission-denied');
    const retained = (await s.loadLocalProjects()).find((p) => p.id === waiting.id);
    assert.equal(retained.localRevision, waiting.localRevision);
    assert.equal(retained.syncedToCloud, false);
  } finally {
    await loadRules(readFileSync('firestore.rules', 'utf8'));
  }
  assert(await s.uploadCommittedProject(waiting, user));
  console.log('PASS original rules preserve pending local state, retry with candidate rules');
} finally {
  await env.cleanup();
  gate.close();
  for (const socket of sockets) socket.destroy();
}
