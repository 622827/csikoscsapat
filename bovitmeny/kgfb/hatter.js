/* Háttér: egyetlen futó munka, csak a memóriában (chrome.storage.session), legfeljebb 30 percig. Hálózati kérést nem indít.
   Adatot csak a csikoscsapat.hu/kgfb.html-től fogad, és csak annak a lapnak adja oda, amelyet ő maga nyitott meg.
   A végső jóváhagyás (3. fokozat) állapota is itt él, hogy a lapok újratöltése vagy a háttér leállása se hozhasson második gombnyomást:
   veg.jv: null → "var" (az oldal mutatja) → "jovahagyva" (valódi kattintás) → veg.elhasznalva = true, MIELŐTT a gomb megnyomódna. Ugyanekkor az ügy lenyomata tartósan is bekerül (chrome.storage.local "lezart"), hogy azt az ügyet soha többé ne lehessen újraindítani. Elhasznált jóváhagyás után ugyanebben a munkában új csak akkor kérhető, ha a számoló lapja biztosan NEM nyomta meg.
   Kérdések: m.kerdes = { azon, lista }; a választ az oldal adja, mi továbbítjuk. Bankadatot nem tárolunk, csak továbbadjuk. Az oldal bezárható: újranyitva az "allapot" kérésre mindent megkap.
   Tartós tárban (local) csak ennyi van: lezárt ügyek lenyomata és a számoló nyilatkozatainak szövege. Ügyféladat soha. */
"use strict";
importScripts("mezok.js");
const TTL = 30 * 60 * 1000, JV_TTL = 5 * 60 * 1000, KULCS = "munka", tar = chrome.storage.session;
let sor = Promise.resolve();   // a kérések egymás után futnak: a megnyíló lap nem kérdezhet előbb, mint hogy a munka a lapjához van kötve
const sorban = f => (sor = sor.then(f, f));

const torol = async () => { await tar.remove(KULCS); await chrome.alarms.clear("lejar"); await chrome.alarms.clear("jv"); };
const ment = m => tar.set({ [KULCS]: m });
async function munka() {
  const m = (await tar.get(KULCS))[KULCS]; if (!m) return null;
  if (!(m.lejar > Date.now())) { if (!(m.veg && m.veg.elhasznalva)) { await lezaras(m, "lejart", { cim: "Lejárt az idő", szoveg: "A válaszaid megvannak, a Folytatással újraindul.", mod: "vege" }); } else await eredmeny(m, "bizonytalan"); return null; }
  return m;
}
function honnan(s) { try { const u = new URL(s.url); return s.id === chrome.runtime.id && s.frameId === 0 && s.tab ? u : null; } catch (e) { return null; } }
const oldalrol = u => !!u && u.origin === "https://csikoscsapat.hu" && u.pathname === "/kgfb.html";
const szamolobol = (u, mod) => !!u && u.origin === (mod === "link" ? KGFB.LINK_HOST : KGFB.CEL_HOST) && u.pathname.startsWith(KGFB.CEL_UT);   // a két út külön aldomain: egymás munkáját nem kapják meg
const portalrol = (u, mod) => mod === "link" && !!u && u.origin === KGFB.LINK_HOST && u.pathname === KGFB.PORTAL_UT;

const sha = async t => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), b => b.toString(16).padStart(2, "0")).join("");
/* ---------- lezárt ügyek: az utolsó gomb megnyomása után soha nem indítható újra ---------- */
const lezartak = async () => (await chrome.storage.local.get("lezart")).lezart || {};
async function lezar(ugy, be) { if (!ugy) return; const l = await lezartak(), k = await sha("kgfb|" + ugy), most = Date.now(); for (const x of Object.keys(l)) if (most - l[x] > 400 * 864e5) delete l[x]; if (be) l[k] = most; else delete l[k]; await chrome.storage.local.set({ lezart: l }); }
const lezart = async ugy => !!ugy && !!(await lezartak())[await sha("kgfb|" + ugy)];

