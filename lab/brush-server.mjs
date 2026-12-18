import { createServer } from 'vite';
const server = await createServer({
  configFile: false,
  publicDir: false,
  server: { host: '127.0.0.1', port: 4213, strictPort: true, hmr: false },
});
await server.listen();
