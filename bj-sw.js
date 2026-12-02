/* Blackjack Trainer – offline support. Scope: /blackjack… only, the rest of the site is untouched.
   Page: network first (updates arrive at once), cache when offline. Assets, Firebase SDK, fonts: cache first, refreshed in the background.
   Firestore / Google sign-in traffic is never cached. */
var VERSION = "bj-v10";
var CORE = [
  "blackjack.html", "firebase-config.json", "favicon.ico", "bj-manifest.json", "bj-icon-192.png", "bj-icon-512.png",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(new Request(u, { mode: u.indexOf("http") === 0 ? "cors" : "same-origin", cache: "reload" })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("bj-") === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function cacheable(url) {
  if (url.origin === location.origin) return !/\/__\/auth\//.test(url.pathname);
  if (url.host === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0) return true;
  return url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com";
}
self.addEventListener("fetch", function (e) {
  var req = e.request; if (req.method !== "GET") return;
  var url = new URL(req.url); if (!cacheable(url)) return;
  if (req.mode === "navigate" || url.pathname.slice(-15) === "/blackjack.html") {
    e.respondWith(Promise.race([
      fetch(req).then(function (r) { if (r && r.ok) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put("blackjack.html", cp); }); } return r; }),
      new Promise(function (_, rej) { setTimeout(rej, 4000); })
    ]).catch(function () { return caches.match("blackjack.html", { ignoreSearch: true }); }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: url.origin === location.origin }).then(function (hit) {
    var net = fetch(req).then(function (r) { if (r && (r.ok || r.type === "opaque")) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, cp); }); } return r; }).catch(function () { return hit; });
    return hit || net;
  }));
});
