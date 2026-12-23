/* Az előnézeti/teszt adatok (jatek-demo.js) előállítása a motor szimulációjából – KITALÁLT csapat, valódi adat nincs.
   Futtatás: node tools/jatek-teszt/demo-general.js  → a repó gyökerében a jatek-demo.js */
const fs = require("fs"), path = require("path"), sim = require("./motor-sim");
const A = sim.futtat({ seed: 14, aktiv: true, ig: "2026-12-22" }), B = sim.futtat({ seed: 14, aktiv: true });
const me = "szabo.adam@example.test", w = "2026-W51";
const sajatEm = Object.values(A.EMAIL).find(e => { const d = A.docs["jatek/" + e + "/heti/" + w]; return d && d.rang && d.rang.mod === "sajat"; });
const D = {
  megj: "KITALÁLT adatok (tools/jatek-teszt/demo-general.js, a motor szimulációjából) – az admin előnézethez (?jatek=demo) és a tesztekhez. Valódi csapatadat nincs benne.",
  profil: A.docs["jatek/" + me],
  heti: A.docs["jatek/" + me + "/heti/" + w],
  hetiSajat: A.docs["jatek/" + sajatEm + "/heti/" + w],
  negyedev: B.docs["jatek/" + me + "/negyedev/2026-Q4"],
  kihivas: A.docs["jatek_kozos/kihivas"],
  feed: A.docs["jatek_kozos/feed"],
  cfg: { aktiv: false, vallalas: 11000, cel: 12500 }
};
// a csapatcél a kitalált csapat méretéhez van igazítva a szimulációban; az előnézetben a valódi vállalás/cél számokat mutatjuk arányosan
["heti", "hetiSajat"].forEach(k => { const c = D[k].csapat; c.vallalas = 6500; c.cel = 7500; c.tempo = Math.max(0, Math.ceil((c.cel - c.ossz) / c.hatra)); });
D.negyedev.csapat.vallalas = 7500; D.negyedev.csapat.cel = 8500;
D.kihivas.elozo = D.heti.kihivas.elozo || D.kihivas.elozo;
fs.writeFileSync(path.resolve(__dirname, "../../jatek-demo.js"), "/* " + D.megj + " */\nwindow.JATEK_DEMO = " + JSON.stringify(D, null, 1) + ";\n");
console.log("jatek-demo.js kész:", Object.keys(D).join(", "));
console.log(JSON.stringify(D.heti.rang), JSON.stringify(D.hetiSajat.rang), D.heti.jelveny, D.heti.lead);
