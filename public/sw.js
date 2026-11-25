// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Service Worker (Fase 10.B PWA / P0.6 Hardened)
//
// Provides reliable offline operation, MIME-validated caching
// and Network-First fresh delivery for /wasm/* payloads.
// ─────────────────────────────────────────────────────────

const CACHE_NAME = 'abdsynths-nmm-v1.2.1';

const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/manifest.webmanifest',
];

function extractMime(res) {
  if (!res || !res.headers || typeof res.headers.get !== 'function') return '';
  return String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
}

function isCacheableHtmlResponse(res) {
  if (!res || res.status !== 200 || res.type === 'error' || res.type === 'opaque') {
    return false;
  }
  const mime = extractMime(res);
  return mime === 'text/html' || mime === 'application/xhtml+xml';
}

function isCacheableAssetResponse(pathname, res) {
  if (!res || res.status !== 200 || res.type === 'error' || res.type === 'opaque') {
    return false;
  }
  const mime = extractMime(res);
  if (!mime) return false;

  const lower = String(pathname || '').toLowerCase();
  if (/\.m?js$/.test(lower)) {
    return mime.includes('javascript') || mime.includes('ecmascript');
  }
  if (/\.wasm$/.test(lower)) {
    return mime === 'application/wasm' || mime === 'application/octet-stream';
  }
  if (/\.css$/.test(lower)) {
    return mime === 'text/css';
  }
  if (/\.(json|webmanifest)$/.test(lower)) {
    return mime.includes('json');
  }
  if (/\.svg$/.test(lower)) {
    return mime === 'image/svg+xml';
  }
  if (/\.html?$/.test(lower)) {
    return mime === 'text/html' || mime === 'application/xhtml+xml';
  }
  return mime !== 'text/html' && mime !== 'application/xhtml+xml';
}

function safeCachePut(req, res) {
  try {
    const copy = res.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
  } catch {
    // ignore uncloneable responses or blocked Cache Storage
  }
}

function offlineResponse(message) {
  return new Response(message, {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[SW] Pre-caching non-fatal warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return undefined;
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js' || url.pathname.startsWith('/api/')) return;

  // 1. Navigation requests (HTML SPA): Network-First with cached HTML fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (isCacheableHtmlResponse(networkRes)) {
            safeCachePut(req, networkRes);
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (isCacheableHtmlResponse(cached)) return cached;
          const fallback = await caches.match('/index.html');
          if (isCacheableHtmlResponse(fallback)) return fallback;
          const rootFallback = await caches.match('/');
          if (isCacheableHtmlResponse(rootFallback)) return rootFallback;
          return offlineResponse('Offline');
        })
    );
    return;
  }

  // 2. WASM runtime payloads (/wasm/*): Network-First + MIME validation
  if (url.pathname.startsWith('/wasm/')) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (isCacheableAssetResponse(url.pathname, networkRes)) {
            safeCachePut(req, networkRes);
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (isCacheableAssetResponse(url.pathname, cached)) {
            return cached;
          }
          return offlineResponse('WASM asset unavailable offline');
        })
    );
    return;
  }

  // 3. Hashed static bundles (/assets/*): Cache-First with self-healing MIME validation
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (isCacheableAssetResponse(url.pathname, cached)) {
          return cached;
        }
        return fetch(req)
          .then((networkRes) => {
            if (isCacheableAssetResponse(url.pathname, networkRes)) {
              safeCachePut(req, networkRes);
            }
            return networkRes;
          })
          .catch(() => offlineResponse('Asset unavailable offline'));
      })
    );
    return;
  }

  // 4. Other static files (icons, favicon, manifest): Stale-While-Revalidate + MIME guard
  event.respondWith(
    caches.match(req).then((cached) => {
      const validCached = isCacheableAssetResponse(url.pathname, cached) ? cached : null;
      const fetchPromise = fetch(req)
        .then((networkRes) => {
          if (isCacheableAssetResponse(url.pathname, networkRes)) {
            safeCachePut(req, networkRes);
          }
          return networkRes;
        })
        .catch(() => validCached || offlineResponse('Static resource unavailable offline'));

      return validCached || fetchPromise;
    })
  );
});
