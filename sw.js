/* PixelVolt offline support. Images never pass through here: they stay in the page.
   App files come from the network first, so an update shows at once, and from the cache when offline.
   Large libraries and AI models never change within a version, so they come from the cache first.
   The two extra headers isolate the page, which lets the AI models use several processor cores. */
const VERSION = '2.0.0', CACHE = 'pixelvolt-' + VERSION;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('pixelvolt-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
const isolate = r => { if (!r || !r.status || r.type === 'opaque') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
const clean = u => { const x = new URL(u); x.hash = ''; x.search = ''; if (x.pathname.endsWith('/index.html')) x.pathname = x.pathname.slice(0, -10); return x.href; };
const keep = async (url, r) => { try { await (await caches.open(CACHE)).put(url, r); } catch { /* no room: the app still works online */ } };
async function answer(req) {
  const url = clean(req.url), hit = async () => (await caches.open(CACHE)).match(url);
  if (/\/(vendor|assets|icons|fonts)\//.test(url)) { const c = await hit(); if (c) return isolate(c); }
  try { const r = await fetch(req); if (r.ok && r.status === 200) keep(url, r.clone()); return isolate(r); } catch (e) { const c = await hit(); if (c) return isolate(c); throw e; }
}
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin && e.request.url.startsWith(self.registration.scope) && !e.request.headers.has('range')) e.respondWith(answer(e.request)); });
// The page asks for files to be kept, and hears back as they arrive
self.addEventListener('message', e => { if (e.data?.keep) e.waitUntil((async () => { let n = 0, bad = 0; for (const f of e.data.keep) { const url = clean(new URL(f, self.registration.scope).href); try { if (!await (await caches.open(CACHE)).match(url)) { const r = await fetch(url); if (!r.ok) throw 0; await (await caches.open(CACHE)).put(url, r); } } catch { bad++; } e.ports[0]?.postMessage({ n: ++n, of: e.data.keep.length, bad }); } })()); });
