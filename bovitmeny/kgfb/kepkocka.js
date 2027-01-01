/* Képkocka-pótlás háttérben lévő lapon. Az EGYETLEN fájlunk, amely a számoló lapjának saját környezetében fut (world: MAIN), a lap szkriptjei előtt.
   Miért: rejtett lapon a böngésző nem ad requestAnimationFrame-et, ezért a számoló listái és ablakai (Vuetify) ki sem nyílnak.
   Mit tesz: a lap kéréseit változatlanul továbbadja a böngészőnek, és jegyzi, mi vár. Ha a lap rejtett ÉS a bővítménynek itt futó munkája van, az „kgfb-kep” ütemre lefuttatja a várakozókat.
   Látható lapon, futó munka nélkül, belső keretben (pl. robotszűrő) nem csinál semmit. A document.hidden / visibilityState értékéhez és máshoz nem nyúl. Adatot nem lát és nem küld.
   Az ütemet a panel.js adja; az nyitott „Biztonsági ellenőrzés” ablaknál áll. */
(function () {
  "use strict";
  if (window !== window.top) return;
  var kerd = window.requestAnimationFrame, vissza = window.cancelAnimationFrame, var_ = new Map(), kert = false;   // var_: a böngészőtől kapott azonosító → a még le nem futott hívás
  function jelez() { if (!kert && document.hidden && var_.size) { kert = true; window.dispatchEvent(new Event("kgfb-kep-ker")); } }
  function requestAnimationFrame_(f) {
    if (typeof f !== "function") return kerd.call(window, f);   // a hibát a böngésző adja
    var id = kerd.call(window, function (t) { var_.delete(id); f.call(window, t); }); var_.set(id, f); jelez(); return id;
  }
  window.requestAnimationFrame = { requestAnimationFrame(f) { return requestAnimationFrame_(f); } }.requestAnimationFrame;
  window.cancelAnimationFrame = { cancelAnimationFrame(id) { var_.delete(id); return vissza.call(window, id); } }.cancelAnimationFrame;
  document.addEventListener("visibilitychange", function () { kert = false; jelez(); }, true);
  window.addEventListener("kgfb-kep", function () {
    kert = false; if (!document.hidden) return;
    var most = Array.from(var_), t = performance.now();   // ami közben kerül be, az a következő ütemé
    most.forEach(function (x) { if (!var_.delete(x[0])) return; vissza.call(window, x[0]); try { x[1].call(window, t); } catch (e) { if (window.reportError) window.reportError(e); } });
    jelez();
  });
})();
