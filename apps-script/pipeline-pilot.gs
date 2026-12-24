/**
 * PIPELINE PILOT – a "Csikós BL csapat Pipeline" táblázat MÁSOLATA a Firestore-ban (pipeline-pilot.html).
 * A FŐ szkript (Kód.gs) projektjében, külön fájlként (pipeline-pilot.gs). Másolat a repóban: apps-script/pipeline-pilot.gs.
 *
 * Mit csinál: a táblázat látható munkatársi lapjait CSAK OLVASSA (getValues / getDisplayValues / getFormulas / getDataValidations),
 * és a tartalmukat a Firestore külön területére írja (OAuth-tal, a szabályok rá nem vonatkoznak):
 *   pipeline_pilot/<lap azonosító>              a lap adatai (név, oszlopfejek, oszloptípusok, legördülő értékek)
 *   pipeline_pilot/<lap>/sorok/<sor>            egy ügyfélsor (c: a cellák, arch: archivált)
 *   pipeline_pilot/<lap>/tortenet/<id>          változástörténet (az oldal írja; friss betöltéskor törlődik)
 *   pp_cfg/main                                 személy → e-mail, vezetők (az admin az oldalon szerkesztheti)
 *   pp_acc/<email>                              ki melyik lapot látja (a szabály ebből dönt)
 *   pp_cfg/import                               friss betöltés kérése (kert) és eredménye (kesz, ok, log, ell)
 * A valódi táblázatba SOHA nem ír, nem rejt el, nem töröl semmit. A meglévő függvényeket csak hívja (findHeader_, monthKey_, vnorm_),
 * a SPREADSHEET_ID és SKIP_SHEETS változót csak olvassa.
 *
 * Telepítés: a fájl a projektben; egyszer: pilotImport() (első másolat) és installPilotTrigger() (10 perces figyelő: az oldal
 * "Friss másolat betöltése" gombja a pp_cfg/import kert mezőjét állítja, a figyelő ezt látja és újratölti). Webalkalmazás-telepítés nem kell.
 */
var PP_FS = "https://firestore.googleapis.com/v1/projects/csikoscsapat/databases/(default)/documents";
var PP_DB = "projects/csikoscsapat/databases/(default)/documents";
var PP_ADMIN = "csikos.mate.ovb@gmail.com";
var PP_CSK = ["csikos mate", "toth oszkar", "szilagyi gyongyi", "gulyas anna"];   // Csikós direkt (mint a negyedev.html CSK_MEMBERS); a többi lap a Farkas csapat
var PP_VEZETO = { csikos: "csikos mate", farkas: "farkas nikolett" };            // csapatvezetők (lapnév szerint) – csak az első betöltéskor, utána a pp_cfg/main számít
var PP_FEJ = /^(ügyfél|termék|díj|megjegyzés(ek)?|wc|eg|ütny|bef|es|egység|folyamat|hónap|jutalék( típus)?|bruttó fizu|fizu|kiutalva|feltöltve|csob\??|kidolgozva)$/;