/* ---------- értesítések: név, rendszám, összeg soha nincs bennük ---------- */
const ERT = {
  kerdes: ["Kérdésem van a KGFB-hez", "Válaszolj a csikoscsapat.hu-n, utána magától folytatódik.", "oldal"], jovahagyas: ["Kész az ajánlat, rád vár", "Nézd át az összesítőt, és hagyd jóvá a kötést.", "oldal"], kod: ["Megerősítő kódot kér a számoló", "Ehhez nem nyúlok. Nézd meg a számoló lapját.", "lap"],
  biztonsagi: ["Biztonsági ellenőrzés", "A számolóban nyomd meg a Tovább gombot a középső ablakban.", "lap"], eloterbe: ["Hozd előre a számoló lapját", "Ott kell folytatni. Kattints ide.", "lap"],
  kesz: ["Elment az ajánlat", "A számoló sikeres ajánlattételt jelzett.", "oldal"], mentve: ["Elmentettem a számolóban", "A mentés sikerült.", "oldal"], hiba: ["Megállt a KGFB kitöltés", "Nézd meg a csikoscsapat.hu-n, mi történt.", "oldal"], bizonytalan: ["Nem tudom biztosan, elment-e", "Nézd meg a számolóban. Újra ne indítsd.", "oldal"], lejart: ["Lejárt a KGFB kitöltés", "A válaszaid megvannak, az oldalon a Folytatással újraindul.", "oldal"]
};
async function latja(tab) { try { const t = await chrome.tabs.get(tab); return t.active && (await chrome.windows.get(t.windowId)).focused; } catch (e) { return false; } }
/* egyedi: ugyanarról kétszer nem szólunk. Ha az a lap van elöl, amelyen a teendő van, nem szólunk. */
async function ertesit(m, mi, egyedi) {
  const e = ERT[mi]; if (!e) return; if (m.ert) { if (m.ert[mi] === String(egyedi)) return; m.ert[mi] = String(egyedi); }
  if (await latja(e[2] === "lap" ? m.lap : m.oldal)) return; try { await chrome.notifications.create("kgfb-" + mi, { type: "basic", iconUrl: "ikon-128.png", title: e[0], message: e[1] }); } catch (x) { /* kikapcsolt értesítés nem állíthat meg semmit */ }
}
const ertTorol = async (...mi) => { for (const x of mi) try { await chrome.notifications.clear("kgfb-" + x); } catch (e) { /* nincs ilyen */ } };
async function elore(tab) { const l = await chrome.tabs.update(tab, { active: true }); await chrome.windows.update(l.windowId, { focused: true }); }
chrome.notifications.onClicked.addListener(id => { sorban(async () => {
  const mi = id.replace(/^kgfb-/, ""), e = ERT[mi], m = await munka(), u = (await tar.get("utolso")).utolso || {}; if (!e) return; await ertTorol(mi);
  const cel = e[2] === "lap" ? m && m.lap : m ? m.oldal : u.oldal; if (cel && (e[2] === "lap" || await elsz(cel))) try { return await elore(cel); } catch (x) { /* bezárták */ }
  await chrome.tabs.create({ url: "https://csikoscsapat.hu/kgfb.html", active: true });
}); });

/* ---------- az oldal és a munka kapcsolata ---------- */
const elsz = tab => chrome.tabs.sendMessage(tab, { t: "elsz" }, { frameId: 0 }).then(v => v === true, () => false);
/* A munka egyetlen KGFB-laphoz tartozik. Ha az már nincs meg (bezárták, elnavigáltak), egy újonnan nyitott átveheti. */
async function enyem(m, tab) { if (m.oldal === tab) return true; if (await elsz(m.oldal)) return false; m.oldal = tab; await ment(m); return true; }
const allapotKep = m => ({ fut: true, ugy: m.ugy, fokozat: m.fokozat, allas: m.allas || null, kerdes: m.kerdes || null, lejar: m.lejar, elhasznalva: !!(m.veg && m.veg.elhasznalva) });
const hirdAllapot = m => chrome.tabs.sendMessage(m.oldal, { t: "allapot", a: allapotKep(m) }, { frameId: 0 }).then(() => true, () => false);
/* vége: mi = elkuldve | mentve | hiba | bizonytalan | kezzel | lejart | leallitva. Az ügyféladat törlődik, csak az marad meg, hogy melyik ügy hogyan ért véget. */
async function lezaras(m, mi, allas) {
  await torol(); await ertTorol("kerdes", "jovahagyas", "biztonsagi", "eloterbe", "kod"); const u = { ugy: m.ugy, fokozat: m.fokozat, mi, allas: allas || m.allas || null, oldal: m.oldal, mikor: Date.now() }; await tar.set({ utolso: u });
  await chrome.tabs.sendMessage(m.oldal, { t: "allapot", a: { fut: false, utolso: u } }, { frameId: 0 }).catch(() => {});
  const e = { elkuldve: "kesz", mentve: "mentve", hiba: "hiba", bizonytalan: "bizonytalan", lejart: "lejart" }[mi]; if (e) await ertesit(m, e, u.mikor);
}

