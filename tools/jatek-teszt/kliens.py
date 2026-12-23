"""Játékosítás – kliens tesztek és képernyőképek (Playwright, Chromium).

A Firebase SDK helyett a tools/mobil-ellenorzes/fbmock.js memóriás utánzata fut; az adatok a jatek-demo.js KITALÁLT adatai
(a motor szimulációjából – tools/jatek-teszt/demo-general.js). Valódi csapatadat, valódi belépés, hálózati írás nincs.
A mock Firestore-ba a dokumentumokat úgy töltjük, ahogy élesben a motor írja (config/jatek, jatek/<a belépett admin>, jatek_kozos/…);
a belépett felhasználó a mock admin fiókja (az auth.js ADMIN állandója) – a kulcsokban @@ADMIN@@ helyőrző áll, a böngésző cseréli ki.

Futtatás:  python3 tools/jatek-teszt/kliens.py [--kepek KIMENETI_MAPPA] [--csak heti|wrapped|jatek|egyeb]
"""
import asyncio, json, os, sys, re, urllib.request, ssl
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
MOCK = open(os.path.join(ROOT, "tools", "mobil-ellenorzes", "fbmock.js"), encoding="utf-8").read()
DEMO_JS = open(os.path.join(ROOT, "jatek-demo.js"), encoding="utf-8").read()
DEMO = json.loads(DEMO_JS[DEMO_JS.index("{"):DEMO_JS.rindex("}") + 1])
KEPEK = sys.argv[sys.argv.index("--kepek") + 1] if "--kepek" in sys.argv else None
CSAK = sys.argv[sys.argv.index("--csak") + 1] if "--csak" in sys.argv else ""
FONT_CACHE = os.path.join("/tmp", "jt-font-cache")
os.makedirs(FONT_CACHE, exist_ok=True)
A = "@@ADMIN@@"


def font_fetch(url):
    """Google Fonts a helyi gyorsítótárból (egyszer letöltve) – csak a képernyőképek betűtípusához."""
    k = os.path.join(FONT_CACHE, re.sub(r"[^A-Za-z0-9]", "_", url)[-180:])
    if os.path.isfile(k):
        return open(k, "rb").read()
    try:
        ca = os.path.expanduser("~/.ccr/ca-bundle.crt")
        ctx = ssl.create_default_context(cafile=ca) if os.path.isfile(ca) else None
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"})
        b = urllib.request.urlopen(req, timeout=20, context=ctx).read()
        open(k, "wb").write(b)
        return b
    except Exception:
        return None


def seed(mode, extra=None):
    S = {"users/" + A: {"name": "Teszt Admin", "role": "bl", "admin": True}}
    if mode in ("eles", "elonezet", "tag"):
        S["config/jatek"] = {"aktiv": mode in ("eles", "tag")}
        S["jatek/" + A] = dict(DEMO["profil"], heti="2026-W51", wrapped="2026-Q4")
        S["jatek/" + A + "/heti/2026-W51"] = DEMO["heti"]
        S["jatek/" + A + "/negyedev/2026-Q4"] = DEMO["negyedev"]
        S["jatek_kozos/kihivas"] = DEMO["kihivas"]
        S["jatek_kozos/feed"] = DEMO["feed"]
    if mode == "ki":
        S["config/jatek"] = {"aktiv": False}
    S.update(extra or {})
    # a helyőrzőt a böngésző cseréli a mock admin címére, amint az auth.js létrehozta a window.CSK-t
    return ("window.__S = " + json.dumps(S, ensure_ascii=False) + ";(function(){var t=setInterval(function(){var c=window.CSK;if(!c||!c.ADMIN)return;clearInterval(t);"
            "Object.keys(window.__S).forEach(function(k){if(k.indexOf('" + A + "')>-1){window.__S[k.split('" + A + "').join(c.ADMIN)]=window.__S[k];delete window.__S[k];}});},1)})();")


