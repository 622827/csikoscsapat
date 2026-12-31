/* Híd a kgfb.html és a bővítmény között. Csak a saját lapjáról, csak friss kattintás után, csak ellenőrzött csomagot ad tovább. */
(function () {
  "use strict";
  if (window !== window.top || location.origin !== "https://csikoscsapat.hu" || location.pathname !== "/kgfb.html") return;
  function kuld(o) { o.kgfb = "bovitmeny"; window.postMessage(o, location.origin); }
  function itt() { try { kuld({ t: "itt", verzio: chrome.runtime.getManifest().version, katalogus: KGFB.KATALOGUS }); } catch (e) { /* a bővítményt közben frissítették: a lap újratöltéséig nem él */ } }
  window.addEventListener("message", function (e) {
    var u = e.data;
    if (e.source !== window || e.origin !== location.origin || !u || typeof u !== "object" || u.kgfb !== "oldal") return;
    if (u.t === "ping") return itt();
    if (u.t !== "indit") return;
    var vissza = function (r) { kuld({ t: "valasz", azon: String(u.azon || "").slice(0, 40), ok: !!(r && r.ok), hiba: r && r.ok ? "" : (r && r.hiba) || "belso" }); };
    if (!(navigator.userActivation && navigator.userActivation.isActive)) return vissza({ hiba: "kattintas" });
    var cs = KGFB.csomagEllenoriz(u.csomag); if (!cs) return vissza({ hiba: "adat" });
    try { chrome.runtime.sendMessage({ t: "indit", csomag: cs }).then(vissza, function () { vissza({ hiba: "frissit" }); }); } catch (x) { vissza({ hiba: "frissit" }); }
  });
  itt();
})();
