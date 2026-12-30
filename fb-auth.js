/* Firestore a csapat Google-belépésével (auth.js ugyanezt az alapértelmezett Firebase appot használja).
   A cskFire(cfg) megvárja, hogy a bejelentkezés állapota betöltődjön, így az oldal első Firestore-kérése
   már a belépett felhasználó nevében megy.
   A "perf" terület (teljesítmény, feladatok, flotta, start bónusz, kifogáskezelő) csak regisztrált, Google-lel
   belépett csapattagnak olvasható és írható (Firestore-szabály). Ha nincs belépve, a cskFire egy belépő ablakot mutat,
   és csak a belépés után folytatja. Kivétel: window.CSK_FIRE_OPEN = true (pl. az Ónodi csapat oldala).
   window.cskIdToken(): a belépett felhasználó azonosító tokenje (az Apps Script háttér ezzel ellenőrzi a csapattagot). */
(function () {
  var V = "https://www.gstatic.com/firebasejs/10.14.1/", P = null, AUTH = null, AU = null;

  function css() {
    if (document.getElementById("cskf-css")) return;
    var s = document.createElement("style"); s.id = "cskf-css";
    s.textContent = "#cskf-lock{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:#001f3d;color:#fff;font-family:'Instrument Sans',system-ui,-apple-system,sans-serif}" +
      "#cskf-lock{overflow:auto}#cskf-lock .bx{max-width:440px;width:100%;text-align:center;background:#003366;border:3px solid #00305a;border-radius:18px;padding:28px 22px}" +
      "#cskf-lock h2{margin:0 0 10px;font-size:1.45rem;line-height:1.2}#cskf-lock p{margin:0 0 18px;color:#99bbdd;line-height:1.45}" +
      "#cskf-lock button{font:inherit;font-weight:700;font-size:1rem;cursor:pointer;border-radius:999px;padding:12px 22px;border:0;background:#ff99cc;color:#001f3d;transition:transform .15s,filter .15s}" +
      "#cskf-lock button:hover{transform:translateY(-1px);filter:brightness(1.05)}#cskf-lock button[disabled]{opacity:.6;cursor:wait}" +
      "#cskf-lock button.alt{margin-top:16px;background:transparent;color:#cfe0f1;border:1px solid #6688aa;font-size:.92rem;padding:9px 18px}#cskf-lock .er{color:#ffb3cf;min-height:1.3em;margin:12px 0 0;font-size:.92rem}#cskf-lock a{display:block;margin-top:14px;color:#99bbdd;font-size:.9rem}";
    document.head.appendChild(s);
  }
  function lockScreen(msg) {
    var show = function () {
      css();
      var o = document.getElementById("cskf-lock"); if (o) o.remove();
      var ro = document.getElementById("csk-reg-ov"); if (ro) ro.remove();   // az auth.js külön ablaka helyett ez az egy látszik
      o = document.createElement("div"); o.id = "cskf-lock"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
      o.innerHTML = '<div class="bx"><h2>Lépj be a Google-fiókoddal</h2><p></p><button type="button">Belépés Google-lel</button><div class="er" role="alert"></div><a href="index.html">← Vissza a főoldalra</a></div>';
      o.querySelector("p").textContent = msg || "Az oldal adatai csak a csapat regisztrált tagjainak érhetők el. Lépj be azzal a Google-fiókkal, amelyet Máté felvett a listára.";
      var b = o.querySelector("button"), er = o.querySelector(".er");
      b.addEventListener("click", function () {
        b.disabled = true; er.textContent = "";
        var app = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
        if (app) {   // telepített app: felugró ablak helyett a belepes.html (lásd auth.js)
          var w = window; try { if (top.location.origin === location.origin) w = top; } catch (e) {}
          w.location.href = "/belepes.html?vissza=" + encodeURIComponent(w.location.pathname + w.location.search + w.location.hash); return;
        }
        AU.signInWithPopup(AUTH, new AU.GoogleAuthProvider()).then(function () { location.reload(); }).catch(function (e) {
          b.disabled = false;
          var c = e && e.code || "";
          er.textContent = c === "auth/popup-blocked" ? "A böngésző letiltotta a felugró ablakot. Engedélyezd, és próbáld újra." :
            c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request" ? "" : "A belépés nem sikerült (" + (c || e) + ").";
        });
      });
      // nincs a listán: regisztrációs igény küldése (az auth.js űrlapja), a belépés gomb másik fiókhoz
      var C = window.CSK;
      if (C && C.denied && C.regForm) {
        o.querySelector("h2").textContent = "Még nem vagy a listán";
        b.textContent = "Belépés másik fiókkal";
        var bx = o.querySelector(".bx"); C.regForm(bx);
        b.className = "alt"; bx.appendChild(b); bx.appendChild(o.querySelector(".er")); bx.appendChild(o.querySelector("a"));
      }
      document.body.appendChild(o);
      setTimeout(function () { b.focus(); }, 50);
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  }

  window.cskFire = function (cfg) {
    if (!P) P = Promise.all([import(V + "firebase-app.js"), import(V + "firebase-firestore.js"), import(V + "firebase-auth.js")]).then(function (m) {
      var A = m[0], Au = m[2];
      var app = A.getApps().filter(function (a) { return a.name === "[DEFAULT]"; })[0] || A.initializeApp(cfg);
      var auth = Au.getAuth(app); AUTH = auth; AU = Au;
      var ready = auth.authStateReady ? auth.authStateReady() : new Promise(function (r) { var u = Au.onAuthStateChanged(auth, function () { u(); r(); }); });
      return ready.catch(function () {}).then(function () {
        if (window.CSK_FIRE_OPEN) return [A, m[1], Au];
        // az auth.js dönti el, hogy a fiók a csapat tagja-e (ha nem, kilépteti); megvárjuk, ha az oldalon van
        var C = window.CSK, wait = C && C.ready ? Promise.race([C.ready, new Promise(function (r) { setTimeout(r, 9000); })]) : Promise.resolve();
        return Promise.resolve(wait).catch(function () {}).then(function () {
          var C2 = window.CSK, member = C2 && C2.ready ? !!C2.user : !!auth.currentUser;
          if (!auth.currentUser || !member) {
            lockScreen(C2 && C2.denied ? "Ezzel a Google-fiókkal (" + C2.denied + ") még nem lehet belépni. Küldj regisztrációs igényt, és Máté felvesz – vagy lépj be másik fiókkal." : "");
            return new Promise(function () {});   // belépés után az oldal újratöltődik
          }
          return [A, m[1], Au];
        });
      });
    });
    return P;
  };
  window.cskIdToken = function () {
    return (AUTH && AUTH.currentUser ? AUTH.currentUser.getIdToken() : Promise.resolve("")).catch(function () { return ""; });
  };
})();
