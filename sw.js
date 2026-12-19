const SHELL_CACHE = 'conecta-n3-shell-v3';
const MEDIA_CACHE = 'conecta-n3-media-v3';
const MAX_MEDIA_ENTRIES = 120;

const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './data/pages.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/pages/page_001.jpg'
];

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    await Promise.all(keys.slice(0, keys.length - maxItems).map((k) => cache.delete(k)));
  }
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
});

self.addEventListener('activate', (e) => {
  const validCaches = new Set([SHELL_CACHE, MEDIA_CACHE]);
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !validCaches.has(k)).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;

  // Let browser handle HTTP Range audio streaming natively (critical for iOS Safari <audio>)
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isPageOrMedia = isSameOrigin && (
    url.pathname.includes('/assets/pages/') ||
    url.pathname.includes('/assets/audio/') ||
    url.pathname.includes('/assets/icons/')
  );
  const isFont = url.hostname.includes('fonts.gstatic.com') || url.hostname.includes('fonts.googleapis.com');

  // Cache-First with bounded runtime storage for visited book pages & fonts
  if (isPageOrMedia || isFont) {
    e.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(MEDIA_CACHE).then((cache) => {
              cache.put(request, copy);
              trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES);
            });
          }
          return res;
        });
      })
    );
    return;
  }

  // Stale-While-Revalidate for App Shell
  if (isSameOrigin) {
    e.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
