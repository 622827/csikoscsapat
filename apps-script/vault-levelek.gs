// Vault – teendős levelek. Önálló Apps Script webalkalmazás (script.google.com, a csikos.mate.ovb@gmail.com fiókkal).
// A vault.html hívja. Összegyűjti az elmúlt 90 nap levélváltásait, ahol az utolsó üzenet nem tőled jött,
// és egy AI (Google Gemini) mindegyikről eldönti: kell-e neked tenned valamit (válasz, fizetés, aláírás, irat…), és mit, egy mondatban.
// Az AI-döntést levélváltásonként egyszer kéri le és megjegyzi (új üzenet érkezésekor újra).
// Védelem: a böngésző a Firebase belépési tokent küldi, a szkript a Google-lel ellenőrizteti, hogy a tulajdonos van-e belépve.
// A Gemini-kulcs NEM a kódban van: Projektbeállítások → Szkripttulajdonságok → GEMINI_KULCS. Kulcs nélkül egyszerű kulcsszavas szűrés megy.
// Telepítés: 1) Futtatás → „engedelyezes”  2) Bevezetés → Új bevezetés → Webalkalmazás → Végrehajtás: Én → Hozzáférés: Bárki.
// Tanulás: a Vault levelenként kérdez (ki ez, kell-e ilyenkor válaszolni…); a válaszok a privát „Vault – tudástár” Google-dokumentumba
// kerülnek (a Drive-odban, csak a tiéd), és az AI minden döntésnél ezt is megkapja. Más AI (pl. Claude a Drive-on át) is olvashatja.
// Kódmódosítás után: Bevezetés → Bevezetések kezelése → ceruza → Verzió: Új verzió → Bevezetés (a cím ugyanaz marad).

var TULAJ = "csikos.mate.ovb@gmail.com";
var API_KULCS = "AIzaSyDekvnHB2WjwfWg2PO_JK_P3z5FFTpWo4I";   // a Firebase nyilvános webes kulcsa (firebase-config.json), nem titok
var SAJAT = ["csikos.mate.ovb@gmail.com", "csikosmate@ovb.hu", "csikosmateiroda@gmail.com"];
var NAP = 90, MAX = 300, AI_KOR = 90, AI_CSOMAG = 15;
var MODELLEK = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-4-hydrogen", "gemini-3.8-flash-lite", "gemini-flash-lite-latest"];   // sorban próbálja; a GEMINI_MODELL szkripttulajdonsággal felülírható (kódcsere nélkül)
var ROBOT = /(no-?reply|noreply|nevalaszolj|do-?not-?reply|donotreply|notification|ertesito|segito@|ugyfelszolgalat|service@|newsletter|hirlevel|mailer-daemon|postmaster|support@|billing|invoice|szamla@|news@|marketing|bounce|alerts?@|automat|info@)/i;
var TEENDO_SZO = /(felsz[oó]l[ií]t|hat[aá]rid|tartoz[aá]s|fizet[eé]si eml[eé]keztet|esed[eé]kes|hi[aá]nyp[oó]tl|al[aá][ií]r|hozz[aá]j[aá]rul|k[eé]rj[uü]k|k[eé]rlek|s[uü]rg[oő]s|\bSOS\b|befizet|meghiúsul|felmond|v[eé]grehajt|behajt|lej[aá]r)/i;

