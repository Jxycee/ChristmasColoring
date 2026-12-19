import { build } from 'vite';

// Local guest-only test build. Never use the deployed config or connection probe.
import { fixtures } from './editions.mjs';
const mode = process.argv[2]?.slice(2) ?? 'production';
const fixture = Object.hasOwn(fixtures, mode) ? fixtures[mode] : null;
if (
  process.argv.length > 2 &&
  (!fixture || process.argv.length !== 3 || !process.argv[2].startsWith('--'))
)
  throw Error('Unknown lab edition');
await build({
  mode,
  build: { outDir: fixture ? fixture.dir : process.env.HH_CANDIDATE ? 'build' : 'dist' },
  plugins: [
    {
      name: 'hearth-local-only',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('/src/lib/firebase.ts')) return;
        if (
          !source.includes('void testConnection();') ||
          !source.includes("import firebaseConfig from '../../firebase-applet-config.json';")
        ) {
          throw Error('Review Firebase initialization before testing');
        }
        return source
          .replace(
            "import firebaseConfig from '../../firebase-applet-config.json';",
            `
        import { connectAuthEmulator } from 'firebase/auth'
        import { connectFirestoreEmulator } from 'firebase/firestore'
        const firebaseConfig = {apiKey:'demo-only',projectId:'${fixture?.project ?? 'demo-hearth'}',firestoreDatabaseId:'(default)'}
      `,
          )
          .replace(
            'void testConnection();',
            `
        connectFirestoreEmulator(db, '127.0.0.1', ${fixture?.dbPort ?? 8080})
        connectAuthEmulator(auth, 'http://127.0.0.1:${fixture?.authPort ?? 9099}', {disableWarnings:true})
      `,
          );
      },
    },
  ],
});
