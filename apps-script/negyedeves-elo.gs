/**
 * NEGYEDÉVES ÁLLÁS ELŐRE KISZÁMOLVA (főoldal, #q-num) – a FŐ szkript (Kód.gs) projektjébe kerül.
 *
 * Mit csinál: 5 percenként kiszámolja ugyanazt a negyedéves összeget, amit az index.html quarterTeams()/apply() számol
 * (csapatonként: kész = 100% Leadva + Elszámolt, kilátás = minden aktív tétel), és egyetlen kis Firestore-dokumentumba írja:
 *   perf/pub-nq-v1/pub/<SHA-256("csk-nq|" + a portál tokenje)>
 * A dokumentum azonosítója a portál tokenjéből képződik (a böngésző ugyanezt a tokent tartja a localStorage-ban), tehát csak az éri el
 * (a szabály a perf azonosító/pub alatt csak egyenkénti get-et enged, listázást nem), aki a jelszavas oldalt már használja. Személyes adat nincs benne, csak 4 szám.
 * A honlap ezt a dokumentumot a Firestore REST-en olvassa (~0,3 mp), a lassú Apps Script válaszát nem kell megvárnia.
 *
 * Telepítés: a fájl tartalma a Kód.gs végére; appsscript.json: oauthScopes-ba a https://www.googleapis.com/auth/datastore is;
 * egyszer futtatni az installNqTrigger() függvényt (5 perces időzítő) és az nqRefresh()-t.
 */
var NQ_FS = "https://firestore.googleapis.com/v1/projects/csikoscsapat/databases/(default)/documents";
var NQ_ZNAP = { "2026-11": 4 };   // ugyanaz, mint az index.html QZNAP-ja (kivételes hónapváltás)

