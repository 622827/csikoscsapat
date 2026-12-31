/* A KGFB bővítmény önfrissítése. A böngésző kicsomagolt bővítményt magától nem frissít, ezért a felhasználó egyszer kiválasztja a mappáját, és innentől ez az oldal írja bele az új fájlokat.
   Rend: verziólista → minden fájl letöltése és ujjlenyomat-ellenőrzése → csak ha mind jó, írás (a manifest.json utoljára) → visszaolvasás → a bővítmény újraindítása → oldalfrissítés.
   Csak a felsorolt fájlnevekhez nyúl, törölni soha nem töröl. Futó kitöltés vagy beírt adat mellett nem frissít. */
var KGFB_FRISS = (function () {
  "use strict";
  var LISTA = "bovitmeny/kgfb-verzio.json", FORRAS = "bovitmeny/kgfb/", NEV = "KGFB kitöltő – Csikós BL csapat", ALMAPPA = "kgfb-kitolto", FAJLNEV = /^[a-z0-9-]{1,40}\.(js|json|png)$/, KIS = "kgfb_friss_proba";
  var tamogatott = typeof window.showDirectoryPicker === "function" && !!window.indexedDB && !!(window.crypto && crypto.subtle);
  function hiba(kod) { var e = new Error(kod); e.kod = kod; return e; }
  function ujabb(a, b) { a = String(a).split(".").map(Number); b = String(b).split(".").map(Number); for (var i = 0; i < 4; i++) { var x = (a[i] || 0) - (b[i] || 0); if (x) return x > 0; } return false; }

  /* ---------- a mappa megjegyzése (csak ebben a böngészőben) ---------- */
  function tar(mod, f) { return new Promise(function (ok, nem) { var n = indexedDB.open("kgfb_frissito", 1); n.onupgradeneeded = function () { n.result.createObjectStore("m"); }; n.onerror = function () { nem(n.error); }; n.onsuccess = function () { var t = n.result.transaction("m", mod), k = f(t.objectStore("m")); t.oncomplete = function () { n.result.close(); ok(k && k.result); }; t.onerror = t.onabort = function () { n.result.close(); nem(t.error); }; }; }); }
  function mappa() { return tamogatott ? tar("readonly", function (s) { return s.get("mappa"); }).then(function (x) { return x || null; }, function () { return null; }) : Promise.resolve(null); }
  function felejt() { return tar("readwrite", function (s) { return s.delete("mappa"); }); }

  /* a választott mappa a bővítményé-e: a manifest neve dönt; ha a szülőjét választotta, az almappát vesszük */
  async function sajat(m) { try { var j = JSON.parse(await (await (await m.getFileHandle("manifest.json")).getFile()).text()); return j && j.name === NEV; } catch (e) { return false; } }
  async function valaszt() {   // kattintásból hívd
    var m = await window.showDirectoryPicker({ id: "kgfb-bovitmeny", mode: "readwrite", startIn: "downloads" });
    if (!(await sajat(m))) { var al = null; try { al = await m.getDirectoryHandle(ALMAPPA); } catch (e) {} if (!al || !(await sajat(al))) throw hiba("masmappa"); m = al; }
    await tar("readwrite", function (s) { return s.put(m, "mappa"); }); return m;
  }
  function engedve(m) { return m.queryPermission ? m.queryPermission({ mode: "readwrite" }) : Promise.resolve("granted"); }
  async function engedelyt(m) { return (await engedve(m)) === "granted" || (m.requestPermission && (await m.requestPermission({ mode: "readwrite" })) === "granted"); }   // kérni csak kattintásból lehet

  /* ---------- letöltés, ellenőrzés, írás ---------- */
  async function lenyomat(b) { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
  async function lista() {
    var r = await fetch(LISTA + "?x=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw hiba("halozat"); var j = await r.json();
    if (!j || !/^\d+(\.\d+){1,3}$/.test(j.verzio) || !Array.isArray(j.fajlok) || !j.fajlok.length || j.fajlok.length > 40 || !j.fajlok.every(function (f) { return f && FAJLNEV.test(f.nev) && /^[0-9a-f]{64}$/.test(f.sha); }) || !j.fajlok.some(function (f) { return f.nev === "manifest.json"; })) throw hiba("lista");
    return j;
  }
  async function olvas(m, nev) { try { return await lenyomat(await (await (await m.getFileHandle(nev)).getFile()).arrayBuffer()); } catch (e) { return ""; } }
  async function csere(m, l) {
    if (!(await sajat(m))) throw hiba("masmappa");
    var mind = await Promise.all(l.fajlok.map(async function (f) { var r = await fetch(FORRAS + f.nev + "?h=" + f.sha.slice(0, 16), { cache: "no-store" }); if (!r.ok) throw hiba("halozat"); var b = await r.arrayBuffer(); if ((await lenyomat(b)) !== f.sha) throw hiba("elter"); return { nev: f.nev, sha: f.sha, b: b }; }));
    mind.sort(function (a, b) { return (a.nev === "manifest.json") - (b.nev === "manifest.json"); });
    for (var i = 0; i < mind.length; i++) {
      if ((await olvas(m, mind[i].nev)) === mind[i].sha) continue;
      var w = await (await m.getFileHandle(mind[i].nev, { create: true })).createWritable(); try { await w.write(mind[i].b); await w.close(); } catch (e) { try { await w.abort(); } catch (x) {} throw hiba("iras"); }
      if ((await olvas(m, mind[i].nev)) !== mind[i].sha) throw hiba("iras");
    }
  }

  /* ---------- több nyitott KGFB lap: ha a másikon adat van, várunk ---------- */
  var cs = window.BroadcastChannel ? new BroadcastChannel("kgfb-frissito") : null, foglaltE = function () { return false; }, masik = false;
  if (cs) cs.onmessage = function (e) { if (e.data === "ker" && foglaltE()) cs.postMessage("foglalt"); if (e.data === "foglalt") masik = true; };
  function masholFoglalt() { if (!cs) return Promise.resolve(false); masik = false; cs.postMessage("ker"); return new Promise(function (ok) { setTimeout(function () { ok(masik); }, 400); }); }

  /* egy verziót munkamenetenként egyszer próbálunk magunktól, hogy hiba esetén ne pörögjön újratöltésben */
  function probalt(v) { try { return sessionStorage.getItem(KIS) === v; } catch (e) { return false; } }
  function jegyez(v) { try { sessionStorage.setItem(KIS, v); } catch (e) {} }

  /* o: { verzio: a futó bővítményé, kattintas, indit: fn() → Promise<{ok,hiba}> (a bővítmény újraindítása), jelez: fn(szöveg) } */
  async function frissit(o) {
    var m = await mappa(); if (!m) return { mi: "nincsmappa" };
    var l = await lista(); if (!ujabb(l.verzio, o.verzio)) return { mi: "friss", verzio: l.verzio };
    if (!o.kattintas && probalt(l.verzio)) return { mi: "nemsikerult", verzio: l.verzio };
    if (o.kattintas ? !(await engedelyt(m)) : (await engedve(m)) !== "granted") return { mi: "engedely", verzio: l.verzio };
    if (foglaltE() || (await masholFoglalt())) return { mi: "foglalt", verzio: l.verzio };
    o.jelez("Frissítem a bővítményt (" + l.verzio + ")…"); jegyez(l.verzio); await csere(m, l);
    if (foglaltE()) return { mi: "foglalt", verzio: l.verzio };
    var r = await o.indit(); return r && r.ok ? { mi: "kesz", verzio: l.verzio } : { mi: r && r.hiba === "fut" ? "foglalt" : "kezi", verzio: l.verzio };
  }
  return { tamogatott: tamogatott, ujabb: ujabb, mappa: mappa, valaszt: valaszt, felejt: felejt, lista: lista, frissit: frissit, foglalt: function (f) { foglaltE = f; } };
})();