function ppPlain_(t) { return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
function ppSlug_(t) { return ppPlain_(t).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "lap"; }
function ppCol_(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

// ---- Firestore REST ----
function ppEnc_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return isFinite(v) && Math.floor(v) === v && Math.abs(v) < 9e15 ? { integerValue: String(v) } : { doubleValue: isFinite(v) ? v : 0 };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(ppEnc_) } };
  if (typeof v === "object") { var f = {}; Object.keys(v).forEach(function (k) { f[k] = ppEnc_(v[k]); }); return { mapValue: { fields: f } }; }
  return { stringValue: String(v) };
}
function ppDec_(x) {
  if (!x) return null;
  if ("stringValue" in x) return x.stringValue;
  if ("integerValue" in x) return Number(x.integerValue);
  if ("doubleValue" in x) return Number(x.doubleValue);
  if ("booleanValue" in x) return x.booleanValue;
  if ("timestampValue" in x) return x.timestampValue;
  if ("nullValue" in x) return null;
  if ("arrayValue" in x) return (x.arrayValue.values || []).map(ppDec_);
  if ("mapValue" in x) { var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = ppDec_(f[k]); }); return o; }
  return null;
}
function ppFields_(o) { var f = {}; Object.keys(o).forEach(function (k) { f[k] = ppEnc_(o[k]); }); return f; }
function ppHttp_(method, url, body) {
  var o = { method: method, headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (body) { o.contentType = "application/json"; o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(url, o), code = r.getResponseCode();
  if (code === 404 && method === "get") return null;
  if (code !== 200) throw new Error("Firestore " + method + " " + code + ": " + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText() || "{}");
}
function ppGet_(path) { var d = ppHttp_("get", PP_FS + "/" + path); if (!d) return null; var o = {}, f = d.fields || {}; Object.keys(f).forEach(function (k) { o[k] = ppDec_(f[k]); }); return o; }
function ppList_(path, mask) {   // egy gyűjtemény dokumentumai: [{ id, d }]
  var out = [], tok = "";
  do {
    var u = PP_FS + "/" + path + "?pageSize=300" + (mask || []).map(function (m) { return "&mask.fieldPaths=" + encodeURIComponent(m); }).join("") + (tok ? "&pageToken=" + encodeURIComponent(tok) : "");
    var d = ppHttp_("get", u) || {};
    (d.documents || []).forEach(function (x) { var o = {}, f = x.fields || {}; Object.keys(f).forEach(function (k) { o[k] = ppDec_(f[k]); }); out.push({ id: x.name.split("/").pop(), name: x.name, d: o }); });
    tok = d.nextPageToken || "";
  } while (tok);
  return out;
}
function ppCommit_(writes) { for (var i = 0; i < writes.length; i += 400) ppHttp_("post", PP_FS + ":commit", { writes: writes.slice(i, i + 400) }); }
function ppSet_(path, obj) { return { update: { name: PP_DB + "/" + path, fields: ppFields_(obj) } }; }
function ppDel_(name) { return { "delete": name.indexOf(PP_DB) === 0 ? name : PP_DB + "/" + name }; }

// ---- A táblázat egy lapja (csak olvasás) ----
function ppLap_(sh) {
  var rng = sh.getDataRange(), values = rng.getValues();
  var h = findHeader_(values); if (!h) return null;
  var disp = rng.getDisplayValues(), forms = rng.getFormulas(), fmts = rng.getNumberFormats();
  var fejN = values[h.row].map(vnorm_), w = 0;
  for (var c = 0; c < fejN.length; c++) { if (PP_FEJ.test(fejN[c])) w = c + 1; else if (fejN[c] && c > 0) break; }
  w = Math.max(w, h.es + 1, h.proc + 1, h.month + 1, h.prod + 1);
  var fej = [];
  for (c = 0; c < w; c++) {
    var t = String(values[h.row][c] == null ? "" : values[h.row][c]).replace(/\s+/g, " ").trim(), prev = fej[c - 1] ? ppPlain_(fej[c - 1]) : "";
    if (!t) t = c === h.prod ? "TERMÉK" : prev === "termek" ? "DÍJ" : prev === "dij" ? "Megjegyzések" : ppCol_(c) + " oszlop";
    fej.push(t);
  }
  var sorok = [], nForm = [], nVal = [], nNum = [], nBool = [];
  for (c = 0; c < w; c++) { nForm[c] = 0; nVal[c] = 0; nNum[c] = 0; nBool[c] = 0; }
  var tabla = { sorDb: 0, honap: {} };   // a TÁBLÁZAT saját összegei (ellenőrzéshez; minden adatsorból, a szűréstől függetlenül)
  for (var r = h.row + 1; r < values.length; r++) {
    var row = values[r], van = false, cel = [];
    for (c = 0; c < w; c++) {
      var v = row[c], f = forms[r][c];
      if (!f && v !== "" && v !== false && v !== null) van = true;
      if (v instanceof Date) v = disp[r][c];
      else if (typeof v === "string") v = v;
      cel.push(v === "" ? "" : v);
    }
    var es = Number(row[h.es]), m = monthKey_(row[h.month]), p = vnorm_(row[h.proc]);
    if (es > 0 && m) {
      var hb = tabla.honap[m] = tabla.honap[m] || { lead: 0, el: 0 };
      if (p.indexOf("100% leadva") >= 0) hb.lead += es; else if (p.indexOf("elszámolt") >= 0) hb.el += es;
    }
    if (!van) continue;
    tabla.sorDb++;
    for (c = 0; c < w; c++) {
      if (forms[r][c]) nForm[c]++;
      var x = row[c]; if (x !== "" && x !== null) nVal[c]++;
      if (typeof x === "number") nNum[c]++; if (typeof x === "boolean") nBool[c]++;
    }
    sorok.push({ sor: r + 1, c: cel });
  }
  // legördülő értékek és jelölőnégyzetek: az első 60 adatsor érvényesítése
  var opc = {}, chk = {}, n = Math.min(60, values.length - h.row - 1);
  if (n > 0) {
    var dv = sh.getRange(h.row + 2, 1, n, w).getDataValidations();
    dv.forEach(function (rr) { rr.forEach(function (x, ci) {
      if (!x) return;
      var t = x.getCriteriaType(), a = x.getCriteriaValues();
      if (t === SpreadsheetApp.DataValidationCriteria.CHECKBOX) chk[ci] = true;
      else if (t === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) (a[0] || []).forEach(function (o) { o = String(o).trim(); if (o) (opc[ci] = opc[ci] || []).indexOf(o) < 0 && opc[ci].push(o); });
      else if (t === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE && a[0]) { try { a[0].getDisplayValues().forEach(function (q) { q.forEach(function (o) { o = String(o).trim(); if (o) (opc[ci] = opc[ci] || []).indexOf(o) < 0 && opc[ci].push(o); }); }); } catch (e) {} }
    }); });
  }
  // a folyamat oszlopban a ténylegesen használt értékek is választhatók legyenek
  sorok.forEach(function (s) { var o = String(s.c[h.proc] == null ? "" : s.c[h.proc]).trim(); if (o) (opc[h.proc] = opc[h.proc] || []).indexOf(o) < 0 && opc[h.proc].push(o); });
  var tip = [], fmt = [], kep = [];
  for (c = 0; c < w; c++) {
    var nv = Math.max(nVal[c], 1);
    kep.push(nForm[c] > 0 && nForm[c] >= nv * 0.5);
    tip.push(chk[c] || nBool[c] >= nv * 0.6 ? "bool" : opc[c] ? "lista" : nNum[c] >= nv * 0.6 && nVal[c] ? "szam" : "szoveg");
    var fm = "";
    for (r = h.row + 1; r < Math.min(values.length, h.row + 40); r++) if (typeof values[r][c] === "number") { fm = fmts[r][c] || ""; break; }
    fmt.push(String(fm).slice(0, 60));
  }
  if (c > h.es) tip[h.es] = "szam";
  var opcS = {}; Object.keys(opc).forEach(function (k) { opcS[String(k)] = opc[k].slice(0, 60); });
  var a1 = String(values[0][0] == null ? "" : values[0][0]).trim();
  return { nev: sh.getName().trim(), a1: a1 || sh.getName().trim(), fejSor: h.row + 1, fej: fej, tip: tip, fmt: fmt, kep: kep, opc: opcS,
    idx: { ugyfel: Math.max(0, fejN.indexOf("ügyfél")), termek: h.prod, es: h.es, fo: h.proc, ho: h.month }, sorok: sorok, tabla: tabla };
}

// A másolat összegei (ugyanaz a szabály: ES > 0, a hónap ÉÉÉÉHH, 100% Leadva / Elszámolt; az archivált sor is számít, mint a táblázatban)
function ppOsszeg_(sorok, idx) {
  var o = { sorDb: 0, honap: {} };
  sorok.forEach(function (s) {
    o.sorDb++;
    var c = s.c || [], es = Number(c[idx.es]), m = monthKey_(c[idx.ho]), p = vnorm_(c[idx.fo]);
    if (!(es > 0) || !m) return;
    var hb = o.honap[m] = o.honap[m] || { lead: 0, el: 0 };
    if (p.indexOf("100% leadva") >= 0) hb.lead += es; else if (p.indexOf("elszámolt") >= 0) hb.el += es;
  });
  return o;
}

// Név → e-mail a users gyűjteményből (pontos név, vagy azonos vezetéknév + a keresztnév első 3 betűje; csak egyértelmű egyezés)
function ppEmail_(users, nevek) {
  var cands = [];
  nevek.forEach(function (nv) {
    var p = ppPlain_(nv); if (!p) return;
    users.forEach(function (u) { if (ppPlain_(u.d.name) === p && cands.indexOf(u.id) < 0) cands.push(u.id); });
  });
  if (cands.length === 1) return cands[0];
  if (cands.length > 1) return "";
  nevek.forEach(function (nv) {
    var p = ppPlain_(nv).split(" "); if (p.length < 2) return;
    users.forEach(function (u) {
      var q = ppPlain_(u.d.name).split(" ");
      if (q.length >= 2 && q[0] === p[0] && q[1].slice(0, 3) === p[1].slice(0, 3) && cands.indexOf(u.id) < 0) cands.push(u.id);
    });
  });
  return cands.length === 1 ? cands[0] : "";
}

// Hozzáférés: pp_acc/<email> = { tabs, sajat, vezeto, nev } a pp_cfg/main és a struktúrafa (users.felettes) alapján; ugyanaz, mint a struktura.js accOf.
// Akinek a fában van beosztottja, a saját lapja mellett az egész alatta lévő ágét látja; akinek nincs, annál a kézi vezető-lista (cfg.vezetok) érvényes.
function ppAcc_(cfg) {
  var acc = {}, sz = cfg.szemelyek || {};
  Object.keys(sz).forEach(function (t) {
    var e = String(sz[t].email || "").toLowerCase().trim(); if (!e) return;
    var a = acc[e] = acc[e] || { tabs: [], sajat: [], vezeto: false, nev: sz[t].nev || "" };
    if (a.tabs.indexOf(t) < 0) a.tabs.push(t); a.sajat.push(t);
  });
  var users = {}, ch = {}, own = {};
  ppList_("users", ["name", "felettes", "inaktiv", "cimkek"]).forEach(function (u) { users[u.id] = u.d; });
  Object.keys(users).forEach(function (e) { var m = String(users[e].felettes || "").toLowerCase().trim(); if (m && m !== e && users[m]) (ch[m] = ch[m] || []).push(e); });
  Object.keys(acc).forEach(function (e) { own[e] = acc[e].sajat.slice(); });
  Object.keys(ch).forEach(function (e) {
    var seen = {}, q = ch[e].slice(), add = []; seen[e] = 1;
    while (q.length) {
      var x = q.shift(); if (seen[x]) continue; seen[x] = 1;
      (own[x] || []).forEach(function (t) { if (add.indexOf(t) < 0) add.push(t); });
      Array.prototype.push.apply(q, ch[x] || []);
    }
    if (!add.length && !acc[e]) return;
    var a = acc[e] = acc[e] || { tabs: [], sajat: [], vezeto: false, nev: users[e].name || "" };
    add.forEach(function (t) { if (a.tabs.indexOf(t) < 0) { a.tabs.push(t); a.vezeto = true; } });
  });
  Object.keys(cfg.vezetok || {}).forEach(function (e0) {
    var e = e0.toLowerCase().trim(), L = cfg.vezetok[e0] || []; if (!e || !L.length || ch[e]) return;
    var a = acc[e] = acc[e] || { tabs: [], sajat: [], vezeto: false, nev: "" };
    a.vezeto = true; L.forEach(function (t) { if (sz[t] && a.tabs.indexOf(t) < 0) a.tabs.push(t); });
  });
  var allTabs = {}; Object.keys(sz).forEach(function (t) { allTabs[t] = String(sz[t].nev || t); });   // specialisták: a lapok neve (a sorokat a szabály szűri)
  Object.keys(users).forEach(function (e) {
    var c = users[e].cimkek || [], sp = ["hitelspec", "szamlaspec"].filter(function (x) { return c.indexOf(x) > -1; });
    if (!sp.length || !Object.keys(allTabs).length) return;
    var a = acc[e] = acc[e] || { tabs: [], sajat: [], vezeto: false, nev: users[e].name || "" }; a.spec = allTabs; a.specT = sp;
  });
  Object.keys(users).forEach(function (e) { if (users[e].inaktiv === true && e !== PP_ADMIN) delete acc[e]; });
  var csapat = null;   // Pipeline-t csak a Csikós csapat kap (PP_ADMIN és a teljes ága), mint a struktura.js-ben
  if (users[PP_ADMIN]) { csapat = {}; var cq = [PP_ADMIN]; while (cq.length) { var cx = cq.shift(); if (csapat[cx]) continue; csapat[cx] = 1; Array.prototype.push.apply(cq, ch[cx] || []); } }
  if (csapat) Object.keys(acc).forEach(function (e) {
    if (csapat[e]) return;
    if (!acc[e].spec) { delete acc[e]; return; }
    acc[e].tabs = []; acc[e].sajat = []; acc[e].vezeto = false;
  });
  Object.keys(acc).forEach(function (e) {   // lapok gazdája (kie) és a vezető saját ága (fa), mint a struktura.js-ben
    var a = acc[e]; a.kie = {};
    a.tabs.forEach(function (t) { var x = sz[t] && String(sz[t].email || "").toLowerCase().trim(); if (x) a.kie[t] = x; });
    if (!ch[e] || (csapat && !csapat[e])) return;
    a.fa = {}; var q = [e], seen = {};
    while (q.length) {
      var u = q.shift(); if (seen[u]) continue; seen[u] = 1;
      a.fa[u] = { nev: users[u].name || "", felettes: u === e ? "" : String(users[u].felettes || "").toLowerCase().trim() };
      Array.prototype.push.apply(q, ch[u] || []);
    }
  });
  var w = [];
  ppList_("pp_acc", ["tabs"]).forEach(function (x) { if (!acc[x.id]) w.push(ppDel_(x.name)); });
  Object.keys(acc).forEach(function (e) { var a = acc[e]; a.at = new Date(); w.push(ppSet_("pp_acc/" + e, a)); });
  ppCommit_(w);
  return acc;
}

/** Friss másolat: a pilot minden szerkesztését felülírja (sorok, archívum, történet). A valódi táblázatot csak olvassa. */
function pilotImport(ki) {
  var t0 = Date.now(), ss = SpreadsheetApp.openById(SPREADSHEET_ID), lapok = [], kihagyva = [];
  ss.getSheets().forEach(function (sh) {
    var name = sh.getName().trim();
    if (sh.isSheetHidden() || SKIP_SHEETS.indexOf(name) >= 0 || name === "Havi zárás") return;
    var l = ppLap_(sh); if (l) lapok.push(l); else kihagyva.push(name);
  });
  if (!lapok.length) throw new Error("Nem találtam pipeline-lapot.");
  var ids = {}; lapok.forEach(function (l, i) { var id = ppSlug_(l.nev); while (ids[id]) id += "-2"; ids[id] = 1; l.id = id; l.rend = i; });

  // 1) a régi másolat törlése (csak a pipeline_pilot terület)
  var del = [];
  ppList_("pipeline_pilot", ["nev"]).forEach(function (t) {
    ["sorok", "tortenet"].forEach(function (sub) { ppList_("pipeline_pilot/" + t.id + "/" + sub, ["arch"]).forEach(function (x) { del.push(ppDel_(x.name)); }); });
    if (!ids[t.id]) del.push(ppDel_(t.name));
  });
  ppCommit_(del);

  // 2) az új másolat
  var most = new Date(), w = [];
  lapok.forEach(function (l) {
    var csapat = PP_CSK.indexOf(ppPlain_(l.nev)) > -1 ? "csikos" : "farkas";
    l.csapat = csapat;
    w.push(ppSet_("pipeline_pilot/" + l.id, { nev: l.nev, a1: l.a1, csapat: csapat, rend: l.rend, fejSor: l.fejSor, fej: l.fej, tip: l.tip, fmt: l.fmt, kep: l.kep, opc: l.opc, idx: l.idx,
      importAt: most, sorDb: l.sorok.length, tabla: l.tabla }));
    l.sorok.forEach(function (s) {
      w.push(ppSet_("pipeline_pilot/" + l.id + "/sorok/r" + ("0000" + s.sor).slice(-5), { tab: l.id, sor: s.sor, rend: s.sor, c: s.c, arch: false, at: most, ki: "import", v: 1 }));
    });
  });
  ppCommit_(w);

  // 3) személyek, vezetők, hozzáférés (a kézi beállítás megmarad)
  var old = ppGet_("pp_cfg/main") || {}, sz0 = old.szemelyek || {}, users = ppList_("users", ["name", "role"]), sz = {}, nincs = [];
  lapok.forEach(function (l) {
    var o = sz0[l.id] || {}, e = o.kezi ? String(o.email || "") : ppEmail_(users, [l.nev, l.a1]) || String(o.email || "");
    sz[l.id] = { nev: l.nev, a1: l.a1, csapat: l.csapat, email: e, kezi: !!o.kezi };
    if (!e) nincs.push(l.nev);
  });
  var vez = old.vezetok;
  if (!vez) {
    vez = {};
    Object.keys(PP_VEZETO).forEach(function (cs) {
      var vt = lapok.filter(function (l) { return ppPlain_(l.nev) === PP_VEZETO[cs]; })[0], e = vt && sz[vt.id].email;
      if (!e) return;
      vez[e] = lapok.filter(function (l) { return l.csapat === cs; }).map(function (l) { return l.id; });
    });
  }
  var cfg = { szemelyek: sz, vezetok: vez, at: most };
  ppCommit_([ppSet_("pp_cfg/main", cfg)]);
  var acc = ppAcc_(cfg);

  // 4) ellenőrzés: a Firestore-ból visszaolvasott másolat összegei = a táblázat összegei
  var ell = [], ok = true, log = [];
  lapok.forEach(function (l) {
    var back = ppList_("pipeline_pilot/" + l.id + "/sorok", ["c"]).map(function (x) { return x.d; }), m = ppOsszeg_(back, l.idx), hk = {};
    Object.keys(l.tabla.honap).concat(Object.keys(m.honap)).forEach(function (k) { hk[k] = 1; });
    var elteres = [];
    Object.keys(hk).sort().forEach(function (k) {
      var a = l.tabla.honap[k] || { lead: 0, el: 0 }, b = m.honap[k] || { lead: 0, el: 0 };
      if (Math.abs(a.lead - b.lead) > 1e-6 || Math.abs(a.el - b.el) > 1e-6) elteres.push(k + ": tábla " + a.lead + "+" + a.el + " / másolat " + b.lead + "+" + b.el);
    });
    var jo = l.tabla.sorDb === m.sorDb && back.length === l.sorok.length && !elteres.length;
    if (!jo) ok = false;
    var akt = Object.keys(l.tabla.honap).sort().slice(-3).map(function (k) { var x = l.tabla.honap[k]; return k + "=" + (x.lead + x.el); }).join(" ");
    ell.push({ lap: l.nev, sorTabla: l.tabla.sorDb, sorMasolat: m.sorDb, egyezik: jo, elteres: elteres.join("; ") });
    log.push((jo ? "OK  " : "HIBA") + " " + l.nev + ": sor " + l.tabla.sorDb + "/" + m.sorDb + (elteres.length ? " · " + elteres.join("; ") : "") + " · utolsó hónapok (lead+elsz.): " + akt);
  });
  log.push("Lapok: " + lapok.length + ", kihagyva (nem pipeline-lap): " + (kihagyva.join(", ") || "–") + ", e-mail nélkül: " + (nincs.join(", ") || "–") + ", hozzáférés: " + Object.keys(acc).length + " fő, " + Math.round((Date.now() - t0) / 1000) + " mp");
  var st = ppGet_("pp_cfg/import") || {};
  ppCommit_([ppSet_("pp_cfg/import", { kert: st.kert ? new Date(st.kert) : null, kertKi: st.kertKi || "", kesz: new Date(), keszKi: ki || "kézi futtatás", allapot: ok ? "kesz" : "elteres", ok: ok, ell: ell, nincs: nincs, log: log.join("\n") })]);
  Logger.log(log.join("\n"));
  return { ok: ok, log: log };
}

/** 10 percenként: ha az oldalon kértek friss másolatot (pp_cfg/import.kert újabb, mint a kesz), betölti. */
function pilotImportFigyelo() {
  var st = ppGet_("pp_cfg/import"); if (!st || !st.kert) return;
  var kert = new Date(st.kert).getTime(), kesz = st.kesz ? new Date(st.kesz).getTime() : 0;
  if (!(kert > kesz)) return;
  if (st.allapot === "fut" && st.indult && Date.now() - new Date(st.indult).getTime() < 20 * 60000) return;
  st.kert = new Date(st.kert); if (st.kesz) st.kesz = new Date(st.kesz); delete st.indult;
  st.allapot = "fut"; st.indult = new Date();
  ppCommit_([ppSet_("pp_cfg/import", st)]);
  try { pilotImport(st.kertKi || "oldal"); }
  catch (e) { st.allapot = "hiba"; st.hiba = String(e && e.message || e).slice(0, 500); st.kesz = new Date(); ppCommit_([ppSet_("pp_cfg/import", st)]); }
}

/** Hozzáférés újraszámolása kézzel (ha valaki a pp_cfg/main-t a konzolban szerkesztette). Az oldal admin nézete ugyanezt teszi mentéskor. */
function pilotAcc() { return ppAcc_(ppGet_("pp_cfg/main") || {}); }

/** Egyszer futtasd: 10 perces figyelő a "Friss másolat betöltése" gombhoz. */
function installPilotTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "pilotImportFigyelo") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("pilotImportFigyelo").timeBased().everyMinutes(10).create();
}
