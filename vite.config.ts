import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildVersionPayload, readAppVersion, readGitShortSha } from './scripts/lib/appVersion.mjs';

export default defineConfig(() => {
  const rootDir = fileURLToPath(new URL('.', import.meta.url));
  const { version, versionCode } = readAppVersion(rootDir);
  const commit = readGitShortSha(rootDir);
  const builtAt = new Date().toISOString();
  const versionPayload = JSON.stringify(
    buildVersionPayload({ version, versionCode, commit, builtAt }),
    null,
    2,
  );
  const rawBase = process.env.VITE_APP_BASE || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const opennewsVersionPlugin: Plugin = {
    name: 'opennews-version-json',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = req.url?.split('?')[0] ?? '';
        if (reqPath === '/version.json' || reqPath === `${base}version.json`) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(`${versionPayload}\n`);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${versionPayload}\n`,
      });
    },
  };
  return {
    base,
    define: {
      __APP_VERSION__: JSON.stringify(version),
      __APP_VERSION_CODE__: JSON.stringify(versionCode),
      __APP_COMMIT__: JSON.stringify(commit),
      __APP_BUILT_AT__: JSON.stringify(builtAt),
    },
    build: { manifest: true },
    plugins: [
      react(),
      tailwindcss(),
      opennewsVersionPlugin,
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: [
          'icon.svg',
          'logo.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: base,
          name: 'OpenNews — Freie Nachrichten',
          short_name: 'OpenNews',
          description: 'Minimalistische Nachrichten-App für freie RSS-, Atom- und JSON-Feeds mit lokaler Personalisierung und BYOK-KI.',
          theme_color: '#2a2a2a',
          background_color: '#f6f5f2',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          importScripts: ['sw-breaking.js'],
          globPatterns: ['index.html', 'assets/*.{js,css}', 'icon.svg', 'theme-init.js'],
          navigateFallbackDenylist: [/^\/api\//, /\/version\.json$/],
          runtimeCaching: [
            {
              urlPattern: /\/api\/(?:ai|tts|diagnostics)\b/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/version\.json$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/api\/feeds\/discover\b/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'opennews-feeds-discover-v1',
                expiration: { maxEntries: 30, maxAgeSeconds: 15 * 60 },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:js|css)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'opennews-chunks-v1',
                expiration: { maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 },
              },
            },
            {
              urlPattern: /\/(?:source-icons|assets)\/.*\.(?:png|webp|jpg|svg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'opennews-media-v1',
                expiration: { maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
