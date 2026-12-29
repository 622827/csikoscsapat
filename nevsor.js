/* Névsor (munkatársak e-mail-címe és neve): a védett tárból, a perf/<PERF_ID>/meta/nevsor dokumentumból,
   amelyet csak a belépett csapattag olvashat. Az oldalakba e-mail-cím nem kerül vissza.
   cskNevsor(F, db, perfId, {mezőnév: céltárgy}, later) – a céltárgyakat helyben tölti fel (a hivatkozások megmaradnak),
   név szerint rendezve (a Firestore a kulcsokat tetszőleges sorrendben adja). Az ígéret mindig teljesül:
   a dokumentum adatával, vagy null-lal, ha nem olvasható (ill. 6 mp alatt nem jött meg). Ha később mégis megjön,
   a later(adat) hívódik. */
(function () {
  function fill(maps, d) {
    Object.keys(maps).forEach(function (f) {
      var t = maps[f], s = d[f] || {};
      Object.keys(t).forEach(function (k) { delete t[k]; });
      Object.keys(s).sort(function (a, b) { return String(s[a]).localeCompare(String(s[b]), "hu"); }).forEach(function (k) { t[k] = s[k]; });
    });
    return d;
  }
  window.cskNevsor = function (F, db, id, maps, later) {
    return new Promise(function (res) {
      var settled = false, timer = setTimeout(function () { done(null); }, 6000);
      function done(d) { if (settled) { if (d && later) later(d); return; } settled = true; clearTimeout(timer); res(d); }
      function fail() { done(null); window.addEventListener("online", read, { once: true }); }
      function read() {
        try {
          F.getDoc(F.doc(db, "perf", id, "meta", "nevsor")).then(function (s) {
            if (!s.exists()) return fail();
            done(fill(maps, s.data() || {}));
          }, fail);
        } catch (e) { fail(); }
      }
      read();
    });
  };
  /* Kötelező választás lenyílója: a meglévő választás megmarad, különben az alapérték; ha az nincs a listában, üres „válassz” sor. */
  window.cskNevsor.pick = function (sel, items, def, empty) {
    var cur = sel.value, has = function (v) { return !!v && items.some(function (it) { return it[0] === v; }); };
    sel.textContent = "";
    (has(def) ? items : [["", empty]].concat(items)).forEach(function (it) { var o = document.createElement("option"); o.value = it[0]; o.textContent = it[1]; sel.appendChild(o); });
    sel.value = has(cur) ? cur : (has(def) ? def : "");
  };
})();
