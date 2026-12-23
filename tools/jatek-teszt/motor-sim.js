/* Játékosítás – a motor (apps-script/jatekositas.gs) futtatása Node-ban, KITALÁLT csapattal (valódi adat nincs benne).
   Az Apps Script környezetet (UrlFetchApp + Firestore REST, Utilities, CacheService, LockService, Date) memóriában utánozza,
   a fő szkript exportját (pushallapot/jatek_sorok) a szimuláció állítja elő, a Leadek / Utókövetés / felhasználók is kitaláltak.
   Használat: const sim = require("./motor-sim"); const r = sim.futtat({ ... }) – lásd motor.test.js. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..", "..");

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Budapest-idő formázás (Utilities.formatDate utánzata: yyyy MM dd HH H mm m u)
const DTF = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false });
function parts(d) { const o = {}; DTF.formatToParts(d).forEach(p => o[p.type] = p.value); if (o.hour === "24") o.hour = "00"; return o; }
const WD = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
function formatDate(d, tz, pat) {
  const o = parts(d);
  return pat.replace(/yyyy|MM|dd|HH|H|mm|m|u/g, t => ({ yyyy: o.year, MM: o.month, dd: o.day, HH: o.hour, H: String(+o.hour), mm: o.minute, m: String(+o.minute), u: String(WD[o.weekday]) })[t]);
}
// Budapest helyi idő → Date
function bp(nap, ora = 9, perc = 0) {
  const [y, m, d] = nap.split("-").map(Number);
  for (const off of [1, 2]) { const t = new Date(Date.UTC(y, m - 1, d, ora - off, perc)); const o = parts(t); if (+o.hour === ora && +o.day === d) return t; }
  return new Date(Date.UTC(y, m - 1, d, ora - 1, perc));
}

/* --- memóriás Firestore REST --- */
function enc(v) {
  if (v === null || v === undefined) return { nullValue: null }; if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }; if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } }; const f = {}; for (const k in v) f[k] = enc(v[k]); return { mapValue: { fields: f } };
}
function dec(x) {
  if (!x) return null; if ("stringValue" in x) return x.stringValue; if ("integerValue" in x) return +x.integerValue; if ("doubleValue" in x) return +x.doubleValue;
  if ("booleanValue" in x) return x.booleanValue; if ("nullValue" in x) return null; if ("timestampValue" in x) return x.timestampValue;
  if ("arrayValue" in x) return (x.arrayValue.values || []).map(dec); if ("mapValue" in x) { const o = {}, f = x.mapValue.fields || {}; for (const k in f) o[k] = dec(f[k]); return o; } return null;
}

