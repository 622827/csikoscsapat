/* Egységes, modern dátumválasztó: minden <input type="date"> mezőt átvesz (az érték marad ÉÉÉÉ-HH-NN, a mezők és a kódjuk nem változnak). */
(function () {
  if (window.__cskDp) return; window.__cskDp = 1;
  var HN = ["Január", "Február", "Március", "Április", "Május", "Június", "Július", "Augusztus", "Szeptember", "Október", "November", "December"], DN = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
  var st = document.createElement("style");
  st.textContent = ".cdp{position:fixed;z-index:2147483000;width:292px;max-width:calc(100vw - 16px);box-sizing:border-box;padding:12px;border-radius:16px;background:var(--bg,#001f3d);color:var(--ink,#fff);border:1px solid var(--muted,#6699cc);box-shadow:0 14px 40px rgba(0,0,0,.45);font:15px/1.2 inherit;font-family:inherit;opacity:0;transform:translateY(-6px) scale(.98);transition:opacity .14s ease,transform .14s ease;user-select:none}" +
    ".cdp.in{opacity:1;transform:none}.cdp *{box-sizing:border-box;font-family:inherit}" +
    ".cdp .h{display:flex;align-items:center;gap:6px;margin-bottom:8px}.cdp .h b{flex:1;text-align:center;font-size:1rem;font-weight:700}" +
    ".cdp button{border:0;background:transparent;color:var(--ink,#fff);cursor:pointer;border-radius:999px;font-size:1rem;line-height:1;padding:0}" +
    ".cdp .h button{width:34px;height:34px;font-size:1.3rem;background:var(--track,#00305a)}.cdp .h button:hover{background:var(--accent,#ff99cc);color:var(--on-accent,#001f3d)}" +
    ".cdp .g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}.cdp .w{text-align:center;font-size:.72rem;font-weight:700;color:var(--muted,#6699cc);padding:4px 0}" +
    ".cdp .d{height:36px;font-weight:600}.cdp .d.o{color:var(--muted,#6699cc);font-weight:400;opacity:.7}.cdp .d:hover{background:var(--track,#00305a)}" +
    ".cdp .d.t{box-shadow:inset 0 0 0 2px var(--muted,#6699cc)}.cdp .d.s,.cdp .d.s:hover{background:var(--accent,#ff99cc);color:var(--on-accent,#001f3d);font-weight:800}" +
    ".cdp .f{display:flex;justify-content:space-between;margin-top:8px}.cdp .f button{padding:7px 12px;font-weight:700;color:var(--accent,#ff99cc);font-size:.9rem}.cdp .f button:hover{background:var(--track,#00305a)}" +
    "input[type=date]{cursor:pointer}";
  document.head.appendChild(st);
  var pop = null, inp = null, vy = 0, vm = 0;
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function iso(y, m, d) { return y + "-" + p2(m + 1) + "-" + p2(d); }
  function parse(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; }
  function close() { if (!pop) return; var p = pop; pop = null; inp = null; p.classList.remove("in"); setTimeout(function () { p.remove(); }, 160); }
  function pick(v) {
    if (!inp) return; var i = inp; i.value = v;
    i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); close();
  }
  function build() {
    var cur = parse(inp.value), now = new Date(), t = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
    pop.textContent = "";
    function b(txt, cls, fn, lab) { var x = document.createElement("button"); x.type = "button"; x.textContent = txt; if (cls) x.className = cls; if (lab) x.setAttribute("aria-label", lab); x.addEventListener("click", function (e) { e.stopPropagation(); fn(); }); return x; }
    var h = document.createElement("div"); h.className = "h";
    function mv(dm) { vm += dm; if (vm < 0) { vm = 11; vy--; } if (vm > 11) { vm = 0; vy++; } build(); }
    h.appendChild(b("‹", "", function () { mv(-1); }, "Előző hónap"));
    var tt = document.createElement("b"); tt.textContent = vy + ". " + HN[vm]; h.appendChild(tt);
    h.appendChild(b("›", "", function () { mv(1); }, "Következő hónap"));
    pop.appendChild(h);
    var g = document.createElement("div"); g.className = "g";
    DN.forEach(function (n) { var w = document.createElement("div"); w.className = "w"; w.textContent = n; g.appendChild(w); });
    var first = (new Date(vy, vm, 1).getDay() + 6) % 7, dim = new Date(vy, vm + 1, 0).getDate(), prev = new Date(vy, vm, 0).getDate();
    for (var i = 0; i < 42; i++) {
      var dd, yy = vy, mm = vm, o = false;
      if (i < first) { dd = prev - first + i + 1; mm = vm - 1; o = true; } else if (i - first >= dim) { dd = i - first - dim + 1; mm = vm + 1; o = true; } else dd = i - first + 1;
      if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; }
      (function (yy, mm, dd, o) {
        var c = (o ? "d o" : "d") + (yy === t.y && mm === t.m && dd === t.d ? " t" : "") + (cur && cur.y === yy && cur.m === mm && cur.d === dd ? " s" : "");
        g.appendChild(b(String(dd), c, function () { pick(iso(yy, mm, dd)); }));
      })(yy, mm, dd, o);
    }
    pop.appendChild(g);
    var f = document.createElement("div"); f.className = "f";
    f.appendChild(b("Törlés", "", function () { pick(""); })); f.appendChild(b("Ma", "", function () { pick(iso(t.y, t.m, t.d)); }));
    pop.appendChild(f);
  }
  function place() {
    if (!pop || !inp) return; var r = inp.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
    var x = Math.max(8, Math.min(r.left, vw - pw - 8)), y = r.bottom + 6; if (y + ph > vh - 8 && r.top - ph - 6 > 8) y = r.top - ph - 6; else if (y + ph > vh - 8) y = Math.max(8, vh - ph - 8);
    pop.style.left = x + "px"; pop.style.top = y + "px";
    var q = pop.getBoundingClientRect(); if (Math.abs(q.left - x) > 1 || Math.abs(q.top - y) > 1) { pop.style.left = (x - (q.left - x)) + "px"; pop.style.top = (y - (q.top - y)) + "px"; }   // ha a szülő (pl. párbeszédablak) eltolja a rögzített elemet
  }
  function open(i) {
    if (inp === i && pop) { close(); return; }
    if (pop) { pop.remove(); pop = null; }
    inp = i; var c = parse(i.value), n = new Date(); vy = c ? c.y : n.getFullYear(); vm = c ? c.m : n.getMonth();
    pop = document.createElement("div"); pop.className = "cdp"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Dátum választása");
    (i.closest("dialog") || document.body).appendChild(pop); build(); place(); requestAnimationFrame(function () { if (pop) pop.classList.add("in"); });
    new MutationObserver(function () { place(); }).observe(pop, { childList: true });
  }
  function isDate(t) { return t && t.tagName === "INPUT" && t.type === "date" && !t.disabled && !t.readOnly; }
  document.addEventListener("mousedown", function (e) {
    if (isDate(e.target)) { e.preventDefault(); e.target.focus(); open(e.target); return; }
    if (pop && !pop.contains(e.target)) close();
  }, true);
  document.addEventListener("click", function (e) { if (isDate(e.target)) e.preventDefault(); }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && pop) { e.stopPropagation(); close(); }
    else if ((e.key === "Enter" || e.key === " " || e.key === "ArrowDown") && isDate(e.target) && !pop && e.key !== "Enter") { e.preventDefault(); open(e.target); }
  }, true);
  addEventListener("resize", place); addEventListener("scroll", function () { if (pop) place(); }, true);
})();
