/* Az évfordulós link azonosító lapjának utánzata (kitalált kóddal). window.__cfg.portal: { kod, ketto: két jelszómező, nema: nem történik semmi, felirat, atir: betöltéskor másik címre vált } */
(function () {
  "use strict";
  var C = Object.assign({ kod: "19800506", felirat: "Azonosító kód" }, (window.__cfg || {}).portal), app = document.getElementById("app"); window.__nyom = 0; window.__irt = [];
  if (C.atir) history.replaceState(null, "", location.href.replace(/.$/, function (x) { return x === "1" ? "2" : "1"; }));
  function mezo(f) { var v = document.createElement("div"), l = document.createElement("label"), i = document.createElement("input"); v.className = "v-input"; l.textContent = f; i.type = "password"; i.addEventListener("input", function () { window.__irt.push(i.value.length); g.disabled = !i.value; }); v.append(l, i); return v; }
  var g = document.createElement("button"); g.type = "submit"; g.textContent = "Tovább"; g.disabled = true;
  setTimeout(function () {
    var m = mezo(C.felirat); app.append(m); if (C.ketto) app.append(mezo("Jelszó")); app.append(g);
    g.onclick = function () { window.__nyom++; if (C.nema) return; setTimeout(function () { if (m.querySelector("input").value === C.kod) location.href = "/ovb-kgfb-casco/start#/" + ((window.__cfg || {}).nev || "AlapAdatok") + "/111/222"; else { var h = document.createElement("div"); h.className = "v-messages__message"; h.textContent = "Hibás azonosító kód"; m.classList.add("error--text"); m.append(h); } }, 200); };
  }, 300);
})();
