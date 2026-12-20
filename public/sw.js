const CACHE_VERSION = "calcupdf-static-v2";
const MAX_CACHE_ENTRIES = 80;
const PRECACHE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/assets/fox-favicon.png",
  "/assets/fox-logo-3d.jpg",
];

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const overflow = keys.length - maxEntries;
    for (let i = 0; i < overflow; i++) {
      await cache.delete(keys[i]);
    }
  } catch {
    /* ignore trim errors */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API endpoints, RSS, sitemaps, or HMR sockets
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/webpack-hmr") ||
    url.pathname.endsWith(".xml")
  ) {
    return;
  }

  // Network-first for HTML page navigations so updates propagate immediately
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => {
              cache.put(request, copy).then(() => trimCache(CACHE_VERSION, MAX_CACHE_ENTRIES));
            });
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const home = await caches.match("/");
          if (home) return home;
          return new Response(
            "<!doctype html><html lang='pl'><head><meta charset='utf-8'><title>Offline — CalcuPDF</title></head><body style='font-family:sans-serif;padding:40px;color:#0f172a'><h1>Brak połączenia z internetem</h1><p>CalcuPDF nie może wczytać tej strony offline. Sprawdź połączenie i odśwież.</p></body></html>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }
          );
        })
    );
    return;
  }

  // Cache-first for immutable content-hashed Next.js static chunks (instant repeat loads)
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => {
              cache.put(request, copy).then(() => trimCache(CACHE_VERSION, MAX_CACHE_ENTRIES));
            });
          }
          return response;
        });
      })
    );
    return;
  }

  // Stale-while-revalidate for public image/media assets
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_VERSION).then((cache) => {
                cache.put(request, copy).then(() => trimCache(CACHE_VERSION, MAX_CACHE_ENTRIES));
              });
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
