/* Háttér: egyetlen futó munka, csak a memóriában (chrome.storage.session), legfeljebb 30 percig. Hálózati kérést nem indít.
   Adatot csak a csikoscsapat.hu/kgfb.html-től fogad, és csak annak a lapnak adja oda, amelyet ő maga nyitott meg.
   A végső jóváhagyás (3. fokozat) állapota is itt él, hogy a lapok újratöltése vagy a háttér leállása se hozhasson második gombnyomást:
   veg.jv: null → "var" (az oldal mutatja) → "jovahagyva" (valódi kattintás) → veg.elhasznalva = true, MIELŐTT a gomb megnyomódna. Elhasznált jóváhagyás után ugyanebben a munkában új csak akkor kérhető, ha a számoló lapja biztosan NEM nyomta meg. */
"use strict";
importScripts("mezok.js");
const TTL = 30 * 60 * 1000, JV_TTL = 5 * 60 * 1000, KULCS = "munka", tar = chrome.storage.session;
let sor = Promise.resolve();   // a kérések egymás után futnak: a megnyíló lap nem kérdezhet előbb, mint hogy a munka a lapjához van kötve
const sorban = f => (sor = sor.then(f, f));

const torol = async () => { await tar.remove(KULCS); await chrome.alarms.clear("lejar"); await chrome.alarms.clear("jv"); };
const ment = m => tar.set({ [KULCS]: m });
async function munka() {
  const m = (await tar.get(KULCS))[KULCS]; if (!m) return null;
  if (!(m.lejar > Date.now())) { await torol(); return null; }
  return m;
}
function honnan(s) { try { const u = new URL(s.url); return s.id === chrome.runtime.id && s.frameId === 0 && s.tab ? u : null; } catch (e) { return null; } }
const oldalrol = u => !!u && u.origin === "https://csikoscsapat.hu" && u.pathname === "/kgfb.html";
const szamolobol = (u, mod) => !!u && u.origin === (mod === "link" ? KGFB.LINK_HOST : KGFB.CEL_HOST) && u.pathname.startsWith(KGFB.CEL_UT);   // a két út külön aldomain: egymás munkáját nem kapják meg
const portalrol = (u, mod) => mod === "link" && !!u && u.origin === KGFB.LINK_HOST && u.pathname === KGFB.PORTAL_UT;

async function indit(csomag, oldal) {
  const cs = KGFB.csomagEllenoriz(csomag); if (!cs) return { ok: false, hiba: "adat" };
  const regi = await munka(); if (regi) { if (regi.veg && regi.veg.elhasznalva) await hird(regi, { mi: "bizonytalan" }); await torol(); }
  const lejar = Date.now() + TTL, lap = await chrome.tabs.create({ url: cs.mod === "link" ? cs.link : KGFB.celCim(cs.slug) });
  await ment({ lap: lap.id, oldal, lejar, mod: cs.mod, fokozat: cs.fokozat, egyszer: {}, csomag: cs, veg: null });
  await chrome.alarms.create("lejar", { when: lejar });
  return { ok: true };
}

/* ---------- végső jóváhagyás (3. fokozat) ---------- */
const veletlen = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
const MEZOI = ["nev", "rendszam", "cim", "biztosito", "dij", "kezdet"], UT = /^#\/Nyilatkozatok\/[^/?#]{1,80}(\/[^?#]{0,80})?$/i;   // a számoló a lap nevében nem különböztet kis- és nagybetűt
function osszegTiszta(o) {   // csak a hat ismert szöveg; a négy fontos kötelező
  if (!o || typeof o !== "object") return null; const ki = {};
  for (const k of MEZOI) { const v = o[k]; if (typeof v !== "string" || v.length > 160 || /[<>\u0000-\u001f]/.test(v)) return null; ki[k] = v; }
  return ki.nev && ki.rendszam && ki.biztosito && /^\d{4,7}$/.test(ki.dij) ? ki : null;
}
async function lenyomat(o, ut, lap) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([MEZOI.map(k => o[k]), ut, lap]))); return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join(""); }
/* üzenet a csikoscsapat.hu lapjának / a számoló lapjának; igaz, ha megkapta */
const hird = (m, u) => chrome.tabs.sendMessage(m.oldal, Object.assign({ t: "jv" }, u), { frameId: 0 }).then(() => true, () => false);
const szamolonak = (m, u) => chrome.tabs.sendMessage(m.lap, u, { frameId: 0 }).then(() => true, () => false);
const jvEl = m => { const j = m.veg && m.veg.jv; return j && j.lejar > Date.now() ? j : null; };
async function jvVissza(m, mi) { if (!m.veg || !m.veg.jv) return; m.veg.jv = null; await chrome.alarms.clear("jv"); await ment(m); await hird(m, { mi }); }
async function eredmeny(m, mi) { await torol(); await hird(m, { mi }); }

