/* Betöltés minden oldalhoz csontvázzal (skeleton): az oldal vázlata csillogó blokkokkal látszik, amíg a tartalom be nem töltött.
   A fejlécben, szinkron töltődik, így frissítéskor sem villan fel előbb az oldal.
   Lépések: oldal → belépés → adatok → összeállítás; a végén a két fél a középvonaltól széthúzódik.
   Kézi használat (pl. admin): window.CSKLP.open(felirat, cím) / step(szöveg) / done() / fail(szöveg). */
/* Világos / sötét mód (Profilom oldal): az első kirajzolás előtt teszi a <html>-re, így nem villan. Tár: localStorage csk_tema ("light" / "dark"; nincs = a rendszer szerint),
   csk_tema_at = mikor választotta (a profil.js ezzel dönt, hogy egy másik eszköz választása frissebb-e). Ugyanez a rész a stilus.js-ben és a toltes.js-ben is benne van
   (nem minden oldal tölti mindkettőt), rövid mása az offline.html-ben: együtt módosítsd. A Vault, a játékok és a Sikerfüzet szándékosan kimarad. */
(function () {
  if (window.cskTema || /^\/(vault|tyukudvar|orszagvaros|mikulas|blackjack|felbercsapat|sikerfuzet)/.test(location.pathname)) return;
  var de = document.documentElement, K = "csk_tema", papir = false;
  function get() { try { var v = localStorage.getItem(K); return v === "light" || v === "dark" ? v : ""; } catch (e) { return ""; } }
  function rak() { var v = papir ? "light" : get(); if (v) de.setAttribute("data-theme", v); else de.removeAttribute("data-theme"); }
  function szol() { rak(); try { window.dispatchEvent(new Event("csk-tema")); } catch (e) {} }
  window.cskTema = {
    get: get,
    set: function (v, at) { try { if (v === "light" || v === "dark") localStorage.setItem(K, v); else localStorage.removeItem(K); localStorage.setItem(K + "_at", String(at || Date.now())); } catch (e) {} szol(); },
    at: function () { try { return +localStorage.getItem(K + "_at") || 0; } catch (e) { return 0; } },
    sotet: function () { var v = get(); return v ? v === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); }
  };
  if (get()) rak();
  window.addEventListener("storage", function (e) { if (e.key === K || e.key === null) szol(); });   // másik lap vagy a beágyazott oldal (iframe) is azonnal átáll
  window.addEventListener("beforeprint", function () { if (get() === "dark") { papir = true; rak(); } });   // papíron mindig világos
  window.addEventListener("afterprint", function () { if (papir) { papir = false; rak(); } });
})();
/* Korai indítás minden oldalon (az iframe-es oldalakon is): a Firebase fájlok, a beállításfájl és az Apps Script szerverkapcsolat már az oldal fejlécében elindul,
   párhuzamosan egymással és az oldal saját kódjával, nem egymás után. (Az auth.js verziója: az anim.js-ben lévő hivatkozással egyezzen.) */
