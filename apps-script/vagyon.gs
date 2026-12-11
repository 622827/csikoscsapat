/**
 * Vagyon háttér – a "Magán Könyvelés 2026" táblázat "Ingatlan" lapját adja az admin oldalnak.
 * Védelem: a kérés a belépett admin Firebase (Google) azonosítóját hozza, a szkript ezt ellenőrzi, és csak az admin e-mail-címnek ad adatot.
 * Önálló web-alkalmazás (Execute as: a telepítő, Access: bárki), a kódot a clasp-pel töltjük fel a repón kívüli mappából. Ez a fájl a tisztított másolat.
 */
var SPREADSHEET_ID = "";   // a "Magán Könyvelés 2026" táblázat azonosítója (a telepített példányban van kitöltve, a repóban nem)
var ADMIN_EMAIL = "csikos.mate.ovb@gmail.com";
var FIREBASE_API_KEY = "AIzaSyDekvnHB2WjwfWg2PO_JK_P3z5FFTpWo4I";

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return out_({ ok: true, msg: "Vagyon háttér működik. Adatot csak admin Google-belépéssel ad." }); }
function doPost(e) {
  try {
    var b = {}; try { b = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: "bad request" }); }
    if (b.action === "befektetes_nyilvanos") return out_(bfNyilvanos_(b.jelszo));
    var em = emailFromToken_(b.idToken);
    if (!em || em !== ADMIN_EMAIL) return out_({ ok: false, error: "auth" });
    if (b.action === "vagyon") return out_(vagyonValasz_());
    if (b.action === "ertekpapir") return out_({ ok: true, sorok: epOlvas_() });
    if (b.action === "ertekpapir_mentes") return out_(epMent_(b.sorok));
    if (b.action === "befektetes") return out_({ ok: true, csoportok: bfOlvas_() });
    if (b.action === "befektetes_mentes") return out_(bfMent_(b.csoportok));
    if (b.action === "befektetes_jelszo") return out_(bfJelszoBeallit_(b.jelszo));
    return out_({ ok: false, error: "unknown action" });
  } catch (err) { return out_({ ok: false, error: "Háttér hiba: " + String(err && err.message || err) }); }
}
// A Firebase azonosító ellenőrzése: érvényes-e, és kié. Hibás vagy lejárt azonosítónál üres választ ad.
function emailFromToken_(t) {
  if (!t || typeof t !== "string" || t.length > 4000) return "";
  try {
    var r = UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_API_KEY, { method: "post", contentType: "application/json", payload: JSON.stringify({ idToken: t }), muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return "";
    var u = (JSON.parse(r.getContentText()).users || [])[0];
    return u && u.email && u.emailVerified !== false ? String(u.email).toLowerCase() : "";
  } catch (e) { return ""; }
}

var VAGYON_LAP = "Ingatlan";

function vagyonIso_(v) {
  if (v === "" || v == null) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
  var m = /^(\d{4})[-.\/ ]+(\d{1,2})[-.\/ ]+(\d{1,2})/.exec(String(v).trim());
  return m ? m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2) : "";
}
function vagyonNum_(v) { var x = typeof v === "number" ? v : parseFloat(String(v).replace(/\s/g, "").replace(",", ".")); return isNaN(x) ? 0 : x; }
function vagyonNorm_(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }

// A lap beolvasása (csak olvasás; a kód semmit nem ír a táblázatba).
function lapAdat_() {
  var lap = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(VAGYON_LAP);
  return lap ? lap.getDataRange().getValues() : [];
}

function vagyonValasz_() {
  var v = lapAdat_(), blokk = "", kv = {}, ktg = [];
  if (!v.length) return { ok: false, error: "Nincs \"" + VAGYON_LAP + "\" lap, vagy üres a táblázatban." };
  v.forEach(function (r) {
    var a = String(r[0] || "").trim(); if (!a) { return; }
    var n = vagyonNorm_(a);
    if (n === "ingatlan") { blokk = "ingatlan"; return; }
    if (n.indexOf("jarulekos") === 0) { blokk = "koltseg"; return; }
    if (n === "hitel") { blokk = "hitel"; return; }
    if (blokk === "koltseg") { ktg.push({ tetel: a, osszeg: vagyonNum_(r[1]), allapot: String(r[2] || "").trim(), kifizetve: vagyonNum_(r[3]) }); return; }
    kv[blokk + ":" + n] = r[1];
  });
  function g(b, kulcs) { return kv[b + ":" + vagyonNorm_(kulcs)]; }
  return {
    ok: true,
    ingatlan: {
      nev: String(g("ingatlan", "Megnevezés") || ""),
      cim: String(g("ingatlan", "Cím") || ""),
      vetelar: vagyonNum_(g("ingatlan", "Vételár (Ft)")),
      sajater: vagyonNum_(g("ingatlan", "Saját erő (Ft)")),
      ertek: vagyonNum_(g("ingatlan", "Az ingatlan értéke (Ft)") != null ? g("ingatlan", "Az ingatlan értéke (Ft)") : g("ingatlan", "Becsült érték (Ft)")),
      adasvetel: vagyonIso_(g("ingatlan", "Adásvétel dátuma")),
      koltsegek: ktg,
      hitel: {
        bank: String(g("hitel", "Bank") || ""),
        tipus: String(g("hitel", "Típus") || ""),
        osszeg: vagyonNum_(g("hitel", "Hitelösszeg (Ft)")),
        kamat: vagyonNum_(g("hitel", "Kamat (% / év)")),
        futamido: vagyonNum_(g("hitel", "Futamidő (hónap)")),
        torleszto: vagyonNum_(g("hitel", "Havi törlesztőrészlet (Ft)")),
        mod: String(g("hitel", "Törlesztés módja") || ""),
        allapot: String(g("hitel", "Állapot") || ""),
        folyositas: vagyonIso_(g("hitel", "Folyósítás dátuma")),
        elso: vagyonIso_(g("hitel", "Első törlesztés dátuma")),
        eloTorlesztes: vagyonNum_(g("hitel", "Előtörlesztés összesen (Ft)")),
        reszletek: vagyonNum_(g("hitel", "Kifizetett részletek (db)"))
      }
    }
  };
}

