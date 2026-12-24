// server.js prefixes the worker with SHELL (path -> integrity) and CACHE_NAME.
// Its public asset list includes Namiji, the Trekking atlas, card art and tabletop textures.
// Never modify the active shell. A complete new one must install successfully,
// then wait for tabs using its predecessor to close before cleanup.
function asset(path) {
  return new Request(new URL(path, self.location.origin), { cache: 'reload', integrity: SHELL[path] });
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(Object.keys(SHELL).map(asset))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('bored-games-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const { origin, pathname } = new URL(request.url);
  if (origin !== self.location.origin || !Object.hasOwn(SHELL, pathname)) return;
  // A room query uses the same shell; invite URLs are never stored.
  event.respondWith((async () => {
    const cached = await caches.match(pathname, { cacheName: CACHE_NAME }).catch(() => null);
    return cached || fetch(asset(pathname));
  })());
});
