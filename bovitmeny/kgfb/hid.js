/* Híd a kgfb.html és a bővítmény között. Csak a saját lapjáról, csak friss kattintás után, csak ellenőrzött csomagot ad tovább.
   A kérdéseket az oldal rajzolja ki, a válasz csak friss kattintás után megy tovább.
   A végső jóváhagyást (3. fokozat) ITT rajzoljuk és itt fogadjuk: a lap szkriptje sem az adatot, sem az azonosítót nem kapja meg, és üzenettel vagy szintetikus kattintással nem hagyhatja jóvá. */
(function () {
  "use strict";
  if (window !== window.top || location.origin !== "https://csikoscsapat.hu" || location.pathname !== "/kgfb.html") return;
  function kuld(o) { o.kgfb = "bovitmeny"; window.postMessage(o, location.origin); }
  function itt() { try { kuld({ t: "itt", verzio: chrome.runtime.getManifest().version, katalogus: KGFB.KATALOGUS }); } catch (e) { /* a bővítményt közben frissítették: a lap újratöltéséig nem él */ } }
  window.addEventListener("message", function (e) {
    var u = e.data;
    if (e.source !== window || e.origin !== location.origin || !u || typeof u !== "object" || u.kgfb !== "oldal") return;
    if (u.t === "ping") return itt();
    if (u.t === "ujratolt") {   // az oldal kicserélte a fájlokat a mappában; a háttér futó munka mellett nem engedi
      var kesz = function (r) { kuld({ t: "valasz", azon: String(u.azon || "").slice(0, 40), ok: !!(r && r.ok), hiba: r && r.ok ? "" : (r && r.hiba) || "belso" }); };
      try { chrome.runtime.sendMessage({ t: "ujratolt" }).then(kesz, function () { kesz(null); }); } catch (x) { kesz(null); } return;
    }
    if (u.t === "allapot") return hatter({ t: "allapot" }).then(function (a) { if (a) kuld({ t: "allapot", a: a }); });
    if (u.t === "lezart_e") return hatter({ t: "lezart_e", ugy: String(u.ugy || "").slice(0, 40) }).then(function (a) { kuld({ t: "lezart_e", ugy: u.ugy, lezart: !!(a && a.lezart) }); });
    if (u.t !== "indit" && u.t !== "valaszok" && u.t !== "leallit" && u.t !== "szamolohoz") return;
    var vissza = function (r) { kuld({ t: "valasz", azon: String(u.azon || "").slice(0, 40), ok: !!(r && r.ok), hiba: r && r.ok ? "" : (r && r.hiba) || "belso" }); };
    if (!(navigator.userActivation && navigator.userActivation.isActive)) return vissza({ hiba: "kattintas" });
    if (u.t !== "indit") { var k = u.t === "valaszok" ? { t: "valasz", azon: String(u.kerdes || ""), v: u.v, megjegyez: u.megjegyez } : { t: u.t }; return hatter(k).then(vissza); }
    var cs = KGFB.csomagEllenoriz(u.csomag); if (!cs) return vissza({ hiba: "adat" });
    try { chrome.runtime.sendMessage({ t: "indit", csomag: cs }).then(vissza, function () { vissza({ hiba: "frissit" }); }); } catch (x) { vissza({ hiba: "frissit" }); }
  });
  /* ---------- végső jóváhagyás ---------- */
  var JV = null, valodiPipa = false, mikor = 0, visszaora = 0, F = {};
  var SZOVEG = {
    folyamatban: ["Folyamatban", "Az ajánlat gombja már megnyomva, várjuk a számoló válaszát. Ne indítsd újra."], elkuldve: ["Elment az ajánlat", "A számoló ezt jelezte vissza. Nézd meg a számoló lapján is."], hiba: ["A számoló hibát jelez", "Nézd meg a számoló lapján. A bővítmény nem próbálja újra."],
    hianyzik: ["A számoló nem engedi a gombot", "Lehet, hogy egy olyan nyilatkozat is kell hozzá, amelyre nemet mondtál. Semmit nem nyomtam meg."],
    kod: ["A számoló kódot kér", "Erre nem számítottam, ezért megálltam. Nézd meg a számoló lapját, az ajánlat csak a kód után kész."], bizonytalan: ["Nem tudom biztosan, elment-e", "Nézd meg a számolóban, és ne indítsd újra, amíg nem biztos."], kezzel: ["Kézzel nyomtad meg", "Az eredményt a számoló lapján látod."],
    valtozott: ["Változott valami", "A korábbi jóváhagyás nem él, semmit nem nyomtam meg. Ha a számoló kész, új összesítő jön."], lejart: ["Lejárt a jóváhagyás", "Semmit nem nyomtam meg."], vissza: ["Megszakadt", "Semmit nem nyomtam meg."], nemert: ["Nem értem el a számolót", "Semmit nem nyomtam meg. Nézd meg, nyitva van-e a lapja."], nem: ["Nem hagytad jóvá", "Semmit nem nyomtam meg. Ha mégis mehet, kérd újra az összesítőt."]
  };
  var CSS = ":host{display:block}*{box-sizing:border-box}section{border:1px solid var(--line);border-top:3px solid var(--gold);background:var(--sheet);color:var(--ink);padding:22px 24px 24px;font-family:var(--sans);line-height:1.5}section.baj{border-top-color:var(--hot)}section.jo{border-top-color:var(--ok)}h2{font-family:var(--serif);font-weight:650;font-size:1.75rem;line-height:1.1;margin:0 0 8px}p{margin:0;max-width:62ch}.m{color:var(--muted);font-size:.88rem}#jt{margin-top:12px}#jny{max-height:340px;overflow:auto;border:1px solid var(--line);padding:4px 16px 12px;margin-top:16px}h3{font-size:.95rem;margin:12px 0 6px}ol{margin:0;padding-left:22px;font-size:.9rem}li{margin:0 0 8px}p.d{font-size:.9rem;margin:12px 0 4px}p.d small{display:block;opacity:.8}.in{display:flex;gap:20px}.in label{min-height:44px;margin:0}label.v{align-items:flex-start;font-weight:500;font-size:.9rem;margin-top:6px}" +
    "dl{margin:18px 0 6px;border-top:1px solid var(--line)}dl>div{display:grid;grid-template-columns:minmax(110px,190px) minmax(0,1fr);gap:2px 18px;padding:11px 0;border-bottom:1px solid var(--line);align-items:baseline}dt{color:var(--muted);font-size:.88rem}dd{margin:0;font-weight:650;overflow-wrap:anywhere}dd.dij{font-family:var(--serif);font-size:1.7rem;line-height:1.1;color:var(--goldt)}" +
    "label{display:flex;gap:12px;align-items:center;min-height:52px;margin-top:14px;cursor:pointer;font-weight:600}input{width:22px;height:22px;margin:0;flex:none;accent-color:var(--accent)}.g{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}button{font:inherit;font-weight:650;min-height:50px;padding:10px 24px;border:1px solid var(--bd);border-radius:2px;background:transparent;color:var(--ink);cursor:pointer}button.pri{background:var(--plate);border-color:var(--plate);color:var(--onplate)}button:disabled{opacity:.5;cursor:default}:is(button,input):focus-visible{outline:2px solid var(--goldt);outline-offset:2px}@media(max-width:520px){section{padding:18px 16px}button{width:100%}dl>div{grid-template-columns:1fr}}";
  function uj(n, o, sz) { var e = document.createElement(n); for (var k in (o || {})) e.setAttribute(k, o[k]); if (sz != null) e.textContent = sz; return e; }
  function gazda() { var h = document.getElementById("jovahagyas"); if (!h) return null; if (!h.shadowRoot) { var st = uj("style"); st.textContent = CSS; h.attachShadow({ mode: "open" }); ["pointerdown", "pointerup", "keydown"].forEach(function (n) { h.shadowRoot.addEventListener(n, erintes, true); }); h.shadowRoot.append(st, uj("section", { "aria-live": "polite" })); } return h.shadowRoot.querySelector("section"); }
  function jelez(mi) { kuld({ t: "jovahagyas", mi: mi }); }   // a lapnak csak ennyit: melyik állapot; adatot nem
  /* A lap szkriptjének click() hívása is „valódinak” jelölt change eseményt ad, ezért azt nézzük, hogy közvetlenül előtte ember nyúlt-e pont ehhez a mezőhöz */
  var erint = { t: 0, e: null }; function erintes(e) { if (e.isTrusted) erint = { t: Date.now(), e: e.composedPath()[0], nyil: /^Arrow/.test(e.key || "") }; }
  function ember(x) { var l = erint.e && erint.e.closest && erint.e.closest("label"); var jo = Date.now() - erint.t < 1500 && (erint.e === x || !!(l && l.contains(x)) || !!(x.type === "radio" && erint.nyil && erint.e && erint.e.name === x.name)); if (jo) erint = { t: 0, e: null }; return jo; }
  function el() { F.igen.disabled = !valodiPipa || !JV || F.dont.some(function (x) { return x.v === null; }); }   // a kétes nyilatkozatok mindegyikéről döntöttél-e
  function uzen(mi) { var s = gazda(), x = SZOVEG[mi]; if (s && x) s.style.minHeight = JV || F.igen && F.igen.isConnected ? s.offsetHeight + "px" : s.style.minHeight; JV = null; valodiPipa = false; clearInterval(visszaora); if (!s || !x) return; s.className = mi === "elkuldve" ? "jo" : /^(kod|folyamatban|kezzel)$/.test(mi) ? "" : "baj"; s.replaceChildren(uj("h2", null, x[0]), uj("p", null, x[1])); if (mi === "nem" || mi === "valtozott" || mi === "hianyzik") { var ug = uj("button", { type: "button", id: "ju" }, "Kérem újra"), gg = uj("div", { "class": "g" }); ug.addEventListener("click", function (e) { if (e.isTrusted) { ug.disabled = true; hatter({ t: "jv_ujra" }); } }); gg.append(ug); s.append(gg); } jelez(mi); }
  function kell(u) {
    var s = gazda(), o = u.osszeg, kulcs = JSON.stringify([o, u.nyil]); if (!s || !o || !Array.isArray(u.nyil)) return;
    if (F.kulcs === kulcs && F.igen && F.igen.isConnected && !F.pipa.disabled) { JV = { azon: u.azon, lejar: u.lejar }; clearInterval(visszaora); visszaora = setInterval(ido, 1000); el(); ido(); return jelez("kell"); }   // ugyanaz az összesítő, csak új azonosítóval: amit már bejelöltél, megmarad
    F.kulcs = kulcs; JV = { azon: u.azon, lejar: u.lejar }; valodiPipa = false; mikor = Date.now(); s.className = ""; s.style.minHeight = "";
    var dl = uj("dl"); [["Név", o.nev], ["Rendszám", o.rendszam], ["Cím", o.cim], ["Biztosító", o.biztosito], ["Éves díj", o.dij.replace(/\B(?=(\d{3})+$)/g, "\u00a0") + " Ft"], ["Szerződés kezdete", o.kezdet]].concat(o.bonusz ? [["Bónusz az évforduló után", o.bonusz]] : []).forEach(function (x) { var d = uj("div"), dd = uj("dd", x[0] === "Éves díj" ? { "class": "dij" } : null, x[1] || "A számolóban nézd meg"); if (!x[1]) dd.className = "m"; d.append(uj("dt", null, x[0]), dd); dl.append(d); });
    F.pipa = uj("input", { type: "checkbox", id: "jp" }); F.igen = uj("button", { type: "button", "class": "pri", id: "ji", disabled: "" }, "Rendben, kösd meg"); F.nem = uj("button", { type: "button", id: "jn" }, "Mégsem"); F.ido = uj("p", { "class": "m", id: "jt" });
    var l = uj("label", { "for": "jp" }); l.append(F.pipa, uj("span", null, "Átnéztem: ez a helyes ajánlat, és a fenti nyilatkozatokat elfogadom.")); var g = uj("div", { "class": "g" }); g.append(F.igen, F.nem);
    var ny = uj("div", { id: "jny" }), kell_ = u.nyil.filter(KGFB.nyilMagatol), donto = u.nyil.filter(KGFB.nyilDont), ol = uj("ol"); ny.append(uj("h3", null, "Nyilatkozatok, amelyeket bejelölök (" + kell_.length + ")")); kell_.forEach(function (x) { ol.append(uj("li", null, x.szoveg)); }); if (kell_.length) ny.append(ol); else ny.replaceChildren(); F.valaszt = []; F.dont = [];
    if (donto.length) { ny.append(uj("h3", null, "Ezekről egyenként dönts (" + donto.length + ")")); u.nyil.forEach(function (x, i) { if (!KGFB.nyilDont(x)) return; var p = uj("p", { "class": "d" }, x.szoveg), b = uj("div", { "class": "in", role: "radiogroup" }), t = { i: i, v: null, r: [] }; if (x.kell === null) p.append(uj("small", null, "A számoló nem jelöli, hogy kötelező-e.")); [["Igen", true], ["Nem", false]].forEach(function (o) { var r = uj("input", { type: "radio", name: "jd" + i, id: "jd" + i + (o[1] ? "i" : "n") }), l = uj("label", { "for": r.id }); t.r.push([r, o[1]]); r.addEventListener("change", function (e) { if (e.isTrusted && ember(r)) t.v = o[1]; t.r.forEach(function (y) { y[0].checked = y[1] === t.v; }); el(); }); l.append(r, uj("span", null, o[0])); b.append(l); }); F.dont.push(t); ny.append(p, b); }); }
    if (u.nyil.some(function (x) { return x.kell === false; })) { ny.append(uj("h3", null, "Választható, csak ha kéred")); u.nyil.forEach(function (x, i) { if (x.kell !== false) return; var p = uj("input", { type: "checkbox", id: "jv" + i }), lb = uj("label", { "for": "jv" + i, "class": "v" }), t = { i: i, v: false }; p.addEventListener("change", function (e) { if (e.isTrusted && ember(p)) t.v = p.checked; else p.checked = t.v; }); F.valaszt.push(t); lb.append(p, uj("span", null, x.szoveg)); ny.append(lb); }); }
    s.replaceChildren(uj("h2", null, "Mehet ez az ajánlat?"), uj("p", { "class": "m" }, "Ezt a számoló lapjairól olvastam ki. Ha jóváhagyod, bejelölöm a nyilatkozatokat, és egyszer megnyomom az „Ajánlatot teszek” gombot."), dl, ny, l, g, F.ido);
    F.pipa.addEventListener("change", function (e) { valodiPipa = e.isTrusted && ember(F.pipa) && F.pipa.checked; el(); });
    F.igen.addEventListener("keydown", function (e) { if (e.key === "Enter") e.preventDefault(); });   // véletlen Enter ne kössön; szóközzel és kattintással megy
    F.igen.addEventListener("click", jovahagy); F.nem.addEventListener("click", function (e) { if (!e.isTrusted || !JV) return; hatter({ t: "jv_nem", azon: JV.azon }); uzen("nem"); });
    clearInterval(visszaora); visszaora = setInterval(ido, 1000); F.igen.disabled = true; ido(); jelez("kell");
  }
  function ido() { if (!JV) return; var mp = Math.max(0, Math.round((JV.lejar - Date.now()) / 1000)); F.ido.textContent = "Még " + (mp > 60 ? Math.ceil(mp / 60) + " percig" : mp + " másodpercig") + " érvényes."; if (!mp) { JV = null; F.igen.disabled = true; F.ido.textContent = "Frissítem az összesítőt…"; } }
  function hatter(u) { try { return chrome.runtime.sendMessage(u).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  /* Csak valódi kattintás (vagy szóköz), valódi pipa után, látható lapon, és nem az előreugrás pillanatában */
  function jovahagy(e) {
    if (!e.isTrusted || !JV || !valodiPipa || !F.pipa.checked || F.igen.disabled || document.visibilityState !== "visible" || Date.now() - mikor < 800 || Date.now() >= JV.lejar) return;
    var azon = JV.azon, val = F.valaszt.concat(F.dont).filter(function (x) { return x.v; }).map(function (x) { return x.i; }), nemek = F.dont.filter(function (x) { return x.v === false; }).map(function (x) { return x.i; }); JV = null; F.igen.disabled = F.nem.disabled = F.pipa.disabled = true; clearInterval(visszaora); F.ido.textContent = "Elküldtem a jóváhagyást…";
    hatter({ t: "jovahagy", azon: azon, igen: val, nem: nemek }).then(function (r) { if (r && r.ok) { if (!JV && F.igen.isConnected) uzen("folyamatban"); } else if (F.igen.isConnected) uzen("valtozott"); });
  }
  chrome.runtime.onMessage.addListener(function (u, felado, valasz) { if (!felado || felado.id !== chrome.runtime.id || !u) return; if (u.t === "elsz") return valasz(true); if (u.t === "allapot") return kuld({ t: "allapot", a: u.a }); if (u.t !== "jv") return; if (u.mi === "kell") kell(u); else if (Object.prototype.hasOwnProperty.call(SZOVEG, u.mi)) uzen(u.mi); });
  itt();
  /* újratöltött KGFB oldal: ha van függő jóváhagyás, újra megmutatjuk (a #jovahagyas helyét a lap rajzolja ki) */
  (function keres(n) { if (document.getElementById("jovahagyas")) return hatter({ t: "jv_allas" }).then(function (r) { if (r && r.mi === "kell") kell(r); else if (r && r.mi) uzen(r.mi); }); if (n < 100) setTimeout(function () { keres(n + 1); }, 300); })(0);
})();
