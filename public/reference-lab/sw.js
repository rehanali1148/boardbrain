// BoardBrain Reference Lab offline cache. Scope: this folder only, nothing else on the site.
// Pages: network first, saved copy when offline. Files (scripts, styles, models, molecules): saved copy first,
// refreshed in the background. The build stamps a new version, which clears old copies.
var VERSION = "rl-8cd8c8c605";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf("rl-") === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.indexOf(new URL("./", self.registration.scope).pathname) !== 0) return;
  var isPage = req.mode === "navigate" || /\.html$/.test(url.pathname) || /\/$/.test(url.pathname);
  e.respondWith(
    caches.open(VERSION).then(function (cache) {
      var fromNet = fetch(req).then(function (res) {
        if (res && res.ok && res.type === "basic") cache.put(req, res.clone());
        return res;
      });
      if (isPage) return fromNet.catch(function () { return cache.match(req, { ignoreSearch: true }); });
      return cache.match(req).then(function (hit) {
        if (hit) { fromNet.catch(function () {}); return hit; }
        return fromNet;
      });
    })
  );
});
