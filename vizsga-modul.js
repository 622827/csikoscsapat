/* Szakmai szombat vizsga – közös segédfüggvények (vizsgázó modul, vizsgakezelő, vizsgaoldal).
   A kérdéssor és a megoldókulcs NEM ebben a repóban van: a Firestore vizsgak/{id}/titkos dokumentumaiban,
   a kérdések csak a vizsga megnyitásakor olvashatók, a kulcs csak a javítóknak. */
(function () {
  var VZ = window.VZ = {};
  VZ.DEFAULT_ID = "szszv-2026-12";
  VZ.id = function () {
    var v = ""; try { v = new URLSearchParams(location.search).get("v") || ""; } catch (e) {}
    return /^[a-z0-9-]{3,40}$/.test(v) ? v : VZ.DEFAULT_ID;
  };

  /* Kérdéssor felépítése:
     { title, sections: [ { id, title, intro, optional, items: [ item ] } ] }
     item: { id, type: "mc"|"multi"|"text"|"long"|"calc"|"group", text, points, options?, hint?, parts? }
     A "group" csak keret (bevezető szöveg), a válasz a parts elemeire jön. */
  VZ.leaves = function (Q) {
    var out = [];
    (Q && Q.sections || []).forEach(function (s, si) {
      (s.items || []).forEach(function (it, ii) {
        var num = (s.num || s.id) + "/" + (ii + 1);
        if (it.type === "group" && it.parts && it.parts.length) {
          it.parts.forEach(function (p) {
            out.push({ id: p.id, sec: s.id, si: si, item: it, part: p, type: p.type, text: p.text, points: +p.points || 0,
              options: p.options, hint: p.hint, label: num + " " + (p.label || ""), optional: !!s.optional });
          });
        } else {
          out.push({ id: it.id, sec: s.id, si: si, item: it, type: it.type, text: it.text, points: +it.points || 0,
            options: it.options, hint: it.hint, label: num, optional: !!s.optional });
        }
      });
    });
    return out;
  };
  VZ.maxPoints = function (Q, withOptional) {
    return VZ.leaves(Q).reduce(function (a, l) { return a + (l.optional && !withOptional ? 0 : l.points); }, 0);
  };
  VZ.answered = function (leaf, v) {
    if (v == null) return false;
    if (Array.isArray(v)) return v.length > 0;
    return String(v).trim().length > 0;
  };
  /* Gépi pont a feleletválasztós kérdésekre (a kulcs "correct" tömbje alapján).
     Egy választás: talált = teljes pont. Több választás: csak a hibátlan halmaz ér pontot. Más típusra null. */
  VZ.auto = function (leaf, v, key) {
    var k = key && key[leaf.id];
    if (!k || !Array.isArray(k.correct) || (leaf.type !== "mc" && leaf.type !== "multi")) return null;
    var a = Array.isArray(v) ? v.slice() : (v == null || v === "" ? [] : [v]);
    a = a.map(Number).sort(); var c = k.correct.map(Number).sort();
    return a.length === c.length && a.every(function (x, i) { return x === c[i]; }) ? leaf.points : 0;
  };
  // Válaszlehetőségek személyenként kevert sorrendje (ugyanannál az embernél mindig ugyanaz).
  // A tárolt válasz továbbra is az eredeti sorszám, így a kulcs és a javítás nem változik.
  // Helyben marad: a "Mindhárom… / Egyik sem / Nincs… / Soha" típusú lehetőség és a csak számokból álló lista.
  VZ.order = function (l, seed) {
    var n = (l.options || []).length, idx = [], i;
    for (i = 0; i < n; i++) idx.push(i);
    if (n < 3) return idx;
    var numeric = l.options.every(function (o) { return /^[\s\d.,%~–-]*(ft|%|év|hónap|nap|perc|óra)?[\s\d.,%]*$/i.test(String(o).trim()); });
    if (numeric) return idx;
    var pin = /^(mindh|mindkett|mind a|mindegyik|egyik sem|egyik se|nincs|soha|egyik válasz|a fentiek|fentiek)/i;
    var free = idx.filter(function (k) { return !pin.test(String(l.options[k]).trim()); });
    var h = 2166136261, str = String(seed) + "|" + l.id;
    for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    function rnd() { h = (h + 0x6D2B79F5) | 0; var t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    var sh = free.slice();
    for (i = sh.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = sh[i]; sh[i] = sh[j]; sh[j] = x; }
    var out = [], q = 0;
    idx.forEach(function (k) { out.push(pin.test(String(l.options[k]).trim()) ? k : sh[q++]); });
    return out;
  };
  VZ.letter = function (i) { return "ABCDEFGH".charAt(i); };
  VZ.passPoints = function (meta, max) { return Math.ceil((max || 0) * ((meta && meta.passPct) || 75) / 100); };
  VZ.fmtPts = function (n) { n = Math.round((+n || 0) * 10) / 10; return String(n).replace(".", ","); };
  VZ.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  /* Egyszerű formázás a kérdésszövegben: **félkövér**, sortörés */
  VZ.rich = function (s) { return VZ.esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>"); };
  VZ.waitCSK = function () {
    return new Promise(function (res) {
      (function w() { if (window.CSK && window.CSK.ready) window.CSK.ready.then(function () { res(window.CSK); }); else setTimeout(w, 80); })();
    });
  };
})();
