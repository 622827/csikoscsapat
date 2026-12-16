/**
 * Flotta: automatikus havi átvezetés (minden hónap 10-én vagy utána, az első futáskor).
 * A futtatást egy külső napi időzítő (GitHub Actions) indítja a közös titokkal; a Firestore-t a szkript a tulajdonos Google-jogosultságával (OAuth) írja.
 * A flotta azonosítóját (a jelszóból képzett kivonatot) az admin oldal küldi be egyszer (flotta_roll_be, admin Google-belépéssel).
 */
var ROLL_TITOK = "";
var ROLL_FS = "https://firestore.googleapis.com/v1/projects/csikoscsapat/databases/(default)/documents";
function rollKey_() { return FIREBASE_API_KEY; }
// A Firestore-t a szkript tulajdonosának Google-jogosultságával éri el (a "perf" terület már nem nyitott). appsscript.json: + https://www.googleapis.com/auth/datastore
// Ha a tulajdonos még nem engedélyezte a "datastore" jogot (a manifestben), a régi, kulcsos hozzáférés marad (óránként újraellenőrzi).
function rollAuth_() {
  var c = CacheService.getScriptCache(), v = c.get("fsoa");
  if (v === null) {
    try {
      var r = UrlFetchApp.fetch(ROLL_FS + "/perf/x/fl_meta/x?key=" + rollKey_(), { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      v = r.getResponseCode() === 403 && /scope/i.test(r.getContentText()) ? "0" : "1";
    } catch (e) { v = "0"; }
    c.put("fsoa", v, 3600);
  }
  return v === "1" ? { Authorization: "Bearer " + ScriptApp.getOAuthToken() } : {};
}
function rollBe_(hash) {
  if (!/^[0-9a-f]{64}$/.test(String(hash || ""))) return { ok: false, error: "Hibás azonosító." };
  PropertiesService.getScriptProperties().setProperty("FLOTTA_HASH", hash);
  return { ok: true };
}
function rollGet_(path) {
  var r = UrlFetchApp.fetch(ROLL_FS + "/" + path + (path.indexOf("?") > -1 ? "&" : "?") + "key=" + rollKey_(), { headers: rollAuth_(), muteHttpExceptions: true });
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error("Firestore olvasás: " + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function rollVal_(v) {
  if (!v) return 0;
  if (v.integerValue !== undefined) return +v.integerValue;
  if (v.doubleValue !== undefined) return +v.doubleValue;
  if (v.stringValue !== undefined) { var x = parseFloat(String(v.stringValue).replace(/\s/g, "").replace(",", ".")); return isNaN(x) ? 0 : x; }
  return 0;
}
function rollStr_(v) { return v && v.stringValue !== undefined ? String(v.stringValue) : ""; }
function rollMonthDiff_(a, b) { var p = String(a).split("-"), q = String(b).split("-"); return (+q[0] * 12 + +q[1]) - (+p[0] * 12 + +p[1]); }
function rollFutt_(token, dry, szim) {
  if (token !== ROLL_TITOK) return { ok: false, error: "auth" };
  var hash = PropertiesService.getScriptProperties().getProperty("FLOTTA_HASH");
  if (!hash) return { ok: false, error: "A flotta azonosítója még nincs beküldve (nyisd meg egyszer az admin Flotta fület)." };
  var lock = LockService.getScriptLock(); lock.waitLock(60000);
  try {
    var tz = "Europe/Budapest", now = new Date(), mk = Utilities.formatDate(now, tz, "yyyy-MM"), day = +Utilities.formatDate(now, tz, "d");
    if (dry && /^\d{4}-\d{2}-\d{2}$/.test(szim || "")) { mk = szim.slice(0, 7); day = +szim.slice(8, 10); }   // száraz futásnál a dátum szimulálható
    var infoPath = "perf/" + hash + "/fl_meta/info", info = rollGet_(infoPath);
    var plan = rollPlan_(hash), mailRes = null;
    if (day === 9) mailRes = rollMail9_(hash, info, plan, mk, infoPath, dry);
    if (day < 10) return { ok: true, skip: "10. előtt", level: mailRes };
    var rl = info && info.fields && info.fields.roll && info.fields.roll.mapValue && info.fields.roll.mapValue.fields;
    var last = rl && rl.last ? rollStr_(rl.last) : "";
    if (!last) return { ok: true, skip: "az első használatot a Flotta oldal kérdezi meg", infoMezok: Object.keys(info && info.fields || {}), hist: Object.keys(info && info.fields && info.fields.hist && info.fields.hist.mapValue && info.fields.hist.mapValue.fields || {}) };
    var n = rollMonthDiff_(last, mk);
    if (n <= 0) return { ok: true, skip: "már átvezetve" };
    // sorok beolvasása
    var docs = [], tok = "";
    do {
      var d = rollGet_("perf/" + hash + "/fl_rows?pageSize=300" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""));
      (d && d.documents || []).forEach(function (x) { docs.push(x); }); tok = d && d.nextPageToken || "";
    } while (tok);
    var lateFee = info && info.fields && info.fields.lateFee ? rollVal_(info.fields.lateFee) : 0; if (!(lateFee > 0)) lateFee = 1000;
    var remF = (info && info.fields && info.fields.rem && info.fields.rem.mapValue && info.fields.rem.mapValue.fields) || {};
    function remQ(m, k) { var a = remF[m] && remF[m].mapValue && remF[m].mapValue.fields, b = a && a[k] && a[k].mapValue && a[k].mapValue.fields; return b || {}; }
    var rowKey = {}; (plan || []).forEach(function (p) { (p.r || []).forEach(function (id) { rowKey[id] = p.k; }); });
    var rows = docs.map(function (x) {
      var f = x.fields || {}, g = function (k) { return rollVal_(f[k]); };
      var tip = rollStr_(f.tipus), alap = g("alap"), adm = g("admin"), kedv = g("kedv"), kesz = g("kesz"), hav, ksz;
      if (tip === "keszulek") { hav = Math.max(0, alap + adm); ksz = Math.max(0, kesz - kedv); } else { hav = Math.max(0, alap + adm - kedv); ksz = kesz; }
      var forg = g("forg"), tart = g("tart"), bef = g("bef"), ossz = hav + forg + ksz + tart;
      return { id: x.name.split("/").pop(), hav: hav, kesz: ksz, forg: forg, tart: tart, bef: bef, egy: ossz - bef, datum: rollStr_(f.datum), fiz: !!(f.fiz && f.fiz.booleanValue) };
    });
    var feeRows = 0, feeKeys = {};
    rows.forEach(function (x) {
      x.fee = 0; if (!(x.egy > 0)) return;
      var k = rowKey[x.id];
      if (k && (rollVal_(remQ(last, k).fee) > 0 || rollVal_(remQ(mk, k).fee) > 0)) return;   // a 2. emlékeztetőnél már felszámolták
      x.fee = lateFee; feeRows++; if (k) feeKeys[k] = 1;
    });
    if (dry) { var af = 0; rows.forEach(function (x) { var t = Math.round(x.egy + (n - 1) * (x.hav + x.kesz) + x.fee) + x.hav + x.kesz; if (t > 0) af += t; }); var be = 0; rows.forEach(function (x) { if (x.egy > 0) be += x.egy; }); return { ok: true, dry: true, honapok: n, sorok: rows.length, kesedelmiDijSorok: feeRows, kesedelmiDij: lateFee, level: mailRes, tartozasElotte: Math.round(be), tartozasUtana: Math.round(af) }; }
    // pillanatkép a lezárt hónapról + visszaállítási mentés
    var mo = 0, fo = 0, ko = 0, pd = 0, db2 = 0;
    rows.forEach(function (x) { mo += x.hav; fo += x.forg; ko += x.kesz; pd += x.bef; if (x.egy > 0) db2 += x.egy; });
    var snap = { pt: Math.round(mo + fo + ko), ps: Math.round(mo + fo), pd: Math.round(ko), paid: Math.round(pd), debt: Math.round(db2) };
    var I = function (v) { return { integerValue: String(Math.round(v)) }; }, S = function (v) { return { stringValue: String(v) }; };
    var back = rows.map(function (x) { return { mapValue: { fields: { id: S(x.id), tart: I(x.tart), bef: I(x.bef), forg: I(x.forg), datum: S(x.datum), fiz: { booleanValue: x.fiz } } } }; });
    var iso = Utilities.formatDate(now, "UTC", "yyyy-MM-dd'T'HH:mm:ss'Z'");
    var base = ROLL_FS.replace("https://firestore.googleapis.com/v1/", "");
    var writes = [{ update: { name: base + "/perf/" + hash + "/fl_meta/rollback_" + mk, fields: { at: S(iso), rows: { arrayValue: { values: back } } } } }];
    rows.forEach(function (x) {
      var t = Math.round(x.egy + (n - 1) * (x.hav + x.kesz) + x.fee);
      writes.push({ update: { name: base + "/perf/" + hash + "/fl_rows/" + x.id, fields: { tart: I(t), bef: I(0), forg: I(0), datum: S(""), fiz: { booleanValue: (x.hav + x.kesz + t) <= 0 } } }, updateMask: { fieldPaths: ["tart", "bef", "forg", "datum", "fiz"] } });
    });
    // a rollback dokumentum külön, az átvezetés kötegekben, a végén az info (ez jelzi, hogy kész)
    var commit = function (ws) {
      var r = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/csikoscsapat/databases/(default)/documents:commit?key=" + rollKey_(), { headers: rollAuth_(), method: "post", contentType: "application/json", payload: JSON.stringify({ writes: ws }), muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw new Error("Firestore írás: " + r.getResponseCode() + " " + r.getContentText().slice(0, 200));
    };
    for (var i = 0; i < writes.length; i += 400) commit(writes.slice(i, i + 400));
    var snapF = { pt: I(snap.pt), ps: I(snap.ps), pd: I(snap.pd), paid: I(snap.paid), debt: I(snap.debt) };
    var remW = {}, remPaths = [];
    Object.keys(feeKeys).forEach(function (k) { var q = remQ(mk, k), nn = q.n ? rollVal_(q.n) : 0; remW[k] = { mapValue: { fields: { n: I(nn), fee: I(lateFee) } } }; remPaths.push("rem.`" + mk + "`.`" + k + "`"); });
    var infoFields = { roll: { mapValue: { fields: { on: { booleanValue: true }, last: S(mk), at: S(iso) } } }, hist: { mapValue: { fields: (function () { var o = {}; o[last] = { mapValue: { fields: snapF } }; return o; })() } } };
    if (remPaths.length) { var rm = {}; rm[mk] = { mapValue: { fields: remW } }; infoFields.rem = { mapValue: { fields: rm } }; }
    commit([{ update: { name: base + "/" + infoPath, fields: infoFields }, updateMask: { fieldPaths: ["roll", "hist.`" + last + "`"].concat(remPaths) } }]);
    return { ok: true, atvezetve: mk, sorok: rows.length, tartozasElotte: snap.debt, kesedelmiDijSorok: feeRows, level: mailRes };
  } finally { lock.releaseLock(); }
}

// A flotta oldal (admin) menti a címzettek tervét: fl_meta/plan {json: [{k, e, n, r:[sor-azonosítók]}]}
function rollPlan_(hash) {
  try {
    var d = rollGet_("perf/" + hash + "/fl_meta/plan"), j = d && d.fields && d.fields.json && d.fields.json.stringValue;
    return j ? JSON.parse(j) : [];
  } catch (e) { return []; }
}
// 9-én mindenkinek emlékeztető levél: 10-én esedékes a következő havi díj, a megmaradt tartozás késedelmi díjjal kerül az új összeg mellé
function rollMail9_(hash, info, plan, mk, infoPath, dry) {
  var f = info && info.fields || {};
  if (f.mail9 && rollStr_(f.mail9) === mk) return { kuldve: 0, skip: "ebben a hónapban már elment" };
  var lateFee = f.lateFee ? rollVal_(f.lateFee) : 0; if (!(lateFee > 0)) lateFee = 1000;
  var lista = (plan || []).filter(function (p) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.e || ""); });
  if (!lista.length) return { kuldve: 0, skip: "nincs címzett-terv (nyisd meg az admin Flotta fület)" };
  if (dry) return { kuldveLenne: lista.length };
  var ures = PropertiesService.getScriptProperties();
  var reqs = lista.map(function (p) {
    var ws = String(p.n || "").trim().split(/\s+/).filter(Boolean);
    while (ws.length > 1 && /^(asszisztense|asszisztens|anya|anyu|anyuka|mama|papa|nagyi|apa|apu|net|iroda)$/i.test(ws[ws.length - 1])) ws.pop();
    var fn = ws.pop() || ""; fn = fn.charAt(0).toUpperCase() + fn.slice(1);
    var fee = lateFee.toLocaleString("hu-HU").replace(/\u00a0/g, " ");
    var body = "Szia" + (fn ? " " + fn : "") + "!\n\nEmlékeztetlek, hogy holnap, 10-én esedékes a következő havi flottadíj.\n\nHa maradt fent tartozásod a korábbi időszakból, azt holnaptól már késedelmi díjjal együtt számoljuk az új befizetendő összeg mellé: számonként / készülékenként " + fee + " Ft-tal, vagyis ahány tételed van, annyiszor. (Ahol a második emlékeztetőnél ezt már felszámoltuk, ott nem számoljuk újra.)\n\nA pontos összeget, és hogy hová kell utalni, itt tudod megnézni:\nhttps://csikoscsapat.hu/flotta-fizetes.html\n\nHa már rendezted, kérlek, tekintsd tárgytalannak ezt a levelet.\n\nKöszönöm!\nCsikós Máté";
    return { url: LEAD_MAIL_URL, method: "post", contentType: "text/plain", muteHttpExceptions: true, payload: JSON.stringify({ leadmail: LEAD_MAIL_TITOK, to: p.e, subject: "Emlékeztető: holnap esedékes a flottadíj", body: body }) };
  });
  var ok = 0, hiba = 0;
  for (var i = 0; i < reqs.length; i += 10) UrlFetchApp.fetchAll(reqs.slice(i, i + 10)).forEach(function (r) { var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {} if (j.ok) ok++; else hiba++; });
  var base = ROLL_FS.replace("https://firestore.googleapis.com/v1/", "");
  var r2 = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/csikoscsapat/databases/(default)/documents:commit?key=" + rollKey_(), { headers: rollAuth_(), method: "post", contentType: "application/json", payload: JSON.stringify({ writes: [{ update: { name: base + "/" + infoPath, fields: { mail9: { stringValue: mk } } }, updateMask: { fieldPaths: ["mail9"] } }] }), muteHttpExceptions: true });
  return { kuldve: ok, hiba: hiba };
}

// Egyszeri beállítás: az utolsó átvezetett hónap megadása (csak ha még nincs beállítva)
function rollInit_(token, last) {
  if (token !== ROLL_TITOK || !/^\d{4}-\d{2}$/.test(String(last || ""))) return { ok: false, error: "auth" };
  var hash = PropertiesService.getScriptProperties().getProperty("FLOTTA_HASH"); if (!hash) return { ok: false, error: "nincs azonosító" };
  var infoPath = "perf/" + hash + "/fl_meta/info", info = rollGet_(infoPath);
  if (info && info.fields && info.fields.roll) return { ok: false, error: "már be van állítva" };
  var base = ROLL_FS.replace("https://firestore.googleapis.com/v1/", ""), iso = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd'T'HH:mm:ss'Z'");
  var r = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/csikoscsapat/databases/(default)/documents:commit?key=" + rollKey_(), { headers: rollAuth_(), method: "post", contentType: "application/json", payload: JSON.stringify({ writes: [{ update: { name: base + "/" + infoPath, fields: { roll: { mapValue: { fields: { on: { booleanValue: true }, last: { stringValue: last }, at: { stringValue: iso } } } } } }, updateMask: { fieldPaths: ["roll"] } }] }), muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? { ok: true, last: last } : { ok: false, error: "írás: " + r.getResponseCode() };
}


// Egyszer kell futtatni a szerkesztőből: engedélyezi a Firestore-hozzáférést (OAuth), és kiírja, hogy olvasható-e a flotta.
function engedelyTeszt() {
  var h = PropertiesService.getScriptProperties().getProperty("FLOTTA_HASH");
  Logger.log(h ? (rollGet_("perf/" + h + "/fl_meta/info") ? "Flotta olvasható: OK" : "A flotta nem található") : "Nincs beállítva FLOTTA_HASH");
}
