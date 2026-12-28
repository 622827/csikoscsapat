/* ===== Telefonos értesítések (Firebase Cloud Messaging) =====
   Az Iroda kassza háttér (AKfycbyeBU…) Kód.gs fájljának vége – ez a fájl a szerkesztőben lévő rész másolata.
   Eszközök és beállítások: Firestore push/<email> { tokens: {kulcs: {t, ua, at}}, prefs: {téma: false = kikapcsolva}, inbox: [legutóbbi 30], olvasva }.
   ÉLESÍTÉS – egyetlen kapcsoló: Firestore config/push { mindenki: true }. Amíg nincs bekapcsolva (vagy a dokumentum nincs meg),
   CSAK a tulajdonos (HIBA_TO) kap értesítést, és az oldalon is csak neki látszik a csengő.
   Témák: leadott, rangsor, esemeny, lead_uj, lead_allapot, jutalek, hivas48, utokovetes, feladat, vizsga, verseny, csapat_gond, gratula.
   csapat_gond ("Csapattagjaim problémái"): a gondnál a munkatárs KÖZVETLEN felettese (users/<e-mail>.felettes) is kap értesítést, egy szint.
   Figyelő (pushFigyelo, 5 percenként, 7–22 óra között; éjjel gyűlik, reggel megy):
     - Pipeline: a fő szkript nqRefresh-e írja a személyenkénti állást (Firestore pushallapot/fo) → leadott egység, megelőzés (negyedéves rangsor, mint a negyedev.html).
     - Leadek táblázat (Drive CSV-export) → új lead, állapotváltás, 48 órája nincs felhívva; utókövetés (perf/<FS_ID>/lead_uk) → jutalék jár, reggeli esedékes lista.
     - Naptár (index.html EVENTS + az alapnaptár Power Day / START / Csapatmeeting + a zárások) → 9 órakor, 7 és 1 nappal előtte.
   A figyelő saját állapota: Firestore pushallapot/iroda (a kliensek nem olvashatják: nincs rá szabály).
   Beállítás: egyszer futtasd az ertesitesBeallitas függvényt (reggeli feladat-értesítés + 5 perces figyelő). */
var FCM_URL = 'https://fcm.googleapis.com/v1/projects/csikoscsapat/messages:send';
var PUSH_TZ = 'Europe/Budapest';
var LEAD_SS_ID = '1YNwjnRqhMGveb6F8n2XV8eREiJco5DQR4Hua2V8fCEE';   // Leadek (Claude) táblázat, a Leadek szkript LEAD_SS tulajdonsága
var PUSH_SPEC = { 'csikos mate': 'csikos.mate.ovb@gmail.com', 'gulyas anna': 'gulyas.anna.ovb@gmail.com', 'onodi virag': 'onodi.virag.ovb@gmail.com' };   // mint a leadek.gs LEAD_SPEC_EMAIL
function pushNorm_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function pushClip_(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.substring(0, n - 1) + '…' : s; }
function pushMa_(d) { return Utilities.formatDate(d || new Date(), PUSH_TZ, 'yyyy-MM-dd'); }
function pushOra_() { return Number(Utilities.formatDate(new Date(), PUSH_TZ, 'H')); }

/* --- Élesítés: config/push.mindenki (2 percig tárolva) --- */
function pushMindenki_() {
  var c = CacheService.getScriptCache(), h = c.get('push_mind'); if (h) return h === '1';
  var on = false; try { var d = fsReq_(FS_DOC + '/config/push'); on = !!(d.fields && d.fields.mindenki && fsDec_(d.fields.mindenki) === true); } catch (e) {}
  c.put('push_mind', on ? '1' : '0', 120); return on;
}
function pushSzabad_(em) { return em === HIBA_TO || pushMindenki_(); }

