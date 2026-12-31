/* A katalógus, a csomag és a háttér tesztje.  Futtatás: node tools/kgfb/teszt_hatter.js   (hálózat nincs, a Google-szolgáltatások utánzatok) */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), test = require("node:test"), assert = require("node:assert/strict"), crypto = require("crypto"), { execFileSync } = require("child_process");
const GY = path.join(__dirname, "..", ".."), f = x => path.join(GY, x), K = require(f("kgfb-mezok.js"));
const ADM = "csikos.mate.ovb@gmail.com", A = "a@example.test", B = "b@example.test", C = "c@example.test";
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]).toString("base64");

function hatter(users, prop) {
  const P = Object.assign({}, prop), D = {}, naplo = [], S = { P, D, naplo, users, fetchek: [], ai: null, most: Date.now() }; let n = 0;
  const mappaObj = id => ({ getId: () => id, getName: () => D[id].name, isTrashed: () => false, setSharing() {}, getDateCreated: () => new Date(D[id].t), createFolder: nev => { const x = "d" + ++n; D[x] = { name: nev, parents: [id], mappa: true, t: S.most }; return mappaObj(x); }, createFile: b => { const x = "f" + ++n; D[x] = { name: b.nev, parents: [id], by: b.by }; return fajlObj(x); }, getFiles: () => iter(gy(id, false).map(fajlObj)), getFilesByName: nev => iter(gy(id, false).filter(x => D[x].name === nev).map(fajlObj)), getFolders: () => iter(gy(id, true).map(mappaObj)) });
  const blob = (by, t, nev) => ({ by: Buffer.from(by), nev, getBytes: () => [...Buffer.from(by)].map(x => x > 127 ? x - 256 : x), getDataAsString: () => Buffer.from(by).toString("utf8") }), fajlObj = id => ({ getId: () => id, getName: () => D[id].name, getSize: () => D[id].by.length, getBlob: () => blob(D[id].by) });
  const gy = (id, m) => Object.keys(D).filter(x => D[x].parents[0] === id && !!D[x].mappa === m), iter = l => ({ hasNext: () => l.length > 0, next: () => l.shift() });
  const enc = v => typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: encM(v) } }, encM = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
  const r = (k, o) => ({ getResponseCode: () => k, getContentText: () => typeof o === "string" ? o : JSON.stringify(o) });
  class DateM extends Date { constructor(...a) { a.length ? super(...a) : super(S.most); } static now() { return S.most; } }
  const g = { console: { log: x => naplo.push(String(x)), error: x => naplo.push(String(x)) }, Date: DateM,
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: s => ({ setMimeType: () => s }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, ScriptApp: { getOAuthToken: () => "tok", getProjectTriggers: () => S.trig || [], deleteTrigger: t => { S.trig = S.trig.filter(x => x !== t); }, newTrigger: h => { const o = { getHandlerFunction: () => h, timeBased: () => o, everyDays: () => o, atHour: () => o, inTimezone: () => o, create: () => { (S.trig = S.trig || []).push(o); } }; return o; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k in P ? P[k] : null, setProperty: (k, v) => { P[k] = v; }, deleteProperty: k => { delete P[k]; }, getProperties: () => Object.assign({}, P) }) },
    Utilities: { getUuid: () => crypto.randomUUID(), base64Decode: s => [...Buffer.from(s, "base64")].map(x => x > 127 ? x - 256 : x), base64Encode: b => Buffer.from(b.map(x => x & 255)).toString("base64"), base64EncodeWebSafe: b => Buffer.from(b).toString("base64url"), DigestAlgorithm: { SHA_256: 1 }, computeDigest: (a, s) => [...crypto.createHash("sha256").update(s).digest()], formatDate: d => new Date(d).toISOString().slice(0, 10).replace(/-/g, ""), newBlob: (b, t, nev) => blob(Array.isArray(b) ? b.map(x => x & 255) : b, t, nev) },
    DriveApp: { Access: {}, Permission: {}, getFolderById: id => { if (!D[id]) throw new Error("not found"); return mappaObj(id); }, createFolder: nev => { const x = "d" + ++n; D[x] = { name: nev, parents: ["root"], mappa: true, t: S.most }; return mappaObj(x); } },
    Drive: { Files: { get: id => { if (!D[id]) throw new Error("File not found"); return { id, name: D[id].name, parents: D[id].parents }; }, remove: id => { if (!D[id]) throw new Error("File not found"); (function t(i) { Object.keys(D).filter(x => D[x].parents[0] === i).forEach(t); delete D[i]; })(id); } } },
    UrlFetchApp: { fetch: (u, o) => { S.fetchek.push([u, o]);
      if (u.startsWith("https://identitytoolkit.googleapis.com/")) { const t = JSON.parse(o.payload).idToken; return t.startsWith("t:") ? r(200, { users: [{ email: t.slice(2), emailVerified: true }] }) : r(400, {}); }
      if (u.startsWith("https://firestore.googleapis.com/")) { if (S.fsHiba) return r(500, {}); const em = decodeURIComponent(u.split("/users/")[1].split("?")[0]); return users[em] ? r(200, { fields: encM(users[em]) }) : r(404, {}); }
      if (u === "https://api.anthropic.com/v1/messages") return S.ai ? S.ai(JSON.parse(o.payload), o) : r(500, "belső TITKOS rész");
      throw new Error("tiltott cím: " + u); } } };
  vm.createContext(g); vm.runInContext(fs.readFileSync(f("apps-script/kgfb-hatter.gs"), "utf8"), g); S.g = g; S.r = r;
  S.hiv = (em, action, x) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(Object.assign({ idToken: "t:" + em, action }, x)) } }));
  return S;
}
const tagok = () => ({ [A]: { name: "Próba Anna", role: "gyakornok", felettes: B }, [B]: { name: "Minta Béla", role: "gts", felettes: C }, [C]: { name: "Teszt Csilla", role: "bl" }, [ADM]: { name: "Admin", role: "bl", admin: true } });
const jszt = x => JSON.parse(JSON.stringify(x));

