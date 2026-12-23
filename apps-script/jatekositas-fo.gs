/**
 * JÁTÉKOSÍTÁS – 1/2: PIPELINE-SOROK EXPORTJA (a FŐ szkript, Kód.gs projektjébe kerül, mint a negyedeves-elo.gs).
 *
 * Mit csinál: 15 percenként végigolvassa a Pipeline-lapokat (CSAK OLVAS, semmit nem ír és nem töröl a táblázatban),
 * és soronként egy tömör lenyomatot ír a Firestore pushallapot/jatek_sorok dokumentumába (a kliensek nem olvashatják: nincs rá szabály).
 * A játékosítás motorja (apps-script/jatekositas.gs, az Iroda kassza háttérben) ebből számolja ki, kinek mikor lett új
 * 100% Leadva / Elszámolt egysége (heti szám, sorozat, jelvények, rekordok, kihívás).
 *
 * Egy sor: [kulcs, ES, állapot, hónap, termékkör, sorszám]
 *   kulcs    = a sor celláinak lenyomata a FOLYAMAT oszlop nélkül (MD5, 10 karakter) – így a státuszváltás ugyanaz a sor marad;
 *              ügyféladat nem kerül ki, csak a lenyomat.
 *   állapot  = "L" (100% Leadva…), "E" (Elszámolt…), "" (minden más).
 *   termékkör = szamla / hitel / megtak / biztos / egyeb (a TERMÉK oszlopból).
 * Csak a pozitív ES-es, az utóbbi 15 termelési hónapba (vagy hónap nélküli) sorok kerülnek ki.
 *
 * Függ (a fő projektben már megvannak): SPREADSHEET_ID, KIHAGY, oszlop_, ekezetnelkul_, readClosed (havi-zaras.gs),
 * NQ_FS, nqMonths_, nqPlain_ (negyedeves-elo.gs), termelesiHonap_, elozoHonap_ (havi-zaras.gs).
 * Hatókör: a projektben már meglévő spreadsheets + datastore (új engedély nem kell).
 *
 * Telepítés: lásd docs/JATEKOSITAS.md (1. lépés). Egyszer futtasd: jtSorExport() (próba), majd installJtExportTrigger().
 */
var JT_EXPORT_HONAP = 15;   // ennyi termelési hónapra visszamenőleg küldjük a sorokat

function jtKat_(termek) {
  var p = ekezetnelkul_(termek || "");
  if (/szamla/.test(p)) return "szamla";
  if (/hitel|kolcson|lizing/.test(p)) return "hitel";
  if (/megtakarit|nyugdij|onyp|tbsz|ltp|befektet|egyosszeg|babakotveny|lakastakarek/.test(p)) return "megtak";
  if (/biztosit/.test(p)) return "biztos";
  return "egyeb";
}

function jtSorExport() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID), most = new Date();
  var hatar = termelesiHonap_(most);
  for (var i = 0; i < JT_EXPORT_HONAP; i++) hatar = elozoHonap_(hatar);
  var lapok = {};
  ss.getSheets().forEach(function (sh) {
    var nev = sh.getName();
    if (KIHAGY.indexOf(nev) > -1) return;
    var oszl = Math.max(sh.getLastColumn(), 1);
    var fej = sh.getRange(2, 1, 1, oszl).getValues()[0];
    var cTe = oszlop_(fej, /^term[eé]k$/i), cEs = oszlop_(fej, /^(egys[eé]g|es)$/i), cFo = oszlop_(fej, /^folyamat$/i), cHo = oszlop_(fej, /^h[oó]nap$/i);
    if (cEs < 0 || cFo < 0 || cHo < 0) return;   // nem pipeline-lap
    var a1 = String(sh.getRange(1, 1).getValue()).trim() || nev;
    var n = sh.getLastRow() - 2, sorok = [], volt = {};
    if (n >= 1) {
      var v = sh.getRange(3, 1, n, oszl).getValues();
      v.forEach(function (r, idx) {
        var es = Number(r[cEs]) || 0; if (!(es > 0)) return;
        var ho = Number(r[cHo]) || 0; if (ho && ho < hatar) return;
        var f = String(r[cFo]).toLowerCase().trim(), st = f.indexOf("100% leadva") === 0 ? "L" : f.indexOf("elszámolt") === 0 || f.indexOf("elszamolt") === 0 ? "E" : "";
        var reszek = [nev];
        r.forEach(function (c, ci) { if (ci === cFo) return; reszek.push(c instanceof Date ? c.getTime() : String(c)); });
        var h = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, reszek.join("\u0001"), Utilities.Charset.UTF_8)
          .map(function (b) { return ((b < 0 ? b + 256 : b) + 256).toString(16).slice(1); }).join("").slice(0, 10);
        volt[h] = (volt[h] || 0) + 1; if (volt[h] > 1) h += "-" + volt[h];   // azonos sorok
        sorok.push([h, Math.round(es * 10) / 10, st, ho, jtKat_(cTe > -1 ? r[cTe] : ""), idx]);
      });
    }
    lapok[nev] = { n: a1, r: sorok };
  });
  var closed = []; try { closed = readClosed(); } catch (e) {}
  var j = { v: 1, at: most.toISOString(), qm: nqMonths_(most), tm: termelesiHonap_(most), lapok: lapok, closed: closed };
  var body = { fields: { j: { stringValue: JSON.stringify(j) } } };
  var r = UrlFetchApp.fetch(NQ_FS + "/pushallapot/jatek_sorok", { method: "patch", contentType: "application/json", headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, payload: JSON.stringify(body), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("Firestore írás: " + r.getResponseCode() + " " + r.getContentText().slice(0, 200));
  Logger.log("Játékosítás export: " + Object.keys(lapok).length + " lap, " + Object.keys(lapok).reduce(function (s, k) { return s + lapok[k].r.length; }, 0) + " sor, " + Math.round(body.fields.j.stringValue.length / 1024) + " kB");
}

// Egyszer futtasd (élesítéskor): 15 percenkénti időzítő.
function installJtExportTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "jtSorExport") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("jtSorExport").timeBased().everyMinutes(15).create();
}
// Visszaállítás: az időzítő törlése.
function removeJtExportTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "jtSorExport") ScriptApp.deleteTrigger(t); });
}
