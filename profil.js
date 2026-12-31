/* Munkatársi profil: telefonszám, üzleti kép, digitális névjegykártya, születésnap, világos / sötét mód. Leírás: docs/claude/profil.md
   Ki látja (tulajdonos, 2026-12-31): a gazdája, a felettesei minden szinten (users/<e-mail>.osok) és az adminok. Más profilját le sem kérjük.
   Tár: perf/<PERF_ID>/profil/<e-mail> { nev, tel, kartya, szul "HH-NN", kis (112 px-es kép), kv (a nagy kép változata), tema, temaAt, szolt, inaktiv, at }
        perf/<PERF_ID>/profil_kep/<e-mail> { k (640 px-es kép), at } – csak megnyitáskor töltődik.
        perf/<PERF_ID>/profil_ag/<e-mail> { osok, at } – mutató, személyes adat nélkül: ebből tudja meg egy vezető, kiknek a profilját kérheti le (a users listát nem olvashatja).
        perf/<PERF_ID>/kgfb_link/<e-mail> { slug, nev, at } – az EGYETLEN, amit minden csapattag lekérhet: a KGFB-kalkulátor linkneve, a saját névjegykártyából (docs/claude/kgfb.md).
   Olvasás: saját profil + a saját ág mutatói, félóránként legfeljebb egyszer; az ágból csak a változott profil jön le, a többi a gép tárából (IndexedDB) van.
   Ha az ág nem deríthető ki, csak a saját profil látszik; egy hétnél régebbi tárból más profilja nem jelenik meg.
   A tár tartalma csapattagoktól jön, ezért minden mezőt olvasáskor is ellenőrzünk (tiszta), és szövegként írunk ki.
   window.CSKP: ready, mind(), egy(e-mail), nevre(név), en(), ment(), kepMent(), kepTorol(), nagy(), av(), nevjegy(), qr(), vcard() …
   Esemény: window "csk-profil", ha az adatok megjöttek vagy változtak. */
