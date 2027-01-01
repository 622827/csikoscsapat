/* Az évfordulós link azonosító lapja: a kódot EGYSZER írja be, EGYSZER nyomja meg a Továbbot. Hibánál nem próbálkozik újra, az ember folytatja.
   Csak akkor nyúl a laphoz, ha a cím betűre a csikoscsapat.hu-n ellenőrzött link. */
(function () {
  "use strict";
  if (window !== window.top || location.origin !== KGFB.LINK_HOST || location.pathname !== KGFB.PORTAL_UT) return;
  var V = KGFB_VED, P = KGFB_PANEL, el = false, szunet = false, lejar = 0, ora = 0;
  var alszik = V.alszik;
  function kuld(t, o) { try { return chrome.runtime.sendMessage(Object.assign({ t: t }, o)).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  function vege(cim, sz, mi) { if (!el) return; el = false; clearInterval(ora); if (mi !== "-") kuld("vege", { mi: mi || "hiba", cim: cim, szoveg: sz }); P.mutat({ mod: "vege", cim: cim, szoveg: sz, baj: true }); }
  function kezi(cim, sz) { P.mutat({ mod: "kezi", cim: cim, szoveg: sz, baj: true, hiv: true }); }   // a munka (kód nélkül) megmarad: ha az ember továbbjut, a számolóban folytatódik
  function mutat(sz) { P.mutat(V.biztonsagi() ? V.BIZT : szunet ? { mod: "allj", cim: "Szünet", szoveg: "Semmihez nem nyúlok, amíg nem folytatod." } : { mod: "fut", cim: "Azonosítás", szoveg: sz }); }
  function hibaSzoveg() { return [].slice.call(document.querySelectorAll(".v-messages__message, .v-alert, [role=alert], .error--text")).some(function (x) { return V.lathato(x) && !x.closest("kgfb-panel") && (V.txt(x) || x.classList.contains("error--text")); }); }

  chrome.runtime.onMessage.addListener(function (u, felado) { if (el && felado && felado.id === chrome.runtime.id && u && u.t === "leallit") vege(u.lejart ? "Lejárt az idő" : "Leállítva", "Az adatokat töröltem a bővítményből.", "-"); });
  kuld("portal").then(function (m) {
    if (!m || !KGFB.evLink(m.cim)) return;
    el = true; lejar = m.lejar; P.nyit({ szunet: function () { szunet = true; mutat(); }, folytat: function () { szunet = false; mutat("Beírom az azonosító kódot…"); }, leallit: function () { vege("Leállítva", "Az adatokat töröltem a bővítményből.", "leallitva"); }, bezar: P.zar });
    ora = setInterval(function () { if (Date.now() > lejar) vege("Lejárt az idő", "A válaszaid megvannak, a csikoscsapat.hu-n a Folytatással újraindul.", "-"); }, 500);
    if (!m.vankod) return kezi("Írd be kézzel a kódot", "A kódot egyszer már beírtam, újra nem próbálom. Ha továbbjutsz, a számolóban folytatom.");
    fo(m.cim).catch(function () { if (el) vege("Megálltam", "Ezt a lapot nem ismerem. Innen kézzel folytasd."); });
  });
  async function biztVar(sz) { var volt = false; while (el && V.biztonsagi()) { volt = true; V.ido(); mutat(""); await alszik(250); } if (volt && el) { V.ido(); mutat(sz); } return volt; }   // az óra áll, az ablakhoz nem nyúlunk
  async function fo(cim) {
    var t = V.ido() + 60000, l; mutat("Várok, hogy betöltsön a lap…");
    /* betöltés, átirányítás közben a cím és a mezők átmenetileg mások lehetnek: várunk, de más címen, más lapon semmihez nem nyúlunk */
    var tobb = 0, mas = 0;
    for (;;) {
      await alszik(250); if (!el) return; if (await biztVar("Várok, hogy betöltsön a lap…")) { if (!el) return; tobb = 0; } l = V.azonositoLap(); mas = V.azonosCim(cim) ? 0 : mas + 1; tobb = l.mezok > 1 || l.gombok > 1 ? tobb + 1 : 0;
      if (szunet) continue; if (l.jo && !mas) break; if (mas > 60 || tobb > 20 || V.ido() > t) { await kuld("kod"); break; }   // a kódot eldobjuk, a munka marad
    }
    if (mas) return kezi("Nem a megadott link", "Ez a cím eltér attól, amit beillesztettél, ezért semmihez nem nyúlok. Ha továbbjutsz, a számolóban folytatom.");
    if (!l.jo) return kezi("Nem ismerem fel a lapot", "Nem az az egy „Azonosító kód” mező és Tovább gomb van itt, amit vártam. Ha kézzel továbbjutsz, a számolóban folytatom.");
    if (l.mezo.value) return kezi("Már van kód a mezőben", "Nem írom felül. Nyomd meg te a Továbbot, a számolóban folytatom.");
    mutat("Beírom az azonosító kódot…"); var r = await kuld("kod"), kod = r && /^\d{8}$/.test(r.kod) ? r.kod : ""; r = null; if (!el) return; if (!kod) return kezi("Írd be kézzel a kódot", "A kód már nincs meg a bővítményben. Ha továbbjutsz, a számolóban folytatom.");
    V.fokusz(l.mezo, true); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(l.mezo, kod); kod = "";
    l.mezo.dispatchEvent(new Event("input", { bubbles: true })); l.mezo.dispatchEvent(new Event("change", { bubbles: true })); V.fokusz(l.mezo, false);
    for (t = V.ido() + 5000; (szunet || l.gomb.disabled) && (szunet || V.ido() < t);) { await alszik(100); if (!el) return; }
    if (l.gomb.disabled) return kezi("Nem tudok továbblépni", "A Tovább gomb nem él. Nézd meg a kódot, és lépj tovább kézzel. A számolóban folytatom.");
    await alszik(150); await biztVar("Beírom az azonosító kódot…"); if (!el) return; V.kattint(l.gomb, "azonosito", { cim: cim }); mutat("Várok a számolóra…");
    for (t = V.ido() + 45000; V.ido() < t;) { await alszik(250); await biztVar("Várok a számolóra…"); if (!el) return; if (hibaSzoveg()) return kezi("Nem fogadta el a kódot", "Nem próbálom újra. Magánszemélynél a születési dátum, cégnél az adószám első 8 jegye kell. Írd be kézzel; ha továbbjutsz, a számolóban folytatom."); }
    kezi("Nem lépett tovább", "A lap nem válaszolt időben, és nem próbálom újra. Lépj tovább kézzel, a számolóban folytatom.");
  }
})();
