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
      ["utokovetes", "📞", "Utókövetés", "Reggel, ha esedékes ellenőrzés vagy hívás"],
      ["csapat_gond", "⚠️", "Csapattagjaim problémái", "Ha egy közvetlen beosztottad leadjével gond van"]]],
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
      ls("csk_push_tok", tk); ls("csk_push_off", null); ls("csk_push_on", "1"); ENG = true; try { window.cskNz && cskNz("ertesites_be", ""); } catch (e) {}
      var o = { tokens: {}, prefs: prefs, at: c.Fs.serverTimestamp(), nev: c.name || "" };
      o.tokens[hash(tk)] = { t: tk, ua: navigator.userAgent.slice(0, 160), at: new Date().toISOString() };
      return c.Fs.setDoc(ref(), o, { merge: true });
    });
  }
  function kikapcs() {
    var c = C(), tk = ls("csk_push_tok") || "";
    if (!tk) { ls("csk_push_off", "1"); ls("csk_push_on", null); return Promise.resolve(); }
    var u = {}; u["tokens." + hash(tk)] = c.Fs.deleteField();
    ls("csk_push_off", "1"); ls("csk_push_on", null); ls("csk_push_nudge", String(Date.now() + 365 * 864e5));   // aki kikapcsolta, azt nem unszoljuk
    return c.Fs.updateDoc(ref(), u).catch(function () {}).then(function () { ls("csk_push_tok", null); });
  }
  /* Eszközszintű állapot. Az engedély számít (Notification.permission === "granted", vagy – iOS-appban, ahol a permission néha „default”-ot mutat –
     egy élő push-feliratkozás), nem a localStorage-ban tárolt token: azt az iOS app törölheti, a FCM pedig cserélheti (ilyenkor csendben újramentjük).
     „Kikapcsolás ezen az eszközön” → csk_push_off. */
  var ENG = false;
  function engedve() { return supported && Notification.permission === "granted"; }
  function bekapcsolva() { return (ENG || engedve()) && ls("csk_push_off") !== "1"; }
  function felirva() {   // van-e élő push-feliratkozás ezen az eszközön (az engedélykérés nélkül)
    if (!supported) return Promise.resolve(false);
    return navigator.serviceWorker.getRegistration("/").then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription() : null; })
      .then(function (x) { return !!x; }).catch(function () { return false; });
  }
  /* Engedély van, de az eszköz tokenje hiányzik / cserélődött / nincs a Firestore-ban: csendben újramentjük (nincs ablak). */
  function csendesFrissit(d) {
    var c = C();
    return token().then(function (tk) {
      if (!tk) return d;
      var old = ls("csk_push_tok"), h = hash(tk);
      ls("csk_push_tok", tk); ls("csk_push_on", "1"); ENG = true;
      if (tk === old && d.tokens && d.tokens[h]) return d;
      var tok = {}; tok[h] = { t: tk, ua: navigator.userAgent.slice(0, 160), at: new Date().toISOString() };
      if (old && old !== tk && d.tokens && d.tokens[hash(old)]) tok[hash(old)] = c.Fs.deleteField();
      var o = { tokens: tok }; if (!d.prefs) o.prefs = mindBe(d);
      return c.Fs.setDoc(ref(), o, { merge: true }).then(load);
    });
  }
  function olvasatlan(d) { var o = d.olvasva || ""; return (d.inbox || []).filter(function (x) { return x && x.at > o; }).length; }
  function mikor(iso) {
    var t = new Date(iso).getTime(), s = (Date.now() - t) / 1000; if (!(s >= 0)) return "";
    if (s < 60) return "most"; if (s < 3600) return Math.floor(s / 60) + " perce"; if (s < 86400) return Math.floor(s / 3600) + " órája";
    if (s < 7 * 86400) return Math.floor(s / 86400) + " napja"; return new Date(t).toLocaleDateString("hu-HU", { month: "short", day: "numeric" });
  }

  function css() {
    if (document.getElementById("csk-push-css")) return;
    var s = document.createElement("style"); s.id = "csk-push-css";
    s.textContent = ".csk-bell,.csk-u .csk-bell{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;padding:0;margin:0;box-sizing:border-box;line-height:0;position:relative;transition:background .2s,transform .15s}.csk-bell svg{display:block}" +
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
      "#csk-push-nudge{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100001;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px 10px;align-items:center;max-width:calc(100vw - 24px);width:420px;padding:12px 12px 12px 16px;background:#003366;color:#fff;border:2px solid #ff99cc;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-family:'Instrument Sans',system-ui,sans-serif;animation:cskNu .4s ease-out;box-sizing:border-box}" +
      "#csk-push-nudge span{flex:1 1 200px;line-height:1.35;font-size:.95rem}#csk-push-nudge button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:9px 14px;cursor:pointer;background:#ff99cc;color:#001f3d;white-space:nowrap}#csk-push-nudge button.x{background:none;color:#99bbdd;padding:6px 8px;font-size:1.2rem}" +
      "#csk-push .start{text-align:center;padding:22px 16px}#csk-push .start .big-ik{font-size:3rem;line-height:1;margin-bottom:8px;animation:cskBell 1.6s ease-in-out 2}#csk-push .start b{font-size:1.35rem}#csk-push .start ul{list-style:none;margin:12px 0 0;padding:0;color:#cfe0f1;line-height:1.9;text-align:left;display:inline-block}" +
      "#csk-push .fine{text-align:center;font-size:.85rem;margin:8px 0 0}#csk-push .okk{border:2px solid #9be7b4}#csk-push .okk span{display:block}#csk-push .okk button{margin-top:10px}" +
      "#csk-push details.set{margin-top:14px;border-top:1px solid #00305a;padding-top:8px}#csk-push details.set summary{cursor:pointer;font-weight:700;color:#cfe0f1;padding:8px 0;list-style:none}#csk-push details.set summary::-webkit-details-marker{display:none}#csk-push details.set summary::after{content:' ▾'}#csk-push details[open].set summary::after{content:' ▴'}" +
      "@keyframes cskBell{0%,100%{transform:rotate(0)}15%{transform:rotate(14deg)}30%{transform:rotate(-12deg)}45%{transform:rotate(8deg)}60%{transform:rotate(-4deg)}}" +
      "body.csk-nu .ckh-fab{bottom:calc(26px + env(safe-area-inset-bottom) + var(--csk-nu-h,80px))!important}body.csk-nu::after{content:'';display:block;height:calc(var(--csk-nu-h,80px) + 70px + env(safe-area-inset-bottom))}" +
      "@keyframes cskNu{from{opacity:0;transform:translate(-50%,20px)}to{opacity:1;transform:translate(-50%,0)}}@media (prefers-reduced-motion:reduce){#csk-push-nudge,#csk-push .start .big-ik{animation:none}}";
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

  function mindBe(d) { var p = {}; CSOP.forEach(function (g) { g[1].forEach(function (x) { p[x[0]] = true; }); }); return Object.assign(p, (d && d.prefs) || {}); }
  // Egy koppintás: engedély + feliratkozás + minden téma bekapcsolva (a korábban kikapcsolt témák kikapcsolva maradnak)
  function egyKoppintas(btn, d) { return bekapcs(mindBe(d)).then(function () { return load(); }).then(function (nd) { jelveny(btn, nd); return nd; }); }

  function panel(btn, d0, friss) {
    css();
    var old = document.getElementById("csk-push"); if (old) old.remove();
    var o = el("div"); o.id = "csk-push"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Értesítések");
    var bx = el("div", "bx"); o.appendChild(bx);
    function close() { o.remove(); document.removeEventListener("keydown", esc); btn.focus(); }
    function esc(e) { if (e.key === "Escape") close(); }
    o.addEventListener("click", function (e) { if (e.target === o) close(); }); document.addEventListener("keydown", esc);
    document.body.appendChild(o);
    var d = d0 || {};
    function rajzol() {
      bx.textContent = "";
      var x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Bezárás"); x.onclick = close; bx.appendChild(x);
      if (bekapcsolva()) bekapcsoltNezet(); else elsoNezet();
    }
    /* Első indítás: egyetlen nagy gomb, nincs témalista */
    function elsoNezet() {
      var h = el("div", "hero start");
      h.appendChild(el("div", "big-ik", "🔔"));
      h.appendChild(el("b", "", "Ne maradj le semmiről"));
      var ul = el("ul"); ["📥 Új lead és a leadjeid állapota", "🔥 Ha valaki lead a csapatban", "⚡ Ha megelőznek a rangsorban", "💸 Jutalék, 📅 események, ⏳ zárások"].forEach(function (t) { ul.appendChild(el("li", "", t)); });
      h.appendChild(ul); bx.appendChild(h);
      var msg = el("div", "msg"); msg.setAttribute("role", "status");
      if (ios && !standalone) { iosUtmutato(bx); return; }
      if (!supported) { bx.appendChild(el("p", "", "Ez a böngésző nem tud értesítést fogadni. Androidon nyisd meg Chrome-ban, vagy telepítsd az appot a kezdőképernyőre.")); return; }
      if (Notification.permission === "denied") { tiltva(bx); return; }
      var b = el("button", "big", "🔔 Értesítések bekapcsolása"); b.type = "button"; bx.appendChild(b); bx.appendChild(msg);
      bx.appendChild(el("p", "fine", "Később bármelyiket kikapcsolhatod."));
      b.onclick = function () {
        b.disabled = true; msg.className = "msg"; msg.textContent = "Koppints az „Engedélyezés”-re…";
        egyKoppintas(btn, d).then(function (nd) { d = nd; friss = true; rajzol(); })
          .catch(function (e) { b.disabled = false; if (supported && Notification.permission === "denied") { rajzol(); return; } msg.className = "msg"; msg.textContent = e.message || String(e); });
      };
      setTimeout(function () { try { b.focus(); } catch (e) {} }, 50);
    }
    function proba(gomb, kimenet) {
      gomb.disabled = true;
      window.cskPush("teszt").then(function (r) { gomb.disabled = false; kimenet.className = r && r.ok ? "msg ok" : "msg"; kimenet.textContent = r && r.ok ? "Elküldve – pár másodperc, és megjön." : "Nem sikerült: " + ((r && r.error) || "a háttér nem válaszolt"); });
    }
    /* Bekapcsolva: siker-sáv (első alkalommal), legutóbbiak, lent összecsukva a témák */
    function bekapcsoltNezet() {
      bx.appendChild(el("h2", "", "Értesítések"));
      if (friss) {
        var msg = el("div", "msg"); msg.setAttribute("role", "status");
        var ok = el("div", "hero okk"); ok.appendChild(el("b", "", "🎉 Kész, be vagy kapcsolva!")); ok.appendChild(el("span", "", "Minden fontosról szólunk. Nézd meg, megjön-e:"));
        var tb = el("button", "", "Próbaértesítés küldése 🔔"); tb.type = "button"; ok.appendChild(tb); ok.appendChild(msg); bx.appendChild(ok);
        tb.onclick = function () { proba(tb, msg); };
      }
      lista();
      var det = el("details", "set"); det.appendChild(el("summary", "", "⚙️ Beállítások")); bx.appendChild(det);
      var prefs = d.prefs || {}, m2 = el("div", "msg"); m2.setAttribute("role", "status");
      CSOP.forEach(function (g) {
        det.appendChild(el("h3", "", g[0]));
        g[1].forEach(function (t) {
          var l = el("label"), sw = el("span", "sw"), c = el("input"); c.type = "checkbox"; c.checked = prefs[t[0]] !== false; c.dataset.k = t[0]; c.setAttribute("role", "switch");
          sw.appendChild(c); sw.appendChild(el("i"));
          var tx = el("span", "tx"); tx.appendChild(el("b", "", t[2])); tx.appendChild(el("small", "", t[3]));
          l.appendChild(el("span", "ik", t[1])); l.appendChild(tx); l.appendChild(sw); det.appendChild(l);
          c.addEventListener("change", function () {
            var p = {}; p[t[0]] = c.checked; d.prefs = Object.assign({}, d.prefs || {}, p);
            C().Fs.setDoc(ref(), { prefs: p }, { merge: true }).then(function () { m2.className = "msg ok"; m2.textContent = "✓ " + t[2] + ": " + (c.checked ? "bekapcsolva" : "kikapcsolva"); })
              .catch(function (e) { m2.className = "msg"; m2.textContent = "Nem sikerült menteni: " + e.message; });
          });
        });
      });
      var row = el("div", "row");
      if (!friss) { var tb2 = el("button", "", "Próbaértesítés 🔔"); tb2.type = "button"; row.appendChild(tb2); tb2.onclick = function () { proba(tb2, m2); }; }
      var kb = el("button", "s", "Kikapcsolás ezen az eszközön"); kb.type = "button"; row.appendChild(kb);
      kb.onclick = function () { kikapcs().then(function () { jelveny(btn, d); friss = false; rajzol(); }); };
      det.appendChild(row); det.appendChild(m2);
    }
    function lista() {
      var L = (d.inbox || []).filter(Boolean), o2 = d.olvasva || "";
      bx.appendChild(el("h3", "", "Legutóbbiak"));
      if (!L.length) { var u = el("div", "ures"); u.appendChild(el("span", "", "📭")); u.appendChild(document.createTextNode("Még üres. Ha valaki lead, ha leadet kapsz, vagy ha megelőznek – itt látod.")); bx.appendChild(u); return; }
      L.forEach(function (n) {
        var a = el("a", "it" + (n.at > o2 ? " uj" : "")); a.href = n.l || "index.html"; var gr = gratula(n.t, n.b); if (gr) { a.href = "#gratula=" + encodeURIComponent(gr); a.onclick = function (e) { e.preventDefault(); close(); gratAblak(gr); }; }
        var cm = String(n.t || "").match(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u);   // a cím eleji emoji lesz az ikon (ne legyen dupla)
        a.appendChild(el("span", "ik", cm ? cm[1] : IKON[n.k] || "🔔"));
        var tx = el("span"); tx.style.flex = "1"; tx.appendChild(el("b", "", cm ? n.t.slice(cm[0].length) : n.t)); if (n.b) tx.appendChild(el("small", "", n.b)); a.appendChild(tx);
        var tm = el("time", "", mikor(n.at)); tm.dateTime = n.at; a.appendChild(tm);
        bx.appendChild(a);
      });
      if (olvasatlan(d)) {   // megnyitáskor olvasottnak jelöljük
        var most = new Date().toISOString(); d.olvasva = most; jelveny(btn, d);
        C().Fs.setDoc(ref(), { olvasva: most }, { merge: true }).catch(function () {});
      }
    }
    rajzol();
    if (!friss) load().then(function (nd) { d = nd; if (!o.querySelector("button.big[disabled]")) rajzol(); });
  }
  /* Letiltott engedély: rövid útmutató az újraengedélyezéshez */
  function tiltva(box) {
    var h = el("div", "hero");
    h.appendChild(el("b", "", "🚫 Az értesítések le vannak tiltva"));
    var ol = el("ol");
    (ios ? ["iPhone: Beállítások → Értesítések → Csikós csapat → Értesítések engedélyezése.", "Nyisd meg újra az appot, és koppints a 🔔-re."]
      : /android/i.test(navigator.userAgent) ? ["Koppints a címsor melletti lakat ikonra (vagy hosszan nyomd az app ikonját → Alkalmazásinfó).", "Engedélyek → Értesítések → Engedélyezés.", "Töltsd újra az oldalt, és koppints a 🔔-re."]
      : ["Kattints a címsorban a lakat ikonra → Értesítések → Engedélyezés.", "Töltsd újra az oldalt, és kattints a 🔔-re."]).forEach(function (t) { ol.appendChild(el("li", "", t)); });
    h.appendChild(ol); box.appendChild(h);
  }

  function jelveny(b, d) {
    var n = olvasatlan(d || {}), s = b.querySelector(".db");
    if (n) { if (!s) { s = el("span", "db"); b.appendChild(s); } s.textContent = n > 9 ? "9+" : String(n); } else if (s) s.remove();
    b.classList.toggle("off", !n && !bekapcsolva());
    b.setAttribute("aria-label", n ? "Értesítések, " + n + " új" : "Értesítések");
    try { if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) {}
  }

  /* Finom unszolás: egyszer (utána legfeljebb 14 naponként), ha ezen az eszközön még nincs bekapcsolva */
  function unszol(btn, d) {
    if (bekapcsolva() || ls("csk_push_on") === "1" || document.getElementById("csk-push-nudge") || document.getElementById("csk-push")) return;
    if (+(ls("csk_push_nudge") || 0) > Date.now()) return;
    if (supported && Notification.permission === "denied") return;
    css();
    var n = el("div"); n.id = "csk-push-nudge"; n.setAttribute("role", "status");
    var iosKell = ios && !standalone;
    n.appendChild(el("span", "", iosKell ? "📲 Tedd ki a kezdőképernyőre, és jönnek az értesítések: új lead, leadás, zárás." : "🔔 Kapcsold be az értesítéseket – ne maradj le a leadekről és a csapat leadásairól!"));
    var go = el("button", "", iosKell ? "Hogyan?" : "Bekapcsolom"); go.type = "button";
    var x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Most nem");
    n.appendChild(go); n.appendChild(x); document.body.appendChild(n);
    function meret() { if (n.isConnected) document.body.style.setProperty("--csk-nu-h", n.offsetHeight + "px"); }
    document.body.classList.add("csk-nu"); meret(); window.addEventListener("resize", meret);
    function zar() { n.remove(); document.body.classList.remove("csk-nu"); window.removeEventListener("resize", meret); ls("csk_push_nudge", String(Date.now() + 14 * 864e5)); }
    x.onclick = zar;
    go.onclick = function () {   // egy koppintás = bekapcsolás (iPhone-on, ha nincs telepítve: útmutató)
      zar(); if (iosKell || !supported) { panel(btn, d); return; }
      egyKoppintas(btn, d).then(function (nd) { panel(btn, nd, true); }).catch(function () { load().then(function (nd) { panel(btn, nd); }); });
    };
  }

  /* Gratulálás: a leadás-értesítésre koppintva kész, átírható üzenet, amit a telefon megosztó ablakából (Messenger, WhatsApp, SMS…) küld el a felhasználó. Magától semmi nem megy el. */
  function gratula(t, b) {
    var m = /^🔥\s*(.+?) most leadott \+(\d+) ES/.exec(t || ""); if (m) return m[1] + ":" + m[2];
    if (!/^🔥\s*Pörög a csapat/.test(t || "")) return "";
    return String(b || "").split("·").map(function (x) { var k = /^\s*(.+?) \+(\d+)/.exec(x); return k ? k[1] + ":" + k[2] : ""; }).filter(Boolean).join(",");
  }
  function gratAblak(s) {
    var L = String(s || "").split(",").map(function (x) { var k = /^([^:<>]{1,40}):(\d{1,6})$/.exec(x.trim()); return k ? { n: k[1], v: k[2] } : null; }).filter(Boolean).slice(0, 6); if (!L.length) return;
    var regi = document.getElementById("csk-grat"); if (regi) regi.remove();
    if (!document.getElementById("csk-grat-css")) {
      var st = el("style"); st.id = "csk-grat-css";
      st.textContent = "body:has(#csk-grat) .ckh-fab{display:none!important}#csk-grat{position:fixed;inset:0;z-index:2147480000;display:flex;align-items:center;justify-content:center;background:rgba(0,16,34,.6);padding:16px;box-sizing:border-box}" +
        "#csk-grat .gb{width:min(440px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:var(--card,#fff);color:var(--ink,#036);border-radius:20px;padding:20px;font-family:inherit}" +
        "#csk-grat h2{margin:0 0 4px;font-size:1.35rem;line-height:1.25}#csk-grat p{margin:0 0 14px;color:var(--muted,#369);font-size:.95rem;line-height:1.4}" +
        "#csk-grat .gn,#csk-grat .gv{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}#csk-grat .gn button,#csk-grat .gv button{font:inherit;font-weight:600;font-size:.92rem;min-height:44px;padding:8px 14px;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--muted,#369) 55%,transparent);background:none;color:inherit;cursor:pointer}" +
        "#csk-grat button[aria-pressed=true]{background:var(--track,#def);border-color:var(--accent,#036)}" +
        "#csk-grat textarea{display:block;width:100%;box-sizing:border-box;min-height:104px;font:inherit;font-size:16px;line-height:1.45;padding:12px;border-radius:14px;border:1.5px solid var(--track,#9bd);background:var(--bg,#fff);color:inherit;resize:vertical}" +
        "#csk-grat .ga{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}#csk-grat .ga button{font:inherit;font-weight:700;min-height:48px;padding:0 18px;flex:1;white-space:nowrap;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--muted,#369) 55%,transparent);cursor:pointer;background:var(--track,#def);color:inherit}#csk-grat .ga .go{flex:1 0 100%;border-color:transparent;background:var(--accent,#036);color:var(--on-accent,#fff)}" +
        "#csk-grat .gm{min-height:1.4em;margin:10px 0 0;font-size:.9rem;text-align:center}@media (max-width:640px){#csk-grat{align-items:flex-end;padding:0}#csk-grat .gb{border-radius:20px 20px 0 0;padding-bottom:calc(18px + env(safe-area-inset-bottom))}}";
      document.head.appendChild(st);
    }
    var o = el("div"), b = el("div", "gb"), h = el("h2"), p = el("p"), ki = 0, stil = 0; o.id = "csk-grat"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-labelledby", "csk-grat-h"); h.id = "csk-grat-h";
    var V = [["👏 Szép munka", function (x) { return "Szép munka, " + x.n + "! 👏 +" + x.v + " ES, gratulálok, csak így tovább!"; }], ["🔥 Ez az!", function (x) { return x.n + ", ez az! 🔥 +" + x.v + " ES a csapatnak. Büszke vagyok rád!"; }], ["💪 Mi a következő?", function (x) { return "Gratulálok a leadáshoz, " + x.n + "! 💪 +" + x.v + " ES. Mi a következő?"; }]];
    var gn = el("div", "gn"), gv = el("div", "gv"), ta = el("textarea"), ga = el("div", "ga"), gm = el("p", "gm"), van = typeof navigator.share === "function"; ta.setAttribute("aria-label", "Az üzenet"); gm.setAttribute("role", "status");
    function valt() { var x = L[ki]; h.textContent = "🔥 " + x.n + " leadott +" + x.v + " ES-t"; ta.value = V[stil][1](x); gm.textContent = ""; [gn, gv].forEach(function (g, i) { [].forEach.call(g.children, function (c, k) { c.setAttribute("aria-pressed", String(k === (i ? stil : ki))); }); }); }
    function gomb(t, c, f) { var x = el("button", c, t); x.type = "button"; x.setAttribute("data-nz", "-"); x.onclick = f; return x; }
    L.forEach(function (x, i) { gn.appendChild(gomb(x.n + " +" + x.v, "", function () { ki = i; valt(); })); }); V.forEach(function (v, i) { gv.appendChild(gomb(v[0], "", function () { stil = i; valt(); })); });
    function masol() { return navigator.clipboard.writeText(ta.value).then(function () { gm.textContent = "Kimásolva. Illeszd be a beszélgetésbe."; }, function () { ta.focus(); ta.select(); gm.textContent = "Jelöld ki és másold ki a szöveget."; }); }
    function zar() { o.remove(); document.removeEventListener("keydown", esc); } function esc(e) { if (e.key === "Escape") zar(); }
    p.textContent = van ? "Válassz vagy írd át, aztán küldd el neki Messengeren, WhatsAppon vagy SMS-ben." : "Válassz vagy írd át, aztán másold ki, és küldd el neki.";
    ga.appendChild(van ? gomb("Küldöm neki", "go", function () { navigator.share({ text: ta.value }).then(zar, function (e) { if (e && e.name !== "AbortError") masol(); }); }) : gomb("Másolás", "go", masol)); if (van) ga.appendChild(gomb("Másolás", "", masol)); ga.appendChild(gomb("Bezárás", "", zar));
    b.appendChild(h); b.appendChild(p); if (L.length > 1) b.appendChild(gn); b.appendChild(gv); b.appendChild(ta); b.appendChild(ga); b.appendChild(gm); o.appendChild(b);
    o.onclick = function (e) { if (e.target === o) zar(); }; document.addEventListener("keydown", esc); valt(); document.body.appendChild(o); ga.firstChild.focus({ preventScroll: true });
  }
  function gratHash(hs) { var m = /^#gratula=(.+)$/.exec(hs || ""); if (!m || self !== top) return; try { var s = decodeURIComponent(m[1]); if (location.hash === hs) history.replaceState(history.state, "", location.pathname + location.search); gratAblak(s); } catch (e) {} }
  window.addEventListener("hashchange", function () { gratHash(location.hash); });
  if (navigator.serviceWorker && self === top) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.cskHash) gratHash(e.data.cskHash); });

  /* A tulajdonos mindig látja; más csak élesítés után (config/push.mindenki), és csak ha a Csikós csapat ágában van (users/<saját>.osok: a felettesi láncban ott a tulajdonos).
     A leadás-értesítés mindenkinek megy, akinek van push/<e-mail> dokumentuma, ezért kívülálló nem iratkozhat fel. */
  function engedett(c) {
    if (c.ADMIN && String(c.user).toLowerCase() === String(c.ADMIN).toLowerCase()) return Promise.resolve(true);
    return c.Fs.getDoc(c.Fs.doc(c.db, "config", "push")).then(function (s) { if (!(s.exists() && s.data().mindenki === true)) return false;
      return c.Fs.getDoc(c.Fs.doc(c.db, "users", String(c.user).toLowerCase())).then(function (u) { var x = u.exists() ? u.data() : {}; return x.inaktiv !== true && (x.osok || []).map(function (e) { return String(e).toLowerCase(); }).indexOf(String(c.ADMIN || "").toLowerCase()) > -1; });
    }).catch(function () { return false; });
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
      Promise.all([load(), felirva()]).then(function (r) {
        var d = r[0]; if (r[1]) ENG = true;
        D = d; jelveny(b, d);
        if (location.hash === "#ertesitesek") panel(b, d);
        if (bekapcsolva()) {   // be van kapcsolva: soha nincs automatikus ablak; a tokent csendben frissen tartjuk
          csendesFrissit(d).then(function (nd) { D = nd; jelveny(b, nd); }).catch(function () {});
        } else if (location.hash !== "#ertesitesek") setTimeout(function () { unszol(b, D); }, 4000);
      });
    }, function () { mountolva = false; });
  }
  (function wait(n) {
    var c = C(); if (c && c.ready) { c.ready.then(function () { gratHash(location.hash); mount(); setTimeout(mount, 1500); }); return; }
    if (n < 120) setTimeout(function () { wait(n + 1); }, 100);
  })(0);
})();
