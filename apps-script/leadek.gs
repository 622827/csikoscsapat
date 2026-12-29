/**
 * Leadek: a lead adók leadeket adnak le, a specialisták (és a vezetők, asszisztensek) mindet látják.
 * Védelem: Firebase (Google) azonosító + a Firestore "users" dokumentum (a felhasználó saját tokenjével olvasva).
 * Az adat egy külön, a szkript által létrehozott táblázatban van (a táblázat azonosítója a Script Properties-ben).
 */
var LEAD_FEJ = ["id", "datum", "adoEmail", "adoNev", "ugyfel", "telefon", "leiras", "specialista", "tipus", "kezelo", "termek", "jovedelem", "allapot", "allapotValtas", "allapotNap", "allapotMegj", "portalStatusz", "portalFolyamat", "portalDatum", "portalFrissitve"];
var LEAD_ALLAPOT = ["Hívásra vár", "NVF", "VH", "Időpont", "Segítséget igényel", "Ügyfél elállt", "Aláírásra vár", "Szerződés kész", "100% Leadva"];
var LEAD_SPEC = ["Csikós Máté", "Gulyás Anna", "Babinka Pál", "Ónodi Virág"];
var LEAD_TIPUS = ["Bankszámla", "Értékpapírszámla"];
var LEAD_BANK = ["Unicredit - Partner Aktív 0", "Unicredit Partner Prestige", "Erste Privilégium", "CIB Eco", "Raiffeisen Aktív", "Raiffeisen Prémium", "Raiffeisen Prémium Plus"];
var LEAD_VEZETO = ["bl", "gts", "bd", "asszisztens"];
var LEAD_PROJECT = "csikoscsapat";

