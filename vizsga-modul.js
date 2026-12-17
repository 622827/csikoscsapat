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
  /* Pontjavaslat a kifejtős / számolós válaszokra a megoldókulcs alapján (a javító dönt, ez csak segítség).
     A kulcs "kulcsszavak" (vagy "terms") tömbje, ha van; különben a kulcs szövegéből: a számok (2× súllyal) és a tartalmas szavak.
     Visszaad: { p: javasolt pont (fél pontra kerekítve), hit: [megtalált], miss: [hiányzó] } vagy null, ha nincs mihez mérni. */
  VZ.suggest = function (leaf, v, k) {
    if (!k || leaf.options || (!k.answer && !k.kulcsszavak && !k.terms)) return null;
    var txt = Array.isArray(v) ? v.join(" ") : String(v == null ? "" : v);
    var deacc = function (x) { return String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
    var PT = /\(\s*(\d+(?:[.,]\d+)?)\s*p(?:ont)?\.?\s*\)/gi;   // pontjelölés a kulcsban: „(2p)”, „(1 pont)”
    var nums = function (x) { return (String(x).replace(PT, " ").replace(/(\d)[\s\u00a0.](?=\d{3}\b)/g, "$1").match(/\d+(?:,\d+)?/g) || []).filter(function (n) { return n.length > 1 || +n > 0; }); };
    var STOP = " amely amelyik ahol akkor illetve vagy hogy mert ezert mint csak meg mar nem igen lehet kell lesz volt van vannak ennek annak ezek azok ugyanis tehat pedig valamint akar minden kulonben ilyen olyan ahogy amikor eseten alapjan szerint kozott soran mellett nelkul altal miatt utan elott alatt felett eseteben mindenki akinek akiknek pelda peldaul ";
    var stem = function (w) { return w.length > 7 ? w.slice(0, 6) : w; };
    var words = function (x) { return deacc(String(x).replace(PT, " ")).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(function (w) { return w.length >= 5 && !/^\d+$/.test(w) && STOP.indexOf(" " + w + " ") < 0; }); };
    var qt = (leaf.item && leaf.part ? leaf.item.text + " " : "") + (leaf.text || ""), qNums = nums(qt), qWords = words(qt).map(stem);
    var aNums = nums(txt), aWords = words(txt).map(stem), aFlat = deacc(txt);
    function score(src, isList) {   // egy kulcsrész kifejezéseinek összevetése a válasszal
      var terms = [], seen = {};
      var add = function (t, w) { var key = (w === 2 ? "#" : "") + t; if (!seen[key]) { seen[key] = 1; terms.push({ t: t, w: w }); } };
      if (isList) src.forEach(function (t) { add(String(t), /^\s*[\d\s.,]+\s*(ft|%)?\s*$/i.test(String(t)) ? 2 : 1); });
      else {
        nums(src).forEach(function (n) { add(n, 2); }); words(src).forEach(function (w) { add(w, 1); });
        terms = terms.filter(function (o) { return o.w === 2 ? qNums.indexOf(o.t) < 0 : qWords.indexOf(stem(o.t)) < 0; });   // a kérdésben megadott adat nem bizonyítja a tudást
      }
      var hit = [], miss = [], got = 0, all = 0, orig = {};   // a hiányzó szót az eredeti (ékezetes) alakjában mutatjuk
      if (!isList) String(src).split(/[^0-9A-Za-zÀ-ž]+/).forEach(function (w) { var d = deacc(w); if (d && !orig[d]) orig[d] = w.toLowerCase(); });
      terms.forEach(function (o) {
        var ok;
        if (o.w === 2) { var n = nums(o.t)[0] || o.t.replace(/\D/g, ""); ok = aNums.indexOf(n) >= 0; }
        else if (/\s/.test(o.t.trim())) ok = aFlat.indexOf(deacc(o.t.trim())) >= 0;
        else { var s0 = stem(deacc(o.t)); ok = aWords.some(function (w) { return w === s0 || (s0.length >= 5 && w.indexOf(s0.slice(0, 5)) === 0); }); }
        all += o.w; if (ok) { got += o.w; hit.push(o.t); } else miss.push(orig[o.t] || o.t);
      });
      return { all: all, ratio: all ? Math.min(1, (got / all) / 0.65) : null, hit: hit, miss: miss };   // kb. a kulcs kétharmada elég a teljes ponthoz
    }
    var list = k.kulcsszavak || k.terms, parts = [];
    if (Array.isArray(list) && list.length) parts.push({ text: "", max: leaf.points, r: score(list, true) });
    else {
      var src = String(k.answer), m, last = 0; PT.lastIndex = 0;
      while ((m = PT.exec(src))) { parts.push({ text: src.slice(last, m.index).replace(/^[\s.;,:–-]+|[\s.;,:–-]+$/g, ""), max: parseFloat(m[1].replace(",", ".")) }); last = PT.lastIndex; }
      var rest = src.slice(last).replace(/^[\s.;,:–-]+|[\s.;,:–-]+$/g, "");
      if (!parts.length) parts.push({ text: rest, max: leaf.points });
      else if (rest.length > 3 && parts.length) parts[parts.length - 1].text += ". " + rest;
      var sum = parts.reduce(function (a, q) { return a + q.max; }, 0);
      if (sum > 0 && Math.abs(sum - leaf.points) > 0.01) parts.forEach(function (q) { q.max = q.max * leaf.points / sum; });   // a pontjelölések összege eltér a kérdés pontjától: arányosan
      parts.forEach(function (q) {
        q.r = score(q.text, false);
        // a részen belül mondatonként is (pl. „Pozitív lista: … Negatív lista: …”), hogy látszódjon, melyik elem hiányos
        var ss = q.text.split(/(?<=[.;])\s+(?=[A-ZÁÉÍÓÖŐÚÜŰ])/).map(function (t) { return t.trim(); }).filter(function (t) { return t.length > 3; });
        if (ss.length > 1) q.subs = ss.map(function (t) { var r = score(t, false); return { text: t, ratio: r.ratio, hit: r.hit, miss: r.miss }; }).filter(function (x) { return x.ratio != null; });
      });
    }
    parts = parts.filter(function (q) { return q.r.all > 0; });
    if (!parts.length) return null;
    var tot = 0, hit = [], miss = [];
    parts.forEach(function (q) {
      q.p = txt.trim() ? Math.round(q.r.ratio * q.max * 2) / 2 : 0; tot += q.p;
      q.hit = q.r.hit; q.miss = q.r.miss; hit = hit.concat(q.hit); miss = miss.concat(q.miss); delete q.r;
    });
    return { p: Math.min(leaf.points, Math.round(tot * 2) / 2), parts: parts, hit: hit, miss: miss };
  };
  /* A válasz szövege, a kulcs alapján megtalált kifejezések kiemelésével (<mark>). */
  VZ.markAns = function (txt, hits) {
    var deacc = function (x) { return String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
    var hs = (hits || []).map(function (h) { return deacc(h); }), hn = hs.filter(function (h) { return /^\d/.test(h); }).map(function (h) { return h.replace(/\D/g, ""); });
    var hw = hs.filter(function (h) { return !/^\d/.test(h); }).map(function (h) { return h.length > 7 ? h.slice(0, 6) : h; });
    return String(txt == null ? "" : txt).split(/(\s+)/).map(function (tok) {
      var e = VZ.esc(tok), w = deacc(tok).replace(/[^a-z0-9]/g, ""), d = tok.replace(/\D/g, "");
      var ok = (w.length >= 5 && hw.some(function (h) { return w === h || (h.length >= 5 && w.indexOf(h.slice(0, 5)) === 0); })) || (d.length > 1 && hn.indexOf(d) >= 0);
      return ok ? "<mark>" + e + "</mark>" : e;
    }).join("").replace(/\n/g, "<br>");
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