function nqPlain_(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
function nqFirstTue_(y, m) { var d0 = new Date(y, m, 1), k = y + "-" + ("0" + (m + 1)).slice(-2); return new Date(y, m, NQ_ZNAP[k] || 1 + ((2 - d0.getDay() + 7) % 7), 23, 59, 59); }
function nqMonths_(now) {
  for (var y = now.getFullYear() - 1; y <= now.getFullYear() + 1; y++) for (var i = 0; i < 4; i++) if (nqFirstTue_(y, i * 3 + 3) >= now) return [y * 100 + i * 3 + 1, y * 100 + i * 3 + 2, y * 100 + i * 3 + 3];
  return [];
}
// Az index.html quarterTeams()-ének pontos mása.
function nqTeams_(d, QM) {
  var QCSK = ["csikos mate", "toth oszkar", "szilagyi gyongyi", "gulyas anna"], P = (d && d.people) || [], closed = {};
  ((d && d.closed) || []).forEach(function (r) { var m = +r.m; if (QM.indexOf(m) < 0) return; if (/^vas marietta$/i.test(String(r.name).trim())) r = { m: r.m, name: "Vas Marcsi", lead: r.lead, el: r.el, camp: r.camp }; (closed[m] = closed[m] || {})[nqPlain_(r.name)] = r; });
  var hasClosed = Object.keys(closed).length > 0;
  if (!hasClosed && !P.some(function (x) { return x && x.proc; })) return null;
  var T = { csikos: { done: 0, outlook: 0 }, farkas: { done: 0, outlook: 0 } }, seen = {};
  function team(key) { return QCSK.indexOf(key) > -1 ? T.csikos : T.farkas; }
  P.forEach(function (x) {
    if (!x || !x.name) return; var key = nqPlain_(x.name); seen[key] = 1; var tm = team(key);
    QM.forEach(function (m) {
      if (closed[m]) { var c = closed[m][key]; if (c) { var v = (+c.lead || 0) + (+c.el || 0); tm.done += v; tm.outlook += v; } return; }
      var r = (x.proc || {})[m]; if (!r) return;
      Object.keys(r).forEach(function (k) { var v = +r[k] || 0, q = nqPlain_(k); tm.outlook += v; if ((q.indexOf("100") > -1 && q.indexOf("leadva") > -1) || q.indexOf("elszamolt") > -1) tm.done += v; });
    });
  });
  Object.keys(closed).forEach(function (m) { Object.keys(closed[m]).forEach(function (key) { if (seen[key]) return; var c = closed[m][key], v = (+c.lead || 0) + (+c.el || 0); team(key).done += v; team(key).outlook += v; }); });
  return T;
}
function nqHash_() {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "csk-nq|" + token_());
  return raw.map(function (b) { return ((b < 0 ? b + 256 : b) + 256).toString(16).slice(1); }).join("");
}
// 5 perces időzítő: kiszámol, a Firestore-ba ír, és a webalkalmazás gyorsítótárát is megtölti (a honlap fő lekérése is gyorsabb lesz).
function nqRefresh() {
  var d = compute_(); try { d.closed = readClosed(); } catch (e) {}
  try { CacheService.getScriptCache().put("verseny", JSON.stringify(d), CACHE_SECONDS); } catch (x) {}
  var QM = nqMonths_(new Date()), t = nqTeams_(d, QM);
  if (!t) t = d.teams;
  if (!t || !t.csikos || !t.farkas) throw new Error("nincs csapat-adat");
  var num = function (v) { return { doubleValue: Number(v) || 0 }; };
  var body = { fields: { qm: { stringValue: QM.join(",") }, at: { stringValue: new Date().toISOString() }, cd: num(t.csikos.done), co: num(t.csikos.outlook), fd: num(t.farkas.done), fo: num(t.farkas.outlook) } };
  var r = UrlFetchApp.fetch(NQ_FS + "/perf/pub-nq-v1/pub/" + nqHash_(), { method: "patch", contentType: "application/json", headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, payload: JSON.stringify(body), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("Firestore írás: " + r.getResponseCode() + " " + r.getContentText().slice(0, 200));
  try { nqPushAllapot_(d, QM); } catch (e) { Logger.log("pushallapot: " + e); }
  return body;
}
// TELEFONOS ÉRTESÍTÉSEK: személyenkénti állás a figyelőnek (Iroda kassza háttér, pushFigyelo) – Firestore pushallapot/fo (kliens nem olvashatja).
// p[lap neve] = { q: negyedéves összeg (lezárt hónap befagyasztva + élő hónapok 100% Leadva + Elszámolt, mint a negyedev.html), m: { élő hónap: 100% Leadva + Elszámolt } }
function nqPushAllapot_(d, QM) {
  var P = (d && d.people) || [], closed = {}, nevek = {}, out = {};
  ((d && d.closed) || []).forEach(function (r) { var m = +r.m; if (QM.indexOf(m) < 0) return; var nm = /^vas marietta$/i.test(String(r.name).trim()) ? "Vas Marcsi" : String(r.name).trim(); (closed[m] = closed[m] || {})[nqPlain_(nm)] = { n: nm, v: (+r.lead || 0) + (+r.el || 0) }; });
  P.forEach(function (x) { if (x && x.name) nevek[nqPlain_(x.name)] = x; });
  Object.keys(closed).forEach(function (m) { Object.keys(closed[m]).forEach(function (k) { if (!nevek[k]) nevek[k] = { name: closed[m][k].n, proc: {} }; }); });
  Object.keys(nevek).forEach(function (k) {
    if (/^(sznyt alex|urban gergo)$/.test(k)) return;   // lekerültek az oldalról (lapjuk rejtve; a lezárt hónapjaik a "Havi zárás"-ban maradnak)
    var x = nevek[k], q = 0, live = {};
    QM.forEach(function (m) {
      if (closed[m]) { var c = closed[m][k]; if (c) q += c.v; return; }
      var r = (x.proc || {})[m]; if (!r) return; var s = 0;
      Object.keys(r).forEach(function (pk) { var v = +r[pk] || 0, pq = nqPlain_(pk); if ((pq.indexOf("100") > -1 && pq.indexOf("leadva") > -1) || pq.indexOf("elszamolt") > -1) s += v; });
      q += s; live[m] = s;
    });
    out[x.name] = { q: Math.round(q * 10) / 10, m: live };
  });
  var body = { fields: { j: { stringValue: JSON.stringify({ at: new Date().toISOString(), qm: QM, p: out }) } } };
  var r = UrlFetchApp.fetch(NQ_FS + "/pushallapot/fo", { method: "patch", contentType: "application/json", headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, payload: JSON.stringify(body), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error(r.getResponseCode() + " " + r.getContentText().slice(0, 200));
}
// Egyszer futtasd: 5 percenkénti időzítő.
function installNqTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "nqRefresh") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("nqRefresh").timeBased().everyMinutes(5).create();
}
