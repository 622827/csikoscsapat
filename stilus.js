/* Az új kinézet (stilus.css) kapcsolója. A <head> ELSŐ szkriptje legyen (a toltes.js elé), mert a betöltési váz is a kinézethez igazodik.
   Éles oldal: <html lang="hu" data-stilus="uj"> – ez az egy attribútum elég, a stilus.css-t ez a fájl tölti be (vagy <link>, ha az oldal ezt a fájlt nem használja).
   A régi kinézet stílusblokkja <style data-regi>: új kinézetben kikapcsoljuk, így nem kell a szabályait egyenként felülírni. Az új oldalszabályok külön <style>-ban, :root[data-stilus] előtaggal.
   Előnézet: az oldal ezt a fájlt tölti be, és a régi kinézettel nyílik; ?stilus=uj bekapcsolja, ?stilus=regi (vagy a „Vissza a régihez” gomb) kikapcsolja.
   A választás csak ezen a böngészőlapon él (sessionStorage): más látogatóhoz nem jut el, és a lap bezárásakor megszűnik. */
(function () {
  var VER = "4", de = document.documentElement, K = "csk_stilus", be = false;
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
