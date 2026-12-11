import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Dark canvas of tokens.css (--gh-bg): status bar and splash screen.
const THEME_COLOR = '#0a0f0d';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Installable app (issue #368). The service worker precaches the shell
    // (HTML, JS, CSS, fonts, icons) so the app opens offline, and caches no
    // API response: /api data is per user and authenticated, and a cached
    // copy could outlive a sign-out on a shared phone. Offline, the app
    // shows its offline state instead of stale data.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        id: '/',
        name: 'Ghamusinos',
        short_name: 'Ghamusinos',
        description: 'Laboratorio de trail running: rutas, entrenos, carreras y estado de forma.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: THEME_COLOR,
        theme_color: THEME_COLOR,
        categories: ['sports', 'health', 'fitness'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Client routes open the cached shell; server routes never do.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/strava\//, /^\/healthz$/, /^\/readyz$/],
        // No runtimeCaching: requests outside the precache (the API, map
        // tiles, Clerk) go straight to the network.
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // maplibre-gl 6 starts its worker from `new URL('./maplibre-gl-worker.mjs',
  // import.meta.url)`. Pre-bundled into node_modules/.vite/deps that file is
  // missing and the dev map never loads ("Worker failed to load"), so the
  // dev server serves the package as is. Production builds are not affected.
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    // El output cae dentro del paquete Go que lo embebe.
    // go:embed no admite rutas con '..', así que la carpeta dist
    // debe estar dentro del módulo Go (internal/frontend/dist).
    outDir: '../internal/frontend/dist',
    emptyOutDir: true,
  },
});
