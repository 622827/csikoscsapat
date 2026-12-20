/* Nézettség – használatmérő (csikoscsapat.hu). Az anim.js tölti be minden oldalon (iframe-ben nem fut: az admin beágyazott oldalai a szülő oldalhoz számítanak).
   Mit mér: oldalmegtekintés + látható/aktív idő, munkamenet, kattintások (címkével), fontos események (CSK.nz / cskNz), eszköz és app (PWA, értesítés),
   hibák és lassúság (JS-hiba, sikertelen/lassú Apps Script- és Firestore-hívás, betöltési idő, LCP).
   Mit NEM: gépelt szöveget, jelszót, tokent, ügyféladatot, billentyűleütést; az oldal-hivatkozásból a lekérdezés/kivonat nem kerül be (csak a #szakasz az admin/leadek stb. oldalakon).
   Adatmodell: Firestore nezet/<munkamenet-azonosító> – egy dokumentum munkamenetenként (lásd CLAUDE.md). A munkamenet állapota a sessionStorage-ban él (oldalak között folytatódik),
   a teljes dokumentumot írjuk felül (REST PATCH, keepalive: oldalelhagyáskor is elmegy). Írás: oldalelhagyáskor, háttérbe váltáskor és percenként (ha volt változás).
   Csendben hibázik: ha a Firestore-szabály nem engedi (403), 2 órára leáll, nincs felhasználói hibaüzenet. Vészkapcsoló: localStorage csk_nz_off = "1" (vagy AKTIV = false). */
