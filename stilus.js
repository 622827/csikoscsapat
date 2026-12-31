/* Az új kinézet (stilus.css) kapcsolója. A <head> ELSŐ szkriptje legyen (a toltes.js elé), mert a betöltési váz is a kinézethez igazodik.
   Éles oldal: <html lang="hu" data-stilus="uj"> – ez az egy attribútum elég, a stilus.css-t ez a fájl tölti be (vagy <link>, ha az oldal ezt a fájlt nem használja).
   A régi kinézet stílusblokkja <style data-regi>: új kinézetben kikapcsoljuk, így nem kell a szabályait egyenként felülírni. Az új oldalszabályok külön <style>-ban, :root[data-stilus] előtaggal.
   Előnézet: az oldal ezt a fájlt tölti be, és a régi kinézettel nyílik; ?stilus=uj bekapcsolja, ?stilus=regi (vagy a „Vissza a régihez” gomb) kikapcsolja.
   A választás csak ezen a böngészőlapon él (sessionStorage): más látogatóhoz nem jut el, és a lap bezárásakor megszűnik. */
/* Világos / sötét mód (Profilom oldal): az első kirajzolás előtt teszi a <html>-re, így nem villan. Tár: localStorage csk_tema ("light" / "dark"; nincs = a rendszer szerint),
   csk_tema_at = mikor választotta (a profil.js ezzel dönt, hogy egy másik eszköz választása frissebb-e). Ugyanez a rész a stilus.js-ben és a toltes.js-ben is benne van
   (nem minden oldal tölti mindkettőt), rövid mása az offline.html-ben: együtt módosítsd. A Vault, a játékok és a Sikerfüzet szándékosan kimarad. */
(function () {
  if (window.cskTema || /^\/(vault|tyukudvar|orszagvaros|mikulas|blackjack|felbercsapat|sikerfuzet)/.test(location.pathname)) return;
  var de = document.documentElement, K = "csk_tema", papir = false;
  function get() { try { var v = localStorage.getItem(K); return v === "light" || v === "dark" ? v : ""; } catch (e) { return ""; } }
  function rak() { var v = papir ? "light" : get(); if (v) de.setAttribute("data-theme", v); else de.removeAttribute("data-theme"); }
  function szol() { rak(); try { window.dispatchEvent(new Event("csk-tema")); } catch (e) {} }
  window.cskTema = {
    get: get,
    set: function (v, at) { try { if (v === "light" || v === "dark") localStorage.setItem(K, v); else localStorage.removeItem(K); localStorage.setItem(K + "_at", String(at || Date.now())); } catch (e) {} szol(); },
    at: function () { try { return +localStorage.getItem(K + "_at") || 0; } catch (e) { return 0; } },
    sotet: function () { var v = get(); return v ? v === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); }
  };
  if (get()) rak();
  window.addEventListener("storage", function (e) { if (e.key === K || e.key === null) szol(); });   // másik lap vagy a beágyazott oldal (iframe) is azonnal átáll
  window.addEventListener("beforeprint", function () { if (get() === "dark") { papir = true; rak(); } });   // papíron mindig világos
  window.addEventListener("afterprint", function () { if (papir) { papir = false; rak(); } });
})();
(function () {
  var VER = "7", de = document.documentElement, K = "csk_stilus", be = false;
  var eles = de.hasAttribute("data-stilus");
  if (!eles) try {
    var m = /[?&]stilus=(uj|regi)(?=&|$)/.exec(location.search);
    if (m) {
      if (m[1] === "uj") sessionStorage.setItem(K, "uj"); else sessionStorage.removeItem(K);
      history.replaceState(history.state, "", location.pathname + location.search.replace(/([?&])stilus=(uj|regi)(&|$)/, function (x, a, b, c) { return c ? a : ""; }) + location.hash);
    }
    be = sessionStorage.getItem(K) === "uj";
  } catch (e) {}
  if (!be && !eles) return;
  de.setAttribute("data-stilus", "uj");
  document.write('<link rel="stylesheet" href="stilus.css?v=' + VER + '">');   // így a böngésző megvárja, és nem villan fel a régi kinézet
  function ki(n) { if (n.nodeName === "STYLE" && n.hasAttribute("data-regi")) n.media = "not all"; }
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(ki); }); }).observe(de, { childList: true, subtree: true });   // még kirajzolás előtt fut
  if (eles || self !== top) return;
  document.addEventListener("DOMContentLoaded", function () {
    var d = document.createElement("div"), s = document.createElement("span"), b = document.createElement("button");
    d.className = "csk-elonezet"; d.setAttribute("role", "status"); s.textContent = "Új kinézet, előnézet"; b.type = "button"; b.textContent = "Vissza a régihez";
    b.onclick = function () { try { sessionStorage.removeItem(K); } catch (e) {} location.reload(); };
    d.appendChild(s); d.appendChild(b); document.body.appendChild(d);
  });
})();
