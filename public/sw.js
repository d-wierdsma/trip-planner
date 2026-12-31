const CACHE_NAME = 'wayfarer-offline-v3';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/covers/england-hero.jpg',
  '/covers/st-albans.jpg',
  '/covers/countryside-wedding.jpg',
  '/covers/london-southbank.jpg',
  '/covers/day-flight.jpg',
  '/covers/day-wb-studio.jpg',
  '/covers/day-zoo.jpg',
  '/covers/day-bletchley.jpg',
  '/covers/day-museum.jpg',
  '/covers/day-borough-tower.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for API data & HTML so fresh edits always win when server is up,
  // falling back cleanly to the last cached copy if the home server is offline.
  if (url.pathname.startsWith('/api/trips') || request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/index.html'))
        )
    );
    return;
  }

  // Skip caching other API routes (like /api/backups or /api/health)
  if (url.pathname.startsWith('/api/')) return;

  // Stale-while-revalidate for static assets (/assets/*.js, /assets/*.css, icons)
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