FIXNOW = ("(function(){var T=Date.UTC(2026,11,21,8,0,0),R=Date,S0=R.now();function D(){var a=[].slice.call(arguments);if(!a.length)a=[T+(R.now()-S0)];"
          "return new (Function.prototype.bind.apply(R,[null].concat(a)))()}D.now=function(){return T+(R.now()-S0)};D.UTC=R.UTC;D.parse=R.parse;D.prototype=R.prototype;window.Date=D})();")


UA_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
UA_AND = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"


async def uj_oldal(browser, w, h, mode="eles", ls=None, extra=None, scheme="dark", ua=UA_IOS):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, color_scheme=scheme, is_mobile=True, has_touch=True, user_agent=ua)
    init = seed(mode, extra) + "try{localStorage.setItem('csk_tags','[\"admin\",\"bl\"]');" + \
        "".join("localStorage.setItem(%s,%s);" % (json.dumps(k), json.dumps(v)) for k, v in dict({"csk_jt_latott": "2030-01-01T00:00:00Z"} if ls is None else ls, csk_push_nudge="4102444800000").items()) + "}catch(e){}"
    await ctx.add_init_script(init)
    await ctx.add_init_script(FIXNOW)
    if mode == "tag":   # nem admin csapattag (élesítés után)
        await ctx.add_init_script("(function(){var t=setInterval(function(){var c=window.CSK;if(c&&c.ready){clearInterval(t);c.ready.then(function(){c.isAdmin=false;});}},1)})();")
    net = []

    async def route(r):
        u = r.request.url
        if "gstatic.com/firebasejs" in u:
            await r.fulfill(body=MOCK, content_type="text/javascript")
        elif u.startswith("http://t/") or u.startswith("https://t/"):
            f = os.path.join(ROOT, u.split("://t/", 1)[1].split("?")[0].split("#")[0])
            if os.path.isfile(f):
                await r.fulfill(path=f)
            else:
                await r.fulfill(status=404, body="")
        elif "fonts.googleapis.com" in u or "fonts.gstatic.com" in u:
            b = font_fetch(u)
            if b is None:
                await r.abort()
            else:
                await r.fulfill(body=b, content_type="text/css" if "googleapis" in u else "font/woff2", headers={"Access-Control-Allow-Origin": "*"})
        elif "script.google.com" in u or "googleusercontent" in u:
            net.append(u)
            await r.fulfill(body="{}", content_type="application/json")
        else:
            await r.abort()
    await ctx.route("**/*", route)
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    return ctx, pg, errs, net


async def kep(pg, nev):
    if KEPEK:
        os.makedirs(KEPEK, exist_ok=True)
        await pg.screenshot(path=os.path.join(KEPEK, nev + ".png"))


OK, HIBA = [0], []


def check(cond, nev):
    if cond:
        OK[0] += 1
        print("ok   " + nev, flush=True)
    else:
        HIBA.append(nev)
        print("HIBA " + nev, flush=True)


KILOG = """(sel) => { const W = innerWidth, out = [];
  document.querySelectorAll(sel).forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (e.closest('.bg,.conf,.blob,.ring,.mf,.cf,[hidden]')) return;
    if (r.right > W + 1.5 || r.left < -1.5) out.push(String(e.className || e.tagName).slice(0, 30) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); });
  return out.slice(0, 4); }"""


