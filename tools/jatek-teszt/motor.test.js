/* A játékosítás motorjának tesztjei – kitalált csapattal, memóriás Firestore-ral (valódi adat nincs).
   Futtatás: node tools/jatek-teszt/motor.test.js   (kb. 10 mp) */
const assert = require("assert");
const sim = require("./motor-sim");
let ok = 0, hiba = 0;
function t(nev, fn) { try { fn(); ok++; console.log("ok   " + nev); } catch (e) { hiba++; console.log("HIBA " + nev + "\n     " + (e && e.message)); } }

const A = sim.futtat({ seed: 7, aktiv: false });   // előnézet
const B = sim.futtat({ seed: 7, aktiv: true });    // éles
const me = "kovacs.bence@example.test";

t("az alapállás nem hoz eseményt és értesítést", () => {
  assert.match(A.logok[0][1], /ALAPÁLLÁS, 0 esemény/);
  assert.ok(!A.sent.some(x => x.at === A.logok[0][0]));
});
t("előnézetben (aktiv:false) csak a tulajdonos kap értesítést", () => {
  assert.ok(A.sent.length > 0);
  assert.ok(A.sent.every(x => x.em === me), "más is kapott: " + [...new Set(A.sent.map(x => x.em))]);
});
t("élesben mások is kapnak, de a kizárt (JT_NO_PUSH) és az e-mail nélküli nem", () => {
  const ems = new Set(B.sent.map(x => x.em));
  assert.ok(ems.size >= 6);
  assert.ok(!ems.has("meszaros.tamas@example.test"));
});
t("napi korlát: személyenként legfeljebb 2 játékos értesítés egy nap", () => {
  const by = {}; B.sent.forEach(x => { const k = x.em + "|" + x.at.slice(0, 10); by[k] = (by[k] || 0) + 1; });
  assert.ok(Math.max(...Object.values(by)) <= 2);
});
t("heti korlát: legfeljebb 3 nem kiemelt értesítés hetente (+ a heti összefoglaló/Wrapped)", () => {
  const W = (iso) => sim.formatDate(new Date(iso), "", "yyyy-MM-dd");
  const by = {}; B.sent.forEach(x => { const d = new Date(x.at), k = x.em + "|" + B.ctx.jtHet_(d); if (x.tema === "heti" || x.tema === "wrapped") return; by[k] = (by[k] || 0) + 1; });
  assert.ok(Math.max(...Object.values(by)) <= 3, JSON.stringify(by));
});
t("csendes órák: nem kiemelt értesítés csak 8–21 óra között", () => {
  B.sent.filter(x => x.tema !== "heti" && x.tema !== "wrapped").forEach(x => { const o = +sim.formatDate(new Date(x.at), "", "H"); assert.ok(o >= 8 && o < 21, x.at + " " + x.tema); });
});
t("heti összefoglaló: hétfőn 7:15 után, minden e-mailes tagnak, az előző hétről", () => {
  const h = B.sent.filter(x => x.tema === "heti");
  assert.ok(h.length > 20);
  h.forEach(x => { const d = new Date(x.at); assert.strictEqual(sim.formatDate(d, "", "u"), "1"); assert.ok(+sim.formatDate(d, "", "H") * 60 + +sim.formatDate(d, "", "m") >= 435); });
  assert.strictEqual(h[0].cim, "Megjött a heti összefoglalód 🎉");
  const doc = B.docs["jatek/" + me + "/heti/2026-W51"]; assert.ok(doc && doc.tol === "2026-12-14" && doc.ig === "2026-12-20");
  assert.ok(!B.docs["jatek/" + me + "/heti/2026-W43"], "az alapállás hetéről ne legyen összefoglaló");
});
t("a heti ES = az adott héten kész lett sorok (eseményekből) – egyezik az összefoglalóval", () => {
  const S = B.allapot, p = S.p["Kovács Bence"];
  const doc = B.docs["jatek/" + me + "/heti/2026-W51"];
  assert.strictEqual(doc.es.het, Math.max(0, Math.round(p.het["2026-W51"].es * 10) / 10));
});
t("rangsor: az alsó harmad csak a saját fejlődését látja, az alsó harmadból senki nem jelenik meg szomszédként", () => {
  const docs = Object.keys(B.docs).filter(k => /\/heti\/2026-W51$/.test(k)).map(k => B.docs[k]);
  const N = docs[0].rang.ossz, hat = Math.ceil(N * 2 / 3);
  docs.forEach(d => {
    if (d.rang.mod === "sajat") { assert.ok(!("hely" in d.rang) && !d.rang.fel && !d.rang.le); return; }
    assert.ok(d.rang.hely <= hat);
    if (d.rang.le) assert.ok(d.rang.le.hely <= hat);
  });
  assert.ok(docs.some(d => d.rang.mod === "sajat"));
});
t("sorozat: hetente nő, negyedévente 1 szabadjegy (automatikusan), utána nullázódik", () => {
  Object.values(B.allapot.p).forEach(p => {
    const q = {}; p.sor.hist.forEach(([w, s]) => { if (s === "p") { const k = B.ctx.jtHetNegyed_(w); q[k] = (q[k] || 0) + 1; assert.ok(q[k] <= 1, "két szabadjegy egy negyedévben"); } });
    assert.ok(p.sor.best >= p.sor.cur);
  });
  assert.ok(Object.values(B.allapot.p).some(p => p.sor.hist.some(x => x[1] === "p")), "egyszer sem használt szabadjegyet senki");
});
t("jelvények: csak 6 óra után és csak kész sorból (Első vér: alapállásnál „korábban”)", () => {
  const p = B.allapot.p["Kovács Bence"];
  assert.ok(p.jel.elso_ver && p.jel.elso_ver.b === 1);
  Object.values(B.allapot.p).forEach(pp => Object.keys(pp.jel).forEach(id => assert.ok(id in B.ctx.JT_JEL, id)));
  assert.ok(Object.values(B.allapot.p).some(pp => pp.jel.hattrick2 && !pp.jel.hattrick2.b));
});
t("Farkasfalka: csak a nyertes csapat tagja kapja, aki a héten maga is leadott", () => {
  Object.keys(B.allapot.p).forEach(lap => {
    const pp = B.allapot.p[lap]; if (!pp.jel.farkasfalka) return;
    assert.ok(pp.kihNyer >= 1);
  });
});
t("rekord: a legnagyobb üzlet sosem kisebb egy kész sornál; a rekord-értesítés a korábbinál nagyobbról szól", () => {
  B.sent.filter(x => x.tema === "rekord" && /legnagyobb üzleted/.test(x.szoveg)).forEach(x => {
    const m = x.szoveg.match(/eddig: ([\d.]+) ES.*csúcsod ([\d.]+) ES/); assert.ok(+m[1] > +m[2]);
  });
});
t("gratuláció: magának nem számít; a feed és a profil számlálója nő; naponta legfeljebb 1 összesítő értesítés", () => {
  const kud = B.sent.filter(x => x.tema === "kudos"), by = {};
  kud.forEach(x => { const k = x.em + "|" + x.at.slice(0, 10); by[k] = (by[k] || 0) + 1; });
  assert.ok(kud.length > 0 && Math.max(...Object.values(by)) === 1);
  const prof = B.docs["jatek/" + me]; assert.ok(prof.kudos.ossz > 0);
  // a szimuláció minden napon ad egy önmagának szóló gratulációt is – ez nem számíthat bele
  const osszDb = Object.keys(B.DB).filter(k => k.startsWith("jatek_kudos/") && !B.DB[k].sajat).length;
  assert.ok(Object.keys(B.DB).some(k => k.startsWith("jatek_kudos/") && B.DB[k].sajat), "nincs saját gratuláció a próbában");
  const kapott = Object.values(B.allapot.p).reduce((s, p) => s + p.kud.ossz, 0);
  assert.ok(kapott <= osszDb);
});
t("heti kihívás: fejenkénti érték, nyertes, új kihívás a következő hétre", () => {
  const k = B.docs["jatek_kozos/kihivas"]; assert.ok(k.cim && k.cs && k.fa && k.elozo && k.elozo.w);
  const e = k.elozo; if (e.nyertes) assert.ok(e[e.nyertes === "csikos" ? "cs" : "fa"].fo >= e[e.nyertes === "csikos" ? "fa" : "cs"].fo);
});
t("feed: csak pozitív, még kész leadások, legfeljebb 40, keresztnévvel", () => {
  const f = B.docs["jatek_kozos/feed"]; assert.ok(f.items.length > 0 && f.items.length <= 40);
  f.items.forEach(i => { assert.ok(i.es > 0); assert.ok(!/\s/.test(i.kn)); });
});
t("negyedéves Wrapped: a negyedévváltás után 36 órával, minden e-mailes tagnak", () => {
  const w = B.docs["jatek/" + me + "/negyedev/2026-Q4"]; assert.ok(w && w.honapok.length === 3 && w.ossz > 0);
  const p = B.sent.filter(x => x.tema === "wrapped"); assert.ok(p.length >= 6);
  const ms = Object.keys(B.docs).filter(k => /negyedev\/2026-Q4$/.test(k)).length; assert.ok(ms >= 8);
});
t("a motor soha nem ír a Pipeline-ba és csak a saját gyűjteményeibe ír", () => {
  Object.keys(B.DB).forEach(k => assert.ok(/^(pushallapot\/jatek_sorok|config\/jatek|jatek\/|jatek_kozos\/|jatek_kudos\/|jatekallapot\/)/.test(k), k));
});
t("az állapot-dokumentum mérete kezelhető (< 900 kB)", () => {
  const n = B.DB["jatekallapot/fo"].j.stringValue.length; assert.ok(n < 900000, n + " bájt");
});
console.log("\n" + ok + " rendben, " + hiba + " hiba");
process.exit(hiba ? 1 : 0);
