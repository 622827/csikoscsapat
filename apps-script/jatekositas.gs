/* ===== JÁTÉKOSÍTÁS – 2/2: A MOTOR (az Iroda kassza háttér, AKfycbyeBU…, Kód.gs-ének végére – az ertesitesek.gs mellé) =====
   NINCS ÉLESÍTVE. Telepítés és élesítés lépésről lépésre: docs/JATEKOSITAS.md.

   Egyetlen időzítő: jatekFigyelo (15 percenként). Minden futáskor:
     1) beolvassa a fő szkript exportját (Firestore pushallapot/jatek_sorok, lásd jatekositas-fo.gs) és a saját állapotát (jatekallapot/fo);
     2) soronként összeveti: ha egy sor most lett 100% Leadva / Elszámolt → esemény (+ES); ha 100%-ból visszaesett (pl. elállt) → esemény (−ES).
        A törölt sor nem esemény (a régi szerződések törlése nem vesz el semmit). Az első futás csak alapállást rögzít (nincs esemény).
     3) Leadek (Leadek táblázat + Utókövetés): ajánlások, teljesült számlák, határidőre rögzített jóváírás-ellenőrzések;
     4) gratulációk (jatek_kudos) összesítése;
     5) heti sorozat, jelvények, egyéni rekordok, heti kihívás (Csikós vs Farkas, fejenként) számolása;
     6) kiírja, amit az oldalak olvasnak: jatek/<email> (profil), jatek_kozos/kihivas, jatek_kozos/feed;
     7) hétfőn 7:15 után: heti összefoglaló mindenkinek (jatek/<email>/heti/<ÉÉÉÉ-Www>) + értesítés „Megjött a heti összefoglalód 🎉”;
     8) negyedévváltás után (36 óra múlva, hogy a Havi zárás befagyassza a hónapot): negyedéves Wrapped (jatek/<email>/negyedev/<ÉÉÉÉ-Qn>).
   Csak a 100% Leadva / Elszámolt számít (nem a beírt, de le nem adott üzlet). A jelvény és a rekord csak 6 óra múlva, és csak akkor ér,
   ha a sor még mindig kész (a gyorsan visszaírt státusz nem hoz jelvényt).

   KAPCSOLÓ – Firestore config/jatek:
     { aktiv: false }  → előnézet: a motor számol és kiír (a tulajdonos ?jatek=1-gyel megnézheti), értesítést CSAK a tulajdonos (HIBA_TO) kap.
     { aktiv: true }   → éles: mindenki látja az oldalakat, és értesítést kap (a saját beállításai és a napi/heti korlát szerint).
     { fut: false }    → vészfék: a motor semmit nem csinál.
     További mezők (nem kötelező): vallalas (11000), cel (12500), kihivas ("es"|"reszvetel"|"db"|"szamla"|"ajanlas" – a heti kihívás kézi megadása),
     max_nap (2), max_het (3) – játékos értesítés személyenként naponta / hetente.
   A Pipeline táblázatba ez a kód SOHA nem ír (a fő szkript exportja is csak olvas).

   Függ (az Iroda Kód.gs-ében / az ertesitesek.gs-ben már megvan): FS_DOC, FS_ID, HIBA_TO, fsAuth_, PUSH_TZ, pushNorm_, pushKuld_, pushEmailNevbol_,
   pushUsers_, pushKeresztnev_, pushLeadSorok_, pushLeadAdo_, pushUkOlvas_, pushUkAll_, pushUkDue_, PUSH_BANKF, pushEsemenyLista_.
   Hatókör: a projektben meglévő datastore + firebase.messaging + drive (új engedély nem kell). */

var JT_VER = 1;
var JT_CSK = ['csikos mate', 'toth oszkar', 'szilagyi gyongyi', 'gulyas anna'];   // a Csikós csapat (mint a negyedev.html CSK_MEMBERS); mindenki más: Farkas csapat
var JT_NO_PUSH = ['sznyt alex', 'urban gergo'];   // csak az értesítésekből kimaradnak (mint a fő szkript nqPushAllapot_-ja); a számokban benne vannak
var JT_KIZAR = [];   // a játékosításból teljesen kimaradók (lap neve, ékezet nélkül, kisbetűvel) – most senki
var JT_HOLD_ORA = 6;        // ennyi óra után ér a jelvény/rekord (ha a sor még mindig kész)
var JT_REKORD_MIN_HET = 4;  // a „legjobb heted” rekord csak ennyi hét adat után számít
var JT_KUDOS_NAP_MAX = 30;  // egy ember naponta legfeljebb ennyi gratulációt adhat (a többit nem számoljuk)
var JT_FEED_N = 40, JT_FEED_NAP = 10;
var JT_AKTIV_HET = 4;       // a kihívásban az számít aktív főnek, akinek a negyedévben vagy az utóbbi 4 hétben volt kész egysége
var JT_KAT = { szamla: 'bankszámla', hitel: 'hitel', megtak: 'megtakarítás', biztos: 'biztosítás', egyeb: 'egyéb' };
var JT_KIH = {
  es: { cim: 'Fejenkénti ES', leiras: 'Melyik csapat hoz több egységet fejenként? Minden 100% Leadva és Elszámolt számít.', egys: 'ES/fő' },
  reszvetel: { cim: 'Mindenki lead!', leiras: 'Melyik csapatban ad le többen legalább egy egységet a héten? Az arány számít.', egys: '%' },
  db: { cim: 'Leadás-roham', leiras: 'Melyik csapat ad le több szerződést fejenként? A darab számít, nem a méret.', egys: 'db/fő' },
  szamla: { cim: 'Számlanyitás-hét', leiras: 'Melyik csapat ad le több bankszámlát fejenként a Pipeline-ban?', egys: 'db/fő' },
  ajanlas: { cim: 'Ajánlás-hét', leiras: 'Melyik csapat ad több leadet fejenként a Leadek oldalon?', egys: 'db/fő' }
};
var JT_KIH_SOR = ['es', 'reszvetel', 'db', 'szamla', 'ajanlas'];
// Jelvények: azonosító → [név, cél (a haladás végpontja)]. A leírás és a rajz az oldalon (jatek.js JT_JELVENYEK) van.
var JT_JEL = {
  elso_ver: ['Első vér', 1], szazas: ['Százas', 100], hattrick2: ['Hattrick²', 6], lovag: ['Kerekasztal lovagja', 13],
  hitelkiraly: ['Hitelkirály', 50], szamlagyar: ['Számlagyár', 3], ajanlogep: ['Ajánlógép', 5], utokoveto: ['Utókövető', 10],
  reneszansz: ['Reneszánsz', 3], ezres: ['Ezres klub', 1000], farkasfalka: ['Farkasfalka', 1]
};

