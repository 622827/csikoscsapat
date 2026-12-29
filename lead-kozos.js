/* A lead rendszer közös része: a leadek.html és a Pipeline ügyei alatti lead-sor (pipeline-lead.js) ugyanebből dolgozik.
   A háttér címe, a bankok feltételei (BANKF), az egységek (SAV, ESFIX) és a belőlük számolt utókövetési állapot.
   r = a lead sora, u = az utókövetés adata (Firestore perf/<PERF_ID>/lead_uk/<lead id>), lehet üres is.
   Módosítás után a ?v= számot a leadek.html-ben és a pipeline-pilot.html-ben is emeld. A BANKF változásakor a PUSH_BANKF-et is (apps-script/ertesitesek.gs). */
window.CSKLeadKozos = (function () {
  var API = "https://script.google.com/macros/s/AKfycbwWtz9MLLoc0NGajlXIyUm67yGKyib1M21-hj2gviek47bqXrj6sq7ZdIh2CCnI4i-e/exec";
  var PERF_ID = "ca70b166b499782d23c9473fc913ab64d308ef617587ed029162825992ebf8d8";
  /* ===== Portál szerinti státusz: a szín a jelentés szerint: r = gond / nyitott, v = vár / ellenőrzés alatt, j = rendben, n = ismeretlen (semleges). A sorrend számít („még nem igazolt” nem „igazolt”). ===== */
  function portalSzin(t) {
    var s = String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
    if (/elutasit|sikertelen|torol|sztorn|visszavon|meghiusul|lejart|hiba/.test(s)) return "r";
    if (/\bnem\b|\bnincs\b|ellenorzes|folyamatban|varakoz|fuggo/.test(s)) return "v";
    if (/^nyitott/.test(s)) return "r";
    return /megerositve|jovahagyva|teljesult|kifizetve|elszamolva|beerkezett|lezart|igazolt/.test(s) ? "j" : "n";
  }
  var NEM_SZAMIT = "Saját számlák közti átvezetés és készpénzbefizetés nem számít. Az üzletkötő NEM utalhat az ügyfélnek!";
  var BANKF = {
    "CIB Eco": { ho: 5, kell: 3, min: "legalább 250 000 Ft/hó (3× 450 000 Ft-tól +25 ES követési jutalék)", cib: 1,
      megj: "A nyitást követő 5 hónapból bármelyik 3-ban kell megjönnie, akár több tételben, átutalással. Ha nem jön meg 3×, a 25 ES-t visszaírják. " + NEM_SZAMIT },
    "Erste Privilégium": { ho: 6, kell: 3, min: "legalább 225 000 Ft/hó, egy összegben", nap: 14, extra: ["Bankkártya digitalizálva (George App)"], opc: ["Kerekítő funkció beállítva", "Devizaszámla megnyitva"],
      megj: "A bank 15-étől a következő hónap 14-éig tartó időszakokat vizsgál: az első jóváírásnak a nyitást követő hónap 14-éig kell megjönnie (ha a 14-e hétvége vagy ünnep, az előtte lévő munkanapig). 6 hónapon belül 3× kell. Az első 2 utalásnál az utalót nem nézik, de legkésőbb a 3. hónaptól bankon kívülről kell jönnie, és az utaló nem lehet maga az ügyfél (EV kivétel). Jövedelem és egyéb jóváírás is jó, de törekedjünk a jövedelemre. Bankon belüli átvezetés és készpénz nem számít. Az üzletkötő NEM utalhat az ügyfélnek! Ha 6 hónapon belül megszünteti, vagy nem jön meg 3×, a jutalékot visszaírják. Jutalékfeltétel még: e-kivonat, bankkártya igénylése és digitalizálása, George csatornaszerződés. Az első jóváírásnak a vállalt sáv összegében kell megjönnie (különben kevesebb ES jár). Devizaszámla: 5 napon belül meg kell nyílnia, és legalább 225 000 Ft bérnek/nyugdíjnak kell egy összegben beérkeznie. Kerekítő funkció: a cashbackhez kell (bekapcsolás + legalább 1 lekönyvelt kerekítés a Célbetéten)." },
    "Raiffeisen Aktív": { ho: 3, kell: 3, min: "legalább 214 662 Ft/hó, max. 2 tételben", elso: 19,
      megj: "A nyitást követő hónap 19-éig kell először megjönnie, utána 3 hónapon át folyamatosan, bankon kívülről (nem a saját számláról). Visszaírás nincs, de a jutalék csak teljesülés után jár." },
    "Raiffeisen Prémium": { ho: 3, kell: 3, min: "legalább 400 000 Ft/hó, egy összegben", elso: 19,
      megj: "A nyitást követő hónap 19-éig kell először megjönnie, utána 3 hónapon át folyamatosan, bankon kívülről. Visszaírás nincs, de a jutalék csak teljesülés után jár." },
    "Raiffeisen Prémium Plus": { ho: 3, kell: 3, min: "legalább 700 000 Ft/hó, egy összegben", elso: 19,
      megj: "A nyitást követő hónap 19-éig kell először megjönnie, utána 3 hónapon át folyamatosan, bankon kívülről. Visszaírás nincs, de a jutalék csak teljesülés után jár." },
    "Unicredit - Partner Aktív 0": { ho: 3, kell: 2, min: "legalább 214 662 Ft/hó (több tételben is)", extra: ["Bankkártya aktiválva", "Mobil App aktiválva"],
      megj: "A nyitást követő 3 hónapból legalább 2-ben kell megjönnie, átutalással (jóváírás is jó, de törekedjünk a jövedelemre). A jövedelem-táblázat 214 600 Ft-ot ír, a jutaléktáblázat 214 662 Ft-ot: a biztonság kedvéért legalább 214 662 Ft jöjjön. Ha nem jön meg, vagy ha a kártya és a Mobil App nincs aktiválva, a 4. hónapban visszaírnak (20 ES). A díjkedvezménynél a bank a nyitás hónapját és az azt követő hónapot még nem vizsgálja, ezekben nincs zárlati díj. " + NEM_SZAMIT },
    "Unicredit Partner Prestige": { ho: 3, kell: 2, min: "legalább 600 000 Ft/hó (több tételben is)", extra: ["Bankkártya aktiválva", "Mobil App aktiválva"],
      megj: "Csak 2027. február 28-ig nyitható. A nyitást követő 3 hónapból legalább 2-ben kell megjönnie, átutalással (jóváírás is jó, de törekedjünk a jövedelemre). Ha nem jön meg, vagy ha a kártya és a Mobil App nincs aktiválva, a 4. hónapban visszaírnak (20 ES). A díjkedvezménynél a bank a nyitás hónapját és az azt követő hónapot még nem vizsgálja, ezekben nincs zárlati díj. " + NEM_SZAMIT }
  };
  /* Egység (ES) termékenként, OVB Portal „Bankszámla összefoglaló” (2026-12). Ahol a vállalt jóváírástól függ, ott sávok (SAV), különben fix ES.
     - CIB ECO: a nyitás után 25 ES jár, +25 ES követési jutalék, ha 5 hónapon belül 3× jön legalább 450 000 Ft; ha 3× sem jön 250 000 Ft, a 25 ES-t visszaírják.
     - Erste: sávonként; ha 6 hónapon belül nem jön meg 3×, visszaírják.  - Raiffeisen: csak teljesülés után fizet (visszaírás nincs).
     - UniCredit: ha nem jön meg 2×, visszaírják; ha a kártya és a Mobil App nincs aktiválva, a 4. hónapban 20 ES-t visszaírnak. */
  /* FIGYELEM: SAV, ESFIX és savTipp másolata él az apps-script/leadek.gs-ben (LEAD_SAV, LEAD_ESFIX, leadSavTipp_: a statisztika-sáv). Mindkettőt együtt módosítsd. */
  var SAV = {
    "CIB Eco": [["250", "250 000 – 449 999 Ft", 25], ["450", "450 000 Ft felett", 50], ["0", "250 000 Ft alatt (nem jutalékolható)", 0]],
    "Erste Privilégium": [["225", "225 000 – 299 999 Ft", 16.7], ["300", "300 000 – 499 999 Ft", 41.7], ["500", "500 000 Ft felett", 60]]
  };
  var ESFIX = { "Raiffeisen Aktív": 20, "Raiffeisen Prémium": 33.33, "Raiffeisen Prémium Plus": 46.7, "Unicredit - Partner Aktív 0": 46.67, "Unicredit Partner Prestige": 60 };
  function savTipp(r) {   // a lead jövedelméből javasolt sáv (amíg a specialista meg nem adja)
    var j = +r.jovedelem || 0, t = r.termek;
    if (t === "CIB Eco") return j >= 450000 ? "450" : j >= 250000 ? "250" : j ? "0" : "";
    if (t === "Erste Privilégium") return j >= 500000 ? "500" : j >= 300000 ? "300" : j >= 225000 ? "225" : "";
    return "";
  }
  function savRow(r, k) { return (SAV[r.termek] || []).filter(function (x) { return x[0] === k; })[0] || null; }
  function esOf(r, u) {   // { var: várható (vállalt) ES, most: ennyi jár most, all: "fuggo"|"biztos"|"elveszett"|"nincs", megj }
    u = u || {}; var A = ukAll(r, u), h = u.h || {}, t = r.termek, k = u.sav || savTipp(r), sr = savRow(r, k);
    if (SAV[t]) {
      if (!sr) return { v: null, most: 0, all: "nincs", megj: "Add meg, milyen jóváírású számlát nyitott." };
      if (t === "CIB Eco") {
        var n450 = Object.keys(h).filter(function (x) { return h[x] === "450"; }).length, alap = sr[2] ? 25 : 0;
        if (!alap) return { v: 0, most: 0, all: "elveszett", megj: "250 000 Ft alatti vállalás nem jutalékolható." };
        if (A.bukott) return { v: sr[2], most: 0, all: "elveszett", megj: "Nem jött meg 3× legalább 250 000 Ft: a 25 ES-t visszaírják." };
        var most = alap + (n450 >= 3 ? 25 : 0);
        return { v: Math.max(sr[2], most), most: most, all: A.jov && (n450 >= 3 || sr[2] === 25) ? "biztos" : "fuggo", megj: n450 >= 3 ? "3× 450 000 Ft felett: +25 ES követési jutalék." : "25 ES jár; +25 ES, ha 3× legalább 450 000 Ft jön." };
      }
      if (A.bukott) return { v: sr[2], most: 0, all: "elveszett", megj: "Nem teljesült: visszaírják." };
      return { v: sr[2], most: sr[2], all: A.jov ? "biztos" : "fuggo", megj: "" };
    }
    var es = ESFIX[t]; if (es == null) return { v: null, most: 0, all: "nincs", megj: "Ismeretlen termék." };
    if (A.bukott) return { v: es, most: 0, all: "elveszett", megj: /Raiffeisen/.test(t) ? "Nem teljesült: a jutalék nem jár." : "Nem teljesült: visszaírják." };
    if (/Unicredit/.test(t) && A.jov && !A.kesz) return { v: es, most: es, all: "fuggo", megj: "Ha a kártya és a Mobil App nincs aktiválva, a 4. hónapban 20 ES-t visszaírnak." };
    return { v: es, most: /Raiffeisen/.test(t) && !A.jov ? 0 : es, all: A.kesz ? "biztos" : "fuggo", megj: /Raiffeisen/.test(t) && !A.jov ? "A Raiffeisen csak teljesülés után fizet." : "" };
  }
  function fes(x) { return x == null ? "–" : (Math.round(x * 10) / 10).toLocaleString("hu-HU") + " ES"; }
  var BANKF_ALAP = { ho: 3, kell: 3, min: "a bank feltétele szerint", megj: "Ennél a leadnél nincs megadva (vagy ismeretlen) a bankszámla terméke, ezért az általános 3 hónapos követés látszik. Állítsd be a terméket a leadnél." };
  var HON = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."];
  function bf(r) { return BANKF[r.termek] || BANKF_ALAP; }
  function ma() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function nyit(r, u) { return (u && u.nyit) || String(r.allapotValtas || r.datum || "").slice(0, 10) || ma(); }
  function honapok(r, u) {   // a nyitást követő vizsgált hónapok: [{ k: "ÉÉÉÉ-HH", n: "2027. jan.", le: a hónap utolsó napja, hat: ellenőrzési határidő }]
    var p = nyit(r, u).split("-"), y = +p[0], m = +p[1] - 1, F = bf(r), out = [];
    for (var i = 1; i <= F.ho; i++) {
      var d = new Date(y, m + i, 1), yy = d.getFullYear(), mm = d.getMonth(), last = new Date(yy, mm + 1, 0).getDate();
      var k = yy + "-" + ("0" + (mm + 1)).slice(-2);
      var vege = F.nap ? k + "-" + ("0" + F.nap).slice(-2) : k + "-" + ("0" + last).slice(-2);   // Erste: minden időszak 15-étől 14-éig tart
      out.push({ k: k, n: yy + ". " + HON[mm], le: vege, hat: i === 1 && F.elso ? k + "-" + ("0" + F.elso).slice(-2) : vege, ig: !!(F.nap || (i === 1 && F.elso)) });
    }
    return out;
  }
  function ukAll(r, u) {   // állapot: { got, kell, nyitott (még eldöntetlen hónapok), kesz, bukott, esed (ellenőrizendő hónap, ha a határideje elmúlt) }
    u = u || {}; var h = u.h || {}, F = bf(r), hs = honapok(r, u), t = ma(), got = 0, und = 0, esed = null;
    hs.forEach(function (x) { var v = h[x.k]; if (v && v !== "no") got++; else if (!v) { und++; if (!esed && x.hat < t) esed = x; } });
    var exOk = (F.extra || []).every(function (x) { return (u.f || {})[x]; });
    var jov = got >= F.kell, bukott = !jov && got + und < F.kell;
    return { got: got, kell: F.kell, jov: jov, kesz: jov && exOk, bukott: bukott, esed: jov || bukott ? null : esed, hs: hs };
  }
  function ukDue(r, u) { u = u || {}; var a = ukAll(r, u); if (a.kesz || a.bukott) return false; return !!a.esed || !!(u.hivas && u.hivas <= ma()); }
  return { API: API, PERF_ID: PERF_ID, BANKF: BANKF, SAV: SAV, savTipp: savTipp, savRow: savRow, esOf: esOf, fes: fes, bf: bf, ma: ma, nyit: nyit, honapok: honapok, ukAll: ukAll, ukDue: ukDue, portalSzin: portalSzin };
})();
