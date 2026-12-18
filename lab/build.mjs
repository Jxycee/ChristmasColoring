import {build} from 'vite'

// Local guest-only test build. Never use the deployed config or connection probe.
await build({
  build: {outDir: process.env.HH_CANDIDATE ? 'build' : 'dist'},
  plugins: [{
    name: 'hearth-local-only',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('/src/lib/firebase.ts')) return
      if (!source.includes("import firebaseConfig from '../../firebase-applet-config.json';")) {
        throw Error('Review Firebase initialization before testing')
      }
      return source.replace("import firebaseConfig from '../../firebase-applet-config.json';", `
        import { connectAuthEmulator } from 'firebase/auth'
        import { connectFirestoreEmulator } from 'firebase/firestore'
        const firebaseConfig = {apiKey:'demo-only',projectId:'demo-hearth',firestoreDatabaseId:'(default)'}
      `).replace('void testConnection();', `
        connectFirestoreEmulator(db, '127.0.0.1', 8080)
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true})
      `)
    }
  }]
})