function leadSzerep_(em, tok) {
  var cache = CacheService.getScriptCache(), hit = cache.get("r|" + em);
  if (hit) return JSON.parse(hit);
  var r = leadSzerepRaw_(em, tok); if (r.ok) cache.put("r|" + em, JSON.stringify(r), 300);
  return r;
}
function leadSzerepRaw_(em, tok) {
  var r = { ok: false, spec: false, nev: em };
  try {
    var x = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/" + LEAD_PROJECT + "/databases/(default)/documents/users/" + encodeURIComponent(em), { headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
    if (x.getResponseCode() === 200) {
      var f = JSON.parse(x.getContentText()).fields || {};
      var s = function (k) { return f[k] && f[k].stringValue || ""; };
      r.ok = true; r.nev = s("name") || em;
      var szerepek = [s("role")];
      ((f.extra && f.extra.arrayValue && f.extra.arrayValue.values) || []).forEach(function (v) { var m = v.mapValue && v.mapValue.fields; if (m && m.role) szerepek.push(m.role.stringValue || ""); });
      if (f.asszisztens && f.asszisztens.booleanValue === true) szerepek.push("asszisztens");
      if (f.admin && f.admin.booleanValue === true) r.spec = true;
      szerepek.forEach(function (z) { if (z === "admin") r.spec = true; });   // minden leadet csak az admin lát; a vezetők, asszisztensek és specialisták a saját (beadott / hozzájuk rendelt) leadjeiket
      // a specialisták (pl. Ónodi Virág) csak a saját (hozzájuk rendelt) leadjeiket látják; a teljes nézet a vezetőké, asszisztenseké és az adminé
    }
  } catch (e) {}
  if (em === ADMIN_EMAIL) { r.ok = true; r.spec = true; r.nev = r.nev === em ? "Csikós Máté" : r.nev; }
  return r;
}
function leadLap_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty("LEAD_SS"), ss;
  if (id) ss = SpreadsheetApp.openById(id);
  else {
    ss = SpreadsheetApp.create("Leadek (Claude)"); p.setProperty("LEAD_SS", ss.getId());
    var l = ss.getSheets()[0]; l.setName("Leadek"); l.getRange("A:T").setNumberFormat("@"); l.getRange(1, 1, 1, LEAD_FEJ.length).setValues([LEAD_FEJ]); l.setFrozenRows(1);
  }
  var lap = ss.getSheetByName("Leadek");
  if (lap.getLastColumn() < LEAD_FEJ.length) {   // régebbi lap: az új oszlopok a végére kerülnek
    if (lap.getMaxColumns() < LEAD_FEJ.length) lap.insertColumnsAfter(lap.getMaxColumns(), LEAD_FEJ.length - lap.getMaxColumns());
    lap.getRange("A:T").setNumberFormat("@"); lap.getRange(1, 1, 1, LEAD_FEJ.length).setValues([LEAD_FEJ]);
  }
  return lap;
}
function leadSor_(v) { var o = {}; LEAD_FEJ.forEach(function (k, i) { o[k] = v[i] == null ? "" : String(v[i]); }); if (!o.allapot) { o.allapot = LEAD_ALLAPOT[0]; o.allapotValtas = o.datum; } return o; }
function leadNev_(x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
function leadSajat_(o, szerep) { return !!szerep.nev && leadNev_(o.specialista) === leadNev_(szerep.nev); }
function leadAdoja_(o, em, szerep) { return o.adoEmail === em || (!!szerep.nev && szerep.nev !== em && leadNev_(o.adoNev) === leadNev_(szerep.nev)); }
// A lead adó e-mail-címe. Ha valaki más nevében rögzítette a leadet (pl. Csikós Máté Szekér Szilvia nevében), az adoEmail a rögzítőé,
// ezért a levél / értesítés címzettjét a lead adó NEVE alapján keressük a Firestore "users" gyűjteményben.
// A "users"-t csak az admin listázhatja: a specialista (pl. Ónodi Virág) tokenjével nem megy – emiatt ment a levél a rögzítőnek.
// Ezért a név → cím térképet elmentjük (Script Properties), valahányszor sikerül beolvasni (a szkript saját jogával vagy az admin
// tokenjével, pl. amikor az admin megnyitja a Leadek oldalt), és a többi hívás ezt használja.
function leadUsersOlvas_(tok) {
  var url = "https://firestore.googleapis.com/v1/projects/" + LEAD_PROJECT + "/databases/(default)/documents/users?pageSize=300&mask.fieldPaths=name", lap = "", map = {};
  for (var g = 0; g < 20; g++) {
    var x = UrlFetchApp.fetch(url + (lap ? "&pageToken=" + encodeURIComponent(lap) : ""), { headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
    if (x.getResponseCode() !== 200) return null;
    var j = JSON.parse(x.getContentText());
    (j.documents || []).forEach(function (d) {
      var n = d.fields && d.fields.name && d.fields.name.stringValue, e = decodeURIComponent(String(d.name).split("/").pop());
      if (n && /@/.test(e)) map[leadNev_(n)] = e;
    });
    lap = j.nextPageToken || ""; if (!lap) break;
  }
  return map;
}
function leadUsersMap_(tok, friss) {
  var cache = CacheService.getScriptCache(), hit = cache.get("umap2");
  if (hit && !friss) return JSON.parse(hit);
  var tokenek = [], map = null;
  try { tokenek.push(ScriptApp.getOAuthToken()); } catch (e) {}
  if (tok) tokenek.push(tok);
  for (var t = 0; t < tokenek.length && !map; t++) { try { map = leadUsersOlvas_(tokenek[t]); } catch (e) {} }
  var p = PropertiesService.getScriptProperties();
  if (map) { var s = JSON.stringify(map); try { p.setProperty("LEAD_UMAP", s); } catch (e) {} cache.put("umap2", s, 600); return map; }
  var regi = p.getProperty("LEAD_UMAP");
  if (regi) { cache.put("umap2", regi, 600); return JSON.parse(regi); }
  return {};
}
function leadAdoCim_(o, tok) {
  var nev = leadNev_(o.adoNev); if (!nev) return o.adoEmail;
  var map = leadUsersMap_(tok);
  return map[nev] || leadLegjobb_(o.adoNev, map) || o.adoEmail;   // pontos név, különben a leghasonlóbb (elgépelés, becenév, sorrend)
}
// Név szerinti hasonlóság (elgépelés, becenév, fordított sorrend, e-mail-cím). Pontszám 0–1.
var LEAD_BECE = { szilvia: "szilvi szilvy szilva szilvike", katalin: "kati kata katica kató", maria: "mari marcsi marika mariska", marietta: "marcsi mari etta", anna: "anni panni ancsa annus ani", ildiko: "ildi ildo", gyongyi: "gyongyver", bianka: "bia bianca", mate: "mati matyi", david: "dave dabi davi", botond: "boti bodo", adam: "adi adika", imre: "imi imike", erzsebet: "erzsi zsoka bozsi erzso", krisztina: "kriszti kriszta krisztike", zsofia: "zsofi zsofika", nikolett: "niki niko nikoletta", virag: "viri viragh", oszkar: "oszi", balazs: "bazsi balu", kitti: "kitty kiti", boroka: "boro boki", pal: "pali", gabor: "gabi gabo", peter: "peti", laszlo: "laci lacika", istvan: "pisti isti", zoltan: "zoli", tamas: "tomi tomas", gergely: "gergo geri", daniel: "dani", krisztian: "krisz kriszi", ferenc: "feri", jozsef: "jozsi joci", sandor: "sanyi", andrea: "andi", edina: "edi", eszter: "eszti", judit: "judi jutka", agnes: "agi", eva: "evi evike", timea: "timi", viktoria: "viki", dora: "dori", noemi: "nono nomi", attila: "atti", gyorgy: "gyuri", janos: "jani", mihaly: "misi", akos: "aki", richard: "ricsi", norbert: "nori", reka: "reki", petra: "petri", fanni: "fani", barbara: "barbi", alexandra: "szandra alex szandi", nikoletta: "niki", melinda: "meli", henrietta: "heni", beata: "bea", szabina: "szabi", klaudia: "klau", kinga: "kingi" };
var LEAD_BECE_IX = null;
function leadBeceCsop_(t) {   // a becenév csoportjai (egy becenév több névhez is tartozhat: Marcsi = Mária, Marietta)
  if (!LEAD_BECE_IX) { LEAD_BECE_IX = {}; Object.keys(LEAD_BECE).forEach(function (k) { [k].concat(LEAD_BECE[k].split(" ")).forEach(function (b) { (LEAD_BECE_IX[b] = LEAD_BECE_IX[b] || []).push(k); }); }); }
  return LEAD_BECE_IX[t] || [];
}
function leadBeceRokon_(a, b) { var A = leadBeceCsop_(a), B = leadBeceCsop_(b); return A.some(function (x) { return B.indexOf(x) >= 0; }); }
function leadLev_(a, b) {
  if (a === b) return 0; var m = a.length, n = b.length, d = [], i, j;
  for (j = 0; j <= n; j++) d[j] = j;
  for (i = 1; i <= m; i++) { var p = d[0]; d[0] = i; for (j = 1; j <= n; j++) { var t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[n];
}
function leadTokHas_(a, b) {
  if (a === b) return 1;
  if (leadBeceRokon_(a, b)) return 0.95;
  var r = a.length < b.length ? [a, b] : [b, a];
  if (r[0].length >= 3 && r[1].indexOf(r[0]) === 0) return 0.85;   // levágott / becézett alak (Szilv → Szilvia)
  var l = Math.max(a.length, b.length); return l ? Math.max(0, 1 - leadLev_(a, b) / l) : 0;
}
function leadTok_(x) { return leadNev_(x).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(function (t) { return t.length > 1 && !/^(dr|ifj|id|bl|ovb)$/.test(t); }); }
function leadNevHas_(a, b) {   // a: keresett név, b: jelölt név (mindkét irány átlaga, a sorrend nem számít)
  var A = leadTok_(a), B = leadTok_(b); if (!A.length || !B.length) return 0;
  var f = function (X, Y) { var s = 0; X.forEach(function (x) { var m = 0; Y.forEach(function (y) { m = Math.max(m, leadTokHas_(x, y)); }); s += m; }); return s / X.length; };
  return Math.min(f(A, B), f(B, A) * 0.3 + f(A, B) * 0.7);
}
// A leghasonlóbb felhasználó címe (név → cím térképből), ha elég biztos és egyértelmű; különben "".
function leadLegjobb_(nev, map) {
  var best = "", bs = 0, sec = 0;
  Object.keys(map).forEach(function (n) {
    var e = map[n], loc = String(e).split("@")[0].replace(/[._\-0-9]+/g, " ").replace(/\b(ovb|iroda)\b/g, " ");
    var s = Math.max(leadNevHas_(nev, n), leadNevHas_(nev, loc) * 0.97);
    if (e === best) { bs = Math.max(bs, s); return; }
    if (s > bs) { sec = bs; bs = s; best = e; } else if (s > sec) sec = s;
  });
  return bs >= 0.78 && bs - sec >= 0.06 ? best : "";
}
function leadLista_(em, szerep) {
  var l = leadLap_(), n = l.getLastRow(), sorok = [];
  if (n > 1) l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues().forEach(function (v) { var o = leadSor_(v); o.sajat = leadSajat_(o, szerep); o.szerk = !!(szerep.spec || o.sajat || leadAdoja_(o, em, szerep)); if (szerep.spec || leadAdoja_(o, em, szerep) || o.sajat) sorok.push(o); });
  sorok.reverse();
  return { ok: true, spec: szerep.spec, nev: szerep.nev, email: em, sorok: sorok };
}
function leadUj_(em, szerep, b) {
  var t = function (x, max) { return String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, max); };
  var o = { ugyfel: t(b.ugyfel, 120), telefon: t(b.telefon, 40), leiras: String(b.leiras == null ? "" : b.leiras).trim().slice(0, 1500), specialista: t(b.specialista, 60), tipus: t(b.tipus, 40), kezelo: t(b.kezelo, 120), termek: t(b.termek, 120), jovedelem: String(Math.round(+b.jovedelem || 0)) };
  // Hiányos lead (telefonszám és specialista nélkül): csak külön kérésre (hianyos: 1) és csak annak, aki minden leadet lát; a specialistát később adják meg (leadSpec_)
  var hianyos = b.hianyos === 1 && !!szerep.spec, ado = t(b.ado, 80) || szerep.nev;
  if (!o.ugyfel || (!o.telefon && !hianyos)) return { ok: false, error: hianyos ? "Az ügyfél neve kötelező." : "Az ügyfél neve és telefonszáma kötelező." };
  if ((o.specialista || !hianyos) && LEAD_SPEC.indexOf(o.specialista) < 0) return { ok: false, error: "Válassz specialistát." };
  if (LEAD_TIPUS.indexOf(o.tipus) < 0) return { ok: false, error: "Válaszd ki a lead típusát." };
  if (o.tipus === "Bankszámla" && o.termek && LEAD_BANK.indexOf(o.termek) < 0) return { ok: false, error: "Válaszd ki az igényelt terméket." };
  if (!(+b.jovedelem >= 0)) return { ok: false, error: "Hibás jövedelem." };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), id = Utilities.getUuid().slice(0, 8), datum = Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd HH:mm");
    var volt = hianyos && leadMarVan_(l, o.ugyfel, ado);
    if (volt) return { ok: false, error: "Ez a lead már szerepel (ugyanez az ügyfél és lead adó, rögzítve: " + volt.datum + "). Nem vettem fel újra." };
    var sor = [id, datum, em, ado, o.ugyfel, o.telefon, o.leiras, o.specialista, o.tipus, o.kezelo, o.termek, o.jovedelem, LEAD_ALLAPOT[0], datum, "", ""];
    l.getRange(l.getLastRow() + 1, 1, 1, sor.length).setValues([sor]);
    leadTortIr_(l, [{ id: id, mikor: datum, tipus: "uj", uj: LEAD_ALLAPOT[0], ki: em, nev: szerep.nev }]); leadValtozott_();
  } finally { lock.releaseLock(); }
  leadUjLevel_(em, ado, id, datum, o);
  return { ok: true, id: id };   // az azonosítóval köti a Pipeline a leadet az ügyhöz (leadPar_)
}
// Van-e már lead ugyanezzel az ügyfélnévvel és lead adóval (ékezet, kis-nagybetű és szóköz nem számít)
function leadMarVan_(l, ugyfel, ado) {
  var n = l.getLastRow(); if (n < 2) return null;
  var sorok = l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues();
  for (var i = 0; i < sorok.length; i++) { var o = leadSor_(sorok[i]); if (leadNev_(o.ugyfel) === leadNev_(ugyfel) && leadNev_(o.adoNev) === leadNev_(ado)) return o; }
  return null;
}
function leadAllapot_(szerep, b, em) {   // b.idToken: a lead adó címének kereséséhez (leadAdoCim_)
  var al = String(b.allapot || ""), nap = String(b.nap || "").trim().slice(0, 10), megj = String(b.megj || "").trim().slice(0, 1000);
  if (LEAD_ALLAPOT.indexOf(al) < 0) return { ok: false, error: "Hibás állapot." };
  if ((al === "VH" || al === "Időpont") && !/^\d{4}-\d{2}-\d{2}$/.test(nap)) return { ok: false, error: "Add meg a dátumot." };
  if (al === "Segítséget igényel" && !megj) return { ok: false, error: "Írd le, miben kér segítséget." };
  if (al !== "VH" && al !== "Időpont") nap = ""; if (al !== "Segítséget igényel") megj = "";
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), n = l.getLastRow(); if (n < 2) return { ok: false, error: "Nincs ilyen lead." };
    var ids = l.getRange(2, 1, n - 1, 1).getValues(), r = -1;
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(b.id)) { r = i + 2; break; }
    if (r < 0) return { ok: false, error: "Nincs ilyen lead." };
    if (!szerep.spec && !leadSajat_({ specialista: l.getRange(r, 8).getValue() }, szerep)) return { ok: false, error: "Az állapotot a lead specialistája vagy a vezetők állíthatják." };
    if (al === "Aláírásra vár" && String(l.getRange(r, 9).getValue()) !== "Értékpapírszámla") return { ok: false, error: "Az Aláírásra vár csak értékpapírszámlánál választható." };
    var most = Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd HH:mm"), reg = l.getRange(r, 13, 1, 4).getValues()[0];
    var valt = String(reg[0]) !== al ? most : String(reg[1] || most);
    l.getRange(r, 13, 1, 4).setValues([[al, valt, nap, megj]]);
    var volt = String(reg[0] || LEAD_ALLAPOT[0]);   // üres állapot = Hívásra vár (mint leadSor_)
    if (volt !== al || String(reg[2]) !== nap || String(reg[3]) !== megj) leadTortIr_(l, [{ id: b.id, mikor: most, tipus: "allapot", regi: volt, uj: al, regiOta: reg[1], ki: em, nev: szerep.nev, nap: nap, megj: megj }]);
    leadValtozott_();
    if (al === "Segítséget igényel" && (String(reg[0]) !== al || String(reg[3]) !== megj)) leadLevel_(l.getRange(r, 1, 1, LEAD_FEJ.length).getValues()[0], megj, b.idToken);
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function leadSpec_(szerep, b, em) {
  if (!szerep.spec) return { ok: false, error: "A specialistát a specialisták írhatják át." };
  if (LEAD_SPEC.indexOf(String(b.specialista)) < 0) return { ok: false, error: "Hibás specialista." };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var elso = null;   // most kap először specialistát (hiányos lead): neki még nem ment „új lead” levél
  try {
    var l = leadLap_(), n = l.getLastRow(); if (n < 2) return { ok: false, error: "Nincs ilyen lead." };
    var ids = l.getRange(2, 1, n - 1, 1).getValues(), r = -1;
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(b.id)) { r = i + 2; break; }
    if (r < 0) return { ok: false, error: "Nincs ilyen lead." };
    var o = leadSor_(l.getRange(r, 1, 1, LEAD_FEJ.length).getValues()[0]);
    var eredeti = o.specialista; l.getRange(r, 8).setValue(String(b.specialista));
    if (!o.specialista) {
      o.specialista = String(b.specialista); elso = o;
      // a 48 órás emlékeztető (ertesitesek.gs) az állapot dátumától számol: hiányos leadnél az óra a specialista megadásakor indul
      if (o.allapot === LEAD_ALLAPOT[0]) l.getRange(r, 14).setValue(Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd HH:mm"));
    }
    if (eredeti !== String(b.specialista)) leadTortIr_(l, [{ id: b.id, tipus: "spec", regi: eredeti, uj: b.specialista, ki: em, nev: szerep.nev }]);
    leadValtozott_();
  } finally { lock.releaseLock(); }
  if (elso) leadUjLevel_(em, elso.adoNev, elso.id, elso.datum, elso);
  return { ok: true };
}
// Telefonszám utólag (hiányos lead): csak ÜRES mezőbe, meglévő számot soha nem ír felül; az adhatja meg, aki az állapotot is állíthatja
function leadTelefon_(szerep, b) {
  var tel = String(b.telefon == null ? "" : b.telefon).replace(/\s+/g, " ").trim();
  if (tel.length > 40 || !/^\+?[0-9 ()\/.\-]+$/.test(tel) || tel.replace(/\D/g, "").length < 6) return { ok: false, error: "Adj meg érvényes telefonszámot." };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), n = l.getLastRow(); if (n < 2) return { ok: false, error: "Nincs ilyen lead." };
    var ids = l.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(b.id)) {
      var o = leadSor_(l.getRange(i + 2, 1, 1, LEAD_FEJ.length).getValues()[0]);
      if (!szerep.spec && !leadSajat_(o, szerep)) return { ok: false, error: "A telefonszámot a lead specialistája vagy a vezetők adhatják meg." };
      if (o.telefon) return { ok: false, error: "Ennek a leadnek már van telefonszáma." };
      l.getRange(i + 2, 6).setValue(tel); leadValtozott_(); return { ok: true, telefon: tel };
    }
  } finally { lock.releaseLock(); }
  return { ok: false, error: "Nincs ilyen lead." };
}
/* Portál-státuszok (az OVB portál szerinti „Státusz” és „Utolsó kötési folyamat státusza”), naponta, csak admin.
   b: [{ id, statusz, folyamat, datum } vagy { id, nincs: 1 }]. A portal… oszlopokat (Q:T) írja; a specialista és minden más változatlan, innen levél nem megy.
   Egy kivétel (tulajdonos, 2026-12-29): ha a bankszámla-lead kötési folyamata a jutalékfeltételről szól vagy a jutalék beérkezett (LEAD_PORTAL_KESZ), a lead állapota is 100% Leadva lesz, az előzménybe „Portál (automatikus)” kerül.
   „Ügyfél elállt” leadet nem ír át, ezeket az `elallt` listában jelzi. Egy hibás tétel esetén semmit nem ír. Az azonos érték „változatlan”, de a frissítés ideje ekkor is friss lesz. */