const SZAMOLO = {
  torol: async m => { if (m.veg && m.veg.elhasznalva) await eredmeny(m, "bizonytalan"); else { if (m.veg && m.veg.jv) await jvVissza(m, "vissza"); await torol(); } return { ok: true }; },
  munka: async m => {
    if (m.veg) { if (m.veg.jv) await jvVissza(m, "valtozott"); return { veg: true, elhasznalva: m.veg.elhasznalva, vart: m.veg.vart, lejar: m.lejar }; }   // újratöltött lap: a folyamatban lévő jóváhagyás érvényét veszti
    const { link, kod, ...cs } = m.csomag; return { csomag: cs, lejar: m.lejar };   // a számoló lapja sem a linket, sem a kódot nem kapja meg
  },
  egyszer: async (m, u) => { if (!["mentes", "rendben"].includes(u.mi) || m.fokozat === 3 || m.egyszer[u.mi]) return { ok: false }; m.egyszer[u.mi] = true; await ment(m); return { ok: true }; },
  /* a Nyilatkozatok lapra ért: az ügyféladatot eldobjuk, csak a név és a rendszám marad az összevetéshez */
  nyilatkozat: async m => {
    if (m.fokozat !== 3) return null; if (m.veg) return { ok: true, vart: m.veg.vart, lejar: m.lejar };
    const a = m.csomag.adat; m.veg = { vart: { nev: a.nev || "", rendszam: a.rendszam || "" }, jv: null, elhasznalva: false }; m.csomag = null; m.lejar = Date.now() + TTL; await ment(m); await chrome.alarms.create("lejar", { when: m.lejar }); return { ok: true, vart: m.veg.vart, lejar: m.lejar };
  },
  jv_ker: async (m, u) => {
    const o = osszegTiszta(u.osszeg); if (!m.veg || m.fokozat !== 3 || m.veg.elhasznalva || !o || typeof u.ut !== "string" || !UT.test(u.ut)) return { ok: false, hiba: "adat" };
    const lejar = Date.now() + JV_TTL, jv = { azon: veletlen(), engedely: "", allapot: "var", osszeg: o, ut: u.ut, hash: await lenyomat(o, u.ut, m.lap), lejar };
    m.veg.jv = jv; await ment(m); await chrome.alarms.create("jv", { when: lejar });
    if (!(await hird(m, { mi: "kell", azon: jv.azon, osszeg: o, lejar }))) { m.veg.jv = null; await ment(m); return { ok: false, hiba: "nincs_oldal" }; }
    try { const l = await chrome.tabs.update(m.oldal, { active: true }); await chrome.windows.update(l.windowId, { focused: true }); } catch (e) { /* a lap él, legfeljebb nem kerül előre */ }
    return { ok: true, lejar };
  },
  jv_vissza: async m => { await jvVissza(m, "valtozott"); return { ok: true }; },
  /* A jóváhagyás elhasználása: ez dönti el, hogy szabad-e EGYSZER nyomni. Előbb írjuk a tárba, csak utána válaszolunk. */
  felhasznal: async (m, u) => {
    const j = jvEl(m), o = osszegTiszta(u.osszeg);
    if (!j || m.veg.elhasznalva || j.allapot !== "jovahagyva" || !j.engedely || u.engedely !== j.engedely || !o || u.ut !== j.ut || (await lenyomat(o, u.ut, m.lap)) !== j.hash) { await jvVissza(m, "valtozott"); return { ok: false }; }
    m.veg.elhasznalva = true; m.veg.jv = null; await ment(m); await chrome.alarms.clear("jv"); return { ok: true };
  },
  nem_nyomtam: async m => { if (m.veg && m.veg.elhasznalva) { m.veg.elhasznalva = false; await ment(m); await hird(m, { mi: "valtozott" }); } return { ok: true }; },
  eredmeny: async (m, u) => {
    if (!m.veg || !m.veg.elhasznalva || !["elkuldve", "hiba", "kod", "bizonytalan"].includes(u.mi)) return null;
    if (u.mi === "kod") { m.veg.vart = null; await ment(m); await hird(m, { mi: "kod" }); } else await eredmeny(m, u.mi); return { ok: true };
  },
  kezzel: async m => { if (!m.veg) return null; await eredmeny(m, "kezzel"); return { ok: true }; }
};
const OLDAL = {
  jv_allas: async m => { const j = jvEl(m); if (j && j.allapot === "var") return { mi: "kell", azon: j.azon, osszeg: j.osszeg, lejar: j.lejar }; return m.veg && m.veg.elhasznalva ? { mi: "folyamatban" } : null; },
  jovahagy: async (m, u) => {
    const j = jvEl(m); if (!j || j.allapot !== "var" || typeof u.azon !== "string" || u.azon !== j.azon) return { ok: false };
    j.allapot = "jovahagyva"; j.engedely = veletlen(); await ment(m);
    if (await szamolonak(m, { t: "veglegesits", engedely: j.engedely })) return { ok: true };
    await jvVissza(m, "nemert"); return { ok: false };
  },
  jv_nem: async (m, u) => { const j = jvEl(m); if (!j || j.allapot !== "var" || u.azon !== j.azon) return null; m.veg.jv = null; await ment(m); await chrome.alarms.clear("jv"); await szamolonak(m, { t: "jv_nem" }); return { ok: true }; }
};
const van = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

