/* Közös logika: karrier-pozíciók, címkék, jogosultság-egyenérték, csapatstruktúra (users.felettes) és a Pipeline pilot hozzáférése.
   Használja: felhasznalok-szerk.html, pipeline-pilot.html. A jogosultságot továbbra is a régi mezők adják (role, modul, asszisztens, admin, extra);
   az új mezők (poz, cimkek, felettes) csak megnevezés és hierarchia. A pozíció kiválasztása állítja be a hozzá tartozó role-t. */
(function () {
  var ADMIN = "csikos.mate.ovb@gmail.com";
  var PIPE_GYOKER = ADMIN;   // a Pipeline csapata: ő és a teljes alatta lévő ág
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
  var TAGS = { vezetojelolt: "Vezetőjelölt", asszisztens: "Asszisztens", admin: "Admin", hitelspec: "Hitelspecialista", szamlaspec: "Számlaspecialista" };
  var SPEC = ["hitelspec", "szamlaspec"];   // tiszta megnevezés: nem ad jogosultságot, csak a "cimkek" tömbben él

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
    if (!ents.length || (d && d.inaktiv === true && email !== ADMIN)) return { belep: false, szabalyAdmin: ra && !(d && d.inaktiv === true && email !== ADMIN) };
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
  var specOf = function (d) { return SPEC.filter(function (t) { return !!d && Array.isArray(d.cimkek) && d.cimkek.indexOf(t) > -1; }); };
  /* A jogosultsági címkék a jogosultságot adó mezőkből következnek (a "cimkek" tömb ezek tükre); a specialista címkék csak a "cimkek"-ben vannak. */
  function tagsOf(d, email) {
    var ents = entries(d, email), eff = ents.length ? ents[0].role : "", out = [];
    var has = function (r) { return ents.some(function (x) { return x.role === r; }); };
    if (has("vezetojelolt")) out.push("vezetojelolt");
    if (eff !== "asszisztens" && (has("asszisztens") || (!!(d && d.asszisztens) && !isLeadRole(eff)))) out.push("asszisztens");
    if (email === ADMIN || (d && d.admin === true) || ents.some(function (x) { return x.admin; })) out.push("admin");
    return out.concat(specOf(d));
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
    if (SPEC.indexOf(tag) > -1) return { cimkek: tagsOf(Object.assign({}, d, { cimkek: SPEC.filter(function (t) { return t === tag ? !!on : specOf(d).indexOf(t) > -1; }) }), email) };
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
  var kivul = function (d) { return !!d && d.kivul === true && !mgr(d); };   // "Struktúrán kívül": a fa mellett áll, nem hiányzik a felettese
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

  // ---- felettesi lánc ("osok"): a Firestore-szabály ebből dönti el, ki van egy vezető ágában ----
  /* osok = [felettes, annak felettese, …]. anchor: vezetői nézetben a saját dokumentumunk, a fölötte lévőket nem látjuk, ezért annak a tárolt osok-ja folytatja. */
  function chain(users, email, anchor) {
    var out = [], seen = {}, cur = email; seen[email] = 1;
    for (;;) {
      if (anchor && cur === anchor) { (users[cur].osok || []).forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } }); return out; }
      var m = mgr(users[cur]); if (!m || !users[m] || seen[m]) return out;
      seen[m] = 1; out.push(m); cur = m;
    }
  }
  /* A tárolt és a helyes lánc eltérései: [{ e, osok }]; a list sorrendjében (felülről lefelé kell írni). */
  function osokDiff(users, list, anchor) {
    var out = [];
    (list || Object.keys(users)).forEach(function (e) {
      if (!users[e] || users[e]._virtual || e === anchor) return;
      var o = chain(users, e, anchor);
      if (JSON.stringify(o) !== JSON.stringify(users[e].osok || [])) out.push({ e: e, osok: o });
    });
    return out;
  }

  // ---- vezetői jogok (GST-től felfelé): ugyanaz a logika, mint a firestore-szabalyok-felhasznalok.txt-ben ----
  var RANKS = { ld: 13, rd: 12, bd: 11, bl: 10, gst: 9, vr5: 8, vr4: 7, r5: 6, r4: 5, r3: 4, r2: 3, r1: 2, gyak: 0 };
  var rankOfPoz = function (k) { return RANKS[k] !== undefined ? RANKS[k] : 1; };   // "" (szint még nincs kiválasztva) = 1
  function isLeader(d) { return !!d && d.inaktiv !== true && isLeadRole(d.role); }
  function rankOfDoc(d) {
    var p = d.poz || "";
    if (d.role === "bl") return p === "ld" || p === "rd" || p === "bd" ? RANKS[p] : RANKS.bl;
    if (d.role === "gts") return RANKS.gst;
    if (isModRole(d.role)) return /^v?r\d$/.test(p) ? rankOfPoz(p) : 1;
    if (d.role === "gyakornok") return 0;
    return 99;   // főállású asszisztens, admin, ismeretlen: vezető nem nyúlhat hozzá
  }
  function leaderPozok(me) { var r = rankOfDoc(me); return POZ.filter(function (p) { return p.k !== "assz" && rankOfPoz(p.k) < r; }); }
  /* Mit tehet a "me" vezető a "d" emberrel: null = semmit; { alap: név, felettes; minden: pozíció, címke, modul, inaktiválás is } */
  function leaderCan(users, meEmail, email) {
    var me = users[meEmail], d = users[email];
    if (!isLeader(me) || !d || email === meEmail || email === ADMIN) return null;
    if (chain(users, email, meEmail).indexOf(meEmail) < 0) return null;
    if (d.admin === true || d.role === "admin" || rankOfDoc(d) >= rankOfDoc(me)) return null;
    return { alap: true, minden: !(d.extra && d.extra.length) };
  }
  function roleForPoz(k, vj) { return k === "gst" ? "gts" : k === "bl" || k === "bd" || k === "rd" || k === "ld" ? "bl" : k === "gyak" ? "gyakornok" : k === "assz" ? "asszisztens" : vj ? "vezetojelolt" : "reprezentans"; }
  /* Vezető által mentett módosítás: c = { name, poz, vj, modul, felettes, inaktiv, hitelspec, szamlaspec } (csak a változó kulcsok). Admin és Asszisztens jogot nem érint. */
  function leaderPatch(d, c, email) {
    var patch = {};
    if (c.name !== undefined && c.name !== (d.name || "")) patch.name = c.name;
    if (c.felettes !== undefined && c.felettes !== mgr(d)) patch.felettes = c.felettes;
    if (c.inaktiv !== undefined && c.inaktiv !== (d.inaktiv === true)) patch.inaktiv = c.inaktiv;
    var curPoz = pozOf(d, email), k = c.poz !== undefined ? c.poz : curPoz, vj = c.vj !== undefined ? c.vj : d.role === "vezetojelolt";
    var changed = (c.poz !== undefined && c.poz !== curPoz) || (c.vj !== undefined && c.vj !== (d.role === "vezetojelolt"));
    if (changed) {
      var role = roleForPoz(k, vj);
      if (k !== curPoz) patch.poz = k;
      if (role !== d.role) { patch.role = role; patch.asszisztens = isLeadRole(role) || (d.asszisztens === true && !isLeadRole(d.role)); if (!isModRole(role)) patch.modul = 0; }
    }
    var next = Object.assign({}, d, patch);
    if (c.modul !== undefined && isModRole(next.role) && +c.modul !== (+d.modul || 0)) { patch.modul = +c.modul; next.modul = +c.modul; }
    var had = specOf(d), spec = SPEC.filter(function (t) { return c[t] !== undefined ? !!c[t] : had.indexOf(t) > -1; });
    next.cimkek = spec;
    if (Object.keys(patch).length || spec.join() !== had.join()) patch.cimkek = tagsOf(next, email);
    return patch;
  }
  /* Új munkatárs vezetőtől: a teljes dokumentum. */
  function leaderNew(c) {
    var k = c.poz || "", role = roleForPoz(k, !!c.vj);
    var d = { name: c.name || "", role: role, modul: isModRole(role) ? +c.modul || 0 : 0, asszisztens: isLeadRole(role), admin: false, extra: [], felettes: c.felettes, inaktiv: false };
    if (k) d.poz = k;
    d.cimkek = SPEC.filter(function (t) { return !!c[t]; });
    d.cimkek = tagsOf(d, "");
    return d;
  }

  // ---- Pipeline pilot hozzáférés ----
  /* cfg = pp_cfg/main. Csak a Csikós csapat (PIPE_GYOKER ága) kap lapot. Akinek a fában van beosztottja, a saját lapja(i) mellett a teljes alatta lévő ág lapjait látja (a kézi vezető-lista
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
    // specialisták (Hitel-/Számlaspecialista címke): a lapok nevét kapják, hogy a nekik jelölt sorokat lekérdezhessék (a sorokat a szabály szűri)
    var allTabs = {}; Object.keys(sz).forEach(function (t) { allTabs[t] = String(sz[t].nev || t); });
    Object.keys(users || {}).forEach(function (e) {
      var sp = specOf(users[e]); if (!sp.length || !Object.keys(allTabs).length) return;
      var a = get(e, users[e].name); a.spec = allTabs; a.specT = sp;
    });
    Object.keys(users || {}).forEach(function (e) { if (users[e].inaktiv === true && e !== ADMIN) delete acc[e]; });
    /* Pipeline-t csak a Csikós csapat kap: a PIPE_GYOKER és a teljes alatta lévő ág (tulajdonos, 2026-12-24). Aki ezen kívül van (pl. a felettese is),
       lapot nem lát; ha specialista, csak a neki jelölt ügyeket. */
    var csapat = {}; if (users && users[PIPE_GYOKER]) [PIPE_GYOKER].concat(descendants(users, PIPE_GYOKER, ch)).forEach(function (e) { csapat[e] = 1; }); else csapat = null;
    if (csapat) Object.keys(acc).forEach(function (e) {
      if (csapat[e]) return;
      if (!acc[e].spec) { delete acc[e]; return; }
      acc[e].tabs = []; acc[e].sajat = []; acc[e].vezeto = false;
    });
    // a nem admin vezető a pp_cfg-t és a users listát nem olvashatja: a lapok gazdája (kie) és a saját ága (fa) ide kerül
    Object.keys(acc).forEach(function (e) {
      var a = acc[e]; a.kie = {};
      a.tabs.forEach(function (t) { var x = sz[t] && String(sz[t].email || "").toLowerCase().trim(); if (x) a.kie[t] = x; });
      if (ch[e] && (!csapat || csapat[e])) { a.fa = {}; [e].concat(descendants(users, e, ch)).forEach(function (x) { a.fa[x] = { nev: users[x].name || "", felettes: x === e ? "" : mgr(users[x]) }; }); }
    });
    return acc;
  }
  var sortedKv = function (o, f) { return Object.keys(o || {}).sort().map(function (k) { return [k, f(o[k])]; }); };
  var accKey = function (a) { return JSON.stringify([(a.tabs || []).slice().sort(), (a.sajat || []).slice().sort(), !!a.vezeto, a.nev || "",
    sortedKv(a.kie, String), sortedKv(a.fa, function (x) { return [x.nev || "", x.felettes || ""]; }), sortedKv(a.spec, String), (a.specT || []).slice().sort()]); };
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

  // ---- csapatteljesítmény a fa alapján (a pilot használja; az éles oldalak később ugyanerre válthatnak) ----
  /* Csapat = a vezető maga + az egész alatta lévő ág. Teljesítmény = 100% Leadva + Elszámolt ES termelési hónaponként, mint az oldalon ma.
     Az inaktív emberek egysége is beleszámít (akinek van egysége, az a negyedévben marad). */
  var LIVE_CSK = ["csikos mate", "toth oszkar", "szilagyi gyongyi", "gulyas anna"];   // mint a negyedev.html CSK_MEMBERS
  var plain = function (t) { return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); };
  var num = function (v) { if (typeof v === "number") return v; var s = String(v == null ? "" : v).replace(/[\s\u00a0]/g, "").replace(/(ES|Ft)$/i, "").replace(",", "."); return s && !isNaN(+s) ? +s : 0; };
  var monthKey = function (v) { var d = String(v == null ? "" : v).replace(/\D/g, ""); return d.length >= 6 ? Number(d.slice(0, 6)) : 0; };
  var counts = function (s) { var p = plain(s); return (p.indexOf("100") > -1 && p.indexOf("leadva") > -1) || p.indexOf("elszamolt") > -1; };
  var liveName = function (n) { return /^vas marietta$/.test(plain(n)) ? "vas marcsi" : plain(n); };
  var round = function (v) { return Math.round(v * 100) / 100; };
  function quarterOf(ym) { var y = Math.floor(ym / 100), q = Math.floor((ym % 100 - 1) / 3); return [1, 2, 3].map(function (i) { return y * 100 + q * 3 + i; }); }
  function sum(m, months) { return round(months.reduce(function (n, k) { return n + (m[k] || 0); }, 0)); }
  /* Egy lap sorai -> { hónap: kész ES } (az archivált sor nem számít) */
  function rowsByMonth(rows, idx) {
    var out = {};
    rows.forEach(function (r) { if (!r || r.arch || !r.c) return; var es = num(r.c[idx.es]), m = monthKey(r.c[idx.ho]); if (es > 0 && m && counts(r.c[idx.fo])) out[m] = round((out[m] || 0) + es); });
    return out;
  }
  function closedMap(closed, months) {   // lezárt ("Havi zárás") hónapok: { hónap: { név: ES } }
    var out = {};
    (closed || []).forEach(function (r) { var m = +r.m; if (months.indexOf(m) < 0) return; (out[m] = out[m] || {})[liveName(r.name)] = { name: String(r.name).trim(), v: (+r.lead || 0) + (+r.el || 0) }; });
    return out;
  }
  /* A pilot lapjaiból személyek: tabs = [{ id, nev, a1, email, idx, rows }]; a lezárt hónapokra a befagyasztott érték (ha megadják). */
  function tabPersons(tabs, months, closed) {
    var c = closedMap(closed, months);
    return tabs.map(function (t) {
      var live = rowsByMonth(t.rows || [], t.idx || {}), m = {}, keys = [liveName(t.nev), liveName(t.a1 || t.nev)];
      months.forEach(function (k) { if (c[k]) { var x = c[k][keys[0]] || c[k][keys[1]]; if (x) m[k] = x.v; } else if (live[k]) m[k] = live[k]; });
      return { tab: t.id, name: t.nev, email: String(t.email || "").toLowerCase().trim(), m: m };
    });
  }
  /* Az élő adatból (Apps Script válasz: people[].proc + closed) személyek, ugyanazzal a szabállyal, mint az index.html quarterTeams().
     szemelyek = pp_cfg/main.szemelyek: ebből jön a név -> e-mail. */
  function livePersons(d, months, szemelyek) {
    var c = closedMap(d && d.closed, months), by = {}, mail = {};
    Object.keys(szemelyek || {}).forEach(function (t) { var s = szemelyek[t]; [s.nev, s.a1].forEach(function (n) { if (n && s.email) mail[liveName(n)] = String(s.email).toLowerCase().trim(); }); });
    var get = function (k, name) { return by[k] = by[k] || { key: k, name: name, email: mail[k] || "", team: LIVE_CSK.indexOf(k) > -1 ? "csikos" : "farkas", m: {} }; };
    ((d && d.people) || []).forEach(function (x) {
      if (!x || !x.name) return; var p = get(liveName(x.name), x.name);
      months.forEach(function (k) {
        if (c[k]) return;
        var r = (x.proc || {})[k]; if (!r) return;
        Object.keys(r).forEach(function (s) { if (counts(s)) p.m[k] = round((p.m[k] || 0) + (+r[s] || 0)); });
      });
    });
    Object.keys(c).forEach(function (k) { Object.keys(c[k]).forEach(function (key) { get(key, c[k][key].name).m[k] = c[k][key].v; }); });
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  function teamOf(users, email) { return [email].concat(descendants(users, email)); }
  /* Vezetőnkénti saját és csapat ES. persons = tabPersons/livePersons eredménye. Csak akinek van beosztottja. */
  function teamTotals(users, persons, months) {
    var own = {}, ch = childMap(users);
    persons.forEach(function (p) { if (!p.email) return; var o = own[p.email] = own[p.email] || {}; months.forEach(function (k) { if (p.m[k]) o[k] = round((o[k] || 0) + p.m[k]); }); });
    return Object.keys(ch).filter(function (e) { return users[e]; }).sort(sorter(users)).map(function (e) {
      var members = teamOf(users, e), team = {};
      members.forEach(function (x) { months.forEach(function (k) { if (own[x] && own[x][k]) team[k] = round((team[k] || 0) + own[x][k]); }); });
      return { email: e, members: members, own: own[e] || {}, team: team };
    });
  }
  /* Élő csapatok (csikos / farkas) kontra a vezetőik fa szerinti csapata, ugyanazokból a személyenkénti számokból.
     leaders = { csikos: email, farkas: email }. Minden eltérés okkal. */
  function compareTeams(users, persons, months, leaders) {
    var who = function (e) { return (users[e] && users[e].name) || e; };
    var whyOut = function (p, lead) {
      if (!p.email) return "nincs hozzárendelt e-mail-cím (vagy nincs lapja a másolatban)";
      if (!users[p.email]) return "az e-mail-címe (" + p.email + ") nincs a Felhasználók listán";
      var m = mgr(users[p.email]); if (!m) return "nincs felettese megadva";
      return "a fában nem " + who(lead) + " alatt van (felettese: " + who(m) + ")";
    };
    return ["csikos", "farkas"].map(function (t) {
      var lead = leaders[t] || "", ok = !!lead && !!users[lead], mem = ok ? teamOf(users, lead) : [], live = 0, tree = 0, diff = [];
      persons.forEach(function (p) {
        var v = sum(p.m, months), inLive = p.team === t, inTree = !!p.email && mem.indexOf(p.email) > -1;
        if (inLive) live += v; if (inTree) tree += v;
        if (!v || inLive === inTree) return;
        if (inLive) diff.push({ name: p.name, v: -v, why: ok ? whyOut(p, lead) : "a csapatvezető nincs beállítva a fában" });
        else diff.push({ name: p.name, v: v, why: "ma a " + (p.team === "csikos" ? "Csikós" : "Farkas") + " csapatban számít, a fában " + who(lead) + " ágában van (felettese: " + who(mgr(users[p.email])) + ")" });
      });
      return { team: t, leader: lead, leaderName: lead ? who(lead) : "", live: round(live), tree: round(tree), diff: diff.sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); }) };
    });
  }

  window.CSKS = { quarterOf: quarterOf, sum: sum, rowsByMonth: rowsByMonth, tabPersons: tabPersons, livePersons: livePersons, teamOf: teamOf, teamTotals: teamTotals, compareTeams: compareTeams, ADMIN: ADMIN, POZ: POZ, BYK: BYK, UNSET: UNSET, TAGS: TAGS, SPEC: SPEC, effective: effective, entries: entries, effRole: effRole, pozOf: pozOf, poz: poz, tagsOf: tagsOf, modulOf: modulOf, otherRoles: otherRoles,
    kivul: kivul, chain: chain, osokDiff: osokDiff, RANKS: RANKS, rankOfPoz: rankOfPoz, rankOfDoc: rankOfDoc, isLeader: isLeader, leaderPozok: leaderPozok, leaderCan: leaderCan, leaderPatch: leaderPatch, leaderNew: leaderNew, roleForPoz: roleForPoz, setPoz: setPoz, setTag: setTag, setModul: setModul, removeRole: removeRole, childMap: childMap, descendants: descendants, canManage: canManage, sorter: sorter, tree: tree, accOf: accOf, syncPilot: syncPilot };
})();
