import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { fixtures } from './editions.mjs';
const require = createRequire(resolve(process.argv[2], 'firebase-lab/package.json'));
const { initializeTestEnvironment, assertFails } = require('@firebase/rules-unit-testing');
const {
  doc,
  collection,
  where,
  query,
  getDocsFromServer,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  setLogLevel,
} = require('firebase/firestore');
setLogLevel('silent');
const java = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, 'bin/java') : 'java';
const jar = resolve(homedir(), '.cache/firebase/emulators/cloud-firestore-emulator-v1.23.0.jar');
const rules = readFileSync('firestore.rules', 'utf8');
const instances = [];
const host = '127.0.0.1';
async function start(f) {
  const probe = createServer();
  await new Promise((ok, fail) => probe.once('error', fail).listen(f.dbPort, host, ok));
  await new Promise((ok) => probe.close(ok));
  const child = spawn(
    java,
    [
      '-jar',
      jar,
      '--host',
      host,
      '--port',
      String(f.dbPort),
      '--project_id',
      f.project,
      '--rules',
      'firestore.rules',
    ],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const instance = { child, f };
  instances.push(instance);
  let failure;
  child.on('error', (e) => (failure = e));
  let log = '';
  child.stderr.on('data', (s) => (log = (log + s).slice(-800)));
  for (let k = 0; k < 120; k++) {
    if (failure) throw failure;
    if (child.exitCode !== null) throw Error(log);
    if (
      await fetch('http://' + host + ':' + f.dbPort + '/', { redirect: 'error' }).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    if (k === 119) throw Error('Emulator startup failed: ' + log);
    await delay(250);
  }
  const env = (instance.env = await initializeTestEnvironment({
    projectId: f.project,
    firestore: { host, port: f.dbPort, rules },
  }));
  instance.client = (uid, verified = true) =>
    env.authenticatedContext(uid, { email_verified: verified }).firestore();
  return instance;
}
const id = 'same-page';
const ref = (db) => doc(db, 'projects', id);
const row = (ownerId, title) => ({
  ownerId,
  title,
  category: 'Winter',
  sourceType: 'blank',
  stockPageId: '',
  customLineArtDataUrl: '',
  lineStyle: 'fine',
  paintLayerDataUrl: 'synthetic',
  thumbnailDataUrl: '',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});
const list = (db, uid) =>
  getDocsFromServer(query(collection(db, 'projects'), where('ownerId', '==', uid)));
try {
  const a = await start(fixtures.synthetic);
  const b = await start(fixtures.cedar);
  for (const { client, f } of [a, b]) {
    const owner = client('shared');
    assert.equal((await getDocFromServer(ref(owner))).exists(), false);
    await setDoc(ref(owner), row('shared', f.title));
    await setDoc(doc(owner, 'projects', f.name), row('shared', f.puzzle));
  }
  for (const [self, other] of [
    [a, b],
    [b, a],
  ]) {
    const { client, f, env } = self;
    const owner = client('shared'),
      stranger = client(other.f.name);
    const own = await list(owner, 'shared');
    assert.deepEqual(own.docs.map((d) => d.data().title).sort(), [f.title, f.puzzle].sort());
    assert.equal((await getDocFromServer(doc(owner, 'projects', other.f.name))).exists(), false);
    assert.equal((await list(stranger, other.f.name)).size, 0);
    await assertFails(list(stranger, 'shared'));
    await assertFails(getDocsFromServer(collection(owner, 'projects')));
    await assertFails(getDocFromServer(ref(stranger)));
    await assertFails(updateDoc(ref(stranger), { title: 'foreign', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(ref(stranger)));
    await assertFails(setDoc(doc(stranger, 'projects', 'forged'), row('shared', 'foreign')));
    await assertFails(
      setDoc(doc(client('shared', false), 'projects', 'pending'), row('shared', 'pending')),
    );
    await assertFails(getDocFromServer(ref(env.unauthenticatedContext().firestore())));
    assert.equal((await getDocFromServer(ref(owner))).data().title, f.title);
    console.log(
      f.project,
      'PASS owner, scoped lists, anonymous, foreign, unverified and same-ID separation',
    );
  }
  await a.env.cleanup();
  a.env = null;
  a.child.kill();
  const owner = b.client('shared');
  await updateDoc(ref(owner), { title: 'Independent', updatedAt: serverTimestamp() });
  assert.equal((await getDocFromServer(ref(owner))).data().title, 'Independent');
  console.log('PASS second edition writable after first stopped');
} finally {
  for (const { env, child } of instances) {
    try {
      await env?.cleanup();
    } finally {
      child.kill();
    }
  }
}
