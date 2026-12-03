const CACHE = 'finance-tracker-' + 'BUILD_FINGERPRINT';
const APP_FILES = ['/', 'STYLESHEET_PATH', 'JAVASCRIPT_PATH', '/tracker.svg', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const assets = await Promise.all(APP_FILES.map(async (path) => {
      const response = await fetch(path, { cache: 'reload' });
      if (!response.ok || response.headers.get('X-Tracker-Asset') !== '1') {
        throw new Error('Open the signed-in tracker to download its offline files.');
      }
      return [path, response];
    }));
    await Promise.all(assets.map(([path, response]) => cache.put(path, response)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('finance-tracker-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request);
        if (![502, 503, 504].includes(response.status)) return response;
        return (await (await caches.open(CACHE)).match('/')) || response;
      } catch {
        return (await (await caches.open(CACHE)).match('/')) || Response.error();
      }
    })());
  } else if (APP_FILES.includes(url.pathname) && url.pathname !== '/') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(url.pathname)) || fetch(event.request);
    })());
  }
});
