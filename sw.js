// Service Worker for offline caching on GitHub Pages
const CACHE_NAME = 'good-african-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './logo-mark.png',
  './logo-splash.png',
  './logo-pdf.png',
  './js/app.js',
  './js/storage.js',
  './js/sync.js',
  './js/inventory.js',
  './js/sales.js',
  './js/clients.js',
  './js/reports.js',
  './js/pdf.js',
  './js/ui.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ASSETS.map((url) => cache.add(url)))
    )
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
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});