chrome.runtime.onMessage.addListener((u, felado, valasz) => {
  const cim = honnan(felado), t = u && u.t;
  sorban(async () => {
    if (typeof t !== "string") return null;
    if (t === "indit" && oldalrol(cim)) return indit(u.csomag, felado.tab.id);
    const m = await munka(); if (!m) return null;
    if (van(OLDAL, t)) return oldalrol(cim) && felado.tab.id === m.oldal ? OLDAL[t](m, u) : null;
    if (m.lap !== felado.tab.id) return null;
    if (portalrol(cim, m.mod) && m.csomag) {
      if (t === "torol") { await torol(); return { ok: true }; }
      if (t === "portal") return { cim: m.csomag.link, vankod: !!m.csomag.kod, lejar: m.lejar };
      if (t === "kod") { const kod = m.csomag.kod || ""; m.csomag.kod = ""; await ment(m); return { kod }; }   // egyszer adjuk ki, és már törölve is van
      return null;
    }
    return szamolobol(cim, m.mod) && van(SZAMOLO, t) ? SZAMOLO[t](m, u) : null;
  }).then(valasz, () => valasz({ ok: false, hiba: "belso" }));
  return true;
});
chrome.tabs.onRemoved.addListener(id => { sorban(async () => {
  const m = await munka(); if (!m) return;
  if (m.lap === id) { if (m.veg && m.veg.elhasznalva) await eredmeny(m, "bizonytalan"); else { await jvVissza(m, "vissza"); await torol(); } }
  else if (m.oldal === id && m.veg && m.veg.jv) { m.veg.jv = null; await ment(m); await szamolonak(m, { t: "jv_nem" }); }
}); });
chrome.alarms.onAlarm.addListener(a => { sorban(async () => {
  const m = (await tar.get(KULCS))[KULCS];
  if (a.name === "lejar") { if (m && m.veg && m.veg.elhasznalva) await eredmeny(m, "bizonytalan"); else { if (m) await jvVissza(m, "lejart"); await torol(); } }
  if (a.name === "jv" && m && m.veg && m.veg.jv) { await jvVissza(m, "lejart"); await szamolonak(m, { t: "jv_nem" }); }
}); });
