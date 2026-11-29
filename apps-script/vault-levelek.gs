// Vault – megválaszolatlan levelek. Önálló Apps Script webalkalmazás (script.google.com → Új projekt, a csikos.mate.ovb@gmail.com fiókkal).
// A vault.html hívja: kilistázza az elmúlt 90 nap leveleit, ahol valódi ember írt, és az utolsó üzenet nem tőled jött.
// Védelem: a böngésző a Firebase belépési tokent küldi, a szkript a Google-lel ellenőrizteti, hogy a tulajdonos van-e belépve.
// Titkos kulcs nincs, a fájl tehát nyugodtan lehet a repóban.
// Telepítés: 1) Futtatás → „engedelyezes” (engedd meg a Gmail-hozzáférést)  2) Telepítés → Új telepítés → Webalkalmazás →
//            Végrehajtás: Én → Hozzáférés: Bárki  3) a …/exec címet add meg a Vault oldalon (vagy írd be a vault.html API sorába).
// A „reggeli” függvény naponta 6 óra körül előre összegyűjti a listát (az engedelyezes beállítja az időzítőt).

var TULAJ = "csikos.mate.ovb@gmail.com";
var API_KULCS = "AIzaSyDekvnHB2WjwfWg2PO_JK_P3z5FFTpWo4I";   // a Firebase nyilvános webes kulcsa (firebase-config.json), nem titok
var SAJAT = ["csikos.mate.ovb@gmail.com", "csikosmate@ovb.hu", "csikosmateiroda@gmail.com"];
var NAP = 90, MAX = 300;
var ROBOT = /(no-?reply|noreply|nevalaszolj|do-?not-?reply|donotreply|notification|ertesito|segito@|ugyfelszolgalat|service@|newsletter|hirlevel|mailer-daemon|postmaster|support@|billing|invoice|szamla@|news@|marketing|bounce|alerts?@|automat|info@)/i;

function doPost(e) {
  try {
    var b = JSON.parse((e.postData && e.postData.contents) || "{}");
    if (ellenoriz_(b.t) !== TULAJ) return ki_({ ok: false, err: "Nincs jogosultság." });
    if (b.a === "lista") {
      var c = b.friss ? null : olvas_();
      if (!c) c = frissit();
      var k = kesz_();
      c.items = c.items.filter(function (x) { return !(k[x.id] >= x.d); });
      return ki_({ ok: true, at: c.at, items: c.items });
    }
    if (b.a === "kesz" && b.id) { var m = kesz_(); m[b.id] = +b.d || Date.now(); ment_(m); return ki_({ ok: true }); }
    return ki_({ ok: false, err: "Ismeretlen művelet." });
  } catch (x) { return ki_({ ok: false, err: String(x.message || x) }); }
}

// A Firebase belépési token ellenőrzése a Google-nél; a belépett e-mail-címet adja vissza.
function ellenoriz_(t) {
  if (!t) return "";
  var r = UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + API_KULCS, {
    method: "post", contentType: "application/json", payload: JSON.stringify({ idToken: t }),
    headers: { Referer: "https://csikoscsapat.hu/" }, muteHttpExceptions: true
  });
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  return u && u.emailVerified ? String(u.email).toLowerCase() : "";
}

function norm_(a) {   // gmail-címeknél a pont nem számít
  a = String(a || "").toLowerCase();
  var p = a.split("@");
  return p[1] === "gmail.com" || p[1] === "googlemail.com" ? p[0].replace(/\./g, "").split("+")[0] + "@gmail.com" : a;
}
function cimek_(s) { return (String(s || "").match(/[^\s<>,;"']+@[^\s<>,;"']+/g) || []).map(norm_); }
var SAJATN = SAJAT.map(norm_);
function sajat_(a) { return SAJATN.indexOf(norm_(a)) > -1; }

function frissit() {
  var th = GmailApp.search("newer_than:" + NAP + "d -in:chats -category:promotions -category:social -category:forums", 0, MAX);
  var all = GmailApp.getMessagesForThreads(th), items = [];
  for (var i = 0; i < th.length; i++) {
    var ms = all[i], last = ms[ms.length - 1];
    var from = cimek_(last.getFrom())[0] || "";
    if (!from || sajat_(from) || ROBOT.test(from)) continue;
    if (!cimek_(last.getTo() + "," + last.getCc()).some(sajat_)) continue;   // csak ha neked szólt (nem titkos másolat)
    try { if (last.getHeader("List-Unsubscribe")) continue; } catch (x) {}
    var nev = String(last.getFrom()).replace(/<.*>/, "").replace(/"/g, "").trim() || from;
    items.push({
      id: th[i].getId(), d: last.getDate().getTime(), n: nev, e: from,
      s: th[i].getFirstMessageSubject() || "(nincs tárgy)",
      r: String(last.getPlainBody() || "").replace(/^>.*$/gm, "").replace(/\s+/g, " ").trim().slice(0, 140),
      c: ms.length
    });
  }
  items.sort(function (a, b) { return a.d - b.d; });   // a legrégebben váró van legfelül
  var c = { at: Date.now(), items: items };
  try { CacheService.getScriptCache().put("lista", JSON.stringify(c), 21600); } catch (x) {}
  return c;
}

function olvas_() { var s = CacheService.getScriptCache().get("lista"); return s ? JSON.parse(s) : null; }
function kesz_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty("kesz") || "{}"); }
function ment_(m) {
  var hatar = Date.now() - (NAP + 10) * 864e5;
  Object.keys(m).forEach(function (k) { if (m[k] < hatar) delete m[k]; });
  PropertiesService.getScriptProperties().setProperty("kesz", JSON.stringify(m));
}
function ki_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function reggeli() { frissit(); }

// Egyszer futtasd le a szerkesztőben: engedélyt kér, beállítja a reggeli időzítőt, és kiírja, hány levél vár.
function engedelyezes() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "reggeli") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("reggeli").timeBased().everyDays(1).atHour(6).create();
  UrlFetchApp.fetch("https://www.google.com", { muteHttpExceptions: true });
  Logger.log("Megválaszolatlan levelek: " + frissit().items.length);
}