(function () {
  try {
    if (window.__cskPre) return; window.__cskPre = 1;
    var h = document.head || document.documentElement, V = "https://www.gstatic.com/firebasejs/10.14.1/";
    var lk = function (rel, href, x) { var l = document.createElement("link"); l.rel = rel; l.href = href; for (var k in (x || {})) l.setAttribute(k, x[k]); h.appendChild(l); };
    ["https://script.google.com", "https://script.googleusercontent.com", "https://www.gstatic.com", "https://firestore.googleapis.com"].forEach(function (u) { lk("preconnect", u, { crossorigin: "" }); });
    ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].forEach(function (f) { lk("modulepreload", V + f); });
    lk("modulepreload", "auth.js?v=19");
    lk("preload", "firebase-config.json", { as: "fetch", crossorigin: "anonymous" });
  } catch (e) {}
})();
(function () {
  try {
    if (window.CSKLP) return;
    if (self !== top) {   // beágyazott (iframe) oldalban nincs saját betöltő: azt a főoldal (admin) teljes ablakos betöltője fedi, ami addig tart, amíg az oldal "kész" jelzést nem küld
      var posted = false, lastMut = Date.now(), pendE = 0, ofE = window.fetch;
      window.CSKREADY = function () { if (posted) return; posted = true; try { parent.postMessage({ cskReady: 1 }, location.origin); } catch (e) {} };
      if (ofE) window.fetch = function (u) {
        var s = String((u && u.url) || u); if (!/script\.google(usercontent)?\.com/.test(s)) return ofE.apply(this, arguments);
        pendE++; var p = ofE.apply(this, arguments), d = function () { pendE--; lastMut = Date.now(); }; p.then(d, d); return p;
      };
      try { new MutationObserver(function () { lastMut = Date.now(); }).observe(document, { childList: true, subtree: true, characterData: true }); } catch (e) {}
      // Azok az oldalak, amelyek maguk jeleznek (window.CSK_HOLD = true; majd CSKREADY()), a jelzésükre várunk (legfeljebb 25 mp). A többi oldalnál: betöltés + belépés után amíg a tartalom és a lekérések le nem csendesednek.
      (async function () {
        var w = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); }, t0 = Date.now();
        if (document.readyState !== "complete") await Promise.race([new Promise(function (r) { window.addEventListener("load", r, { once: true }); }), w(12000)]);
        var tc = Date.now(); while (!window.CSK && Date.now() - tc < 2500) await w(60);
        if (window.CSK && window.CSK.ready) await Promise.race([Promise.resolve(window.CSK.ready).catch(function () {}), w(9000)]);
        while (!posted && Date.now() - t0 < 25000) {
          if (!window.CSK_HOLD && pendE === 0 && Date.now() - lastMut > 1200) break;
          if (!window.CSK_HOLD && Date.now() - t0 > 15000) break;
          await w(80);
        }
        window.CSKREADY();
      })().catch(function () { window.CSKREADY(); });
      return;
    }
    if (/(^|\/)(cegbemutato-nomenu|felbercsapat|teljesitmeny-uj)\.html$/.test(location.pathname)) return;   // nem töltenek be semmit
    var de = document.documentElement;
    /* Csontváz (skeleton) betöltés: a betöltés alatt az oldal elrendezésének vázlata látszik, csillogó szürke blokkokkal,
       a végén a valódi tartalom áttűnéssel jelenik meg. */
    var CSS =
      "html.csk-tolt{background:#fff}@media (prefers-color-scheme:dark){html.csk-tolt{background:#001f3d}}:root[data-theme=dark].csk-tolt{background:#001f3d}:root[data-theme=light].csk-tolt{background:#fff}" +
      "html.csk-tolt body>*:not(.lpage){visibility:hidden!important}html.csk-tolt body{overflow:hidden}html.csk-tolt .ckh-fab{display:none!important}" +
      ".lpage{--sk:#e8edf4;--skh:#f6f8fb;--skbg:var(--bg,#fff);position:fixed;inset:0;z-index:2147483000;background:var(--skbg);overflow:hidden;opacity:1;transition:opacity .22s ease;font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif}" +
      "@media (prefers-color-scheme:dark){.lpage{--sk:#0b3360;--skh:#164a80;--skbg:var(--bg,#001f3d)}}" +
      ":root[data-theme=dark] .lpage{--sk:#0b3360;--skh:#164a80;--skbg:var(--bg,#001f3d)}:root[data-theme=light] .lpage{--sk:#e8edf4;--skh:#f6f8fb;--skbg:var(--bg,#fff)}" +
      ".lpage.out{opacity:0;pointer-events:none}.lpage.out .ms{opacity:0;transition:opacity .1s}" +
      ".lpage .sk{background:linear-gradient(100deg,var(--sk) 30%,var(--skh) 50%,var(--sk) 70%);background-size:300% 100%;animation:skw 1.25s ease-in-out infinite;border-radius:10px}" +
      ".lpage .snav{height:56px;display:flex;align-items:center;gap:12px;padding:0 16px;border-bottom:1px solid var(--sk);box-sizing:border-box}" +
      ".lpage .snav .sk{height:32px}.lpage .snav .b1{width:36px;border-radius:10px}.lpage .snav .b2{width:120px;border-radius:999px}.lpage .snav .b3{width:90px;border-radius:999px}.lpage .snav .sp{flex:1}.lpage .snav .b4{width:36px;border-radius:50%}" +
      ".lpage .smain{max-width:1000px;margin:0 auto;padding:22px 16px}" +
      ".lpage .st1{height:34px;width:min(420px,70%);margin:0 0 12px;border-radius:12px}.lpage .st2{height:14px;width:min(560px,90%);margin:0 0 26px;border-radius:999px}" +
      ".lpage .sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}" +
      ".lpage .scard{border-radius:18px;padding:16px;border:2px solid var(--sk);display:grid;gap:10px}" +
      ".lpage .scard .r{display:flex;gap:12px;align-items:center}.lpage .scard .av{width:44px;height:44px;border-radius:12px;flex:none}" +
      ".lpage .scard .l1{height:14px;width:70%;border-radius:999px}.lpage .scard .l2{height:10px;width:45%;border-radius:999px;margin-top:8px}" +
      ".lpage .scard .bx{height:86px;border-radius:12px}.lpage .scard .l3{height:10px;width:90%;border-radius:999px}.lpage .scard .l4{height:10px;width:60%;border-radius:999px}" +
      ".lpage .ms{position:absolute;inset:0}.lpage .ms i{position:absolute;display:block;background:linear-gradient(100deg,var(--sk) 30%,var(--skh) 50%,var(--sk) 70%) fixed;background-size:300% 100%;animation:skw 1.25s ease-in-out infinite}" +
      ".lpage .ms i.c{background:none;border:2px solid var(--sk);animation:none;opacity:.9}.lpage .ms i.f{background:var(--sk);animation:none;opacity:.45}" +
      ".lpage.meas .snav,.lpage.meas .smain{display:none}" +
      ".lpage .msvg{display:block;animation:skp 1.25s ease-in-out infinite}.lpage .msvg *{fill:var(--sk)!important;stroke:var(--skbg)!important;stroke-width:1.5px!important;filter:none!important}.lpage .msvg text,.lpage .msvg tspan{fill:transparent!important;stroke:none!important}" +
      "@keyframes skp{0%,100%{opacity:1}50%{opacity:.55}}" +
      ".lpage .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}" +
      ".lpage .serr{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(380px,calc(100% - 32px));box-sizing:border-box;padding:20px 22px;border-radius:18px;background:var(--card,#e5e5e5);color:var(--ink,#036);box-shadow:0 12px 36px rgba(0,0,0,.25)}" +
      ".lpage .serr b{display:block;margin:0 0 6px;font-size:1.05rem}.lpage .serr p{margin:0 0 12px;color:var(--muted,#369);line-height:1.4}" +
      ".lpage .serr button{font:inherit;font-weight:700;padding:8px 16px;border:0;border-radius:999px;background:var(--accent,#036);color:var(--on-accent,#fff);cursor:pointer}" +
      "@media (max-width:640px){.lpage .snav .b2,.lpage .snav .b3{width:70px}.lpage .sgrid{grid-template-columns:1fr}.lpage .scard:nth-child(n+4){display:none}}" +
      "@keyframes skw{0%{background-position:100% 0}100%{background-position:0 0}}" +
      "@media (prefers-reduced-motion:reduce){.lpage .sk{animation:none}.lpage{transition-duration:.01s}}";
    var st = document.createElement("style"); st.id = "csk-lp-css"; st.textContent = CSS; (document.head || de).appendChild(st);

    var el = null, q = Promise.resolve(), gen = 0;
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    function release() { de.classList.remove("csk-tolt"); }
    function whenBody(cb) {
      if (document.body) return cb();
      var mo = new MutationObserver(function () { if (document.body) { mo.disconnect(); cb(); } });
      mo.observe(de, { childList: true });
    }
    function skel() {
      var card = '<div class="scard"><div class="r"><i class="sk av"></i><div style="flex:1"><div class="sk l1"></div><div class="sk l2"></div></div></div><div class="sk bx"></div><div class="sk l3"></div><div class="sk l4"></div></div>';
      return '<div class="snav"><i class="sk b1"></i><i class="sk b2"></i><i class="sk b3"></i><span class="sp"></span><i class="sk b4"></i></div>' +
        '<div class="ms"></div><div class="smain"><div class="sk st1"></div><div class="sk st2"></div><div class="sgrid">' + card + card + card + card + card + card + '</div></div><p class="sr" aria-live="polite"></p>';
    }
    /* Az oldal valódi elrendezéséből rajzolt csontváz: a látható szövegsorok, képek, gombok, mezők és kártyák helyén csillogó blokkok.
       Az oldal rejtve (de elrendezve) van, így a helyük mérhető; a váz a betöltés alatt félmásodpercenként frissül, ahogy az adatok megérkeznek. */
    var UGRO = ".csk-sub,.csk-bd,#csk-push-nudge,#csk-prof-nudge,#csk-pwa,.csk-drop,.fta,.csk-elonezet,dialog,[role=dialog]";
    function snap() {
      if (!document.body) return [];
      var vw = innerWidth, vh = innerHeight, out = [], n = 0, MAX = 500;
      function push(cls, r, rad) { if (n++ > MAX) return; out.push('<i class="' + cls + '" style="left:' + Math.round(r.left) + 'px;top:' + Math.round(r.top) + 'px;width:' + Math.round(r.width) + 'px;height:' + Math.round(r.height) + 'px;border-radius:' + rad + '"></i>'); }
      // egy dokumentum bejárása; az admin beágyazott (iframe) oldalait is, eltolással és a keretre vágva
      function walk(doc, ox, oy, clip) {
        var win = doc.defaultView, rejt = new Set(), rejtve = doc === document && de.classList.contains("csk-tolt"), all = doc.body ? doc.body.querySelectorAll("*") : [], drew = 0;
        function abs(r) {
          var x1 = Math.max(r.left + ox, clip.left), y1 = Math.max(r.top + oy, clip.top), x2 = Math.min(r.right + ox, clip.right), y2 = Math.min(r.bottom + oy, clip.bottom);
          return x2 - x1 > 2 && y2 - y1 > 2 ? { left: x1, top: y1, width: x2 - x1, height: y2 - y1 } : null;
        }
        for (var i = 0; i < all.length && n < MAX; i++) {
          var e = all[i]; if ((el && (e === el || el.contains(e))) || e.ownerSVGElement || (e.closest && e.closest("[data-sk]") && !e.hasAttribute("data-sk")) || /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|BR|TEMPLATE|OPTION)$/i.test(e.tagName)) continue;
          // láthatatlan vagy csak ideiglenesen felugró rész (zárt almenü, nyitott oldalmenü, értesítés-sáv, ablak) a gyerekeivel együtt kimarad: a gyerekek átlátszósága 1, ezért a szülőt kell megjegyezni
          if (rejt.has(e.parentNode)) { rejt.add(e); continue; }
          var cs = win.getComputedStyle(e);
          if (cs.display === "none" || (cs.opacity === "0" && (cs.pointerEvents === "none" || /^(fixed|absolute)$/.test(cs.position))) || (!rejtve && cs.visibility === "hidden" && cs.position !== "static") || e.matches(UGRO) || (vw < 800 && e.matches(".csk-sidebar"))) { rejt.add(e); continue; }
          if (cs.opacity === "0" || (!rejtve && cs.visibility === "hidden")) continue;
          if (e.closest && e.closest("[hidden]")) continue;
          var r0 = e.getBoundingClientRect(), r = abs(r0); if (!r) continue;
          var rad = cs.borderRadius && cs.borderRadius !== "0px" ? cs.borderRadius : "8px", tag = e.tagName.toUpperCase();
          if (e.hasAttribute && e.hasAttribute("data-sk")) {   // az oldal saját csontváza (pl. kördiagram): pontosan így kerül a vázra
            if (n++ <= MAX) out.push('<div style="position:absolute;left:' + Math.round(r0.left + ox) + 'px;top:' + Math.round(r0.top + oy) + 'px;width:' + Math.round(r0.width) + 'px;height:' + Math.round(r0.height) + 'px">' + e.outerHTML.replace(/style="width:100%[^"]*"/, 'style="width:100%;height:100%;display:block"') + '</div>');
            drew++; continue;
          }
          if (tag === "IFRAME") {
            var idoc = null; try { idoc = e.contentDocument; } catch (x) {}
            if (idoc && idoc.body && idoc.body.children.length) { var got = walk(idoc, r0.left + ox + (parseFloat(cs.borderLeftWidth) || 0), r0.top + oy + (parseFloat(cs.borderTopWidth) || 0), r); drew += got; if (got) continue; }
            push("f", r, rad); drew++; continue;
          }
          if (tag === "SVG" && r0.width >= 60 && r0.height >= 60) {   // nagyobb rajz (kördiagram, grafikon): a saját alakja kerül a vázra, szürkén, pulzálva
            var cl = e.cloneNode(true); cl.removeAttribute("id"); cl.querySelectorAll("[id]").forEach(function (x) { x.removeAttribute("id"); });
            cl.querySelectorAll("text,tspan,title,desc").forEach(function (x) { x.textContent = ""; }); cl.removeAttribute("aria-label");   // a vázba nem kerül szöveg
            cl.setAttribute("width", "100%"); cl.setAttribute("height", "100%"); cl.removeAttribute("style"); cl.setAttribute("class", "msvg");
            if (cl.outerHTML.length > 2500) { push("", r, "14px"); drew++; continue; }   // bonyolult rajz (pl. kabala soronként): egyszerű blokk, különben a tárolt váz túl nagy lenne, és nem mentődne el
            if (n++ <= MAX) out.push('<div style="position:absolute;left:' + Math.round(r0.left + ox) + 'px;top:' + Math.round(r0.top + oy) + 'px;width:' + Math.round(r0.width) + 'px;height:' + Math.round(r0.height) + 'px">' + cl.outerHTML + '</div>');
            drew++; continue;
          }
          if (/^(IMG|SVG|CANVAS|VIDEO|INPUT|SELECT|TEXTAREA|BUTTON|PICTURE)$/.test(tag) || (tag === "A" && /button|btn|pill|chip|tile|game|doc/i.test(e.className || ""))) { push("", r, tag === "SVG" && r.width < 40 ? "50%" : rad); drew++; continue; }
          var bg = cs.backgroundColor, hasBg = (bg && !/rgba?\(0, 0, 0, 0\)|transparent/.test(bg)) || (cs.backgroundImage && cs.backgroundImage !== "none" && !(r.width >= vw - 2 && r.height >= vh * .6)), bw = parseFloat(cs.borderTopWidth) || 0;
          if (hasBg && r.height < 16 && r.height >= 3 && r.width >= 12 && cs.position !== "fixed") { push("", r, rad); drew++; }   // vékony sáv (haladásjelző, csík): csillogó blokk
          else if ((hasBg || (bw > 0 && cs.borderTopStyle !== "none")) && r.width >= (hasBg ? 16 : 40) && r.height >= (hasBg ? 16 : 24) && !(r.width >= vw - 2 && r.height >= vh - 2) && cs.position !== "fixed") { push(hasBg && r.width < 140 && r.height < 140 && !e.children.length ? "" : (hasBg ? "f" : "c"), r, rad); drew++; }
          else if (hasBg && cs.position === "fixed" && r.height < 140) { push("f", r, "0"); drew++; }   // pl. a fejléc sávja
          for (var c = e.firstChild; c; c = c.nextSibling) {
            if (c.nodeType !== 3 || !/\S/.test(c.nodeValue)) continue;
            var rg = doc.createRange(); rg.selectNodeContents(c); var rs = rg.getClientRects();
            for (var k = 0; k < rs.length && n < MAX; k++) {
              var t = rs[k], h = Math.max(6, Math.min(t.height * .62, 40)), tr = abs({ left: t.left, top: t.top + (t.height - h) / 2, right: t.right, bottom: t.top + (t.height + h) / 2 });
              if (tr) { push("", tr, Math.min(h / 2, 8) + "px"); drew++; }
            }
          }
        }
        return drew;
      }
      walk(document, 0, 0, { left: 0, top: 0, right: vw, bottom: vh });
      return out;
    }
    /* Pontos váz: az oldal kész állapotának vázát (csak a blokkok helye és mérete, szöveg nélkül) eltesszük,
       és a következő megnyitáskor azonnal ezt mutatjuk – így az adatokkal később kitöltődő részek is a helyükön látszanak.
       Első látogatáskor az éppen látható elrendezésből mérünk. */
    var UJ = de.hasAttribute("data-stilus") ? "~uj" : "";   // az új kinézet (stilus.css) váza külön tárolódik, hogy az előnézet után a régi oldal ne azt mutassa
    var SKKEY = "", useCache = false;
    try { if (localStorage.getItem("csk_sk_idx")) Object.keys(localStorage).forEach(function (k) { if (k === "csk_sk_idx" || k.indexOf("csk_sk:") === 0) localStorage.removeItem(k); }); } catch (e) {}   // a régi, hibás vázak törlése
    function skGet(key) { try { var o = JSON.parse(localStorage.getItem("csk_sk2:" + key) || "null"); return o && Math.abs(o.w - innerWidth) <= 8 && o.html ? o : null; } catch (e) { return null; } }
    function skPut(key) {
      try {
        if (!key || de.classList.contains("csk-mopen") || scrollY > 4 || document.visibilityState !== "visible" || de.classList.contains("csk-tolt")) return;
        var out = snap(); if (out.length < 6) return;
        var html = out.join(""); if (html.length > 160000) return;
        localStorage.setItem("csk_sk2:" + key, JSON.stringify({ w: innerWidth, h: innerHeight, t: Date.now(), html: html }));
        var idx = JSON.parse(localStorage.getItem("csk_sk2_idx") || "[]").filter(function (k) { return k !== key; }); idx.push(key);
        while (idx.length > 30) { try { localStorage.removeItem("csk_sk2:" + idx.shift()); } catch (e) {} }
        localStorage.setItem("csk_sk2_idx", JSON.stringify(idx));
      } catch (e) {}
    }
    function measure() {
      if (!el || useCache) return;
      var out = snap(), box = el.querySelector(".ms");
      if (out.length >= 4) { box.innerHTML = out.join(""); el.classList.add("meas"); }
    }
    var mTimer = 0;
    function startMeasure() {
      if (mTimer) return;
      var go = function () { try { measure(); } catch (e) {} };
      go(); mTimer = setInterval(function () { if (!el) { clearInterval(mTimer); mTimer = 0; return; } go(); }, 500);
      window.addEventListener("resize", go);
    }
    function hide() {
      if (!el) return; var e = el; el = null; release(); e.classList.add("out");
      var k = SKKEY; if (k) { setTimeout(function () { skPut(k); }, 1200); setTimeout(function () { skPut(k); }, 4000); }
      setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 350);
    }
    var LP = {
      gen: function () { return gen; },
      open: function (kicker, title) {
        gen++; q = Promise.resolve();
        if (el) {
          var o = el.querySelector(".serr"); if (o) o.remove(); el.querySelector(".sr").textContent = title || "";
          SKKEY = location.pathname.split("/").pop() + "#" + (title || "") + UJ; var c2 = skGet(SKKEY); useCache = !!c2;
          if (c2) { el.querySelector(".ms").innerHTML = c2.html; el.classList.add("meas"); }
          return;
        }
        el = document.createElement("div"); el.className = "lpage"; el.setAttribute("role", "status"); el.setAttribute("aria-busy", "true");
        el.innerHTML = skel(); el.querySelector(".sr").textContent = (title || "") + " – betöltés";
        SKKEY = location.pathname.split("/").pop() + (gen > 1 ? "#" + (title || "") : "") + UJ; useCache = false;
        var sc = skGet(SKKEY); if (sc) { el.querySelector(".ms").innerHTML = sc.html; el.classList.add("meas"); useCache = true; }
        var mine = el;
        whenBody(function () { if (el !== mine) return; document.body.appendChild(el); if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startMeasure, { once: true }); else startMeasure(); });
      },
      step: function (t) { if (el) el.querySelector(".sr").textContent = t; },
      done: function () { var g = gen; q = q.then(function () { if (g !== gen || !el) return; hide(); }); },
      fail: function (t) {
        if (!el) return;
        var o = el.querySelector(".serr"); if (o) o.remove();
        o = document.createElement("div"); o.className = "serr"; o.setAttribute("role", "alert");
        o.innerHTML = "<b>Nem sikerült betölteni</b><p></p><button type=\"button\">Bezárás</button>"; o.querySelector("p").textContent = t || "";
        o.querySelector("button").onclick = hide; el.appendChild(o);
      }
    };
    window.CSKLP = LP;

    /* Automatikus betöltés: az Apps Script-hívásokat figyeljük, a belépést a CSK.ready jelzi */
    var pend = 0, last = Date.now(), of = window.fetch;
    if (of) window.fetch = function (u) {
      var s = String((u && u.url) || u);
      if (!/script\.google(usercontent)?\.com/.test(s)) return of.apply(this, arguments);
      pend++; var p = of.apply(this, arguments), d = function () { pend--; last = Date.now(); }; p.then(d, d); return p;
    };
    de.classList.add("csk-tolt");
    var title = (document.title || "").split(/\s[·–-]\s/)[0] || "Betöltés";
    LP.open("Csikós BL csapat", title);
    var g0 = gen, alive = function () { return g0 === gen && el; };
    (async function () {
      LP.step("Oldal betöltése");
      if (document.readyState === "loading") await Promise.race([new Promise(function (r) { document.addEventListener("DOMContentLoaded", r, { once: true }); }), wait(8000)]);
      if (!alive()) return;
      var t0 = Date.now(); while (!window.CSK && Date.now() - t0 < 2500) await wait(60);
      if (!alive()) return;
      if (window.CSK && window.CSK.ready) { LP.step("Belépés ellenőrzése"); await Promise.race([Promise.resolve(window.CSK.ready).catch(function () {}), wait(9000)]); if (!alive()) return; }
      LP.step("Adatok lekérése");
      var t1 = Date.now(); last = Date.now();
      while (pend > 0 && Date.now() - t1 < 1200) await wait(60);   // az adatlekérést legfeljebb rövid ideig várjuk meg, az oldal addig is használható
      while (window.CSK_HOLD && Date.now() - t1 < 90000 && alive()) await wait(80);   // az az oldal, amelyik CSK_HOLD = true-t állít, maga jelzi (CSK_HOLD = false), mikor van mit mutatni
      if (!alive()) return;
      LP.step("Oldal összeállítása"); LP.done();
    })().catch(function () { hide(); });
    var tSafe = Date.now(); (function arm() { setTimeout(function () { if (!de.classList.contains("csk-tolt")) return; if (window.CSK_HOLD && Date.now() - tSafe < 95000) return arm(); hide(); }, 30000); })();   // biztonsági feloldás
  } catch (e) { try { document.documentElement.classList.remove("csk-tolt"); } catch (x) {} }
})();