var LEAD_PORTAL_MAX = 500, LEAD_PORTAL_OSZLOP = LEAD_FEJ.indexOf("portalStatusz") + 1, LEAD_PORTAL_DB = 4;
var LEAD_PORTAL_KESZ = /jutal[ée]kfel(\.|t[ée]tel)|jutal[ée]k\s+be[ée]rkezett/i;
function leadPortal_(szerep, lista, em) {
  if (!szerep.spec) return { ok: false, error: "A portál-státuszokat csak az admin töltheti be." };
  if (!Array.isArray(lista) || !lista.length) return { ok: false, error: "Nincs betölthető sor." };
  if (lista.length > LEAD_PORTAL_MAX) return { ok: false, error: "Egyszerre legfeljebb " + LEAD_PORTAL_MAX + " sor tölthető be." };
  var tetelek = [], volt = {};
  for (var i = 0; i < lista.length; i++) {
    var x = lista[i] || {}, hiba = function (t) { return { ok: false, error: (i + 1) + ". tétel: " + t + " Semmi nem mentődött." }; };
    var id = String(x.id == null ? "" : x.id);
    if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) return hiba("hibás lead azonosító.");
    if (volt["#" + id]) return hiba("ugyanaz a lead kétszer szerepel (" + id + ").");
    volt["#" + id] = 1;
    var sz = function (v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); };
    var st = sz(x.statusz), fo = sz(x.folyamat), datum = sz(x.datum), nincs = x.nincs === 1;
    if (nincs) st = fo = datum = "";
    else if (!st && !fo) return hiba("hiányzik a státusz.");
    if (st.length > 100 || fo.length > 160) return hiba("túl hosszú szöveg.");
    if (/^[=+]/.test(st) || /^[=+]/.test(fo)) return hiba("a szöveg nem kezdődhet = vagy + jellel.");
    if (datum && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) return hiba("hibás dátum (ÉÉÉÉ-HH-NN).");
    tetelek.push({ id: id, uj: [st, fo, datum] });
  }
  var frissitett = 0, valtozatlan = 0, ismeretlen = 0, tort = [], leadva = [], elallt = [];
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), n = l.getLastRow();
    var ids = n > 1 ? l.getRange(2, 1, n - 1, 1).getValues() : [], sorok = n > 1 ? l.getRange(2, LEAD_PORTAL_OSZLOP, n - 1, LEAD_PORTAL_DB).getValues() : [];
    var alap = n > 1 ? l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues() : [];
    var hol = {}; ids.forEach(function (v, k) { hol["#" + String(v[0])] = k; });
    var most = Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd HH:mm");
    tetelek.forEach(function (t) {
      var k = hol["#" + t.id]; if (k === undefined) { ismeretlen++; return; }
      var regi = sorok[k].map(function (v) { return v == null ? "" : String(v); });
      if (regi[3] && regi[0] === t.uj[0] && regi[1] === t.uj[1] && regi[2] === t.uj[2]) valtozatlan++; else frissitett++;
      if (regi[0] !== t.uj[0] || regi[1] !== t.uj[1]) tort.push({ id: t.id, mikor: most, tipus: "portal", regi: regi.slice(0, 2).filter(String).join(" · "), uj: t.uj.slice(0, 2).filter(String).join(" · "), ki: em, nev: szerep.nev });
      sorok[k] = t.uj.concat(most);
      var o = leadSor_(alap[k]);
      if (o.tipus !== "Bankszámla" || o.allapot === "100% Leadva" || !LEAD_PORTAL_KESZ.test(t.uj[1])) return;
      if (o.allapot === "Ügyfél elállt") { elallt.push(o.ugyfel); return; }
      leadva.push({ k: k, nev: o.ugyfel });
      tort.push({ id: t.id, mikor: most, tipus: "allapot", regi: o.allapot, uj: "100% Leadva", regiOta: o.allapotValtas, ki: em, nev: "Portál (automatikus)" });
    });
    if (frissitett + valtozatlan) { l.getRange(2, LEAD_PORTAL_OSZLOP, n - 1, LEAD_PORTAL_DB).setValues(sorok); leadva.forEach(function (x) { l.getRange(x.k + 2, 13, 1, 4).setValues([["100% Leadva", most, "", ""]]); }); leadTortIr_(l, tort); leadValtozott_(); }
  } finally { lock.releaseLock(); }
  return { ok: true, portal: { frissitett: frissitett, valtozatlan: valtozatlan, ismeretlen: ismeretlen, leadva: leadva.map(function (x) { return x.nev; }), elallt: elallt } };
}
function leadLevelUzenet_(em, szerep, b) {
  var uz = String(b.uzenet || "").trim().slice(0, 3000);
  if (!uz) return { ok: false, error: "Írd meg az üzenetet." };
  var l = leadLap_(), n = l.getLastRow(); if (n < 2) return { ok: false, error: "Nincs ilyen lead." };
  var sorok = l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues();
  for (var i = 0; i < sorok.length; i++) if (String(sorok[i][0]) === String(b.id)) {
    var o = leadSor_(sorok[i]);
    if (!szerep.spec && !leadSajat_(o, szerep)) return { ok: false, error: "Csak a lead specialistája vagy a vezetők írhatnak a lead adónak." };
    var cim = leadAdoCim_(o, b.idToken);
    if (!cim) return { ok: false, error: "A lead adónak nincs e-mail-címe." };
    var jov = o.jovedelem ? Number(o.jovedelem).toLocaleString("hu-HU") + " Ft" : "-";
    var allapot = o.allapot + (o.allapotNap ? " (" + o.allapotNap + ")" : "") + (o.allapotMegj ? " – " + o.allapotMegj : "");
    var szoveg = "Szia " + (o.adoNev || "") + "!\n\n" + szerep.nev + " üzenete a(z) " + o.ugyfel + " nevű leaddel kapcsolatban:\n\n" + uz + "\n\n---- A lead adatai ----\nÁllapot: " + allapot + "\nAz állapot változásának dátuma: " + (o.allapotValtas || "-") + "\nÜgyfél: " + o.ugyfel + "\nTelefon: " + (o.telefon || "-") + "\nLead típusa: " + o.tipus + "\nIgényelt termék: " + (o.termek || "-") + "\nÜgyfél jövedelme: " + jov + "\nÜgyfélkezelő: " + (o.kezelo || "-") + "\nSpecialista: " + (o.specialista || "még nincs kijelölve") + "\nLead adó: " + (o.adoNev || "") + "\nLeadás dátuma: " + o.datum + "\nLeírás: " + (o.leiras || "-") + "\n\nVálaszolj neki ezen a címen: " + em + "\nA leadet itt találod: https://csikoscsapat.hu/leadek.html";
    try {
      var r = UrlFetchApp.fetch(LEAD_MAIL_URL, { method: "post", contentType: "text/plain", payload: JSON.stringify({ leadmail: LEAD_MAIL_TITOK, to: cim, subject: "Lead: üzenet – " + o.ugyfel, body: szoveg }), muteHttpExceptions: true });
      var j = {}; try { j = JSON.parse(r.getContentText()); } catch (x) {}
      return j.ok ? { ok: true, cimzett: cim } : { ok: false, error: "A levél küldése nem sikerült." };
    } catch (e) { return { ok: false, error: "A levél küldése nem sikerült." }; }
  }
  return { ok: false, error: "Nincs ilyen lead." };
}
function leadLeiras_(em, szerep, b) {
  var leiras = String(b.leiras == null ? "" : b.leiras).trim().slice(0, 1500);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), n = l.getLastRow(); if (n < 2) return { ok: false, error: "Nincs ilyen lead." };
    var ids = l.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(b.id)) {
      var o = leadSor_(l.getRange(i + 2, 1, 1, LEAD_FEJ.length).getValues()[0]);
      if (!(szerep.spec || leadSajat_(o, szerep) || leadAdoja_(o, em, szerep))) return { ok: false, error: "A megjegyzést a lead adója, a specialistája vagy a vezetők szerkeszthetik." };
      l.getRange(i + 2, 7).setValue(leiras); leadValtozott_(); return { ok: true, leiras: leiras };
    }
  } finally { lock.releaseLock(); }
  return { ok: false, error: "Nincs ilyen lead." };
}
/* ===== Statisztika-sáv (leadek.html, #szs): megnyitott számlák + eddigi jutalék, visszaírás nélkül =====
   Mindenkinek ugyanaz, szereptől függetlenül. Csak összesítést ad vissza (darab, ES, Ft), lead-adatot soha.
   FIGYELEM: LEAD_SAV, LEAD_ESFIX és leadSavTipp_ a leadek.html SAV, ESFIX és savTipp másolata. ES- vagy sávváltozáskor MINDKETTŐT módosítsd, különben a sáv és az Utókövetés elcsúszik. */