async function indit(csomag, oldal) {
  const cs = KGFB.csomagEllenoriz(csomag); if (!cs) return { ok: false, hiba: "adat" }; if (await lezart(cs.ugy)) return { ok: false, hiba: "lezart" };
  const regi = await munka(); if (regi) { if (regi.veg && regi.veg.elhasznalva) { await hird(regi, { mi: "bizonytalan" }); await lezaras(regi, "bizonytalan"); } else await szamolonak(regi, { t: "leallit" }); await torol(); } await tar.remove("utolso");
  const lejar = Date.now() + TTL, lap = await chrome.tabs.create({ url: cs.mod === "link" ? cs.link : KGFB.celCim(cs.slug), active: false });   // háttérben: az embernek nem kell a számolóban lennie
  await ment({ lap: lap.id, oldal, lejar, mod: cs.mod, fokozat: cs.fokozat, ugy: cs.ugy, egyszer: {}, ert: {}, csomag: cs, veg: null, kerdes: null, allas: null });
  await chrome.alarms.create("lejar", { when: lejar });
  return { ok: true };
}
async function hosszabbit(m) { m.lejar = Date.now() + TTL; await chrome.alarms.create("lejar", { when: m.lejar }); }

/* ---------- végső jóváhagyás (3. fokozat) ---------- */
const veletlen = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
const MEZOI = ["nev", "rendszam", "cim", "biztosito", "dij", "kezdet", "bonusz"], UT = /^#\/Nyilatkozatok\/([^/?#]{1,80})(\/[^?#]{0,80})?$/i;   // a számoló a lap nevében nem különböztet kis- és nagybetűt
function osszegTiszta(o) {   // csak a hét ismert szöveg; a négy fontos kötelező
  if (!o || typeof o !== "object") return null; const ki = {};
  for (const k of MEZOI) { const v = o[k]; if (typeof v !== "string" || v.length > 160 || /[<>\u0000-\u001f]/.test(v)) return null; ki[k] = v; }
  return ki.nev && ki.rendszam && ki.biztosito && /^\d{4,7}$/.test(ki.dij) ? ki : null;
}
/* Az összesítő darabjai útközben, a számoló lapjairól (veg előtt): c = alapadatok, v = választott biztosító és díj, e = ajánlati adatok. A v és az e a tarifa azonosítójához kötve. */
const szo = (v, n = 160) => typeof v === "string" && v.length <= n && !/[<>\u0000-\u001f]/.test(v) ? v.trim() : "";
const tidJo = t => typeof t === "string" && /^[^/?#<>\s]{1,80}$/.test(t);
function osszeallit(g, vart, tid) {   // { osszeg, miert }: bármi kétséges, nincs összesítő
  const baj = miert => ({ osszeg: null, miert }), { c, v, e } = g || {}; if (!v) return baj("valasztas"); if (!e) return baj("adat"); if (!tidJo(tid) || v.tid !== tid || e.tid !== tid) return baj("tarifa");
  const irsz = e.irsz || (c && c.irsz) || "", tel = e.telepules || (c && c.telepules) || "", teljes = irsz && tel && e.utca && e.hazszam;
  if ((c && c.nev && !KGFB.azonos(c.nev, e.nev)) || (c && c.rendszam && !KGFB.azonos(c.rendszam, e.rendszam)) || (vart.nev && !KGFB.azonos(vart.nev, e.nev)) || (vart.rendszam && !KGFB.azonos(vart.rendszam, e.rendszam))) return baj("elter");
  const o = osszegTiszta({ nev: e.nev, rendszam: e.rendszam, cim: teljes ? (irsz + " " + tel + ", " + e.utca + " " + e.hazszam + (e.tobbi ? ", " + e.tobbi : "")).slice(0, 160) : "", biztosito: v.biztosito, dij: v.dij, kezdet: v.kezdet || "", bonusz: v.bonusz || "" });
  return o ? { osszeg: o, miert: "" } : baj("adat");
}
/* a nyilatkozatok listája: a pontos szöveg és a kötelezőség; a jóváhagyás lenyomatába is ez kerül */
function nyilTiszta(l) { return Array.isArray(l) && l.length > 0 && l.length <= 60 && l.every(x => x && typeof x.szoveg === "string" && x.szoveg.length > 4 && x.szoveg.length <= 3000 && (x.kell === null || typeof x.kell === "boolean")) ? l.map(x => ({ szoveg: x.szoveg, kell: x.kell })) : null; }
const vegAdat = m => ({ vart: m.veg.vart, osszeg: m.veg.osszeg, miert: m.veg.miert, tid: m.veg.tid, lejar: m.lejar });
const tarifaJo = (m, u) => typeof u.ut === "string" && UT.test(u.ut) && UT.exec(u.ut)[1] === m.veg.tid && u.tid === m.veg.tid;   // a cím és a lapon kiírt azonosító is a kiválasztotté
const lenyomat = (o, ut, lap, nyil) => sha(JSON.stringify([MEZOI.map(k => o[k]), ut, lap, nyil.map(x => [x.szoveg, x.kell])]));
/* üzenet a csikoscsapat.hu lapjának / a számoló lapjának; igaz, ha megkapta */
const hird = (m, u) => chrome.tabs.sendMessage(m.oldal, Object.assign({ t: "jv" }, u), { frameId: 0 }).then(() => true, () => false);
const szamolonak = (m, u) => chrome.tabs.sendMessage(m.lap, u, { frameId: 0 }).then(() => true, () => false);
const jvEl = m => { const j = m.veg && m.veg.jv; return j && j.lejar > Date.now() ? j : null; };
async function jvVissza(m, mi) { if (!m.veg || !m.veg.jv) return; m.veg.jv = null; await chrome.alarms.clear("jv"); await ment(m); await hird(m, { mi }); }
async function eredmeny(m, mi) { await hird(m, { mi }); await lezaras(m, mi); }

const SZAMOLO = {
  /* a számoló lapja befejezte vagy feladta: mi = mentve | hiba | leallitva */
  vege: async (m, u) => { const a = { cim: szo(u.cim, 120), szoveg: szo(u.szoveg, 500), mod: "vege" }; if (m.veg && m.veg.elhasznalva) await eredmeny(m, "bizonytalan"); else { if (m.veg && m.veg.jv) await jvVissza(m, "vissza"); await lezaras(m, ["mentve", "leallitva"].includes(u.mi) ? u.mi : "hiba", a); } return { ok: true }; },
  allas: async (m, u) => { m.allas = { cim: szo(u.cim, 120), szoveg: szo(u.szoveg, 500), mod: szo(u.mod, 10) }; await ment(m); await hirdAllapot(m); return { ok: true }; },
  /* kérdések az oldalnak: egy lapról mind egyszerre. Vissza: azonosító; a válasz külön üzenetben jön. */
  kerdez: async (m, u) => {
    if (!Array.isArray(u.lista) || !u.lista.length || u.lista.length > 80 || JSON.stringify(u.lista).length > 400000) return { ok: false }; m.kerdes = { azon: veletlen(), cim: szo(u.cim, 160), lista: u.lista }; await ment(m); await hirdAllapot(m); await ertesit(m, "kerdes", m.kerdes.azon); return { ok: true, azon: m.kerdes.azon };
  },
  kerdes_kesz: async m => { if (m.kerdes) { m.kerdes = null; await ment(m); await hirdAllapot(m); await ertTorol("kerdes"); } return { ok: true }; },
  ertesit: async (m, u) => { if (!["biztonsagi", "eloterbe"].includes(u.mi)) return null; if (u.vege) { delete m.ert[u.mi]; await ment(m); await ertTorol(u.mi); } else { await ertesit(m, u.mi, 1); await ment(m); } return { ok: true }; },
  /* a számoló nyilatkozatainak szövege (nem ügyféladat), hogy legközelebb az oldal már indítás előtt megmutathassa */
  nyilak: async (m, u) => { let l = nyilTiszta(u.lista); if (!l || m.veg || !m.csomag) return null; const sajat = KGFB.jellemzo(m.csomag.adat); l = l.filter(x => !KGFB.szemelyes(x.szoveg, sajat)); const n = (await chrome.storage.local.get("nyil")).nyil || {}; n[m.mod] = l; await chrome.storage.local.set({ nyil: n }); return { ok: true }; },
  munka: async m => {
    if (m.veg) { if (m.veg.jv) await jvVissza(m, "valtozott"); return { veg: true, elhasznalva: m.veg.elhasznalva, ...vegAdat(m) }; }   // újratöltött lap: a folyamatban lévő jóváhagyás érvényét veszti
    const { link, kod, ...cs } = m.csomag; return { csomag: cs, lejar: m.lejar };   // a számoló lapja sem a linket, sem a kódot nem kapja meg
  },
  egyszer: async (m, u) => { if (!["mentes", "rendben"].includes(u.mi) || m.fokozat === 3 || m.egyszer[u.mi]) return { ok: false }; m.egyszer[u.mi] = true; await ment(m); return { ok: true }; },
  /* a gomb mégsem volt megnyomható: az engedély visszajár (csak a lap mondhatja, közvetlenül a visszautasítás után) */
  egyszer_vissza: async (m, u) => { if (["mentes", "rendben"].includes(u.mi) && m.egyszer[u.mi]) { delete m.egyszer[u.mi]; await ment(m); } return { ok: true }; },
  gyujt: async (m, u) => {
    if (m.fokozat !== 3 || !m.csomag || !["c", "v", "e"].includes(u.mi)) return null; const g = m.gyujt || (m.gyujt = {}), a = u.a && typeof u.a === "object" ? u.a : null; g[u.mi] = null;
    if (a && u.mi === "c") g.c = { nev: szo(a.nev), rendszam: szo(a.rendszam, 20), irsz: szo(a.irsz, 10), telepules: szo(a.telepules, 60) };
    if (a && u.mi === "v" && tidJo(a.tid) && szo(a.biztosito, 80) && /^\d{4,7}$/.test(a.dij)) g.v = { tid: a.tid, biztosito: szo(a.biztosito, 80), dij: a.dij, kezdet: szo(a.kezdet, 20), bonusz: /^((B10|B[1-9]|A0|M[1-4])(, |$))*$/.test(a.bonusz || "") ? a.bonusz || "" : "" };
    if (a && u.mi === "e" && tidJo(a.tid)) g.e = { tid: a.tid, nev: szo(a.nev), rendszam: szo(a.rendszam, 20), irsz: szo(a.irsz, 10), telepules: szo(a.telepules, 60), utca: szo(a.utca, 80), hazszam: szo(a.hazszam, 50), tobbi: szo(a.tobbi, 80) };
    await ment(m); return { ok: true };
  },
  /* a Nyilatkozatok lapra ért: az ügyféladatot eldobjuk, csak az összesítő és az összevetéshez a név, rendszám marad */
  nyilatkozat: async (m, u) => {
    if (m.fokozat !== 3) return null; if (m.veg) return { ok: true, ...vegAdat(m) };
    const a = m.csomag.adat, vart = { nev: a.nev || "", rendszam: a.rendszam || "" }, tid = tidJo(u.tid) ? u.tid : ""; m.kerdes = null; m.veg = { vart, tid, ...osszeallit(m.gyujt, vart, tid), jv: null, elhasznalva: false }; m.csomag = m.gyujt = null; m.lejar = Date.now() + TTL; await ment(m); await chrome.alarms.create("lejar", { when: m.lejar }); return { ok: true, ...vegAdat(m) };
  },
  jv_ker: async (m, u) => {
    const o = m.veg && osszegTiszta(m.veg.osszeg), nyil = nyilTiszta(u.nyil); if (!o || !nyil || m.fokozat !== 3 || m.veg.elhasznalva || !tarifaJo(m, u)) return { ok: false, hiba: "adat" };
    const lejar = Date.now() + JV_TTL, hash = await lenyomat(o, u.ut, m.lap, nyil); m.veg.jv = { azon: veletlen(), engedely: "", allapot: "var", osszeg: o, nyil, valasztott: [], ut: u.ut, hash, lejar };
    m.allas = { cim: "Jóváhagyásra vár", szoveg: "Nézd át az összesítőt, és hagyd jóvá.", mod: "var" }; await ment(m); await chrome.alarms.create("jv", { when: lejar });
    await hirdAllapot(m); await hird(m, { mi: "kell", azon: m.veg.jv.azon, osszeg: o, nyil, lejar }); await ertesit(m, "jovahagyas", hash); await ment(m); return { ok: true, lejar };   // ha az oldal nincs nyitva, megnyitáskor kapja meg
  },
  jv_vissza: async m => { await jvVissza(m, "valtozott"); return { ok: true }; },
  /* A jóváhagyás elhasználása: ez dönti el, hogy szabad-e EGYSZER nyomni. Előbb írjuk a tárba, csak utána válaszolunk. */
  felhasznal: async (m, u) => {
    const j = jvEl(m), o = m.veg && osszegTiszta(m.veg.osszeg), nyil = nyilTiszta(u.nyil);
    if (!j || !tarifaJo(m, u) || m.veg.elhasznalva || j.allapot !== "jovahagyva" || !j.engedely || u.engedely !== j.engedely || !o || !nyil || u.ut !== j.ut || (await lenyomat(o, u.ut, m.lap, nyil)) !== j.hash) { await jvVissza(m, "valtozott"); return { ok: false }; }
    await lezar(m.ugy, true); m.veg.elhasznalva = true; m.veg.jv = null; await ment(m); await chrome.alarms.clear("jv"); return { ok: true };
  },
  nem_nyomtam: async (m, u) => { if (m.veg && m.veg.elhasznalva) { m.veg.elhasznalva = false; await ment(m); await lezar(m.ugy, false); await hird(m, { mi: u.hianyzik === true ? "hianyzik" : "valtozott" }); } return { ok: true }; },
  eredmeny: async (m, u) => {
    if (!m.veg || !m.veg.elhasznalva || !["elkuldve", "hiba", "kod", "bizonytalan"].includes(u.mi)) return null;
    if (u.mi === "kod") { m.veg.vart = m.veg.osszeg = null; await ment(m); await hird(m, { mi: "kod" }); await ertesit(m, "kod", 1); } else await eredmeny(m, u.mi); return { ok: true };
  },
  kezzel: async m => { if (!m.veg) return null; await lezar(m.ugy, true); await eredmeny(m, "kezzel"); return { ok: true }; }
};
const OLDAL = {
  jv_allas: async m => { const j = jvEl(m); if (j && j.allapot === "var") return { mi: "kell", azon: j.azon, osszeg: j.osszeg, nyil: j.nyil, lejar: j.lejar }; return m.veg && m.veg.elhasznalva ? { mi: "folyamatban" } : null; },
  jovahagy: async (m, u) => {
    const j = jvEl(m); if (!j || j.allapot !== "var" || typeof u.azon !== "string" || u.azon !== j.azon) return { ok: false };
    const igen = Array.isArray(u.igen) ? u.igen : [], nem = Array.isArray(u.nem) ? u.nem : []; if (!nyilDontve(j.nyil, igen, nem)) return { ok: false };   // amit a számoló nem jelöl, ahhoz kifejezett igen vagy nem kell
    j.allapot = "jovahagyva"; j.engedely = veletlen(); await ment(m); await ertTorol("jovahagyas");
    if (await szamolonak(m, { t: "veglegesits", engedely: j.engedely, nyil: j.nyil.map((x, i) => ({ szoveg: x.szoveg, be: KGFB.nyilMagatol(x) || igen.includes(i) })) })) return { ok: true };
    await jvVissza(m, "nemert"); return { ok: false };
  },
  jv_nem: async (m, u) => { const j = jvEl(m); if (!j || j.allapot !== "var" || u.azon !== j.azon) return null; m.veg.jv = null; await ment(m); await chrome.alarms.clear("jv"); await szamolonak(m, { t: "jv_nem" }); await ertTorol("jovahagyas"); return { ok: true }; },
  jv_ujra: async m => { if (!m.veg || m.veg.elhasznalva) return null; await szamolonak(m, { t: "jv_ujra" }); return { ok: true }; },
  /* Válasz a függő kérdésekre. A bankadatot csak továbbadjuk, a tárba nem kerül. A többi a csomagba is bekerül, hogy a számoló lapjának újratöltése után se kérdezzünk kétszer. */
  valasz: async (m, u) => {
    const k = m.kerdes; if (!k || u.azon !== k.azon || !valaszJo(u.v, k.lista)) return { ok: false, hiba: "kerdes" }; if (!(await szamolonak(m, { t: "valaszok", azon: k.azon, v: u.v }))) return { ok: false, hiba: "nemert" };
    if (m.csomag) {
      const uj = KGFB.valaszokTiszta(u.megjegyez || []); if (uj && m.csomag.valaszok.length + uj.length <= 120) m.csomag.valaszok = m.csomag.valaszok.filter(x => !uj.some(y => y.k === x.k)).concat(uj);
      k.lista.forEach((q, i) => { if (q.tipus === "nyil" && Array.isArray(u.v[i].igen)) q.lista.forEach((n, x) => { const be = KGFB.nyilMagatol(n) || u.v[i].igen.includes(x), ki = be ? "nyilnem" : "nyil"; m.csomag[ki] = m.csomag[ki].filter(s => s !== n.szoveg); m.csomag[be ? "nyil" : "nyilnem"].push(n.szoveg); }); });
    }
    m.kerdes = null; await hosszabbit(m); await ment(m); await hirdAllapot(m); await ertTorol("kerdes"); return { ok: true };
  },
  leallit: async m => { if (m.veg && m.veg.elhasznalva) return { ok: false, hiba: "elhasznalva" }; await szamolonak(m, { t: "leallit" }); if (m.veg && m.veg.jv) await jvVissza(m, "vissza"); await lezaras(m, "leallitva", { cim: "Leállítottad", szoveg: "Amit már beírtam, az a számoló lapján maradt.", mod: "vege" }); return { ok: true }; }
};
/* igen / nem: sorszámok. A jelölten kötelezőnek igen jár, a bizonytalanra pontosan egy válasz, a választható kimaradhat. */
function nyilDontve(l, igen, nem) { const jo = x => x.every(n => Number.isInteger(n) && n >= 0 && n < l.length); return jo(igen) && jo(nem) && !igen.some(n => nem.includes(n)) && l.every((x, i) => KGFB.nyilMagatol(x) ? !nem.includes(i) : !KGFB.nyilDont(x) || igen.includes(i) || nem.includes(i)); }
/* a válaszok alakja: minden kérdéshez pontosan egy, csak ismert kulcsok, rövid, jelölés nélküli szövegek */
function valaszJo(v, lista) {
  const sz = s => typeof s === "string" && s.length <= 200 && !/[<>\u0000-\u001f]/.test(s);
  return Array.isArray(v) && v.length === lista.length && v.every((x, i) => x && typeof x === "object" && Object.keys(x).every(k => {
    const y = x[k]; if (k === "marad" || k === "mienk" || k === "kesz") return y === true; if (k === "v" || k === "biztosito" || k === "dij" || k === "nev" || k === "ar") return sz(y);
    if (k === "igen" || k === "nem") return lista[i].tipus === "nyil" && Array.isArray(x.igen) && Array.isArray(x.nem) && nyilDontve(lista[i].lista, x.igen, x.nem);
    if (k === "valt") return lista[i].tipus === "atnez" && y && typeof y === "object" && Object.keys(y).every(id => van(KGFB.TERKEP, id) && sz(y[id]) && KGFB.hiba(id, y[id]) === ""); return false;
  }));
}
const van = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

chrome.runtime.onMessage.addListener((u, felado, valasz) => {
  const cim = honnan(felado), t = u && u.t;
  if (t === "alszik" && cim && (cim.origin === KGFB.CEL_HOST || cim.origin === KGFB.LINK_HOST)) { setTimeout(() => valasz(true), Math.min(20000, Math.max(0, +u.ms || 0))); return true; }   // háttérben lévő lap várakozása; nem áll sorba
  sorban(async () => {
    if (typeof t !== "string") return null;
    if (t === "indit" && oldalrol(cim)) return indit(u.csomag, felado.tab.id);
    if (t === "allapot" && oldalrol(cim)) {
      const m = await munka(), nyil = (await chrome.storage.local.get("nyil")).nyil || null; if (m) { if (!(await enyem(m, felado.tab.id))) return { fut: true, mashol: true, nyil }; return { ...allapotKep(m), nyil }; }
      return { fut: false, utolso: (await tar.get("utolso")).utolso || null, nyil };
    }
    if (t === "lezart_e" && oldalrol(cim)) return { lezart: await lezart(String(u.ugy || "")) };
    if (t === "szamolohoz" && oldalrol(cim)) { const m = await munka(); if (m) await elore(m.lap); return { ok: !!m }; }
    if (t === "ujratolt" && oldalrol(cim)) { if (await munka()) return { ok: false, hiba: "fut" }; setTimeout(() => chrome.runtime.reload(), 250); return { ok: true }; }   // kicsomagolt bővítménynél ez a lemezről olvassa újra a fájlokat
    const m = await munka(); if (!m) return null;
    if (van(OLDAL, t)) return oldalrol(cim) && await enyem(m, felado.tab.id) ? OLDAL[t](m, u) : null;
    if (m.lap !== felado.tab.id) return null;
    if (portalrol(cim, m.mod) && m.csomag) {
      if (t === "vege") return SZAMOLO.vege(m, u); if (t === "allas" || t === "ertesit") return SZAMOLO[t](m, u);
      if (t === "portal") return { cim: m.csomag.link, vankod: !!m.csomag.kod, lejar: m.lejar };
      if (t === "kod") { const kod = m.csomag.kod || ""; m.csomag.kod = ""; await ment(m); return { kod }; }   // egyszer adjuk ki, és már törölve is van
      return null;
    }
    return szamolobol(cim, m.mod) && van(SZAMOLO, t) ? SZAMOLO[t](m, u) : null;
  }).then(valasz, () => valasz({ ok: false, hiba: "belso" }));
  return true;
});
chrome.tabs.onRemoved.addListener(id => { sorban(async () => {   // az oldal bezárása nem állít meg semmit
  const m = await munka(); if (!m || m.lap !== id) return;
  if (m.veg && m.veg.elhasznalva) await eredmeny(m, "bizonytalan"); else { await jvVissza(m, "vissza"); await lezaras(m, "hiba", { cim: "Bezárták a számoló lapját", szoveg: "Semmi nem ment el. A Folytatással újraindul, a válaszaid megvannak.", mod: "vege" }); }
}); });
chrome.alarms.onAlarm.addListener(a => { sorban(async () => {
  const m = (await tar.get(KULCS))[KULCS]; if (!m) return;
  if (a.name === "lejar") { if (m.veg && m.veg.elhasznalva) await eredmeny(m, "bizonytalan"); else { await szamolonak(m, { t: "leallit", lejart: true }); await jvVissza(m, "vissza"); await lezaras(m, "lejart", { cim: "Lejárt az idő", szoveg: "30 perc után törlöm az adatokat a bővítményből. A válaszaid megvannak, a Folytatással újraindul.", mod: "vege" }); } }
  if (a.name === "jv" && m.veg && m.veg.jv) { m.veg.jv = null; await ment(m); await szamolonak(m, { t: "jv_ujra" }); }   // öt perc után frissen olvasott összesítővel új kérés megy, ember nélkül is; a régi azonosító többé nem jó
}); });
