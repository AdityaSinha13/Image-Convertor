/* Builds the copy for plain file hosts with version 2.0 beside it, as `pnpm site` does, and serves it like such a host. */
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const web = resolve(import.meta.dirname, '../..');
execFileSync(process.execPath, [join(web, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'static'], {
  cwd: web,
  stdio: 'inherit',
  env: { ...process.env, VITE_V2_URL: './v2/' },
});
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};
createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '');
  const old = path.split(/[/\\]/)[0] === 'v2';
  let file = old ? resolve(web, '../..', path) : join(web, 'dist-static', path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(4174, '127.0.0.1');
