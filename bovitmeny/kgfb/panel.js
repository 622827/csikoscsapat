/* A bővítmény kis panelje a számoló lapján (árnyék-DOM). Csak mezőneveket ír ki, ügyféladatot soha. */
var KGFB_PANEL = (function () {
  "use strict";
  var gazda = null, R = {}, fn = {};
  var CSS = ":host{all:initial}*{box-sizing:border-box}.p{position:fixed;left:16px;bottom:16px;max-height:calc(100vh - 32px);overflow:auto;z-index:2147483000;width:340px;max-width:calc(100vw - 24px);background:#fffefa;color:#0b2340;border:1px solid #978d75;border-top:3px solid #b8923a;border-radius:2px;box-shadow:0 18px 50px -20px rgba(0,10,25,.6);font:500 14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;padding:14px 16px}" +
    ".f{font-size:11px;font-weight:650;letter-spacing:.12em;text-transform:uppercase;color:#7a5a12;margin:0 0 6px}h2{font-size:17px;line-height:1.25;margin:0 0 4px;font-weight:700}p{margin:0}.r{color:#566178;min-height:40px}.s{height:4px;background:#e4dcc9;margin:10px 0}.s i{display:block;height:100%;width:0;background:#b8923a;transition:width .25s}" +
    ".p[data-h=bf]{bottom:auto;top:16px}.p[data-h=jf]{bottom:auto;top:16px;left:auto;right:16px}.p[data-h=kicsi] :is(ul,.r,.s){display:none}ul{margin:0 0 10px;padding:0 0 0 18px;max-height:min(230px,30vh);overflow:auto}li{margin:3px 0}ul:empty{display:none}ul.ket{display:grid;grid-template-columns:1fr 1fr;column-gap:22px;overflow-wrap:anywhere}.p.szeles{width:392px}.g{display:flex;gap:8px;min-height:44px}button{flex:1;font:inherit;font-weight:650;min-height:44px;border:1px solid #978d75;border-radius:2px;background:transparent;color:inherit;cursor:pointer}button.pri{background:#0b2340;color:#f8efd4;border-color:#0b2340}button:focus-visible{outline:2px solid #7a5a12;outline-offset:2px}button[hidden]{display:none}" +
    ".p.baj{border-top-color:#8e2b25}.p.baj h2{color:#8e2b25}.p.jo{border-top-color:#2b6650}@media (prefers-reduced-motion:reduce){.s i{transition:none}}" +
    "@media (prefers-color-scheme:dark){.p{background:#062a4e;color:#f4eedf;border-color:#5d7ea5;border-top-color:#d6b04c}.f{color:#e3c67c}.r{color:#a3b5cd}.s{background:#1d426b}.s i{background:#d6b04c}button{border-color:#5d7ea5}button.pri{background:#d6b04c;color:#001f3d;border-color:#d6b04c}.p.baj{border-top-color:#f2a79b}.p.baj h2{color:#f2a79b}.p.jo{border-top-color:#93d2b7}}";
  function uj(n, o, sz) { var e = document.createElement(n); for (var k in (o || {})) e.setAttribute(k, o[k]); if (sz) e.textContent = sz; return e; }
  function gomb(nev, sz, pri) { var b = uj("button", { type: "button", "data-g": nev }, sz); if (pri) b.className = "pri"; b.addEventListener("click", function (e) { if (e.isTrusted && fn[nev]) fn[nev](); }); return b; }   // csak valódi kattintásra
  /* A kepkocka.js üteme: csak amíg itt fut a munkánk, csak rejtett lapon, és soha nem nyitott „Biztonsági ellenőrzés” mellett (ott minden áll, amíg ember nem jön). A percre lassított lapidőzítő helyett a háttérfolyamat mér. */
  var fut = false, utemez = false, biztNez = 0, bizt = false;
  function utem() {
    if (!fut || utemez || !document.hidden) return; utemez = true;
    KGFB_VED.alszik(bizt ? 500 : 16).then(function () {
      utemez = false; if (!fut || !document.hidden) return; if (Date.now() - biztNez > 150) { bizt = !!KGFB_VED.biztonsagi(); biztNez = Date.now(); } if (bizt) return utem(); window.dispatchEvent(new Event("kgfb-kep"));
    });
  }
  window.addEventListener("kgfb-kep-ker", utem);
  function futas(be) { var volt_ = fut; fut = be; if (be && !volt_) { utemez = false; utem(); } }   // az indulás előtt felgyűlt kéréseket is elindítja
  document.addEventListener("visibilitychange", function () { if (document.hidden) utem(); });
  function nyit(kezelok) {
    fn = kezelok; futas(true); if (gazda) return;
    gazda = uj("kgfb-panel"); var s = gazda.attachShadow({ mode: "open" }), st = uj("style"); st.textContent = CSS;
    R.p = uj("section", { "class": "p", role: "region", "aria-label": "KGFB kitöltő" });
    R.h = uj("h2"); R.r = uj("p", { "class": "r" }); R.i = uj("i"); R.l = uj("ul"); var elo = uj("div", { role: "status", "aria-live": "polite" }), sav = uj("div", { "class": "s", "aria-hidden": "true" }), g = uj("div", { "class": "g" });
    R.sz = gomb("szunet", "Szünet"); R.fo = gomb("folytat", "Folytatás", true); R.le = gomb("leallit", "Leállítás"); R.be = gomb("bezar", "Bezárás");
    elo.append(R.h, R.r); sav.append(R.i); g.append(R.fo, R.sz, R.le, R.be); R.p.append(uj("p", { "class": "f" }, "KGFB kitöltő"), elo, sav, R.l, g); s.append(st, R.p); document.documentElement.appendChild(gazda); clearInterval(ora); ora = setInterval(helyez, 300);
  }
  /* mod: fut | var (emberre vár) | allj (folytatható megállás) | kezi (innen kézzel, csak Leállítás) | vege */
  function kuld(t, o) { try { chrome.runtime.sendMessage(Object.assign({ t: t }, o)).catch(function () {}); } catch (e) { /* frissített bővítmény régi lapon */ } }
  /* Ugyanez az állapot megy a csikoscsapat.hu-ra is (ügyféladat ebben sincs). hiv: itt, a számolóban kell tenni valamit, ezért értesítést kérünk */
  var volt = "", hivas = "", kuldve = 0;
  function hirdet(o) {
    var k = [o.mod, o.cim].join("|"), s = k + "|" + (o.szoveg || ""), h = o === KGFB_VED.BIZT ? "biztonsagi" : o.hiv ? "eloterbe" : "";
    if (o.mod !== "vege" && s !== volt && (volt.indexOf(k) !== 0 || Date.now() - kuldve > 900)) { volt = s; kuldve = Date.now(); kuld("allas", { cim: o.cim, szoveg: o.szoveg || "", mod: o.mod }); }
    if (h !== hivas) { if (hivas) kuld("ertesit", { mi: hivas, vege: true }); hivas = h; if (h) kuld("ertesit", { mi: h }); }
  }
  function mutat(o) {
    if (!gazda) return; if (o.mod === "vege") futas(false); hirdet(o);
    R.p.className = "p" + (o.mod === "allj" || o.baj ? " baj" : o.jo ? " jo" : "") + (o.oszlop ? " szeles" : ""); if (R.h.textContent !== o.cim) R.h.textContent = o.cim; if (R.r.textContent !== (o.szoveg || "")) R.r.textContent = o.szoveg || "";
    if (o.arany != null) R.i.style.width = Math.round(100 * Math.min(1, o.arany)) + "%";
    R.l.textContent = ""; R.l.className = o.oszlop ? "ket" : ""; (o.lista || []).slice(0, 40).forEach(function (x) { R.l.appendChild(uj("li", null, x)); });
    R.sz.hidden = !(o.mod === "fut" || o.mod === "var"); R.fo.hidden = o.mod !== "allj"; R.fo.textContent = o.gomb || "Folytatás"; R.le.hidden = o.mod === "vege"; R.be.hidden = o.mod !== "vege"; helyez();
  }
  /* Alapból bal lent (jobb lent a számoló „Választott biztosítások” doboza és a csevegő van). Ha ott a számoló egyik gombját takarná, odébb áll. */
  var GOMBOK = /^(tovább|később folytatom|megkötöm|nem kötöm meg|elfogadom|mégse|rendben|ajánlatot teszek)$/, ora = 0;
  function takar() {
    var p = R.p.getBoundingClientRect();
    return [].some.call(document.querySelectorAll("button, [role=button]"), function (b) { if (!GOMBOK.test((b.innerText || "").replace(/\s+/g, " ").trim().toLowerCase())) return false; var r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left < p.right + 6 && r.right > p.left - 6 && r.top < p.bottom + 6 && r.bottom > p.top - 6; });
  }
  var szabad = 0;
  function helyez() {
    if (!gazda) return; var most = R.p.getAttribute("data-h") || "bl";
    if (!takar()) {   // ha bal lent már tartósan szabad, visszaáll a helyére (nem ugrál, és nem megy el az egér alól)
      if (most === "bl") return; R.p.setAttribute("data-h", "bl"); szabad = takar() || R.p.matches(":hover") ? 0 : szabad + 1; if (szabad < 7) R.p.setAttribute("data-h", most); else szabad = 0; return;
    }
    szabad = 0; for (var h = ["bl", "bf", "jf", "kicsi"], i = 0; i < h.length; i++) { R.p.setAttribute("data-h", h[i]); if (!takar()) return; }
  }
  function zar() { futas(false); clearInterval(ora); if (gazda) gazda.remove(); gazda = null; }
  return { nyit: nyit, mutat: mutat, zar: zar };
})();
