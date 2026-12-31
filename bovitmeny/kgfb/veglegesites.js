/* 3. fokozat, a Nyilatkozatok lap. A nyilatkozatokat az EMBER pipálja; itt csak nézzük, készen vannak-e, kiolvassuk az összesítőt, és jóváhagyást kérünk a csikoscsapat.hu lapján.
   „Ajánlatot teszek” csak ott adott, egyszeri jóváhagyás után, egyszer. A sorrend: újraolvasás → a háttér elhasználja a jóváhagyást (lenyomat egyezik) → szinkron utolsó ellenőrzés → KGFB_VED.veglegesit. Hibánál nincs újrapróbálás. */
var KGFB_VEG = (function () {
  "use strict";
  var V = KGFB_VED, P = KGFB_PANEL, norm = V.norm, el = false, lejar = 0, vart = null, kert = "", kertUt = "", tilt = "", dolgozik = false, nyomtuk = false, ora = 0, stabil = "", ota = 0;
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
  function kulcs(o) { return JSON.stringify([o.nev, o.rendszam, o.cim, o.biztosito, o.dij, o.kezdet]); }
  function baj(o) {   // miért nem ajánlható fel a jóváhagyás; "" = minden rendben
    var h = [["biztosito", "biztosító"], ["dij", "éves díj"], ["nev", "név"], ["rendszam", "rendszám"]].filter(function (x) { return !o[x[0]]; }).map(function (x) { return x[1]; });
    if (h.length) return "Nem tudtam egyértelműen kiolvasni: " + h.join(", ") + ".";
    if (vart && vart.nev && !KGFB.azonos(vart.nev, o.nev)) return "A számolóban más név áll, mint amit megadtál.";
    if (vart && vart.rendszam && !KGFB.azonos(vart.rendszam, o.rendszam)) return "A számolóban más rendszám áll, mint amit megadtál.";
    return "";
  }

  function indul(m) {
    if (el) return; el = true; lejar = m.lejar; vart = m.vart || null; V.fokozat(3);
    P.nyit({ folytat: function () { tilt = ""; kert = ""; }, leallit: function () { vege("Leállítva", "Innen kézzel folytassátok.", "torol"); }, bezar: P.zar });
    chrome.runtime.onMessage.addListener(uzenet); document.addEventListener("click", emberi, true);
    if (m.elhasznalva) { nyomtuk = true; P.mutat({ mod: "kezi", cim: "Megnézem, elment-e", szoveg: "Az ajánlat gombját már megnyomtam, újra nem nyomom meg." }); return figyeld(null, V.utvonal() === "Nyilatkozatok" ? 0 : 20000); }   // újratöltés a gombnyomás után
    ora = setInterval(kor, 400); kor();
  }
  function lezar() { el = false; clearInterval(ora); document.removeEventListener("click", emberi, true); vart = null; kert = kertUt = stabil = ""; }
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
    var n = V.nyilatkozatok(), o = olvas(), k = kulcs(o) + location.hash, b = baj(o);
    if (k !== stabil) { stabil = k; ota = Date.now(); }
    if (kert && (kert !== k || !n.kesz || !V.veglegesGomb())) visszavon();
    if (!n.kesz || !V.veglegesGomb()) return P.mutat({ mod: "kezi", cim: "Az ügyfél fogadja el a nyilatkozatokat", szoveg: "Ezekhez nem nyúlok. Ha a kötelezők megvannak, a csikoscsapat.hu-n mutatom az összesítőt jóváhagyásra." });
    if (b) return P.mutat({ mod: "kezi", baj: true, cim: "Innen kézzel fejezzétek be", szoveg: b + " Ezért nem kérek jóváhagyást, az ajánlatot ti tegyétek meg." });
    if (tilt) return P.mutat({ mod: "allj", cim: "Nincs jóváhagyás", szoveg: tilt, gomb: "Kérem újra" });
    if (kert) return P.mutat({ mod: "kezi", cim: "Hagyd jóvá a csikoscsapat.hu-n", szoveg: "Átváltottam a KGFB oldalra, ott látod az összesítőt. 5 percig érvényes." });
    if (Date.now() - ota < 1200) return;   // csak nyugvó lapról kérünk jóváhagyást
    kert = k; kertUt = location.hash; kuld("jv_ker", { osszeg: o, ut: kertUt }).then(function (r) { if (r && r.ok) return; kert = ""; tilt = r && r.hiba === "nincs_oldal" ? "Nem találom a csikoscsapat.hu KGFB oldalát, ahonnan indítottad. Innen kézzel fejezzétek be." : "Nem sikerült jóváhagyást kérni."; });
  }

  async function veglegesits(engedely) {
    if (dolgozik || nyomtuk || !kert) return; dolgozik = true;
    var o = olvas(), ut = location.hash, k = kulcs(o), r = null;
    if (k + ut === kert && !baj(o)) r = await kuld("felhasznal", { engedely: engedely, osszeg: o, ut: ut }); else await kuld("jv_vissza");
    if (!r || !r.ok) { dolgozik = false; kert = ""; tilt = "Közben megváltozott valami a számolóban. Új jóváhagyás kell."; return; }
    /* Innentől a jóváhagyás el van használva. A következő sorok egy lélegzetben (await nélkül) futnak: a lap a kattintásig nem változhat. */
    var gomb = V.veglegesGomb(), ok = !el ? "leállítva" : kulcs(olvas()) !== k ? "változott az összesítő" : "", elotte = szovegek();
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
    var t = Date.now() + ido, volt = "";
    while (el && Date.now() < t) {
      await new Promise(function (r) { setTimeout(r, 400); }); if (!el) return; if (!elotte && V.utvonal() === "Nyilatkozatok") break; var j = jel(elotte); if (!j || j === volt) continue;
      if (j === "kod") { volt = j; t = lejar; elotte = Object.assign(elotte || {}, szovegek()); kuld("eredmeny", { mi: "kod" }); P.mutat({ mod: "kezi", cim: "Megerősítő kód kell", szoveg: "Az ügyfél az e-mailben kapott kódot maga írja be. Ehhez nem nyúlok." }); continue; }
      kuld("eredmeny", { mi: j }); return j === "elkuldve" ? vege("Elment az ajánlat", "A számoló ezt jelezte vissza. Nézzétek meg a képernyőn is.", "", true) : vege("A számoló hibát jelez", "Nézd meg a képernyőn. Újra nem nyomom meg.", "");
    }
    if (!el) return; kuld("eredmeny", { mi: "bizonytalan" }); vege("Nem tudom biztosan", "Nézd meg itt a számolóban, elment-e az ajánlat. Ne indítsd újra, amíg nem biztos.", "");
  }
  return { indul: indul, olvas: olvas, jel: jel };
})();