/* ---------- Idő (Budapest) ---------- */
function jtNap_(d) { return Utilities.formatDate(d || new Date(), PUSH_TZ, 'yyyy-MM-dd'); }
function jtOraPerc_(d) { var s = Utilities.formatDate(d || new Date(), PUSH_TZ, 'H:m:u').split(':'); return { o: +s[0], p: +s[1], hn: +s[2] }; }   // hn: 1 = hétfő … 7 = vasárnap
function jtUtc_(nap) { var p = nap.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }
function jtNapStr_(ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
function jtHetNap_(nap) {   // ISO hét: 'ÉÉÉÉ-Www'
  var t = jtUtc_(nap), dw = (new Date(t).getUTCDay() + 6) % 7, csut = t + (3 - dw) * 864e5, y = new Date(csut).getUTCFullYear();
  var jan4 = Date.UTC(y, 0, 4), h1 = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 864e5, n = 1 + Math.round((t - dw * 864e5 - h1) / (7 * 864e5));
  return y + '-W' + ('0' + n).slice(-2);
}
function jtHet_(d) { return jtHetNap_(jtNap_(d)); }
function jtHetTol_(w) {   // a hét hétfője 'ÉÉÉÉ-HH-NN'
  var y = +w.slice(0, 4), n = +w.slice(6), jan4 = Date.UTC(y, 0, 4), h1 = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 864e5;
  return jtNapStr_(h1 + (n - 1) * 7 * 864e5);
}
function jtHetIg_(w) { return jtNapStr_(jtUtc_(jtHetTol_(w)) + 6 * 864e5); }
function jtHetLep_(w, k) { return jtHetNap_(jtNapStr_(jtUtc_(jtHetTol_(w)) + k * 7 * 864e5)); }
// Termelési hónap (ÉÉÉÉHH) egy napra – a havi-zaras.gs termelesiHonap_ szabálya: az első kedd utáni pénteken vált.
function jtTermHo_(nap) {
  var p = nap.split('-').map(Number), y = p[0], m = p[1] - 1, d0 = new Date(Date.UTC(y, m, 1)), dw = d0.getUTCDay();
  var kedd = (2 - (dw === 0 ? 7 : dw) + 7) % 7, valt = 1 + kedd + 3;
  if (p[2] >= valt) return y * 100 + m + 1;
  return m === 0 ? (y - 1) * 100 + 12 : y * 100 + m;
}
function jtNegyed_(ho) { var y = Math.floor(ho / 100), m = ho % 100; return y + '-Q' + (Math.floor((m - 1) / 3) + 1); }
function jtHetNegyed_(w) { return jtNegyed_(jtTermHo_(jtHetTol_(w))); }
function jtKor_(at, now) { return (now.getTime() - new Date(at).getTime()) / 3600000; }

/* ---------- Firestore REST (saját kódoló, hogy ne függjünk az fsEnc_ részleteitől) ---------- */
function jtEnc_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return isFinite(v) && Math.floor(v) === v && Math.abs(v) < 9e15 ? { integerValue: String(v) } : { doubleValue: isFinite(v) ? v : 0 };
  if (typeof v === 'string') return { stringValue: v };
  if (Object.prototype.toString.call(v) === '[object Array]') return { arrayValue: { values: v.map(jtEnc_) } };
  var f = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) f[k] = jtEnc_(v[k]); }); return { mapValue: { fields: f } };
}
function jtDec_(x) {
  if (!x) return null;
  if ('stringValue' in x) return x.stringValue; if ('integerValue' in x) return Number(x.integerValue); if ('doubleValue' in x) return Number(x.doubleValue);
  if ('booleanValue' in x) return x.booleanValue; if ('nullValue' in x) return null; if ('timestampValue' in x) return x.timestampValue;
  if ('arrayValue' in x) return (x.arrayValue.values || []).map(jtDec_);
  if ('mapValue' in x) { var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = jtDec_(f[k]); }); return o; }
  return null;
}
function jtUrl_(path) { return FS_DOC + '/' + path.split('/').map(encodeURIComponent).join('/'); }
function jtOlvas_(path) {
  var r = UrlFetchApp.fetch(jtUrl_(path), { headers: fsAuth_(), muteHttpExceptions: true });
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error('Olvasás ' + path + ': ' + r.getResponseCode() + ' ' + r.getContentText().substring(0, 150));
  var d = JSON.parse(r.getContentText()), o = {}; Object.keys(d.fields || {}).forEach(function (k) { o[k] = jtDec_(d.fields[k]); }); return o;
}
function jtIr_(path, obj) {   // a teljes dokumentumot felülírja
  var f = {}; Object.keys(obj).forEach(function (k) { if (obj[k] !== undefined) f[k] = jtEnc_(obj[k]); });
  var r = UrlFetchApp.fetch(jtUrl_(path), { method: 'patch', contentType: 'application/json', headers: fsAuth_(), payload: JSON.stringify({ fields: f }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Írás ' + path + ': ' + r.getResponseCode() + ' ' + r.getContentText().substring(0, 200));
}
function jtJson_(path) { var d = jtOlvas_(path); return d && d.j ? JSON.parse(d.j) : null; }
function jtHash_(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

/* ---------- Beállítás (config/jatek, 2 percig tárolva) ---------- */
function jtCfg_() {
  var c = CacheService.getScriptCache(), h = c.get('jt_cfg'); if (h) return JSON.parse(h);
  var d = {}; try { d = jtOlvas_('config/jatek') || {}; } catch (e) { d = {}; }
  var o = { aktiv: d.aktiv === true, fut: d.fut !== false, vallalas: +d.vallalas || 11000, cel: +d.cel || 12500, kihivas: JT_KIH[d.kihivas] ? d.kihivas : '',
    max_nap: +d.max_nap || 2, max_het: +d.max_het || 3 };
  c.put('jt_cfg', JSON.stringify(o), 120); return o;
}

/* ---------- Segédek ---------- */
function jtSzem_(S, lap) {
  var p = S.p[lap];
  if (!p) p = S.p[lap] = { het: {}, sor: { cur: 0, best: 0, jegy: { q: '', used: '' }, hist: [] }, jel: {}, rek: {}, kud: { ossz: 0, het: {}, f: [], nap: '' }, push: { nap: {}, het: {} }, uk: 0, ajan: 0, szgy: {}, ldh: {}, qa: {} };
  return p;
}
function jtHetAdat_(p, w) { return p.het[w] || (p.het[w] = { es: 0, db: 0, l: 0, e: 0, neg: 0, kat: {}, max: 0 }); }
function jtKesz_(st) { return st === 'L' || st === 'E'; }
function jtCsapat_(lap) { return JT_CSK.indexOf(pushNorm_(lap)) > -1 ? 'csikos' : 'farkas'; }
function jtKn_(lap, mind) { return pushKeresztnev_(lap, mind); }
function jtQa_(p, q) { return p.qa[q] || (p.qa[q] = { kud: 0, uz: 0, uzk: '', jel: [], hetek: 0, best: 0 }); }
function jtR1_(x) { return Math.round(x * 10) / 10; }

/* ---------- 2) Sorok összevetése → események ---------- */
function jtDiff_(S, src, now) {
  var ev = [], at = now.toISOString(), w = jtHet_(now), alap = !S.sorok;
  if (alap) S.sorok = {};
  Object.keys(src.lapok).forEach(function (lap) {
    if (JT_KIZAR.indexOf(pushNorm_(lap)) > -1) return;
    var L = src.lapok[lap], uj = {}, regi = S.sorok[lap], ujLap = !regi;
    L.r.forEach(function (r) { uj[r[0]] = [r[2], r[1], r[3], r[4], r[5]]; });   // kulcs → [állapot, ES, hónap, termékkör, sorszám]
    S.sorok[lap] = uj;
    if (alap || ujLap) return;   // alapállás: nincs esemény
    var regiMarad = {}, ujMarad = {};
    Object.keys(regi).forEach(function (k) { if (!uj[k]) regiMarad[k] = regi[k]; });
    Object.keys(uj).forEach(function (k) { if (!regi[k]) ujMarad[k] = uj[k]; });
    // párosítás: a szerkesztett sor (más lett egy cellája) új kulcsot kap – a legközelebbi sorszámú eltűnt sorral párosítjuk (legfeljebb 3 sor eltérés)
    var par = {};
    Object.keys(ujMarad).forEach(function (k) {
      var u = ujMarad[k], best = null, bd = 4;
      Object.keys(regiMarad).forEach(function (rk) { var d = Math.abs(regiMarad[rk][4] - u[4]); if (d < bd) { bd = d; best = rk; } });
      if (best) { par[k] = regiMarad[best]; delete regiMarad[best]; }
    });
    function esem(k, u, elojel) {
      ev.push({ id: jtHash_(lap + '|' + k + '|' + at + '|' + elojel), lap: lap, key: k, es: elojel * u[1], kat: u[3], st: u[0], ho: u[2], at: at, w: w });
    }
    Object.keys(uj).forEach(function (k) {
      var u = uj[k], o = regi[k] || par[k];
      if (!o) { if (jtKesz_(u[0])) esem(k, u, 1); return; }   // új sor, rögtön kész
      if (!jtKesz_(o[0]) && jtKesz_(u[0])) esem(k, u, 1);
      else if (jtKesz_(o[0]) && !jtKesz_(u[0])) esem(k, o, -1);   // visszaesett (pl. elállt)
    });
  });
  // eltűnt lapok: maradnak az állapotban (a lap rejtése/átnevezése nem esemény)
  return { ev: ev, alap: alap };
}
// Igaz, ha a sor még mindig kész (a jelvény/rekord csak így ér)
function jtMegKesz_(S, e) { var l = S.sorok[e.lap]; return !!(l && l[e.key] && jtKesz_(l[e.key][0])); }

/* ---------- Negyedéves szám (mint a negyedev.html: lezárt hónap befagyasztva + élő hónapok kész sorai) ---------- */
function jtNegyedSzamok_(S, src) {
  var QM = (src.qm || []).map(Number), closed = {}, out = {};
  var nevLap = {}; Object.keys(src.lapok).forEach(function (lap) { nevLap[pushNorm_(lap)] = lap; nevLap[pushNorm_(src.lapok[lap].n)] = lap; });
  nevLap['vas marietta'] = nevLap['vas marietta'] || nevLap['vas marcsi'];
  (src.closed || []).forEach(function (r) { var m = +r.m, lap = nevLap[pushNorm_(r.name)]; if (!lap) return; (closed[m] = closed[m] || {})[lap] = (+r.lead || 0) + (+r.el || 0); });
  Object.keys(S.sorok).forEach(function (lap) {
    if (!src.lapok[lap]) return;
    var q = 0, mh = {};
    QM.forEach(function (m) {
      if (closed[m]) { q += closed[m][lap] || 0; mh[m] = closed[m][lap] || 0; return; }
      var s = 0, rows = S.sorok[lap]; Object.keys(rows).forEach(function (k) { var u = rows[k]; if (+u[2] === m && jtKesz_(u[0])) s += u[1]; });
      q += s; mh[m] = s;
    });
    out[lap] = { q: jtR1_(q), mh: mh };
  });
  return { p: out, closed: closed, QM: QM };
}
// Havi történet (rekordhoz): lezárt hónapok a Havi zárásból + az élő hónap a sorokból
function jtHonapok_(S, src, lap, NQ) {
  var o = {}, nevek = [pushNorm_(lap), pushNorm_((src.lapok[lap] || {}).n || '')];
  if (nevek[0] === 'vas marcsi') nevek.push('vas marietta');
  (src.closed || []).forEach(function (r) { if (nevek.indexOf(pushNorm_(r.name)) > -1) o[+r.m] = (+r.lead || 0) + (+r.el || 0); });
  var tm = +src.tm, rows = S.sorok[lap] || {}, s = 0;
  if (tm && !(tm in o)) { Object.keys(rows).forEach(function (k) { var u = rows[k]; if (+u[2] === tm && jtKesz_(u[0])) s += u[1]; }); o[tm] = jtR1_(s); }
  return o;
}

/* ---------- 3) Leadek: ajánlás, teljesült számla, határidőre rögzített ellenőrzés ---------- */
function jtUkHatar_(o, u) {   // a pushUkAll_ hónaponkénti határideje: { 'ÉÉÉÉ-HH': 'ÉÉÉÉ-HH-NN' }
  var F = PUSH_BANKF[o.termek] || { ho: 3, kell: 3 }, out = {}, t = jtNap_();
  var p = String(u.nyit || String(o.allapotValtas || o.datum || '').slice(0, 10) || t).split('-'), y = +p[0], m = +p[1] - 1;
  for (var i = 1; i <= F.ho; i++) {
    var d = new Date(Date.UTC(y, m + i, 1)), yy = d.getUTCFullYear(), mm = d.getUTCMonth(), last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate(), k = yy + '-' + ('0' + (mm + 1)).slice(-2);
    var vege = F.nap ? k + '-' + ('0' + F.nap).slice(-2) : k + '-' + ('0' + last).slice(-2);
    out[k] = i === 1 && F.elso ? k + '-' + ('0' + F.elso).slice(-2) : vege;
  }
  return out;
}
function jtLeadek_(S, now, emLap) {
  var sorok = pushLeadSorok_(), UK = pushUkOlvas_(), alap = !S.ld, LD = S.ld || {}, ma = jtNap_(now), w = jtHet_(now), uzenet = [];
  S.ld = LD;
  function lapOf(em) { return em ? emLap[String(em).toLowerCase()] || '' : ''; }
  sorok.forEach(function (o) {
    var x = LD[o.id], u = UK[o.id] || {}, ado = lapOf(pushLeadAdo_(o)), spec = lapOf(pushEmailNevbol_(o.specialista));
    if (!x) {
      x = LD[o.id] = { a: o.allapot, c: 0, k: 0, h: {} };
      // új lead a héten (ajánlás-kihívás, heti összefoglaló) – az alapállásnál nem
      var dw = o.datum ? jtHetNap_(String(o.datum).slice(0, 10)) : '';
      if (!alap && ado && dw === w) { var lh = jtSzem_(S, ado).ldh[w] || (jtSzem_(S, ado).ldh[w] = { a: 0, t: {}, c: 0, k: 0 }); lh.a++; lh.t[o.tipus || 'Egyéb'] = (lh.t[o.tipus || 'Egyéb'] || 0) + 1; }
      if (alap) { x.c = o.allapot === '100% Leadva' ? 1 : 0; Object.keys(u.h || {}).forEach(function (k) { x.h[k] = 1; }); x.k = o.tipus === 'Bankszámla' && o.allapot === '100% Leadva' && pushUkAll_(o, u).kesz ? 1 : 0;
        if (x.c && ado) jtSzem_(S, ado).ajan++; return; }
    }
    // Ajánlógép: a lead-adó leadje elérte a 100% Leadvát
    if (o.allapot === '100% Leadva' && !x.c) {
      x.c = 1; x.cw = w;
      if (ado) { var pa = jtSzem_(S, ado); pa.ajan++; var l2 = pa.ldh[w] || (pa.ldh[w] = { a: 0, t: {}, c: 0, k: 0 }); l2.c++; }
    }
    x.a = o.allapot;
    // Számlagyár: a lead-adó bankszámlája teljesült (Utókövetés) – a nyitás hetéhez számoljuk
    if (o.tipus === 'Bankszámla' && o.allapot === '100% Leadva' && !x.k && pushUkAll_(o, u).kesz) {
      x.k = 1;
      if (ado) {
        var nyit = String(u.nyit || String(o.allapotValtas || o.datum || '').slice(0, 10) || ma), nw = jtHetNap_(nyit), pk = jtSzem_(S, ado);
        pk.szgy[nw] = (pk.szgy[nw] || 0) + 1;
        var l3 = pk.ldh[w] || (pk.ldh[w] = { a: 0, t: {}, c: 0, k: 0 }); l3.k++;
      }
    }
    // Utókövető: a specialista határidőn belül rögzítette a hónap jóváírását
    var hat = null;
    Object.keys(u.h || {}).forEach(function (k) {
      if (x.h[k]) return; x.h[k] = 1;
      if (!spec) return; hat = hat || jtUkHatar_(o, u);
      if (hat[k] && ma <= hat[k]) jtSzem_(S, spec).uk++;
    });
  });
  // esedékes utókövetés specialistánként (a heti összefoglaló „jövő héten teendő” sorához)
  S.esed = {};
  sorok.forEach(function (o) {
    if (o.allapot !== '100% Leadva' || o.tipus !== 'Bankszámla' || !pushUkDue_(o, UK[o.id] || {})) return;
    var sp = lapOf(pushEmailNevbol_(o.specialista)); if (sp) (S.esed[sp] = S.esed[sp] || []).push(String(o.ugyfel || '').split(/\s+/)[0]);
  });
  // a régi (60 napnál régebbi, kész vagy bukott) leadek állapotát nem kell tovább őrizni – az azonosító marad (ne számoljuk újra)
  return { n: sorok.length, alap: alap, sorok: sorok };
}

/* ---------- 4) Gratulációk ---------- */
function jtKudosOlvas_(S) {
  var tol = S.kudosAt || '2000-01-01T00:00:00Z';
  var q = { structuredQuery: { from: [{ collectionId: 'jatek_kudos' }], where: { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN', value: { timestampValue: tol } } },
    orderBy: [{ field: { fieldPath: 'at' }, direction: 'ASCENDING' }], limit: 500 } };
  var r = UrlFetchApp.fetch(FS_DOC + ':runQuery', { method: 'post', contentType: 'application/json', headers: fsAuth_(), payload: JSON.stringify(q), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Gratulációk: ' + r.getResponseCode() + ' ' + r.getContentText().substring(0, 150));
  return JSON.parse(r.getContentText()).filter(function (x) { return x.document; }).map(function (x) {
    var f = x.document.fields || {}; return { t: jtDec_(f.t), ki: String(jtDec_(f.ki) || '').toLowerCase(), r: jtDec_(f.r), at: jtDec_(f.at) };
  });
}
function jtKudos_(S, now, emLap, U) {
  var L = jtKudosOlvas_(S), n = 0, w = jtHet_(now), napi = S.kudosNapi || {}, ma = jtNap_(now);
  if (napi.nap !== ma) napi = { nap: ma, db: {} };
  L.forEach(function (k) {
    S.kudosAt = k.at;
    var lap = (S.targets || {})[k.t]; if (!lap || !S.p[lap]) return;
    if (S.p[lap].em && S.p[lap].em === k.ki) return;   // magának nem
    if ((napi.db[k.ki] || 0) >= JT_KUDOS_NAP_MAX) return;
    napi.db[k.ki] = (napi.db[k.ki] || 0) + 1;
    var p = S.p[lap]; p.kud.ossz++; p.kud.het[w] = (p.kud.het[w] || 0) + 1;
    var nev = (U.e2n[k.ki] || k.ki.split('@')[0]); if (p.kud.f.indexOf(nev) < 0) p.kud.f.push(nev);
    jtQa_(p, jtHetNegyed_(w)).kud++;
    (S.feed || []).forEach(function (f) { if (f.t === k.t) f.k = (f.k || 0) + 1; });
    n++;
  });
  S.kudosNapi = napi;
  return n;
}

/* ---------- Értesítés: kapcsoló, csendes órák, napi/heti korlát ---------- */
function jtPush_(S, cfg, lap, tema, cim, szoveg, link, prio, now) {
  var p = S.p[lap]; if (!p || !p.em) return 0;
  if (JT_NO_PUSH.indexOf(pushNorm_(lap)) > -1) return 0;
  if (!cfg.aktiv && p.em !== String(HIBA_TO).toLowerCase()) return 0;   // előnézet: csak a tulajdonos
  var t = jtOraPerc_(now); if (!prio && (t.o < 8 || t.o >= 21)) return 0;
  var ma = jtNap_(now), w = jtHet_(now), pn = p.push.nap[ma] || 0, ph = p.push.het[w] || 0;
  if (pn >= cfg.max_nap) return 0;
  if (!prio && ph >= cfg.max_het) return 0;
  p.push.nap = {}; p.push.nap[ma] = pn + 1;
  var hk = {}; hk[w] = ph + 1; p.push.het = hk;
  S.kuldott = (S.kuldott || 0) + 1;
  return pushKuld_([p.em], tema, cim, szoveg, link, tema);
}

/* ---------- 5) Jelvények ---------- */
function jtJelvenyek_(S, lap, now, ctx) {
  var p = S.p[lap], uj = [], rows = S.sorok[lap] || {}, w = jtHet_(now);
  function nyit(id, b) { if (p.jel[id]) return; p.jel[id] = { at: now.toISOString() }; if (b) p.jel[id].b = 1; else { uj.push(id); jtQa_(p, jtHetNegyed_(w)).jel.push(id); } }
  var esem = (S.esem[w] || []).concat(S.esem[jtHetLep_(w, -1)] || []).filter(function (e) { return e.lap === lap; });
  var jo = esem.filter(function (e) { return e.es > 0 && jtKor_(e.at, now) >= JT_HOLD_ORA && jtMegKesz_(S, e); });
  var b = ctx.alap;
  // haladás
  var keszSorok = Object.keys(rows).map(function (k) { return rows[k]; }).filter(function (u) { return jtKesz_(u[0]); });
  var maxHitel = 0; keszSorok.forEach(function (u) { if (u[3] === 'hitel' && u[1] > maxHitel) maxHitel = u[1]; });
  var hoKat = {}; keszSorok.forEach(function (u) { if (u[3] === 'egyeb') return; (hoKat[u[2]] = hoKat[u[2]] || {})[u[3]] = 1; });
  var maxKat = 0; Object.keys(hoKat).forEach(function (h) { maxKat = Math.max(maxKat, Object.keys(hoKat[h]).length); });
  var hetJo = 0; esem.filter(function (e) { return e.w === w && (e.es < 0 || (jtKor_(e.at, now) >= JT_HOLD_ORA && jtMegKesz_(S, e))); }).forEach(function (e) { hetJo += e.es; });
  var bestHet = Math.max(hetJo, (p.rek.het || {}).es || 0), maxSzgy = 0; Object.keys(p.szgy).forEach(function (k) { maxSzgy = Math.max(maxSzgy, p.szgy[k]); });
  var q = (ctx.NQ.p[lap] || {}).q || 0;
  p.halad = { elso_ver: [p.jel.elso_ver || keszSorok.length ? 1 : 0, 1], szazas: [jtR1_(Math.min(bestHet, 100)), 100], hattrick2: [Math.min(p.sor.cur, 6), 6], lovag: [Math.min(p.sor.cur, 13), 13],
    hitelkiraly: [jtR1_(Math.min(maxHitel, 50)), 50], szamlagyar: [Math.min(maxSzgy, 3), 3], ajanlogep: [Math.min(p.ajan, 5), 5], utokoveto: [Math.min(p.uk, 10), 10],
    reneszansz: [Math.min(maxKat, 3), 3], ezres: [jtR1_(Math.min(q, 1000)), 1000], farkasfalka: [p.jel.farkasfalka ? 1 : 0, 1] };
  // feloldás (az alapállásnál „korábban megszerzett”: nincs ünneplés, nincs értesítés)
  if (b ? keszSorok.length : jo.length) nyit('elso_ver', b);
  if (b ? false : hetJo >= 100) nyit('szazas', b);
  if (p.sor.cur >= 6) nyit('hattrick2', b);
  if (p.sor.cur >= 13) nyit('lovag', b);
  if (b ? maxHitel >= 50 : jo.some(function (e) { return e.kat === 'hitel' && e.es >= 50; })) nyit('hitelkiraly', b);
  if (maxSzgy >= 3) nyit('szamlagyar', b);
  if (p.ajan >= 5) nyit('ajanlogep', b);
  if (p.uk >= 10) nyit('utokoveto', b);
  if (maxKat >= 3 && (b || jo.length)) nyit('reneszansz', b);
  if (q >= 1000 && (b || jo.length)) nyit('ezres', b);
  return uj;
}

/* ---------- 6) Egyéni rekord: legnagyobb üzlet (azonnal), legjobb hónap (élő hónap túlszárnyalja a korábbiakat) ---------- */
function jtRekordok_(S, lap, now, ctx) {
  var p = S.p[lap], out = [], rows = S.sorok[lap] || {}, w = jtHet_(now), qk = jtHetNegyed_(w);
  if (!p.rek.uzlet) {   // kezdőérték: a jelenleg kész sorok legnagyobbika (a múltból)
    var mx = 0, mk = ''; Object.keys(rows).forEach(function (k) { var u = rows[k]; if (jtKesz_(u[0]) && u[1] > mx) { mx = u[1]; mk = u[3]; } });
    p.rek.uzlet = { es: mx, kat: mk, at: '', b: 1 };
  }
  (S.esem[w] || []).concat(S.esem[jtHetLep_(w, -1)] || []).forEach(function (e) {
    if (e.lap !== lap || e.es <= 0 || e.rek || jtKor_(e.at, now) < JT_HOLD_ORA || !jtMegKesz_(S, e)) return;
    var qa = jtQa_(p, jtHetNegyed_(e.w)); if (e.es > qa.uz) { qa.uz = e.es; qa.uzk = e.kat; }
    if (e.es > p.rek.uzlet.es) {
      var elozo = p.rek.uzlet.es; p.rek.uzlet = { es: e.es, kat: e.kat, at: e.at, elozo: elozo };
      if (elozo > 0 && !ctx.alap) out.push({ t: 'uzlet', es: e.es, elozo: elozo, kat: e.kat });
    }
  });
  (S.esem[w] || []).concat(S.esem[jtHetLep_(w, -1)] || []).forEach(function (e) { if (e.lap === lap && jtKor_(e.at, now) >= JT_HOLD_ORA) e.rek = 1; });
  // legjobb hónap
  var H = jtHonapok_(S, ctx.src, lap, ctx.NQ), tm = +ctx.src.tm, korabbi = 0, db = 0;
  Object.keys(H).forEach(function (m) { if (+m !== tm) { db++; korabbi = Math.max(korabbi, H[m]); } });
  var elo = H[tm] || 0, bm = 0, bes = 0;
  Object.keys(H).forEach(function (m) { if (H[m] > bes) { bes = H[m]; bm = +m; } });
  p.rek.honap = { es: jtR1_(bes), m: bm, elo: bm === tm ? 1 : 0 };
  if (db >= 2 && korabbi > 0 && elo > korabbi && p.rek.honapPush !== tm && !ctx.alap) { p.rek.honapPush = tm; out.push({ t: 'honap', es: jtR1_(elo), elozo: jtR1_(korabbi) }); }
  if (ctx.alap) p.rek.honapPush = elo > korabbi ? tm : 0;
  return out;
}

/* ---------- 5b) Heti sorozat és hétzárás (hétfő 0:00 után az első futás) ---------- */
function jtHetOk_(S, lap, w) {   // volt-e a héten legalább 1 kész egység, ami még mindig kész
  return (S.esem[w] || []).some(function (e) { return e.lap === lap && e.es > 0 && jtMegKesz_(S, e); });
}
function jtHetZar_(S, w, now, ctx) {
  var q = jtHetNegyed_(w), napi = [];
  if (S.alapHet && S.alapHet >= w) return ['alapállás hete: nem számít'];   // az alapállás hete nem teljes hét
  Object.keys(S.p).forEach(function (lap) {
    var p = S.p[lap], h = jtHetAdat_(p, w), ok = jtHetOk_(S, lap, w), s;
    if (ok) { s = 1; p.sor.cur++; }
    else if (p.sor.cur > 0 && p.sor.jegy.used !== q) { s = 'p'; p.sor.jegy.used = q; }   // negyedévente 1 szabadjegy: automatikusan, ha megszakadna
    else { s = 0; p.sor.cur = 0; }
    p.sor.best = Math.max(p.sor.best, p.sor.cur);
    p.sor.hist.push([w, s]); if (p.sor.hist.length > 26) p.sor.hist = p.sor.hist.slice(-26);
    var qa = jtQa_(p, q); if (ok) qa.hetek++; qa.best = Math.max(qa.best, p.sor.cur);
    h.zart = 1;
    // legjobb hét
    var hetek = Object.keys(p.het).filter(function (k) { return p.het[k].zart; }).length;
    if (h.es > 0 && h.es > ((p.rek.het || {}).es || 0)) { p.rek.het = { es: jtR1_(h.es), w: w }; if (hetek >= JT_REKORD_MIN_HET) h.rekord = 1; }
    if (!p.rek.het) p.rek.het = { es: 0, w: '' };
    var neg = Object.keys(p.het).filter(function (k) { return jtHetNegyed_(k) === q && p.het[k].zart; }).map(function (k) { return p.het[k].es; });
    if (h.es > 0 && neg.length >= 3 && h.es >= Math.max.apply(null, neg)) h.negyedRekord = 1;
    var hk = Object.keys(p.het).sort(); if (hk.length > 30) hk.slice(0, hk.length - 30).forEach(function (k) { delete p.het[k]; });
  });
  // heti kihívás lezárása
  var kz = jtKihZar_(S, w, now, ctx); napi.push(kz);
  return napi;
}

/* ---------- Heti kihívás: Csikós vs Farkas, fejenként ---------- */
function jtKihTipus_(w, cfg) { if (cfg.kihivas) return cfg.kihivas; var n = +w.slice(6); return JT_KIH_SOR[n % JT_KIH_SOR.length]; }
function jtAktiv_(S, lap, w, NQ) {
  if (((NQ.p[lap] || {}).q || 0) > 0) return true;
  for (var i = 0; i <= JT_AKTIV_HET; i++) { var h = (S.p[lap] || {}).het ? S.p[lap].het[jtHetLep_(w, -i)] : null; if (h && h.db > 0) return true; }
  return false;
}
function jtKihAll_(S, w, tipus, NQ) {
  var T = { csikos: { v: 0, n: 0, r: 0 }, farkas: { v: 0, n: 0, r: 0 } };
  Object.keys(S.p).forEach(function (lap) {
    if (!S.sorok[lap]) return;
    var t = T[jtCsapat_(lap)], p = S.p[lap], h = p.het[w] || { es: 0, db: 0, kat: {} }, lh = p.ldh[w] || { a: 0 };
    var akt = jtAktiv_(S, lap, w, NQ) || h.db > 0 || lh.a > 0; if (!akt) return;
    t.n++;
    if (tipus === 'es') t.v += Math.max(0, h.es);
    else if (tipus === 'db') t.v += h.db;
    else if (tipus === 'szamla') t.v += (h.kat || {}).szamla || 0;
    else if (tipus === 'ajanlas') t.v += lh.a || 0;
    else if (tipus === 'reszvetel') t.v += h.db > 0 ? 1 : 0;
  });
  ['csikos', 'farkas'].forEach(function (k) { var t = T[k]; t.fo = t.n ? (tipus === 'reszvetel' ? Math.round(100 * t.v / t.n) : Math.round(100 * t.v / t.n) / 100) : 0; t.v = jtR1_(t.v); });
  return T;
}
function jtKihZar_(S, w, now, ctx) {
  var tipus = (S.kih && S.kih.w === w && S.kih.tipus) || jtKihTipus_(w, ctx.cfg), T = jtKihAll_(S, w, tipus, ctx.NQ);
  var ny = T.csikos.fo > T.farkas.fo ? 'csikos' : T.farkas.fo > T.csikos.fo ? 'farkas' : '';
  S.kihElozo = { w: w, tipus: tipus, cim: JT_KIH[tipus].cim, egys: JT_KIH[tipus].egys, cs: T.csikos, fa: T.farkas, nyertes: ny };
  if (ny) Object.keys(S.p).forEach(function (lap) {   // Farkasfalka: a nyertes csapat tagja, aki a héten maga is leadott
    var p = S.p[lap]; if (jtCsapat_(lap) !== ny || !jtHetOk_(S, lap, w)) return;
    p.kihNyer = (p.kihNyer || 0) + 1;
    if (!p.jel.farkasfalka) { p.jel.farkasfalka = { at: now.toISOString() }; (p.ujJel = p.ujJel || []).push('farkasfalka'); jtQa_(p, jtHetNegyed_(w)).jel.push('farkasfalka'); }
  });
  return 'kihívás ' + w + ': ' + (ny || 'döntetlen');
}

/* ---------- Kiírás: profil, kihívás, feed ---------- */
function jtProfil_(S, lap, ctx) {
  var p = S.p[lap], w = jtHet_(ctx.now), h = p.het[w] || { es: 0, db: 0 }, q = jtHetNegyed_(w);
  return { v: JT_VER, at: ctx.now.toISOString(), nev: lap, kn: p.kn, csapat: jtCsapat_(lap), elonezet: !ctx.cfg.aktiv,
    sorozat: { cur: p.sor.cur, best: p.sor.best, eheti: jtHetOk_(S, lap, w), jegy: p.sor.jegy.used === q ? 0 : 1, hist: p.sor.hist.slice(-12).map(function (x) { return { w: x[0], s: String(x[1]) }; }) },
    jelveny: p.jel, halad: p.halad || {}, rekord: { het: p.rek.het || { es: 0, w: '' }, honap: p.rek.honap || { es: 0, m: 0 }, uzlet: p.rek.uzlet || { es: 0 } },
    kudos: { ossz: p.kud.ossz, het: p.kud.het[w] || 0 }, eheti: { es: jtR1_(Math.max(0, h.es)), db: h.db },
    negyed: { q: q, es: (ctx.NQ.p[lap] || {}).q || 0 }, heti: p.hetiUtolso || '', wrapped: p.wrappedUtolso || '' };
}
function jtFeedFrissit_(S, ev, now, mind) {
  var F = S.feed || [];
  ev.forEach(function (e) {
    if (e.es <= 0) return;
    var t = 'e_' + e.id; (S.targets = S.targets || {})[t] = e.lap;
    F.unshift({ id: e.id, t: t, kn: jtKn_(e.lap, mind), es: jtR1_(e.es), kat: e.kat, cs: jtCsapat_(e.lap), at: e.at, k: 0, key: e.key, lap: e.lap });
  });
  var hatar = now.getTime() - JT_FEED_NAP * 864e5;
  S.feed = F.filter(function (f) { return new Date(f.at).getTime() >= hatar && jtMegKesz_(S, f); }).slice(0, JT_FEED_N);   // a visszaesett leadás kikerül
  var tk = Object.keys(S.targets || {}); if (tk.length > 600) tk.slice(0, tk.length - 600).forEach(function (k) { delete S.targets[k]; });
}

/* ---------- 7) Heti összefoglaló ---------- */
function jtRang_(NQ, lap, elozoHely) {
  var L = Object.keys(NQ.p).filter(function (k) { return JT_KIZAR.indexOf(pushNorm_(k)) < 0; }).map(function (k) { return { lap: k, q: NQ.p[k].q }; })
    .sort(function (a, b) { return b.q - a.q || a.lap.localeCompare(b.lap); });
  var mind = L.map(function (x) { return x.lap; }), i = mind.indexOf(lap), N = L.length; if (i < 0) return null;
  var hely = i + 1, sajat = hely > Math.ceil(N * 2 / 3) || L[i].q <= 0;   // az alsó harmad csak a saját fejlődését látja
  var o = { mod: sajat ? 'sajat' : 'szomszed', q: L[i].q, ossz: N };
  if (!sajat) {
    o.hely = hely; o.valt = elozoHely ? elozoHely - hely : 0;
    if (i > 0) { o.fel = { kn: jtKn_(L[i - 1].lap, mind), q: L[i - 1].q, hely: hely - 1 }; o.kul = jtR1_(L[i - 1].q - L[i].q); }
    if (i < N - 1 && hely + 1 <= Math.ceil(N * 2 / 3)) o.le = { kn: jtKn_(L[i + 1].lap, mind), q: L[i + 1].q, hely: hely + 1 };   // az alsó harmadot senkinek nem mutatjuk
  }
  return { o: o, hely: hely };
}
function jtZarasNap_(QM) {   // a negyedév utolsó hónapjának zárása: a következő hónap első keddje
  var m = QM[QM.length - 1]; if (!m) return '';
  var y = Math.floor(m / 100), mm = m % 100; if (mm === 12) { y++; mm = 1; } else mm++;
  var d0 = new Date(Date.UTC(y, mm - 1, 1)), nap = 1 + ((2 - d0.getUTCDay() + 7) % 7);
  return y + '-' + ('0' + mm).slice(-2) + '-' + ('0' + nap).slice(-2);
}
function jtHeti_(S, w, now, ctx) {
  var mind = Object.keys(S.p), NQ = ctx.NQ, cfg = ctx.cfg, n = 0, irt = 0;
  // a hét sztárja és legnagyobb üzlete (csak pozitív elismerés, a többiekről semmi)
  var sztar = null, uzlet = null;
  mind.forEach(function (lap) { var h = S.p[lap].het[w]; if (h && h.es > 0 && (!sztar || h.es > sztar.es)) sztar = { lap: lap, es: h.es }; });
  (S.esem[w] || []).forEach(function (e) { if (e.es > 0 && jtMegKesz_(S, e) && (!uzlet || e.es > uzlet.es)) uzlet = e; });
  if (sztar) { sztar.t = 's_' + w + '_' + jtHash_(sztar.lap); (S.targets = S.targets || {})[sztar.t] = sztar.lap; }
  // csapat
  var ossz = 0, cs = 0, fa = 0, hetOssz = 0;
  Object.keys(NQ.p).forEach(function (lap) { var q = NQ.p[lap].q; ossz += q; if (jtCsapat_(lap) === 'csikos') cs += q; else fa += q; });
  mind.forEach(function (lap) { var h = S.p[lap].het[w]; if (h) hetOssz += Math.max(0, h.es); });
  var zn = jtZarasNap_(NQ.QM), hatraHet = zn ? Math.max(1, Math.ceil((jtUtc_(zn) - jtUtc_(jtNap_(now))) / (7 * 864e5))) : 1;
  var tempo = Math.max(0, Math.ceil((cfg.cel - ossz) / hatraHet));
  var esem = []; try { var t0 = jtHetTol_(jtHetLep_(w, 1)), t1 = jtHetIg_(jtHetLep_(w, 2)); esem = pushEsemenyLista_().filter(function (e) { return e.d >= t0 && e.d <= t1; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 5); } catch (e) {}
  var kihUj = S.kih || {};
  mind.forEach(function (lap) {
    var p = S.p[lap]; if (!p.em || !S.sorok[lap]) return;
    var h = p.het[w] || { es: 0, db: 0, l: 0, e: 0, kat: {} }, sav = [];
    for (var i = 5; i >= 0; i--) { var wk = jtHetLep_(w, -i), hh = p.het[wk]; sav.push({ w: wk, es: hh ? jtR1_(Math.max(0, hh.es)) : 0 }); }
    var elozo = p.het[jtHetLep_(w, -1)], rg = jtRang_(NQ, lap, p.hely);
    var lh = p.ldh[w], esed = (S.esed || {})[lap] || [];
    var kov = null; Object.keys(JT_JEL).forEach(function (id) { if (p.jel[id]) return; var hd = (p.halad || {})[id]; if (!hd) return; var r = hd[0] / hd[1]; if (!kov || r > kov.r) kov = { id: id, h: hd, r: r }; });
    var ujJel = Object.keys(p.jel).filter(function (id) { var a = p.jel[id]; return !a.b && a.at >= jtHetTol_(w) && a.at.slice(0, 10) <= jtHetIg_(jtHetLep_(w, 1)); });
    var doc = { v: JT_VER, w: w, tol: jtHetTol_(w), ig: jtHetIg_(w), kn: p.kn, cs: jtCsapat_(lap), at: now.toISOString(),
      es: { het: jtR1_(Math.max(0, h.es)), elozo: elozo ? jtR1_(Math.max(0, elozo.es)) : 0, l: jtR1_(h.l), e: jtR1_(h.e), db: h.db, sav: sav, rekord: h.rekord ? 'ossz' : h.negyedRekord ? 'negyed' : '' },
      rang: rg ? rg.o : null,
      csapat: { ossz: jtR1_(ossz), vallalas: cfg.vallalas, cel: cfg.cel, csikos: jtR1_(cs), farkas: jtR1_(fa), het: jtR1_(hetOssz), tempo: tempo, hatra: hatraHet, resz: ossz > 0 ? jtR1_(100 * ((NQ.p[lap] || {}).q || 0) / ossz) : 0, q: jtHetNegyed_(w) },
      lead: lh || esed.length ? { adott: (lh || {}).a || 0, tip: (lh || {}).t || {}, kesz: (lh || {}).c || 0, teljesult: (lh || {}).k || 0, esed: esed.length, esedNev: esed.slice(0, 2) } : null,
      sztar: sztar ? { kn: jtKn_(sztar.lap, mind), es: jtR1_(sztar.es), t: sztar.t, en: sztar.lap === lap } : null,
      uzlet: uzlet ? { kn: jtKn_(uzlet.lap, mind), es: jtR1_(uzlet.es), kat: uzlet.kat, en: uzlet.lap === lap } : null,
      sorozat: { cur: p.sor.cur, best: p.sor.best, hist: p.sor.hist.slice(-8).map(function (x) { return String(x[1]); }), jegy: p.sor.jegy.used === jtHetNegyed_(w) ? 0 : 1 },
      jelveny: { uj: ujJel, kov: kov ? { id: kov.id, h: kov.h } : null, db: Object.keys(p.jel).length },
      kihivas: { elozo: S.kihElozo && S.kihElozo.w === w ? S.kihElozo : null, uj: kihUj.w ? { cim: kihUj.cim, leiras: kihUj.leiras, egys: kihUj.egys } : null },
      kudos: { het: p.kud.het[w] || 0, ossz: p.kud.ossz },
      esem: esem.map(function (e) { return { d: e.d, t: e.t, x: e.x, z: e.z ? 1 : 0 }; })
    };
    jtIr_('jatek/' + p.em + '/heti/' + w, doc); irt++;
    p.hely = rg ? rg.hely : p.hely; p.hetiUtolso = w;
    var b = doc.es.het > 0 ? doc.es.het + ' ES' + (p.sor.cur ? ', 🔥 ' + p.sor.cur + ' hetes sorozat' : '') + ' – nézd meg, hogy ment!' : 'Nézd meg, mi történt a csapatban, és mi jön a héten! 💪';
    n += jtPush_(S, cfg, lap, 'heti', 'Megjött a heti összefoglalód 🎉', b, 'heti.html?w=' + w, true, now);
  });
  return 'heti ' + w + ': ' + irt + ' összefoglaló, ' + n + ' értesítés';
}

/* ---------- 8) Negyedéves Wrapped ---------- */
function jtWrapped_(S, q, QM, now, ctx) {
  var mind = Object.keys(S.p), n = 0, irt = 0, NQ = S.qZaro || ctx.NQ;
  var ossz = 0, cs = 0, fa = 0; Object.keys(NQ.p).forEach(function (lap) { var v = NQ.p[lap].q; ossz += v; if (jtCsapat_(lap) === 'csikos') cs += v; else fa += v; });
  mind.forEach(function (lap) {
    var p = S.p[lap]; if (!p.em) return;
    var qa = p.qa[q] || { kud: 0, uz: 0, uzk: '', jel: [], hetek: 0, best: 0 }, hetek = Object.keys(p.het).filter(function (w) { return jtHetNegyed_(w) === q; }).sort();
    var best = null; hetek.forEach(function (w) { var h = p.het[w]; if (h.es > 0 && (!best || h.es > best.es)) best = { w: w, es: jtR1_(h.es) }; });
    var rg = jtRang_(NQ, lap, 0), mh = (NQ.p[lap] || {}).mh || {};
    var doc = { v: JT_VER, q: q, kn: p.kn, cs: jtCsapat_(lap), at: now.toISOString(),
      ossz: (NQ.p[lap] || {}).q || 0, honapok: QM.map(function (m) { return { m: +m, es: jtR1_(mh[m] || 0) }; }), legjobbHet: best, hetekLeadassal: qa.hetek, hetekOssz: hetek.length,
      sorozatBest: qa.best, jelvenyek: qa.jel, kudos: qa.kud, uzlet: qa.uz ? { es: qa.uz, kat: qa.uzk } : null,
      rang: rg ? rg.o : null, csapat: { ossz: jtR1_(ossz), csikos: jtR1_(cs), farkas: jtR1_(fa), vallalas: ctx.cfg.vallalas, cel: ctx.cfg.cel, resz: ossz > 0 ? jtR1_(100 * ((NQ.p[lap] || {}).q || 0) / ossz) : 0 } };
    jtIr_('jatek/' + p.em + '/negyedev/' + q, doc); irt++; p.wrappedUtolso = q;
    n += jtPush_(S, ctx.cfg, lap, 'wrapped', '🎁 Itt a negyedéves Wrappeded!', doc.ossz + ' ES, ' + qa.jel.length + ' új jelvény – nézd meg a negyedévedet!', 'heti.html?q=' + q, true, now);
  });
  return 'wrapped ' + q + ': ' + irt + ' db, ' + n + ' értesítés';
}

/* ========== A figyelő (15 percenként) ========== */
function jatekFigyelo() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return 'foglalt';
  try { return jatekFut_(new Date()); } finally { lock.releaseLock(); }
}
function jatekFut_(now) {
  var cfg = jtCfg_(), log = [];
  if (!cfg.fut) return 'vészfék (config/jatek.fut = false)';
  var src = jtJson_('pushallapot/jatek_sorok');
  if (!src || !src.lapok) return 'nincs export (a fő szkript jtSorExport-ja még nem futott)';
  if (now.getTime() - new Date(src.at).getTime() > 3 * 3600000) return 'régi export (' + src.at + ')';
  var S = jtJson_('jatekallapot/fo') || { v: JT_VER, p: {}, esem: {} };
  S.esem = S.esem || {}; S.p = S.p || {};
  var w = jtHet_(now), U = pushUsers_(), mindLap = Object.keys(src.lapok);
  // 2) események
  var d = jtDiff_(S, src, now);
  if (d.alap) { S.alap = now.toISOString(); S.alapHet = w; S.w = w; S.qm = (src.qm || []).join(','); }
  // személyek: e-mail, keresztnév
  var emLap = {};
  mindLap.forEach(function (lap) {
    if (JT_KIZAR.indexOf(pushNorm_(lap)) > -1) return;
    var p = jtSzem_(S, lap); p.kn = jtKn_(lap, mindLap);
    if (!p.em) p.em = String(pushEmailNevbol_(lap) || pushEmailNevbol_(src.lapok[lap].n) || '').toLowerCase();
    if (p.em) emLap[p.em] = lap;
  });
  // hétváltás: előbb lezárjuk az előző hetet (sorozat, rekord, kihívás) – az új hét eseményei utána jönnek
  var NQ = jtNegyedSzamok_(S, src), ctx = { cfg: cfg, src: src, NQ: NQ, now: now, alap: d.alap };
  if (S.w && S.w !== w) {
    var zw = S.w; while (zw < w) { log.push(jtHetZar_(S, zw, now, ctx).join(',')); zw = jtHetLep_(zw, 1); }
    Object.keys(S.esem).forEach(function (k) { if (k < jtHetLep_(w, -2)) delete S.esem[k]; });
  }
  S.w = w;
  // események könyvelése
  d.ev.forEach(function (e) {
    (S.esem[e.w] = S.esem[e.w] || []).push(e);
    var p = jtSzem_(S, e.lap), h = jtHetAdat_(p, e.w);
    h.es = jtR1_(h.es + e.es);
    if (e.es > 0) { h.db++; if (e.st === 'E') h.e = jtR1_(h.e + e.es); else h.l = jtR1_(h.l + e.es); h.kat[e.kat] = (h.kat[e.kat] || 0) + 1; h.max = Math.max(h.max, e.es); }
    else { h.neg++; if (e.st === 'E') h.e = jtR1_(h.e + e.es); else h.l = jtR1_(h.l + e.es); }
  });
  log.push((d.alap ? 'ALAPÁLLÁS, ' : '') + d.ev.length + ' esemény');
  jtFeedFrissit_(S, d.ev, now, mindLap);
  // 3) leadek
  try { var lr = jtLeadek_(S, now, emLap); log.push('leadek ' + lr.n + (lr.alap ? ' (alap)' : '')); ctx.leadSorok = lr.sorok; } catch (e) { log.push('leadek HIBA ' + e); }
  // 4) gratulációk
  try { log.push('gratuláció ' + jtKudos_(S, now, emLap, U)); } catch (e) { log.push('gratuláció HIBA ' + e); }
  // heti kihívás (az aktuális hét)
  if (!S.kih || S.kih.w !== w) { var tp = jtKihTipus_(w, cfg); S.kih = { w: w, tipus: tp, cim: JT_KIH[tp].cim, leiras: JT_KIH[tp].leiras, egys: JT_KIH[tp].egys }; }
  // 5–6) jelvények, rekordok, értesítések
  var pushN = 0;
  Object.keys(S.p).forEach(function (lap) {
    if (!S.sorok[lap]) return;
    var p = S.p[lap], uj = jtJelvenyek_(S, lap, now, ctx).concat(p.ujJel || []), rk = jtRekordok_(S, lap, now, ctx);
    p.ujJel = [];
    if (uj.length) {
      var nevek = uj.map(function (id) { return JT_JEL[id][0]; });
      pushN += jtPush_(S, cfg, lap, 'jelveny', '🏅 Új jelvény: ' + nevek.join(', '), uj.length > 1 ? 'Egyszerre ' + uj.length + '! Nézd meg a jelvényfaladon. 🎉' : 'Megszerezted! Nézd meg a jelvényfaladon. 🎉', 'jatek.html#jelvenyek', false, now);
    }
    rk.forEach(function (r) {
      if (r.t === 'uzlet') pushN += jtPush_(S, cfg, lap, 'rekord', '🚀 Új egyéni rekord!', 'A legnagyobb üzleted eddig: ' + r.es + ' ES (' + (JT_KAT[r.kat] || 'üzlet') + '). Az előző csúcsod ' + r.elozo + ' ES volt.', 'jatek.html#rekordok', false, now);
      if (r.t === 'honap') pushN += jtPush_(S, cfg, lap, 'rekord', '🚀 Ez a legjobb hónapod!', 'Már ' + r.es + ' ES ebben a hónapban – több, mint bármelyik korábbi hónapodban (' + r.elozo + ' ES).', 'jatek.html#rekordok', false, now);
    });
    // gratulációk összesítve: naponta legfeljebb egy értesítés
    var t = jtOraPerc_(now);
    if (p.kud.f.length && p.kud.nap !== jtNap_(now) && t.o >= 10 && t.o < 20) {
      var f = p.kud.f, nev = f.slice(0, 2).map(function (x) { return String(x).split(/\s+/).pop(); }).join(', ') + (f.length > 2 ? ' és még ' + (f.length - 2) : '');
      var s = jtPush_(S, cfg, lap, 'kudos', '🔥 ' + f.length + ' gratulációt kaptál!', nev + ' gratulált a leadásodhoz. Csak így tovább! 💪', 'jatek.html#gratulaciok', false, now);
      p.kud.f = []; p.kud.nap = jtNap_(now); pushN += s;
    }
  });
  // csütörtök délben: rövid biztatás a heti kihívásban hátrányban lévő csapatnak (hetente egyszer, a korlátokon belül)
  var cop = jtOraPerc_(now);
  if (cop.hn === 4 && cop.o >= 12 && cop.o < 18 && S.kihPush !== w && S.kih) {
    var TK = jtKihAll_(S, w, S.kih.tipus, NQ), le = TK.csikos.fo < TK.farkas.fo ? 'csikos' : TK.farkas.fo < TK.csikos.fo ? 'farkas' : '';
    S.kihPush = w;
    if (le) Object.keys(S.p).forEach(function (lap) {
      if (jtCsapat_(lap) !== le || !S.sorok[lap] || !jtAktiv_(S, lap, w, NQ)) return;
      var en = TK[le].fo, ok2 = TK[le === 'csikos' ? 'farkas' : 'csikos'].fo, nv = le === 'csikos' ? 'Csikós csapat' : 'Farkas csapat';
      pushN += jtPush_(S, cfg, lap, 'kihivas', '⚔️ Hajrá, ' + nv + '!', S.kih.cim + ': ' + en + ' vs ' + ok2 + ' ' + S.kih.egys + '. Még 4 nap – egy leadás és fordítotok! 💪', 'jatek.html#kihivas', false, now);
    });
  }
  log.push('értesítés ' + pushN);
  // 7) heti összefoglaló: hétfő 7:15 után, az előző hétről
  var op = jtOraPerc_(now), elozoHet = jtHetLep_(w, -1);
  if (op.hn === 1 && op.o * 60 + op.p >= 435 && S.heti !== elozoHet && (!S.alapHet || S.alapHet < elozoHet)) {
    try { log.push(jtHeti_(S, elozoHet, now, ctx)); S.heti = elozoHet; } catch (e) { log.push('heti HIBA ' + e); }
  }
  // 8) negyedévváltás → 36 óra múlva Wrapped
  var qmMost = (src.qm || []).join(',');
  if (S.qm && S.qm !== qmMost && !S.qValtas) { S.qValtas = { q: jtNegyed_(+S.qm.split(',')[0]), QM: S.qm.split(',').map(Number), at: now.toISOString() }; S.qZaro = jtNegyedSzamokQ_(S, src, S.qValtas.QM); }
  S.qm = qmMost;
  if (S.qValtas && jtKor_(S.qValtas.at, now) >= 36 && op.o >= 9 && op.o < 20) {
    S.qZaro = jtNegyedSzamokQ_(S, src, S.qValtas.QM);   // addigra a Havi zárás befagyasztotta az utolsó hónapot
    try { log.push(jtWrapped_(S, S.qValtas.q, S.qValtas.QM, now, ctx)); } catch (e) { log.push('wrapped HIBA ' + e); }
    S.qValtas = null; S.qZaro = null;
  }
  // kiírás: profilok (csak ha változott), kihívás, feed
  var irt = 0;
  Object.keys(S.p).forEach(function (lap) {
    var p = S.p[lap]; if (!p.em || !S.sorok[lap] || !src.lapok[lap]) return;
    var doc = jtProfil_(S, lap, ctx), hs = jtHash_(JSON.stringify(doc).replace(/"at":"[^"]*",/, ''));
    if (hs === p.hash) return; jtIr_('jatek/' + p.em, doc); p.hash = hs; irt++;
  });
  var T = jtKihAll_(S, w, S.kih.tipus, NQ);
  var kih = { w: w, tol: jtHetTol_(w), ig: jtHetIg_(w), tipus: S.kih.tipus, cim: S.kih.cim, leiras: S.kih.leiras, egys: S.kih.egys, cs: T.csikos, fa: T.farkas, elozo: S.kihElozo || null, at: now.toISOString() };
  var kh = jtHash_(JSON.stringify(kih).replace(/"at":"[^"]*"/, ''));
  if (kh !== S.kihHash) { jtIr_('jatek_kozos/kihivas', kih); S.kihHash = kh; irt++; }
  var feed = { at: now.toISOString(), items: (S.feed || []).map(function (f) { return { id: f.id, t: f.t, kn: f.kn, es: f.es, kat: f.kat, cs: f.cs, at: f.at, k: f.k || 0 }; }) };
  var fh = jtHash_(JSON.stringify(feed.items));
  if (fh !== S.feedHash) { jtIr_('jatek_kozos/feed', feed); S.feedHash = fh; irt++; }
  log.push('kiírva ' + irt);
  // állapot mentése
  S.at = now.toISOString();
  jtIr_('jatekallapot/fo', { j: JSON.stringify(S) });
  var sz = log.join(' | '); Logger.log(sz); return sz;
}
function jtNegyedSzamokQ_(S, src, QM) { var s2 = {}; for (var k in src) s2[k] = src[k]; s2.qm = QM; return jtNegyedSzamok_(S, s2); }

/* ===== Beállítás (élesítéskor egyszer), visszaállítás, próba ===== */
function jatekBeallitas() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'jatekFigyelo') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('jatekFigyelo').timeBased().everyMinutes(15).create();
  Logger.log('Játékosítás: 15 perces figyelő beállítva.');
}
function jatekLeallitas() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'jatekFigyelo') ScriptApp.deleteTrigger(t); });
  Logger.log('Játékosítás: figyelő törölve. (Az adatok a Firestore-ban maradnak; a config/jatek.aktiv = false elrejti az oldalakat.)');
}
// A tulajdonosnak: minden játékos értesítéstípus egy mintája (csak neki megy, a szerkesztőből futtatva).
function jatekMinta() {
  var m = [
    ['heti', 'Megjött a heti összefoglalód 🎉', '186 ES, 🔥 5 hetes sorozat – nézd meg, hogy ment!', 'heti.html'],
    ['jelveny', '🏅 Új jelvény: Számlagyár', 'Megszerezted! Nézd meg a jelvényfaladon. 🎉', 'jatek.html#jelvenyek'],
    ['rekord', '🚀 Új egyéni rekord!', 'A legnagyobb üzleted eddig: 120 ES (hitel). Az előző csúcsod 80 ES volt.', 'jatek.html#rekordok'],
    ['kudos', '🔥 3 gratulációt kaptál!', 'Anna, Bence és még 1 gratulált a leadásodhoz. Csak így tovább! 💪', 'jatek.html#gratulaciok'],
    ['kihivas', '⚔️ Hajrá, Farkas csapat!', 'Fejenkénti ES: 3,1 vs 4,2 ES/fő. Még 4 nap – egy leadás és fordítotok! 💪', 'jatek.html#kihivas'],
    ['wrapped', '🎁 Itt a negyedéves Wrappeded!', '1 240 ES, 4 új jelvény – nézd meg a negyedévedet!', 'heti.html?q=']
  ], n = 0;
  m.forEach(function (x) { n += pushKuld_([HIBA_TO], x[0], x[1], x[2], x[3], x[0]); Utilities.sleep(400); });
  Logger.log('Játékos minta-értesítések: ' + m.length + ' db, kiküldve ' + n + ' eszközre.');
}
// Próba: egy futás, és a napló a szerkesztőben (élesítés előtt az előnézethez).
function jatekProba() { Logger.log(jatekFigyelo()); }
