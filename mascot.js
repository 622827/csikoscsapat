/* Csapat-kabalák: Anna, Máté, Pál, Niki, Georgina, Marietta – SVG figurák az állapotnak megfelelő animációval.
   Használat: window.cskMascot(allapot, nev) → HTML; a CSS-t ez a fájl tölti be. */
(function () {
  var st = document.createElement("style"); st.textContent = `  /* Anna, a lead-kabala: az állapotnak megfelelően mozog */
  .mc { display: inline-block; vertical-align: middle; margin-right: 10px; width: 64px; position: relative; }
  .mc svg { width: 64px; height: 77px; overflow: visible; display: block; }
  .mc.csk-ki * { animation: none !important; }
  .mc .p, .mc .m-f, .mc .m-o { display: none; }
  .mc .all { animation: mc-bob 2.4s ease-in-out infinite; transform-origin: 40px 96px; }
  .mc .eye { animation: mc-blink 4s infinite; transform-origin: center; transform-box: fill-box; }
  @keyframes mc-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-1.5px) rotate(.6deg); } }
  @keyframes mc-blink { 0%,94%,100% { transform: scaleY(1); } 97% { transform: scaleY(.1); } }
  @keyframes mc-ring { 0%,100% { transform: rotate(0); } 20%,60% { transform: rotate(-9deg); } 40%,80% { transform: rotate(9deg); } }
  @keyframes mc-wave { 0%,100% { transform: rotate(-14deg); } 50% { transform: rotate(14deg); } }
  @keyframes mc-fade { 0%,100% { opacity: .15; } 50% { opacity: 1; } }
  @keyframes mc-spin { to { transform: rotate(360deg); } }
  @keyframes mc-tear { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(26px); opacity: 0; } }
  @keyframes mc-write { 0%,100% { transform: translate(0,0); } 25% { transform: translate(5px,-1px); } 50% { transform: translate(1px,1px); } 75% { transform: translate(6px,0); } }
  @keyframes mc-nod { 0%,100% { transform: rotate(0); } 50% { transform: rotate(5deg); } }
  @keyframes mc-jump { 0%,100% { transform: translateY(0); } 40% { transform: translateY(-10px) rotate(-3deg); } 70% { transform: translateY(-4px) rotate(2deg); } }
  @keyframes mc-conf { 0% { transform: translateY(-6px); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(70px) rotate(240deg); opacity: 0; } }
  @keyframes mc-pop { 0%,100% { transform: scale(1); } 50% { transform: scale(1.18); } }
  @keyframes mc-droop { 0%,100% { transform: rotate(0); } 50% { transform: rotate(-4deg) translateY(1px); } }
  .mc[data-a="Hívásra vár"] .p-hv, .mc[data-a="NVF"] .p-nvf, .mc[data-a="VH"] .p-vh, .mc[data-a="Időpont"] .p-ip, .mc[data-a="Segítséget igényel"] .p-seg, .mc[data-a="Ügyfél elállt"] .p-el, .mc[data-a="Aláírásra vár"] .p-al, .mc[data-a="Szerződés kész"] .p-sz, .mc[data-a="100% Leadva"] .p-100 { display: inline; }
  .mc[data-a="NVF"] .m-s, .mc[data-a="Ügyfél elállt"] .m-s, .mc[data-a="Segítséget igényel"] .m-s, .mc[data-a="100% Leadva"] .m-s { display: none; }
  .mc[data-a="NVF"] .m-f, .mc[data-a="Ügyfél elállt"] .m-f, .mc[data-a="Segítséget igényel"] .m-f { display: inline; }
  .mc[data-a="100% Leadva"] .m-o { display: inline; }
  .mc[data-a="Hívásra vár"] .phone, .mc[data-a="NVF"] .phone { animation: mc-ring .9s infinite; transform-origin: 60px 52px; }
  .mc .waves { animation: mc-fade 1.1s infinite; }
  .mc[data-a="VH"] .hand-m { animation: mc-spin 6s linear infinite; transform-origin: 66px 14px; transform-box: view-box; }
  .mc[data-a="Segítséget igényel"] .arm-up { animation: mc-wave .7s ease-in-out infinite; transform-origin: 18px 72px; }
  .mc[data-a="Segítséget igényel"] .q { animation: mc-pop .8s ease-in-out infinite; transform-origin: 14px 8px; }
  .mc[data-a="Ügyfél elállt"] .head { animation: mc-droop 2.6s ease-in-out infinite; transform-origin: 40px 62px; }
  .mc[data-a="Ügyfél elállt"] .tear { animation: mc-tear 1.8s ease-in infinite; }
  .mc[data-a="Aláírásra vár"] .pen { animation: mc-write 1.2s ease-in-out infinite; }
  .mc[data-a="Időpont"] .head, .mc[data-a="Szerződés kész"] .head { animation: mc-nod 1.6s ease-in-out infinite; transform-origin: 40px 62px; }
  .mc[data-a="Szerződés kész"] .thumb { animation: mc-pop 1s ease-in-out infinite; transform-origin: 64px 74px; }
  .mc[data-a="100% Leadva"] .all { animation: mc-jump 1s ease-in-out infinite; }
  .mc[data-a="100% Leadva"] .cf { animation: mc-conf 1.8s linear infinite; }
  @media (prefers-reduced-motion: reduce) { .mc *, .mc .all { animation: none !important; } }
`; document.head.appendChild(st);
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var FIG = {
    "Gulyás Anna": { sk: "#f6d2b4", body: "#1d1d22",
      back: "<path d='M17 42C13 70 17 84 25 92L55 92C63 84 67 70 63 42C63 20 51 10 40 10C29 10 17 20 17 42Z' fill='#b5502b'/>",
      inner: "<path d='M33 63L40 76L47 63Z' fill='#2b2b33'/><path d='M36 64Q40 72 44 64' stroke='#e8c46a' stroke-width='1' fill='none'/>",
      hair: "<path d='M24 40C23 24 33 17 42 19C52 19 57 27 56 40C52 31 44 27 36 29C31 31 27 35 24 40Z' fill='#b5502b'/><g transform='translate(0 -1)'><rect x='23' y='15' width='15' height='8' rx='3.5' fill='#16161a'/><rect x='42' y='15' width='15' height='8' rx='3.5' fill='#16161a'/><rect x='37' y='17' width='6' height='2' fill='#16161a'/><path d='M26 17h6' stroke='#5a5a66' stroke-width='1.2' stroke-linecap='round'/><path d='M45 17h6' stroke='#5a5a66' stroke-width='1.2' stroke-linecap='round'/></g>", face: "" },
    "Csikós Máté": { sk: "#f2c4a0", body: "#1b2a4a",
      back: "",
      inner: "<path d='M33 63L40 80L47 63Z' fill='#f4f4f4'/><path d='M33 63L38 78L28 70Z' fill='#142038'/><path d='M47 63L42 78L52 70Z' fill='#142038'/><rect x='50' y='73' width='6' height='3' rx='1' fill='#ff8fb8'/>",
      hair: "<path d='M24.5 40C23 22 32 14 42 14C52 14 58 23 55.5 40C53 31 48 24 40 24C33 24 28 30 24.5 40Z' fill='#5a3b26'/><path d='M30 20C34 12 46 12 52 20' stroke='#6e4a31' stroke-width='3' fill='none' stroke-linecap='round'/>",
      face: "<path d='M26.5 46Q27 58 40 60.5Q53 58 53.5 46Q47 55 40 55Q33 55 26.5 46Z' fill='#7a5a45' opacity='.32'/><circle cx='34' cy='43' r='6.2' fill='none' stroke='#6b6f78' stroke-width='1.2'/><circle cx='46' cy='43' r='6.2' fill='none' stroke='#6b6f78' stroke-width='1.2'/><path d='M40 42.5h0M40.2 42.3Q40 41.6 39.8 42.3' stroke='#6b6f78' stroke-width='1.2' fill='none'/>" },
    "Farkas Niki": { sk: "#f3cdb0", body: "#2a2a30",
      back: "<circle cx='40' cy='9' r='6' fill='#3a2a22'/>",
      inner: "<path d='M15 96L15 76C15 68 21 64.5 28 63.5L31 82L20 96Z' fill='#dcd6c4'/><path d='M65 96L65 76C65 68 59 64.5 52 63.5L49 82L60 96Z' fill='#dcd6c4'/><path d='M18 78v16M22 74v18M62 78v16M58 74v18' stroke='#3a3a3a' stroke-width='1' opacity='.7'/><path d='M33 63L40 80L47 63Z' fill='#e9e4d6'/><path d='M36 64Q40 71 44 64' stroke='#d3dae0' stroke-width='1.1' fill='none'/><path d='M38 66v12M42 66v12' stroke='#3a3a3a' stroke-width='.8' opacity='.6'/>",
      hair: "<path d='M24.5 40C23 24 32 15 41 15C51 15 57 24 55.5 40C52 31 47 25 40 25C33 25 28 30 24.5 40Z' fill='#3a2a22'/><g transform='translate(0 -1)'><rect x='23' y='15' width='15' height='8' rx='3.5' fill='#16161a'/><rect x='42' y='15' width='15' height='8' rx='3.5' fill='#16161a'/><rect x='37' y='17' width='6' height='2' fill='#16161a'/><path d='M26 17h6' stroke='#5a5a66' stroke-width='1.2' stroke-linecap='round'/><path d='M45 17h6' stroke='#5a5a66' stroke-width='1.2' stroke-linecap='round'/></g>", face: "" },
    "Baki-Szilágyi Georgina": { sk: "#f1cfb2", body: "#d8b98f",
      back: "<path d='M16 42C11 72 16 88 25 95L55 95C64 88 69 72 64 42C64 20 52 10 40 10C28 10 16 20 16 42Z' fill='#17121a'/>",
      inner: "<path d='M33 63L40 78L47 63Z' fill='#faf7f2'/><path d='M33 63L38 78L28 71Z' fill='#bd9a70'/><path d='M47 63L42 78L52 71Z' fill='#bd9a70'/><circle cx='36' cy='86' r='1.2' fill='#8a6a3f'/><circle cx='44' cy='86' r='1.2' fill='#8a6a3f'/>",
      hair: "<path d='M23.5 42C22 24 32 14.5 41 14.5C52 14.5 58 25 56.5 42C54 32 48 23.5 41 23.5C34 23.5 28 32 23.5 42Z' fill='#17121a'/><path d='M30 20C35 15 46 15 52 21' stroke='#3a3040' stroke-width='1.6' fill='none' stroke-linecap='round'/>",
      face: "<path d='M30.5 38.5Q34 36.5 37.5 38' stroke='#17121a' stroke-width='1.3' fill='none' stroke-linecap='round'/><path d='M49.5 38.5Q46 36.5 42.5 38' stroke='#17121a' stroke-width='1.3' fill='none' stroke-linecap='round'/>" },
    "Adorjáni-Vas Marietta": { sk: "#f4d5c0", body: "#3b3a52",
      back: "<path d='M17 42C14 62 16 74 22 80L58 80C64 74 66 62 63 42C63 20 52 11 40 11C28 11 17 20 17 42Z' fill='#5b2630'/>",
      inner: "<path d='M33.5 63L40 75L46.5 63Z' fill='#f4d5c0'/><path d='M32 62L38 75L30 69Z' fill='#4b4a68'/><path d='M48 62L42 75L50 69Z' fill='#4b4a68'/><path d='M34 65Q40 80 46 65' stroke='#e8c46a' stroke-width='1' fill='none'/><circle cx='40' cy='76' r='1.5' fill='#e8c46a'/>",
      hair: "<path d='M23.5 42C22 23 32 13.5 42 13.5C53 13.5 58.5 24 56.5 42C54.5 34 51 27.5 45 24C38 27 29.5 30 23.5 42Z' fill='#5b2630'/><path d='M32 19C37 14.5 46 14.5 52 20' stroke='#7e3a46' stroke-width='1.6' fill='none' stroke-linecap='round'/>",
      face: "<path d='M30.5 38.8Q34 37 37.5 38.4' stroke='#3d1a20' stroke-width='1.2' fill='none' stroke-linecap='round'/><path d='M49.5 38.8Q46 37 42.5 38.4' stroke='#3d1a20' stroke-width='1.2' fill='none' stroke-linecap='round'/>" },
    "Ónodi Virág": { sk: "#f6d3b8", body: "#2b3047",
      back: "<path d='M49 13C66 14 76 34 72 58C71 70 68 82 63 90C61 78 62 66 60 52C58 36 52 25 44 18Z' fill='#e6cd92'/><path d='M60 30C68 40 69 58 66 76' stroke='#f4e3b0' stroke-width='1.6' fill='none' stroke-linecap='round'/>",
      inner: "<path d='M31 62L40 79L49 62Z' fill='#17171c'/><path d='M31 62L38 79L26 71Z' fill='#222840'/><path d='M49 62L42 79L54 71Z' fill='#222840'/>",
      hair: "<path d='M24.5 40C23 22 32 13.5 41 13.5C52 13.5 58 23 55.5 40C53 31.5 48 24.5 40 24.5C33 24.5 28 30 24.5 40Z' fill='#e6cd92'/><path d='M27 31C31 24 38 22 46 23C51 24 54 28 55 33' stroke='#9a7646' stroke-width='1.5' fill='none' stroke-linecap='round' opacity='.75'/><path d='M30 18C35 14 45 14 51 19' stroke='#f4e3b0' stroke-width='1.4' fill='none' stroke-linecap='round'/><rect x='52' y='15' width='5' height='4' rx='1.5' fill='#17171c' transform='rotate(25 54 17)'/>",
      face: "<path d='M29.5 37.2Q33.5 35.6 37.5 37' stroke='#a07a4e' stroke-width='1.2' fill='none' stroke-linecap='round'/><path d='M50.5 37.2Q46.5 35.6 42.5 37' stroke='#a07a4e' stroke-width='1.2' fill='none' stroke-linecap='round'/><path d='M27.5 39.2L38.6 40.4Q39.6 47.6 34 48.6Q28 48.6 27.5 43Z' fill='#cfe3f5' fill-opacity='.18' stroke='#17171c' stroke-width='1.7' stroke-linejoin='round'/><path d='M52.5 39.2L41.4 40.4Q40.4 47.6 46 48.6Q52 48.6 52.5 43Z' fill='#cfe3f5' fill-opacity='.18' stroke='#17171c' stroke-width='1.7' stroke-linejoin='round'/><path d='M39 42Q40 41 41 42' stroke='#17171c' stroke-width='1.3' fill='none'/><path d='M27.5 39.2L24.5 38M52.5 39.2L55.5 38' stroke='#17171c' stroke-width='1.4' stroke-linecap='round'/><circle cx='54.6' cy='52' r='2.4' fill='none' stroke='#e0b84a' stroke-width='1.1'/>" },
    "Babinka Pál": { lift: 7, sk: "#efbf9b", body: "#8fb4de",
      back: "",
      inner: "<path d='M34 63L40 74L46 63Z' fill='#efbf9b'/><path d='M32 62L38 74L30 68Z' fill='#a9c6e8'/><path d='M48 62L42 74L50 68Z' fill='#a9c6e8'/><path d='M40 74V96' stroke='#6e93bf' stroke-width='1' stroke-dasharray='2 3'/>",
      hair: "<path d='M25 38C24 24 32 17 41 17C51 17 57 24 55 38C53 30 48 25 40 25C33 25 28 30 25 38Z' fill='#6f5232'/>",
      face: "<path d='M26.5 46Q27 59 40 61.5Q53 59 53.5 46Q47 54 40 54Q33 54 26.5 46Z' fill='#8a6a45' opacity='.42'/>" }
  };
  FIG["Szilágyi Georgina"] = FIG["Baki Georgina"] = FIG["Baki-Szilágyi Georgina Gyöngyi"] = FIG["Baki-Szilágyi Georgina"];
  FIG["Onodi Virag"] = FIG["Ónodi Virág"];
  FIG["Vas Marietta"] = FIG["Vas Marcsi"] = FIG["Adorjáni Marietta"] = FIG["Adorjáni-Vas Marietta"];
  function mascot(a, who) {
    var F = FIG[who] || FIG["Gulyás Anna"];
    var cf = [[6, "#ff5c8a", 0], [20, "#ffd23f", .4], [34, "#3bb2f6", .8], [48, "#6bd968", .2], [62, "#ff9f1c", .6], [74, "#c77dff", 1]].map(function (c) { return "<rect class='cf' x='" + c[0] + "' y='0' width='4' height='7' rx='1' fill='" + c[1] + "' style='animation-delay:" + c[2] + "s'/>"; }).join("");
    return "<span class='mc' data-a='" + esc(a) + "' title='" + esc(a) + "' aria-hidden='true'><svg viewBox='0 0 80 96'>" +
      "<g class='all'>" +
      F.back +
      "<path d='M15 96L15 76C15 67 26 63 40 63C54 63 65 67 65 76L65 96Z' fill='" + F.body + "'/>" + F.inner +
      "<g class='arm-up p p-seg'><rect x='5' y='54' width='9' height='24' rx='4.5' fill='" + F.body + "'/><circle cx='9.5' cy='52' r='5' fill='" + F.sk + "'/></g>" +
      (F.lift ? "<rect x='35' y='" + (54 - F.lift) + "' width='10' height='" + (F.lift + 12) + "' rx='3' fill='" + F.sk + "'/>" : "") + "<g class='head'><g transform='translate(0 -" + (F.lift || 0) + ")'><rect x='35' y='54' width='10' height='11' rx='3' fill='" + F.sk + "'/><ellipse cx='40' cy='42' rx='15' ry='17' fill='" + F.sk + "'/>" + F.hair +
      "<ellipse class='eye' cx='34' cy='43' rx='1.9' ry='2.3' fill='#2b2b2b'/><ellipse class='eye' cx='46' cy='43' rx='1.9' ry='2.3' fill='#2b2b2b'/>" + F.face +
      "<circle cx='29.5' cy='48' r='3' fill='#ff8fa8' opacity='.45'/><circle cx='50.5' cy='48' r='3' fill='#ff8fa8' opacity='.45'/>" +
      "<path class='m-s' d='M35 50Q40 56 45 50' stroke='#b0453b' stroke-width='1.8' fill='none' stroke-linecap='round'/>" +
      "<path class='m-f' d='M35 54Q40 49 45 54' stroke='#b0453b' stroke-width='1.8' fill='none' stroke-linecap='round'/>" +
      "<ellipse class='m-o' cx='40' cy='52' rx='4' ry='3.4' fill='#b0453b'/>" +
      "<g class='p p-seg' stroke='#5a2a1a' stroke-width='1.6' stroke-linecap='round'><path d='M30 38.5L37 36'/><path d='M50 38.5L43 36'/></g>" +
      "<g class='p p-el' stroke='#5a2a1a' stroke-width='1.6' stroke-linecap='round'><path d='M30 39L37 36.5'/><path d='M50 39L43 36.5'/><ellipse class='tear' cx='33' cy='47' rx='1.6' ry='2.4' fill='#5ab4ff'/></g></g></g>" +
      "<g class='p p-hv p-nvf'><g class='phone'><rect x='55' y='33' width='8' height='14' rx='2' fill='#2a2a30'/><rect x='56.4' y='35' width='5.2' height='9' rx='1' fill='#6fb7ff'/></g><g class='waves'><path d='M66 36Q69 40 66 44' stroke='#6fb7ff' stroke-width='1.5' fill='none' stroke-linecap='round'/><path d='M69 33Q74 40 69 47' stroke='#6fb7ff' stroke-width='1.5' fill='none' stroke-linecap='round'/></g></g>" +
      "<g class='p p-nvf'><circle cx='15' cy='20' r='8' fill='#cc0066'/><path d='M11.5 16.5l7 7M18.5 16.5l-7 7' stroke='#fff' stroke-width='2' stroke-linecap='round'/></g>" +
      "<g class='p p-vh'><circle cx='66' cy='14' r='10' fill='#fff' stroke='#f1c40f' stroke-width='2.4'/><path d='M66 14V8' stroke='#333' stroke-width='1.6' stroke-linecap='round'/><path class='hand-m' d='M66 14L71 14' stroke='#cc0066' stroke-width='1.6' stroke-linecap='round'/></g>" +
      "<g class='p p-ip'><rect x='56' y='4' width='20' height='19' rx='3' fill='#fff' stroke='#2d7ff9' stroke-width='1.6'/><rect x='56' y='4' width='20' height='6' rx='3' fill='#2d7ff9'/><path d='M61 16.5l3.2 3.2 6.2-6.4' stroke='#1f9d55' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round'/></g>" +
      "<g class='q p p-seg'><circle cx='14' cy='8' r='8' fill='#cc0066'/><text x='14' y='12.5' font-size='12' font-weight='800' text-anchor='middle' fill='#fff' font-family='sans-serif'>?</text></g>" +
      "<g class='p p-al'><rect x='20' y='72' width='40' height='24' rx='2' fill='#fff' stroke='#8e44ad' stroke-width='1.4'/><path d='M26 79h28M26 84h28M26 89h16' stroke='#c9b3d9' stroke-width='1.6'/><g class='pen'><path d='M50 92L58 80' stroke='#8e44ad' stroke-width='2.6' stroke-linecap='round'/><circle cx='49.2' cy='93' r='1.3' fill='#222'/></g></g>" +
      "<g class='p p-sz'><rect x='54' y='68' width='15' height='13' rx='4' fill='" + F.sk + "'/><g class='thumb'><rect x='57' y='56' width='6' height='14' rx='3' fill='" + F.sk + "'/></g><circle cx='70' cy='54' r='2' fill='#ffd23f'/><circle cx='11' cy='62' r='1.6' fill='#ffd23f'/></g>" +
      "<g class='p p-100'><rect x='60' y='42' width='9' height='30' rx='3' fill='#1b3d2a'/><rect x='62.5' y='32' width='4' height='12' rx='1.5' fill='#d9b44a'/><rect x='60' y='54' width='9' height='9' fill='#ff4d9d'/><circle cx='56' cy='72' r='5' fill='" + F.sk + "'/></g>" +
      "</g><g class='p p-100'>" + cf + "</g></svg></span>";
  }
  window.cskMascot = mascot;
  /* Csak a látható kabala mozog (a képernyőn kívüliek is terhelték a görgetést) */
  if (window.IntersectionObserver) {
    var lat = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("csk-ki", !e.isIntersecting); }); }, { rootMargin: "80px" });
    var keres = function (n) { if (n.nodeType !== 1) return; if (n.classList.contains("mc")) lat.observe(n); else n.querySelectorAll(".mc").forEach(function (m) { lat.observe(m); }); };
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.removedNodes.forEach(function (n) { if (n.nodeType === 1) n.querySelectorAll(".mc").forEach(function (x) { lat.unobserve(x); }); }); m.addedNodes.forEach(keres); }); }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
