/* Lenyíló részek (<details>) sima nyitása-zárása minden oldalon: a magasság egyenletesen nő vagy csökken, a felirat és a tartalom nem mozdul el.
   Az anim.js tölti be; ahol nincs anim.js (vizsga-kezelo.html), ott közvetlenül. Zárás közben a <details> osztálya `csk-zar` (a nyíl már fordulhat vissza). */
(function () {
  if (window.__cskLe || !Element.prototype.animate) return; window.__cskLe = 1;
  var st = document.createElement("style"); st.textContent = "summary{-webkit-user-select:none;user-select:none}"; document.head.appendChild(st);
  var rm = matchMedia("(prefers-reduced-motion: reduce)"), fut = new WeakMap();
  function zart(d, s) { var a = d.getBoundingClientRect(), b = s.getBoundingClientRect(), c = getComputedStyle(d); return b.bottom - a.top + (parseFloat(c.paddingBottom) || 0) + (parseFloat(c.borderBottomWidth) || 0) + (parseFloat(getComputedStyle(s).marginBottom) || 0); }
  function vege(d) { d.style.height = d.style.overflow = d.style.boxSizing = ""; d.classList.remove("csk-zar"); fut.delete(d); }
  function megy(d, s, nyit) {
    var h0 = d.getBoundingClientRect().height, elozo = fut.get(d), F = { nyit: nyit, a: null };
    if (elozo && elozo.a) { elozo.a.onfinish = null; elozo.a.cancel(); }
    fut.set(d, F); d.style.boxSizing = "border-box"; d.style.overflow = "hidden"; d.style.height = h0 + "px"; d.classList.toggle("csk-zar", !nyit);
    function indul() {
      if (fut.get(d) !== F) return;
      var h1; if (nyit) { d.style.height = ""; h1 = d.getBoundingClientRect().height; d.style.height = h0 + "px"; } else h1 = zart(d, s);
      F.a = d.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: Math.min(420, 200 + Math.abs(h1 - h0) * .3), easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
      F.a.onfinish = function () { if (!nyit) d.open = false; var a = F.a; vege(d); a.cancel(); };
    }
    if (nyit && !d.open) { d.open = true; requestAnimationFrame(function () { requestAnimationFrame(indul); }); }   // előbb az oldal `toggle` kezelője rajzolja meg a tartalmat
    else indul();
  }
  document.addEventListener("click", function (e) {
    var s = e.target.closest && e.target.closest("summary"), d = s && s.parentElement;
    if (e.defaultPrevented || !d || d.tagName !== "DETAILS" || rm.matches) return;
    var b = e.target.closest("a,button,input,select,textarea,label"); if (b && s.contains(b)) return;
    e.preventDefault(); var f = fut.get(d); megy(d, s, f ? !f.nyit : !d.open);
  });
})();