/* --- Név ↔ e-mail a Felhasználók listából (10 percig tárolva) --- */
function pushUsers_() {
  var c = CacheService.getScriptCache(), h = c.get('push_users2'); if (h) return JSON.parse(h);
  var o = { e2n: {}, n2e: {}, f: {}, x: {} }, tok = '';
  do {
    var j = fsReq_(FS_DOC + '/users?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
    (j.documents || []).forEach(function (d) { var em = decodeURIComponent(d.name.split('/').pop()).toLowerCase(), nm = d.fields && d.fields.name ? fsDec_(d.fields.name) : ''; o.e2n[em] = nm || em; if (nm) o.n2e[pushNorm_(nm)] = em;
      var fe = d.fields && d.fields.felettes ? String(fsDec_(d.fields.felettes) || '').toLowerCase().trim() : ''; if (fe) o.f[em] = fe; if (d.fields && d.fields.inaktiv && fsDec_(d.fields.inaktiv) === true) o.x[em] = 1; });
    tok = j.nextPageToken || '';
  } while (tok);
  try { c.put('push_users2', JSON.stringify(o), 600); } catch (e) {}
  return o;
}
// Név → e-mail: pontos egyezés, a specialisták fix címe, különben a leghasonlóbb felhasználó (becenév, elgépelés, sorrend – mint a leadek.gs-ben).
function pushEmailNevbol_(nev) {
  var n = pushNorm_(nev); if (!n) return '';
  if (/@/.test(n)) return n;
  var U = pushUsers_(); if (U.n2e[n]) return U.n2e[n];
  if (PUSH_SPEC[n]) return PUSH_SPEC[n];
  return pnLegjobb_(nev, U.n2e);
}
var PN_BECE = { szilvia: "szilvi szilvy szilva szilvike", katalin: "kati kata katica kató", maria: "mari marcsi marika mariska", marietta: "marcsi mari etta", anna: "anni panni ancsa annus ani", ildiko: "ildi ildo", gyongyi: "gyongyver", bianka: "bia bianca", mate: "mati matyi", david: "dave dabi davi", botond: "boti bodo", adam: "adi adika", imre: "imi imike", erzsebet: "erzsi zsoka bozsi erzso", krisztina: "kriszti kriszta krisztike", zsofia: "zsofi zsofika", nikolett: "niki niko nikoletta", virag: "viri viragh", oszkar: "oszi", balazs: "bazsi balu", kitti: "kitty kiti", boroka: "boro boki", pal: "pali", gabor: "gabi gabo", peter: "peti", laszlo: "laci lacika", istvan: "pisti isti", zoltan: "zoli", tamas: "tomi tomas", gergely: "gergo geri", daniel: "dani", krisztian: "krisz kriszi", ferenc: "feri", jozsef: "jozsi joci", sandor: "sanyi", andrea: "andi", edina: "edi", eszter: "eszti", judit: "judi jutka", agnes: "agi", eva: "evi evike", timea: "timi", viktoria: "viki", dora: "dori", noemi: "nono nomi", attila: "atti", gyorgy: "gyuri", janos: "jani", mihaly: "misi", akos: "aki", richard: "ricsi", norbert: "nori", reka: "reki", petra: "petri", fanni: "fani", barbara: "barbi", alexandra: "szandra alex szandi", nikoletta: "niki", melinda: "meli", henrietta: "heni", beata: "bea", szabina: "szabi", klaudia: "klau", kinga: "kingi" };
var PN_IX = null;
function pnCsop_(t) { if (!PN_IX) { PN_IX = {}; Object.keys(PN_BECE).forEach(function (k) { [k].concat(PN_BECE[k].split(' ')).forEach(function (b) { (PN_IX[b] = PN_IX[b] || []).push(k); }); }); } return PN_IX[t] || []; }
function pnLev_(a, b) {
  if (a === b) return 0; var m = a.length, n = b.length, d = [], i, j;
  for (j = 0; j <= n; j++) d[j] = j;
  for (i = 1; i <= m; i++) { var p = d[0]; d[0] = i; for (j = 1; j <= n; j++) { var t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[n];
}
function pnTokHas_(a, b) {
  if (a === b) return 1;
  var A = pnCsop_(a), B = pnCsop_(b); if (A.some(function (x) { return B.indexOf(x) >= 0; })) return 0.95;
  var r = a.length < b.length ? [a, b] : [b, a];
  if (r[0].length >= 3 && r[1].indexOf(r[0]) === 0) return 0.85;
  var l = Math.max(a.length, b.length); return l ? Math.max(0, 1 - pnLev_(a, b) / l) : 0;
}
function pnTok_(x) { return pushNorm_(x).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (t) { return t.length > 1 && !/^(dr|ifj|id|bl|ovb)$/.test(t); }); }
function pnHas_(a, b) {
  var A = pnTok_(a), B = pnTok_(b); if (!A.length || !B.length) return 0;
  var f = function (X, Y) { var s = 0; X.forEach(function (x) { var m = 0; Y.forEach(function (y) { m = Math.max(m, pnTokHas_(x, y)); }); s += m; }); return s / X.length; };
  return Math.min(f(A, B), f(B, A) * 0.3 + f(A, B) * 0.7);
}
function pnLegjobb_(nev, map) {
  var best = '', bs = 0, sec = 0;
  Object.keys(map).forEach(function (n) {
    var e = map[n], loc = String(e).split('@')[0].replace(/[._\-0-9]+/g, ' ').replace(/\b(ovb|iroda)\b/g, ' ');
    var s = Math.max(pnHas_(nev, n), pnHas_(nev, loc) * 0.97);
    if (e === best) { bs = Math.max(bs, s); return; }
    if (s > bs) { sec = bs; bs = s; best = e; } else if (s > sec) sec = s;
  });
  return bs >= 0.78 && bs - sec >= 0.06 ? best : '';
}
function pushKeresztnev_(nev, mind) {   // "Gulyás Anna" → "Anna"; ha több azonos keresztnév van a listában, a teljes név
  var p = String(nev || '').trim().split(/\s+/), k = p[p.length - 1] || String(nev || '');
  if (mind && mind.filter(function (x) { var q = String(x).trim().split(/\s+/); return q[q.length - 1] === k; }).length > 1) return String(nev).trim();
  return k;
}

/* --- A munkatárs közvetlen felettese (struktúrafa: users.felettes); inaktív vagy a listán nem szereplő felettes = nincs. --- */
function pushFelettes_(email) {
  var U = pushUsers_(), em = String(email || '').toLowerCase().trim(), m = (U.f || {})[em] || '';
  return m && m !== em && U.e2n[m] && !(U.x || {})[m] ? m : '';
}
/* Gond egy (vagy több) munkatársnál: mindegyik közvetlen felettese kap egy értesítést a munkatárs nevével. Aki maga is érintett, nem kapja még egyszer. */
function pushFelettesGond_(tagok, szoveg, link, tag) {
  var n = 0, erintett = {}, kapta = {};
  tagok = (tagok || []).map(function (x) { return String(x || '').toLowerCase().trim(); }).filter(Boolean);
  tagok.forEach(function (e) { erintett[e] = 1; });
  tagok.forEach(function (e) {
    var m = pushFelettes_(e); if (!m || erintett[m] || kapta[m]) return; kapta[m] = 1;
    var nev = pushUsers_().e2n[e] || e;
    n += pushKuld_([m], 'csapat_gond', '⚠️ Csapattagodnál gond van', nev + ': ' + szoveg, link, tag);
  });
  return n;
}

/* --- Küldés: engedélyezett címzett, téma bekapcsolva → FCM minden eszközre + bejegyzés a csengő listájába (inbox) --- */
function pushKuld_(emails, tema, cim, szoveg, link, tag, ki) {   // ki (elhagyható, egy címzettnél): { max: szöveghossz }, visszakapja: ki.hol = push | lista | ki | hiba
  var sent = 0, seen = {};
  cim = pushClip_(cim, 80); szoveg = pushClip_(szoveg, (ki && ki.max) || 180); link = link || 'index.html';
  (emails || []).forEach(function (em) {
    em = String(em || '').toLowerCase().trim(); if (!em || seen[em]) return; seen[em] = 1;
    if (!pushSzabad_(em)) return;
    var d = null; try { d = fsReq_(FS_DOC + '/push/' + encodeURIComponent(em)); } catch (e) { d = null; }
    var fl = (d && d.fields) || {}, prefs = (fl.prefs ? fsDec_(fl.prefs) : null) || {}, toks = (fl.tokens ? fsDec_(fl.tokens) : null) || {};
    if (tema && prefs[tema] === false) { if (ki) ki.hol = 'ki'; return; }
    var bad = [], elott = sent;
    Object.keys(toks).forEach(function (k) {
      var t = toks[k] && toks[k].t; if (!t) return;
      var r = UrlFetchApp.fetch(FCM_URL, { method: 'post', contentType: 'application/json', headers: fsAuth_(), muteHttpExceptions: true,
        payload: JSON.stringify({ message: { token: t, data: { title: cim, body: szoveg, link: link, tag: tag || tema || '' }, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } }) });
      if (r.getResponseCode() === 200) sent++;
      else if (/UNREGISTERED|NOT_FOUND|registration-token-not-registered/i.test(r.getContentText())) bad.push(k);
    });
    if (bad.length) UrlFetchApp.fetch(FS_DOC + '/push/' + encodeURIComponent(em) + '?' + bad.map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent('tokens.' + k); }).join('&'),
      { method: 'patch', contentType: 'application/json', headers: fsAuth_(), payload: JSON.stringify({ fields: {} }), muteHttpExceptions: true });   // a már nem élő eszközöket töröljük
    var be = false; try { be = pushLista_(em, d, { t: cim, b: szoveg, l: link, k: tema || 'teszt', at: new Date().toISOString() }); } catch (e) {}   // csengő lista: a legutóbbi 30
    if (ki) ki.hol = sent > elott ? 'push' : be ? 'lista' : 'hiba';
  });
  return sent;
}
/* --- Csengő-lista (push/<email>.inbox, a legutóbbi 30). Csak a beolvasott állapotra ír (updateTime feltétel), különben újraolvassa:
   ha többen egyszerre gratulálnak ugyanannak, egyik bejegyzés sem vész el. d = a már beolvasott dokumentum vagy null. --- */
