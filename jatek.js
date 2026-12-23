/* Játékosítás – közös kliens (minden oldalon az anim.js tölti be; a jatek.html és a heti.html közvetlenül is).
   NINCS ÉLESÍTVE: minden egyetlen kapcsoló mögött van – Firestore config/jatek { aktiv: true }. Amíg ez nincs bekapcsolva, a játékosításból
   semmi nem látszik, kivéve az admin előnézetét: ?jatek=1 (bekapcsolja ezen az eszközön), ?jatek=0 (kikapcsolja), ?jatek=demo (kitalált adatokkal, jatek-demo.js).
   Adatok (az Apps Script motor írja, lásd apps-script/jatekositas.gs): jatek/<email> (profil), jatek/<email>/heti/<ÉÉÉÉ-Www>, jatek/<email>/negyedev/<ÉÉÉÉ-Qn>,
   jatek_kozos/kihivas, jatek_kozos/feed. A kliens egyetlen írása a gratuláció: jatek_kudos/<cél>__<saját e-mail>.
   window.cskJatek: ready (Promise → { lathato, aktiv, elonezet, demo }), profil(), heti(w), negyedev(q), kihivas(), feed(), kudos(t, r), JEL, jelSvg(), ... */
(function () {
  if (window.cskJatek) return;
  var AKTIV = true;   // vészkapcsoló az oldalon: false = a játékosítás senkinek nem látszik
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }
  var qs = new URLSearchParams(location.search), qj = qs.get("jatek");
  if (qj === "1") ls("csk_jatek", "1"); else if (qj === "0") { ls("csk_jatek", null); ss("csk_jatek_demo", null); } else if (qj === "demo") ss("csk_jatek_demo", "1");
  function C() { return window.CSK || (window.parent && window.parent !== window && window.parent.CSK) || null; }
  function varCSK() { return new Promise(function (r) { (function w() { var c = C(); if (c && c.ready) r(c.ready.then(function () { return c; }).catch(function () { return c; })); else setTimeout(w, 80); })(); }); }

  /* ---------- Jelvények ---------- */
  var JEL = {
    elso_ver: { nev: "Első vér", le: "Az első 100% Leadva vagy Elszámolt egységed.", g: '<path d="M46 28c9 13 15 20 15 29a15 15 0 0 1-30 0c0-9 6-16 15-29z" fill="#ff99cc"/><path d="M40 58a6 6 0 0 0 6 6" stroke="#FFFCF4" stroke-width="3.4" fill="none" stroke-linecap="round"/>' },
    szazas: { nev: "Százas", le: "100 ES egyetlen héten (kész egységekből).", u: "ES", g: '<text x="46" y="62" text-anchor="middle" font-family="Bricolage Grotesque,Instrument Sans,system-ui" font-weight="800" font-size="25" fill="#F2DC94">100</text><path d="M32 68h28" stroke="#ff99cc" stroke-width="3.4" stroke-linecap="round"/>' },
    hattrick2: { nev: "Hattrick²", le: "6 hét egymás után legalább 1 leadott egységgel.", u: "hét", g: '<path d="M46 26c4 13 17 19 17 37a17 17 0 0 1-34 0c0-9 5-14 8-19 1 6 4 9 7 10-3-11 0-21 2-28z" fill="#ff8a3d"/><text x="46" y="72" text-anchor="middle" font-family="Bricolage Grotesque,Instrument Sans,system-ui" font-weight="800" font-size="19" fill="#001f3d">6</text>' },
    lovag: { nev: "Kerekasztal lovagja", le: "13 hetes sorozat: egy teljes negyedév megszakítás nélkül.", u: "hét", g: '<path d="M30 32h32v18c0 12-8 19-16 23-8-4-16-11-16-23z" fill="none" stroke="#F2DC94" stroke-width="4" stroke-linejoin="round"/><path d="M46 38v28M36 48h20" stroke="#ff99cc" stroke-width="4" stroke-linecap="round"/>' },
    hitelkiraly: { nev: "Hitelkirály", le: "Egy legalább 50 ES-es hitel 100% Leadva.", u: "ES", g: '<path d="M28 66 L26 40 L37 50 L46 32 L55 50 L66 40 L64 66 Z" fill="#F2DC94" stroke="#A47A1E" stroke-width="2.4" stroke-linejoin="round"/><circle cx="46" cy="55" r="4" fill="#ff5fae"/>' },
    szamlagyar: { nev: "Számlagyár", le: "3 általad ajánlott bankszámla, amit egy héten nyitottak, és mindhárom teljesült (Utókövetés).", g: '<rect x="28" y="42" width="36" height="26" rx="4" fill="none" stroke="#F2DC94" stroke-width="4"/><path d="M28 50h36" stroke="#F2DC94" stroke-width="4"/><path d="M34 36l12-7 12 7" fill="none" stroke="#ff99cc" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' },
    ajanlogep: { nev: "Ajánlógép", le: "5 általad adott lead elérte a 100% Leadvát.", g: '<circle cx="46" cy="36" r="6" fill="#ff99cc"/><circle cx="31" cy="64" r="6" fill="#F2DC94"/><circle cx="61" cy="64" r="6" fill="#F2DC94"/><path d="M43 41l-9 17M49 41l9 17M37 64h18" stroke="#F2DC94" stroke-width="3.4" stroke-linecap="round"/>' },
    utokoveto: { nev: "Utókövető", le: "10 jóváírás-ellenőrzés határidőn belül rögzítve (Leadek → Utókövetés).", g: '<circle cx="46" cy="52" r="18" fill="none" stroke="#F2DC94" stroke-width="4"/><path d="M37 52l6 6 12-13" fill="none" stroke="#ff99cc" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>' },
    reneszansz: { nev: "Reneszánsz", le: "3 különböző termékkör egy termelési hónapban (pl. hitel, megtakarítás, biztosítás).", g: '<circle cx="39" cy="46" r="11" fill="none" stroke="#F2DC94" stroke-width="3.6"/><circle cx="53" cy="46" r="11" fill="none" stroke="#ff99cc" stroke-width="3.6"/><circle cx="46" cy="59" r="11" fill="none" stroke="#8fc8ff" stroke-width="3.6"/>' },
    ezres: { nev: "Ezres klub", le: "1 000 ES egy negyedévben.", u: "ES", g: '<text x="46" y="63" text-anchor="middle" font-family="Bricolage Grotesque,Instrument Sans,system-ui" font-weight="800" font-size="28" fill="#F2DC94">1K</text><path d="M30 70h32" stroke="#ff99cc" stroke-width="3.4" stroke-linecap="round"/>' },
    farkasfalka: { nev: "Farkasfalka", le: "A csapatod megnyerte a heti kihívást, és te is leadtál azon a héten.", g: '<path d="M30 42 L35 27 L43 38 L49 38 L57 27 L62 42 L60 58 L46 72 L32 58 Z" fill="#F2DC94"/><circle cx="40" cy="49" r="2.6" fill="#001f3d"/><circle cx="52" cy="49" r="2.6" fill="#001f3d"/><path d="M42 60l4 4 4-4" fill="none" stroke="#001f3d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' }
  };
  var JEL_SOR = ["elso_ver", "szazas", "hattrick2", "lovag", "hitelkiraly", "szamlagyar", "ajanlogep", "utokoveto", "reneszansz", "ezres", "farkasfalka"];
  var uid = 0;
  function jelSvg(id, zarva) {
    var j = JEL[id] || JEL.elso_ver, n = "jg" + (++uid);
    var kulso = zarva ? "#33506e" : "url(#" + n + ")", glyph = zarva ? j.g.replace(/#(F2DC94|ff99cc|ff8a3d|8fc8ff|ff5fae|A47A1E|FFFCF4)/gi, "#6f8aa6") : j.g;
    return '<svg viewBox="0 0 92 104" aria-hidden="true"><defs><linearGradient id="' + n + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2DC94"/><stop offset=".5" stop-color="#D6B04C"/><stop offset="1" stop-color="#A47A1E"/></linearGradient></defs>' +
      '<polygon points="46,2 90,27 90,77 46,102 2,77 2,27" fill="' + kulso + '"/><polygon points="46,12 81,32 81,72 46,92 11,72 11,32" fill="' + (zarva ? "#0b2744" : "#001f3d") + '"/>' + glyph + "</svg>";
  }
  var KAT = { szamla: "bankszámla", hitel: "hitel", megtak: "megtakarítás", biztos: "biztosítás", egyeb: "egyéb" };

  /* ---------- Formázás ---------- */
  var HO = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."];
  var HOT = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];
  function fmt(n) { n = Math.round((+n || 0) * 10) / 10; var s = String(Math.abs(n)).split("."); return (n < 0 ? "−" : "") + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f") + (s[1] ? "," + s[1] : ""); }
  function napok(tol, ig, hosszu) {   // 'dec. 14–20.' / 'december 14–20.'
    var a = tol.split("-").map(Number), b = ig.split("-").map(Number), H = hosszu ? HOT : HO;
    return a[1] === b[1] ? H[a[1] - 1] + " " + a[2] + "–" + b[2] + "." : H[a[1] - 1] + " " + a[2] + ". – " + H[b[1] - 1] + " " + b[2] + ".";
  }
  function honapNev(m) { return HOT[(m % 100) - 1]; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- Kapcsoló ---------- */
  var DEMO = null;
  function demoBetolt() {
    if (window.JATEK_DEMO) return Promise.resolve(window.JATEK_DEMO);
    return new Promise(function (r) { var s = document.createElement("script"); s.src = "jatek-demo.js?v=1"; s.onload = function () { r(window.JATEK_DEMO || null); }; s.onerror = function () { r(null); }; document.head.appendChild(s); });
  }
  var ready = varCSK().then(function (c) {
    var admin = !!(c && c.user && (c.isAdmin || String(c.user).toLowerCase() === String(c.ADMIN || "").toLowerCase()));
    var o = { lathato: false, aktiv: false, elonezet: false, demo: false, cfg: {}, user: c && c.user, admin: admin, nev: c && c.name };
    if (!AKTIV || !c || !c.user) return o;
    return c.Fs.getDoc(c.Fs.doc(c.db, "config", "jatek")).then(function (s) { return s.exists() ? s.data() : {}; }).catch(function () { return {}; }).then(function (cfg) {
      o.cfg = cfg || {}; o.aktiv = o.cfg.aktiv === true;
      o.demo = admin && ss("csk_jatek_demo") === "1";
      o.elonezet = !o.aktiv && admin && (ls("csk_jatek") === "1" || o.demo);
      o.lathato = o.aktiv || o.elonezet || o.demo;
      if (!o.demo) return o;
      return demoBetolt().then(function (d) { DEMO = d; if (!d) o.demo = false; return o; });
    });
  });
  function olvas(path) {
    return ready.then(function (o) {
      if (!o.lathato) return null;
      var c = C(); return c.Fs.getDoc(c.Fs.doc.apply(null, [c.db].concat(path))).then(function (s) { return s.exists() ? s.data() : null; }).catch(function () { return null; });
    });
  }
  function demo(k) { return ready.then(function (o) { return o.demo && DEMO ? JSON.parse(JSON.stringify(DEMO[k] || null)) : undefined; }); }
  function vagy(k, path) { return demo(k).then(function (d) { return d !== undefined ? d : olvas(typeof path === "function" ? path() : path); }); }
  var PROF = null;
  function profil() { if (!PROF) PROF = vagy("profil", function () { return ["jatek", String(C().user).toLowerCase()]; }); return PROF; }
  function heti(w) {
    var var2 = qs.get("valtozat") === "sajat" ? "hetiSajat" : "heti";
    return demo(var2).then(function (d) { if (d !== undefined) return d; return (w ? Promise.resolve(w) : profil().then(function (p) { return p && p.heti; })).then(function (ww) { return ww ? olvas(["jatek", String(C().user).toLowerCase(), "heti", ww]) : null; }); });
  }
  function negyedev(q) {
    return demo("negyedev").then(function (d) { if (d !== undefined) return d; return (q ? Promise.resolve(q) : profil().then(function (p) { return p && p.wrapped; })).then(function (qq) { return qq ? olvas(["jatek", String(C().user).toLowerCase(), "negyedev", qq]) : null; }); });
  }
  function kihivas() { return vagy("kihivas", ["jatek_kozos", "kihivas"]); }
  function feed() { return vagy("feed", ["jatek_kozos", "feed"]); }

  /* ---------- Gratuláció (egy leadásra egyszer; naponta legfeljebb 20 innen) ---------- */
  function kudosLista() { try { return JSON.parse(ls("csk_jt_kudos") || "{}"); } catch (e) { return {}; } }
  function kudosKuldve(t) { return !!kudosLista()[t]; }
  function kudos(t, r) {
    r = r || "🔥";
    var L = kudosLista(), ma = new Date().toISOString().slice(0, 10), db = Object.keys(L).filter(function (k) { return L[k] === ma; }).length;
    if (L[t]) return Promise.resolve("mar");
    if (db >= 20) return Promise.resolve("limit");
    function jegyez() { L[t] = ma; var k = Object.keys(L); if (k.length > 400) k.slice(0, k.length - 400).forEach(function (x) { delete L[x]; }); ls("csk_jt_kudos", JSON.stringify(L)); try { window.cskNz && window.cskNz("jatek_kudos", r); } catch (e) {} }
    return ready.then(function (o) {
      if (!o.lathato) return "ki";
      if (o.demo) { jegyez(); return "ok"; }
      var c = C(), em = String(c.user).toLowerCase();
      return c.Fs.setDoc(c.Fs.doc(c.db, "jatek_kudos", t + "__" + em), { t: t, ki: em, r: r, at: c.Fs.serverTimestamp() }).then(function () { jegyez(); return "ok"; })
        .catch(function (e) { if (/permission|exists/i.test(String(e && (e.code || e.message)))) { jegyez(); return "mar"; } return "hiba"; });
    });
  }

  /* ---------- Stílus: fejléc-chip, ünneplő ablak ---------- */
  function css() {
    if (document.getElementById("csk-jt-css")) return;
    var s = document.createElement("style"); s.id = "csk-jt-css";
    s.textContent = ".csk-jt{display:inline-flex;align-items:center;gap:4px;height:36px;padding:0 11px;border-radius:999px;border:1px solid currentColor;color:inherit;text-decoration:none;font:700 14px/1 'Instrument Sans',system-ui,sans-serif;white-space:nowrap;box-sizing:border-box;position:relative;transition:transform .15s}" +
      ".csk-jt:hover{transform:translateY(-1px)}.csk-jt.uj::after{content:'';position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:#ff99cc;box-shadow:0 0 0 0 rgba(255,153,204,.7);animation:cskJtP 1.6s infinite}" +
      ".csk-jt.el{border-style:dashed}@keyframes cskJtP{to{box-shadow:0 0 0 10px rgba(255,153,204,0)}}" +
      "#csk-jt-ov{position:fixed;inset:0;z-index:100003;display:grid;place-items:center;padding:18px;background:rgba(0,12,26,.82);font-family:'Instrument Sans',system-ui,sans-serif;color:#FFFCF4;overflow:hidden}" +
      "#csk-jt-ov .bx{position:relative;width:100%;max-width:360px;text-align:center;background:radial-gradient(260px 200px at 100% 0,rgba(255,153,204,.45),transparent 70%),radial-gradient(260px 220px at 0 100%,rgba(214,176,76,.45),transparent 70%),#06284d;border:1.5px solid rgba(242,220,148,.5);border-radius:28px;padding:26px 20px 20px;box-shadow:0 30px 70px rgba(0,0,0,.5);animation:cskJtIn .6s cubic-bezier(.2,1.3,.4,1) both}" +
      "#csk-jt-ov .k{font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#ff99cc}#csk-jt-ov h2{font:800 30px/1.05 'Bricolage Grotesque','Instrument Sans',system-ui;margin:6px 0 6px;letter-spacing:-.01em}" +
      "#csk-jt-ov p{margin:0 0 16px;color:#cfe0f1;line-height:1.4}#csk-jt-ov .hx{width:128px;height:146px;margin:6px auto 12px;animation:cskJtPop .9s cubic-bezier(.3,1.6,.5,1) .15s both;position:relative}#csk-jt-ov .hx svg{width:100%;height:100%}" +
      "#csk-jt-ov .hx::after{content:'';position:absolute;inset:0;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.75) 50%,transparent 65%);background-size:250% 100%;animation:cskJtSh 2.2s 1s infinite}" +
      "#csk-jt-ov .rk{font:800 64px/1 'Bricolage Grotesque','Instrument Sans',system-ui;color:#F2DC94;margin:8px 0 4px;animation:cskJtPop .9s cubic-bezier(.3,1.6,.5,1) .15s both}#csk-jt-ov .rk small{font-size:26px;color:#ff99cc}" +
      "#csk-jt-ov .gb{display:flex;flex-direction:column;gap:8px}#csk-jt-ov button,#csk-jt-ov a.b{font:inherit;font-weight:700;font-size:16px;border:0;border-radius:999px;padding:13px;cursor:pointer;background:#ff99cc;color:#001f3d;text-decoration:none;display:block}" +
      "#csk-jt-ov button.s{background:rgba(255,255,255,.1);color:#FFFCF4}#csk-jt-ov .cf{position:absolute;inset:0;pointer-events:none}#csk-jt-ov .cf i{position:absolute;top:-20px;width:8px;height:14px;border-radius:2px;animation:cskJtF 3s linear var(--d) infinite}" +
      "@keyframes cskJtIn{from{opacity:0;transform:translateY(40px) scale(.9)}}@keyframes cskJtPop{from{opacity:0;transform:scale(.3) rotate(-8deg)}}@keyframes cskJtSh{from{background-position:120% 0}to{background-position:-120% 0}}" +
      "@keyframes cskJtF{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(110vh) rotate(720deg)}}@media (prefers-reduced-motion:reduce){#csk-jt-ov *{animation:none!important}}";
    document.head.appendChild(s);
  }
  function konfetti(host, n) {
    var c = document.createElement("div"); c.className = "cf"; var col = ["#ff99cc", "#F2DC94", "#D6B04C", "#7ef0c6", "#FFFCF4", "#8fc8ff"];
    for (var k = 0; k < (n || 34); k++) { var i = document.createElement("i"); i.style.left = (Math.random() * 100) + "%"; i.style.background = col[k % col.length]; i.style.setProperty("--d", (Math.random() * 2.6).toFixed(2) + "s"); c.appendChild(i); }
    host.appendChild(c); return c;
  }
  // Ünneplő ablak: új jelvény(ek) vagy új rekord – egyszer jelenik meg (localStorage), legfeljebb 7 napos eseményről
  function unnep(t) {
    css(); var old = document.getElementById("csk-jt-ov"); if (old) old.remove();
    var o = document.createElement("div"); o.id = "csk-jt-ov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
    var bx = document.createElement("div"); bx.className = "bx"; o.appendChild(bx); konfetti(o);
    if (t.jel) {
      var j = JEL[t.jel] || {};
      bx.innerHTML = '<div class="k">' + (t.tobb ? "Új jelvények (" + t.tobb + ")" : "Új jelvény") + '</div><div class="hx">' + jelSvg(t.jel) + '</div><h2>' + esc(j.nev) + "</h2><p>" + esc(j.le) + " Megvan!</p>";
    } else {
      bx.innerHTML = '<div class="k">Új egyéni rekord</div><div class="rk">' + fmt(t.es) + '<small> ES</small></div><h2>' + esc(t.cim) + "</h2><p>" + esc(t.le) + "</p>";
    }
    var gb = document.createElement("div"); gb.className = "gb";
    var a = document.createElement("a"); a.className = "b"; a.href = t.jel ? "jatek.html#jelvenyek" : "jatek.html#rekordok"; a.textContent = t.jel ? "Megnézem a jelvényfalam" : "Megnézem a rekordjaim";
    var x = document.createElement("button"); x.type = "button"; x.className = "s"; x.textContent = "Szuper, köszi!";
    gb.appendChild(a); gb.appendChild(x); bx.appendChild(gb);
    function zar() { o.remove(); document.removeEventListener("keydown", ek); }
    function ek(e) { if (e.key === "Escape") zar(); }
    x.onclick = zar; o.addEventListener("click", function (e) { if (e.target === o) zar(); }); document.addEventListener("keydown", ek);
    document.body.appendChild(o); setTimeout(function () { try { x.focus(); } catch (e) {} }, 60);
    return o;
  }
  function ujdonsagok(p) {   // a még nem látott (és nem az alapállásból jövő) jelvények és rekordok, max 7 napos
    var latott = ls("csk_jt_latott"), hatar = new Date(Date.now() - 7 * 864e5).toISOString(), out = [];
    if (!latott) { ls("csk_jt_latott", new Date().toISOString()); if (!qs.has("jatek")) return out; latott = hatar; }   // első látogatás: nem zúdítunk rá mindent
    var jel = Object.keys(p.jelveny || {}).filter(function (id) { var a = p.jelveny[id]; return !a.b && a.at > latott && a.at > hatar; });
    if (jel.length) out.push({ jel: jel[0], tobb: jel.length > 1 ? jel.length : 0 });
    var u = (p.rekord || {}).uzlet; if (u && u.at && u.at > latott && u.at > hatar && u.elozo > 0) out.push({ es: u.es, cim: "A legnagyobb üzleted!", le: "Eddigi csúcsod " + fmt(u.elozo) + " ES volt. Ez " + (KAT[u.kat] || "üzlet") + " – szép munka!" });
    return out;
  }
  function latta() { ls("csk_jt_latott", new Date().toISOString()); }

  /* ---------- Fejléc: sorozat-chip a csengő mellett ---------- */
  function chip(o, p) {
    var u = document.querySelector(".csk-u"); if (!u || u.querySelector(".csk-jt")) return;
    css();
    var a = document.createElement("a"), cur = p ? (p.sorozat || {}).cur || 0 : 0, ujHeti = p && p.heti && ls("csk_jt_heti") !== p.heti;
    a.className = "csk-jt" + (ujHeti ? " uj" : "") + (o.elonezet || o.demo ? " el" : "");
    a.href = ujHeti ? "heti.html" + (o.demo ? "?jatek=demo" : "") : "jatek.html";
    a.title = ujHeti ? "Megjött a heti összefoglalód" : "Sorozat és jelvények" + (o.elonezet || o.demo ? " (előnézet – csak te látod)" : "");
    a.setAttribute("aria-label", ujHeti ? "Új heti összefoglaló" : cur + " hetes sorozat – játék");
    a.textContent = (ujHeti ? "🎁 " : "🔥 ") + cur;
    var bell = u.querySelector(".csk-bell"), out = u.querySelector("button:last-of-type");
    u.insertBefore(a, bell || out || null);
  }
  function inditas() {
    if (self !== top) return;
    ready.then(function (o) {
      if (!o.lathato) return;
      var oldal = (location.pathname.split("/").pop() || "index.html");
      profil().then(function (p) {
        var n = 0; (function var3() { if (document.querySelector(".csk-u")) chip(o, p); else if (n++ < 40) setTimeout(var3, 250); })();
        if (!p || oldal === "heti.html") return;
        var u = ujdonsagok(p); if (u.length) { unnep(u[0]); latta(); }
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inditas); else inditas();

  window.cskJatek = { ready: ready, profil: profil, heti: heti, negyedev: negyedev, kihivas: kihivas, feed: feed, kudos: kudos, kudosKuldve: kudosKuldve,
    JEL: JEL, JEL_SOR: JEL_SOR, jelSvg: jelSvg, KAT: KAT, fmt: fmt, napok: napok, honapNev: honapNev, esc: esc, unnep: unnep, konfetti: konfetti, css: css,
    hetiLatta: function (w) { if (w) ls("csk_jt_heti", w); } };
})();
