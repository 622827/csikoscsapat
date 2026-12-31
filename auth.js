/* Google-belépés + fehérlista + szintek (Firebase Auth + Firestore users/config) */
const V = "https://www.gstatic.com/firebasejs/10.14.1/";
const ADMIN = "csikos.mate.ovb@gmail.com";
const VAULT2 = "ae3b731831cc219046826fcac455b7dc3c4bee4c7f5c02d90c0719aa05d7a2dd";   // a második Vault-felhasználó címének SHA-256 lenyomata (cím nem kerülhet a kódba)
const sha = async t => { try { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), b => b.toString(16).padStart(2, "0")).join(""); } catch (e) { return ""; } };
const ROLES = { bl: "BL", gts: "GST", vezetojelolt: "Vezetőjelölt", reprezentans: "Reprezentáns", gyakornok: "Gyakornok", asszisztens: "Asszisztens" };
const MODULES = { 1: "Modul I", 2: "Modul II", 3: "Modul III" };
const CSK = window.CSK = { ROLES, MODULES, ADMIN, user: null, role: null, modul: 0, asszisztens: false, isAdmin: false, tags: [], name: "", denied: "", ready: null };
const top_ = self === top;
const page = (location.pathname.split("/").pop() || "index.html");
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

CSK.ready = (async function () {
  const [A, Au, Fs] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
  const cfg = await fetch("firebase-config.json").then(r => r.json());
  const app = A.getApps().length ? A.getApp() : A.initializeApp(cfg);
  const auth = Au.getAuth(app), db = Fs.getFirestore(app);
  Object.assign(CSK, { Au, Fs, auth, db, app });
  // Telepített appban (kezdőképernyő) a felugró ablak eredménye elvész: ott ugyanabban az ablakban, a belepes.html-en át megy a belépés
  const app_ = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  CSK.signIn = () => {
    if (!app_) return Au.signInWithPopup(auth, new Au.GoogleAuthProvider());
    let w = window; try { if (top.location.origin === location.origin) w = top; } catch (e) {}
    w.location.href = "/belepes.html?vissza=" + encodeURIComponent(w.location.pathname + w.location.search + w.location.hash);
    return new Promise(() => {});   // az oldal elnavigál
  };
  CSK.signOut = () => Au.signOut(auth);

  let acc = {};
  try {
    const sm = await Fs.getDoc(Fs.doc(db, "config", "sitemap"));
    if (sm.exists() && sm.data().json) { const m = JSON.parse(sm.data().json); (m.items || []).forEach(it => { if (it.href && it.href.indexOf("#") < 0) acc[it.href] = it.access || "public"; }); }
    else { const s = await Fs.getDoc(Fs.doc(db, "config", "access")); if (s.exists()) acc = s.data().pages || {}; }
  } catch (e) { acc = JSON.parse(ls.get("csk_acc") || "{}"); }
  CSK.access = acc; ls.set("csk_acc", JSON.stringify(acc));

  await new Promise(res => Au.onAuthStateChanged(auth, async u => {
    CSK.user = null; CSK.role = null; CSK.name = ""; CSK.modul = 0; CSK.asszisztens = false; CSK.isAdmin = false; CSK.vault = false; CSK.tags = [];
    if (u && u.email) {
      const em = u.email.toLowerCase();
      let d = null;
      try { const s = await Fs.getDoc(Fs.doc(db, "users", em)); if (s.exists()) d = s.data(); } catch (e) {}
      // Egy e-mail-címhez több pozíció tartozhat: a fő pozíció a dokumentum gyökerében, a többi az extra listában
      const ents = [];
      if (d && ROLES[d.role]) ents.push({ role: d.role, modul: d.modul, admin: d.admin === true });
      (d && Array.isArray(d.extra) ? d.extra : []).forEach(x => { if (x && ROLES[x.role]) ents.push({ role: x.role, modul: x.modul, admin: x.admin === true }); });
      if (em === ADMIN && !ents.length) ents.push({ role: "bl", modul: 0, admin: true });
      if (d && d.inaktiv === true && em !== ADMIN) { CSK.inactive = em; await Au.signOut(auth); }
      else if (ents.length) {
        const RANK = ["bl", "gts", "vezetojelolt", "reprezentans", "gyakornok", "asszisztens"], rk = x => { const i = RANK.indexOf(x.role); return i < 0 ? RANK.length : i; };
        ents.sort((a, b) => rk(a) - rk(b));
        const isM = r => r === "vezetojelolt" || r === "reprezentans", ms = [];
        ents.forEach(x => { if (isM(x.role) && MODULES[x.modul]) ms.push(+x.modul); });
        CSK.user = em; CSK.role = ents[0].role; CSK.name = (d && d.name) || u.displayName || (em === ADMIN ? "Csikós Máté" : em);
        CSK.modul = ms.length ? Math.max.apply(null, ms) : 0; CSK.modulok = ms;
        CSK.isAdmin = em === ADMIN || ents.some(x => x.admin);
        CSK.asszisztens = !!(d && d.asszisztens) || ents.some(x => x.role === "asszisztens");
        CSK.szerepek = ents.map(x => x.role);
        CSK.vault = em === ADMIN || (await sha(em)) === VAULT2;
      }
      else {   // nincs a listán: a kiléptetés előtt eltesszük az azonosító tokent, hogy regisztrációs igényt küldhessen
        CSK.denied = em; CSK.deniedName = u.displayName || "";
        try { CSK.deniedToken = await u.getIdToken(); } catch (e) { CSK.deniedToken = ""; }
        await Au.signOut(auth);
      }
    }
    if (CSK.role && ["bl", "gts"].indexOf(CSK.role) > -1) CSK.asszisztens = true;   // GST-től felfelé automatikus az asszisztensi jogosultság (a korábban mentett jelölés is érvényben marad)
    if (CSK.role) { const sz = CSK.szerepek || [CSK.role]; CSK.tags = (CSK.isAdmin ? ["admin"] : []).concat(sz.filter((r, i) => sz.indexOf(r) === i), (CSK.modulok || (CSK.modul ? [CSK.modul] : [])).filter((m, i, a2) => a2.indexOf(m) === i).map(m => "vj" + m), CSK.asszisztens && sz.indexOf("asszisztens") < 0 ? ["asszisztens"] : []); ls.set("csk_tags", JSON.stringify(CSK.tags)); } else ls.del("csk_tags");
    res();
  }));
  render();
  Au.onAuthStateChanged(auth, () => {});
  return CSK;
})().catch(e => { console.warn("auth", e); });