function pushLista_(em, d, bej) {
  var url = FS_DOC + '/push/' + encodeURIComponent(em);
  for (var i = 0; i < 6; i++) {
    var f = (d && d.fields) || {}, lista = (f.inbox ? fsDec_(f.inbox) : null) || [];
    if (/#gratulacio=/.test(bej.l) && lista.some(function (x) { return x && x.l === bej.l; })) return true;   // újraküldésnél ne legyen kétszer
    var r = UrlFetchApp.fetch(url + '?updateMask.fieldPaths=inbox&currentDocument.' + (d && d.updateTime ? 'updateTime=' + encodeURIComponent(d.updateTime) : 'exists=false'),
      { method: 'patch', contentType: 'application/json', headers: fsAuth_(), muteHttpExceptions: true, payload: JSON.stringify({ fields: { inbox: fsEnc_([bej].concat(lista).slice(0, 30)) } }) });
    if (r.getResponseCode() === 200) return true;
    Utilities.sleep(100 + Math.floor(Math.random() * 200 * (i + 1)));
    d = pgOlvas_('push/' + encodeURIComponent(em));
  }
  return false;
}

/* ===== Gratulálás az appon belül (push_ „gratula” és „koszi”) =====
   A feladó mindig az idToken szerinti ember; a címzettet a leadás-értesítésben szereplő névből a háttér azonosítja (e-mail-címet a kliens nem kap).
   Mindkettőjüknek a Csikós csapat ágában kell lennie (users/<e-mail>.osok, mint az ertesites.js engedett()). Ha a név nem egyértelmű, nem küld.
   Nyilvántartás (szöveg nélkül): Firestore pushallapot/gratula_<azonosító> { k: ki, c: címzett, at, all: fut|push|lista|ki|hiba, koszi } – nincs rá szabály, a kliens nem éri el.
   Válasz: { ok, hol: 'push' (telefonra is ment) | 'lista' (csak a csengő listájába), nev, mar (már elküldve) } vagy { error, kod }. */
function pgHiba_(kod, sz) { return { error: sz, kod: kod }; }
function pgOlvas_(ut) {   // dokumentum vagy null (ha nincs); más hiba: kivétel
  var r = UrlFetchApp.fetch(FS_DOC + '/' + ut, { headers: fsAuth_(), muteHttpExceptions: true }), k = r.getResponseCode();
  if (k === 404) return null; if (k !== 200) throw new Error('Firestore ' + k);
  return JSON.parse(r.getContentText());
}
function pgIr_(id, o, felt) {   // csak az o mezőit írja; false = a feltétel (exists / updateTime) nem teljesült
  var f = {}, ks = Object.keys(o); ks.forEach(function (k) { f[k] = { stringValue: String(o[k]) }; });
  var q = ks.map(function (k) { return 'updateMask.fieldPaths=' + k; }); if (felt) q.push('currentDocument.' + felt);
  var r = UrlFetchApp.fetch(FS_DOC + '/pushallapot/gratula_' + id + '?' + q.join('&'), { method: 'patch', contentType: 'application/json', headers: fsAuth_(), muteHttpExceptions: true, payload: JSON.stringify({ fields: f }) }), k = r.getResponseCode();
  if (k === 200) return true; if (felt && (k === 400 || k === 404 || k === 409 || k === 412)) return false;
  throw new Error('Firestore ' + k);
}
function pgMezo_(d, k) { var v = d && d.fields && d.fields[k]; return v && v.stringValue || ''; }
function pgHash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('').slice(0, 32); }
function pgAgban_(em) {
  if (em === String(HIBA_TO).toLowerCase()) return true;
  var d = pgOlvas_('users/' + encodeURIComponent(em)), f = (d && d.fields) || {};
  if (!d || (f.inaktiv && fsDec_(f.inaktiv) === true)) return false;
  return ((f.osok ? fsDec_(f.osok) : null) || []).some(function (x) { return String(x).toLowerCase() === String(HIBA_TO).toLowerCase(); });
}
function pgNev_(em, tart) { var n = String(pushUsers_().e2n[em] || ''); return n && n.indexOf('@') < 0 ? n : tart; }
function pgRovid_(em) {   // a feladó neve az értesítésben: keresztnév, azonos keresztnévnél a teljes
  var E = pushUsers_().e2n, n = pgNev_(em, ''); return n ? pushKeresztnev_(n, Object.keys(E).map(function (k) { return E[k]; })) : 'Egy csapattársad';
}
function pgNevEgyezik_(a, b) {   // minden névrész azonos vagy becenév (elgépelést, hasonlóságot nem fogad el), legalább vezeték- és keresztnév
  if (a.length < 2 || b.length < 2) return false;
  var r = a.length <= b.length ? [a, b] : [b, a], m = r[1].slice();
  return r[0].every(function (x) { for (var i = 0; i < m.length; i++) if (pnTokHas_(x, m[i]) >= 0.95) { m.splice(i, 1); return true; } return false; });
}
/* Az értesítésben szereplő név → e-mail. 1) A név ugyanabból a listából jön (pushallapot/fo), mint az értesítésé: pontosan egy lapra illjen. 2) A laphoz pontosan egy regisztrált munkatárs tartozzon. */
function pgCimzett_(nev) {
  var n = pushNorm_(nev), lapok = Object.keys(JSON.parse(pgMezo_(pgOlvas_('pushallapot/fo'), 'j')).p || {});
  var teljes = lapok.filter(function (x) { return n.indexOf(' ') > 0 && pushNorm_(x) === n; });
  var l = teljes.length ? teljes : lapok.filter(function (x) { return pushNorm_(x) === n || pushNorm_(pushKeresztnev_(x)) === n; });
  if (!l.length) return pgHiba_('ismeretlen', 'Nem tudjuk, ki ő, ezért nem küldtük el.');
  if (l.length > 1) return pgHiba_('tobb', 'Több ilyen nevű munkatárs van, ezért nem küldtük el, nehogy rossz emberhez kerüljön.');
  var E = pushUsers_().e2n, fix = PUSH_SPEC[pushNorm_(l[0])]; if (fix && E[fix]) return { em: fix, nev: pgNev_(fix, l[0]) };
  var lt = pnTok_(l[0]), t = Object.keys(E).filter(function (em) {
    var x = pnTok_(E[em]); if (x.length < 2 || E[em].indexOf('@') > -1) x = pnTok_(em.split('@')[0].replace(/[._\-0-9]+/g, ' '));   // név nélküli felhasználó: a címe eleje
    return pgNevEgyezik_(lt, x);
  });
  if (!t.length) return pgHiba_('nincsreg', 'Nem találjuk az app regisztrált munkatársai között, ezért itt nem kaphatja meg.');
  if (t.length > 1) return pgHiba_('tobb', 'Több ilyen nevű munkatárs van, ezért nem küldtük el, nehogy rossz emberhez kerüljön.');
  return { em: t[0], nev: pgNev_(t[0], l[0]) };
}
function pgSzamol_(k, max, mp) { var c = CacheService.getScriptCache(), n = Number(c.get(k) || 0); if (n >= max) return false; c.put(k, String(n + 1), mp); return true; }
function pushGratula_(u, b) {
  try {
    var en = String(u.email).toLowerCase(), kulcs = String(b.kulcs || ''), c = CacheService.getScriptCache();
    if (typeof b.uzenet !== 'string' || typeof b.nev !== 'string' || !/^[\w-]{16,64}$/.test(kulcs)) return pgHiba_('keres', 'Hibás kérés.');
    if (b.uzenet.length > 2000 || b.nev.length > 60) return pgHiba_('hosszu', 'Túl hosszú az üzenet (legfeljebb 300 karakter).');
    var sz = b.uzenet.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/[\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();   // a \u200d marad: az összetett emojik része
    if (!sz) return pgHiba_('ures', 'Üres az üzenet.');
    if (sz.length > 300) return pgHiba_('hosszu', 'Túl hosszú az üzenet (legfeljebb 300 karakter).');
    if (/[a-z][a-z0-9+.-]*:\/\/|www\.|[a-z0-9-]+\.[a-z]{2,}\/\S/i.test(sz)) return pgHiba_('link', 'Linket nem lehet küldeni a gratulációban.');
    if (!pushSzabad_(en) || !pgAgban_(en)) return pgHiba_('kuldo', 'Csak a Csikós csapat tagjai gratulálhatnak itt.');
    var x = pgCimzett_(b.nev); if (x.error) return x;
    if (x.em === en) return pgHiba_('onmagad', 'Magadnak nem küldhetsz gratulációt.');
    if (!pgAgban_(x.em)) return pgHiba_('kivul', 'Ő nem aktív tagja a Csikós csapatnak az appban, ezért itt nem kaphatja meg.');
    if (!pushSzabad_(x.em)) return pgHiba_('zart', 'Az értesítések most ki vannak kapcsolva.');
    var id = pgHash_(en + '|' + x.em + '|' + kulcs), dk = 'grd|' + pgHash_(en + '|' + x.em + '|' + sz), volt = c.get(dk);
    if (volt) return { ok: true, mar: true, hol: volt, nev: x.nev };   // ugyanaz a szöveg ugyanannak 10 percen belül
    var most = new Date().toISOString();
    if (!pgIr_(id, { k: en, c: x.em, at: most, all: 'fut' }, 'exists=false')) {   // ez a küldés már járt itt (újrapróbálás, dupla koppintás)
      var d = pgOlvas_('pushallapot/gratula_' + id), all = pgMezo_(d, 'all');
      if (all === 'push' || all === 'lista') return { ok: true, mar: true, hol: all, nev: x.nev };
      if (!d || (all === 'fut' && Date.now() - new Date(pgMezo_(d, 'at')).getTime() < 90000) || !pgIr_(id, { at: most, all: 'fut' }, 'updateTime=' + encodeURIComponent(d.updateTime))) return pgHiba_('folyamat', 'Az előző küldés még folyamatban van. Próbáld újra egy perc múlva.');
    }
    if (!pgSzamol_('grs|' + en, 20, 600) || !pgSzamol_('grp|' + pgHash_(en + '|' + x.em), 6, 3600)) { pgIr_(id, { all: 'hiba' }); return pgHiba_('sok', 'Túl sok gratuláció rövid idő alatt. Próbáld később.'); }
    var ki = { max: 300 };
    pushKuld_([x.em], 'gratula', '👏 ' + pgRovid_(en) + ' gratulál neked', sz, 'index.html#gratulacio=' + id, 'gratula_' + id, ki);
    var hol = ki.hol || 'hiba'; if (hol === 'push' || hol === 'lista') c.put(dk, hol, 600);
    try { pgIr_(id, { all: hol }); } catch (e) { Logger.log('gratula állapot: ' + e); }   // már elment: ettől nem lesz sikertelen
    if (hol === 'ki') return pgHiba_('ki', 'Kikapcsolta a gratulációkat, ezért nem kapta meg.');
    if (hol === 'hiba') return pgHiba_('hiba', 'Most nem sikerült elküldeni.');
    return { ok: true, hol: hol, nev: x.nev };
  } catch (err) { Logger.log('gratula: ' + err); return pgHiba_('hiba', 'Most nem sikerült elküldeni.'); }
}
/* „Köszi! ❤️”: csak arra a gratulációra, amelyet ez az ember tényleg megkapott; gratulációnként egyszer. */
function pushKoszi_(u, b) {
  try {
    var en = String(u.email).toLowerCase(), id = String(b.id || ''), nincs = pgHiba_('nincs', 'Ezt a gratulációt nem találjuk.');
    if (!/^[a-f0-9]{32}$/.test(id)) return nincs;
    var d = pgOlvas_('pushallapot/gratula_' + id), ki = pgMezo_(d, 'k'), all = pgMezo_(d, 'all');
    if (!d || !ki || pgMezo_(d, 'c') !== en || all === 'hiba' || all === 'ki') return nincs;
    if (pgMezo_(d, 'koszi')) return { ok: true, mar: true };
    if (!pushSzabad_(en) || !pgAgban_(en)) return pgHiba_('kuldo', 'Csak a Csikós csapat tagjai küldhetik el.');
    if (!pushSzabad_(ki) || !pgAgban_(ki)) return pgHiba_('kivul', 'Ő már nem aktív tagja a csapatnak az appban.');
    if (!pgIr_(id, { koszi: new Date().toISOString() }, 'updateTime=' + encodeURIComponent(d.updateTime))) {
      if (pgMezo_(pgOlvas_('pushallapot/gratula_' + id), 'koszi')) return { ok: true, mar: true };
      return pgHiba_('folyamat', 'Most nem sikerült, próbáld újra.');
    }
    var o = {};
    try { pushKuld_([ki], 'gratula', '❤️ ' + pgRovid_(en) + ' megköszönte', 'Köszi! ❤️', 'index.html', 'koszi_' + id, o); } catch (e) { Logger.log('koszi küldés: ' + e); }
    if (o.hol === 'push' || o.hol === 'lista') return { ok: true, hol: o.hol };
    pgIr_(id, { koszi: '' });   // nem ment el: újrapróbálható
    return o.hol === 'ki' ? pgHiba_('ki', 'Kikapcsolta ezeket az értesítéseket, ezért nem kapta meg.') : pgHiba_('hiba', 'Most nem sikerült elküldeni.');
  } catch (err) { Logger.log('koszi: ' + err); return pgHiba_('hiba', 'Most nem sikerült elküldeni.'); }
}
// Ellenőrzés a szerkesztőből (semmit nem küld): a Pipeline-lapok neveihez talál-e pontosan egy címzettet a gratulálás.
function gratulaNevTerkep() {
  Object.keys(JSON.parse(pgMezo_(pgOlvas_('pushallapot/fo'), 'j')).p || {}).sort().forEach(function (n) { var x = pgCimzett_(n); Logger.log(n + ' → ' + (x.em ? x.em + (pgAgban_(x.em) ? '' : ' (nem a csapat ágában)') : 'NINCS: ' + x.kod)); });
}

// A "csapat": aki bekapcsolta az értesítéseket (van push/<email> dokumentuma), plusz a tulajdonos.
function pushCsapat_() {
  var out = [HIBA_TO], tok = '';
  do {
    var j = fsReq_(FS_DOC + '/push?pageSize=300&mask.fieldPaths=nev' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
    (j.documents || []).forEach(function (d) { var em = decodeURIComponent(d.name.split('/').pop()).toLowerCase(); if (out.indexOf(em) < 0) out.push(em); });
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
function pushAdmin_(email) {
  if (email === HIBA_TO) return true;
  try { var d = fsReq_(FS_DOC + '/users/' + encodeURIComponent(email)), f = d.fields || {}; return (f.admin && fsDec_(f.admin) === true) || (f.role && fsDec_(f.role) === 'admin'); } catch (e) { return false; }
}
/* Az oldalak eseményei (window.cskPush). Az új lead és a lead állapota már a figyelőből megy (pushFigyelo), az oldalról jövő jelzés ezeknél nem küld (különben duplán menne). */
function push_(b) {
  try {
    var u = fbUser_(b.idToken); if (!u || !perfTagOk_(b.idToken)) return { error: 'Csak regisztrált csapattag küldhet értesítést.' };
    var c = CacheService.getScriptCache(), ck = 'pushr|' + u.email, n0 = Number(c.get(ck) || 0);
    if (n0 >= 40) return { error: 'Túl sok értesítés rövid idő alatt.' };
    c.put(ck, String(n0 + 1), 600);
    var n = 0, t = b.tipus;
    if (t === 'teszt') {
      if (!pushSzabad_(u.email)) return { error: 'Az értesítések még tesztüzemben vannak – hamarosan élesednek.' };
      n = pushKuld_([u.email], null, 'Próbaértesítés 🔔', 'Működik! Innentől semmiről nem maradsz le. 💪', 'index.html', 'teszt');
    }
    else if (t === 'lead_uj' || t === 'lead_allapot') n = 0;
    else if (t === 'vizsga') {
      if (!pushAdmin_(u.email)) return { error: 'Csak admin teheti közzé.' };
      var vid = String(b.v || '').replace(/[^\w-]/g, ''), meta = fsReq_(FS_DOC + '/vizsgak/' + vid);
      if (!(meta.fields && meta.fields.published && fsDec_(meta.fields.published) === true)) return { error: 'Az eredmény még nincs közzétéve.' };
      var ems = (b.cimzettek || []).map(function (x) { return String(x || '').toLowerCase(); }).filter(function (x) { return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(x); }).slice(0, 200);
      n = pushKuld_(ems, 'vizsga', '🎓 Megjött a vizsgaeredményed', 'Nézd meg, hogy sikerült!', 'vizsga-kitoltes.html?v=' + encodeURIComponent(vid), 'vizsga');
    }
    else if (t === 'verseny') n = pushVerseny_(b);
    else if (t === 'gratula') return pushGratula_(u, b);
    else if (t === 'koszi') return pushKoszi_(u, b);
    else return { error: 'Ismeretlen értesítés.' };
    return { ok: true, n: n };
  } catch (err) { return { error: String(err && err.message || err) }; }
}
/* Verseny: a rangsort az oldal jelenti; csak a kétszer egymás után egyezően jelentett sorrend számít véglegesnek (így a félig betöltött állás nem riaszt). */
function pushVerseny_(b) {
  var kod = String(b.kod || 'erdely').replace(/\W/g, '').substring(0, 20), sor = (b.sor || []).map(function (x) { return pushClip_(x, 60); }).filter(Boolean).slice(0, 120);
  if (sor.length < 2) return 0;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var P = PropertiesService.getScriptProperties(), hk = 'VS_' + kod + '_HIV', jk = 'VS_' + kod + '_JEL', js = JSON.stringify(sor);
    var hiv = P.getProperty(hk); if (!hiv) { P.setProperty(hk, js); return 0; }
    if (hiv === js) { P.deleteProperty(jk); return 0; }
    if (P.getProperty(jk) !== js) { P.setProperty(jk, js); return 0; }
    var regi = JSON.parse(hiv), n = 0, ri = {}, ni = {};
    regi.forEach(function (x, i) { ri[x] = i; }); sor.forEach(function (x, i) { ni[x] = i; });
    sor.forEach(function (p) {
      if (ri[p] === undefined || ni[p] <= ri[p]) return;
      var elozok = sor.filter(function (q) { return ri[q] !== undefined && ri[q] > ri[p] && ni[q] < ni[p]; });
      if (!elozok.length) return;
      var em = pushEmailNevbol_(p); if (!em) return;
      n += pushKuld_([em], 'verseny', '🏁 Megelőztek a versenyben', elozok.slice(0, 3).join(', ') + (elozok.length > 3 ? ' és még ' + (elozok.length - 3) : '') + ' elhúzott melletted – most a ' + (ni[p] + 1) + '. vagy. Gyerünk vissza!', 'verseny.html#' + kod, 'verseny');
    });
    P.setProperty(hk, js); P.deleteProperty(jk);
    return n;
  } finally { lock.releaseLock(); }
}
/* Reggeli értesítés a ma lejáró és a lejárt (nem kész) feladatokról, felelősönként. */
function feladatErtesites() {
  var ma = pushMa_(), per = {}, tok = '';
  do {
    var j = fsReq_(FS_DOC + '/perf/' + FS_ID + '/atasks?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
    (j.documents || []).forEach(function (d) {
      var f = d.fields || {}, done = f.done && fsDec_(f.done), due = f.due ? String(fsDec_(f.due) || '') : '', ow = f.owner ? String(fsDec_(f.owner) || '').toLowerCase() : '';
      if (done || !due || !ow || due > ma) return;
      (per[ow] = per[ow] || { ma: [], le: [] })[due === ma ? 'ma' : 'le'].push(f.title ? fsDec_(f.title) : 'feladat');
    });
    tok = j.nextPageToken || '';
  } while (tok);
  var n = 0;
  Object.keys(per).forEach(function (ow) {
    var x = per[ow], cim = [x.ma.length ? x.ma.length + ' feladatod ma lejár' : '', x.le.length ? x.le.length + ' lejárt' : ''].filter(Boolean).join(', ');
    n += pushKuld_([ow], 'feladat', '✅ ' + cim.charAt(0).toUpperCase() + cim.slice(1), x.ma.concat(x.le).slice(0, 3).join(' · '), 'teljesitmeny-szerk.html?v=as', 'feladat');
  });
  Logger.log('Feladat-értesítés: ' + Object.keys(per).length + ' felelős, ' + n + ' üzenet');
}

/* ===== Figyelő (5 percenként) ===== */
function pushAllapotOlvas_() {
  try { var d = fsReq_(FS_DOC + '/pushallapot/iroda'); return JSON.parse(fsDec_(d.fields.j)) || {}; } catch (e) { return {}; }
}
function pushAllapotIr_(S) {
  var r = UrlFetchApp.fetch(FS_DOC + '/pushallapot/iroda', { method: 'patch', contentType: 'application/json', headers: fsAuth_(), muteHttpExceptions: true, payload: JSON.stringify({ fields: { j: { stringValue: JSON.stringify(S) } } }) });
  if (r.getResponseCode() !== 200) throw new Error('Állapot mentése: ' + r.getResponseCode() + ' ' + r.getContentText().substring(0, 200));
}
function pushFigyelo() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(2000)) return;
  try {
    var ora = pushOra_(); if (ora < 7 || ora >= 22) return;   // éjjel nem zavarunk: a változások reggel, egyben mennek ki
    var S = pushAllapotOlvas_(), log = [], csapat = null;
    function team() { if (!csapat) csapat = pushCsapat_(); return csapat; }
    try { log.push('pipe ' + pushPipe_(S, team)); } catch (e) { log.push('pipe HIBA ' + e); }
    try { log.push('leadek ' + pushLeadek_(S, ora)); } catch (e) { log.push('leadek HIBA ' + e); }
    try { if (ora >= 9 && ora < 21 && S.evNap !== pushMa_()) { log.push('esemeny ' + pushEsemenyek_(team())); S.evNap = pushMa_(); } } catch (e) { log.push('esemeny HIBA ' + e); }
    S.at = new Date().toISOString();
    pushAllapotIr_(S);
    Logger.log(log.join(' | '));
  } finally { lock.releaseLock(); }
}

/* --- 1) Leadott egység (egész csapat) és 3) megelőztek a negyedéves rangsorban --- */
function pushPipe_(S, team) {
  var d = fsReq_(FS_DOC + '/pushallapot/fo'), j = JSON.parse(fsDec_(d.fields.j));
  if (!j || !j.p || !j.at) return 'nincs adat';
  if (Date.now() - new Date(j.at).getTime() > 40 * 60000) return 'régi adat';
  var prev = S.pipe, qm = (j.qm || []).join(',');
  if (prev && prev.at === j.at) return 'nincs új';
  S.pipe = { qm: qm, at: j.at, p: j.p };
  if (!prev || prev.qm !== qm || !prev.p) return 'alapállás';
  var nevek = Object.keys(j.p), n = 0, U = {};
  function em(nev) { if (!(nev in U)) U[nev] = pushEmailNevbol_(nev); return U[nev]; }
  function live(o, keys) { var s = 0; keys.forEach(function (k) { s += +((o || {})[k]) || 0; }); return s; }
  // leadott: az élő hónapok összegének növekedése (hónapok közti átírás nem számít, a lezárt hónap kiesik mindkét oldalon)
  var ev = [];
  nevek.forEach(function (nv) {
    var pp = prev.p[nv]; if (!pp) return;
    var keys = Object.keys(j.p[nv].m || {}), inc = live(j.p[nv].m, keys) - live(pp.m, keys);
    if (inc >= 1) ev.push({ n: nv, v: Math.round(inc) });
  });
  if (ev.length) {
    ev.sort(function (a, b) { return b.v - a.v; });
    team().forEach(function (cim) {
      var mas = ev.filter(function (x) { return em(x.n) !== cim; }); if (!mas.length) return;
      var t, b;
      if (mas.length === 1) { t = '🔥 ' + pushKeresztnev_(mas[0].n, nevek) + ' most leadott +' + mas[0].v + ' ES-t'; b = 'Gratulálj neki – ki lesz a következő? 💪'; }
      else { t = '🔥 Pörög a csapat: ' + mas.length + ' leadás'; b = mas.slice(0, 4).map(function (x) { return pushKeresztnev_(x.n, nevek) + ' +' + x.v; }).join(' · ') + ' ES' + (mas.length > 4 ? ' · és még ' + (mas.length - 4) : ''); }
      n += pushKuld_([cim], 'leadott', t, b, 'negyedev.html', 'leadott');
    });
  }
  // megelőzés: aki eddig nem volt előtted (kevesebb vagy ugyanannyi), most több
  var q = function (o, nv) { return +((o[nv] || {}).q) || 0; };
  nevek.forEach(function (x) {
    var qx = q(j.p, x); if (!(qx > 0) || !prev.p[x]) return;
    var by = nevek.filter(function (y) { return y !== x && prev.p[y] && q(prev.p, y) <= q(prev.p, x) && q(j.p, y) > qx; });
    if (!by.length) return;
    var hely = 1 + nevek.filter(function (y) { return q(j.p, y) > qx; }).length, cim = em(x); if (!cim) return;
    var t = '⚡ ' + (by.length === 1 ? pushKeresztnev_(by[0], nevek) + ' megelőzött!' : by.slice(0, 2).map(function (y) { return pushKeresztnev_(y, nevek); }).join(' és ') + (by.length > 2 ? ' + még ' + (by.length - 2) : '') + ' megelőzött!');
    n += pushKuld_([cim], 'rangsor', t, 'Most a ' + hely + '. vagy a negyedéves rangsorban. Visszaveszed? 😏', 'negyedev.html', 'rangsor');
  });
  return 'leadás ' + ev.length + ', üzenet ' + n;
}

/* --- 2, 4, 5, 6, 7) Leadek --- */
var PUSH_ALLAPOT = {
  'Hívásra vár': '📞 Hívásra vár', 'NVF': '📵 Nem vette fel – újra próbáljuk', 'VH': '🔁 Visszahívás: {nap}', 'Időpont': '📅 Időpont megvan: {nap}',
  'Segítséget igényel': '🆘 Segítség kell: {megj}', 'Ügyfél elállt': '❌ Az ügyfél elállt', 'Aláírásra vár': '✍️ Aláírásra vár',
  'Szerződés kész': '📄 Szerződés kész – számlanyitás folyamatban', '100% Leadva': '✅ 100% leadva! Indul az utókövetés'
};
function pushLeadSorok_() {
  var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + LEAD_SS_ID + '/export?mimeType=text%2Fcsv', { headers: fsAuth_(), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Leadek export: ' + r.getResponseCode() + ' ' + r.getContentText().substring(0, 150));
  var v = Utilities.parseCsv(r.getContentText()); if (!v.length) return [];
  var fej = v[0].map(function (x) { return String(x).trim(); });
  return v.slice(1).map(function (row) { var o = {}; fej.forEach(function (k, i) { o[k] = row[i] == null ? '' : String(row[i]); }); if (!o.allapot) { o.allapot = 'Hívásra vár'; o.allapotValtas = o.datum; } return o; })
    .filter(function (o) { return o.id; });
}
function pushLeadAdo_(o) { return pushEmailNevbol_(o.adoNev) || String(o.adoEmail || '').toLowerCase(); }
function pushLeadek_(S, ora) {
  var sorok = pushLeadSorok_(), elso = !S.ld, L = S.ld || {}, n = 0, most = Date.now(), ma = pushMa_();
  var UK = pushUkOlvas_();
  sorok.forEach(function (o) {
    var x = L[o.id], spec = pushEmailNevbol_(o.specialista), ado = pushLeadAdo_(o);
    var ugy = pushClip_(o.ugyfel, 40), tip = o.tipus + (o.termek ? ' · ' + o.termek : '');
    var kesz = o.allapot === '100% Leadva' && o.tipus === 'Bankszámla' && pushUkAll_(o, UK[o.id] || {}).kesz;
    var bukott = o.allapot === '100% Leadva' && o.tipus === 'Bankszámla' && pushUkAll_(o, UK[o.id] || {}).bukott;
    if (!x) {
      L[o.id] = { a: o.allapot, s: o.specialista, h48: elso ? 1 : 0, k: kesz ? 1 : 0, b: bukott ? 1 : 0 };
      if (elso) return;
      if (spec && spec !== ado) n += pushKuld_([spec], 'lead_uj', '📥 Új lead: ' + ugy, pushClip_(o.adoNev, 30) + ' küldte · ' + tip + ' – csörgesd meg minél előbb! 📞', 'leadek.html', 'lead_uj');
      if (HIBA_TO !== spec && HIBA_TO !== ado && HIBA_TO !== String(o.adoEmail).toLowerCase()) n += pushKuld_([HIBA_TO], 'lead_uj', '📥 Új lead: ' + ugy, pushClip_(o.adoNev, 30) + ' → ' + (o.specialista || 'specialista még nincs') + ' · ' + tip, 'leadek.html', 'lead_uj');
      return;
    }
    if (x.s !== o.specialista) {
      x.s = o.specialista;
      if (spec && spec !== ado) n += pushKuld_([spec], 'lead_uj', '📥 Új lead: ' + ugy, pushClip_(o.adoNev, 30) + ' leadje hozzád került · ' + tip + ' – hívd fel! 📞', 'leadek.html', 'lead_uj');
    }
    if (x.a !== o.allapot) {
      x.a = o.allapot;
      var sz = (PUSH_ALLAPOT[o.allapot] || o.allapot).replace('{nap}', o.allapotNap || '').replace('{megj}', pushClip_(o.allapotMegj, 60));
      if (ado && ado !== spec) n += pushKuld_([ado], 'lead_allapot', 'Leadod: ' + ugy, sz + (o.specialista ? ' · ' + pushKeresztnev_(o.specialista) : ''), 'leadek.html', 'lead_allapot');
      // gond: a specialista és a leadet adó felettese is megtudja
      if (o.allapot === 'Ügyfél elállt') n += pushFelettesGond_([spec, ado], 'egy leadnél elállt az ügyfél', 'leadek.html', 'gond_elallt_' + o.id);
      if (o.allapot === 'Segítséget igényel') n += pushFelettesGond_([spec, ado], 'egy lead segítséget igényel', 'leadek.html', 'gond_segit_' + o.id);
    }
    // gond: a számla feltételei már nem teljesíthetők (elveszett ES). A régi állapotnál (nincs x.b) csak alapállás, nem küld.
    if (x.b === undefined) x.b = bukott ? 1 : 0;
    else if (bukott && !x.b) { x.b = 1; n += pushFelettesGond_([spec, ado], 'egy számla feltételei nem teljesültek, elveszett az egység', 'leadek.html#utokovetes', 'gond_es_' + o.id); }
    // 6) 48 órája nincs felhívva (még mindig Hívásra vár)
    if (!x.h48 && o.allapot === 'Hívásra vár' && o.specialista) {
      var t0 = null; try { t0 = Utilities.parseDate(String(o.allapotValtas || o.datum).trim(), PUSH_TZ, 'yyyy-MM-dd HH:mm').getTime(); } catch (e) {}
      if (t0 && most - t0 >= 48 * 3600000) { x.h48 = 1; if (spec) { n += pushKuld_([spec], 'hivas48', '⏰ 48 órája vár: ' + ugy, 'Még nincs felhívva (' + pushClip_(o.adoNev, 30) + ' leadje). Csörgesd meg most! 📞', 'leadek.html', 'hivas48'); n += pushFelettesGond_([spec], '48 órája hívásra vár egy lead', 'leadek.html', 'gond_48_' + o.id); } }
    }
    if (o.allapot !== 'Hívásra vár') x.h48 = 1;
    // 5) jutalék jár: a számla teljesült (az Utókövetés „Teljesítette ✓” állapota)
    if (kesz && !x.k) { x.k = 1; if (ado) n += pushKuld_([ado], 'jutalek', '💸 Jutalék jár!', ugy + ' számlája teljesült (' + (o.termek || 'bankszámla') + '). Szép munka! 🎉', 'leadek.html', 'jutalek'); }
  });
  S.ld = L;
  // 7) reggeli utókövetés: specialistánként az esedékes ügyfelek (ugyanaz, mint a piros kártyák)
  if (ora >= 8 && ora < 20 && S.ukNap !== ma) {
    S.ukNap = ma;
    var per = {};
    sorok.forEach(function (o) {
      if (o.allapot !== '100% Leadva' || o.tipus !== 'Bankszámla' || !pushUkDue_(o, UK[o.id] || {})) return;
      var sp = pushEmailNevbol_(o.specialista); if (sp) (per[sp] = per[sp] || []).push(pushClip_(o.ugyfel, 30));
    });
    Object.keys(per).forEach(function (sp) {
      var l = per[sp];
      n += pushKuld_([sp], 'utokovetes', '📞 Utókövetés: ' + l.length + ' ügyfél vár', l.slice(0, 3).join(' · ') + (l.length > 3 ? ' · +' + (l.length - 3) : '') + ' – nézd meg, megjött-e a jóváírás.', 'leadek.html#utokovetes', 'utokovetes');
      n += pushFelettesGond_([sp], l.length + ' ügyfélnél esedékes az utókövetés', 'leadek.html#utokovetes', 'gond_uk_' + sp);
    });
  }
  return (elso ? 'alapállás, ' : '') + sorok.length + ' lead, üzenet ' + n;
}
/* Utókövetés – a leadek.html BANKF / honapok / ukAll / ukDue másolata (a feltételek változásakor itt is frissíteni). */
var PUSH_BANKF = {
  'CIB Eco': { ho: 5, kell: 3 }, 'Erste Privilégium': { ho: 6, kell: 3, nap: 14, extra: ['Bankkártya digitalizálva (George App)'] },
  'Raiffeisen Aktív': { ho: 3, kell: 3, elso: 19 }, 'Raiffeisen Prémium': { ho: 3, kell: 3, elso: 19 }, 'Raiffeisen Prémium Plus': { ho: 3, kell: 3, elso: 19 },
  'Unicredit - Partner Aktív 0': { ho: 3, kell: 2, extra: ['Bankkártya aktiválva', 'Mobil App aktiválva'] },
  'Unicredit Partner Prestige': { ho: 3, kell: 2, extra: ['Bankkártya aktiválva', 'Mobil App aktiválva'] }
};
function pushUkOlvas_() {
  var out = {}, tok = '';
  do {
    var j = fsReq_(FS_DOC + '/perf/' + FS_ID + '/lead_uk?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
    (j.documents || []).forEach(function (d) { var o = {}; Object.keys(d.fields || {}).forEach(function (k) { o[k] = fsDec_(d.fields[k]); }); out[d.name.split('/').pop()] = o; });
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
function pushUkAll_(r, u) {
  var F = PUSH_BANKF[r.termek] || { ho: 3, kell: 3 }, h = u.h || {}, t = pushMa_(), got = 0, und = 0, esed = null;
  var p = String(u.nyit || String(r.allapotValtas || r.datum || '').slice(0, 10) || t).split('-'), y = +p[0], m = +p[1] - 1;
  for (var i = 1; i <= F.ho; i++) {
    var d = new Date(y, m + i, 1), yy = d.getFullYear(), mm = d.getMonth(), last = new Date(yy, mm + 1, 0).getDate(), k = yy + '-' + ('0' + (mm + 1)).slice(-2);
    var vege = F.nap ? k + '-' + ('0' + F.nap).slice(-2) : k + '-' + ('0' + last).slice(-2), hat = i === 1 && F.elso ? k + '-' + ('0' + F.elso).slice(-2) : vege, v = h[k];
    if (v && v !== 'no') got++; else if (!v) { und++; if (!esed && hat < t) esed = k; }
  }
  var exOk = (F.extra || []).every(function (x) { return (u.f || {})[x]; }), jov = got >= F.kell, bukott = !jov && got + und < F.kell;
  return { kesz: jov && exOk, bukott: bukott, esed: jov || bukott ? null : esed };
}
function pushUkDue_(r, u) { var a = pushUkAll_(r, u); if (a.kesz || a.bukott) return false; return !!a.esed || !!(u.hivas && String(u.hivas) <= pushMa_()); }

/* --- 8) Esemény-emlékeztető: 7 és 1 nappal előtte, 9 órakor, mindenkinek --- */
var PUSH_HONAP = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
var PUSH_HONAPI = ['januári', 'februári', 'márciusi', 'áprilisi', 'májusi', 'júniusi', 'júliusi', 'augusztusi', 'szeptemberi', 'októberi', 'novemberi', 'decemberi'];
var PUSH_ZNAP = { '2026-11': 4 };   // mint az index.html ZNAP-ja
var PUSH_CAL = [/^power\s*day/i, /^start$/i, /^csapatmeeting/i];   // mint a fő szkript CAL_MATCH-e
function pushEsemenyLista_() {
  var out = [];
  // a) az index.html kézzel szerkesztett EVENTS listája
  try {
    var h = UrlFetchApp.fetch('https://csikoscsapat.hu/index.html?_=' + Date.now(), { muteHttpExceptions: true }).getContentText();
    var blk = (h.split('var EVENTS = [')[1] || '').split('\n  ];')[0], re = /date:\s*new Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})[^)]*\)[^\n]*?title:\s*"([^"]+)",\s*dateText:\s*"([^"]+)"/g, mt;
    while ((mt = re.exec(blk))) out.push({ d: mt[1] + '-' + ('0' + (+mt[2] + 1)).slice(-2) + '-' + ('0' + mt[3]).slice(-2), t: mt[4], x: mt[5] });
  } catch (e) {}
  // b) az alapnaptár (Power Day, START, Csapatmeeting) – mint a fő szkript calendar_()
  try {
    var now = new Date(), end = new Date(now.getTime() + 10 * 864e5), napok = {};
    CalendarApp.getDefaultCalendar().getEvents(now, end).forEach(function (e) {
      var t = e.getTitle().trim(); if (!PUSH_CAL.some(function (r) { return r.test(t); })) return;
      var k = Utilities.formatDate(e.getStartTime(), PUSH_TZ, 'yyyy-MM-dd'), tm = e.isAllDayEvent() ? '' : Utilities.formatDate(e.getStartTime(), PUSH_TZ, 'HH:mm');
      var x = napok[k] || (napok[k] = { t: [], tm: [] }), nm = /^start$/i.test(t) ? 'START' : /^csapatmeeting/i.test(t) ? 'Csapatmeeting' : t;
      if (x.t.indexOf(nm) < 0) x.t.push(nm); if (tm && x.tm.indexOf(tm) < 0) x.tm.push(tm);
    });
    Object.keys(napok).forEach(function (k) { var p = k.split('-').map(Number), x = napok[k]; x.tm.sort(); out.push({ d: k, t: x.t.join(' + '), x: p[0] + '. ' + PUSH_HONAP[p[1] - 1] + ' ' + p[2] + '.' + (x.tm.length ? ' · ' + x.tm.join(' / ') : '') }); });
  } catch (e) {}
  // c) zárások: a következő hónap első keddje (kivétel: PUSH_ZNAP)
  var y0 = new Date().getFullYear();
  for (var y = y0; y <= y0 + 1; y++) for (var m = 0; m < 12; m++) {
    var d0 = new Date(y, m, 1), k = y + '-' + ('0' + (m + 1)).slice(-2), nap = PUSH_ZNAP[k] || 1 + ((2 - d0.getDay() + 7) % 7), pm = (m + 11) % 12;
    out.push({ d: k + '-' + ('0' + nap).slice(-2), t: PUSH_HONAPI[pm].charAt(0).toUpperCase() + PUSH_HONAPI[pm].slice(1) + ' zárás' + (pm % 3 === 2 ? ' (negyedéves!)' : ''), x: y + '. ' + PUSH_HONAP[m] + ' ' + nap + '.', z: 1 });
  }
  return out;
}
function pushEsemenyek_(team) {
  var ma = new Date(), plusz = function (n) { return pushMa_(new Date(ma.getTime() + n * 864e5)); }, d1 = plusz(1), d7 = plusz(7), n = 0, seen = {};
  pushEsemenyLista_().forEach(function (e) {
    if (e.d !== d1 && e.d !== d7) return;
    var k = e.d + '|' + e.t; if (seen[k]) return; seen[k] = 1;
    var holnap = e.d === d1, t, b;
    if (e.z) { t = holnap ? '⏳ Holnap zárás!' : '⏳ Egy hét a zárásig'; b = e.t + ': ' + e.x + (holnap ? ' Ami kész, add le még ma! 💪' : ' Most hajrázz! 🚀'); }
    else { t = (holnap ? '📅 Holnap: ' : '🗓️ Egy hét múlva: ') + e.t; b = e.x + (holnap ? ' – ott találkozunk! 🙌' : ' – írd be a naptáradba!'); }
    n += pushKuld_(team, 'esemeny', t, b, 'index.html', 'esemeny');
  });
  return n;
}

/* ===== Beállítás, tesztek ===== */
function ertesitesBeallitas() {
  ScriptApp.getProjectTriggers().forEach(function (t) { var f = t.getHandlerFunction(); if (f === 'feladatErtesites' || f === 'pushFigyelo') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('feladatErtesites').timeBased().everyDays(1).atHour(7).inTimezone('Europe/Budapest').create();
  ScriptApp.newTrigger('pushFigyelo').timeBased().everyMinutes(5).create();
  Logger.log('Reggeli feladat-értesítés (7–8 óra) és 5 perces figyelő beállítva.');
}
// Minden értesítéstípus egy mintája a tulajdonosnak (a szerkesztőből futtatva).
function pushMinta() {
  var m = [
    ['leadott', '🔥 Anna most leadott +120 ES-t', 'Gratulálj neki – ki lesz a következő? 💪', 'negyedev.html'],
    ['rangsor', '⚡ Kitti megelőzött!', 'Most a 4. vagy a negyedéves rangsorban. Visszaveszed? 😏', 'negyedev.html'],
    ['lead_uj', '📥 Új lead: Minta Péter', 'Szilvia küldte · Bankszámla · CIB Eco – csörgesd meg minél előbb! 📞', 'leadek.html'],
    ['lead_allapot', 'Leadod: Minta Péter', '📄 Szerződés kész – számlanyitás folyamatban · Anna', 'leadek.html'],
    ['jutalek', '💸 Jutalék jár!', 'Minta Péter számlája teljesült (CIB Eco). Szép munka! 🎉', 'leadek.html'],
    ['hivas48', '⏰ 48 órája vár: Minta Péter', 'Még nincs felhívva (Szilvia leadje). Csörgesd meg most! 📞', 'leadek.html'],
    ['utokovetes', '📞 Utókövetés: 3 ügyfél vár', 'Minta Péter · Teszt Kata · Próba Béla – nézd meg, megjött-e a jóváírás.', 'leadek.html#utokovetes'],
    ['esemeny', '📅 Holnap: Csapatmeeting + START', '2027. január 8. · 18:00 – ott találkozunk! 🙌', 'index.html']
  ], n = 0;
  m.forEach(function (x) { n += pushKuld_([HIBA_TO], x[0], x[1], x[2], x[3], x[0]); Utilities.sleep(400); });
  Logger.log('Minta-értesítések: ' + m.length + ' db, kiküldve ' + n + ' eszközre.');
}
// Név → e-mail térkép ellenőrzése: a Pipeline-lapok, a lead adók és a specialisták nevei; a hiányzók a napló végén.
function pushNevTerkep() {
  var nevek = {}, hiany = [];
  try { var j = JSON.parse(fsDec_(fsReq_(FS_DOC + '/pushallapot/fo').fields.j)); Object.keys(j.p || {}).forEach(function (n) { nevek[n] = 'pipeline'; }); } catch (e) { Logger.log('pipeline: ' + e); }
  try { pushLeadSorok_().forEach(function (o) { if (o.adoNev) nevek[o.adoNev] = (nevek[o.adoNev] ? nevek[o.adoNev] + '+' : '') + 'lead adó'; if (o.specialista) nevek[o.specialista] = 'specialista'; }); } catch (e) { Logger.log('leadek: ' + e); }
  Object.keys(nevek).sort().forEach(function (n) { var e = pushEmailNevbol_(n); Logger.log(n + ' (' + nevek[n] + ') → ' + (e || 'NINCS')); if (!e) hiany.push(n); });
  Logger.log('HIÁNYZÓ: ' + (hiany.join(', ') || '–'));
}
