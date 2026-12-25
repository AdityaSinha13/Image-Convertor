/// <reference types="vitest/config" />
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite';

const forMembers = (id: string): boolean =>
  /\/src\/(app\/shell\/(AppShell|TopBar|Sidebar|AccountMenu)|features\/(account|converter|dashboard|planned|presets|settings|welcome)\/)/.test(
    id,
  );

/** Link previews in chat apps and search engines need full addresses, which only the finished site knows. */
function shareLinks(site: string | undefined): Plugin {
  return {
    name: 'share-links',
    transformIndexHtml: (html) => {
      if (!site) return html;
      const tags: HtmlTagDescriptor[] = [
        { tag: 'link', attrs: { rel: 'canonical', href: site }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:url', content: site }, injectTo: 'head' },
      ];
      return { html: html.replace(/content="[^"]*brand\/social\.png"/, `content="${site}brand/social.png"`), tags };
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind(), shareLinks(loadEnv(mode, import.meta.dirname, 'VITE_').VITE_SITE_URL)],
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
    rolldownOptions: {
      output: {
        // Files that only the workspace uses get a folder of their own. The server hands them to members only.
        chunkFileNames: (c) => `assets/${c.moduleIds.some(forMembers) ? 'app/' : ''}[name]-[hash].js`,
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // While developing, the server runs beside this one. To the browser they are one address, as on the finished site.
    proxy: Object.fromEntries(['/api', '/v2'].map((path) => [path, process.env.PV_API ?? 'http://127.0.0.1:4000'])),
  },
  preview: { port: 4173 },
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], include: ['src/**/*.test.{ts,tsx}'] },
}));