async def heti(browser, w, h, q=False):
    tag = ("wrapped" if q else "heti") + "-" + str(w)
    ctx, pg, errs, _ = await uj_oldal(browser, w, h, "eles")
    await pg.goto("http://t/heti.html?" + ("q=2026-Q4" if q else "w=2026-W51") + "&still", wait_until="load")
    await pg.wait_for_selector(".slide.on", timeout=15000)
    await pg.evaluate("document.fonts.ready.then(()=>1)")
    await pg.wait_for_timeout(600)
    n = await pg.evaluate("document.querySelectorAll('.slide').length")
    check(n >= (8 if q else 9), f"{tag}: {n} dia")
    for i in range(n):
        await pg.wait_for_timeout(1400)
        nev = (await pg.evaluate("document.querySelector('.slide.on').className")).split()[1]
        bad = await pg.evaluate(KILOG, ".slide.on *")
        vfit = await pg.evaluate("(() => { const s = document.querySelector('.slide.on'); let m = 0; s.querySelectorAll('*').forEach(e => { if (e.closest('.bg,.conf')) return; const r = e.getBoundingClientRect(); if (r.height) m = Math.max(m, r.bottom); }); return Math.round(m - innerHeight); })()")
        check(not bad, f"{tag} {i+1}. ({nev}): semmi nem lóg ki oldalt {bad}")
        check(vfit <= 2, f"{tag} {i+1}. ({nev}): elfér függőlegesen ({vfit}px)")
        await kep(pg, f"{tag}-{i+1:02d}-{nev}")
        if i < n - 1:
            await pg.mouse.click(w * 0.8, h * 0.55)
    # az utolsó dián a „Megosztom” – kép készül (canvas → PNG)
    size = await pg.evaluate("window.__jtKep().then(b => b ? b.size : 0)")
    check(size > 20000, f"{tag}: a megosztó kép elkészül ({size} bájt)")
    if KEPEK and w == 390:
        data = await pg.evaluate("window.__jtKep().then(b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }))")
        import base64
        open(os.path.join(KEPEK, f"{'wrapped' if q else 'heti'}-megosztas-kep.png"), "wb").write(base64.b64decode(data.split(",")[1]))
    # balra koppintás visszalép
    await pg.mouse.click(w * 0.1, h * 0.55)
    await pg.wait_for_timeout(300)
    back = await pg.evaluate("[].indexOf.call(document.querySelectorAll('.slide'), document.querySelector('.slide.on'))")
    check(back == n - 2, f"{tag}: balra koppintás visszalép")
    check(not errs, f"{tag}: nincs JS-hiba {errs[:2]}")
    await ctx.close()


async def heti_extra(browser):
    # gratuláció a hét sztárjának (Firestore-út: jatek_kudos/<cél>__<e-mail>)
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "eles")
    await pg.goto("http://t/heti.html?w=2026-W51&still", wait_until="load")
    await pg.wait_for_selector(".slide.on", timeout=15000)
    idx = await pg.evaluate("[].findIndex.call(document.querySelectorAll('.slide'), s => s.classList.contains('s-sztar'))")
    for _ in range(idx):
        await pg.mouse.click(312, 460); await pg.wait_for_timeout(120)
    await pg.wait_for_timeout(1300)
    await pg.click(".slide.on .react button[data-r='🔥']")
    await pg.wait_for_timeout(500)
    doc = await pg.evaluate("Object.keys(window.__S).filter(k => k.indexOf('jatek_kudos/') === 0).map(k => [k, window.__S[k]])")
    t = DEMO["heti"]["sztar"]["t"]
    check(len(doc) == 1 and doc[0][0].startswith("jatek_kudos/" + t + "__") and doc[0][1]["t"] == t and doc[0][1]["r"] == "🔥", "gratuláció: egy dokumentum a szabály szerinti azonosítóval")
    check(await pg.evaluate("document.querySelectorAll('.slide.on .react button[disabled]').length") == 3, "gratuláció után a gombok letiltva (egyszer lehet)")
    await kep(pg, "heti-390-gratulacio-elkuldve")
    await ctx.close()
    # alsó harmad: csak saját fejlődés, nincs helyezés és szomszéd
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "eles", extra={"jatek/" + A + "/heti/2026-W51": DEMO["hetiSajat"]})
    await pg.goto("http://t/heti.html?w=2026-W51&still&s=3", wait_until="load")
    await pg.wait_for_selector(".slide.on", timeout=15000)
    await pg.wait_for_timeout(1400)
    txt = await pg.text_content(".slide.on")
    check("A te fejlődésed" in txt and "#" not in txt and not await pg.query_selector(".slide.on .board"), "rangsor: az alsó harmad csak a saját fejlődését látja (nincs helyezés, nincs lista)")
    await kep(pg, "heti-390-03-rang-sajat-fejlodes")
    await ctx.close()
    # kapcsoló kikapcsolva, nem admin: „Hamarosan”
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "ki")
    await pg.add_init_script("(function(){var t=setInterval(function(){var c=window.CSK;if(c&&c.ready){clearInterval(t);c.ready.then(function(){c.isAdmin=false;});}},1)})();")
    await pg.goto("http://t/heti.html", wait_until="load")
    await pg.wait_for_timeout(1500)
    check("Hamarosan" in await pg.inner_text("#msg"), "kikapcsolva (nem admin): a heti oldal csak „Hamarosan” üzenetet mutat")
    await kep(pg, "heti-390-kikapcsolva")
    await ctx.close()
    # admin előnézet kapcsoló nélkül: nem látszik; ?jatek=1-gyel igen
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "elonezet")
    await pg.goto("http://t/heti.html?w=2026-W51", wait_until="load")
    await pg.wait_for_timeout(1500)
    check("Hamarosan" in await pg.inner_text("#msg"), "előnézet: aktiv:false mellett az admin sem látja ?jatek=1 nélkül")
    await pg.goto("http://t/heti.html?w=2026-W51&jatek=1&still", wait_until="load")
    await pg.wait_for_selector(".slide.on", timeout=15000)
    await pg.wait_for_timeout(1200)
    check(await pg.text_content(".elo") == "Előnézet · csak te látod", "előnézet: ?jatek=1 után az adminnak látszik, „Előnézet” címkével")
    await kep(pg, "heti-390-elonezet-cimke")
    await ctx.close()
    # demó (kitalált adatok, Firestore nélkül)
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "ki")
    await pg.goto("http://t/heti.html?jatek=demo&still", wait_until="load")
    await pg.wait_for_selector(".slide.on", timeout=15000)
    check("kitalált" in await pg.text_content(".elo"), "demó: ?jatek=demo kitalált adatokkal fut")
    await ctx.close()