(function () {
  "use strict";
  if (window.__cskNz || self !== top) return; window.__cskNz = 1;
  var AKTIV = true;
  var KEY = "csk_nz_s", DEV = "csk_nz_d", OFF = "csk_nz_until";
  var GAP = 30 * 60 * 1000, HB = 60 * 1000, IDLE = 30 * 1000, EXP_DAYS = 120;
  var CAPS = { pg: 80, ev: 200, er: 25 };
  var HASHPAGES = ["admin.html", "leadek.html", "csapatkassza.html", "gyakorlo.html", "kifogas.html", "teljesitmeny.html", "pipeline.html"];
  var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  var page = location.pathname.split("/").pop() || "index.html";

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function rnd(n) { var a = "abcdefghijklmnopqrstuvwxyz0123456789", s = "", b; try { b = crypto.getRandomValues(new Uint8Array(n)); } catch (e) { b = null; } for (var i = 0; i < n; i++) s += a[(b ? b[i] : Math.floor(Math.random() * 256)) % a.length]; return s; }
  function nowMs() { return Date.now(); }
  function budapestDay(ms) { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); } catch (e) { return new Date(ms).toISOString().slice(0, 10); } }
  var off = ls(OFF); if (!nativeFetch || off === "1" || (+off || 0) > nowMs()) return;
  if (!AKTIV) return;

  /* ---------- eszköz és app ---------- */
  function devInfo() {
    var ua = navigator.userAgent || "", tp = navigator.maxTouchPoints || 0;
    var ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && tp > 1);
    var os = /iPhone|iPod/.test(ua) || ipad ? "iOS" : /Android/.test(ua) ? "Android" : /CrOS/.test(ua) ? "ChromeOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "egyéb";
    var br = /EdgA?\/|Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "egyéb";
    var k = ipad || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet" : (/Mobi|iPhone|iPod|Android/.test(ua) ? "phone" : "desktop");
    var pwa = false; try { pwa = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; } catch (e) {}
    var np = "na"; try { if ("Notification" in window) np = Notification.permission; } catch (e) {}
    var w = Math.round(window.innerWidth || 0), h = Math.round(window.innerHeight || 0), sw = (screen && screen.width) || 0, sh = (screen && screen.height) || 0;
    return { k: k, os: os, br: br, pwa: pwa, np: np, sub: np === "granted" && !!ls("csk_push_tok"), w: Math.min(w, 9999), h: Math.min(h, 9999), sw: Math.min(sw, 9999), sh: Math.min(sh, 9999) };
  }

  /* ---------- munkamenet-állapot ---------- */
  var S = null;
  function newSession() {
    var d = null; try { d = JSON.parse(ls(DEV) || "null"); } catch (e) {}
    var day = budapestDay(nowMs()), ret = false;
    if (!d || !d.id) d = { id: rnd(16), first: day, last: day, n: 0 };
    else if (d.last !== day) ret = true; else ret = d.n > 0 ? !!d.ret : false;
    if (d.last !== day) { d.last = day; }
    d.n = (d.n || 0) + 1; d.ret = ret; ls(DEV, JSON.stringify(d));
    var t = nowMs();
    return { v: 1, sid: rnd(20), u: "", n: "", d: d.id, day: day, t0: t, t1: t, dv: devInfo(), ret: ret, pg: [], ev: [], er: [] };
  }
  function loadSession() {
    var s = null; try { s = JSON.parse(ss(KEY) || "null"); } catch (e) {}
    if (s && s.sid && nowMs() - s.t1 < GAP && s.day === budapestDay(s.t0) ) return s;
    return newSession();
  }
  S = loadSession();
  function persist() { try { ss(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- oldal-látogatás, idő ---------- */
  var cur = null, vis = document.visibilityState !== "hidden", lastTick = nowMs(), lastAct = nowMs(), dirty = true, lastFlush = 0;
  function pageKey() { return HASHPAGES.indexOf(page) > -1 && location.hash.length > 1 ? page + location.hash.split("&")[0].slice(0, 30) : page; }
  function startPage(p, fresh) {
    tick();
    cur = { p: p, s: Math.round((nowMs() - S.t0) / 1000), v: 0, a: 0, sc: 0 };
    if (S.pg.length < CAPS.pg) S.pg.push(cur);
    lastTick = nowMs(); lastAct = nowMs(); dirty = true;
    if (fresh) perfOnce();
  }
  function tick() {
    var t = nowMs(), dt = Math.min(t - lastTick, 30000); lastTick = t;
    if (!cur || dt <= 0) return;
    if (vis) { cur.v += dt; if (t - lastAct < IDLE) cur.a += dt; dirty = true; }
    try { var de = document.documentElement, st = window.pageYOffset || de.scrollTop || 0, hh = Math.max(de.scrollHeight, 1), pc = Math.min(100, Math.round((st + window.innerHeight) / hh * 100)); if (pc > cur.sc) cur.sc = pc; } catch (e) {}
    S.t1 = t;
  }
  function act() { lastAct = nowMs(); }
  ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (n) { window.addEventListener(n, act, { passive: true, capture: true }); });
  var mm = 0; window.addEventListener("mousemove", function () { var t = nowMs(); if (t - mm > 2000) { mm = t; lastAct = t; } }, { passive: true });
  var sc = 0; window.addEventListener("scroll", function () { var t = nowMs(); if (t - sc > 1500) { sc = t; lastAct = t; } }, { passive: true, capture: true });

  /* betöltési idő és LCP (csak valódi oldalbetöltésnél) */
  var lcpVal = 0;
  function perfOnce() {
    try {
      var po = new PerformanceObserver(function (l) { var es = l.getEntries(); if (es.length) lcpVal = Math.round(es[es.length - 1].startTime); });
      po.observe({ type: "largest-contentful-paint", buffered: true });
    } catch (e) {}
    function grab() {
      try {
        var n = performance.getEntriesByType("navigation")[0];
        if (n && cur) { cur.tb = Math.round(n.responseStart); cur.ld = Math.round(n.loadEventEnd > 0 ? n.loadEventEnd : n.domContentLoadedEventEnd); }
      } catch (e) {}
    }
    var pg0 = cur;
    if (document.readyState === "complete") setTimeout(grab, 0); else window.addEventListener("load", function () { setTimeout(grab, 0); });
    function lc() { if (pg0 && lcpVal) pg0.lc = lcpVal; }
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") lc(); });
    window.addEventListener("pagehide", lc);
    setTimeout(lc, 8000);
  }

  /* ---------- események ---------- */
  function clean(s, n) { return String(s == null ? "" : s).replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "@").replace(/\+?\d[\d\s\-/]{6,}\d/g, "#").replace(/\s+/g, " ").trim().slice(0, n || 60); }
  function addEv(k, l, extra) {
    if (!cur) return;
    var p = cur.p, s = Math.round((nowMs() - S.t0) / 1000), last = S.ev[S.ev.length - 1];
    if (last && last.k === k && last.l === l && last.p === p && s - last.s < 3) { last.c = (last.c || 1) + 1; dirty = true; return; }
    if (S.ev.length >= CAPS.ev) return;
    var e = { k: String(k).slice(0, 24), l: clean(l, 60), p: p, s: s };
    if (extra) e.x = clean(extra, 40);
    S.ev.push(e); dirty = true;
  }
  window.cskNz = function (kind, label, extra) { try { addEv(kind || "esemeny", label || "", extra); } catch (e) {} };
  function addErr(y, m, ms) {
    try {
      m = clean(m, 160); if (!m) return;
      for (var i = 0; i < S.er.length; i++) { var x = S.er[i]; if (x.y === y && x.m === m && x.p === (cur ? cur.p : page)) { x.c = (x.c || 1) + 1; if (ms && ms > (x.ms || 0)) x.ms = ms; dirty = true; return; } }
      if (S.er.length >= CAPS.er) return;
      var e = { y: y, m: m, p: cur ? cur.p : page, c: 1, s: Math.round((nowMs() - S.t0) / 1000) }; if (ms) e.ms = Math.round(ms);
      S.er.push(e); dirty = true;
    } catch (e2) {}
  }
  window.addEventListener("error", function (e) {
    if (e && e.target && e.target !== window && e.target.tagName) { var u = e.target.src || e.target.href || ""; if (u) addErr("res", (e.target.tagName || "") + " " + u.split("?")[0].split("/").slice(-2).join("/")); return; }
    addErr("js", (e.message || "hiba") + (e.filename ? " @" + e.filename.split("?")[0].split("/").pop() + ":" + e.lineno : ""));
  }, true);
  window.addEventListener("unhandledrejection", function (e) { var r = e && e.reason; addErr("promise", r && (r.message || r.code) ? (r.code ? r.code + " " : "") + (r.message || "") : String(r)); });

  /* sikertelen és lassú Apps Script / Firestore hívások (a saját írásunk a nativeFetch-csel megy, azt nem látja) */
  var WATCH = /script\.google\.com|script\.googleusercontent\.com|firestore\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|fcmregistrations|fcm\.googleapis\.com/;
  function fLabel(url, init) {
    try {
      var u = new URL(url, location.href), a = "";
      if (/script\.google/.test(u.host)) {
        var m = u.pathname.match(/\/s\/([^/]{6})/); a = "AS:" + (m ? m[1] : "?");
        try { if (init && typeof init.body === "string" && init.body.charAt(0) === "{") { var o = JSON.parse(init.body); if (o && typeof o.action === "string") a += ":" + o.action.slice(0, 30); } else if (u.searchParams.get("action")) a += ":" + u.searchParams.get("action").slice(0, 30); } catch (e) {}
        return a;
      }
      return u.host.replace(".googleapis.com", "") + u.pathname.replace(/\/documents\/.*/, "/documents/…").slice(0, 40);
    } catch (e) { return "?"; }
  }
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (!WATCH.test(url)) return nativeFetch(input, init);
    var t = nowMs(), lab = fLabel(url, init);
    return nativeFetch(input, init).then(function (r) {
      var ms = nowMs() - t;
      if (r && !r.ok && r.status >= 400) addErr("fetch", r.status + " " + lab, ms); else if (ms > 6000) addErr("slow", "lassú válasz " + lab, ms);
      return r;
    }, function (er) { addErr("fetch", "hálózati hiba " + lab, nowMs() - t); throw er; });
  };

  /* kattintások: gomb, link, fül, összecsukó; a címke rövid, látható felirat vagy data-nz – listás sorokon belül (tr, li) csak az elem típusa, hogy ügyfélnév ne kerüljön be */
  document.addEventListener("click", function (e) {
    try {
      var el = e.target && e.target.closest ? e.target.closest("a[href],button,[role=tab],[role=button],summary,input[type=checkbox],input[type=radio],input[type=submit],select,[data-nz]") : null;
      if (!el || el.closest("#csk-nz-ignore")) return;
      var nz = el.getAttribute("data-nz"); if (nz === "-") return;
      var tag = el.tagName.toLowerCase(), a = el.closest("a[href]");
      if (a && !nz) {
        var h = a.getAttribute("href") || "", fn = "";
        if (/^(javascript:|#|blob:|data:)/i.test(h)) { /* belső vezérlő, mehet általánosan */ }
        else {
          var u; try { u = new URL(h, location.href); } catch (e2) { u = null; }
          if (u && (a.hasAttribute("download") || /\.(pdf|xlsx?|docx?|pptx?|zip|csv|png|jpe?g|mp4)$/i.test(u.pathname))) { fn = decodeURIComponent(u.pathname.split("/").pop() || "").slice(0, 50); addEv("letoltes", fn); return; }
          if (u && u.host && u.host !== location.host && /^https?:$/.test(u.protocol)) { addEv("kulso_link", u.host.replace(/^www\./, "")); return; }
        }
      }
      var lab = nz;
      if (!lab) {
        var inList = !!el.closest("tr,td,li,[role=row],[role=listitem]");
        lab = el.getAttribute("aria-label") || el.getAttribute("title") || "";
        if (!lab && el.id && !/\d{4,}/.test(el.id)) lab = "#" + el.id;
        if (!lab && !inList && el.children.length <= 3) lab = (el.innerText || el.textContent || "").trim();
        if (!lab || (lab.length > 32 && !nz)) { var cls = (el.className && typeof el.className === "string" ? el.className.split(/\s+/)[0] : ""); lab = tag + (cls ? "." + cls : "") + (inList ? " (listasor)" : ""); }
        if (tag === "select" || tag === "input") lab += " (" + (el.type || tag) + ")";
      }
      addEv(el.getAttribute("role") === "tab" ? "fül" : "klikk", lab);
    } catch (e3) {}
  }, true);

  /* alap események */
  window.addEventListener("appinstalled", function () { addEv("pwa_telepitve", ""); flush(true); });
  window.addEventListener("beforeinstallprompt", function () { addEv("pwa_felajanl", ""); });

  /* ---------- küldés ---------- */
  var TOK = "", cfg = null, failed = 0;
  function who() {
    var C = window.CSK; if (!C) return;
    if (C.user) { S.u = String(C.user).slice(0, 120); S.n = String(C.name || "").slice(0, 80); }
  }
  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    var t = typeof v;
    if (t === "boolean") return { booleanValue: v };
    if (t === "number") return isFinite(v) && Math.floor(v) === v ? { integerValue: String(v) } : { doubleValue: isFinite(v) ? v : 0 };
    if (t === "string") return { stringValue: v };
    if (Array.isArray(v)) return v.length ? { arrayValue: { values: v.map(enc) } } : { arrayValue: {} };
    var f = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) f[k] = enc(v[k]); }); return { mapValue: { fields: f } };
  }
  function body() {
    who(); S.dv = devInfo();
    var d = { v: 1, sid: S.sid, u: S.u || "", n: S.n || "", d: S.d, day: S.day, t0: S.t0, t1: S.t1, ret: !!S.ret, dv: S.dv, pg: S.pg, ev: S.ev, er: S.er };
    var f = {}; Object.keys(d).forEach(function (k) { f[k] = enc(d[k]); });
    f.exp = { timestampValue: new Date(S.t0 + EXP_DAYS * 864e5).toISOString() };
    return JSON.stringify({ fields: f });
  }
  function flush(final) {
    tick(); persist();
    if (!dirty && !final) return;
    var t = nowMs(); if (t - lastFlush < 1500 && !final) return;
    if (!cfg) return;   // a beállítás még nem töltődött be: a következő ütemben megy
    who(); if (S.u && !TOK) { if (!final) refreshTok(); return; }   // belépett, de a token még nincs meg: nem küldünk névtelenül
    var b = body(); lastFlush = t; dirty = false;
    var h = { "Content-Type": "application/json" }; if (TOK && S.u) h.Authorization = "Bearer " + TOK;
    var url = "https://firestore.googleapis.com/v1/projects/" + cfg.projectId + "/databases/(default)/documents/nezet/" + S.sid + "?key=" + encodeURIComponent(cfg.apiKey);
    try {
      nativeFetch(url, { method: "PATCH", headers: h, body: b, keepalive: b.length < 60000 }).then(function (r) {
        if (r.ok) { failed = 0; return; }
        if (r.status === 401 && TOK) { TOK = ""; dirty = true; return; }
        if (r.status === 403 || r.status === 404 || r.status === 400) { ls(OFF, String(nowMs() + 2 * 3600e3)); AKTIV = false; }   // a szabály még nincs élesítve: 2 órára leállunk, csendben
        else if (++failed >= 5) { ls(OFF, String(nowMs() + 30 * 60e3)); AKTIV = false; }
      }).catch(function () { if (++failed >= 5) { ls(OFF, String(nowMs() + 30 * 60e3)); AKTIV = false; } });
    } catch (e) {}
  }
  function refreshTok() {
    try {
      var C = window.CSK; if (!C || !C.auth || !C.auth.currentUser) { TOK = ""; return Promise.resolve(); }
      return C.auth.currentUser.getIdToken().then(function (t) { TOK = t || ""; }, function () { TOK = ""; });
    } catch (e) { return Promise.resolve(); }
  }
  function beat() { if (!AKTIV) return; tick(); if (!dirty) return; refreshTok().then(function () { if (AKTIV) flush(false); }); }

  /* ---------- indítás ---------- */
  document.addEventListener("visibilitychange", function () {
    tick(); vis = document.visibilityState !== "hidden"; lastTick = nowMs();
    if (!vis && AKTIV) { dirty = true; flush(true); } else if (vis) lastAct = nowMs();
  });
  window.addEventListener("pagehide", function () { tick(); vis = false; if (AKTIV) { dirty = true; flush(true); } else persist(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { vis = true; lastTick = nowMs(); S = loadSession(); startPage(pageKey(), false); } });
  if (HASHPAGES.indexOf(page) > -1) window.addEventListener("hashchange", function () { var k = pageKey(); if (!cur || cur.p !== k) startPage(k, false); });
  setInterval(function () { if (vis) beat(); else tick(); }, 5000);
  setInterval(function () { if (vis) { refreshTok().then(function () { if (AKTIV) flush(false); }); } }, HB);

  startPage(pageKey(), true); persist();
  if (nativeFetch) nativeFetch("firebase-config.json").then(function (r) { return r.json(); }).then(function (c) { cfg = c; }).catch(function () {});
  // a bejelentkezés után (CSK.ready) azonosítjuk a munkamenetet, és az azonosító tokent eltesszük az oldalelhagyáskori íráshoz (legfeljebb ~8 mp-et várunk)
  var firstDone = false;
  function first() { if (firstDone) return; firstDone = true; who(); refreshTok(); }
  (function wait(n) {   // az auth.js modulként, később töltődik be: addig várunk a window.CSK-ra
    try { if (window.CSK && window.CSK.ready) { window.CSK.ready.then(function () { setTimeout(first, 300); }, first); return; } } catch (e) {}
    if (n < 50) setTimeout(function () { wait(n + 1); }, 200); else first();
  })(0);
  setTimeout(first, 12000);

  /* adatvédelmi megjegyzés a főoldal alján (egy mondat) */
  function note() {
    if (page !== "index.html" || document.getElementById("csk-nz-note") || !document.body) return;
    var p = document.createElement("p"); p.id = "csk-nz-note"; p.textContent = "Adatvédelem: az oldal használatát (megnyitott oldalak, eltöltött idő, eszköz, hibák) az oldal fejlesztése érdekében mérjük; gépelt tartalmat és ügyféladatot nem rögzítünk.";
    p.style.cssText = "max-width:900px;margin:18px auto 22px;padding:0 16px;text-align:center;font-size:.74rem;line-height:1.45;color:var(--muted,#336699);opacity:.85";
    document.body.appendChild(p);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", note); else note();
})();
