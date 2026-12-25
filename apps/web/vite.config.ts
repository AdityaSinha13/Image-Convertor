/// <reference types="vitest/config" />
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind()],
  // `vite build --mode static` makes a copy that runs from any folder on any plain file host
  base: mode === 'static' ? './' : '/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  // Prepares the libraries that only workers use before the first visit. Found later, they would reload the page mid-work.
  optimizeDeps: { entries: ['index.html', '../../packages/image-engine/src/workers/*.ts'] },
  build: {
    target: 'es2023',
    // light-dark() has to reach the browser as written. Its replacement works out every colour once, for the whole page,
    // so the dark parts of the home page would get light-theme text.
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    outDir: mode === 'static' ? 'dist-static' : 'dist',
    chunkSizeWarningLimit: 700,
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], include: ['src/**/*.test.{ts,tsx}'] },
}));
