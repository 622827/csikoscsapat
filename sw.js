/* csikoscsapat.hu – telepíthető app (PWA) és gyorsítótár.
   Oldalak: mindig a hálózatról (így a frissítés azonnal látszik), térerő nélkül a legutóbb látott változat, végül az offline oldal.
   Képek, szkriptek, stílusok, betűtípusok, Firebase SDK: a tárolt példány azonnal, a háttérben frissül.
   A Firestore, a Google-belépés és az Apps Script forgalma soha nem kerül tárolásra.
   A Blackjack oldalnak saját szolgáltatása van (bj-sw.js, /blackjack… hatókör), azt ez nem érinti. */
var VERSION = "csk-v37";
var STATIC = VERSION + "-static", PAGES = VERSION + "-pages";
var CORE = ["index.html", "offline.html", "nezet.js?v=1", "lenyilo.js?v=1", "jatekok.html", "orszagvaros.html", "anim.js?v=97", "toltes.js?v=23", "stilus.js?v=7", "stilus.css?v=7", "profil.js?v=3", "firebase-config.json",
  "manifest.webmanifest", "ikon/app-192.png?v=2", "ikon/favicon-32.png?v=2"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(STATIC).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(new Request(u, { cache: "reload" })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("csk-") === 0 && k.indexOf(VERSION) !== 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function staticAsset(url) {
  if (url.origin === location.origin) return !/\/__\/auth\//.test(url.pathname) && /\.(js|css|png|jpe?g|webp|gif|svg|ico|woff2?|json|webmanifest)$/i.test(url.pathname) && !/\/sw\.js$/.test(url.pathname);
  return url.host === "fonts.gstatic.com" || url.host === "fonts.googleapis.com" || (url.host === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0) || url.host === "cdn.jsdelivr.net" || url.host === "cdnjs.cloudflare.com";
}

self.addEventListener("fetch", function (e) {
  var req = e.request; if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin === location.origin && /^\/blackjack/.test(url.pathname)) return;   // a Blackjack saját szolgáltatása
  var isPage = req.mode === "navigate" || (url.origin === location.origin && /\.html$|\/$/.test(url.pathname) && (req.headers.get("accept") || "").indexOf("text/html") > -1);
  if (isPage && url.origin === location.origin) {
    e.respondWith(fetch(req).then(function (r) {
      if (r && r.ok) { var cp = r.clone(); caches.open(PAGES).then(function (c) { c.put(url.pathname === "/" ? "/index.html" : url.pathname, cp); }); }
      return r;
    }).catch(function () {
      return caches.match(url.pathname === "/" ? "/index.html" : url.pathname, { ignoreSearch: true }).then(function (m) { return m || caches.match("offline.html"); });
    }));
    return;
  }
  if (!staticAsset(url)) return;
  e.respondWith(caches.open(STATIC).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(function () { return hit; });
      if (hit) { e.waitUntil(net); return hit; }
      return net;
    });
  }));
});

/* Telefonos értesítések (Firebase Cloud Messaging): a push üzenet megjelenítése – ertesites-sw.js */
try { importScripts("ertesites-sw.js?v=3"); } catch (e) {}
