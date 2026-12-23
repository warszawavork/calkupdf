const CACHE_VERSION = "calcupdf-static-v4";
const MAX_CACHE_ENTRIES = 80;
const PRECACHE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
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

  // Never cache API endpoints, RSS, sitemaps, admin, private configurators, or HMR sockets
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/konfiguratory") ||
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
          return new Response(
            `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Brak połączenia — CalcuPDF</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:16px}.card{max-width:420px;width:100%;background:#fff;border:1px solid #e2e8f0;border-left:4px solid #d97706;border-radius:16px;padding:24px;box-shadow:0 10px 25px rgba(15,23,42,.06)}h1{margin:0 0 8px;font-size:18px}p{margin:0 0 18px;font-size:14px;color:#475569;line-height:1.5}button{background:#0f172a;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer}button:hover{background:#d97706}a{margin-left:10px;font-size:13px;font-weight:600;color:#475569;text-decoration:none}</style></head><body><div class="card"><h1>Brak połączenia z serwerem</h1><p>Nie udało się wczytać tej strony. Jeśli korzystasz z internetu komórkowego (LTE/5G), połączenie mogło się na chwilę przełączyć.</p><button onclick="location.reload()">Odśwież stronę</button><a href="/">Strona główna</a></div></body></html>`,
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