// ---- Értékpapírok: a "Értékpapír" lapra ír és onnan olvas (A: megnevezés, B: mennyiség, C: honnan, D: megjegyzés) ----
var EP_LAP = "Értékpapír", EP_FEJ = ["Értékpapír", "Mennyiség", "Honnan (hol van)", "Megjegyzés"];
function epLap_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID), lap = ss.getSheetByName(EP_LAP);
  if (!lap) { lap = ss.insertSheet(EP_LAP); lap.getRange(1, 1, 1, EP_FEJ.length).setValues([EP_FEJ]).setFontWeight("bold"); lap.setFrozenRows(1); }
  return lap;
}
function epOlvas_() {
  var lap = epLap_(), n = lap.getLastRow() - 1; if (n < 1) return [];
  return lap.getRange(2, 1, n, 4).getValues().filter(function (r) { return String(r[0]).trim() || String(r[2]).trim(); })
    .map(function (r) { return { nev: String(r[0]).trim(), db: vagyonNum_(r[1]), honnan: String(r[2]).trim(), megj: String(r[3]).trim() }; });
}
function epMent_(sorok) {
  if (!Array.isArray(sorok) || sorok.length > 500) return { ok: false, error: "Hibás adat." };
  var rows = sorok.map(function (s) { return [String(s.nev || "").slice(0, 120).trim(), vagyonNum_(s.db), String(s.honnan || "").slice(0, 120).trim(), String(s.megj || "").slice(0, 300).trim()]; })
    .filter(function (r) { return r[0] || r[2]; });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var lap = epLap_(), n = lap.getLastRow() - 1;
    if (n > 0) lap.getRange(2, 1, n, 4).clearContent();
    if (rows.length) lap.getRange(2, 1, rows.length, 4).setValues(rows);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, sorok: epOlvas_() };
}

// ---- Befektetési csoportok (pl. "Állampapír Erste"): befizetések (kitől), költségek, hozamok; a "Befektetések" lapra mentve ----
// Oszlopok: A csoport, B típus (Befizetés / Költség / Hozam / Csoport = üres csoport), C név (kitől / megnevezés), D összeg, E dátum, F megjegyzés
var BF_LAP = "Befektetések", BF_FEJ = ["Csoport", "Típus", "Kitől / megnevezés", "Összeg (Ft)", "Dátum", "Megjegyzés", "Kikre (üres = mindenki)"], BF_TIP = ["Befizetés", "Költség", "Hozam"];
function bfLap_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID), lap = ss.getSheetByName(BF_LAP);
  if (!lap) { lap = ss.insertSheet(BF_LAP); lap.getRange(1, 1, 1, BF_FEJ.length).setValues([BF_FEJ]).setFontWeight("bold"); lap.setFrozenRows(1); }
  if (String(lap.getRange(1, 7).getValue()).trim() === "") lap.getRange(1, 7).setValue(BF_FEJ[6]).setFontWeight("bold");
  return lap;
}
function bfOlvas_() {
  var lap = bfLap_(), n = lap.getLastRow() - 1, cs = [], idx = {}; if (n < 1) return cs;
  lap.getRange(2, 1, n, 7).getValues().forEach(function (r) {
    var g = String(r[0]).trim(); if (!g) return;
    if (!idx.hasOwnProperty(g)) { idx[g] = cs.length; cs.push({ nev: g, tetelek: [] }); }
    var t = String(r[1]).trim(); if (BF_TIP.indexOf(t) < 0) return;
    cs[idx[g]].tetelek.push({ tip: t, nev: String(r[2]).trim(), osszeg: vagyonNum_(r[3]), datum: vagyonIso_(r[4]), megj: String(r[5]).trim(), kikre: String(r[6] || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean) });
  });
  return cs;
}
function bfMent_(csoportok) {
  if (!Array.isArray(csoportok) || csoportok.length > 100) return { ok: false, error: "Hibás adat." };
  var rows = [];
  csoportok.forEach(function (c) {
    var g = String(c.nev || "").slice(0, 80).trim(); if (!g) return;
    var ts = Array.isArray(c.tetelek) ? c.tetelek.slice(0, 1000) : [];
    if (!ts.length) rows.push([g, "Csoport", "", "", "", "", ""]);
    ts.forEach(function (t) {
      if (BF_TIP.indexOf(t.tip) < 0) return;
      rows.push([g, t.tip, String(t.nev || "").slice(0, 120).trim(), vagyonNum_(t.osszeg), vagyonIso_(t.datum), String(t.megj || "").slice(0, 300).trim(), t.tip === "Befizetés" || !Array.isArray(t.kikre) ? "" : t.kikre.slice(0, 50).map(function (x) { return String(x).replace(/;/g, ",").trim(); }).filter(Boolean).join("; ")]);
    });
  });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var lap = bfLap_(), n = lap.getLastRow() - 1;
    if (n > 0) lap.getRange(2, 1, n, 7).clearContent();
    if (rows.length) { lap.getRange(2, 5, rows.length, 1).setNumberFormat("@"); lap.getRange(2, 1, rows.length, 7).setValues(rows); }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, csoportok: bfOlvas_() };
}

