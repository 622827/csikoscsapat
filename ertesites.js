/* Telefonos értesítések (Firebase Cloud Messaging) – csengő gomb a menüsorban a belépett csapattagoknak.
   Bekapcsolás: engedélykérés → eszköz-azonosító (token) → Firestore push/<email> (tokens, prefs). A küldést az Iroda kassza háttér végzi.
   Témák: új lead / lead állapota, feladat határideje, verseny (megelőztek), vizsgaeredmény.
   window.cskPush(tipus, adat): esemény jelzése a háttérnek (pl. új lead után), az értesítést a háttér küldi a címzettnek. */
(function () {
  if (window.__cskPush) return; window.__cskPush = 1;
  var AKTIV = false;   // a csengő a Firebase-szabályok és a háttér élesítése után kapcsol be
  var V = "https://www.gstatic.com/firebasejs/10.14.1/";
  var VAPID = "BNMtRvz61qhTgGBwGSb3XhxxSdPhcAZGTL9rvEpQJ8LsMuXcIuzcFdvfmY76x65k_4nkJ7HdDeolwmbDgn4zDCs";
  var API = "https://script.google.com/macros/s/AKfycbyeBUhK2P5wGl9YbQKG_MSewVomcXoqL9mxP5NioW91kUEsMH8VSV165YuIUqV0C3nU/exec";
  var TEMAK = [["lead", "Leadek", "Új leadet kaptál, vagy változott egy általad adott lead állapota"], ["feladat", "Feladatok", "Ma lejáró vagy lejárt feladataid (reggel)"],
    ["verseny", "Verseny", "Ha valaki megelőz a rangsorban"], ["vizsga", "Vizsgaeredmény", "Ha megjelent az eredményed"]];
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && location.protocol === "https:";

  function C() { return window.CSK || (window.parent && window.parent !== window && window.parent.CSK) || null; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return "t" + (h >>> 0).toString(36) + s.length.toString(36); }
  function ref() { var c = C(); return c.Fs.doc(c.db, "push", c.user); }
  function idTok() { var c = C(); return c && c.auth && c.auth.currentUser ? c.auth.currentUser.getIdToken() : Promise.resolve(""); }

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
      if (p !== "granted") throw new Error(p === "denied" ? "Az értesítések le vannak tiltva ennél az oldalnál. A böngésző (vagy a telefon) beállításaiban engedélyezd." : "Nem adtál engedélyt.");
      return token();
    }).then(function (tk) {
      if (!tk) throw new Error("Nem sikerült eszköz-azonosítót kérni.");
      try { localStorage.setItem("csk_push_tok", tk); } catch (e) {}
      var o = { tokens: {}, prefs: prefs, at: c.Fs.serverTimestamp(), nev: c.name || "" };
      o.tokens[hash(tk)] = { t: tk, ua: navigator.userAgent.slice(0, 160), at: new Date().toISOString() };
      return c.Fs.setDoc(ref(), o, { merge: true });
    });
  }
  function kikapcs() {
    var c = C(), tk = ""; try { tk = localStorage.getItem("csk_push_tok") || ""; } catch (e) {}
    if (!tk) return Promise.resolve();
    var u = {}; u["tokens." + hash(tk)] = c.Fs.deleteField();
    return c.Fs.updateDoc(ref(), u).catch(function () {}).then(function () { try { localStorage.removeItem("csk_push_tok"); } catch (e) {} });
  }

  function css() {
    if (document.getElementById("csk-push-css")) return;
    var s = document.createElement("style"); s.id = "csk-push-css";
    s.textContent = ".csk-bell{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;padding:0;position:relative;transition:background .2s,transform .15s}" +
      ".csk-bell:hover{transform:translateY(-1px)}.csk-bell.on::after{content:'';position:absolute;top:5px;right:6px;width:8px;height:8px;border-radius:50%;background:#ff99cc}" +
      "#csk-push{position:fixed;inset:0;z-index:100002;display:grid;place-items:center;padding:16px;background:rgba(0,15,30,.78);font-family:'Instrument Sans',system-ui,-apple-system,sans-serif;color:#fff;overflow:auto}" +
      "#csk-push .bx{position:relative;width:100%;max-width:440px;background:#003366;border:3px solid #00305a;border-radius:18px;padding:22px 20px}" +
      "#csk-push h2{margin:0 0 6px;font-size:1.3rem}#csk-push p{margin:0 0 14px;color:#99bbdd;line-height:1.45}" +
      "#csk-push label{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-top:1px solid #00305a;cursor:pointer}#csk-push label b{display:block}#csk-push label small{color:#99bbdd}" +
      "#csk-push input[type=checkbox]{width:22px;height:22px;flex:none;margin:2px 0 0;accent-color:#ff99cc}" +
      "#csk-push .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}#csk-push button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:11px 18px;cursor:pointer;background:#ff99cc;color:#001f3d}" +
      "#csk-push button.s{background:transparent;color:#cfe0f1;border:1px solid #6688aa}#csk-push button[disabled]{opacity:.6;cursor:wait}" +
      "#csk-push .x{position:absolute;top:8px;right:10px;background:none;border:0;color:#99bbdd;font-size:1.5rem;padding:4px 8px}" +
      "#csk-push .msg{min-height:1.3em;margin-top:10px;font-size:.92rem;color:#ffb3cf}#csk-push .msg.ok{color:#9be7b4}";
    document.head.appendChild(s);
  }
  function panel(btn) {
    css();
    var o = document.createElement("div"); o.id = "csk-push"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
    var bx = document.createElement("div"); bx.className = "bx"; o.appendChild(bx);
    bx.innerHTML = '<button type="button" class="x" aria-label="Bezárás">×</button><h2>Értesítések</h2><p class="lead"></p><div class="t"></div><div class="row"></div><div class="msg" role="status"></div>';
    var lead = bx.querySelector(".lead"), row = bx.querySelector(".row"), msg = bx.querySelector(".msg"), t = bx.querySelector(".t");
    function close() { o.remove(); }
    bx.querySelector(".x").onclick = close; o.addEventListener("click", function (e) { if (e.target === o) close(); });
    document.body.appendChild(o);
    if (!supported || (ios && !standalone)) {
      lead.textContent = ios && !standalone ? "iPhone-on az értesítésekhez előbb tedd ki az oldalt a kezdőképernyőre: Megosztás gomb (négyzet nyíllal) → „Főképernyőhöz adás”. Utána onnan nyisd meg, és itt kapcsold be." : "Ez a böngésző nem támogatja az értesítéseket. Próbáld Chrome-ban, vagy telepítsd az appot a kezdőképernyőre.";
      return;
    }
    lead.textContent = "Miről kapj értesítést ezen az eszközön? A beállítás a Google-fiókodhoz tartozik.";
    load().then(function (d) {
      var prefs = d.prefs || {}, tk = ""; try { tk = localStorage.getItem("csk_push_tok") || ""; } catch (e) {}
      var on = Notification.permission === "granted" && !!tk && !!(d.tokens && d.tokens[hash(tk)]);
      TEMAK.forEach(function (x) {
        var l = document.createElement("label"), c = document.createElement("input"); c.type = "checkbox"; c.checked = prefs[x[0]] !== false; c.dataset.k = x[0];
        var s = document.createElement("span"), b = document.createElement("b"), sm = document.createElement("small"); b.textContent = x[1]; sm.textContent = x[2]; s.append(b, sm); l.append(c, s); t.appendChild(l);
        c.addEventListener("change", function () { if (!on) return; var p = {}; p["prefs." + x[0]] = c.checked; C().Fs.updateDoc(ref(), p).then(function () { msg.className = "msg ok"; msg.textContent = "Mentve."; }).catch(function (e) { msg.className = "msg"; msg.textContent = "Nem sikerült menteni: " + e.message; }); });
      });
      function prefsNow() { var p = {}; t.querySelectorAll("input").forEach(function (c) { p[c.dataset.k] = c.checked; }); return p; }
      function draw() {
        row.textContent = "";
        if (!on) {
          var b = document.createElement("button"); b.type = "button"; b.textContent = "Értesítések bekapcsolása"; row.appendChild(b);
          b.onclick = function () { b.disabled = true; msg.className = "msg"; msg.textContent = "Engedélykérés…"; bekapcs(prefsNow()).then(function () { on = true; msg.className = "msg ok"; msg.textContent = "Bekapcsolva ezen az eszközön."; btn.classList.add("on"); draw(); }).catch(function (e) { b.disabled = false; msg.className = "msg"; msg.textContent = e.message || String(e); }); };
        } else {
          var tb = document.createElement("button"); tb.type = "button"; tb.textContent = "Próbaértesítés"; row.appendChild(tb);
          tb.onclick = function () { tb.disabled = true; window.cskPush("teszt").then(function (r) { tb.disabled = false; msg.className = r && r.ok ? "msg ok" : "msg"; msg.textContent = r && r.ok ? "Elküldve – pár másodpercen belül megérkezik." : "Nem sikerült: " + ((r && r.error) || "a háttér nem válaszolt"); }); };
          var kb = document.createElement("button"); kb.type = "button"; kb.className = "s"; kb.textContent = "Kikapcsolás ezen az eszközön"; row.appendChild(kb);
          kb.onclick = function () { kikapcs().then(function () { on = false; btn.classList.remove("on"); msg.className = "msg ok"; msg.textContent = "Kikapcsolva ezen az eszközön."; draw(); }); };
        }
      }
      draw();
    });
  }
  function mount() {
    var c = C(); if (!AKTIV || !c || !c.user || self !== top) return;
    var u = document.querySelector(".csk-u"); if (!u || u.querySelector(".csk-bell")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "csk-bell"; b.title = "Értesítések"; b.setAttribute("aria-label", "Értesítések");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
    css();
    try { if (Notification.permission === "granted" && localStorage.getItem("csk_push_tok")) b.classList.add("on"); } catch (e) {}
    b.onclick = function () { panel(b); };
    var out = u.querySelector("button:last-of-type"); u.insertBefore(b, out || null);
    // ha már be van kapcsolva, a tokent frissen tartjuk (a böngésző időnként cseréli)
    try {
      if (supported && Notification.permission === "granted" && localStorage.getItem("csk_push_tok")) setTimeout(function () {
        token().then(function (tk) {
          if (!tk || tk === localStorage.getItem("csk_push_tok")) return;
          var old = localStorage.getItem("csk_push_tok"), o = {}; o["tokens." + hash(tk)] = { t: tk, ua: navigator.userAgent.slice(0, 160), at: new Date().toISOString() };
          if (old) o["tokens." + hash(old)] = c.Fs.deleteField();
          localStorage.setItem("csk_push_tok", tk); return c.Fs.updateDoc(ref(), o);
        }).catch(function () {});
      }, 4000);
    } catch (e) {}
  }
  (function wait(n) {
    var c = C(); if (c && c.ready) { c.ready.then(function () { mount(); setTimeout(mount, 1500); }); return; }
    if (n < 120) setTimeout(function () { wait(n + 1); }, 100);
  })(0);
})();