function allowed(rule, role) {
  if (!rule || rule === "public") return true;
  if (!role) return false;
  if (role === "admin" || CSK.isAdmin || rule === "any") return true;
  return Array.isArray(rule) && CSK.tags.some(t => rule.indexOf(t) >= 0);
}
CSK.allowed = allowed;

function css() {
  if (document.getElementById("csk-auth-css")) return;
  const s = document.createElement("style"); s.id = "csk-auth-css";
  s.textContent = `
  html.csk-prelock body > *:not(#csk-lock) { visibility: hidden !important; }
  .csk-u { margin-left: auto; flex: none; display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  @media (max-width: 640px) { .csk-u small { display: none; } }
  .csk-u button, #csk-lock button { font: inherit; font-weight: 700; cursor: pointer; border-radius: 999px; padding: 7px 14px; border: 1px solid currentColor; background: transparent; color: inherit; }
  .csk-u small { opacity: .75; font-weight: 600; }
  .csk-u .csk-me { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 44px; color: inherit; text-decoration: none; }
  .csk-av { position: relative; flex: none; display: inline-grid; place-items: center; width: 36px; height: 36px; box-sizing: border-box; overflow: hidden; border-radius: 50%; border: 1px solid currentColor; font-weight: 700; font-size: 13px; line-height: 1; }
  @supports (width: 1cqw) { .csk-av { container-type: size; } .csk-av > span { font-size: 39cqw; } .csk-av[data-n="3"] > span { font-size: 36cqw; } .csk-av[data-n="4"] > span { font-size: 32cqw; } .csk-av[data-n="5"] > span { font-size: 27cqw; } .csk-av[data-n="6"] > span { font-size: 23cqw; } }   /* a monogram mindig belefér a körbe, bármekkora */
  .csk-av img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .csk-u .csk-vault { display: inline-grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; border: 1px solid currentColor; color: inherit; text-decoration: none; transition: background .2s, color .2s, transform .15s; }
  .csk-u .csk-vault:hover { background: #ff99cc; border-color: #ff99cc; color: #001f3d; transform: translateY(-1px); }
  .csk-u .csk-b { background: #003b95; border-color: #003b95; color: #fff; }
  #csk-lock { position: fixed; inset: 0; z-index: 99999; background: #001f3d; color: #fff; display: grid; place-items: center; padding: 20px; font-family: "Instrument Sans", system-ui, sans-serif; }
  #csk-lock .box { max-width: 420px; text-align: center; background: #003366; border: 3px solid #00305a; border-radius: 18px; padding: 28px 24px; }
  #csk-lock h2 { margin: 0 0 10px; font-size: 1.5rem; } #csk-lock p { margin: 0 0 18px; color: #99bbdd; line-height: 1.45; }
  #csk-lock button { background: #ff99cc; color: #001f3d; border-color: #ff99cc; padding: 12px 22px; font-size: 1rem; }
  #csk-lock a { display: block; margin-top: 14px; color: #99bbdd; font-size: .9rem; }
  #csk-toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: #c8102e; color: #fff; padding: 12px 18px; border-radius: 10px; z-index: 99998; font-weight: 600; max-width: 90vw; }`;
  document.head.appendChild(s);
}

