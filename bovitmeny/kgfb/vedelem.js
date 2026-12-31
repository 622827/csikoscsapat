/* Az EGYETLEN hely, ahonnan a bővítmény kattint. Tételes engedély: útvonal + cél + pontos felirat. A tiltás mindig erősebb.
   Nyilatkozatot, megerősítést, biztonsági ellenőrzést, „Ajánlatot teszek” gombot innen nem lehet megnyomni; a Nyilatkozatok és az Ajanlat útvonalon semmit. */
var KGFB_VED = (function () {
  "use strict";
  var TILTOTT = /aj[áa]nlatot\s+tesz|meger[őo]s[íi]t|[öo]sszes nyilatkozat|k[öo]telez[őo] nyilatkozat|elfogad/i;
  var PORTAL = location.origin === KGFB.LINK_HOST && location.pathname === KGFB.PORTAL_UT, LINKMOD = location.origin === KGFB.LINK_HOST;
  var ENGEDETT = PORTAL ? { Azonositas: ["azonosito"] } : LINKMOD ? { Alapadatok: ["tovabb", "mezo", "opcio"], Dijak: ["assz_jelol", "assz_gomb"], AjanlatAdatok: ["tovabb", "mezo", "opcio"] } : { Alapadatok: ["tovabb", "csempe", "igennem", "mezo", "opcio", "pipa"], Dijak: ["assz_jelol", "assz_gomb"], AjanlatAdatok: ["tovabb", "mezo", "opcio", "pipa"] };
  var ASSZ_CIM = /g[ée]pj[áa]rm[űu] asszisztencia/i, KERDES = KGFB.TERKEP.evfordulos.cel[0].c;
  var FELIRATOK = {}, PIPAK = {};
  function norm(s) { return KGFB.szoveg(s).replace(/[\s*:?]+$/, "").toLowerCase(); }
  KGFB.MEZOK.forEach(function (m) { m.cel.forEach(function (c) { (m.tipus === "pipa" ? PIPAK : FELIRATOK)[norm(c.c)] = c.l; }); });

  /* Ismeretlen útvonal neve a panelre: csak egy legfeljebb 20 betűs szó, és csak ha önmagában áll. Szám, lekérdezés, tokenszerű darab soha nem jelenik meg. */
  function utNev() { var m = /^#\/?([A-Za-z]{1,20})(?=[\/?=&]|$)/.exec(location.hash || ""); return m ? m[1] : ""; }
  function utvonal() { var m = /^#\/?([A-Za-z]*)/.exec(location.hash || ""); return m ? m[1] : ""; }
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
  function hiba(ok) { var e = new Error(ok); e.tiltott = true; return e; }

  function engedett(el, cel, ctx) {
    ctx = ctx || {};
    var u = utvonal(), g = el && el.closest ? el.closest("button, a, label, [role=button], [role=option], [role=checkbox]") : null, v = el && el.closest ? el.closest(".v-input") : null;
    if (!(el instanceof Element) || el.ownerDocument !== document || /^(IFRAME|A)$/.test(el.tagName)) return "nem kattintható elem";
    if (!Object.prototype.hasOwnProperty.call(ENGEDETT, u) || ENGEDETT[u].indexOf(cel) < 0) return "ezen a lapon nem engedett";
    var feliratok = [txt(el), txt(g), cel === "mezo" ? "" : txt(v), el.getAttribute("aria-label"), el.getAttribute("title"), el.value, g && g.getAttribute("aria-label"), g && g.getAttribute("title")];
    if (feliratok.some(function (s) { return s && TILTOTT.test(String(s)); })) return "tiltott felirat";
    if (!lathato(cel === "pipa" || cel === "assz_jelol" ? (v || el) : el) || el.disabled || (g && g.disabled) || (el.closest && el.closest("[aria-disabled=true]"))) return "nem látható vagy letiltott";
    if (cel === "azonosito") { var az = azonositoLap(); return !az.jo || az.gomb !== el ? "nem az azonosító lap" : !ctx.cim || KGFB.evLink(ctx.cim) === null || location.href !== ctx.cim ? "nem a megadott link" : idegenPipak().length ? "nyilatkozat van a lapon" : ""; }
    if (cel === "tovabb" && LINKMOD && u === "Alapadatok" && ctx.atnezve !== true) return "az átnézés még nem történt meg";
    if (cel === "tovabb") return el.tagName !== "BUTTON" || norm(txt(el)) !== "tovább" ? "nem a Tovább gomb" : idegenPipak().length ? "nyilatkozat van a lapon" : "";
    if (cel === "csempe") return txt(el) !== "KGFB" ? "nem a KGFB csempe" : idegenPipak().length ? "nyilatkozat van a lapon" : "";
    if (cel === "igennem") { var k = ctx.keret; return !k || !k.contains(el) || norm(txt(k)).indexOf(norm(KERDES)) < 0 || !/^(Igen|Nem)$/.test(txt(el)) || txt(el) !== ctx.ertek ? "nem az évforduló kérdése" : ""; }
    if (cel === "mezo") return !v || !v.classList.contains("v-select") || !el.classList.contains("v-input__slot") || !(FELIRATOK[felirat(v)] || (ctx.fejlec && FELIRATOK[norm(ctx.fejlec)])) ? "ismeretlen mező" : "";
    if (cel === "opcio") { var t = ctx.terv; return !el.classList.contains("v-list-item") || !el.closest(".menuable__content__active") || !t || !FELIRATOK[norm(t.cel)] || KGFB.valaszt(t, [txt(el)]) !== 0 ? "nem a keresett listaelem" : ""; }
    if (cel === "pipa") return !v || el.type !== "checkbox" || !PIPAK[felirat(v)] ? "nem engedett jelölőnégyzet" : "";
    var ablak = el.closest(".v-dialog--active, [role=dialog]");
    if (!ablak || !ASSZ_CIM.test(txt(ablak))) return "nem az asszisztencia ablaka";
    if (cel === "assz_jelol") return el.type !== "checkbox" || felirat(v) !== "kiválasztom" ? "nem csomagválasztó" : "";
    if (cel === "assz_gomb") return el.tagName !== "BUTTON" || ["MEGKÖTÖM", "NEM KÖTÖM MEG"].indexOf(txt(el).toUpperCase()) < 0 ? "nem az ablak gombja" : "";
    return "ismeretlen cél";
  }
  function kattint(el, cel, ctx) {
    var ok = engedett(el, cel, ctx); if (ok) throw hiba(ok);
    if (cel === "mezo") ["mousedown", "mouseup", "click"].forEach(function (n) { el.dispatchEvent(new MouseEvent(n, { bubbles: true, cancelable: true, view: window, button: 0 })); });
    else el.click();
  }
  return { kattint: kattint, engedett: engedett, utvonal: utvonal, utNev: utNev, lathato: lathato, txt: txt, norm: norm, felirat: felirat, azonositoLap: azonositoLap, idegenPipak: idegenPipak, TILTOTT: TILTOTT };
})();
