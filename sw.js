self.addEventListener('install', () => self.skipWaiting());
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