function render() {
  document.documentElement.classList.remove("csk-prelock");
  if (!top_) return;
  css();
  const inn = document.querySelector(".topnav .in");
  if (inn && !inn.querySelector(".csk-u")) {
    const li = document.createElement("div"); li.className = "csk-u"; inn.appendChild(li);
  }
  const li = document.querySelector(".csk-u");
  if (li) {
    li.textContent = "";
    if (CSK.role) {
      const sp = document.createElement("span"); sp.innerHTML = ""; const n = document.createElement("small"); n.textContent = (CSK.name.split(" ")[0] || CSK.user) + " · " + ROLES[CSK.role] + (CSK.modul ? " (" + MODULES[CSK.modul] + ")" : "") + (CSK.asszisztens && CSK.role !== "asszisztens" && CSK.role !== "bl" && CSK.role !== "gts" ? " + Asszisztens" : "") + (CSK.isAdmin ? " + Admin" : "");
      const b = document.createElement("button"); b.type = "button"; b.className = "csk-out"; b.setAttribute("aria-label", "Kilépés"); b.title = "Kilépés"; b.textContent = "Kilépés"; b.onclick = () => CSK.signOut().then(() => location.reload());
      const me = document.createElement("a"), av = document.createElement("span"), kb = document.createElement("span");   // név és kis kép: a Profilom oldalra visz (telefonon csak a kép látszik)
      me.href = "profilom.html"; me.className = "csk-me"; me.title = "Profilom"; me.setAttribute("aria-label", "Profilom: " + CSK.name); if (page === "profilom.html") me.setAttribute("aria-current", "page");
      av.className = "csk-av"; av.setAttribute("aria-hidden", "true"); kb.textContent = CSK.name.split(/[\s-]+/).filter(function (w) { return w && !/^(dr|ifj|id|özv)\.?$/i.test(w); }).slice(0, 2).map(function (w) { var m = /^(dzs|cs|dz|gy|ly|ny|sz|ty|zs)/i.exec(w); return m ? m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase() : Array.from(w)[0].toUpperCase(); }).join(""); av.dataset.n = kb.textContent.length; av.appendChild(kb);
      try { const t = JSON.parse(ls.get("csk_prof_en") || "null"); if (t && t.e === CSK.user && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(t.kis)) { const i = new Image(); i.alt = ""; i.src = t.kis; av.appendChild(i); } } catch (e) {}   // a gépen tárolt kép (profil.js frissíti): nincs külön kérés
      me.append(av, n); li.appendChild(me);
      if (CSK.vault) {   /* Vault: csak a tulajdonos és a második Vault-felhasználó látja */
        const v = document.createElement("a"); v.href = "vault.html"; v.className = "csk-vault"; v.title = "Vault"; v.setAttribute("aria-label", "Vault");
        v.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="16" rx="2.5"/><circle cx="12" cy="11" r="4"/><path d="M12 7v1.2M12 13.8V15M8 11h1.2M14.8 11H16"/><path d="M6 19v2M18 19v2"/></svg>';
        li.appendChild(v);
      }
      if ((CSK.role === "bl" || CSK.role === "gts") && !CSK.isAdmin) {   /* GST-től felfelé: a saját ág kezelése */
        const t = document.createElement("a"); t.href = "felhasznalok-szerk.html"; t.className = "csk-vault csk-team"; t.title = "Csapatom: munkatársak felvétele és kezelése"; t.setAttribute("aria-label", "Csapatom");
        t.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14c2.6 0 4.5 1.8 4.5 4.5"/></svg>';
        li.appendChild(t);
      }
      li.appendChild(b);
    } else {
      const b = document.createElement("button"); b.type = "button"; b.className = "csk-b"; b.textContent = "Belépés"; b.onclick = () => CSK.signIn().then(() => location.reload()).catch(e => toast("A belépés nem sikerült: " + (e && e.code || e)));
      li.appendChild(b);
    }
  }
  if (CSK.denied && !document.getElementById("cskf-lock")) regModal();
  if (CSK.inactive) toast("Ez a fiók (" + CSK.inactive + ") inaktív, ezért nem lehet vele belépni. Szólj a vezetődnek.");
  const old = document.getElementById("csk-lock"); if (old) old.remove();
  const rule = (CSK.access || {})[page];
  if (!allowed(rule, CSK.role)) lock(!CSK.role);
}

