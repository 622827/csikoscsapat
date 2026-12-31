/* Lezárt (🔒) menüpont: rákattintva megrázza a képernyőt, és felugró ablakban elmagyarázza, miért nem elérhető */
window.__cskLocked = function (title, why, ev) {
  try {
    var old = document.getElementById("csk-lk"); if (old && old._end) old._end();
    var rm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement;
    if (!rm && document.body.animate) document.body.animate([{ transform: "translateX(0)" }, { transform: "translateX(-10px)" }, { transform: "translateX(9px)" }, { transform: "translateX(-7px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-2px)" }, { transform: "translateX(0)" }], { duration: 460, easing: "ease-out" });
    if (!document.getElementById("csk-lk-css")) { var st = document.createElement("style"); st.id = "csk-lk-css"; st.textContent =
      "#csk-lk{position:fixed;z-index:100000;box-sizing:border-box;width:min(340px,calc(100vw - 24px));background:var(--card,#003366);color:var(--ink,#fff);border:2px solid var(--accent,#ff99cc);border-radius:16px;padding:16px 18px 14px;box-shadow:0 14px 40px rgba(0,0,0,.4);font-family:inherit}" +
      "#csk-lk .ar{position:absolute;width:14px;height:14px;background:var(--card,#003366);border:2px solid var(--accent,#ff99cc);transform:rotate(45deg)}" +
      "#csk-lk.r .ar{left:-9px;border-right:0;border-top:0}#csk-lk.b .ar{top:-9px;border-left:0;border-bottom:0}" +
      "#csk-lk h3{margin:0 0 6px;font-size:1.05rem}#csk-lk p{margin:0 0 12px;font-size:.92rem;line-height:1.45;color:var(--muted,#99bbdd)}" +
      "#csk-lk button{font:inherit;font-weight:700;font-size:.9rem;cursor:pointer;border-radius:999px;padding:7px 18px;border:0;background:#ff99cc;color:#001f3d}";
      document.head.appendChild(st); }
    var bx = document.createElement("div"); bx.id = "csk-lk"; bx.setAttribute("role", "dialog");
    bx.innerHTML = '<span class="ar"></span><h3></h3><p></p><button type="button">Rendben</button>';
    bx.querySelector("h3").textContent = "🔒 " + (title ? title + " – " : "") + "egyelőre nem elérhető";
    bx.querySelector("p").textContent = why || "Ezt az oldalt még nem nyitottuk meg a csapat számára. Amint elérhető lesz, a lakat eltűnik mellőle, és rá tudsz kattintani. Ha kérdésed van, kérdezd Mátét.";
    document.body.appendChild(bx);
    // a menü addig marad kinyitva, amíg a felhő látszik
    root.classList.add("csk-lkon");
    var el = ev && (ev.currentTarget || ev.target), rc = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    var cx = rc ? rc.left + rc.width / 2 : innerWidth / 2, cy = rc ? rc.top + rc.height / 2 : innerHeight / 2;
    var bw = bx.offsetWidth, bh = bx.offsetHeight, M = 12, x, y, ar = bx.querySelector(".ar"), ox, oy;
    if (rc && rc.right + 16 + bw + M <= innerWidth && rc.left < innerWidth / 2) {   // oldalsó menü: a felhő jobbra, a nyíl a gombra mutat
      bx.classList.add("r"); x = rc.right + 16; y = Math.max(M, Math.min(cy - bh / 2, innerHeight - bh - M)); ar.style.top = Math.max(10, Math.min(bh - 24, cy - y - 7)) + "px"; ox = -8; oy = cy - y;
    } else {   // felső menü: a felhő alatta, a nyíl felfelé mutat
      bx.classList.add("b"); x = Math.max(M, Math.min(cx - bw / 2, innerWidth - bw - M)); y = (rc ? rc.bottom : cy) + 14; ar.style.left = Math.max(12, Math.min(bw - 26, cx - x - 7)) + "px"; ox = cx - x; oy = -8;
    }
    bx.style.left = x + "px"; bx.style.top = y + "px"; bx.style.transformOrigin = Math.round(ox) + "px " + Math.round(oy) + "px";
    if (!rm && bx.animate) bx.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.9,.3,1.2)" });
    function end() { document.removeEventListener("keydown", kd); document.removeEventListener("pointerdown", pd, true); window.removeEventListener("resize", end); bx._end = null; bx.remove(); root.classList.remove("csk-lkon"); var sd = document.querySelector(".csk-sidebar"); if (sd && !sd.matches(":hover")) sd.classList.remove("csk-peek"); }
    function kd(e) { if (e.key === "Escape" || e.key === "Enter") end(); }
    function pd(e) { if (!bx.contains(e.target)) end(); }   // a felhőn kívüli kattintás bezárja (a kattintás tovább megy, tehát a menü működik)
    bx._end = end; document.addEventListener("keydown", kd); document.addEventListener("pointerdown", pd, true); window.addEventListener("resize", end);
    bx.querySelector("button").addEventListener("click", end); bx.querySelector("button").focus({ preventScroll: true });
  } catch (e) {}
};
/* Oldaltérkép: a menüt az admin "Oldaltérkép" csempéje szabja meg (config/sitemap). Gyorsítótár: localStorage csk_sitemap */
(function () {
  var m = null; try { m = JSON.parse(localStorage.getItem("csk_sitemap") || "null"); } catch (e) {}
  window.__cskMap = m && m.items ? m : null;
  // Képek oldal: ha az oldaltérképben még nincs, lezárt aloldalként a Versenyek és utazások alá kerül
  if (window.__cskMap && !window.__cskMap.items.some(function (x) { return (x.href || "").split("#")[0] === "kepek.html"; })) {
    var vp = window.__cskMap.items.filter(function (x) { return (x.href || "").split("#")[0] === "verseny.html" && x.parent === "menu"; })[0];
    if (vp) window.__cskMap.items.push({ id: "kepek", title: "Képek", href: "kepek.html", parent: vp.id, menu: "locked", access: "public" });
  }
  // Játékok: a Versenyek és utazások alá (ha az oldaltérkép még nem tartalmazza)
  if (window.__cskMap && !window.__cskMap.items.some(function (x) { return (x.href || "").split("#")[0] === "jatekok.html"; })) {
    var vj = window.__cskMap.items.filter(function (x) { return (x.href || "").split("#")[0] === "verseny.html" && x.parent === "menu"; })[0];
    if (vj) window.__cskMap.items.push({ id: "jatekok", title: "Játékok", href: "jatekok.html", parent: vj.id, menu: "show", access: "public" });
  }
  // Oktatási könyvtár a Development center alá (ha az oldaltérkép még nem tartalmazza)
  if (window.__cskMap && !window.__cskMap.items.some(function (x) { return (x.href || "").split("#")[0] === "konyvtar.html"; })) {
    var dv = window.__cskMap.items.filter(function (x) { return x.id === "dev" || (x.title === "Development center" && x.parent === "menu"); })[0];
    if (dv) window.__cskMap.items.push({ id: "konyvtar", title: "Oktatási könyvtár", href: "konyvtar.html", parent: dv.id, menu: "show", access: "any" });
  }
  // Tanácsadóknak csoport: a Tanácsadó PPT ide kerül (ha az oldaltérkép még nem tartalmazza)
  if (window.__cskMap) (function(items){ var p = items.filter(function (x) { return (x.href || "").split("#")[0] === "ppt.html" && x.parent === "menu"; })[0];
    if (p && !items.some(function (x) { return x.id === "tanacsadoknak"; })) { items.splice(items.indexOf(p), 0, { id: "tanacsadoknak", title: "Tanácsadóknak", href: "", parent: "menu", menu: "show", access: "public" }); p.parent = "tanacsadoknak"; }
    if (items.some(function (x) { return x.id === "tanacsadoknak"; }) && !items.some(function (x) { return x.id === "leadek"; })) items.push({ id: "leadek", title: "Leadek", href: "leadek.html", parent: "tanacsadoknak", menu: "show", access: "any", opened: 1 });
    if (items.some(function (x) { return x.id === "tanacsadoknak"; }) && !items.some(function (x) { return (x.href || "").split("#")[0] === "szakmai-szombat-vizsga.html"; })) items.push({ id: "szszvizsga", title: "Szakmai szombat vizsga", href: "szakmai-szombat-vizsga.html", parent: "tanacsadoknak", menu: "show", access: "public" });
    items.forEach(function (x) { if (x.parent === "menu" && x.href === "vezetoknek.html" && items.some(function (y) { return y.parent === x.id; }) && !items.some(function (y) { return y.parent === x.id && y.href === "vezetoknek.html"; })) { items.splice(items.indexOf(x) + 1, 0, { id: x.id + "-eszk", title: "Eszközök", href: "vezetoknek.html", parent: x.id, menu: "show", access: x.access }); x.href = ""; } });   // a Vezetői eszközök csoport saját oldala aloldal lett (nincs automatikus ismétlődő sor)
    items.forEach(function (x) { if (x.id === "leadek") { if (!x.href) { x.href = "leadek.html"; x.access = "any"; } if (!x.opened) { x.opened = 1; x.menu = "show"; } } }); })(window.__cskMap.items);
  window.__cskKids = function (id) { return ((window.__cskMap && window.__cskMap.items) || []).filter(function (x) { return x.parent === id; }); };
  if (self !== top) return;
  fetch("firebase-config.json").then(function (r) { return r.json(); }).then(function (c) {
    return fetch("https://firestore.googleapis.com/v1/projects/" + c.projectId + "/databases/(default)/documents/config/sitemap?key=" + c.apiKey);
  }).then(function (r) { return r.status === 404 ? null : r.json(); }).then(function (d) {
    var j = (d && d.fields && d.fields.json && d.fields.json.stringValue) || "", old = localStorage.getItem("csk_sitemap") || "";
    if (j === old) return;
    if (j) localStorage.setItem("csk_sitemap", j); else localStorage.removeItem("csk_sitemap");
    if (sessionStorage.getItem("csk_smr") === j) return; sessionStorage.setItem("csk_smr", j); location.reload();
  }).catch(function () {});
})();
/* Közös animációk: minden kattintásra visszajelzés (hullám + lenyomás), oldal be-/kifakulás */

