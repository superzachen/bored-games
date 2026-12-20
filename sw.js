const CACHE_NAME = 'bored-games-v3';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/sfx.js',
  '/game-rules.js',
  '/tycoon-rules.js',
  '/rummikub-rules.js',
  '/tycoon-ui.js',
  '/rummikub-canvas.js',
  '/rummikub-ui.js',
  '/game-ui.js',
  '/vendor/chess.js',
  '/vendor/word-tiles-words.js',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bored-games-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Only store known public assets, never invite URLs, room traffic or API responses.
  if (!PRECACHE_URLS.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    let response;
    try {
      response = await fetch(request);
    } catch {
      return (await cache.match(url.pathname)) || Response.error();
    }
    if (response.ok && !response.redirected && !url.search) {
      await cache.put(url.pathname, response.clone()).catch(() => {});
    }
    if (response.status >= 500) return (await cache.match(url.pathname)) || response;
    return response;
  })());
});
