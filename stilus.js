/* Az új kinézet (stilus.css) kapcsolója. A <head> ELSŐ szkriptje legyen (a toltes.js elé), mert a betöltési váz is a kinézethez igazodik.
   Éles oldal: <html data-stilus="uj"> + <link rel="stylesheet" href="stilus.css?v=1"> – ott ez a fájl nem kell.
   Előnézet: az oldal ezt a fájlt tölti be, és a régi kinézettel nyílik; ?stilus=uj bekapcsolja, ?stilus=regi (vagy a „Vissza a régihez” gomb) kikapcsolja.
   A választás csak ezen a böngészőlapon él (sessionStorage): más látogatóhoz nem jut el, és a lap bezárásakor megszűnik. */
(function () {
  var VER = "1", de = document.documentElement, K = "csk_stilus", be = false;
  if (de.hasAttribute("data-stilus")) return;
  try {
    var m = /[?&]stilus=(uj|regi)(?=&|$)/.exec(location.search);
    if (m) {
      if (m[1] === "uj") sessionStorage.setItem(K, "uj"); else sessionStorage.removeItem(K);
      history.replaceState(history.state, "", location.pathname + location.search.replace(/([?&])stilus=(uj|regi)(&|$)/, function (x, a, b, c) { return c ? a : ""; }) + location.hash);
    }
    be = sessionStorage.getItem(K) === "uj";
  } catch (e) {}
  if (!be) return;
  de.setAttribute("data-stilus", "uj");
  document.write('<link rel="stylesheet" href="stilus.css?v=' + VER + '">');   // így a böngésző megvárja, és nem villan fel a régi kinézet
  if (self !== top) return;
  document.addEventListener("DOMContentLoaded", function () {
    var d = document.createElement("div"), s = document.createElement("span"), b = document.createElement("button");
    d.className = "csk-elonezet"; d.setAttribute("role", "status"); s.textContent = "Új kinézet, előnézet"; b.type = "button"; b.textContent = "Vissza a régihez";
    b.onclick = function () { try { sessionStorage.removeItem(K); } catch (e) {} location.reload(); };
    d.appendChild(s); d.appendChild(b); document.body.appendChild(d);
  });
})();
