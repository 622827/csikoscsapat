/* 3. fokozat, a Nyilatkozatok lap. A nyilatkozatokat az EMBER pipálja; itt csak nézzük, készen vannak-e, és jóváhagyást kérünk a csikoscsapat.hu lapján.
   A Nyilatkozatok lap a nevet, rendszámot, biztosítót, díjat nem írja ki: az összesítő útközben gyűlik (kitolto.js gyujto(), hatter.js osszeallit()), és a tarifa azonosítójához van kötve. Itt azt nézzük, hogy a cím ÉS a kiírt „Tarifa azonosító” ugyanaz-e.
   „Ajánlatot teszek” csak ott adott, egyszeri jóváhagyás után, egyszer. A sorrend: újraolvasás → a háttér elhasználja a jóváhagyást (lenyomat egyezik) → szinkron utolsó ellenőrzés → KGFB_VED.veglegesit. Hibánál nincs újrapróbálás. */
var KGFB_VEG = (function () {
  "use strict";
  var V = KGFB_VED, P = KGFB_PANEL, norm = V.norm, el = false, lejar = 0, kert = "", kertUt = "", tilt = "", dolgozik = false, nyomtuk = false, ora = 0, stabil = "", ota = 0;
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
  /* ---------- a kiválasztott biztosító és éves díj a Dijak lapról (a doboz „Megkötöm” gombjának megnyomásakor) ----------
     Két hely: a „Választott biztosítások” doboz és a „Kiválasztva” feliratú csempe. Ami mindkettőben olvasható, annak egyeznie kell. Bármi kétes → null, és akkor nincs jóváhagyás. */
  var BIZTOSITOK = [["Alfa", /\balfa\b|\baegon\b/], ["Allianz", /\ballianz/], ["CIG", /\bcig\b/], ["Generali", /\bgenerali/], ["Genertel", /\bgenertel/], ["Gránit", /\bgr[áa]nit/], ["Groupama", /\bgroupama/], ["K&H", /\bk ?& ?h\b|\bkh\b/], ["Közép-európai", /\bk[öo]be\b|k[öo]z[ée]p ?eur[óo]pai/], ["Magyar Posta", /\bposta/], ["Signal", /\bsignal/], ["UNION", /\bunion\b/], ["UNIQA", /\buniqa/]];
  function teljesNev(rov) { var j = KGFB.TERKEP.biztosito.opciok.map(function (o) { return o.ertek; }).filter(function (x) { return x.toLowerCase().indexOf(rov.toLowerCase()) === 0; }); return j.length === 1 ? j[0] : rov; }
  /* HONNAN derül ki a biztosító neve: látható szöveg, kép alt / title / aria-label, svg title, a logó fájlneve. Új helyet ide vegyél fel. */
  function nevForrasok(x) {
    var r = [V.txt(x)]; [x].concat([].slice.call(x.querySelectorAll("*"))).forEach(function (y) { ["alt", "title", "aria-label"].forEach(function (a) { r.push(y.getAttribute(a) || ""); }); if (y.tagName.toLowerCase() === "title") r.push(y.textContent); if (y.tagName === "IMG" && !/^data:/.test(y.src)) r.push(y.src.split(/[?#]/)[0].split("/").pop()); });
    return r.map(function (s) { return String(s).toLowerCase().replace(/[_\-.\/]+/g, " "); });
  }
  function biztositok(x) { var f = nevForrasok(x); return BIZTOSITOK.filter(function (b) { return f.some(function (s) { return b[1].test(s); }); }).map(function (b) { return b[0]; }); }
  /* csak az évesnek jelölt összeg számít: „45 000 Ft / év” vagy „éves díj: 45 000 Ft” (a negyedéves, féléves nem) */
  function evesDijak(x) { var t = V.txt(x), r = {}, m, re1 = /(\d{1,3}(?:[ .]\d{3})+|\d{4,7})\s*(?:Ft|HUF)\s*\/\s*év/gi, re2 = /(?:^|[\s(:])éves[^\d]{0,30}?(\d{1,3}(?:[ .]\d{3})+|\d{4,7})\s*(?:Ft|HUF)/gi; while ((m = re1.exec(t))) r[m[1].replace(/\D/g, "")] = 1; while ((m = re2.exec(t))) r[m[1].replace(/\D/g, "")] = 1; return Object.keys(r); }
  function feliratos(szoveg) { return [].slice.call(document.body.querySelectorAll("*")).filter(function (x) { return !x.closest(".v-dialog, [role=dialog]") && norm(V.txt(x)) === szoveg && V.lathato(x) && ![].some.call(x.children, function (y) { return norm(V.txt(y)) === szoveg; }); }); }
  function valasztas(gomb) {
    var fej = feliratos("választott biztosítások")[0] || feliratos("választott biztosítás")[0], doboz = fej, kiv = feliratos("kiválasztva"), helyek = [];
    for (var i = 0; doboz && i < 8 && !doboz.contains(gomb); i++) doboz = doboz.parentElement; if (!doboz || !doboz.contains(gomb) || doboz === document.body) return null; helyek.push(doboz);
    if (kiv.length > 1) return null;
    if (kiv.length) { var osszes = kiv.concat(feliratos("kiválasztom")), cs = kiv[0]; while (cs.parentElement && cs.parentElement !== document.body && osszes.filter(function (x) { return cs.parentElement.contains(x); }).length === 1 && !cs.parentElement.contains(doboz)) cs = cs.parentElement; helyek.push(cs); }
    var b = {}, d = {}, rossz = false; helyek.forEach(function (h) { var x = biztositok(h), y = evesDijak(h); if (x.length > 1 || y.length > 1) rossz = true; x.forEach(function (n) { b[n] = 1; }); y.forEach(function (n) { d[n] = 1; }); });
    b = Object.keys(b); d = Object.keys(d); return !rossz && b.length === 1 && d.length === 1 ? { biztosito: teljesNev(b[0]), dij: d[0] } : null;
  }

  /* a lapon kiírt „Tarifa azonosító: <azonosító> / <tarifa>” második fele; ha nincs vagy többféle, üres */
  function kiirtTid() { var r = {}; [].forEach.call(document.body.querySelectorAll("*"), function (x) { if (x.closest("kgfb-panel, script, style") || x.children.length > 3) return; var t = V.txt(x), m = t.length < 300 && /tarifa azonos[íi]t[óo]\s*:?\s*[^\s\/]+\s*\/\s*([^\s\/]+)/i.exec(t); if (m && V.lathato(x)) r[m[1]] = 1; }); r = Object.keys(r); return r.length === 1 ? r[0] : ""; }
  var osszeg = null, tid = "", miert = "", MIERT = {
    valasztas: "Nem láttam biztosan, melyik biztosítót és milyen éves díjjal választottátok.", adat: "Nem tudtam minden adatot kiolvasni az ajánlati lapról.", tarifa: "Nem ugyanaz a tarifa van nyitva, mint amelyiket kiválasztottátok.", elter: "A számolóban más név vagy rendszám áll, mint amit megadtál."
  };
  function kulcs() { var o = olvas(); return JSON.stringify([V.tid(), kiirtTid(), o.nev, o.rendszam, o.biztosito, o.dij]); }
  function baj() {   // miért nem ajánlható fel a jóváhagyás; "" = minden rendben
    if (!osszeg) return MIERT[miert] || MIERT.adat; if (!tid || V.tid() !== tid) return MIERT.tarifa;
    var k = kiirtTid(), o = olvas(); if (!k) return "Nem találom a lapon a tarifa azonosítóját."; if (k !== tid) return MIERT.tarifa;
    /* ha a lap mégis kiír valamit, az nem mondhat mást */
    if ((o.nev && !KGFB.azonos(o.nev, osszeg.nev)) || (o.rendszam && !KGFB.azonos(o.rendszam, osszeg.rendszam)) || (o.dij && o.dij !== osszeg.dij) || (o.biztosito && biztositok({ innerText: o.biztosito, querySelectorAll: function () { return []; }, getAttribute: function () { return ""; }, tagName: "I" }).map(teljesNev).join() !== osszeg.biztosito)) return "A lapon más adat áll, mint amit útközben olvastam.";
    return "";
  }

  function indul(m) {
    if (el) return; el = true; lejar = m.lejar; osszeg = m.osszeg || null; tid = m.tid || ""; miert = m.miert || ""; V.fokozat(3);
    P.nyit({ folytat: function () { tilt = ""; kert = ""; }, leallit: function () { vege("Leállítva", "Innen kézzel folytassátok.", "torol"); }, bezar: P.zar });
    chrome.runtime.onMessage.addListener(uzenet); document.addEventListener("click", emberi, true);
    if (m.elhasznalva) { nyomtuk = true; P.mutat({ mod: "kezi", cim: "Megnézem, elment-e", szoveg: "Az ajánlat gombját már megnyomtam, újra nem nyomom meg." }); return figyeld(null, V.utvonal() === "Nyilatkozatok" ? 0 : 20000); }   // újratöltés a gombnyomás után
    ora = setInterval(kor, 400); kor();
  }
  function lezar() { el = false; clearInterval(ora); document.removeEventListener("click", emberi, true); osszeg = null; kert = kertUt = stabil = ""; }
  function vege(cim, sz, uz, jo) { if (!el) return; lezar(); if (uz) kuld(uz); P.mutat({ mod: "vege", cim: cim, szoveg: sz, jo: jo, baj: !jo }); }
  /* ha az ember maga nyomja meg az „Ajánlatot teszek” gombot, a bővítmény többé nem nyomhatja meg */
  function emberi(e) { if (!e.isTrusted || nyomtuk || !e.target || !e.target.closest) return; var b = e.target.closest("button, [role=button]"); if (b && norm(V.txt(b)) === "ajánlatot teszek") vege("Te nyomtad meg", "Az ajánlat gombját kézzel nyomtad meg, ezért kikapcsoltam. Az eredményt itt, a számolóban látod.", "kezzel", true); }
  function uzenet(u, felado) {
    if (!el || !felado || felado.id !== chrome.runtime.id || !u) return;
    if (u.t === "jv_nem") { kert = ""; tilt = "A jóváhagyás elmaradt vagy lejárt. Ha mégis mehet, kérd újra."; }
    if (u.t === "veglegesits" && typeof u.engedely === "string") veglegesits(u.engedely);
  }
  function visszavon() { if (kert) { kert = ""; kuld("jv_vissza"); } }

  function kor() {
    if (!el || dolgozik || nyomtuk) return; var u = V.utvonal();
    if (Date.now() > lejar) return vege("Lejárt az idő", "Innen kézzel fejezzétek be.", "torol");
    if (["Alapadatok", "Dijak", "AjanlatAdatok", "Ajanlat"].indexOf(u) < 0 && u !== "Nyilatkozatok") { visszavon(); return P.mutat({ mod: "var", cim: "Várom, hogy betöltsön a számoló", szoveg: "Addig semmihez nem nyúlok." }); }   // átmeneti cím: csak várunk
    if (u !== "Nyilatkozatok") return vege("Elhagytátok a nyilatkozatokat", "Ezért kikapcsoltam. Innen kézzel folytassátok.", "torol");
    V.ido(); if (V.biztonsagi()) { visszavon(); return P.mutat(V.BIZT); }   // amíg az ablak nyitva van, nem kérünk jóváhagyást, és nem nyomunk semmit
    var n = V.nyilatkozatok(), k = kulcs() + location.hash, b = baj();
    if (k !== stabil) { stabil = k; ota = V.ido(); }
    if (kert && (kert !== k || !n.kesz || !V.veglegesGomb())) visszavon();
    if (!n.kesz || !V.veglegesGomb()) return P.mutat({ mod: "kezi", cim: "Az ügyfél fogadja el a nyilatkozatokat", szoveg: "Ezekhez nem nyúlok. Ha a kötelezők megvannak, a csikoscsapat.hu-n mutatom az összesítőt jóváhagyásra." });
    if (b) return P.mutat({ mod: "kezi", baj: true, cim: "Innen kézzel fejezzétek be", szoveg: b + " Ezért nem kérek jóváhagyást, az ajánlatot ti tegyétek meg." });
    if (tilt) return P.mutat({ mod: "allj", cim: "Nincs jóváhagyás", szoveg: tilt, gomb: "Kérem újra" });
    if (kert) return P.mutat({ mod: "kezi", cim: "Hagyd jóvá a csikoscsapat.hu-n", szoveg: "Átváltottam a KGFB oldalra, ott látod az összesítőt. 5 percig érvényes." });
    if (V.ido() - ota < 1200) return;   // csak nyugvó lapról kérünk jóváhagyást
    kert = k; kertUt = location.hash; kuld("jv_ker", { ut: kertUt, tid: kiirtTid() }).then(function (r) { if (r && r.ok) return; kert = ""; tilt = r && r.hiba === "nincs_oldal" ? "Nem találom a csikoscsapat.hu KGFB oldalát, ahonnan indítottad. Innen kézzel fejezzétek be." : "Nem sikerült jóváhagyást kérni."; });
  }

  async function veglegesits(engedely) {
    if (dolgozik || nyomtuk || !kert) return; dolgozik = true;
    var ut = location.hash, k = kulcs(), r = null;
    if (k + ut === kert && !baj() && !V.biztonsagi()) r = await kuld("felhasznal", { engedely: engedely, ut: ut, tid: kiirtTid() }); else await kuld("jv_vissza");
    if (!r || !r.ok) { dolgozik = false; kert = ""; tilt = "Közben megváltozott valami a számolóban. Új jóváhagyás kell."; return; }
    /* Innentől a jóváhagyás el van használva. A következő sorok egy lélegzetben (await nélkül) futnak: a lap a kattintásig nem változhat. */
    var gomb = V.veglegesGomb(), ok = !el ? "leállítva" : kulcs() !== k || baj() ? "változott a lap" : "", elotte = szovegek();
    if (!ok) { nyomtuk = true; ok = V.veglegesit(gomb, { ut: ut, elhasznalt: true }); }
    if (ok === "már megnyomta") return;
    if (ok) { nyomtuk = false; dolgozik = false; kert = ""; tilt = "Az utolsó ellenőrzésnél eltérést láttam (" + ok + "), ezért nem nyomtam meg. Új jóváhagyás kell."; await kuld("nem_nyomtam"); return; }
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
      await new Promise(function (r) { setTimeout(r, 400); }); if (!el) return; if (V.biztonsagi()) { bz = true; V.ido(); P.mutat(V.BIZT); continue; } if (bz) { bz = false; P.mutat(kep); }   // az ellenőrzés nem hiba és nem eredmény
      if (!elotte && V.utvonal() === "Nyilatkozatok") break; var j = jel(elotte); if (!j || j === volt) continue;
      if (j === "kod") { volt = j; t = V.ido() + lejar - Date.now(); elotte = Object.assign(elotte || {}, szovegek()); kuld("eredmeny", { mi: "kod" }); P.mutat(kep = { mod: "kezi", cim: "Megerősítő kód kell", szoveg: "Az ügyfél az e-mailben kapott kódot maga írja be. Ehhez nem nyúlok." }); continue; }
      kuld("eredmeny", { mi: j }); return j === "elkuldve" ? vege("Elment az ajánlat", "A számoló ezt jelezte vissza. Nézzétek meg a képernyőn is.", "", true) : vege("A számoló hibát jelez", "Nézd meg a képernyőn. Újra nem nyomom meg.", "");
    }
    if (!el) return; kuld("eredmeny", { mi: "bizonytalan" }); vege("Nem tudom biztosan", "Nézd meg itt a számolóban, elment-e az ajánlat. Ne indítsd újra, amíg nem biztos.", "");
  }
  return { indul: indul, olvas: olvas, jel: jel, valasztas: valasztas };
})();
