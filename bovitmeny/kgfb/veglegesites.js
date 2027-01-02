/* 3. fokozat, a Nyilatkozatok lap. A nyilatkozatok pontos szövegét és az összesítőt a csikoscsapat.hu lapján hagyja jóvá ember, ügyenként egyszer; utána itt pontosan azokat jelöljük be, és egyszer megnyomjuk a gombot.
   A Nyilatkozatok lap a nevet, rendszámot, biztosítót, díjat nem írja ki: az összesítő útközben gyűlik (kitolto.js gyujto(), hatter.js osszeallit()), és a tarifa azonosítójához van kötve. Itt azt nézzük, hogy a cím ÉS a kiírt „Tarifa azonosító” ugyanaz-e.
   „Ajánlatot teszek” csak ott adott, egyszeri jóváhagyás után, egyszer. A sorrend: újraolvasás → a háttér elhasználja a jóváhagyást (lenyomat egyezik, a nyilatkozatok szövegével együtt) → a jóváhagyott nyilatkozatok bejelölése → szinkron utolsó ellenőrzés → KGFB_VED.veglegesit. Hibánál nincs újrapróbálás. */
var KGFB_VEG = (function () {
  "use strict";
  var V = KGFB_VED, P = KGFB_PANEL, norm = V.norm, el = false, lejar = 0, kert = "", kertUt = "", tilt = "", dolgozik = false, nyomtuk = false, ora = 0, stabil = "", ota = 0, ablakOta = 0;
  var CIMKEK = {
    nev: ["neve", "név", "szerződő", "szerződő neve", "ügyfél neve"], rendszam: ["rendszám", "forgalmi rendszám"], cim: ["lakcím", "cím", "állandó lakcím", "szerződő címe"],
    biztosito: ["biztosító", "biztosító neve", "választott biztosító", "kiválasztott biztosító"], dij: ["éves díj", "éves biztosítási díj", "éves kgfb díj", "kgfb éves díj", "éves díj összesen", "fizetendő éves díj"],
    kezdet: ["kockázatviselés kezdete", "szerződés kezdete", "biztosítás kezdete"]
  };
  function kuld(t, o) { try { return chrome.runtime.sendMessage(Object.assign({ t: t }, o)).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  function dij(s) { var m = /^(\d{1,3}(?:[ .]\d{3})+|\d{4,7})\s*(?:Ft|HUF)(?:\s*\/\s*év)?$/i.exec(KGFB.szoveg(s)), n = m ? m[1].replace(/\D/g, "") : ""; return /^\d{4,7}$/.test(n) ? n : ""; }
  var ALAK = {
    nev: function (s) { return /^[^\d<>:]{3,80}$/.test(s) && / /.test(s) ? s : ""; }, rendszam: function (s) { s = s.toUpperCase(); return KGFB.hiba("rendszam", s) === "" && /\d/.test(s) ? s : ""; }, cim: function (s) { return s.length >= 5 && s.length <= 160 && !/[<>]/.test(s) ? s : ""; },
    biztosito: function (s) { return /^[^\d<>:]{3,80}$/.test(s) ? s : ""; }, dij: dij, kezdet: function (s) { return KGFB.pontos(KGFB.isoDatum(s)); }
  };
  /* Felirat → érték: „Felirat: érték” egy elemben, mező értéke, vagy a felirat utáni szomszéd elem. Csak a pontos felirat számít; ha egy adatra két különböző érték is van, az adat olvashatatlan (üres). */
  function olvas() {
    var ki = {}, lat = {}; Object.keys(CIMKEK).forEach(function (k) { lat[k] = {}; ki[k] = ""; });
    [].forEach.call(document.body.querySelectorAll("*"), function (x) {
      if (x.children.length > 3 || x.closest("kgfb-panel, script, style, button, .v-dialog, .v-menu__content") || !V.lathato(x)) return; var t = V.txt(x); if (!t || t.length > 260) return;
      Object.keys(CIMKEK).forEach(function (k) {
        var i = t.indexOf(":"), fej = norm(i > 0 ? t.slice(0, i) : t), e = ""; if (CIMKEK[k].indexOf(fej) < 0) return;
        if (i > 0 && x.children.length && (t.indexOf(":", i + 1) > 0 || [].some.call(x.children, function (y) { var s = V.txt(y), n = s.indexOf(":"); return n > 0 && norm(s.slice(0, n)) === fej && s.slice(n + 1).trim(); }))) return;   // több adatot összefogó keret, a részeit külön nézzük
        if (i > 0 && t.slice(i + 1).trim()) e = t.slice(i + 1).trim();
        else { var v = x.closest(".v-input"), b = v && v.querySelector("input:not([type=checkbox]):not([type=radio]), textarea"); if (v) e = (b && b.value) || V.txt(v.querySelector(".v-select__selection")); else for (var p = x, n = 0; p && n < 3 && !e; n++, p = p.parentElement) { if (p !== x && V.txt(p) !== t) break; if (p.nextElementSibling && V.lathato(p.nextElementSibling)) e = V.txt(p.nextElementSibling); } }
        e = KGFB.szoveg(e); e = Object.keys(CIMKEK).some(function (c) { return CIMKEK[c].indexOf(norm(e.split(":")[0])) >= 0; }) ? "" : ALAK[k](e);   // egy másik felirat nem érték
        lat[k][e || "?"] = 1;
      });
    });
    Object.keys(lat).forEach(function (k) { var l = Object.keys(lat[k]); if (l.length === 1 && l[0] !== "?") ki[k] = l[0]; });
    return ki;
  }
  /* a lapon kiírt „Tarifa azonosító: <azonosító> / <tarifa>” második fele; ha nincs vagy többféle, üres */
  function kiirtTid() { var r = {}; [].forEach.call(document.body.querySelectorAll("*"), function (x) { if (x.closest("kgfb-panel, script, style") || x.children.length > 3) return; var t = V.txt(x), m = t.length < 300 && /tarifa azonos[íi]t[óo]\s*:?\s*[^\s\/]+\s*\/\s*([^\s\/]+)/i.exec(t); if (m && V.lathato(x)) r[m[1]] = 1; }); r = Object.keys(r); return r.length === 1 ? r[0] : ""; }
  var osszeg = null, tid = "", miert = "", MIERT = {
    valasztas: "Nem láttam biztosan, melyik biztosítót és milyen éves díjjal lett kiválasztva.", adat: "Nem tudtam minden adatot kiolvasni az ajánlati lapról.", tarifa: "Nem ugyanaz a tarifa van nyitva, mint amelyiket kiválasztottad.", elter: "A számolóban más név vagy rendszám áll, mint amit megadtál."
  };
  function kulcs() { var o = olvas(); return JSON.stringify([V.tid(), kiirtTid(), o.nev, o.rendszam, o.biztosito, o.dij, nyil()]); }
  function nyil() { return V.nyilLista().map(function (p) { return { szoveg: p.szoveg, kell: p.kell }; }); }
  function baj() {   // miért nem ajánlható fel a jóváhagyás; "" = minden rendben
    if (!osszeg) return MIERT[miert] || MIERT.adat; if (!tid || V.tid() !== tid) return MIERT.tarifa;
    var k = kiirtTid(), o = olvas(); if (!k) return "Nem találom a lapon a tarifa azonosítóját."; if (k !== tid) return MIERT.tarifa;
    /* ha a lap mégis kiír valamit, az nem mondhat mást */
    if ((o.nev && !KGFB.azonos(o.nev, osszeg.nev)) || (o.rendszam && !KGFB.azonos(o.rendszam, osszeg.rendszam)) || (o.dij && o.dij !== osszeg.dij) || (o.biztosito && KGFB_DIJ.biztositok({ innerText: o.biztosito, querySelectorAll: function () { return []; }, getAttribute: function () { return ""; }, tagName: "I" }).map(KGFB_DIJ.teljesNev).join() !== osszeg.biztosito)) return "A lapon más adat áll, mint amit útközben olvastam.";
    return "";
  }

  function indul(m) {
    if (el) return; el = true; lejar = m.lejar; osszeg = m.osszeg || null; tid = m.tid || ""; miert = m.miert || ""; V.fokozat(3);
    P.nyit({ folytat: function () { tilt = ""; kert = ""; }, leallit: function () { vege("Leállítva", "Innen kézzel folytasd.", "leallitva"); }, bezar: P.zar });
    chrome.runtime.onMessage.addListener(uzenet); document.addEventListener("click", emberi, true);
    if (m.elhasznalva) { nyomtuk = true; P.mutat({ mod: "kezi", cim: "Megnézem, elment-e", szoveg: "Az ajánlat gombját már megnyomtam, újra nem nyomom meg." }); return figyeld(null, V.utvonal() === "Nyilatkozatok" ? 0 : 20000); }   // újratöltés a gombnyomás után
    (async function () { var en = ++ora; while (el && ora === en) { kor(); await V.alszik(400); } })();
  }
  function lezar() { el = false; ora++; document.removeEventListener("click", emberi, true); osszeg = null; kert = kertUt = stabil = ""; }
  function vege(cim, sz, uz, jo) { if (!el) return; lezar(); if (uz === "kezzel") kuld(uz); else if (uz) kuld("vege", { mi: uz, cim: cim, szoveg: sz }); P.mutat({ mod: "vege", cim: cim, szoveg: sz, jo: jo, baj: !jo }); }
  /* ha az ember maga nyomja meg az „Ajánlatot teszek” gombot, a bővítmény többé nem nyomhatja meg */
  function emberi(e) { if (!e.isTrusted || nyomtuk || !e.target || !e.target.closest) return; var b = e.target.closest("button, [role=button]"); if (b && norm(V.txt(b)) === "ajánlatot teszek") vege("Te nyomtad meg", "Az ajánlat gombját kézzel nyomtad meg, ezért kikapcsoltam. Az eredményt itt, a számolóban látod.", "kezzel", true); }
  function uzenet(u, felado) {
    if (!el || !felado || felado.id !== chrome.runtime.id || !u) return;
    if (u.t === "leallit") return vege(u.lejart ? "Lejárt az idő" : "Leállítva", "Innen kézzel folytasd, vagy indítsd újra a csikoscsapat.hu-n.", "");
    if (u.t === "jv_nem") { kert = ""; tilt = "Nem hagytad jóvá. Ha mégis mehet, kérd újra."; }
    if (u.t === "jv_ujra" && !dolgozik && !nyomtuk) { kert = tilt = ""; }   // új kérés megy, frissen olvasott adatokkal
    if (u.t === "veglegesits" && typeof u.engedely === "string" && Array.isArray(u.nyil)) veglegesits(u.engedely, u.nyil);
  }
  function visszavon() { if (kert) { kert = ""; kuld("jv_vissza"); } }

  function kor() {
    if (!el || dolgozik || nyomtuk) return; var u = V.utvonal();
    if (Date.now() > lejar) return vege("Lejárt az idő", "A válaszaid megvannak, a csikoscsapat.hu-n a Folytatással újraindul.", "");
    if (["Alapadatok", "Dijak", "AjanlatAdatok", "Ajanlat"].indexOf(u) < 0 && u !== "Nyilatkozatok") { visszavon(); return P.mutat({ mod: "var", cim: "Várom, hogy betöltsön a számoló", szoveg: "Addig semmihez nem nyúlok." }); }   // átmeneti cím: csak várunk
    if (u !== "Nyilatkozatok") return vege("Elhagytad a nyilatkozatokat", "Ezért kikapcsoltam. Innen kézzel folytasd.", "hiba");
    V.ido(); if (V.biztonsagi()) { visszavon(); return P.mutat(V.BIZT); }   // amíg az ablak nyitva van, nem kérünk jóváhagyást, és nem nyomunk semmit
    if (V.ablakok().length) { visszavon(); stabil = ""; if (!ablakOta) ablakOta = V.ido(); var an = V.ablakNev(osszeg ? [osszeg.nev, osszeg.rendszam, osszeg.cim] : []); return P.mutat(V.ido() - ablakOta < 4000 ? { mod: "var", cim: "Várok a számolóra", szoveg: "Egy ablak van nyitva, megvárom, amíg bezáródik." } : { mod: "var", hiv: true, cim: "Ablak van nyitva a számolóban", szoveg: (an ? "A címe: „" + an + "”. " : "") + "Intézd el ott; ha bezáródik, magamtól folytatom." }); } ablakOta = 0;   // bezárás után friss jóváhagyást kérünk
    var n = nyil(), k = kulcs() + location.hash, b = baj(), kesz = V.veglegesVan() && n.length && !V.radioNyitva();
    if (k !== stabil) { stabil = k; ota = V.ido(); }
    if (kert && (kert !== k || !kesz)) visszavon();
    if (!kesz) return V.ido() - ota < 8000 ? P.mutat({ mod: "var", cim: "Nyilatkozatok", szoveg: "Várom, hogy betöltsön a lap…" }) : P.mutat({ mod: "kezi", hiv: true, cim: V.radioNyitva() ? "Egy kérdés vár rád a számolóban" : "Innen kézzel fejezd be", szoveg: V.radioNyitva() ? "Válaszd ki a lapon, utána kérem a jóváhagyást." : "Nem találom a nyilatkozatokat vagy az „Ajánlatot teszek” gombot, ezért nem kérek jóváhagyást." });
    if (b) return P.mutat({ mod: "kezi", baj: true, hiv: true, cim: "Innen kézzel fejezd be", szoveg: b + " Ezért nem kérek jóváhagyást, az ajánlatot te tedd meg." });
    if (tilt) return P.mutat({ mod: "allj", cim: "Nincs jóváhagyás", szoveg: tilt, gomb: "Kérem újra" });
    if (kert) return P.mutat({ mod: "kezi", cim: "Hagyd jóvá a csikoscsapat.hu-n", szoveg: "Ott látod az összesítőt és a nyilatkozatokat." });
    if (V.ido() - ota < 1200) return;   // csak nyugvó lapról kérünk jóváhagyást
    kert = k; kertUt = location.hash; kuld("jv_ker", { ut: kertUt, tid: kiirtTid(), nyil: n }).then(function (r) { if (r && r.ok || !el) return; kert = ""; tilt = "Nem sikerült jóváhagyást kérni."; });
  }

  async function veglegesits(engedely, lista) {
    if (dolgozik || nyomtuk || !kert) return; dolgozik = true;
    var ut = location.hash, k = kulcs(), r = null, n = nyil(), egy = n.length === lista.length && n.every(function (p, i) { return p.szoveg === lista[i].szoveg && (lista[i].be === true || !KGFB.nyilMagatol(p)); });
    if (egy && k + ut === kert && !baj() && !V.biztonsagi() && !V.ablakok().length) r = await kuld("felhasznal", { engedely: engedely, ut: ut, tid: kiirtTid(), nyil: n }); else await kuld("jv_vissza");
    if (!r && V.ablakok().length) { dolgozik = false; kert = tilt = ""; return; }   // ablak jött fel: ha bezáródik, magától jön az új összesítő
    if (!r || !r.ok) { dolgozik = false; kert = ""; tilt = "Közben megváltozott valami a számolóban. Új jóváhagyás kell."; return; }
    /* Innentől a jóváhagyás el van használva. Előbb pontosan a jóváhagyott nyilatkozatok jönnek, aztán egy lélegzetben (await nélkül) az utolsó ellenőrzés és a gombnyomás. */
    var ctx = { ut: ut, elhasznalt: true, nyil: lista.map(function (x) { return { szoveg: x.szoveg, be: x.be === true }; }) }, ok = !el ? "leállítva" : V.vegsoPipal(ctx), t = Date.now() + 8000;
    if (!ok) { P.mutat({ mod: "kezi", cim: "Bejelölöm a nyilatkozatokat", szoveg: "Utána egyszer megnyomom az „Ajánlatot teszek” gombot." }); await V.alszik(300); while (el && !V.biztonsagi() && Date.now() < t && !(V.vegsoKesz(ctx) && V.veglegesGomb())) await V.alszik(150); }
    if (!el) return;   // közben kézzel nyomták meg vagy leállították: a háttér már tudja, a zárolás marad
    var gomb = V.veglegesGomb(), elotte = szovegek(); if (!ok) ok = V.biztonsagi() ? "biztonsági ellenőrzés" : kulcs() !== k || baj() ? "változott a lap" : !gomb && V.veglegesVan() && ctx.nyil.some(function (x) { return !x.be; }) ? "hiányzik" : "";
    if (!ok) { nyomtuk = true; ok = V.veglegesit(gomb, ctx); }
    if (ok === "már megnyomta") return;
    if (ok) { nyomtuk = false; dolgozik = false; kert = ""; tilt = ok === "hiányzik" ? "A számoló nem engedi megnyomni a gombot. Lehet, hogy egy olyan nyilatkozat is kell hozzá, amelyre nemet mondtál." : "Az utolsó ellenőrzésnél eltérést láttam (" + ok + "), ezért nem nyomtam meg. Új jóváhagyás kell."; await kuld("nem_nyomtam", { hianyzik: ok === "hiányzik" }); return; }
    P.mutat({ mod: "kezi", cim: "Megnyomtam", szoveg: "Várom, mit válaszol a számoló. Újra nem nyomom meg." }); figyeld(elotte, 90000);
  }

  /* ---------- mi lett belőle: csak a gombnyomás UTÁN megjelent szöveg számít; ha nem egyértelmű, azt mondjuk, hogy nem tudjuk ---------- */
  function szovegek() { var r = {}; [].forEach.call(document.body.querySelectorAll("*"), function (x) { if (x.children.length > 3 || x.closest("kgfb-panel, script, style") || !V.lathato(x)) return; var t = V.txt(x); if (t && t.length < 400) r[t] = 1; }); return r; }
  function jel(elotte) {
    var uj = Object.keys(szovegek()).filter(function (t) { return !elotte || !elotte[t]; });
    if (uj.some(function (t) { return /sikertelen|nem siker[üu]lt|hiba (t[öo]rt[ée]nt|l[ée]pett fel)|hib[áa]s|elutas[íi]t/i.test(t); })) return "hiba";
    if (uj.some(function (t) { return /(meger[őo]s[íi]t[őo]|ellen[őo]rz[őo]|visszaigazol[óo]|e-?mailben (kapott|k[üu]ld[öo]tt)).{0,30}k[óo]d/i.test(t); })) return "kod";
    /* sikerre csak egyértelmű, kijelentő mondat jó: feltétel vagy tagadás mellett inkább „nem tudom” */
    if (uj.some(function (t) { return t.split(/[.!?]/).some(function (s) { return !/(^|[\s,])(nem|nincs|még|ha|miután|után|kérjük|kattints\S*)(?=[\s,]|$)/i.test(s) && /aj[áa]nlat.{0,80}(sikeresen|elk[üu]ldt[üu]k|r[öo]gz[íi]tett[üu]k|megkaptuk|befogadt[áa]k)|sikeresen.{0,60}(elk[üu]ldt|r[öo]gz[íi]tett).{0,40}aj[áa]nlat|sikeres (aj[áa]nlatt[ée]tel|szerz[őo]d[ée]sk[öo]t[ée]s)(?!h|é)/i.test(s); }); })) return "elkuldve";
    return "";
  }
  async function figyeld(elotte, ido) {
    var t = V.ido() + ido, volt = "";
    var kep = { mod: "kezi", cim: "Megnyomtam", szoveg: "Várom, mit válaszol a számoló. Újra nem nyomom meg." }, bz = false;
    while (el && V.ido() < t) {
      await V.alszik(400); if (!el) return; if (V.biztonsagi()) { bz = true; V.ido(); P.mutat(V.BIZT); continue; } if (bz) { bz = false; P.mutat(kep); }   // az ellenőrzés nem hiba és nem eredmény
      if (!elotte && V.utvonal() === "Nyilatkozatok") break; var j = jel(elotte); if (!j || j === volt) continue;
      if (j === "kod") { volt = j; t = V.ido() + lejar - Date.now(); elotte = Object.assign(elotte || {}, szovegek()); kuld("eredmeny", { mi: "kod" }); P.mutat(kep = { mod: "kezi", cim: "A számoló kódot kér", szoveg: "Erre nem számítottam, ezért megálltam. Ehhez nem nyúlok." }); continue; }
      kuld("eredmeny", { mi: j }); return j === "elkuldve" ? vege("Elment az ajánlat", "A számoló ezt jelezte vissza. Nézd meg a képernyőn is.", "", true) : vege("A számoló hibát jelez", "Nézd meg a képernyőn. Újra nem nyomom meg.", "");
    }
    if (!el) return; kuld("eredmeny", { mi: "bizonytalan" }); vege("Nem tudom biztosan", "Nézd meg itt a számolóban, elment-e az ajánlat. Ne indítsd újra, amíg nem biztos.", "");
  }
  return { indul: indul, olvas: olvas, jel: jel };
})();
