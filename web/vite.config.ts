import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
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
