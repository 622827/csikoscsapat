/* Kitöltő: végigmegy a számoló lapjain. Kattintani csak a KGFB_VED.kattint tud (vedelem.js); itt csak mezőérték-írás és várakozás van.
   Ha ember kell hozzá, nem itt áll meg: egy lap összes kérdését egyszerre átadja a csikoscsapat.hu-nak (kerdez), és a válasz után magától folytatja.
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
  var embere = new WeakSet(), dolgozom = null, csempeKesz = false, igennemKesz = false, asszKesz = false, fokozat = 0, link = false, minden = false, atnezve = false, szHiba = {}, valaszok = [], nyers = {}, extra = {}, bizt = null, dontesSz = 0, kerdesAz = "", kerdesOk = null;   // link: évfordulós link, előre kitöltött lap: ami nem üres, ahhoz csak a csikoscsapat.hu-n adott kifejezett válaszra nyúlunk (felulir)

  /* átirányítás közben a háttér még a régi címet láthatja, vagy épp ébred: párszor újrakérdezzük */
  (function ker(n) { return chrome.runtime.sendMessage({ t: "munka" }).catch(function () { return null; }).then(function (m) { return m || n < 1 ? m : new Promise(function (r) { setTimeout(r, 700); }).then(function () { return ker(n - 1); }); }); })(4).then(function (m) {
    if (m && m.veg) return KGFB_VEG.indul(m);   // 3. fokozat, a Nyilatkozatok lap újratöltve
    var cs = m && KGFB.csomagEllenoriz(m.csomag, true); if (!cs || (cs.mod === "link") !== (location.origin === KGFB.LINK_HOST)) return;
    fokozat = V.fokozat(cs.fokozat); link = cs.mod === "link"; if (link) csempeKesz = igennemKesz = true;   // előre kitöltött lap: csempét, évforduló-kérdést nem kattintunk
    adat = cs.adat; assz = cs.asszisztencia; bizt = cs.bizt; valaszok = cs.valaszok; lejar = m.lejar; el = true; V.jovahagyott(cs.nyil); V.nemKert(cs.nyilnem);
    valaszok.forEach(function (x) { var i = x.k.indexOf("|"), f = x.k.slice(0, i), k = x.k.slice(i + 1); if (f === "id" && KGFB.TERKEP[k] && x.v && !KGFB.hiba(k, x.v)) { adat[k] = x.v; extra[k] = 1; } if (f === "n") nyers[k] = x.v; if (f === "m") ajtoba(k, x.lattuk, x.v); });
    ujTerv(); cs.elfogadva.forEach(function (id) { terv.forEach(function (e) { if (e.id === id) all_(e).maradekOk = true; }); }); kuldd("kerdes_kesz"); chrome.runtime.onMessage.addListener(uzenet);
    P.nyit({ szunet: function () { szunet = true; mutat(allapotKep); }, folytat: function () { szunet = false; if (folytat) { var f = folytat; folytat = null; f(); } else mutat(allapotKep); }, leallit: function () { vege("Leállítva", "Az adatokat töröltem a bővítményből. Amit már beírtam, az a lapon maradt.", false, false, "leallitva"); }, bezar: P.zar });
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
    if (u === "Dijak" && !b.closest(".v-dialog, [role=dialog]")) { if (s === "kiválasztom") kuldG("v", null); if (s === "megkötöm") { var v = KGFB_DIJ.valasztas(b); kuldG("v", v && { tid: V.tid(), biztosito: v.biztosito, dij: v.dij, bonusz: utanBonusz().join(", "), kezdet: lapErtek("KGFB szerződés kezdete") }); } }
  }

  /* ---------- élet, megállás ---------- */
  function kuldd(t, o) { try { return chrome.runtime.sendMessage(Object.assign({ t: t }, o)).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  function urit() { el = false; adat = null; terv = []; assz = ""; allapot = {}; allapotKep = null; valaszok = []; nyers = {}; extra = {}; szHiba = {}; kerdesOk = null; clearInterval(ora); window.removeEventListener("hashchange", figyel); window.removeEventListener("popstate", figyel); }
  /* mi: mentve | hiba | leallitva; "-" = a háttér már tudja */
  function vege(cim, sz, baj, jo, mi) {
    if (!el) return; urit(); if (mi !== "-") kuldd("vege", { mi: mi || (jo ? "mentve" : "hiba"), cim: cim, szoveg: sz });
    P.mutat({ mod: "vege", cim: cim, szoveg: sz, baj: baj, jo: jo, arany: jo ? 1 : null });
  }
  function uzenet(u, felado) {
    if (!el || !felado || felado.id !== chrome.runtime.id || !u) return;
    if (u.t === "leallit") return vege(u.lejart ? "Lejárt az idő" : "Leállítva", u.lejart ? "A válaszaid megvannak, a csikoscsapat.hu-n a Folytatással újraindul." : "Az adatokat töröltem a bővítményből. Amit már beírtam, az a lapon maradt.", false, false, "-");
    if (u.t === "valaszok" && kerdesOk && u.azon === kerdesAz && Array.isArray(u.v)) { lejar = Date.now() + 30 * 60000; var f = kerdesOk; kerdesOk = null; f(u.v); }
  }
  /* 3. fokozat: a kitöltés véget ér, az adatokat eldobjuk, a Nyilatkozatok lapot a KGFB_VEG viszi tovább */
  function atad() {
    urit();
    chrome.runtime.sendMessage({ t: "nyilatkozat", tid: V.tid() }).then(function (r) { if (r && r.ok) KGFB_VEG.indul(r); else P.mutat({ mod: "vege", cim: "Innen kézzel fejezd be", szoveg: "A bővítmény elvesztette a fonalat, ezért kikapcsolt.", baj: true }); }, function () {});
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
    if (VEGE_UT[u]) return vege("Innen te folytatod", "Ez a lap már nem tartozik a választott fokozathoz. A bővítmény kikapcsolt, az adatokat törölte.", false, true, "leallitva");
    if (u === "Alapadatok" && V.ido() - tavolNez > 500) { tavolNez = V.ido(); tavolDb = tavoli() ? tavolDb + 1 : 0; if (tavolDb > 1) { var ev = adat.evfordulo || adat.megszunes, elso = KGFB.korai(ev); return vege("Még nem lehet átkötni", "A számoló csak az évforduló előtti " + KGFB.ELORE + " napban enged évfordulós átkötést." + (elso ? " Legkorábban: " + KGFB.pontos(elso) + " Akkor indítsd újra." : " Nézd meg az évforduló dátumát."), true); } }
    if (Date.now() > lejar) vege("Lejárt az idő", "A válaszaid megvannak, a csikoscsapat.hu-n a Folytatással újraindul.", true, false, "-");
  }
  /* Üres vagy ismeretlen útvonal (átirányítás, induló oldal): semmihez nem nyúlunk, csak várunk. 30 mp után szünet, az adat megmarad; ha közben ismert lap jön, magától folytatjuk. */
  function ismert(u) { return Object.prototype.hasOwnProperty.call(ISMERT_UT, u); }
  async function utraVar() {
    var t = V.ido();
    while (!ismert(V.utvonal())) {
      var n = V.utNev(), h = n ? " (A lap neve: " + n + ")" : "", u = V.utvonal();
      if (V.ido() - t > IDO.ut) { await kezzel("Ismeretlen oldal", "Nem jött be a várt lap" + h + ". Menj tovább kézzel, a következő ismert lapnál folytatom.", u); t = V.ido(); }
      else mutat({ mod: "var", cim: "Várom, hogy betöltsön a számoló", szoveg: "Addig semmihez nem nyúlok." + h });
      await pihen(150);
    }
  }
  function Megszakadt() {}
  function ellenor(ut) { figyel(); if (!el) throw new Megszakadt(); if (ut != null && V.utvonal() !== ut) throw { ujut: true }; }
  var alszik = V.alszik;
  async function pihen(ms, ut) { await alszik(ms); ellenor(ut); while (szunet || V.biztonsagi()) { await alszik(150); ellenor(ut); } }
  async function varj(f, ms, ut) { var t = V.ido() + ms, r, hivtam = false; while (!(r = f())) { if (V.ido() > t) { if (hivtam || !(await elore(ut))) return null; hivtam = true; t = V.ido() + ms; } await pihen(80, ut); } return r; }
  /* Háttérben lévő lapon a számoló nem rajzol, ezért egyes listák ki sem nyílnak. Ez nem hiba: szólunk, megvárjuk, amíg a lap látszik, és újrapróbáljuk. */
  async function elore(ut) {
    if (!document.hidden) return false; var regi = allapotKep; mutat({ mod: "var", hiv: true, cim: "Hozd előre ezt a lapot", szoveg: "A háttérben nem tudom kitölteni. Amint látszik, folytatom." });
    while (document.hidden) await pihen(400, ut); mutat(regi || { mod: "fut", cim: "Folytatom", szoveg: "" }); return true;
  }
  function mutat(o) { allapotKep = o; if (!el || !o) return; P.mutat(biztNyitva ? V.BIZT : szunet ? { mod: "allj", cim: "Szünet", szoveg: "Semmihez nem nyúlok, amíg nem folytatod.", lista: o.lista } : o); }
  /* ---------- kérdések a csikoscsapat.hu-nak ----------
     tetel: { q: a kérdés adatai (ezt látja az oldal), alk(v): a válasz alkalmazása, helyben(): ha az ember itt, a számolóban intézte el }.
     A típusok és a válaszok alakja: docs/claude/kgfb.md és hatter.js valaszJo(). o: { csakOtt: itt nincs Folytatás, figyel(): igaz, ha az ember a számolóban továbblépett } */
  async function kerdez(cim, tetelek, ut, o) {
    o = o || {}; var itt = "Válaszolj a csikoscsapat.hu-n" + (o.csakOtt ? "." : ", vagy javítsd itt a lapon, majd Folytatás."), nevek = tetelek.map(function (x) { return x.q.cimke + (x.q.megj ? ": " + x.q.megj : ""); });
    var van_ = null, kesz = false; kerdesAz = ""; kerdesOk = function (v) { van_ = v; kesz = true; }; folytat = o.csakOtt ? null : function () { kesz = true; };
    mutat({ mod: o.csakOtt ? "kezi" : "allj", cim: cim, szoveg: o.szoveg || itt, lista: nevek });
    var r = await kuldd("kerdez", { cim: cim, lista: tetelek.map(function (x) { return x.q; }) }); if (r && r.ok) kerdesAz = r.azon; else if (o.csakOtt) { mutat({ mod: "allj", cim: cim, szoveg: "Nem érem el a csikoscsapat.hu-t. Javítsd itt a lapon, majd Folytatás.", lista: nevek }); folytat = function () { kesz = true; }; }
    try { while (!kesz) { await alszik(200); ellenor(ut); if (o.figyel && o.figyel()) kesz = true; } } finally { folytat = null; kerdesOk = null; if (!van_) kuldd("kerdes_kesz"); }
    for (var i = 0; i < tetelek.length; i++) { var x = tetelek[i], v = van_ && van_[i]; if (v && !v.kesz || v && x.q.tipus === "atnez") await x.alk(v); else if (x.helyben) x.helyben(); }
    van_ = null; mutat({ mod: "fut", cim: "Folytatom", szoveg: "" }); ellenor(ut); return true;
  }
  /* amihez a számolóban kell kézzel nyúlni */
  function kezzel(cim, sz, ut, figyel_) { return kerdez(cim, [{ q: { tipus: "kezzel", k: "", cimke: cim, megj: sz } }], ut, { szoveg: sz, figyel: figyel_ }); }
  /* a válaszokból újraszámolt terv */
  function ujTerv() {
    terv = KGFB.terv(adat); Object.keys(extra).forEach(function (id) { if (id.charAt(0) === "?") return terv.push(extra[id]); if (!adat[id] || terv.some(function (e) { return e.id === id; })) return; var a = Object.assign({}, adat, { bonusz: "B10", gyerek24: "Igen", jogositvany: "Igen" }); a[id] = adat[id]; terv = terv.concat(KGFB.terv(a).filter(function (e) { return e.id === id; })); });
    terv.forEach(function (e) { var n = nyers[kulcs(e)]; if (n) { e.opcio = e.sav = undefined; e.ertek = e.mutat = n; e.maradek = ""; e.ures = false; } });
  }
  function felul(e) { var a = all_(e); a.felulir = true; a.proba = 0; a.elfogadva = false; [e.cel].concat(e.alt || []).forEach(V.emberValasz); }
  function ujErtek(id, v) { if (!KGFB.TERKEP[id] || !v || KGFB.hiba(id, v)) return; adat[id] = v; extra[id] = 1; Object.keys(nyers).forEach(function (k) { if (terv.some(function (e) { return e.id === id && kulcs(e) === k; })) delete nyers[k]; }); ujTerv(); terv.forEach(function (e) { if (e.id === id) felul(e); }); }
  function ajtoba(id, maradek, hova) { if (["ajto", "epulet", "lepcsohaz"].indexOf(hova) >= 0 && !adat[hova]) adat[hova] = maradek.replace(/^[^0-9A-Za-zÀ-ž]+/, ""); maradekOk[id + "|" + maradek] = 1; }
  var maradekOk = {};
  /* korábbi válasz ugyanerre a látott értékre: nem kérdezzük újra */
  function regiValasz(x, most) {
    var k = kulcs(x.e), v = valaszok.filter(function (y) { return (y.k === k && (y.v === "" || y.v === mienk(x.e))) || (y.k === "id|" + x.e.id && y.v === adat[x.e.id]); }).filter(function (y) { return y.lattuk === most; })[0]; if (!v) return false;
    if (v.v === "") all_(x.e).elfogadva = true; else if (all_(x.e).felulir) return false; else felul(x.e); return true;
  }
  function mienk(e) { return e.tipus === "pipa" ? (e.pipa ? "Igen" : "Nem") : e.mutat; }
  function mostani(e, m) { if (m.el.querySelector("input[type=checkbox]")) return bemenet(m).checked ? "Igen" : "Nem"; var v = ertek(m); return e && ures(e, v) ? "" : v; }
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
    var b = bemenet(m), regi = dolgozom; if (!b || !b.value || (embere.has(m.el) && !all_(e).felulir)) return; dolgozom = m.el;
    try { V.fokusz(b, true); b.select(); if (e.gepelt) document.execCommand("delete"); if (b.value) ird(b, ""); b.dispatchEvent(new Event("change", { bubbles: true })); V.fokusz(b, false); await pihen(100, ut); } finally { dolgozom = regi; }
  }
  async function szovegbe(e, m, ut) {
    var b = bemenet(m); var szabad = !link || all_(e).felulir; if (!b || (!szabad && b.value && !ures(e, ertek(m)))) return false;
    if (e.gepelt) {   // a házszámot a lap csak valódi fókusz és gépelés után fogadja el, és az utca betöltődésekor törli
      for (var i = 0; i < 5; i++) {
        if (!szabad && b.value) return false;
        V.fokusz(b, true); b.select(); if (!document.execCommand("insertText", false, e.ertek)) ird(b, e.ertek);
        b.dispatchEvent(new Event("change", { bubbles: true })); await pihen(120, ut); V.fokusz(b, false); await pihen(500 + 400 * i, ut);
        if (egyezik(e, m, ertek(m))) return true; await uresits(e, m, ut);
      }
      return false;
    }
    V.fokusz(b, true); ird(b, e.ertek); b.dispatchEvent(new Event("change", { bubbles: true })); V.fokusz(b, false); await pihen(120, ut);
    if (await varj(function () { return egyezik(e, m, ertek(m)); }, 1200, ut)) return true;
    if (!ures(e, ertek(m))) await uresits(e, m, ut); return false;
  }
  function menu() { var k = [].slice.call(document.querySelectorAll(".menuable__content__active")).filter(V.lathato); return k[k.length - 1] || null; }
  async function listabol(e, m, ut) {
    var slot = m.el.querySelector(".v-input__slot"), b = bemenet(m), kereso = m.el.classList.contains("v-autocomplete") && b, k, jo = false;
    if (link && !all_(e).felulir && !ures(e, ertek(m))) return false;
    if (menu()) { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); await varj(function () { return !menu(); }, 1500, ut); }
    V.kattint(slot, "mezo", { fejlec: m.fejlec });
    if (kereso && e.ertek) { V.fokusz(b, true); ird(b, e.ertek); }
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
    if (b) V.fokusz(b, false); await varj(function () { return !menu(); }, 1000, ut);
    return jo;
  }
  /* egy lista választéka a számolóból (csak megnézzük, nem választunk) */
  async function opciokat(m, ut) {
    var slot = m.el.querySelector(".v-input__slot"), b = bemenet(m), ki = {}, k, all = 0, regi = ""; if (!slot || letiltott(m)) return []; dolgozom = m.el;
    try {
      V.kattint(slot, "megnez", { fejlec: m.fejlec }); if (!(await varj(menu, IDO.menu, ut))) return [];
      for (var t = V.ido() + IDO.opcio; V.ido() < t && all < 8 && (k = menu());) { var s = [].slice.call(k.querySelectorAll(".v-list-item")).filter(V.lathato).map(V.txt); s.forEach(function (x) { if (x) ki[x] = 1; }); var most = s.length + "|" + s[s.length - 1]; all = most === regi ? all + 1 : 0; regi = most; k.scrollTop = k.scrollHeight; k.dispatchEvent(new Event("scroll")); await pihen(100, ut); }
      (b || slot).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); if (b) V.fokusz(b, false); await varj(function () { return !menu(); }, 1000, ut);
    } catch (e) { if (!e || !e.tiltott) throw e; } finally { dolgozom = null; }
    return Object.keys(ki).filter(function (x) { return x.length <= 200; }).slice(0, 400);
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
    if (e.tipus === "pipa") { if (e.ures) return "kesz"; var b = bemenet(m); return b && b.checked === e.pipa ? "kesz" : (link || embere.has(m.el)) && !a.felulir ? "eltero" : a.proba < 2 ? "tolt" : "sikertelen"; }
    v = ertek(m);
    if (e.ures) return !ures(e, v) || !e.kotelezo ? "kesz" : "adat";
    if (!ures(e, v) && egyezik(e, m, v)) return "kesz";
    if (a.felulir) return a.proba < 3 ? "tolt" : "sikertelen";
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
  var NEVEK = {}, NEVKELL = {}, NEVID = {}; KGFB.MEZOK.forEach(function (m) { m.cel.forEach(function (x) { [x.c].concat(x.alt || []).forEach(function (f) { NEVEK[norm(f)] = m.cimke; NEVKELL[norm(f)] = !!m.kell; NEVID[norm(f)] = m.id; }); }); });
  /* Bankadat (egyes biztosítóknál, pl. Alfa, az első kettő kötelező): az oldalon kérdezzük, csak memórián megy át, beírás után eldobjuk; tárba, háttérbe, mentett válaszba soha nem kerül. */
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
        await pihen(60, ut); if (document.hidden && x.m.el.isConnected && teendo(x) !== "kesz" && await elore(ut)) a.proba--;
      }
      csend = volt ? 0 : csend + 1; await pihen(250, ut);
    }
    return parosit(lepesek);
  }
  async function bankba(nev, v, ut) {
    var m = mezok().filter(function (x) { return x.felirat === nev; })[0], b = m && bemenet(m); if (!b || b.value) return; dolgozom = m.el;
    try { V.fokusz(b, true); ird(b, v); b.dispatchEvent(new Event("change", { bubbles: true })); V.fokusz(b, false); await pihen(200, ut); if (b.value && norm(b.value) !== norm(v) && szamok(b.value) !== szamok(v)) ird(b, ""); } finally { dolgozom = null; v = ""; }
  }
  /* Ami miatt ember kell: minden, a lapon látható kérdés egyszerre. Vissza: tételek a kerdez()-hez */
  async function gondok(r, lepesek, ut) {
    var ki = [], hiba = szHiba; szHiba = {}; function ad(q, alk, helyben) { ki.push({ q: q, alk: alk, helyben: helyben }); }
    for (var i = 0; i < r.par.length; i++) await (async function (x) {
      var e = x.e, m = x.m, a = all_(e), t = teendo(x), h = hiba[m.felirat || m.fejlec], nev = NEVEK[norm(e.cel)] || e.cel; if (letiltott(m)) return; function kesz() { all_(e).elfogadva = true; }
      if (t === "eltero") return ad({ tipus: "eltero", k: kulcs(e), id: e.id, cimke: nev, felirat: e.cel, most: mostani(e, m), mienk: mienk(e), megj: e.id === "km_ora" ? "a lapon más érték van, lehet, hogy a tavalyi" : "más van a számolóban" }, function (v) { if (v.mienk) felul(e); else kesz(); }, kesz);
      if (t === "tobb" || (e.tipus === "pipa" && t !== "kesz")) return ad({ tipus: "kezzel", k: "", cimke: nev, megj: t === "tobb" ? "több ilyen mező van a lapon, töltsd ki ott" : "nem sikerült beállítani, jelöld be ott" }, kesz, kesz);
      if (e.id.indexOf("hazszam") === 0 && t === "sikertelen" && r.par.some(function (y) { return y.e.utca && teendo(y) !== "kesz"; })) return;   // utca nélkül a házszám nem írható be: előbb az utca
      if (t === "sikertelen" || t === "adat" || h != null) {
        var megj = h || (t === "adat" ? (e.maradek ? "a számoló csak számot fogad, „" + e.maradek + "” van megadva" : "nincs hozzá adat") : "nem sikerült beírni"), op = valasztos(m) && (t === "sikertelen" || h != null) && m.el.isConnected ? await opciokat(m, ut) : [];
        if (op.length) return ad({ tipus: "ertek", k: "n|" + kulcs(e), cimke: nev, felirat: e.cel, opciok: op, most: mostani(e, m), mienk: mienk(e), megj: e.utca && t === "sikertelen" ? "ez az utca nincs a számoló listájában" : megj }, function (v) { nyers[kulcs(e)] = v.v; ujTerv(); felul(e); }, kesz);
        return ad({ tipus: "ertek", k: "id|" + e.id, id: e.id, cimke: nev, felirat: e.cel, most: mostani(e, m), mienk: mienk(e), megj: megj }, function (v) { ujErtek(e.id, v.v); }, kesz);
      }
      if (e.maradek && !a.maradekOk && !a.elfogadva && !maradekOk[e.id + "|" + e.maradek]) ad({ tipus: "maradek", k: "m|" + e.id, id: e.id, cimke: e.nev, most: e.maradek, mienk: e.mutat, megj: e.ertek ? "a számolóba csak a " + e.ertek + " fér be, a „" + e.maradek + "” részről dönts" : "a számoló csak számot fogad" }, function (v) { ajtoba(e.id, e.maradek, v.v); a.maradekOk = true; ujTerv(); }, function () { a.maradekOk = true; });
    })(r.par[i]);
    /* katalóguson kívüli mezők: a kötelező üres, a hibás, és okozott kárnál minden üres (a részletek mezőit nem ismerjük) */
    var bank = r.idegen.some(function (m) { return BANK[m.felirat] === "kell" && !ertek(m); });
    for (i = 0; i < r.idegen.length; i++) await (async function (m) {
      var n = m.felirat || m.fejlec, k = "?|" + n, a = allapot[k] || (allapot[k] = {}), cimke = V.txt(m.el.querySelector("label")).replace(/\s*\*$/, "") || m.fejlec, h = hiba[n] != null ? hiba[n] : hibas(m) ? "a számoló hibát jelez" : null, ures_ = !ertek(m), id = NEVID[n]; if ((a.elfogadva && h == null) || !m.el.isConnected || !m.el.querySelector("input:not([type=checkbox]):not([type=radio]), textarea")) return; function kesz() { a.elfogadva = true; }
      if (BANK[n]) { if (h != null || (bank && ures_)) ad({ tipus: "bank", k: "", cimke: cimke, kihagyhato: BANK[n] !== "kell", megj: h || "a választott biztosító kéri" }, function (v) { return bankba(n, v.v, ut); }, kesz); return; }
      var ur = { gyerek_szul: "gyerek24", b10_ev: "bonusz", elso_jogsi: "jogositvany", b_jogsi: "jogositvany" }[id]; if (ur && h == null && ki.some(function (x) { return x.q.tipus === "eltero" && x.q.id === ur; })) return;   // előbb az dőljön el, amitől függ
      if (!(h != null || (ures_ && (kotelezo(m) || NEVKELL[n] || (minden && !id))))) return;
      if (id) return ad({ tipus: "ertek", k: "id|" + id, id: id, cimke: NEVEK[n], felirat: cimke, most: mostani(null, m), mienk: "", megj: h || "nincs hozzá adat" }, function (v) { ujErtek(id, v.v); }, kesz);
      function be(v) { extra[k] = { id: "", lepes: lepesek[lepesek.length - 1], cel: n, fejlec: !m.felirat, tipus: "szoveg", kotelezo: true, ures: false, alt: [], maradek: "", ertek: v, mutat: v }; ujTerv(); felul(extra[k]); }
      var regi = valaszok.filter(function (y) { return y.k === k && y.lattuk === "" && y.v; })[0]; if (regi && ures_ && h == null && !a.regi) { a.regi = true; be(regi.v); ki.ujra = true; return; }
      var op2 = valasztos(m) ? await opciokat(m, ut) : []; ad({ tipus: "ertek", k: k, cimke: cimke, felirat: cimke, opciok: op2.length ? op2 : undefined, most: mostani(null, m), mienk: "", kihagyhato: !kotelezo(m) && h == null, megj: h || (minden ? "a kár részletei" : "ezt a mezőt nem ismerem") }, function (v) { be(v.v); }, kesz);
    })(r.idegen[i]);
    var ny = tavoli() ? [] : V.nyilIsmeretlen(); if (ny.length) ki.push(nyilTetel(ny));
    return ki;
  }
  var nemEleg = false;
  function nyilTetel(ny) { var l = ny.map(function (p) { return { szoveg: p.szoveg, kell: p.kell }; }); return { q: { tipus: "nyil", k: "", cimke: "Nyilatkozatok", megj: nemEleg ? "nélküle a számoló nem engedett tovább" : "", lista: l }, alk: function (v) { V.jovahagyott(l.filter(function (x, i) { return v.igen.indexOf(i) >= 0 || KGFB.nyilMagatol(x); }).map(function (x) { return x.szoveg; })); nemEleg = false; V.nemKert(l.filter(function (x, i) { return v.igen.indexOf(i) < 0 && !KGFB.nyilMagatol(x); }).map(function (x) { return x.szoveg; })); } }; }
  /* a jóváhagyott nyilatkozatok bejelölése, mielőtt továbblépünk; a szövegüket megjegyezzük az oldalnak (ügyféladat nincs bennük) */
  async function nyilPipal(ut) { var l = V.nyilLista(), lat = mezok().filter(function (m) { return !m.el.classList.contains("v-select") && !m.el.querySelector("input[type=checkbox]"); }).map(ertek).concat(KGFB.jellemzo(adat)); if (!l.length) return; if (V.utvonal() === "Alapadatok") kuldd("nyilak", { lista: l.filter(function (p) { return !KGFB.szemelyes(p.szoveg, lat); }).map(function (p) { return { szoveg: p.szoveg, kell: p.kell }; }) }); for (var i = 0; i < l.length; i++) { while (V.pipal(l[i].el) === "ablak van nyitva") await ablakVar(ut); await pihen(60, ut); } }
  /* Az évfordulós lap átnézése (tavalyi adatokból készült): a sorok a mostani értékekkel; csak a csikoscsapat.hu-n válaszolható meg */
  var atnezJel = "";   // az először látott (tavalyi) értékek lenyomata: a mi beírásaink nem változtatják, így újraindításkor ugyanarra nem kérdezünk újra
  function atnezTetel() {
    var ms = mezok(), sorok = KGFB.ATNEZ_ID.map(function (ids, i) { return { cimke: KGFB.ATNEZES[i], mezok: ids.map(function (id) { var c = KGFB.TERKEP[id].cel.filter(function (x) { return x.l === "C"; })[0], m = c && ms.filter(function (y) { return [c.c].concat(c.alt || []).some(function (f) { return y.felirat === norm(f) || (!y.felirat && y.fejlec === norm(f)); }); })[0]; return m ? { id: id, most: mostani(null, m) } : null; }).filter(Boolean) }; });
    var s = JSON.stringify(sorok), a = 5381, b = 52711; for (var i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; } var jel = atnezJel || a.toString(36) + "-" + b.toString(36);
    return { q: { tipus: "atnez", k: "atnez", cimke: "Változott valami tavaly óta?", jel: jel, sorok: sorok }, alk: function (v) { Object.keys(v.valt || {}).forEach(function (id) { ujErtek(id, v.valt[id]); }); atnezve = true; } };
  }
  /* Ott van-e még a lap, amelyet töltünk. Az ajánlati adatok lapja betöltés közben egyszer eltűnik és üresen újraépül: ilyenkor nincs hiányzó mező, de kész sincs semmi (élő próba, 2026-12-31). */
  function lapMegvan(lepesek) { return lepesek.indexOf("E") >= 0 ? van("Alvázszám") && van("Anyja neve") && van("Közterület neve") : lepesek.indexOf("C") >= 0 ? lepes() === "C" : true; }
  async function hibatlanig(lepesek, cim, ut) {
    terv.forEach(function (e) { if (lepesek.indexOf(e.lepes) >= 0 && !all_(e).elfogadva) all_(e).proba = 0; });
    for (var kor = 0; ; kor++) {
      if (!lapMegvan(lepesek)) { mutat({ mod: "fut", cim: cim, szoveg: "Várok, hogy betöltsön a lap…" }); if (!(await varj(function () { return lapMegvan(lepesek); }, IDO.lap, ut))) { await kezzel("Nem ismerem fel a lapot", "Nézd meg a számolót. Ha betöltött, folytatom.", ut); continue; } }
      if (lepesek.indexOf("E") >= 0) await nyugodt(ut);
      var r = await kitolt(lepesek, cim, ut), g;
      await pihen(900, ut); if (!lapMegvan(lepesek)) continue; r = parosit(lepesek); if (kor < 6 && r.par.some(function (x) { return teendo(x) === "tolt"; })) continue;   // közben újraépült vagy kiürült: elölről
      for (var i = 0; i < r.par.length; i++) { var x = r.par[i]; if (teendo(x) === "sikertelen" && !valasztos(x.m) && x.e.tipus !== "pipa" && ertek(x.m)) { await uresits(x.e, x.m, ut); all_(x.e).proba = 3; } }
      if (r.par.filter(function (x) { return teendo(x) === "eltero" && regiValasz(x, mostani(x.e, x.m)); }).length) continue;   // erre már válaszoltál
      var hib = Object.keys(szHiba).length, an = null; g = await gondok(r, lepesek, ut); if (link && !atnezve && lepesek.indexOf("C") >= 0) { an = atnezTetel(); if (valaszok.some(function (y) { return y.k === "atnez" && y.lattuk === an.q.jel && y.v === "ok"; })) { atnezve = true; an = null; } else g.push(an); }
      if (!g.length) { if (g.ujra) continue; return; }
      await kerdez(hib ? "A számoló hibát jelez" : g.length === 1 && an ? "Nézd át, változott-e valami" : "Nézd meg ezeket", g, ut, { csakOtt: !!an || g.some(function (x) { return x.q.tipus === "nyil"; }) });
      terv.forEach(function (e) { if (lepesek.indexOf(e.lepes) >= 0 && !all_(e).elfogadva) all_(e).proba = 0; });
    }
  }
  /* a tervezett, kötelező mezők közül mi nem volt a lapon (a kilométeróra biztosítófüggő, az nem hiány) */
  function kimaradt(lepesek) { return terv.filter(function (e) { return lepesek.indexOf(e.lepes) >= 0 && e.kotelezo && !e.ures && !all_(e).latott && e.id !== "km_ora"; }).map(function (e) { return e.cel; }); }
  function lapHibak() { return mezok().filter(function (m) { return !letiltott(m) && (m.el.classList.contains("error--text") || m.el.querySelector(".v-messages__message") && m.el.querySelector(".error--text")); }).map(function (m) { return { n: m.felirat || m.fejlec, u: V.txt(m.el.querySelector(".v-messages__message")) || "a számoló hibát jelez" }; }).filter(function (x) { return x.n; }); }
  /* Vissza: true = továbbjutottunk; false = a hívó ellenőrizze újra a lapot (a számoló hibái a szHiba-ban) */
  async function tovabb(ut, mas) {
    await pihen(0, ut); if (V.nyilIsmeretlen().length) return false; await nyilPipal(ut);
    function gomb() { var bz = V.biztonsagi(), g = [].slice.call(document.querySelectorAll("button")).filter(function (b) { return V.lathato(b) && norm(V.txt(b)) === "tovább" && !(bz && bz.contains(b)); }); return g.length === 1 ? g[0] : null; }
    var g = await varj(function () { var x = gomb(); return mas() ? true : x && !x.disabled ? x : null; }, 20000, ut); if (mas()) return true;
    if (!g && V.nemetUjra()) { nemEleg = true; return false; }   // valamelyik „nem” miatt nem él a gomb: visszakérdezünk
    if (!g || !V.nyilRendben()) { await kezzel(g ? "Jelölőnégyzet vár rád" : "Nem tudok továbblépni", g ? "Van a lapon egy jelölőnégyzet, amelyet nem tudok elolvasni. Döntsd el a számolóban, és ott nyomd meg a Továbbot." : "Nem találom egyértelműen a Tovább gombot, vagy nem él. Nyomd meg kézzel a számolóban.", ut, mas); return mas(); }
    if (ut === "Alapadatok" && lepes() === "C") futoBonusz = lapErtek("Aktuális KGFB bónusz fokozata");
    mutat({ mod: "fut", cim: "Továbblépek", szoveg: "Várok a számolóra…" }); V.kattint(g, "tovabb", { atnezve: atnezve });
    var t = V.ido() + IDO.tovabb, h = [], hivtam = false;
    while (V.ido() < t) { await pihen(200, ut); if (mas()) return true; h = lapHibak(); if (h.length && V.ido() > t - IDO.tovabb + 1500) break; if (!hivtam && document.hidden && V.ido() > t - IDO.tovabb + 15000) { hivtam = true; await elore(ut); t = V.ido() + IDO.tovabb; } }
    if (!h.length && V.nemetUjra()) { nemEleg = true; return false; }
    if (!h.length) { await kezzel("Nem lépett tovább", "A számoló nem válaszolt időben. Nézd meg a lapját, majd folytatom.", ut, mas); return mas(); }
    h.forEach(function (x) { szHiba[x.n] = x.u; var a = allapot["?|" + x.n]; if (a) a.elfogadva = false; terv.forEach(function (e) { if (norm(e.cel) === x.n || e.alt.some(function (y) { return norm(y) === x.n; })) all_(e).elfogadva = false; }); });
    return false;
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
    var v = KGFB.ASSZISZTENCIA.filter(function (x) { return x.id === assz; })[0], baj = "", kell = v && { nem: v.id === "nem", nev: v.cel, ar: v.ar, mutat: v.nev };
    function gomb(sz) { return [].slice.call(d.querySelectorAll("button")).filter(function (b) { return V.lathato(b) && V.txt(b).toUpperCase() === sz; }); }
    for (;;) {
      baj = ""; if (kell) {
        mutat({ mod: "fut", cim: "Asszisztencia", szoveg: kell.mutat }); await pihen(400, ut);
        if (kell.nem) { var n = gomb("NEM KÖTÖM MEG"); if (n.length === 1 && !csomagok(d).some(function (x) { return x.b.checked; })) { V.kattint(n[0], "assz_gomb"); break; } baj = "Az ablak másképp néz ki, mint vártam."; }
        else {
          var cs = csomagok(d), j = cs.filter(function (x) { return x.nev === kell.nev && x.ar === kell.ar; }), g = gomb("MEGKÖTÖM");
          if (cs.length !== 3 || j.length !== 1 || g.length !== 1) baj = "A csomag neve vagy ára eltér attól, amit beállítottál.";
          else if (cs.some(function (x) { return x.b.checked && x !== j[0]; })) baj = "Már másik csomag van kijelölve.";
          else {
            if (!j[0].b.checked) V.kattint(j[0].b, "assz_jelol"); await pihen(300, ut);
            var most = csomagok(d).filter(function (x) { return x.b.checked; });
            if (most.length === 1 && most[0].nev === kell.nev && most[0].ar === kell.ar) { V.kattint(g[0], "assz_gomb"); break; } baj = "Nem sikerült kijelölni a csomagot.";
          }
        }
      }
      var lat = csomagok(d).filter(function (x) { return x.nev && x.ar; }).map(function (x) { return { nev: x.nev, ar: String(x.ar) }; }), valasz = null;
      await kerdez("Válaszd ki az asszisztenciát", [{ q: { tipus: "assz", k: "", cimke: "Asszisztencia", lista: lat, mienk: v ? v.nev : "", megj: baj || "ehhez a fokozathoz még nem kérdeztük" }, alk: function (x) { valasz = x.v === "nem" ? { nem: true, mutat: "Nem kér" } : lat.some(function (l) { return l.nev === x.nev && l.ar === x.ar; }) ? { nev: x.nev, ar: +x.ar, mutat: x.nev } : null; } }], ut, { figyel: function () { return !d.isConnected || !V.lathato(d); } });
      if (!valasz) break; kell = valasz;   // a számolóban intézte el
    }
    asszKesz = true; asszMikor = V.ido();
  }
  /* ---------- nyitott ablakok: soha nem adjuk fel miattuk, megvárjuk, amíg bezáródnak ----------
     Vissza, ha 1,5 mp óta nincs nyitott ablak. A későn jövő asszisztencia-ablakot a szokásos lépés intézi (asszNal: inkább térjen vissza, a hívó kezeli). Az ismeretlen ablak CÍMÉT kiírjuk; ha bezárják, magától folytatja. */
  async function ablakVar(ut, asszNal) {
    var ota = 0, kezd = 0, a, d, db = 0;
    for (;;) {
      await pihen(150, ut); d = asszAblak(); if (d && asszNal) return;
      if (d && db < 2 && (!asszKesz || V.ido() - asszMikor > 4000)) { db++; await asszisztencia(d, ut); asszMikor = V.ido(); ota = kezd = 0; continue; }
      a = V.ablakok(); if (!a.length) { kezd = 0; if (!ota) ota = V.ido(); if (V.ido() - ota >= 1500) return; continue; }
      ota = 0; if (!kezd) kezd = V.ido(); var tolt = !a.some(function (x) { return [].some.call(x.querySelectorAll("button, input, [role=button]"), V.lathato); }), n = V.ablakNev(KGFB.jellemzo(adat));
      if (V.ido() - kezd < (tolt ? 60000 : 4000)) mutat({ mod: "fut", cim: "Várok a számolóra", szoveg: "Egy ablak van nyitva, megvárom, amíg bezáródik." });
      else mutat({ mod: "var", hiv: true, cim: "Ablak van nyitva a számolóban", szoveg: (n ? "A címe: „" + n + "”. " : "") + "Intézd el ott; ha bezáródik, magamtól folytatom." });
    }
  }
  var asszMikor = 0;
  /* ---------- bónusz ellenőrzése a díjak lapján ----------
     „Bónusz besorolás évforduló után: B3” (a szöveg több elemre is szakadhat). Ha nincs a lapon, nem akadály. */
  var futoBonusz = "", bonuszOk = "";
  function utanBonusz() { var re = /b[óo]nusz\s+besorol[áa]s\s+[ée]vfordul[óo]\s+ut[áa]n\s*:?\s*(B\s?10|B\s?[1-9]|A\s?0|M\s?[1-4])(?![0-9])/gi, t = V.txt(document.body), r = {}, x; while ((x = re.exec(t))) r[x[1].replace(/\s/g, "").toUpperCase()] = 1; return Object.keys(r).sort(); }
  /* Kármentesen a most futó fokozat + 1 kell, hogy álljon. Eltérésnél kérdés, és addig se mentés, se választás. Kárnál nem számolunk. */
  async function bonuszNez(ut) {
    for (;;) {
      var lat = utanBonusz(), futo = futoBonusz || adat.bonusz || "", v = adat.kar === "nem" ? KGFB.kovBonusz(futo) : "", s = lat.join(", "), jel = futo + ">" + s; if (!lat.length || !v || s === v || bonuszOk === jel || valaszok.some(function (y) { return y.k === "bonusz" && y.lattuk === jel && y.v === "jo"; })) return true;
      var d = ""; await kerdez("Nem egyezik a bónusz", [{ q: { tipus: "bonusz", k: "bonusz", cimke: "Bónuszfokozat", most: s, varhato: v, futo: futo, jel: jel, megj: "a számoló mást vár az évforduló után, mint ami kármentesen kijön" }, alk: function (x) { d = x.v; } }], ut);
      if (d === "jo") bonuszOk = jel; if (d === "allj") { vege("Megálltam a bónusz miatt", "Semmi nem ment el. Nézd meg az oldalon a bónuszfokozatot, és utána nyomd meg a Folytatást.", true); return false; }
    }
  }
  /* ---------- mentés („Később folytatom”), egyszer; a visszajelzést a lapról olvassuk, sikert csak a jelére mondunk ---------- */
  function engedely(mi) { return chrome.runtime.sendMessage({ t: "egyszer", mi: mi }).then(function (r) { return !!(r && r.ok); }, function () { return false; }); }   // a háttér jegyzi: újratöltés után sincs második
  function lapszoveg() { var r = {}; [].forEach.call(document.querySelectorAll(".vue-notification-wrapper, .v-alert, .v-snack, .v-snack__content, [role=alert], .v-dialog--active, [role=dialog]"), function (x) { if (V.lathato(x) && !x.closest("kgfb-panel")) r[V.txt(x)] = 1; }); return r; }
  async function mentsd(ut) {
    var nincs_ = fokozat === 2 ? kimaradt(["E"]) : [], hiany = nincs_.length ? " Ezt nem találtam a lapon: " + nincs_.join(", ") + "." : "";
    var ub = utanBonusz(), bon = ub.length ? " Bónusz az évforduló után: " + ub.join(", ") + "." : "", kezzel = "Mentsd el te a számolóban a „Később folytatom” gombbal.", g = await varj(V.mentesGomb, IDO.tovabb, ut); if (!g) return vege("Nem tudtam menteni", "Nem találom egyértelműen a „Később folytatom” gombot. " + kezzel, true);
    /* Az engedélyt csak közvetlenül a kattintás előtt használjuk el; ha a gomb mégsem nyomható (ablak jött fel), visszaadjuk, és újra várunk */
    for (var kor = 0, elotte, dontes = "", ok; ; kor++) {
      await ablakVar(ut); mutat({ mod: "fut", cim: "Mentem", szoveg: "Megnyomom a „Később folytatom” gombot…" }); await pihen(300, ut); if (V.ablakok().length) continue;
      if (!(await varj(V.mentesGomb, IDO.tovabb, ut)) || kor > 200) return vege("Nem tudtam menteni", "Nem találom egyértelműen a „Később folytatom” gombot. " + kezzel, true);
      if (!(await engedely("mentes"))) return vege("Már mentettem egyszer", "Másodszor nem nyomom meg. Nézd meg, sikerült-e; ha nem, mentsd el kézzel.", true); if (!el) return;
      elotte = lapszoveg(); ok = V.mentes(V.mentesGomb()); if (!ok || ok === "már megnyomta") break; await kuldd("egyszer_vissza", { mi: "mentes" }); await pihen(300, ut);
    }
    function nez(e) { if (!e.isTrusted || !e.target.closest) return; var b = e.target.closest("button"); if (b && b.closest(".v-dialog, [role=dialog]")) { var s = norm(V.txt(b)); if (s === "mégse" || s === "elfogadom") dontes = s; } }
    document.addEventListener("click", nez, true);
    try {
      var t = V.ido() + 30000, volt = false, nincs = 0, hibas = false, ablakHiba = 0;
      while (V.ido() < t) {
        await alszik(250); if (!el || (await biztVar() && !el)) return; if (V.utvonal() !== ut && ismert(V.utvonal())) break;
        if (V.mentesRendbenGomb()) {
          if (!(await engedely("rendben"))) return vege("Nyomd meg te a Rendbent", "A „Mentés sikeres” ablakban már nyomtam egyszer, újra nem nyomom.", true);
          var r = V.mentesRendben(V.mentesRendbenGomb()); if (r && r !== "már megnyomta" && ablakHiba++ < 100) { await kuldd("egyszer_vissza", { mi: "rendben" }); continue; } if (r) return vege("Nyomd meg te a Rendbent", "A mentés a „Mentés sikeres” ablak Rendben gombjával véglegesül.", true);
          mutat({ mod: "fut", cim: "Mentem", szoveg: "Megnézem, mit válaszol a számoló…" }); var t2 = V.ido() + 6000, e2 = lapszoveg();
          while (V.ido() < t2) { await alszik(250); await biztVar(); if (!el) return; hibas = Object.keys(lapszoveg()).some(function (x) { return !e2[x] && /sikertelen|nem siker[üu]lt|hiba/i.test(x); }); if (hibas) break; }
          return hibas ? vege("A számoló hibát jelez", "A mentés talán nem sikerült. Nézd meg a képernyőn.", true) : vege("Elmentve", "A számoló ezt írta: „Mentés sikeres”. Lehet, hogy az ügyfél e-mailt kap a folytató linkkel." + bon + hiany, false, true);
        }
        if (V.ablak("Nyilatkozat")) { volt = true; nincs = 0; t = Math.max(t, V.ido() + 30000); if (Date.now() > lejar) break; mutat({ mod: "var", hiv: true, cim: "Egy nyilatkozat vár rád", szoveg: "A mentéshez a számoló egy nyilatkozatot kér. Olvasd el, és dönts ott. Elfogadás után befejezem a mentést." }); continue; }
        if (volt && dontes !== "elfogadom" && ++nincs > 8) return vege("Nem mentettük el", "A nyilatkozat elfogadása nélkül a számoló nem ment. A lap nyitva maradt, kézzel folytathatod.", true);
        if (Object.keys(lapszoveg()).some(function (x) { return !elotte[x] && /sikertelen|nem siker[üu]lt|hiba/i.test(x); })) return vege("A számoló hibát jelez", "A mentés talán nem sikerült. Nézd meg a képernyőn.", true);
        if (Object.keys(lapszoveg()).some(function (x) { return !elotte[x] && /ment[ée]s.{0,20}siker|sikeres.{0,20}ment|elmentett/i.test(x); }) && !V.ablakok().length) return vege("Elmentve", "A számoló sikeres mentést jelzett. Lehet, hogy az ügyfél e-mailt kap a folytató linkkel." + bon + hiany, false, true);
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
      var k = dijKep(); if (k !== regi) { regi = k; ota = V.ido(); } else if (/^[1-9]\d*\|0\|1$/.test(k) && V.ido() - ota > 3000) { await ablakVar(ut); if (!(await bonuszNez(ut)) || !el) return; return mentsd(ut); }
      mutat({ mod: "fut", cim: "Díjszámítás", szoveg: "Várom, hogy minden díj megjöjjön, utána elmentem…" }); await pihen(300, ut);
    }
    vege("Nem készült el a díjszámítás", "3 percig vártam. Ha megjöttek a díjak, mentsd el te a „Később folytatom” gombbal.", true);
  }
  /* A biztosító kiválasztása a csikoscsapat.hu-n megadott szabály szerint. Bármi kétes, holtverseny, közben változó díj: kérdés az oldalon. Az ember közben itt is választhat. */
  async function valaszd(ut, miert) {
    var regi = "", ota = V.ido(), t0 = V.ido(); function itt() { return !!asszAblak(); }
    for (;;) {
      if (itt()) return; var k = KGFB_DIJ.kep(); if (k !== regi) { regi = k; ota = V.ido(); } else if (/^.+#0$/.test(k) && V.ido() - ota > 3000) break;
      if (V.ido() - t0 > 180000) { await kezzel("Nem készült el a díjszámítás", "3 percig vártam. Nézd meg a számolót, szükség esetén frissítsd a lapját.", ut, itt); t0 = V.ido(); }
      mutat({ mod: "fut", cim: "Díjszámítás", szoveg: V.ido() - t0 > IDO.dijak ? "A díjak a szokásosnál lassabban töltenek, várok…" : "Várom, hogy minden díj megjöjjön…" }); await pihen(300, ut);
    }
    await ablakVar(ut, true); if (itt()) return; if (!(await bonuszNez(ut)) || !el) return;
    var cs = KGFB_DIJ.csempek(), d = miert ? { miert: miert } : KGFB_DIJ.dont(cs, bizt), v = d.jo;
    if (!v) {
      var lat = cs.filter(function (c) { return c.nevek.length === 1 && c.dijak.length === 1; }).map(function (c) { return { biztosito: c.nevek[0], dij: c.dijak[0] }; }).sort(function (a, b) { return a.dij - b.dij; });
      if (!lat.length) return kezzel("Válassz biztosítót a számolóban", "Nem tudtam kiolvasni a díjakat. Nyomd meg ott a Kiválasztom, majd a Megkötöm gombot.", ut, itt);
      await kerdez("Válassz biztosítót", [{ q: { tipus: "bizt", k: "", cimke: "Melyik biztosító legyen?", lista: lat, rejtve: cs.length - lat.length, bonusz: utanBonusz().join(", "), megj: d.miert || "" }, alk: function (x) { v = lat.filter(function (l) { return l.biztosito === x.biztosito && l.dij === x.dij; })[0]; } }], ut, { figyel: itt, szoveg: "Válaszolj a csikoscsapat.hu-n, vagy nyomd meg itt a Kiválasztom, majd a Megkötöm gombot.", csakOtt: true });
      if (!v) return itt() ? undefined : "";
    }
    v = { biztosito: v.biztosito, dij: v.dij, sorszam: ++dontesSz }; mutat({ mod: "fut", cim: "Kiválasztom a biztosítót", szoveg: "Ellenőrzöm a nevet és a díjat…" });
    var ok; while ((ok = V.kivalaszt(v)) === "ablak van nyitva") { await ablakVar(ut, true); if (itt()) return; } if (ok) return "Közben megváltoztak a díjak, ezért újra kérdezem.";
    await varj(function () { var x = KGFB_DIJ.doboz(); return x && x.nevek.length === 1 && x.dijak.length === 1; }, 10000, ut); await pihen(600, ut);
    while ((ok = V.megkot(v)) === "ablak van nyitva") { await ablakVar(ut, true); if (itt()) return; } if (ok) return "A kiválasztás után más biztosítót vagy díjat mutatott a számoló, ezért nem léptem tovább.";
    await varj(itt, IDO.tovabb, ut);
  }
  async function dijak(ut) {
    if (fokozat === 1) return dijakMentes(ut);
    asszKesz = false;   // visszalépés után az ablak újra megjelenik
    if (fokozat === 3) kuldG("v", null);   // új vagy megismételt választás: a korábbi biztosító és díj nem számít
    var miert = "";
    for (;;) {
      ellenor(ut); var d = asszAblak();
      if (d && !asszKesz) {
        await asszisztencia(d, ut); await varj(function () { return V.utvonal() !== ut; }, IDO.tovabb, ut); ellenor(ut);
        await kezzel("Ismeretlen következő lépés", "Az asszisztencia után nem az ajánlati adatok jöttek. Menj tovább kézzel a számolóban, az adatlapnál folytatom.", ut); asszKesz = false; continue;
      }
      if (!d) { miert = (await valaszd(ut, miert)) || ""; if (!asszAblak() && !miert) { await varj(function () { return !!asszAblak(); }, 2000, ut); if (!asszAblak()) miert = "A számoló nem lépett tovább a Megkötöm után."; } }
      await pihen(300, ut);
    }
  }

  /* induló nyilatkozatok: a jóváhagyottakat bejelöljük, az ismeretlent megkérdezzük, majd Tovább */
  async function nyilLap(ut) {
    function mas() { return lepes() !== "A"; } await pihen(500, ut); if (mas()) return;
    var ny = V.nyilIsmeretlen(); if (ny.length) await kerdez("Nyilatkozatok jóváhagyása", [nyilTetel(ny)], ut, { csakOtt: true, figyel: mas }); if (!mas()) await tovabb(ut, mas);
  }
  async function fo() {
    for (;;) {
      var u = "";
      try {
        ellenor(); await utraVar(); u = V.utvonal();
        if (u === "Dijak") { await dijak(u); if (!el) return; }
        else if (u === "AjanlatAdatok" && fokozat === 1) return vege("Továbbléptél", "A Díjszámítás fokozat a díjaknál véget ér, ezért kikapcsoltam. Mentés nem történt. Innen kézzel folytasd.", true);
        else if (u === "AjanlatAdatok") {
          mutat({ mod: "fut", cim: "Ajánlati adatok", szoveg: "Várok, hogy betöltsön a lap…" });
          if (!(await varj(function () { return van("Alvázszám") || van("Anyja neve"); }, IDO.lap, u))) { await kezzel("Nem ismerem fel a lapot", "Nézd meg a számolót. Ha betöltött, folytatom.", u); continue; }
          await pihen(600, u); if (link) await nyugodt(u); do { await hibatlanig(["E"], "Ajánlati adatok", u); if (fokozat === 2) { await mentsd(u); return; } } while (!(await tovabb(u, function () { return V.utvonal() !== u; })));
        } else {
          var l = lepes(), t = V.ido();
          while (!l || l === "A") {
            if (tavoli()) { await pihen(250, u); l = lepes(); continue; }   // a figyel() mindjárt megáll
            if (l === "A") { t = V.ido(); await nyilLap(u); }
            else if (V.ido() - t > IDO.lap) { await kezzel("Nem ismerem fel a lapot", "Nézd meg a számolót. Ha betöltött, folytatom.", u, function () { return !!lepes(); }); t = V.ido(); }
            else if (V.ido() - t > 700) mutat({ mod: "var", cim: "Várok a számolóra", szoveg: "Betölt az oldal…" });
            await pihen(250, u); l = lepes();
          }
          if (link) { mutat({ mod: "fut", cim: "Előre kitöltött adatok", szoveg: "Megvárom, amíg a számoló betölti őket…" }); await nyugodt(u); if (!atnezJel && lepes() === "C") atnezJel = atnezTetel().q.jel; }
          var lepesek = l === "B" ? ["B"] : link ? ["B", "C"] : ["B", "C"].filter(function (x) { return x === "C" || kerdesFej(); });
          minden = !!adat.kar && adat.kar !== "nem" && lepesek.indexOf("C") >= 0; await hibatlanig(lepesek, l === "B" ? "Átkötés és elérhetőség" : "Autó és ügyfél", u);
          var most = l; if (lepes() !== most) continue;
          while (!(await tovabb(u, function () { return V.utvonal() !== u || (lepes() && lepes() !== most); }))) await hibatlanig(lepesek, l === "B" ? "Átkötés és elérhetőség" : "Autó és ügyfél", u);   // hiba után előbb újra ellenőrzünk
        }
      } catch (e) { if (e instanceof Megszakadt) return; if (!(e && (e.ujut || (e.tiltott && (V.utvonal() !== u || V.biztonsagi()))))) throw e; }   // lapváltás közben megtagadott kattintás: nem hiba, az új lapnál folytatjuk
    }
  }
})();
