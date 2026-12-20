import {createHash} from 'node:crypto';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

import {edition} from './src/data/edition';
import {fixtures} from './lab/editions.mjs';
import {preview, syntheticEdition} from './lab/syntheticEdition';

export default defineConfig(({mode, command}) => {
  const synthetic = Object.hasOwn(fixtures, mode) ? fixtures[mode as keyof typeof fixtures] : null;
  if (synthetic && command !== 'build') throw Error('Synthetic editions require an isolated build.');
  const selected = synthetic ? preview(synthetic) : edition;
  let outputDir = 'dist';
  return {
    publicDir: synthetic ? false : 'public',
    plugins: [
      synthetic && syntheticEdition(synthetic),
      {
        name: 'edition-title',
        transformIndexHtml(html) {
          const title = selected.appName.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
          return html.replaceAll('Hearth & Hue', () => title);
        },
      },
      {
        name: 'immutable-artwork',
        apply: 'build',
        transform(source, id) {
          if (!/\/collection\/(stockCatalog|colorByNumberPages)\.ts$/.test(id)) return;
          const files = new Map<string, string>();
          return source.replace(/(['"])(\/(?:src\/collection\/art|src\/assets\/images|assets\/cbn)\/[^'"]+)\1/g,
            (_, quote, url: string) => {
              if (!files.has(url)) {
                const root = url.startsWith('/src/') ? '.' : 'public';
                const bytes = fs.readFileSync(path.join(import.meta.dirname, root, url));
                const digest = createHash('sha256').update(bytes).digest('hex');
                const fileName = 'art/' + digest + path.extname(url);
                this.emitFile({type: 'asset', fileName, source: bytes});
                files.set(url, '/' + fileName);
              }
              return quote + files.get(url) + quote;
            });
        },
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        manifestFilename: 'manifest.webmanifest',
        includeAssets: synthetic ? [] : ['favicon.ico', 'apple-touch-icon.png'],
        manifest: {
          id: selected.pwaId,
          name: selected.appName + ' Coloring Studio',
          short_name: selected.appName,
          description:
            'Cozy iPad & Apple Pencil coloring studio with hand-inked pages, Color by Number, Mystery Mosaics, and cloud sync.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#FAF9F7',
          theme_color: selected.theme,
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: false,
          importScripts: ['/offline-art.js'],
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          // Precache ONLY the lightweight app shell (JS/CSS/HTML) so iPad updates install in <1s
          globPatterns: ['**/*.{js,css,html,svg,woff,woff2}'],
          globIgnores: ['**/assets/cbn/**', '**/assets/aistudio/**', '**/BrushQaRunner-*.js'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // Never intercept Firebase Auth / Firestore / OAuth redirect routes
          navigateFallbackDenylist: [/^\/__\/auth/, /^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /\/(?:assets|src\/assets)\/.*\.(?:png|jpg|jpeg|webp|svg)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'studio-artwork-cache',
                expiration: {
                  maxEntries: 180,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // All runtime artwork from src/assets/images and public/assets/cbn is
      // already emitted into dist/art/<sha256>.* by `immutable-artwork`.
      // Prune the duplicate public copies from dist/ to keep production builds
      // well under the 250 MB hosting limit while preserving dev-mode paths.
      {
        name: 'prune-duplicate-dist-art',
        apply: 'build',
        configResolved(config) { outputDir = config.build.outDir; },
        closeBundle(error?: Error): void {
          if (error || synthetic) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, outputDir);
          for (const rel of ['assets/cbn', 'assets/aistudio', 'src/assets']) {
            const target = path.join(distDir, rel);
            if (fs.existsSync(target)) {
              fs.rmSync(target, {recursive: true, force: true});
            }
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            const normalized = id.replace(/\\/g, '/');
            if (
              normalized.includes('/node_modules/react/') ||
              normalized.includes('/node_modules/react-dom/') ||
              normalized.includes('/node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (
              normalized.includes('/node_modules/firebase/') ||
              normalized.includes('/node_modules/@firebase/')
            ) {
              return 'vendor-firebase';
            }
            if (
              normalized.includes('/node_modules/lucide-react/') ||
              normalized.includes('/node_modules/motion/') ||
              normalized.includes('/node_modules/framer-motion/')
            ) {
              return 'vendor-ui';
            }
            if (
              normalized.includes('/src/lib/brushPack') ||
              normalized.includes('/src/lib/specialtyBrushes') ||
              normalized.includes('/src/lib/fxBrushes') ||
              normalized.includes('/src/lib/animatedFx') ||
              normalized.includes('/src/lib/magicFills')
            ) {
              return 'brush-packs';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
