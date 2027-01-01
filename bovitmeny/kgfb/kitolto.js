/* Kitöltő: végigmegy a számoló lapjain. Kattintani csak a KGFB_VED.kattint tud (vedelem.js); itt csak mezőérték-írás és várakozás van.
   Hálózatot, tárat, konzolt nem használ. Az adat ennek a lapnak a memóriájában él, megálláskor és a Nyilatkozatok lapon azonnal törlődik. */
(function () {
  "use strict";
  if (globalThis.KGFB_FUT) return; globalThis.KGFB_FUT = true;   // egy lapon csak egyszer
  if (window !== window.top || (location.origin !== KGFB.CEL_HOST && location.origin !== KGFB.LINK_HOST)) return;
  var V = KGFB_VED, P = KGFB_PANEL, norm = V.norm;
  var VEGE_UT = { Nyilatkozatok: 1, Ajanlat: 1 }, ISMERT_UT = { Alapadatok: 1, Dijak: 1, AjanlatAdatok: 1, Nyilatkozatok: 1, Ajanlat: 1 };
  var IDO = { lap: 60000, ut: 30000, tovabb: 45000, menu: 5000, opcio: 10000, dijak: 60000, lepes: 300000 };
  var el = false, szunet = false, adat = null, terv = [], assz = "", lejar = 0, folytat = null, allapotKep = null, ora = 0;
  var allapot = {};   // "lépés|felirat" → { proba, kesz, sajat (amit mi írtunk), elfogadva }
  var embere = new WeakSet(), dolgozom = null, csempeKesz = false, igennemKesz = false, asszKesz = false, fokozat = 0, link = false;   // link: évfordulós link, előre kitöltött lap: ami nem üres, ahhoz SOHA nem nyúlunk

  /* átirányítás közben a háttér még a régi címet láthatja, vagy épp ébred: párszor újrakérdezzük */
  (function ker(n) { return chrome.runtime.sendMessage({ t: "munka" }).catch(function () { return null; }).then(function (m) { return m || n < 1 ? m : new Promise(function (r) { setTimeout(r, 700); }).then(function () { return ker(n - 1); }); }); })(4).then(function (m) {
    if (m && m.veg) return KGFB_VEG.indul(m);   // 3. fokozat, a Nyilatkozatok lap újratöltve
    var cs = m && KGFB.csomagEllenoriz(m.csomag, true); if (!cs || (cs.mod === "link") !== (location.origin === KGFB.LINK_HOST)) return;
    fokozat = V.fokozat(cs.fokozat); link = cs.mod === "link"; if (link) csempeKesz = igennemKesz = true;   // előre kitöltött lap: csempét, évforduló-kérdést nem kattintunk
    adat = cs.adat; assz = cs.asszisztencia; terv = KGFB.terv(adat); lejar = m.lejar; el = true;
    P.nyit({ szunet: function () { szunet = true; mutat(allapotKep); }, folytat: function () { szunet = false; if (folytat) { var f = folytat; folytat = null; f(); } else mutat(allapotKep); }, leallit: function () { vege("Leállítva", "Az adatokat töröltem a bővítményből. Amit már beírt, az a lapon maradt."); }, bezar: P.zar });
    ora = setInterval(figyel, 200); window.addEventListener("hashchange", figyel); window.addEventListener("popstate", figyel);
    ["input", "mousedown", "keydown"].forEach(function (n) { document.addEventListener(n, emberi, true); });
    if (fokozat === 3) document.addEventListener("click", gyujto, true);
    fo().catch(function (e) { if (el) vege("Megálltam", e && e.tiltott ? "Olyan elemhez értem, amelyhez nem nyúlhatok. Innen kézzel folytasd." : "Váratlan hiba történt. Innen kézzel folytasd.", true); });
  }, function () {});

  /* ---------- 3. fokozat: az összesítő darabjait útközben, a számoló lapjairól olvassuk, abban a pillanatban, amikor valaki (te vagy a bővítmény) továbblép ---------- */
  function kuldG(mi, a) { try { chrome.runtime.sendMessage({ t: "gyujt", mi: mi, a: a }).catch(function () {}); } catch (e) {} }
  function lapErtek() { var c = [].map.call(arguments, norm), j = mezok().filter(function (m) { return c.indexOf(m.felirat) >= 0; }); return j.length === 1 ? ertek(j[0]) : ""; }   // több felirat: a lapok eltérően nevezik ugyanazt
  function gyujto(e) {
    if (!el || fokozat !== 3 || !e.target || !e.target.closest) return; var bzt = V.biztonsagi(); if (bzt && bzt.contains(e.target)) return; var b = e.target.closest("button, [role=button], a"), s = b ? norm(V.txt(b)) : "", u = V.utvonal(); if (!b || b.closest("kgfb-panel")) return;
    if (s === "tovább" && u === "Alapadatok" && lepes() === "C") kuldG("c", { nev: lapErtek("Neve", "Név"), rendszam: lapErtek("Rendszám"), irsz: lapErtek("Irányítószám"), telepules: lapErtek("Település", "Város") });
    if (s === "tovább" && u === "AjanlatAdatok") {
      var tol = lapErtek("Házszám -tól"), ig = lapErtek("Házszám -ig"), h = terv.filter(function (x) { return x.id === "hazszam_tol"; })[0];
      kuldG("e", { tid: V.tid(), nev: lapErtek("Név", "Neve"), rendszam: lapErtek("Rendszám") || lapErtek("Aktuálisan üzemeltett gépjármű rendszáma"), irsz: lapErtek("Irányítószám"), telepules: lapErtek("Város", "Település"), utca: lapErtek("Közterület neve"), hazszam: tol ? tol + (ig ? "–" + ig : "") + (h && h.maradek ? " (megadva: " + h.mutat + ")" : "") : "", tobbi: [["Épület", "épület"], ["Lépcsőház", "lépcsőház"], ["Emelet", "emelet"], ["Ajtó", "ajtó"]].map(function (x) { var v = lapErtek(x[0]); return v ? x[1] + ": " + v : ""; }).filter(Boolean).join(", ") });
    }
    if (u === "Dijak" && !b.closest(".v-dialog, [role=dialog]")) { if (s === "kiválasztom") kuldG("v", null); if (s === "megkötöm") { var v = KGFB_VEG.valasztas(b); kuldG("v", v && { tid: V.tid(), biztosito: v.biztosito, dij: v.dij, kezdet: lapErtek("KGFB szerződés kezdete") }); } }
  }

  /* ---------- élet, megállás ---------- */
  function vege(cim, sz, baj, jo) {
    if (!el) return; el = false; adat = null; terv = []; assz = ""; allapot = {}; allapotKep = null; clearInterval(ora);
    window.removeEventListener("hashchange", figyel); window.removeEventListener("popstate", figyel);
    try { chrome.runtime.sendMessage({ t: "torol" }).catch(function () {}); } catch (e) {}
    P.mutat({ mod: "vege", cim: cim, szoveg: sz, baj: baj, jo: jo, arany: jo ? 1 : null });
  }
  /* 3. fokozat: a kitöltés véget ér, az adatokat eldobjuk, a Nyilatkozatok lapot a KGFB_VEG viszi tovább */
  function atad() {
    el = false; adat = null; terv = []; assz = ""; allapot = {}; allapotKep = null; clearInterval(ora); window.removeEventListener("hashchange", figyel); window.removeEventListener("popstate", figyel);
    chrome.runtime.sendMessage({ t: "nyilatkozat", tid: V.tid() }).then(function (r) { if (r && r.ok) KGFB_VEG.indul(r); else P.mutat({ mod: "vege", cim: "Innen kézzel fejezzétek be", szoveg: "A bővítmény elvesztette a fonalat, ezért kikapcsolt.", baj: true }); }, function () {});
  }
  /* A „Biztonsági ellenőrzés” ablaka bármikor megjelenhet: kiírjuk, minden vár, az óra áll (V.ido). Ha eltűnik, visszajön az előző üzenet, és folytatjuk. */
  var biztNyitva = false;
  function biztNez() { V.ido(); var b = !!V.biztonsagi(); if (b === biztNyitva) return b; biztNyitva = b; if (allapotKep) mutat(allapotKep); else if (b) P.mutat(V.BIZT); return b; }
  async function biztVar() { var volt = false; while (el && biztNez()) { volt = true; await alszik(200); figyel(); } return volt; }
  var tavolNez = 0, tavolDb = 0;
  function tavoli() { return /[ée]vfordul[óo]s [áa]tk[öo]t[ée]sre nincs lehet[őo]s[ée]g/i.test(document.body.innerText || ""); }   // „Jelenleg évfordulós átkötésre nincs lehetősége…”: ilyenkor a lapon lévő jelölőnégyzet e-mail-emlékeztetőt kér, nem nyilatkozat
  function figyel() {
    if (!el) return; biztNez(); var u = V.utvonal();
    if (u === "Nyilatkozatok" && fokozat === 3) return atad();
    if (VEGE_UT[u]) return vege("Innen te és az ügyfél folytatjátok", "A nyilatkozatokat az ügyfél fogadja el, az ajánlatot ti teszitek meg. A bővítmény kikapcsolt, az adatokat törölte.", false, true);
    if (u === "Alapadatok" && V.ido() - tavolNez > 500) { tavolNez = V.ido(); tavolDb = tavoli() ? tavolDb + 1 : 0; if (tavolDb > 1) { var ev = adat.evfordulo || adat.megszunes, elso = KGFB.korai(ev); return vege("Még nem lehet átkötni", "A számoló csak az évforduló előtti " + KGFB.ELORE + " napban enged évfordulós átkötést." + (elso ? " Legkorábban: " + KGFB.pontos(elso) + " Akkor indítsd újra." : " Nézzétek meg az évforduló dátumát."), true); } }
    if (Date.now() > lejar) vege("Lejárt az idő", "30 perc után törlöm az adatokat. Indítsd újra a kitöltést a csikoscsapat.hu-ról.", true);
  }
  /* Üres vagy ismeretlen útvonal (átirányítás, induló oldal): semmihez nem nyúlunk, csak várunk. 30 mp után szünet, az adat megmarad; ha közben ismert lap jön, magától folytatjuk. */
  function ismert(u) { return Object.prototype.hasOwnProperty.call(ISMERT_UT, u); }
  async function utraVar() {
    var t = V.ido();
    while (!ismert(V.utvonal())) {
      var n = V.utNev(), h = n ? " (A lap neve: " + n + ")" : "", u = V.utvonal();
      if (V.ido() - t > IDO.ut) { await megall("Ismeretlen oldal", "Nem jött be a várt lap" + h + ". Menj tovább kézzel, a következő ismert lapnál folytatom, vagy várj még a Folytatással.", [], u); t = V.ido(); }
      else mutat({ mod: "var", cim: "Várom, hogy betöltsön a számoló", szoveg: "Addig semmihez nem nyúlok." + h });
      await pihen(150);
    }
  }
  function Megszakadt() {}
  function ellenor(ut) { figyel(); if (!el) throw new Megszakadt(); if (ut != null && V.utvonal() !== ut) throw { ujut: true }; }
  function alszik(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function pihen(ms, ut) { await alszik(ms); ellenor(ut); while (szunet || V.biztonsagi()) { await alszik(150); ellenor(ut); } }
  async function varj(f, ms, ut) { var t = V.ido() + ms, r; while (!(r = f())) { if (V.ido() > t) return null; await pihen(80, ut); } return r; }
  function mutat(o) { allapotKep = o; if (!el || !o) return; P.mutat(biztNyitva ? V.BIZT : szunet ? { mod: "allj", cim: "Szünet", szoveg: "Semmihez nem nyúlok, amíg nem folytatod.", lista: o.lista } : o); }
  function megall(cim, sz, lista, ut, oszlop) { mutat({ mod: "allj", cim: cim, szoveg: sz, lista: lista, oszlop: oszlop }); return new Promise(function (ok, nem) { folytat = function () { ok(true); }; (function nez() { if (!folytat) return; try { ellenor(ut); setTimeout(nez, 200); } catch (e) { folytat = null; nem(e); } })(); }); }
  function emberi(e) { if (!e.isTrusted || (e.type === "keydown" && /^(Tab|Shift|Control|Alt|Meta|Escape)$/.test(e.key))) return; var v = e.target && e.target.closest && e.target.closest(".v-input"); if (v && v !== dolgozom) embere.add(v); }

  /* ---------- lapfelismerés ---------- */
  function fejlecSzoveg(e) {   // a mező fölötti cím (ahol a mezőnek nincs saját felirata)
    for (var i = 0; e && i < 10; i++, e = e.parentElement) for (var s = e.previousElementSibling; s; s = s.previousElementSibling) { if (s.querySelector(".v-input") || s.classList.contains("v-input")) return ""; var t = V.txt(s); if (t) return t; }
    return "";
  }
  function mezok() { return [].slice.call(document.querySelectorAll(".v-input")).filter(function (x) { return V.lathato(x) && !x.closest(".v-dialog, .v-menu__content"); }).map(function (x) { return { el: x, felirat: V.felirat(x), fejlec: "" }; }).map(function (m) { if (!m.felirat) m.fejlec = norm(fejlecSzoveg(m.el)); return m; }); }
  function van(cimke) { return mezok().some(function (m) { return m.felirat === norm(cimke); }); }
  function levelek(szoveg, gy) { return [].slice.call((gy || document.body).querySelectorAll("*")).filter(function (x) { return !x.closest("kgfb-panel") && V.txt(x) === szoveg && V.lathato(x) && ![].some.call(x.children, function (y) { return V.txt(y) === szoveg; }); }); }
  function csempe() { var k = levelek("KGFB"); return k.filter(function (x) { for (var p = x, i = 0; p && i < 5; i++, p = p.parentElement) if (levelek("CASCO", p).length) return true; return false; })[0] || null; }
  function kerdesFej() { var s = KGFB.TERKEP.evfordulo.cel[0].c; return mezok().some(function (m) { return m.fejlec === norm(s) || m.felirat === norm(s); }); }
  /* a rendszám csak a „Jármű fajta” kiválasztása után jelenik meg, addig a másik kettő mutatja a lépést */
  function lepes() { if (van("Rendszám") || van("Gyártmány") || van("Jármű fajta") || van("Használat módja")) return "C"; if (V.idegenPipak().length) return "A"; return csempe() || kerdesFej() || van("E-mail megerősítés") ? "B" : ""; }

  /* ---------- mezőértékek ---------- */
  function bemenet(m) { return m.el.querySelector("input:not([type=hidden]), textarea"); }
  function valasztos(m) { return m.el.classList.contains("v-select"); }
  function ertek(m) {
    var b = bemenet(m), t = "";
    if (valasztos(m)) { t = [].slice.call(m.el.querySelectorAll(".v-select__selection, .v-chip")).map(V.txt).join(" "); if (!t && m.el.classList.contains("v-autocomplete") && b) t = b.value; return /^k[ée]rem v[áa]lasszon/i.test(t) ? "" : KGFB.szoveg(t); }
    return b ? KGFB.szoveg(b.value) : "";
  }
  function szamok(s) { return String(s).replace(/\D/g, ""); }
  function ures(e, v) { return !v || ((e.tipus === "datum" || e.tipus === "tel") && /^(36)?$/.test(szamok(v))); }
  function egyezik(e, m, v) {
    if (valasztos(m)) return KGFB.valaszt(e, [v]) === 0;
    if (e.tipus === "datum" || e.tipus === "ev" || e.tipus === "szam") return szamok(v) === szamok(e.ertek);
    if (e.tipus === "tel") return szamok(v).slice(-9) === e.ertek;
    return norm(v) === norm(e.ertek);
  }
  function letiltott(m) { var b = bemenet(m); return m.el.classList.contains("v-input--is-disabled") || !!(b && (b.matches(":disabled") || b.getAttribute("aria-disabled") === "true")); }
  var beallit = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set, beallitT = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
  function ird(b, v) { (b.tagName === "TEXTAREA" ? beallitT : beallit).call(b, v); b.dispatchEvent(new Event("input", { bubbles: true })); }
  /* Rossz érték nem maradhat a lapon: ha a visszaolvasott nem az, amit beírtunk, kiürítjük (csak azt, amit mi írtunk) */
  async function uresits(e, m, ut) {
    var b = bemenet(m), regi = dolgozom; if (!b || !b.value || embere.has(m.el)) return; dolgozom = m.el;
    try { b.focus(); b.select(); if (e.gepelt) document.execCommand("delete"); if (b.value) ird(b, ""); b.dispatchEvent(new Event("change", { bubbles: true })); b.blur(); await pihen(100, ut); } finally { dolgozom = regi; }
  }
  async function szovegbe(e, m, ut) {
    var b = bemenet(m); if (!b || (link && b.value && !ures(e, ertek(m)))) return false;
    if (e.gepelt) {   // a házszámot a lap csak valódi fókusz és gépelés után fogadja el, és az utca betöltődésekor törli
      for (var i = 0; i < 5; i++) {
        if (link && b.value) return false;
        b.focus(); b.select(); if (!document.execCommand("insertText", false, e.ertek)) ird(b, e.ertek);
        b.dispatchEvent(new Event("change", { bubbles: true })); await pihen(120, ut); b.blur(); await pihen(500 + 400 * i, ut);
        if (egyezik(e, m, ertek(m))) return true; await uresits(e, m, ut);
      }
      return false;
    }
    b.focus(); ird(b, e.ertek); b.dispatchEvent(new Event("change", { bubbles: true })); b.blur(); await pihen(120, ut);
    if (await varj(function () { return egyezik(e, m, ertek(m)); }, 1200, ut)) return true;
    if (!ures(e, ertek(m))) await uresits(e, m, ut); return false;
  }
  function menu() { var k = [].slice.call(document.querySelectorAll(".menuable__content__active")).filter(V.lathato); return k[k.length - 1] || null; }
  async function listabol(e, m, ut) {
    var slot = m.el.querySelector(".v-input__slot"), b = bemenet(m), kereso = m.el.classList.contains("v-autocomplete") && b, k, jo = false;
    if (link && !ures(e, ertek(m))) return false;
    if (menu()) { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); await varj(function () { return !menu(); }, 1500, ut); }
    V.kattint(slot, "mezo", { fejlec: m.fejlec });
    if (kereso && e.ertek) { b.focus(); ird(b, e.ertek); }
    k = await varj(menu, kereso ? IDO.opcio : IDO.menu, ut); if (!k) return false;
    var hatar = V.ido() + IDO.opcio, all = 0, regi = "";
    while (V.ido() < hatar) {
      k = menu(); if (!k) break;
      var sorok = [].slice.call(k.querySelectorAll(".v-list-item")).filter(V.lathato), sz = sorok.map(V.txt), i = KGFB.valaszt(e, sz), biztos = i >= 0 && (e.opcio || e.sav || sz[i] === e.ertek);
      if (i >= 0 && (biztos || all >= 4)) { V.kattint(sorok[i], "opcio", { terv: e }); jo = true; break; }
      var most = sz.length + "|" + sz[sz.length - 1]; all = most === regi ? all + 1 : 0; regi = most;
      if (all >= (kereso && !sz.length ? 60 : 8)) break;   // a lista végére értünk
      k.scrollTop = k.scrollHeight; k.dispatchEvent(new Event("scroll")); await pihen(120, ut);
    }
    if (jo) jo = !!(await varj(function () { return egyezik(e, m, ertek(m)); }, 3000, ut));
    if (menu()) { (b || slot).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); }
    if (!jo && kereso && e.ertek && b.value === e.ertek) ird(b, "");   // a be nem talált keresőszöveg ne maradjon ott
    if (b) b.blur(); await varj(function () { return !menu(); }, 1000, ut);
    return jo;
  }
  async function pipa(e, m, ut) { var b = bemenet(m); if (b.checked !== e.pipa) V.kattint(b, "pipa"); await pihen(120, ut); return bemenet(m).checked === e.pipa; }

  /* ---------- egy lap kitöltése: addig járja körbe, amíg már semmi új nem jelenik meg ---------- */
  function kulcs(e) { return e.lepes + "|" + e.cel; }
  function all_(e) { return allapot[kulcs(e)] || (allapot[kulcs(e)] = { proba: 0, kesz: false }); }
  function parosit(lepesek) {
    var ms = mezok(), par = [], t = terv.filter(function (e) { return lepesek.indexOf(e.lepes) >= 0; }), foglalt = new Set();
    t.forEach(function (e) {
      var j = ms.filter(function (m) { return m.felirat === norm(e.cel) || e.alt.some(function (x) { return norm(x) === m.felirat; }) || (e.fejlec && m.fejlec === norm(e.cel)); });
      j.forEach(function (m) { foglalt.add(m); }); if (j.length) { par.push({ e: e, m: j[0], tobb: j.length > 1 }); all_(e).latott = true; }
    });
    par.sort(function (a, b) { return (a.e.utolso - b.e.utolso) || (a.m.el.compareDocumentPosition(b.m.el) & 4 ? -1 : 1); });
    return { par: par, idegen: ms.filter(function (m) { return !foglalt.has(m) && !letiltott(m) && (m.felirat || m.fejlec); }) };
  }
  function teendo(x) {   // "kesz" | "tolt" | "eltero" | "sikertelen" | "adat" | "tobb"
    var e = x.e, m = x.m, a = all_(e), v; if (letiltott(m) || a.elfogadva) return "kesz"; if (x.tobb) return "tobb";
    if (e.tipus === "pipa") { if (e.ures) return "kesz"; var b = bemenet(m); return b && b.checked === e.pipa ? "kesz" : link || embere.has(m.el) ? "eltero" : a.proba < 2 ? "tolt" : "sikertelen"; }
    v = ertek(m);
    if (e.ures) return !ures(e, v) || !e.kotelezo ? "kesz" : "adat";
    if (!ures(e, v) && egyezik(e, m, v)) return "kesz";
    if (link && !ures(e, v)) return a.proba && !embere.has(m.el) ? "sikertelen" : "eltero";
    if (embere.has(m.el) && (a.proba || !ures(e, v))) return "eltero";
    if (!ures(e, v) && e.auto) return "eltero";
    return a.proba < 3 ? "tolt" : "sikertelen";
  }
  async function igennem(ut) {   // az évfordulós kérdés, ha nem listamező, hanem két gomb
    var e = terv.filter(function (x) { return x.id === "evfordulos"; })[0]; if (igennemKesz || !e || mezok().some(function (m) { return m.felirat === norm(e.cel) || m.fejlec === norm(e.cel) && valasztos(m); })) return false;
    var f = levelek(e.cel)[0] || levelek(e.cel.replace(/\?$/, ""))[0]; if (!f) return false;
    for (var p = f.parentElement, i = 0; p && i < 4; i++, p = p.parentElement) { var g = levelek(e.ertek, p); if (g.length === 1 && levelek(e.ertek === "Igen" ? "Nem" : "Igen", p).length === 1) { V.kattint(g[0], "igennem", { keret: p, ertek: e.ertek }); igennemKesz = true; await pihen(250, ut); return true; } }
    return false;
  }
  var NEVEK = {}, NEVKELL = {}; KGFB.MEZOK.forEach(function (m) { m.cel.forEach(function (x) { [x.c].concat(x.alt || []).forEach(function (f) { NEVEK[norm(f)] = m.cimke; NEVKELL[norm(f)] = !!m.kell; }); }); });
  /* Bankadatot soha nem kérünk, nem tárolunk, nem írunk be. Egyes biztosítóknál (pl. Alfa) az első kettő kötelező. */
  var BANK = {}; BANK[norm("Bankszámlaszám")] = BANK[norm("Számlavezető bank neve")] = "kell"; BANK[norm("Számlatulajdonos neve")] = "lehet";
  function hibas(m) { return m.el.classList.contains("error--text") || !!m.el.querySelector(".error--text"); }
  function kotelezo(m) { var b = bemenet(m), l = m.el.querySelector("label"); return !!(b && (b.required || b.getAttribute("aria-required") === "true")) || /\*\s*$/.test(V.txt(l)); }
  async function kitolt(lepesek, cim, ut) {
    var csend = 0, hatar = V.ido() + IDO.lepes, r, ossz = terv.filter(function (e) { return lepesek.indexOf(e.lepes) >= 0 && !e.ures; }).length || 1;
    while (csend < 3) {
      ellenor(ut); if (V.ido() > hatar) break; var volt = false;
      if (lepesek.indexOf("B") >= 0 && !csempeKesz) { var c = csempe(); if (c && !kerdesFej()) { V.kattint(c, "csempe"); volt = true; await pihen(300, ut); } csempeKesz = !!c || kerdesFej(); }
      if (lepesek.indexOf("B") >= 0 && await igennem(ut)) volt = true;
      r = parosit(lepesek);
      for (var i = 0; i < r.par.length; i++) {
        var x = r.par[i]; if (!x.m.el.isConnected || !V.lathato(x.m.el) || teendo(x) !== "tolt") continue;
        var a = all_(x.e); a.proba++; volt = true;
        mutat({ mod: "fut", cim: cim, szoveg: "Most: " + (NEVEK[norm(x.e.cel)] || x.e.cel), arany: r.par.filter(function (y) { return teendo(y) === "kesz"; }).length / ossz });
        dolgozom = x.m.el;
        try { await (x.e.tipus === "pipa" ? pipa : valasztos(x.m) ? listabol : szovegbe)(x.e, x.m, ut); } finally { dolgozom = null; }
        await pihen(60, ut);
      }
      csend = volt ? 0 : csend + 1; await pihen(250, ut);
    }
    return parosit(lepesek);
  }
  function gondok(r, lepesek) {
    var ki = [], SZ = { eltero: "más érték van a lapon, nem írtam felül", sikertelen: "nem sikerült beírni, üresen hagytam", adat: "nincs hozzá adat", tobb: "több ilyen mező van a lapon" };
    r.par.forEach(function (x) { var t = teendo(x); if (SZ[t] && !(x.e.maradek && !x.e.ertek)) ki.push({ e: x.e, s: x.e.cel + ": " + (t === "eltero" && x.e.id === "km_ora" ? "a lapon más érték van, lehet, hogy a tavalyi. Írd át a mostanira." : t === "sikertelen" && x.e.utca && valasztos(x.m) ? "ez az utca nincs a számoló listájában, válasszátok ki kézzel" : t === "sikertelen" && !valasztos(x.m) && x.e.tipus !== "pipa" && ertek(x.m) ? "rossz érték maradt a mezőben, javítsátok" : SZ[t]) });
      else if (x.e.maradek && !all_(x.e).elfogadva && !letiltott(x.m)) ki.push({ e: x.e, s: x.e.nev + ": " + (x.e.ertek ? "a számolóba csak a " + x.e.ertek + " fér be, a „" + x.e.maradek + "” részt nézzétek meg" : "a számoló csak számot fogad, a „" + x.e.maradek + "” részt nézzétek meg") }); });
    /* a katalóguson kívüli mezőkből csak a kötelező üreset és a hibásat említjük; a kitöltöttet és a nem kötelezőt nem */
    r.idegen.forEach(function (m) {
      var n = m.felirat || m.fejlec, k = "?|" + n, a = allapot[k] || (allapot[k] = {}), cimke = V.txt(m.el.querySelector("label")) || m.fejlec, h = hibas(m); if (a.elfogadva || !m.el.querySelector("input:not([type=checkbox]):not([type=radio]), textarea")) return;
      if (BANK[n]) { if (h || (BANK[n] === "kell" && !ertek(m))) ki.push({ k: k, s: cimke + ": ezt ti írjátok be" }); return; }
      if ((ertek(m) && !h) || !(h || kotelezo(m) || NEVKELL[n])) return; ki.push({ k: k, s: NEVEK[n] ? cimke + ": nincs hozzá adat" : "Ismeretlen mező: " + cimke });
    });
    return ki;
  }
  /* Ott van-e még a lap, amelyet töltünk. Az ajánlati adatok lapja betöltés közben egyszer eltűnik és üresen újraépül: ilyenkor nincs hiányzó mező, de kész sincs semmi (élő próba, 2026-12-31). */
  function lapMegvan(lepesek) { return lepesek.indexOf("E") >= 0 ? van("Alvázszám") && van("Anyja neve") && van("Közterület neve") : lepesek.indexOf("C") >= 0 ? lepes() === "C" : true; }
  async function hibatlanig(lepesek, cim, ut) {
    terv.forEach(function (e) { if (lepesek.indexOf(e.lepes) >= 0 && !all_(e).elfogadva) all_(e).proba = 0; });
    for (var kor = 0; ; kor++) {
      if (!lapMegvan(lepesek)) { mutat({ mod: "fut", cim: cim, szoveg: "Várok, hogy betöltsön a lap…" }); if (!(await varj(function () { return lapMegvan(lepesek); }, IDO.lap, ut))) { await megall("Nem ismerem fel a lapot", "Ha betöltött, nyomd meg a Folytatást.", [], ut); continue; } }
      if (lepesek.indexOf("E") >= 0) await nyugodt(ut);
      var r = await kitolt(lepesek, cim, ut), g;
      await pihen(900, ut); if (!lapMegvan(lepesek)) continue; r = parosit(lepesek); if (kor < 6 && r.par.some(function (x) { return teendo(x) === "tolt"; })) continue;   // közben újraépült vagy kiürült: elölről
      for (var i = 0; i < r.par.length; i++) { var x = r.par[i]; if (teendo(x) === "sikertelen" && !valasztos(x.m) && x.e.tipus !== "pipa" && ertek(x.m)) { await uresits(x.e, x.m, ut); all_(x.e).proba = 3; } }
      g = gondok(r, lepesek); if (!g.length) return;
      await megall("Nézd meg ezeket", "Javítsd vagy töltsd ki a lapon, majd nyomd meg a Folytatást.", g.map(function (x) { return x.s; }), ut);
      g.forEach(function (x) { (x.e ? all_(x.e) : allapot[x.k]).elfogadva = true; });   // amit az ember átnézett, ahhoz többet nem nyúlunk
    }
  }
  /* a tervezett, kötelező mezők közül mi nem volt a lapon (a kilométeróra biztosítófüggő, az nem hiány) */
  function kimaradt(lepesek) { return terv.filter(function (e) { return lepesek.indexOf(e.lepes) >= 0 && e.kotelezo && !e.ures && !all_(e).latott && e.id !== "km_ora"; }).map(function (e) { return e.cel; }); }
  function lapHibak() { return mezok().filter(function (m) { return !letiltott(m) && (m.el.classList.contains("error--text") || m.el.querySelector(".v-messages__message") && m.el.querySelector(".error--text")); }).map(function (m) { var u = V.txt(m.el.querySelector(".v-messages__message")); return (V.txt(m.el.querySelector("label")) || m.fejlec || "Mező") + (BANK[m.felirat] ? ": ezt ti írjátok be" : u ? ": " + u : ""); }); }
  async function tovabb(ut, mas, atnezve) {
    for (;;) {
      await pihen(0, ut); var bz = V.biztonsagi(), g = [].slice.call(document.querySelectorAll("button")).filter(function (b) { return V.lathato(b) && norm(V.txt(b)) === "tovább" && !(bz && bz.contains(b)); }), idegen = V.idegenPipak().length;
      if (g.length !== 1 || idegen || g[0].disabled) { await megall(idegen ? "Jelölőnégyzet vár rád" : "Nem tudok továbblépni", idegen ? "Ezt csak te és az ügyfél dönthetitek el. Utána nyomd meg a lapon a Tovább gombot." : "Nem találom egyértelműen a Tovább gombot. Nyomd meg kézzel.", [], ut); return mas(); }
      mutat({ mod: "fut", cim: "Továbblépek", szoveg: "Várok a számolóra…" }); V.kattint(g[0], "tovabb", { atnezve: atnezve === true });
      var t = V.ido() + IDO.tovabb, h = [];
      while (V.ido() < t) { await pihen(200, ut); if (mas()) return true; h = lapHibak(); if (h.length && V.ido() > t - IDO.tovabb + 1500) break; }
      await megall(h.length ? "A számoló hibát jelez" : "Nem lépett tovább", h.length ? "Javítsd a lapon, majd Folytatás." : "A számoló nem válaszolt időben. Nézd meg a lapot, majd Folytatás.", h, ut); return mas();
    }
  }

  /* Link módban a lap magától töltődik elő: megvárjuk, amíg az értékek 1,2 mp-ig nem változnak, különben még üresnek látszó mezőbe írnánk */
  async function nyugodt(ut) { var t = V.ido() + 30000, regi = null, ota = V.ido(); while (V.ido() < t) { var k = mezok().map(function (m) { var b = bemenet(m); return ertek(m) + (b && b.checked ? "x" : ""); }).join("|"); if (k !== regi) { regi = k; ota = V.ido(); } else if (V.ido() - ota > 1200) return; await pihen(200, ut); } }

  /* ---------- díjak: az ember választ; csak az asszisztencia ablakát kezeljük, név + ár pontos egyezésnél ---------- */
  function asszAblak() { return [].slice.call(document.querySelectorAll(".v-dialog--active, [role=dialog]")).filter(function (d) { return V.lathato(d) && /g[ée]pj[áa]rm[űu] asszisztencia/i.test(V.txt(d)); }).pop() || null; }
  function csomagok(d) {
    return [].slice.call(d.querySelectorAll("input[type=checkbox]")).filter(function (b) { return V.felirat(b.closest(".v-input")) === "kiválasztom"; }).map(function (b) {
      for (var p = b.parentElement, jo = null; p && d.contains(p) && p.querySelectorAll("input[type=checkbox]").length === 1; p = p.parentElement) jo = p;
      var m = jo && /(?:^|\s)((?:Regionális|Prémium Plusz|Prémium) csomag)\s+(\d[\d .]*)\s*Ft\s*\/\s*év/.exec(V.txt(jo)); return { b: b, nev: m ? m[1] : "", ar: m ? +szamok(m[2]) : 0 };
    });
  }
  async function asszisztencia(d, ut) {
    var v = KGFB.ASSZISZTENCIA.filter(function (x) { return x.id === assz; })[0], baj = ""; if (!v) { asszKesz = true; return megall("Válaszd ki te az asszisztenciát", "Az oldalon ehhez a fokozathoz nem kértük, ezért nem döntök helyetted.", [], ut); }
    mutat({ mod: "fut", cim: "Asszisztencia", szoveg: v.nev }); await pihen(400, ut);
    function gomb(sz) { return [].slice.call(d.querySelectorAll("button")).filter(function (b) { return V.lathato(b) && V.txt(b).toUpperCase() === sz; }); }
    if (v.id === "nem") { var n = gomb("NEM KÖTÖM MEG"); if (n.length === 1 && !csomagok(d).some(function (x) { return x.b.checked; })) V.kattint(n[0], "assz_gomb"); else baj = "Az ablak másképp néz ki, mint vártam."; }
    else {
      var cs = csomagok(d), j = cs.filter(function (x) { return x.nev === v.cel && x.ar === v.ar; }), g = gomb("MEGKÖTÖM");
      if (cs.length !== 3 || j.length !== 1 || g.length !== 1) baj = "A csomag neve vagy ára eltér attól, amit az ügyféllel megbeszéltél.";
      else if (cs.some(function (x) { return x.b.checked && x !== j[0]; })) baj = "Már másik csomag van kijelölve.";
      else {
        if (!j[0].b.checked) V.kattint(j[0].b, "assz_jelol"); await pihen(300, ut);
        var most = csomagok(d).filter(function (x) { return x.b.checked; });
        if (most.length === 1 && most[0].nev === v.cel) V.kattint(g[0], "assz_gomb"); else baj = "Nem sikerült kijelölni a csomagot.";
      }
    }
    asszKesz = true;
    if (baj) await megall("Válaszd ki te az asszisztenciát", baj + " A megbeszélt választás: " + v.nev + ".", [], ut);
  }
  /* ---------- mentés („Később folytatom”), egyszer; a visszajelzést a lapról olvassuk, sikert csak a jelére mondunk ---------- */
  function engedely(mi) { return chrome.runtime.sendMessage({ t: "egyszer", mi: mi }).then(function (r) { return !!(r && r.ok); }, function () { return false; }); }   // a háttér jegyzi: újratöltés után sincs második
  function lapszoveg() { var r = {}; [].forEach.call(document.querySelectorAll(".vue-notification-wrapper, .v-alert, .v-snack, .v-snack__content, [role=alert], .v-dialog--active, [role=dialog]"), function (x) { if (V.lathato(x) && !x.closest("kgfb-panel")) r[V.txt(x)] = 1; }); return r; }
  async function mentsd(ut) {
    var nincs_ = fokozat === 2 ? kimaradt(["E"]) : [], hiany = nincs_.length ? " Ezt nem találtam a lapon: " + nincs_.join(", ") + "." : "";
    var kezzel = "Mentsd el te a „Később folytatom” gombbal.", g = await varj(V.mentesGomb, IDO.tovabb, ut); if (!g) return vege("Nem tudtam menteni", "Nem találom egyértelműen a „Később folytatom” gombot. " + kezzel, true);
    mutat({ mod: "fut", cim: "Mentem", szoveg: "Megnyomom a „Később folytatom” gombot…" }); await pihen(400, ut);
    if (!(await engedely("mentes"))) return vege("Már mentettem egyszer", "Másodszor nem nyomom meg. Nézd meg, sikerült-e; ha nem, mentsd el kézzel.", true); ellenor();
    var elotte = lapszoveg(), dontes = "", ok = V.mentes(V.mentesGomb()); if (ok) return vege("Nem tudtam menteni", "A lap közben megváltozott (" + ok + "). " + kezzel, true);
    function nez(e) { if (!e.isTrusted || !e.target.closest) return; var b = e.target.closest("button"); if (b && b.closest(".v-dialog, [role=dialog]")) { var s = norm(V.txt(b)); if (s === "mégse" || s === "elfogadom") dontes = s; } }
    document.addEventListener("click", nez, true);
    try {
      var t = V.ido() + 30000, volt = false, nincs = 0, hibas = false;
      while (V.ido() < t) {
        await alszik(250); if (!el || (await biztVar() && !el)) return; if (V.utvonal() !== ut && ismert(V.utvonal())) break;
        if (V.mentesRendbenGomb()) {
          if (!(await engedely("rendben"))) return vege("Nyomd meg te a Rendbent", "A „Mentés sikeres” ablakban már nyomtam egyszer, újra nem nyomom.", true);
          var r = V.mentesRendben(V.mentesRendbenGomb()); if (r) return vege("Nyomd meg te a Rendbent", "A mentés a „Mentés sikeres” ablak Rendben gombjával véglegesül.", true);
          mutat({ mod: "fut", cim: "Mentem", szoveg: "Megnézem, mit válaszol a számoló…" }); var t2 = V.ido() + 6000, e2 = lapszoveg();
          while (V.ido() < t2) { await alszik(250); await biztVar(); if (!el) return; hibas = Object.keys(lapszoveg()).some(function (x) { return !e2[x] && /sikertelen|nem siker[üu]lt|hiba/i.test(x); }); if (hibas) break; }
          return hibas ? vege("A számoló hibát jelez", "A mentés talán nem sikerült. Nézd meg a képernyőn.", true) : vege("Elmentve", "A számoló ezt írta: „Mentés sikeres”. Lehet, hogy az ügyfél e-mailt kap a folytató linkkel." + hiany, false, true);
        }
        if (V.ablak("Nyilatkozat")) { volt = true; nincs = 0; t = Math.max(t, V.ido() + 30000); if (Date.now() > lejar) break; mutat({ mod: "var", cim: "Egy nyilatkozat vár rátok", szoveg: "Olvassátok el, és ti döntsetek. Ehhez nem nyúlok. Elfogadás után befejezem a mentést." }); continue; }
        if (volt && dontes !== "elfogadom" && ++nincs > 8) return vege("Nem mentettük el", "A nyilatkozat elfogadása nélkül a számoló nem ment. A lap nyitva maradt, kézzel folytathatjátok.", true);
        if (Object.keys(lapszoveg()).some(function (x) { return !elotte[x] && /sikertelen|nem siker[üu]lt|hiba/i.test(x); })) return vege("A számoló hibát jelez", "A mentés talán nem sikerült. Nézd meg a képernyőn.", true);
        if (Object.keys(lapszoveg()).some(function (x) { return !elotte[x] && /ment[ée]s.{0,20}siker|sikeres.{0,20}ment|elmentett/i.test(x); }) && !V.ablakok().length) return vege("Elmentve", "A számoló sikeres mentést jelzett. Lehet, hogy az ügyfél e-mailt kap a folytató linkkel." + hiany, false, true);
      }
      vege("Nem tudom, sikerült-e a mentés", "Megnyomtam a „Később folytatom” gombot, de nem láttam egyértelmű visszajelzést. Nézd meg a képernyőn.", true);
    } finally { document.removeEventListener("click", nez, true); }
  }
  /* kész-e a díjszámítás: van választható biztosító, nem forog semmi, él a mentés gomb, és 3 mp-ig nem változik a lista */
  function dijKep() { return levelek("Kiválasztom").length + "|" + [].slice.call(document.querySelectorAll(".v-progress-circular, .v-progress-linear, .v-skeleton-loader")).filter(V.lathato).length + "|" + (V.mentesGomb() ? 1 : 0); }
  async function dijakMentes(ut) {
    var regi = "", ota = V.ido(), t = V.ido() + 180000;
    while (V.ido() < t) {
      if (asszAblak() && !asszKesz) await asszisztencia(asszAblak(), ut);
      var k = dijKep(); if (k !== regi) { regi = k; ota = V.ido(); } else if (/^[1-9]\d*\|0\|1$/.test(k) && V.ido() - ota > 3000) return mentsd(ut);
      mutat({ mod: "fut", cim: "Díjszámítás", szoveg: "Várom, hogy minden díj megjöjjön, utána elmentem…" }); await pihen(300, ut);
    }
    vege("Nem készült el a díjszámítás", "3 percig vártam. Ha megjöttek a díjak, mentsd el te a „Később folytatom” gombbal.", true);
  }
  async function dijak(ut) {
    if (fokozat === 1) return dijakMentes(ut);
    asszKesz = false;   // visszalépés után az ablak újra megjelenik
    if (fokozat === 3) kuldG("v", null);   // új vagy megismételt választás: a korábbi biztosító és díj nem számít
    var t0 = V.ido();
    for (;;) {
      ellenor(ut); var d = asszAblak(), kesz = levelek("Kiválasztom").length > 0;
      if (d && !asszKesz) {
        await asszisztencia(d, ut);
        if (!(await varj(function () { return V.utvonal() !== ut; }, IDO.tovabb, ut))) await megall("Ismeretlen következő lépés", "Az asszisztencia után nem az ajánlati adatok jöttek. Menj tovább kézzel, az adatlapnál folytatom.", [], ut);
      }
      mutat({ mod: "var", cim: "Válasszatok biztosítót", szoveg: kesz ? "Nyomd meg a Kiválasztom, majd a Megkötöm gombot. Az asszisztenciát és a következő lapot én töltöm." : V.ido() - t0 > IDO.dijak ? "A díjak a szokásosnál lassabban töltenek. Várj, vagy frissítsd a lapot." : "Töltődnek a díjak, ez akár fél perc is lehet." });
      await pihen(300, ut);
    }
  }

  async function fo() {
    for (;;) {
      var u = "";
      try {
        ellenor(); await utraVar(); u = V.utvonal();
        if (u === "Dijak") { await dijak(u); if (!el) return; }
        else if (u === "AjanlatAdatok" && fokozat === 1) return vege("Továbbléptetek", "A Díjszámítás fokozat a díjaknál véget ér, ezért kikapcsoltam. Mentés nem történt. Innen kézzel folytassátok.", true);
        else if (u === "AjanlatAdatok") {
          mutat({ mod: "fut", cim: "Ajánlati adatok", szoveg: "Várok, hogy betöltsön a lap…" });
          if (!(await varj(function () { return van("Alvázszám") || van("Anyja neve"); }, IDO.lap, u))) { await megall("Nem ismerem fel a lapot", "Ha betöltött, nyomd meg a Folytatást.", [], u); continue; }
          await pihen(600, u); if (link) await nyugodt(u); do { await hibatlanig(["E"], "Ajánlati adatok", u); if (fokozat === 2) { await mentsd(u); return; } } while (!(await tovabb(u, function () { return V.utvonal() !== u; })));
        } else {
          var l = lepes(), t = V.ido();
          while (!l || l === "A") {
            if (tavoli()) { await pihen(250, u); l = lepes(); continue; }   // a figyel() mindjárt megáll
            if (l === "A") { t = V.ido(); mutat({ mod: "var", cim: "Az ügyféllel együtt fogadd el a nyilatkozatokat", szoveg: "Majd nyomd meg a Tovább gombot. Utána innen folytatom." }); }
            else if (V.ido() - t > IDO.lap) { await megall("Nem ismerem fel a lapot", "Ha betöltött, nyomd meg a Folytatást.", [], u); t = V.ido(); }
            else if (V.ido() - t > 700) mutat({ mod: "var", cim: "Várok a számolóra", szoveg: "Betölt az oldal…" });
            await pihen(250, u); l = lepes();
          }
          if (link) { mutat({ mod: "fut", cim: "Előre kitöltött adatok", szoveg: "Megvárom, amíg a számoló betölti őket…" }); await nyugodt(u); }
          var lepesek = l === "B" ? ["B"] : link ? ["B", "C"] : ["B", "C"].filter(function (x) { return x === "C" || kerdesFej(); }), atnezve = false;
          await hibatlanig(lepesek, l === "B" ? "Átkötés és elérhetőség" : "Autó és ügyfél", u);
          var most = l; if (lepes() !== most) continue;
          if (l === "C" && adat.kar && adat.kar !== "nem") { await megall("Add meg a kár részleteit", "Ezt a részt kézzel töltsd ki, majd nyomd meg a lapon a Tovább gombot. A díjak után folytatom.", [], u); while (V.utvonal() === u) await pihen(300, u); continue; }
          if (link) {   // kötelező megállás: tavalyi adatokból készült a lap
            await megall("Nézzétek át az ügyféllel, változott-e valami tavaly óta", "Ezeket a számoló tavalyról töltötte ki. Ami változott, javítsátok a lapon, majd Folytatás.", KGFB.ATNEZES, u, true); atnezve = true;
            await hibatlanig(lepesek, "Autó és ügyfél", u);   // a javítás új mezőt is megjeleníthet
          }
          while (!(await tovabb(u, function () { return V.utvonal() !== u || (lepes() && lepes() !== most); }, atnezve))) await hibatlanig(lepesek, l === "B" ? "Átkötés és elérhetőség" : "Autó és ügyfél", u);   // hiba után előbb újra ellenőrzünk
        }
      } catch (e) { if (e instanceof Megszakadt) return; if (!(e && (e.ujut || (e.tiltott && (V.utvonal() !== u || V.biztonsagi()))))) throw e; }   // lapváltás közben megtagadott kattintás: nem hiba, az új lapnál folytatjuk
    }
  }
})();
