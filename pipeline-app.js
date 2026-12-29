/* Pipeline pilot – telefonos alkalmazás-nézet (≤760 px). A pipeline-pilot.html tölti be, ha kell; stílus: pipeline-app.css.
   Itt csak rajz és kezelés van: adat, mentés, jogosultság, visszavonás a pipeline-pilot.html-ben marad, az X objektumon át hívjuk.
   Képernyők: SCR[<fül>] = rajzoló függvény, a helye $("a-<fül>"). Új képernyő: vegyél fel egy SCR bejegyzést (a „df” és a „sp” most a gépi nézetet mutatja).
   Módosítás után a ?v= számot a pipeline-pilot.html-ben (a link, a modulepreload és az import) emelni kell. */
export default function createApp(X) {
  "use strict";
  const { $, esc, nf, num, plain, TABS, CUR, emo, cell } = X;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = ms => new Promise(r => setTimeout(r, calm() ? 0 : ms));
  const EASE = "cubic-bezier(.22,1,.36,1)", GO = { duration: 340, easing: EASE };
  const r2 = n => Math.round(n * 100) / 100;

  // ----- saját ikonkészlet: 24-es rács, 1,6 px vonal -----
  const ico = d => "<svg class='a-ic' viewBox='0 0 24 24' aria-hidden='true'>" + d + "</svg>";
  const LEAF = "<path class='fl' d='M5.2 8.6Q4.3 6 6.4 4.3Q7.5 6.9 5.2 8.6ZM4.9 12.8Q2.5 12.2 2.4 9.6Q4.9 10.3 4.9 12.8ZM6.4 16.6Q4.1 17.4 2.9 15.2Q5.3 14.4 6.4 16.6ZM9.4 19.5Q7.9 21.3 5.8 20.2Q7.3 18.4 9.4 19.5Z'/>";
  const IC = {
    ma: ico("<path class='fl' d='M7 17a5 5 0 0 1 10 0Z'/><path d='M3 17h18M12 5.5v2.6M5 10l1.9 1.9M19 10l-1.9 1.9M8.5 20.5h7'/>"),
    ugy: ico("<rect class='fl' x='3.4' y='4' width='4.6' height='16' rx='1.7'/><rect x='9.7' y='4' width='4.6' height='9.5' rx='1.7'/><rect x='16' y='4' width='4.6' height='12.5' rx='1.7'/>"),
    df: ico(LEAF + "<g transform='matrix(-1 0 0 1 24 0)'>" + LEAF + "</g>"),
    sp: ico("<rect x='3.4' y='7.6' width='17.2' height='12' rx='3'/><path d='M8.8 7.6V6.2a2.2 2.2 0 0 1 2.2-2.2h2a2.2 2.2 0 0 1 2.2 2.2v1.4M3.4 12.6h6.4M14.2 12.6h6.4'/><rect class='fl' x='9.8' y='11' width='4.4' height='3.4' rx='1.3'/>"),
    clock: ico("<circle cx='12' cy='12' r='8.5'/><path d='M12 7.4V12l3.1 2'/>"),
    pause: ico("<circle cx='12' cy='12' r='8.5'/><path d='M10 9v6M14 9v6'/>"),
    srch: ico("<circle cx='10.8' cy='10.8' r='6.3'/><path d='M15.6 15.6 20.5 20.5'/>"),
    menu: ico("<path d='M4 8.5h16M4 15.5h10'/>")
  };
  const AR = "<span class='a-ar' aria-hidden='true'>" + "<svg viewBox='0 0 18 16'><path d='M2.5 8h12.5M10.5 3.5 15 8l-4.5 4.5'/></svg>".repeat(2) + "</span>";
  const PEN = "<svg viewBox='0 0 200 8' preserveAspectRatio='none'><path vector-effect='non-scaling-stroke' d='M2 5.2C24 2.6 46 6.6 78 4.2S140 2.4 198 4.8'/></svg>";
  const PX = "<i class='a-px' aria-hidden='true'></i>";

  // ----- oszlopok: az stRank szerint; ami abba nem fér bele (üres, elállt, ismeretlen), az „Egyéb” -----
  const COL = [[0, "EL igény", "EL"], [1, "TA igény", "TA"], [1.5, "SZE igény", "SZE"], [2, "Ügyintézés alatt", "Ügyint."], [3, "Szerződés kész", "Kész"], [4, "100% Leadva💰", "Leadva"], [5, "Elszámolt🍻", "Elsz."], [null, "Egyéb", "Egyéb"]];
  const CF = ["el", "ta", "sze", "ugy", "kesz", "lead", "elsz", ""];   // az oszlop színe = a folyamaté (data-f, --f-…)
  const EGY = 7, st = r => String(cell(r, "fo") || "").trim();
  const colOf = r => { const s = st(r); if (!s || X.isLost(s)) return EGY; const k = X.stRank(s), i = COL.findIndex(c => c[0] === k); return k === null || i < 0 ? EGY : i; };
  const pend = r => { const s = st(r); return !r.arch && !X.isDone(s) && !X.isLost(s); };   // még nem zárult le (az üres státusz is ide számít: ne vesszen el szem elől)
  const moOf = r => X.monthKey(cell(r, "ho")) || 0, esOf = r => { const n = num(cell(r, "es")); return n > 0 ? n : 0; };
  const HOR = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."];
  const moShort = ym => Math.floor(ym / 100) + ". " + (HOR[ym % 100 - 1] || ym % 100);
  const NAP = ["vasárnap", "hétfő", "kedd", "szerda", "csütörtök", "péntek", "szombat"];
  function dayTx(k) { const n = X.dayDiff(k); if (n < 2) return X.fmtDay(k); const [y, m, d] = String(k).split("-").map(Number); return n < 7 ? NAP[new Date(y, m - 1, d).getDay()] : HOR[m - 1] + " " + d + "."; }
  const key = r => r.tab + "/" + r.id, byKey = k => { const i = k.indexOf("/"); return X.findRow(k.slice(i + 1), k.slice(0, i)); };
  const many = () => X.selTabs().length > 1;
  const nameOf = r => String(cell(r, "ugyfel") || "").trim() || "(nincs ügyfélnév)";

  const S = { tab: "ma", tbl: false, col: null, open: "", month: String(CUR), lim: {}, spOnly: false };
  const app = { on: false, get month() { return S.month; }, set month(m) { S.month = m; if (m) X.DFM = +m; S.open = ""; S.col = null; S.lim = {}; }, get table() { return S.tab === "ugy" && S.tbl; }, get tab() { return S.tab; } };

  // ----- a váz -----
  const el = document.createElement("div"); el.id = "a-app"; el.className = "a-app"; el.setAttribute("data-nz", "-"); el.setAttribute("data-rv", "1");   // data-rv: az anim.js számlálói és beúszásai kihagyják
  el.innerHTML = "<div class='a-sat'></div><h1 class='a-sr'>Pipeline</h1>" +
    "<header class='a-top a-ui' id='a-top'><button type='button' class='a-who' id='a-who' data-nz='-'><span id='a-whoN'></span><i class='a-chev'></i></button>" +
    "<button type='button' class='a-mon' id='a-mon'><span><span id='a-monN'></span><span class='a-pen' id='a-monP'>" + PEN + "</span></span><i class='a-chev'></i></button>" +
    "<button type='button' class='a-ib' id='a-bs' aria-label='Keresés'>" + IC.srch + "</button><button type='button' class='a-ib' id='a-bm' aria-label='Menü'>" + IC.menu + "</button>" +
    "<div class='a-srch' id='a-srch' hidden><input id='a-q' type='search' enterkeyhint='search' autocomplete='off' placeholder='Ügyfél, termék, megjegyzés' aria-label='Keresés'><button type='button' id='a-qx'>Kész</button></div></header>" +
    "<div id='a-msg'></div>" +
    "<div class='a-scr' id='a-scr'><section class='a-s a-ui' id='a-ma' aria-label='Ma' hidden></section><section class='a-s a-ui' id='a-ugy' aria-label='Ügyek' hidden></section>" +
    "<section class='a-s' id='a-tbl' aria-label='Teljes táblázat' hidden><div class='a-ui a-th'><h2>Teljes táblázat</h2><button type='button' class='a-cap' id='a-back'>Oszlopok</button></div></section>" +
    "<section class='a-s' id='a-df' aria-label='Dicsőségfal' hidden></section><section class='a-s' id='a-sp' aria-label='Specialista' hidden></section></div>" +
    "<button type='button' class='a-veil' id='a-veil' aria-label='Bezárás' tabindex='-1'></button>" +
    "<nav class='a-tabs a-ui' id='a-tabs' aria-label='Nézetek'>" + [["ma", "Ma"], ["ugy", "Ügyek"], ["+"], ["df", "Dicsőségfal"], ["sp", "Specialista"]].map(t => t[0] === "+"
      ? "<button type='button' class='a-add' id='a-add' aria-label='Új ügy'><b>" + PX + "</b></button>"
      : "<button type='button' data-t='" + t[0] + "' data-nz='" + t[1] + "'><span class='a-tic'>" + IC[t[0]] + "<b class='a-bdg' hidden></b></span>" + t[1] + "</button>").join("") + "</nav>";
  const DLG = ["dEdit", "dStat", "dHist", "dCfg"].map($);

  // ----- 1. kijelölés-ugrás: egyetlen arany vonal csúszik az új helyére -----
  function hop(c, fix) {
    if (!c || !c.offsetParent) return;
    const a = c.querySelector("[aria-pressed='true'],[aria-current='page']"); let ink = c.querySelector(":scope > .a-ink");
    if (!ink) { ink = document.createElement("i"); ink.className = "a-ink"; c.appendChild(ink); }
    ink.style.opacity = a ? "" : "0"; if (!a) return;
    const w = fix || a.offsetWidth, l = a.offsetLeft + (a.offsetWidth - w) / 2, o = ink._p; if (o && o.l === l && o.w === w) return;
    ink._p = { l, w }; ink.style.width = w + "px"; ink.style.transform = "translateX(" + l + "px)";
    if (o && !calm()) ink.animate([{ transform: "translateX(" + o.l + "px) scaleX(" + o.w / w + ")" }, { transform: "translateX(" + l + "px)" }], { duration: 360, easing: EASE });
  }
  // ----- 5. betűgördülés: csak ami tényleg megváltozott; utána sima szöveg marad -----
  function setT(e, t) {
    t = String(t); if (e._v === t) return; const first = e._v === undefined; e._v = t; clearTimeout(e._rt);
    if (first || calm() || !e.offsetParent) { e.textContent = t; return; }
    e.innerHTML = "<span class='a-roll'>" + [...t].map((c, i) => "<span style='--i:" + i + "'>" + esc(c) + "</span>").join("") + "</span>";
    e._rt = setTimeout(() => { e.textContent = t; }, 560 + 26 * t.length);
  }
  // ----- 6. nyílváltás -----
  function relay(b) { b.classList.remove("a-rel"); void b.offsetWidth; b.classList.add("a-rel"); return wait(260); }

  // ----- alsó lapok: a meglévő ablakok (dStat, dEdit…) a menüsor fölött -----
  const openD = () => DLG.find(d => d.open);
  function sheetState() { const d = openD(); $("a-veil").classList.toggle("on", !!d); $("a-tabs").classList.toggle("xs", !!d && !!d.querySelector("#q_u")); $("a-top").inert = $("a-scr").inert = !!d; }
  function show(d) { DLG.forEach(x => { if (x !== d && x.open) x.close(); }); const b = d.querySelector(".dlg"); if (b) b.scrollTop = 0; if (!d.open) d.show(); sheetState(); }
  const closeD = () => DLG.forEach(d => { if (d.open) d.close(); });
  DLG.forEach(d => d.addEventListener("close", () => { if (app.on) setTimeout(sheetState, 0); }));
  $("dStat").addEventListener("close", () => { $("dStat").classList.remove("a-own"); });
  /* saját választólap: sorok = [{ t, s (jobb oldali kis felirat), on, f, serif, cls, href }] */
  function sheet(title, small, rows, foot) {
    const b = $("bStat"); b.innerHTML = "<h2>" + esc(title) + (small ? "<small>" + esc(small) + "</small>" : "") + "</h2><div class='opts'></div>";
    const o = b.querySelector(".opts");
    rows.forEach(x => {
      if (x.head) { const h = document.createElement("div"); h.className = "a-grp"; h.textContent = x.head; o.appendChild(h); return; }
      const e = document.createElement(x.href ? "a" : "button"); if (x.href) e.href = x.href; else e.type = "button";
      e.className = "a-opt" + (x.serif ? " sf" : "") + (x.cls ? " " + x.cls : ""); if (!x.nz) e.setAttribute("data-nz", "-"); else e.setAttribute("data-nz", x.nz);
      e.innerHTML = "<b><span>" + esc(x.t) + (x.pen ? "<span class='a-pen'>" + PEN + "</span>" : "") + "</span></b>" + (x.s ? "<small>" + esc(x.s) + "</small>" : "");
      if (x.on) e.setAttribute("aria-current", "true");
      if (x.f) e.onclick = () => { if (!x.keep) $("dStat").close(); x.f(); };
      o.appendChild(e);
    });
    if (foot) b.appendChild(foot); show($("dStat")); return b;
  }
  // ----- 3. Mentve: a mentés gomb felirata pipára vált, utána zárul a lap -----
  async function saved(btn) {
    if (!btn) return; const t = btn.textContent;
    btn.innerHTML = "<span class='a-sv'><span>" + esc(t) + "</span><span><i class='a-ck'></i>Mentve</span></span>"; void btn.offsetWidth; btn.classList.add("a-sent"); await wait(620);
  }

  // ================= FELSŐ SÁV, MENÜSOR =================
  const spOn = () => !$("views").querySelector("[data-v=sp]").hidden;
  function top() {
    const fp = $("fp"), o = fp.options[fp.selectedIndex], own = S.spOnly || S.tab === "df" || S.tab === "sp", sw = !own && fp.options.length > 1;
    $("a-whoN").textContent = own || !o ? X.C.name || "Pipeline" : o.value ? TABS[o.value].nev : "Mindenki";
    $("a-who").disabled = !sw; $("a-who").querySelector(".a-chev").hidden = !sw; $("a-who").setAttribute("aria-label", "Kinek a lapja: " + $("a-whoN").textContent);
    const m = S.tab === "df" ? String(X.DFM) : S.month; $("a-monN").textContent = m ? moShort(+m) : "Minden hó"; $("a-monP").hidden = +m !== CUR; $("a-mon").setAttribute("aria-label", "Termelési hónap: " + (m ? X.moName(+m) : "minden hónap"));
    $("a-mon").hidden = S.spOnly || S.tab === "sp"; $("a-bs").hidden = S.spOnly;
    $("a-bm").classList.toggle("dot", fActive() > 0);
  }
  function badges() {
    if (!app.on) return;
    const T = $("a-tabs"), B = (t, n, cls) => { const b = T.querySelector("[data-t=" + t + "] .a-bdg"); b.className = "a-bdg" + (cls ? " " + cls : ""); b.hidden = !n; if (n) setT(b, n); };
    const L = S.spOnly ? [] : X.allRows(), td = L.filter(X.isTodo);
    B("ma", td.length, td.some(r => X.dayDiff(r.kd) < 0) ? "hot" : ""); B("ugy", L.filter(X.isOpen).length);
    let me = -1; if (!S.spOnly && X.PEOPLE) { const P = X.dfData(CUR).persons; if (P.length > 1) me = P.findIndex(p => p.email === X.ME && p.telj > 0); }
    B("df", me < 0 ? "" : X.roman(me + 1), "ro");
    B("sp", $("spcnt").hidden ? "" : $("spcnt").textContent, "hot");   // esedékes utókövetés (a lead rendszer jelzi, miután betöltött)
    ["ma", "ugy", "df"].forEach(t => { T.querySelector("[data-t=" + t + "]").hidden = S.spOnly; }); $("a-add").hidden = S.spOnly;
    T.querySelector("[data-t=sp]").hidden = !spOn(); T.hidden = S.spOnly; document.body.classList.toggle("a-notab", S.spOnly);
    T.querySelectorAll("[data-t]").forEach(b => { if (b.dataset.t === S.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    hop(T, 28);
  }
  function go(t) {
    commitOpen(); closeD(); S.tab = t;
    ["ma", "ugy", "tbl", "df", "sp"].forEach(x => { $("a-" + x).hidden = x !== (t === "ugy" && S.tbl ? "tbl" : t); });
    if (t === "df") X.DFM = S.month ? +S.month : CUR;
    X.setView(t === "df" || t === "sp" ? t : "ugy");
    if (app.table) X.render(); else render(); if (t === "ugy" && !S.tbl) scrollCol(false);
  }
  const q$ = id => el.querySelector("#" + id);
  q$("a-tabs").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "a-add") { const was = q$("a-tabs").classList.contains("xs"); closeD(); if (!was) quick(); return; }
    if (b.dataset.t === "ugy" && S.tab === "ugy") S.tbl = false;
    go(b.dataset.t);
  });
  q$("a-veil").onclick = closeD;
  document.addEventListener("keydown", e => { if (app.on && e.key === "Escape" && openD()) closeD(); });
  q$("a-who").onclick = () => {
    const fp = $("fp"), cnt = t => Object.values(X.ROWS[t] || {}).filter(X.isOpen).length, all = [...fp.options].map(o => ({ v: o.value, t: o.value ? o.textContent : "Mindenki", n: o.value ? cnt(o.value) : Object.keys(X.ROWS).reduce((a, t) => a + cnt(t), 0) }));
    const b = sheet("Kinek a lapja?", "", all.map(o => ({ t: o.t, s: o.n + " nyitott", serif: 1, on: o.v === fp.value, f: () => { fp.value = o.v; S.open = ""; S.lim = {}; S.col = null; fp.dispatchEvent(new Event("change")); } })));
    if (all.length > 8) {
      const i = document.createElement("input"); i.type = "search"; i.className = "a-find"; i.placeholder = "Keresés név szerint"; i.setAttribute("aria-label", "Keresés név szerint");
      i.oninput = () => { const q = plain(i.value); b.querySelectorAll(".a-opt").forEach(x => { x.hidden = !!q && plain(x.textContent).indexOf(q) < 0; }); };
      b.insertBefore(i, b.querySelector(".opts"));
    }
  };
  q$("a-mon").onclick = () => {
    const df = S.tab === "df", L = X.allRows(), by = X.totals(L).by, kil = {}, set = new Set([1, 0, -1, -2].map(n => X.addMonth(CUR, n)));
    L.forEach(r => { const m = moOf(r); if (m) set.add(m); if (X.isOpen(r)) kil[m] = (kil[m] || 0) + esOf(r); });
    const sum = m => by[m] ? r2(by[m].lead + by[m].el) : 0, pick = m => { S.month = m; if (m) X.DFM = +m; S.open = ""; S.col = null; S.lim = {}; X.render(); if (S.tab === "ugy" && !S.tbl) scrollCol(false); };
    const rows = [...set].filter(m => m % 100 >= 1 && m % 100 <= 12).sort((a, b) => a - b).map(m => ({ t: X.moName(m), serif: 1, pen: m === CUR, on: String(m) === (df ? String(X.DFM) : S.month), f: () => pick(String(m)),
      s: m === CUR ? "aktuális, " + nf.format(sum(m)) + " ES" : m < CUR ? "kész " + nf.format(sum(m)) + " ES" : nf.format(r2(kil[m] || 0)) + " ES kilátás" }));
    if (!df) rows.push({ t: "Minden hónap", serif: 1, on: !S.month, s: L.filter(X.isOpen).length + " nyitott ügy", f: () => pick("") });
    sheet("Termelési hónap", "", rows); const on = document.querySelector("#dStat .a-opt[aria-current]"); if (on) on.scrollIntoView({ block: "nearest" });
  };

  // ----- keresés: a gépi keresőmező értékét állítja, így a szűrés ugyanaz -----
  const setQ = v => { const c = q$("a-q"); $("q").value = v; if (c.value !== v) c.value = v; X.render(); };
  q$("a-bs").onclick = () => { if (S.tab !== "ugy") go("ugy"); q$("a-srch").hidden = false; q$("a-q").value = $("q").value; q$("a-q").focus(); };
  q$("a-qx").onclick = () => { q$("a-srch").hidden = true; setQ(""); };
  q$("a-q").oninput = e => { setQ(e.target.value); if ($("q").value) toFirst(); };
  q$("a-q").onkeydown = e => { if (e.key === "Enter") e.target.blur(); };

  // ----- menü -----
  const FL = [["fr", "Termék"], ["fs", "Folyamat"], ["so", "Sorrend"]];
  const fActive = () => ["fr", "fs"].filter(id => $(id).value).length + ($("fa").checked ? 1 : 0);
  function openFilters() {
    const b = $("bStat"); b.innerHTML = "<h2>Szűrők és sorrend</h2><div class='a-flt'></div><label class='chk'><input type='checkbox' id='a-fa'> Archivált ügyek is</label><div class='dact'><button type='button' id='a-fx'>Szűrők törlése</button><button type='button' class='pri' id='a-fk'>Kész</button></div>";
    const box = b.querySelector(".a-flt");
    FL.forEach(([id, lab]) => { const o = $(id), d = document.createElement("div"); d.className = "fld"; d.innerHTML = "<label for='a-" + id + "'>" + lab + "</label>"; const s = document.createElement("select"); s.id = "a-" + id; [...o.options].forEach(x => s.add(new Option(x.textContent, x.value))); s.value = o.value; s.onchange = () => { o.value = s.value; X.render(); if (id !== "so") toFirst(); }; d.appendChild(s); box.appendChild(d); });
    b.querySelector("#a-fa").checked = $("fa").checked; b.querySelector("#a-fa").onchange = e => { $("fa").checked = e.target.checked; X.render(); };
    b.querySelector("#a-fx").onclick = () => { clearF(); openFilters(); }; b.querySelector("#a-fk").onclick = () => $("dStat").close();
    show($("dStat"));
  }
  const clearF = () => { $("fr").value = ""; $("fs").value = ""; $("fa").checked = false; X.render(); };
  function openArch() {
    const L = X.sortRows(X.allRows().filter(r => r.arch));
    const b = sheet("Archivált ügyek", L.length ? L.length + " ügy" : "", L.slice(0, 300).map(r => ({ t: nameOf(r), s: [many() ? TABS[r.tab].nev : "", cell(r, "termek")].filter(Boolean).join(", "), serif: 1, keep: 1, f: () => { $("dStat").close(); X.rowMenu(byKey(key(r)) || r); } })));
    if (!L.length) b.querySelector(".opts").innerHTML = "<p class='a-empty'>Nincs archivált ügy.</p>";
  }
  function openSite() {
    const kids = id => (window.__cskKids ? window.__cskKids(id) : []).filter(x => x.menu !== "hidden"), rows = [];
    const add = it => rows.push(it.menu === "locked" ? { t: it.title, s: "lezárva", cls: "off", keep: 1, f: () => {} } : { t: it.title, href: it.href });
    kids("menu").forEach(it => { const k = it.menu === "locked" ? [] : kids(it.id); if (it.href || it.menu === "locked") add(it); if (k.length) { rows.push({ head: it.title }); k.forEach(x => { if (x.href || x.menu === "locked") add(x); }); } });
    if (!rows.some(x => x.href && x.href.split("#")[0] === "index.html")) rows.unshift({ t: "Főoldal", href: "index.html" });
    const tg = X.C.tags || []; if (X.ADMIN || ["gts", "bl", "asszisztens", "admin"].some(t => tg.indexOf(t) > -1)) rows.push({ t: "Admin", href: "admin.html" });
    sheet("csikoscsapat.hu", "", rows);
  }
  q$("a-bm").onclick = () => {
    const so = $("so"), n = fActive(), R = [];
    if (!S.spOnly) {
      R.push({ t: "Szűrők és sorrend", s: n ? n + " szűrő bekapcsolva" : so.options[so.selectedIndex].textContent, nz: "szűrők", keep: 1, f: openFilters });
      R.push(app.table ? { t: "Státusz-oszlopok", s: "lapozható nézet", nz: "oszlopok", f: () => { S.tbl = false; go("ugy"); } } : { t: "Teljes táblázat", s: "minden oszlop, összesítő", nz: "teljes táblázat", f: () => { S.tbl = true; go("ugy"); } });
      R.push({ t: "Archivált ügyek", s: String(X.allRows().filter(r => r.arch).length || ""), nz: "archivált ügyek", keep: 1, f: openArch });
      R.push({ t: "Változástörténet", nz: "változástörténet", f: () => X.openHist(null) });
      if (X.ADMIN) R.push({ t: "Friss másolat, beállítások", s: "admin", nz: "beállítások", f: X.openCfg });
    }
    if (window.CSKHiba) R.push({ t: "Hiba bejelentése", nz: "hiba bejelentése", f: () => window.CSKHiba.open() });
    R.push({ t: "A csikoscsapat.hu menüje", nz: "oldal menüje", keep: 1, f: openSite });
    sheet("Pipeline", "pilot, másolat", R);
  };
  q$("a-back").onclick = () => { S.tbl = false; go("ugy"); };

  // ================= ÜGYEK: STÁTUSZ-OSZLOPOK =================
  const U = q$("a-ugy"), EL = new Map(), LEAVE = new Map();   // kulcs -> sor eleme; kulcs -> éppen továbbléptetett sor { c, t }
  U.innerHTML = "<div class='a-qf' id='a-qf' role='group' aria-label='Gyorsszűrő'>" + [["", "Mind"], ["ma", "Ma teendő"], ["ber", "Beragadt"]].map(x => "<button type='button' data-qf='" + x[0] + "' data-nz='" + x[1] + "'>" + x[1] + "<b></b></button>").join("") + "</div>" +
    "<div class='a-stg' id='a-stg' role='group' aria-label='Státuszok'>" + COL.map((c, i) => "<button type='button' data-c='" + i + "' data-f='" + CF[i] + "' data-nz='státusz " + c[2] + "'><b></b><span>" + c[2] + "</span><i></i></button>").join("") + "</div>" +
    "<div class='a-cols' id='a-cols'>" + COL.map((c, i) => "<div class='a-col' data-c='" + i + "' data-f='" + CF[i] + "'><div><div class='a-ch'><h2>" + emo(c[1]) + "</h2><p><span class='n'></span> ügy<br><b class='e'></b> <small>ES</small></p></div><div class='a-cl'></div></div></div>").join("") + "</div>" +
    "<div class='a-strip' id='a-strip' hidden></div>";
  const COLS = [...U.querySelectorAll(".a-col")], CL = COLS.map(c => c.querySelector(".a-cl")), CO = q$("a-cols"), LIMIT = 60;
  const colVis = i => !COLS[i].hidden;

  function headHtml(r) {
    const sd = X.stuckDays(r), n = r.kd ? X.dayDiff(r.kd) : null, c = colOf(r), m = moOf(r), es = num(cell(r, "es")), step = !r.arch && (r.kl || r.kd);
    const mk = step && n !== null && (n <= 0 || !sd) ? "<span class='a-mk" + (n < 0 ? " hot" : "") + "'>" + esc(dayTx(r.kd)) + "</span>" : sd ? "<span class='a-mk gd'>" + IC.pause + sd + " napja áll</span>" : r.arch ? "<span class='a-mk'>archivált</span>" : "<span></span>";
    const p = cell(r, "termek"), sub = [many() ? TABS[r.tab].nev : "", c === EGY ? st(r) || "nincs státusz" : "", m !== CUR && String(m) !== S.month ? (m ? moShort(m) : "nincs hónap") : "", step ? r.kl : ""].filter(Boolean).map(emo);
    if (p) sub.unshift(X.prodHtml(p, true));
    return "<span class='a-rn'><b>" + esc(nameOf(r)) + "</b>" + (sub.length ? "<small>" + sub.join(" · ") + "</small>" : "") + "</span>" + mk + "<span class='a-es'>" + (isNaN(es) ? "–" : nf.format(es)) + "<small>ES</small></span>" + PX;
  }
  function mkRow(k) {
    const d = document.createElement("div"); d.className = "a-r"; d.dataset.k = k; const i = k.indexOf("/"); d.dataset.tab = k.slice(0, i); d.dataset.id = k.slice(i + 1);
    d.innerHTML = "<button type='button' class='a-rh' aria-expanded='false' data-nz='ügy sor'></button>"; EL.set(k, d); return d;
  }
  function paintRow(d, r) {
    const h = headHtml(r); if (d._h !== h) { d._h = h; d.firstChild.innerHTML = h; }
    d.dataset.f = r.arch ? "" : X.stKey(cell(r, "fo")); d.classList.toggle("stk", !!X.stuckDays(r)); d.classList.toggle("arch", !!r.arch);
    if (d.classList.contains("open")) paintBody(d, r); if (X.LEAD) X.LEAD.app(d, r);   // a lead állapota az ügy alatt
  }
  const PRE = [["Ma", X.today], ["Holnap", () => X.addDays(1)], ["+3 nap", () => X.addDays(3)], ["Jövő hét", X.nextMonday]];
  function mkBody(d) {
    const x = document.createElement("div"); x.className = "a-rx";
    x.innerHTML = "<dl class='a-dl'></dl><div class='a-nx'>" + IC.clock + "<input type='text' maxlength='120' autocomplete='off' enterkeyhint='done' placeholder='Következő lépés…' aria-label='Következő lépés'><button type='button' data-a='kd' data-nz='lépés dátuma'></button></div>" +
      "<div class='a-pre' role='group' aria-label='Mikor'>" + PRE.map((p, i) => "<button type='button' data-a='d' data-d='" + i + "'>" + p[0] + "</button>").join("") + "</div>" +
      "<div class='a-act'><button type='button' class='a-adv' data-a='adv' data-nz='Tovább'></button><button type='button' class='a-dots' data-a='m' aria-label='További műveletek'></button></div>";
    d.appendChild(x); const i = x.querySelector("input"); i._base = "";
    i.addEventListener("change", () => { clearTimeout(d._ct); d._ct = setTimeout(() => step(d), 220); });   // ha közben gyorsgombra koppintott, az ment (dátummal együtt)
    i.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); i.blur(); } });
  }
  function paintBody(d, r) {
    const x = d.querySelector(".a-rx"); if (!x) return;
    const m = moOf(r), T = TABS[r.tab], c = colOf(r), dl = [["Termék", cell(r, "termek") || "–"], ["Hónap", m ? Math.floor(m / 100) + ". " + String(m % 100).padStart(2, "0") + "." + (m === CUR ? "" : m > CUR ? " (később)" : " (korábbi)") : "nincs megadva"]];
    if (c === EGY) dl.push(["Státusz", st(r) || "nincs megadva"]); if (r.spec) dl.push(["Specialista", X.SPECN[r.spec] + (r.specMegj ? ": " + r.specMegj : "")]);
    const h = dl.map(p => "<dt>" + p[0] + "</dt><dd>" + (p[0] === "Termék" && p[1] !== "–" ? X.prodHtml(p[1]) : emo(p[1])) + "</dd>").join(""), D = x.querySelector(".a-dl"); if (D._h !== h) { D._h = h; D.innerHTML = h; }
    const i = x.querySelector("input"), kl = r.kl || ""; if (i.value === i._base) { if (i.value !== kl) i.value = kl; i._base = kl; }   // a félkész szöveget élő frissítés nem írja felül
    const b = x.querySelector("[data-a=kd]"), t = r.kd ? dayTx(r.kd) : "dátum"; if (b.textContent !== t) b.textContent = t; b.classList.toggle("hot", !!r.kd && X.dayDiff(r.kd) < 0); b.setAttribute("aria-label", "Dátum: " + (r.kd ? t : "nincs megadva"));
    x.querySelectorAll("[data-a=d]").forEach((p, n) => p.setAttribute("aria-pressed", String(!!r.kd && r.kd === PRE[n][1]() && PRE.findIndex(q => q[1]() === r.kd) === n)));
    const a = x.querySelector(".a-adv"), nx = X.stNext(T, cell(r, "fo")), fin = !nx && X.stRank(st(r)) === 5;
    const ah = nx ? "<span><small>Tovább</small><b>" + emo(nx) + "</b></span><span class='a-arc'>" + AR + "</span>" : fin ? "<span><b>Elszámolva, kész</b></span>" : "<span><small>" + emo(st(r) || "nincs státusz") + "</small><b>Státusz választása</b></span><span class='a-arc'>" + AR + "</span>";
    if (a._h !== ah) { a._h = ah; a.innerHTML = ah; a.className = "a-adv" + (fin ? " fin" : ""); a.disabled = fin; }
  }
  // helyben nyíló sor: a tartalom rögtön a helyén van, a többi sor transzformmal csúszik alá (elrendezés nem animálódik)
  function flip(cl, mutate) {
    if (calm() || !cl.offsetParent) return mutate();
    const H = cl.clientHeight, top = cl.getBoundingClientRect().top, was = new Map([...cl.children].map(e => [e, e.getBoundingClientRect().top]));
    mutate();
    [...cl.children].forEach(e => { if (!was.has(e)) return; const y = e.getBoundingClientRect().top, dy = was.get(e) - y; if (!dy || (y - top > H && was.get(e) - top > H)) return; e.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], GO); });
  }
  const openEl = () => EL.get(S.open), dirty = d => { const i = d && d.querySelector(".a-nx input"); return !!i && i.value !== i._base; };
  function commitOpen() { const d = openEl(); if (dirty(d)) { clearTimeout(d._ct); step(d); } }
  function shut(d) { if (dirty(d)) { clearTimeout(d._ct); step(d); } d.classList.remove("open"); d.firstChild.setAttribute("aria-expanded", "false"); const x = d.querySelector(".a-rx"); if (x) x.remove(); if (S.open === d.dataset.k) S.open = ""; }
  function openRow(d) {
    const r = byKey(d.dataset.k); if (!r) return; const cl = d.closest(".a-cl");
    flip(cl, () => { const o = openEl(); if (o) shut(o); S.open = d.dataset.k; d.classList.add("open"); d.firstChild.setAttribute("aria-expanded", "true"); mkBody(d); paintBody(d, r); });
    const x = d.querySelector(".a-rx"); if (!calm()) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 60, fill: "backwards", easing: "ease" });
    see(d);
  }
  function see(d, now) { const cl = d.closest(".a-cl"), a = cl.getBoundingClientRect(), b = d.getBoundingClientRect(), up = b.bottom - a.bottom + 14, dn = b.top - a.top; const by = up > 0 ? Math.min(up, dn) : dn < 0 ? dn : 0; if (by) cl.scrollTo({ top: cl.scrollTop + by, behavior: now || calm() ? "instant" : "smooth" }); }

  async function step(d, kd, quiet) {   // a sorban írt lépés mentése (a meglévő saveStep / clearStep-pel)
    clearTimeout(d._ct); const r = byKey(d.dataset.k), i = d.querySelector(".a-nx input"); if (!r || !i) return true;
    const kl = i.value.trim().slice(0, 120), nk = kd || r.kd || (kl ? X.today() : ""), was = i._base; i._base = i.value;
    if (kl === (r.kl || "") && nk === (r.kd || "")) return true;
    const ok = !kl && !kd ? await X.clearStep(r) : await X.saveStep(r, kl, nk, quiet);
    if (!ok) i._base = was; return ok;
  }
  async function advance(d, b) {
    const k = d.dataset.k; if (d._busy) return; let r = byKey(k); const T = TABS[r.tab], nx = X.stNext(T, cell(r, "fo"));
    if (!nx) return X.openStatus(r);
    d._busy = 1; const c = colOf(r);
    try {
      if (dirty(d)) { if (!await step(d, "", true)) return; r = byKey(k) || r; }
      const anim = relay(b).then(() => { d.classList.add("a-go"); return wait(300); });
      LEAVE.set(k, { c, t: Date.now(), hold: true });
      const ok = await X.setFields(r, { [T.idx.fo]: nx }, false, { html: "<b>" + esc(nameOf(r)) + "</b>: " + rollHtml(nx) }, ["Másik…", () => X.openStatus(byKey(k) || r)]);
      await anim; const l = LEAVE.get(k); if (l) l.hold = false;
      if (!ok) { LEAVE.delete(k); d.classList.remove("a-go"); } else if (S.open === k) S.open = "";
      X.render();
    } finally { d._busy = 0; b.classList.remove("a-rel"); }
  }
  const rollHtml = t => calm() ? emo(t) : "<span class='a-roll' role='text' aria-label='" + esc(t) + "'>" + [...t].map((c, i) => "<span style='--i:" + i + "'>" + emo(c) + "</span>").join("") + "</span>";

  U.addEventListener("click", e => {
    const f = e.target.closest("[data-qf]"); if (f) { commitOpen(); S.open = ""; S.lim = {}; X.setQF(f.dataset.qf); toFirst(); return; }
    const c = e.target.closest(".a-stg [data-c]"); if (c) { S.col = +c.dataset.c; pager(); return scrollCol(true); }
    const s = e.target.closest("[data-s]"); if (s) { if (s.dataset.s === "mind") { S.month = ""; S.col = S.col === null ? null : S.col; X.render(); scrollCol(false); } else if (s.dataset.s === "szuro") clearF(); return; }
    const m = e.target.closest("[data-more]"); if (m) { const i = +m.closest(".a-col").dataset.c; S.lim[i] = (S.lim[i] || LIMIT) + 100; return X.render(); }
    const d = e.target.closest(".a-r"); if (!d) return; const r = byKey(d.dataset.k); if (!r) return;
    const b = e.target.closest("[data-a]");
    if (!b) { if (!e.target.closest(".a-rh")) return; if (r.arch) return X.rowMenu(r); if (d.classList.contains("open")) flip(d.closest(".a-cl"), () => shut(d)); else openRow(d); return; }
    const a = b.dataset.a;
    if (a === "d") step(d, PRE[+b.dataset.d][1]());
    else if (a === "adv") advance(d, b);
    else { const go1 = () => { const q = byKey(d.dataset.k); if (q) (a === "kd" ? X.openStep : X.rowMenu)(q); }; if (dirty(d)) step(d, "", true).then(go1); else go1(); }
  });

  function recon(cl, i, L, live) {   // kulcs szerinti egyeztetés: a meglévő sorelem (nyitott állapot, begépelt szöveg, fókusz) megmarad
    const lim = Math.max(S.lim[i] || LIMIT, L.findIndex(r => key(r) === S.open) + 1), show1 = L.slice(0, lim);
    let anc = openEl(), off = 0; if (!anc || anc.parentNode !== cl) { const t = cl.getBoundingClientRect().top; anc = cl.scrollTop > 0 ? [...cl.children].find(e => e.getBoundingClientRect().bottom > t) : null; }
    if (anc) off = anc.getBoundingClientRect().top;
    const want = show1.map(r => { const k = key(r), d = EL.get(k) || mkRow(k); if (d.classList.contains("open") && S.open !== k) shut(d); paintRow(d, r); return d; }), keep = new Set(want);
    [...cl.children].forEach(e => { if (!keep.has(e)) { e.remove(); } });
    let p = cl.firstChild; want.forEach(d => { d.classList.toggle("a-go", LEAVE.has(d.dataset.k) && d.classList.contains("a-go")); if (d === p) p = p.nextSibling; else cl.insertBefore(d, p); });
    if (!L.length) { const e = document.createElement("p"); e.className = "a-empty"; e.textContent = !X.LOADED ? "Betöltés…" : $("q").value || X.QF || fActive() ? "Ebben a szűrésben itt nincs ügy." : "Itt most nincs ügy."; cl.appendChild(e); }
    else if (L.length > lim) { const e = document.createElement("button"); e.type = "button"; e.className = "a-more"; e.dataset.more = "1"; e.dataset.nz = "további ügyek"; e.innerHTML = "<span>még " + (L.length - lim) + " ügy</span>" + AR; cl.appendChild(e); }
    if (live && anc && anc.parentNode === cl) { const dy = anc.getBoundingClientRect().top - off; if (Math.abs(dy) > .5) cl.scrollTop += dy; }
  }
  let SIG = "";
  function ugy() {
    if ([...LEAVE.values()].some(l => l.hold)) return;   // a kicsúszás végén úgyis rajzolunk
    const all = X.filtered({ qf: "", fm: "" }), inM = r => !S.month || String(moOf(r)) === S.month, mind = all.filter(inM), L = X.sortRows(X.QF ? X.filtered() : mind.slice()), G = COL.map(() => []);
    L.forEach(r => G[colOf(r)].push(r));
    LEAVE.forEach((l, k) => { const r = byKey(k); if (!r || colOf(r) !== l.c || Date.now() - l.t > 4000) LEAVE.delete(k); });
    // amelyik sorban épp gépelnek, az a helyén marad akkor is, ha élő frissítés máshová tenné
    const f = document.activeElement, fd = f && f.tagName === "INPUT" && f.closest(".a-r"), fr = fd && byKey(fd.dataset.k);
    if (fr) { const k = fd.dataset.k, i = +fd.closest(".a-col").dataset.c; if (!G[i].some(r => key(r) === k)) { const at = [...fd.parentNode.children].indexOf(fd); G.forEach((g, j) => { G[j] = g.filter(r => key(r) !== k); }); G[i].splice(at, 0, fr); } }
    const o = openEl(); if (o && !fr) { const r = byKey(S.open), i = o.closest(".a-col") ? +o.closest(".a-col").dataset.c : -1; if (!r || i < 0 || !G[i].some(x => key(x) === S.open)) shut(o); }   // átlépett másik oszlopba (vagy kiesett a szűrésből): becsukjuk
    const sig = [$("fp").value, S.month, X.QF, $("q").value, $("fr").value, $("fs").value, $("so").value, $("fa").checked].join("|"), live = sig === SIG; SIG = sig;
    COLS[EGY].hidden = !G[EGY].length; q$("a-stg").querySelector("[data-c='" + EGY + "']").hidden = !G[EGY].length;
    if (S.col === EGY && !G[EGY].length) S.col = null;
    if (S.col === null) { const i = G.findIndex(g => g.length); if (X.LOADED) S.col = Math.max(0, i); }
    G.forEach((g, i) => {
      const act = g.filter(r => !r.arch); setT(COLS[i].querySelector(".n"), act.length); setT(COLS[i].querySelector(".e"), nf.format(r2(act.reduce((a, r) => a + esOf(r), 0))));
      const b = q$("a-stg").children[i]; setT(b.firstChild, act.length); b.classList.toggle("z", !act.length); b.setAttribute("aria-label", COL[i][1].replace(/[^\p{L}\d% ]/gu, "") + ", " + act.length + " ügy");
      const run = () => recon(CL[i], i, g, live); if (live && i === S.col) flip(CL[i], run); else run();
    });
    const alive = new Set([...U.querySelectorAll(".a-r")]); EL.forEach((d, k) => { if (!alive.has(d)) EL.delete(k); });
    if (!live) CL.forEach(c => { c.scrollTop = 0; });
    // gyorsszűrők
    const R = X.allRows(), Q = { "": mind.filter(r => !r.arch).length, ma: R.filter(X.isTodo).length, ber: R.filter(X.stuckDays).length };
    q$("a-qf").querySelectorAll("button").forEach(b => { const v = b.dataset.qf; b.setAttribute("aria-pressed", String(v === X.QF)); const n = b.querySelector("b"); setT(n, Q[v]); n.classList.toggle("hot", !!v && Q[v] > 0); }); hop(q$("a-qf"));
    // alsó jelzősáv: semmi ne vesszen el a hónapszűrés vagy a szűrők miatt
    const srch = !!$("q").value.trim(), oth = S.month ? all.filter(r => !inM(r) && !r.arch && (srch || pend(r))).length : 0, n = fActive(), sp = q$("a-strip");
    const h = (n ? "<button type='button' data-s='szuro'><span>" + n + " szűrő bekapcsolva</span><em>törlés</em></button>" : "") + (X.QF && S.month ? "<p>Itt minden hónap ügye látszik.</p>" : oth ? "<button type='button' data-s='mind'><span><b>" + oth + "</b> " + (srch ? "találat" : "nyitott ügy") + " más hónapban</span><em>mutasd</em></button>" : "");
    if (sp._h !== h) { sp._h = h; sp.innerHTML = h; sp.hidden = !h; }
    pager();
    if (CO.dataset.at !== String(S.col)) scrollCol(false);
  }
  function pager() { const g = q$("a-stg"); g.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.c === S.col))); hop(g);
    const a = g.querySelector("[aria-pressed='true']"); if (a && g.scrollWidth > g.clientWidth) { const x = a.offsetLeft - (g.clientWidth - a.offsetWidth) / 2; g.scrollTo({ left: x, behavior: calm() ? "instant" : "smooth" }); } }
  function scrollCol(smooth) { if (S.col === null || !CO.offsetParent) return; CO.dataset.at = S.col; CO.scrollTo({ left: COLS[S.col].offsetLeft, behavior: smooth && !calm() ? "smooth" : "instant" }); }
  function toFirst() { S.col = null; ugy(); scrollCol(false); }
  let sT = 0; CO.addEventListener("scroll", () => { clearTimeout(sT); sT = setTimeout(() => {
    if (!CO.offsetParent || S.col === null) return; const x = CO.scrollLeft, V = COLS.map((c, i) => i).filter(colVis); let b = V[0]; V.forEach(i => { if (Math.abs(COLS[i].offsetLeft - x) < Math.abs(COLS[b].offsetLeft - x)) b = i; });
    CO.dataset.at = b; if (b !== S.col) { S.col = b; pager(); } }, 70); }, { passive: true });

  // ----- új ügy: a meglévő gyors felvétel alsó lapként; az induló státusz és hónap látszik és átírható -----
  function quick() { const L = X.selTabs(), own = (X.ACC && X.ACC.sajat || []).find(t => L.indexOf(t) > -1) || (X.ADMIN && L.find(t => plain(TABS[t].nev) === plain(X.C.name))); X.openQuick(own || L[0]); }
  let QV = { fo: "", ho: CUR };
  function quickDef(T) {
    const F = X.stOpts(T, "").filter(o => { const k = X.stRank(o); return k !== null && k >= 0; }).sort((a, b) => X.stRank(a) - X.stRank(b)); QV = { fo: F[0] || "", ho: S.month && +S.month > CUR ? +S.month : CUR };
    const M = [0, 1, 2, 3].map(n => X.addMonth(CUR, n)); if (M.indexOf(QV.ho) < 0) M.push(QV.ho);
    const op = (L, v, f) => L.map(o => "<option value='" + esc(o) + "'" + (o === v ? " selected" : "") + ">" + esc(f ? f(o) : o) + "</option>").join("");
    return "<button type='button' class='a-def' id='a-def'><span></span><em>módosítom</em></button><div class='q2 a-dx' id='a-dx' hidden><div class='fld'><label for='a-dfo'>Folyamat</label><select id='a-dfo'>" + op(F, QV.fo) + "</select></div><div class='fld'><label for='a-dho'>Hónap</label><select id='a-dho'>" + op(M, QV.ho, X.moName) + "</select></div></div>";
  }
  function quickBind(f) {
    const d = f.querySelector("#a-def"), draw = () => { d.firstChild.innerHTML = "<b>" + emo(QV.fo || "nincs státusz") + "</b>, " + X.moName(QV.ho); }; draw();
    d.onclick = () => { f.querySelector("#a-dx").hidden = false; d.hidden = true; f.querySelector("#a-dfo").focus(); };
    f.querySelector("#a-dfo").onchange = e => { QV.fo = e.target.value; draw(); }; f.querySelector("#a-dho").onchange = e => { QV.ho = +e.target.value; draw(); };
  }
  function added(t, id) {   // az új ügy oszlopára lapozunk, és kinyitjuk
    const k = t + "/" + id; let n = 0; (function f() { const r = byKey(k); if (!r) { if (n++ < 40) setTimeout(f, 50); return; } focusRow(r); })();
  }
  function focusRow(r) {   // egy ügy megmutatása: ha a szűrés elrejtené, a szűrést oldjuk fel
    commitOpen(); const m = moOf(r); if (S.month && String(m) !== S.month) S.month = m && m >= CUR ? String(m) : "";
    if (X.QF) X.setQF(""); if ($("q").value) { q$("a-srch").hidden = true; $("q").value = ""; } if (fActive()) { $("fr").value = ""; $("fs").value = ""; $("fa").checked = false; }
    if ($("fp").value && $("fp").value !== r.tab) $("fp").value = "";
    S.tbl = false; S.col = colOf(r); S.open = ""; CO.dataset.at = ""; go("ugy"); scrollCol(false);
    let d = EL.get(key(r)); if (!d) { S.lim[S.col] = 1e6; ugy(); d = EL.get(key(r)); } if (d && !d.classList.contains("open")) { openRow(d); see(d, true); }
  }

  // ================= MA (első, egyszerű változat; a 2. csomag csiszolja) =================
  const MA = q$("a-ma"); let CELQ = "";
  function figures() {   // a kiválasztott lap(ok) hónapja; vállalás és cél csak akkor, ha pontosan ugyanarra a körre szól
    const ym = S.month ? +S.month : CUR, T = X.selTabs(), o = { ym, telj: 0, kil: 0, vall: null, cel: null, team: false };
    X.allRows().forEach(r => { if (r.arch || moOf(r) !== ym) return; const s = st(r); if (X.isDone(s)) o.telj += esOf(r); else if (!X.isLost(s)) o.kil += esOf(r); });
    o.telj = r2(o.telj); o.kil = r2(o.kil); if (!X.PEOPLE) return o;
    const mail = X.PEOPLE.mail, es = [...new Set(T.map(t => mail[t]).filter(Boolean).concat(X.ME))], D = X.dfData(ym), eq = p => p && Math.abs(p.telj - o.telj) < .01 && Math.abs(p.kil - o.kil) < .01;
    const p = T.length === 1 ? D.persons.find(x => x.tabs.indexOf(T[0]) > -1) : D.teams.find(x => x.email === X.ME); if (eq(p)) { o.vall = p.vall; o.cel = p.cel; o.team = T.length > 1; }
    const q = ym + "|" + es.join(); if (CELQ !== q) { CELQ = q; X.loadCel(ym, es).then(() => { if (app.on && S.tab === "ma") ma(); }); }
    return o;
  }
  function ruleHtml(o) {
    if (!(o.vall > 0) && !(o.cel > 0)) return "";
    const mx = Math.max(o.cel || 0, o.vall || 0, o.telj + o.kil) * 1.04 || 1, pc = x => r2(Math.min(100, x / mx * 100)), far = o.cel > 0 && pc(o.cel) > 72;
    const lab = (n, x, cls, l) => "<div class='" + cls + "' style='" + l + "'><u></u>" + n + "<b>" + nf.format(x) + "</b><span class='" + (o.telj >= x ? "okc'>megvan" : "hot'>hiányzik " + nf.format(r2(x - o.telj))) + "</span></div>";
    return "<div class='a-rule' aria-hidden='true'><i class='tr'></i><i class='kl' style='width:" + pc(o.telj + o.kil) + "%'></i><i class='dn' style='width:" + pc(o.telj) + "%'></i>" + (o.vall > 0 ? "<i class='mk' style='left:" + pc(o.vall) + "%'></i>" : "") + (o.cel > 0 ? "<i class='mk c' style='left:" + pc(o.cel) + "%'></i>" : "") + "</div>" +
      "<div class='a-marks'>" + (o.vall > 0 ? lab(o.team ? "vállalások" : "vállalás", o.vall, "ka", "") : "<div></div>") + (o.cel > 0 ? lab(o.team ? "csapatcél" : "cél", o.cel, "kc", "") : "") + "</div>";
  }
  function ma() {
    const o = figures(), T = X.allRows().filter(X.isTodo).sort((a, b) => String(a.kd).localeCompare(String(b.kd))), sk = X.allRows().filter(X.stuckDays), now = new Date();
    const inM = X.allRows().filter(r => !r.arch && moOf(r) === o.ym), cnt = COL.map((c, i) => inM.filter(r => colOf(r) === i).length);
    const nx = X.addMonth(CUR, 1), z = Math.round((X.monthSwitch(Math.floor(nx / 100), nx % 100 - 1) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (!X.LOADED) { MA.innerHTML = "<p class='a-empty'>Betöltés…</p>"; return; }
    const row = r => "<div class='a-todo' data-f='" + X.stKey(st(r)) + "' data-k='" + esc(key(r)) + "'><button type='button' class='a-tick' data-a='k' data-nz='lépés kész' aria-label='Kész: " + esc(r.kl || "lépés") + "'><i></i></button><button type='button' class='a-tb' data-a='o' data-nz='mai lépés'><b>" + esc(nameOf(r)) + "</b><span>" + esc([many() ? TABS[r.tab].nev : "", r.kl || "(lépés)"].filter(Boolean).join(" · ")) + "</span></button><span class='a-when" + (X.dayDiff(r.kd) < 0 ? " hot" : "") + "'>" + esc(dayTx(r.kd)) + "</span></div>";
    const draw = n => {
      const h = "<div class='a-day'><em>" + now.toLocaleDateString("hu-HU", { weekday: "long" }) + ", " + X.HU_HO[now.getMonth()] + " " + now.getDate() + ".</em><span>" + (o.ym === CUR ? "zárásig " + z + " nap" : X.moName(o.ym)) + "</span></div>" +
        "<div class='a-fig'><div class='a-big'><span>" + nf.format(o.telj) + "</span><small>ES</small></div><div class='a-kil'>a nyitott ügyekkel<b>" + nf.format(r2(o.telj + o.kil)) + "</b></div></div>" + ruleHtml(o) +
        "<h2 class='a-h2'>Mai lépések<small>" + (T.length ? T.length + " teendő" : "mind kész") + "</small></h2>" + (T.length ? T.slice(0, n).map(row).join("") : "<p class='a-empty'>Mára nincs több lépés.</p>") +
        (T.length > n ? "<button type='button' class='a-more' data-a='all'><span>még " + (T.length - n) + " lépés</span>" + AR + "</button>" : "") +
        (sk.length ? "<button type='button' class='a-stuck' data-a='stk' data-nz='beragadt ügyek'>" + IC.pause + "<b>" + sk.length + "</b><span>beragadt ügy<small>a legrégebbi " + Math.max(...sk.map(X.stuckDays)) + " napja áll</small></span>" + AR + "</button>" : "") +
        "<div class='a-flow'><p>A hónap ügyei a folyamatban</p><div class='a-stg pass'>" + COL.map((c, i) => i === EGY && !cnt[i] ? "" : "<button type='button' data-c='" + i + "' data-f='" + CF[i] + "' class='" + (cnt[i] ? "ps" : "z") + "' data-nz='státusz " + c[2] + "' aria-label='" + esc(c[1]) + ", " + cnt[i] + " ügy'><b>" + cnt[i] + "</b><span>" + c[2] + "</span><i></i></button>").join("") + "</div></div>";
      if (MA._h !== h) { MA._h = h; const y = MA.scrollTop; MA.innerHTML = h; MA.scrollTop = y; }
    };
    let n = Math.min(T.length, 5); draw(n); while (MA.scrollHeight > MA.clientHeight + 1 && n > 2) draw(--n);   // egy képernyőre törekszünk: előbb a lista rövidül
  }
  MA.addEventListener("click", async e => {
    const b = e.target.closest("[data-a],[data-c]"); if (!b) return;
    if (b.dataset.c) { if (X.QF) X.setQF(""); S.month = String(S.month ? +S.month : CUR); S.tbl = false; S.open = ""; S.col = +b.dataset.c; CO.dataset.at = ""; return go("ugy"); }
    const a = b.dataset.a, d = b.closest("[data-k]"), r = d && byKey(d.dataset.k);
    if (a === "k" && r) { if (d.classList.contains("dn")) return; d.classList.add("dn"); await wait(380); if (!await X.clearStep(r, "Kész: " + (r.kl || nameOf(r)))) d.classList.remove("dn"); }
    else if (a === "o" && r) { d.classList.add("sel"); await wait(220); focusRow(r); }
    else if (a === "all" || a === "stk") { await relay(b); S.tbl = false; S.open = ""; X.setQF(a === "all" ? "ma" : "ber"); go("ugy"); toFirst(); }
  });

  // ================= KÖZÖS =================
  /* A 2. csomag ide teszi a saját Dicsőségfal és Specialista képernyőjét; most a gépi nézet (vDf) látszik a vázban; a vSp a beágyazott lead rendszer (leadek.html?pipeline=1). Mindkettőt a pipeline-pilot.html kezeli. */
  const SCR = { ma, ugy: () => { if (!S.tbl) ugy(); }, df: () => {}, sp: () => {} };
  let busy = false;
  function render() { if (!app.on || busy) return; busy = true; try { top(); SCR[S.tab](); badges(); } finally { busy = false; } }
  function start(t) { S.spOnly = t === "sp"; go(t || "ma"); }
  function vv() { const v = window.visualViewport; if (!v) return; const k = Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)); document.body.style.setProperty("--kb", (v.scale > 1.01 || k < 80 ? 0 : k) + "px"); }
  if (window.visualViewport) { visualViewport.addEventListener("resize", vv); visualViewport.addEventListener("scroll", vv); }
  el.addEventListener("focusout", () => setTimeout(() => { if (app.on && (window.scrollY || document.body.scrollTop)) window.scrollTo(0, 0); }, 60));   // iOS: a billentyűzet után ne maradjon elcsúszva a váz
  let rT = 0; window.addEventListener("resize", () => { if (!app.on) return; clearTimeout(rT); rT = setTimeout(() => { if (!app.on) return; el.querySelectorAll(".a-ink").forEach(i => { i._p = null; }); render(); if (S.tab === "ugy") scrollCol(false); }, 80); });
  function toggle(on) {
    const M = document.querySelector("main"), d = openD(); if (d) d.close();
    if (!on) commitOpen();
    app.on = on; document.body.classList.toggle("a-on", on);
    if (on) {
      if (!el.isConnected) document.body.appendChild(el);
      q$("a-msg").appendChild($("msg")); q$("a-tbl").appendChild($("vUgy")); q$("a-df").appendChild($("vDf")); X.spKoltoz(q$("a-sp")); DLG.forEach(x => el.appendChild(x));
      S.spOnly = !Object.keys(X.ROWS).length; vv();
      if (X.LOADED || S.spOnly) go(S.spOnly ? "sp" : X.VIEW === "df" || X.VIEW === "sp" ? X.VIEW : S.tab === "ma" ? "ma" : "ugy");
      if (d) show(d);
    } else {
      M.insertBefore($("msg"), $("app")); $("app").appendChild($("vDf")); X.spKoltoz($("app")); $("app").appendChild($("vUgy")); DLG.forEach(x => document.body.appendChild(x)); q$("a-top").inert = q$("a-scr").inert = false; q$("a-veil").classList.remove("on");
      X.setView(S.tab === "df" || S.tab === "sp" ? S.tab : "ugy"); X.render(); if (d) d.showModal();
    }
  }
  return Object.assign(app, { toggle, start, render, badges, show, saved, added, focusRow, go, quickDef, quickBind, quickVals: () => QV, S });
}
