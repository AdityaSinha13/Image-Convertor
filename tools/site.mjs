/* Puts the finished app in the top folder of the project, which is what GitHub Pages shows.

   pnpm site
   pnpm site --app https://pixelvolt.example.com

   A plain file host has no server, so this copy has no accounts: everything in it is open to everyone. Version 2.0 stays
   beside it in v2/, and most tools run from there, inside the app.

   With --app it becomes the front door of the real app: the home page, whose buttons open that address. */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SITE = process.env.VITE_SITE_URL ?? 'https://adityasinha13.github.io/Image-Convertor/';
const root = resolve(import.meta.dirname, '..');
const web = join(root, 'apps/web');
const app = process.argv[process.argv.indexOf('--app') + 1 || Infinity] ?? process.env.VITE_APP_URL ?? '';
const hasOld = !app && existsSync(join(root, 'v2/index.html'));

execFileSync(process.execPath, [join(web, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'static'], {
  cwd: web,
  stdio: 'inherit',
  env: { ...process.env, VITE_SITE_URL: SITE, VITE_V2_URL: hasOld ? './v2/' : '', VITE_APP_URL: app },
});
// Old files have other names, so they would pile up
for (const folder of ['assets', 'brand', 'embed']) rmSync(join(root, folder), { recursive: true, force: true });
cpSync(join(web, 'dist-static'), root, { recursive: true });

// Tells GitHub Pages to show the files as they are instead of turning README.md into the page
writeFileSync(join(root, '.nojekyll'), '');

/* Version 2.0 used to live at this address and left an offline helper in visitors' browsers. A browser keeps such a
   helper until a new one replaces it, so this one takes its place and then removes itself. The copy in v2/ has its own. */
writeFileSync(
  join(root, 'sw.js'),
  `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      for (const name of (await caches.keys()).filter((k) => k.startsWith('pixelvolt-'))) {
        const cache = await caches.open(name);
        for (const r of await cache.keys())
          if (r.url.startsWith(scope) && !r.url.startsWith(scope + 'v2/')) await cache.delete(r);
      }
      await self.registration.unregister();
    })(),
  ),
);
`,
);
console.log(
  app
    ? `\nThe front door is ready in ${root}. Everything behind it opens at ${app}.\nThe v2 folder is still in this repository, so version 2.0 stays open to anyone who knows its address there.`
    : `\nThe site is ready in ${root}${hasOld ? ', with version 2.0 in v2/' : ''}. It has no accounts: everything in it is open.`,
);
