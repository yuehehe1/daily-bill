const CACHE_NAME = 'daily-cash-v11.8-swipeback-solvespalm-blankkp';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => (res && res.status === 200 ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  const isDocOrCore =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/manifest.json');

  if (isDocOrCore) {
    event.respondWith(
      Promise.race([
        fetch(new Request(req.url, { cache: 'no-cache' })),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500))
      ])
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(req, copy.clone());
              if (req.mode === 'navigate') cache.put('./index.html', copy);
            });
            return response;
          }
          return caches.match(req, { ignoreSearch: true }).then((c) => c || response);
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((c) => c || caches.match('./index.html'))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const networkUpdate = fetch(new Request(req.url, { cache: 'no-cache' }))
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(() => null);

      return cached || networkUpdate;
    })
  );
});
