/* Telefonos értesítések – a szolgáltatás (sw.js) része. A Firebase Cloud Messaging adatüzenetét jeleníti meg,
   koppintásra megnyitja a hozzá tartozó oldalt (ha már nyitva van, oda vált). */
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { data: { title: "Csikós csapat", body: e.data ? e.data.text() : "" } }; }
  var m = d.data || d.notification || d || {};
  var title = m.title || "Csikós csapat";
  e.waitUntil(self.registration.showNotification(title, {
    body: m.body || "", icon: "ikon/app-192.png", badge: "ikon/app-192.png", tag: m.tag || undefined, renotify: !!m.tag,
    data: { link: m.link || "index.html" }, lang: "hu", vibrate: [80, 40, 80]
  }).then(function () {   // ikon-jelvény az appon (ahol támogatott)
    try { if (self.navigator && navigator.setAppBadge) return self.registration.getNotifications().then(function (l) { return navigator.setAppBadge(l.length || 1); }); } catch (x) {}
  }));
});
/* Leadás-értesítés („🔥 Ádám most leadott +62 ES-t”, „🔥 Pörög a csapat: …”): koppintásra gratuláló ablak (ertesites.js, #gratula=Név:ES,…). A ertesites.js `gratula()` ugyanez. */
function cskGratula(t, b) {
  var m = /^🔥\s*(.+?) most leadott \+(\d+) ES/.exec(t || ""); if (m) return m[1] + ":" + m[2];
  if (!/^🔥\s*Pörög a csapat/.test(t || "")) return "";
  return String(b || "").split("·").map(function (x) { var k = /^\s*(.+?) \+(\d+)/.exec(x); return k ? k[1] + ":" + k[2] : ""; }).filter(Boolean).join(",");
}
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var link = new URL((e.notification.data && e.notification.data.link) || "index.html", self.registration.scope).href;
  var gr = cskGratula(e.notification.title, e.notification.body); if (gr) link = link.split("#")[0] + "#gratula=" + encodeURIComponent(gr);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if (cs[i].url.split("#")[0] === link.split("#")[0] && "focus" in cs[i]) {
      var c = cs[i]; if (link.indexOf("#") < 0) return c.focus();
      return c.focus().then(function (w) { (w || c).postMessage({ cskHash: link.slice(link.indexOf("#")) }); });   // már nyitva van: az oldal maga nyitja meg a részt
    } }
    return self.clients.openWindow(link);
  }));
});
