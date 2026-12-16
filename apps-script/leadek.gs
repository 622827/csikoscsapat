/**
 * Leadek: a lead adók leadeket adnak le, a specialisták (és a vezetők, asszisztensek) mindet látják.
 * Védelem: Firebase (Google) azonosító + a Firestore "users" dokumentum (a felhasználó saját tokenjével olvasva).
 * Az adat egy külön, a szkript által létrehozott táblázatban van (a táblázat azonosítója a Script Properties-ben).
 */
var LEAD_FEJ = ["id", "datum", "adoEmail", "adoNev", "ugyfel", "telefon", "leiras", "specialista", "tipus", "kezelo", "termek", "jovedelem", "allapot", "allapotValtas", "allapotNap", "allapotMegj"];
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
    var l = ss.getSheets()[0]; l.setName("Leadek"); l.getRange("A:P").setNumberFormat("@"); l.getRange(1, 1, 1, LEAD_FEJ.length).setValues([LEAD_FEJ]); l.setFrozenRows(1);
  }
  var lap = ss.getSheetByName("Leadek");
  if (lap.getLastColumn() < LEAD_FEJ.length) { lap.getRange("A:P").setNumberFormat("@"); lap.getRange(1, 1, 1, LEAD_FEJ.length).setValues([LEAD_FEJ]); }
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
  return leadUsersMap_(tok)[nev] || o.adoEmail;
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
  if (!o.ugyfel || !o.telefon) return { ok: false, error: "Az ügyfél neve és telefonszáma kötelező." };
  if (LEAD_SPEC.indexOf(o.specialista) < 0) return { ok: false, error: "Válassz specialistát." };
  if (LEAD_TIPUS.indexOf(o.tipus) < 0) return { ok: false, error: "Válaszd ki a lead típusát." };
  if (o.tipus === "Bankszámla" && o.termek && LEAD_BANK.indexOf(o.termek) < 0) return { ok: false, error: "Válaszd ki az igényelt terméket." };
  if (!(+b.jovedelem >= 0)) return { ok: false, error: "Hibás jövedelem." };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), id = Utilities.getUuid().slice(0, 8), datum = Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd HH:mm");
    var ado = t(b.ado, 80) || szerep.nev;
    var sor = [id, datum, em, ado, o.ugyfel, o.telefon, o.leiras, o.specialista, o.tipus, o.kezelo, o.termek, o.jovedelem, LEAD_ALLAPOT[0], datum, "", ""];
    l.getRange(l.getLastRow() + 1, 1, 1, sor.length).setValues([sor]);
  } finally { lock.releaseLock(); }
  leadUjLevel_(em, ado, id, datum, o);
  return { ok: true };
}
function leadAllapot_(szerep, b) {   // b.idToken: a lead adó címének kereséséhez (leadAdoCim_)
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
    if (al === "Segítséget igényel" && (String(reg[0]) !== al || String(reg[3]) !== megj)) leadLevel_(l.getRange(r, 1, 1, LEAD_FEJ.length).getValues()[0], megj, b.idToken);
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function leadSpec_(szerep, b) {
  if (!szerep.spec) return { ok: false, error: "A specialistát a specialisták írhatják át." };
  if (LEAD_SPEC.indexOf(String(b.specialista)) < 0) return { ok: false, error: "Hibás specialista." };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var l = leadLap_(), n = l.getLastRow(); if (n < 2) return { ok: false, error: "Nincs ilyen lead." };
    var ids = l.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(b.id)) { l.getRange(i + 2, 8).setValue(String(b.specialista)); return { ok: true }; }
  } finally { lock.releaseLock(); }
  return { ok: false, error: "Nincs ilyen lead." };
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
    var szoveg = "Szia " + (o.adoNev || "") + "!\n\n" + szerep.nev + " üzenete a(z) " + o.ugyfel + " nevű leaddel kapcsolatban:\n\n" + uz + "\n\n---- A lead adatai ----\nÁllapot: " + allapot + "\nAz állapot változásának dátuma: " + (o.allapotValtas || "-") + "\nÜgyfél: " + o.ugyfel + "\nTelefon: " + (o.telefon || "-") + "\nLead típusa: " + o.tipus + "\nIgényelt termék: " + (o.termek || "-") + "\nÜgyfél jövedelme: " + jov + "\nÜgyfélkezelő: " + (o.kezelo || "-") + "\nSpecialista: " + o.specialista + "\nLead adó: " + (o.adoNev || "") + "\nLeadás dátuma: " + o.datum + "\nLeírás: " + (o.leiras || "-") + "\n\nVálaszolj neki ezen a címen: " + em + "\nA leadet itt találod: https://csikoscsapat.hu/leadek.html";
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
      l.getRange(i + 2, 7).setValue(leiras); return { ok: true, leiras: leiras };
    }
  } finally { lock.releaseLock(); }
  return { ok: false, error: "Nincs ilyen lead." };
}
function leadKezel_(b, em) {
  var sz = leadSzerep_(em, b.idToken);
  if (!sz.ok) return { ok: false, error: "Nincs jogosultság." };
  if (sz.spec && (!b.action || b.action === "leadek_lista")) { try { if (!CacheService.getScriptCache().get("umapfr")) { leadUsersMap_(b.idToken, true); CacheService.getScriptCache().put("umapfr", "1", 1800); } } catch (e) {} }   // az admin listázáskor frissíti a név → cím térképet
  if (b.action === "leadek_uj") return leadUj_(em, sz, b);
  if (b.action === "leadek_level") return leadLevelUzenet_(em, sz, b);
  if (b.action === "leadek_spec") return leadSpec_(sz, b);
  if (b.action === "leadek_leiras") return leadLeiras_(em, sz, b);
  if (b.action === "leadek_allapot") return leadAllapot_(sz, b);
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
    var szoveg = "Szia " + (o.adoNev || "") + "!\n\nA(z) " + o.ugyfel + " nevű lead (" + o.tipus + (o.termek ? ", " + o.termek : "") + ") állapota: Segítséget igényel.\n\nMegjegyzés: " + megj + "\nSpecialista: " + o.specialista + "\n\nA leadet itt találod: https://csikoscsapat.hu/leadek.html\n\nÜdv,\nCsikós Máté";
    UrlFetchApp.fetch(LEAD_MAIL_URL, { method: "post", contentType: "text/plain", payload: JSON.stringify({ leadmail: LEAD_MAIL_TITOK, to: leadAdoCim_(o, tok), subject: "Lead: segítséget kér – " + o.ugyfel, body: szoveg }), muteHttpExceptions: true });
  } catch (e) {}
}