function toast(t) {
  const d = document.createElement("div"); d.id = "csk-toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 9000);
}
function lock(needLogin) {
  const d = document.createElement("div"); d.id = "csk-lock";
  const box = document.createElement("div"); box.className = "box";
  box.innerHTML = "<h2></h2><p></p>";
  box.querySelector("h2").textContent = needLogin ? "Belépés szükséges" : "Ehhez az oldalhoz nincs jogosultságod";
  box.querySelector("p").textContent = needLogin ? "Lépj be a Google-fiókoddal. Csak a listán szereplő munkatársak léphetnek be. Ha még nem vagy a listán, a belépés után regisztrációs igényt küldhetsz." : "A te pozíciód (" + ROLES[CSK.role] + (CSK.modul ? ", " + MODULES[CSK.modul] : "") + (CSK.asszisztens && CSK.role !== "asszisztens" ? ", asszisztens" : "") + ") ehhez az oldalhoz nem ad hozzáférést.";
  if (needLogin) { const pn = document.createElement("p"); pn.style.cssText = "font-size:.78rem;margin:0 0 14px"; pn.textContent = "Adatvédelem: az oldal használatát (megnyitott oldalak, eltöltött idő, eszköz, hibák) az oldal fejlesztése érdekében mérjük."; box.appendChild(pn); }
  if (needLogin) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Belépés Google-fiókkal"; b.onclick = () => CSK.signIn().then(() => location.reload()).catch(e => toast("A belépés nem sikerült: " + (e && e.code || e))); box.appendChild(b); }
  const a = document.createElement("a"); a.href = "index.html"; a.textContent = "← Vissza a főoldalra"; if (page !== "index.html") box.appendChild(a);
  d.appendChild(box); document.body.appendChild(d);
}

