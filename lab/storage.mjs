import { build } from 'esbuild';

// Exercise real storage and FX code. Replace both Firebase imports before bundling.
export async function storageBundle() {
  const result = await build({
    stdin: {
      contents:
        "export * from './src/lib/storage'; export * from './src/lib/animatedFx'; export * from './src/lib/scratchMode'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    globalName: 'studio',
    plugins: [
      {
        name: 'fake-cloud',
        setup(b) {
          b.onResolve({ filter: /stockPages$/ }, () => ({ path: 'catalog', namespace: 'catalog' }));
          b.onLoad({ filter: /.*/, namespace: 'catalog' }, () => ({
            contents: `
        export const findStockPageById=id=>id==='fixture-v1'?{}:undefined
        export const getStockPagePreviewUrl=()=>'/fixture.png'
      `,
          }));
          b.onResolve({ filter: /^(\.\/firebase|firebase\/firestore)$/ }, () => ({
            path: 'fake',
            namespace: 'lab',
          }));
          b.onLoad({ filter: /.*/, namespace: 'lab' }, () => ({
            contents: `
        export const db={}, OperationType={}, doc=()=>({}), serverTimestamp=()=>1
        export const getDoc=async()=>({exists:()=>false})
        export const getDocFromServer=getDoc
        export async function runTransaction(db,fn){
          const result=await fn({get:getDoc,set:()=>{}})
          await window.onUpload()
          return result
        }
        export const setDoc=async()=>window.onUpload()
        export const collection=null,deleteDoc=null,onSnapshot=null,query=null,
          Timestamp=null,updateDoc=null,where=null,handleFirestoreError=null
      `,
          }));
        },
      },
    ],
  });
  return result.outputFiles[0].text;
}

export async function storageDrill() {
  const check = (ok, reason) => {
    if (!ok) throw Error(reason);
  };
  const user = { uid: 'alpha', emailVerified: true };
  const old = {
    id: 'fixture',
    title: 'Synthetic',
    category: 'Winter',
    sourceType: 'blank',
    lineStyle: 'standard',
    thumbnailDataUrl: '',
    paintLayerDataUrl: '',
    customLineArtDataUrl: '',
  };
  const history = { undoSnapshots: [], redoSnapshots: [], undoFxSnapshots: [], redoFxSnapshots: [] };
  const first = await studio.commitStudioProject(old, user, 1, history);
  const fx = [
    {
      id: '1',
      type: 'glitter',
      color: '#331122',
      size: 10,
      opacity: 1,
      seed: 1,
      nodes: Array.from({ length: 6000 }, (_, x) => ({ x: x % 900, y: 1, p: 1, a: 0, s: 1 })),
    },
  ];
  const json = studio.serializeFxStrokes(fx);
  check(json.length > 180000 && JSON.stringify(studio.parseFxStrokes(json)) === json, 'FX loss');
  let calls = 0;
  window.onUpload = async () => {
    calls++;
    await studio.commitStudioProject({ ...old, fxLayerJson: json }, user, 1, history);
  };
  check(!(await studio.uploadCommittedProject(first, user)), 'late acknowledgement accepted');
  const [latest] = await studio.loadLocalProjects();
  check(latest.fxLayerJson === json && !latest.syncedToCloud, 'lost newer edit');
  check(!(await studio.uploadCommittedProject(latest, user)), 'oversize acknowledged');
  check(!(await studio.uploadCommittedProject(first, { ...user, uid: 'beta' })), 'owner mismatch');
  check(calls === 1, 'unexpected upload');
  for (const delta of [-10000, -500, 0, 2000]) {
    const remote = { ...first, updatedAtMs: latest.updatedAtMs + delta, syncedToCloud: true };
    check(!studio.preferCloud(latest, remote), 'gallery replaced dirty edit');
    check(!(await studio.cacheCloudProjectsLocally([remote])), 'cache replaced dirty edit');
  }
  check(JSON.parse(await studio.exportLocalVaultBackup('beta')).projects.length === 0, 'owner leak');
  check(
    JSON.parse(await studio.exportLocalVaultBackup('alpha')).projects[0].fxLayerJson === json,
    'export lost FX',
  );
  const future = await studio.importLocalVaultBackup('{"version":9,"projects":[]}', 'alpha').then(
    () => true,
    () => false,
  );
  check(!future, 'accepted future vault');
  const accepted = { ...first, id: 'remote-history', syncedToCloud: true, paintLayerDataUrl: 'paint-a' };
  await studio.saveLocalProject(accepted, { ...history, undoSnapshots: ['prior-a'] });
  const renamed = { ...accepted, title: 'New name', updatedAtMs: accepted.updatedAtMs + 1 };
  check(await studio.cacheCloudProjectsLocally([renamed]), 'remote rename missing');
  check((await studio.loadLocalProjectHistory(accepted.id))?.undoSnapshots[0] === 'prior-a', 'rename dropped history');
  const replaced = { ...renamed, paintLayerDataUrl: 'paint-b', updatedAtMs: renamed.updatedAtMs + 1 };
  check(await studio.cacheCloudProjectsLocally([replaced]), 'remote paint missing');
  check(!(await studio.loadLocalProjectHistory(accepted.id)), 'remote paint inherited stale undo');
  return { fxBytes: json.length, uploads: calls };
}
