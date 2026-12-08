/* BoardBrain offline support.
 * - Pages: network first, the last copy when offline (so practice still opens on patchy data).
 * - Question data (GET /api/v1/inter/*, /api/v1/curriculum/*, /explain/*): network first, cached copy when offline.
 * - Built files (/_next/static): cache first; their names change on every deploy, so they never go stale.
 * Nothing private is cached: AI answers, teacher actions and every POST always go to the network.
 */
const VERSION = "bb-v1";
const PAGES = `${VERSION}-pages`;
const DATA = `${VERSION}-data`;
const STATIC = `${VERSION}-static`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || /\.(png|jpg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(cacheFirst(req));
  } else if (url.pathname.startsWith("/api/v1/inter/") || url.pathname.startsWith("/api/v1/curriculum/") || url.pathname.startsWith("/explain/")) {
    e.respondWith(networkFirst(req, DATA));
  } else if (req.mode === "navigate") {
    e.respondWith(networkFirst(req, PAGES));
  }
});