// ---- Külső (jelszavas) befektetés-állapot oldal: a jelszó SHA-256 kivonata a szkript tulajdonságai között van (nem a kódban, nem a repóban) ----
function bfHash_(pw) { var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "bf-nyilvanos|" + pw, Utilities.Charset.UTF_8); return raw.map(function (b) { return ("0" + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join(""); }
function bfJelszoBeallit_(pw) {
  pw = String(pw || ""); if (pw.length < 6 || pw.length > 100) return { ok: false, error: "A jelszó legalább 6 karakter legyen." };
  PropertiesService.getScriptProperties().setProperty("BF_JELSZO_HASH", bfHash_(pw)); return { ok: true };
}
function bfNyilvanos_(pw) {
  var cache = CacheService.getScriptCache(), n = Number(cache.get("bf_hiba") || 0);
  if (n >= 10) return { ok: false, error: "Túl sok próbálkozás, próbáld újra 10 perc múlva." };
  var h = PropertiesService.getScriptProperties().getProperty("BF_JELSZO_HASH");
  if (!h) return { ok: false, error: "Az oldal még nincs beállítva." };
  if (bfHash_(String(pw || "")) !== h) { cache.put("bf_hiba", String(n + 1), 600); return { ok: false, error: "Hibás jelszó." }; }
  var cs = bfOlvas_().map(function (g) {
    var by = {}, ord = [], inv = 0, cost = 0, yld = 0, pc = {}, py = {};
    g.tetelek.forEach(function (t) { if (t.tip === "Befizetés") { var k = t.nev || "(nincs megadva)"; if (!by.hasOwnProperty(k)) { by[k] = 0; ord.push(k); } by[k] += t.osszeg; inv += t.osszeg; } });
    g.tetelek.forEach(function (t) {
      if (t.tip !== "Költség" && t.tip !== "Hozam") return;
      var low = (t.kikre || []).map(function (x) { return x.toLowerCase(); }), tg = ord.filter(function (k) { return !low.length || low.indexOf(k.toLowerCase()) > -1; });
      var own = String(t.nev || "").trim().toLowerCase();   // megadott név esetén a tétel teljes egészében azé a személyé
      if (!low.length && own) { var mine = ord.filter(function (k) { return k.toLowerCase() === own; }); if (mine.length) tg = mine; }
      if (!tg.length) tg = ord; var sum = 0; tg.forEach(function (k) { sum += by[k]; });
      if (t.tip === "Költség") cost += t.osszeg; else yld += t.osszeg;
      tg.forEach(function (k) { var sh = sum ? by[k] / sum : 1 / tg.length; if (t.tip === "Költség") pc[k] = (pc[k] || 0) + t.osszeg * sh; else py[k] = (py[k] || 0) + t.osszeg * sh; });
    });
    return { nev: g.nev, inv: inv, cost: cost, yld: yld, net: yld - cost, val: inv + yld - cost,
      szemelyek: ord.map(function (k) { var c = pc[k] || 0, y = py[k] || 0; return { nev: k, inv: by[k], sh: inv ? by[k] / inv : 0, cost: c, yld: y, net: y - c, val: by[k] + y - c }; }) };
  });
  return { ok: true, csoportok: cs, frissitve: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") };
}