function doPost(e) {
  try {
    var b = JSON.parse((e.postData && e.postData.contents) || "{}");
    if (ellenoriz_(b.t) !== TULAJ) return ki_({ ok: false, err: "Nincs jogosultság." });
    if (b.a === "lista") {
      var c = b.friss ? null : olvas_();
      if (!c) c = frissit();
      var k = kesz_();
      c.items = c.items.filter(function (x) { return !(k[x.id] >= x.d); });
      return ki_({ ok: true, at: c.at, ai: c.ai, items: c.items, tudas: tudasUrl_() });
    }
    if (b.a === "kesz" && b.id) { var m = kesz_(); m[b.id] = +b.d || Date.now(); ment_("kesz", m); return ki_({ ok: true }); }
    if (b.a === "tanit" && b.v) {   // válasz az AI kérdésére → tudástár + a feladó leveleinek újraértékelése
      tanul_("- " + (b.n || b.e || "?") + " <" + (b.e || "") + ">" + (b.s ? " – „" + b.s + "”" : "") + ": " + String(b.v).slice(0, 500) +
        (b.q ? "  (kérdés: " + String(b.q).slice(0, 200) + ")" : ""));
      ujra_(b.e); return ki_({ ok: true });
    }
    if (b.a === "atir" && b.hang) { if (b.hang.length > 8e6) throw new Error("Túl hosszú felvétel."); return ki_({ ok: true, szoveg: atir_(b.hang, b.mime) }); }
    if (b.a === "valasz" && b.id && b.v) { var pz = piszkozat_(b.id, b.v); return ki_({ ok: true, szoveg: pz.szoveg }); }
    if (b.a === "nemkell" && b.id) {   // „ez nem teendő” → szabály a tudástárba, és eltűnik
      tanul_("- " + (b.n || b.e || "?") + " <" + (b.e || "") + ">" + (b.s ? " – „" + b.s + "”" : "") + ": az ilyen levél NEM igényel teendőt Mátétól." +
        (b.mi ? " Indok: " + String(b.mi).slice(0, 300) : ""));
      var m2 = kesz_(); m2[b.id] = +b.d || Date.now(); ment_("kesz", m2); ujra_(b.e); return ki_({ ok: true });
    }
    // Dashboard (vault.html): mai naptár + saját teendők + a levelek tárolt listája egy kérésben
    if (b.a === "dash") return ki_(dash_());
    if (b.a === "teendo_uj") return ki_({ ok: true, items: teendoUj_(b) });
    if (b.a === "teendo_kesz") return ki_({ ok: true, items: teendoKesz_(b) });
    if (b.a === "teendo_torol") return ki_({ ok: true, items: teendoTorol_(b) });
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
  var t0 = Date.now();
  var th = GmailApp.search("newer_than:" + NAP + "d -in:chats -category:promotions -category:social -category:forums", 0, MAX);
  var all = GmailApp.getMessagesForThreads(th), jel = [];
  for (var i = 0; i < th.length; i++) {
    var ms = all[i], last = ms[ms.length - 1];
    var from = cimek_(last.getFrom())[0] || "";
    if (!from || sajat_(from)) continue;
    var to = cimek_(last.getTo()), cc = cimek_(last.getCc());
    var kozvetlen = to.some(sajat_), masolat = !kozvetlen && cc.some(sajat_);
    if (!kozvetlen && !masolat) continue;                       // titkos másolat / lista: kimarad
    var targy = th[i].getFirstMessageSubject() || "(nincs tárgy)";
    var szoveg = String(last.getPlainBody() || "").replace(/^>.*$/gm, "").replace(/\s+/g, " ").trim();
    var robot = ROBOT.test(from);
    if (!robot) { try { robot = !!last.getHeader("List-Unsubscribe"); } catch (x) {} }
    var szo = TEENDO_SZO.test(targy + " " + szoveg.slice(0, 1500));
    if (robot && !szo) continue;                                // automata levél, teendőre utaló szó nélkül
    jel.push({
      id: th[i].getId(), d: last.getDate().getTime(),
      n: String(last.getFrom()).replace(/<.*>/, "").replace(/"/g, "").trim() || from, e: from,
      s: targy, r: szoveg.slice(0, 140), c: ms.length, cc: masolat, robot: robot, szo: szo,
      _t: szoveg.slice(0, 900)
    });
  }

  // AI-döntés (ami még nincs a tárban, vagy azóta új üzenet jött)
  var kulcs = PropertiesService.getScriptProperties().getProperty("GEMINI_KULCS");
  var tar = tar_("ai"), uj = jel.filter(function (x) { return !(tar[x.id] && tar[x.id].d >= x.d && tar[x.id].e); }).slice(0, AI_KOR);   // a régi (kérdés nélküli) döntéseket is újranézi
  var aiOk = !!kulcs;
  if (kulcs) {
    var hatarido = t0 + 270000;   // a 6 perces Google-korlát alatt maradjon (a mentéssel együtt)
    for (var j = 0; j < uj.length && Date.now() < hatarido - 20000; j += AI_CSOMAG) {
      try { mitTegyek_(kulcs, uj.slice(j, j + AI_CSOMAG), tar, hatarido); ment_("ai", tar); }   // csomagonként ment: időtúllépésnél sem vész el
      catch (x) { aiOk = false; Logger.log("AI hiba: " + x); break; }
    }
  }

  var items = [];
  jel.forEach(function (x) {
    var a = tar[x.id] && tar[x.id].d >= x.d ? tar[x.id] : null;
    if (a) { if (!a.k) return; x.t = a.t; x.p = a.p; x.m = a.m; if (a.q) { x.q = a.q; x.o = a.o; } }   // az AI szerint nincs teendő: kimarad
    else if (kulcs) { if (x.cc && !x.szo) return; x.p = x.szo ? 1 : 2; }   // még nem ért oda az AI: becslés
    else { if (x.cc && !x.szo) return; x.p = x.szo ? 1 : 2; }
    delete x._t; delete x.robot; items.push(x);
  });
  items.sort(function (a, b) { return (a.p || 2) - (b.p || 2) || a.d - b.d; });   // fontosság, azon belül a legrégebben váró elöl
  var c = { at: Date.now(), ai: aiOk, items: items };
  try { CacheService.getScriptCache().put("lista", JSON.stringify(c), 21600); } catch (x) {}
  return c;
}

// Egy csomag levélről megkérdezi a Geminit: kell-e tenni valamit, mit, mennyire fontos, van-e benne pénz.
function mitTegyek_(kulcs, csomag, tar, hatarido) {
  var lev = csomag.map(function (x, i) {
    return "#" + i + "\nFeladó: " + x.n + " <" + x.e + ">" + (x.cc ? " (Máté csak MÁSOLATBAN)" : "") +
      "\nTárgy: " + x.s + "\nUtolsó üzenet: " + x._t;
  }).join("\n\n");
  var tudas = tudasSzoveg_();
  var kerdes = (tudas ? "AMIT MÁTÉRÓL ÉS A LEVELEZŐPARTNEREIRŐL MÁR TUDUNK (ezt mindig vedd figyelembe, ez felülírja a saját feltételezéseidet):\n" + tudas + "\n\n" : "") +
    "Csikós Máté pénzügyi tanácsadó (OVB), csapatvezető, saját cégei is vannak. Az alábbi levélváltásokban az utolsó üzenet nem tőle jött.\n" +
    "Mindegyikről döntsd el: kell-e Máténak MOST tennie valamit (válaszolni, visszahívni, fizetni, aláírni, iratot küldeni, döntenie, továbbadnia)? " +
    "Nem kell, ha csak tájékoztatás, visszaigazolás, köszönet, hírlevél, reklám, vagy ha a kérés másnak szól.\n" +
    "Válasz JSON-tömbben, levelenként: {\"i\": sorszám, \"k\": true/false (kell-e tennie), \"t\": a teendő magyarul, felszólító módban, max 12 szó (ha k=false, üres), " +
    "\"p\": 1 = sürgős vagy pénz/határidő/ügyfél, 2 = normál, 3 = ráér, \"m\": true ha pénz forog kockán (ügyfél, jutalék, fizetés, tartozás), \"q\": EGY rövid kérdés Máténak, ha valami fontosat NEM tudsz a fenti tudásból (pl. ki ez a feladó, milyen kapcsolatban áll Mátéval, kell-e az ilyen levelekre reagálnia) – ha mindent tudsz, üres, \"o\": 2-4 rövid válaszlehetőség a kérdésre (tömb)}. Ne kérdezz olyat, ami a tudásban már benne van, és ugyanarról a feladóról csak egyszer kérdezz.\n\n" + lev;
  var valasz = gemini_(kulcs, kerdes, true, null, hatarido);
  (Array.isArray(valasz) ? valasz : []).forEach(function (v) {
    var x = csomag[+v.i]; if (!x) return;
    var o = Array.isArray(v.o) ? v.o.slice(0, 4).map(function (z) { return String(z).slice(0, 40); }) : [];
    tar[x.id] = { d: x.d, e: x.e, k: !!v.k, t: String(v.t || "").slice(0, 120), p: [1, 2, 3].indexOf(+v.p) > -1 ? +v.p : 2, m: !!v.m,
      q: String(v.q || "").slice(0, 160), o: o };
  });
}

// ===== Tudástár: privát Google-dokumentum a Drive-odban =====
var TUDAS_FEJ = "VAULT – TUDÁSTÁR (privát)\nEzt a Vault AI-ja tanulja a válaszaidból, és minden levélnél figyelembe veszi. Nyugodtan szerkeszd, törölj vagy írj bele kézzel is.\n\n" +
  "== Rólam ==\n- Csikós Máté, OVB pénzügyi tanácsadó, csapatvezető (társvezetők: Tolnai Bianka, Csudai Máté). Az ügyfeleket tegezzük.\n" +
  "- Saját cég: The Financial Company Kft. (TFC); egyéni vállalkozás is van.\n\n== Feladók, témák, szabályok (a Vault írja) ==\n";
function tudasDoc_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty("TUDAS_DOC");
  if (id) { try { return DocumentApp.openById(id); } catch (x) {} }
  var d = DocumentApp.create("Vault – tudástár (privát)");
  d.getBody().setText(TUDAS_FEJ); d.saveAndClose();
  pr.setProperty("TUDAS_DOC", d.getId());
  return DocumentApp.openById(d.getId());
}
function tudasSzoveg_() { try { return tudasDoc_().getBody().getText().slice(-20000); } catch (x) { Logger.log("Tudástár: " + x); return ""; } }
function tudasUrl_() { try { return tudasDoc_().getUrl(); } catch (x) { return ""; } }
function tanul_(sor) {
  var d = tudasDoc_(), nap = Utilities.formatDate(new Date(), "Europe/Budapest", "yyyy-MM-dd");
  d.getBody().appendParagraph(sor.replace(/^- /, "- [" + nap + "] ")); d.saveAndClose();
}
function ujra_(email) {   // a feladó leveleit az AI újra megnézi (már a friss tudással)
  var tar = tar_("ai"), n = 0;
  Object.keys(tar).forEach(function (k) { if (email && tar[k].e === email) { delete tar[k]; n++; } });
  if (n) ment_("ai", tar);
  try { CacheService.getScriptCache().remove("lista"); } catch (x) {}
}

// Gemini-hívás: túlterhelésnél a következő modell, kör végén kis szünet és még egy próba. json=true: JSON-választ kér és ad vissza.
function gemini_(kulcs, kerdes, json, extra, hatarido) {   // hatarido: ezután nem próbálkozik tovább   // extra: további részek (pl. hangfelvétel)
  var hiba = "", sajatM = PropertiesService.getScriptProperties().getProperty("GEMINI_MODELL");
  var MODELLEK_ = sajatM ? [sajatM].concat(MODELLEK) : MODELLEK;
  var halott = {};   // 404: ez a modell nem létezik → többet nem próbáljuk
  for (var mi = 0; mi < MODELLEK_.length * 3; mi++) {
    if (hatarido && Date.now() > hatarido - 15000) { hiba = hiba || "időkorlát"; break; }
    if (mi && mi % MODELLEK_.length === 0) Utilities.sleep(mi === MODELLEK_.length ? 5000 : 12000);   // túlterhelés: egyre hosszabb szünet
    var mod = MODELLEK_[mi % MODELLEK_.length]; if (halott[mod]) continue;
    var gc = { temperature: json ? 0.1 : 0.4 }; if (json) gc.responseMimeType = "application/json";
    var r = UrlFetchApp.fetch("https://generativelanguage.googleapis.com/v1beta/models/" + mod + ":generateContent", {
      method: "post", contentType: "application/json", muteHttpExceptions: true, headers: { "x-goog-api-key": kulcs },
      payload: JSON.stringify({ contents: [{ role: "user", parts: [{ text: kerdes }].concat(extra || []) }], generationConfig: gc })
    });
    if (r.getResponseCode() === 200) {
      var j = JSON.parse(r.getContentText()), p = (((j.candidates || [])[0] || {}).content || {}).parts;
      var t = (p || []).map(function (x) { return x.text || ""; }).join("");
      return json ? JSON.parse(t || "[]") : t.trim();
    }
    var kod = r.getResponseCode(); hiba = kod + " " + r.getContentText().slice(0, 200);
    if (kod === 404) { halott[mod] = 1; continue; }
    if ([400, 401, 403].indexOf(kod) > -1) break;   // rossz kulcs vagy kérés: nincs értelme újrapróbálni
  }
  throw new Error("Gemini: " + hiba);
}

// Diktálás bármilyen böngészőből (Opera is): a böngésző WAV-felvételét a Gemini írja le szövegre.
function atir_(b64, mime) {
  var kulcs = PropertiesService.getScriptProperties().getProperty("GEMINI_KULCS");
  if (!kulcs) throw new Error("Nincs GEMINI_KULCS.");
  return gemini_(kulcs, "Írd le pontosan, szó szerint, amit a felvételen mondanak (jellemzően magyarul). Csak a leírt szöveget add vissza, magyarázat nélkül. Ha nem hallható beszéd, üres választ adj.",
    false, [{ inline_data: { mime_type: mime || "audio/wav", data: b64 } }]);
}

// Válasz-piszkozat: Máté (akár hanggal) elmondja, mit akar válaszolni, az AI megírja, és a levélváltásba piszkozatként teszi (NEM küldi el).
function piszkozat_(id, mit) {
  var kulcs = PropertiesService.getScriptProperties().getProperty("GEMINI_KULCS");
  if (!kulcs) throw new Error("Nincs GEMINI_KULCS.");
  var th = GmailApp.getThreadById(id); if (!th) throw new Error("A levél nem található.");
  var ms = th.getMessages(), utolso = ms[ms.length - 1];
  var elozmeny = ms.slice(-4).map(function (m) {
    return "Feladó: " + m.getFrom() + "\nDátum: " + Utilities.formatDate(m.getDate(), "Europe/Budapest", "yyyy-MM-dd HH:mm") + "\n" +
      String(m.getPlainBody() || "").replace(/^>.*$/gm, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 2500);
  }).join("\n\n-----\n\n");
  var tudas = tudasSzoveg_();
  var kerdes = (tudas ? "HÁTTÉR MÁTÉRÓL ÉS A PARTNEREIRŐL:\n" + tudas + "\n\n" : "") +
    "Írd meg Csikós Máté válaszlevelét az alábbi levélváltásra, magyarul (vagy ha a levelezés más nyelvű, azon a nyelven).\n" +
    "Máté így mondta el (lehet diktált, pontatlan szöveg – a lényegét kövesd, ne találj ki új tényt, ígéretet, összeget vagy dátumot):\n„" + String(mit).slice(0, 2000) + "”\n\n" +
    "Stílus: tegeződve (hacsak a partner nem magázódik következetesen), röviden, közvetlenül, barátságosan és szakszerűen, felesleges udvariaskodás nélkül. " +
    "Kezdd megszólítással (Szia <keresztnév>!), a végén „Üdv,\nMáté”. Csak a levél szövegét add vissza, tárgy és magyarázat nélkül.\n\n" +
    "A LEVÉLVÁLTÁS (legutóbbi a végén):\n" + elozmeny;
  var szoveg = gemini_(kulcs, kerdes, false);
  var d = utolso.createDraftReply(szoveg);
  return { szoveg: szoveg, draft: d.getId() };
}

function olvas_() { var s = CacheService.getScriptCache().get("lista"); return s ? JSON.parse(s) : null; }
// A szkript-tulajdonság értéke legfeljebb ~9 KB lehet, ezért a nagy tárakat darabokban mentjük (nev_db, nev_0, nev_1, …).
function tar_(nev) {
  var pr = PropertiesService.getScriptProperties(), db = +pr.getProperty(nev + "_db") || 0, s = "";
  for (var i = 0; i < db; i++) s += pr.getProperty(nev + "_" + i) || "";
  if (!db) s = pr.getProperty(nev) || "";   // régi, egydarabos mentés (az első változatból)
  try { return JSON.parse(s || "{}"); } catch (x) { return {}; }
}
function kesz_() { return tar_("kesz"); }
function ment_(nev, m) {
  var hatar = Date.now() - (NAP + 10) * 864e5;
  Object.keys(m).forEach(function (k) { var v = m[k]; if ((typeof v === "number" ? v : v.d) < hatar) delete m[k]; });
  var pr = PropertiesService.getScriptProperties(), s = JSON.stringify(m), reg = +pr.getProperty(nev + "_db") || 0, o = {}, db = 0;
  for (var i = 0; i < s.length; i += 8000) o[nev + "_" + (db++)] = s.slice(i, i + 8000);
  o[nev + "_db"] = String(db);
  pr.setProperties(o);
  for (var j = db; j < reg; j++) pr.deleteProperty(nev + "_" + j);
  if (pr.getProperty(nev) !== null) pr.deleteProperty(nev);
}
function ki_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ===== Dashboard: minden rész külön hibázhat, a többi ettől még megjön =====
var IDOZONA = "Europe/Budapest";
function dash_() {
  var o = { ok: true, at: Date.now(), events: { items: null }, todos: { items: null }, mail: { items: null } };
  try { o.events.items = maiEsemenyek_(); } catch (x) { Logger.log("Naptár: " + x); o.events.err = "A naptár most nem olvasható."; }
  try { o.todos.items = teendoLista_(); } catch (x) { Logger.log("Teendők: " + x); o.todos.err = "A teendők most nem olvashatók."; }
  try {   // csak a tárolt lista: itt soha nem indul lassú átnézés (ha nincs tár, a Vault a „lista” kéréssel kéri le)
    var c = olvas_();
    if (c) {
      var k = kesz_();
      o.mail = { items: c.items.filter(function (x) { return !(k[x.id] >= x.d); }), at: c.at, ai: c.ai, tudas: tudasUrl_() };
    }
  } catch (x) { Logger.log("Levelek: " + x); o.mail.err = "A levelek most nem olvashatók."; }
  return o;
}

// A mai nap még hátralévő eseményei az alapértelmezett naptárból (budapesti idő szerint)
function maiEsemenyek_() {
  var most = new Date();
  var ma = Utilities.formatDate(most, IDOZONA, "yyyy-MM-dd");
  var eleje = Utilities.parseDate(ma + " 00:00", IDOZONA, "yyyy-MM-dd HH:mm");
  var holnap = Utilities.formatDate(new Date(eleje.getTime() + 36 * 36e5), IDOZONA, "yyyy-MM-dd");   // 36 óra: óraátállításkor is a következő nap
  var vege = Utilities.parseDate(holnap + " 00:00", IDOZONA, "yyyy-MM-dd HH:mm");
  var cal = CalendarApp.getDefaultCalendar(), ki = [];
  cal.getEvents(eleje, vege).forEach(function (ev) {
    var egesz = ev.isAllDayEvent();
    var veg = egesz ? vege : ev.getEndTime();
    if (veg.getTime() <= most.getTime()) return;
    try { if (ev.getMyStatus() === CalendarApp.GuestStatus.NO) return; } catch (x) {}
    ki.push({
      cim: String(ev.getTitle() || "(nincs cím)").slice(0, 200), hely: String(ev.getLocation() || "").slice(0, 200),
      tol: egesz ? eleje.getTime() : ev.getStartTime().getTime(), ig: veg.getTime(), egesz: egesz, url: esemenyUrl_(ev, cal, ma)
    });
  });
  ki.sort(function (a, b) { return (a.egesz ? 1 : 0) - (b.egesz ? 1 : 0) || a.tol - b.tol; });   // időpontos események elöl
  return ki.slice(0, 30);
}
// Egyszeri eseménynél maga az esemény nyílik meg; ismétlődőnél a mai nap nézete (az egyes alkalmaknak itt nincs saját azonosítója)
function esemenyUrl_(ev, cal, ma) {
  try {
    if (!ev.isRecurringEvent()) return "https://calendar.google.com/calendar/event?eid=" +
      Utilities.base64EncodeWebSafe(String(ev.getId()).split("@")[0] + " " + cal.getId()).replace(/=+$/, "") + "&authuser=" + TULAJ;
  } catch (x) {}
  return "https://calendar.google.com/calendar/r/day/" + ma.replace(/-/g, "/") + "?authuser=" + TULAJ;
}

// ===== Saját teendők: külön, darabolt tár a szkript-tulajdonságokban =====
// NEM a ment_() kezeli (az ~100 nap után töröl): innen csak a 90 napnál régebben KIPIPÁLT tétel kerül ki.
var TD = "todo", TD_DARAB = 3000, TD_HOSSZ = 300, TD_MAX = 300, TD_MERET = 100000, TD_KESZ_NAP = 90;   // 3000 karakter ékezetekkel is a 9 KB alatt marad
function teendoOlvas_() {
  var mind = PropertiesService.getScriptProperties().getProperties(), db = +mind[TD + "_db"] || 0, s = "";
  for (var i = 0; i < db; i++) {
    if (mind[TD + "_" + i] === undefined) throw new Error("A teendők tára sérült.");   // hiányos tárat nem veszünk üresnek, mert a következő mentés felülírná
    s += mind[TD + "_" + i];
  }
  if (!db) return [];
  var l = JSON.parse(s);
  if (!Array.isArray(l)) throw new Error("A teendők tára sérült.");
  return l;
}
function teendoMent_(l) {
  var s = JSON.stringify(l);
  if (s.length > TD_MERET) throw new Error("Betelt a teendőlista. Törölj néhányat.");
  var pr = PropertiesService.getScriptProperties(), reg = +pr.getProperty(TD + "_db") || 0, o = {}, db = 0;
  for (var i = 0; i < s.length; i += TD_DARAB) o[TD + "_" + (db++)] = s.slice(i, i + TD_DARAB);
  o[TD + "_db"] = String(db);
  pr.setProperties(o);
  for (var j = db; j < reg; j++) pr.deleteProperty(TD + "_" + j);
}
function zarva_(fn) {   // egyszerre egy kérés nyúlhat a teendőkhöz
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function teendoLista_() { return zarva_(teendoOlvas_); }
function teendoModosit_(fn) {
  return zarva_(function () {
    var hatar = Date.now() - TD_KESZ_NAP * 864e5;
    var l = teendoOlvas_().filter(function (x) { return !(x.kesz && x.kesz < hatar); });
    l = fn(l);
    teendoMent_(l);
    return l;
  });
}
function teendoUj_(b) {
  var szoveg = String(b.szoveg == null ? "" : b.szoveg).replace(/\s+/g, " ").trim();
  if (!szoveg) throw new Error("Írd be a teendőt.");
  if (szoveg.length > TD_HOSSZ) throw new Error("Túl hosszú (legfeljebb " + TD_HOSSZ + " karakter).");
  var h = String(b.hatarido || "");
  if (h) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(h), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    if (!d || d.toISOString().slice(0, 10) !== h) throw new Error("Hibás dátum.");
  }
  var id = /^[A-Za-z0-9-]{8,40}$/.test(String(b.id || "")) ? String(b.id) : Utilities.getUuid().slice(0, 13);
  return teendoModosit_(function (l) {
    if (l.some(function (x) { return x.id === id; })) return l;   // ugyanaz a kérés kétszer: nem lesz belőle két tétel
    if (l.length >= TD_MAX) throw new Error("Betelt a teendőlista (" + TD_MAX + " tétel). Törölj néhányat.");
    l.push({ id: id, szoveg: szoveg, hatarido: h, penz: b.penz ? 1 : 0, kesz: 0, letrehozva: Date.now() });
    return l;
  });
}
function teendoKesz_(b) {
  return teendoModosit_(function (l) {
    var t = l.filter(function (x) { return x.id === String(b.id); })[0];
    if (!t) throw new Error("Nincs ilyen teendő.");
    t.kesz = b.kesz ? Date.now() : 0;
    return l;
  });
}
function teendoTorol_(b) { return teendoModosit_(function (l) { return l.filter(function (x) { return x.id !== String(b.id); }); }); }

function reggeli() { frissit(); }

// Egyszer futtasd le a szerkesztőben: engedélyt kér, beállítja a 2 óránkénti előkészítést, és kiírja, hány teendős levél van.
function engedelyezes() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "reggeli") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("reggeli").timeBased().everyHours(2).create();
  Logger.log("Mai hátralévő naptáresemények: " + maiEsemenyek_().length);   // a naptár-engedélyt is ez kéri el
  Logger.log("Tudástár: " + tudasUrl_());
  var c = frissit();
  var k = PropertiesService.getScriptProperties().getProperty("GEMINI_KULCS");
  Logger.log("Teendős levelek: " + c.items.length + (c.ai ? " (AI-val válogatva)" : k ? " (az AI most nem válaszolt – 2 órán belül magától újrapróbálja)" : " (AI nélkül – nincs GEMINI_KULCS)"));
}