var LEAD_STAT_NYITO = { db: 43, es: 2340.05 };   // nyitó állás 2026-12-27-én: az oldal leadjein felül (nincs köztük átfedés)
var LEAD_STAT_FT_ES = 1767;                      // jutalék Ft / ES
var LEAD_PERF_ID = "ca70b166b499782d23c9473fc913ab64d308ef617587ed029162825992ebf8d8";   // mint a leadek.html PERF_ID
var LEAD_SAV = { "CIB Eco": { "250": 25, "450": 50, "0": 0 }, "Erste Privilégium": { "225": 16.7, "300": 41.7, "500": 60 } };
var LEAD_ESFIX = { "Raiffeisen Aktív": 20, "Raiffeisen Prémium": 33.33, "Raiffeisen Prémium Plus": 46.7, "Unicredit - Partner Aktív 0": 46.67, "Unicredit Partner Prestige": 60 };
function leadSavTipp_(termek, jovedelem) {
  var j = +jovedelem || 0;
  if (termek === "CIB Eco") return j >= 450000 ? "450" : j >= 250000 ? "250" : j ? "0" : "";
  if (termek === "Erste Privilégium") return j >= 500000 ? "500" : j >= 300000 ? "300" : j >= 225000 ? "225" : "";
  return "";
}
// lead id → a specialista által megadott sáv (Firestore perf/<id>/lead_uk, a hívó saját tokenjével: a szabály a csapattagnak engedi). Hiba esetén dob: inkább ne legyen szám, mint rossz szám.
function leadSavOlvas_(tok) {
  var url = "https://firestore.googleapis.com/v1/projects/" + LEAD_PROJECT + "/databases/(default)/documents/perf/" + LEAD_PERF_ID + "/lead_uk?pageSize=300&mask.fieldPaths=sav", lap = "", map = {};
  do {
    var x = UrlFetchApp.fetch(url + (lap ? "&pageToken=" + encodeURIComponent(lap) : ""), { headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
    if (x.getResponseCode() !== 200) throw new Error("lead_uk: " + x.getResponseCode());
    var j = JSON.parse(x.getContentText());
    (j.documents || []).forEach(function (d) { var s = d.fields && d.fields.sav && d.fields.sav.stringValue; if (s) map[String(d.name).split("/").pop()] = s; });
    lap = j.nextPageToken || "";
  } while (lap);
  return map;
}
function leadStat_(tok) {
  var l = leadLap_(), n = l.getLastRow(), sorok = [];
  if (n > 1) l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues().forEach(function (v) { var o = leadSor_(v); if (o.tipus === "Bankszámla" && o.allapot === "100% Leadva") sorok.push(o); });
  var van = function (t, k) { return Object.prototype.hasOwnProperty.call(t, k); };
  var savok = sorok.some(function (o) { return van(LEAD_SAV, o.termek); }) ? leadSavOlvas_(tok) : {};
  var es = LEAD_STAT_NYITO.es, hianySav = 0, hianyTermek = 0;
  sorok.forEach(function (o) {
    if (van(LEAD_SAV, o.termek)) {   // a vállalt sáv teljes ES-e (CIB is), visszaírás nélkül
      var k = savok[o.id] || leadSavTipp_(o.termek, o.jovedelem);
      if (van(LEAD_SAV[o.termek], k)) es += LEAD_SAV[o.termek][k]; else hianySav++;
    } else if (van(LEAD_ESFIX, o.termek)) es += LEAD_ESFIX[o.termek];
    else hianyTermek++;
  });
  es = Math.round(es * 100) / 100;   // csak a lebegőpontos maradék levágása (az ES-ek 2 tizedesek)
  return { db: LEAD_STAT_NYITO.db + sorok.length, es: es, jutalek: es * LEAD_STAT_FT_ES, hianySav: hianySav, hianyTermek: hianyTermek };
}
/* ===== Lead állapota a Pipeline ügyei alatt (pipeline-lead.js) =====
   Két új lap ugyanebben a táblázatban, a végén; a „Leadek” lap (és az elsőként exportált CSV, amit az ertesitesek.gs olvas) változatlan:
   - „Előzmény”: minden állapot-, specialista- és portálstátusz-váltás egy új sor (csak bővül). Az első írás hozza létre, onnan gyűlik; a „kezdet” sor az indulás ideje.
   - „Párosítás”: melyik lead melyik ügyhöz tartozik (csak bővül, leadenként az utolsó sor számít): mod = par (kézzel vagy leadáskor kötve), nem (nem ehhez az ügyhöz tartozik), auto (vissza az automatikus párosításra).
   Ki mit lát: a saját maga által leadottat; a felettes a saját ága (users.osok) munkatársaiét; az admin mindet. Aki csak specialistája a leadnek, itt nem kapja meg. */
var LEAD_TORT = "Előzmény", LEAD_TORT_FEJ = ["id", "mikor", "tipus", "regi", "uj", "regiOta", "ki", "nev", "nap", "megj"];
var LEAD_PAR = "Párosítás", LEAD_PAR_FEJ = ["id", "mikor", "mod", "tab", "sor", "ugyfel", "jel", "ki", "nev"];
var LEAD_TORT_MAX = 6000, LEAD_TORT_DB = 40;   // ennyi utolsó előzmény-sort olvasunk, és leadenként ennyit adunk vissza
function leadMost_() { return Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd HH:mm"); }
function leadCella_(v) { v = String(v == null ? "" : v).slice(0, 1000); return /^[=+\-@']/.test(v) ? "'" + v : v; }   // képletként ne értelmezze a táblázat
function leadMellek_(ss, nev, fej) {   // a melléklap; ha még nincs, a végére kerül (a „Leadek” marad az első)
  var l = ss.getSheetByName(nev); if (l) return l;
  l = ss.insertSheet(nev, ss.getNumSheets());
  l.getRange(1, 1, l.getMaxRows(), fej.length).setNumberFormat("@"); l.getRange(1, 1, 1, fej.length).setValues([fej]); l.setFrozenRows(1);
  if (nev === LEAD_TORT) l.getRange(2, 1, 1, fej.length).setValues([fej.map(function (k) { return k === "id" ? "*" : k === "mikor" ? leadMost_() : k === "tipus" ? "kezdet" : ""; })]);
  return l;
}
function leadHozzair_(l, fej, sorok) {
  var r = l.getLastRow() + 1, t = l.getRange(r, 1, sorok.length, fej.length); if (r + sorok.length > l.getMaxRows()) { l.insertRowsAfter(l.getMaxRows(), sorok.length + 200); t = l.getRange(r, 1, sorok.length, fej.length); }
  t.setNumberFormat("@"); t.setValues(sorok.map(function (o) { return fej.map(function (k) { return leadCella_(o[k]); }); }));
}
/* A hívó zárolása alatt fut. Ha az előzmény írása nem sikerül, az állapotváltás attól még érvényes marad. */
function leadTortIr_(leadLap, tetelek) {
  if (!tetelek.length) return;
  try { leadHozzair_(leadMellek_(leadLap.getParent(), LEAD_TORT, LEAD_TORT_FEJ), LEAD_TORT_FEJ, tetelek.map(function (t) { if (!t.mikor) t.mikor = leadMost_(); return t; })); }
  catch (e) { console.error("Előzmény: " + e); }
}
/* Változatszám: amíg nem változott semmi, a percenkénti lekérdezés a táblázatot sem nyitja meg. Legfeljebb 5 percig él, így a kézzel a táblázatba írt változás is megjelenik. */
function leadValtozott_() { try { SpreadsheetApp.flush(); CacheService.getScriptCache().put("leadver", Utilities.getUuid().slice(0, 8), 300); } catch (e) {} }
function leadVer_() { var c = CacheService.getScriptCache(), v = c.get("leadver"); if (!v) { v = Utilities.getUuid().slice(0, 8); c.put("leadver", v, 300); } return v; }
function leadMellekOlvas_(ss, nev, fej, max) {
  var l = ss.getSheetByName(nev), n = l ? l.getLastRow() : 0; if (n < 2) return [];
  var tol = Math.max(2, n - (max || n) + 1);
  return l.getRange(tol, 1, n - tol + 1, fej.length).getValues().map(function (v) { var o = {}; fej.forEach(function (k, i) { o[k] = v[i] == null ? "" : String(v[i]); }); return o; });
}
/* Munkatársak: { cím: { n: név, o: felettesi lánc } }. A lánc a users.osok; ahol még nincs ilyen mező, a felettes mezőből számoljuk. null = most nem olvasható. */
function leadEmberekOlvas_(tok) {
  var url = "https://firestore.googleapis.com/v1/projects/" + LEAD_PROJECT + "/databases/(default)/documents/users?pageSize=300&mask.fieldPaths=name&mask.fieldPaths=osok&mask.fieldPaths=felettes&mask.fieldPaths=inaktiv", lap = "", E = {};
  for (var g = 0; g < 20; g++) {
    var x = UrlFetchApp.fetch(url + (lap ? "&pageToken=" + encodeURIComponent(lap) : ""), { headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
    if (x.getResponseCode() !== 200) return null;
    var j = JSON.parse(x.getContentText());
    (j.documents || []).forEach(function (d) {
      var f = d.fields || {}, e = decodeURIComponent(String(d.name).split("/").pop()).toLowerCase(), t = function (k) { return String(f[k] && f[k].stringValue || "").toLowerCase().trim(); };
      E[e] = { n: leadNev_(f.name && f.name.stringValue), f: t("felettes"), o: f.osok && f.osok.arrayValue ? (f.osok.arrayValue.values || []).map(function (v) { return String(v.stringValue || "").toLowerCase(); }) : null, i: !!(f.inaktiv && f.inaktiv.booleanValue === true) };
    });
    lap = j.nextPageToken || ""; if (!lap) break;
  }
  Object.keys(E).forEach(function (e) { if (E[e].o) return; var o = [], c = E[e].f; while (c && c !== e && o.indexOf(c) < 0 && o.length < 20) { o.push(c); c = E[c] ? E[c].f : ""; } E[e].o = o; });
  return E;
}
function leadEmberek_(tok) {
  var c = CacheService.getScriptCache(), hit = c.get("emberek1"); if (hit) return JSON.parse(hit);
  var E = null, T = []; try { T.push(ScriptApp.getOAuthToken()); } catch (e) {} if (tok) T.push(tok);
  for (var i = 0; i < T.length && !E; i++) { try { E = leadEmberekOlvas_(T[i]); } catch (e) {} }
  if (E) { try { c.put("emberek1", JSON.stringify(E), 300); } catch (e) {} }
  return E;
}
/* A lead adó címe, csak ha biztos: a név pontosan egy munkatársé (vagy a rögzítőé). Hasonló nevet itt nem találgatunk: tévedésből idegen ügyfél adata látszana. */
function leadAdoBiztos_(o, E, lathat) {   // lathat: ha a név senkié a listán, a rögzítő számít (csak a láthatósághoz)
  var n = leadNev_(o.adoNev), r = String(o.adoEmail || "").toLowerCase(); if (!n) return r;
  var L = Object.keys(E || {}).filter(function (e) { return E[e].n === n; });
  return L.indexOf(r) >= 0 ? r : L.length === 1 ? L[0] : lathat && !L.length ? r : "";
}
function leadAga_(em, E) { em = String(em).toLowerCase(); return !E || !E[em] || E[em].i ? [] : Object.keys(E).filter(function (e) { return e !== em && E[e].o.indexOf(em) >= 0; }); }
function leadPipeLatja_(o, em, szerep, E, ag) { if (szerep.spec || leadAdoja_(o, em, szerep)) return true; var c = leadAdoBiztos_(o, E, true); return !!c && ag.indexOf(c) >= 0; }
function leadPipe_(em, szerep, b) {
  var ver = leadVer_(); if (b.ver && b.ver === ver) return { ok: true, pipe: 1, ver: ver, valtozatlan: 1 };   // a változatszámot az olvasás ELŐTT vesszük: közben írt változás a következő kérésnél jön
  var E = leadEmberek_(b.idToken), ag = leadAga_(em, E), l = leadLap_(), ss = l.getParent(), n = l.getLastRow(), van = {}, sorok = [];
  if (n > 1) l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues().forEach(function (v) {
    var o = leadSor_(v); if (!o.id || o.tipus !== "Bankszámla" || !leadPipeLatja_(o, em, szerep, E, ag)) return;
    o.adoCim = leadAdoBiztos_(o, E); o.ott = szerep.spec || leadAdoja_(o, em, szerep) || leadSajat_(o, szerep) ? 1 : 0;   // ott: a Specialista fülön is látja
    o.tort = []; sorok.push(o); van["#" + o.id] = o;
  });
  var kezd = "", T = leadMellekOlvas_(ss, LEAD_TORT, LEAD_TORT_FEJ, LEAD_TORT_MAX);
  if (T.length) { var k = ss.getSheetByName(LEAD_TORT).getRange(2, 2).getValue(); kezd = String(k == null ? "" : k); }
  T.forEach(function (t) { var o = van["#" + t.id]; if (o) o.tort.push({ mikor: t.mikor, tipus: t.tipus, regi: t.regi, uj: t.uj, regiOta: t.regiOta, nev: t.nev, nap: t.nap, megj: t.megj }); });
  leadMellekOlvas_(ss, LEAD_PAR, LEAD_PAR_FEJ).forEach(function (p) { var o = van["#" + p.id]; if (o) o.par = p.mod === "auto" ? null : { mod: p.mod, tab: p.tab, sor: p.sor, ugyfel: p.ugyfel, jel: p.jel, mikor: p.mikor, nev: p.nev }; });
  sorok.forEach(function (o) { o.tort = o.tort.slice(-LEAD_TORT_DB); });
  // lat: kiknek a leadjeit látja biztosan mind („*” = mindenkiét). Az oldal csak ezeknél írhatja ki, hogy „Még nincs leadje”.
  return { ok: true, pipe: 1, ver: ver, kezd: kezd, nev: szerep.nev, email: em, spec: szerep.spec, lat: szerep.spec ? ["*"] : [em].concat(ag), sorok: sorok.reverse() };
}
/* Párosítás: b.par = { id, mod: "par" | "nem" | "auto", tab, sor, ugyfel, jel }. A leadet annak kell látnia, aki párosít (saját, saját ág, admin);
   az ügyet pedig a saját Google-belépésével olvassuk vissza, tehát a Pipeline szabálya dönti el, hogy hozzáfér-e, és az ügyfélnévnek is ott kell állnia a sorban. */
function leadPar_(em, szerep, b) {
  var p = b.par || {}, mod = String(p.mod || ""), id = String(p.id || ""), tab = String(p.tab || ""), sor = String(p.sor || ""), ugyfel = String(p.ugyfel || "").trim().slice(0, 120);
  if (["par", "nem", "auto"].indexOf(mod) < 0 || !id) return { ok: false, error: "Hibás párosítás." };
  if (mod !== "auto") {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(tab) || !/^[A-Za-z0-9_-]{1,60}$/.test(sor) || !ugyfel) return { ok: false, error: "Hibás ügy." };
    var x = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/" + LEAD_PROJECT + "/databases/(default)/documents/pipeline_pilot/" + tab + "/sorok/" + sor, { headers: { Authorization: "Bearer " + b.idToken }, muteHttpExceptions: true });
    if (x.getResponseCode() !== 200) return { ok: false, error: x.getResponseCode() === 403 ? "Ehhez az ügyhöz nincs hozzáférésed." : "Az ügy most nem olvasható, próbáld újra." };
    var c = (JSON.parse(x.getContentText()).fields || {}).c, cel = c && c.arrayValue && c.arrayValue.values || [];
    if (!cel.some(function (v) { return v.stringValue && leadNev_(v.stringValue) === leadNev_(ugyfel); })) return { ok: false, error: "Az ügyfél neve közben megváltozott, próbáld újra." };
  }
  var E = leadEmberek_(b.idToken), ag = leadAga_(em, E), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), n = l.getLastRow(), o = null;
    if (n > 1) l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues().some(function (v) { if (String(v[0]) !== id) return false; o = leadSor_(v); return true; });
    if (!o || !leadPipeLatja_(o, em, szerep, E, ag)) return { ok: false, error: "Nincs ilyen leaded." };   // azt sem áruljuk el, hogy létezik-e
    if (o.tipus !== "Bankszámla") return { ok: false, error: "Csak bankszámla-lead párosítható." };
    var s = { id: id, mikor: leadMost_(), mod: mod, tab: mod === "auto" ? "" : tab, sor: mod === "auto" ? "" : sor, ugyfel: mod === "auto" ? "" : ugyfel, jel: String(p.jel || "").slice(0, 200), ki: em, nev: szerep.nev };
    leadHozzair_(leadMellek_(l.getParent(), LEAD_PAR, LEAD_PAR_FEJ), LEAD_PAR_FEJ, [s]); leadValtozott_();
  } finally { lock.releaseLock(); }
  return { ok: true, par: { id: id, mod: mod } };
}
/* Ellenőrzés a szerkesztőből telepítés előtt: csak olvas és naplóz (nem ír, nem küld, lapot és gyorsítótárat sem hoz létre, nevet nem ír ki). */
function leadPipelineProba() {
  var id = PropertiesService.getScriptProperties().getProperty("LEAD_SS"), ss = SpreadsheetApp.openById(id), l = ss.getSheetByName("Leadek"), n = l.getLastRow(), jo = true;
  var ell = function (t, ok) { if (!ok) jo = false; console.log((ok ? "OK    " : "HIBA  ") + t); };
  ell("a „Leadek” az első lap (a CSV-export ezt olvassa)", ss.getSheets()[0].getName() === "Leadek");
  ell("a fejléc egyezik", l.getRange(1, 1, 1, LEAD_FEJ.length).getValues()[0].join("|") === LEAD_FEJ.join("|"));
  console.log("melléklapok: " + LEAD_TORT + " " + (ss.getSheetByName(LEAD_TORT) ? "van" : "még nincs (az első változáskor jön létre)") + ", " + LEAD_PAR + " " + (ss.getSheetByName(LEAD_PAR) ? "van" : "még nincs"));
  var E = leadEmberekOlvas_(ScriptApp.getOAuthToken()); ell("a munkatársak listája olvasható (a felettesi ághoz kell)", !!E); if (!E) return "HIBA";
  var K = Object.keys(E), sorok = n > 1 ? l.getRange(2, 1, n - 1, LEAD_FEJ.length).getValues().map(leadSor_).filter(function (o) { return o.id && o.tipus === "Bankszámla"; }) : [];
  console.log(K.length + " munkatárs, ebből " + K.filter(function (e) { return E[e].o.length; }).length + " embernek van felettesi lánca, " + K.filter(function (e) { return leadAga_(e, E).length; }).length + " vezetőnek van ága");
  console.log(sorok.length + " bankszámla-lead, ebből " + sorok.filter(function (o) { return !leadAdoBiztos_(o, E); }).length + " leadnél a lead adó neve nem azonosítható biztosan (ezek a rögzítőhöz számítanak, és kézzel párosíthatók)");
  console.log(jo ? "Minden rendben." : "Nézd meg a HIBA sorokat."); return jo ? "OK" : "HIBA";
}
function leadKezel_(b, em) {
  var sz = leadSzerep_(em, b.idToken);
  if (!sz.ok) return { ok: false, error: "Nincs jogosultság." };
  // a sáv a listázó műveletet hívja stat jelzővel: így a webalkalmazás doPost-ján nem kell módosítani
  if (b.stat && (!b.action || b.action === "leadek_lista")) { try { return { ok: true, stat: leadStat_(b.idToken) }; } catch (e) { return { ok: false, error: "A statisztika most nem olvasható." }; } }
  if (sz.spec && (!b.action || b.action === "leadek_lista")) { try { if (!CacheService.getScriptCache().get("umapfr")) { leadUsersMap_(b.idToken, true); CacheService.getScriptCache().put("umapfr", "1", 1800); } } catch (e) {} }   // az admin listázáskor frissíti a név → cím térképet
  // a telefonszám pótlása is a listázó műveletet hívja (telefonUj): a webalkalmazás doPost-ján nem kell módosítani
  if (b.telefonUj && (!b.action || b.action === "leadek_lista")) return leadTelefon_(sz, b.telefonUj);
  // a portál-státuszok betöltése is a listázó műveletet hívja (portal): a doPost itt sem változik
  if (b.portal && (!b.action || b.action === "leadek_lista")) return leadPortal_(sz, b.portal, em);
  // Pipeline: a leadek állapota az ügyek alatt (pipeline: 1) és a lead–ügy párosítás (par); ezek is a listázó műveletet hívják
  if (b.par && (!b.action || b.action === "leadek_lista")) return leadPar_(em, sz, b);
  if (b.pipeline && (!b.action || b.action === "leadek_lista")) return leadPipe_(em, sz, b);
  if (b.action === "leadek_uj") return leadUj_(em, sz, b);
  if (b.action === "leadek_level") return leadLevelUzenet_(em, sz, b);
  if (b.action === "leadek_spec") return leadSpec_(sz, b, em);
  if (b.action === "leadek_leiras") return leadLeiras_(em, sz, b);
  if (b.action === "leadek_allapot") return leadAllapot_(sz, b, em);
  return leadLista_(em, sz);
}

// Értesítő levél a lead adónak (a küldést a Flotta levelek szkript végzi, a Gmail-engedélye ott van).
var LEAD_MAIL_URL = "https://script.google.com/macros/s/AKfycbwgPPXQi9t43uKHUxsw6hWcOYpc8nlBX-p7PCePyeHA0aAcKJ3DfJ3mweNDdjVXSsUOjA/exec";
var LEAD_MAIL_TITOK = "";
// Új lead: értesítő levél a kiválasztott specialistának (ha nem ő maga adta le).
var LEAD_SPEC_EMAIL = { "Csikós Máté": "csikos.mate.ovb@gmail.com", "Gulyás Anna": "gulyas.anna.ovb@gmail.com", "Ónodi Virág": "onodi.virag.ovb@gmail.com", "Babinka Pál": "" };
function leadUjLevel_(em, ado, id, datum, o) {
  try {
    var to = LEAD_SPEC_EMAIL[o.specialista] || ""; if (!to || to === em) return;
    var jov = o.jovedelem ? Number(o.jovedelem).toLocaleString("hu-HU") + " Ft" : "-";
    var szoveg = "Szia " + o.specialista.split(" ").pop() + "!\n\nÚj leadet rögzítettek neked.\n\n---- A lead adatai ----\nÜgyfél: " + o.ugyfel + "\nTelefon: " + (o.telefon || "-") + "\nLead típusa: " + o.tipus + "\nIgényelt termék: " + (o.termek || "-") + "\nÜgyfél jövedelme: " + jov + "\nÜgyfélkezelő: " + (o.kezelo || "-") + "\nLead adó: " + ado + "\nLeadás dátuma: " + datum + "\nLeírás: " + (o.leiras || "-") + "\n\nA leadet itt találod: https://csikoscsapat.hu/leadek.html";
    UrlFetchApp.fetch(LEAD_MAIL_URL, { method: "post", contentType: "text/plain", payload: JSON.stringify({ leadmail: LEAD_MAIL_TITOK, to: to, subject: "Új lead – " + o.ugyfel, body: szoveg }), muteHttpExceptions: true });
  } catch (e) {}
}
function leadLevel_(v, megj, tok) {
  try {
    var o = leadSor_(v);
    var szoveg = "Szia " + (o.adoNev || "") + "!\n\nA(z) " + o.ugyfel + " nevű lead (" + o.tipus + (o.termek ? ", " + o.termek : "") + ") állapota: Segítséget igényel.\n\nMegjegyzés: " + megj + "\nSpecialista: " + (o.specialista || "még nincs kijelölve") + "\n\nA leadet itt találod: https://csikoscsapat.hu/leadek.html\n\nÜdv,\nCsikós Máté";
    UrlFetchApp.fetch(LEAD_MAIL_URL, { method: "post", contentType: "text/plain", payload: JSON.stringify({ leadmail: LEAD_MAIL_TITOK, to: leadAdoCim_(o, tok), subject: "Lead: segítséget kér – " + o.ugyfel, body: szoveg }), muteHttpExceptions: true });
  } catch (e) {}
}
