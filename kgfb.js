/* KGFB asszisztens – az oldal működése. Leírás: docs/claude/kgfb.md
   Ügyféladat csak a memóriában van (frissítéskor elvész), tárba, címsorba, konzolra nem kerül. Dinamikus szöveg csak textContent-tel. A válaszgombokon data-nz="-": a nézettségmérő nem jegyzi fel. */
(function () {
  "use strict";
  /* A telepített KGFB háttér (apps-script/kgfb-hatter.gs) /exec címe. ÜRES = még nincs bekapcsolva: az oldal kézi kitöltéssel működik. */
  var KGFB_HATTER_URL = "";

  var K = window.KGFB, $ = function (i) { return document.getElementById(i); };
  var A = {}, KERESZT = {}, BIZT = {}, KEZI = {}, FAJLOK = [], UGY = null, LINK = null, BOV = null, ASSZ = "", STOPOK = "", LEP = 1, probalt = { 2: false, 3: false }, fut = false, kiolvasva = false;
  var telefon = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || (matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches);
  var LEPESEK = ["Okmányok", "Adatok", "Kérdések", "Kitöltés"];
  var HELYEK = [["kotveny", "Díjértesítő vagy kötvény", "A mostani KGFB papírja.", 4], ["forgalmi", "Forgalmi engedély", "Mindkét oldal.", 2], ["jogositvany", "Jogosítvány", "Mindkét oldal.", 2], ["szemelyi", "Személyi igazolvány", "Mindkét oldal.", 2], ["lakcim", "Lakcímkártya", "Csak a címes oldalt töltsd fel! A személyi számos oldalt ne.", 2]];
  var UZENET = { auth: "Lejárt a belépésed. Frissítsd az oldalt.", nemtag: "Ezzel a fiókkal nincs hozzáférésed.", inaktiv: "Ez a fiók inaktív.", nincs_kulcs: "A kiolvasás még nincs bekapcsolva. Töltsd ki az adatokat kézzel.", keret: "Elérted a mai keretet. Holnap újra megy, addig töltsd ki kézzel.", meret: "Túl nagy a fájl.", tipus: "Csak képet vagy PDF-et tudok fogadni.", sok: "Túl sok vagy túl nagy a fájl ebben az ügyben.", ai: "A kiolvasás most nem sikerült. Próbáld újra, vagy töltsd ki kézzel.", nincs_ugy: "Ez az ügy már nem létezik.", nincs_fajl: "Előbb tölts fel okmányt.", hozzajarulas: "Előbb jelöld be, hogy az ügyfél tud róla.", nincs_beallitva: "A háttér beállítása még nem teljes. Szólj Máténak.", foglalt: "Most sokan használják. Próbáld újra.", torles: "A törlés nem sikerült. Szólj Máténak.", halozat: "Nem érem el a hátteret. Nézd meg az internetet, és próbáld újra." };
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

  /* ---------- link: egyetlen forrása a Profilom digitális névjegykártyája (profil.js, docs/claude/profil.md) ----------
     Saját kártya, különben a felettesek közül az első aktív, akinek a kártyájából kiolvasható. Háttér nem kell hozzá. */
  var LINKALL = "tolt", ROSSZ = false, LANC = null;   // LINKALL: tolt | kesz | nemer (a profil nem olvasható) | lanchiba (csak a felettes nem)
  function prof() { return window.CSKP || null; }
  function kartyam() { var p = prof() && prof().en(); return p ? p.kartya : ""; }
  function lanc() {   // a felettesek sorban, a saját users-doksiból (azt mindenki olvashatja)
    var C = window.CSK; if (LANC) return Promise.resolve(LANC);
    return C.Fs.getDoc(C.Fs.doc(C.db, "users", C.user)).then(function (s) {
      var d = s.exists() ? s.data() : {}, f = String(d.felettes || "").toLowerCase().trim(), o = (Array.isArray(d.osok) ? d.osok : []).map(function (x) { return String(x || "").toLowerCase().trim(); });
      LANC = (f ? (o.length && o[0] === f ? o : [f]) : []).filter(function (e, i, l) { return e && e !== C.user && l.indexOf(e) === i; }); return LANC;
    });
  }
  function linkRajz() {
    var s = $("linksor"), m = $("linkmeta"); s.classList.toggle("baj", LINKALL !== "tolt" && !LINK);
    if (LINKALL === "tolt" && !LINK) { $("linkcim").textContent = "\u00a0"; m.textContent = "Megnézem, melyik linket használjuk…"; return; }
    var miert = ROSSZ ? "A Profilomban lévő névjegykártyádból nem tudom kiolvasni a kalkulátor-linket." : LINKALL === "lanchiba" ? "A felettesed linkjét most nem tudom megnézni. Frissítsd az oldalt, vagy állítsd be a sajátodat." : "";
    if (LINK) { $("linkcim").textContent = LINK.sajat ? "A te linked" : LINK.kie + " linkjét használod, mert a tiéd nincs beállítva"; m.textContent = LINK.slug + (LINK.ideig ? " · csak erre az alkalomra" : "") + (miert && !LINK.ideig ? " · " + miert : ""); }
    else { $("linkcim").textContent = "Nincs beállítva link"; m.textContent = LINKALL === "nemer" ? "A profilodat most nem érem el. Nézd meg az internetet, vagy add meg a linkedet erre az alkalomra." : (miert ? miert + " " : "") + "Enélkül nem indul a kitöltés, mert az ajánlat nem hozzád kerülne."; }
    $("linkgomb").textContent = LINK && LINK.sajat ? "Módosítom" : "Beállítom"; osszeg();
  }
  var linkKor = 0;
  function linkTolt(vege) {   // vege: több adat már nem jön, dönteni kell
    var P = prof(), kor = ++linkKor, sl = K.slugBelole(kartyam());
    if (sl) { ROSSZ = false; LINKALL = "kesz"; LINK = { slug: sl, sajat: true }; return linkRajz(); }
    if (LINK && LINK.ideig) return;   // a kézzel, erre az alkalomra megadott marad, amíg saját kártya nem jön
    if (!P || (!P.en() && (P.hiba() || !P.kesz()))) { if (vege || (P && P.hiba())) { LINK = null; LINKALL = "nemer"; } return linkRajz(); }
    ROSSZ = !!kartyam();
    return lanc().then(function (l) {
      if (kor !== linkKor) return; LINK = null; LINKALL = "kesz";
      l.some(function (e) { var p = P.egy(e), q = p && !p.inaktiv ? K.slugBelole(p.kartya) : ""; if (q) LINK = { slug: q, sajat: false, kie: K.szoveg(p.nev) || "A felettesed" }; return !!q; }); linkRajz();
    }, function () { if (kor !== linkKor) return; LINK = null; LINKALL = "lanchiba"; linkRajz(); });
  }
  function csakMost() { return LINKALL === "nemer"; }
  function linkCsere() {
    var regi = kartyam(), sl = K.slugBelole($("linkmezo").value), ujcim = sl ? "https://me.ovb.hu/" + sl + "/" : "";
    $("linkcsere").textContent = !csakMost() && regi && ujcim !== regi ? "Most ez van a Profilomban: " + regi + " · Mentéskor lecserélem" + (ujcim ? " erre: " + ujcim : ".") : "";
  }
  function linkNyit() {
    $("linkmezo").value = kartyam() || (LINK && LINK.sajat ? LINK.slug : ""); $("linkmezo").removeAttribute("aria-invalid"); $("linkhiba").textContent = "Pl. https://me.ovb.hu/a-te-neved/"; $("linkhiba").className = "hint";
    $("d-link-s").textContent = csakMost() ? "A profilodat most nem érem el, ezért ez csak erre az alkalomra szól." : "Ez ugyanaz a digitális névjegykártya, mint a Profilomban. Ha itt mented, ott is megjelenik, és a feletteseid is látják."; linkCsere(); $("d-link").showModal();
  }
  function idore(p) { return Promise.race([p, new Promise(function (r, nem) { setTimeout(function () { nem({ ido: true }); }, navigator.onLine === false ? 1500 : 12000); })]); }   // a Firestore net nélkül nem hibázik, csak vár
  function linkMent(ev) {
    ev.preventDefault(); var sl = K.slugBelole($("linkmezo").value), h = $("linkhiba"), g = $("linkment"); if (g.disabled) return;
    function baj(t) { h.className = "hint err"; h.textContent = t; }
    if (!sl) { baj("Ezt nem ismerem fel. A névjegykártyád (me.ovb.hu/…) vagy a kalkulátorod címét illeszd be."); $("linkmezo").setAttribute("aria-invalid", "true"); $("linkmezo").focus(); return; }
    $("linkmezo").removeAttribute("aria-invalid");
    if (csakMost()) { LINK = { slug: sl, sajat: true, ideig: true }; $("d-link").close(); return linkRajz(); }
    var ujcim = "https://me.ovb.hu/" + sl + "/"; if (kartyam() === ujcim) { $("d-link").close(); return; }
    g.disabled = true; h.className = "hint"; h.textContent = "Mentem…";
    idore(prof().ment({ kartya: ujcim })).then(function () { linkTolt(true); $("d-link").close(); toast("Elmentve a Profilodba is."); }, function (e) { baj(e && e.ido ? "Nincs kapcsolat. Hagyd nyitva az oldalt: ha visszajön a net, magától elmentjük." : e && (e.code === "permission-denied" || /permission|insufficient/i.test(e.message || "")) ? "Nincs jogosultságod a mentéshez. Lépj ki, majd be, és próbáld újra." : "Nem sikerült menteni. Ellenőrizd a netet, és próbáld újra."); }).then(function () { g.disabled = false; });
  }
  function linkIndul() {
    window.addEventListener("csk-profil", function () { linkTolt(); }); linkTolt(); var P = prof(); if (!P) return linkTolt(true);
    idore(P.ready).then(function () { linkTolt(true); }, function () { linkTolt(true); });
  }

  /* ---------- 1. okmányok ---------- */
  /* A bővítmény állapota már az első lapon látszik: telepítés után frissíteni kell, és azzal a beírt adatok elvesznének */
  function bovSor() { return [uj("h3", { txt: "Bővítmény" }), uj("div", { cls: "kg-hely", id: "bov1" }, [uj("p", { cls: "meta", role: "status", txt: "\u00a0" }), uj("button", { type: "button", id: "bov1g", txt: "Telepítem", onclick: function () { $("d-bov").showModal(); } })])]; }
  function bovRajz() { var s = $("bov1"); if (!s) return; var b = bovAllapot(); s.firstChild.textContent = { telefon: "A kitöltéshez számítógép kell. Telefonon az adatokat készítheted elő.", nincs: "Még nincs telepítve ebben a böngészőben. Ezzel kezdd, mert utána frissíteni kell az oldalt.", regi: "Régi változat, frissítsd most, mielőtt adatot írsz be.", jo: "Telepítve, működik." }[b]; $("bov1g").textContent = b === "regi" ? "Frissítem" : "Telepítem"; $("bov1g").style.visibility = b === "nincs" || b === "regi" ? "" : "hidden"; }
  function rajz1() {
    var l = $("l1"); l.textContent = "";
    if (!KGFB_HATTER_URL) {
      l.append(uj("h2", { txt: "Az okmányok beolvasása még nincs bekapcsolva" }), uj("p", { txt: "Addig kézzel írd be az adatokat. Minden más ugyanúgy működik: ellenőrzés, kérdések, kitöltés a számolóban." }), uj("p", { cls: "meta", txt: "Készítsd elő: díjértesítő vagy kötvény, forgalmi, jogosítvány, személyi, lakcímkártya. Az adatok csak ezen a lapon élnek, bezáráskor elvesznek." }), uj("div", { cls: "kg-gombok" }, uj("button", { type: "button", cls: "pri", id: "kezzel", txt: "Kitöltöm kézzel", onclick: function () { lep(2); } })));
      l.append.apply(l, bovSor()); return;
    }
    var hozz = uj("input", { type: "checkbox", id: "hozz", onchange: helyek });
    l.append(uj("h2", { txt: "Az ügyfél okmányai" }), uj("p", { txt: "Fotó vagy PDF. Amit feltöltesz, abból kiolvasom az adatokat, te pedig átnézed. Nem kell mindegyik, a hiányzót kézzel is beírhatod." }),
      uj("label", { cls: "kg-hozz" }, [hozz, uj("span", { txt: "Az ügyfél tud róla és beleegyezett, hogy az okmányait ehhez feltöltsem. Zárt mappában tároljuk, a kiolvasást mesterséges intelligencia (Anthropic Claude) végzi, és 30 nap után minden végleg törlődik." })]),
      uj("div", { id: "helyek" }), uj("div", { cls: "kg-gombok" }, [uj("button", { type: "button", cls: "pri", id: "kiolvas", txt: "Feltöltés és kiolvasás", onclick: kiolvas }), uj("button", { type: "button", id: "kezzel", txt: "Kitöltöm kézzel", onclick: function () { lep(2); } }), uj("button", { type: "button", id: "torolgomb", txt: "Ügy törlése most", onclick: function () { torolKer(UGY); } })]),
      uj("p", { cls: "meta", id: "feltallas", role: "status" }));
    l.append.apply(l, bovSor()); l.append(uj("h3", { txt: "Korábbi ügyeid" }), uj("ul", { cls: "kg-lista kg-ugyek", id: "ugyek" }));
    HELYEK.forEach(function (h) {
      var be = uj("input", { type: "file", id: "be-" + h[0], multiple: true, accept: "image/*,.heic,.heif,application/pdf", "aria-label": h[1] + ": fájl kiválasztása" }), sor = uj("div", { cls: "kg-hely", id: "hely-" + h[0] }, [uj("div", {}, [uj("b", { txt: h[1] }), uj("p", { cls: "meta" + (h[0] === "lakcim" ? " baj" : ""), txt: h[2] })]), uj("span", { cls: "btn" }, [uj("span", { txt: "Kiválasztom", "aria-hidden": "true" }), be]), uj("ul", { cls: "kg-fajlok" })]);
      be.addEventListener("change", function () { hozzaad(h, [].slice.call(be.files), sor); be.value = ""; }); $("helyek").append(sor); if (window.Feltoltes) Feltoltes.zona(sor, { input: be });
    });
    helyek(); ugyek();
  }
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
  function kiolvas() {
    if (fut || !$("hozz").checked) return; fut = true; helyek(); var kuldendo = FAJLOK.filter(function (x) { return !x.id; }), kesz = 0;
    (UGY ? Promise.resolve() : hiv("uj_ugy", { hozzajarulas: true }).then(function (d) { UGY = String(d.id); })).then(function () {
      return kuldendo.reduce(function (p, x) { return p.then(function () { allas1("Feltöltés: " + kesz + " / " + kuldendo.length + " fájl kész"); return b64(x.blob); }).then(function (a) { return hiv("feltolt", { ugy: UGY, hely: x.hely, adat: a }, 90000); }).then(function (d) { x.id = String(d.fajl); x.blob = null; kesz++; }); }, Promise.resolve());
    }).then(function () { allas1("Kiolvasom az adatokat. Ez fél–egy perc, közben ne zárd be a lapot."); return hiv("kinyeres", { ugy: UGY }, 180000); })
      .then(function (d) { fut = false; betolt(d.kinyert); allas1("Kiolvasva. Nézd át az Adatok lapon."); helyek(); ugyek(); lep(2); }, function (e) { fut = false; allas1(uz(e), true); helyek(); ugyek(); });
  }
  function betolt(k) {   // a háttér válasza is ellenőrzött bemenet: csak ismert mező, érvényes érték
    k = k || {}; KERESZT = {}; Object.keys(k).forEach(function (id) { var x = k[id]; if (!x || typeof x.ertek !== "string") return; if (/^(nev|rendszam)_/.test(id)) { KERESZT[id] = K.szoveg(x.ertek).slice(0, 100); return; } var m = K.TERKEP[id]; if (!m || m.forras !== "dok" || KEZI[id]) return; var v = K.normal(id, x.ertek); if (K.hiba(id, v) && (m.opciok || m.tipus === "datum")) return; A[id] = v; BIZT[id] = x.biztonsag === "magas" && !K.hiba(id, v) ? "magas" : "nezd"; });
    kiolvasva = true; probalt[2] = true; szamolt(); mindRajz();
  }
  function ugyek() {
    var ul = $("ugyek"); if (!ul) return; if (!ul.children.length) ul.append(uj("li", { "aria-hidden": "true" }, uj("i", { cls: "vaz" })));
    hiv("ugyek").then(function (d) { ul.textContent = ""; (d.ugyek || []).forEach(function (u) { var mikor = new Date(+u.letrejott).toLocaleString("hu-HU", { dateStyle: "medium", timeStyle: "short" }), nap = Math.max(0, Math.ceil((u.lejar - Date.now()) / 864e5)); ul.append(uj("li", {}, [uj("span", { txt: mikor + " · " + nap + " nap múlva törlődik" + (u.id === UGY ? " · ez van nyitva" : "") }), u.kiolvasva && u.id !== UGY ? uj("button", { type: "button", txt: "Megnyitom", "aria-label": "Megnyitom: " + mikor, onclick: function () { nyit(u.id); } }) : uj("span"), uj("button", { type: "button", txt: "Törlöm", "aria-label": "Törlöm: " + mikor, onclick: function () { torolKer(u.id); } })])); }); if (!ul.children.length) ul.append(uj("li", { cls: "meta", txt: "Nincs tárolt ügyed." })); }, function (e) { ul.textContent = ""; ul.append(uj("li", { cls: "meta", txt: uz(e) })); });
  }
  function nyit(id) { hiv("ugy", { ugy: id }).then(function (d) { ujra(); UGY = id; $("hozz").checked = true; FAJLOK = (d.fajlok || []).map(function (x, i) { return { hely: String(x.hely), nev: (i + 1) + ". feltöltött fájl", id: String(x.id) }; }); betolt(d.kinyert); helyek(); ugyek(); lep(2); }, function (e) { allas1(uz(e), true); }); }
  var torlendo = null;
  function torolKer(id) { torlendo = id; $("d-torol").showModal(); }
  function torol() { var id = torlendo, g = $("torol-igen"); if (!id) return; g.disabled = true; hiv("ugy_torles", { ugy: id }).then(function () { if (id === UGY) { ujra(); $("hozz").checked = false; helyek(); lep(1); } toast("Az ügy végleg törölve."); ugyek(); }, function (e) { allas1(uz(e), true); toast(uz(e)); }).then(function () { g.disabled = false; $("d-torol").close(); }); }
  function ujra() { A = {}; KERESZT = {}; BIZT = {}; KEZI = {}; FAJLOK = []; UGY = null; ASSZ = ""; STOPOK = ""; kiolvasva = false; probalt = { 2: false, 3: false }; alapok(); mindRajz(); [].forEach.call(document.querySelectorAll("[name=assz]"), function (x) { x.checked = false; }); allas1(""); }

  /* ---------- 2–3. mezők ---------- */
  var MEZ = {};
  function alapok() { K.MEZOK.forEach(function (m) { if (m.alap) { A[m.id] = m.alap; BIZT[m.id] = "alap"; } }); }
  function szamolt() { K.MEZOK.forEach(function (m) { if (m.szamolt && !KEZI[m.id]) { var v = m.szamolt(A); A[m.id] = K.hiba(m.id, v) ? "" : v; if (A[m.id]) BIZT[m.id] = "alap"; else delete BIZT[m.id]; } }); }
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
  function beir(m, v, veg) { A[m.id] = v; KEZI[m.id] = true; if (v) BIZT[m.id] = "kezi"; else delete BIZT[m.id]; szamolt(); if (veg) { MEZ[m.id].veg = true; mindRajz(); if (MEZ[m.id].be.tagName === "INPUT") MEZ[m.id].be.value = mutat(m, v); } else { mezoRajz(m.id); osszeg(); } }
  function allapot(m) { if (!K.kell(m, A)) return "nemkell"; var v = A[m.id]; if (!v) return m.kell ? "hianyzik" : "ures"; if (K.hiba(m.id, v)) return "rossz"; return BIZT[m.id] === "nezd" ? "nezd" : BIZT[m.id] === "alap" ? "alap" : "jo"; }
  function mezoRajz(id) {
    var x = MEZ[id], m = x.m, a = allapot(m), lap = m.forras === "dok" ? 2 : 3, piros = (a === "hianyzik" && probalt[lap]) || (a === "rossz" && (x.veg || probalt[lap])), uja;
    x.doboz.className = x.doboz.className.replace(/ (sarga|piros|nemkell)/g, "") + (piros ? " piros" : a === "nezd" ? " sarga" : a === "nemkell" ? " nemkell" : "");
    var sz = { hianyzik: probalt[lap] ? "Hiányzik" : m.kell === "ajanlat" ? "Az ajánlathoz" : "", rossz: piros ? "Javítsd" : "", alap: "Alapérték", ures: "", jo: "", nemkell: "Nem kell", nezd: "Jó így" }[a];
    if (a === "nezd") { if (x.all.tagName !== "BUTTON") { uja = uj("button", { type: "button", cls: "kg-all", "aria-label": m.cimke + ": átnéztem, jó így", txt: "Átnéztem, jó", onclick: function () { BIZT[id] = "kezi"; var fk = document.activeElement === x.all; mezoRajz(id); osszeg(); if (fk) { var kov = document.querySelector("#l2 button.kg-all"); (kov || x.be).focus({ preventScroll: true }); } } }); x.all.replaceWith(uja); x.all = uja; } }
    else { if (x.all.tagName === "BUTTON") { uja = uj("span", { cls: "kg-all" }); x.all.replaceWith(uja); x.all = uja; } x.all.textContent = sz; }
    var h = piros && a === "rossz" ? K.hiba(id, A[id]) : ""; x.hint.textContent = h || (a === "nemkell" ? (id === "b10_ev" ? "Csak B10-nél kell." : "Jogosítvány nélkül nem kell.") : m.sugo || ""); x.hint.className = "hint" + (h ? " err" : "");
    if (x.be.tagName === "DIV") x.be.setAttribute("aria-invalid", piros ? "true" : "false"); else if (piros) x.be.setAttribute("aria-invalid", "true"); else x.be.removeAttribute("aria-invalid");
    x.ertek(A[id], a === "nemkell");
  }
  function mindRajz() { K.MEZOK.forEach(function (m) { mezoRajz(m.id); }); osszeg(); }
  function rajz23() {
    [[2, "dok", "Az autó és az ügyfél adatai", "A sárgával jelölteket hasonlítsd össze az okmánnyal."], [3, "kerdes", "Kérdések az ügyfélhez", "Ezeket az ügyfél mondja meg. Ahol előre be van jelölve valami, ott is átírhatod."]].forEach(function (x) {
      var l = $("l" + x[0]); l.append(uj("h2", { txt: x[2] }), uj("p", { cls: "meta", txt: x[3] }));
      K.CSOPORTOK.forEach(function (c) { var ms = K.MEZOK.filter(function (m) { return m.cs === c.id && m.forras === x[1]; }); if (ms.length) l.append(uj("h3", { txt: c.cim }), uj("div", { cls: "kg-racs" }, ms.map(mezoEpit))); });
    });
    $("l3").append(uj("h3", { id: "assz-c", txt: "Asszisztencia (MAPFRE)" }), uj("p", { cls: "meta", txt: "Külön szolgáltatás a kötelező mellé, éves díjjal, csak egy összegben fizethető. Kérdezd meg az ügyfelet." }), uj("div", { cls: "kg-assz", role: "radiogroup", "aria-labelledby": "assz-c", id: "m-assz" }, K.ASSZISZTENCIA.map(function (a) { return uj("label", {}, [uj("input", { type: "radio", name: "assz", value: a.id, "data-nz": "-", onchange: function () { ASSZ = a.id; osszeg(); } }), uj("b", { txt: a.nev }), uj("span", { cls: "num", txt: a.ar ? a.ar.toLocaleString("hu-HU") + " Ft/év" : "" }), uj("small", { txt: a.leiras })]); })));
  }

  /* ---------- összesítés, 4. kitöltés ---------- */
  function helyzet() {
    var h = { kalk: K.hianyzo(A, "kalk"), ajanlat: K.hianyzo(A, "ajanlat"), nezd: K.MEZOK.filter(function (m) { return allapot(m) === "nezd"; }).map(function (m) { return m.id; }), rossz: K.MEZOK.filter(function (m) { return !m.kell && allapot(m) === "rossz"; }).map(function (m) { return m.id; }), nem: K.nemTamogatott(A), fig: K.ellenoriz(A, KERESZT) };
    h.stop = h.fig.filter(function (x) { return x.szint === "stop"; }).map(function (x) { return x.szoveg; }).join("|"); h.stopok = !h.stop || STOPOK === h.stop; return h;
  }
  function osszeg() {
    if (!$("fulek").children.length) return; var h = helyzet(), n = h.kalk.length + h.ajanlat.length, db = { 2: 0, 3: 0 }; h.kalk.concat(h.ajanlat, h.nezd, h.rossz).forEach(function (id) { db[K.TERKEP[id].forras === "dok" ? 2 : 3]++; }); if (!ASSZ) db[3]++;
    [2, 3].forEach(function (i) { var c = $("ful" + i).querySelector(".cnt"); c.textContent = db[i]; c.classList.toggle("z", !db[i]); c.setAttribute("aria-label", db[i] + " teendő"); });
    $("allas").textContent = h.nem.length ? "Ezt még kézzel kell: " + h.nem.join(", ") + "." : db[2] + db[3] === 0 ? "Minden adat megvan." : (n ? n + " adat hiányzik" : "") + (n && h.nezd.length ? " · " : "") + (h.nezd.length ? h.nezd.length + " átnézendő" : "") || (ASSZ ? "Javíts egy hibás mezőt." : "Az asszisztencia még nincs kiválasztva."); if (LEP === 4) rajz4(h);
  }
  function ugras(id) { return function () { var m = K.TERKEP[id]; lep(m ? (m.forras === "dok" ? 2 : 3) : 3); var e = $(m ? "m-" + id : "m-assz"); e.scrollIntoView({ block: "center" }); var f = e.querySelector("input, select"); if (f) f.focus({ preventScroll: true }); }; }
  function cimkek(l) { return l.slice(0, 4).map(function (id) { return K.TERKEP[id].cimke.replace(/\?$/, ""); }).join(", ") + (l.length > 4 ? " és még " + (l.length - 4) : ""); }
  function bovAllapot() { return telefon ? "telefon" : !BOV ? "nincs" : BOV.katalogus !== K.KATALOGUS ? "regi" : "jo"; }
  function rajz4(h) {
    var l = $("lista4"), b = bovAllapot(), fk = document.activeElement && document.activeElement.id; h = h || helyzet(); l.textContent = "";
    function sor(mi, sz, gomb) { l.append(uj("li", { cls: mi }, [uj("i", { txt: { jo: "✓", baj: "!", figy: "!" }[mi], "aria-hidden": "true" }), uj("span", { txt: sz }), gomb || uj("span")])); }
    function g(sz, f, id, mi) { return uj("button", { type: "button", id: id, txt: sz, "aria-label": mi ? sz + ": " + mi : null, onclick: f }); }
    if (h.nem.length) sor("baj", "Ezt még kézzel kell végigvinni: " + h.nem.join(", ") + ". Lent a másolható adatlap segít.");
    sor(LINK ? "jo" : "baj", LINK ? (LINK.sajat ? "A te linked: " : LINK.kie + " linkje: ") + LINK.slug : "Nincs beállítva kalkulátor-link.", LINK ? null : g("Beállítom", linkNyit, "u-link"));
    if (h.kalk.length) sor("baj", "Hiányzik a díjszámításhoz: " + cimkek(h.kalk) + ".", g("Ugrás", ugras(h.kalk[0]), "u-kalk", "hiányzó adat")); else sor("jo", "A díjszámításhoz minden adat megvan.");
    if (h.nezd.length) sor("baj", "Nézd át: " + cimkek(h.nezd) + ".", g("Ugrás", ugras(h.nezd[0]), "u-nezd", "átnézendő adat")); if (h.rossz.length) sor("baj", "Javítsd: " + cimkek(h.rossz) + ".", g("Ugrás", ugras(h.rossz[0]), "u-rossz", "hibás adat"));
    if (h.ajanlat.length) sor("figy", "Az ajánlathoz még kell: " + cimkek(h.ajanlat) + ". Nélküle is indulhat, akkor ott kézzel írod be.", g("Ugrás", ugras(h.ajanlat[0]), "u-aj", "ajánlati adat"));
    var as = K.ASSZISZTENCIA.filter(function (x) { return x.id === ASSZ; })[0]; sor(as ? "jo" : "baj", as ? "Asszisztencia: " + as.nev + (as.ar ? ", " + as.ar.toLocaleString("hu-HU") + " Ft/év" : "") : "Válaszd ki az asszisztenciát.", as ? null : g("Ugrás", ugras("assz"), "u-assz", "asszisztencia"));
    h.fig.forEach(function (x, i) { sor(x.szint === "stop" ? "baj" : "figy", x.szoveg, x.mezok[0] ? g("Megnézem", ugras(x.mezok[0]), "u-f" + i, x.szoveg) : null); });
    sor(b === "jo" ? "jo" : "baj", { telefon: "A kitöltéshez számítógép kell. Telefonon az adatokat készítheted elő.", nincs: "Nem látom a bővítményt ebben a böngészőben.", regi: "A bővítményed régi, frissítsd.", jo: "A bővítmény működik (" + (BOV && BOV.verzio) + ")." }[b], b === "nincs" || b === "regi" ? g(b === "regi" ? "Frissítem" : "Telepítem", function () { $("d-bov").showModal(); }, "u-bov") : null);
    $("stopsor").hidden = !h.stop; $("stopok").checked = h.stopok && !!h.stop;
    $("indit").disabled = !!(h.nem.length || !LINK || h.kalk.length || h.nezd.length || h.rossz.length || !ASSZ || !h.stopok || b !== "jo");
    if (fk && $(fk) && document.activeElement !== $(fk)) $(fk).focus({ preventScroll: true }); if ($("adatlap").open) adatlap();
  }
  function rajz4Epit() {
    $("l4").append(uj("h2", { txt: "Minden készen áll?" }), uj("ul", { cls: "kg-lista", id: "lista4" }),
      uj("label", { cls: "kg-hozz", id: "stopsor", hidden: true }, [uj("input", { type: "checkbox", id: "stopok", onchange: function () { STOPOK = $("stopok").checked ? helyzet().stop : ""; rajz4(); } }), uj("span", { txt: "Láttam a figyelmeztetést az évfordulóról, és az ügyféllel megbeszéltem. Így is folytatom." })]),
      uj("div", { id: "inditas" }, [uj("button", { type: "button", cls: "pri", id: "indit", txt: "Kitöltés indítása", onclick: indit }), uj("p", { cls: "meta", id: "inditallas", role: "status", txt: "Új lapon megnyílik a számoló. Ott az ügyféllel együtt elfogadjátok a nyilatkozatokat, onnan a bővítmény tölt. A biztosítót te választod, az ajánlatot ti teszitek meg." })]),
      uj("details", { cls: "nyilo", id: "adatlap", ontoggle: function () { if ($("adatlap").open) adatlap(); } }, [uj("summary", { txt: "Másolható adatlap" }), uj("p", { cls: "meta", txt: "Ha kézzel töltöd: a számoló sorrendjében, soronként másolható." }), uj("div", { cls: "tw" }, uj("table", { cls: "kg-lap" }, uj("tbody", { id: "lapsorok" })))]));
  }
  function adatlap() {
    var t = $("lapsorok"), CIM = { B: "Átkötés és elérhetőség", C: "Autó és ügyfél", E: "Ajánlati adatok" }; t.textContent = "";
    ["B", "C", "E"].forEach(function (lp) { t.append(uj("tr", { cls: "csop" }, uj("td", { colspan: 3, txt: CIM[lp] }))); K.terv(A).filter(function (e) { return e.lepes === lp && !e.ures; }).forEach(function (e) { t.append(uj("tr", {}, [uj("td", { txt: e.cel }), uj("td", { txt: e.mutat }), uj("td", {}, uj("button", { type: "button", "data-nz": "-", txt: "Másolom", "aria-label": "Másolom: " + e.cel, onclick: function (ev) { var g = ev.currentTarget; navigator.clipboard.writeText(e.sav ? String(e.sav) : e.mutat).then(function () { g.textContent = "Kész"; setTimeout(function () { g.textContent = "Másolom"; }, 1400); }, function () { toast("A böngésző nem engedte a másolást."); }); } }))])); }); });
  }

  /* ---------- bővítmény ---------- */
  var VALASZRA = {}, azon = 0;
  function ping() { if (!telefon) window.postMessage({ kgfb: "oldal", t: "ping" }, location.origin); }
  window.addEventListener("message", function (e) { var u = e.data; if (e.source !== window || e.origin !== location.origin || !u || u.kgfb !== "bovitmeny") return; if (u.t === "itt") { BOV = { verzio: K.szoveg(u.verzio).slice(0, 12), katalogus: u.katalogus }; bovRajz(); if (LEP === 4 && $("lista4")) rajz4(); } else if (u.t === "valasz" && VALASZRA[u.azon]) { VALASZRA[u.azon](u); delete VALASZRA[u.azon]; } });
  function indit() {
    var g = $("indit"), a = "i" + ++azon, adat = {}, s = $("inditallas"); K.MEZOK.forEach(function (m) { if (A[m.id] && K.kell(m, A) && !K.hiba(m.id, A[m.id])) adat[m.id] = A[m.id]; });
    var ido = setTimeout(function () { if (VALASZRA[a]) { VALASZRA[a]({ ok: false, hiba: "nema" }); delete VALASZRA[a]; } }, 6000); g.disabled = true; s.className = "meta"; s.textContent = "Átadom az adatokat a bővítménynek…";
    VALASZRA[a] = function (r) { clearTimeout(ido); rajz4(); s.className = "meta" + (r.ok ? "" : " baj"); s.textContent = r.ok ? "Megnyílt a számoló egy új lapon. A bővítmény 30 percig őrzi az adatokat, utána vagy a végén törli." : { adat: "A bővítmény nem fogadta el az adatokat. Nézd át a hiányzókat, vagy frissítsd a bővítményt.", kattintas: "Nyomd meg újra a gombot." }[r.hiba] || "A bővítmény nem válaszol. Frissítsd az oldalt (a beírt adatok elvesznek), vagy telepítsd újra."; };
    window.postMessage({ kgfb: "oldal", t: "indit", azon: a, csomag: { katalogus: K.KATALOGUS, slug: LINK.slug, asszisztencia: ASSZ, adat: adat } }, location.origin);
  }

  /* ---------- lépések, indulás ---------- */
  function lep(n, fokusz) {
    if (n > LEP) for (var i = 2; i < n; i++) if (i <= 3) probalt[i] = probalt[i] || i >= LEP; LEP = n;
    for (i = 1; i <= 4; i++) { $("l" + i).hidden = i !== n; var f = $("ful" + i); f.setAttribute("aria-selected", i === n ? "true" : "false"); f.tabIndex = i === n ? 0 : -1; }
    $("vissza").style.visibility = n === 1 ? "hidden" : ""; $("tovabb").style.visibility = n === 4 ? "hidden" : ""; mindRajz(); if (n === 4) ping();
    if (fokusz) $("ful" + n).focus({ preventScroll: true }); var fej = document.querySelector(".topnav"), y = $("fulek").getBoundingClientRect().top + scrollY - (fej ? fej.offsetHeight : 56) - 14; if (scrollY > y) scrollTo(0, y);
  }
  function indul() {
    LEPESEK.forEach(function (c, i) { var n = i + 1; $("fulek").append(uj("button", { type: "button", role: "tab", id: "ful" + n, "aria-controls": "l" + n, onclick: function () { lep(n); }, onkeydown: function (e) { var k = { ArrowRight: n % 4 + 1, ArrowLeft: (n + 2) % 4 + 1, Home: 1, End: 4 }[e.key]; if (k) { e.preventDefault(); lep(k, true); } } }, [c, n === 2 || n === 3 ? uj("span", { cls: "cnt" }) : null])); });
    rajz23(); rajz4Epit(); alapok(); rajz1(); lep(1); linkIndul();
    $("vissza").onclick = function () { if (LEP > 1) lep(LEP - 1); }; $("tovabb").onclick = function () { if (LEP < 4) lep(LEP + 1); };
    $("linkgomb").onclick = linkNyit; $("linkmezo").addEventListener("input", linkCsere); $("d-link").querySelector("form").addEventListener("submit", linkMent); $("torol-igen").onclick = torol;
    [].forEach.call(document.querySelectorAll("[data-zar]"), function (b) { b.onclick = function () { b.closest("dialog").close(); }; });
    ping(); setTimeout(bovRajz, 700); document.addEventListener("visibilitychange", function () { if (!document.hidden) ping(); });
    window.addEventListener("beforeunload", function (e) { if (Object.keys(KEZI).length || FAJLOK.length) e.preventDefault(); });
  }
  $("login").addEventListener("click", function () { window.CSK.signIn().then(function () { location.reload(); }).catch(function () {}); });
  (function wait(n) {
    var C = window.CSK; if (!(C && C.ready)) { if (n < 100) setTimeout(function () { wait(n + 1); }, 100); return; }
    C.ready.then(function () { $("vaz").hidden = true; if (!C.user) { $("lock").hidden = false; return; } $("app").hidden = false; indul(); });
  })(0);
})();