/* ===== Regisztrációs igény: aki Google-lel belépett, de nincs a listán, elküldheti Máténak (e-mail, a háttér ellenőrzi a fiókot) ===== */
const REG_API = "https://script.google.com/macros/s/AKfycbyeBUhK2P5wGl9YbQKG_MSewVomcXoqL9mxP5NioW91kUEsMH8VSV165YuIUqV0C3nU/exec";
function regCss() {
  if (document.getElementById("csk-reg-css")) return;
  const s = document.createElement("style"); s.id = "csk-reg-css";
  s.textContent = `
  .csk-reg { text-align: left; margin-top: 16px; display: grid; gap: 10px; }
  .csk-reg label { display: grid; gap: 4px; font-size: .9rem; font-weight: 600; color: #cfe0f1; }
  .csk-reg input, .csk-reg select, .csk-reg textarea { font: inherit; font-size: 1rem; width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 2px solid #00305a; background: #001f3d; color: #fff; }
  .csk-reg textarea { min-height: 70px; resize: vertical; }
  .csk-reg input:focus, .csk-reg select:focus, .csk-reg textarea:focus { outline: 3px solid #ff99cc; outline-offset: 1px; }
  .csk-reg button { justify-self: center; margin-top: 4px; }
  .csk-reg .csk-reg-msg { text-align: center; min-height: 1.3em; font-size: .92rem; color: #ffb3cf; }
  .csk-reg .csk-reg-msg.ok { color: #9be7b4; }
  #csk-reg-ov { position: fixed; inset: 0; z-index: 100001; display: grid; place-items: center; padding: 16px; background: rgba(0,15,30,.82); font-family: "Instrument Sans", system-ui, -apple-system, sans-serif; color: #fff; overflow: auto; }
  #csk-reg-ov .box { position: relative; max-width: 440px; width: 100%; background: #003366; border: 3px solid #00305a; border-radius: 18px; padding: 24px 20px; text-align: center; }
  #csk-reg-ov h2 { margin: 0 0 8px; font-size: 1.35rem; } #csk-reg-ov p { margin: 0; color: #99bbdd; line-height: 1.45; }
  #csk-reg-ov .x { position: absolute; top: 8px; right: 10px; background: none; border: 0; color: #99bbdd; font-size: 1.5rem; cursor: pointer; padding: 4px 8px; }
  .csk-reg button, #csk-reg-ov .go { font: inherit; font-weight: 700; cursor: pointer; border-radius: 999px; padding: 11px 20px; border: 0; background: #ff99cc; color: #001f3d; transition: transform .15s, filter .15s; }
  .csk-reg button:hover { transform: translateY(-1px); filter: brightness(1.05); } .csk-reg button[disabled] { opacity: .6; cursor: wait; }`;
  document.head.appendChild(s);
}
/* A regisztrációs űrlapot a megadott dobozba teszi (az fb-auth.js belépő ablaka is ezt használja). */
CSK.regForm = function (box) {
  regCss();
  const f = document.createElement("form"); f.className = "csk-reg"; f.noValidate = true;
  const opts = [["", "Válaszd ki…"]].concat(Object.keys(ROLES).map(k => [k, ROLES[k]]), [["nemtudom", "Nem tudom / egyéb"]]);
  f.innerHTML = '<label>Teljes név<input name="nev" maxlength="80" autocomplete="name" required></label>' +
    '<label>Pozíció a csapatban<select name="poz"></select></label>' +
    '<label>Üzenet Máténak (nem kötelező)<textarea name="uzenet" maxlength="600" placeholder="Pl. ki a vezetőd, mióta vagy a csapatban"></textarea></label>' +
    '<button type="submit">Regisztrációs igény küldése</button><div class="csk-reg-msg" role="status" aria-live="polite"></div>';
  const sel = f.querySelector("select"); opts.forEach(o => { const e = document.createElement("option"); e.value = o[0]; e.textContent = o[1]; sel.appendChild(e); });
  f.nev.value = CSK.deniedName || "";
  const msg = f.querySelector(".csk-reg-msg"), btn = f.querySelector("button");
  let sent = false; try { sent = sessionStorage.getItem("csk_reg_sent") === CSK.denied; } catch (e) {}
  if (sent) { msg.className = "csk-reg-msg ok"; msg.textContent = "Az igényedet már elküldted. Ha Máté felvett, ezzel a fiókkal be tudsz lépni."; btn.disabled = true; }
  f.addEventListener("submit", ev => {
    ev.preventDefault(); msg.className = "csk-reg-msg"; msg.textContent = "";
    const nev = f.nev.value.trim(), poz = sel.value;
    if (nev.length < 3) { msg.textContent = "Add meg a teljes neved."; f.nev.focus(); return; }
    if (!poz) { msg.textContent = "Válaszd ki a pozíciód."; sel.focus(); return; }
    if (!CSK.deniedToken) { msg.textContent = "Lépj be újra a Google-fiókoddal, utána küldd el."; return; }
    btn.disabled = true; btn.textContent = "Küldés…";
    fetch(REG_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ regigeny: 1, idToken: CSK.deniedToken, nev, poz, pozNev: sel.options[sel.selectedIndex].textContent, uzenet: f.uzenet.value.trim(), oldal: location.href }) })
      .then(r => r.json()).then(d => {
        if (d && d.ok) {
          msg.className = "csk-reg-msg ok"; msg.textContent = "Elküldtük! Máté e-mailt kapott. Ha felvett a listára, ezzel a fiókkal (" + CSK.denied + ") be tudsz lépni. A megerősítést e-mailben is megkapod.";
          btn.textContent = "Elküldve ✓"; try { sessionStorage.setItem("csk_reg_sent", CSK.denied); } catch (e) {}
          return;
        }
        throw new Error(d && d.error || "ismeretlen hiba");
      }).catch(e => { btn.disabled = false; btn.textContent = "Regisztrációs igény küldése"; msg.textContent = "Nem sikerült elküldeni: " + (e.message || e); });
  });
  box.appendChild(f);
  return f;
};
function regModal() {
  if (!top_ || document.getElementById("csk-reg-ov")) return;
  regCss();
  const o = document.createElement("div"); o.id = "csk-reg-ov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
  const box = document.createElement("div"); box.className = "box";
  box.innerHTML = '<button type="button" class="x" aria-label="Bezárás">×</button><h2>Még nem vagy a listán</h2><p></p>';
  box.querySelector("p").textContent = "Ezzel a Google-fiókkal (" + CSK.denied + ") még nem lehet belépni. Küldj regisztrációs igényt, és Máté felvesz.";
  box.querySelector(".x").onclick = () => o.remove();
  o.addEventListener("click", e => { if (e.target === o) o.remove(); });
  CSK.regForm(box); o.appendChild(box); document.body.appendChild(o);
  setTimeout(() => { const i = box.querySelector("input"); if (i) i.focus(); }, 60);
}

/* ===== Változásnapló: ki, mit, mikor módosított (Firestore naplo/, csak az admin olvassa) =====
   Használat az oldalakon: CSK.naplo("flotta", "Sor mentése: Kiss Anna", { tel: "…" }). Csak belépett csapattagnál ír. */
CSK.naplo = function (tipus, mit, adat) {
  try {
    if (!CSK.user || !CSK.Fs || !CSK.db) return;
    const Fs = CSK.Fs, r = adat == null ? "" : (typeof adat === "string" ? adat : JSON.stringify(adat));
    Fs.addDoc(Fs.collection(CSK.db, "naplo"), { at: Fs.serverTimestamp(), ki: CSK.user, nev: CSK.name || "", oldal: page,
      tipus: String(tipus || "").slice(0, 30), mit: String(mit || "").slice(0, 300), r: r.slice(0, 2000) }).catch(() => {});
  } catch (e) {}
};
