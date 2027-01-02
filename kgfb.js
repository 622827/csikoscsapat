/* KGFB asszisztens – az oldal működése. Leírás: docs/claude/kgfb.md
   Ügyféladat a memóriában van, és a kötési hozzájárulás pipája után az ügyhöz mentve a háttérben (csak a feltöltője látja, 30 nap után törlődik). Böngészőtárba, címsorba, konzolra soha nem kerül. Bankadatot sehova nem mentünk. Dinamikus szöveg csak textContent-tel. A válaszgombokon data-nz="-": a nézettségmérő nem jegyzi fel. */
(function () {
  "use strict";
  /* A telepített KGFB háttér (apps-script/kgfb-hatter.gs) /exec címe. ÜRES = még nincs bekapcsolva: az oldal kézi kitöltéssel működik. */
  var KGFB_HATTER_URL = "https://script.google.com/macros/s/AKfycbzqKG2UrEAg9kCw4zIkB60zViPeOkY7p2ZdA4_gwLRq1fq8RTK-IX1ZSgboVhaJ19Vc/exec";

  var K = window.KGFB, $ = function (i) { return document.getElementById(i); };
  var A = {}, KERESZT = {}, BIZT = {}, KEZI = {}, FAJLOK = [], UGY = null, LINK = null, BOV = null, ASSZ = "", FOK = 1, STOPOK = "", LEP = 1, probalt = { 2: false, 3: false }, fut = false, kiolvasva = false;
  var telefon = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || (matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches);
  /* Két út: "uj" = új ügyfél iratokból; "link" = már nálunk lévő szerződés évfordulós linkje. A link és a kód a memóriában él, és az ügyhöz mentve a háttérben; böngészőtárba, naplóba, címsorba, a kiolvasó modellhez nem kerül. */
  var MOD = "uj", EV = null, KOD = "", KODFAJTA = "szemely";
  function latszik(m) { return MOD === "uj" || Object.prototype.hasOwnProperty.call(K.LINK_KELL, m.id); }
  function lapja(m) { return MOD === "uj" ? (m.forras === "dok" ? 2 : 3) : K.LINK_KELL[m.id] ? 3 : 2; }
  function adatMost() { if (MOD === "uj") return A; var r = {}; Object.keys(K.LINK_KELL).forEach(function (id) { if (A[id]) r[id] = A[id]; }); return r; }
  function kodBaj() { return K.kodHiba(KOD, KODFAJTA); }
  /* Ponttal, szóközzel, kötőjellel írt dátumból csak a 8 számjegy marad (ÉÉÉÉ.HH.NN → ÉÉÉÉHHNN), teljes adószámból az első 8; a mezőben is a tiszta alak látszik. veg: a mező elhagyásakor (gépelés közben az egyjegyű hónapot, napot nem egészítjük ki). */
  function kodTiszta(v, fajta, veg) {
    var t = String(v || "").trim(), m;
    if (fajta === "ceg") return (m = /^(\d{8})\D?\d\D?\d{2}$/.exec(t)) ? m[1] : t.replace(/\D/g, "");
    m = (veg ? /^(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*$/ : /^(\d{4})\D+(\d{2})\D+(\d{2})\D*$/).exec(t);
    return m ? m[1] + ("0" + m[2]).slice(-2) + ("0" + m[3]).slice(-2) : t.replace(/\D/g, "");
  }
  function kodBe(veg) { var e = $("evkod"); KOD = kodTiszta(e.value, KODFAJTA, veg); if (e.value !== KOD && (veg || KOD.length === 8)) e.value = KOD; kodRajz(veg); }
  /* Kilométeróra: TAV = a tavalyi állás (kiolvasva vagy kézzel), TAVB = "magas" | "nezd" | "kezi"; KMOK = melyik mostani|tavalyi párt hagyta jóvá az ember; KMVISSZA = a feltöltés után ide térünk vissza */
  var TAV = "", TAVB = "", KMOK = "", KMVISSZA = false, KMGEP = false;   // KMGEP: épp gépel, ilyenkor a félkész számot nem hasonlítjuk („kevesebb” villogna)
  function kmAll() { return K.kmAllapot(A.km_ora, TAV, A.belfoldi_km, A.kulfoldi_km); }
  function kmKerd() { var j = kmAll().jel; if (KMGEP && j === "kisebb") return ""; return (j === "azonos" || j === "kisebb") && KMOK !== A.km_ora + "|" + TAV ? j : ""; }
  function ezres(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0"); }
  var LEPESEK = ["Indulás", "Adatok", "Kérdések", "Kitöltés"];
  var HELYEK = [["kotveny", "Díjértesítő vagy kötvény", "A mostani KGFB papírja.", 4], ["forgalmi", "Forgalmi engedély", "Mindkét oldal.", 2], ["jogositvany", "Jogosítvány", "Mindkét oldal.", 2], ["szemelyi", "Személyi igazolvány", "Mindkét oldal.", 2], ["lakcim", "Lakcímkártya", "Csak a címes oldalt töltsd fel! A személyi számos oldalt ne.", 2], ["portal", "OVB ügyféladatlap", "Képernyőkép a portálról. Másolt képet ide is beilleszthetsz (Mac: ⌘V, Windows: Ctrl+V).", 4]];
  var UZENET = { auth: "Lejárt a belépésed. Frissítsd az oldalt.", nemtag: "Ezzel a fiókkal nincs hozzáférésed.", inaktiv: "Ez a fiók inaktív.", nincs_kulcs: "A kiolvasás még nincs bekapcsolva. Töltsd ki az adatokat kézzel.", keret: "Elérted a mai keretet. Holnap újra megy, addig töltsd ki kézzel.", meret: "Túl nagy a fájl.", tipus: "Csak képet vagy PDF-et tudok fogadni.", sok: "Túl sok vagy túl nagy a fájl ebben az ügyben.", ai: "A kiolvasás most nem sikerült. Próbáld újra, vagy töltsd ki kézzel.", utkozes: "Ezt az ügyet közben egy másik lapon is szerkesztették. Nyisd meg újra a Korábbi ügyeid közül.", nincs_ugy: "Ez az ügy már nem létezik.", nincs_fajl: "Előbb tölts fel okmányt.", hozzajarulas: "Előbb jelöld be, hogy az ügyfél tud róla.", nincs_beallitva: "A háttér beállítása még nem teljes. Szólj Máténak.", foglalt: "Most sokan használják. Próbáld újra.", torles: "A törlés nem sikerült. Szólj Máténak.", halozat: "Nem érem el a hátteret. Nézd meg az internetet, és próbáld újra." };
  /* az ügy többi része: HK = a kötési hozzájárulás pipája, VAL = a számoló kérdéseire adott, megjegyezhető válaszok, BSZ = melyik biztosító, HSZ = a házszám be nem férő részéről hozott döntés, LEZ = lezárt ügy (az utolsó gomb már megnyomva) */
  var HK = false, VAL = [], BSZ = { szabaly: "kerdez" }, HSZ = {}, LEZ = false, REV = 0;
  function uz(e) { return UZENET[e && e.kod] || "Valami nem sikerült. Próbáld újra."; }

  function uj(n, o, gy) { var e = document.createElement(n); Object.keys(o || {}).forEach(function (k) { var v = o[k]; if (v == null || v === false) return; if (k === "txt") e.textContent = v; else if (k === "cls") e.className = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }); [].concat(gy || []).forEach(function (x) { if (x) e.append(x); }); return e; }
  function toast(t) { var d = uj("div", { cls: "toast", role: "status", txt: t }); document.body.append(d); setTimeout(function () { d.remove(); }, 4000); }
  function fta(f, o) { try { if (window.Feltoltes) return Feltoltes.indit(f, o); } catch (e) {} var h = {}; "szoveg fajl kep pdf db arany kesz hiba vege".split(" ").forEach(function (k) { h[k] = function () { return h; }; }); return h; }
  function hibakod(k) { var e = new Error(k); e.kod = k; return e; }
  function hiv(action, x, ido) {
    if (!KGFB_HATTER_URL) return Promise.reject(hibakod("halozat"));
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, ido || 45000);
    return window.CSK.auth.currentUser.getIdToken().then(function (tok) { return fetch(KGFB_HATTER_URL, { method: "POST", signal: ac.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({}, x, { action: action, idToken: tok })) }); })
      .then(function (r) { return r.json(); }).catch(function () { throw hibakod("halozat"); }).then(function (d) { clearTimeout(t); if (!d || !d.ok) throw hibakod(d && d.kod || "hiba"); return d; }, function (e) { clearTimeout(t); throw e; });
  }

  /* ---------- link: itt csak olvassuk, megadni a Profilomban lehet ----------
     Saját névjegykártya (CSKP.en), különben a felettesek külön közzétett linkneve (CSKP.kgfbLink) sorban, az első jóig. Felettes profilját soha nem kérjük le. */
  var PROFILOM = "profilom.html#kartya", LINKALL = "tolt", ROSSZ = false, LANC = null;   // LINKALL: tolt | kesz | nemer (a profil nem olvasható) | lanchiba (csak a felettes nem)
  function prof() { return window.CSKP || null; }
  function kartyam() { var p = prof() && prof().en(); return p ? p.kartya : ""; }
  function lanc() {   // a felettesek sorban, a saját users-doksiból (azt mindenki olvashatja)
    var C = window.CSK; if (LANC) return Promise.resolve(LANC);
    return C.Fs.getDoc(C.Fs.doc(C.db, "users", C.user)).then(function (s) {
      var d = s.exists() ? s.data() : {}, f = String(d.felettes || "").toLowerCase().trim(), o = (Array.isArray(d.osok) ? d.osok : []).map(function (x) { return String(x || "").toLowerCase().trim(); });
      LANC = (f ? (o.length && o[0] === f ? o : [f]) : []).filter(function (e, i, l) { return /^[^\s\/@]+@[^\s\/@]+$/.test(e) && e !== C.user && l.indexOf(e) === i; }).slice(0, 10); return LANC;
    });
  }
  function elso(l, i) { return i >= l.length ? Promise.resolve(null) : prof().kgfbLink(l[i]).then(function (k) { var q = k ? K.slugBelole(k.slug) : ""; return q ? { slug: q, sajat: false, kie: K.szoveg(k.nev) || "A vezetőd" } : elso(l, i + 1); }); }
  function linkRajz() {
    var c, m, nemer = LINKALL === "nemer" && !LINK, tolt = LINKALL === "tolt" && !LINK; $("linksor").classList.toggle("baj", MOD === "uj" && !tolt && !LINK);
    if (MOD === "link") { c = "A szerződés a linkben lévő tanácsadónál marad"; m = EV ? "A tanácsadó kódja: " + EV.tanacsado : "A kódját a link beillesztése után itt látod."; nemer = false; tolt = true; }
    else if (tolt) { c = "\u00a0"; m = "Megnézem, melyik linket használjuk…"; }
    else if (LINK && LINK.sajat) { c = "A te linked"; m = LINK.slug; }
    else if (LINK) { c = LINK.kie + " linkjét használod, mert a Profilomban " + (ROSSZ ? "lévő névjegykártyádból nem olvasható ki a link" : "nincs névjegykártyád"); m = LINK.slug; }
    else if (nemer) { c = "A profilodat most nem érem el"; m = "Nézd meg az internetet, és próbáld újra."; }
    else { c = ROSSZ ? "A névjegykártyádból nem olvasható ki a link" : "Nincs kalkulátor-linked"; m = (LINKALL === "lanchiba" ? "A vezetőd linkjét most nem érem el. " : "") + "A Profilomban add meg a névjegykártyád címét (me.ovb.hu/…), enélkül nem indul a kitöltés."; }
    if ($("linkcim").textContent !== c) $("linkcim").textContent = c; if ($("linkmeta").textContent !== m) $("linkmeta").textContent = m;
    $("linkgomb").hidden = nemer; $("linkujra").hidden = !nemer; $("linkgomb").style.visibility = tolt ? "hidden" : ""; $("linkgomb").textContent = LINK && LINK.sajat ? "Profilom" : "Megadom a Profilomban"; osszeg();
  }
  var linkKor = 0;
  function linkTolt(vege) {   // vege: több adat már nem jön, dönteni kell
    var P = prof(), kor = ++linkKor, sl = K.slugBelole(kartyam());
    if (sl) { ROSSZ = false; LINKALL = "kesz"; LINK = { slug: sl, sajat: true }; return linkRajz(); }
    if (!P || (!P.en() && (P.hiba() || !P.kesz()))) { if (vege || (P && P.hiba())) LINKALL = "nemer"; return linkRajz(); }
    return lanc().then(function (l) { return elso(l, 0); }).then(function (x) { if (kor !== linkKor) return; ROSSZ = !!kartyam(); LINK = x; LINKALL = "kesz"; linkRajz(); }, function () { if (kor !== linkKor) return; ROSSZ = !!kartyam(); if (LINK && LINK.sajat) LINK = null; LINKALL = "lanchiba"; linkRajz(); });   // pillanatnyi hibánál a már megtalált vezetői link marad
  }
  function idore(p) { return Promise.race([p, new Promise(function (r, nem) { setTimeout(function () { nem({ ido: true }); }, navigator.onLine === false ? 1500 : 12000); })]); }   // a Firestore net nélkül nem hibázik, csak vár
  /* Visszatéréskor (a Profilom lapjáról) csendben frissít: legfeljebb 5 mp-enként, a beírt adatokhoz nem nyúl */
  var frissul = true, frissult = 0, frissIdo = 0;   // frissul: induláskor az első betöltés végéig
  function linkFriss() {
    var P = prof(), marad = 5000 - (Date.now() - frissult); if (!P || frissul || document.hidden) return; clearTimeout(frissIdo);
    if (marad > 0) { frissIdo = setTimeout(linkFriss, marad); return; }
    frissul = true; frissult = Date.now(); return idore(P.frissit()).then(function () {}, function () {}).then(function () { frissul = false; return linkTolt(true); });
  }
  function linkIndul() {
    window.addEventListener("csk-profil", function () { linkTolt(); }); window.addEventListener("focus", linkFriss); document.addEventListener("visibilitychange", linkFriss);
    $("linkujra").onclick = function () { var g = $("linkujra"); g.disabled = true; frissul = false; frissult = 0; Promise.resolve(linkFriss()).then(function () { g.disabled = false; }); };
    linkTolt(); var P = prof(); if (!P) { frissul = false; return linkTolt(true); }
    var ki = function () { frissul = false; linkTolt(true); }; idore(P.ready).then(ki, ki);
  }

  /* ---------- 1. okmányok ---------- */
  /* A bővítmény állapota már az első lapon látszik: telepítés után frissíteni kell, és azzal a beírt adatok elvesznének */
  function bovSor() { return [uj("h3", { txt: "Bővítmény" }), uj("div", { cls: "kg-hely", id: "bov1" }, [uj("p", { cls: "meta", role: "status", txt: "\u00a0" }), uj("button", { type: "button", id: "bov1g", txt: "Telepítem", onclick: function () { $("d-bov").showModal(); } })]), uj("div", { cls: "kg-hely", id: "fri", hidden: true }, [uj("p", { cls: "meta", role: "status", txt: "\u00a0" }), uj("button", { type: "button", id: "frig", txt: "Bekapcsolom", onclick: friGomb })])]; }
  /* ---------- a bővítmény önfrissítése (kgfb-frissito.js) ---------- */
  var FRI = "", FRIFUT = false, F_ = window.KGFB_FRISS;
  var FRISZ = {
    ki: ["Automatikus frissítés: kikapcsolva. Egyszer válaszd ki a bővítmény mappáját (kgfb-kitolto), utána magától frissül.", "Bekapcsolom"], friss: ["Automatikus frissítés: bekapcsolva. A bővítmény naprakész.", ""],
    engedely: ["Új bővítmény érkezett. A böngésző egy kattintást kér; ha felajánlja, válaszd a „minden látogatáskor” lehetőséget.", "Frissítem"], foglalt: ["Új bővítmény érkezett. Most adat vagy futó kitöltés van nyitva, ezért a következő megnyitáskor frissítem.", ""],
    kezi: ["Az új fájlok a helyükön vannak. Most utoljára nyomd meg te a frissítés jelét a bővítmények oldalán, majd frissítsd ezt az oldalt.", ""], nemsikerult: ["A frissítés nem lépett életbe. Lehet, hogy a böngésző másik mappából futtatja a bővítményt: válaszd ki azt.", "Másik mappa"],
    masmappa: ["Ez nem a bővítmény mappája. A kgfb-kitolto nevű mappát válaszd, amelyben a manifest.json van.", "Újra"], hiba: ["A frissítés most nem sikerült, a mostani bővítmény működik tovább.", "Újra"]
  };
  function friRajz(mi, sz) { var d = $("fri"); if (!d) return; FRI = mi || FRI; var x = FRISZ[FRI]; d.hidden = telefon || !BOV || !F_ || !F_.tamogatott || !(x || sz); d.firstChild.textContent = sz || (x ? x[0] : ""); var g = $("frig"); g.textContent = x && x[1] || "Bekapcsolom"; g.disabled = FRIFUT; g.style.visibility = !sz && x && x[1] ? "" : "hidden"; }
  function friFoglalt() { return fut || kiolvasva || !!UGY || FAJLOK.length > 0 || Object.keys(KEZI).length > 0 || !!$("evlink").value || !!$("evkod").value; }
  function ujraindit() { return new Promise(function (ok) { var a = "u" + ++azon, t = setTimeout(function () { delete VALASZRA[a]; ok(null); }, 2500); VALASZRA[a] = function (r) { clearTimeout(t); ok(r); }; window.postMessage({ kgfb: "oldal", t: "ujratolt", azon: a }, location.origin); }); }
  function friss(kattintas) {
    if (!F_ || !F_.tamogatott || !BOV || telefon || FRIFUT) return Promise.resolve(); FRIFUT = true;
    return F_.frissit({ verzio: BOV.verzio, kattintas: !!kattintas, indit: ujraindit, jelez: function (s) { friRajz("", s); } }).then(function (r) {
      if (r.mi === "kesz") { friRajz("", "Kész, betöltöm az oldalt az új bővítménnyel…"); return setTimeout(function () { location.reload(); }, 1500); }
      FRIFUT = false; friRajz(r.mi === "nincsmappa" ? "ki" : r.mi);
    }, function (e) { FRIFUT = false; friRajz(e && e.kod === "masmappa" ? "masmappa" : "hiba"); });
  }
  function friGomb() {
    if (FRIFUT) return; if (FRI === "engedely" || FRI === "hiba") return friss(true);
    F_.valaszt().then(function () { return friss(true); }, function (e) { if (e && e.name === "AbortError") return; friRajz(e && e.kod === "masmappa" ? "masmappa" : "hiba"); });
  }
  function bovRajz() { var s = $("bov1"); if (!s) return; var b = bovAllapot(); s.firstChild.textContent = { telefon: "A kitöltéshez számítógép kell. Telefonon az adatokat készítheted elő.", nincs: "Még nincs telepítve ebben a böngészőben. Ezzel kezdd, mert utána frissíteni kell az oldalt.", regi: "Régi változat, frissítsd most, mielőtt adatot írsz be.", uj: "A bővítményed újabb, mint ez a lap. Frissítsd az oldalt.", jo: "Telepítve, működik." }[b]; $("bov1g").textContent = b === "regi" ? "Frissítem" : "Telepítem"; $("bov1g").style.visibility = b === "nincs" || b === "regi" ? "" : "hidden"; }
  function rajz1() {
    function valaszt(v, cim, al) { return uj("label", {}, [uj("input", { type: "radio", name: "ut", value: v, "data-nz": "-", checked: v === MOD, onchange: function () { modValt(v); } }), uj("span", {}, [uj("b", { txt: cim }), uj("small", { txt: al })])]); }
    $("l1").append(uj("h2", { id: "ut-c", txt: "Honnan indulunk?" }), uj("div", { cls: "kg-val kg-ut", role: "radiogroup", "aria-labelledby": "ut-c" }, [valaszt("uj", "Új ügyfél", "Iratokból"), valaszt("link", "Már nálunk van", "Évfordulós link az e-mailből")]),
      uj("div", { id: "ut-uj" }), uj("div", { id: "ut-link", hidden: true }));
    $("l1").append.apply($("l1"), bovSor()); $("l1").append(uj("div", { id: "ugyresz" }));
    var okm = uj("div", { id: "okm" }); $("ut-uj").append(okm); linkUt(); okmanyok(okm);
  }
  function okmanyok(l) {
    if (!KGFB_HATTER_URL) {
      l.append(uj("h2", { txt: "Az okmányok beolvasása még nincs bekapcsolva" }), uj("p", { txt: "Addig kézzel írd be az adatokat. Minden más ugyanúgy működik: ellenőrzés, kérdések, kitöltés a számolóban." }), uj("p", { cls: "meta", txt: "Készítsd elő: díjértesítő vagy kötvény, forgalmi, jogosítvány, személyi, lakcímkártya. Az adatok csak ezen a lapon élnek, bezáráskor elvesznek." }), uj("div", { cls: "kg-gombok" }, uj("button", { type: "button", cls: "pri", id: "kezzel", txt: "Kitöltöm kézzel", onclick: function () { lep(2); } }))); return;
    }
    var hozz = uj("input", { type: "checkbox", id: "hozz", onchange: helyek });
    l.append(uj("h2", { txt: "Az ügyfél okmányai" }), uj("p", { txt: "Fotó vagy PDF. Amit feltöltesz, abból kiolvasom az adatokat, te pedig átnézed. Nem kell mindegyik, a hiányzót kézzel is beírhatod." }),
      uj("label", { cls: "kg-hozz" }, [hozz, uj("span", { txt: "Az ügyfél tud róla és beleegyezett, hogy az okmányait ehhez feltöltsem. Zárt mappában tároljuk, a kiolvasást mesterséges intelligencia (Anthropic Claude) végzi, és 30 nap után minden végleg törlődik." })]),
      uj("div", { id: "helyek" }), uj("div", { cls: "kg-gombok" }, [uj("button", { type: "button", cls: "pri", id: "kiolvas", txt: "Feltöltés és kiolvasás", onclick: kiolvas }), uj("button", { type: "button", id: "kezzel", txt: "Kitöltöm kézzel", onclick: function () { lep(2); } }), uj("button", { type: "button", id: "torolgomb", txt: "Ügy törlése most", onclick: function () { torolKer(UGY); } })]),
      uj("div", { cls: "kg-csik", id: "feltcsik", role: "progressbar", "aria-label": "Feltöltés és kiolvasás", "aria-valuemin": "0", "aria-valuemax": "100" }, [uj("i", {})]), uj("p", { cls: "meta", id: "feltallas", role: "status" }));
    $("ugyresz").append(uj("h3", { txt: "Korábbi ügyeid" }), uj("ul", { cls: "kg-lista kg-ugyek", id: "ugyek" }));
    HELYEK.forEach(function (h) {
      var be = uj("input", { type: "file", id: "be-" + h[0], multiple: true, accept: "image/*,.heic,.heif,application/pdf", "aria-label": h[1] + ": fájl kiválasztása" }), sor = uj("div", { cls: "kg-hely", id: "hely-" + h[0] }, [uj("div", {}, [uj("b", { txt: h[1] }), uj("p", { cls: "meta" + (h[0] === "lakcim" ? " baj" : ""), txt: h[2] })]), uj("span", { cls: "btn" }, [uj("span", { txt: "Kiválasztom", "aria-hidden": "true" }), be]), uj("ul", { cls: "kg-fajlok" })]);
      be.addEventListener("change", function () { hozzaad(h, [].slice.call(be.files), sor); be.value = ""; }); $("helyek").append(sor); if (window.Feltoltes) Feltoltes.zona(sor, { input: be });
    });
    document.addEventListener("paste", beilleszt); helyek(); ugyek();
  }
  /* Vágólapról beillesztett kép (képernyőkép) az ügyféladatlap helyére kerül; szöveg beillesztéséhez nem nyúl */
  function beilleszt(e) {
    var sor = $("hely-portal"), l = [].slice.call((e.clipboardData && e.clipboardData.files) || []).filter(function (f) { return /^image\//.test(f.type); }), h = HELYEK.filter(function (x) { return x[0] === "portal"; })[0];
    if (!l.length || !sor || !sor.getClientRects().length || document.querySelector("dialog[open]")) return; e.preventDefault(); if (fut) return;
    if (!$("hozz").checked) return allas1("Előbb pipáld be az ügyfél beleegyezését, utána illeszd be újra a képet.", true);
    var ido = new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); hozzaad(h, l.map(function (f) { return new File([f], "Képernyőkép " + ido, { type: f.type }); }), sor);
  }
  /* ---- már nálunk lévő szerződés: évfordulós link + azonosító kód ---- */
  function linkUt() {
    var be = uj("input", { type: "text", id: "evlink", inputmode: "url", autocomplete: "off", autocapitalize: "none", spellcheck: "false", maxlength: 600, placeholder: "https://ovb.biztositasbazis.net/…", "aria-describedby": "evlink-h", oninput: function () { evRajz(false); }, onchange: function () { evRajz(true); } });
    be.addEventListener("paste", function (e) {   // a levélben a gombot kijelölve a felirata másolódik: a mögötte lévő egyetlen linket vesszük ki, a lapot nem futtatjuk
      var d = e.clipboardData; if (!d || K.evLink(d.getData("text/plain"))) return; var a = [].slice.call(new DOMParser().parseFromString(d.getData("text/html") || "", "text/html").querySelectorAll("a[href]")).map(function (x) { return K.evLink(x.getAttribute("href")); }).filter(Boolean);
      if (a.length === 1) { e.preventDefault(); be.value = a[0].cim; evRajz(true); }
    });
    var kod = uj("input", { type: "password", id: "evkod", inputmode: "numeric", autocomplete: "off", maxlength: 20, "data-1p-ignore": "", "data-lpignore": "true", "aria-describedby": "evkod-h", oninput: function () { kodBe(false); }, onchange: function () { kodBe(true); } });
    var mut = uj("button", { type: "button", id: "evkod-m", "data-nz": "-", "aria-pressed": "false", txt: "Mutat", onclick: function () { var ny = kod.type === "password"; kod.type = ny ? "text" : "password"; mut.setAttribute("aria-pressed", String(ny)); mut.textContent = ny ? "Elrejt" : "Mutat"; } });
    $("ut-link").append(uj("p", { txt: "Az évforduló előtt kapott levélben lévő link. A számoló előre ki van töltve, a bővítmény az üres mezőket tölti ki, a többiről itt kérdez." }),
      uj("div", { cls: "fld" }, [uj("label", { "for": "evlink", txt: "Az évfordulós link" }), be, uj("span", { cls: "hint", id: "evlink-h", role: "status" })]),
      uj("div", { cls: "fld" }, [uj("span", { cls: "kg-kis", id: "evf-c", txt: "Kinek a szerződése?" }), uj("div", { cls: "kg-val", role: "radiogroup", "aria-labelledby": "evf-c" }, [["szemely", "Magánszemély, egyéni vállalkozó"], ["ceg", "Cég"]].map(function (x) { return uj("label", {}, [uj("input", { type: "radio", name: "evf", value: x[0], "data-nz": "-", checked: x[0] === KODFAJTA, onchange: function () { KODFAJTA = x[0]; kodBe(!!KOD); } }), uj("span", { txt: x[1] })]); }))]),
      uj("div", { cls: "fld" }, [uj("label", { "for": "evkod", txt: "Azonosító kód" }), uj("div", { cls: "kg-kod" }, [kod, mut]), uj("span", { cls: "hint", id: "evkod-h", role: "status" })]),
      uj("p", { cls: "meta", txt: "A linket és a kódot az ügyhöz mentjük, ha az indításnál bejelölöd a hozzájárulást. Csak te látod, 30 nap után törlődik, a mesterséges intelligencia nem kapja meg." }),
      uj("details", { cls: "nyilo", id: "okm-ny", hidden: !KGFB_HATTER_URL }, [uj("summary", {}, ["Okmányok ", uj("small", { txt: "nem kötelező, az ajánlati lap adataihoz" })])]));
    evRajz(false); kodRajz(false);
  }
  function evRajz(veg) {
    var v = $("evlink").value, h = $("evlink-h"), rossz; EV = K.evLink(v); rossz = !EV && !!v.trim() && (veg || v.length > 60);
    var f = EV ? K.ellenoriz({ evfordulo: EV.evfordulo }, {}).map(function (x) { return x.szoveg; }).join(" ") : "";
    h.className = "hint" + (rossz ? " err" : ""); if (rossz) $("evlink").setAttribute("aria-invalid", "true"); else $("evlink").removeAttribute("aria-invalid");
    h.textContent = EV ? "Évforduló: " + K.pontos(EV.evfordulo) + " " + f : rossz ? "Ez nem az évfordulós link. A levélben a gombon jobb kattintás, „Link címének másolása”. Csak az ovb.biztositasbazis.net címét fogadom el." : "A levélben a gombon jobb kattintás, „Link címének másolása”, majd illeszd be ide.";
    bonuszol(); if (MEZ.bonusz) mezoRajz("bonusz"); linkRajz(); mentes();
  }
  function kodRajz(veg) {
    var b = veg && KOD ? kodBaj() : "", h = $("evkod-h"); h.className = "hint" + (b ? " err" : ""); h.textContent = b || (KODFAJTA === "ceg" ? "Az adószám első 8 számjegye." : "A születési dátum, pontokkal is beírhatod."); if (b) $("evkod").setAttribute("aria-invalid", "true"); else $("evkod").removeAttribute("aria-invalid"); osszeg(); mentes();
  }
  function modValt(v) { MOD = v; fokAll(1); [].forEach.call(document.querySelectorAll("[name=ut]"), function (x) { x.checked = x.value === v; }); $("ut-uj").hidden = v !== "uj"; $("ut-link").hidden = v !== "link"; (v === "uj" ? $("ut-uj") : $("okm-ny")).append($("okm")); if ($("kezzel")) $("kezzel").hidden = v === "link"; helyez(); nyilRajz(); mindRajz(); linkRajz(); mentes(); }
  function helyek() {
    if (!$("hozz")) return; var jo = $("hozz").checked && !fut;
    HELYEK.forEach(function (h) {
      var be = $("be-" + h[0]), ul = $("hely-" + h[0]).querySelector("ul"), f = FAJLOK.filter(function (x) { return x.hely === h[0]; }); be.disabled = !jo || f.length >= h[3]; ul.textContent = "";
      f.forEach(function (x) { ul.append(uj("li", {}, [uj("span", { txt: x.nev + (x.id ? " · feltöltve" : "") }), uj("button", { type: "button", disabled: fut, "data-nz": "-", "aria-label": "Eltávolítás: " + x.nev, txt: "Eltávolítom", onclick: function () { elvesz(x); } })])); });
    });
    $("kiolvas").disabled = !jo || !FAJLOK.length; $("hozz").disabled = fut || !!UGY; $("torolgomb").disabled = !UGY || fut;
  }
  function allas1(t, baj) { var e = $("feltallas"); if (e) { e.textContent = t; e.className = "meta" + (baj ? " baj" : ""); } }
  function kicsinyit(f) {
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) return f.size > 6 * 1048576 ? Promise.reject(hibakod("meret")) : Promise.resolve(f);
    if (!/^image\//.test(f.type) && !/\.(heic|heif)$/i.test(f.name)) return Promise.reject(hibakod("tipus")); if (f.size > 40 * 1048576) return Promise.reject(hibakod("meret"));
    return createImageBitmap(f, { imageOrientation: "from-image" }).then(function (b) { var s = Math.min(1, 2200 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b.width * s)); c.height = Math.max(1, Math.round(b.height * s)); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close(); return new Promise(function (ok, nem) { c.toBlob(function (q) { q ? ok(q) : nem(hibakod("tipus")); }, "image/jpeg", 0.86); }); }, function () { throw hibakod("kep"); });
  }
  function hozzaad(h, l, sor) {
    if (!l.length) return; var van = FAJLOK.filter(function (x) { return x.hely === h[0]; }).length, hely = h[3] - van, tobb = l.length > hely; l = l.slice(0, Math.max(0, hely)); if (!l.length) return allas1("Ide legfeljebb " + h[3] + " fájl fér.", true);
    var an = fta(l, { horgony: sor, gyors: true, egyseg: "fájl", szoveg: "Előkészítés" }), rossz = [];
    l.reduce(function (p, f) { return p.then(function () { return kicsinyit(f).then(function (b) { FAJLOK.push({ hely: h[0], nev: f.name.slice(0, 80), blob: b, id: "" }); }, function (e) { rossz.push(f.name + ": " + (e.kod === "kep" ? "ezt a képet a böngésző nem tudja megnyitni, mentsd JPG-be" : uz(e))); }); }); }, Promise.resolve()).then(function () { rossz.length ? an.hiba(rossz[0]) : an.kesz("Kész"); allas1(rossz.length ? rossz.join(" · ") : tobb ? "Ide legfeljebb " + h[3] + " fájl fér, a többit kihagytam." : "", rossz.length || tobb); helyek(); });
  }
  function elvesz(x) { function ki() { FAJLOK = FAJLOK.filter(function (y) { return y !== x; }); helyek(); } if (!x.id) return ki(); hiv("fajl_torles", { ugy: UGY, fajl: x.id }).then(ki, function (e) { allas1(uz(e), true); }); }
  function b64(b) { return new Promise(function (ok, nem) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(",")[1] || ""); }; r.onerror = function () { nem(hibakod("tipus")); }; r.readAsDataURL(b); }); }
  /* Betöltéscsík: a feltöltés fájlonként, valós arányban halad (0–35%); a kiolvasásról a háttér nem ad közbenső jelzést, ezért ott az eltelt idő szerinti becslés (95% alatt marad, amíg nincs kész). A helye mindig megvan, semmi nem ugrik. */
  var CSIK_T = 0;
  function csik(a) { var c = $("feltcsik"); if (!c) return; c.classList.toggle("fut", a != null); c.firstChild.style.transform = "scaleX(" + (a || 0) + ")"; if (a == null) c.removeAttribute("aria-valuenow"); else c.setAttribute("aria-valuenow", String(Math.round(a * 100))); }
  function csikAll() { clearInterval(CSIK_T); CSIK_T = 0; csik(null); }
  function csikBecsul() { var t0 = Date.now(); clearInterval(CSIK_T); CSIK_T = setInterval(function () { csik(0.35 + 0.6 * (1 - Math.exp(-(Date.now() - t0) / 18000))); }, 400); }
  function kiolvas() {
    if (fut || !$("hozz").checked) return; fut = true; csik(0.02); helyek(); var kuldendo = FAJLOK.filter(function (x) { return !x.id; }), kesz = 0;
    (UGY ? Promise.resolve() : hiv("uj_ugy", { hozzajarulas: true }).then(function (d) { UGY = String(d.id); REV = 0; })).then(function () {
      return kuldendo.reduce(function (p, x) { return p.then(function () { allas1("Feltöltés: " + kesz + " / " + kuldendo.length + " fájl kész"); return b64(x.blob); }).then(function (a) { return hiv("feltolt", { ugy: UGY, hely: x.hely, adat: a }, 90000); }).then(function (d) { x.id = String(d.fajl); x.blob = null; kesz++; csik(0.02 + 0.33 * kesz / kuldendo.length); }); }, Promise.resolve());
    }).then(function () { csikBecsul(); allas1("Kiolvasom az adatokat. Ez fél–egy perc, közben ne zárd be a lapot."); return hiv("kinyeres", { ugy: UGY }, 180000); })
      .then(function (d) { csikAll(); return d; }, function (e) { csikAll(); throw e; })
      .then(function (d) { fut = false; betolt(d.kinyert); mentes(); allas1("Kiolvasva. Nézd át az Adatok lapon."); if (MOD === "link") $("lk-ny").open = true; helyek(); ugyek(); if (KMVISSZA) { KMVISSZA = false; ugras("km_ora")(); } else lep(2); }, function (e) { fut = false; allas1(uz(e), true); helyek(); ugyek(); });
  }
  function betolt(k) {   // a háttér válasza is ellenőrzött bemenet: csak ismert mező, érvényes érték
    k = k || {}; KERESZT = {}; Object.keys(k).forEach(function (id) { var x = k[id]; if (!x || typeof x.ertek !== "string") return; if (/^(nev|rendszam)_/.test(id)) { KERESZT[id] = K.szoveg(x.ertek).slice(0, 100); return; } if (id === "km_tavaly") { if (TAVB !== "kezi" && K.kmJo(x.ertek)) { TAV = String(+x.ertek); TAVB = x.biztonsag === "magas" ? "magas" : "nezd"; $("km-tav").value = TAV; } return; } var m = K.TERKEP[id]; if (!m || m.forras !== "dok" || KEZI[id]) return; var v = K.normal(id, x.ertek); if (K.hiba(id, v) && (m.opciok || m.tipus === "datum")) return; A[id] = v; BIZT[id] = x.biztonsag === "magas" && !K.hiba(id, v) ? "magas" : "nezd"; });
    function nyers(id) { return k[id] && typeof k[id].ertek === "string" ? k[id].ertek : ""; }
    if (k.bonusz && !KEZI.bonusz && A.bonusz) {
      var kezd = K.isoDatum(nyers("szerzodes_kezdete")), idk = K.bonuszIdoszak({ tol: nyers("bonusz_tol"), papir: nyers("papir"), kezdet: kezd, evf: nyers("evfordulo") });
      BON = { fok: A.bonusz, tol: idk ? idk.tol : "", hon: idk ? idk.hon : "", kezd: kezd, kerd: !idk, biz: idk && !idk.hon && BIZT.bonusz === "magas" && k.bonusz_tol.biztonsag === "magas" ? "magas" : "nezd" }; BONK = "";
    }
    PAPEVF = ""; var pe = K.isoDatum(nyers("evfordulo")), ge = pe && K.gordit(pe); if (ge && ge !== pe && !KEZI.evfordulo) { PAPEVF = pe; A.evfordulo = ge; BIZT.evfordulo = "nezd"; }   // elmúlt évforduló: a következőt mutatjuk, átnézendő
    szabalyok(k);
    var kar = k.karosszeria && k.karosszeria.ertek; KAROSSZ = typeof kar === "string" && Object.prototype.hasOwnProperty.call(KAROK, kar) ? kar : "";   // csak a rajzhoz, nem űrlapmező
    kiolvasva = true; probalt[2] = true; szamolt(); mindRajz(); kartya(true);
  }
  function ugyek() {
    var ul = $("ugyek"); if (!ul) return; if (!ul.children.length) ul.append(uj("li", { "aria-hidden": "true" }, uj("i", { cls: "vaz" })));
    hiv("ugyek").then(function (d) { ul.textContent = ""; (d.ugyek || []).forEach(function (u) { var mikor = new Date(+u.letrejott).toLocaleString("hu-HU", { dateStyle: "medium", timeStyle: "short" }), nap = Math.max(0, Math.ceil((u.lejar - Date.now()) / 864e5)); var ki = [K.szoveg(u.nev), K.szoveg(u.rendszam)].filter(Boolean).join(" · "), cim = ki || (u.kiolvasva || u.mentett ? "Név és rendszám nélkül" : "Nincs kiolvasva"); ul.append(uj("li", {}, [uj("span", {}, [uj("b", { txt: cim }), uj("small", { txt: mikor + " · " + nap + " nap múlva törlődik" + (u.lezart ? " · lezárva" : "") + (u.id === UGY ? " · ez van nyitva" : "") })]), (u.kiolvasva || u.mentett) && u.id !== UGY ? uj("button", { type: "button", txt: "Megnyitom", "aria-label": "Megnyitom: " + cim + ", " + mikor, onclick: function () { nyit(u.id).catch(function () {}); } }) : uj("span"), uj("button", { type: "button", txt: "Törlöm", "aria-label": "Törlöm: " + cim + ", " + mikor, onclick: function () { torolKer(u.id, cim + ", " + mikor); } })])); }); if (!ul.children.length) ul.append(uj("li", { cls: "meta", txt: "Nincs tárolt ügyed." })); }, function (e) { ul.textContent = ""; ul.append(uj("li", { cls: "meta", txt: uz(e) })); });
  }
  function nyit(id, hova) {
    return hiv("ugy", { ugy: id }).then(function (d) {
      ujra(); UGY = id; REV = +d.rev || 0; LEZ = !!d.lezart; $("hozz").checked = true; FAJLOK = (d.fajlok || []).map(function (x, i) { return { hely: String(x.hely), nev: (i + 1) + ". feltöltött fájl", id: String(x.id) }; }); MSZUNET = true;
      try { var a = d.allapot; if (a && a.mod === "link") modValt("link"); if (d.kinyert) betolt(d.kinyert); if (a) vissza(a); } finally { MSZUNET = false; }
      helyek(); ugyek(); mentAllas(a ? "Elmentve, 30 napig megmarad." : ""); bovHez("lezart_e", { ugy: id }); lep(hova || 2);
    }, function (e) { allas1(uz(e), true); throw e; });
  }
  var torlendo = null;
  function torolKer(id, mi) { torlendo = id; $("torol-mi").textContent = mi || ""; $("d-torol").showModal(); }
  function torol() { var id = torlendo, g = $("torol-igen"); if (!id) return; g.disabled = true; hiv("ugy_torles", { ugy: id }).then(function () { if (id === UGY) { ujra(); $("hozz").checked = false; helyek(); lep(1); } toast("Az ügy végleg törölve."); ugyek(); }, function (e) { allas1(uz(e), true); toast(uz(e)); }).then(function () { g.disabled = false; $("d-torol").close(); }); }
  function ujra() { clearTimeout(MIDO); MSZUNET = true; HK = LEZ = false; VAL = []; HSZ = {}; REV = 0; MENTVE = true; mentAllas(""); BSZ = { szabaly: "kerdez" }; if ($("hk")) { $("hk").checked = false; biztRajz(); } setTimeout(function () { MSZUNET = false; }, 0); BON = BONO = null; BONSZ = BONK = BONT = PAPEVF = ""; A = {}; KERESZT = {}; BIZT = {}; KEZI = {}; FAJLOK = []; UGY = null; ASSZ = ""; fokAll(1); STOPOK = ""; KOD = ""; EV = null; TAV = TAVB = KMOK = ""; KMVISSZA = false; $("km-tav").value = ""; $("evlink").value = $("evkod").value = ""; evRajz(false); kodRajz(false); kiolvasva = false; KAROSSZ = ""; probalt = { 2: false, 3: false }; alapok(); mindRajz(); [].forEach.call(document.querySelectorAll("[name=assz]"), function (x) { x.checked = false; }); allas1(""); }

  /* ---------- 2–3. mezők ---------- */
  var MEZ = {};
  /* Kiolvasási szabályok (tulajdonos): mit vegyen az oldal, ha az okmányokon nincs meg az adat. fix = állandó érték; mezo = másik kiolvasott adat helyettesíti. Az okmányon talált és a kézzel írt érték mindig erősebb. A teljes „mit hol keres” táblázat: docs/claude/kgfb.md. */
  var SZABALY = {
    allampolg: { fix: "magyar", jel: "Alapérték", sugo: "Mindig magyar, hacsak az okmány mást nem mutat." },
    tulajdonszerzes: { mezo: "forgalmi_kiallitas", jel: "A forgalmiból", sugo: "A forgalmi kiállításának dátuma, mert a tulajdonszerzésé nem volt meg." }
  };
  function szabalyok(k) {
    Object.keys(SZABALY).forEach(function (id) {
      var s = SZABALY[id], x, v; if (KEZI[id] || (A[id] && BIZT[id] !== "szabaly" && BIZT[id] !== "szabaly?")) return;
      if (s.fix) { A[id] = s.fix; BIZT[id] = "szabaly"; return; }
      x = k && k[s.mezo]; if (!x || typeof x.ertek !== "string") return; v = K.normal(id, x.ertek); if (!v || K.hiba(id, v)) return;
      A[id] = v; BIZT[id] = x.biztonsag === "magas" ? "szabaly" : "szabaly?";
    });
  }
  function alapok() { szabalyok(null); K.MEZOK.forEach(function (m) { if (m.alap) { A[m.id] = m.alap; BIZT[m.id] = "alap"; } }); }
  /* A papír fokozata egy korábbi időszaké lehet; a számoló a most futóét kéri (tulajdonos, 2027-01-01). Kármentes éveknél léptetünk, kárnál nem számolunk. */
  var BON = null, BONSZ = "", BONK = "", PAPEVF = "", BONT = "", BONO = null;   // BON: { fok, tol, hon, kezd, kerd, biz }; kerd = a papírból nem derül ki, melyik időszakra szól, ezért kifejezett válasz kell (BONT: "most" | dátum); BONO = az „Átnéztem, jó”-val elfogadott érték; PAPEVF = a papíron álló, már elmúlt évforduló
  function bonEvf() { return MOD === "link" ? EV && EV.evfordulo : A.evfordulo; }
  function bonuszol() {
    if (!BON || KEZI.bonusz) return; var evf = bonEvf(), kar = A.kar || "", k = [BON.fok, BON.tol, BONT, evf, kar].join("|"); if (k === BONK) return; BONK = k;
    function kov(t) { return !!t && !!K.isoDatum(evf) && Math.abs(K.napok(evf, t) - 1) <= 2; }
    BON.kell = BON.kerd || !!(K.isoDatum(evf) && !kov(BON.tol) && !K.aktBonusz(BON.fok, BON.tol, evf));   // kell: kérdezni kell az időszakot (nem derül ki, vagy a kiolvasott nem illik az évfordulóhoz)
    var most = BON.kell && BONT === "most", tol = BON.kell ? (most ? "" : BONT) : BON.tol, r = tol ? K.aktBonusz(BON.fok, tol, evf) : null, v = "", b = "", hon = BON.kell ? "" : BON.hon, kovetkezo = kov(tol);
    if (most) { v = BON.fok; b = "bonusz"; BONSZ = "Azt mondtad, a papíron lévő " + BON.fok + " a most futó időszaké."; }
    else if (kovetkezo) BONSZ = "A papíron lévő " + BON.fok + " a következő időszakra szól (" + K.pontos(tol) + " kezdettel). Írd be a most futót; kármentes év után az eggyel lejjebb van.";
    else if (tol && !K.isoDatum(evf)) BONSZ = "A papíron " + BON.fok + " áll " + K.pontos(tol) + " kezdettel. Az évforduló is kell, abból számolom ki a most futót.";
    else if (!r) { BONSZ = !tol ? "A papíron " + BON.fok + " áll. Válaszold meg lent, melyik időszakra szól, vagy válaszd ki te a most futót." : "Ez a kezdőnap nem illik az évfordulóhoz. Nézd meg a papíron, vagy válaszd ki te a most futó fokozatot."; }
    else if (!r.evek) { v = BON.fok; b = BON.kell ? "bonusz" : BON.biz; BONSZ = hon ? "A papíron lévő " + BON.fok + " időszakát " + hon + " vettem: " + K.pontos(tol) + " kezdet, ez a most futó." : "A papírról, a most futó időszaké."; }
    else if (!kar) BONSZ = "A papíron " + BON.fok + " áll " + K.pontos(tol) + " kezdettel" + (hon ? " (ezt " + hon + " vettem)" : "") + ". Válaszolj a kár kérdésére, abból kiszámolom.";
    else if (kar === "nem") { v = r.fok; b = BON.kell || BON.biz === "magas" ? "bonusz" : "nezd"; BONSZ = "A papíron " + BON.fok + " áll " + K.pontos(tol) + " kezdettel" + (hon ? " (ezt " + hon + " vettem)" : "") + ", azóta " + r.evek + " kármentes év telt el."; }
    else BONSZ = "Kár után nem számolom ki. A mostani díjértesítőről írd be a most futó időszakét.";
    if (BONO && (BONO.fok !== BON.fok || BONO.v !== v)) BONO = null;   // ha közben más jött ki, újra át kell nézni
    if (b === "nezd" && BONO) b = "kezi"; A.bonusz = v; if (b) BIZT.bonusz = b; else delete BIZT.bonusz;
  }
  /* „Melyik időszakra szól a papíron lévő B2?”: a bónusz mezője alatt, csak ha a papírból nem derül ki. A válasz után is ott marad, átírható. */
  function bonKerdes() {
    var d = MEZ.bonusz && MEZ.bonusz.doboz, q = $("bon-k"); if (!d) return; if (!BON || !BON.kell) { if (q) q.remove(); return; }
    var jel = BON.fok + BON.kezd; if (!q || q.dataset.j !== jel) {
      if (q) q.remove(); var l = [["most", "Ez a most futó időszaké"]]; if (BON.kezd) l.push([BON.kezd, "A " + K.pontos(BON.kezd) + " kezdetűé"]); l.push(["mas", "Másiké, a kezdete:"]);
      var dat = uj("input", { type: "text", id: "bon-d", inputmode: "numeric", autocomplete: "off", placeholder: "éééé.hh.nn.", "aria-label": "Annak az időszaknak a kezdete, amelyre a papír fokozata szól", "data-nz": "-", oninput: function () { var x = K.isoDatum(dat.value); q.querySelector("[value=mas]").checked = true; be(x && dat.value.replace(/\D/g, "").length === 8 ? x : ""); } });
      function be(x) { BONT = x; KEZI.bonusz = false; BONO = null; mindRajz(); mentes(); }
      q = uj("div", { id: "bon-k", cls: "kg-bonk", "data-j": jel }, [uj("p", { id: "bon-c", txt: "Melyik időszakra szól a papíron lévő " + BON.fok + "?" }), uj("div", { cls: "kg-val", role: "radiogroup", "aria-labelledby": "bon-c" }, l.map(function (x) { return uj("label", {}, [uj("input", { type: "radio", name: "bonk", value: x[0], "data-nz": "-", onchange: function () { be(x[0] === "mas" ? K.isoDatum(dat.value) : x[0]); } }), uj("span", { txt: x[1] })]); })), dat]); d.append(q);
    }
    if (!BONT && !q.querySelector("[value=mas]").checked) [].forEach.call(q.querySelectorAll("[name=bonk]"), function (x) { x.checked = false; }); else if (BONT) { var t = q.querySelector('[value="' + BONT + '"]'); (t || q.querySelector("[value=mas]")).checked = true; if (!t && document.activeElement !== $("bon-d")) $("bon-d").value = K.pontos(BONT); }
  }
  function szamolt() { bonuszol(); K.MEZOK.forEach(function (m) { if (m.szamolt && !KEZI[m.id]) { var v = m.szamolt(A); A[m.id] = K.hiba(m.id, v) ? "" : v; if (A[m.id]) BIZT[m.id] = "alap"; else delete BIZT[m.id]; } }); }
  function mutat(m, v) { return m.tipus === "datum" && K.isoDatum(v) ? K.pontos(v) : v; }
  function mezoEpit(m) {
    var id = "f-" + m.id, nev = uj(m.opciok && m.opciok.length <= 4 ? "span" : "label", { id: id + "-c", txt: m.cimke, "for": m.opciok && m.opciok.length <= 4 ? null : id }), all = uj("span", { cls: "kg-all" }), hint = uj("span", { cls: "hint", id: id + "-h", txt: m.sugo || "" }), be, ertek;
    if (m.opciok && m.opciok.length <= 4) {
      be = uj("div", { cls: "kg-val", role: "radiogroup", id: id, "aria-labelledby": id + "-c", "aria-describedby": id + "-h" }, m.opciok.map(function (o) { return uj("label", {}, [uj("input", { type: "radio", name: id, value: o.ertek, "data-nz": "-", onchange: function () { beir(m, o.ertek, true); } }), uj("span", { txt: o.cimke })]); }));
      ertek = function (v, ki) { [].forEach.call(be.querySelectorAll("input"), function (r) { r.checked = r.value === v; r.disabled = ki; }); };
    } else if (m.opciok) {
      be = uj("select", { id: id, "data-nz": "-", "aria-describedby": id + "-h", onchange: function () { beir(m, be.value, true); } }, [uj("option", { value: "", txt: "Válassz…" })].concat(m.opciok.map(function (o) { return uj("option", { value: o.ertek, txt: o.cimke }); }))); ertek = function (v, ki) { be.value = v || ""; be.disabled = ki; };
    } else {
      be = uj("input", { type: "text", id: id, autocomplete: "off", spellcheck: "false", maxlength: 120, "aria-describedby": id + "-h", inputmode: { datum: "numeric", szam: "numeric", ev: "numeric", tel: "tel", email: "email" }[m.tipus] || (m.szamos ? "numeric" : null), placeholder: m.tipus === "datum" ? "éééé.hh.nn." : null, onchange: function () { beir(m, K.normal(m.id, be.value), true); }, oninput: function () { beir(m, K.normal(m.id, be.value), false); } }); ertek = function (v, ki) { if (document.activeElement !== be) be.value = mutat(m, v || ""); be.disabled = ki; };
    }
    var doboz = uj("div", { cls: "kg-m" + (m.opciok && m.opciok.length <= 4 && m.opciok.some(function (o) { return o.cimke.length > 14; }) ? " szeles" : ""), id: "m-" + m.id }, [uj("div", { cls: "kg-fej" }, [nev, all]), be, m.gyors ? uj("div", { cls: "kg-gyors" }, m.gyors.map(function (g) { return uj("button", { type: "button", "data-nz": "-", txt: g, "aria-label": m.cimke + ": " + g, onclick: function () { beir(m, g, true); if (!m.opciok) be.value = g; } }); })) : null, hint]);
    MEZ[m.id] = { m: m, doboz: doboz, be: be, hint: hint, all: all, ertek: ertek }; return doboz;
  }
  /* egy mentett válasz melyik mezőről szól; ha a mezőt itt átírod, a régi válasz már nem él */
  function valId(k) { var m = /^(?:id|m)\|(.+)$/.exec(k), c; if (m) return m[1]; c = /^(?:n\|)?([BCE])\|(.+)$/.exec(k); return c ? (K.MEZOK.filter(function (x) { return x.cel.some(function (y) { return y.l === c[1] && y.c === c[2]; }); })[0] || {}).id || "" : ""; }
  function beir(m, v, veg, valaszbol) { if (!valaszbol) VAL = VAL.filter(function (x) { return valId(x.k) !== m.id; }); mentes(); if (m.id === "km_ora") KMGEP = !veg; A[m.id] = v; KEZI[m.id] = true; if (v) BIZT[m.id] = "kezi"; else delete BIZT[m.id]; szamolt(); if (veg) { MEZ[m.id].veg = true; mindRajz(); if (MEZ[m.id].be.tagName === "INPUT") MEZ[m.id].be.value = mutat(m, v); } else { mezoRajz(m.id); osszeg(); } }
  function allapot(m) { if (!latszik(m)) return "jo"; if (!K.kell(m, A)) return "nemkell"; var v = A[m.id]; if (!v) return K.szint(m, MOD) ? "hianyzik" : "ures"; if (K.hiba(m.id, v)) return "rossz"; if (m.id === "evfordulo" && MOD === "uj" && K.korai(v)) return "korai"; if (m.id === "km_ora" && kmKerd()) return "nezd"; return BIZT[m.id] === "nezd" || BIZT[m.id] === "szabaly?" ? "nezd" : BIZT[m.id] === "alap" || BIZT[m.id] === "szabaly" || BIZT[m.id] === "bonusz" ? "alap" : "jo"; }
  /* A kilométeróra mezője alatti rész: tavalyi állás, különbség, jóváhagyás. Minden sornak fenntartott helye van. */
  function kmEpit() {
    var x = MEZ.km_ora, d = x.doboz; d.classList.add("szeles", "kg-km"); x.be.setAttribute("aria-describedby", "f-km_ora-h km-kul");
    var tav = uj("input", { type: "text", id: "km-tav", inputmode: "numeric", autocomplete: "off", maxlength: 14, placeholder: "a díjértesítőről", "aria-describedby": "km-tav-h", oninput: function () { tavBe(false); }, onchange: function () { tavBe(true); } });
    function tavBe(veg) { var v = K.normal("km_ora", tav.value); TAV = K.kmJo(v) ? String(+v) : ""; TAVB = tav.value.trim() ? "kezi" : ""; var rossz = veg && tav.value.trim() && !TAV; if (rossz) tav.setAttribute("aria-invalid", "true"); else tav.removeAttribute("aria-invalid"); $("km-tav-h").textContent = rossz ? "0 és 1 500 000 közötti szám kell." : ""; mezoRajz("km_ora"); osszeg(); mentes(); }
    var uzgomb = uj("button", { type: "button", id: "km-uz", cls: "kg-halk", "data-nz": "-", txt: "Üzenet az ügyfélnek", title: "Kimásolja: kérj fotót a kilométeróráról", onclick: function () {
      navigator.clipboard.writeText("Szia! Küldenél egy fotót az autód kilométerórájáról? A biztosításod évfordulós átkötéséhez kell. Köszönöm!").then(function () { uzgomb.textContent = "Kimásolva"; $("km-szol").textContent = "Az üzenet a vágólapon van."; setTimeout(function () { uzgomb.textContent = "Üzenet az ügyfélnek"; $("km-szol").textContent = ""; }, 2000); }, function () { toast("A böngésző nem engedte a másolást."); });
    } });
    d.append(uj("p", { cls: "kg-kul", id: "km-kul", role: "status" }),
      uj("label", { cls: "chk kg-kmok", id: "km-oksor" }, [uj("input", { type: "checkbox", id: "km-ok", "data-nz": "-", onchange: function () { KMOK = $("km-ok").checked ? A.km_ora + "|" + TAV : ""; mezoRajz("km_ora"); osszeg(); } }), uj("span", { id: "km-okt" })]),
      uj("div", { cls: "kg-tav" }, [uj("div", { cls: "kg-tavm" }, [uj("p", { id: "km-tavt" }), uj("div", { id: "km-tavbe" }, [uj("label", { "for": "km-tav", txt: "Tavalyi állás, ha tudod" }), tav])]),
        uj("button", { type: "button", id: "km-be", "data-nz": "-", txt: "Beteszem a tavalyit", onclick: function () { if (!TAV) return; KMOK = ""; beir(K.TERKEP.km_ora, TAV, true); x.be.focus(); x.be.select(); } })]),
      uj("p", { cls: "hint err", id: "km-tav-h", role: "status" }),
      uj("div", { cls: "kg-kmg" }, [uzgomb, uj("button", { type: "button", id: "km-fel", cls: "kg-halk", txt: "Díjértesítő feltöltése", onclick: function () { KMVISSZA = true; lep(1); $("okm-ny").open = true; $("okm-ny").scrollIntoView({ block: "start" }); ($("hozz").checked ? $("be-kotveny") : $("hozz")).focus({ preventScroll: true }); } }), uj("span", { cls: "kg-rejtett", id: "km-szol", role: "status" })]));
  }
  function kmRajz() {
    if (!$("km-kul")) return; var r = kmAll(); if (KMGEP && r.jel === "kisebb") r = { jel: "", kul: 0 }; var kerd = kmKerd(), kell = r.jel === "azonos" || r.jel === "kisebb", biztos = TAVB === "magas", h = MEZ.km_ora.hint;
    if (kerd) { h.textContent = kerd === "azonos" ? "Ez a tavalyi állás. Írd át a mostanira." : "Kevesebb a tavalyinál. Elírás, vagy kicserélték a műszert?"; h.className = "hint" + (kerd === "kisebb" ? " err" : ""); if (kerd === "kisebb") { MEZ.km_ora.doboz.classList.remove("sarga"); MEZ.km_ora.doboz.classList.add("piros"); MEZ.km_ora.be.setAttribute("aria-invalid", "true"); } }
    var t = !r.jel ? "" : r.jel === "azonos" ? "Ugyanannyi, mint tavaly" : (r.kul > 0 ? "+ " : "− ") + ezres(Math.abs(r.kul)) + " km a tavalyihoz képest"; if (r.savon) t += ". Ez nem illik a megadott évi futáshoz, nézd meg, melyik a pontos."; if ($("km-kul").textContent !== t) $("km-kul").textContent = t;
    $("km-oksor").style.visibility = kell ? "" : "hidden"; $("km-ok").disabled = !kell; $("km-ok").checked = kell && !kerd; $("km-okt").textContent = r.jel === "kisebb" ? "Ez a jó állás (műszercsere, vagy a tavalyi volt elírva)" : "Az autó azóta nem ment";
    $("km-tavt").hidden = !biztos; $("km-tavbe").hidden = biztos; $("km-tavt").textContent = biztos ? "Tavalyi állás: " + ezres(TAV) + " km" : "";
    if ($("km-tav").getAttribute("aria-invalid") !== "true") $("km-tav-h").textContent = ""; $("km-tav-h").className = "hint" + ($("km-tav").getAttribute("aria-invalid") === "true" ? " err" : ""); if (TAVB === "nezd") $("km-tav-h").textContent = "Bizonytalanul olvastam ki, nézd meg a papíron."; else if (kiolvasva && !TAV && !$("km-tav").value) $("km-tav-h").textContent = "A feltöltött papíron nem találtam. Írd be, vagy tölts fel olyat, amin rajta van.";
    $("km-be").disabled = !TAV; $("km-fel").style.visibility = MOD === "link" && !TAV && KGFB_HATTER_URL ? "" : "hidden";
  }
  /* Évforduló: a számoló csak az utolsó 55 napban enged átkötni (az új ügyfél útján tiltás, a linkesen csak figyelmeztetés) */
  function evfSzol() { var g_ = PAPEVF && BIZT.evfordulo === "nezd" ? "A papíron " + K.pontos(PAPEVF) + " áll, az már elmúlt, ezért a következőt írtam ide. " : ""; return g_ + evfSzol_(); }
  function evfSzol_() { var v = A.evfordulo, n; if (MOD !== "uj" || !v || K.hiba("evfordulo", v)) return ""; n = K.napok(K.mai(), v); return K.korai(v) ? "Legkorábban " + K.pontos(K.korai(v)) + " köthető át." : n >= 0 && n < 30 ? "Csak " + n + " nap van, a felmondáshoz 30 kell." : ""; }
  function mezoRajz(id) {
    var x = MEZ[id], m = x.m, a = allapot(m), lap = lapja(m), piros = (a === "hianyzik" && probalt[lap] && !(FOK === 1 && K.szint(m, MOD) === "ajanlat")) || ((a === "rossz" || a === "korai") && (x.veg || probalt[lap])), uja;
    x.doboz.className = x.doboz.className.replace(/ (sarga|piros|nemkell)/g, "") + (piros ? " piros" : a === "nezd" ? " sarga" : a === "nemkell" ? " nemkell" : "");
    var sz = { hianyzik: piros ? "Hiányzik" : K.szint(m, MOD) === "ajanlat" ? "Az ajánlathoz" : "", rossz: piros ? "Javítsd" : "", korai: piros ? "Még korai" : "", alap: BIZT[id] === "szabaly" ? SZABALY[id].jel : BIZT[id] === "bonusz" ? "Kiszámolva" : "Alapérték", ures: "", jo: "", nemkell: "Nem kell", nezd: "Nézd át" }[a];
    if (a === "nezd" && id !== "km_ora") { if (x.all.tagName !== "BUTTON") { uja = uj("button", { type: "button", cls: "kg-all", "aria-label": m.cimke + ": átnéztem, jó így", txt: "Átnéztem, jó", onclick: function () { BIZT[id] = "kezi"; if (id === "bonusz" && BON) BONO = { fok: BON.fok, v: A.bonusz }; mentes(); var fk = document.activeElement === x.all; mezoRajz(id); osszeg(); if (fk) { var kov = document.querySelector("#l2 button.kg-all"); (kov || x.be).focus({ preventScroll: true }); } } }); x.all.replaceWith(uja); x.all = uja; } }
    else { if (x.all.tagName === "BUTTON") { uja = uj("span", { cls: "kg-all" }); x.all.replaceWith(uja); x.all = uja; } x.all.textContent = sz; }
    var h = piros && a === "rossz" ? K.hiba(id, A[id]) : piros && a === "korai" ? evfSzol() : ""; x.hint.textContent = h || (id === "evfordulo" && a !== "korai" && evfSzol()) || (a === "nemkell" ? (m.nincs || "Jogosítvány nélkül nem kell.") : /^szabaly/.test(BIZT[id] || "") ? SZABALY[id].sugo : id === "bonusz" && BONSZ && !KEZI.bonusz ? BONSZ : m.sugo || ""); x.hint.className = "hint" + (h ? " err" : "");
    if (x.be.tagName === "DIV") x.be.setAttribute("aria-invalid", piros ? "true" : "false"); else if (piros) x.be.setAttribute("aria-invalid", "true"); else x.be.removeAttribute("aria-invalid");
    x.ertek(A[id], a === "nemkell"); if (id === "km_ora") kmRajz();
  }
  var OTTHON = {};   // a mezők helye az "uj" úton; a másik úton ugyanazok a mezők kerülnek át, így a beírt adat megmarad
  function helyez() {
    var link = MOD === "link"; [2, 3].forEach(function (i) { $("l" + i + "-uj").hidden = link; $("l" + i + "-link").hidden = !link; });
    K.MEZOK.forEach(function (m) { var hova = !link || !latszik(m) ? OTTHON[m.id] : $(K.LINK_KELL[m.id] ? "lk-k" : /^(tulajdonszerzes|gyerek)/.test(m.id) ? "lk-c" : "lk-e"); hova.append(MEZ[m.id].doboz); });
    if (link) ["b10_ev", "bonusz", "kar"].forEach(function (id) { $("lk-k").prepend(MEZ[id].doboz); });   // elöl a kár, mert abból számoljuk a bónuszt
    $("adatlap").hidden = link; $("inditallas").textContent = inditSzoveg(); $("inditallas").className = "meta";
  }
  function mindRajz() { bonuszol(); bonKerdes(); K.MEZOK.forEach(function (m) { mezoRajz(m.id); }); osszeg(); }
  function rajz23() {
    [[2, "dok", "Az autó és az ügyfél adatai", "A sárgával jelölteket hasonlítsd össze az okmánnyal."], [3, "kerdes", "Kérdések", "Ezek nincsenek rajta az okmányokon. Ahol előre be van jelölve valami, ott is átírhatod."]].forEach(function (x) {
      var l = uj("div", { id: "l" + x[0] + "-uj" }); $("l" + x[0]).append(l); l.append(uj("h2", { txt: x[2] }), uj("p", { cls: "meta", txt: x[3] }));
      K.CSOPORTOK.forEach(function (c) { var ms = K.MEZOK.filter(function (m) { return m.cs === c.id && m.forras === x[1]; }); if (ms.length) l.append(uj("h3", { txt: c.cim }), uj("div", { cls: "kg-racs" }, ms.map(mezoEpit))); });
      l.querySelectorAll(".kg-racs").forEach(function (r) { [].forEach.call(r.children, function (d) { OTTHON[d.id.slice(2)] = r; }); });
    });
    kmEpit(); kartyaEpit();
    $("l2").append(uj("div", { id: "l2-link", hidden: true }, [uj("h2", { txt: "Itt nincs teendőd" }), uj("p", { cls: "meta", txt: "Az autó és az ügyfél adatait a számoló a linkből tudja. Ha valamelyik mégis üres lenne, kitöltés közben itt kérdezem meg." }),
      uj("details", { cls: "nyilo", id: "lk-ny" }, [uj("summary", {}, ["Adatok kézi pótlása ", uj("small", { txt: "nem kötelező, csak ami a számolóban üres" })]), uj("p", { cls: "meta", txt: "Ha a számolóban más áll, mint itt, megkérdezem, melyik maradjon." }), uj("h3", { txt: "Autó, gyermek" }), uj("div", { cls: "kg-racs", id: "lk-c" }), uj("h3", { txt: "Az ajánlati laphoz" }), uj("div", { cls: "kg-racs", id: "lk-e" })])]));
    $("l3").append(uj("div", { id: "l3-link", hidden: true }, [uj("h2", { txt: "Kérdések" }), uj("p", { cls: "meta", txt: "A többit a számoló tavalyról tudja. Kitöltés közben itt mutatom, mi áll benne, és te megmondod, mi változott." }), uj("div", { cls: "kg-racs kg-elso", id: "lk-k" })]));
    $("l3").append(uj("h3", { id: "assz-c", txt: "Asszisztencia (MAPFRE)" }), uj("p", { cls: "meta", txt: "Külön szolgáltatás a kötelező mellé, éves díjjal, csak egy összegben fizethető. Azt jelöld, amit az ügyfél előre kért." }), uj("div", { cls: "kg-assz", role: "radiogroup", "aria-labelledby": "assz-c", id: "m-assz" }, K.ASSZISZTENCIA.map(function (a) { return uj("label", {}, [uj("input", { type: "radio", name: "assz", value: a.id, "data-nz": "-", onchange: function () { ASSZ = a.id; osszeg(); mentes(); } }), uj("b", { txt: a.nev }), uj("span", { cls: "num", txt: a.ar ? a.ar.toLocaleString("hu-HU") + " Ft/év" : "" }), uj("small", { txt: a.leiras })]); })));
  }

  /* ---------- összesítő kártya: kocsisziluett + a fő adatok (csak áttekintés; a sziluett rajz, sehova nem küldjük) ---------- */
  /* Saját, általános rajzok (nem márkák), egyszínű sziluett. k: hátsó és első kerék x, kerék y, sugár, küszöb y · t: karosszéria a hátsó lökhárítótól, a két kerékív a két darab közé kerül · u: ablakok és lámpák (kivágás) · v: ajtók, kilincsek · sin: tetősín */
  var KAROK = {
    "Ferdehátú":{k:[104,350,130,32,142],t:["36,116C33,100 35,88 41,77C48,62 58,42 73,30C80,25 90,22 102,21C140,15 186,14 222,20C254,27 286,48 311,67C352,71 394,77 416,88C431,96 438,108 437,126C436,138 431,142 420,142","L52,142C41,142 38,132 36,116"],u:["M64,68C71,53 80,40 91,34C104,31 124,29 142,28L145,68Z","M155,68L152,28C178,26 202,26 220,30C244,36 268,51 290,68Z","M421,100C409,93 395,90 379,89C387,99 403,105 424,108Z","M46,94C54,90 64,89 72,90C68,99 58,104 43,104Z"],v:"M150,76L152,134M240,78C245,98 242,116 234,134M158,86H174"},
    "Szedán":{k:[92,376,130,31,142],t:["16,116C14,102 16,90 22,81C27,75 36,73 48,72C66,70 84,68 100,64C124,44 146,31 170,26C198,21 226,21 248,26C280,33 308,50 332,69C378,72 426,78 450,90C465,98 471,110 470,128C469,138 464,142 453,142","L34,142C22,142 18,132 16,116"],u:["M122,69C138,53 156,40 176,35C186,33 194,32 203,32L205,69Z","M215,69L213,32C228,31 240,32 250,35C272,41 292,54 310,69Z","M454,102C441,95 425,92 407,91C416,101 433,107 458,110Z","M25,92C38,88 54,87 68,89C62,98 46,102 22,102Z"],v:"M210,77L211,134M298,79C303,99 299,116 291,134M134,77C133,86 130,92 126,97M156,87H172M222,87H238"},
    "Kombi":{k:[92,376,130,31,142],t:["16,116C13,98 16,85 23,74C32,56 42,38 55,29C62,24 72,22 86,21C140,16 206,16 246,22C280,29 308,49 332,69C378,72 426,78 450,90C465,98 471,110 470,128C469,138 464,142 453,142","L34,142C22,142 18,132 16,116"],u:["M45,69C53,53 62,39 72,34C84,31 98,30 112,29L115,69Z","M125,69L122,29C148,27 176,27 201,28L204,69Z","M214,69L211,28C226,28 238,29 248,32C271,38 291,53 310,69Z","M454,102C441,95 425,92 407,91C416,101 433,107 458,110Z","M26,88C34,82 43,80 51,81C49,94 41,102 22,104Z"],v:"M209,77L210,134M298,79C303,99 299,116 291,134M120,77C123,88 127,94 132,99M150,87H166M221,87H237"},
    "SUV":{k:[100,370,122,38,128],t:["22,102C20,84 21,68 25,54C30,36 37,20 48,10C54,5 64,3 78,2C136,-2 200,-2 236,2C262,7 284,28 304,49C356,51 414,55 438,65C454,72 461,84 461,104C461,122 456,128 444,128","L38,128C27,128 24,118 22,102"],sin:"M74,-3C130,-9 190,-9 232,-4M92,-3V2M214,-4V2",u:["M42,49C47,33 54,20 63,14C76,11 92,10 108,10L111,49Z","M121,49L118,9C144,7 172,7 194,8L196,49Z","M206,49L204,8C218,8 228,9 236,11C254,16 270,33 284,49Z","M446,78C433,71 417,68 399,68C407,78 425,84 450,86Z","M29,65C36,61 44,60 50,61C49,76 42,84 28,86Z"],v:"M201,57L202,120M274,58C280,80 277,100 268,120M116,57C120,70 126,78 134,84M144,67H160M212,67H228"},
    "Pickup":{k:[92,380,122,38,128],t:["10,104L10,56C10,52 12,50 16,50L176,50C181,34 187,18 195,10C200,5 207,4 218,3C240,1 262,1 278,4C302,10 320,30 334,50C382,52 430,57 452,67C467,74 474,86 474,106C474,122 469,128 457,128","L26,128C14,128 10,120 10,104"],u:["M191,49C195,34 200,20 207,14C214,12 224,11 234,11L237,49Z","M247,49L244,10C258,10 268,11 276,13C292,19 304,34 314,49Z","M459,80C445,73 429,70 411,70C419,80 437,86 463,88Z","M16,60H26V84H16Z"],v:"M179,51L179,120M242,57L243,120M304,58C310,80 307,100 298,120M34,62H168M190,67H206M252,67H268"},
    "Egyterű":{k:[96,366,130,32,142],t:["24,114C21,94 22,78 26,62C31,42 40,24 52,14C59,9 70,7 86,6C134,2 180,2 214,8C260,17 300,42 338,68C378,73 416,82 436,95C450,103 456,115 455,130C454,139 449,142 439,142","L40,142C29,142 26,130 24,114"],u:["M43,64C48,44 56,25 67,18C80,15 96,14 110,14L113,64Z","M123,64L120,13C148,11 176,11 195,13L198,64Z","M208,65L205,14C240,20 278,42 310,66Z","M439,107C425,99 407,93 387,91C395,102 415,110 443,114Z","M31,74C39,70 46,69 52,70C50,90 43,100 29,103Z"],v:"M203,72L204,134M298,76C303,96 299,116 290,134M118,72C122,84 126,90 131,95M146,82H162M214,82H230"}
  };
  /* Ha a kiolvasás nem mondta meg a formát (régebbi ügy, kézi kitöltés), a típus szokásos formája dönt; csak a rajzhoz. Az első találat számít. */
  var TIPP = [
    ["Pickup", /hilux|navara|ranger(?! rover)|amarok|l ?200|d-?max|bt-?50|fullback|x-class|x-oszt|musso|gladiator|pick/],
    ["Kombi", /kombi|\bmcv\b|variant|avant|touring|sportswagon|sports tourer|caravan|break|estate|grandtour|\bsw\b|\bst\b|passat|octavia|superb|mondeo|insignia|vectra|laguna|talisman|avensis|\bv[4-9]0\b|outback|\ba6\b|\b508\b|\bi40\b|optima|mazda ?6/],
    ["Egyterű", /touran|sharan|caddy|zafira|meriva|scenic|espace|picasso|spacetourer|berlingo|partner|rifter|kangoo|dokker|lodgy|jogger|c-?max|s-?max|b-?max|galaxy|transporter|multivan|caravelle|vito|viano|v-(class|oszt)|b-(class|oszt)|\bb ?1[568]0|verso|proace|carens|carnival|ix20|venga|note|jazz|doblo|multipla|500 ?l|\b(3|5)008 ?i\b|\b(807|806|c8)\b|trafic|vivaro|roomster|orlando|alhambra|2 active|combo/],
    ["SUV", /\bsuv\b|tiguan|touareg|t-?roc|t-?cross|taigo|id\.? ?4|kodiaq|karoq|kamiq|yeti|enyaq|ateca|arona|tarraco|formentor|\bs?q[2-8]\b|\bx[1-7]\b|\bix[1-3]?\b|\bgl[abceks]?\b|\bml\b|g-(class|oszt)|\beq[abc]\b|qashqai|x-?trail|juke|ariya|murano|duster|bigster|captur|kadjar|koleos|austral|arkana|\b[2345]008\b|c[345] ?aircross|cactus|mokka|crossland|grandland|antara|frontera|kuga|puma|ecosport|edge|explorer|bronco|mustang mach|rav ?4|c-?hr|land ?cruiser|yaris cross|corolla cross|cr-?v|hr-?v|zr-?v|cx-?\d+|mx-?30|tucson|santa ?fe|kona|ix35|ix55|bayon|sportage|sorento|stonic|niro|xceed|vitara|s-?cross|sx4|ignis|jimny|asx|outlander|eclipse cross|pajero|forester|\bxv\b|crosstrek|xc ?[469]0|\bex[39]0\b|range ?rover|discovery|defender|freelander|evoque|velar|jeep|renegade|compass|wrangler|cherokee|macan|cayenne|[ef]-?pace|levante|stelvio|tonale|500 ?x|\bmg ?(zs|hs|ehs)|model [xy]|korando|tivoli|rexton|torres|omoda|jaecoo|atto/],
    ["Szedán", /sedan|szed[áa]n|limuzin|limousine|saloon|jetta|bora|phaeton|arteon|\ba[4578]\b|\b[357] ?-?(series|sorozat|er)\b|\b(3[1-4]|5[1-6]|7[2-6])\d ?[a-z]{0,2}\b|[cesr]-(class|oszt)|\bcl[as]\b|\b[ces] ?[1-6]\d0|camry|prius|accord|legacy|logan|thalia|symbol|fluence|\b(301|407|408)\b|c-elys|\bs[4-9]0\b|giulia|\b159\b|elantra|sonata|cerato|model [3s]|toledo|rapid|charger|challenger|chrysler 300|tipo|lancer|\b[ie]s ?\d{3}/]
  ];
  function tippel() { var t = ((A.gyartmany || "") + " " + (A.tipus || "")).toLowerCase(), x = TIPP.filter(function (y) { return y[1].test(t); })[0]; return x ? x[0] : t.trim() ? "Ferdehátú" : ""; }
  var KAROSSZ = "", SVGNS = "http://www.w3.org/2000/svg";
  function svg(n, o, gy) { var e = document.createElementNS(SVGNS, n); Object.keys(o).forEach(function (k) { e.setAttribute(k, o[k]); }); (gy || []).forEach(function (x) { e.append(x); }); return e; }
  function kerekiv(x, cy, r, y) { var d = Math.sqrt(r * r - (y - cy) * (y - cy)); return (x + d).toFixed(1) + "," + y + "A" + r + "," + r + " 0 1 0 " + (x - d).toFixed(1) + "," + y; }
  function kerek(x, y, r) {
    var kullo = [0, 72, 144, 216, 288].map(function (f) { return svg("path", { transform: "rotate(" + f + " " + x + " " + y + ")", d: "M" + (x - 3) + "," + (y - 3) + "L" + (x - 4.5) + "," + (y - r * 0.66) + "H" + (x + 4.5) + "L" + (x + 3) + "," + (y - 3) + "Z" }); });
    return svg("g", {}, [svg("circle", { cx: x, cy: y, r: r }), svg("circle", { cx: x, cy: y, r: r * 0.62, "class": "agy" })].concat(kullo, svg("circle", { cx: x, cy: y, r: 6 })));
  }
  function sziluett(nev) {   // ismeretlen formánál ablak és ajtó nélküli, halvány alap
    var a = KAROK[nev] || KAROK["Ferdehátú"], k = a.k, r = k[3] + 6, d = "M" + a.t[0] + "L" + kerekiv(k[1], k[2], r, k[4]) + "L" + kerekiv(k[0], k[2], r, k[4]) + a.t[1] + "Z";
    return svg("svg", { viewBox: "0 -12 484 178", role: "img", "aria-label": nev ? nev + " sziluett" : "Autó sziluett, a karosszéria nem ismert", "class": nev ? "" : "alap" }, [svg("path", { d: d + (nev ? a.u.join("") : ""), "fill-rule": "evenodd" })].concat(nev ? svg("path", { d: a.v, "class": "vonal" }) : [], nev && a.sin ? svg("path", { d: a.sin, "class": "sin" }) : [], kerek(k[0], k[2], k[3]), kerek(k[1], k[2], k[3])));
  }
  function kartyaEpit() {
    $("l2").prepend(uj("div", { id: "autokartya", cls: "kg-auto", role: "group", "aria-label": "Az autó és az ügyfél röviden", hidden: true }, [uj("div", { cls: "kg-szil", id: "auto-kep", onanimationend: function () { $("auto-kep").classList.remove("be"); } }),
      uj("b", { cls: "kg-anev", id: "auto-nev" }), uj("p", { cls: "kg-asor", id: "auto-sor" }), uj("dl", { id: "auto-adat" })]));
  }
  /* A kártya magassága állandó (a hiányzó adat helye üres marad, de sora nincs), így szerkesztés közben az alatta lévő mezők nem mozdulnak */
  function kartya(be) {
    var c = $("autokartya"); if (!c) return; c.hidden = !kiolvasva; if (!kiolvasva) return;
    function v(id) { var x = A[id]; return x && !K.hiba(id, x) ? mutat(K.TERKEP[id], x) : ""; }
    var nev = KAROSSZ || tippel(), kep = $("auto-kep"), szam = [v("teljesitmeny") && v("teljesitmeny") + " kW", v("hengerurtartalom") && v("hengerurtartalom") + " cm³"].filter(Boolean).join(" / "), evf = MOD === "link" && EV ? K.pontos(EV.evfordulo) : v("evfordulo"), dl = $("auto-adat");
    if (kep.dataset.k !== nev || !kep.firstChild) { kep.dataset.k = nev; kep.replaceChildren(sziluett(nev)); }
    if (be) { kep.classList.remove("be"); void kep.offsetWidth; kep.classList.add("be"); }
    $("auto-nev").textContent = $("auto-nev").title = [v("gyartmany"), v("tipus")].filter(Boolean).join(" "); $("auto-sor").textContent = [v("gyartasi_ev"), v("rendszam"), v("uzemanyag"), szam].filter(Boolean).join(" · ");
    dl.replaceChildren.apply(dl, [["Üzembentartó", v("nev")], ["Mostani biztosító", v("biztosito")], ["Évforduló", evf], ["Bónusz", v("bonusz")], ["Tavalyi km", TAV ? (+TAV).toLocaleString("hu-HU") + " km" : ""]].filter(function (x) { return x[1]; }).map(function (x) { return uj("div", {}, [uj("dt", { txt: x[0] }), uj("dd", { txt: x[1], title: x[1] })]); }));
  }

  /* ---------- összesítés, 4. kitöltés ---------- */
  function helyzet() {
    var B = adatMost(), link = MOD === "link", h = { linkbaj: link ? (EV ? "" : "Illeszd be az évfordulós linket.") : "", kodbaj: link && kodBaj() ? "Add meg az azonosító kódot." : "", kalk: K.hianyzo(B, "kalk", MOD), ajanlat: K.hianyzo(B, "ajanlat", MOD), nezd: K.MEZOK.filter(function (m) { return allapot(m) === "nezd"; }).map(function (m) { return m.id; }), rossz: K.MEZOK.filter(function (m) { return !K.szint(m, MOD) && allapot(m) === "rossz"; }).map(function (m) { return m.id; }), nem: K.nemTamogatott(B), fig: K.ellenoriz(link ? Object.assign({}, B, { evfordulo: EV ? EV.evfordulo : "" }) : B, KERESZT) };
    if (KERESZT.nev_portal && B.nev && !K.azonos(KERESZT.nev_portal, B.nev)) h.fig.push({ szint: "figyelem", szoveg: "Az OVB ügyféladatlapon más név áll, mint az üzembentartóé. Biztosan ugyanarról az ügyfélről készült a kép?", mezok: ["nev"] });
    if (link) h.fig.forEach(function (x) { if (x.szint === "tilt") x.szint = "figyelem"; }); h.tilt = h.fig.some(function (x) { return x.szint === "tilt"; });
    /* 1. fokozatban a bővítmény az ajánlati lapig el sem jut: ami csak oda kell, nem akadály */
    var most = function (id) { return FOK > 1 || (K.szint(K.TERKEP[id], MOD) !== "ajanlat" && K.fokozatKell(K.TERKEP[id], FOK)); }; ["ajanlat", "nezd", "rossz"].forEach(function (k) { h[k + "M"] = h[k].filter(most); }); h.gond = h.kalk.length + h.ajanlatM.length + h.nezdM.length + h.rosszM.length; h.asszM = !ASSZ && FOK > 1;
    h.stop = h.fig.filter(function (x) { return x.szint === "stop"; }).map(function (x) { return x.szoveg; }).join("|"); h.stopok = !h.stop || STOPOK === h.stop; h.hsz = FOK > 1 ? hszNyitott() : []; return h;
  }
  function osszeg() {
    if (!$("fulek").children.length) return; kartya(); var h = helyzet(), n = h.kalk.length + h.ajanlatM.length, db = { 2: 0, 3: 0 }; h.kalk.concat(h.ajanlatM, h.nezdM, h.rosszM).forEach(function (id) { db[lapja(K.TERKEP[id])]++; }); if (h.asszM) db[3]++;
    [2, 3].forEach(function (i) { var c = $("ful" + i).querySelector(".cnt"); c.textContent = db[i]; c.classList.toggle("z", !db[i]); c.setAttribute("aria-label", db[i] + " teendő"); });
    $("allas").textContent = h.linkbaj || h.kodbaj ? h.linkbaj || h.kodbaj : h.nem.length ? "Ezt még kézzel kell: " + h.nem.join(", ") + "." : h.tilt && db[2] + db[3] === 0 ? "Az évforduló még túl messze van." : db[2] + db[3] === 0 ? (FOK === 1 ? "A díjszámításhoz minden adat megvan." : "Minden adat megvan.") : (n ? n + " adat hiányzik" : "") + (n && h.nezdM.length ? " · " : "") + (h.nezdM.length ? h.nezdM.length + " átnézendő" : "") || (!h.asszM ? "Javíts egy hibás mezőt." : "Az asszisztencia még nincs kiválasztva."); if (LEP === 4) rajz4(h);
  }
  function ugras(id) { return function () { var m = K.TERKEP[id], egyeb = MOD === "link" && id === "evfordulo" ? "evlink" : id === "evkod" ? "evkod" : ""; if (egyeb) { lep(1); $(egyeb).focus(); return; } lep(m ? lapja(m) : 3); var e = $(m ? "m-" + id : "m-assz"), ny = e.closest("details"); if (ny) ny.open = true; e.scrollIntoView({ block: "center" }); var f = e.querySelector("input, select"); if (f) f.focus({ preventScroll: true }); }; }
  function cimkek(l) { return l.slice(0, 4).map(function (id) { return K.TERKEP[id].cimke.replace(/\?$/, ""); }).join(", ") + (l.length > 4 ? " és még " + (l.length - 4) : ""); }
  function bovAllapot() { return telefon ? "telefon" : !BOV ? "nincs" : BOV.katalogus > K.KATALOGUS ? "uj" : BOV.katalogus !== K.KATALOGUS ? "regi" : "jo"; }
  function rajz4(h) {
    var l = $("lista4"), b = bovAllapot(), fk = document.activeElement && document.activeElement.id; h = h || helyzet(); l.textContent = "";
    function sor(mi, sz, gomb, halk) { l.append(uj("li", { cls: mi }, [uj("i", { txt: { jo: "✓", baj: "!", figy: "!" }[mi], "aria-hidden": "true" }), uj("span", { txt: sz }, halk == null ? null : uj("small", { txt: " Ehhez a fokozathoz nem kell.", style: halk ? null : "visibility:hidden" })), gomb || uj("span")])); }   // a halk megjegyzés helye mindig megvan, így fokozatváltáskor semmi nem mozdul
    function g(sz, f, id, mi) { return uj("button", { type: "button", id: id, txt: sz, "aria-label": mi ? sz + ": " + mi : null, onclick: f }); }
    if (h.nem.length) sor("baj", "Ezt még kézzel kell végigvinni: " + h.nem.join(", ") + ". Lent a másolható adatlap segít.");
    if (MOD === "link") { sor(EV ? "jo" : "baj", EV ? "Évforduló: " + K.pontos(EV.evfordulo) + " A szerződés a linkben lévő tanácsadónál marad (kódja: " + EV.tanacsado + ")." : h.linkbaj, EV ? null : g("Ugrás", ugras("evfordulo"), "u-evl", "évfordulós link")); sor(h.kodbaj ? "baj" : "jo", h.kodbaj || "Az azonosító kód megvan.", h.kodbaj ? g("Ugrás", ugras("evkod"), "u-evk", "azonosító kód") : null); }
    else sor(LINK ? "jo" : "baj", LINK ? (LINK.sajat ? "A te linked: " : LINK.kie + " linkje: ") + LINK.slug : "Nincs kalkulátor-linked.", LINK ? null : LINKALL === "nemer" ? g("Újra", function () { $("linkujra").click(); }, "u-link") : g("Megadom a Profilomban", function () { window.open(PROFILOM, "_blank", "noopener"); }, "u-link"));
    if (h.kalk.length) sor("baj", (MOD === "link" ? "Hiányzik: " : "Hiányzik a díjszámításhoz: ") + cimkek(h.kalk) + ".", g("Ugrás", ugras(h.kalk[0]), "u-kalk", "hiányzó adat")); else sor("jo", MOD === "link" ? "A szükséges kérdésekre megvan a válasz." : "A díjszámításhoz minden adat megvan.");
    if (h.nezd.length) sor(h.nezdM.length ? "baj" : "figy", "Nézd át: " + cimkek(h.nezd) + ".", g("Ugrás", ugras(h.nezd[0]), "u-nezd", "átnézendő adat"), !h.nezdM.length); if (h.rossz.length) sor(h.rosszM.length ? "baj" : "figy", "Javítsd: " + cimkek(h.rossz) + ".", g("Ugrás", ugras(h.rossz[0]), "u-rossz", "hibás adat"), !h.rosszM.length);
    if (h.ajanlat.length) sor(h.ajanlatM.length ? "baj" : "figy", "Az ajánlathoz még kell: " + cimkek(h.ajanlat) + ".", g("Ugrás", ugras(h.ajanlat[0]), "u-aj", "ajánlati adat"), !h.ajanlatM.length);
    var as = K.ASSZISZTENCIA.filter(function (x) { return x.id === ASSZ; })[0]; sor(as ? "jo" : h.asszM ? "baj" : "figy", as ? "Asszisztencia: " + as.nev + (as.ar ? ", " + as.ar.toLocaleString("hu-HU") + " Ft/év" : "") : "Válaszd ki az asszisztenciát.", as ? null : g("Ugrás", ugras("assz"), "u-assz", "asszisztencia"), as ? null : !h.asszM);
    h.fig.forEach(function (x, i) { sor(x.szint === "stop" || x.szint === "tilt" ? "baj" : "figy", x.szoveg, x.mezok[0] ? g("Megnézem", ugras(x.mezok[0]), "u-f" + i, x.szoveg) : null); });
    h.hsz.forEach(function (x) { sor("baj", x.nev + ": a számolóba csak a " + x.ertek + " fér be. Mi legyen a „" + x.maradek + "” résszel?", uj("select", { id: "hsz-" + x.id, "aria-label": x.nev + ": mi legyen a nem beférő résszel", "data-nz": "-", onchange: function (e) { var v = e.target.value; if (!v) return; HSZ[x.id + "|" + x.maradek] = v; if (v !== "kihagy") beir(K.TERKEP[v], x.maradek.replace(/^[^0-9A-Za-zÀ-ž]+/, ""), true); rajz4(); mentes(); } }, [["", "Válassz…"], ["kihagy", "Elhagyom"], ["ajto", "Ajtóhoz"], ["epulet", "Épülethez"], ["lepcsohaz", "Lépcsőházhoz"]].map(function (o) { return uj("option", { value: o[0], txt: o[1], disabled: o[0] && o[0] !== "kihagy" && !!A[o[0]] }); }))); });
    sor(b === "jo" ? "jo" : "baj", { telefon: "A kitöltéshez számítógép kell. Telefonon az adatokat készítheted elő.", nincs: "Nem látom a bővítményt ebben a böngészőben.", regi: "A bővítményed régi, frissítsd a bővítményt.", uj: "A bővítményed újabb, mint ez a lap. Frissítsd az oldalt.", jo: "A bővítmény működik (" + (BOV && BOV.verzio) + ")." }[b], b === "nincs" || b === "regi" ? g(b === "regi" ? "Frissítem" : "Telepítem", function () { $("d-bov").showModal(); }, "u-bov") : null);
    $("stopsor").hidden = !h.stop; $("stopok").checked = h.stopok && !!h.stop;
    $("indit").disabled = !!(h.nem.length || (MOD === "uj" ? !LINK : h.linkbaj || h.kodbaj) || h.gond || h.tilt || h.asszM || !h.stopok || b !== "jo" || !HK || h.hsz.length || !biztKesz() || nyilHatra() || LEZ || FUT || KULD); inditFelirat();
    if (fk && $(fk) && document.activeElement !== $(fk)) $(fk).focus({ preventScroll: true }); if ($("adatlap").open) adatlap();
  }
  /* ---------- meddig vigye a bővítmény (tulajdonos, 2026-12-31) ---------- */
  var FOKOK = [[1, "Díjszámítás", "Kitölt, megvárja a díjakat, és elmenti a számolóban.", "", true], [2, "Adatkitöltés", "Kiválasztja a biztosítót, beírja az ajánlati adatokat is, és elmenti.", "", true], [3, "Végig, a kötésig", "Eljut az utolsó gombig, és itt megmutatja az összesítőt. Az „Ajánlatot teszek” gombot csak a jóváhagyásod után nyomja meg, egyszer.", "", false]];
  function fokAll(n) { FOK = n; [].forEach.call(document.querySelectorAll("[name=fok]"), function (x) { x.checked = +x.value === n; }); if ($("inditallas")) { $("inditallas").textContent = inditSzoveg(); $("inditallas").className = "meta"; } }
  function inditSzoveg() { return "A számoló egy háttérlapon nyílik meg. Ha kérdés van, itt teszem fel, és értesítést küldök. Ezt a lapot be is zárhatod." + { 1: " A díjaknál ment és megáll.", 2: " Az ajánlati adatok után ment és megáll.", 3: " A legvégén itt kérem a jóváhagyásodat." }[FOK]; }
  function rajz4Epit() {
    $("l4").append(uj("div", { id: "futas", cls: "kg-futas", hidden: true }, [uj("div", { role: "status", "aria-live": "polite" }, [uj("b", { id: "fut-c" }), uj("p", { id: "fut-sz" })]), uj("div", { cls: "kg-gombok" }, [uj("button", { type: "button", id: "fut-lap", txt: "Megnyitom a számolót", onclick: function () { bovHez("szamolohoz"); } }), uj("button", { type: "button", id: "fut-le", txt: "Leállítom", onclick: function () { bovHez("leallit"); } })])]),
      uj("section", { id: "kerdesek", cls: "kg-kerdesek", hidden: true, "aria-labelledby": "ker-c" }, [uj("h2", { id: "ker-c" }), uj("div", { id: "ker-l" }), uj("div", { cls: "kg-gombok" }, uj("button", { type: "button", cls: "pri", id: "ker-kuld", txt: "Rendben, folytasd", onclick: valaszol })), uj("p", { cls: "meta", id: "ker-a", role: "status" })]),
      uj("div", { id: "jovahagyas", hidden: true }), uj("h2", { id: "fok-c", txt: "Meddig vigye a bővítmény?" }), uj("div", { cls: "kg-assz kg-fok", role: "radiogroup", "aria-labelledby": "fok-c", id: "m-fok" }, FOKOK.map(function (f) { return uj("label", {}, [uj("input", { type: "radio", name: "fok", value: f[0], "data-nz": "-", checked: f[0] === FOK, onchange: function () { fokAll(f[0]); biztRajz(); mindRajz(); } }), uj("b", { txt: f[1] }), uj("small", { txt: f[2] }), f[4] ? uj("small", { txt: "Mentéskor lehet, hogy az ügyfél e-mailt kap a folytató linkkel." }) : null]); })),
      biztEpit(), uj("div", { id: "nyilresz" }),
      uj("h2", { txt: "Minden készen áll?" }), uj("ul", { cls: "kg-lista", id: "lista4" }),
      uj("label", { cls: "kg-hozz", id: "stopsor", hidden: true }, [uj("input", { type: "checkbox", id: "stopok", onchange: function () { STOPOK = $("stopok").checked ? helyzet().stop : ""; rajz4(); } }), uj("span", { txt: "Láttam a figyelmeztetést az évfordulóról, és így is folytatom." })]),
      uj("label", { cls: "kg-hozz", id: "hksor" }, [uj("input", { type: "checkbox", id: "hk", onchange: function () { HK = $("hk").checked; rajz4(); if (HK) { MENTVE = false; mentes(true); } } }), uj("span", { txt: "Az ügyfél hozzájárulása a kötéshez megvan az OVB rendszerében." })]),
      uj("p", { cls: "meta kg-ment", id: "mentallas", role: "status", txt: "Ha bejelölöd, a válaszaidat az ügyhöz mentem. Csak te látod, 30 nap után törlődnek." }),
      uj("div", { id: "inditas" }, [uj("button", { type: "button", cls: "pri", id: "indit", txt: "Kitöltés indítása", onclick: indit }), uj("p", { cls: "meta", id: "inditallas", role: "status", txt: inditSzoveg() })]),
      uj("details", { cls: "nyilo", id: "adatlap", ontoggle: function () { if ($("adatlap").open) adatlap(); } }, [uj("summary", { txt: "Másolható adatlap" }), uj("p", { cls: "meta", txt: "Ha kézzel töltöd: a számoló sorrendjében, soronként másolható." }), uj("div", { cls: "tw" }, uj("table", { cls: "kg-lap" }, uj("tbody", { id: "lapsorok" })))]));
  }
  function adatlap() {
    var t = $("lapsorok"), CIM = { B: "Átkötés és elérhetőség", C: "Autó és ügyfél", E: "Ajánlati adatok" }; t.textContent = "";
    ["B", "C", "E"].forEach(function (lp) { t.append(uj("tr", { cls: "csop" }, uj("td", { colspan: 3, txt: CIM[lp] }))); K.terv(A).filter(function (e) { return e.lepes === lp && !e.ures; }).forEach(function (e) { t.append(uj("tr", {}, [uj("td", { txt: e.cel }), uj("td", { txt: e.mutat }), uj("td", {}, uj("button", { type: "button", "data-nz": "-", txt: "Másolom", "aria-label": "Másolom: " + e.cel, onclick: function (ev) { var g = ev.currentTarget; navigator.clipboard.writeText(e.sav ? String(e.sav) : e.mutat).then(function () { g.textContent = "Kész"; setTimeout(function () { g.textContent = "Másolom"; }, 1400); }, function () { toast("A böngésző nem engedte a másolást."); }); } }))])); }); });
  }

  /* ---------- bővítmény ----------
     A végső jóváhagyást (3. fokozat) a bővítmény rajzolja a #jovahagyas dobozba és ő is fogadja (hid.js): ez az oldal csak helyet ad neki, jóváhagyni nem tud. */
  var VALASZRA = {}, azon = 0;
  function ping() { if (!telefon) window.postMessage({ kgfb: "oldal", t: "ping" }, location.origin); }
  window.addEventListener("message", function (e) { var u = e.data; if (e.source !== window || e.origin !== location.origin || !u || u.kgfb !== "bovitmeny") return; if (u.t === "allapot") return futAllapot(u.a); if (u.t === "lezart_e") { if (u.lezart && u.ugy === UGY) { LEZ = true; if (LEP === 4) rajz4(); } return; } if (u.t === "itt") { if (!BOV) bovHez("allapot"); BOV = { verzio: K.szoveg(u.verzio).slice(0, 12), katalogus: u.katalogus }; bovRajz(); if (!FRI && !FRIFUT) friss(); if (LEP === 4 && $("lista4")) rajz4(); } else if (u.t === "jovahagyas") { var jh = $("jovahagyas"); if (jh) { jh.hidden = false; if (u.mi === "kell" && JVMI !== "kell") { if (LEP !== 4) lep(4); jh.scrollIntoView({ block: "start" }); } JVMI = u.mi; } } else if (u.t === "valasz" && VALASZRA[u.azon]) { VALASZRA[u.azon](u); delete VALASZRA[u.azon]; } });
  function bovHez(t, o) { window.postMessage(Object.assign({ kgfb: "oldal", t: t, azon: "m" + ++azon }, o), location.origin); }

  /* ---------- melyik biztosító (tulajdonos, 2027-01-01) ---------- */
  function biztEpit() {
    var U = K.TERKEP.biztosito.opciok; function r(v, c, s) { return uj("label", {}, [uj("input", { type: "radio", name: "bsz", value: v, "data-nz": "-", onchange: function () { BSZ = v === "nev" ? { szabaly: v, nev: $("bsz-n").value, potlek: $("bsz-p").value } : { szabaly: v }; biztRajz(); rajz4(); mentes(); } }), uj("b", { txt: c }), uj("small", { txt: s })]); } function nev() { BSZ = { szabaly: "nev", nev: $("bsz-n").value, potlek: $("bsz-p").value }; rajz4(); mentes(); }
    return uj("div", { id: "biztresz" }, [uj("h2", { id: "bsz-c", txt: "Melyik biztosító legyen?" }), uj("p", { cls: "meta", id: "bsz-m" }), uj("div", { cls: "kg-assz kg-fok", role: "radiogroup", "aria-labelledby": "bsz-c" }, [r("kerdez", "Mutasd a díjakat, én választok", "A díjszámítás után itt kapod meg a listát."), r("legolcsobb", "A legolcsóbb", "Ha kettő is ugyanannyi, megkérdezlek."), r("nev", "Ezt a biztosítót kérem", "")]),
      uj("div", { cls: "kg-bnev" }, [uj("select", { id: "bsz-n", "aria-label": "A kért biztosító", "data-nz": "-", onchange: nev }, [uj("option", { value: "", txt: "Válassz biztosítót…" })].concat(U.map(function (o) { return uj("option", { value: o.ertek, txt: o.cimke }); }))), uj("select", { id: "bsz-p", "aria-label": "Ha nem ad ajánlatot", "data-nz": "-", onchange: nev }, [uj("option", { value: "kerdez", txt: "Ha nincs ajánlata: kérdezz meg" }), uj("option", { value: "legolcsobb", txt: "Ha nincs ajánlata: a legolcsóbb" })])])]);
  }
  function biztRajz() { var ki = FOK === 1; [].forEach.call(document.querySelectorAll("[name=bsz]"), function (x) { x.checked = x.value === BSZ.szabaly; x.disabled = ki; }); var n = BSZ.szabaly === "nev"; $("bsz-n").disabled = $("bsz-p").disabled = ki || !n; if (n) { $("bsz-n").value = BSZ.nev || ""; $("bsz-p").value = BSZ.potlek || "kerdez"; } $("bsz-m").textContent = ki ? "Ehhez a fokozathoz nem kell: a díjaknál megáll." : "A bővítmény csak pontos név és díj mellett nyomja meg a gombot."; }
  function biztKesz() { return FOK === 1 || !!K.biztTiszta(BSZ); }

  /* ---------- induló nyilatkozatok: a bővítmény által legutóbb látott szövegek, minden indításhoz újra jóváhagyva ---------- */
  var NYI = null, NYT = {}, NYJ = "";
  function nyilRajz(ujra_) {
    var l = NYT[MOD] || [], jel = MOD + JSON.stringify(l), d = $("nyilresz"); if (!d || (jel === NYJ && !ujra_)) return; NYJ = jel; NYI = l.length ? window.KGFB_KERDES.nyil(l, function () { rajz4(); }) : null;
    d.replaceChildren(uj("h2", { txt: "Nyilatkozatok az induláshoz" }), uj("p", { cls: "meta", txt: l.length ? "Ezeket legutóbb a számoló első lapján láttam. Csak betűre ugyanezt jelölöm be; ha változott vagy új is van, itt megkérdezlek." : "A szövegüket még nem ismerem. Kitöltés közben itt mutatom meg, és te döntesz." })); if (NYI) d.append(NYI.el);
  }
  function nyilHatra() { return NYI ? NYI.hatra() : 0; }

  /* ---------- házszám: ami nem fér be a számolóba ---------- */
  function hszLista() { return K.terv(adatMost()).filter(function (e) { return e.maradek && e.ertek && latszik(K.TERKEP[e.id]); }).map(function (e) { return { id: e.id, nev: e.nev, ertek: e.ertek, maradek: e.maradek }; }); }
  function hszNyitott() { return hszLista().filter(function (x) { return !HSZ[x.id + "|" + x.maradek]; }); }

  /* ---------- az ügy mentése a háttérbe (30 nap) ----------
     Csak a kötési hozzájárulás pipája után. Ha az ügy még nincs meg (okmány nélkül indulsz), ilyenkor jön létre. */
  var MIDO = 0, MSZUNET = false, MFUT = false, MUJRA = false, MENTVE = true, MALL = "";   // MALL: "regi" = a háttér még nem tud menteni, "utkozes" = másik lap írt bele
  function mentAllas(t, baj) { var e = $("mentallas"); if (e) { e.textContent = t || "Ha bejelölöd, a válaszaidat az ügyhöz mentem. Csak te látod, 30 nap után törlődnek."; e.className = "meta kg-ment" + (baj ? " baj" : ""); } }
  function mentes(most) { if (MSZUNET) return; MENTVE = false; if (!HK || !KGFB_HATTER_URL || MALL || LEZ) return; clearTimeout(MIDO); MIDO = setTimeout(mentsd, most ? 0 : 1500); }
  function allapotKep() {
    var a = {}, kez = K.MEZOK.map(function (m) { return m.id; }).filter(function (id) { return A[id] && BIZT[id] === "kezi" && !K.hiba(id, A[id]); }); kez.forEach(function (id) { a[id] = A[id]; });
    return { mod: MOD, adat: a, kezi: kez, km_tavaly: TAVB === "kezi" ? TAV : "", assz: ASSZ, bizt: K.biztTiszta(BSZ), link: EV ? EV.cim : "", kod: kodBaj() ? "" : KOD, kodfajta: KODFAJTA, valaszok: VAL.concat(bonMent(), Object.keys(HSZ).map(function (k) { var i = k.indexOf("|"); return { k: "m|" + k.slice(0, i), lattuk: k.slice(i + 1), v: HSZ[k] }; })).slice(-120), elfogadva: [], hozz: HK };
  }
  /* a bónuszról hozott döntések a mentett válaszok között: időszak | kézzel választott | átnézett */
  function bonMent() { var r = []; if (!BON) return r; if (BONT) r.push({ k: "bon|idoszak", lattuk: BON.fok, v: BONT }); if (KEZI.bonusz && A.bonusz) r.push({ k: "bon|kezi", lattuk: BON.fok, v: A.bonusz }); else if (BONO) r.push({ k: "bon|jo", lattuk: BONO.fok, v: BONO.v }); return r; }
  function mentsd() {
    if (MFUT) { MUJRA = true; return; } MFUT = true; var ugy = UGY; mentAllas("Mentem…");
    (UGY ? Promise.resolve() : hiv("uj_ugy", { hozzajarulas: true }).then(function (d) { if (UGY !== ugy) throw hibakod("kozben"); ugy = UGY = String(d.id); REV = 0; if ($("hozz")) $("hozz").checked = true; helyek(); })).then(function () { MENTVE = true; return hiv("ugy_mentes", { ugy: ugy, rev: REV, allapot: allapotKep() }); })
      .then(function (d) { if (UGY !== ugy) return; REV = +d.rev || 0; mentAllas("Elmentve, 30 napig megmarad."); ugyek(); }, function (e) {
        if (UGY !== ugy || e.kod === "kozben") return; MENTVE = false; if (e.kod === "keres") { MALL = "regi"; return mentAllas("A válaszok mentése a háttérben még nincs bekapcsolva. A kitöltés így is megy, de ha bezárod a lapot, a beírt adatok elvesznek.", true); }
        if (e.kod === "utkozes") MALL = "utkozes"; mentAllas(uz(e) + (e.kod === "utkozes" ? "" : " A válaszaid most csak ezen a lapon vannak meg."), true);
      }).then(function () { MFUT = false; if (MUJRA) { MUJRA = false; mentes(true); } });
  }
  /* mentett állapot vissza az űrlapba; a háttér válasza is ellenőrzött bemenet */
  function vissza(a) {
    var ad = a.adat || {}, bon = {}; (a.kezi || []).forEach(function (id) { if (K.TERKEP[id] && typeof ad[id] === "string" && ad[id] && !K.hiba(id, ad[id])) { A[id] = ad[id]; KEZI[id] = true; BIZT[id] = "kezi"; } });
    if (K.kmJo(a.km_tavaly)) { TAV = a.km_tavaly; TAVB = "kezi"; $("km-tav").value = TAV; } if (K.ASSZISZTENCIA.some(function (x) { return x.id === a.assz; })) { ASSZ = a.assz; [].forEach.call(document.querySelectorAll("[name=assz]"), function (x) { x.checked = x.value === ASSZ; }); }
    BSZ = K.biztTiszta(a.bizt) || { szabaly: "kerdez" }; (K.valaszokTiszta(a.valaszok) || []).forEach(function (x) { var m = /^m\|(hazszam_tol|hazszam_ig)$/.exec(x.k); if (/^bon\|/.test(x.k)) bon[x.k.slice(4)] = x; else if (m) HSZ[m[1] + "|" + x.lattuk] = x.v; else VAL.push(x); });
    if (a.link && K.evLink(a.link)) { $("evlink").value = a.link; evRajz(true); } if (a.kodfajta === "ceg" || a.kodfajta === "szemely") { KODFAJTA = a.kodfajta; [].forEach.call(document.querySelectorAll("[name=evf]"), function (x) { x.checked = x.value === KODFAJTA; }); } if (/^\d{8}$/.test(a.kod || "")) { KOD = a.kod; $("evkod").value = KOD; kodRajz(true); }
    /* A mentett bónusz csak akkor marad, ha kézzel lett választva; különben a papírból újraszámoljuk, és ha az időszak nem derül ki, most is rákérdezünk (a régi „Átnéztem, jó” nem elég) */
    if (BON) { if (bon.idoszak && bon.idoszak.lattuk === BON.fok) BONT = bon.idoszak.v === "most" ? "most" : K.isoDatum(bon.idoszak.v); if (bon.jo) BONO = { fok: bon.jo.lattuk, v: bon.jo.v }; if (KEZI.bonusz && !bon.kezi && A.bonusz === BON.fok) { delete KEZI.bonusz; delete BIZT.bonusz; A.bonusz = ""; } BONK = ""; }
    HK = a.hozz === true; $("hk").checked = HK; MALL = ""; MENTVE = true; biztRajz(); szamolt(); mindRajz();
  }

  /* ---------- a futó kitöltés állapota és kérdései ----------
     A munka a bővítményben él: ez a lap bezárható, újranyitva az „allapot” kérésre mindent visszakap. */
  var FUT = null, KER = null, KERJ = "", KULD = false, JVMI = "", UTO = null, LEZK = {};
  var VEGE = { elkuldve: ["Elment az ajánlat", "A számoló sikeres ajánlattételt jelzett. Ezt az ügyet lezártam.", "jo"], mentve: ["Elmentve", "A számolóban megtalálod.", "jo"], bizonytalan: ["Nem tudom biztosan, elment-e", "Nézd meg a számolóban. Ezt az ügyet többet nem indítom el, nehogy kétszer menjen el.", "baj"], kezzel: ["Kézzel nyomtad meg", "Az eredményt a számoló lapján látod. Ezt az ügyet lezártam.", ""], lejart: ["Lejárt az idő", "30 perc után törlöm az adatokat a bővítményből. A válaszaid megvannak, a Folytatással újraindul.", "baj"], hiba: ["Megállt a kitöltés", "", "baj"], leallitva: ["Leállítva", "Amit már beírtam, az a számoló lapján maradt.", ""] };
  function futDoboz(c, sz, cls, gombok) { var d = $("futas"); d.hidden = false; d.className = "kg-futas" + (cls ? " " + cls : ""); if ($("fut-c").textContent !== c) $("fut-c").textContent = c; if ($("fut-sz").textContent !== sz) $("fut-sz").textContent = sz; $("fut-lap").style.visibility = $("fut-le").style.visibility = gombok ? "" : "hidden"; }
  function futAllapot(a) {
    if (!a || typeof a !== "object" || !$("futas")) return; if (a.nyil && typeof a.nyil === "object") { ["uj", "link"].forEach(function (m) { NYT[m] = (Array.isArray(a.nyil[m]) ? a.nyil[m] : []).filter(function (x) { return x && typeof x.szoveg === "string"; }); }); nyilRajz(); }
    var volt = FUT; FUT = a.fut ? a : null;
    if (a.fut) {
      UTO = null; if (a.mashol) { futDoboz("Egy másik lapon fut", "A KGFB oldal egy másik lapon is nyitva van, ott látod a kitöltést.", "", false); kerdesRajz(null); return rajz4(); }
      var k = a.kerdes, al = a.allas || {}; if (/^(Hagyd jóvá|Jóváhagyásra)/.test(al.cim || "")) al = { cim: "Jóváhagyásra vár", szoveg: "Nézd át lent az összesítőt és a nyilatkozatokat, és hagyd jóvá." }; futDoboz(k ? "Rád várok" : K.szoveg(al.cim) || "Dolgozom a számolóban", k ? "Válaszolj lent a kérdésekre, utána magamtól folytatom." : K.szoveg(al.szoveg) || "Megnyitottam a számolót egy háttérlapon.", k ? "var" : "", !a.elhasznalva);
      if (!volt && a.ugy && !UGY) nyit(a.ugy, 4).catch(function () { lep(4); }); else if (!volt && LEP !== 4) lep(4); kerdesRajz(k);
    } else if (a.utolso) {
      if (volt && !a.nyil) bovHez("allapot");   // futás közben új nyilatkozatszövegeket láthatott a bővítmény
      var u = a.utolso, v = VEGE[u.mi], lez = ["elkuldve", "bizonytalan", "kezzel"].indexOf(u.mi) >= 0; if (!v) return rajz4(); var ez = !u.ugy || u.ugy === UGY || !UGY; UTO = u; kerdesRajz(null);
      if (lez) { if (u.ugy && !LEZK[u.ugy]) { LEZK[u.ugy] = 1; hiv("ugy_lezar", { ugy: u.ugy }).then(ugyek, function () {}); } if (u.ugy ? u.ugy === UGY : volt) LEZ = true; }
      if (ez && (volt || Date.now() - u.mikor < 864e5)) { var al2 = u.allas || {}; futDoboz(u.mi === "hiba" && al2.cim ? K.szoveg(al2.cim) : v[0], (u.mi === "hiba" || u.mi === "mentve") && al2.szoveg ? K.szoveg(al2.szoveg) : v[1], v[2], false); }
      if (!lez && volt && [1, 2, 3].indexOf(u.fokozat) >= 0 && u.mi !== "mentve") { fokAll(u.fokozat); biztRajz(); }
      if (!volt && u.ugy && !UGY && !lez && u.mi !== "mentve" && Date.now() - u.mikor < 864e5) nyit(u.ugy, 4).then(function () { if ([1, 2, 3].indexOf(u.fokozat) >= 0) { fokAll(u.fokozat); biztRajz(); mindRajz(); } }, function () {});
    }
    if (LEP === 4) rajz4();
  }
  function kerdesRajz(k) {
    var d = $("kerdesek"), c = $("ful4").querySelector(".cnt"); if (!k || !Array.isArray(k.lista)) { if (KER) KER.urit(); KER = null; KERJ = ""; d.hidden = true; $("ker-l").replaceChildren(); c.textContent = "0"; c.classList.add("z"); c.setAttribute("aria-label", "0 kérdés"); return; }
    if (k.azon === KERJ) return; KERJ = k.azon; if (KER) KER.urit(); KER = window.KGFB_KERDES.epit(k, kerdesSzam, function () { bovHez("szamolohoz"); }); $("ker-l").replaceChildren(KER.el); d.hidden = false; $("ker-a").className = "meta"; $("ker-a").textContent = ""; kerdesSzam(); if (LEP !== 4) lep(4); d.scrollIntoView({ block: "start" });
  }
  function kerdesSzam() { if (!KER) return; var n = KER.hatra(), c = $("ful4").querySelector(".cnt"); $("ker-c").textContent = "Ezt kell még eldöntened (" + n + ")"; c.textContent = n; c.classList.toggle("z", !n); c.setAttribute("aria-label", n + " kérdés"); $("ker-kuld").disabled = !!n || KULD; }
  function valaszol() {
    if (!KER || KER.hatra() || KULD) return; var k = KER, azonosito = KERJ, a = "k" + ++azon, meg = k.megjegyez(), ert = k.ertekek(), s = $("ker-a"), sajat = !FUT || !FUT.ugy || FUT.ugy === UGY; KULD = true; kerdesSzam(); s.className = "meta"; s.textContent = "Elküldöm…";
    var ido = setTimeout(function () { if (VALASZRA[a]) { VALASZRA[a]({ ok: false, hiba: "nema" }); delete VALASZRA[a]; } }, 8000);
    VALASZRA[a] = function (r) {
      clearTimeout(ido); KULD = false; if (!r.ok) { kerdesSzam(); s.className = "meta baj"; s.textContent = r.hiba === "kattintas" ? "Nyomd meg újra a gombot." : "A számoló közben továbblépett vagy bezárult. Megnézem, hol tart."; KERJ = r.hiba === "kattintas" ? KERJ : ""; bovHez("allapot"); return; }
      if (sajat) { VAL = VAL.filter(function (x) { return !meg.some(function (y) { return y.k === x.k; }); }).concat(meg).slice(-100); Object.keys(ert).forEach(function (id) { var m = K.TERKEP[id]; if (m && latszik(m)) beir(m, ert[id], true, true); }); MENTVE = false; mentes(true); } if (KERJ === azonosito) kerdesRajz(null);
    };
    window.postMessage({ kgfb: "oldal", t: "valaszok", azon: a, kerdes: azonosito, v: k.valasz(), megjegyez: meg }, location.origin);
  }

  function inditFelirat() { var g = $("indit"), t = LEZ ? "Ez az ügy le van zárva" : FUT ? "Most fut egy kitöltés" : UTO && UTO.ugy === (UGY || "") && ["lejart", "hiba", "leallitva"].indexOf(UTO.mi) >= 0 ? "Folytatás" : "Kitöltés indítása"; if (g.textContent !== t) g.textContent = t; $("hksor").classList.toggle("kell", !HK); }
  function indit() {
    var g = $("indit"), a = "i" + ++azon, adat = {}, s = $("inditallas"), link = MOD === "link", fok = FOK; $("jovahagyas").hidden = true; JVMI = ""; K.MEZOK.forEach(function (m) { if (A[m.id] && K.fokozatKell(m, FOK) && latszik(m) && K.kell(m, A) && !K.hiba(m.id, A[m.id])) adat[m.id] = A[m.id]; });
    if (link) adat.megszunes = EV.evfordulo;   // évfordulós átkötésnél a mostani szerződés vége maga az évforduló
    var ny = NYT[MOD] || [], dont = NYI ? NYI.valasz() : { igen: [] }, be = ny.filter(function (x, i) { return dont.igen.indexOf(i) >= 0; }).map(function (x) { return x.szoveg; }), nem = ny.filter(function (x, i) { return dont.igen.indexOf(i) < 0; }).map(function (x) { return x.szoveg; });
    var ido = setTimeout(function () { if (VALASZRA[a]) { VALASZRA[a]({ ok: false, hiba: "nema" }); delete VALASZRA[a]; } }, 6000); KULD = true; g.disabled = true; s.className = "meta"; s.textContent = "Átadom az adatokat a bővítménynek…";
    VALASZRA[a] = function (r) { clearTimeout(ido); KULD = false; if (r.ok) { fokAll(1); biztRajz(); nyilRajz(true); bovHez("allapot"); } if (r.hiba === "lezart") LEZ = true; mindRajz(); s.className = "meta" + (r.ok ? "" : " baj"); s.textContent = r.ok ? "Elindult: " + FOKOK[fok - 1][1] + ". Fent látod, hol tart. Ezt a lapot bezárhatod, ha kell valami, értesítést küldök." : { adat: "A bővítmény nem fogadta el az adatokat. Nézd át a hiányzókat, vagy frissítsd a bővítményt.", kattintas: "Nyomd meg újra a gombot.", lezart: "Ennél az ügynél az ajánlat gombja már meg lett nyomva, ezért nem indítom újra." }[r.hiba] || "A bővítmény nem válaszol. Frissítsd az oldalt, vagy telepítsd újra."; };
    window.postMessage({ kgfb: "oldal", t: "indit", azon: a, csomag: Object.assign({ katalogus: K.KATALOGUS, mod: MOD, fokozat: fok, asszisztencia: ASSZ, adat: adat, hozzajarulas: HK, bizt: fok > 1 ? K.biztTiszta(BSZ) : null, nyil: be, nyilnem: nem, valaszok: K.valaszokTiszta(VAL) || [], elfogadva: hszLista().filter(function (x) { return HSZ[x.id + "|" + x.maradek]; }).map(function (x) { return x.id; }), ugy: UGY || "" }, link ? { link: EV.cim, kod: KOD } : { slug: LINK.slug }) }, location.origin);
  }

  /* ---------- lépések, indulás ---------- */
  function lep(n, fokusz) {
    if (n > LEP) for (var i = 2; i < n; i++) if (i <= 3) probalt[i] = probalt[i] || i >= LEP; LEP = n;
    for (i = 1; i <= 4; i++) { $("l" + i).hidden = i !== n; var f = $("ful" + i); f.setAttribute("aria-selected", i === n ? "true" : "false"); f.tabIndex = i === n ? 0 : -1; }
    $("vissza").style.visibility = n === 1 ? "hidden" : ""; $("tovabb").style.visibility = n === 4 ? "hidden" : ""; mindRajz(); if (n === 4) { ping(); }
    if (fokusz) $("ful" + n).focus({ preventScroll: true }); var fej = document.querySelector(".topnav"), y = $("fulek").getBoundingClientRect().top + scrollY - (fej ? fej.offsetHeight : 56) - 14; if (scrollY > y) scrollTo(0, y);
  }
  function indul() {
    LEPESEK.forEach(function (c, i) { var n = i + 1; $("fulek").append(uj("button", { type: "button", role: "tab", id: "ful" + n, "aria-controls": "l" + n, onclick: function () { lep(n); }, onkeydown: function (e) { var k = { ArrowRight: n % 4 + 1, ArrowLeft: (n + 2) % 4 + 1, Home: 1, End: 4 }[e.key]; if (k) { e.preventDefault(); lep(k, true); } } }, [c, n > 1 ? uj("span", { cls: "cnt" + (n === 4 ? " z" : ""), txt: n === 4 ? "0" : null, "aria-label": n === 4 ? "0 kérdés" : null }) : null])); });
    rajz23(); rajz4Epit(); biztRajz(); nyilRajz(); alapok(); rajz1(); lep(1); linkIndul();
    $("vissza").onclick = function () { if (LEP > 1) lep(LEP - 1); }; $("tovabb").onclick = function () { if (LEP < 4) lep(LEP + 1); };
    $("torol-igen").onclick = torol;
    [].forEach.call(document.querySelectorAll("[data-zar]"), function (b) { b.onclick = function () { b.closest("dialog").close(); }; });
    if (F_) F_.foglalt(friFoglalt); ping(); setTimeout(bovRajz, 700); document.addEventListener("visibilitychange", function () { if (!document.hidden) ping(); });
    window.addEventListener("beforeunload", function (e) { if (HK && MENTVE && UGY && !KER) return; if (KER || Object.keys(KEZI).length || FAJLOK.length || EV || KOD || TAV) e.preventDefault(); });
  }
  $("login").addEventListener("click", function () { window.CSK.signIn().then(function () { location.reload(); }).catch(function () {}); });
  (function wait(n) {
    var C = window.CSK; if (!(C && C.ready)) { if (n < 100) setTimeout(function () { wait(n + 1); }, 100); return; }
    C.ready.then(function () { $("vaz").hidden = true; if (!C.user) { $("lock").hidden = false; return; } $("app").hidden = false; indul(); });
  })(0);
})();
