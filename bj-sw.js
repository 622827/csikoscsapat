/* A régi Blackjack Trainer offline szolgáltatásának leállítója: törli a tárolt régi oldalt és kiiratkozik,
   hogy a /blackjack.html mindenkinél a Casino Robberre vigyen. Ne töröld: a régi telefonok ezt a fájlt keresik. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("bj-") === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.registration.unregister(); }));
});
