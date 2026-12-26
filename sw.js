/* MyAnjem Service Worker v6.11.10
 * Cache strategy: network-first for navigations, stale-while-revalidate for same-origin assets.
 * Never caches API responses, POST requests, or cross-origin requests.
 */
const CACHE_NAME = 'myanjem-shell-v6.11.10';
const SHELL = [
  '/offline.html',
  '/manifest.webmanifest',
  '/myanjem-consistency.css?v=6.11.10',
  '/myanjem-global.js?v=6.11.10',
  '/myanjem-config.js?v=6.11.10',
  '/myanjem-turnstile.js?v=6.11.10',
  '/home.html',
  '/share-location.html',
  '/logo.png.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('myanjem-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function scheduleCacheWrite(event, request, response) {
  if (!response || !response.ok || response.type === 'opaque' || response.bodyUsed) return;

  let responseCopy;
  try {
    // Clone exactly once, before any consumer can read the response body.
    responseCopy = response.clone();
  } catch (error) {
    // Caching must never break the actual network response.
    return;
  }

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.put(request, responseCopy))
      .catch(() => undefined)
  );
}

function isCacheableNavigation(url) {
  return !url.pathname.startsWith('/api/') &&
    !['/invoice', '/account', '/mimin', '/driver', '/track'].includes(url.pathname);
}

function isCacheableAsset(url) {
  return /\.(?:js|css|png|webmanifest|svg|woff2?)$/i.test(url.pathname);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && isCacheableNavigation(url)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        scheduleCacheWrite(event, request, response);
        return response;
      } catch (_) {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (url.pathname === '/share-location') {
          const sharePage = await caches.match('/share-location.html');
          if (sharePage) return sharePage;
        }
        return (await caches.match('/offline.html')) || Response.error();
      }
    })());
    return;
  }

  if (isCacheableAsset(url)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      const networkPromise = fetch(request).then(response => {
        scheduleCacheWrite(event, request, response);
        return response;
      }).catch(() => null);

      if (cached) {
        // Let the network refresh finish in the background without delaying paint.
        event.waitUntil(networkPromise.then(() => undefined));
        return cached;
      }
      return (await networkPromise) || Response.error();
    })());
  }
});
