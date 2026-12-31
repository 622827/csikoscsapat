/* Háttér: egyetlen futó munka, csak a memóriában (chrome.storage.session), legfeljebb 30 percig. Hálózati kérést nem indít.
   Adatot csak a csikoscsapat.hu/kgfb.html-től fogad, és csak annak a lapnak adja oda, amelyet ő maga nyitott meg. */
"use strict";
importScripts("mezok.js");
const TTL = 30 * 60 * 1000, KULCS = "munka", tar = chrome.storage.session;
let sor = Promise.resolve();   // a kérések egymás után futnak: a megnyíló lap nem kérdezhet előbb, mint hogy a munka a lapjához van kötve
const sorban = f => (sor = sor.then(f, f));

const torol = async () => { await tar.remove(KULCS); await chrome.alarms.clear("lejar"); };
async function munka() {
  const m = (await tar.get(KULCS))[KULCS]; if (!m) return null;
  if (!(m.lejar > Date.now())) { await torol(); return null; }
  return m;
}
function honnan(s) { try { const u = new URL(s.url); return s.id === chrome.runtime.id && s.frameId === 0 && s.tab ? u : null; } catch (e) { return null; } }
const oldalrol = u => !!u && u.origin === "https://csikoscsapat.hu" && u.pathname === "/kgfb.html";
const szamolobol = u => !!u && u.origin === KGFB.CEL_HOST && u.pathname.startsWith(KGFB.CEL_UT);

async function indit(csomag) {
  const cs = KGFB.csomagEllenoriz(csomag); if (!cs) return { ok: false, hiba: "adat" };
  await torol();
  const lejar = Date.now() + TTL, lap = await chrome.tabs.create({ url: KGFB.celCim(cs.slug) });
  await tar.set({ [KULCS]: { lap: lap.id, lejar, csomag: cs } });
  await chrome.alarms.create("lejar", { when: lejar });
  return { ok: true };
}
chrome.runtime.onMessage.addListener((u, felado, valasz) => {
  const cim = honnan(felado), t = u && u.t;
  sorban(async () => {
    if (t === "indit" && oldalrol(cim)) return indit(u.csomag);
    if ((t === "munka" || t === "torol") && szamolobol(cim)) {
      const m = await munka(); if (!m || m.lap !== felado.tab.id) return null;
      if (t === "torol") { await torol(); return { ok: true }; }
      return { csomag: m.csomag, lejar: m.lejar };
    }
    return null;
  }).then(valasz, () => valasz({ ok: false, hiba: "belso" }));
  return true;
});
chrome.tabs.onRemoved.addListener(id => { sorban(async () => { const m = await munka(); if (m && m.lap === id) await torol(); }); });
chrome.alarms.onAlarm.addListener(a => { if (a.name === "lejar") sorban(torol); });