/* Oldalsó menüsáv: ikonok + címek, összecsukható (összecsukva csak az ikon látszik) */
(function () {
  var IC = {
    naptar: '<rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    index: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    negyedev: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    verseny: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    kassza: '<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2"/><circle cx="16.5" cy="14.5" r="1"/>',
    elemzo: '<path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M9.5 8h6M9.5 12h6"/>',
    teljesitmeny: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    vizsga: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c0 1 3 3 6 3s6-2 6-3v-5"/>',
    ppt: '<path d="M3 4h18v12H3zM8 20h8M12 16v4"/>',
    admin: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'
  };
  function icon(href, txt) {
    var h = href || "";
    if (h.indexOf("negyedev") === 0) return IC.negyedev; if (h.indexOf("verseny") === 0) return IC.verseny;
    if (h.indexOf("csapatkassza") === 0) return IC.kassza; if (h.indexOf("elemzo") === 0) return IC.elemzo;
    if (h.indexOf("teljesitmeny") === 0) return IC.teljesitmeny; if (h.indexOf("vizsga") === 0) return IC.vizsga;
    if (/development/i.test(txt || "")) return IC.vizsga; if (h.indexOf("gyakorlo") === 0) return IC.star;
    if (h.indexOf("index") === 0) return IC.index; if (h.indexOf("kampanynaptar") === 0) return IC.naptar; if (/PPT/i.test(txt)) return IC.ppt; return IC.star;
  }
  function init() {
    var nav = document.querySelector(".topnav"), host = nav && nav.querySelector(".in"), ul = host && host.querySelector("ul");
    if (!ul || self !== top || document.querySelector(".csk-sidebar")) return;
    if (window.__cskMap) {
      var curF = (location.pathname.split("/").pop() || "index.html"); ul.textContent = "";
      window.__cskKids("menu").forEach(function (it) {
        if (it.menu === "hidden") return;
        var li = document.createElement("li"), an = document.createElement("a"), lk = it.menu === "locked";
        an.textContent = it.title + (lk ? " 🔒" : "");
        if (!lk) { an.setAttribute("href", it.href || ("#g-" + it.id)); if (it.href && it.href === curF) an.setAttribute("aria-current", "page"); }
        if (lk) { an.style.cursor = "pointer"; an.addEventListener("click", function (e) { e.preventDefault(); window.__cskLocked(it.title, null, e); }); }
        li.appendChild(an); ul.appendChild(li);
      });
    }
    var root = document.documentElement, KEY = "csk_side", mobile = function () { return window.innerWidth < 800; };
    var st = document.createElement("style");
    st.textContent =
      "html.csk-side{--csk-sw:264px}html.csk-side.csk-rail{--csk-sw:68px}" +
      ".topnav ul{display:none!important}" +
      "html.csk-side body{padding-left:calc(var(--csk-sw) + var(--csk-mpl,0px))!important;transition:padding-left .22s ease}" +
      "html.csk-side .topnav{padding-left:var(--csk-sw)!important;transition:padding-left .22s ease}" +
      ".csk-sidebar{position:fixed;top:57px;left:0;bottom:0;width:var(--csk-sw);background:var(--bg);border-right:1px solid var(--track);z-index:35;padding:10px 10px 16px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:3px;transition:width .22s ease,transform .22s ease;scrollbar-width:none}" +
      ".csk-sidebar::-webkit-scrollbar{display:none}" +
      ".csk-sidebar a,.csk-sidebar button.csk-tg{display:flex;align-items:center;gap:14px;height:44px;padding:0 13px;border-radius:12px;color:var(--ink);text-decoration:none;font:inherit;font-weight:600;font-size:.95rem;white-space:nowrap;border:0;background:none;cursor:pointer;width:100%;text-align:left;box-sizing:border-box}" +
      ".csk-sidebar svg{flex:none;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
      ".csk-sidebar a:hover,.csk-sidebar button.csk-tg:hover{background:var(--track)}" +
      ".csk-sidebar a[aria-current=page]{background:var(--accent);color:var(--on-accent,#fff)}" +
      ".csk-sidebar a[aria-disabled=true]{opacity:.5;cursor:pointer}" +
      ".csk-sidebar .csk-tg{margin-bottom:6px;color:var(--muted)}.csk-sidebar .csk-tg svg{transition:transform .22s}" +
      "html.csk-rail .csk-sidebar .csk-tg svg{transform:rotate(180deg)}" +
      ".csk-sidebar .lb{overflow:hidden;text-overflow:ellipsis;transition:opacity .15s}" +
      "html.csk-rail .csk-sidebar .lb{opacity:0;width:0}html.csk-rail .csk-sidebar a,html.csk-rail .csk-sidebar button.csk-tg{padding:0;justify-content:center;gap:0}" +
      "@media (min-width:800px){html.csk-rail .csk-sidebar.csk-peek{width:264px;box-shadow:8px 0 30px rgba(0,0,0,.16)}" +
      "html.csk-rail .csk-sidebar.csk-peek .lb{opacity:1;width:auto}html.csk-rail .csk-sidebar.csk-peek a,html.csk-rail .csk-sidebar.csk-peek button.csk-tg{padding:0 13px;justify-content:flex-start;gap:14px}}" +
      ".csk-mbtn{display:none;align-items:center;justify-content:center;width:40px;height:40px;margin-right:6px;border:0;border-radius:12px;background:var(--track);color:var(--ink);cursor:pointer;flex:none}" +
      ".csk-mbtn svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}" +
      ".csk-bd{display:none;position:fixed;inset:57px 0 0 0;background:rgba(0,0,0,.4);z-index:34}" +
      "@media (max-width:799px){html.csk-side{--csk-sw:0px}html.csk-side .topnav{padding-left:0!important}html.csk-side body{padding-left:var(--csk-mpl,16px)!important}" +
      ".csk-sidebar{width:260px;transform:translateX(-100%);box-shadow:none}html.csk-mopen .csk-sidebar{transform:none;box-shadow:0 0 40px rgba(0,0,0,.35)}html.csk-mopen .csk-bd{display:block}" +
      "html.csk-rail .csk-sidebar .lb{opacity:1;width:auto}html.csk-rail .csk-sidebar a{padding:0 13px;justify-content:flex-start;gap:14px}.csk-mbtn{display:inline-flex}.csk-sidebar button.csk-tg{display:none!important}}";
    document.head.appendChild(st);
    var side = document.createElement("nav"); side.className = "csk-sidebar"; side.setAttribute("aria-label", "Oldalsó menü");
    function svg(inner) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + "</svg>"; }
    
    var lis = document.createElement("ul"); lis.style.cssText = "list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px";
    ul.querySelectorAll("li > a").forEach(function (a) {
      var href = a.getAttribute("href"), txt = a.textContent.replace(/\s*🔒\s*/, "").trim(), lock = /🔒/.test(a.textContent);
      var li = document.createElement("li"), n = document.createElement("a");
      if (href && !lock) n.href = href; else n.setAttribute("aria-disabled", "true");
      if (lock) n.addEventListener("click", function (e) { e.preventDefault(); window.__cskLocked(txt, null, e); });
      if (a.getAttribute("aria-current")) n.setAttribute("aria-current", a.getAttribute("aria-current"));
      n.title = txt + (lock ? " (lezárva)" : "");
      n.innerHTML = svg(icon(href, txt)) + '<span class="lb">' + txt.replace(/</g, "&lt;") + (lock ? " 🔒" : "") + "</span>";
      li.appendChild(n); lis.appendChild(li);
    });
    side.appendChild(lis);
    /* ADMIN: mindig a menü legalján, a többi ponttól elválasztva */
    var adm = document.createElement("ul"); adm.className = "csk-adm";
    adm.style.cssText = "list-style:none;margin:auto 0 0;padding:8px 0 0;border-top:1px solid var(--track);display:flex;flex-direction:column;gap:3px";
    var ali = document.createElement("li"), aa = document.createElement("a");
    aa.href = "admin.html"; aa.title = "ADMIN";
    if (/(^|\/)admin\.html$/.test(location.pathname)) aa.setAttribute("aria-current", "page");
    aa.innerHTML = svg(IC.admin) + '<span class="lb">ADMIN</span>';
    ali.appendChild(aa); adm.appendChild(ali); side.appendChild(adm);
    /* Az ADMIN gomb csak GST-nek, BL-nek, asszisztensnek (és adminnak) látszik: előbb a mentett jogosultságokból (nincs villanás), majd a belépés után pontosan */
    var ADM_OK = ["gts", "bl", "asszisztens", "admin"];
    function admShow(tags) { adm.style.display = (tags || []).some(function (t) { return ADM_OK.indexOf(t) > -1; }) ? "flex" : "none"; }
    try { admShow(JSON.parse(localStorage.getItem("csk_tags") || "[]")); } catch (e) { admShow([]); }
    (function waitCsk(n) {
      var c = window.CSK;
      if (c && c.ready) { Promise.resolve(c.ready).then(function () { admShow(c.tags); }); return; }
      if (n < 100) setTimeout(function () { waitCsk(n + 1); }, 100);
    })(0);
    document.body.appendChild(side);
    var bd = document.createElement("div"); bd.className = "csk-bd"; document.body.appendChild(bd);
    var mb = document.createElement("button"); mb.type = "button"; mb.className = "csk-mbtn"; mb.setAttribute("aria-label", "Menü");
    mb.innerHTML = svg('<path d="M4 7h16M4 12h16M4 17h16"/>'); host.insertBefore(mb, host.firstChild);
    var pt = 0;
    side.addEventListener("mouseenter", function () { clearTimeout(pt); side.classList.add("csk-peek"); });
    side.addEventListener("mouseleave", function (e) { clearTimeout(pt); if (document.documentElement.classList.contains("csk-lkon")) return; if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".csk-sub")) return; side.classList.remove("csk-peek"); });
    root.classList.add("csk-side", "csk-rail");
    function closeM() { root.classList.remove("csk-mopen"); }
    mb.addEventListener("click", function () { root.classList.toggle("csk-mopen"); });
    bd.addEventListener("click", closeM); side.addEventListener("click", function (e) { if (e.target.closest("a[href]") && mobile()) closeM(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeM(); });
    window.addEventListener("resize", function () { if (!mobile()) closeM(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Almenü: a lefelé nyíllal jelölt menüpontra kattintva lenyílnak az aloldalak */
(function () {
  var SUB = { "verseny.html": [["Erdélyi Incentive", "verseny.html#erdely"], ["Téli Incentive", "verseny.html#teli"], ["2026 Lengyelország karácsony", "verseny.html#lengyel"], ["Képek", "kepek.html", 1]]};
  if (window.__cskMap) { SUB = {}; window.__cskKids("menu").forEach(function (it) { var vis = window.__cskKids(it.id).filter(function (c) { return c.menu !== "hidden"; }); if (vis.length && it.menu !== "locked" && it.menu !== "hidden") SUB[it.href || ("#g-" + it.id)] = vis.map(function (c) { return [c.title, c.href || "#", c.menu === "locked" ? 1 : 0]; }); }); }   // csak akkor lesz lenyíló, ha van látható almenüpont
  function init() {
    var nav = document.querySelector(".topnav"); if (!nav) return;
    var st = document.createElement("style");
    st.textContent = ".csk-sub{position:fixed;z-index:60;min-width:210px;padding:6px;border-radius:14px;background:var(--bg,#fff);color:var(--ink,#111);border:1px solid var(--track,#ddd);box-shadow:0 10px 30px rgba(0,0,0,.18);opacity:0;transform:translateY(-6px);pointer-events:none;transition:opacity .16s ease,transform .16s ease}" +
      ".csk-sub.on{opacity:1;transform:none;pointer-events:auto}.csk-sub a{display:block;padding:9px 14px;border-radius:10px;color:inherit;text-decoration:none;font-weight:600;white-space:nowrap}.csk-sub a:hover,.csk-sub a:focus-visible{background:var(--track,#eee)}";
    st.textContent += ".csk-sub.inl{position:static;min-width:0;margin:0;padding:0;border:0;box-shadow:none;background:transparent;transform:none;border-radius:0;max-height:0;overflow:hidden;opacity:0;transition:max-height .26s ease,opacity .2s ease,margin .26s ease,padding .26s ease}.csk-sub.inl.on{margin:2px 0 6px;padding:2px 0;opacity:1}.csk-sub.inl.nt{transition:none}.csk-sub.inl a{transform:translateY(-4px);transition:transform .26s ease,background-color .2s ease}.csk-sub.inl.on a{transform:none}@media (prefers-reduced-motion:reduce){.csk-sub,.csk-sub a{transition:none!important}}.csk-sidebar .csk-sub.inl a{display:block!important;height:auto!important;padding:7px 12px 7px 49px!important;font-size:.9rem;font-weight:600;border-radius:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}html.csk-rail .csk-sidebar:not(.csk-peek) .csk-sub.inl{display:none}";
    st.textContent += ".csk-sub a.cur{background:var(--accent,#036);color:var(--on-accent,#fff)}html.csk-hastabs .vtabs,html.csk-hastabs .vtabs2,html.csk-hastabs #ktabs{display:none!important}";
    document.head.appendChild(st); document.documentElement.classList.add("csk-hastabs");
    var box = document.createElement("div"); box.className = "csk-sub"; document.body.appendChild(box);
    st.textContent += ".csk-chev{display:inline-flex;margin-left:auto;padding-left:6px;opacity:.75;transition:transform .2s ease}.csk-chev svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}a.csk-open .csk-chev{transform:rotate(180deg)}.topnav .csk-chev{margin-left:4px;padding-left:0;vertical-align:middle}html.csk-rail .csk-sidebar:not(.csk-peek) .csk-chev{display:none}";
    var cur = null;
    function hide() {
      if (box.classList.contains("inl") && box.classList.contains("on") && box.parentNode) {
        var g = box.cloneNode(true); g.style.maxHeight = box.scrollHeight + "px"; box.parentNode.insertBefore(g, box);
        box.classList.add("nt"); box.classList.remove("on"); box.style.maxHeight = "0px"; void box.offsetWidth; box.classList.remove("nt");
        void g.offsetWidth; g.classList.remove("on"); g.style.maxHeight = "0px"; setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 320);
      } else box.classList.remove("on");
      if (cur) { cur.classList.remove("csk-open"); cur.setAttribute("aria-expanded", "false"); } cur = null;
    }
    document.querySelectorAll(".topnav li > a[href], .csk-sidebar li > a[href]").forEach(function (a) {
      var fullH = a.getAttribute("href") || "", key = fullH.split("#")[0]; var items = SUB[fullH] || SUB[key]; if (!items) return;
      var ch = document.createElement("span"); ch.className = "csk-chev"; ch.setAttribute("aria-hidden", "true"); ch.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>'; a.appendChild(ch);
      a.setAttribute("aria-haspopup", "true"); a.setAttribute("aria-expanded", "false");
      a.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault(); e.stopPropagation();
        if (cur === a) { hide(); a.setAttribute("aria-expanded", "false"); return; }
        hide(); open(); a.setAttribute("aria-expanded", "true");
      });
      function open() {
        cur = a; a.classList.add("csk-open"); box.textContent = "";
        var list = items.slice();   // nincs automatikus „saját oldal" sor: a szülő oldalát az Oldaltérképen aloldalként kell felvenni
        list.forEach(function (it) { var l = document.createElement("a");
          if (it[2]) { l.textContent = it[0] + " 🔒"; l.setAttribute("aria-disabled", "true"); l.title = "Lezárva"; l.style.cssText = "opacity:.55;cursor:pointer"; l.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); window.__cskLocked(it[0], null, e); }); box.appendChild(l); return; }
          l.href = it[1]; l.textContent = it[0];
          var h = location.hash, onPage = location.pathname.split("/").pop() === key;
          var curKey = ""; try { curKey = key === "csapatkassza.html" ? (h === "#flotta" || h === "#iroda" ? h : "#kassza") : key === "verseny.html" ? (h === "#teli" || h === "#lengyel" ? h : "#erdely") : key === "admin.html" ? (h || "#konyveles") : (h ? h : (sessionStorage.getItem("tj_view") === "as" ? "#asszisztens" : "#elemzesek")); } catch (e) {}
          if (onPage && it[1].slice(it[1].indexOf("#")) === curKey) l.className = "cur";
          box.appendChild(l); });
        var r = a.getBoundingClientRect(), sd = !!a.closest(".csk-sidebar");
        if (sd) { box.classList.add("inl", "nt"); box.classList.remove("on"); box.style.maxHeight = "0px"; box.style.top = box.style.left = ""; a.parentNode.appendChild(box); void box.offsetWidth; box.classList.remove("nt"); box.classList.add("on"); box.style.maxHeight = box.scrollHeight + "px"; return; }
        else { box.classList.remove("inl"); box.style.maxHeight = ""; document.body.appendChild(box); box.style.top = (r.bottom + 4) + "px"; box.style.left = Math.max(8, Math.min(r.left, innerWidth - 230)) + "px"; }
        box.classList.add("on");
      }
    });
    var sb = document.querySelector(".csk-sidebar");
    if (sb) sb.addEventListener("mouseleave", function () { if (cur && cur.closest(".csk-sidebar") && !document.documentElement.classList.contains("csk-mopen")) hide(); });
    document.addEventListener("click", function (e) { if (cur && !box.contains(e.target) && !cur.contains(e.target)) hide(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
    box.addEventListener("click", function () { setTimeout(hide, 0); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
(function () {
  if (window.__cskAnim) return; window.__cskAnim = 1;
  var rm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var st = document.createElement("style");
  st.textContent =
    "@keyframes cskPage{from{opacity:0}to{opacity:1}}@keyframes cskPageIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
    "@keyframes cskRip{from{transform:translate(-50%,-50%) scale(0);opacity:.35}to{transform:translate(-50%,-50%) scale(1);opacity:0}}" +
    "@keyframes cskPop{0%{transform:scale(1)}40%{transform:scale(.94)}100%{transform:scale(1)}}" +
    "body{animation:cskPage .35s ease backwards}" +
    "body.csk-leave{opacity:0;transition:opacity .18s ease}" +
    "button,summary,[role=button],[role=tab],select,input[type=submit],input[type=date],label{transition:transform .15s ease,filter .15s ease,box-shadow .2s ease,background-color .2s ease,border-color .2s ease,color .2s ease,opacity .2s ease}" +
    "button:not(:disabled):where(:not(.csk-w)):active,[role=button]:where(:not(.csk-w)):active,[role=tab]:where(:not(.csk-w)):active,input[type=submit]:where(:not(.csk-w)):active{transform:scale(.95)}" +
    "a{transition:color .2s ease,opacity .2s ease,background-color .2s ease}" +
    "a:active{opacity:.7}" +
    ".csk-rip{position:fixed;z-index:2147483000;width:140px;height:140px;border-radius:50%;background:currentColor;pointer-events:none;animation:cskRip .55s ease-out forwards}" +
    ".csk-pop{animation:cskPop .3s ease}" +
    "@keyframes cskIn{from{opacity:0}to{opacity:1}}" +
    "@keyframes cskDrop{from{opacity:0;transform:translateY(-8px);clip-path:inset(0 0 100% 0 round 14px)}to{opacity:1;transform:none;clip-path:inset(0 0 0 0 round 14px)}}" +
    ".csk-in{animation:cskIn .42s cubic-bezier(.22,1,.36,1) both}" +
    ".csk-drop{animation:cskDrop .3s cubic-bezier(.22,1,.36,1) both!important}" +
    "input,select,textarea{transition:border-color .2s ease,box-shadow .2s ease,background-color .2s ease}" +
    "input:focus,select:focus,textarea:focus{box-shadow:0 0 0 3px rgba(120,150,255,.25)}" +
    "button:not(:disabled):hover,summary:hover,[role=tab]:hover{filter:brightness(1.07)}" +
    "input[type=checkbox],input[type=radio]{transition:transform .15s ease}" +
    "input[type=checkbox]:active,input[type=radio]:active{transform:scale(.8)}" +
    "@media (prefers-reduced-motion:reduce){.csk-in,.csk-drop,body,body.csk-leave,.csk-rip,.csk-pop{animation:none!important;transition:none!important}.csk-rip{display:none}}";
  document.head.appendChild(st);
  if (rm) return;
  var SEL = "button,a,summary,[role=button],[role=tab],label,select,input,.tab,.mt,.zm>button";
  /* A kattintás-hullám (csk-rip) és a kattintásra ugráló elem (csk-pop) kikerült: zavaró volt. */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var h = a.getAttribute("href") || "";
    if (a.target === "_blank" || a.hasAttribute("download") || /^(#|mailto:|tel:|javascript:)/.test(h) || a.origin !== location.origin) return;
    if (a.pathname === location.pathname && a.search === location.search) return;
    e.preventDefault(); document.body.classList.add("csk-leave");
    setTimeout(function () { location.href = a.href; }, 170);
  });
  /* Széles gomb (listasor, kártya) lenyomáskor nem zsugorodik: ott az 5% látható ugrás lenne. A lenyílók: lenyilo.js. */
  document.addEventListener("pointerdown", function (e) { var b = e.target.closest && e.target.closest("button,[role=button],[role=tab],input[type=submit]"); if (b) b.classList.toggle("csk-w", b.offsetWidth > 200); }, true);
  /* Bármi, ami a felhasználó művelete után megjelenik (felnyíló panel, új sor, fülváltás), helyben áttűnik (elmozdulás nincs: a tulajdonost zavarta) */
  var lastIn = 0, t0 = Date.now();
  ["pointerdown", "keydown", "change"].forEach(function (n) { document.addEventListener(n, function () { lastIn = Date.now(); }, true); });
  function animIn(el) {
    if (el.nodeType !== 1 || /^(SCRIPT|STYLE|LINK|OPTION|TR|TD|TH|LI|BR)$/.test(el.tagName) || /csk-/.test(el.className || "")) return;
    var cs = getComputedStyle(el); if (cs.display === "none" || (cs.animationName && cs.animationName !== "none")) return;
    el.classList.add(el.closest(".zm") && el.classList.contains("panel") ? "csk-drop" : "csk-in");
    setTimeout(function () { el.classList.remove("csk-in", "csk-drop"); }, 600);
  }
  new MutationObserver(function (ms) {
    if (Date.now() - lastIn > 1500 || Date.now() - t0 < 500) return;
    var added = [];
    ms.forEach(function (m) {
      if (m.type === "attributes") { if (m.attributeName === "hidden" && !m.target.hidden) animIn(m.target); }
      else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) added.push(n); });
    });
    if (added.length && added.length <= 3) added.forEach(animIn);
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("pageshow", function (e) { if (e.persisted) document.body.classList.remove("csk-leave"); });
})();

/* Csapat-logók a fejlécben a „Csikós BL csapat” felirat előtt: csikós → Csikós csapat főoldala, oroszlán → Ónodi csapat (Start bónusz) */
(function () {
  function go() {
    var b = document.querySelector(".topnav .brand"); if (!b || document.querySelector(".csk-logos")) return;
    var st = document.createElement("style");
    st.textContent = ".csk-logos{display:inline-flex;align-items:center;gap:6px;margin-right:10px;flex:none}" +
      ".csk-logos a{display:inline-flex;width:34px;height:34px;border-radius:50%;align-items:center;justify-content:center;transition:transform .18s ease,background .2s ease}" +
      ".csk-logos a:hover{transform:scale(1.1);background:var(--track,#e5e5e5)}.csk-logos a:focus-visible{outline:3px solid var(--accent,#003366);outline-offset:2px}" +
      ".csk-logos .lg-k{display:block;width:30px;height:30px;background:var(--ink,#003366);-webkit-mask:url(ikon/csikos-96.png?v=2) center/contain no-repeat;mask:url(ikon/csikos-96.png?v=2) center/contain no-repeat}" +
      ".csk-logos img{width:26px;height:26px;display:block}.csk-logos a.lg-o,.csk-logos a.lg-c{background:#eaf3ff}.csk-logos a.lg-o:hover,.csk-logos a.lg-c:hover{background:#d6e8ff}.csk-logos a.lg-c .lg-k{background:#003366;width:26px;height:26px}.csk-logos a.lg-f{background:#eaf3ff}.csk-logos a.lg-f:hover{background:#d6e8ff}.csk-logos .lg-v{display:block;width:22px;height:22px;background:#0f7a45;-webkit-mask:url(ikon/villam-96.png) center/contain no-repeat;mask:url(ikon/villam-96.png) center/contain no-repeat}" +
      "@media (max-width:640px){.topnav .csk-logos{display:inline-flex!important}}";
    document.head.appendChild(st);
    var w = document.createElement("span"); w.className = "csk-logos";
    var a1 = document.createElement("a"); a1.className = "lg-c"; a1.href = "index.html"; a1.title = "Csikós csapat"; a1.setAttribute("aria-label", "Csikós csapat főoldala");
    var k = document.createElement("span"); k.className = "lg-k"; a1.appendChild(k);
    var a2 = document.createElement("a"); a2.className = "lg-o"; a2.href = "onodicsapat.html"; a2.title = "Ónodi csapat"; a2.setAttribute("aria-label", "Ónodi csapat – Start bónusz");
    var im = document.createElement("img"); im.src = "ikon/oroszlan-96.png"; im.alt = ""; a2.appendChild(im);
    var a3 = document.createElement("a"); a3.className = "lg-f"; a3.href = "http://felbercsapat.hu/"; a3.title = "Felber csapat"; a3.setAttribute("aria-label", "Felber csapat"); var vv = document.createElement("span"); vv.className = "lg-v"; a3.appendChild(vv);
    w.appendChild(a1); w.appendChild(a2); w.appendChild(a3); b.parentNode.insertBefore(w, b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();

/* Belépés (Google) – csak betöltés, a logika az auth.js-ben */
(function(){
  try{
    var k=(location.pathname.split("/").pop()||"index.html"),a=JSON.parse(localStorage.getItem("csk_acc")||"{}"),r=a[k],u=JSON.parse(localStorage.getItem("csk_tags")||"[]");
    if(self===top&&r&&r!=="public"&&!(u.length&&(u.indexOf("admin")>=0||r==="any"||(typeof r!=="string"&&u.some(function(t){return r.indexOf(t)>=0}))))){
      var st=document.createElement("style");st.textContent="html.csk-prelock body > *:not(#csk-lock){visibility:hidden!important}";document.head.appendChild(st);document.documentElement.classList.add("csk-prelock");
    }
  }catch(e){}
  var s=document.createElement("script");s.type="module";s.src="auth.js?v=19";document.head.appendChild(s);
})();

/* Revamp: anime.js (helyi anime.min.js) – lépcsőzetes beúszás, számlálók, haladássávok + finom vizuális frissítés.
   Csak :where()-es (0 specificitású) alapstílusok, így az oldalak saját szabályai mindig erősebbek. */
(function () {
  if (window.__cskRv || self !== top) return; window.__cskRv = 1;
  var rm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var st = document.createElement("style");
  st.textContent =
    ":root{--csk-shc:0,30,60;--csk-ease:cubic-bezier(.22,1,.36,1)}" +
    "@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--csk-shc:0,0,0}}:root[data-theme=dark]{--csk-shc:0,0,0}" +
    "body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}" +
    ":where(h1,h2,h3){text-wrap:balance}:where(p,.lead,.note){text-wrap:pretty}" +
    "::selection{background:color-mix(in srgb,var(--hot,#ff3399) 26%,transparent)}" +
    "html{scrollbar-color:color-mix(in srgb,var(--ink,#036) 22%,transparent) transparent}" +
    /* Felületek: halk, kétrétegű árnyék */
    ":where(.card,.tile,.kpi,.news .item){box-shadow:0 1px 2px rgba(var(--csk-shc),.05),0 8px 24px -14px rgba(var(--csk-shc),.22);transition:transform .3s var(--csk-ease),box-shadow .3s ease,background-color .2s ease,border-color .2s ease}" +
    ":where(a.card,a.tile,.news .item,.tile[onclick],.card[onclick],.kpi[onclick]):hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(var(--csk-shc),.06),0 16px 32px -14px rgba(var(--csk-shc),.3)}" +
    /* Fejléc: áttetsző, elmosott háttér; görgetéskor finom árnyék */
    "html .topnav{background:color-mix(in srgb,var(--bg,#fff) 80%,transparent);-webkit-backdrop-filter:saturate(1.6) blur(14px);backdrop-filter:saturate(1.6) blur(14px);transition:box-shadow .25s ease,padding-left .22s ease}" +
    "html.csk-scr .topnav{box-shadow:0 10px 30px -18px rgba(var(--csk-shc),.35)}" +
    /* Gombok, sorok */
    ":where(.btn,a.btn,button.primary,.pri):not(:disabled):hover{transform:translateY(-1px)}" +
    ":where(.btn,a.btn,button.primary,.pri){transition:transform .2s var(--csk-ease),filter .15s ease,box-shadow .2s ease,background-color .2s ease,color .2s ease}" +
    ":where(table) tbody tr:hover{background-color:color-mix(in srgb,var(--accent,#036) 5%,transparent)}" +
    ":where(.pill,.chip){transition:transform .2s var(--csk-ease),background-color .2s ease}" +
    "@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}" +
    "[data-rv='0']{opacity:0!important}" +
    "@media (prefers-reduced-motion:reduce){:where(.card,.tile,.kpi,.news .item,.btn):hover{transform:none!important}}";
  document.head.appendChild(st);
  function onScr() { document.documentElement.classList.toggle("csk-scr", scrollY > 4); }
  addEventListener("scroll", onScr, { passive: true }); onScr();
  if (rm) return;

  var A = null, t0 = Date.now(), lastAct = 0, lastKey = 0;
  ["pointerdown", "change"].forEach(function (n) { document.addEventListener(n, function () { lastAct = Date.now(); }, true); });
  ["keydown", "input"].forEach(function (n) { document.addEventListener(n, function () { lastKey = Date.now(); }, true); });
  /* Animálunk: betöltéskor, adatbetöltéskor (első 10 mp) és felhasználói művelet után; háttérfrissítésnél és gépelés közben nem. */
  function live() { var n = Date.now(); return n - lastKey > 900 && (n - t0 < 10000 || n - lastAct < 1500); }

  var CAND = ".card,.tile,.kpi,.news .item,.hero,main h1,.closes li,.links li,#csk-gate form > *";
  var SKIP = ".csk-sidebar,.topnav,.csk-sub,#csk-lock,dialog,[role=dialog],.csk-in,.csk-drop";
  var pend = [], all = [];
  function rect(el) { var r = el.getBoundingClientRect(); return r.width || r.height ? r : null; }
  function tag(el) {
    if (el.__rv || el.closest(SKIP) || !rect(el)) return;
    var p = el.parentElement && el.parentElement.closest("[data-rv]"); if (p && p.__rv) return;
    el.__rv = 1; el.__rvO = parseFloat(getComputedStyle(el).opacity) || 1;
    el.setAttribute("data-rv", "0"); all.push(el); io.observe(el);
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); pend.push(e.target); } });
    if (pend.length) requestAnimationFrame(flush);
  }, { rootMargin: "0px 0px -6% 0px" });
  function show(el) { el.removeAttribute("data-rv"); el.style.removeProperty("opacity"); el.style.removeProperty("translate"); }
  function flush() {
    var q = pend.splice(0); if (!q.length) return;
    if (!A) { q.forEach(show); return; }
    q.sort(function (a, b) { return (a.__y = a.getBoundingClientRect().top) - (b.__y = b.getBoundingClientRect().top); });
    q.forEach(function (el, i) {
      var o = { v: 0 }, to = el.__rvO; el.style.opacity = "0"; el.removeAttribute("data-rv");
      A.animate(o, { v: 1, duration: 560, delay: Math.min(i * 45, 360), ease: "outCubic",
        onUpdate: function () { el.style.opacity = String(to * o.v); el.style.translate = "0 " + ((1 - o.v) * 14).toFixed(2) + "px"; },
        onComplete: function () { show(el); } });
      bars(el, 1); nums(el, 1);
    });
  }

  /* Számlálók: nagy (≥20px) számok 0-ról a végértékig */
  var NRE = /^\s*([+\-−]?)(\d{1,3}(?:[   .]\d{3})+|\d+)(?:,(\d+))?(\s*(?:%|Ft|e\s?Ft|M\s?Ft|MFt|db|ES|egység|nap|pont|pt|fő|M|millió)?)\s*$/i;
  function num(el) {
    if (el.childElementCount || el.closest(SKIP + ",[data-rv],input,textarea,select,option,button,.topnav")) return;
    var tx = el.textContent; if (!tx || tx.length > 24 || el.__w === tx) return;
    var m = NRE.exec(tx); if (!m) return;
    var sep = (m[2].match(/[   .]/) || [""])[0], dec = m[3] ? m[3].length : 0;
    var val = parseFloat(m[2].replace(/[   .]/g, "") + (dec ? "." + m[3] : ""));
    if (!val || (!m[4].trim() && !sep && val >= 1900 && val <= 2100 && !dec)) return;
    var r = el.getBoundingClientRect(); if (!r.width || r.top > innerHeight || r.bottom < 0 || parseFloat(getComputedStyle(el).fontSize) < 20) return;
    var lead = tx.slice(0, tx.indexOf(m[1] + m[2])), tail = tx.slice(tx.indexOf(m[2]) + m[2].length);
    function fmt(v) {
      var s = v.toFixed(dec), ip = s.split(".")[0], fp = s.split(".")[1];
      if (sep) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
      return lead + m[1] + ip + (dec ? "," + fp : "") + tail.replace(/^,\d+/, "");
    }
    var o = { v: 0 }, final = tx; el.__w = fmt(0); el.textContent = el.__w;
    var an = A.animate(o, { v: val, duration: 1100, ease: "outExpo",
      onUpdate: function () { if (el.textContent !== el.__w) { an.pause(); return; } el.__w = fmt(o.v); el.textContent = el.__w; },
      onComplete: function () { if (el.textContent === el.__w) { el.textContent = final; el.__w = final; } } });
  }
  function nums(root, force) {
    if (!A || !(force || live())) return;
    var els = root.matches && root.childElementCount === 0 ? [root] : root.querySelectorAll("b,strong,span,div,p,h1,h2,h3,h4,dd,output");
    for (var i = 0; i < els.length; i++) if (!els[i].childElementCount) num(els[i]);
  }

  /* Haladássávok: a kitöltés balról jobbra „söpör” be (clip-path, a szélességet nem bántjuk).
     Minden sáv külön indul, amikor görgetéskor a képernyőre ér; az egyszerre látszók kis lépcsőzéssel. */
  function kidsOf(p) { return [].slice.call(p.children).map(function (k) { return { k: k, c: k.style.clipPath }; }); }
  function clipAll(p, x, W) {
    var pr = p.getBoundingClientRect();
    p.__kids.forEach(function (d) {
      var r = d.k.getBoundingClientRect(), l = r.left - pr.left, w = r.width, vis = Math.max(0, Math.min(w, x - l));
      d.k.style.clipPath = "inset(0 " + (w - vis).toFixed(1) + "px 0 0)";
    });
  }
  var bq = [], bw = [];
  var bio = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { bio.unobserve(e.target); bq.push(e.target); } });
    if (!bq.length) return;
    bw = bw.filter(function (p) { return bq.indexOf(p) < 0; });
    var q = bq.splice(0).sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
    q.forEach(function (p, i) {
      var o = { v: 0 }, W = p.getBoundingClientRect().width;
      A.animate(o, { v: 1, duration: 1000, delay: 80 + Math.min(i * 90, 540), ease: "inOutQuart",
        onUpdate: function () { clipAll(p, o.v * W, W); },
        onComplete: function () { p.__kids.forEach(function (d) { d.k.style.clipPath = d.c || ""; }); } });
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.6 });
  function bars(root, force) {
    if (!A || !(force || live())) return;
    var fs = root.querySelectorAll ? root.querySelectorAll("[style*='width']") : [], seen = [];
    for (var i = 0; i < fs.length; i++) {
      var f = fs[i], p = f.parentElement; if (!/%\s*$/.test(f.style.width) || !p) continue;
      /* a szakaszok lehetnek egy belső rétegben is (pl. .bar > .sgs > i): a legközelebbi vágó (overflow:hidden) szülőig megyünk fel */
      for (var up = 0; up < 3 && p.parentElement && getComputedStyle(p).overflow === "visible"; up++) p = p.parentElement;
      if (p.__sw || seen.indexOf(p) >= 0) continue;
      var pr = p.getBoundingClientRect(); if (pr.height > 28 || pr.width < 60 || getComputedStyle(p).overflow === "visible") continue;
      seen.push(p);
    }
    seen.forEach(function (p) { p.__sw = 1; p.__kids = kidsOf(p); clipAll(p, 0); bio.observe(p); bw.push(p); });
  }
  /* Gyors görgetésnél (ugrásnál) átugrott sávok: azonnal teljesek, ne maradjanak üresen */
  var bt = 0;
  addEventListener("scroll", function () {
    if (bt || !bw.length) return;
    bt = requestAnimationFrame(function () {
      bt = 0;
      bw = bw.filter(function (p) {
        if (!p.isConnected) return false;
        if (p.getBoundingClientRect().bottom > 0) return true;
        bio.unobserve(p); p.__kids.forEach(function (d) { d.k.style.clipPath = d.c || ""; }); return false;
      });
    });
  }, { passive: true, capture: true });

  /* Kampánynaptár kereke: betöltéskor cikkelyenként (az óramutató szerint) beúszik, utána a heti gyűrű szakaszonként kitöltődik.
     Kattintáskor (újrarajzoláskor) nem animál újra. */
  var whDone = 0, whT0 = 0, whW = null, de = document.documentElement, WH_TOTAL = 3600;
  /* Amíg a kerék animációja el nem indul, a kerék rejtve marad (különben betöltéskor bevillan). */
  st.textContent += "html.csk-whwait #wheel>*{opacity:0}";
  de.classList.add("csk-whwait");
  function whFree() { de.classList.remove("csk-whwait"); }
  setTimeout(function () { if (!whT0) { whDone = 1; whFree(); } }, 6000);
  /* Az oldal betöltés közben többször is újrarajzolja a kereket (alapadatok, majd az adatbázis válasza).
     Ilyenkor az animáció az új kereken onnan folytatódik, ahol tartott. Felhasználói kattintásnál nincs animáció. */
  function wheel() {
    var w = document.getElementById("wheel"); if (!w || !A || w === whW) return;
    whW = w;
    if (whDone) return;
    var now = Date.now();
    if (now - lastAct < 1500) { whDone = 1; whFree(); return; }
    if (!whT0) whT0 = now;
    var el = now - whT0; if (el >= WH_TOTAL) { whDone = 1; whFree(); return; }
    var sgs = [].slice.call(w.querySelectorAll(".sg")), rest = [].slice.call(w.children).filter(function (n) { return sgs.indexOf(n) < 0; });
    var wks = [].slice.call(w.querySelectorAll(".wk"));
    function run(n, D, U, set, clear) {
      if (el >= D + U) return;
      var t = el > D ? (el - D) / U : 0, o = { v: 1 - Math.pow(1 - t, 3) };
      set(n, o.v);
      A.animate(o, { v: 1, duration: U * (1 - t), delay: Math.max(0, D - el), ease: t ? "outQuad" : "outQuart",
        onUpdate: function () { set(n, o.v); }, onComplete: function () { clear(n); } });
    }
    function sgSet(g, v) { g.style.transition = "none"; g.style.transformBox = "view-box"; g.style.transformOrigin = "300px 300px"; g.style.opacity = String(v); g.style.scale = String(.93 + .07 * v); }
    function sgClr(g) { ["opacity", "scale", "transform-box", "transform-origin", "transition"].forEach(function (k) { g.style.removeProperty(k); }); }
    function opSet(n, v) { n.style.transition = "none"; n.style.opacity = String(v); }
    function opClr(n) { n.style.removeProperty("opacity"); n.style.removeProperty("transition"); }
    sgs.forEach(function (g, i) { run(g, 150 + i * 130, 1100, sgSet, sgClr); });
    wks.forEach(function (c, i) { run(c, 700 + i * 40, 500, opSet, opClr); });
    rest.forEach(function (n) { run(n, 150 + 12 * 130 + 200, 800, opSet, opClr); });
    whFree();
  }

  function scan(root) {
    if (!root.querySelectorAll) return;
    if (root.matches && root.matches(CAND)) tag(root);
    root.querySelectorAll(CAND).forEach(tag);
    wheel();
  }
  var mq = [], mt = 0;
  new MutationObserver(function (ms) {
    if (!whDone) wheel(); /* még a kirajzolás előtt, különben az újrarajzolt kerék bevillan */
    if (!live()) return;
    ms.forEach(function (m) {
      if (m.target.nodeType === 1 && m.addedNodes.length && m.target.childElementCount === 0) mq.push(m.target); /* szövegcsere (adatbetöltés) */
      m.addedNodes.forEach(function (n) { if (n.nodeType === 1) mq.push(n); });
    });
    if (mq.length && !mt) mt = requestAnimationFrame(function () {
      mt = 0; var q = mq.splice(0);
      q.forEach(function (n) { if (!n.isConnected) return; scan(n); if (!n.closest("[data-rv]") && rect(n)) { nums(n); bars(n); } });
    });
  }).observe(document.body, { subtree: true, childList: true });

  scan(document.body);
  function ready() { A = window.anime; window.cskAnime = A; if (pend.length) flush(); nums(document.body); bars(document.body); wheel(); }
  var s = document.createElement("script"); s.src = "anime.min.js?v=4.5.0";
  s.onload = ready;
  s.onerror = function () { all.forEach(show); pend.length = 0; whDone = 1; whFree(); };
  document.head.appendChild(s);
  setTimeout(function () { if (!A) all.forEach(show); }, 2500);
})();

/* Telefonos biztonsági háló (minden oldalra):
   1) a felső menüsor ne lógjon ki: a lenyílók és a Kilépés gomb ikonos lesz, a logók zsugorodnak
   2) a képernyőnél szélesebb táblázat vízszintesen görgethető dobozba kerül (nem lóg ki az oldal)
   3) hosszú szavak (e-mail, link) törhetnek a szövegben, a képek nem lehetnek szélesebbek a képernyőnél */
(function () {
  var st = document.createElement("style");
  st.textContent =
    "@media (max-width:640px){" +
      ".topnav{padding-right:0!important}.topnav .in{gap:6px!important;min-width:0;padding-left:8px!important;padding-right:8px!important}" +
      ".topnav .zm>button{display:inline-flex;align-items:center;justify-content:center;height:40px;min-width:48px;padding:0 10px!important;gap:3px!important}" +
      ".topnav .zm.dv:not(.vk)>button>span:first-child{font-size:0!important;line-height:0}" +
      ".topnav .zm.dv:not(.vk)>button>span:first-child::before{font-size:17px;line-height:1}" +
      ".topnav .zm.dv.vk>button .vk-l{display:none!important}.topnav .zm.dv.vk>button .vk-s{display:inline!important;font-size:0!important;line-height:0}.topnav .zm.dv.vk>button .vk-s::before{content:'\\1F4DD';font-size:17px;line-height:1}" +
      ".topnav .zm.dv:not(.vk)>button>span:first-child::before{content:'\\1F517'}" +
      ".topnav .csk-u button.csk-out{font-size:0!important;line-height:0!important;width:40px;height:40px;padding:0!important;display:inline-flex!important;align-items:center;justify-content:center;flex:none}" +
      ".topnav .csk-u button.csk-out::before{content:'';flex:none;display:block;width:18px;height:18px;margin-left:2px;background:currentColor;-webkit-mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4'/%3E%3Cpath d='M16 17l5-5-5-5'/%3E%3Cpath d='M21 12H9'/%3E%3C/svg%3E\") center/contain no-repeat;mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4'/%3E%3Cpath d='M16 17l5-5-5-5'/%3E%3Cpath d='M21 12H9'/%3E%3C/svg%3E\") center/contain no-repeat}" +
      "p,li,h1,h2,h3,h4,dd,dt,label,small,.st{overflow-wrap:break-word}" +
      "img,video,select,input,textarea{max-width:100%}" +
    "}" +
    ".csk-tw{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}";
  document.head.appendChild(st);

  function tagLogout() {
    document.querySelectorAll(".topnav .csk-u button:not(.csk-out)").forEach(function (b) {
      if ((b.textContent || "").trim() === "Kilépés") { b.classList.add("csk-out"); b.setAttribute("aria-label", "Kilépés"); b.title = "Kilépés"; }
    });
  }
  function wrapTables() {
    if (window.innerWidth > 760) return;
    document.querySelectorAll("table").forEach(function (t) {
      if (t.closest(".csk-tw") || t.closest(".topnav")) return;
      var p = t.parentElement; if (!p) return;
      for (var a = p; a && a !== document.body; a = a.parentElement) { var ox = getComputedStyle(a).overflowX; if (ox === "auto" || ox === "scroll") return; }
      if (getComputedStyle(t).display !== "table") return;   /* kártyásra alakított (display:block) táblákhoz nem nyúlunk */
      if (t.getBoundingClientRect().width <= p.clientWidth + 2) return;
      var w = document.createElement("div"); w.className = "csk-tw";
      p.insertBefore(w, t); w.appendChild(t);
    });
  }
  var q = 0;
  /* telefonon az oldalsáv helyén ugyanakkora bal margó legyen, mint a jobb (különben a szöveg a képernyő széléhez tapad) */
  function mirrorPad() {
    if (!document.body) return;
    var r = getComputedStyle(document.body).paddingRight;
    if (document.documentElement.style.getPropertyValue("--csk-mpl") !== r) document.documentElement.style.setProperty("--csk-mpl", r);
  }
  function run() { q = 0; mirrorPad(); tagLogout(); wrapTables(); }
  function soon() { if (!q) q = setTimeout(run, 250); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  window.addEventListener("load", soon);
  window.addEventListener("resize", soon);
  try { new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();

/* Telefonos fejléc két sorban (≤640px): 1. sor menü + csapatlogók + cím, 2. sor lenyílók, Vault, csengő, belépés/kilépés.
   A magasabb fejléc miatt a body felső margója ugyanennyivel nő (--csk-hh = a fejléc tényleges magassága). */
(function () {
  if (self !== top) return;
  var mq = window.matchMedia("(max-width:640px)"), st = document.createElement("style");
  st.textContent =
    "@media (max-width:640px){" +
      "html{scroll-padding-top:var(--csk-hh,97px)}" +
      "html .topnav{padding:env(safe-area-inset-top,0px) 0 0!important}" +
      "html .topnav .in{flex-wrap:wrap;align-content:flex-start;align-items:center;height:auto!important;min-height:96px;box-sizing:border-box;column-gap:6px!important;row-gap:2px!important;" +
        "padding:6px max(8px,env(safe-area-inset-right,0px)) 6px max(8px,env(safe-area-inset-left,0px))!important}" +
      /* sortörés, majd a 2. sor elején kitöltő: a gombok jobbra kerülnek */
      "html .topnav .in::after{content:'';order:1;flex:0 0 100%;height:0}" +
      "html .topnav .in::before{content:'';order:2;flex:1 1 0}" +
      "html .topnav .zm,html .topnav .csk-u{order:2;margin:0!important;position:static}" +
      "html .topnav .csk-u{gap:8px!important;min-height:40px}" +
      "html .topnav .csk-logos{flex:none!important;margin:0!important;gap:2px!important}" +
      "html .topnav .csk-logos a{flex:none;width:40px!important;height:40px!important}" +
      "html .topnav .brand{display:block!important;flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:clamp(.88rem,4.4vw,1.05rem)}" +
      "html .topnav .csk-u button,html .topnav .csk-u .csk-bell,html .topnav .csk-u .csk-vault{min-height:40px;box-sizing:border-box}" +
      "html .topnav .csk-u .csk-bell,html .topnav .csk-u .csk-vault{width:40px;height:40px;flex:none}" +
      /* a lenyíló panel a fejléchez igazodik, így a 2. sorból sem lóg ki */
      "html .topnav .zm .panel{left:auto!important;right:8px!important;top:calc(100% + 4px)!important;max-height:calc(100vh - var(--csk-hh,97px) - 16px);overflow-y:auto}" +
      "html .csk-sidebar{top:var(--csk-hh,97px)}html .csk-bd{top:var(--csk-hh,97px)}" +
      "html body .steps{top:var(--csk-hh,97px)}" +
      "html body .add-btn{top:calc(var(--csk-hh,97px) + 15px)}" +
    "}";
  document.head.appendChild(st);
  function init() {
    var nav = document.querySelector(".topnav"); if (!nav) return;
    var set = false;
    function fit() {
      var b = document.body;
      if (set) { b.style.removeProperty("padding-top"); set = false; }
      if (!mq.matches || !nav.offsetHeight) return;
      var h = nav.offsetHeight;
      document.documentElement.style.setProperty("--csk-hh", h + "px");
      b.style.setProperty("padding-top", (parseFloat(getComputedStyle(b).paddingTop) || 0) + h - 57 + "px", "important");
      set = true;
    }
    fit();
    window.addEventListener("resize", fit); window.addEventListener("load", fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(nav);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Hibabejelentő gomb (jobb alsó sarok, csak belépett csapattagoknak) – lásd hiba.js */
(function () {
  if (self !== top || document.querySelector('script[src^="hiba.js"]')) return;
  var s = document.createElement("script"); s.src = "hiba.js?v=3"; s.defer = true; document.head.appendChild(s);
})();

/* Telepíthető app (PWA): jegyzékfájl, szolgáltatás (sw.js), és egy egyszeri telepítési ajánlat telefonon a főoldalon */
(function () {
  if (self !== top) return;
  var h = document.head;
  function add(tag, at) { var e = document.createElement(tag); for (var k in at) e.setAttribute(k, at[k]); h.appendChild(e); return e; }
  if (!document.querySelector('link[rel="manifest"]')) add("link", { rel: "manifest", href: "manifest.webmanifest" });
  /* Ikon minden oldalra, ahol nincs saját (böngészőlap + főképernyő) */
  if (!document.querySelector('link[rel~="icon"]')) {
    add("link", { rel: "icon", type: "image/png", sizes: "32x32", href: "ikon/favicon-32.png?v=2", media: "(prefers-color-scheme: light)" });
    add("link", { rel: "icon", type: "image/png", sizes: "32x32", href: "ikon/favicon-dark-32.png?v=2", media: "(prefers-color-scheme: dark)" });
    add("link", { rel: "icon", type: "image/png", sizes: "48x48", href: "ikon/favicon-48.png?v=2" });
  }
  if (!document.querySelector('link[rel="apple-touch-icon"]')) add("link", { rel: "apple-touch-icon", href: "ikon/apple-touch-icon.png?v=2" });
  if (!document.querySelector('meta[name="theme-color"]')) add("meta", { name: "theme-color", content: "#001f3d" });
  if (!document.querySelector('meta[name="apple-mobile-web-app-capable"]')) { add("meta", { name: "apple-mobile-web-app-capable", content: "yes" }); add("meta", { name: "mobile-web-app-capable", content: "yes" }); add("meta", { name: "apple-mobile-web-app-title", content: "Csikós csapat" }); add("meta", { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" }); }
  if ("serviceWorker" in navigator && location.protocol === "https:" && !/^\/(blackjack|sikerfuzet)/.test(location.pathname)) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js", { scope: "/" }).catch(function () {}); });
  }
  var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var ls = { g: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, s: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; offer(); });
  function page() { return location.pathname.split("/").pop() || "index.html"; }
  function offer() {
    if (standalone || page() !== "index.html" || document.getElementById("csk-pwa")) return;
    if (!window.matchMedia || !matchMedia("(max-width: 900px)").matches) return;
    var until = +(ls.g("csk_pwa_no") || 0); if (until > Date.now()) return;
    var n = +(ls.g("csk_pwa_n") || 0) + 1; ls.s("csk_pwa_n", String(n)); if (n < 2) return;   // a második látogatástól
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
    if (!deferred && !ios) return;
    var st = document.createElement("style");
    st.textContent = "#csk-pwa{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9998;display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:16px;background:#003366;color:#fff;border:2px solid #00305a;box-shadow:0 10px 30px rgba(0,0,0,.4);font:15px/1.35 'Instrument Sans',system-ui,sans-serif;animation:cskPwa .35s ease}" +
      "#csk-pwa img{width:42px;height:42px;border-radius:10px;flex:none}#csk-pwa div{flex:1;min-width:0}#csk-pwa b{display:block}#csk-pwa small{color:#99bbdd}" +
      "#csk-pwa button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:9px 14px;cursor:pointer;background:#ff99cc;color:#001f3d;flex:none}#csk-pwa .x{background:none;color:#99bbdd;padding:6px 8px;font-size:1.3rem;line-height:1}" +
      "@keyframes cskPwa{from{transform:translateY(120%);opacity:0}to{transform:none;opacity:1}}";
    h.appendChild(st);
    var d = document.createElement("div"); d.id = "csk-pwa"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "App telepítése");
    d.innerHTML = '<img src="ikon/app-192.png" alt=""><div><b>Tedd ki a kezdőképernyőre!</b><small></small></div>' + (ios ? "" : '<button type="button" class="go">Telepítés</button>') + '<button type="button" class="x" aria-label="Most nem">×</button>';
    d.querySelector("small").textContent = ios ? "Koppints a Megosztás gombra (négyzet nyíllal), majd: „Főképernyőhöz adás”." : "Egy koppintással nyílik, mint egy app.";
    d.querySelector(".x").onclick = function () { ls.s("csk_pwa_no", String(Date.now() + 30 * 864e5)); d.remove(); };
    var go = d.querySelector(".go");
    if (go) go.onclick = function () { deferred.prompt(); deferred.userChoice.then(function () { deferred = null; d.remove(); ls.s("csk_pwa_no", String(Date.now() + 365 * 864e5)); }); };
    document.body.appendChild(d);
  }
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) window.addEventListener("load", function () { setTimeout(offer, 2500); });
  window.addEventListener("appinstalled", function () { ls.s("csk_pwa_no", String(Date.now() + 3650 * 864e5)); var d = document.getElementById("csk-pwa"); if (d) d.remove(); });
})();

(function () { if (document.querySelector('script[src^="lenyilo.js"]')) return; var s = document.createElement("script"); s.src = "lenyilo.js?v=1"; s.defer = true; document.head.appendChild(s); })();
/* Nézettség (használatmérő) – lásd nezet.js; iframe-ben nem fut */
(function () {
  if (self !== top || document.querySelector('script[src^="nezet.js"]')) return;
  var s = document.createElement("script"); s.src = "nezet.js?v=1"; s.defer = true; document.head.appendChild(s);
})();

/* Telefonos értesítések (csengő gomb a menüsorban, csak belépett csapattagoknak) – lásd ertesites.js */
(function () {
  if (self !== top || document.querySelector('script[src^="ertesites.js"]')) return;
  var s = document.createElement("script"); s.src = "ertesites.js?v=12"; s.defer = true; document.head.appendChild(s);
})();

/* Munkatársi profil (fejléc képe, világos / sötét mód más eszközről, elérhetőségek) – lásd profil.js. Beágyazott oldal maga tölti be, ha kell neki. */
(function () {
  if (self !== top || document.querySelector('script[src^="profil.js"]')) return;
  var s = document.createElement("script"); s.src = "profil.js?v=2"; s.defer = true; document.head.appendChild(s);
})();

/* Csontváz (skeleton) a „Betöltés…” feliratok helyén: a felirat láthatatlan, helyette csillogó sávok látszanak, amíg az oldal le nem cseréli a szöveget */
(function () {
  if (window.__cskSk) return; window.__cskSk = 1;
  var RE = /^\s*Betöltés(…|\.\.\.)?\s*$/;
  var st = document.createElement("style");
  st.textContent = ":root{--csk-sk:#e8edf4;--csk-skh:#f6f8fb}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--csk-sk:#0b3360;--csk-skh:#164a80}}:root[data-theme=dark]{--csk-sk:#0b3360;--csk-skh:#164a80}" +
    ".csk-sk{color:transparent!important;position:relative;min-height:46px}.csk-sk.csk-ski{display:inline-block;min-width:min(240px,60vw);vertical-align:middle}" +
    ".csk-sk::before{content:'';position:absolute;inset:0;min-height:46px;background:linear-gradient(100deg,var(--csk-sk) 30%,var(--csk-skh) 50%,var(--csk-sk) 70%);background-size:300% 100%;animation:cskSkw 1.25s ease-in-out infinite;" +
    "-webkit-mask:linear-gradient(#000 0 0) 0 0/92% 10px no-repeat,linear-gradient(#000 0 0) 0 18px/74% 10px no-repeat,linear-gradient(#000 0 0) 0 36px/52% 10px no-repeat;mask:linear-gradient(#000 0 0) 0 0/92% 10px no-repeat,linear-gradient(#000 0 0) 0 18px/74% 10px no-repeat,linear-gradient(#000 0 0) 0 36px/52% 10px no-repeat;border-radius:6px}" +
    "@keyframes cskSkw{0%{background-position:100% 0}100%{background-position:0 0}}@media (prefers-reduced-motion:reduce){.csk-sk::before{animation:none}}";
  document.head.appendChild(st);
  var on = [], busy = false;
  function scan() {
    busy = false;
    on = on.filter(function (e) { if (e.isConnected && RE.test(e.textContent)) return true; e.classList.remove("csk-sk", "csk-ski"); e.removeAttribute("aria-busy"); return false; });
    if (!document.body) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.nodeValue.indexOf("Betöltés") > -1 ? 1 : 3; } }), n;
    while ((n = w.nextNode())) {
      var e = n.parentElement; if (!e || e.classList.contains("csk-sk") || /^(BUTTON|OPTION|TITLE|SCRIPT|STYLE|A|LABEL)$/.test(e.tagName) || e.closest(".lpage")) continue;
      if (!RE.test(e.textContent)) continue;
      e.classList.add("csk-sk"); if (getComputedStyle(e).display === "inline") e.classList.add("csk-ski");
      e.setAttribute("aria-busy", "true"); on.push(e);
    }
  }
  function soon() { if (!busy) { busy = true; requestAnimationFrame(scan); } }
  function start() { scan(); try { new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {} }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();

/* Képek csontváza: amíg egy kép nem töltött be, a helyén csillogó blokk látszik */
(function () {
  if (window.__cskImgSk) return; window.__cskImgSk = 1;
  var st = document.createElement("style");
  st.textContent = "img.csk-isk{background:linear-gradient(100deg,var(--csk-sk,#e8edf4) 30%,var(--csk-skh,#f6f8fb) 50%,var(--csk-sk,#e8edf4) 70%);background-size:300% 100%;animation:cskSkw 1.25s ease-in-out infinite;color:transparent}";
  document.head.appendChild(st);
  function mark(img) {
    if (img.__csk || img.complete && img.naturalWidth) return; img.__csk = 1;
    img.classList.add("csk-isk");
    var done = function () { img.classList.remove("csk-isk"); };
    img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true });
  }
  function scan(root) { (root.querySelectorAll ? root.querySelectorAll("img") : []).forEach(mark); if (root.tagName === "IMG") mark(root); }
  function start() {
    scan(document);
    try { new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === "attributes") { m.target.__csk = 0; mark(m.target); } else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); }); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] }); } catch (e) {}
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();

/* A régi futó betöltő-csík (.ldbar) kikapcsolva: a betöltést mindenhol csontváz jelzi */
(function () { var s = document.createElement("style"); s.textContent = ".ldbar{display:none!important}"; document.head.appendChild(s); })();