function futtat(opt) {
  opt = Object.assign({ seed: 7, tol: "2026-10-19", ig: "2027-01-20", aktiv: false, futasok: [9, 13, 18], hetfo: [7, 20], kudos: true, log: false }, opt || {});
  const R = rng(opt.seed);
  const DB = {};   // path → fields
  const FS_DOC = "https://fs.test/v1/projects/csikoscsapat/databases/(default)/documents";
  let NOW = bp(opt.tol, 8);
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW.getTime()); } static now() { return NOW.getTime(); } }
  const sent = [];
  const cache = {};
  const ctx = {
    console, JSON, Math, Object, Array, String, Number, Boolean, RegExp, Error, isFinite, parseInt, parseFloat, encodeURIComponent, decodeURIComponent, Intl,
    Date: FakeDate,
    Logger: { log: (s) => { if (opt.log) console.log("  [log]", s); } },
    Utilities: { formatDate, sleep() {}, parseCsv: () => [], parseDate: (s) => new Date(s), computeDigest: () => [], DigestAlgorithm: {}, Charset: {} },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, deleteProperty() {} }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) },
    UrlFetchApp: {
      fetch(url, o) {
        o = o || {}; const m = (o.method || "get").toLowerCase();
        const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => typeof body === "string" ? body : JSON.stringify(body) });
        if (url === FS_DOC + ":runQuery") {
          const q = JSON.parse(o.payload).structuredQuery, col = q.from[0].collectionId, tol = q.where.fieldFilter.value.timestampValue;
          const docs = Object.keys(DB).filter(p => p.startsWith(col + "/") && p.split("/").length === 2).map(p => ({ name: FS_DOC + "/" + p, fields: DB[p] }))
            .filter(d => dec(d.fields.at) > tol).sort((a, b) => dec(a.fields.at) < dec(b.fields.at) ? -1 : 1).slice(0, q.limit || 500);
          return resp(200, docs.length ? docs.map(d => ({ document: d })) : [{ readTime: "x" }]);
        }
        if (!url.startsWith(FS_DOC + "/")) return resp(404, "nincs");
        const p = url.slice(FS_DOC.length + 1).split("?")[0].split("/").map(decodeURIComponent).join("/");
        if (m === "get") return DB[p] ? resp(200, { name: url, fields: DB[p] }) : resp(404, { error: "not found" });
        if (m === "patch") { DB[p] = JSON.parse(o.payload).fields; return resp(200, { name: url }); }
        return resp(400, "?");
      }
    }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext("var FS_DOC = " + JSON.stringify(FS_DOC) + "; var FS_ID = 'TESZT'; var HIBA_TO = 'kovacs.bence@example.test'; function fsAuth_() { return {}; } function fsReq_(u) { var r = UrlFetchApp.fetch(u); if (r.getResponseCode() !== 200) throw new Error('fs ' + r.getResponseCode()); return JSON.parse(r.getContentText()); } function fsDec_(x) { return null; } function fsEnc_(x) { return x; }", ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "apps-script/ertesitesek.gs"), "utf8"), ctx, { filename: "ertesitesek.gs" });
  vm.runInContext(fs.readFileSync(path.join(ROOT, "apps-script/jatekositas.gs"), "utf8"), ctx, { filename: "jatekositas.gs" });

  /* --- kitalált csapat --- */
  const CSAPAT = [
    ["Kovács Bence", "csikos", 0.9, 60], ["Nagy Dóra", "csikos", 0.8, 70], ["Szabó Ádám", "csikos", 0.6, 45], ["Horváth Lili", "csikos", 0.85, 90],
    ["Varga Emma", "farkas", 0.7, 55], ["Kiss Petra", "farkas", 0.55, 40], ["Molnár Dávid", "farkas", 0.75, 65], ["Balogh Réka", "farkas", 0.5, 35],
    ["Papp Gergely", "farkas", 0.65, 50], ["Takács Zsófi", "farkas", 0.4, 30], ["Lakatos Noémi", "farkas", 0.6, 45], ["Mészáros Tamás", "farkas", 0.35, 25]
  ];
  vm.runInContext("JT_CSK = " + JSON.stringify(CSAPAT.filter(x => x[1] === "csikos").map(x => x[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())) + "; JT_NO_PUSH = ['meszaros tamas'];", ctx);
  const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const EMAIL = {}; CSAPAT.forEach(([n], i) => { if (i !== 11 && i !== 9) EMAIL[plain(n)] = plain(n).replace(/ /g, ".") + "@example.test"; });   // ketten nincsenek a felhasználók között
  ctx.pushEmailNevbol_ = (nev) => EMAIL[plain(String(nev || ""))] || "";
  ctx.pushUsers_ = () => { const e2n = {}, n2e = {}; CSAPAT.forEach(([n]) => { const e = EMAIL[plain(n)]; if (e) { e2n[e] = n; n2e[plain(n)] = e; } }); return { e2n, n2e }; };
  ctx.pushKuld_ = (ems, tema, cim, szoveg, link) => { ems.forEach(em => sent.push({ at: NOW.toISOString(), em, tema, cim, szoveg, link })); return ems.length; };
  ctx.pushEsemenyLista_ = () => [{ d: "2026-12-21", t: "Heti start meeting", x: "9:00 · Iroda" }, { d: "2026-12-22", t: "Évzáró csapatbuli", x: "18:00" }, { d: "2027-01-05", t: "Decemberi zárás (negyedéves!)", x: "2027. január 5.", z: 1 }, { d: "2027-01-09", t: "Szakmai szombat", x: "10:00 · Hitelek" }];
  const LEADS = [], UK = {};
  ctx.pushLeadSorok_ = () => LEADS.map(x => Object.assign({}, x));
  ctx.pushUkOlvas_ = () => JSON.parse(JSON.stringify(UK));
  // Utókövetés-segédek: a valódi ertesitesek.gs pushUkAll_/pushUkDue_ fut (a szimulált dátummal)

  const KATOK = [["Számlanyitás – Erste", "szamla", [25, 25]], ["Lakáshitel", "hitel", [40, 140]], ["Személyi kölcsön", "hitel", [15, 45]], ["Megtakarítás – UL", "megtak", [10, 60]], ["Személybiztosítás", "biztos", [8, 40]], ["Nyugdíjbiztosítás", "megtak", [15, 70]], ["Lakásbiztosítás", "egyeb", [3, 10]]];
  const pipe = {}; CSAPAT.forEach(([n]) => pipe[n] = []);
  let idx = 0;
  const termHo = (nap) => vm.runInContext("jtTermHo_(" + JSON.stringify(nap) + ")", ctx);
  const napStr = (d) => formatDate(d, "", "yyyy-MM-dd");
  function ujSor(n, nap, st) {
    const k = KATOK[Math.floor(R() * KATOK.length)], es = Math.round(k[2][0] + R() * (k[2][1] - k[2][0]));
    const r = { id: "r" + (++idx), termek: k[0], kat: k[1], es, st: st || "", ho: termHo(nap), ugyfel: "Ügyfél " + idx };
    pipe[n].push(r); return r;
  }
  // kezdő állapot: minden embernek pár régi sor (alapállás)
  CSAPAT.forEach(([n]) => { for (let i = 0; i < 6; i++) { const r = ujSor(n, opt.tol); r.st = R() < 0.6 ? "L" : R() < 0.5 ? "E" : ""; } });
  const closed = [];
  let utolsoHo = termHo(opt.tol);
  function nqMonths(nap) {   // negyedeves-elo.gs nqMonths_ (a zárás: a negyedév utáni hónap első keddje)
    const [y0] = nap.split("-").map(Number), now = bp(nap, 12);
    for (let y = y0 - 1; y <= y0 + 1; y++) for (let i = 0; i < 4; i++) {
      const mm = i * 3 + 3, yy = y + Math.floor(mm / 12), m2 = mm % 12, d0 = new Date(Date.UTC(yy, m2, 1)), nap2 = 1 + ((2 - d0.getUTCDay() + 7) % 7);
      if (bp(yy + "-" + String(m2 + 1).padStart(2, "0") + "-" + String(nap2).padStart(2, "0"), 23, 59) >= now) return [y * 100 + i * 3 + 1, y * 100 + i * 3 + 2, y * 100 + i * 3 + 3];
    }
    return [];
  }
  function export_() {
    const nap = napStr(NOW), tm = termHo(nap);
    if (tm !== utolsoHo) {   // Havi zárás: az előző hónap befagyasztása
      CSAPAT.forEach(([n]) => { let l = 0, e = 0; pipe[n].forEach(r => { if (r.ho === utolsoHo) { if (r.st === "L") l += r.es; if (r.st === "E") e += r.es; } }); closed.push({ m: utolsoHo, name: n, lead: l, el: e, camp: 0 }); });
      utolsoHo = tm;
    }
    const lapok = {};
    CSAPAT.forEach(([n]) => { lapok[n] = { n, r: pipe[n].map((r, i) => [r.id + (r.ver ? "v" + r.ver : ""), r.es, r.st, r.ho, r.kat, i]) }; });
    DB["pushallapot/jatek_sorok"] = { j: { stringValue: JSON.stringify({ v: 1, at: NOW.toISOString(), qm: nqMonths(nap), tm, lapok, closed }) } };
  }
  DB["config/jatek"] = enc({ aktiv: opt.aktiv, vallalas: 1100, cel: 1250 }).mapValue.fields;

  /* --- egy nap a csapat életéből --- */
  function nap_(d) {
    const nap = napStr(d), hn = WD[parts(d).weekday];
    CSAPAT.forEach(([n, cs, akt, atl], pi) => {
      if (hn > 5) return;
      // új tételek és státuszváltások
      if (R() < akt * 0.5) ujSor(n, nap);
      pipe[n].forEach(r => {
        if (r.st === "" && R() < akt * 0.18) r.st = "L";
        else if (r.st === "L" && R() < 0.06) r.st = "E";
        else if (r.st === "L" && R() < 0.012) r.st = "";   // elállt
      });
      if (R() < 0.03) { const r = pipe[n].find(x => x.st === "L"); if (r) { r.ver = (r.ver || 0) + 1; } }   // egy cella szerkesztése (új kulcs)
      if (R() < 0.02 && pipe[n].length > 8) pipe[n].shift();   // régi sor törlése
      // leadek: a lead-adó ad, a specialista (Nagy Dóra) nyit
      if (R() < akt * 0.12) LEADS.push({ id: "L" + LEADS.length, datum: nap + " 10:00", adoNev: n, adoEmail: EMAIL[plain(n)] || "", specialista: "Nagy Dóra", tipus: R() < 0.7 ? "Bankszámla" : "Hitel", termek: "CIB Eco", ugyfel: "Lead Ügyfél " + LEADS.length, allapot: "Hívásra vár", allapotValtas: nap + " 10:00" });
    });
    LEADS.forEach(l => {
      if (l.allapot === "Hívásra vár" && R() < 0.25) { l.allapot = "100% Leadva"; l.allapotValtas = nap + " 12:00"; UK[l.id] = { nyit: nap, h: {} }; }
      const u = UK[l.id];
      if (u && l.tipus === "Bankszámla" && nap.slice(8) === "05") { const mk = nap.slice(0, 7); if (mk > u.nyit.slice(0, 7) && !u.h[mk] && R() < 0.9) u.h[mk] = "ok"; }
    });
  }
  // gratulációk: a csapattagok a feedben lévő leadásokra koppintanak
  function kudos_() {
    const f = DB["jatek_kozos/feed"]; if (!f) return;
    const items = dec({ mapValue: { fields: f } }).items || [];
    items.slice(0, 6).forEach(it => {
      CSAPAT.forEach(([n]) => {
        const em = EMAIL[plain(n)]; if (!em || R() > 0.15) return;
        const id = "jatek_kudos/" + it.t + "__" + em; if (DB[id]) return;
        DB[id] = { t: { stringValue: it.t }, ki: { stringValue: em }, r: { stringValue: "🔥" }, at: { timestampValue: NOW.toISOString() } };
      });
    });
    // önmagának adott gratuláció (nem számíthat bele)
    const sajat = items.find(it => it.kn === "Bence"), em0 = EMAIL["kovacs bence"];
    if (sajat && !DB["jatek_kudos/" + sajat.t + "__" + em0]) DB["jatek_kudos/" + sajat.t + "__" + em0] = { t: { stringValue: sajat.t }, ki: { stringValue: em0 }, r: { stringValue: "🔥" }, at: { timestampValue: NOW.toISOString() }, sajat: { booleanValue: true } };
  }

  const logok = [];
  function fut(d) { NOW = d; export_(); const s = vm.runInContext("jatekFut_(new Date())", ctx); logok.push([NOW.toISOString(), s]); if (opt.log) console.log(napStr(d), parts(d).hour + ":" + parts(d).minute, s); return s; }
  // alapállás
  fut(bp(opt.tol, 8));
  const vege = bp(opt.ig, 23);
  for (let d = new Date(bp(opt.tol, 0).getTime() + 864e5); d < vege; d = new Date(d.getTime() + 864e5)) {
    const nap = napStr(d), hn = WD[parts(bp(nap, 12)).weekday];
    if (opt.ora && opt.ora(nap)) { /* kézi beavatkozás */ }
    if (hn === 1) opt.hetfo.forEach(o => fut(bp(nap, o, 20)));
    nap_(bp(nap, 12));
    opt.futasok.forEach(o => { fut(bp(nap, o)); if (opt.kudos && o === 13) kudos_(); });
    if (opt.napVege) opt.napVege(nap, { DB, pipe, LEADS, UK, ctx, dec });
  }
  const docs = {}; Object.keys(DB).forEach(p => docs[p] = dec({ mapValue: { fields: DB[p] } }));
  const allapot = JSON.parse(docs["jatekallapot/fo"].j);
  return { docs, allapot, sent, logok, EMAIL, CSAPAT, ctx, DB };
}
module.exports = { futtat, bp, formatDate };
