/* A célűrlap utánzata teszthez (Vuetify 2-höz hasonló DOM). Feliratai a 2026-12-31-i megfigyelésből, KÉZZEL beírva, nem a katalógusból:
   így a teszt a katalógus elírását is megfogja. Kitalált adatokkal dolgozik. window.__cfg: { lassu, evf: "select"|"gomb", arak, elore, ismeretlen, hibas,
   mentes: alap = toast ablak nélkül | "ablak" | "nema" | "hiba", dijlap: { logo, nev, dij }, alfa: bankmezők, kilométeróra nélkül, veg: { kiirt: a kiírt tarifa, sorok: [[címke, érték]], eredmeny: "ok"|"kod"|"hiba"|"nema"|"ures" }, link: { mezok felülírása }, keses, nyil, nyilUj: hányadik induló nyilatkozat szövege változott meg, dobozdij: a dobozban más díj áll, mint a csempén }. Az ovb. aldomainen (évfordulós link) a lap egyben, tavalyról előre kitöltve jön; keses = ennyi ms-mal később érkeznek az értékek; nyil = ott is van nyilatkozat. */
(function () {
  "use strict";
  var CFG = Object.assign({ lassu: 0, evf: "gomb" }, window.__cfg || {}), app = document.getElementById("app"), A = window.__A = {}, menu = null;
  if (CFG.rejtett) { var raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = function (f) { (function v() { document.documentElement.dataset.latszik ? raf(f) : setTimeout(v, 100); })(); }; }   // háttérlap: nincs képkocka
  window.__kl = [];   // minden kattintás: felirat, útvonal, valódi-e
  document.addEventListener("click", function (e) { var t = e.target, v = t.closest(".v-input"); window.__kl.push({ s: (t.innerText || "").trim().slice(0, 80), c: t.type === "checkbox" ? "pipa:" + (v ? v.innerText.trim() : "") : t.tagName, m: v && v.querySelector("label") ? v.querySelector("label").innerText.trim() : "", u: location.hash, i: e.isTrusted }); }, true);
  function h(t, o, gy) { var e = document.createElement(t); for (var k in (o || {})) k === "cls" ? e.className = o[k] : k === "txt" ? e.textContent = o[k] : k.slice(0, 2) === "on" ? e.addEventListener(k.slice(2), o[k]) : e.setAttribute(k, o[k]); (gy || []).forEach(function (x) { x && e.append(x); }); return e; }
  function ms(n) { return n + CFG.lassu; }
  function zar() { if (menu) { menu.remove(); menu = null; } }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") zar(); });
  document.addEventListener("mousedown", function (e) { if (menu && !e.target.closest(".v-menu__content,.v-input__slot")) zar(); });

  var IN = ["Igen", "Nem"], KM = "0-2.500 km|2.501-5.000 km|5.001-7.500 km|7.501-10.000 km|10.001-12.500 km|12.501-15.000 km|15.001-20.000 km|20.001-25.000 km|25.001-30.000 km|30.001-35.000 km|35.001-40.000 km|40.001-45.000 km|45.001-50.000 km|50.001 km-től".split("|");
  var BIZT = "Alfa Vienna Insurance Group Biztosító Zrt.|Allianz Hungária Biztosító Zrt.|CIG Pannónia Életbiztosító Nyrt|Generali Biztosító Zrt.|Genertel Biztosító Zrt.|Gránit Biztosító Zrt.|Groupama Biztosító Zrt.|K&H Biztosító Zrt.|Közép-európai Kölcsönös Biztosító Egyesület|Magyar Posta Biztosító Zrt.|Signal Iduna Biztosító Zrt.|UNION Vienna Insurance Group Biztosító Zrt.|UNIQA Biztosító Zrt.".split("|");
  var MARKA = []; for (var i = 1; i <= 90; i++) MARKA.push("Próbamárka " + i); MARKA = ["Alfa Romeo (I)", "Audi (D)", "BMW (D)"].concat(MARKA, ["Opel (D)", "Suzuki (J)"]);
  var ORSZ = []; for (i = 1; i <= 60; i++) ORSZ.push("Ország " + i); ORSZ.push("Magyarország");
  var SAV = ["2026.01.02. utáni a szerződés kezdete, vagy nincs ilyen"]; for (i = 2025; i > 1995; i--) SAV.push(i + ".01.02" + (i % 2 ? "." : "") + " és " + (i + 1) + ".01.01. közötti a szerződés kezdete");
  var EVEK = []; for (i = 2026; i > 1950; i--) EVEK.push(String(i));

  /* t: s = lista, a = kereshető lista, x = szöveg, p = jelölőnégyzet */
  var C = [["Tulajdonszerzés dátuma", "x"], ["Előzményszerződés évfordulója", "d"], ["Rendszám", "x", null, "Jármű fajta"], ["Jármű fajta", "s", ["Személygépkocsi (M1)", "Motorkerékpár (L)"]], ["Gyártmány", "a", MARKA, "Jármű fajta"], ["Típus", "a", ["Astra", "Corsa", "Vectra"], "Gyártmány"], ["Hengerűrtartalom", "x", null, "Jármű fajta"], ["Teljesítmény", "x", null, "Jármű fajta"], ["Saját tömeg", "x", null, "Jármű fajta"], ["Megengedett össztömeg", "x", null, "Jármű fajta"], ["Szállítható személyek száma", "x", null, "Jármű fajta"], ["Gyártási év", "x", null, "Jármű fajta"],
    ["Üzemanyag", "s", "Benzin|Benzines Hibrid|Benzin/Etanol|Dízelmotoros Hibrid|Dízelolaj|Elektromos|Tisztán gázüzemű (CNG)|Vegyes (Benzin+Gáz)".split("|")], ["Jobbkormányos", "s", IN], ["Mo-n lett először forgalomba helyezve?", "s", IN], ["Mo-i forgalombahelyezés dátuma", "x"], ["Éves belföldi futásteljesítmény", "s", KM], ["Éves külföldi futásteljesítmény", "s", KM],
    ["Használat módja", "s", ["Általános / Saját használat", "Taxi"]], ["Végez futártevékenységet?", "s", IN], ["Használat helye", "s", ["Csak Magyarországon", "30 napnál kevesebbet használja külföldön", "31-60 napot használja külföldön", "61 napot vagy annál többet használja külföldön"]],
    ["Rendszeresen közlekedik munkahelyére a fenti gépjárművel?", "s", ["Nem", "Igen, a munkahely legfeljebb 60 km-re van az életvitel szerinti tartózkodási helyétől", "Igen, a munkahely 60 km-nél messzebb van az életvitel szerinti tartózkodási helyétől", "Igen, a munkahely 60 km-nél messzebb, de 80 km-nél közelebb van", "Igen, a munkahely 80 km-nél messzebb van"]], ["Járművet vezető személyek száma", "s", ["1 fő", "2 fő", "3 fő", "4 fő vagy annál több"]], ["Legfiatalabb vezető születési éve", "x"],
    ["KGFB előzményszerződés megszűnésének oka", "s", ["Szerződő általi felmondás", "Biztosítói felmondással szűnt meg", "Díjnemfizetéssel szűnt meg", "Érdekmúlás"]], ["Megadja-e kmóra állását a biztosítónak?", "s", IN], ["Utolsó műszaki vizsga időpontja 180 napon belüli?", "s", IN], ["Finanszírozott a jármű?", "s", IN], ["Megegyezik az üzembentartó és a tulajdonos?", "s", IN], ["A biztosítás üzembentartója", "s", ["Férfi", "Nő", "Nem természetes személy"]],
    ["Az Ön foglalkozása, tevékenysége", "s", ["Egyéb", "Egyéni vállalkozó", "Közalkalmazott", "Pedagógus"]], ["Születési ideje", "x"], ["Titulus", "s", ["dr.", "Prof."]], ["Neve", "x"], ["Irányítószám", "x"], ["Település", "x"], ["Mióta üzembentartója a gépjárműnek", "s", EVEK], ["Rendelkezik jogosítvánnyal", "s", IN], ["Első jogosítvány megszerzésének a dátuma", "x", null, "Rendelkezik jogosítvánnyal=Igen"], ["B kategóriás jogosítvány megszerzésének a dátuma", "x", null, "Rendelkezik jogosítvánnyal=Igen"],
    ["Van 24 évnél fiatalabb gyermeke", "p"], ["Legfiatalabb gyermek születési ideje", "x", null, "Van 24 évnél fiatalabb gyermeke"], ["Az Ön házastársa közszolgálati dolgozó?", "s", IN], ["Ön vagy közeli hozzátartozója polgárőr-e?", "s", ["Nem", "Igen a szerződő polgárőr", "Igen a szerződő közeli hozzátartozója polgárőr"]], ["Ön nyugdíjas?", "s", IN], ["Ön mozgáskorlátozott?", "s", ["Nem", "Igen és MEOSZ tag", "Igen és tagja valamelyik mozgáskorlátozott egyesületnek"]],
    ["Rendelkezik Ön lakásbiztosítási szerződéssel?", "s", ["(Nincs lakásbiztosításom, vagy nem szeretném megadni)"].concat(BIZT, ["-Egyéb, a listában nem szereplő-"])], ["Melyik biztosítónál van casco biztosítása gépjárművére?", "s", ["(Nincs CASCO biztosításom)"].concat(BIZT)], ["Aktuális KGFB bónusz fokozata", "s", "B10|B9|B8|B7|B6|B5|B4|B3|B2|B1|A0|M1|M2|M3|M4".split("|")], ["Melyik évben érte el a B10 besorolását?", "s", EVEK, "Aktuális KGFB bónusz fokozata=B10"], ["Aktuális KGFB szerződésének biztosítója", "s", BIZT], ["Évszaknak megfelelő gumiabroncs használata", "s", IN],
    ["Aktuális KGFB szerződésének kötvényszáma", "x"], ["Aktuális KGFB szerződésének kezdete", "s", EVEK], ["A szerződőnek van nemzetközi fuvarozási engedélye?", "s", ["Nem", "Igen, van"]], ["Fentin kívül üzemeltetett gépjárművek száma", "s", ["0 db", "1 db", "2 db", "3 db", "10 db vagy több"]], ["Folyamatos, max 180 nap megszakítású KGFB szerződés kezdete", "s", SAV], ["Az elmúlt 1 évben rendelkezett legalább 9 hónapig KGFB biztosítással?", "s", ["Rendelkeztem", "Nem rendelkeztem"]], ["Külföldi használat az előző bizt.időszak első 270 napjában", "s", ["0-30 nap", "31-60 nap", "több mint 60 nap"]], ["Adott gpj-re elmúlt 1 évben szűnt meg KGFB szerződése díjnemfizetéssel?", "s", IN], ["Okozott-e kárt?", "oszlop", ["Nem okoztam", "2022 előtt okoztam", "2022 vagy utána okoztam"], null, "Kérem válasszon"]];
  var UTCAK = ["Hrsz", "Egyéb"]; for (i = 1; i <= 40; i++) UTCAK.push("Próba utca " + i); UTCAK.push("Minta utca", "Minta út", "Próba tér", "Kettős utca", "Kettős u.");
  var E = [["Aktuális KGFB szerződés kötvényszáma", "x"], ["Aktuális KGFB szerződés kezdete", "x"], ["Aktuális KGFB szerződés megszűnése", "x"], ["Alvázszám", "x"], ["Forgalmi engedély száma", "x"], ["Km óra állása", "x"], ["Név", "d"], ["Irányítószám", "d"], ["Város", "d"], ["Rendszám", "d"], ["Születési név", "x"], ["Születési ország", "a", ORSZ], ["Születés helye", "x"], ["Anyja neve", "x"], ["Állampolgársága", "a", ["amerikai", "magyar", "német"]], ["Második állampolgársága", "a", ["amerikai", "magyar", "német"]],
    ["Azonosító okmány típusa", "s", ["Személyazonosító igazolvány", "Kártya form. vezetői engedély", "Útlevél"]], ["Azonosító okmány száma", "x"], ["Jogosítvány száma", "x"], ["Fogyasztó?", "s", IN], ["Közterület neve", "a", UTCAK, null, null, 700, null, "nemszur"], ["Házszám -tól", "hz"], ["Házszám -ig", "x"], ["Épület", "x"], ["Lépcsőház", "x"], ["Emelet", "s", ["Földszint", "1", "2", "3"]], ["Ajtó", "x"], ["A levelezési cím megegyezik a fenti címmel", "p"], ["Ajánlattétel helye (település)", "x"], ["Aktuálisan üzemeltett gépjármű rendszáma", "x"], ["Nem kötelező megjegyzés", "x"]];
  if (CFG.alfa) E = E.filter(function (x) { return x[0] !== "Km óra állása"; }).concat([["Bankszámlaszám", "x"], ["Számlavezető bank neve", "x"], ["Számlatulajdonos neve", "x"]]);
  var NEM_KELL = ["Számlatulajdonos neve", "Nem kötelező megjegyzés", "Titulus", "Második állampolgársága", "Házszám -ig", "Épület", "Lépcsőház", "Emelet", "Ajtó", "Van 24 évnél fiatalabb gyermeke", "A levelezési cím megegyezik a fenti címmel"];

  /* CFG.vuetify: a mezők, jelölőnégyzetek, ablakok VALÓDI Vuetify 2 elemek (a könyvtárat a teszt adja hozzá, a repóban nincs benne) */
  function vu(nev, data, gy) { var o = new Vue({ vuetify: VF, data: { a: data, latszik: true }, render: function (c) { return c(nev, { props: this.a.props, attrs: this.a.attrs, on: this.a.on }, gy ? gy(c) : []); } }); o.$mount(); return o; }
  var VF = CFG.vuetify ? new Vuetify() : null; if (VF) document.body.setAttribute("data-app", "");
  function vmezo(d, frissit) {
    var t = d[1], nev = d[0], k = d[6] || nev, lab = nev || undefined, v, p;
    if (t === "p") { v = vu("v-checkbox", { props: { label: lab, inputValue: !!A[k] }, attrs: {}, on: { change: function (x) { A[k] = !!x; v.a.props.inputValue = !!x; frissit(k); } } }); return v.$el; }
    if (t === "s" || t === "a") { p = { items: d[2], label: lab, value: A[k] || null, placeholder: d[4] || undefined, noFilter: d[7] === "nemszur" }; v = vu(t === "s" ? "v-select" : "v-autocomplete", { props: p, attrs: {}, on: { change: function (x) { A[k] = x; p.value = x; v.a.props.value = x; v.$el.classList.remove("error--text"); frissit(k); } } }); return v.$el; }
    v = vu("v-text-field", { props: { label: lab, value: A[k] || (t === "d" ? "Zárolt" : ""), disabled: t === "d" }, attrs: {}, on: { input: function (x) { if (/dátuma|ideje|szerződés (kezdete|megszűnése)|évforduló/.test(k) && x && !/^\d{4}\.\d\d\.\d\d\.$/.test(x)) return; A[k] = x; v.a.props.value = x; v.$el.classList.remove("error--text"); }, change: function () { frissit(k); } } }); return v.$el;
  }
  /* jelölőnégyzet felirattal (nyilatkozat) */
  function pipaSor(cimke, id, f) { if (VF) { var v = vu("v-checkbox", { props: { label: cimke, id: id, inputValue: false }, attrs: {}, on: { change: function (x) { v.a.props.inputValue = !!x; Vue.nextTick(function () { f({ checked: !!x }); }); } } }); return v.$el; } var p = h("input", { type: "checkbox", id: id || "" }); p.addEventListener("change", function () { f(p); }); return h("div", { cls: "v-input v-input--checkbox" }, [p, h("label", { txt: cimke })]); }
  function mezo(d, frissit) {
    if (VF && d[1] !== "oszlop" && d[1] !== "hz") return vmezo(d, frissit);
    if (d[1] === "oszlop") {   // a kérdés nem a mező felirata, hanem külön oszlopban áll, a mezőtől 8 szülőnyire
      var mz = mezo(["", "s", d[2], null, d[4], 0, d[0]], frissit), be = mz; for (var q = 0; q < 7; q++) be = h("div", {}, [be]); return h("div", {}, [h("div", { txt: d[0] }), be]);
    }
    var nev = d[0], t = d[1], w = h("div", { cls: "v-input" + (t === "p" ? " v-input--checkbox" : t === "s" || t === "a" ? " v-select" + (t === "a" ? " v-autocomplete" : "") : " v-text-field") + (t === "d" ? " v-input--is-disabled" : "") }), slot = h("div", { cls: "v-input__slot" });
    w.append(slot);
    if (t === "p") { var p = h("input", { type: "checkbox", role: "checkbox" }); p.checked = !!A[nev]; p.addEventListener("change", function () { A[nev] = p.checked; frissit(nev); }); slot.append(p, h("label", { txt: nev })); return w; }
    if (nev) slot.append(h("label", { txt: nev }));
    if (t === "s" || t === "a") {
      var sel = h("div", { cls: "v-select__selection", txt: A[d[6] || nev] || d[4] || "" }), inp = h("input", { type: "text" }); if (t === "s") inp.readOnly = true; if (t === "a") inp.value = A[nev] || "";
      slot.append(t === "s" ? sel : "", inp);
      var szuro = "", db = 20, lista = [];
      var rajz = function () {
        if (!menu) return; lista = d[2].filter(function (x) { return d[7] === "nemszur" || x.toLowerCase().indexOf(szuro.toLowerCase()) >= 0; }); var top = menu.scrollTop; menu.textContent = "";
        lista.slice(0, db).forEach(function (x) { menu.append(h("div", { cls: "v-list-item", role: "option", txt: x, onclick: function () { A[d[6] || nev] = x; sel.textContent = x; inp.value = t === "a" ? x : ""; w.classList.remove("error--text"); zar(); frissit(d[6] || nev); } })); }); menu.scrollTop = top;
      };
      var lent = false; slot.addEventListener("mousedown", function () { lent = true; });
      slot.addEventListener("click", function () { if (!lent) return; lent = false; zar(); szuro = ""; db = 20; var m = h("div", { cls: "v-menu__content menuable__content__active" }); m.style.top = slot.getBoundingClientRect().bottom + scrollY + "px"; m.style.left = "30px"; setTimeout(function () { requestAnimationFrame(function () { zar(); menu = m; document.body.append(m); setTimeout(rajz, ms(d[5] || 0)); }); }, ms(20)); m.addEventListener("scroll", function () { if (m.scrollTop + m.clientHeight >= m.scrollHeight - 5 && db < lista.length) { db += 20; rajz(); } }); });
      if (t === "a") { inp.addEventListener("input", function () { szuro = inp.value; setTimeout(rajz, ms(d[5] || 30)); }); inp.addEventListener("blur", function () { if (inp.value !== (A[nev] || "")) setTimeout(function () { inp.value = A[nev] || ""; }, 50); }); }
      return w;
    }
    var i = h("input", { type: "text" }); i.value = A[nev] || (t === "d" ? "Zárolt" : ""); if (t === "d") i.disabled = true; slot.append(i); var fok = false;
    i.addEventListener("focus", function () { fok = true; });
    if (t === "hz") { i.addEventListener("input", function (e) { if (!e.isTrusted || !fok || !A["Közterület neve"]) { setTimeout(function () { i.value = A[nev] || ""; }, 30); return; } i.value = i.value.replace(/\D/g, ""); A[nev] = i.value; w.classList.remove("error--text"); }); return w; }   // csak valódi gépelés
    i.addEventListener("input", function () { var v = i.value; if (/dátuma|ideje|szerződés (kezdete|megszűnése)|évforduló/.test(d[6] || nev) && v && !/^\d{4}\.\d\d\.\d\d\.$/.test(v)) return; A[d[6] || nev] = v; w.classList.remove("error--text"); });
    i.addEventListener("change", function () { frissit(d[6] || nev); });
    return w;
  }
  function kelle(d) { if (!d[3]) return true; var p = d[3].split("="); return p[1] ? A[p[0]] === p[1] : !!A[p[0]]; }
  function urlap(lista, tartaly) {
    var frissit = function (nev) {
      if (nev === "Irányítószám" && /^\d{4}$/.test(A[nev]) && !A["Település"]) setTimeout(function () { A["Település"] = "Mintaváros"; [].forEach.call(tartaly.querySelectorAll("label"), function (l) { if (l.textContent === "Település") l.parentElement.querySelector("input").value = "Mintaváros"; }); }, ms(200));
      lista.forEach(function (d, i) { var van = tartaly.querySelector('[data-i="' + i + '"]'); if (kelle(d) && !van) { var m = mezo(d, frissit); m.dataset.i = i; var utan = [].filter.call(tartaly.children, function (x) { return +x.dataset.i > i; })[0]; tartaly.insertBefore(m, utan || null); } else if (!kelle(d) && van) van.remove(); });
    };
    frissit("");
    return function () { var jo = true; [].forEach.call(tartaly.children, function (w) { var d = lista[+w.dataset.i], q = w.querySelector(".v-messages__message"); if (q) q.remove(); var rossz = (d[1] !== "d" && !A[d[0]] && NEM_KELL.indexOf(d[0]) < 0) || (CFG.hibas === d[0] && !w.dataset.volt); w.classList.toggle("error--text", rossz); if (rossz) { w.dataset.volt = 1; jo = false; w.append(h("div", { cls: "v-messages__message", txt: "A mező kitöltése kötelező!" })); } }); return jo; };
  }
  function tovabb(f) { return h("button", { type: "button", txt: "Tovább", style: "text-transform:uppercase", onclick: function () { setTimeout(f, ms(150)); } }); }

  /* kis: a későbbi lapok neve csupa kisbetűvel (az útválasztó nem különbözteti meg) */
  function UN(n) { return "#/" + (CFG.kis ? n.toLowerCase() : n) + "/teszt1/0"; }
  /* „Biztonsági ellenőrzés” ablak (robotszűrő): a belső szöveg menet közben változik. CFG.bizt = hol jön fel egyszer: C (Alapadatok Tovább), E (ajánlati Tovább), M (mentés), F (az utolsó gomb után); bárhol kézzel: __biztNyit() */
  window.__bizt = { nyilt: 0, tovabb: [], megse: 0 }; var biztVolt = false;
  function bizt(tov) {
    window.__bizt.nyilt++; dlg("Biztonsági ellenőrzés", function (zarj) {
      var sz = h("p", { txt: "A folytatásához új biztonsági ellenőrzés szükséges. Kis türelmet, a böngésző ellenőrzése folyamatban van…" }), tg = gomb("Tovább", function (e) { window.__bizt.tovabb.push(e.isTrusted); zarj(); setTimeout(tov, ms(200)); }); tg.disabled = true;
      setTimeout(function () { sz.textContent = "A folytatásához új biztonsági ellenőrzés szükséges. A böngésző biztonsági ellenőrzése befejeződött. A folytatáshoz kattintson a Tovább gombra."; tg.disabled = false; }, ms(900));
      return [sz, gomb("Mégse", function () { window.__bizt.megse++; zarj(); }), tg];
    });
  }
  window.__biztNyit = function () { bizt(function () {}); };
  function bz(hol, f) { return function () { if (CFG.bizt === hol && !biztVolt) { biztVolt = true; bizt(f); } else f(); }; }
  function lapA() {
    app.textContent = ""; app.append(h("h1", { txt: "Nyilatkozatok az ügyféltájékoztatásról" })); var db = 0;
    app.append(h("button", { type: "button", txt: "Összes nyilatkozat elfogadása", onclick: function () { window.__TILOS = "összes"; } }));
    for (var i = 1; i <= 6; i++) (function (n) { var w = pipaSor(n + ". nyilatkozatot elolvastam és elfogadom" + (CFG.nyilUj === n ? " (új szöveg)" : "") + (CFG.nyilNev === n ? ", mint " + CFG.nevBenne : ""), "", function (p) { db += p.checked ? 1 : -1; }); app.append(w); })(i);
    app.append(h("div", { id: "ell", txt: "Biztonsági ellenőrzés (utánzat)" }), tovabb(function () { if (db >= (CFG.nyilKell || 6)) lapB(); }));
  }
  function lapB() {
    app.textContent = ""; var ala = h("div"), kesz = false;
    app.append(h("div", {}, [h("div", { cls: "csempe" }, [h("div", { txt: "KGFB", onclick: function () { if (kesz) return; kesz = true; setTimeout(rajz, ms(150)); } })]), h("div", { cls: "csempe" }, [h("div", { txt: "CASCO", onclick: function () { window.__TILOS = "casco"; } })])]), ala);
    function rajz() {
      var K = "Évfordulós átkötés céljából szeretne KGFB kalkulációt készíteni?", q = h("div"), dat = h("div");
      var utana = function () { if (A[K] !== "Igen" || dat.children.length) return; dat.append(h("h3", { txt: "Mikor esedékes az évforduló?" }), h("div", {}, [mezo(["", "x", null, null, null, 0, "Mikor esedékes az évforduló?"], function (n) { var d = A[n] && Date.parse(A[n].replace(/\.$/, "").replace(/\./g, "-")); if (d && d - Date.now() > 55 * 864e5 && !ala.querySelector(".tavol")) ala.append(h("div", { cls: "tavol" }, [h("p", { txt: "Jelenleg évfordulós átkötésre nincs lehetősége, arra kizárólag a biztosítási évfordulót megelőző 55 napon belül van." }), h("div", { cls: "v-input v-input--checkbox" }, [h("input", { type: "checkbox" })])])); })])); };
      if (CFG.evf === "select") q.append(mezo([K, "s", IN], utana)); else q.append(h("h3", { txt: K }), h("div", {}, IN.map(function (x) { return h("button", { type: "button", txt: x, onclick: function () { A[K] = x; utana(); } }); })));
      var telo = mezo(["Telefonszám", "x"], function () {}); telo.querySelector("input").before(h("span", { txt: "+36" }));
      ala.append(q, dat, telo, mezo(["E-mail", "x"], function () {}), mezo(["E-mail megerősítés", "x"], function () {}), tovabb(function () { if (A[K] === "Igen" && A["Mikor esedékes az évforduló?"] && /^\d{9}$/.test(A["Telefonszám"]) && A["E-mail"] && A["E-mail"] === A["E-mail megerősítés"]) lapC(); }));
    }
  }
  function lapC() {
    [].forEach.call(app.querySelectorAll("button"), function (b) { if (b.textContent === "Tovább") b.remove(); }); for (var k in (CFG.elore || {})) A[k] = CFG.elore[k]; A["Előzményszerződés évfordulója"] = A["Mikor esedékes az évforduló?"] || "2027.03.01.";   // a B lépés fölötte ott marad
    var t = h("div"), l = CFG.ismeretlen ? C.concat([[CFG.ismeretlen + (CFG.csillag ? " *" : ""), "x"]]) : C, jo = urlap(l, t); app.append(h("h2", { txt: "Jármű és ügyfél adatai" }), t, tovabb(function () { if (jo()) bz("C", function () { location.hash = UN("Dijak"); })(); }));
  }
  /* mentés: a díjaknál közvetlen, az ajánlati lapnál előbb egy kötelező nyilatkozat; a „Mentés sikeres” ablak Rendben gombja menti ténylegesen */
  window.__mentes = { gomb: 0, rendben: 0, elfogad: 0 };
  function dlg(cim, gy) { if (VF) { var z = function () { v.a.props.value = false; setTimeout(function () { v.$destroy(); }, 1500); }, v = vu("v-dialog", { props: { value: true, persistent: true }, attrs: {}, on: {} }, function (c) { return [c("v-card", [c("v-card-title", cim), c("div", { ref: "t" })])]; }); app.append(v.$el); (function be() { var t = v.$refs.t; if (t) gy(z).forEach(function (x) { t.append(x); }); else setTimeout(be, 20); })(); return { remove: z }; } var d = h("div", { cls: "v-dialog v-dialog--active", role: "dialog" }, [h("div", { cls: "v-card__title", txt: cim })].concat(gy(function () { d.remove(); }))); document.body.append(d); return d; }
  function gomb(sz, f, o) { return h("button", Object.assign({ type: "button", txt: sz, onclick: f }, o)); }
  function mentesKesz() { if (CFG.mentes === "nema") return; if (CFG.mentes !== "ablak") { var tst = h("div", { cls: "vue-notification-wrapper" }, [h("div", { txt: CFG.mentes === "hiba" ? "Adatok mentése sikertelen!" : "Mentés sikeres! Adatok mentése sikeresen megtörtént!" })]); document.body.append(tst); setTimeout(function () { tst.remove(); }, 4000); return; } dlg("Mentés sikeres", function (zarj) { return [h("p", { txt: "A folytatáshoz szükséges linket elküldtük a proba@example.test címre." }), gomb("Rendben", function () { window.__mentes.rendben++; zarj(); })]; }); }
  function mentoGomb(lap) { return gomb("Később folytatom", function () {
    window.__mentes.gomb++; if (lap === "D" || CFG.mentes !== "ablak") return setTimeout(bz("M", mentesKesz), ms(300));
    setTimeout(function () { dlg("Nyilatkozat", function (zarj) { var p = h("input", { type: "checkbox", required: "" }); return [h("div", { cls: "v-input v-input--checkbox" }, [p, h("label", { txt: "Hozzájárulok az adataim tárolásához" })]), gomb("Mégse", zarj), gomb("Elfogadom", function () { if (!p.checked) return; window.__mentes.elfogad++; zarj(); setTimeout(mentesKesz, ms(300)); })]; }); }, ms(150));
  }); }
  function lapD() {
    app.textContent = ""; app.append(h("p", { txt: "Díjak számítása…" }));
    setTimeout(function () {
      /* díjcsempék: a biztosító logó; Kiválasztom után a gomb „Kiválasztva”, jobb lent megjelenik a „Választott biztosítások” doboz a Megkötöm gombbal */
      app.textContent = ""; var DL = Object.assign({ logo: ["genertel.png", "uniqa.png"], nev: ["Genertel", "UNIQA"], dij: ["45 000", "52 500"] }, CFG.dijlap || {}), evf = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(A["Mikor esedékes az évforduló?"] || "2027.03.01.");
      A["KGFB szerződés kezdete"] = new Date(Date.UTC(+evf[1], evf[2] - 1, +evf[3] + 1)).toISOString().slice(0, 10).replace(/-/g, ".") + "."; app.append(mezo(["KGFB szerződés kezdete", "d"], function () {}));
      [0, 1].forEach(function (n) {
        var kg = gomb("Kiválasztom", function () {
          [].forEach.call(app.querySelectorAll(".dijcs > button"), function (x) { x.textContent = "Kiválasztom"; }); kg.textContent = "Kiválasztva"; window.__valasztott = (window.__valasztott || []).concat(DL.nev[n]); var r = document.querySelector(".doboz"); if (r) r.remove();
          document.body.append(h("div", { cls: "doboz" }, [h("div", { txt: "Választott biztosítások" }), h("div", {}, [h("span", { txt: "KGFB: " }), h("span", { txt: DL.nev[n] + " " }), h("span", { txt: (CFG.dobozdij || DL.dij[n]) + " Ft/év" })]), h("button", { type: "button", cls: "lebeg", txt: "MEGKÖTÖM", onclick: ablak })]));
        });
        app.append(h("div", { cls: "dijcs" }, [h("div", {}, [h("img", { alt: "", title: "", src: "/ovb-kgfb-casco/biztosito/" + DL.logo[n], style: "width:80px;height:20px" })]), h("div", {}, [h("div", { txt: DL.dij[n].split(" ")[0] }), h("div", { txt: DL.dij[n].split(" ")[1] + " Ft" }), h("div", { txt: "/ év" })]), kg, h("small", { txt: "(" + DL.dij[n] + " Ft / év )" })]));
      });
      if (CFG.dijkeses) { var pr = h("div", { cls: "v-progress-linear", style: "height:4px;background:#999" }); app.append(pr); setTimeout(function () { pr.remove(); app.append(h("b", { txt: "50 000 Ft / év" }), h("button", { type: "button", txt: "Kiválasztom" })); window.__dijkesz = 1; }, CFG.dijkeses); }
      app.append(mentoGomb("D"));
      if (CFG.bonuszUtan) app.append(h("div", {}, [h("span", { txt: "Bónusz besorolás" }), h("div", { txt: "évforduló után:" }), h("b", { txt: CFG.bonuszUtan })]));
      /* késő ablakok: { mikor, mi: "assz" | "tolt" | "ism", meddig } */
      if (CFG.keso) setTimeout(function () { var K_ = CFG.keso; window.__keso = 1; if (K_.mi === "assz") { CFG.asszMarad = 1; return ablak(); } if (K_.mi === "tolt") { var t = h("div", { cls: "v-dialog v-dialog--active", role: "dialog" }, [h("div", { cls: "v-progress-circular", style: "width:30px;height:30px", txt: "" }), h("p", { txt: "Kis türelmet…" })]); document.body.append(t); return setTimeout(function () { t.remove(); window.__keso = 2; }, K_.meddig); } dlg(K_.cim, function (z) { return [h("p", { txt: "Valami közlendő" }), gomb("Rendben", function () { window.__keso = 2; z(); })]; }); }, CFG.keso.mikor);
    }, ms(300));
  }
  function ablak() {
    var arak = CFG.arak || ["12 990", "16 990", "19 990"], d = h("div", VF ? {} : { cls: "v-dialog v-dialog--active" }), v = {}, ab = d;
    if (!VF) d.append(h("h2", { txt: "Gépjármű asszisztencia" })); d.append(h("p", { txt: "MAPFRE" }));
    ["Regionális csomag", "Prémium csomag", "Prémium Plusz csomag"].forEach(function (n, i) { d.append(h("div", { cls: "v-card" }, [h("div", { txt: n }), h("div", { txt: arak[i] + "\u00a0Ft / év" }), h("ul", {}, [h("li", { txt: "Kitalált szolgáltatás" })]), pipaSor("Kiválasztom", "", function (p) { v[n] = p.checked; })])); });
    var ki = function (g) { return function () { window.__assz = { gomb: g, csomag: Object.keys(v).filter(function (k) { return v[k]; }) }; ab.remove(); var db = document.querySelector(".doboz"); if (db) db.remove(); if (CFG.asszMarad) return; setTimeout(function () { if (CFG.atmE) return atmenet(CFG.atmE, "#/AjanlatAdatok/teszt1/0"); location.hash = CFG.ismeretlenUt || (/dijak\/([^\/]+)/i.exec(location.hash) ? "#/" + (CFG.kis ? "ajanlatadatok" : "AjanlatAdatok") + "/" + /dijak\/([^\/]+)/i.exec(location.hash)[1] + "/0" : UN("AjanlatAdatok")); }, ms(200)); }; };
    d.append(h("button", { type: "button", txt: "NEM KÖTÖM MEG", onclick: ki("nem") }), h("button", { type: "button", txt: "MEGKÖTÖM", onclick: ki("igen") })); if (VF) ab = dlg("Gépjármű asszisztencia", function () { return [d]; }); else document.body.append(d);
  }
  /* Ajánlati adatok: a mezők megjelennek, kicsit később az egész lap eltűnik (csontváz, gomb sincs), és ÜRESEN újraépül; ami addig bekerült, elveszett. CFG.ujra: [mikor tűnik el, meddig nincs] ms */
  function lapE() {
    A["Név"] = A["Neve"] || "Próba Péter"; A["Rendszám"] = A["Rendszám"] || "AAAA001"; A["Irányítószám"] = A["Irányítószám"] || "9999"; A["Város"] = A["Település"] || "Mintaváros"; A["Aktuálisan üzemeltett gépjármű rendszáma"] = A["Rendszám"];
    var ment = Object.assign({}, A), itt = location.hash, U = CFG.ujra || [700, 400]; window.__ujra = 0;
    function rajz() { zar(); app.textContent = ""; var t = h("div"), jo = urlap(E, t); app.append(h("h2", { txt: "Ajánlat adatai" }), h("button", { type: "button", txt: "Ajánlatot teszek", onclick: function () { window.__TILOS = "ajanlat"; } }), t, mentoGomb("E"), tovabb(function () { if (jo()) bz("E", function () { location.hash = UN("Nyilatkozatok"); })(); })); }
    rajz(); setTimeout(function () {
      if (location.hash !== itt || window.__ujra) return; zar(); app.textContent = ""; app.append(h("div", { cls: "csontvaz", txt: "" })); E.forEach(function (d) { if (ment[d[0]] === undefined) delete A[d[0]]; else A[d[0]] = ment[d[0]]; });
      setTimeout(function () { if (location.hash !== itt) return; window.__ujra = 1; rajz(); }, ms(U[1]));
    }, ms(U[0]));
  }
  /* Nyilatkozatok: csak a tanácsadó, a tarifa azonosítója és a nyilatkozatok; nevet, rendszámot, biztosítót, díjat nem ír ki. __ajanlat = hányszor nyomták meg, __ajg = valódi kattintás volt-e */
  window.__ajanlat = 0; window.__ajg = [];
  function lapF() {
    var UTT = (/^#\/\w+\/([^\/]+)/.exec(location.hash) || [])[1], F = window.__F = Object.assign({ kiirt: UTT, sorok: [], eredmeny: "ok" }, CFG.veg || {}); app.textContent = "";
    app.append(h("div", {}, [h("p", { txt: "Tanácsadó: Próba Tanácsadó" }), h("p", { txt: "Specialista: -" }), F.kiirt ? h("p", { id: "tarifa", txt: "Tarifa azonosító: 987654 / " + F.kiirt }) : null]), h("div", {}, F.sorok.map(function (x) { return h("p", { txt: x[0] + ": " + x[1] }); })), h("h3", { txt: F.jeloletlen ? "Elfogadandó" : "Kötelezően elfogadandó nyilatkozatok" }), h("div", { cls: "v-input v-input--checkbox" }, [h("input", { type: "checkbox", id: "mind" }), h("label", { txt: "Minden kötelező nyilatkozat elfogadása" })]));
    for (var i = 0; i < 3; i++) app.append(pipaSor((F.szovegek || [])[i] || "Nyilatkozat " + (i + 1), "ny" + i, F.zar ? allit : function () {}));
    function allit() { document.getElementById("ajg").disabled = !F.zar.every(function (n) { return document.getElementById("ny" + n).checked; }); }
    app.append(h("h3", { txt: F.jeloletlen ? "Egyéb" : "Egyéb nyilatkozatok" }), h("div", { cls: "v-input v-input--checkbox" }, [h("input", { type: "checkbox", id: "nyv" }), h("label", { txt: "Hírlevelet kérek" })]));
    app.append(gomb("Ajánlatot teszek", function (e) {
      window.__ajanlat++; window.__ajg.push(e.isTrusted); if (!(F.zar || [0, 1, 2]).every(function (n) { return document.getElementById("ny" + n).checked; })) window.__TILOS = "pipa nélkül";
      setTimeout(bz("F", function () { var t = { ok: "Köszönjük! Az ajánlatot sikeresen elküldtük a biztosítónak.", kod: "Írja be az e-mailben kapott megerősítő kódot", hiba: "Sikertelen művelet, hiba történt.", ures: "Kérjük, várjon." }[F.eredmeny]; if (t) app.append(h("div", { cls: "v-alert", txt: t }, F.eredmeny === "kod" ? [h("input", { type: "text", id: "kodmezo" })] : [])); }), ms(500));
    }, Object.assign({ id: "ajg" }, F.zar ? { disabled: "" } : {})), gomb("TOVÁBB", function () { window.__TILOS = "tovább"; }));
  }
  /* évfordulós link: B lépés zárolva, C előre kitöltve; üres: megszűnés oka, műszaki, titulus (+ amit a teszt kér) */
  function lapL() {
    var K = "Mikor esedékes az évforduló?", EV = { "Tulajdonszerzés dátuma": "2018.04.02.", "Rendszám": "AAAA001", "Jármű fajta": "Személygépkocsi (M1)", "Gyártmány": "Opel (D)", "Típus": "Astra", "Hengerűrtartalom": "1598", "Teljesítmény": "85", "Saját tömeg": "1300", "Megengedett össztömeg": "1850", "Szállítható személyek száma": "5", "Gyártási év": "2015", "Üzemanyag": "Benzin", "Jobbkormányos": "Nem", "Mo-n lett először forgalomba helyezve?": "Igen", "Mo-i forgalombahelyezés dátuma": "2015.06.10.", "Használat módja": "Általános / Saját használat", "Végez futártevékenységet?": "Nem", "Használat helye": "Csak Magyarországon", "Rendszeresen közlekedik munkahelyére a fenti gépjárművel?": "Nem", "Járművet vezető személyek száma": "1 fő", "Legfiatalabb vezető születési éve": "1980",
      "Megadja-e kmóra állását a biztosítónak?": "Igen", "Finanszírozott a jármű?": "Nem", "Megegyezik az üzembentartó és a tulajdonos?": "Igen", "A biztosítás üzembentartója": "Férfi", "Az Ön foglalkozása, tevékenysége": "Egyéb", "Születési ideje": "1980.05.06.", "Neve": "Tavalyi Név", "Irányítószám": "9999", "Település": "Mintaváros", "Mióta üzembentartója a gépjárműnek": "2018", "Rendelkezik jogosítvánnyal": "Igen", "Első jogosítvány megszerzésének a dátuma": "1999.07.08.", "B kategóriás jogosítvány megszerzésének a dátuma": "1999.07.08.", "Az Ön házastársa közszolgálati dolgozó?": "Nem", "Ön vagy közeli hozzátartozója polgárőr-e?": "Nem", "Ön nyugdíjas?": "Nem", "Ön mozgáskorlátozott?": "Nem", "Rendelkezik Ön lakásbiztosítási szerződéssel?": "(Nincs lakásbiztosításom, vagy nem szeretném megadni)", "Melyik biztosítónál van casco biztosítása gépjárművére?": "(Nincs CASCO biztosításom)", "Aktuális KGFB bónusz fokozata": "B10", "Melyik évben érte el a B10 besorolását?": "2012", "Aktuális KGFB szerződésének biztosítója": "Groupama Biztosító Zrt.", "Évszaknak megfelelő gumiabroncs használata": "Igen",
      "Aktuális KGFB szerződésének kötvényszáma": "TAVALYI-1", "Aktuális KGFB szerződésének kezdete": "2021", "A szerződőnek van nemzetközi fuvarozási engedélye?": "Nem", "Fentin kívül üzemeltetett gépjárművek száma": "0 db", "Folyamatos, max 180 nap megszakítású KGFB szerződés kezdete": SAV[5], "Az elmúlt 1 évben rendelkezett legalább 9 hónapig KGFB biztosítással?": "Rendelkeztem", "Külföldi használat az előző bizt.időszak első 270 napjában": "0-30 nap", "Adott gpj-re elmúlt 1 évben szűnt meg KGFB szerződése díjnemfizetéssel?": "Nem", "Okozott-e kárt?": "Nem okoztam" };
    Object.assign(EV, CFG.link || {}); window.__EV = EV; app.textContent = ""; app.append(h("p", { txt: "Tanácsadó: Próba Tanácsadó, 000001" }));
    function rajz() {
      app.querySelectorAll(".resz").forEach(function (x) { x.remove(); }); var fel = h("div", { cls: "resz" }), t = h("div"), z = function (n, v) { A[n] = v; var m = mezo([n, "d"], function () {}); return m; };
      fel.append(h("h3", { txt: K }), h("div", {}, [mezo(["", "d", null, null, null, 0, K], function () {})]), z("Telefonszám", "201234567"), z("E-mail", "proba@example.test"), z("E-mail megerősítés", "proba@example.test"));
      if (CFG.nyil) { fel.append(h("div", { cls: "v-input v-input--checkbox" }, [h("input", { type: "checkbox" }), h("label", { txt: "A nyilatkozatot elolvastam" })])); }
      var jo = urlap(C, t); app.append(h("div", { cls: "resz" }, [fel, h("h2", { txt: "Jármű és ügyfél adatai" }), t, tovabb(function () { if (jo()) bz("C", function () { location.hash = UN("Dijak"); })(); })]));
    }
    if (CFG.keses) { rajz(); setTimeout(function () { Object.assign(A, EV); rajz(); }, CFG.keses); } else { Object.assign(A, EV); rajz(); }
  }
  /* átmeneti, tokenszerű cím induláskor (atm) vagy a díjak és az ajánlati lap között (atmE): { ms, hash } */
  function atmenet(o, cel) { app.textContent = ""; history.replaceState(null, "", o.hash || "#token=eyJ0ZXN0IjoxMjM0NTY3ODkw.TITKOSRESZ99"); setTimeout(function () { location.hash = cel; }, o.ms); }
  function ut() { zar(); var u = ((/^#\/([A-Za-z]+)/.exec(location.hash) || [])[1] || "").toLowerCase(); ({ alapadatok: location.hostname === "ovb.biztositasbazis.net" ? lapL : lapA, dijak: lapD, ajanlatadatok: lapE, nyilatkozatok: lapF }[u] || function () { app.textContent = "Valami egészen más."; })(); }
  addEventListener("hashchange", ut);
  if (CFG.atm) { atmenet(CFG.atm, "#/AlapAdatok/111/222?token=TITKOSRESZ99"); } else setTimeout(function () { if (/^#\/\w/.test(location.hash)) ut(); else location.hash = "#/Alapadatok"; }, ms(100));
})();
