// WASHLY service worker. Caches the app shell only. Machine state, wallet and bookings are never cached:
// the API is on another origin and is not touched here.
const CACHE = "washly-v2";
const SHELL = ["/offline.html", "/mascot/sleep.png", "/icons/icon-192.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") { e.respondWith(fetch(request).catch(() => caches.match("/offline.html"))); return; }
  // hashed build files never change, so cache first; artwork refreshes in the background
  const fixed = url.pathname.startsWith("/_next/static/");
  if (fixed || url.pathname.startsWith("/mascot/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(request);
      if (hit && fixed) return hit;
      const net = fetch(request).then((r) => { if (r.ok) c.put(request, r.clone()); return r; });
      if (hit) { net.catch(() => {}); return hit; }
      return net;
    }));
  }
});