async def jatek(browser, w, h):
    tag = "jatek-" + str(w)
    ctx, pg, errs, _ = await uj_oldal(browser, w, h, "eles")
    await pg.goto("http://t/jatek.html", wait_until="load")
    await pg.wait_for_selector("#en .jel", timeout=15000)
    await pg.evaluate("document.fonts.ready.then(()=>1)")
    await pg.wait_for_timeout(1500)
    n = await pg.evaluate("document.querySelectorAll('#jfal .jel').length")
    check(n == 11, f"{tag}: jelványfal 11 jelvénnyel")
    meg = await pg.evaluate("document.querySelectorAll('#jfal .jel.meg').length")
    check(meg == len(DEMO["profil"]["jelveny"]), f"{tag}: a megszerzett jelvények száma egyezik a profillal ({meg})")
    check(not await pg.evaluate(KILOG, "main *"), f"{tag}: Én fül – semmi nem lóg ki")
    await kep(pg, f"{tag}-1-en")
    await pg.evaluate("document.getElementById('jelvenyek').scrollIntoView()")
    await pg.wait_for_timeout(400)
    await kep(pg, f"{tag}-2-jelvenyfal")
    await pg.click("#jfal .jel:not(.meg)")
    await pg.wait_for_timeout(400)
    check(await pg.is_visible("#jdlg"), f"{tag}: zárolt jelvényre koppintva a szabály és a haladás látszik")
    await kep(pg, f"{tag}-3-jelveny-reszlet")
    await pg.click("#jdlg .x")
    await pg.click("button[data-f='kihivas']")
    await pg.wait_for_timeout(1400)
    check(await pg.is_visible("#kihivas .vsb"), f"{tag}: Kihívás fül – élő sáv")
    check(not await pg.evaluate(KILOG, "main *"), f"{tag}: Kihívás fül – semmi nem lóg ki")
    await kep(pg, f"{tag}-4-kihivas")
    await pg.click("button[data-f='gratulaciok']")
    await pg.wait_for_timeout(900)
    items = await pg.evaluate("document.querySelectorAll('#gratulaciok .fi').length")
    check(items == len(DEMO["feed"]["items"]), f"{tag}: Gratulációk fül – {items} leadás")
    check(not await pg.evaluate(KILOG, "main *"), f"{tag}: Gratulációk fül – semmi nem lóg ki")
    await kep(pg, f"{tag}-5-gratulaciok")
    await pg.click("#gratulaciok .fi button.kd")
    await pg.wait_for_timeout(500)
    k = await pg.evaluate("Object.keys(window.__S).filter(k => k.indexOf('jatek_kudos/') === 0)")
    check(len(k) == 1 and k[0].startswith("jatek_kudos/" + DEMO["feed"]["items"][0]["t"] + "__"), f"{tag}: gratuláció a feedből")
    await kep(pg, f"{tag}-6-gratulacio-elkuldve")
    check(not errs, f"{tag}: nincs JS-hiba {errs[:2]}")
    await ctx.close()