(function () {
  if (window.CSKP) return;
  var PID = "ca70b166b499782d23c9473fc913ab64d308ef617587ed029162825992ebf8d8", EN = "csk_prof_en", FEL_ORA = 30 * 60000, TV = 2;   // TV: a gépi tár változata; a régi (mindenkit tartalmazó) tárat az első megnyitás törli
  var P = {}, IA = {}, KESZ = false, HIBA = "";
  var C = function () { return window.CSK || null; };
  var ls = { g: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, s: function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} } };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function gomb(x, c, f) { var b = el("button", c, x); b.type = "button"; if (f) b.onclick = f; return b; }
  function sima(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }

  /* ---- mezők ellenőrzése ---- */
  /* Telefonszám → { ok, v: "+36201234567" } vagy { ok: false, hiba } */
  function tel(s) {
    var t = String(s || "").trim(); if (!t) return { ok: true, v: "" };
    if (/[^\d+\s\-/().]/.test(t)) return { ok: false, hiba: "Csak számot írj, például 06 20 123 4567." };
    t = t.replace(/\(0\)/g, "").replace(/(?!^\+)\D/g, "").replace(/^00/, "+");
    if (/^06/.test(t)) t = "+36" + t.slice(2); else if (/^36\d{8,9}$/.test(t)) t = "+" + t; else if (/^(20|30|31|50|70)\d{7}$/.test(t)) t = "+36" + t;
    t = t.replace(/^\+3606/, "+36");
    if (t[0] !== "+") return { ok: false, hiba: "Add meg a körzetszámmal vagy az országkóddal együtt, például 06 20 123 4567." };
    if (/^\+36/.test(t)) { if (!/^\+36((20|30|31|50|70)\d{7}|(?!(20|30|31|50|70))[1-9]\d{7})$/.test(t)) return { ok: false, hiba: "Ez a szám túl rövid vagy túl hosszú. Nézd meg még egyszer." }; }
    else if (!/^\+[1-9]\d{7,14}$/.test(t)) return { ok: false, hiba: "Ez a külföldi szám túl rövid vagy túl hosszú. Nézd meg még egyszer." };
    return { ok: true, v: t };
  }
  function telSzep(t) {
    var m = /^\+36(20|30|31|50|70)(\d{3})(\d{4})$/.exec(t) || /^\+36(1)(\d{3})(\d{4})$/.exec(t) || /^\+36(\d\d)(\d{3})(\d{3})$/.exec(t);
    return m ? "+36 " + m[1] + " " + m[2] + " " + m[3] : t;
  }
  /* Link → { ok, v } : csak http(s), rendes címmel */
  function link(s) {
    var t = String(s || "").trim(); if (!t) return { ok: true, v: "" };
    var rossz = { ok: false, hiba: "Ez nem webcím. A névjegykártyád oldalának teljes címét másold be, például https://nevjegy.hu/nev." };
    if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = "https://" + t;
    if (/\s/.test(t)) return rossz;
    try { var u = new URL(t); if (!/^https?:$/.test(u.protocol) || u.username || u.password || !/^[^.]+(\.[^.]+)+$/.test(u.hostname)) return rossz; t = u.href; } catch (e) { return rossz; }
    return t.length > 500 ? { ok: false, hiba: "Ez a cím túl hosszú (legfeljebb 500 karakter)." } : { ok: true, v: t };
  }
  var NAPOK = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], HO = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];
  /* A névjegykártya vagy a számoló címéből a KGFB-linknév, különben üres. A kgfb-mezok.js slugBelole tükre (az nincs betöltve minden oldalon); a tools/kgfb/teszt_hatter.js veti össze. */
  function linknev(v) {
    var s = String(v == null ? "" : v).trim().toLowerCase(), m; if (s.length > 300) return "";
    if ((m = /^(?:https?:\/\/)?me\.ovb\.hu\/([^\/?#]+)\/?(?:[?#].*)?$/.exec(s))) s = m[1];
    else if ((m = /^(?:https?:\/\/)?biztositasbazis\.net\/ovb-kgfb-casco\/start\/?\?(?:[^#]*&)?name=([^&#]+)(?:[&#].*)?$/.exec(s))) s = m[1];
    return /^[a-z0-9][a-z0-9.-]{1,60}$/.test(s) ? s : "";
  }
  function szul(s) { var m = /^(\d\d)-(\d\d)$/.exec(s || ""); return m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= NAPOK[m[1] - 1] ? s : ""; }
  function szulSzep(s) { return szul(s) ? HO[+s.slice(0, 2) - 1] + " " + (+s.slice(3)) + "." : ""; }
  function kepOk(k, max) { return typeof k === "string" && k.length < max && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(k) ? k : ""; }
  function ido(t) { return t && t.toMillis ? t.toMillis() : 0; }
  function tiszta(e, d) {
    var t = tel(d.tel), l = link(d.kartya);
    return { e: e, nev: String(d.nev || "").slice(0, 80), tel: t.ok ? t.v : "", kartya: l.ok ? l.v : "", szul: szul(d.szul), kis: kepOk(d.kis, 30000), kv: +d.kv || 0,
      tema: d.tema === "light" || d.tema === "dark" ? d.tema : "", temaAt: +d.temaAt || 0, szolt: d.szolt === true, inaktiv: d.inaktiv === true };
  }

  /* ---- a gép tára (IndexedDB); ha nincs, csak a memória ---- */
  var DB = null;
  function idb() {
    return DB || (DB = new Promise(function (r) {
      try { var q = indexedDB.open("csk-profil", 1); q.onupgradeneeded = function () { q.result.createObjectStore("t"); }; q.onsuccess = function () { r(q.result); }; q.onerror = q.onblocked = function () { r(null); }; } catch (e) { r(null); }
    }));
  }
  function tar(mod, f) { return idb().then(function (d) { return d ? new Promise(function (r) { try { var t = d.transaction("t", mod), q = f(t.objectStore("t")); t.oncomplete = function () { r(q && q.result); }; t.onerror = t.onabort = function () { r(null); }; } catch (e) { r(null); } }) : null; }); }
  var olv = function (k) { return tar("readonly", function (s) { return s.get(k); }); }, ir = function (k, v) { return tar("readwrite", function (s) { return s.put(v, k); }); };
  function elment(u) { return ir("lista", { v: TV, u: u, p: P, ia: IA, at: Date.now() }); }
  function torolGep() { ls.s(EN, null); P = {}; IA = {}; return tar("readwrite", function (s) { return s.clear(); }); }
  function kepSzur() { return tar("readwrite", function (s) { var q = s.getAllKeys(); q.onsuccess = function () { q.result.forEach(function (k) { if (/^k:/.test(k) && !P[k.slice(2)]) s.delete(k); }); }; return q; }); }   // akit már nem láthat, annak a nagy képe sem marad a gépen

  /* ---- szinkron ---- */
  function hiv() { try { window.dispatchEvent(new Event("csk-profil")); } catch (e) {} }
  function ut(k, e) { var c = C(); return c.Fs.doc(c.db, "perf", PID, k, e); }
  function sajat() {   // a fejléc képe és a mód: a saját profilból
    var c = C(), p = P[c.user] || {};
    ls.s(EN, p.kis ? JSON.stringify({ e: c.user, kis: p.kis }) : null);
    [].forEach.call(document.querySelectorAll(".csk-me .csk-av"), function (a) { avKep(a, p.kis); });
    if (window.cskTema && p.temaAt > cskTema.at()) cskTema.set(p.tema, p.temaAt);   // egy másik eszközön később választotta
  }
  function csop(n, L, f) {   // legfeljebb n kérés egyszerre
    var i = 0, k = function () { return i < L.length ? f(L[i++]).then(k) : null; }, m = []; while (m.length < n && m.length < L.length) m.push(k()); return Promise.all(m);
  }
  function lekeres(u) {   // → { p: profilok, ia: mutatók }; csak a saját és az alatta lévők
    var c = C(), Fs = c.Fs, ki = {}, ia = {}, agak = Fs.collection(c.db, "perf", PID, "profil_ag");
    var egyenkent = function () {
      return Promise.all([
        Fs.getDoc(ut("profil", u)).then(function (s) { if (s.exists()) ki[u] = tiszta(u, s.data() || {}); return s.exists() ? ido((s.data() || {}).at) : 0; }),
        Fs.getDocs(Fs.query(agak, Fs.where("osok", "array-contains", u))).then(function (s) {
          return csop(6, s.docs.filter(function (d) { return d.id !== u; }), function (d) {
            var t = ido((d.data() || {}).at); if (t && IA[d.id] === t && P[d.id]) { ki[d.id] = P[d.id]; ia[d.id] = t; return Promise.resolve(); }
            return Fs.getDoc(ut("profil", d.id)).then(function (x) { if (x.exists()) { ki[d.id] = tiszta(d.id, x.data() || {}); ia[d.id] = t; } }, function (e) { if (!tilos(e)) throw e; });
          });
        }).catch(function (e) { if (!tilos(e)) throw e; })   // az ág nem deríthető ki: csak a saját látszik
      ]).then(function (r) { sajatMutato(u, r[0]).catch(function () {}); return { p: ki, ia: ia }; });
    };
    if (!c.isAdmin) return egyenkent();
    return Fs.getDocs(Fs.collection(c.db, "perf", PID, "profil")).then(function (s) { s.docs.forEach(function (d) { ki[d.id] = tiszta(d.id, d.data() || {}); }); return { p: ki, ia: ia }; }, function (e) { if (tilos(e)) return egyenkent(); throw e; });
  }
  function tilos(e) { return !!e && (e.code === "permission-denied" || /permission|insufficient/i.test(e.message || "")); }
  /* A mutató a users.osok pontos másolata (a szabály is ezt ellenőrzi). A saját mutatót minden szinkron helyreteszi, mások mutatóját a Munkatársak oldal (mutatok). */
  function mutato(e, osok) { var c = C(); return c.Fs.setDoc(ut("profil_ag", e), { osok: osok || [], at: c.Fs.serverTimestamp() }); }
  function sajatMutato(u, profilAt) {   // profilAt: a saját profil ideje; ha a mutató régebbi, a felettesek nem vennék észre a változást
    var c = C(); if (!profilAt) return Promise.resolve();
    return Promise.all([c.Fs.getDoc(c.Fs.doc(c.db, "users", u)), c.Fs.getDoc(ut("profil_ag", u))]).then(function (r) {
      var o = r[0].exists() && r[0].data().osok || [], m = r[1].exists() ? r[1].data() : null;
      if (!m || JSON.stringify(m.osok || []) !== JSON.stringify(o) || ido(m.at) < profilAt) return mutato(u, o);
    });
  }
  /* KGFB-link: a felettes profilját a beosztott nem láthatja, csak ezt a külön doksit. Egyenként kérhető (get), lista csak az adminnak. */
  function kgKell(p, nev) { var s = p && !p.inaktiv ? linknev(p.kartya) : ""; return s ? { slug: s, nev: String(p.nev || nev || "").slice(0, 80) } : null; }
  function kgIr(e, k) { var c = C(), d = ut("kgfb_link", e); return k ? c.Fs.setDoc(d, { slug: k.slug, nev: k.nev, at: c.Fs.serverTimestamp() }) : c.Fs.deleteDoc(d); }
  function kgMas(k, d) { return k ? !d || d.slug !== k.slug || d.nev !== k.nev : !!d; }
  function sajatLink(u) { var k = kgKell(P[u], C().name); return C().Fs.getDoc(ut("kgfb_link", u)).then(function (s) { if (kgMas(k, s.exists() ? s.data() || {} : null)) return kgIr(u, k); }).catch(function () {}); }   // minden szinkronnál helyreteszi
  function kgfbLink(e) { return C().Fs.getDoc(ut("kgfb_link", e)).then(function (s) { var d = s.exists() ? s.data() || {} : {}, l = typeof d.slug === "string" ? linknev(d.slug) : ""; return l && l === d.slug ? { slug: l, nev: typeof d.nev === "string" ? d.nev.slice(0, 80) : "" } : null; }); }
  function kgPotol(L, ki) {   // admin, Munkatársak oldal: { e-mail: … } mindenkihez, ki = inaktívak
    return C().Fs.getDocs(C().Fs.collection(C().db, "perf", PID, "kgfb_link")).then(function (s) {
      var van = {}; s.docs.forEach(function (d) { van[d.id] = d.data() || {}; });
      return csop(4, Object.keys(L).filter(function (e) { return P[e] && kgMas(ki[e] ? null : kgKell(P[e]), van[e]); }), function (e) { return kgIr(e, ki[e] ? null : kgKell(P[e])).catch(function () {}); });
    }).catch(function () {});
  }
  function jelzes(e) { var c = C(); return c.Fs.getDoc(c.Fs.doc(c.db, "users", e)).then(function (s) { return mutato(e, s.exists() && s.data().osok || []); }).catch(function () {}); }
  function mutatok(lancok, inaktivak) {   // Munkatársak oldal: { e-mail: osok }; csak az eltérők íródnak
    if (C().isAdmin && !HIBA) kgPotol(lancok, inaktivak || {});
    var c = C(), hol = c.Fs.collection(c.db, "perf", PID, "profil_ag"), van = {};
    return c.Fs.getDocs(c.isAdmin ? hol : c.Fs.query(hol, c.Fs.where("osok", "array-contains", c.user))).then(function (s) {
      s.docs.forEach(function (d) { van[d.id] = JSON.stringify(d.data().osok || []); });
      return csop(4, Object.keys(lancok).filter(function (e) { return (van[e] || P[e]) && van[e] !== JSON.stringify(lancok[e] || []); }), function (e) { return mutato(e, lancok[e]).catch(function () {}); });
    }).catch(function () {});
  }
  function szinkron(most) {
    var c = C(), u = c.user, volt = null;
    return olv("lista").then(function (g) {
      if (g && g.v === TV && g.u === u && g.p) { volt = g; P = g.p; IA = g.ia || {}; if (!(Date.now() - g.at < 7 * 864e5)) { var o = {}; if (P[u]) o[u] = P[u]; P = o; IA = {}; } KESZ = true; sajat(); hiv(); }
      else if (g) { var en = ls.g(EN); return torolGep().then(function () { if (g.u === u) ls.s(EN, en); }); }   // másik fiók vagy régi, mindenkit tartalmazó tár (a saját fejlécképe maradhat)
    }).then(function () {
      if (volt && !most && Date.now() - volt.at < FEL_ORA) return;
      return lekeres(u).then(function (r) { if (C().user !== u) return; P = r.p; IA = r.ia; HIBA = ""; elment(u); kepSzur(); sajat(); sajatLink(u); });
    }).then(function () { KESZ = true; hiv(); }, function (e) { HIBA = e && e.message || String(e); KESZ = true; hiv(); });
  }

  /* ---- mentés: csak a megadott mezők íródnak (merge), így egy másik eszköz vagy mező mentése nem vész el ---- */
  function ment(m, em) {
    var c = C(), e = em || c.user, o = { at: c.Fs.serverTimestamp() };
    if (!em) o.nev = String(c.name || "").slice(0, 80);
    Object.keys(m).forEach(function (k) { o[k] = m[k] === "" || m[k] == null ? c.Fs.deleteField() : m[k]; });
    return c.Fs.setDoc(ut("profil", e), o, { merge: true }).then(function () { helyben(e, m); jelzes(e); if ("kartya" in m || "inaktiv" in m) kgIr(e, kgKell(P[e])).catch(function () {}); });   // amit a szabály nem enged (felettes újraaktivál), azt az illető következő szinkronja pótolja
  }
  function helyben(e, m) { var c = C(), r = P[e] || { nev: e === c.user ? c.name : "" }; P[e] = tiszta(e, Object.assign({}, r, e === c.user ? { nev: c.name } : {}, m)); elment(c.user); if (e === c.user) sajat(); hiv(); }
  function kepMent(nagy, kis) {
    var c = C(), e = c.user, b = c.Fs.writeBatch(c.db), kv = Date.now(), t = c.Fs.serverTimestamp();
    b.set(ut("profil_kep", e), { k: nagy, at: t }); b.set(ut("profil", e), { nev: String(c.name || "").slice(0, 80), kis: kis, kv: kv, at: t }, { merge: true });
    return b.commit().then(function () { ir("k:" + e, { kv: kv, k: nagy }); helyben(e, { kis: kis, kv: kv }); jelzes(e); });
  }
  function kepTorol() {
    var c = C(), e = c.user, b = c.Fs.writeBatch(c.db), x = c.Fs.deleteField();
    b.delete(ut("profil_kep", e)); b.set(ut("profil", e), { kis: x, kv: x, at: c.Fs.serverTimestamp() }, { merge: true });
    return b.commit().then(function () { ir("k:" + e, null); helyben(e, { kis: "", kv: 0 }); jelzes(e); });
  }
  /* a nagy kép: a gép tárából, ha a változata egyezik, különben egy olvasás */
  function nagy(e) {
    var p = P[e]; if (!p || !p.kv) return Promise.resolve(p ? p.kis : "");
    return olv("k:" + e).then(function (x) {
      if (x && x.kv === p.kv) return x.k;
      var c = C(); return c.Fs.getDoc(ut("profil_kep", e)).then(function (s) { var k = s.exists() ? kepOk(s.data().k, 700000) : ""; if (k) ir("k:" + e, { kv: p.kv, k: k }); return k || p.kis; });
    }).catch(function () { return p.kis; });
  }

  /* ---- kis kép vagy kezdőbetűk: mindig ugyanakkora hely ---- */
  /* magyar ábécé: a kétjegyű betű egy betű (Csikós Máté = CsM); ugyanez az auth.js-ben és a kifogas.html-ben. A méretet a data-n (betűk száma) adja. */
  function betuk(n) { return String(n || "").split(/[\s-]+/).filter(function (w) { return w && !/^(dr|ifj|id|özv)\.?$/i.test(w); }).slice(0, 2).map(function (w) { var m = /^(dzs|cs|dz|gy|ly|ny|sz|ty|zs)/i.exec(w); return m ? m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase() : Array.from(w)[0].toUpperCase(); }).join(""); }
  function avKep(a, k) { var i = a.querySelector("img"); if (!k) { if (i) i.remove(); return; } if (!i) { i = new Image(); i.alt = ""; a.appendChild(i); } if (i.src !== k) i.src = k; }
  function av(p, nev, cls) { var a = el("span", "csk-av" + (cls ? " " + cls : "")); a.setAttribute("aria-hidden", "true"); var t = betuk(nev || (p && p.nev)); a.dataset.n = t.length; a.appendChild(el("span", "", t)); avKep(a, p && p.kis); return a; }

  /* ---- telefonkönyvbe: vCard 3.0 (iPhone, Android, Outlook, Gmail) ---- */
  function vcard(p, k) {
    var x = function (s) { return String(s || "").replace(/[\r\n]+/g, " ").replace(/([\\;,])/g, "\\$1"); }, n = String(p.nev || "").trim().split(/\s+/), be = new TextEncoder();
    var L = ["BEGIN:VCARD", "VERSION:3.0", "N;CHARSET=UTF-8:" + x(n[0]) + ";" + x(n.slice(1).join(" ")) + ";;;", "FN;CHARSET=UTF-8:" + x(p.nev), "ORG:OVB"];
    if (p.tel) L.push("TEL;TYPE=CELL,VOICE:" + p.tel); if (p.e) L.push("EMAIL;TYPE=INTERNET:" + x(p.e)); if (p.kartya) L.push("URL:" + p.kartya);
    if (k) L.push("PHOTO;ENCODING=b;TYPE=JPEG:" + k.split(",")[1]); L.push("END:VCARD", "");
    return L.map(function (s) {   // sortörés 75 bájtonként, betű közepén soha
      var o = "", h = 0; if (s.length < 60) return s;
      Array.from(s).forEach(function (c) { var b = be.encode(c).length; if (h + b > 74) { o += "\r\n "; h = 1; } o += c; h += b; }); return o;
    }).join("\r\n");
  }
  function vcardLe(p) {
    return nagy(p.e).then(function (k) {
      var a = el("a"), u = URL.createObjectURL(new Blob([vcard(p, k)], { type: "text/vcard;charset=utf-8" }));
      a.href = u; a.download = sima(p.nev).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".vcf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    });
  }

  /* ---- QR-kód helyben, külső szolgáltatás nélkül (ISO 18004, bájt mód, M hibajavítás) → a modulok igaz/hamis rácsa ---- */
  function qrRacs(szoveg) {
    var B = Array.from(new TextEncoder().encode(szoveg)), v, i, j;
    var EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
    var BL = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
    function nyers(v) { var r = (16 * v + 128) * v + 64; if (v > 1) { var a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v > 6) r -= 36; } return r >> 3; }
    for (v = 1; v <= 40; v++) if ((nyers(v) - EC[v] * BL[v]) * 8 >= 4 + (v < 10 ? 8 : 16) + B.length * 8) break;
    if (v > 40) return null;
    var bit = [], tesz = function (x, n) { for (var k = n - 1; k >= 0; k--) bit.push(x >>> k & 1); }, cap = (nyers(v) - EC[v] * BL[v]) * 8;
    tesz(4, 4); tesz(B.length, v < 10 ? 8 : 16); B.forEach(function (b) { tesz(b, 8); }); tesz(0, Math.min(4, cap - bit.length)); while (bit.length % 8) bit.push(0);
    for (i = 0; bit.length < cap; i ^= 1) tesz(i ? 17 : 236, 8);
    var D = []; for (i = 0; i < bit.length; i += 8) D.push(parseInt(bit.slice(i, i + 8).join(""), 2));
    function szor(x, y) { var z = 0; for (var k = 7; k >= 0; k--) { z = z << 1 ^ (z >>> 7) * 285; z ^= (y >>> k & 1) * x; } return z; }
    var gen = [], n = EC[v], r = 1; for (i = 0; i < n - 1; i++) gen.push(0); gen.push(1);
    for (i = 0; i < n; i++) { for (j = 0; j < n; j++) { gen[j] = szor(gen[j], r); if (j + 1 < n) gen[j] ^= gen[j + 1]; } r = szor(r, 2); }
    var osz = nyers(v), nb = BL[v], rov = nb - osz % nb, rh = Math.floor(osz / nb), blk = [], p = 0;
    for (i = 0; i < nb; i++) {
      var d = D.slice(p, p += rh - n + (i < rov ? 0 : 1)), m = gen.map(function () { return 0; });
      d.forEach(function (b) { var f = b ^ m.shift(); m.push(0); gen.forEach(function (g, k) { m[k] ^= szor(g, f); }); });
      if (i < rov) d.push(-1); blk.push(d.concat(m));
    }
    var W = []; for (i = 0; i < blk[0].length; i++) blk.forEach(function (b) { if (b[i] >= 0) W.push(b[i]); });
    var S = v * 4 + 17, M = [], F = []; for (i = 0; i < S; i++) { M.push(new Array(S).fill(false)); F.push(new Array(S).fill(false)); }
    function be(x, y, t) { if (x >= 0 && y >= 0 && x < S && y < S) { M[y][x] = !!t; F[y][x] = true; } }
    for (i = 0; i < S; i++) { be(6, i, i % 2 === 0); be(i, 6, i % 2 === 0); }
    [[3, 3], [S - 4, 3], [3, S - 4]].forEach(function (c) { for (var y = -4; y <= 4; y++) for (var x = -4; x <= 4; x++) { var t = Math.max(Math.abs(x), Math.abs(y)); be(c[0] + x, c[1] + y, t !== 2 && t !== 4); } });
    if (v > 1) {
      var na = Math.floor(v / 7) + 2, lep = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2, A = [6]; for (i = 0; i < na - 1; i++) A.splice(1, 0, S - 7 - i * lep);
      A.forEach(function (ax, a) { A.forEach(function (ay, b) { if ((a === 0 && (b === 0 || b === na - 1)) || (a === na - 1 && b === 0)) return; for (var y = -2; y <= 2; y++) for (var x = -2; x <= 2; x++) be(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }); });
    }
    function forma(k) {   // M szint = 0
      var x = k, r = x, q; for (q = 0; q < 10; q++) r = r << 1 ^ (r >>> 9) * 1335; var b = (x << 10 | r) ^ 21522, g = function (q) { return b >>> q & 1; };
      for (q = 0; q <= 5; q++) be(8, q, g(q)); be(8, 7, g(6)); be(8, 8, g(7)); be(7, 8, g(8)); for (q = 9; q < 15; q++) be(14 - q, 8, g(q));
      for (q = 0; q < 8; q++) be(S - 1 - q, 8, g(q)); for (q = 8; q < 15; q++) be(8, S - 15 + q, g(q)); be(8, S - 8, 1);
    }
    forma(0);
    if (v >= 7) { var rr = v; for (i = 0; i < 12; i++) rr = rr << 1 ^ (rr >>> 11) * 7973; var vb = v << 12 | rr; for (i = 0; i < 18; i++) { var t = vb >>> i & 1, a = S - 11 + i % 3, b = Math.floor(i / 3); be(a, b, t); be(b, a, t); } }
    var q = 0; for (var jobb = S - 1; jobb >= 1; jobb -= 2) { if (jobb === 6) jobb = 5; for (var f = 0; f < S; f++) for (j = 0; j < 2; j++) { var x = jobb - j, y = (jobb + 1 & 2) === 0 ? S - 1 - f : f; if (!F[y][x] && q < W.length * 8) { M[y][x] = !!(W[q >>> 3] >>> (7 - (q & 7)) & 1); q++; } } }
    var MASZK = [function (x, y) { return (x + y) % 2; }, function (x, y) { return y % 2; }, function (x) { return x % 3; }, function (x, y) { return (x + y) % 3; }, function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2; }, function (x, y) { return x * y % 2 + x * y % 3; }, function (x, y) { return (x * y % 2 + x * y % 3) % 2; }, function (x, y) { return ((x + y) % 2 + x * y % 3) % 2; }];
    function maszk(k) { for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) if (!F[y][x] && !MASZK[k](x, y)) M[y][x] = !M[y][x]; }
    function bunti() {
      var o = 0, sot = 0, x, y;
      [0, 1].forEach(function (fv) { for (y = 0; y < S; y++) { var s = ""; for (x = 0; x < S; x++) s += (fv ? M[x][y] : M[y][x]) ? "1" : "0"; (s.match(/0{5,}|1{5,}/g) || []).forEach(function (z) { o += z.length - 2; }); var k = "0000" + s + "0000"; for (x = 0; x + 11 <= k.length; x++) { var w = k.substr(x, 11); if (w === "10111010000" || w === "00001011101") o += 40; } } });
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) { if (M[y][x]) sot++; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) o += 3; }
      return o + Math.floor(Math.abs(sot * 20 - S * S * 10) / (S * S)) * 10;
    }
    var jo = 0, min = 1e9; for (i = 0; i < 8; i++) { maszk(i); forma(i); var bu = bunti(); if (bu < min) { min = bu; jo = i; } maszk(i); }
    maszk(jo); forma(jo); return M;
  }
  function qrKep(szoveg) {   // mindig fekete-fehér, 4 modul fehér szegéllyel, hogy sötét módban is olvasható legyen
    var M = qrRacs(szoveg); if (!M) return null;
    var n = M.length + 8, d = ""; M.forEach(function (s, y) { s.forEach(function (t, x) { if (t) d += "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z"; }); });
    var h = el("div", "csk-qrk"); h.innerHTML = '<svg viewBox="0 0 ' + n + " " + n + '" role="img" aria-label="QR-kód a digitális névjegykártyához" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h' + n + "v" + n + "H0z\"/><path fill=\"#000\" d=\"" + d + '"/></svg>'; return h;
  }

  /* ---- ablakok ---- */
  function css() {
    if (document.getElementById("csk-prof-css")) return;
    var s = el("style"); s.id = "csk-prof-css";
    s.textContent = "dialog.csk-pd{width:min(420px,calc(100vw - 24px));max-width:none;box-sizing:border-box}.csk-pd .pdx{position:absolute;top:6px;right:6px;width:44px;height:44px;min-height:44px;padding:0;border:0;background:none;color:var(--muted);font-size:1.7rem;font-weight:400;line-height:1;z-index:1}" +
      ".csk-pd .dlg{padding:26px 24px 22px}.csk-pf{display:grid;grid-template-columns:96px minmax(0,1fr);gap:4px 18px;align-items:center;margin:0 32px 0 0}:root .csk-pd .csk-pf .csk-av{width:96px;height:96px;font-size:2.1rem;border-radius:2px}.csk-pf h2{margin:0;font-size:1.75rem;line-height:1.1;overflow-wrap:anywhere}.csk-pf p{margin:5px 0 0;color:var(--muted);font-size:.9rem;line-height:1.45;overflow-wrap:anywhere}" +
      ".csk-pg{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:22px 0 0}.csk-pg>*{min-width:0;padding:10px 12px;white-space:normal;line-height:1.2}.csk-pg>.egesz{grid-column:1/-1}.csk-pn{margin:18px 0 0;color:var(--muted);font-size:.9rem;line-height:1.5}" +
      ".csk-qrk{background:#fff;border:1px solid var(--line);line-height:0}.csk-qrk svg{display:block;width:100%;height:auto}dialog.csk-qd{width:min(480px,calc(100vw - 24px),calc(100dvh - 190px))}.csk-qd h2{margin:0 36px 14px 0;font-size:1.75rem;line-height:1.1;overflow-wrap:anywhere}.csk-qd p{margin:12px 0 0;max-width:none;color:var(--muted);font-size:.86rem;line-height:1.45;overflow-wrap:anywhere;text-align:center}";
    document.head.appendChild(s);
  }
  function ablak(cls, cimke) {
    css(); var d = el("dialog", "csk-pd " + cls), b = el("div", "dlg"), x = gomb("×", "pdx", function () { d.close(); }); x.setAttribute("aria-label", "Bezárás"); d.setAttribute("aria-label", cimke);
    d.append(x, b); d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); d.addEventListener("close", function () { d.remove(); }); document.body.appendChild(d);
    d.nyit = function () {
      d.showModal(); if (self === top) return;
      try { var r = window.frameElement.getBoundingClientRect(), t = Math.max(12, 72 - r.top); d.style.margin = Math.min(t, Math.max(12, document.documentElement.clientHeight - d.offsetHeight - 12)) + "px auto auto"; } catch (e) {}   // beágyazva a keret a tartalom magasságú: a látható részre tesszük
    };
    d.lap = b; return d;
  }
  function qr(cim, url) {
    var d = ablak("csk-qd", "QR-kód: " + cim), k = qrKep(url);
    d.lap.appendChild(el("h2", "", cim)); if (k) d.lap.appendChild(k); d.lap.appendChild(el("p", "", k ? "Olvasd be a telefonod kamerájával." : "Ez a cím túl hosszú egy QR-kódhoz.")); d.nyit();
  }
  /* A gombok (hívás, névjegykártya, QR-kód, telefonkönyv): az ablakban, az adatlapon és a Profilom oldalon ugyanaz */
  function gombok(p, mind) {   // mind: a hiányzó adat gombja is ott van, letiltva (a Profilom oldalon mentéskor így semmi nem mozdul)
    css(); var g = el("div", "csk-pg"), a, le = function (x, c) { var b = gomb(x, c); b.disabled = true; g.appendChild(b); };
    if (p.tel) { a = el("a", "btn pri", "Hívás"); a.href = "tel:" + p.tel; a.setAttribute("aria-label", "Hívás: " + telSzep(p.tel)); g.appendChild(a); } else if (mind) le("Hívás", "pri");
    if (p.kartya) { a = el("a", "btn", "Névjegykártya"); a.href = p.kartya; a.target = "_blank"; a.rel = "noopener noreferrer"; g.appendChild(a); g.appendChild(gomb("QR-kód", "", function () { qr(p.nev, p.kartya); })); } else if (mind) { le("Névjegykártya", ""); le("QR-kód", ""); }
    if (g.children.length % 2) g.firstChild.classList.add("egesz");
    var v = gomb("Mentés a telefonkönyvbe", "egesz", function () { v.disabled = true; vcardLe(p).then(function () { v.disabled = false; }, function () { v.disabled = false; }); }); g.appendChild(v);
    return g;
  }
  function nevjegy(e) {
    var p = P[e]; if (!p) return; var d = ablak("csk-nd", "Elérhetőség: " + p.nev), f = el("div", "csk-pf"), n = el("div"), a = av(p, p.nev);
    n.appendChild(el("h2", "", p.nev)); if (p.tel) n.appendChild(el("p", "", telSzep(p.tel))); n.appendChild(el("p", "", p.e)); f.append(a, n); d.lap.append(f, gombok(p));
    if (!p.tel) d.lap.appendChild(el("p", "csk-pn", "Még nem adta meg a telefonszámát."));
    d.nyit(); nagy(e).then(function (k) { if (k && d.isConnected) avKep(a, k); });
  }

  /* ---- születésnap ---- */
  function maiNap() { var s = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); return { ev: +s.slice(0, 4), n: s.slice(5) }; }
  function szulinaposok() {   // február 29.: nem szökőévben február 28-án
    var m = maiNap(), szoko = m.ev % 4 === 0 && (m.ev % 100 !== 0 || m.ev % 400 === 0);
    return Object.keys(P).map(function (e) { return P[e]; }).filter(function (p) { return p.szul && !p.inaktiv && p.nev && (p.szul === m.n || (p.szul === "02-29" && !szoko && m.n === "02-28")); }).sort(function (a, b) { return a.nev.localeCompare(b.nev, "hu"); });
  }
  function hianyzik(p) { p = p || {}; return [["tel", "telefonszám"], ["kis", "kép"], ["kartya", "névjegykártya"], ["szul", "születésnap"]].filter(function (x) { return !p[x[0]]; }).map(function (x) { return x[1]; }); }

  /* ---- Főoldal: egyszeri emlékeztető a hiányzó adatokra. Csak akkor jelenik meg, ha más sáv nincs kint; bezárás vagy megnyitás után többé nem jön (a profilban is megjegyezzük). ---- */
  function emlek() {
    var c = C(), p = P[c.user] || {}, h = hianyzik(p); if (HIBA || !h.length || p.szolt || ls.g("csk_prof_szolt") === c.user) return;
    if (document.querySelector("#csk-push-nudge,#csk-pwa,#csk-push,#csk-grat,dialog[open],#csk-prof-nudge")) return;
    var n = el("div"); n.id = "csk-prof-nudge"; n.setAttribute("role", "status"); n.appendChild(el("span", "", "Hiányzik a profilodból: " + h.join(", ") + "."));
    var a = el("a", "", "Kitöltöm"), x = gomb("×", "x", vege); a.href = "profilom.html"; a.addEventListener("click", vege); x.setAttribute("aria-label", "Ne emlékeztess"); n.append(a, x); document.body.appendChild(n);
    function vege() { ls.s("csk_prof_szolt", c.user); n.remove(); ment({ szolt: true }).catch(function () {}); }
  }

  var API = window.CSKP = {
    ready: null, kesz: function () { return KESZ; }, hiba: function () { return HIBA; }, mind: function () { return P; }, egy: function (e) { return P[String(e || "").toLowerCase()] || null; }, en: function () { var c = C(); return c && c.user ? P[c.user] || null : null; },
    nevre: function (n) { var k = sima(n), t = Object.keys(P).filter(function (e) { return !P[e].inaktiv && sima(P[e].nev) === k; }); return t.length === 1 ? P[t[0]] : null; },   // két azonos név: inkább senki
    frissit: function () { return szinkron(true); }, ment: ment, kepMent: kepMent, kepTorol: kepTorol, nagy: nagy, torolGep: torolGep,
    torolProfil: function (e) { var c = C(), b = c.Fs.writeBatch(c.db); b.delete(ut("profil", e)); b.delete(ut("profil_kep", e)); b.delete(ut("profil_ag", e)); b.delete(ut("kgfb_link", e)); return b.commit().then(function () { delete P[e]; elment(c.user); kepSzur(); }); }, mutatok: mutatok, linknev: linknev, kgfbLink: kgfbLink,
    tel: tel, telSzep: telSzep, link: link, szul: szul, szulSzep: szulSzep, NAPOK: NAPOK, HO: HO, av: av, avKep: avKep, vcard: vcard, vcardLe: vcardLe, qr: qr, qrKep: qrKep, qrRacs: qrRacs, gombok: gombok, nevjegy: nevjegy, szulinaposok: szulinaposok, hianyzik: hianyzik
  };
  API.ready = new Promise(function (kesz) {
    (function varj(n) {
      var c = C();
      if (!c || !c.ready) { if (n < 200) setTimeout(function () { varj(n + 1); }, 60); else kesz(); return; }
      Promise.resolve(c.ready).then(function () {
        if (c.user && c.Fs) return szinkron(location.pathname.indexOf("profilom") > -1).then(function () { if (self === top && /(^\/|index\.html)$/.test(location.pathname)) setTimeout(emlek, 6000); });
        if (c.auth && !c.auth.currentUser) return torolGep();   // kijelentkezve: a csapat adatai nem maradnak a gépen (hálózati hibánál igen)
      }).then(kesz, kesz);
    })(0);
  });
})();
