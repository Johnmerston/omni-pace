import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base keeps asset, manifest and service-worker paths working on
  // GitHub Pages project sites (https://<user>.github.io/<repo>/) as well as
  // user sites and local previews.
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'Omni Pace — GPS Speedometer',
        short_name: 'Omni Pace',
        description:
          'A cockpit-style GPS speedometer: km/h on the outside ring, time per kilometre in the centre.',
        theme_color: '#040915',
        background_color: '#040915',
        display: 'standalone',
        orientation: 'any',
        start_url: '.',
        scope: '.',
        categories: ['navigation', 'utilities'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    // MapLibre is intentionally a lazy-loaded ~1 MB chunk; keep build logs clean.
    chunkSizeWarningLimit: 1100,
  },
});