test("a bővítmény katalógusa bájtra azonos, a zip friss, a fájlok tiszták", () => {
  assert.ok(fs.readFileSync(f("kgfb-mezok.js")).equals(fs.readFileSync(f("bovitmeny/kgfb/mezok.js"))), "futtasd: tools/kgfb/csomagol.sh");
  const z = execFileSync("python3", ["-c", "import zipfile,sys,json,hashlib;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}))", f("bovitmeny/kgfb-kitolto.zip")]).toString(), dir = f("bovitmeny/kgfb");
  assert.deepEqual(JSON.parse(z), Object.fromEntries(fs.readdirSync(dir).sort().map(n => ["kgfb-kitolto/" + n, crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, n))).digest("hex")])));
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")); assert.deepEqual(m.permissions, ["storage", "alarms"]); assert.equal(m.host_permissions, undefined); assert.deepEqual(m.content_scripts.map(x => x.matches).flat(), ["https://csikoscsapat.hu/kgfb.html*", "https://biztositasbazis.net/ovb-kgfb-casco/*", "https://ovb.biztositasbazis.net/ovb-kgfb-casco/*", "https://ovb.biztositasbazis.net/app-external/portal*"]);
  for (const n of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) assert.doesNotMatch(fs.readFileSync(path.join(dir, n), "utf8"), /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|\beval\s*\(|new Function|innerHTML|insertAdjacentHTML|console\.|storage\.(local|sync)|localStorage|sessionStorage|\bimport\s*\(|createElement\(["']script/, n);
  for (const n of ["kitolto.js", "portal.js"]) assert.doesNotMatch(fs.readFileSync(path.join(dir, n), "utf8"), /\.click\s*\(|MouseEvent|requestSubmit|\.submit\(/, "kattintani csak a vedelem.js tud");
});
test("katalógus: egyedi azonosítók, minden mező teljes, a kérdésekben nincs csendes alapérték", () => {
  assert.equal(new Set(K.MEZOK.map(m => m.id)).size, K.MEZOK.length); const cs = K.CSOPORTOK.map(x => x.id);
  for (const m of K.MEZOK) { assert.ok(cs.includes(m.cs), m.id); assert.ok(m.cimke && m.cel.length && ["", "kalk", "ajanlat"].includes(m.kell), m.id); if (m.tipus === "valaszto" || m.tipus === "pipa") assert.ok(m.opciok.length > 1, m.id); if (m.alap) assert.equal(K.hiba(m.id, m.alap), "", m.id); }
  assert.deepEqual(K.MEZOK.filter(m => m.alap).map(m => m.id).sort(), ["evfordulos", "fogyaszto", "hasznalat_modja", "jarmu_fajta", "jobbkormanyos", "lev_cim", "megszunes_oka"]);
  assert.ok(K.ASSZISZTENCIA.every(x => !x.alap));
});
test("normalizálás és ellenőrzés", () => {
  assert.equal(K.isoDatum("2027.02.20."), "2027-02-20"); assert.equal(K.isoDatum("2027.02.30."), ""); assert.equal(K.normal("telefon", "+36 (20) 123-4567"), "201234567"); assert.equal(K.normal("rendszam", "aa bb-123"), "AA BB-123");
  assert.equal(K.normal("hengerurtartalom", "1 598 cm³"), "1598"); assert.notEqual(K.hiba("nev", "<b>x</b>"), ""); assert.notEqual(K.hiba("bonusz", "B11"), ""); assert.equal(K.hiba("email", "x@example.test"), "");
});
test("listaelem-választás", () => {
  const t = (id, v) => K.terv({ [id]: v }).find(x => x.id === id); assert.equal(K.valaszt(t("gyartmany", "Opel"), ["Alfa", "Opel (D)"]), 1); assert.equal(K.valaszt(t("gyartmany", "Opel"), ["Opel (D)", "Opel (GB)"]), -2); assert.equal(K.valaszt(t("bonusz", "B1"), ["B10", "B1"]), 1);
  const S = ["2026.01.02. utáni a szerződés kezdete, vagy nincs ilyen", "2025.01.02. és 2026.01.01. közötti", "2024.01.02 és 2025.01.01. közötti"]; assert.equal(K.valaszt(t("folyamatos", "2024-06-01"), S), 2); assert.equal(K.valaszt(t("folyamatos", "2025-01-01"), S), 2); assert.equal(K.valaszt(t("folyamatos", "2026-05-01"), S), 0); assert.equal(K.valaszt(t("folyamatos", "2027-05-01"), S), 0); assert.equal(K.valaszt(t("folyamatos", "1990-05-01"), S), -1);
  assert.equal(K.valaszt(t("tovabbi_autok", "1"), ["0 db", "1 db", "10 db vagy több"]), 1);
});
test("évforduló: 45 nap alatt figyelmeztet, 30 alatt megállít", () => {
  const sz = n => K.ellenoriz({ evfordulo: K.napPlusz("2027-01-01", n) }, {}, "2027-01-01").map(x => x.szint).join(); assert.equal(sz(45), ""); assert.equal(sz(44), "figyelem"); assert.equal(sz(30), "figyelem"); assert.equal(sz(29), "stop"); assert.equal(sz(-1), "stop");
});
test("keresztellenőrzés", () => {
  const r = (a, k) => K.ellenoriz(a, k, "2027-01-01").map(x => x.szoveg).join("|"); assert.match(r({}, { rendszam_forgalmi: "AAAA001", rendszam_kotveny: "AAAA002" }), /rendszám/); assert.equal(r({}, { rendszam_forgalmi: "AAAA-001", rendszam_kotveny: "aaaa001" }), ""); assert.match(r({ nev: "Próba Péter" }, { nev_szerzodo: "Minta Mária" }), /szerződője/); assert.equal(r({ nev: "Próba Péter" }, { nev_szerzodo: "DR. PRÓBA PÉTER" }), ""); assert.match(r({ alvazszam: "W0L123" }), /6 karakter/); assert.match(r({ szul_datum: "1990-01-01", elso_jogsi: "2000-01-01" }), /születési/);
});
test("linknév: jó és rossz bemenetek, a katalógus és a profil.js egyformán dönt", () => {
  const jo = [["https://me.ovb.hu/Proba.Anna/", "proba.anna"], ["me.ovb.hu/proba-anna", "proba-anna"], ["https://biztositasbazis.net/ovb-kgfb-casco/start?name=proba.anna#/Alapadatok", "proba.anna"], ["https://biztositasbazis.net/ovb-kgfb-casco/start?x=1&name=proba", "proba"], [" proba.anna ", "proba.anna"]], rossz = ["", "a", "https://gonosz.test/proba", "https://me.ovb.hu.gonosz.test/proba/", "https://gonosz.test/?u=me.ovb.hu/proba", "https://me.ovb.hu/a%2f..%2fb/", "../../x", "proba?x=1", "javascript:alert(1)", "próba", "https://me.ovb.hu/proba/tovabb", "-proba", "x".repeat(62), "https://biztositasbazis.net/mas/start?name=proba", null];
  const w = { location: { pathname: "/kgfb.html" }, addEventListener() {}, setTimeout() {} }; w.window = w.self = w.top = w; vm.runInNewContext(fs.readFileSync(f("profil.js"), "utf8"), w); const P = w.CSKP.linknev;   // a profil.js mása ugyanúgy döntsön
  for (const [b, k] of jo) { assert.equal(K.slugBelole(b), k); assert.equal(P(b), k); } for (const b of rossz) { assert.equal(K.slugBelole(b), "", b); assert.equal(P(b), "", b); }
  assert.equal(K.celCim("proba.anna"), "https://biztositasbazis.net/ovb-kgfb-casco/start?name=proba.anna"); assert.equal(K.celCim("a&b=c"), "");
});
test("évfordulós link: csak a pontos alak, a cím a darabokból épül", () => {
  const H = "0123456789abcdef".repeat(2) + "01234567", jo = `https://ovb.biztositasbazis.net/app-external/portal#/Azonositas/10000001/${H}/OVB_TARIFA_INDITAS/2/000001/80000000001/2027-03-21`;
  assert.deepEqual(K.evLink("  " + jo + "\n"), { cim: jo, evfordulo: "2027-03-21", tanacsado: "000001" });
  const c = (a, b) => { assert.ok(jo.includes(a), a); return jo.replace(a, b); };
  for (const [nev, r] of Object.entries({ üres: "", http: c("https", "http"), "hasonló host": c("biztositasbazis.net", "biztositasbazis.net.gonosz.test"), "host aldomain": c("ovb.b", "x.ovb.b"), "aldomain nélkül": c("ovb.b", "b"), kötőjel: c("ovb.b", "ovb-b"), "cirill betű": c("ovb.b", "оvb.b"), felhasználó: c("https://", "https://ovb.biztositasbazis.net@gonosz.test/"), "felhasználó 2": c("https://", "https://a:b@"), port: c(".net/", ".net:443/"), "más út": c("app-external", "app-internal"), "út + /": c("portal#", "portal/#"), lekérdezés: c("portal#", "portal?x=1#"), "../": c("portal#", "x/../portal#"), "más művelet": c("OVB_TARIFA_INDITAS", "OVB_TORLES"), "más hash": c("Azonositas", "Belepes"), "plusz rész": jo + "/x", "záró /": jo + "/", "hiányzó rész": c("/000001", ""), "rövid token": c(H, "abc"), "nem hexa": c(H, "g" + H.slice(1)), "hosszú token": c(H, H.repeat(4)), "rossz nap": c("2027-03-21", "2027-02-30"), "5 jegyű kód": c("/000001", "/00001"), javascript: "javascript:alert(1)//" + jo, data: "data:text/html," + jo, átirányítás: "https://eur01.safelinks.protection.outlook.com/?url=" + encodeURIComponent(jo), "google átirányítás": "https://www.google.com/url?q=" + jo, "két link": jo + " " + jo, szóköz: c("#/", "# /"), sortörés: c("#/", "#\n/"), markdown: "[Elkezdem](" + jo + ")", kódolt: c("#/", "#%2F"), hosszú: jo + "?" + "a".repeat(400) })) assert.equal(K.evLink(r), null, nev);
  for (const r of [null, undefined, 5, {}, [jo]]) assert.equal(K.evLink(r), null);
});
test("azonosító kód és a link módú csomag", () => {
  assert.equal(K.kodHiba("19800506", "szemely", "2027-01-01"), ""); for (const k of ["", "1980050", "198005066", "19801306", "19800230", "20280101", "abcdefgh"]) assert.notEqual(K.kodHiba(k, "szemely", "2027-01-01"), "", k); assert.equal(K.kodHiba("99999999", "ceg"), ""); assert.notEqual(K.kodHiba("9999999", "ceg"), "");
  const H = "ab".repeat(20), link = `https://ovb.biztositasbazis.net/app-external/portal#/Azonositas/1/${H}/OVB_TARIFA_INDITAS/2/000001/8/2027-03-21`, cs = { katalogus: K.KATALOGUS, mod: "link", fokozat: 1, link, kod: "19800506", asszisztencia: "nem", adat: { megszunes_oka: "Szerződő általi felmondás", muszaki_180: "Nem" } };
  assert.deepEqual(K.csomagEllenoriz(cs), cs); const b = K.csomagEllenoriz(cs, true); assert.equal("link" in b || "kod" in b || "slug" in b, false, "a számoló lapja se linket, se kódot nem kap"); assert.equal(K.csomagEllenoriz({ ...cs, link: link + "/" }), null); assert.equal(K.csomagEllenoriz({ ...cs, adat: { ...cs.adat, bonusz: "B10" } }), null, "nem kért mező");
  assert.deepEqual(K.hianyzo({}, "", "link").sort(), ["km_ora", "megszunes_oka", "muszaki_180"]); assert.equal(K.ATNEZES.length, 14); assert.ok(K.hianyzo({ gyerek24: "Igen" }, "kalk").includes("gyerek_szul")); assert.ok(!K.hianyzo({ gyerek24: "Nem" }, "kalk").includes("gyerek_szul"));
});
test("kilométeróra: a tavalyi csak viszonyítás, a különbséget és a kirívó eltérést jelzi", () => {
  const a = (...x) => { const r = K.kmAllapot(...x); return [r.jel, r.kul, r.savon]; };
  assert.deepEqual(a("89091", "84200"), ["jo", 4891, false]); assert.deepEqual(a("84200", "84200"), ["azonos", 0, false]); assert.deepEqual(a("8420", "84200"), ["kisebb", -75780, false]); for (const [m, t] of [["", "84200"], ["84200", ""], ["x", "1"], ["1", "1500001"], [undefined, undefined]]) assert.deepEqual(a(m, t), ["", 0, false]);
  const S = (kul, b, k) => K.kmAllapot(String(100000 + kul), "100000", b, k).savon; assert.equal(S(4891, "2.501-5.000 km", "0-2.500 km"), false); assert.equal(S(30000, "2.501-5.000 km", "0-2.500 km"), true); assert.equal(S(3000, "20.001-25.000 km", "0-2.500 km"), true); assert.equal(S(90000, "50.001 km-től", "0-2.500 km"), false); assert.equal(S(12000, "5.001-7.500 km"), false); assert.equal(S(14000, "5.001-7.500 km"), true); assert.equal(S(99999, ""), false);
  assert.ok(K.kmJo("0") && K.kmJo("1500000") && !K.kmJo("1500001") && !K.kmJo("-1") && !K.kmJo("8 4"));
  assert.equal(K.TERKEP.km_tavaly, undefined, "nem űrlapmező"); assert.ok(!K.terv({ km_ora: "5", km_tavaly: "4" }).some(e => e.id === "km_tavaly" || e.ertek === "4")); const cs = { katalogus: K.KATALOGUS, mod: "link", fokozat: 1, link: "", kod: "", asszisztencia: "nem", adat: { megszunes_oka: "Szerződő általi felmondás", muszaki_180: "Nem" } }; assert.ok(K.csomagEllenoriz(cs, true)); assert.equal(K.csomagEllenoriz({ ...cs, adat: { ...cs.adat, km_tavaly: "84200" } }, true), null, "a bővítménynek átadott csomagban nem lehet");
  const T = v => jszt(hatter({}).g.kgTisztit_({ km_tavaly: { ertek: v, biztonsag: "magas" } })).km_tavaly?.ertek; for (const [be, ki] of [["84200", "84200"], ["84 200 km", "84200"], ["84.200 km", "84200"], ["84.000", "84000"], ["1.234.567", "1234567"], [0, "0"], ["1500001", undefined], ["kb. 84200", undefined], ["84,2 ezer", undefined], ["-5", undefined]]) assert.equal(T(be), ki, String(be));
});
test("belépés: csak aktív, regisztrált tag", () => {
  const u = tagok(); u["i@example.test"] = { role: "bl", inaktiv: true }; u["s@example.test"] = { name: "szerep nélkül" }; u["x@example.test"] = { role: "valami", extra: [{ role: "reprezentans" }] }; const S = hatter(u);
  assert.equal(JSON.parse(S.g.doPost({ postData: { contents: '{"action":"ugyek","idToken":"hamis"}' } })).kod, "auth"); assert.equal(JSON.parse(S.g.doPost({ postData: { contents: "nem json" } })).kod, "keres"); assert.equal(S.hiv("idegen@example.test", "ugyek").kod, "nemtag"); assert.equal(S.hiv("i@example.test", "ugyek").kod, "inaktiv"); assert.equal(S.hiv("s@example.test", "ugyek").kod, "nemtag"); assert.equal(S.hiv("x@example.test", "ugyek").ok, true); for (const x of ["toString", "link", "link_mentes"]) assert.equal(S.hiv(A, x).kod, "keres"); assert.equal(S.hiv(A, "beallitas").kod, "keres");
  S.fsHiba = true; assert.equal(S.hiv(A, "ugyek").kod, "hiba", "Firestore-hibánál nem enged be");
});
test("ügyek: hozzájárulás, tulajdonos, fájltípus, törlés, 30 nap", () => {
  const S = hatter(tagok()); assert.equal(S.hiv(A, "uj_ugy", { hozzajarulas: true }).kod, "nincs_beallitva"); S.g.beallitas(); S.g.beallitas(); assert.equal(S.trig.length, 1, "egyetlen időzítő"); assert.equal(S.hiv(A, "uj_ugy", {}).kod, "hozzajarulas");
  const u = S.hiv(A, "uj_ugy", { hozzajarulas: true }), id = u.id; assert.ok(JSON.parse(S.P["ugy_" + id]).h > 0, "a hozzájárulás ideje megvan"); const fel = S.hiv(A, "feltolt", { ugy: id, hely: "forgalmi", adat: JPG, nev: "titkos név.jpg" }); assert.ok(fel.ok); assert.ok(!Object.values(S.D).some(x => /titkos/.test(x.name)));
  assert.equal(S.hiv(A, "feltolt", { ugy: id, hely: "forgalmi", adat: Buffer.from("<html>nem kép, hanem más</html>").toString("base64") }).kod, "tipus"); assert.equal(S.hiv(A, "feltolt", { ugy: id, hely: "constructor", adat: JPG }).kod, "keres"); assert.equal(S.hiv(A, "feltolt", { ugy: id, hely: "forgalmi", adat: "A".repeat(9e6) }).kod, "meret");
  for (const x of ["ugy", "feltolt", "kinyeres", "ugy_torles", "fajl_torles"]) assert.equal(S.hiv(B, x, { ugy: id, hely: "forgalmi", adat: JPG, fajl: fel.fajl }).kod, "nincs_ugy", "idegen: " + x); assert.equal(S.hiv(ADM, "ugy", { ugy: id }).ok, true, "admin láthatja"); assert.equal(S.hiv(B, "ugyek").ugyek.length, 0); assert.deepEqual(Object.keys(S.hiv(A, "ugyek").ugyek[0]).sort(), ["id", "kiolvasva", "lejar", "letrejott"]);
  const m2 = S.hiv(B, "uj_ugy", { hozzajarulas: true }).id, f2 = S.hiv(B, "feltolt", { ugy: m2, hely: "lakcim", adat: JPG }).fajl; assert.equal(S.hiv(A, "fajl_torles", { ugy: id, fajl: f2 }).kod, "nincs_fajl", "másik ügy fájlja nem törölhető"); assert.equal(S.hiv(A, "fajl_torles", { ugy: id, fajl: fel.fajl }).ok, true); assert.equal(S.D[fel.fajl], undefined);
  assert.equal(S.hiv(A, "ugy_torles", { ugy: id }).ok, true); assert.equal(S.P["ugy_" + id], undefined); assert.ok(!Object.values(S.D).some(x => x.name === id));
  S.most += 29 * 864e5; S.g.napiTorles(); assert.ok(S.P["ugy_" + m2]); S.most += 864e5; S.g.napiTorles(); assert.equal(S.P["ugy_" + m2], undefined); assert.equal(Object.keys(S.D).length, 1, "csak a gyűjtőmappa maradt"); assert.ok(!Object.keys(S.P).some(k => k.startsWith("nap_") && k.slice(4, 12) < S.g.kgNap_()));
  const m3 = S.hiv(A, "uj_ugy", { hozzajarulas: true }).id, rek = JSON.parse(S.P["ugy_" + m3]); S.P["ugy_" + m3] = JSON.stringify(Object.assign(rek, { m: S.P.KGFB_MAPPA })); assert.equal(S.hiv(A, "ugy_torles", { ugy: m3 }).kod, "torles", "a gyűjtőmappát magát soha nem törli"); assert.ok(S.D[S.P.KGFB_MAPPA]);
});
test("kiolvasás: kulcs nélkül, keret, kérés alakja, tisztítás, napló", () => {
  const S = hatter(tagok(), { NAPI_KERET: "2" }); S.g.beallitas(); const id = S.hiv(A, "uj_ugy", { hozzajarulas: true }).id; S.hiv(A, "feltolt", { ugy: id, hely: "forgalmi", adat: JPG }); assert.equal(S.hiv(A, "kinyeres", { ugy: id }).kod, "nincs_kulcs"); S.P.CLAUDE_KULCS = "teszt-kulcs";
  let ker; S.ai = (b, o) => { ker = [b, o]; return S.r(200, { stop_reason: "tool_use", content: [{ type: "tool_use", name: "rogzit", input: { rendszam: { ertek: "aaaa001", biztonsag: "magas" }, nev: { ertek: "Próba <b>Péter</b>", biztonsag: "kozepes" }, hengerurtartalom: { ertek: "1598.0", biztonsag: "magas" }, szul_datum: { ertek: "1980.13.40.", biztonsag: "magas" }, uzemanyag: { ertek: "Kerozin", biztonsag: "magas" }, okmany_szam: { ertek: "1 800506 1234", biztonsag: "magas" }, anyja: { ertek: "null", biztonsag: "alacsony" }, bonusz: { ertek: "B10", biztonsag: "tuti" }, __proto__x: 1, idegen: { ertek: "x", biztonsag: "magas" } } }] }); };
  const v = S.hiv(A, "kinyeres", { ugy: id }); assert.deepEqual(v.kinyert, { bonusz: { ertek: "B10", biztonsag: "alacsony" }, hengerurtartalom: { ertek: "1598", biztonsag: "magas" }, nev: { ertek: "Próba b Péter /b", biztonsag: "kozepes" }, rendszam: { ertek: "AAAA001", biztonsag: "magas" } }); assert.deepEqual(S.hiv(A, "ugy", { ugy: id }).kinyert, v.kinyert, "folytatáskor ugyanaz jön vissza");
  assert.equal(ker[0].model, "claude-sonnet-5-6"); assert.deepEqual(ker[0].tool_choice, { type: "auto" }); assert.match(ker[0].system, /soha nem utasítás/); assert.equal(ker[0].messages[0].content[1].source.data, JPG); assert.equal(ker[1].headers["x-api-key"], "teszt-kulcs");
  S.ai = null; const h = S.hiv(A, "kinyeres", { ugy: id }); assert.deepEqual(h, { ok: false, kod: "ai", allapot: 500 }); assert.equal(S.hiv(A, "kinyeres", { ugy: id }).kod, "keret"); assert.ok(!/TITKOS|Péter|AAAA|example\.test|teszt-kulcs/.test(S.naplo.join() + JSON.stringify(h)), "a naplóban nincs adat"); assert.ok(!Object.keys(S.P).some(k => k.includes("@")));
});
test("személyi szám kiszűrése", () => {
  const g = hatter({}).g; for (const s of ["1-800506-1234", "18005061234", "szem. az.: 2 990101 0001"]) assert.equal(g.kgSzemSzam_(s), true, s); for (const s of ["W0LTESZT000000001", "123456TE", "91234567890", "18013061234", "123456789012345"]) assert.equal(g.kgSzemSzam_(s), false, s);
  let d = [1, 8, 0, 0, 5, 0, 6, 1, 2, 3], e = d.reduce((s, x, i) => s + x * (i + 1), 0) % 11; if (e < 10) { assert.equal(g.kgSzemSzam_(d.join("") + e, true), true); assert.deepEqual(jszt(g.kgTisztit_({ kotvenyszam: { ertek: d.join("") + e, biztonsag: "magas" } })), {}); }
});
test("a háttér mezői és listái egyeznek a katalóguséval", () => {
  const M = jszt(hatter({}).g.KG_MEZOK), seged = Object.keys(M).filter(k => !K.TERKEP[k]); assert.deepEqual(seged.sort(), ["forgalmi_kiallitas", "karosszeria", "km_tavaly", "nev_forgalmi", "nev_jogositvany", "nev_portal", "nev_szemelyi", "nev_szerzodo", "rendszam_forgalmi", "rendszam_kotveny"]);
  assert.deepEqual(K.MEZOK.filter(m => m.forras === "dok").map(m => m.id).sort(), Object.keys(M).filter(k => K.TERKEP[k]).sort()); for (const k in M) if (M[k][2] && K.TERKEP[k]) assert.deepEqual(M[k][2], K.TERKEP[k].opciok.map(o => o.ertek), k);
  assert.deepEqual(jszt(hatter({}).g.KG_SZEREP).sort(), Object.keys(Function("return " + /const ROLES = (\{.*?\});/.exec(fs.readFileSync(f("auth.js"), "utf8"))[1])()).sort(), "szerepek = auth.js ROLES");
});
test("fokozat: szigorú 1 | 2 | 3, és amit megkövetel", () => {
  const adat = JSON.parse(/ADAT = (\{[\s\S]*?\})\nSLUG/.exec(fs.readFileSync(f("tools/kgfb/kozos.py"), "utf8"))[1].replace(/EVF\.isoformat\(\)/g, '"2027-03-21"')), cs = { katalogus: K.KATALOGUS, mod: "uj", slug: "a.b", fokozat: 3, asszisztencia: "nem", adat };
  for (const n of [1, 2, 3]) assert.equal(K.csomagEllenoriz({ ...cs, fokozat: n }).fokozat, n); for (const n of [0, 4, "3", null, undefined, true, [3]]) assert.equal(K.csomagEllenoriz({ ...cs, fokozat: n }), null, String(n));
  const e1 = Object.fromEntries(Object.entries(adat).filter(([k]) => K.fokozatKell(K.TERKEP[k], 1))); assert.ok(Object.keys(e1).length < Object.keys(adat).length && !("anyja" in e1)); assert.ok(K.csomagEllenoriz({ ...cs, fokozat: 1, asszisztencia: "", adat: e1 }), "az 1. fokozat a díjszámítás mezőivel, asszisztencia nélkül is mehet");
  for (const n of [2, 3]) { assert.equal(K.csomagEllenoriz({ ...cs, fokozat: n, adat: e1 }), null, "ajánlati adat nélkül nem"); assert.equal(K.csomagEllenoriz({ ...cs, fokozat: n, asszisztencia: "" }), null, "asszisztencia nélkül nem"); }
  assert.deepEqual(K.MEZOK.filter(m => m.kell === "kalk" && !K.fokozatKell(m, 1)).map(m => m.id), [], "az 1. fokozat minden kötelező mezője el is jut a számolóba"); assert.equal(K.csomagEllenoriz({ ...cs, katalogus: K.KATALOGUS - 1 }), null, "régi oldal, új bővítmény"); 
});
test("karosszéria: csak a rajzhoz, nem űrlapmező", () => {
  const g = hatter({}).g, M = jszt(g.KG_MEZOK), KAR = Object.keys(Function("return " + /var KAROK = (\{[\s\S]*?\n  \});?\n/.exec(fs.readFileSync(f("kgfb.js"), "utf8"))[1].replace(/;$/, ""))());
  assert.deepEqual(M.karosszeria[2], KAR, "a háttér listája = az oldal rajzai"); assert.equal(K.TERKEP.karosszeria, undefined); assert.ok(!K.terv({ karosszeria: "SUV" }).some(e => e.id === "karosszeria" || e.ertek === "SUV"));
  const T = v => jszt(g.kgTisztit_({ karosszeria: { ertek: v, biztonsag: "kozepes" } })).karosszeria?.ertek; assert.equal(T("Kombi"), "Kombi"); assert.equal(T("Limuzin"), undefined); assert.equal(T(null), undefined);
  const cs = { katalogus: K.KATALOGUS, mod: "link", fokozat: 1, link: "", kod: "", asszisztencia: "nem", adat: { megszunes_oka: "Szerződő általi felmondás", muszaki_180: "Nem" } }; assert.ok(K.csomagEllenoriz(cs, true)); assert.equal(K.csomagEllenoriz({ ...cs, adat: { ...cs.adat, karosszeria: "SUV" } }, true), null, "a bővítmény csomagjában nem lehet");
  assert.match(g.KG_UTASITAS, /Egyetlen kivétel a karosszeria mező/);
});
