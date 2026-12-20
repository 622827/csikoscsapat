/* Telefonos értesítések (Firebase Cloud Messaging) – csengő gomb a menüsorban a belépett csapattagoknak.
   Bekapcsolás: koppintás → engedélykérés → eszköz-azonosító (token) → Firestore push/<email> (tokens, prefs). A küldést az Iroda kassza háttér végzi
   (pushKuld_, figyelő: pushFigyelo – lásd apps-script/ertesitesek.gs). A háttér a push/<email>.inbox mezőbe is beírja az utolsó 30 értesítést: ez a csengő listája.
   ÉLESÍTÉS: Firestore config/push { mindenki: true } – addig a csengő csak a tulajdonosnak (CSK.ADMIN) látszik, és a háttér is csak neki küld.
   window.cskPush(tipus, adat): esemény jelzése a háttérnek (teszt, vizsga, verseny). */
(function () {
  if (window.__cskPush) return; window.__cskPush = 1;
  var AKTIV = true;   // vészkapcsoló: false = a csengő senkinek nem jelenik meg
  var V = "https://www.gstatic.com/firebasejs/10.14.1/";
  var VAPID = "BNMtRvz61qhTgGBwGSb3XhxxSdPhcAZGTL9rvEpQJ8LsMuXcIuzcFdvfmY76x65k_4nkJ7HdDeolwmbDgn4zDCs";
  var API = "https://script.google.com/macros/s/AKfycbyeBUhK2P5wGl9YbQKG_MSewVomcXoqL9mxP5NioW91kUEsMH8VSV165YuIUqV0C3nU/exec";
  // [kulcs, ikon, név, leírás] – csoportonként; alapból minden be van kapcsolva (prefs[kulcs] === false = ki)
  var CSOP = [
    ["Csapat", [["leadott", "🔥", "Csapat leadásai", "Ha valaki leadott egységet"], ["rangsor", "⚡", "Megelőztek", "Ha valaki elhúz melletted a negyedéves rangsorban"],
      ["esemeny", "📅", "Események, zárások", "Egy héttel és egy nappal előtte, reggel 9-kor"]]],
    ["Leadek", [["lead_uj", "📥", "Új lead", "Ha leadet kaptál"], ["lead_allapot", "🔄", "Leadod állapota", "Ha változik egy általad adott lead"],
      ["jutalek", "💸", "Jutalék jár", "Ha teljesült egy számla, amit te adtál le"], ["hivas48", "⏰", "48 órás figyelő", "Ha egy új leaded 2 napja nincs felhívva"],
      ["utokovetes", "📞", "Utókövetés", "Reggel, ha esedékes ellenőrzés vagy hívás"]]],
    ["Egyéb", [["feladat", "✅", "Feladatok", "Ma lejáró vagy lejárt feladataid (reggel)"], ["vizsga", "🎓", "Vizsgaeredmény", "Ha megjelent az eredményed"],
      ["verseny", "🏁", "Verseny", "Ha megelőznek az aktuális versenyben"]]]
  ];
  var IKON = { teszt: "🔔" }; CSOP.forEach(function (g) { g[1].forEach(function (x) { IKON[x[0]] = x[1]; }); });
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && location.protocol === "https:";

  function C() { return window.CSK || (window.parent && window.parent !== window && window.parent.CSK) || null; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return "t" + (h >>> 0).toString(36) + s.length.toString(36); }
  function ref() { var c = C(); return c.Fs.doc(c.db, "push", c.user); }
  function idTok() { var c = C(); return c && c.auth && c.auth.currentUser ? c.auth.currentUser.getIdToken() : Promise.resolve(""); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }

  /* Esemény jelzése a háttérnek; a háttér dönti el, kinek megy értesítés. Hibát nem dob. */
  window.cskPush = function (tipus, adat) {
    return idTok().then(function (t) {
      if (!t) return null;
      return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ push: 1, idToken: t, tipus: tipus }, adat || {})) }).then(function (r) { return r.json(); });
    }).catch(function () { return null; });
  };

  function swReg() { return navigator.serviceWorker.register("sw.js", { scope: "/" }).then(function () { return navigator.serviceWorker.ready; }); }
  function token() {
    var c = C();
    return Promise.all([import(V + "firebase-messaging.js"), swReg()]).then(function (m) {
      var M = m[0]; return M.isSupported().then(function (ok) {
        if (!ok) throw new Error("Ez a böngésző nem támogatja az értesítéseket.");
        return M.getToken(M.getMessaging(c.app), { vapidKey: VAPID, serviceWorkerRegistration: m[1] });
      });
    });
  }
  function load() { var c = C(); return c.Fs.getDoc(ref()).then(function (s) { return s.exists() ? s.data() : {}; }).catch(function () { return {}; }); }
  function bekapcs(prefs) {
    var c = C();
    return Notification.requestPermission().then(function (p) {
      if (p !== "granted") throw new Error(p === "denied" ? "Le vannak tiltva az értesítések ennél az oldalnál. A telefon (vagy a böngésző) beállításaiban engedélyezd, aztán próbáld újra." : "Nem adtál engedélyt – bármikor újrapróbálhatod.");
      return token();
    }).then(function (tk) {
      if (!tk) throw new Error("Nem sikerült eszköz-azonosítót kérni.");
      ls("csk_push_tok", tk);
      var o = { tokens: {}, prefs: prefs, at: c.Fs.serverTimestamp(), nev: c.name || "" };
      o.tokens[hash(tk)] = { t: tk, ua: navigator.userAgent.slice(0, 160), at: new Date().toISOString() };
      return c.Fs.setDoc(ref(), o, { merge: true });
    });
  }
  function kikapcs() {
    var c = C(), tk = ls("csk_push_tok") || "";
    if (!tk) return Promise.resolve();
    var u = {}; u["tokens." + hash(tk)] = c.Fs.deleteField();
    return c.Fs.updateDoc(ref(), u).catch(function () {}).then(function () { ls("csk_push_tok", null); });
  }
  function bekapcsolva(d) { var tk = ls("csk_push_tok") || ""; return supported && Notification.permission === "granted" && !!tk && !!(d.tokens && d.tokens[hash(tk)]); }
  function olvasatlan(d) { var o = d.olvasva || ""; return (d.inbox || []).filter(function (x) { return x && x.at > o; }).length; }
  function mikor(iso) {
    var t = new Date(iso).getTime(), s = (Date.now() - t) / 1000; if (!(s >= 0)) return "";
    if (s < 60) return "most"; if (s < 3600) return Math.floor(s / 60) + " perce"; if (s < 86400) return Math.floor(s / 3600) + " órája";
    if (s < 7 * 86400) return Math.floor(s / 86400) + " napja"; return new Date(t).toLocaleDateString("hu-HU", { month: "short", day: "numeric" });
  }

  function css() {
    if (document.getElementById("csk-push-css")) return;
    var s = document.createElement("style"); s.id = "csk-push-css";
    s.textContent = ".csk-bell{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;padding:0;position:relative;transition:background .2s,transform .15s}" +
      ".csk-bell:hover{transform:translateY(-1px)}.csk-bell .db{position:absolute;top:-4px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff99cc;color:#001f3d;font:700 11px/18px system-ui,sans-serif;text-align:center;box-sizing:border-box}" +
      ".csk-bell.off::after{content:'';position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:#ffcc33;box-shadow:0 0 0 2px rgba(0,0,0,.15)}" +
      "#csk-push{position:fixed;inset:0;z-index:100002;display:grid;place-items:center;padding:16px;background:rgba(0,15,30,.78);font-family:'Instrument Sans',system-ui,-apple-system,sans-serif;color:#fff;overflow:auto}" +
      "#csk-push .bx{position:relative;width:100%;max-width:460px;max-height:calc(100vh - 32px);overflow:auto;background:#003366;border:3px solid #00305a;border-radius:18px;padding:20px 18px}" +
      "#csk-push h2{margin:0 0 4px;font-size:1.3rem}#csk-push p{margin:0 0 12px;color:#99bbdd;line-height:1.45}" +
      "#csk-push .tb{display:flex;gap:6px;margin:10px 0 12px}#csk-push .tb button{flex:1;background:transparent;color:#cfe0f1;border:1px solid #6688aa;padding:8px 10px}#csk-push .tb button[aria-selected=true]{background:#ff99cc;color:#001f3d;border-color:#ff99cc}" +
      "#csk-push .hero{background:linear-gradient(135deg,#0a4a8a,#00305a);border-radius:14px;padding:14px;margin:0 0 12px}#csk-push .hero b{display:block;font-size:1.05rem;margin-bottom:4px}#csk-push .hero ol{margin:8px 0 0;padding-left:20px;color:#cfe0f1;line-height:1.6}" +
      "#csk-push h3{margin:14px 0 2px;font-size:.78rem;letter-spacing:.08em;text-transform:uppercase;color:#99bbdd}" +
      "#csk-push label{display:flex;gap:12px;align-items:center;padding:9px 0;border-top:1px solid #00305a;cursor:pointer}#csk-push label .ik{font-size:1.25rem;width:28px;text-align:center;flex:none}#csk-push label b{display:block}#csk-push label small{color:#99bbdd}#csk-push label span.tx{flex:1}" +
      "#csk-push .sw{position:relative;width:44px;height:26px;flex:none}#csk-push .sw input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}#csk-push .sw i{position:absolute;inset:0;border-radius:13px;background:#335577;transition:background .2s}#csk-push .sw i::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}#csk-push .sw input:checked+i{background:#ff99cc}#csk-push .sw input:checked+i::after{transform:translateX(18px)}#csk-push .sw input:focus-visible+i{outline:2px solid #fff;outline-offset:2px}" +
      "#csk-push .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}#csk-push button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:11px 18px;cursor:pointer;background:#ff99cc;color:#001f3d}" +
      "#csk-push button.s{background:transparent;color:#cfe0f1;border:1px solid #6688aa}#csk-push button[disabled]{opacity:.6;cursor:wait}#csk-push button.big{width:100%;padding:14px;font-size:1.05rem}" +
      "#csk-push .x{position:absolute;top:8px;right:10px;background:none;border:0;color:#99bbdd;font-size:1.5rem;padding:4px 8px}" +
      "#csk-push .msg{min-height:1.3em;margin-top:10px;font-size:.92rem;color:#ffb3cf}#csk-push .msg.ok{color:#9be7b4}" +
      "#csk-push .it{display:flex;gap:10px;align-items:flex-start;padding:10px 8px;border-radius:12px;cursor:pointer;text-decoration:none;color:inherit}#csk-push .it:hover,#csk-push .it:focus-visible{background:#0a4a8a;outline:none}#csk-push .it.uj{background:rgba(255,153,204,.12)}" +
      "#csk-push .it .ik{font-size:1.3rem;width:30px;text-align:center;flex:none}#csk-push .it b{display:block;line-height:1.3}#csk-push .it small{color:#99bbdd;display:block;line-height:1.35}#csk-push .it time{color:#6f93b8;font-size:.78rem;flex:none;margin-left:auto;padding-left:6px}" +
      "#csk-push .ures{text-align:center;padding:26px 8px;color:#99bbdd}#csk-push .ures span{display:block;font-size:2rem;margin-bottom:6px}" +
      "#csk-push-nudge{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100001;display:flex;gap:10px;align-items:center;max-width:calc(100vw - 24px);width:420px;padding:12px 12px 12px 16px;background:#003366;color:#fff;border:2px solid #ff99cc;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-family:'Instrument Sans',system-ui,sans-serif;animation:cskNu .4s ease-out;box-sizing:border-box}" +
      "#csk-push-nudge span{flex:1;line-height:1.35;font-size:.95rem}#csk-push-nudge button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:9px 14px;cursor:pointer;background:#ff99cc;color:#001f3d;white-space:nowrap}#csk-push-nudge button.x{background:none;color:#99bbdd;padding:6px 8px;font-size:1.2rem}" +
      "@keyframes cskNu{from{opacity:0;transform:translate(-50%,20px)}to{opacity:1;transform:translate(-50%,0)}}@media (prefers-reduced-motion:reduce){#csk-push-nudge{animation:none}}";
    document.head.appendChild(s);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* iPhone-on csak a kezdőképernyőre tett appban működik a Web Push (iOS 16.4+) */
  function iosUtmutato(box) {
    var h = el("div", "hero");
    h.appendChild(el("b", "", "📲 Előbb tedd ki a kezdőképernyőre"));
    h.appendChild(el("span", "", "iPhone-on csak az appként megnyitott oldal tud értesítést küldeni. 30 mp az egész:"));
    var ol = el("ol"); ["Koppints alul a Megosztás gombra (négyzet felfelé nyíllal).", "Válaszd: „Főképernyőhöz adás”.", "Nyisd meg a Csikós csapat ikont a kezdőképernyőről.", "Ott koppints a 🔔 csengőre, és kapcsold be."].forEach(function (t) { ol.appendChild(el("li", "", t)); });
    h.appendChild(ol); box.appendChild(h);
  }

  function panel(btn, d0, lap) {
    css();
    var old = document.getElementById("csk-push"); if (old) old.remove();
    var o = el("div"); o.id = "csk-push"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Értesítések");
    var bx = el("div", "bx"); o.appendChild(bx);
    var x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Bezárás"); bx.appendChild(x);
    bx.appendChild(el("h2", "", "Értesítések"));
    var tb = el("div", "tb"); tb.setAttribute("role", "tablist");
    var t1 = el("button", "", "Legutóbbiak"), t2 = el("button", "", "Beállítások"); [t1, t2].forEach(function (b) { b.type = "button"; b.setAttribute("role", "tab"); tb.appendChild(b); });
    bx.appendChild(tb);
    var body = el("div"); bx.appendChild(body);
    function close() { o.remove(); document.removeEventListener("keydown", esc); btn.focus(); }
    function esc(e) { if (e.key === "Escape") close(); }
    x.onclick = close; o.addEventListener("click", function (e) { if (e.target === o) close(); }); document.addEventListener("keydown", esc);
    document.body.appendChild(o);
    var d = d0 || {};
    function mutat(melyik) {
      t1.setAttribute("aria-selected", melyik === 1 ? "true" : "false"); t2.setAttribute("aria-selected", melyik === 2 ? "true" : "false");
      body.textContent = ""; if (melyik === 1) lista(); else beall();
    }
    t1.onclick = function () { mutat(1); }; t2.onclick = function () { mutat(2); };

    function lista() {
      var L = (d.inbox || []).filter(Boolean), o2 = d.olvasva || "";
      if (!bekapcsolva(d)) {
        var cta = el("button", "big", "🔔 Értesítések bekapcsolása"); cta.type = "button"; cta.onclick = function () { mutat(2); };
        body.appendChild(cta); var sp = el("div"); sp.style.height = "10px"; body.appendChild(sp);
      }
      if (!L.length) { var u = el("div", "ures"); u.appendChild(el("span", "", "🔕")); u.appendChild(document.createTextNode("Még nincs értesítésed. Ha valaki lead, ha leadet kapsz, vagy ha megelőznek – itt látod.")); body.appendChild(u); return; }
      L.forEach(function (n) {
        var a = el("a", "it" + (n.at > o2 ? " uj" : "")); a.href = n.l || "index.html";
        var cm = String(n.t || "").match(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u);   // a cím eleji emoji lesz az ikon (ne legyen dupla)
        a.appendChild(el("span", "ik", cm ? cm[1] : IKON[n.k] || "🔔"));
        var tx = el("span"); tx.style.flex = "1"; tx.appendChild(el("b", "", cm ? n.t.slice(cm[0].length) : n.t)); if (n.b) tx.appendChild(el("small", "", n.b)); a.appendChild(tx);
        var tm = el("time", "", mikor(n.at)); tm.dateTime = n.at; a.appendChild(tm);
        body.appendChild(a);
      });
      if (olvasatlan(d)) {   // megnyitáskor olvasottnak jelöljük
        var most = new Date().toISOString(); d.olvasva = most; jelveny(btn, d);
        C().Fs.setDoc(ref(), { olvasva: most }, { merge: true }).catch(function () {});
      }
    }

    function beall() {
      var msg = el("div", "msg"); msg.setAttribute("role", "status");
      var nemMegy = !supported || (ios && !standalone);
      if (nemMegy) {
        if (ios && !standalone) iosUtmutato(body);
        else body.appendChild(el("p", "", "Ez a böngésző nem tud értesítést fogadni. Androidon nyisd meg Chrome-ban, vagy telepítsd az appot a kezdőképernyőre."));
      }
      var on = bekapcsolva(d), prefs = d.prefs || {};
      if (!on && !nemMegy) {
        var h = el("div", "hero"); h.appendChild(el("b", "", "Ne maradj le semmiről 🚀")); h.appendChild(el("span", "", "Új lead, leadás a csapatban, ha megelőznek, jutalék, zárás – azonnal a telefonodon. Lent kiválaszthatod, mi érdekel."));
        body.appendChild(h);
      }
      CSOP.forEach(function (g) {
        body.appendChild(el("h3", "", g[0]));
        g[1].forEach(function (t) {
          var l = el("label"), sw = el("span", "sw"), c = el("input"); c.type = "checkbox"; c.checked = prefs[t[0]] !== false; c.dataset.k = t[0]; c.setAttribute("role", "switch");
          sw.appendChild(c); sw.appendChild(el("i"));
          var tx = el("span", "tx"); tx.appendChild(el("b", "", t[2])); tx.appendChild(el("small", "", t[3]));
          l.appendChild(el("span", "ik", t[1])); l.appendChild(tx); l.appendChild(sw); body.appendChild(l);
          c.addEventListener("change", function () {
            var p = {}; p[t[0]] = c.checked; d.prefs = Object.assign({}, d.prefs || {}, p);
            C().Fs.setDoc(ref(), { prefs: p }, { merge: true }).then(function () { msg.className = "msg ok"; msg.textContent = "✓ " + t[2] + ": " + (c.checked ? "bekapcsolva" : "kikapcsolva"); })
              .catch(function (e) { msg.className = "msg"; msg.textContent = "Nem sikerült menteni: " + e.message; });
          });
        });
      });
      var row = el("div", "row"); body.appendChild(row); body.appendChild(msg);
      function prefsNow() { var p = {}; body.querySelectorAll("input[data-k]").forEach(function (c) { p[c.dataset.k] = c.checked; }); return p; }
      function gombok() {
        row.textContent = "";
        if (nemMegy) return;
        if (!on) {
          var b = el("button", "big", "🔔 Bekapcsolom ezen a telefonon"); b.type = "button"; row.appendChild(b);
          b.onclick = function () {
            b.disabled = true; msg.className = "msg"; msg.textContent = "Engedélykérés… (koppints az „Engedélyezés”-re)";
            bekapcs(prefsNow()).then(function () { return load(); }).then(function (nd) { d = nd; on = true; msg.className = "msg ok"; msg.textContent = "🎉 Kész! Mostantól itt jönnek az értesítések."; jelveny(btn, d); gombok(); })
              .catch(function (e) { b.disabled = false; msg.className = "msg"; msg.textContent = e.message || String(e); });
          };
        } else {
          var tb2 = el("button", "", "Próbaértesítés 🔔"); tb2.type = "button"; row.appendChild(tb2);
          tb2.onclick = function () { tb2.disabled = true; window.cskPush("teszt").then(function (r) { tb2.disabled = false; msg.className = r && r.ok ? "msg ok" : "msg"; msg.textContent = r && r.ok ? "Elküldve – pár másodperc, és megjön." : "Nem sikerült: " + ((r && r.error) || "a háttér nem válaszolt"); }); };
          var kb = el("button", "s", "Kikapcsolás ezen az eszközön"); kb.type = "button"; row.appendChild(kb);
          kb.onclick = function () { kikapcs().then(function () { on = false; jelveny(btn, d); msg.className = "msg ok"; msg.textContent = "Kikapcsolva ezen az eszközön."; gombok(); }); };
        }
      }
      gombok();
    }
    mutat(lap || (bekapcsolva(d) ? 1 : 2));
    load().then(function (nd) { d = nd; if (t1.getAttribute("aria-selected") === "true") mutat(1); });
  }

  function jelveny(b, d) {
    var n = olvasatlan(d || {}), s = b.querySelector(".db");
    if (n) { if (!s) { s = el("span", "db"); b.appendChild(s); } s.textContent = n > 9 ? "9+" : String(n); } else if (s) s.remove();
    b.classList.toggle("off", !n && !bekapcsolva(d || {}));
    b.setAttribute("aria-label", n ? "Értesítések, " + n + " új" : "Értesítések");
    try { if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) {}
  }

  /* Finom unszolás: egyszer (utána legfeljebb 14 naponként), ha ezen az eszközön még nincs bekapcsolva */
  function unszol(btn, d) {
    if (bekapcsolva(d) || document.getElementById("csk-push-nudge") || document.getElementById("csk-push")) return;
    if (+(ls("csk_push_nudge") || 0) > Date.now()) return;
    if (supported && Notification.permission === "denied") return;
    css();
    var n = el("div"); n.id = "csk-push-nudge"; n.setAttribute("role", "status");
    var iosKell = ios && !standalone;
    n.appendChild(el("span", "", iosKell ? "📲 Tedd ki a kezdőképernyőre, és jönnek az értesítések: új lead, leadás, zárás." : "🔔 Kapcsold be az értesítéseket – ne maradj le a leadekről és a csapat leadásairól!"));
    var go = el("button", "", iosKell ? "Hogyan?" : "Bekapcsolom"); go.type = "button";
    var x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Most nem");
    n.appendChild(go); n.appendChild(x); document.body.appendChild(n);
    function zar() { n.remove(); ls("csk_push_nudge", String(Date.now() + 14 * 864e5)); }
    x.onclick = zar; go.onclick = function () { zar(); panel(btn, d, 2); };
  }

  /* Tesztüzem: a tulajdonos mindig látja; mindenki más csak élesítés után (config/push.mindenki) */
  function engedett(c) {
    if (c.ADMIN && String(c.user).toLowerCase() === String(c.ADMIN).toLowerCase()) return Promise.resolve(true);
    return c.Fs.getDoc(c.Fs.doc(c.db, "config", "push")).then(function (s) { return !!(s.exists() && s.data().mindenki === true); }).catch(function () { return false; });
  }
  var mountolva = false;
  function mount() {
    var c = C(); if (!AKTIV || !c || !c.user || self !== top || mountolva) return;
    var u = document.querySelector(".csk-u"); if (!u || u.querySelector(".csk-bell")) return;
    mountolva = true;
    engedett(c).then(function (ok) {
      if (!ok || u.querySelector(".csk-bell")) return;
      var b = el("button", "csk-bell"); b.type = "button"; b.title = "Értesítések"; b.setAttribute("aria-label", "Értesítések");
      b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
      css();
      var out = u.querySelector("button:last-of-type"); u.insertBefore(b, out || null);
      var D = {};
      b.onclick = function () { panel(b, D); };
      load().then(function (d) {
        D = d; jelveny(b, d);
        if (location.hash === "#ertesitesek") panel(b, d);
        else setTimeout(function () { unszol(b, d); }, 4000);
      });
      // ha már be van kapcsolva, a tokent frissen tartjuk (a böngésző időnként cseréli)
      try {
        if (supported && Notification.permission === "granted" && ls("csk_push_tok")) setTimeout(function () {
          token().then(function (tk) {
            if (!tk || tk === ls("csk_push_tok")) return;
            var old = ls("csk_push_tok"), o = {}; o["tokens." + hash(tk)] = { t: tk, ua: navigator.userAgent.slice(0, 160), at: new Date().toISOString() };
            if (old) o["tokens." + hash(old)] = c.Fs.deleteField();
            ls("csk_push_tok", tk); return c.Fs.updateDoc(ref(), o);
          }).catch(function () {});
        }, 4000);
      } catch (e) {}
    }, function () { mountolva = false; });
  }
  (function wait(n) {
    var c = C(); if (c && c.ready) { c.ready.then(function () { mount(); setTimeout(mount, 1500); }); return; }
    if (n < 120) setTimeout(function () { wait(n + 1); }, 100);
  })(0);
})();