async def egyeb(browser):
    # ünneplő ablak új jelvényre (bármelyik oldalon) + chip a fejlécben (főoldal)
    prof = dict(DEMO["profil"]); prof["jelveny"] = dict(prof["jelveny"]); prof["jelveny"]["szamlagyar"] = {"at": "2026-12-21T07:00:00.000Z"}
    for w, h in [(390, 844), (320, 640)]:
        ctx, pg, errs, _ = await uj_oldal(browser, w, h, "eles", ls={"csk_jt_latott": "2026-12-20T00:00:00Z", "csk_jt_heti": "2026-W51"}, extra={"jatek/" + A: dict(prof, heti="2026-W51")})
        await pg.goto("http://t/naplo.html", wait_until="load")
        try:
            await pg.wait_for_selector("#csk-jt-ov", timeout=12000)
            ok = True
        except Exception:
            ok = False
        check(ok, f"ünneplő ablak új jelvényre ({w})")
        await pg.wait_for_timeout(1300)
        await kep(pg, f"unnep-jelveny-{w}")
        if ok:
            await pg.click("#csk-jt-ov button.s")
        ctx2 = None
        await ctx.close()
    # rekord-ünneplés
    prof2 = dict(DEMO["profil"]); prof2["rekord"] = dict(prof2["rekord"]); prof2["rekord"]["uzlet"] = {"es": 140, "kat": "hitel", "at": "2026-12-21T07:00:00.000Z", "elozo": 96}
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "eles", ls={"csk_jt_latott": "2026-12-20T00:00:00Z"}, extra={"jatek/" + A: prof2})
    await pg.goto("http://t/naplo.html", wait_until="load")
    await pg.wait_for_selector("#csk-jt-ov", timeout=12000)
    await pg.wait_for_timeout(1300)
    check("140" in await pg.inner_text("#csk-jt-ov"), "ünneplő ablak új egyéni rekordra")
    await kep(pg, "unnep-rekord-390")
    await ctx.close()
    # fejléc: sorozat-chip és csengő-beállítások (Játék témák) a főoldalon
    for w, h in [(390, 844), (320, 640)]:
        ctx, pg, errs, _ = await uj_oldal(browser, w, h, "eles", ls={"csk_jt_latott": "2030-01-01T00:00:00Z"})
        await pg.goto("http://t/index.html", wait_until="load")
        try:
            await pg.wait_for_selector(".csk-jt", timeout=15000)
            ok = True
        except Exception:
            ok = False
        check(ok, f"fejléc: sorozat-chip ({w})")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("scrollTo(0,0)")
        await kep(pg, f"fejlec-chip-{w}")
        if ok:
            href = await pg.get_attribute(".csk-jt", "href")
            check(href.startswith("heti.html"), f"fejléc: új heti összefoglalónál a chip a heti oldalra visz ({w})")
        await ctx.close()
    inbox = [{"t": "Megjött a heti összefoglalód 🎉", "b": "114 ES, 🔥 8 hetes sorozat – nézd meg, hogy ment!", "l": "heti.html?w=2026-W51", "k": "heti", "at": "2026-12-21T06:20:00.000Z"},
             {"t": "🏅 Új jelvény: Százas", "b": "Megszerezted! Nézd meg a jelvényfaladon. 🎉", "l": "jatek.html#jelvenyek", "k": "jelveny", "at": "2026-12-18T15:00:00.000Z"},
             {"t": "🔥 3 gratulációt kaptál!", "b": "Lili, Petra és még 1 gratulált a leadásodhoz. Csak így tovább! 💪", "l": "jatek.html#gratulaciok", "k": "kudos", "at": "2026-12-17T16:00:00.000Z"}]
    for mode, varhato in (("eles", True), ("ki", False)):
        ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, mode, ua=UA_AND, extra={"push/" + A: {"tokens": {"x": {"t": "x"}}, "prefs": {}, "inbox": inbox, "olvasva": "2026-12-01"}})
        await ctx.grant_permissions(["notifications"], origin="https://t")
        await pg.add_init_script("try{Object.defineProperty(Notification,'permission',{get:function(){return 'granted'}})}catch(e){}")
        await pg.goto("https://t/index.html", wait_until="load")
        try:
            await pg.wait_for_selector(".csk-bell", timeout=15000)
            await pg.wait_for_timeout(1500)
            await pg.click(".csk-bell")
            await pg.wait_for_selector("#csk-push", timeout=5000)
            await pg.wait_for_timeout(1600)
            if mode == "eles":
                await kep(pg, "ertesites-lista-390")
            await pg.evaluate("var d=document.querySelector('#csk-push details.set'); if(d) d.open=true")
            await pg.wait_for_timeout(300)
            txt = await pg.text_content("#csk-push")
            van = "Heti összefoglaló" in txt and "Gratulációk" in txt and "Negyedéves Wrapped" in txt
            check(van == varhato, "értesítések: a Játék témák " + ("látszanak (bekapcsolva)" if varhato else "nem látszanak (kikapcsolva)"))
            if mode == "eles":
                await pg.evaluate("var h=[...document.querySelectorAll('#csk-push h3')].find(x=>x.textContent==='Játék'); if(h) h.scrollIntoView({block:'start'})")
                await pg.wait_for_timeout(300)
                await kep(pg, "ertesites-jatek-temak-390")
        except Exception as e:
            check(False, "értesítések panel (" + mode + "): " + str(e)[:160])
        await ctx.close()
    # kikapcsolt kapcsolóval a nem admin nem lát semmit (chip, Játék témák)
    ctx, pg, errs, _ = await uj_oldal(browser, 390, 844, "ki")
    await pg.add_init_script("(function(){var t=setInterval(function(){var c=window.CSK;if(c&&c.ready){clearInterval(t);c.ready.then(function(){c.isAdmin=false;});}},1)})();")
    await pg.goto("http://t/index.html", wait_until="load")
    await pg.wait_for_timeout(3500)
    check(not await pg.query_selector(".csk-jt"), "kikapcsolva: nincs sorozat-chip a fejlécben")
    await pg.goto("http://t/jatek.html", wait_until="load")
    await pg.wait_for_timeout(2500)
    check("Hamarosan" in await pg.inner_text("main"), "kikapcsolva: a jatek.html „Hamarosan” üzenetet mutat")
    await kep(pg, "jatek-390-kikapcsolva")
    await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if CSAK in ("", "heti"):
            for (w, h) in [(390, 844), (320, 640)]:
                await heti(b, w, h)
            await heti_extra(b)
        if CSAK in ("", "wrapped"):
            for (w, h) in [(390, 844), (320, 640)]:
                await heti(b, w, h, q=True)
        if CSAK in ("", "jatek"):
            for (w, h) in [(390, 844), (320, 640)]:
                await jatek(b, w, h)
        if CSAK in ("", "egyeb"):
            await egyeb(b)
        await b.close()
    print(f"\n{OK[0]} rendben, {len(HIBA)} hiba")
    if HIBA:
        print("\n".join(HIBA))
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
