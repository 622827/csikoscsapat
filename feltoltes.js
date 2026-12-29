/* Közös feltöltés-animáció: a kiválasztott fájl képe képpontokra bomlik, és egy vízszintes, pirula alakú sávban áll össze filmszalagként.
   Csak látvány: a feltöltést az oldal végzi, ez soha nem várakoztatja, és ha bármi hiba van benne, csendben eltűnik.
     var a = Feltoltes.indit(fajlok, { horgony: elem, egyseg: "kép", gyors: true, mert: true, lista: ul, tartalek: fn, tema: {...} });
     a.szoveg("Kicsinyítés")   a.fajl(i)   a.db(jo, kimaradt, hibas)   a.arany(0…1)   a.kep(kép | vászon | fájl)   a.pdf(megnyitott pdf.js dokumentum)
     a.kesz("3 kép feltöltve") a.hiba("ok", { ujra: fn })   a.vege()
     Feltoltes.zona(elem, { input: mező })   – egységes ráhúzás-jelzés (és ledobás, ha az oldalnak nincs sajátja)
   Haladás: százalék csak a.arany() után (valóban mért), több fájlnál darabszám (a.db), egyébként futó szalag szám nélkül. */
(function () {
  "use strict";
  if (window.Feltoltes) return;
  var CEL = 5, SC = 4, PH = 36, SH = 232, MAXP = 260;
  var CSS =
    ".fta{--b:var(--fta-bg,var(--bg,#fff));--i:var(--fta-ink,var(--ink,#036));--m:var(--fta-muted,var(--muted,#369));--a:var(--fta-accent,var(--accent,#036));--t:var(--fta-track,var(--track,#e5e5e5));--o:var(--fta-ok,var(--ok,#0b7a4a));--e:var(--fta-err,#b3261e);" +
    "position:fixed;left:0;top:0;z-index:2147483600;box-sizing:border-box;width:min(420px,calc(100vw - 16px));margin:0;padding:0 0 14px;border:1px solid color-mix(in srgb,var(--i) 16%,var(--b));border-radius:20px;background:var(--b);color:var(--i);font:500 15px/1.35 inherit;font-family:inherit;text-align:left;box-shadow:0 18px 50px rgba(0,20,50,.24);opacity:0;transition:opacity .2s ease;pointer-events:none;overflow:hidden}" +
    "@media (prefers-color-scheme:dark){.fta{--e:var(--fta-err,#ff8da1)}}" +
    ".fta.be{opacity:1}.fta.be:not(.gyors){pointer-events:auto}.fta *{box-sizing:border-box}" +
    ".fta canvas{display:block;width:100%;height:" + SH + "px}.fta.nyugi canvas{height:64px}" +
    ".fta-p{position:absolute;left:0;right:0;top:20px;height:112px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;opacity:0;transition:opacity .22s ease;pointer-events:none}" +
    ".fta-p svg{width:54px;height:54px;border-radius:50%;background:var(--o);stroke:var(--b);fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;padding:12px;transform:scale(.8);transition:transform .3s cubic-bezier(.22,1,.36,1)}" +
    ".fta-p b{font-size:1.16rem;font-weight:700;line-height:1.2}.fta-p path{stroke-dasharray:24;stroke-dashoffset:24;transition:stroke-dashoffset .34s .1s ease-out}" +
    ".fta.ok .fta-p,.fta.baj .fta-p{opacity:1}.fta.ok .fta-p svg,.fta.baj .fta-p svg{transform:none}.fta.ok .fta-p path,.fta.baj .fta-p path{stroke-dashoffset:0}.fta.baj .fta-p svg{background:var(--e)}" +
    ".fta-s{padding:0 20px;min-height:44px}.fta-r{display:flex;gap:12px;align-items:baseline}.fta-1{flex:1;min-width:0;font-weight:700;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fta.vg .fta-1{white-space:normal;overflow-wrap:anywhere}.fta-n{font-weight:700;font-variant-numeric:tabular-nums;color:var(--m)}" +
    ".fta-2{color:var(--m);font-size:.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:1.35em;margin-top:2px}.fta.baj .fta-1{color:var(--e);font-weight:600;font-size:.95rem}" +
    ".fta-l{display:none}.fta.vg .fta-l{display:block;padding:0 20px;max-height:96px;overflow:auto}.fta-l>*{margin:8px 0 0!important;max-width:none!important}.fta-l li:not(.err):not(.skip){display:none!important}.fta-l li .tx{white-space:normal!important}.fta-l li.err{color:var(--e)}" +
    ".fta-g{display:flex;gap:8px;justify-content:flex-end;padding:8px 20px 0;min-height:44px}.fta.gyors .fta-g{display:none}" +
    ".fta-g button{font:inherit;font-size:.9rem;font-weight:700;min-height:36px;padding:6px 16px;margin:0;border:0;border-radius:999px;background:var(--t);color:var(--i);cursor:pointer;box-shadow:none}.fta-g button.fo{background:var(--a);color:var(--fta-on,var(--on-accent,#fff))}.fta-g button[hidden]{display:none}" +
    ".fta-g button:focus-visible{outline:3px solid var(--a);outline-offset:2px}" +
    ".fta.nyugi .fta-p{top:14px;height:36px;flex-direction:row}.fta.nyugi .fta-p svg{width:32px;height:32px;padding:6px}.fta.nyugi .fta-p b{display:none}" +
    "@media (prefers-reduced-motion:reduce){.fta,.fta *{transition:none!important}}" +
    ".fta-z{transition:border-color .2s ease,background-color .2s ease,box-shadow .2s ease}.fta-z.fta-be,.fta-z.fta-be:hover{border-color:var(--fta-accent,var(--accent,#036))!important;box-shadow:inset 0 0 0 200px color-mix(in srgb,var(--fta-accent,var(--accent,#036)) 10%,transparent),0 0 0 3px color-mix(in srgb,var(--fta-accent,var(--accent,#036)) 35%,transparent)!important}" +
    "@media (hover:hover){.fta-z:hover{border-color:var(--fta-accent,var(--accent,#036))}}.fta-z:focus-visible,.fta-z:focus-within{outline:3px solid var(--fta-accent,var(--accent,#036));outline-offset:2px}";

  function stilus() { if (document.getElementById("fta-css")) return; var s = document.createElement("style"); s.id = "fta-css"; s.textContent = CSS; document.head.appendChild(s); }
  function E(t, c, sz) { var e = document.createElement(t); if (c) e.className = c; if (sz) e.textContent = sz; return e; }
  function vaszon(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function sima(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function kozt(x, a, b) { return x < a ? a : x > b ? b : x; }
  function veletlen(a, b) { var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }   // rögzített „véletlen” cellánként: a szélek szabálytalanok, de nem villognak
  function meret(b) { return b == null ? "" : b < 1024 ? b + " B" : b < 1048576 ? Math.round(b / 1024) + " kB" : (b / 1048576).toFixed(1).replace(".", ",") + " MB"; }
  function kepE(f) { return !!f && (/^image\//.test(f.type || "") || /\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(f.name || "")) && !/hei[cf]/i.test((f.type || "") + (f.name || "")); }
  function kerek(g, x, y, w, h, r) { g.beginPath(); r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ---- képek ---- */
  function kicsi(src) {   // bármilyen képforrásból legfeljebb 264 képpontos vászon
    var w = src.naturalWidth || src.videoWidth || src.width, h = src.naturalHeight || src.height; if (!w || !h) return null;
    var k = Math.min(1, 264 / Math.max(w, h)), c = vaszon(w * k, h * k); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function betolt(f) {
    function regi() { return new Promise(function (ok, nem) { var u = URL.createObjectURL(f), im = new Image(); im.onload = function () { var c = kicsi(im); URL.revokeObjectURL(u); c ? ok(c) : nem(); }; im.onerror = function () { URL.revokeObjectURL(u); nem(); }; im.src = u; }); }
    if (!window.createImageBitmap) return regi();
    return createImageBitmap(f, { resizeWidth: 264, resizeQuality: "medium", imageOrientation: "from-image" }).then(function (b) { var c = kicsi(b); if (b.close) b.close(); return c || regi(); }, regi);
  }
  function ikon(f, sz) {   // rajzolt fájl-ikon az oldal színeivel
    var c = vaszon(200, 236), g = c.getContext("2d"), n = (f && f.name) || "", ext = (/\.([a-z0-9]{2,5})$/i.exec(n) || [, "FÁJL"])[1].toUpperCase(), hang = /^audio/.test((f && f.type) || "") || /^(MP3|M4A|AAC|OGG|OPUS|WAV|FLAC)$/.test(ext);
    var szin = ext === "PDF" ? "#d3423a" : /^(XLS|CSV)/.test(ext) ? "#1c8a55" : hang ? "#b8722a" : /^(ZIP|DAYLIO)$/.test(ext) ? "#8a6d1f" : "#2f74c0", i;
    g.fillStyle = sz.papir; g.beginPath(); g.moveTo(18, 0); g.lineTo(142, 0); g.lineTo(200, 58); g.lineTo(200, 218); g.quadraticCurveTo(200, 236, 182, 236); g.lineTo(18, 236); g.quadraticCurveTo(0, 236, 0, 218); g.lineTo(0, 18); g.quadraticCurveTo(0, 0, 18, 0); g.fill();
    g.fillStyle = sz.hajt; g.beginPath(); g.moveTo(142, 0); g.lineTo(200, 58); g.lineTo(154, 58); g.quadraticCurveTo(142, 58, 142, 46); g.fill();
    g.fillStyle = szin; kerek(g, 22, 78, 156, 56, 12); g.fill(); g.fillStyle = "#fff"; g.font = "800 34px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ext.slice(0, 5), 100, 108);
    if (hang) for (i = 0; i < 13; i++) { var m = 12 + 34 * Math.abs(Math.sin(i * 1.7 + 1)); g.fillStyle = i % 3 ? sz.sor : szin; kerek(g, 24 + i * 12, 184 - m / 2, 7, m, 3); g.fill(); }
    else if (/^(XLS|CSV)/.test(ext)) for (i = 0; i < 12; i++) { g.fillStyle = i < 4 || i % 4 === 0 ? szin : sz.sor; g.fillRect(24 + (i % 4) * 39, 154 + Math.floor(i / 4) * 21, 34, 15); }
    else for (i = 0; i < 4; i++) { g.fillStyle = i === 0 ? szin : sz.sor; kerek(g, 24, 152 + i * 18, [96, 150, 138, 74][i], 8, 4); g.fill(); }
    g.fillStyle = sz.sor; kerek(g, 24, 28, 84, 10, 5); g.fill(); kerek(g, 24, 48, 58, 10, 5); g.fill();
    return c;
  }

  /* ---- egy futás ---- */
  var AKT = null;
  function Fut(fajlok, o) {
    this.o = o = o || {}; this.f = [].slice.call(fajlok && fajlok.length != null && typeof fajlok !== "string" ? fajlok : [fajlok]).filter(Boolean); this.N = Math.max(1, this.f.length);
    this.nyugi = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.i = 0; this.kepek = []; this.all = "fut"; this.p = []; this.t = 0; this.tb = 0; this.front = 0; this.fej = 0; this.eltol = 0; this.cel = null; this.mert = false; this.z = 0; this.lassu = 0; this.atlag = 16; this.ritka = 1; this.kibocs = 0; this.szalagKell = true;
    this.epit(); this.szinek(); if (o.mert && this.N < 2) { this.cel = 0; this.mert = true; } if (this.N > 1) { this.cel = 0; this.dbSz = "0 / " + this.N + " " + (o.egyseg || "fájl") + " kész"; }
    this.al = o.szoveg || "Beolvasás"; this.feliratok(); this.borito(0, true);
    document.body.appendChild(this.el); this.helyez(); var s = this; void this.el.offsetWidth; this.el.classList.add("be");
    this.onRe = function () { s.ved(function () { s.meretez(); s.helyez(); s.rajz(); }); }; window.addEventListener("resize", this.onRe);
    this.onVis = function () { s.ved(function () { if (document.hidden) s.all_(); else if (s.all === "zar" || s.all === "kesz") { s.vegallapot(); } else s.megy(); }); }; document.addEventListener("visibilitychange", this.onVis);
    this.megy();
  }
  var P = Fut.prototype;
  P.ved = function (fn) { try { return fn(); } catch (e) { this.bukas(e); } };
  P.bukas = function (e) { try { if (window.console) console.warn("feltoltes.js:", e); } catch (x) {} var t = this.o.tartalek; try { this.eltunik(true); } catch (x) { try { this.el.remove(); } catch (y) {} } this.all = "vege"; if (t) try { t(); } catch (x) {} };
  P.epit = function () {
    stilus(); var s = this, el = this.el = E("div", "fta" + (this.o.gyors ? " gyors" : "") + (this.nyugi ? " nyugi" : ""));
    if (this.o.tema) for (var k in this.o.tema) el.style.setProperty("--fta-" + k, this.o.tema[k]);
    this.cv = E("canvas"); this.cv.setAttribute("aria-hidden", "true"); el.appendChild(this.cv);
    var p = E("div", "fta-p"); p.setAttribute("aria-hidden", "true"); p.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><b></b>'; this.pipa = p; el.appendChild(p);
    var a = E("div", "fta-s"), r = E("div", "fta-r"); a.setAttribute("role", "status"); this.s1 = E("span", "fta-1"); this.sn = E("span", "fta-n"); this.sn.setAttribute("aria-hidden", "true"); r.appendChild(this.s1); r.appendChild(this.sn); this.s2 = E("div", "fta-2"); a.appendChild(r); a.appendChild(this.s2); el.appendChild(a);
    this.hal = E("div"); this.hal.setAttribute("role", "progressbar"); this.hal.setAttribute("aria-label", "Feltöltés"); this.hal.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden"; el.appendChild(this.hal);
    if (this.o.lista) { var l = E("div", "fta-l"); this.regiSz = this.o.lista.parentNode; this.regiK = this.o.lista.nextSibling; l.appendChild(this.o.lista); el.appendChild(l); }
    var g = E("div", "fta-g"); this.bu = E("button", "fo", "Próbáld újra"); this.bx = E("button", "", "Elrejtés"); this.bu.type = this.bx.type = "button"; this.bu.hidden = true; this.bu.setAttribute("data-nz", "feltoltes_ujra"); this.bx.setAttribute("data-nz", "feltoltes_bezar");
    this.bx.addEventListener("click", function () { if (s.all === "fut") { s.rejtve = true; s.el.classList.remove("be"); s.all_(); } else s.eltunik(); });
    this.bu.addEventListener("click", function () { var u = s.ujra; s.eltunik(true); if (u) u(); });
    if (this.o.rejt === false) this.bx.style.visibility = "hidden"; g.appendChild(this.bx); g.appendChild(this.bu); el.appendChild(g);
  };
  P.szinek = function () {   // a lap saját változóiból; a vászonnak kiszámolt szín kell
    var pr = E("i"); pr.style.cssText = "position:absolute;visibility:hidden"; this.el.appendChild(pr); var regi = this.el.parentNode; if (!regi) document.body.appendChild(this.el);
    function sz(v) { pr.style.color = ""; pr.style.color = v; return getComputedStyle(pr).color; }
    this.sz = { sav: sz("var(--t)"), papir: sz("color-mix(in srgb,var(--a) 17%,var(--b))"), hajt: sz("color-mix(in srgb,var(--a) 40%,var(--b))"), sor: sz("color-mix(in srgb,var(--a) 50%,var(--b))"), keret: sz("color-mix(in srgb,var(--i) 16%,transparent)") };
    var k = vaszon(1, 1), kg = k.getContext("2d", { willReadFrequently: true }); kg.fillStyle = sz("var(--b)"); kg.fillRect(0, 0, 1, 1); this.hat = kg.getImageData(0, 0, 1, 1).data; kg.fillStyle = sz("var(--i)"); kg.fillRect(0, 0, 1, 1); this.tinta = kg.getImageData(0, 0, 1, 1).data;
    pr.remove(); if (!regi) this.el.remove();
  };
  /* ---- elhelyezés: a fájlválasztó fölé, mindig a látható részen; semmit nem tol el ---- */
  P.helyez = function (csakBe) {   // csakBe: a végén nő a kártya; csak akkor mozdul, ha kilógna
    if (csakBe && parseFloat(this.el.style.top) + this.el.offsetHeight <= innerHeight - 8 && !this.keretben) return;
    var h = this.o.horgony, r = h && h.isConnected && h.getClientRects().length ? h.getBoundingClientRect() : null, vw = document.documentElement.clientWidth || innerWidth, t = 0, b = innerHeight;
    try { if (window.frameElement && window.parent !== window) { var fr = window.frameElement.getBoundingClientRect(); this.keretben = true; var pn = parent.document.querySelector(".topnav"); t = Math.max(0, (pn ? pn.getBoundingClientRect().bottom : 56) - fr.top); b = Math.min(b, parent.innerHeight - fr.top); } } catch (e) {}
    var W = this.el.offsetWidth, H = this.el.offsetHeight, x = r ? r.left + r.width / 2 - W / 2 : (vw - W) / 2, y = csakBe ? parseFloat(this.el.style.top) : r ? r.bottom + 6 - H : b - H - 16;
    var nav = document.querySelector(".topnav"), nb = nav && getComputedStyle(nav).position === "fixed" ? nav.getBoundingClientRect().bottom : 0; if (nb > 0 && nb < 160) t = Math.max(t, nb);   // a fejléc alatt marad
    if (!csakBe && r && (r.bottom < t || r.top > b || (this.o.gyors && y < t + 8 && b - r.bottom > H * .8))) y = b - H - 16;   // rövid beolvasásnál a következő mező maradjon szabadon
    x = kozt(x, 8, Math.max(8, vw - W - 8)); y = Math.max(t + 8, Math.min(y, b - H - 8));
    if (!csakBe) this.el.style.left = Math.round(x) + "px"; this.el.style.top = Math.round(y) + "px";
  };
  P.meretez = function () {
    var W = this.el.clientWidth || 340, d = Math.min(2, window.devicePixelRatio || 1); if (this.W === W && this.d === d) return;
    this.W = W; this.d = d; this.H = this.nyugi ? 64 : SH; this.cv.width = W * d; this.cv.height = this.H * d; this.g = this.cv.getContext("2d"); if (!this.g) throw new Error("nincs vászon");
    this.pw = Math.floor((W - 40) / SC) * SC; this.px = (W - this.pw) / 2; this.py = this.H - PH - 14; this.szalagKell = true;
  };
  /* ---- a borító cellái ---- */
  P.borito = function (i, elso) {
    var s = this, f = this.f[i]; this.bi = i; this.bt = this.t;
    if (this.kepek[i]) return this.cella(this.kepek[i], !elso);
    if (kepE(f) && f.size < 4e7 && !this.nyugi) {
      if (!f._fta) { f._fta = 1; betolt(f).then(function (c) { s.ved(function () { if (s.all === "vege") return; s.kepek[i] = c; s.szalagKell = true; if (s.bi === i) { s.cella(c, false); if (!s.raf) s.rajz(); } }); }, function () { s.ved(function () { if (s.bi === i && s.all !== "vege") s.cella(s.ik(i), false); }); }); }
      if (elso) return; }
    this.cella(this.ik(i), !elso);
  };
  P.ik = function (i) { return ikon(this.f[i], this.sz); };
  P.cella = function (kep, valt) {
    this.meretez(); if (this.nyugi) return; var k = Math.min(136 / kep.width, 112 / kep.height), gw = Math.max(4, Math.round(kep.width * k / CEL)), gh = Math.max(4, Math.round(kep.height * k / CEL)), w = gw * CEL, h = gh * CEL, d = this.d, x, y, n = 0;
    var m = vaszon(gw, gh), mg = m.getContext("2d", { willReadFrequently: true }); mg.imageSmoothingQuality = "high"; mg.drawImage(kep, 0, 0, gw, gh); var a = mg.getImageData(0, 0, gw, gh).data;
    var c = vaszon(w * d, h * d), g = c.getContext("2d"); g.scale(d, d); kerek(g, 0, 0, w, h, 10); g.clip(); g.imageSmoothingQuality = "high"; g.drawImage(kep, 0, 0, w, h); if (this.kepek.indexOf(kep) >= 0) { kerek(g, .5, .5, w - 1, h - 1, 10); g.strokeStyle = this.sz.keret; g.lineWidth = 1.5; g.stroke(); }
    var H = this.hat, T = this.tinta;
    function lat(i) {   // a kártya hátterébe olvadó képpont (fehér papír, sötét kép éjjel) kap egy kis tónust, hogy a sugár látszódjon
      var q = Math.abs(a[i] - H[0]) + Math.abs(a[i + 1] - H[1]) + Math.abs(a[i + 2] - H[2]), m = q < 110 ? .24 * (1 - q / 110) : 0, o = []; for (var j = 0; j < 3; j++) o.push(Math.round(a[i + j] + (T[j] - a[i + j]) * m)); return "rgb(" + o + ")";
    }
    var B = { gw: gw, gh: gh, w: w, h: h, x: (this.W - w) / 2, y: 16 + (112 - h) / 2, ep: c, el: vaszon(w * d, h * d), c: [], szin: [], ki: new Uint8Array(gw * gh), kell: true };
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++, n++) {   // lentről felfelé, szabálytalan (több léptékű zajjal tördelt) fronttal
      var z = .5 * Math.sin(x * .55 + kep.width) * Math.cos(y * .31 + x * .17) + .5 * (veletlen(x, y) - .5) * 2;
      B.c.push(kozt((1 - (y + 1) / gh) * .8 + .1 + z * .12, .004, .985)); B.szin.push(a[n * 4 + 3] < 40 ? "" : lat(n * 4));
    }
    if (valt) { this.B0 = this.B; this.valt = this.t; } this.B = B; this.tb = this.t; if (this.mert !== true) this.front = 0; this.szalagKell = true;
  };
  P.frissBorito = function () {   // csak a megváltozott cellákat rajzolja át
    var B = this.B; if (!B) return; var d = this.d, g = B.el.getContext("2d"), f = this.front, n, x, y, s = CEL * d;
    if (B.kell) { g.drawImage(B.ep, 0, 0); B.kell = false; }
    for (n = 0; n < B.c.length; n++) { var ki = B.c[n] < f ? 1 : 0; if (ki === B.ki[n]) continue; B.ki[n] = ki; x = n % B.gw; y = (n / B.gw) | 0;
      if (ki) { g.clearRect(x * s, y * s, s, s); if (Math.random() < .8) this.indul(n); } else g.drawImage(B.ep, x * s, y * s, s, s, x * s, y * s, s, s); }
  };
  /* ---- a szalag ---- */
  P.szalag = function () {
    this.szalagKell = false; var d = this.d, W = this.pw, nf = Math.max(3, Math.round(W / 46)), fw = this.fw = W / nf, c = vaszon(W * d, PH * d), g = c.getContext("2d"), j, ut = null; g.scale(d, d); g.imageSmoothingQuality = "high";
    for (j = 0; j < nf; j++) {
      var i = this.N > 1 ? Math.min(this.N - 1, Math.floor((j + .5) / nf * this.N)) : 0, k = this.kepek[i], kepes = !!k; if (!k) { k = this.ikk || (this.ikk = this.ik(0)); if (kepE(this.f[i]) && ut) { k = ut; kepes = true; } } else ut = k;
      g.save(); g.beginPath(); g.rect(j * fw, 0, fw - 1.5, PH); g.clip(); g.fillStyle = this.sz.papir; g.fillRect(j * fw, 0, fw, PH);
      if (kepes) { var q = Math.max((fw - 1.5) / k.width, PH / k.height), w = k.width * q, h = k.height * q; g.drawImage(k, j * fw + (fw - 1.5 - w) / 2, (PH - h) * .42, w, h); }
      else { var q2 = (PH - 7) / k.height; g.drawImage(k, j * fw + (fw - 1.5 - k.width * q2) / 2, 3.5, k.width * q2, PH - 7); }
      g.restore();
    }
    var cw = this.scw = Math.round(W / SC), ch = this.sch = PH / SC, m = vaszon(cw, ch), mg = m.getContext("2d", { willReadFrequently: true }); mg.imageSmoothingQuality = "high"; mg.drawImage(c, 0, 0, cw * SC * d, PH * d, 0, 0, cw, ch); var a = mg.getImageData(0, 0, cw, ch).data; this.sszin = [];
    for (j = 0; j < cw * ch; j++) this.sszin.push("rgb(" + a[j * 4] + "," + a[j * 4 + 1] + "," + a[j * 4 + 2] + ")");
    this.sc = c;
  };
  P.savRajz = function (g) {
    if (this.szalagKell || !this.sc) this.szalag(); var X = this.px, Y = this.py, W = this.pw, d = this.d, cw = this.scw, ch = this.sch, zar = this.z, s = this, c, r;
    g.save(); kerek(g, X, Y, W, PH, PH / 2); g.fillStyle = this.sz.sav; g.fill(); g.clip();
    function darab(x0, x1, el) {   // a szalag egybefüggő része (futó szalagnál körbefordul)
      if (x1 - x0 < .5) return; var W2 = cw * SC, k = ((x0 - el) % W2 + W2) % W2, m = x0;
      while (m < x1 - .01) { var l = Math.min(x1 - m, W2 - k); g.drawImage(s.sc, k * d, 0, l * d, PH * d, X + m, Y, l + .3, PH); m += l; k = 0; }
    }
    function pont(x, r, oszl, p) { var h = veletlen(oszl * 1.31, r * 2.17); if (h < p) { g.globalAlpha = Math.min(1, .35 + (p - h) * 3); g.fillStyle = s.sszin[r * cw + ((oszl % cw) + cw) % cw]; g.fillRect(X + x, Y + r * SC, SC + .3, SC + .3); } }
    if (this.cel !== null || this.nyugi) {   // mért haladás: a kitöltött rész maga a jelző
      var fej = this.fej * W, Z = this.nyugi || fej >= W - .5 ? 0 : Math.min(34, fej + 14) * (1 - zar * .5), tele = Math.max(0, Math.floor((fej - Z * .75) / SC) * SC);
      darab(0, this.nyugi ? fej : fej >= W - .5 ? W : tele, 0);
      if (Z) for (c = tele / SC; c * SC < fej + Z * .25 && c < cw; c++) for (r = 0; r < ch; r++) pont(c * SC, r, c, 1 - (c * SC - tele) / Z + .16 * Math.sin(this.t * 2.6 + veletlen(c, r) * 40));
    } else {   // nem mérhető: a szalag átfut a sávon, balra összeáll, jobbra szétesik
      var el = this.eltol, bal = 46 * (1 - zar), jobb0 = W * (.62 + .4 * sima(zar)), jobb1 = W * (1 + .25 * sima(zar)), be = Math.min(W * 1.3, this.fej * W), fr = ((el % SC) + SC) % SC, o0 = -Math.ceil(fr / SC);
      darab(Math.ceil(bal), Math.min(Math.min(jobb0, W), Math.max(bal, be - 30)), el);
      for (c = o0; c * SC < W; c++) { var x = c * SC + fr, oszl = Math.round((x - el) / SC); if (x >= bal - .01 && x + SC <= Math.min(jobb0, be - 30)) continue;
        var p = Math.min(1, bal ? (x + 6) / bal * 1.25 : 1, x > jobb0 ? 1 - (x - jobb0) / (jobb1 - jobb0) : 1, x > be - 30 ? (be - x) / 30 : 1); if (p <= 0) continue; for (r = 0; r < ch; r++) pont(x, r, oszl, p); }
    }
    g.globalAlpha = 1; g.restore(); g.save(); kerek(g, X + .5, Y + .5, W - 1, PH - 1, PH / 2); g.strokeStyle = this.sz.keret; g.lineWidth = 1; g.stroke(); g.restore();
  };
  /* ---- repülő képpontok ---- */
  P.indul = function (n) {
    var B = this.B; if (!B || !B.szin[n] || this.p.length >= MAXP * this.ritka) return;
    var x0 = B.x + (n % B.gw + .5) * CEL, y0 = B.y + (((n / B.gw) | 0) + .5) * CEL, W = this.pw, gy = this.o.gyors, szort = Math.random() < .11, ag = Math.floor(Math.random() * 3) - 1, hull = Math.sin(this.t * 1.15 + ag * .9), j = (Math.random() + Math.random() + Math.random() - 1.5);
    var le = this.cel !== null ? this.px + kozt(this.fej * W - Math.random() * 26, 5, W - 5) : this.px + 7 + Math.pow(Math.random(), 1.4) * 46 + 10 * Math.sin(this.t * .8);
    if (this.all === "zar") le = this.px + kozt(W * (this.z * 1.15 - .08) + (Math.random() - .5) * 64, 6, W - 6);   // záráskor a sugár végigsöpör a sávon
    var y3 = this.py + 5 + Math.random() * (PH - 10), dy = y3 - y0, sz = szort ? 46 : 11, iv = 34 + 18 * hull + ag * 13, ir = le < x0 ? 1 : -1;
    this.p.push({ x0: x0, y0: y0, x1: x0 + ir * iv * .75 + j * sz, y1: y0 + dy * .62 + j * 8, x2: le - ir * iv + j * sz * 1.1 + ag * 6, y2: y0 + dy * .3 + (szort ? j * 30 : ag * 5), x3: le, y3: y3, t: -Math.random() * .12, d: (gy ? .46 : .92) + Math.random() * (gy ? .2 : .42) + (szort ? .2 : 0), c: B.szin[n], m: szort ? 3.2 + Math.random() : 4.2 + Math.random() * 1.1 });
  };
  P.aramlas = function (dt) {   // a front szélén folyamatosan, hullámzó sűrűséggel leváló képpontok
    var B = this.B; if (!B || this.front < .02) return; var e = .5 + .75 * Math.pow(.5 + .5 * Math.sin(this.t * 2.1) * Math.cos(this.t * .83 + 1), 1.2); this.kibocs += dt * 118 * e * this.ritka;
    if (!B.sor) { B.sor = B.c.map(function (q, n) { return n; }).sort(function (a, b) { return B.c[a] - B.c[b]; }); }
    var h = Math.floor(this.front * B.sor.length); while (this.kibocs >= 1) { this.kibocs--; this.indul(B.sor[kozt(h - Math.floor(Math.pow(Math.random(), 1.6) * B.gw * 2.4), 0, B.sor.length - 1)]); }
  };
  P.lep = function (dt) {
    this.t += dt; var gy = this.o.gyors, i, k;
    if (this.all === "fut") {
      var u = this.t - this.tb; if (this.mert) this.front += (Math.max(.05, this.cel) - this.front) * Math.min(1, dt * 5);
      else this.front = u < .16 ? 0 : (gy ? .9 : .6) * (1 - Math.exp(-(u - .16) / (gy ? .3 : 1.5))) + (gy ? 0 : .035 * Math.sin(u * 1.4));
      this.aramlas(dt);
      if (this.cel === null) { this.fej += dt * (gy ? 1.5 : .8); this.eltol += dt * (this.fej < 1.1 ? 86 : 52); } else this.fej += (Math.max(.035, this.cel) - this.fej) * Math.min(1, dt * 3.2);
      if (this.N > 1 && this.kov != null && u > 1) { k = this.kov; this.kov = null; this.borito(k); }
    } else if (this.all === "zar") {
      if (!this.z) { this.f0 = this.front; this.e0 = this.eltol; this.e1 = Math.ceil((this.eltol + 14) / (this.fw || 46)) * (this.fw || 46); } this.z = Math.min(1, this.z + dt / (gy ? .55 : .8)); k = sima(this.z / .8); this.front = this.f0 + (1.02 - this.f0) * k; this.fej += ((this.cel !== null ? 1 : 1.3) - this.fej) * Math.min(1, dt * 6); if (this.z >= 1) this.fej = this.cel !== null ? 1 : 1.3; k = 1 - Math.pow(1 - this.z, 2); this.eltol = this.e0 + (this.e1 - this.e0) * k;   // egész képkockánál áll meg
      if (this.z > .85 && (this.z >= 1 || gy) && this.p.length < 70 && !this.pip) { this.pip = true; this.el.classList.add("ok"); }
      if (this.z >= 1 && !this.p.length) this.vegallapot();
    }
    var gyors = this.all === "zar" ? (gy ? 1.35 : 1.75) : 1; if (this.all === "baj") { this.baj = (this.baj || 0) + dt; gyors = Math.max(0, .5 - this.baj * 1.4); if (this.baj > .5) this.leall = true; }
    for (i = 0, k = 0; i < this.p.length; i++) { var p = this.p[i]; p.t += dt / p.d * gyors; if (p.t < 1) this.p[k++] = p; } this.p.length = k;
    this.frissBorito();
  };
  P.rajz = function () {
    this.meretez(); var g = this.g, d = this.d, i, B = this.B; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H);
    if (!this.nyugi) {
      var be = sima((this.t - this.tb) / .2); if (this.B0) { var q = sima((this.t - this.valt) / .22); if (q >= 1) this.B0 = null; else { g.globalAlpha = 1 - q; g.drawImage(this.B0.el, this.B0.x, this.B0.y, this.B0.w, this.B0.h); } }
      var hal = this.all === "baj" ? 1 - .72 * sima((this.baj || 0) / .3) : 1;
      if (B) { if (B.kell) this.frissBorito();
        if (this.N > 1 && this.all === "fut" && this.i < this.N - 1) { g.fillStyle = this.sz.papir; for (i = 2; i > 0; i--) if (this.N - 1 - this.i >= i) { g.globalAlpha = be * (i === 2 ? .55 : .9); g.save(); g.translate(B.x + B.w / 2, B.y + B.h / 2); g.rotate(i * .055); kerek(g, -B.w / 2 + 3, -B.h / 2 - i * 2, B.w, B.h * (1 - this.front * .85), 10); g.fill(); g.restore(); } }
        g.globalAlpha = be * hal; var n = be < 1 ? .94 + .06 * be : 1, bx = Math.round((B.x + B.w * (1 - n) / 2) * d) / d, by = Math.round((B.y + B.h * (1 - n) / 2) * d) / d; g.drawImage(B.el, bx, by, B.w * n, B.h * n); }
    }
    g.globalAlpha = 1; this.savRajz(g);
    var h2 = this.all === "baj" ? .4 : 1;
    for (i = 0; i < this.p.length; i++) { var p = this.p[i], t = p.t; if (t < 0) t = 0; var e = t * t * (3 - 2 * t), v = 1 - e, a = v * v * v, b = 3 * v * v * e, c = 3 * v * e * e, f = e * e * e, m = p.m * (t > .72 ? 1 - (t - .72) * 1.5 : 1);
      g.globalAlpha = (t > .9 ? (1 - t) * 10 : 1) * h2; g.fillStyle = p.c; g.fillRect(a * p.x0 + b * p.x1 + c * p.x2 + f * p.x3 - m / 2, a * p.y0 + b * p.y1 + c * p.y2 + f * p.y3 - m / 2, m, m); }
    g.globalAlpha = 1;
  };
  P.megy = function () {
    if (this.raf || this.rejtve || this.all === "vege" || this.leall) return; if (this.nyugi) { this.fej = this.cel === null ? 0 : this.cel; return this.rajz(); }
    if (document.hidden) return; var s = this; this.elozo = 0;
    this.raf = requestAnimationFrame(function kor(m) { s.raf = 0; s.ved(function () {
      var nyers = s.elozo ? m - s.elozo : 16; s.elozo = m; s.atlag += (Math.min(80, nyers) - s.atlag) * .06; if (s.atlag > 25 && s.ritka > .35 && s.t - s.lassu > .6) { s.ritka *= .7; s.lassu = s.t; }   // lassú gépen kevesebb képpont
      s.lep(Math.min(.04, nyers / 1000)); s.rajz(); if (!s.leall && s.all !== "vege" && !s.raf) s.raf = requestAnimationFrame(kor); }); });
  };
  P.all_ = function () { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; };
  P.vegallapot = function () { this.all_(); this.leall = true; this.p.length = 0; this.z = 1; this.front = 1.02; this.fej = this.cel !== null || this.nyugi ? 1 : 1.3; this.eltol = 0; this.B = this.B0 = null; this.el.classList.add("ok"); this.all = "kesz"; this.rajz(); };
  /* ---- feliratok ---- */
  P.feliratok = function () {
    var f = this.f[Math.min(this.i, this.f.length - 1)], nev = this.o.nev || (f && f.name) || "", tobb = this.N > 1; function ir(e, t) { if (e.textContent !== t) e.textContent = t; }
    ir(this.s1, tobb ? this.dbSz : this.al); ir(this.s2, tobb ? this.al + (nev ? " · " + nev : "") : [nev, f && f.size != null ? meret(f.size) : ""].filter(Boolean).join(" · "));
    ir(this.sn, this.mert && !tobb ? Math.round(this.cel * 100) + " %" : "");
    if (this.cel !== null) { this.hal.setAttribute("aria-valuemin", "0"); this.hal.setAttribute("aria-valuemax", tobb ? String(this.N) : "100"); this.hal.setAttribute("aria-valuenow", String(Math.round(this.cel * (tobb ? this.N : 100)))); }
  };
  P.elo = function () { return this.all === "fut"; };
  P.szoveg = function (t) { if (!this.elo() || !t) return; this.al = String(t); this.feliratok(); };
  P.fajl = function (i) { if (!this.elo() || i === this.i || !this.f[i]) return; this.i = i; this.feliratok(); if (this.t - this.tb > 1) { this.kov = null; this.borito(i); } else this.kov = i; };
  P.kep = function (src, i) {
    if (this.all === "vege" || !src) return; if (i == null) i = this.i; var s = this; if (this.nyugi) return;
    if (src instanceof Blob) { betolt(src).then(function (c) { s.kep(c, i); }, function () {}); return; } if (this.kepek[i]) return;
    var c = kicsi(src); if (!c) return; this.kepek[i] = c; this.szalagKell = true; if (this.bi === i && this.elo()) this.cella(c, !!this.B);
  };
  P.pdf = function (doc) {   // a lap által már megnyitott PDF (pdf.js) első oldala
    if (!this.elo() || this.nyugi || !doc) return; var s = this, i = this.i; doc.getPage(1).then(function (p) { var v = p.getViewport({ scale: 1 }), v2 = p.getViewport({ scale: 264 / Math.max(v.width, v.height) }), c = vaszon(v2.width, v2.height), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); return p.render({ canvasContext: g, viewport: v2 }).promise.then(function () { s.ved(function () { s.kep(c, i); }); }); }).catch(function () {});
  };
  P.db = function (jo, ki, baj) { if (!this.elo() || this.N < 2) return; ki = ki || 0; baj = baj || 0; this.cel = kozt((jo + ki + baj) / this.N, 0, 1); this.dbSz = jo + " / " + this.N + " " + (this.o.egyseg || "fájl") + " kész" + (ki ? " · " + ki + " kimaradt" : "") + (baj ? " · " + baj + " hibás" : ""); this.feliratok(); if (this.nyugi) this.megy(); };
  P.arany = function (x) { if (!this.elo() || this.N > 1 || !(x >= 0)) return; if (this.cel === null) { this.mert = true; this.cel = 0; this.fej = 0; } this.cel = Math.max(this.cel, Math.min(1, x)); this.feliratok(); if (this.nyugi) this.megy(); };
  P.elojon = function () { if (this.rejtve) { this.rejtve = false; this.el.classList.add("be"); } };
  P.kesz = function (sz, o) {
    if (!this.elo()) return; o = o || {}; var s = this, f = this.f[0], baj = this.o.lista && this.o.lista.querySelector("li.err,li.skip"); this.all = "zar"; this.elojon();
    this.pipa.querySelector("b").textContent = o.cim || "Kész"; this.s1.textContent = sz || "Kész"; this.sn.textContent = ""; var ossz = this.f.reduce(function (a, x) { return a + (x.size || 0); }, 0);
    this.s2.textContent = (this.N > 1 ? this.N + " " + (this.o.egyseg || "fájl") : this.o.nev || (f && f.name) || "") + (ossz ? " · " + meret(ossz) : ""); this.bx.textContent = "Bezárás"; this.bx.style.visibility = ""; this.hal.remove(); this.el.classList.add("vg"); this.helyez(true);
    if (this.nyugi || document.hidden) this.vegallapot(); else this.megy();
    if (!baj && !o.marad) this.ki = setTimeout(function () { s.eltunik(); }, this.o.gyors ? 1900 : o.tart || 4500);
  };
  P.hiba = function (sz, o) {
    if (!this.elo()) return; o = o || {}; this.all = "baj"; this.baj = 0; this.elojon(); this.el.classList.remove("gyors"); this.pipa.querySelector("path").setAttribute("d", "M12 6v7.5M12 17.6v.1"); this.pipa.querySelector("b").textContent = ""; this.el.classList.add("baj");
    this.s1.textContent = sz || "Nem sikerült."; this.sn.textContent = ""; this.hal.remove(); this.bx.textContent = "Bezárás"; this.bx.style.visibility = ""; if (o.ujra) { this.ujra = o.ujra; this.bu.hidden = false; } this.el.classList.add("vg"); this.helyez(true); this.megy();
  };
  P.vege = function () { if (this.all === "fut") this.eltunik(); };
  P.eltunik = function (most) {
    if (this.all === "vege") return; this.all = "vege"; this.all_(); clearTimeout(this.ki); window.removeEventListener("resize", this.onRe); document.removeEventListener("visibilitychange", this.onVis); if (AKT === this) AKT = null;
    var e = this.el, l = this.o.lista, s = this; function el() { if (l && e.contains(l) && s.regiSz) { if (s.regiK && s.regiK.parentNode === s.regiSz) s.regiSz.insertBefore(l, s.regiK); else s.regiSz.appendChild(l); } e.remove(); s.p = []; s.B = s.B0 = s.sc = null; s.kepek = []; }
    if (most) return el(); e.classList.remove("be"); setTimeout(el, 220);
  };

  /* ---- nyilvános felület: soha nem dob hibát ---- */
  var NEV = ["szoveg", "fajl", "kep", "pdf", "db", "arany", "kesz", "hiba", "vege"];
  function fogo(F) { var h = {}; NEV.forEach(function (n) { h[n] = function () { var a = arguments; if (F) F.ved(function () { F[n].apply(F, a); }); return h; }; }); h.el = F && F.el; return h; }
  function indit(fajlok, o) {
    var F = null; try { if (AKT) AKT.eltunik(true); } catch (e) { AKT = null; }
    try { F = Object.create(P); AKT = F; Fut.call(F, fajlok, o); return fogo(F); }
    catch (e) { F.bukas(e); AKT = null; return fogo(null); }
  }
  function zona(el, o) {
    try {
      if (!el || el._fta) return; el._fta = 1; stilus(); o = o || {}; el.classList.add("fta-z"); var m = 0, inp = o.input;
      function van(e) { var t = e.dataTransfer && e.dataTransfer.types; return !!t && [].indexOf.call(t, "Files") >= 0; }
      function ki() { m = 0; el.classList.remove("fta-be"); }
      el.addEventListener("dragenter", function (e) { if (!van(e)) return; m++; el.classList.add("fta-be"); if (inp) e.preventDefault(); });
      el.addEventListener("dragover", function (e) { if (!van(e)) return; if (inp) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
      el.addEventListener("dragleave", function (e) { if (van(e) && --m <= 0) ki(); });
      el.addEventListener("drop", function (e) {
        ki(); if (!inp || !van(e)) return; e.preventDefault(); if (inp.disabled) return;
        var acc = (inp.accept || "").toLowerCase().split(",").map(function (x) { return x.trim(); }).filter(Boolean), dt = new DataTransfer();
        [].slice.call(e.dataTransfer.files).forEach(function (f) { var n = f.name.toLowerCase(), t = (f.type || "").toLowerCase(); if ((!inp.multiple && dt.files.length) || (acc.length && !acc.some(function (a) { return a[0] === "." ? n.slice(-a.length) === a : /\/\*$/.test(a) ? t.indexOf(a.slice(0, -1)) === 0 : t === a; }))) return; dt.items.add(f); });
        if (!dt.files.length) return; inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
      });
    } catch (e) {}
  }
  window.Feltoltes = { indit: indit, zona: zona, fut: function () { return !!(AKT && AKT.raf); }, _akt: function () { return AKT; } };
})();
