/* Pipeline: a lead állapota az ügy alatt (bankszámla termék). A pipeline-pilot.html tölti be; a gépi táblázat és a telefonos nézet (pipeline-app.js) ugyanezt rajzolja.
   Csak olvas: az állapotot a Specialista fülön (leadek.html) lehet módosítani. Írni egyetlen dolgot ír: melyik lead melyik ügyhöz tartozik (a háttér „Párosítás” lapja).
   Adat: Leadek Apps Script, `leadek_lista` + `pipeline: 1` (apps-script/leadek.gs leadPipe_): egy kérés minden sorhoz; az utókövetés a Firestore-ból élőben, leadenként.
   Párosítás: 1. kézi / leadáskor kötött (par); 2. automatikus, CSAK ha a lap gazdájának ezzel az ügyfélnévvel pontosan egy bankszámla-leadje és pontosan egy bankszámla-ügye van;
   3. minden más esetben a munkatárs választ. Módosítás után a ?v= számot a pipeline-pilot.html-ben (modulepreload, import) emeld. */
export default function createLead(X) {
  "use strict";
  const { $, esc, plain, C, ME, ADMIN, TABS, ROWS, cell, findRow } = X, K = window.CSKLeadKozos, { Fs, db } = C;
  const PERC = 60000, TETLEN = 10 * PERC, TAR = "pp_lead_v1", TAR_MAX = 3 * 864e5;
  const KESZ = "100% Leadva", AK = { "Hívásra vár": "hv", "NVF": "nvf", "VH": "vh", "Időpont": "ip", "Segítséget igényel": "seg", "Ügyfél elállt": "el", "Aláírásra vár": "al", "Szerződés kész": "sz", "100% Leadva": "100" };
  const nk = s => plain(s).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();   // név összehasonlításhoz: ékezet, írásjel, emoji, kis-nagybetű nem számít
  const rk = r => r.tab + "/" + r.id;
  const jog = !!K && !(C.allowed && !C.allowed((C.access || {})["leadek.html"], C.role));   // akinek a Leadek oldal tiltva van, itt sem látja

  // ---- dátumok ----
  const HO = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."];
  const ido = t => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d:\d\d))?/.exec(t || ""); return m ? (+m[1] !== new Date().getFullYear() ? m[1] + ". " : "") + HO[m[2] - 1] + " " + +m[3] + "." + (m[4] ? " " + m[4] : "") : ""; };
  const ora = ms => { const d = new Date(ms), p = n => String(n).padStart(2, "0"), o = p(d.getHours()) + ":" + p(d.getMinutes()); return d.toDateString() === new Date().toDateString() ? o : HO[d.getMonth()] + " " + d.getDate() + ". " + o; };

  // ---- adatok ----
  let D = null, HIBA = false, KEZI = false, VOLT = false;   // D: { sorok, at, pipe, kezd, lat, ver, reszleges }; VOLT: ebben a megnyitásban volt már válasz
  try {   // az utolsó ismert állapot rögtön látszik; telefonszám, jövedelem, megjegyzés nem kerül a készülékre
    const t = JSON.parse(localStorage.getItem(TAR) || "null");
    if (t && t.em === ME && Date.now() - t.at < TAR_MAX && jog) D = Object.assign({ reszleges: true }, t.d, { at: t.at }); else localStorage.removeItem(TAR);
  } catch (e) {}
  const TARM = ["id", "datum", "adoNev", "adoCim", "ugyfel", "specialista", "tipus", "termek", "allapot", "allapotValtas", "allapotNap", "par", "ott"];
  function tarol() { try { localStorage.setItem(TAR, JSON.stringify({ em: ME, at: D.at, d: { pipe: D.pipe, kezd: D.kezd, lat: D.lat, sorok: D.sorok.map(l => { const o = {}; TARM.forEach(k => { if (l[k] !== undefined) o[k] = l[k]; }); return o; }) } })); } catch (e) {} }

  async function hiv(body) {
    const u = C.auth && C.auth.currentUser, t = u && await u.getIdToken(); if (!t) throw new Error("Nem vagy belépve.");
    const ac = new AbortController(), h = setTimeout(() => ac.abort(), 45000);
    try {
      const r = await fetch(K.API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, signal: ac.signal, body: JSON.stringify(Object.assign({ action: "leadek_lista", idToken: t }, body)) }), d = await r.json();
      if (!d || !d.ok) throw new Error((d && d.error) || "A lead rendszer most nem válaszol."); return d;
    } finally { clearTimeout(h); }
  }

  // ---- frissítés: megnyitáskor, a fülre visszatérve, a Specialista fülön történt változás után, és percenként, amíg az Ügyek látszanak ----
  let FUT = null, UJRA = false, IDZ = 0, BAJ = 0, KEZ = Date.now();
  const vanBank = () => Object.values(ROWS).some(T => Object.values(T).some(isB)), kell = () => jog && vanBank();
  const lathato = () => document.visibilityState === "visible" && X.VIEW === "ugy";
  function frissit() {
    if (!kell()) return Promise.resolve();
    if (FUT) { UJRA = true; return FUT; }   // egyszerre egy kérés; ami közben változott, azt a következő hozza
    clearTimeout(IDZ);
    FUT = hiv({ pipeline: 1, ver: D && !D.reszleges && D.ver || "" }).then(d => {
      if (d.valtozatlan && D) D.at = Date.now();
      else D = { sorok: (d.sorok || []).filter(l => l.tipus === "Bankszámla" && l.id), at: Date.now(), pipe: d.pipe ? 1 : 0, kezd: d.kezd || "", ver: d.ver || "", lat: d.lat || (d.spec ? ["*"] : [ME]) };   // régi háttér: se előzmény, se párosítás, csak a saját leadek
      HIBA = false; BAJ = 0; tarol();
    }).catch(() => { HIBA = true; BAJ++; }).then(() => { FUT = null; VOLT = true; rajzMind(); if (UJRA) { UJRA = false; return frissit(); } utemez(); });
    allapotSor(); return FUT;
  }
  function utemez() {
    clearTimeout(IDZ); if (!lathato()) return;
    IDZ = setTimeout(() => { if (lathato()) frissit(); }, HIBA ? Math.min(5, 2 ** (BAJ - 1)) * PERC : Date.now() - KEZ > TETLEN ? 5 * PERC : PERC);   // ha 10 perce senki nem nyúlt az oldalhoz, 5 percenként; hiba után ritkul
  }
  const vissza = ms => { if (!lathato()) return clearTimeout(IDZ); if (!D || D.reszleges || HIBA || Date.now() - D.at > ms) frissit(); else utemez(); };
  document.addEventListener("visibilitychange", () => vissza(5000)); addEventListener("focus", () => vissza(15000)); addEventListener("online", () => vissza(0));
  ["pointerdown", "keydown"].forEach(e => addEventListener(e, () => { const t = Date.now() - KEZ; KEZ = Date.now(); if (t > TETLEN) vissza(PERC); }, { passive: true, capture: true }));

  // ---- utókövetés: élő Firestore-figyelő, csak a kirajzolt, 100% Leadva leadeknél ----
  const UK = {}, UKF = {}; let UKT = 0; const ukJott = () => { clearTimeout(UKT); UKT = setTimeout(rajzMind, 60); };   // sok egyszerre érkező adat: egy rajz
  function ukKell(l) {
    if (l.allapot !== KESZ || UKF[l.id]) return; UKF[l.id] = 1;
    Fs.onSnapshot(Fs.doc(db, "perf", K.PERF_ID, "lead_uk", String(l.id)), s => { UK[l.id] = s.exists() ? s.data() : {}; ukJott(); }, () => { UK[l.id] = { _hiba: 1 }; ukJott(); });
  }

  // ---- melyik lead melyik ügyé ----
  const isB = r => X.isBank(cell(r, "termek")), kulcs = r => nk(cell(r, "ugyfel")), pend = r => { const s = String(cell(r, "fo") || ""); return !r.arch && !X.isDone(s) && !X.isLost(s); };
  const imp = t => String(X.msOf((TABS[t] || {}).importAt) || ""), ujj = r => [cell(r, "termek"), cell(r, "ho"), cell(r, "es")].map(v => String(v == null ? "" : v)).join("|");
  const jel = r => imp(r.tab) + "|" + ujj(r);
  let M = null;   // { hol: ügy -> leadek, kerd: ügy -> párosítatlan, ide illő leadek, gazda: lap -> kulcs, tele: gazda -> biztosan minden leadjét látjuk, sajat: gazda -> leadek, ?: ismeretlen lead adójú leadek }
  function parosit() {
    if (M) return M; M = { hol: new Map(), kerd: new Map(), gazda: {}, tele: {}, lista: {}, hely: new Map() };
    const P = X.PEOPLE || { mail: {}, users: {} }, cim = {}, nev = {}, ugy = {}, hozza = (o, k, v) => { (o[k] = o[k] || []).push(v); }, lat = (D && D.lat) || [];
    Object.keys(ROWS).forEach(t => {
      const T = TABS[t] || {}, m0 = String(P.mail[t] || ((X.ACC || {}).sajat || []).indexOf(t) > -1 && ME || "").toLowerCase(), m = m0[0] === "~" ? "" : m0, g = m || "lap:" + t; M.gazda[t] = g; if (m) cim[m] = g;
      [T.nev, T.a1, m0 && (P.users[m0] || {}).name].forEach(n => { n = nk(n); if (n) nev[n] = nev[n] && nev[n] !== g ? "!" : g; });   // két gazda azonos névvel: névből nem döntünk
      M.tele[g] = lat.indexOf("*") > -1 || (!!m && lat.indexOf(m) > -1);
      Object.values(ROWS[t]).forEach(r => { const k = kulcs(r); if (k && isB(r)) hozza(ugy, g + "|" + k, r); });
    });
    if (!D) return M;
    const gz = l => { const c = String(l.adoCim || "").toLowerCase(), n = nev[nk(l.adoNev)]; if (c) return cim[c] || (n && n.indexOf("lap:") === 0 ? n : "!"); return n && n !== "!" ? n : "?"; };   // "!" = másé, "?" = nem tudjuk, kié
    const csop = {}, kot = (r, l, kezi) => { const k = rk(r); if (!M.hol.has(k)) M.hol.set(k, []); M.hol.get(k).push({ l, kezi }); M.hely.set(l.id, r); };
    D.sorok.forEach(l => { const g = gz(l); l._g = g; hozza(csop, g + "|" + nk(l.ugyfel), l); hozza(M.lista, g, l); });
    D.sorok.forEach(l => { if (l.par && l.par.mod === "par") { const r = parUgy(l); if (r) kot(r, l, true); } });
    Object.keys(csop).forEach(k => {
      const L = csop[k], R = ugy[k] || [], n = k.slice(k.lastIndexOf("|") + 1), l = L[0];
      if (L.length === 1 && R.length === 1 && !l.par && !M.hely.has(l.id) && n && !(csop["?|" + n] || []).length) kot(R[0], l, false);
    });
    M.hol.forEach(L => L.sort((a, b) => String(b.l.datum).localeCompare(String(a.l.datum))));
    if (D.pipe) Object.keys(ugy).forEach(k => {
      const i = k.lastIndexOf("|"), n = k.slice(i + 1), g = k.slice(0, i), L = (csop[k] || []).concat(csop["?|" + n] || [], (M.lista[g] || []).filter(l => l.par && l.par.mod === "par" && nk(l.par.ugyfel) === n && nk(l.ugyfel) !== n)).filter(l => !M.hely.has(l.id) && !(l.par && l.par.mod === "nem"));
      if (L.length) ugy[k].forEach(r => { if (!r.arch) M.kerd.set(rk(r), L); });
    });
    return M;
  }
  function parUgy(l) {   // a kézzel kötött ügy; friss betöltés után a sorazonosító elcsúszhat, ezért a név mindig egyezzen, és több azonos nevűnél a termék + hónap + ES dönt
    const p = l.par, T = ROWS[p.tab]; if (!T) return null;
    const n = [nk(p.ugyfel), nk(l.ugyfel)], jo = r => r && isB(r) && kulcs(r) && n.indexOf(kulcs(r)) > -1, j = String(p.jel || ""), i = j.indexOf("|"), r0 = T[p.sor];
    if (jo(r0) && j.slice(0, i) === imp(p.tab)) return r0;
    const L = Object.values(T).filter(jo); if (L.length === 1) return L[0];
    const F = L.filter(r => ujj(r) === j.slice(i + 1)); return F.length === 1 ? F[0] : null;
  }

  // ---- rajz: a sor (mindig látszik) ----
  const NYITVA = new Set();   // kinyitott leadek (ügy + lead)
  const napos = l => l.allapotNap && (l.allapot === "VH" || l.allapot === "Időpont") ? l.allapot + ": " + ido(l.allapotNap) : l.allapot;
  function ukRovid(l) {
    if (l.allapot !== KESZ) return ""; const u = UK[l.id]; if (!u || u._hiba) return ""; const A = K.ukAll(l, u);
    return A.kesz ? "<span class='lz-ok'>teljesítette</span>" : A.bukott ? "<span class='lz-hot'>nem teljesült</span>" : "<span>jóváírás " + A.got + "/" + A.kell + "</span>" + (K.ukDue(l, u) ? "<span class='lz-hot'>ellenőrizendő</span>" : "");
  }
  const regi = () => HIBA && D && Date.now() - D.at > 5 * PERC;
  function sorHtml(l) {
    return "<span class='lz-a' data-a='" + (AK[l.allapot] || "") + "'>" + esc(napos(l)) + "</span><span class='lz-t'>" + (l.allapotValtas ? "<span>" + esc(ido(l.allapotValtas)) + "</span>" : "") + "<span>" + esc(l.specialista || "még nincs specialista") + "</span>" + ukRovid(l) +
      (regi() ? "<span>" + ora(D.at) + "-i adat</span>" : "") + (l.allapotMegj ? "<span class='lz-m'>" + esc(l.allapotMegj) + "</span>" : "") + "</span>";
  }
  // ---- rajz: részletek ----
  const dl = P => "<dl>" + P.filter(p => p[1]).map(p => "<div><dt>" + p[0] + "</dt><dd>" + p[1] + "</dd></div>").join("") + "</dl>", nincs = t => "<i>" + t + "</i>";
  const pt = t => t ? "<span class='lz-p' data-s='" + K.portalSzin(t) + "'>" + esc(t) + "</span>" : "";
  function ukHtml(l) {
    if (l.allapot !== KESZ) return ""; const u = UK[l.id], fej = "<h4>Utókövetés</h4>";
    if (!u) return fej + "<p class='lz-n'>Betöltés…</p>"; if (u._hiba) return fej + "<p class='lz-n'>Az utókövetés adatai most nem olvashatók.</p>";
    const F = K.bf(l), A = K.ukAll(l, u), E = K.esOf(l, u), h = u.h || {}, f = u.f || {}, t = K.ma();
    const all = x => { const v = h[x.k]; return !v ? (x.hat < t ? "<b class='lz-hot'>ellenőrizendő</b>" : "még várjuk") : v === "no" ? "<b class='lz-hot'>nem jött</b>" : "<b class='lz-ok'>" + ({ 450: "450 000 Ft felett", 250: "250–449 ezer Ft" }[v] || "megjött") + "</b>"; };
    const pip = (F.extra || []).concat(F.opc || []).map(x => [esc(x), f[x] ? "<b class='lz-ok'>✓ " + esc(ido(f[x])) + "</b>" : (F.opc || []).indexOf(x) > -1 ? "nincs (ha van, jelölik)" : "még nincs"]);
    return fej + dl([["Számlanyitás", esc(ido(K.nyit(l, u)))],
      ["Egység", E.all === "nincs" ? nincs("még nincs megadva a sáv") : "<b>" + K.fes(E.all === "elveszett" ? 0 : E.most) + "</b>" + (E.v != null && E.v !== E.most && E.all !== "elveszett" ? " (várható " + K.fes(E.v) + ")" : "") + (K.SAV[l.termek] && !u.sav ? ", a jövedelemből becsülve" : "") + (E.megj ? "<small>" + esc(E.megj) + "</small>" : "")],
      ["Feltétel", esc(F.min) + "<small>" + F.kell + " hónapban a nyitást követő " + F.ho + "-ból</small>"],
      ["Eddig", "<b>" + A.got + "/" + A.kell + "</b>" + (A.kesz ? " <b class='lz-ok'>teljesítette</b>" : A.bukott ? " <b class='lz-hot'>nem teljesült</b>" : A.jov ? " a jövedelem rendben, egy pipa még hiányzik" : "") + (F.cib ? "<small>450 000 Ft felett: " + Object.keys(h).filter(k => h[k] === "450").length + "/3 (+25 ES)</small>" : "")],
      ["Következő hívás", u.hivas ? (u.hivas <= t ? "<b class='lz-hot'>" + esc(ido(u.hivas)) + "</b>" : esc(ido(u.hivas))) : ""]]) +
      "<ul class='lz-h'>" + A.hs.map(x => "<li><span>" + esc(x.n) + " <small>" + (+x.hat.slice(8)) + "-ig</small></span>" + all(x) + "</li>").join("") + pip.map(p => "<li><span>" + p[0] + "</span>" + p[1] + "</li>").join("") + "</ul>" +
      ((u.jz || []).length ? "<ul class='lz-e'>" + u.jz.slice().reverse().map(j => "<li><small>" + esc(ido(j.d)) + " · " + esc(j.ki) + "</small>" + esc(j.t) + "</li>").join("") + "</ul>" : "") +
      "<details class='lz-f'><summary data-nz='bank feltételei'>Mire figyelj ennél a banknál?</summary><p>" + esc(F.megj) + "</p></details>";
  }
  function tortHtml(l) {
    if (!D.pipe || !l.tort) return ""; const T = l.tort, A = T.filter(t => t.tipus === "allapot" || t.tipus === "uj"), ut = A[A.length - 1], a0 = T.find(t => t.tipus === "allapot"), uj = T.some(t => t.tipus === "uj");
    const nap = t => t.nap ? ": " + ido(t.nap) : "", li = (mikor, mi, ki, megj) => "<li><small>" + esc([mikor, ki].filter(Boolean).join(" · ")) + "</small><span>" + mi + "</span>" + (megj ? "<em>" + esc(megj) + "</em>" : "") + "</li>", L = [];
    if (ut && ut.uj !== l.allapot) L.push(li(ido(l.allapotValtas), "<b>" + esc(l.allapot) + "</b>", ""));   // a táblázatban kézzel átírt állapot: nem tudjuk, ki
    T.slice().reverse().forEach(t => L.push(li(ido(t.mikor), t.tipus === "uj" ? "Lead leadva: <b>" + esc(t.uj) + "</b>" : t.tipus === "spec" ? "Specialista: " + esc(t.regi || "még nem volt") + " → <b>" + esc(t.uj) + "</b>" : t.tipus === "portal" ? "Portál: " + esc(t.regi || "nem volt adat") + " → <b>" + esc(t.uj || "nincs kalkuláció") + "</b>"
      : t.regi === t.uj ? "<b>" + esc(t.uj + nap(t)) + "</b> (módosítva)" : esc(t.regi) + " → <b>" + esc(t.uj + nap(t)) + "</b>", t.nev, t.megj)));
    if (!uj) L.push(li(ido(a0 ? a0.regiOta : l.allapotValtas) + " óta", "<b>" + esc(a0 ? a0.regi : l.allapot) + "</b>", ""));
    return "<h4>Előzmény</h4><ul class='lz-e'>" + L.join("") + "</ul>" + (uj ? "" : "<p class='lz-n'>" + (D.kezd ? "Az előzmény gyűjtése ekkor indult: " + esc(ido(D.kezd)) : "Az előzmény mostantól gyűlik") + ". A korábbi váltások nem maradtak meg.</p>");
  }
  function reszlet(l, r, kezi) {
    const tel = String(l.telefon || ""), jov = +l.jovedelem ? Number(l.jovedelem).toLocaleString("hu-HU") + " Ft" : "", tolt = D.reszleges ? nincs("betöltés…") : "";
    return dl([["Állapot", "<b>" + esc(napos(l)) + "</b>" + (l.allapotValtas ? "<small>változott: " + esc(ido(l.allapotValtas)) + "</small>" : "")], ["Állapot megjegyzése", esc(l.allapotMegj)], ["Specialista", l.specialista ? esc(l.specialista) : nincs("még nincs")],
      ["Lead ügyfele", nk(l.ugyfel) === kulcs(r) ? "" : esc(l.ugyfel)], ["Lead adó", esc(l.adoNev)], ["Leadva", esc(ido(l.datum))], ["Telefon", tel ? "<a href='tel:" + esc(tel.replace(/[^0-9+]/g, "")) + "' data-nz='-'>" + esc(tel) + "</a>" : tolt || nincs("nincs megadva")],
      ["Típus", esc(l.tipus)], ["Igényelt termék", l.termek ? esc(l.termek) : nincs("nincs megadva")], ["Jövedelem", jov], ["Ügyfélkezelő", esc(l.kezelo)], ["Megjegyzés", "<span class='lz-l'>" + esc(l.leiras) + "</span>"].map((v, i) => i && !l.leiras ? "" : v)]) +
      (l.portalFrissitve ? "<h4>Portál</h4>" + (l.portalStatusz || l.portalFolyamat ? dl([["Státusz", pt(l.portalStatusz)], ["Utolsó kötési folyamat", pt(l.portalFolyamat)], ["Kalkuláció", esc(ido(l.portalDatum))], ["Frissítve", esc(ido(l.portalFrissitve))]]) : "<p class='lz-n'>Nincs kalkuláció, frissítve: " + esc(ido(l.portalFrissitve)) + "</p>") : "") +
      ukHtml(l) + tortHtml(l) +
      "<p class='lz-g'>" + (l.ott !== 0 ? "<button type='button' data-lz='nyit' data-nz='lead megnyitása'>Megnyitás a Specialista fülön</button>" : "") + (D.pipe && !r.arch ? "<button type='button' data-lz='nem' data-nz='lead leválasztása'>Nem ehhez az ügyhöz tartozik</button>" : "") + "</p>" +
      "<p class='lz-n'>" + (kezi ? "" : "Az ügyfél neve alapján párosítva. ") + (HIBA ? "Most nem frissíthető, ez " + ora(D.at) + "-i adat." : "Frissítve: " + ora(D.at)) + "</p>";
  }
  // ---- az ügy alatti rész: null = nincs mit mutatni; különben [{ k: kulcs, … }] blokkok ----
  function blokkok(r) {
    if (!jog || !isB(r)) return null;
    if (!D) return r.arch || !pend(r) || !kulcs(r) ? null : [{ k: "!", h: "<span>" + (VOLT ? "A lead állapota most nem elérhető" : "Lead állapota: betöltés…") + "</span>" }];
    parosit(); const g = M.gazda[r.tab], L = M.hol.get(rk(r)) || [], Q = M.kerd.get(rk(r)) || [], B = L.map(x => ({ k: x.l.id, l: x.l, kezi: x.kezi }));
    if (Q.length) B.push({ k: "?", h: "<span>" + (L.length ? "Még " + Q.length + " lead illik ide" : Q.length === 1 ? "Egy lead illik ide, de nem biztos" : Q.length + " lead illik ide") + "</span><button type='button' data-lz='par' data-nz='lead párosítása'>Kiválasztom</button>" });
    else if (!L.length && pend(r) && !X.keszUgy(r) && kulcs(r) && M.tele[g]) B.push({ k: "0", h: "<span>Még nincs leadje</span><button type='button' data-lz='uj' data-nz='lead indítása'>Lead indítása</button>" + (D.pipe && jeloltek(r).length ? "<button type='button' data-lz='par' data-nz='lead párosítása'>Párosítás</button>" : "") });
    else if (!L.length && !r.arch && kulcs(r) && M.tele[g] && X.keszUgy(r)) B.push({ k: "0", h: "<span>Nincs lead hozzá a Specialista fülön</span>" + (D.pipe && jeloltek(r).length ? "<button type='button' data-lz='par' data-nz='lead párosítása'>Párosítás</button>" : "") });   // Szerződés kész, 100% Leadva, Elszámolt: jelezzük, hogy nincs leadje, de újat nem ajánlunk
    return B.length ? B : null;
  }
  function rajz(host, r, B) {   // helyben frissít: a nyitott részlet, a görgetés és a fókusz megmarad
    host.dataset.lr = rk(r); const regiek = new Map([...host.children].map(e => [e.dataset.k, e])); let p = host.firstElementChild;
    B.forEach(b => {
      let e = regiek.get(String(b.k)); regiek.delete(String(b.k));
      if (!e) { e = document.createElement(b.l ? "details" : "p"); e.dataset.k = b.k; e.className = b.l ? "lz-d" : "lz-q"; if (b.l) e.innerHTML = "<summary data-nz='lead állapota'></summary><div class='lz-b'></div>"; }
      if (e === p) p = p.nextElementSibling; else host.insertBefore(e, p);
      if (!b.l) { if (e._h !== b.h) { e._h = b.h; e.innerHTML = b.h; } return; }
      ukKell(b.l); e._b = { l: b.l, r, kezi: b.kezi };
      const h = sorHtml(b.l), s = e.firstElementChild; if (e._h !== h) { e._h = h; s.innerHTML = h; }
      if (NYITVA.has(rk(r) + "|" + b.k) && !e.open && !e._volt) { e._volt = 1; e.open = true; } if (e.open) torzs(e);
    });
    regiek.forEach(e => e.remove());
  }
  function torzs(e) { const h = reszlet(e._b.l, e._b.r, e._b.kezi), b = e.lastElementChild; if (e._bh === h) return; e._bh = h; const f = b.querySelector(".lz-f"), ny = f && f.open; b.innerHTML = h; if (ny && b.querySelector(".lz-f")) b.querySelector(".lz-f").open = true; }
  document.addEventListener("toggle", e => { const d = e.target; if (!d.classList || !d.classList.contains("lz-d") || !d._b) return; d._volt = 1; const k = rk(d._b.r) + "|" + d.dataset.k; if (d.open) { NYITVA.add(k); torzs(d); } else NYITVA.delete(k); }, true);

  // gépi táblázat: külön sor az ügy sora alatt
  function sor(tr, r) {
    const B = blokkok(r); let n = tr.nextElementSibling; if (n && !n.classList.contains("lz-r")) n = null;
    tr.classList.toggle("lz-v", !!B); if (!B) { if (n) n.remove(); return; }
    if (!n) { n = document.createElement("tr"); n.className = "lz-r"; n.innerHTML = "<td colspan='" + tr.children.length + "'><div class='lz'></div></td>"; tr.after(n); }
    n.className = "lz-r" + (tr.classList.contains("pa") ? " pa" : "") + (tr.classList.contains("stuck") ? " stuck" : ""); if (tr.dataset.f !== undefined) n.dataset.f = tr.dataset.f; rajz(n.firstElementChild.firstElementChild, r, B);
  }
  // telefon: az ügy fejléce alatt
  function app(d, r) {
    const B = blokkok(r); let n = d.children[1]; if (n && !n.classList.contains("lz")) n = null;
    if (!B) { if (n) n.remove(); return; } if (!n) { n = document.createElement("div"); n.className = "lz"; d.firstElementChild.after(n); } rajz(n, r, B);
  }
  function rajzMind() {
    M = null; document.querySelectorAll("#list tbody tr[data-id]").forEach(tr => { const r = findRow(tr.dataset.id, tr.dataset.tab); if (r) sor(tr, r); });
    document.querySelectorAll(".a-app .a-r").forEach(d => { const r = findRow(d.dataset.id, d.dataset.tab); if (r) app(d, r); }); allapotSor();
  }
  function allapotSor() { const e = $("lst"); if (!e) return; const t = !kell() ? "" : HIBA ? "A leadek most nem frissíthetők" + (D ? ", " + ora(D.at) + "-i adat" : "") : D ? "Leadek frissítve: " + ora(D.at) : "Leadek betöltése…"; if (e.textContent !== t) e.textContent = t; }

  // ---- párosítás ----
  const has = (a, b) => { const A = nk(a).split(" "), B = nk(b).split(" "); return A.filter(x => x.length > 1 && B.indexOf(x) > -1).length; };   // közös névrészek: csak a lista sorrendjéhez
  function jeloltek(r) { const n = String(cell(r, "ugyfel") || ""), itt = (M.hol.get(rk(r)) || []).map(x => x.l); return (M.lista[M.gazda[r.tab]] || []).concat(M.lista["?"] || []).filter(l => itt.indexOf(l) < 0).map(l => ({ l, m: M.hely.get(l.id), s: has(l.ugyfel, n) })).sort((a, b) => !!a.m - !!b.m || b.s - a.s || String(b.l.datum).localeCompare(String(a.l.datum))); }
  async function ment(l, p, uz, undo) {
    const elozo = l.par || null;
    try { await hiv({ par: Object.assign({ id: l.id }, p) }).then(d => { if (!d.par) throw new Error("A háttér még a régi, a párosítás nem mentődött."); }); } catch (e) { X.toast(e.message === "Failed to fetch" || e.name === "AbortError" ? "A párosítás nem sikerült, próbáld újra." : e.message); return false; }
    const m = D.sorok.find(x => x.id === l.id); if (m) m.par = p.mod === "auto" ? null : Object.assign({}, p); D.ver = ""; tarol(); rajzMind(); frissit();
    if (uz) X.toast(uz, undo ? () => ment(l, elozo ? { mod: elozo.mod, tab: elozo.tab, sor: elozo.sor, ugyfel: elozo.ugyfel, jel: elozo.jel || "" } : { mod: "auto" }, "Visszavonva") : null); return true;
  }
  const cel = (r, mod) => ({ mod, tab: r.tab, sor: r.id, ugyfel: String(cell(r, "ugyfel") || "").trim(), jel: jel(r) });
  function valaszt(r) {
    parosit(); const b = $("bStat"), L = jeloltek(r);
    b.innerHTML = "<h2>Melyik lead tartozik ide?</h2><p class='sub'></p><div class='opts lz-o'></div><div class='dact'><button type='button' data-x>Mégse</button></div>";
    b.querySelector(".sub").textContent = [cell(r, "ugyfel"), String(cell(r, "ho") || ""), TABS[r.tab].nev].filter(Boolean).join(" · "); const o = b.querySelector(".opts");
    if (!L.length) o.innerHTML = "<p class='sub'>Nincs választható bankszámla-lead.</p>";
    L.forEach(({ l, m }) => {
      const x = document.createElement("button"); x.type = "button"; x.setAttribute("data-nz", "lead választása");
      x.innerHTML = "<span><b>" + esc(l.ugyfel) + "</b><small>" + esc([l.termek, "leadva: " + ido(l.datum), l._g === "?" ? "lead adó: " + l.adoNev : "", m ? "most másik ügynél van" : ""].filter(Boolean).join(" · ")) + "</small></span><span class='lz-a' data-a='" + (AK[l.allapot] || "") + "'>" + esc(l.allapot) + "</span>";
      x.onclick = async () => { o.querySelectorAll("button").forEach(q => { q.disabled = true; }); if (await ment(l, cel(r, "par"), "Lead párosítva", true)) $("dStat").close(); else o.querySelectorAll("button").forEach(q => { q.disabled = false; }); }; o.appendChild(x);
    });
    if (L.length > 8) { const i = document.createElement("input"); i.type = "search"; i.className = "a-find lz-k"; i.placeholder = "Keresés név szerint"; i.setAttribute("aria-label", "Keresés név szerint"); i.oninput = () => { const q = plain(i.value); o.querySelectorAll("button").forEach(x => { x.hidden = !!q && plain(x.textContent).indexOf(q) < 0; }); }; o.before(i); }
    b.querySelector("[data-x]").onclick = () => $("dStat").close(); X.openDlg($("dStat"));
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-lz]"); if (!b) return; const h = b.closest("[data-lr]"), k = h.dataset.lr, i = k.indexOf("/"), r = findRow(k.slice(i + 1), k.slice(0, i)); if (!r) return;
    const a = b.dataset.lz, d = b.closest(".lz-d"), l = d && d._b.l;
    if (a === "uj") X.leadIndit(r, "szamlaspec"); else if (a === "par") valaszt(r); else if (a === "nyit") X.leadMutat(l.id);
    else if (a === "nem") { b.disabled = true; ment(l, cel(r, "nem"), "Leválasztva erről az ügyről", true).then(ok => { if (!ok && b.isConnected) b.disabled = false; }); }
  });
  return {
    sor, app, rajzMind, valaszt, ujRajz: () => { M = null; }, frissit,
    indul: () => { if (kell() && lathato() && !FUT && (!D || D.reszleges)) frissit(); },   // az első sorok megérkeztek
    nezet: () => vissza(15000), valt: () => { if (D) D.ver = ""; frissit(); },
    kotes: (r, id) => { if (id && isB(r) && !(D && !D.pipe)) { hiv({ par: Object.assign({ id }, cel(r, "par")) }).catch(() => {}).then(() => { if (D) D.ver = ""; frissit(); }); } },   // a Pipeline-ból indított lead az azonosítójával kötődik
    allapot: () => ({ D, M: parosit(), HIBA })   // tesztekhez
  };
}
