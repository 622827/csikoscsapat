/* Az EGYETLEN hely, ahonnan a bővítmény kattint. Tételes engedély: útvonal + cél + pontos felirat. A tiltás mindig erősebb.
   Nyilatkozatot, megerősítést, biztonsági ellenőrzést, „Ajánlatot teszek” gombot a kattint() nem tud megnyomni; a Nyilatkozatok és az Ajanlat útvonalon semmit.
   Külön, szűk ajtók: mentes(), mentesRendben(), veglegesit() laponként egyszer; kivalaszt(), megkot() egy döntésre egyszer, pontos biztosító + díj egyezéssel; pipal(), vegsoPipal() csak a csikoscsapat.hu-n jóváhagyott, betűre azonos szövegű nyilatkozathoz.
   „Biztonsági ellenőrzés” ablaknál egyik sem működik, semmilyen beállítással. */
var KGFB_VED = (function () {
  "use strict";
  var TILTOTT = /aj[áa]nlatot\s+tesz|meger[őo]s[íi]t|[öo]sszes nyilatkozat|k[öo]telez[őo] nyilatkozat|elfogad/i;
  var PORTAL = location.origin === KGFB.LINK_HOST && location.pathname === KGFB.PORTAL_UT, LINKMOD = location.origin === KGFB.LINK_HOST;
  var ENGEDETT = PORTAL ? { Azonositas: ["azonosito"] } : LINKMOD ? { Alapadatok: ["tovabb", "mezo", "opcio", "megnez", "pipa"], Dijak: ["assz_jelol", "assz_gomb"], AjanlatAdatok: ["tovabb", "mezo", "opcio", "megnez", "pipa"] } : { Alapadatok: ["tovabb", "csempe", "igennem", "mezo", "opcio", "megnez", "pipa"], Dijak: ["assz_jelol", "assz_gomb"], AjanlatAdatok: ["tovabb", "mezo", "opcio", "megnez", "pipa"] };
  var ASSZ_CIM = /g[ée]pj[áa]rm[űu] asszisztencia/i, KERDES = KGFB.TERKEP.evfordulos.cel[0].c;
  var FELIRATOK = {}, PIPAK = {};
  function norm(s) { return KGFB.szoveg(s).replace(/[\s*:?]+$/, "").toLowerCase(); }
  KGFB.MEZOK.forEach(function (m) { m.cel.forEach(function (c) { [c.c].concat(c.alt || []).forEach(function (f) { (m.tipus === "pipa" ? PIPAK : FELIRATOK)[norm(f)] = c.l; }); }); });

  /* Mezők, amelyekről az ember a csikoscsapat.hu-n kifejezetten döntött (ismeretlen kérdés, felülírás). Tiltott feliratú soha nem kerülhet bele. */
  var ENGEDVE = {}; function emberValasz(felirat) { var n = norm(felirat); if (n && !TILTOTT.test(n)) ENGEDVE[n] = 1; }
  /* Várakozás a lap időzítőitől függetlenül: háttérben lévő lapon a böngésző percekre lassítja a setTimeoutot, ezért ilyenkor a háttérfolyamat mér */
  function alszik(ms) { return new Promise(function (r) { setTimeout(r, ms); if (document.hidden) try { chrome.runtime.sendMessage({ t: "alszik", ms: ms }).then(r, function () {}); } catch (e) { /* marad a saját időzítő */ } }); }
  /* Fókusz és elengedés. Ha a lap nincs elöl, a böngésző átállítja az aktív elemet, de a focus / blur eseményt nem küldi el, pedig a számoló mezői ebből tudják, mikor írtak beléjük (Vuetify: change csak blurre). Ilyenkor az eseményt pótoljuk; ha megjött, nem duplázzuk. */
  function fokusz(b, be) {
    var jott = false, n = be ? "focus" : "blur", jel = function () { jott = true; }, volt = document.activeElement === b; b.addEventListener(n, jel, { capture: true, once: true }); b[n](); b.removeEventListener(n, jel, { capture: true });
    if (!jott && volt !== be) { b.dispatchEvent(new FocusEvent(n)); b.dispatchEvent(new FocusEvent(be ? "focusin" : "focusout", { bubbles: true })); }
  }
  /* Ismeretlen útvonal neve a panelre: csak egy legfeljebb 20 betűs szó, és csak ha önmagában áll. Szám, lekérdezés, tokenszerű darab soha nem jelenik meg. */
  function utNev() { var m = /^#\/?([A-Za-z]{1,20})(?=[\/?=&]|$)/.exec(location.hash || ""); return m ? m[1] : ""; }
  /* A lap neve a mi írásmódunkkal. A számoló útválasztója a kis- és nagybetűt nem különbözteti meg (az évfordulós úton „#/AlapAdatok” áll), ezért mi sem. Minden útvonal-vizsgálat ezen megy át; az ismeretlen név változatlan. */
  var UTAK = {}; ["Alapadatok", "Dijak", "AjanlatAdatok", "Nyilatkozatok", "Ajanlat", "Azonositas"].forEach(function (n) { UTAK[n.toLowerCase()] = n; });
  function utvonal() { var m = /^#\/?([A-Za-z]*)/.exec(location.hash || ""), n = m ? m[1] : "", k = n.toLowerCase(); return Object.prototype.hasOwnProperty.call(UTAK, k) ? UTAK[k] : n; }
  /* a tarifa azonosítója a címből: #/Dijak/<azonosító>/0 */
  function tid() { var m = /^#\/[A-Za-z]+\/([^\/?#\s]{1,80})(?:[\/?]|$)/.exec(location.hash || ""); return m ? m[1] : ""; }
  /* A megnyitott cím a megadott link-e: betűre azonos, csak a lap nevének írásmódja térhet el */
  function azonosCim(cim) { function k(s) { return String(s).replace(/#\/[A-Za-z]+/, function (x) { return x.toLowerCase(); }); } return !!cim && k(location.href) === k(cim); }
  function lathato(el) { if (!el || !el.isConnected) return false; var r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; }
  function txt(el) { return KGFB.szoveg(el ? (el.innerText != null ? el.innerText : el.textContent) : ""); }
  function felirat(vinput) { var l = vinput && vinput.querySelector("label"); return norm(l ? l.textContent : ""); }
  /* látható jelölőnégyzet, amelyet nem ismerünk = nyilatkozat: csak ember dönthet róla */
  function idegenPipak() {
    return [].slice.call(document.querySelectorAll("input[type=checkbox], [role=checkbox]")).filter(function (x) {
      var v = x.closest(".v-input"); if (!lathato(v || x) || x.closest(".v-menu__content, .v-select")) return false;
      return !PIPAK[felirat(v)];
    });
  }
  /* az azonosító lap: pontosan egy „Azonosító kód” jelszómező és pontosan egy „Tovább” gomb; különben null */
  function azonositoLap() {
    var j = [].slice.call(document.querySelectorAll("input[type=password]")).filter(lathato), g = [].slice.call(document.querySelectorAll("button, input[type=submit]")).filter(function (b) { return lathato(b) && norm(b.tagName === "INPUT" ? b.value : txt(b)) === "tovább"; });
    function nev(b) { var v = b.closest(".v-input"); return felirat(v) || norm(b.labels && b.labels[0] ? b.labels[0].textContent : b.getAttribute("aria-label") || b.placeholder); }
    return { mezok: j.length, gombok: g.length, jo: j.length === 1 && g.length === 1 && nev(j[0]) === "azonosító kód", mezo: j[0], gomb: g[0] };
  }
  /* ---- meddig mehet: egyszer állítható be, 0 = még semeddig ---- */
  var FOKOZAT = 0, mentve = false, rendben = false, veglegesitve = false;
  function fokozat(n) { if (!FOKOZAT && KGFB.FOKOZATOK.indexOf(n) >= 0) FOKOZAT = n; return FOKOZAT; }
  function gombok(szoveg) { return PORTAL ? [] : [].slice.call(document.querySelectorAll("button, [role=button], input[type=submit], input[type=button]")).filter(function (b) { return lathato(b) && !b.closest("kgfb-panel") && norm(b.tagName === "INPUT" ? b.value : txt(b)) === szoveg; }); }
  function el_(b) { return !!b && b.tagName === "BUTTON" && !b.disabled && b.getAttribute("aria-disabled") !== "true" && !b.classList.contains("v-btn--disabled"); }
  function ablakok() { return [].slice.call(document.querySelectorAll(".v-dialog--active, [role=dialog]")).filter(function (d) { return lathato(d) && !d.closest("kgfb-panel") && !d.parentElement.closest(".v-dialog--active, [role=dialog]"); }); }
  /* az ablak címe: a címsora, ennek híján az első látható szövege */
  function ablakCim(d) {
    var c = [].slice.call(d.querySelectorAll(".v-card__title, .v-toolbar__title, .headline, h1, h2, h3")).filter(lathato)[0]; if (c) return txt(c);
    var l = [].slice.call(d.querySelectorAll("*")).filter(function (x) { return !x.children.length && lathato(x) && txt(x); })[0]; return txt(l);
  }
  /* a legfelső nyitott ablak címe kiírásra: röviden, és csak ha ügyféladat nincs benne */
  function ablakNev(ertekek) { var a = ablakok().pop(), c = a ? ablakCim(a).slice(0, 80) : ""; return c && !KGFB.szemelyes(c, ertekek || []) ? c : ""; }
  function ablak(cim) { var j = ablakok().filter(function (d) { return ablakCim(d) === cim; }); return j.length === 1 ? j[0] : null; }

  /* A számoló „Biztonsági ellenőrzés” ablaka (robotszűrő). Ott SOHA nem kattintunk, amíg nyitva van, máshol sem: a gombja mindig az emberé. A belső szövege változhat, ezért csak a címét keressük. */
  function biztonsagi() {
    var re = /biztons[áa]gi ellen[őo]rz[ée]s/i, d = ablakok().filter(function (x) { return re.test(txt(x)); })[0]; if (d) return d;
    var g = [].slice.call(document.querySelectorAll("button, [role=button]")).filter(function (b) { return !b.closest("kgfb-panel") && norm(txt(b)) === "mégse" && lathato(b); });   // ha más fajta ablak lenne: a Mégse gomb felől
    for (var i = 0; i < g.length; i++) for (var p = g[i].parentElement, n = 0; p && p !== document.body && n < 7; n++, p = p.parentElement) if (re.test(txt(p))) return p;
    return null;
  }
  /* Óra a várakozásokhoz: amíg a biztonsági ablak nyitva van, áll */
  var fagyott = 0, fagyKezd = 0;
  function ido() { var most = Date.now(); if (biztonsagi()) { if (!fagyKezd) fagyKezd = most; return fagyKezd - fagyott; } if (fagyKezd) { fagyott += most - fagyKezd; fagyKezd = 0; } return most - fagyott; }
  var BIZT = { mod: "var", cim: "Biztonsági ellenőrzés", szoveg: "Nyomd meg a Tovább gombot a középső ablakban. Utána magamtól folytatom." };

  /* „Később folytatom”: 1. fokozat a Dijak, 2. fokozat az AjanlatAdatok lapon. Vissza: "" = megnyomta, különben az ok, amiért nem */
  function mentesGomb() { var g = gombok("később folytatom"); return g.length === 1 && el_(g[0]) ? g[0] : null; }
  function mentes(b) {
    var ok = mentve ? "már megnyomta" : utvonal() !== { 1: "Dijak", 2: "AjanlatAdatok" }[FOKOZAT] ? "ezen a lapon nem engedett" : ablakok().length ? "ablak van nyitva" : !b || mentesGomb() !== b ? "nem egyértelmű a gomb" : "";
    if (!ok) { mentve = true; b.click(); } return ok;
  }
  function mentesRendbenGomb() { var d = ablak("Mentés sikeres"), g = d ? [].slice.call(d.querySelectorAll("button")).filter(function (b) { return lathato(b) && norm(txt(b)) === "rendben"; }) : []; return g.length === 1 && el_(g[0]) ? g[0] : null; }
  function mentesRendben(b) { var ok = biztonsagi() ? "biztonsági ellenőrzés van nyitva" : !mentve ? "nem mentettünk" : rendben ? "már megnyomta" : !b || mentesRendbenGomb() !== b ? "nem a Mentés sikeres ablak" : ""; if (!ok) { rendben = true; b.click(); } return ok; }

  /* ---- nyilatkozatok ----
     A lista csak olvasás. Kötelező: amit a lap annak jelöl (required, *, „Kötelező …” címsor alatt áll); ha a lap egyiket sem jelöli, kell = null: nem tudjuk, egyenként ember dönt. A „mindet elfogadom” kapcsoló nem nyilatkozat, azt soha nem használjuk. */
  function nyilLista() {
    var fej = "", ki = [], jelolt = false;
    [].forEach.call(document.body.querySelectorAll("*"), function (x) {
      if (x.closest("kgfb-panel, .v-dialog, [role=dialog], .v-menu__content, .v-select")) return;
      if (!x.children.length && !x.closest("label, button") && /nyilatkozat|hozz[áa]j[áa]rul/i.test(x.textContent) && x.textContent.length < 90 && lathato(x)) fej = KGFB.szoveg(x.textContent);
      if (!x.matches("input[type=checkbox], [role=checkbox]:not(input)")) return; var v = x.closest(".v-input") || x.closest("label") || x; if (!lathato(v)) return; if (x.tagName !== "INPUT" && x.querySelector("input[type=checkbox]")) return;
      if (PIPAK[felirat(x.closest(".v-input"))]) return;   // ténykérdés (pl. gyermek), nem nyilatkozat
      var l = v.querySelector("label") || (x.labels && x.labels[0]) || v, sz = txt(l) || txt(v); if (/^(minden|[öo]sszes)( k[öo]telez[őo])? nyilatkozat/i.test(sz)) return;
      var k = x.required || x.getAttribute("aria-required") === "true" || /\*\s*$/.test(sz) || /^k[öo]telez[őo]/i.test(fej); if (k) jelolt = true;
      ki.push({ szoveg: sz, kell: k, be: x.tagName === "INPUT" ? x.checked : x.getAttribute("aria-checked") === "true", el: x });
    });
    if (!jelolt) ki.forEach(function (p) { p.kell = null; }); return ki;
  }
  function radioNyitva() { return [].slice.call(document.querySelectorAll("[role=radiogroup]")).filter(lathato).some(function (g) { return !g.querySelector("input:checked, [aria-checked=true]"); }); }
  /* a csikoscsapat.hu-n jóváhagyott, illetve a választhatók közül nem kért szövegek (betűre) */
  var JOVA = new Set(), NEMKELL = new Set();
  function jovahagyott(l) { (l || []).forEach(function (s) { if (s && s.length > 4) { JOVA.add(s); NEMKELL.delete(s); } }); }
  function nemKert(l) { (l || []).forEach(function (s) { if (s && !JOVA.has(s)) NEMKELL.add(s); }); }
  /* A számoló nem enged tovább, és van „nem”-mel megválaszolt, de nem választhatónak jelölt nyilatkozat: arról újra kérdezni kell. Vissza: volt-e ilyen */
  function nemetUjra() { var l = nyilLista().filter(function (p) { return p.kell !== false && !p.be && NEMKELL.has(p.szoveg); }); l.forEach(function (p) { NEMKELL.delete(p.szoveg); }); return l.length > 0; }
  /* amiről még nem döntött ember */
  function nyilIsmeretlen() { return nyilLista().filter(function (p) { return !JOVA.has(p.szoveg) && !(NEMKELL.has(p.szoveg) && !KGFB.nyilMagatol(p)); }); }
  /* minden jelölőnégyzet rendben van-e a továbblépéshez: a jóváhagyott be, a nem kért ki, és olyan sincs, amelyet ne tudnánk elolvasni */
  function nyilRendben() { var l = nyilLista(); return idegenPipak().every(function (x) { return l.some(function (p) { return p.el === x || p.el.contains(x) || x.contains(p.el); }) || /^(minden|[öo]sszes)( k[öo]telez[őo])? nyilatkozat/i.test(txt(x.closest(".v-input") || x.closest("label"))); }) && l.every(function (p) { return JOVA.has(p.szoveg) ? p.be : NEMKELL.has(p.szoveg) && !KGFB.nyilMagatol(p) && !p.be; }); }
  /* Egy jóváhagyott nyilatkozat bejelölése (a nem kért, de előre bejelölt kivétele). Vissza: "" = rendben, különben az ok */
  function pipal(el) {
    var p = nyilLista().filter(function (x) { return x.el === el; })[0], u = utvonal();
    var ok = u !== "Alapadatok" && u !== "AjanlatAdatok" ? "más a lap" : biztonsagi() || ablakok().length ? "ablak van nyitva" : !p ? "nem nyilatkozat" : JOVA.has(p.szoveg) ? "" : NEMKELL.has(p.szoveg) && !KGFB.nyilMagatol(p) && p.be ? "" : "nincs jóváhagyva"; if (ok) return ok;
    if (p.be !== JOVA.has(p.szoveg)) p.el.click(); return "";
  }
  /* A végső jóváhagyás nyilatkozatai. ctx.nyil: [{ szoveg, be }] a jóváhagyott sorrendben. Betűre ugyanannak a listának kell a lapon lennie. */
  function vegsoLista(ctx) { var l = nyilLista(); return l.length && ctx && Array.isArray(ctx.nyil) && ctx.nyil.length === l.length && l.every(function (p, i) { return p.szoveg === ctx.nyil[i].szoveg && (ctx.nyil[i].be || !KGFB.nyilMagatol(p)); }) ? l : null; }
  function vegsoJo(ctx) { return FOKOZAT !== 3 ? "nem 3. fokozat" : veglegesitve ? "már megnyomta" : !ctx || ctx.elhasznalt !== true ? "nincs jóváhagyás" : utvonal() !== "Nyilatkozatok" || !ctx.ut || location.hash !== ctx.ut ? "más a lap" : biztonsagi() || ablakok().length ? "ablak van nyitva" : ""; }
  function vegsoPipal(ctx) { var ok = vegsoJo(ctx), l = ok ? null : vegsoLista(ctx); if (ok) return ok; if (!l) return "más nyilatkozatok"; l.forEach(function (p, i) { if (p.be !== ctx.nyil[i].be) p.el.click(); }); return ""; }
  function vegsoKesz(ctx) { var l = vegsoLista(ctx); return !!l && l.every(function (p, i) { return p.be === ctx.nyil[i].be; }) && !radioNyitva(); }
  /* „Ajánlatot teszek”: pontosan egy látható, élő gomb a Nyilatkozatok lapon, különben null */
  function veglegesGomb() { var g = gombok("ajánlatot teszek"); return utvonal() === "Nyilatkozatok" && g.length === 1 && el_(g[0]) && g[0].getAttribute("aria-label") == null ? g[0] : null; }
  function veglegesVan() { return utvonal() === "Nyilatkozatok" && gombok("ajánlatot teszek").length === 1; }   // ott van, de a pipák előtt még lehet letiltva
  /* A végső gombnyomás. ctx: { ut: a jóváhagyott pontos útvonal, elhasznalt: true, ha a háttér a jóváhagyást MÁR elhasználta }. Vissza: "" = megnyomta (többé nem lehet), különben az ok, és nem nyúlt semmihez */
  function veglegesit(b, ctx) {
    var ok = vegsoJo(ctx) || (!vegsoKesz(ctx) ? "hiányzó nyilatkozat" : !b || veglegesGomb() !== b ? "nem egyértelmű a gomb" : "");
    if (!ok) { veglegesitve = true; b.click(); } return ok;
  }
  /* Biztosító választása: csak a csikoscsapat.hu-n megadott döntés (v: { biztosito, dij, sorszam }) szerint, egy döntésre egyszer. A név ÉS az éves díj most, a kattintás pillanatában olvasva egyezzen. */
  var FELHASZNALT = {};
  function dontesJo(v, mi) { return FOKOZAT < 2 ? "ebben a fokozatban nem" : utvonal() !== "Dijak" ? "más a lap" : biztonsagi() || ablakok().length ? "ablak van nyitva" : !v || !v.biztosito || !/^\d{4,7}$/.test(v.dij) || !v.sorszam ? "nincs döntés" : FELHASZNALT[mi + v.sorszam] ? "már megnyomta" : ""; }
  function egy(c, v) { return c.nevek.length === 1 && c.nevek[0] === v.biztosito && c.dijak.length === 1 && c.dijak[0] === v.dij; }
  function kivalaszt(v) {
    var ok = dontesJo(v, "k"); if (ok) return ok; var j = KGFB_DIJ.csempek().filter(function (c) { return egy(c, v); }); if (j.length !== 1) return "nem egyértelmű ajánlat"; if (j[0].kiv) return "";
    if (!el_(j[0].gomb) || norm(txt(j[0].gomb)) !== "kiválasztom") return "nem egyértelmű a gomb"; FELHASZNALT["k" + v.sorszam] = 1; j[0].gomb.click(); return "";
  }
  function megkot(v) {
    var ok = dontesJo(v, "m"); if (ok) return ok; var d = KGFB_DIJ.doboz(), kiv = KGFB_DIJ.csempek().filter(function (c) { return c.kiv; });
    if (!d || !el_(d.gomb) || !egy(d, v) || kiv.length !== 1 || !egy(kiv[0], v)) return "a doboz mást mutat"; FELHASZNALT["m" + v.sorszam] = 1; d.gomb.click(); return "";
  }
  function hiba(ok) { var e = new Error(ok); e.tiltott = true; return e; }

  function engedett(el, cel, ctx) {
    ctx = ctx || {};
    if (biztonsagi()) return "biztonsági ellenőrzés van nyitva";
    var u = utvonal(), g = el && el.closest ? el.closest("button, a, label, [role=button], [role=option], [role=checkbox]") : null, v = el && el.closest ? el.closest(".v-input") : null;
    if (!(el instanceof Element) || el.ownerDocument !== document || /^(IFRAME|A)$/.test(el.tagName)) return "nem kattintható elem";
    if (!Object.prototype.hasOwnProperty.call(ENGEDETT, u) || ENGEDETT[u].indexOf(cel) < 0) return "ezen a lapon nem engedett";
    var feliratok = [txt(el), txt(g), cel === "mezo" ? "" : txt(v), el.getAttribute("aria-label"), el.getAttribute("title"), el.value, g && g.getAttribute("aria-label"), g && g.getAttribute("title")];
    if (feliratok.some(function (s) { return s && TILTOTT.test(String(s)); })) return "tiltott felirat";
    if (!lathato(cel === "pipa" || cel === "assz_jelol" ? (v || el) : el) || el.disabled || (g && g.disabled) || (el.closest && el.closest("[aria-disabled=true]"))) return "nem látható vagy letiltott";
    if (cel === "azonosito") { var az = azonositoLap(); return !az.jo || az.gomb !== el ? "nem az azonosító lap" : !ctx.cim || KGFB.evLink(ctx.cim) === null || !azonosCim(ctx.cim) ? "nem a megadott link" : idegenPipak().length ? "nyilatkozat van a lapon" : ""; }
    if (cel === "tovabb" && u === "AjanlatAdatok" && FOKOZAT !== 3) return "ebben a fokozatban itt mentés jön";
    if (cel === "tovabb" && LINKMOD && u === "Alapadatok" && ctx.atnezve !== true) return "az átnézés még nem történt meg";
    if (cel === "tovabb") return el.tagName !== "BUTTON" || norm(txt(el)) !== "tovább" ? "nem a Tovább gomb" : !nyilRendben() ? "nyilatkozat van a lapon" : "";
    if (cel === "csempe") return txt(el) !== "KGFB" ? "nem a KGFB csempe" : idegenPipak().length ? "nyilatkozat van a lapon" : "";
    if (cel === "igennem") { var k = ctx.keret; return !k || !k.contains(el) || norm(txt(k)).indexOf(norm(KERDES)) < 0 || !/^(Igen|Nem)$/.test(txt(el)) || txt(el) !== ctx.ertek ? "nem az évforduló kérdése" : ""; }
    if (cel === "mezo") return !v || !v.classList.contains("v-select") || !el.classList.contains("v-input__slot") || !(FELIRATOK[felirat(v)] || ENGEDVE[felirat(v)] || (ctx.fejlec && (FELIRATOK[norm(ctx.fejlec)] || ENGEDVE[norm(ctx.fejlec)]))) ? "ismeretlen mező" : "";
    if (cel === "megnez") return !v || !v.classList.contains("v-select") || !el.classList.contains("v-input__slot") || TILTOTT.test(felirat(v) + " " + (ctx.fejlec || "")) ? "nem megnézhető mező" : "";   // a lista kinyitása, hogy a választékát meg tudjuk mutatni
    if (cel === "opcio") { var t = ctx.terv; return !el.classList.contains("v-list-item") || !el.closest(".menuable__content__active") || !t || !(FELIRATOK[norm(t.cel)] || ENGEDVE[norm(t.cel)]) || KGFB.valaszt(t, [txt(el)]) !== 0 ? "nem a keresett listaelem" : ""; }
    if (cel === "pipa") return !v || el.type !== "checkbox" || !PIPAK[felirat(v)] || (LINKMOD && !ENGEDVE[felirat(v)]) ? "nem engedett jelölőnégyzet" : "";   // az évfordulós úton csak kifejezett válaszra
    var ablak = el.closest(".v-dialog--active, [role=dialog]");
    if (!ablak || !ASSZ_CIM.test(txt(ablak))) return "nem az asszisztencia ablaka";
    if (cel === "assz_jelol") return el.type !== "checkbox" || felirat(v) !== "kiválasztom" ? "nem csomagválasztó" : "";
    if (cel === "assz_gomb") return el.tagName !== "BUTTON" || ["MEGKÖTÖM", "NEM KÖTÖM MEG"].indexOf(txt(el).toUpperCase()) < 0 ? "nem az ablak gombja" : "";
    return "ismeretlen cél";
  }
  function kattint(el, cel, ctx) {
    var ok = engedett(el, cel, ctx); if (ok) throw hiba(ok);
    if (cel === "mezo" || cel === "megnez") ["mousedown", "mouseup", "click"].forEach(function (n) { el.dispatchEvent(new MouseEvent(n, { bubbles: true, cancelable: true, view: window, button: 0 })); });
    else el.click();
  }
  return { biztonsagi: biztonsagi, ido: ido, BIZT: BIZT, fokozat: fokozat, mentesGomb: mentesGomb, mentes: mentes, mentesRendbenGomb: mentesRendbenGomb, mentesRendben: mentesRendben, ablak: ablak, ablakok: ablakok, ablakNev: ablakNev, ablakCim: ablakCim, alszik: alszik, fokusz: fokusz, emberValasz: emberValasz, nyilLista: nyilLista, nyilIsmeretlen: nyilIsmeretlen, nyilRendben: nyilRendben, jovahagyott: jovahagyott, nemKert: nemKert, nemetUjra: nemetUjra, pipal: pipal, radioNyitva: radioNyitva, vegsoPipal: vegsoPipal, vegsoKesz: vegsoKesz, veglegesVan: veglegesVan, kivalaszt: kivalaszt, megkot: megkot, veglegesGomb: veglegesGomb, veglegesit: veglegesit, kattint: kattint, engedett: engedett, utvonal: utvonal, utNev: utNev, tid: tid, azonosCim: azonosCim, lathato: lathato, txt: txt, norm: norm, felirat: felirat, azonositoLap: azonositoLap, idegenPipak: idegenPipak, TILTOTT: TILTOTT };
})();
