/* Firestore a csapat Google-belépésével (auth.js ugyanezt az alapértelmezett Firebase appot használja).
   A cskFire(cfg) megvárja, hogy a bejelentkezés állapota betöltődjön, így az oldal első Firestore-kérése
   már a belépett felhasználó nevében megy. Belépés nélkül ugyanúgy működik, mint eddig (nyitott szabályok mellett). */
(function () {
  var V = "https://www.gstatic.com/firebasejs/10.14.1/", P = null;
  window.cskFire = function (cfg) {
    if (!P) P = Promise.all([import(V + "firebase-app.js"), import(V + "firebase-firestore.js"), import(V + "firebase-auth.js")]).then(function (m) {
      var A = m[0], Au = m[2];
      var app = A.getApps().filter(function (a) { return a.name === "[DEFAULT]"; })[0] || A.initializeApp(cfg);
      var auth = Au.getAuth(app);
      var ready = auth.authStateReady ? auth.authStateReady() : new Promise(function (r) { var u = Au.onAuthStateChanged(auth, function () { u(); r(); }); });
      return ready.catch(function () {}).then(function () { return [A, m[1], Au]; });
    });
    return P;
  };
})();
