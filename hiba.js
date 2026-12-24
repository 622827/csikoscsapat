/* Hibabejelentő: kis lebegő gomb a jobb alsó sarokban, csak a Google-lel belépett csapattagoknak.
   Koppintásra képernyőképet készít az oldalról (html2canvas), és egy rövid leírással együtt e-mailben elküldi
   a főadminnak (háttér: Iroda/Webshop Apps Script, „hibajelentes” művelet – ellenőrzi a Google-belépést).
   Az anim.js tölti be minden oldalon. Beágyazott (admin iframe) oldalon és a játékoknál nem jelenik meg. */
(function () {
  "use strict";
  if (window.CSKHiba || self !== top) return;
  var API = "https://script.google.com/macros/s/AKfycbyeBUhK2P5wGl9YbQKG_MSewVomcXoqL9mxP5NioW91kUEsMH8VSV165YuIUqV0C3nU/exec";
  var V = "https://www.gstatic.com/firebasejs/10.14.1/";
  var HTI = "https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js";               /* a böngésző saját rajzolójával fotóz: a modern CSS-t is jól adja vissza */
  var H2C = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";          /* tartalék */
  var page = (location.pathname.split("/").pop() || "index.html");
  var SKIP = ["orszagvaros.html", "blackjack.html", "vault-blackjack.html", "mikulas.html", "mikulas-admin.html"];
  if (SKIP.indexOf(page) > -1) return;

  /* az oldalon előforduló JavaScript-hibák (a levélbe kerülnek, segítenek a javításban) */
  var ERRS = [];
  window.addEventListener("error", function (e) { if (ERRS.length < 15) ERRS.push((e.message || "hiba") + (e.filename ? " @ " + e.filename.split("/").pop() + ":" + e.lineno : "")); });
  window.addEventListener("unhandledrejection", function (e) { if (ERRS.length < 15) ERRS.push("Promise: " + String(e.reason && (e.reason.message || e.reason)).slice(0, 200)); });

  var CSS =
    ".ckh-fab{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:2147483000;box-sizing:border-box;width:42px;height:42px;min-width:0;min-height:0;margin:0;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.25);" +
      "background:var(--accent,#003366);color:var(--on-accent,#fff);display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.28);opacity:.82;transition:transform .2s cubic-bezier(.3,1.6,.5,1),opacity .2s;-webkit-tap-highlight-color:transparent}" +
    ".ckh-fab:hover{opacity:1;transform:scale(1.08)}.ckh-fab:active{transform:scale(.92)}.ckh-fab svg{width:20px;height:20px}" +
    ".ckh-ov{position:fixed;inset:0;z-index:2147483001;background:rgba(0,10,25,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}" +
    "@media (min-width:640px){.ckh-ov{align-items:center}}" +
    ".ckh-box{width:100%;max-width:480px;max-height:calc(100dvh - 24px);overflow:auto;background:var(--bg,#fff);color:var(--ink,#003366);border-radius:20px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:inherit;animation:ckhIn .28s cubic-bezier(.2,.9,.3,1.1)}" +
    "@keyframes ckhIn{from{transform:translateY(24px);opacity:0}}" +
    ".ckh-box h2{margin:0 0 4px;font-size:1.2rem}.ckh-box p.s{margin:0 0 12px;color:var(--muted,#336699);font-size:.9rem;line-height:1.4}" +
    ".ckh-box textarea{width:100%;min-height:110px;font:inherit;font-size:16px;padding:12px;border-radius:12px;border:2px solid var(--track,#c3cadb);background:var(--card,#f0f3f7);color:inherit;resize:vertical;box-sizing:border-box}" +
    ".ckh-box textarea:focus{outline:none;border-color:var(--accent,#003366)}" +
    ".ckh-shot{margin:12px 0 0;display:flex;gap:10px;align-items:center}.ckh-shot img{width:72px;height:auto;max-height:110px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid var(--track,#c3cadb)}" +
    ".ckh-shot label{display:flex;gap:8px;align-items:center;font-size:.9rem;font-weight:600;cursor:pointer}.ckh-shot input{width:18px;height:18px}" +
    ".ckh-row{display:flex;gap:10px;margin-top:14px}.ckh-row button{flex:1;font:inherit;font-weight:700;padding:12px;border-radius:12px;border:0;cursor:pointer}" +
    ".ckh-go{background:var(--accent,#003366);color:var(--on-accent,#fff)}.ckh-no{background:var(--track,#e5e5e5);color:var(--ink,#003366)}.ckh-row button[disabled]{opacity:.6;cursor:wait}" +
    ".ckh-msg{margin:10px 0 0;font-size:.9rem;font-weight:600;min-height:1.2em}.ckh-msg.err{color:#e0566c}.ckh-msg.ok{color:#1a9a5c}" +
    /* a gomb ne takarja a főoldal alján az adatvédelmi sort, és a telepítő sáv fölé kerüljön */
    "body #csk-nz-note{margin-bottom:calc(68px + env(safe-area-inset-bottom))!important}" +
    "body:has(#csk-pwa) .ckh-fab{bottom:calc(92px + env(safe-area-inset-bottom))}" +
    "@media print{.ckh-fab{display:none!important}}";
  var BUG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2l1.9 1.9M16 2l-1.9 1.9M9 7.1V6a3 3 0 0 1 6 0v1.1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6z"/><path d="M12 20v-9M6.5 9C4.6 8.8 3 7.2 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4"/></svg>';

  /* ---------- belépés: az auth.js-é, ha az oldalon van; különben a Firebase alapértelmezett (közös) munkamenete ---------- */
  var FP = null;
  function fbUser() {
    if (window.CSK && window.CSK.ready) return Promise.resolve(window.CSK.ready).then(function (C) { return C && C.auth ? C.auth.currentUser : null; });
    if (!FP) FP = Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), fetch("firebase-config.json").then(function (r) { return r.json(); })]).then(function (m) {
      var app = m[0].getApps().filter(function (a) { return a.name === "[DEFAULT]"; })[0] || m[0].initializeApp(m[2]);
      var auth = m[1].getAuth(app);
      return new Promise(function (res) { var un = m[1].onAuthStateChanged(auth, function (u) { un(); res(u); }); });
    });
    return FP;
  }
  function loggedIn() {
    if (window.CSK && window.CSK.ready) return Promise.resolve(window.CSK.ready).then(function (C) { return !!(C && C.user); });
    var t = []; try { t = JSON.parse(localStorage.getItem("csk_tags") || "[]"); } catch (e) {}
    return Promise.resolve(Array.isArray(t) && t.length > 0);
  }

  /* ---------- képernyőkép ---------- */
  var LP = {};
  function lib(url, glob) {
    if (window[glob]) return Promise.resolve(window[glob]);
    if (!LP[url]) LP[url] = new Promise(function (res, rej) { var s = document.createElement("script"); s.src = url; s.onload = function () { window[glob] ? res(window[glob]) : rej(new Error(glob)); }; s.onerror = function () { LP[url] = null; rej(new Error(glob)); }; document.head.appendChild(s); });
    return LP[url];
  }
  var skip = function (el) { return !(el.classList && (el.classList.contains("ckh-fab") || el.classList.contains("ckh-ov"))); };
  function viaHti() {
    return lib(HTI, "htmlToImage").then(function (H) {
      var bg = getComputedStyle(document.body).backgroundColor, root = document.documentElement;
      if (!bg || bg === "rgba(0, 0, 0, 0)") bg = getComputedStyle(root).backgroundColor;
      if (!bg || bg === "rgba(0, 0, 0, 0)") bg = "#ffffff";
      return H.toCanvas(document.body, { pixelRatio: 1, backgroundColor: bg, filter: skip, cacheBust: false, skipFonts: false,
        width: document.body.scrollWidth, height: Math.min(document.body.scrollHeight, 12000) });
    }).then(function (cv) {
      /* a látható rész kivágása (ott, ahol a felhasználó épp áll) */
      var y = Math.max(0, Math.min(window.scrollY, cv.height - window.innerHeight)), h = Math.min(window.innerHeight, cv.height), w = Math.min(window.innerWidth, cv.width);
      var c2 = document.createElement("canvas"); c2.width = w; c2.height = h;
      c2.getContext("2d").drawImage(cv, Math.max(0, window.scrollX), y, w, h, 0, 0, w, h);
      if (!c2.getContext("2d").getImageData(0, 0, 1, 1)) throw new Error("üres");
      return c2;
    });
  }
  function viaH2c() {
    return lib(H2C, "html2canvas").then(function (H) {
      return H(document.body, { x: window.scrollX, y: window.scrollY, width: window.innerWidth, height: window.innerHeight, windowWidth: document.documentElement.clientWidth,
        scale: 1, useCORS: true, logging: false, ignoreElements: function (el) { return !skip(el); } });
    });
  }
  function shot() {
    return viaHti().catch(function () { return viaH2c(); }).then(function (cv) {
      var max = 1280;
      if (cv.width > max) { var c2 = document.createElement("canvas"); c2.width = max; c2.height = Math.round(cv.height * max / cv.width); c2.getContext("2d").drawImage(cv, 0, 0, c2.width, c2.height); cv = c2; }
      return cv.toDataURL("image/jpeg", 0.75);
    });
  }

  /* ---------- ablak ---------- */
  function open() {
    var fab = document.querySelector(".ckh-fab"); if (fab) fab.disabled = true;
    var kepP = shot().catch(function () { return ""; });   /* még az ablak megnyitása előtt fotózzuk le az oldalt */
    var ov = document.createElement("div"); ov.className = "ckh-ov";
    ov.innerHTML = '<div class="ckh-box" role="dialog" aria-modal="true" aria-labelledby="ckh-t"><h2 id="ckh-t">Hibát találtál?</h2>' +
      '<p class="s">Írd le röviden, mi a gond (mit csináltál, mit vártál, mi történt helyette). Az oldal címe, a telefonod típusa és egy képernyőkép is mellékelve lesz.</p>' +
      '<textarea id="ckh-l" maxlength="4000" placeholder="Pl. a Mentés gomb megnyomása után nem történik semmi."></textarea>' +
      '<div class="ckh-shot"><img id="ckh-i" alt="" hidden><label><input type="checkbox" id="ckh-k" checked> Képernyőkép csatolása</label></div>' +
      '<p class="ckh-msg" id="ckh-m" role="status"></p>' +
      '<div class="ckh-row"><button type="button" class="ckh-no" id="ckh-c">Mégse</button><button type="button" class="ckh-go" id="ckh-s">Küldés</button></div></div>';
    setTimeout(function () { document.body.appendChild(ov); var ta = ov.querySelector("#ckh-l"); try { ta.focus({ preventScroll: true }); } catch (e) { ta.focus(); } }, 60);
    var KEP = "";
    kepP.then(function (k) { KEP = k; var im = ov.querySelector("#ckh-i"); if (k) { im.src = k; im.hidden = false; } else { ov.querySelector("#ckh-k").checked = false; ov.querySelector("#ckh-k").disabled = true; } });
    function close() { ov.remove(); if (fab) fab.disabled = false; document.removeEventListener("keydown", esc); }
    function esc(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", esc);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    ov.querySelector("#ckh-c").onclick = close;
    ov.querySelector("#ckh-s").onclick = function () {
      var b = this, m = ov.querySelector("#ckh-m"), l = ov.querySelector("#ckh-l").value.trim();
      if (!l) { m.className = "ckh-msg err"; m.textContent = "Írd le röviden a hibát."; return; }
      b.disabled = true; m.className = "ckh-msg"; m.textContent = "Küldés…";
      Promise.all([fbUser(), kepP]).then(function (r) {
        var u = r[0]; if (!u) throw new Error("Lépj be a csapat oldalán Google-fiókkal, utána tudsz hibát bejelenteni.");
        return u.getIdToken().then(function (tok) {
          var body = { hibajelentes: 1, idToken: tok, leiras: l, url: location.href, cim: document.title, kepernyo: window.innerWidth + "×" + window.innerHeight + " @" + (window.devicePixelRatio || 1) + "x", ua: navigator.userAgent, hibak: ERRS.slice(), kep: ov.querySelector("#ckh-k").checked ? KEP : "" };
          return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) }).then(function (x) { return x.json(); });
        });
      }).then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || "Nem sikerült elküldeni.");
        m.className = "ckh-msg ok"; m.textContent = "Köszönjük, megkaptuk! ✓"; setTimeout(close, 1400);
      }).catch(function (e) { b.disabled = false; m.className = "ckh-msg err"; m.textContent = e.message || "Nem sikerült elküldeni."; });
    };
  }

  function start() {
    loggedIn().then(function (ok) {
      if (!ok || document.querySelector(".ckh-fab")) return;
      var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
      var b = document.createElement("button"); b.type = "button"; b.className = "ckh-fab"; b.title = "Hiba bejelentése"; b.setAttribute("aria-label", "Hiba bejelentése"); b.innerHTML = BUG;
      b.addEventListener("click", open);
      document.body.appendChild(b);
    }).catch(function () {});
  }
  window.CSKHiba = { open: open };
  if (document.readyState === "complete") setTimeout(start, 600); else window.addEventListener("load", function () { setTimeout(start, 600); });
})();
