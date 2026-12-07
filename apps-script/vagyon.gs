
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
