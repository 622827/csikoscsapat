/* KGFB asszisztens – a számoló kérdéseinek és a nyilatkozatoknak a kirajzolása. Leírás: docs/claude/kgfb.md („Kérdések az oldalon”)
   Csak rajzol és olvas: nem ment, nem küld. Minden szöveg textContent-tel kerül ki. A bankadat csak a beviteli mezőben él, ürít() után nincs meg.
   epit(kerdes, valtozott) → { el, hatra(): hány eldöntetlen, valasz(): a bővítménynek, megjegyez(): az ügyhöz menthető válaszok, ertekek(): az űrlap mezőibe kerülő értékek, urit() } */
(function () {
  "use strict";
  var K = window.KGFB, sor = 0;
  function uj(n, o, gy) { var e = document.createElement(n); Object.keys(o || {}).forEach(function (k) { var v = o[k]; if (v == null || v === false) return; if (k === "txt") e.textContent = v; else if (k === "cls") e.className = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }); [].concat(gy || []).forEach(function (x) { if (x) e.append(x); }); return e; }
  function ft(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0") + " Ft/év"; }
  function valto(cimke, l, fn) { var nev = "kq" + ++sor; return uj("div", { cls: "kg-val", role: "radiogroup", "aria-label": cimke }, l.map(function (x) { return uj("label", {}, [uj("input", { type: "radio", name: nev, "data-nz": "-", onchange: function () { fn(x[0]); } }), uj("span", { txt: x[1] })]); })); }
  function pipa(sz, fn, nagy) { return uj("label", { cls: nagy ? "kg-hozz" : "chk kg-kpipa" }, [uj("input", { type: "checkbox", "data-nz": "-", onchange: function (e) { fn(e.target.checked); } }), uj("span", { txt: sz })]); }
  /* katalógusmező vagy szabad szöveg; fn(érték): tiszta érték, "" = üres, null = hibás */
  function mezo(cimke, m, opciok, fn, ures) {
    var h = uj("span", { cls: "hint err", role: "status" }), be, l = opciok ? opciok.map(function (x) { return [x, x]; }) : m && m.opciok ? m.opciok.map(function (x) { return [x.ertek, x.cimke]; }) : null;
    if (l) be = uj("select", { "aria-label": cimke, "data-nz": "-", onchange: function () { fn(be.value); } }, [uj("option", { value: "", txt: ures || "Válassz…" })].concat(l.map(function (x) { return uj("option", { value: x[0], txt: x[1] }); })));
    else {
      be = uj("input", { type: "text", "aria-label": cimke, autocomplete: "off", spellcheck: "false", maxlength: 200, placeholder: ures || (m && m.tipus === "datum" ? "éééé.hh.nn." : null), "data-nz": "-" });
      var nez = function (veg) { var v = m ? K.normal(m.id, be.value) : K.szoveg(be.value), b = !v ? "" : m ? K.hiba(m.id, v) : /[<>]/.test(v) ? "Nem megengedett karakter." : ""; h.textContent = veg ? b : ""; if (veg && b) be.setAttribute("aria-invalid", "true"); else be.removeAttribute("aria-invalid"); if (veg && v && !b && m && m.tipus === "datum") be.value = K.pontos(v); fn(b ? null : v); };
      be.addEventListener("input", function () { nez(false); }); be.addEventListener("change", function () { nez(true); });
    }
    return { el: uj("div", { cls: "kg-kmezo" }, [be, l ? null : h]), be: be };
  }
  /* Nyilatkozatok: a jelölten kötelezők közös pipával, a bizonytalanok és a reklámjellegűek egyenként igen / nem, alapérték nélkül; a választhatók külön, üresen */
  function nyil(lista, valt) {
    var d = uj("div", { cls: "kg-nyil" }), kell = lista.filter(K.nyilMagatol), elf = !kell.length, igen = {};
    if (kell.length) { d.append(uj("ol", {}, kell.map(function (x) { return uj("li", { txt: x.szoveg }); })), pipa(kell.length > 1 ? "Ezt a " + kell.length + " kötelező nyilatkozatot elfogadom." : "Ezt a kötelező nyilatkozatot elfogadom.", function (v) { elf = v; valt(); }, true)); }
    lista.forEach(function (x, i) { if (!K.nyilDont(x)) return; d.append(uj("div", { cls: "kg-ny1" }, [uj("p", { txt: x.szoveg }), uj("small", { txt: x.kell === null ? "A számoló nem jelöli, hogy kötelező-e." : "A számoló kötelezőnek írja, de reklámról vagy adatátadásról szól, ezért külön döntesz." }), valto(x.szoveg, [[true, "Igen"], [false, "Nem"]], function (v) { igen[i] = v; valt(); })])); });
    var va = lista.filter(function (x) { return x.kell === false; }); if (va.length) d.append(uj("p", { cls: "kg-kis", txt: "Választható, csak ha kéred" })); lista.forEach(function (x, i) { if (x.kell === false) d.append(pipa(x.szoveg, function (v) { igen[i] = v; valt(); })); });
    return { el: d, hatra: function () { return (elf ? 0 : 1) + lista.filter(function (x, i) { return K.nyilDont(x) && igen[i] === undefined; }).length; },
      valasz: function () { var r = { igen: [], nem: [] }; lista.forEach(function (x, i) { if (K.nyilMagatol(x) || igen[i] === true) r.igen.push(i); else if (igen[i] === false && K.nyilDont(x)) r.nem.push(i); }); return r; } };
  }
  function egy(q, valt, szamolohoz) {
    var v = null, m = q.id ? K.TERKEP[q.id] : null, d = uj("div", { cls: "kg-kerdes" }, [uj("b", { txt: q.cimke }), uj("p", { cls: "meta", txt: q.megj ? q.megj.charAt(0).toUpperCase() + q.megj.slice(1) + "." : "" })]), r = { el: d, hatra: function () { return v ? 0 : 1; }, valasz: function () { return v; }, megj: function () { return []; }, ertek: function () { return {}; }, urit: function () {} };
    function be(x) { v = x; valt(); } function jegy(k, lattuk, e) { return { k: k, lattuk: lattuk || "", v: e }; }
    if (!q.megj) d.lastChild.remove();
    if (q.tipus === "eltero") {
      d.append(valto(q.cimke, [["marad", "Marad a számolóé: " + (q.most || "üres")], ["mienk", "A miénk: " + q.mienk]], function (x) { be(x === "marad" ? { marad: true } : { mienk: true }); })); r.megj = function () { return [jegy(q.k, q.most, v.marad ? "" : q.mienk)]; };
    } else if (q.tipus === "ertek" || q.tipus === "bank") {
      var bank = q.tipus === "bank", ert = "", kezi = false, mz = mezo(q.cimke, m, q.opciok, function (x) { ert = x; kezi = false; ki.querySelector("input").checked = false; be(x ? { v: x } : null); }), ki = pipa(q.kihagyhato ? "Üresen hagyom" : "Beírtam kézzel a számolóban", function (x) { kezi = x; be(x ? { kesz: true } : ert ? { v: ert } : null); });
      if (q.most && !bank) d.append(uj("p", { cls: "meta", txt: "Most a számolóban: " + q.most + (q.mienk && q.mienk !== q.most ? " · nálunk: " + q.mienk : "") })); else if (q.mienk && !bank) d.append(uj("p", { cls: "meta", txt: "Nálunk: " + q.mienk }));
      if (bank) d.append(uj("p", { cls: "meta", txt: "Csak a számolóba írjuk be. Nem mentjük el, nem megy a mi rendszerünkbe és a mesterséges intelligenciához sem." }));
      d.append(mz.el, ki); if (bank) { mz.be.type = "password"; mz.be.setAttribute("autocomplete", "off"); d.insertBefore(pipa("Mutasd, amit írok", function (x) { mz.be.type = x ? "text" : "password"; }), ki); }
      r.urit = function () { mz.be.value = ""; ert = ""; if (bank) v = null; }; if (!bank) { r.megj = function () { return v.v ? [jegy(q.k, q.most, v.v)] : []; }; r.ertek = function () { var o = {}; if (q.id && !q.opciok && v.v) o[q.id] = v.v; return o; }; }
    } else if (q.tipus === "maradek") {
      d.append(valto(q.cimke, [["kihagy", "Elhagyom"], ["ajto", "Ajtóhoz írom"], ["epulet", "Épülethez írom"], ["lepcsohaz", "Lépcsőházhoz írom"]], function (x) { be({ v: x }); })); r.megj = function () { return [jegy(q.k, q.most, v.v)]; };
    } else if (q.tipus === "nyil") {
      var ny = nyil(q.lista, valt); d.append(ny.el); r.hatra = ny.hatra; r.valasz = ny.valasz;
    } else if (q.tipus === "atnez") {
      var uj_ = {}, kesz = false, rossz = {};
      d.append(uj("p", { cls: "meta", txt: "Ezeket a számoló tavalyról tudja. Ami változott, írd át; a többihez ne nyúlj." }), uj("div", { cls: "kg-atnez" }, q.sorok.map(function (s) { return uj("div", {}, [uj("span", { cls: "kg-kis", txt: s.cimke })].concat(s.mezok.length ? s.mezok.map(function (x) { var mm = K.TERKEP[x.id], c = s.mezok.length > 1 ? mm.cimke : s.cimke; return uj("div", { cls: "kg-at1" }, [uj("span", {}, [s.mezok.length > 1 ? uj("small", { txt: mm.cimke }) : null, uj("b", { txt: x.most || "üres" })]), mezo(c + ", új érték", mm, null, function (e) { rossz[x.id] = e === null; if (e) uj_[x.id] = e; else delete uj_[x.id]; valt(); }, "Nem változott").el]); }) : uj("span", { cls: "meta", txt: "Ezt nem látom a számoló lapján." }))); })), pipa("Átnéztem. Amit nem írtam át, az most is igaz.", function (x) { kesz = x; valt(); }, true));
      r.hatra = function () { return kesz && !Object.keys(rossz).some(function (k) { return rossz[k]; }) ? 0 : 1; }; r.valasz = function () { return { kesz: true, valt: uj_ }; }; r.ertek = function () { return uj_; };
      r.megj = function () { var most = {}; q.sorok.forEach(function (s) { s.mezok.forEach(function (x) { most[x.id] = x.most; }); }); return Object.keys(uj_).map(function (id) { return jegy("id|" + id, most[id], uj_[id]); }).concat(jegy("atnez", q.jel, "ok")); };
    } else if (q.tipus === "assz") {
      if (q.mienk) d.append(uj("p", { cls: "meta", txt: "Nálunk beállítva: " + q.mienk })); d.append(valto(q.cimke, [[null, "Nem kérek"]].concat(q.lista.map(function (x) { return [x, x.nev + ", " + ft(x.ar)]; })), function (x) { be(x ? { nev: x.nev, ar: x.ar } : { v: "nem" }); }));
    } else if (q.tipus === "bonusz") {
      d.append(uj("p", { cls: "meta", txt: "A számoló szerint az évforduló után: " + q.most + ". Kármentesen ennek " + q.varhato + "-nek kellene lennie, mert a most futó fokozat " + q.futo + "." }), valto(q.cimke, [["jo", "A számolóé jó (" + q.most + "), mehet tovább"], ["allj", "Nem jó, állj meg, javítom"]], function (x) { be({ v: x }); })); r.megj = function () { return v.v === "jo" ? [jegy("bonusz", q.jel, "jo")] : []; };
    } else if (q.tipus === "bizt") {
      if (q.bonusz) d.append(uj("p", { cls: "meta", txt: "Bónusz az évforduló után: " + q.bonusz }));
      d.append(valto(q.cimke, q.lista.map(function (x) { return [x, x.biztosito + ", " + ft(x.dij)]; }), function (x) { be({ biztosito: x.biztosito, dij: x.dij }); })); d.lastChild.classList.add("oszlop"); if (q.rejtve) d.append(uj("p", { cls: "meta", txt: q.rejtve + " ajánlatot nem tudtam kiolvasni. Azt a számolóban látod." }));
    } else d.append(uj("div", { cls: "kg-gombok" }, uj("button", { type: "button", txt: "Megnyitom a számolót", onclick: szamolohoz })), pipa("Megcsináltam a számolóban", function (x) { be(x ? { kesz: true } : null); }, true));
    return r;
  }
  function epit(kerdes, valt, szamolohoz) {
    var l = kerdes.lista.map(function (q) { return egy(q, valt, szamolohoz); });
    return { el: uj("div", {}, l.map(function (x) { return x.el; })), db: l.length, hatra: function () { return l.reduce(function (n, x) { return n + x.hatra(); }, 0); }, valasz: function () { return l.map(function (x) { return x.valasz(); }); },
      megjegyez: function () { return [].concat.apply([], l.map(function (x) { return x.megj(); })).filter(function (x) { return !!K.valaszokTiszta([x]); }); }, ertekek: function () { return Object.assign.apply(null, [{}].concat(l.map(function (x) { return x.ertek(); }))); }, urit: function () { l.forEach(function (x) { x.urit(); }); } };
  }
  window.KGFB_KERDES = { epit: epit, nyil: nyil, valto: valto, uj: uj };
})();
