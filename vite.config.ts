import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

// `npm run dev:phone` serves over HTTPS on your LAN, because phones only allow the mic on HTTPS.
export default defineConfig(({ mode }) => ({
  plugins: [
    preact(),
    ...(mode === 'phone' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'HUSH',
        short_name: 'HUSH',
        description: 'A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#050605',
        theme_color: '#050605',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{svg,woff2,png,wasm,js,css,html}'],
        cleanupOutdatedCaches: true
      }
    })
  ],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { main: 'index.html', killTest: 'spikes/kill-test.html' },
    },
  },
  test: {
    include: ['tests/**/*.test.ts', 'examples/**/*.test.ts'],
    testTimeout: 30_000,
    // Each worker loads ggwave (WASM) and plays whole games; 8 parallel workers
    // exhausted a 7.4 GB laptop. Cap the pool.
    maxWorkers: 2,
  },
}));
