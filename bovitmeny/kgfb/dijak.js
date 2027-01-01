/* A díjak lapjának olvasója (csak olvas): csempék, a „Választott biztosítások” doboz, és belőlük a biztosító neve meg az éves díj. A gombokhoz a vedelem.js nyúl, és előtte ezt kérdezi meg. */
var KGFB_DIJ = (function () {
  "use strict";
  var V = KGFB_VED, norm = V.norm;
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
    var fej = fejlec(), doboz = fej, kiv = feliratos("kiválasztva"), helyek = [];
    for (var i = 0; doboz && i < 8 && !doboz.contains(gomb); i++) doboz = doboz.parentElement; if (!doboz || !doboz.contains(gomb) || doboz === document.body) return null; helyek.push(doboz);
    if (kiv.length > 1) return null;
    if (kiv.length) { var osszes = kiv.concat(feliratos("kiválasztom")), cs = kiv[0]; while (cs.parentElement && cs.parentElement !== document.body && osszes.filter(function (x) { return cs.parentElement.contains(x); }).length === 1 && !cs.parentElement.contains(doboz)) cs = cs.parentElement; helyek.push(cs); }
    var b = {}, d = {}, rossz = false; helyek.forEach(function (h) { var x = biztositok(h), y = evesDijak(h); if (x.length > 1 || y.length > 1) rossz = true; x.forEach(function (n) { b[n] = 1; }); y.forEach(function (n) { d[n] = 1; }); });
    b = Object.keys(b); d = Object.keys(d); return !rossz && b.length === 1 && d.length === 1 ? { biztosito: teljesNev(b[0]), dij: d[0] } : null;
  }
  function fejlec() { return feliratos("választott biztosítások")[0] || feliratos("választott biztosítás")[0] || null; }
  /* A díjcsempék. nevek / dijak: pontosan egy elem kell ahhoz, hogy egyértelmű legyen. */
  function csempek() {
    var k = feliratos("kiválasztom"), kiv = feliratos("kiválasztva"), osszes = k.concat(kiv), d = doboz();
    return osszes.map(function (l) { var cs = l; while (cs.parentElement && cs.parentElement !== document.body && osszes.filter(function (x) { return cs.parentElement.contains(x); }).length === 1 && !(d && cs.parentElement.contains(d.el))) cs = cs.parentElement; return { gomb: l.closest("button") || l, kiv: kiv.indexOf(l) >= 0, nevek: biztositok(cs).map(teljesNev), dijak: evesDijak(cs) }; });
  }
  function doboz() { var x = fejlec(); for (var i = 0; x && i < 8 && x !== document.body; i++, x = x.parentElement) { var g = [].slice.call(x.querySelectorAll("button, [role=button]")).filter(function (b) { return norm(V.txt(b)) === "megkötöm" && V.lathato(b); }); if (g.length) return { el: x, gomb: g.length === 1 ? g[0] : null, nevek: biztositok(x).map(teljesNev), dijak: evesDijak(x) }; } return null; }
  /* nyugszanak-e a díjak: ha két hívás között ez nem változik */
  function kep() { return csempek().map(function (c) { return c.nevek.join("+") + ":" + c.dijak.join("+"); }).join("|") + "#" + [].slice.call(document.querySelectorAll(".v-progress-circular, .v-progress-linear, .v-skeleton-loader")).filter(V.lathato).length; }
  /* A szabály alkalmazása (tiszta). Vissza: { jo: { biztosito, dij } } vagy { miert }. Holtversenynél, olvashatatlan csempénél kérdezünk. */
  function dont(lista, szabaly) {
    var jo = lista.filter(function (c) { return c.nevek.length === 1 && c.dijak.length === 1; }).map(function (c) { return { biztosito: c.nevek[0], dij: c.dijak[0] }; });
    function legolcsobb() {
      if (!jo.length) return { miert: "Nem tudtam egyértelműen kiolvasni a díjakat." }; var min = Math.min.apply(null, jo.map(function (x) { return +x.dij; })), m = jo.filter(function (x) { return +x.dij === min; });
      if (lista.some(function (c) { return (c.nevek.length !== 1 || c.dijak.length !== 1) && !(c.dijak.length && c.dijak.every(function (d) { return +d > min; })); })) return { miert: "Van olyan ajánlat, amelyet nem tudtam egyértelműen kiolvasni, ezért nem döntöm el, melyik a legolcsóbb." };
      return m.length === 1 ? { jo: m[0] } : { miert: "Több biztosító is ugyanannyi, ez a legolcsóbb díj." };
    }
    if (!szabaly || szabaly.szabaly === "kerdez") return { miert: "" }; if (szabaly.szabaly === "legolcsobb") return legolcsobb();
    var n = jo.filter(function (x) { return x.biztosito === szabaly.nev; }); if (n.length === 1) return { jo: n[0] }; if (n.length > 1) return { miert: szabaly.nev + " többször is szerepel, különböző díjjal." };
    return szabaly.potlek === "legolcsobb" ? legolcsobb() : { miert: szabaly.nev + " most nem ad ajánlatot." };
  }
  return { valasztas: valasztas, csempek: csempek, doboz: doboz, kep: kep, dont: dont, biztositok: biztositok, teljesNev: teljesNev };
})();
