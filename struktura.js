/* Közös logika: karrier-pozíciók, címkék, jogosultság-egyenérték, csapatstruktúra (users.felettes) és a Pipeline pilot hozzáférése.
   Használja: felhasznalok-szerk.html, pipeline-pilot.html. A jogosultságot továbbra is a régi mezők adják (role, modul, asszisztens, admin, extra);
   az új mezők (poz, cimkek, felettes) csak megnevezés és hierarchia. A pozíció kiválasztása állítja be a hozzá tartozó role-t. */
(function () {
  var ADMIN = "csikos.mate.ovb@gmail.com";
  var ROLES = { bl: 1, gts: 1, vezetojelolt: 1, reprezentans: 1, gyakornok: 1, asszisztens: 1 };   // mint az auth.js ROLES
  var RANK = ["bl", "gts", "vezetojelolt", "reprezentans", "gyakornok", "asszisztens"];   // mint az auth.js
  var rk = function (r) { var i = RANK.indexOf(r); return i < 0 ? RANK.length : i; };
  var isModRole = function (r) { return r === "reprezentans" || r === "vezetojelolt"; };
  var isLeadRole = function (r) { return r === "bl" || r === "gts"; };

  // magasról lefelé; rövid: jelvény, nev: lenyíló, leiras: súgó (title)
  var POZ = [
    { k: "ld", r: "LD", nev: "LD – Országos igazgató", leiras: "84 400 csapat ES/negyedév; 6× BL." },
    { k: "rd", r: "RD", nev: "RD – Régióigazgató", leiras: "36 000 csapat ES/negyedév; legalább 3× BL, 3× GST." },
    { k: "bd", r: "BD", nev: "BD – Területi igazgató", leiras: "10 000 csapat ES/negyedév; legalább 3× GST, 6× R2." },
    { k: "bl", r: "BL", nev: "BL – Területi vezető", leiras: "7 500 csapat ES/negyedév, 2 negyedéven át; legalább 1× GST, 4× R2, 2× R0." },
    { k: "gst", r: "GST", nev: "GST – Fiókvezető", leiras: "3 000 csapat ES/negyedév, 2 negyedéven át; a mérés 3× R2 és 2× R0 után kezdhető." },
    { k: "vr5", r: "VR5", nev: "VR5 – Projektvezető", leiras: "R5 feltételek; gyakornokot regisztrálhat és mentorálhat." },
    { k: "vr4", r: "VR4", nev: "VR4 – Projektvezető", leiras: "R4 feltételek; gyakornokot regisztrálhat és mentorálhat." },
    { k: "r5", r: "R5", nev: "R5 – Senior tanácsadó", leiras: "16 000 saját ES." },
    { k: "r4", r: "R4", nev: "R4 – Prémium tanácsadó", leiras: "8 000 saját ES." },
    { k: "r3", r: "R3", nev: "R3 – Tanácsadó", leiras: "Sikeres tanácsadói vizsga, önálló munkavégzés; 2 000 saját ES." },
    { k: "r2", r: "R2", nev: "R2 – Igényfelmérő", leiras: "Közös munka vezetővel; 500 saját ES." },
    { k: "r1", r: "R1", nev: "R1 – Junior reprezentáns", leiras: "Sikeres elemzővizsga, a tevékenység kezdete." },
    { k: "gyak", r: "R0", nev: "Gyakornok / R0 – Betanuló", leiras: "Felkészülés az elemzővizsgára." },
    { k: "assz", r: "Assz.", nev: "Asszisztens (főállás)", leiras: "Főállású asszisztens." }
  ];
  var BYK = {}; POZ.forEach(function (p, i) { p.i = i; BYK[p.k] = p; });
  var UNSET = { k: "", r: "R?", nev: "Válassz szintet", leiras: "Még nincs kiválasztva az R szint (R1–R5).", i: POZ.length - 2.5 };
  var TAGS = { vezetojelolt: "Vezetőjelölt", asszisztens: "Asszisztens", admin: "Admin" };

  // ---- a jogosultság, ahogy az auth.js számolja ----
  function entries(d, email) {
    var ents = [];
    if (d && ROLES[d.role]) ents.push({ role: d.role, modul: d.modul, admin: d.admin === true });
    (d && Array.isArray(d.extra) ? d.extra : []).forEach(function (x) { if (x && ROLES[x.role]) ents.push({ role: x.role, modul: x.modul, admin: x.admin === true }); });
    if (email === ADMIN && !ents.length) ents.push({ role: "bl", modul: 0, admin: true });
    return ents.sort(function (a, b) { return rk(a.role) - rk(b.role); });
  }
  var uniq = function (L) { return L.filter(function (x, i) { return L.indexOf(x) === i; }); };
  /* Összehasonlítható "jogosultság-ujjlenyomat": belépés, fő szerep, modulok, admin, asszisztensi jog, oldal-címkék, a Firestore-szabály szerinti admin. */
  function effective(d, email) {
    var ents = entries(d, email), ra = !!d && (d.role === "admin" || d.admin === true) || email === ADMIN;
    if (!ents.length) return { belep: false, szabalyAdmin: ra };
    var ms = [];
    ents.forEach(function (x) { if (isModRole(x.role) && { 1: 1, 2: 1, 3: 1 }[x.modul]) ms.push(+x.modul); });
    var role = ents[0].role, sz = ents.map(function (x) { return x.role; });
    var isAdmin = email === ADMIN || ents.some(function (x) { return x.admin; });
    var ass = !!(d && d.asszisztens) || sz.indexOf("asszisztens") > -1 || isLeadRole(role);
    var tags = (isAdmin ? ["admin"] : []).concat(uniq(sz), uniq(ms).map(function (m) { return "vj" + m; }), ass && sz.indexOf("asszisztens") < 0 ? ["asszisztens"] : []);
    return { belep: true, role: role, modul: ms.length ? Math.max.apply(null, ms) : 0, isAdmin: isAdmin, asszisztens: ass, tags: tags.sort(), szabalyAdmin: ra,
      mindenFeladat: sz.indexOf("asszisztens") > -1 || (ass && !isLeadRole(role)), kioszthato: !!(d && (d.asszisztens === true || sz.some(function (r) { return r === "gts" || r === "bl" || r === "asszisztens"; }))) };
  }

  // ---- megnevezés a meglévő mezőkből ----
  function effRole(d, email) { var e = entries(d, email); return e.length ? e[0].role : ""; }
  function compatible(k, role) {
    if (k === "ld" || k === "rd" || k === "bd" || k === "bl") return role === "bl";
    if (k === "gst") return role === "gts";
    if (k === "gyak") return role === "gyakornok";
    if (k === "assz") return role === "asszisztens";
    return isModRole(role);
  }
  function pozOf(d, email) {
    var role = effRole(d, email);
    if (d && BYK[d.poz] && compatible(d.poz, role)) return d.poz;
    return role === "bl" ? "bl" : role === "gts" ? "gst" : role === "gyakornok" ? "gyak" : role === "asszisztens" ? "assz" : "";
  }
  function poz(d, email) { return BYK[pozOf(d, email)] || UNSET; }
  function hasAss(d) { return (Array.isArray(d && d.extra) ? d.extra : []).some(function (x) { return x && x.role === "asszisztens"; }); }
  /* A címkék a jogosultságot adó mezőkből következnek (a "cimkek" tömb ezek tükre). */
  function tagsOf(d, email) {
    var ents = entries(d, email), eff = ents.length ? ents[0].role : "", out = [];
    var has = function (r) { return ents.some(function (x) { return x.role === r; }); };
    if (has("vezetojelolt")) out.push("vezetojelolt");
    if (eff !== "asszisztens" && (has("asszisztens") || (!!(d && d.asszisztens) && !isLeadRole(eff)))) out.push("asszisztens");
    if (email === ADMIN || (d && d.admin === true) || ents.some(function (x) { return x.admin; })) out.push("admin");
    return out;
  }
  function modulOf(d, email) { var e = effective(d, email); return e.belep ? e.modul : 0; }
  /* A fő és a vezetőjelölt címkén, asszisztensen kívüli további (régi, kétpozíciós) bejegyzések */
  function otherRoles(d, email) {
    var ents = entries(d, email), eff = ents.length ? ents[0].role : "";
    return uniq(ents.map(function (x) { return x.role; })).filter(function (r) { return r !== eff && r !== "vezetojelolt" && r !== "asszisztens"; });
  }

  var copy = function (x) { return Object.assign({}, x); };
  function finish(d, patch, email) {   // a cimkek tükör frissítése
    var next = Object.assign({}, d, patch);
    patch.cimkek = tagsOf(next, email);
    return patch;
  }
  /* Pozíció beállítása. Visszaad egy részleges módosítást (patch): csak a változó mezők. Ha a pozícióhoz tartozó szerep megegyezik
     a jelenlegivel, a jogosultságot adó mezőkhöz nem nyúl. */
  function setPoz(d, k, email) {
    if (!BYK[k]) return {};
    var cur = effRole(d, email), tags = tagsOf(d, email), vj = tags.indexOf("vezetojelolt") > -1;
    var target = k === "ld" || k === "rd" || k === "bd" || k === "bl" ? "bl" : k === "gst" ? "gts" : k === "gyak" ? "gyakornok" : k === "assz" ? "asszisztens" : vj ? "vezetojelolt" : "reprezentans";
    if (target === cur) return finish(d, { poz: k }, email);
    var ents = entries(d, email), modul = modulOf(d, email), anyAdmin = d.admin === true || ents.some(function (x) { return x.admin; }) || d.role === "admin";
    var extra = [];
    if (target !== "asszisztens" && (ents.some(function (x) { return x.role === "asszisztens"; }) || (d.asszisztens === true && !isLeadRole(cur)))) extra.push({ role: "asszisztens", modul: 0, admin: false });
    if (vj && isLeadRole(target)) extra.push({ role: "vezetojelolt", modul: modul, admin: false });
    return finish(d, { poz: k, role: target, modul: isModRole(target) ? modul : 0, asszisztens: isLeadRole(target), admin: anyAdmin, extra: extra }, email);
  }
  function setTag(d, tag, on, email) {
    var extra = (Array.isArray(d.extra) ? d.extra : []).map(copy), eff = effRole(d, email), patch = {};
    if (tag === "admin") {
      patch.admin = !!on;
      if (!on) { patch.extra = extra.map(function (x) { x.admin = false; return x; }); if (d.role === "admin") patch.role = "reprezentans"; }
    } else if (tag === "asszisztens") {
      if (eff === "asszisztens") return {};   // ez a pozíciója, nem címke
      if (on) { if (!hasAss(d)) extra.push({ role: "asszisztens", modul: 0, admin: false }); patch.extra = extra; patch.asszisztens = isLeadRole(eff); }
      else {
        patch.extra = extra.filter(function (x) { return x.role !== "asszisztens"; }); patch.asszisztens = isLeadRole(eff);
        if (d.admin !== true && extra.some(function (x) { return x.role === "asszisztens" && x.admin; })) patch.admin = true;
        if (d.role === "asszisztens") { patch.role = eff; patch.modul = isModRole(eff) ? modulOf(d, email) : 0; var i = patch.extra.findIndex(function (x) { return x.role === eff; }); if (i > -1) { patch.admin = d.admin === true || !!patch.extra[i].admin; patch.extra.splice(i, 1); } }
      }
    } else if (tag === "vezetojelolt") {
      var modul = modulOf(d, email);
      if (on) {
        if (d.role === "reprezentans") { patch.role = "vezetojelolt"; }
        else if (!extra.some(function (x) { return x.role === "vezetojelolt"; }) && d.role !== "vezetojelolt") { extra.push({ role: "vezetojelolt", modul: modul, admin: false }); patch.extra = extra; }
      } else {
        patch.extra = extra.filter(function (x) { return x.role !== "vezetojelolt"; });
        if (d.admin !== true && extra.some(function (x) { return x.role === "vezetojelolt" && x.admin; })) patch.admin = true;
        if (d.role === "vezetojelolt") patch.role = "reprezentans";
      }
    }
    return finish(d, patch, email);
  }
  function setModul(d, m, email) {
    var extra = (Array.isArray(d.extra) ? d.extra : []).map(copy), patch = {};
    if (isModRole(d.role)) patch.modul = +m;
    if (extra.some(function (x) { return isModRole(x.role); })) patch.extra = extra.map(function (x) { if (isModRole(x.role)) x.modul = +m; return x; });
    return finish(d, patch, email);
  }
  function removeRole(d, role, email) {
    var extra = (Array.isArray(d.extra) ? d.extra : []).map(copy), patch = {};
    var gone = extra.filter(function (x) { return x.role === role; });
    patch.extra = extra.filter(function (x) { return x.role !== role; });
    if (gone.some(function (x) { return x.admin; })) patch.admin = true;
    if (d.role === role) {   // a fő bejegyzés volt: a legmagasabb megmaradó lép a helyére
      var next = entries(Object.assign({}, d, { role: "", extra: patch.extra }), "")[0];
      if (next) { patch.role = next.role; patch.modul = isModRole(next.role) ? +next.modul || 0 : 0; var i = patch.extra.findIndex(function (x) { return x.role === next.role; }); if (i > -1) patch.extra.splice(i, 1); patch.admin = d.admin === true || !!next.admin || !!patch.admin; }
    }
    return finish(d, patch, email);
  }

  // ---- struktúra ----
  var mgr = function (d) { return String((d && d.felettes) || "").toLowerCase().trim(); };
  function childMap(users) {   // users: { email: doc }
    var ch = {};
    Object.keys(users).forEach(function (e) { var m = mgr(users[e]); if (m && m !== e && users[m]) (ch[m] = ch[m] || []).push(e); });
    return ch;
  }
  function descendants(users, email, ch) {
    ch = ch || childMap(users);
    var seen = {}, out = [], q = (ch[email] || []).slice(); seen[email] = 1;
    while (q.length) { var e = q.shift(); if (seen[e]) continue; seen[e] = 1; out.push(e); q.push.apply(q, ch[e] || []); }
    return out;
  }
  function canManage(users, email, managerEmail) {   // lehet-e managerEmail az email felettese
    return !managerEmail || (managerEmail !== email && !!users[managerEmail] && descendants(users, email).indexOf(managerEmail) < 0);
  }
  function sorter(users) {
    return function (a, b) { return (poz(users[a], a).i - poz(users[b], b).i) || String(users[a].name || a).localeCompare(String(users[b].name || b), "hu"); };
  }
  function tree(users) {
    var ch = childMap(users), s = sorter(users), seen = {}, orphan = {}, loop = {};
    var roots = Object.keys(users).filter(function (e) { var m = mgr(users[e]); if (m && (!users[m] || m === e)) orphan[e] = m; return !m || !users[m] || m === e; }).sort(s);
    function node(e) { seen[e] = 1; var kids = (ch[e] || []).filter(function (c) { return !seen[c]; }).sort(s).map(node); return { email: e, kids: kids, total: kids.reduce(function (n, k) { return n + 1 + k.total; }, 0) }; }
    var out = roots.map(node);
    Object.keys(users).sort(s).forEach(function (e) { if (!seen[e]) { loop[e] = 1; out.push(node(e)); } });   // körbeérő (hibás) lánc: se vesszen el senki
    return { roots: out, orphan: orphan, loop: loop };
  }

  // ---- Pipeline pilot hozzáférés ----
  /* cfg = pp_cfg/main. Akinek a fában van beosztottja, a saját lapja(i) mellett a teljes alatta lévő ág lapjait látja (a kézi vezető-lista
     ilyenkor nem számít); akinek a fában nincs beosztottja, annál a kézi lista érvényes. A pipeline-pilot.gs ppAcc_ ugyanezt csinálja. */
  function accOf(cfg, users) {
    var acc = {}, sz = cfg.szemelyek || {}, ch = childMap(users || {}), own = {};
    var get = function (e, nev) { return acc[e] = acc[e] || { tabs: [], sajat: [], vezeto: false, nev: nev || "" }; };
    Object.keys(sz).forEach(function (t) { var e = String(sz[t].email || "").toLowerCase().trim(); if (!e) return; var a = get(e, sz[t].nev); if (a.tabs.indexOf(t) < 0) a.tabs.push(t); a.sajat.push(t); (own[e] = own[e] || []).push(t); });
    Object.keys(ch).forEach(function (e) {
      var add = []; descendants(users, e, ch).forEach(function (x) { (own[x] || []).forEach(function (t) { if (add.indexOf(t) < 0) add.push(t); }); });
      if (!add.length && !acc[e]) return;
      var a = get(e, users[e].name);
      add.forEach(function (t) { if (a.tabs.indexOf(t) < 0) { a.tabs.push(t); a.vezeto = true; } });
    });
    Object.keys(cfg.vezetok || {}).forEach(function (e0) {
      var e = e0.toLowerCase().trim(), L = cfg.vezetok[e0] || []; if (!e || !L.length || ch[e]) return;
      var a = get(e); a.vezeto = true; L.forEach(function (t) { if (sz[t] && a.tabs.indexOf(t) < 0) a.tabs.push(t); });
    });
    return acc;
  }
  var accKey = function (a) { return JSON.stringify([(a.tabs || []).slice().sort(), (a.sajat || []).slice().sort(), !!a.vezeto, a.nev || ""]); };
  /* A pp_acc dokumentumok igazítása a fához (csak az admin tudja írni). Visszaad: hány dokumentum változott. */
  async function syncPilot(db, Fs, users) {
    var c = await Fs.getDoc(Fs.doc(db, "pp_cfg", "main"));
    if (!c.exists() || !c.data().szemelyek || !Object.keys(c.data().szemelyek).length) return 0;
    if (!users) { users = {}; (await Fs.getDocs(Fs.collection(db, "users"))).docs.forEach(function (d) { users[d.id] = d.data(); }); }
    var acc = accOf(c.data(), users), old = await Fs.getDocs(Fs.collection(db, "pp_acc")), have = {}, bt = Fs.writeBatch(db), n = 0;
    old.docs.forEach(function (d) { have[d.id] = d.data(); if (!acc[d.id]) { bt.delete(d.ref); n++; } });
    Object.keys(acc).forEach(function (e) { if (have[e] && accKey(have[e]) === accKey(acc[e])) return; bt.set(Fs.doc(db, "pp_acc", e), Object.assign({}, acc[e], { at: Fs.serverTimestamp() })); n++; });
    if (n) await bt.commit();
    return n;
  }

  window.CSKS = { ADMIN: ADMIN, POZ: POZ, BYK: BYK, UNSET: UNSET, TAGS: TAGS, effective: effective, entries: entries, effRole: effRole, pozOf: pozOf, poz: poz, tagsOf: tagsOf, modulOf: modulOf, otherRoles: otherRoles,
    setPoz: setPoz, setTag: setTag, setModul: setModul, removeRole: removeRole, childMap: childMap, descendants: descendants, canManage: canManage, sorter: sorter, tree: tree, accOf: accOf, syncPilot: syncPilot };
})();
