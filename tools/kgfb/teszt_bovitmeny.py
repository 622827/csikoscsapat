"""A bővítmény tesztje VALÓDI Chromiumban, betöltött bővítménnyel, a számoló utánzatán.  Futtatás: python3 tools/kgfb/teszt_bovitmeny.py"""
import json, os, re, sys, tempfile, time
from playwright.sync_api import sync_playwright
from kozos import *
E = Eredmeny()
KGFB = "https://csikoscsapat.hu/kgfb.html"
PANEL = "() => { const g = document.querySelector('kgfb-panel'); if (!g) return null; const s = g.shadowRoot; return { cim: s.querySelector('h2').textContent, szoveg: s.querySelector('.r').textContent, lista: [...s.querySelectorAll('li')].map(x => x.textContent) }; }"
TILTOTT = re.compile(r"aj[áa]nlatot\s+tesz|meger[őo]s[íi]t|összes nyilatkozat|kötelező nyilatkozat|elfogad", re.I)

class Kornyezet:
    def __init__(s, p, cfg=None, sotet=False):
        s.naplo = []; s.dir = tempfile.TemporaryDirectory()
        s.ctx = p.chromium.launch_persistent_context(s.dir.name, headless=True, channel="chromium", viewport={"width": 1280, "height": 900}, color_scheme="dark" if sotet else "light",
            args=[f"--disable-extensions-except={BOVITMENY}", f"--load-extension={BOVITMENY}", "--host-resolver-rules=MAP * ~NOTFOUND"])
        s.ctx.add_init_script("window.__cfg = " + json.dumps(cfg or {}) + ";"); utvonal(s.ctx, naplo=s.naplo)
        s.sw = s.ctx.service_workers[0] if s.ctx.service_workers else s.ctx.wait_for_event("serviceworker", timeout=15000)
        s.konzol = []
    def indit(s, cs, var=True, kattint=True):
        """a csikoscsapat.hu lapjáról, valódi kattintással adja át a csomagot"""
        o = s.oldal = s.ctx.new_page(); o.route("**/kgfb.html", lambda r: r.fulfill(body="<!doctype html><meta charset=utf-8><button id=b>Indít</button>", content_type="text/html")); o.goto(KGFB)
        o.evaluate("""cs => { window.__v = []; addEventListener('message', e => { if (e.data && e.data.kgfb === 'bovitmeny') __v.push(e.data); }); window.__indit = () => postMessage({ kgfb: 'oldal', t: 'indit', azon: 'x1', csomag: cs }, location.origin); document.getElementById('b').onclick = __indit; postMessage({ kgfb: 'oldal', t: 'ping' }, location.origin); }""", cs)
        o.wait_for_function("__v.some(x => x.t === 'itt')")
        if not kattint: o.evaluate("setTimeout(__indit, 6500)"); time.sleep(8); o.wait_for_function("__v.some(x => x.t === 'valasz')"); return o.evaluate("__v.find(x => x.t === 'valasz')")
        if not var: o.click("#b"); o.wait_for_function("__v.some(x => x.t === 'valasz')"); return o.evaluate("__v.find(x => x.t === 'valasz')")
        with s.ctx.expect_page() as uj: o.click("#b")
        s.lap = uj.value; s.lap.on("console", lambda m: None if m.text.startswith("[DOM]") else s.konzol.append(m.text)); s.lap.on("pageerror", lambda x: s.konzol.append("HIBA " + str(x))); s.lap.wait_for_url(re.compile(r"^https://(ovb\.)?biztositasbazis\.net/")); return s.lap
    def tar(s): return s.sw.evaluate("chrome.storage.session.get(null)")
    def var(s, minta, ms=60000):
        t = time.time() + ms / 1000
        while time.time() < t:
            try: p = s.lap.evaluate(PANEL)
            except Exception: p = None   # épp lapot vált
            if p and re.search(minta, p["cim"]): return p
            s.lap.wait_for_timeout(100)
        s.lap.screenshot(path=os.path.join(KEPEK, "idotullepes.png")); raise TimeoutError(f"nem jött: {minta}; panel: {s.lap.evaluate(PANEL)}")
    def gomb(s, nev): s.lap.locator(f"kgfb-panel button[data-g={nev}]").click()
    def nyilatkozatok(s):
        s.var("nyilatkozat")
        for x in s.lap.locator("#app input[type=checkbox]").all(): x.check()
        s.lap.locator("#app button", has_text="Tovább").click()
    def biztosito(s):
        s.var("Válasszatok", 120000); s.lap.locator("#app button", has_text="Kiválasztom").first.click(timeout=20000); s.lap.locator(".lebeg").click()
    def gepi(s): return [k for k in s.lap.evaluate("window.__kl") if not k["i"]]
    def zar(s): s.ctx.close(); s.dir.cleanup()

def teljes(p, cfg, nev, kepek=False, sotet=False):
    print("\n==", nev); k = Kornyezet(p, cfg, sotet)
    lap = k.indit(csomag()); E.ok(lap.url.startswith("https://biztositasbazis.net/ovb-kgfb-casco/start?name=" + SLUG), "a megfelelő címet nyitja, a linknévvel")
    E.ok("Péter" not in lap.url and "AAAA" not in lap.url, "a címben nincs ügyféladat")
    k.var("nyilatkozat"); lap.wait_for_timeout(1200)
    E.ok(not k.gepi() and lap.locator("#app input:checked").count() == 0, "a nyilatkozatokhoz nem nyúl, emberre vár")
    if kepek: lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-1-nyilatkozat.png"))
    k.nyilatkozatok(); lap.wait_for_function("document.body.innerText.includes('Jármű és ügyfél adatai')", timeout=60000)
    if kepek: lap.wait_for_timeout(2500); lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-2-kitoltes" + ("-sotet" if sotet else "") + ".png"))
    k.biztosito()
    lap.wait_for_function("location.hash.startsWith('#/AjanlatAdatok')", timeout=60000); E.ok(lap.evaluate("window.__assz") == {"gomb": "igen", "csomag": ["Prémium csomag"]}, "az asszisztencia-ablakban a megbeszélt csomagot jelöli", str(lap.evaluate("window.__assz")))
    v = k.var("Innen te|Nézd meg|Megálltam|hibát jelez", 120000); E.ok(v["cim"].startswith("Innen te"), "a Nyilatkozatok lapon megáll", str(v))
    if kepek: lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-3-vege.png"))
    a = lap.evaluate("window.__A")
    vart = {"Mikor esedékes az évforduló?": EVF.strftime("%Y.%m.%d."), "Telefonszám": "201234567", "E-mail megerősítés": "proba@example.test", "Rendszám": "AAAA001", "Gyártmány": "Opel (D)", "Típus": "Astra", "Hengerűrtartalom": "1598", "Tulajdonszerzés dátuma": "2018.04.02.", "Rendszeresen közlekedik munkahelyére a fenti gépjárművel?": "Igen, a munkahely legfeljebb 60 km-re van az életvitel szerinti tartózkodási helyétől", "Neve": "Próba Péter", "Település": "Mintaváros", "Első jogosítvány megszerzésének a dátuma": "1999.07.08.", "Van 24 évnél fiatalabb gyermeke": True, "Legfiatalabb gyermek születési ideje": "2010.03.04.", "Melyik évben érte el a B10 besorolását?": "2012", "Aktuális KGFB szerződésének kezdete": "2021", "Aktuális KGFB szerződés kezdete": "2021.03.05.", "Fentin kívül üzemeltetett gépjárművek száma": "1 db", "Folyamatos, max 180 nap megszakítású KGFB szerződés kezdete": "2005.01.02. és 2006.01.01. közötti a szerződés kezdete", "Okozott-e kárt?": "Nem okoztam", "Az elmúlt 1 évben rendelkezett legalább 9 hónapig KGFB biztosítással?": "Rendelkeztem", "Alvázszám": "W0LTESZT000000001", "Születési ország": "Magyarország", "Közterület neve": "Minta utca", "Házszám -tól": "12", "Emelet": "2", "A levelezési cím megegyezik a fenti címmel": True, "Ajánlattétel helye": "Mintaváros"}
    rossz = {x: a.get(x) for x in vart if a.get(x) != vart[x]}; E.ok(not rossz, f"{len(vart)} mintavételezett mező értéke pontos", str(rossz)); E.ok(len(a) >= 80, f"{len(a)} mező van kitöltve", str(len(a)))
    g = k.gepi(); E.ok(len(g) > 60 and not [x for x in g if TILTOTT.search(x["s"]) or TILTOTT.search(x["c"])], f"{len(g)} gépi kattintás, egyik sem tiltott feliratú")
    E.ok(not [x for x in g if re.match(r"#/(Nyilatkozatok|Ajanlat)(/|$)", x["u"])], "a Nyilatkozatok lapon egyetlen kattintás sincs"); E.ok(lap.evaluate("window.__TILOS") is None, "egyik csapda sem sült el")
    E.ok({x["s"].upper() for x in g if x["c"] == "BUTTON"} <= {"TOVÁBB", "IGEN", "MEGKÖTÖM"} and sum(x["s"].upper() == "TOVÁBB" for x in g) == 3, "gombot csak a megengedettek közül nyomott (3 × Tovább)", str({x["s"] for x in g if x["c"] == "BUTTON"}))
    E.ok({x["c"] for x in g if x["c"].startswith("pipa")} == {"pipa:Van 24 évnél fiatalabb gyermeke", "pipa:A levelezési cím megegyezik a fenti címmel", "pipa:Kiválasztom"}, "jelölőnégyzetből csak a három megengedettet")
    lap.wait_for_timeout(400); E.ok(k.tar() == {} and k.sw.evaluate("chrome.alarms.getAll()") == [], "a végén a tár üres, az időzítő törölve")
    E.ok(k.sw.evaluate("Promise.all([chrome.storage.local.get(null), chrome.storage.sync.get(null)])") == [{}, {}], "local és sync tárba semmi nem került")
    E.ok(not k.konzol, "a konzolra semmit nem írt", str(k.konzol[:3])); E.ok(all(u.startswith(("https://csikoscsapat.hu/", "https://biztositasbazis.net/")) and m == "GET" for m, u in k.naplo), "a bővítmény nem indított hálózati kérést")
    lap.evaluate("location.hash = '#/AjanlatAdatok/teszt1/0'"); n = len(k.gepi()); lap.wait_for_timeout(1500); E.ok(len(k.gepi()) == n, "leszerelés után visszalépve sem éled fel"); k.zar()

with sync_playwright() as p:
    teljes(p, {"evf": "gomb"}, "Teljes út, gombos Igen/Nem", kepek=True)
    if "--gyors" not in sys.argv: teljes(p, {"evf": "select", "lassu": 900}, "Teljes út, lassú oldal, listás Igen/Nem", kepek=True, sotet=True)

    print("\n== Évfordulós link: teljes út"); L = "#/Alapadatok/111/222"; PSZ = lambda k: k.lap.evaluate("() => [window.__nyom, window.__irt]")
    k = Kornyezet(p, {"link": {"Van 24 évnél fiatalabb gyermeke": True, "Tulajdonszerzés dátuma": ""}, "keses": 1500}); lap = k.indit(linkcsomag(adat={"gyerek24": "Igen", "gyerek_szul": "2010-03-04", "tulajdonszerzes": "2018-04-02", "alvazszam": "W0LTESZT000000001"}), var=True)
    lap.wait_for_url("**/ovb-kgfb-casco/start**", timeout=30000); m = k.tar()["munka"]["csomag"]; E.ok(m["kod"] == "", "a kód a beírás után azonnal törölve a munkából"); E.ok(lap.evaluate("Object.keys(window).filter(x => /KGFB/.test(x)).length") == 0, "a lap szkriptjei nem látják a bővítmény adatait")
    v = k.var("Nézzétek át|Nézd meg|Megálltam", 90000); E.ok(v["cim"] == "Nézzétek át az ügyféllel, változott-e valami tavaly óta" and len(v["lista"]) == 14 and not re.search(r"\d{4}|Opel|Próba|AAAA", " ".join(v["lista"]).replace("24 év", "")), "kötelező megállás, 14 tétel, csak nevek, érték nélkül", str(v)); lap.wait_for_timeout(1500); E.ok(lap.evaluate("location.hash") == L, "az átnézésig nem lép tovább"); lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-6-atnezes.png"))
    a, ev = lap.evaluate("window.__A"), lap.evaluate("window.__EV"); elt = {x: a.get(x) for x in ev if ev[x] and a.get(x) != ev[x]}; E.ok(not elt, "egyetlen előre kitöltött érték sem változott", str(elt)); E.ok([a["KGFB előzményszerződés megszűnésének oka"], a["Utolsó műszaki vizsga időpontja 180 napon belüli?"], a["Tulajdonszerzés dátuma"], a["Legfiatalabb gyermek születési ideje"]] == ["Szerződő általi felmondás", "Nem", "2018.04.02.", "2010.03.04."], "csak az üreseket töltötte ki (a gyermek dátumát is)", str(a.get("Legfiatalabb gyermek születési ideje")))
    lap.evaluate("document.querySelector('kgfb-panel').shadowRoot.querySelector('[data-g=folytat]').click()"); lap.wait_for_timeout(800); E.ok(lap.evaluate("location.hash") == L, "a Folytatást az oldal szkriptje nem nyomhatja meg"); k.gomb("folytat"); k.biztosito(); lap.wait_for_function("location.hash.startsWith('#/AjanlatAdatok')", timeout=60000); v = k.var("Nézd meg|Innen te", 90000); E.ok(v["cim"] == "Nézd meg ezeket" and any(x.startswith("Anyja neve: nincs hozzá adat") for x in v["lista"]) and lap.evaluate("window.__A['Alvázszám']") == "W0LTESZT000000001", "az ajánlati lapon kitölti, amije van, a többit kéri", str(v))
    g = k.gepi(); E.ok({x["s"].upper() for x in g if x["c"] == "BUTTON"} <= {"TOVÁBB", "MEGKÖTÖM"} and not [x for x in g if x["c"].startswith("pipa") and x["c"] != "pipa:Kiválasztom"], "jelölőnégyzethez (az asszisztencián kívül) nem nyúl"); E.ok(lap.evaluate("window.__TILOS") is None, "csapda nem sült el"); lap.evaluate("location.hash = '#/Nyilatkozatok/teszt1/0'"); k.var("Innen te"); lap.wait_for_timeout(300); E.ok(k.tar() == {}, "a Nyilatkozatokon leáll és töröl")
    E.ok(k.sw.evaluate("Promise.all([chrome.storage.local.get(null), chrome.storage.sync.get(null)])") == [{}, {}] and not k.konzol and not [u for m_, u in k.naplo if KOD in u or HEX in u.split("#")[0] or m_ != "GET"], "a kód és a link sem tárba, sem konzolra, sem hálózati kérésbe nem kerül", str(k.konzol[:2])); k.zar()

    print("\n== Évfordulós link: eltérések, nyilatkozat")
    k = Kornyezet(p, {"link": {"Neve": "", "Utolsó műszaki vizsga időpontja 180 napon belüli?": "Igen", "Van 24 évnél fiatalabb gyermeke": False}}); lap = k.indit(linkcsomag(adat={"gyerek24": "Igen", "gyerek_szul": "2010-03-04"})); v = k.var("Nézd meg", 90000); E.ok(sorted(v["lista"]) == ["Neve: nincs hozzá adat", "Utolsó műszaki vizsga időpontja 180 napon belüli?: más érték van a lapon, nem írtam felül", "Van 24 évnél fiatalabb gyermeke: más érték van a lapon, nem írtam felül"], "az eltérést felsorolja, az üres, ismeretlen adatot kéri", str(v)); a = lap.evaluate("window.__A"); E.ok(a["Utolsó műszaki vizsga időpontja 180 napon belüli?"] == "Igen" and not a["Van 24 évnél fiatalabb gyermeke"], "de nem írja át")
    mz = lap.locator(".v-input", has=lap.get_by_text("Neve", exact=True)).locator("input"); mz.click(); mz.press_sequentially("Kézi Név"); k.gomb("folytat"); k.var("Nézzétek át", 60000); lap.locator(".v-input", has=lap.get_by_text("Van 24 évnél fiatalabb gyermeke", exact=True)).locator("input").check(); k.gomb("folytat"); lap.wait_for_function("location.hash.startsWith('#/Dijak')", timeout=60000); E.ok(lap.evaluate("[__A['Neve'], __A['Legfiatalabb gyermek születési ideje']].join()") == "Kézi Név,2010.03.04.", "az átnézéskor megjelenő új mezőt még kitölti, utána lép tovább"); k.zar()
    k = Kornyezet(p, {"nyil": True}); lap = k.indit(linkcsomag()); k.var("Nézzétek át", 90000); k.gomb("folytat"); k.var("Jelölőnégyzet vár rád", 60000); lap.wait_for_timeout(600); E.ok(lap.evaluate("location.hash") == L and lap.locator("#app input[type=checkbox]").first.is_checked() is False, "ha nyilatkozat van a lapon, az emberé: nem jelöli, nem lép"); k.zar()

    k = Kornyezet(p, {}); lap = k.indit(linkcsomag()); k.var("Nézzétek át", 90000); k.gomb("folytat"); lap.wait_for_function("location.hash.startsWith('#/Dijak')", timeout=60000); k.var("Válasszatok", 60000); lap.wait_for_selector("text=Kiválasztom"); lap.evaluate("__A['Km óra állása'] = '84200'; location.hash = '#/AjanlatAdatok/teszt1/0'"); v = k.var("Nézd meg", 90000); E.ok("Km óra állása: a lapon más érték van, lehet, hogy a tavalyi. Írd át a mostanira." in v["lista"] and lap.evaluate("__A['Km óra állása']") == "84200", "előre kitöltött kilométeróra: nem írja át, megmondja, hogy a tavalyi lehet", str(v)); k.zar()

    print("\n== Átmeneti, ismeretlen útvonal (az első élő próba hibája)")
    for ms, hossz in ((200, 0), (3000, 0)) + (((40000, 1),) if "--gyors" not in sys.argv else ()):
        k = Kornyezet(p, {"atm": {"ms": ms}}); lap = k.indit(linkcsomag()); latott = []; t0 = time.time()
        while time.time() - t0 < ms / 1000 + 25:
            try: x = lap.evaluate(PANEL)
            except Exception: x = None
            if x and x not in latott: latott.append(x)
            if x and x["cim"].startswith("Nézzétek át"): break
            lap.wait_for_timeout(60)
        cimek = [x["cim"] for x in latott]; szov = json.dumps(latott, ensure_ascii=False); E.ok(cimek[-1].startswith("Nézzétek át") and ("Ismeretlen oldal" in cimek) == bool(hossz), f"induláskor {ms} ms: megvárja, utána magától folytatja", str(cimek)); E.ok("TITKOS" not in szov and "eyJ" not in szov and "123456" not in szov and (ms < 1000 or "A lap neve: token)" in szov), f"{ms} ms: a panelen csak a lap neve, token nem", szov[:300]); E.ok(not [x for x in k.gepi() if "token=eyJ" in x["u"]], f"{ms} ms: az ismeretlen lapon egy kattintás sincs"); k.zar()
    for ms, hsh in ((200, None), (3000, "#/eyJhbGciOiJIUzI1NiJ9.TITKOSRESZ99"), (3000, "#")) + (((40000, None),) if "--gyors" not in sys.argv else ()):
        k = Kornyezet(p, {"atmE": {"ms": ms, "hash": hsh}}); lap = k.indit(csomag()); k.var("nyilatkozat"); lap.evaluate("location.hash = '#/Dijak/teszt1/0'"); k.biztosito()
        if ms > 2000: v = k.var("Ismeretlen oldal" if ms > 30000 else "Várom, hogy betöltsön", 60000); E.ok("TITKOS" not in str(v) and "eyJ" not in str(v) and "munka" in k.tar(), f"díjak után {ms} ms: vár, adat megvan, token nem látszik", str(v))
        k.var("Innen te", 120000); E.ok(lap.evaluate("__A['Anyja neve']") == "Minta Mária" and lap.evaluate("window.__TILOS") is None, f"díjak és ajánlati lap között {ms} ms ({hsh or 'token'}): utána kitölti az ajánlati lapot"); k.zar()
    k = Kornyezet(p, {}); lap = k.indit(linkcsomag()); k.var("Nézzétek át", 90000); lap.reload(); k.var("Nézzétek át", 90000); E.ok("munka" in k.tar(), "a számoló újratöltése után folytatja"); k.zar()

    print("\n== Azonosító lap")
    def portal(cfg, cs, cim, nyom, irt, tarban, nev):
        k = Kornyezet(p, {"portal": cfg}); lap = k.indit(cs); v = k.var(cim, 70000); lap.wait_for_timeout(1500); x = PSZ(k); t = k.tar(); E.ok(x == [nyom, irt], f"{nev}: {nyom} gombnyomás, {len(irt)} beírás", str(x)); E.ok(("munka" in t) == tarban and KOD not in json.dumps(t) and "19990909" not in json.dumps(t), f"{nev}: a tárban nincs kód, a munka " + ("a kézi folytatásig megmarad" if tarban else "törölve"), str(list(t))); return k, lap, v
    k, lap, v = portal({}, linkcsomag(kod="19990909"), "Nem fogadta el", 1, [8], True, "rossz kód"); lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-7-rossz-kod.png")); i = lap.locator("input[type=password]"); i.fill(KOD); lap.locator("button", has_text="Tovább").click(); k.var("Nézzétek át", 90000); E.ok(True, "rossz kód: kézi javítás után a számolóban folytatja"); k.zar()
    k, lap, v = portal({}, linkcsomag(kod="19990909"), "Nem fogadta el", 1, [8], True, "újratöltés"); lap.reload(); k.var("Írd be kézzel"); lap.wait_for_timeout(1000); E.ok(PSZ(k) == [0, []], "újratöltés után sem próbálja újra"); k.gomb("leallit"); k.var("Leállítva"); lap.wait_for_timeout(300); E.ok(k.tar() == {}, "Leállításkor töröl"); k.zar()
    for cfg, cim, nev in [({"ketto": True}, "Nem ismerem fel", "két jelszómező"), ({"atir": True}, "Nem a megadott link", "más cím")]: k, lap, v = portal(cfg, linkcsomag(), cim, 0, [], True, nev); k.zar()
    if "--gyors" not in sys.argv:
        for cfg, cs, cim, x, tr, nev in [({"nema": True}, linkcsomag(), "Nem lépett tovább", (1, [8]), True, "nincs válasz"), ({"felirat": "Jelszó"}, linkcsomag(), "Nem ismerem fel", (0, []), True, "más feliratú mező")]: k, lap, v = portal(cfg, cs, cim, x[0], x[1], tr, nev); k.zar()
    k = Kornyezet(p); lap = k.ctx.new_page(); lap.goto(EVLINK); lap.wait_for_timeout(1200); E.ok(lap.evaluate(PANEL) is None and lap.evaluate("window.__nyom") == 0, "kézzel megnyitott linknél semmit nem csinál"); lap.close()
    lap = k.indit(csomag()); k.var("nyilatkozat"); lap.goto(EVLINK); lap.wait_for_timeout(1200); E.ok(lap.evaluate(PANEL) is None and lap.evaluate("window.__irt.length") == 0, "a másik út munkája az azonosító lapon nem él"); lap.goto("https://ovb.biztositasbazis.net/ovb-kgfb-casco/start#/Alapadatok/1/2"); lap.wait_for_timeout(1200); E.ok(lap.evaluate(PANEL) is None, "az új ügyfél adata az ovb. aldomainre nem jut el")
    for nev, cs in [("átírt link", linkcsomag(link=EVLINK.replace("ovb.biz", "ovb-biz"))), ("nyers szóközös link", linkcsomag(link=" " + EVLINK)), ("rossz kód", linkcsomag(kod="1980.05.06")), ("nem kért mező", linkcsomag(adat={"nev": "Próba Péter"})), ("hiányzó műszaki", linkcsomag(adat={"muszaki_180": ""})), ("ismeretlen mód", linkcsomag(mod="mas")), ("hiányzó mód", {x: y for x, y in csomag().items() if x != "mod"})]:
        k.sw.evaluate("chrome.storage.session.clear()"); E.ok(k.indit(cs, var=False)["hiba"] == "adat" and k.tar() == {}, "visszautasítja: " + nev)
    k.zar()

    print("\n== Adatátadás és tár"); k = Kornyezet(p)
    E.ok(k.indit(csomag(), kattint=False) == {"kgfb": "bovitmeny", "t": "valasz", "azon": "x1", "ok": False, "hiba": "kattintas"}, "kattintás nélkül nem indul")
    for nev, cs in [("rossz linknév", csomag(slug="a/../b?x=")), ("idegen cím a linkben", csomag(slug="https://pelda.test/")), ("ismeretlen mező", csomag(adat={"szemelyi_szam": "x"})), ("listán kívüli érték", csomag(adat={"bonusz": "B99"})), ("HTML az értékben", csomag(adat={"nev": "<img src=x>"})), ("hiányzó kötelező adat", csomag(adat={"rendszam": ""})), ("céges autó", csomag(adat={"uzembentarto": "Nem természetes személy"})), ("másik katalógusverzió", csomag(katalogus=99)), ("ismeretlen asszisztencia", csomag(asszisztencia="arany"))]:
        E.ok(k.indit(cs, var=False)["hiba"] == "adat" and k.tar() == {}, "visszautasítja: " + nev)
    lap = k.indit(csomag()); k.var("nyilatkozat"); m = k.tar()["munka"]; E.ok(29 * 60e3 < m["lejar"] - time.time() * 1000 <= 30 * 60e3 + 1000, "a munka 30 perc múlva jár le")
    E.ok(abs(k.sw.evaluate("chrome.alarms.get('lejar')")["scheduledTime"] - m["lejar"]) < 2000, "időzítő is törli lejáratkor")
    masik = k.ctx.new_page(); masik.goto("https://biztositasbazis.net/ovb-kgfb-casco/start?name=mas"); masik.wait_for_timeout(1000); E.ok(masik.evaluate(PANEL) is None, "másik, kézzel nyitott számoló-lapon semmit nem csinál"); masik.close()
    E.ok("munka" in k.tar(), "másik lap bezárása nem törli"); lap.close(); time.sleep(.6); E.ok(k.tar() == {}, "a lap bezárásakor törlődik")
    lap = k.indit(csomag()); k.var("nyilatkozat"); k.gomb("leallit"); k.var("Leállítva"); time.sleep(.3); E.ok(k.tar() == {}, "Leállításkor törlődik")
    lap = k.indit(csomag()); k.var("nyilatkozat"); k.sw.evaluate("chrome.storage.session.get('munka').then(x => { x.munka.lejar = Date.now() - 1; return chrome.storage.session.set(x); })"); lap.reload(); lap.wait_for_timeout(1000); E.ok(lap.evaluate(PANEL) is None and k.tar() == {}, "lejárt munkát nem ad ki, és törli"); k.zar()

    print("\n== Meglévő, eltérő értékek"); k = Kornyezet(p, {"elore": {"Jobbkormányos": "Igen"}}); lap = k.indit(csomag()); k.nyilatkozatok(); lap.wait_for_selector("text=Jármű és ügyfél adatai", timeout=60000)
    k.gomb("szunet"); lap.wait_for_timeout(700); n = len(k.gepi()); lap.wait_for_timeout(1200); E.ok(len(k.gepi()) == n and lap.evaluate(PANEL)["cim"] == "Szünet", "Szünet alatt semmihez nem nyúl")
    mezo = lap.locator(".v-input", has=lap.get_by_text("Neve", exact=True)).locator("input"); mezo.click(); mezo.fill(""); mezo.press_sequentially("Kézzel Írt"); k.gomb("folytat")
    v = k.var("Nézd meg", 90000); E.ok(any(x.startswith("Neve: más érték") for x in v["lista"]) and lap.evaluate("__A['Neve']") == "Kézzel Írt", "az ember által beírt értéket nem írja felül, hanem jelzi", str(v)); E.ok("Kézzel" not in json.dumps(v, ensure_ascii=False) and "Próba" not in json.dumps(v, ensure_ascii=False), "a panel értéket nem ír ki, csak mezőnevet")
    E.ok(lap.evaluate("location.hash") == "#/Alapadatok", "eltérésnél nem lép tovább"); E.ok(lap.evaluate("__A['Jobbkormányos']") == "Nem", "az oldal saját alapértékét javítja"); lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-4-elteres.png"))
    lap.evaluate("document.querySelector('kgfb-panel').shadowRoot.querySelector('[data-g=folytat]').click()"); lap.wait_for_timeout(600); E.ok(lap.evaluate(PANEL)["cim"] == "Nézd meg ezeket", "az oldal szkriptje nem tudja megnyomni a Folytatást")
    k.gomb("folytat"); lap.wait_for_function("location.hash.startsWith('#/Dijak')", timeout=60000); E.ok(lap.evaluate("__A['Neve']") == "Kézzel Írt", "Folytatás után az ember értéke marad"); k.zar()

    print("\n== Megállások")
    k = Kornyezet(p, {"arak": ["12 990", "17 990", "19 990"]}); lap = k.indit(csomag()); k.nyilatkozatok(); k.biztosito(); v = k.var("Válaszd ki te", 60000); E.ok(lap.evaluate("window.__assz") is None and lap.locator(".v-dialog--active input:checked").count() == 0, "megváltozott árnál nem választ csomagot, megáll", str(v)); lap.screenshot(path=os.path.join(KEPEK, "bovitmeny-5-ar.png")); k.zar()
    k = Kornyezet(p, {"ismeretlenUt": "#/ValamiUj/1"}); lap = k.indit(csomag(asszisztencia="nem")); k.nyilatkozatok(); k.biztosito(); k.var("Várom, hogy betöltsön", 60000); lap.wait_for_timeout(300); E.ok(lap.evaluate("__assz") == {"gomb": "nem", "csomag": []}, "„Nem kér” → a NEM KÖTÖM MEG gomb"); v = k.var("Ismeretlen oldal", 45000); E.ok("munka" in k.tar() and "A lap neve: ValamiUj)" in v["szoveg"], "ismeretlen útvonalon 30 mp után szünet, az adat megmarad, a lap neve látszik", str(v)); n = len(k.gepi()); lap.wait_for_timeout(1000); E.ok(len(k.gepi()) == n, "közben semmihez nem nyúl"); k.gomb("folytat"); k.var("Várom, hogy betöltsön", 5000); lap.evaluate("location.hash = '#/AjanlatAdatok/teszt1/0'"); k.var("Innen te", 90000); E.ok(k.tar() == {}, "ismert lapra érve magától folytatja, a végén töröl"); k.zar()
    k = Kornyezet(p, {"ismeretlen": "Új, eddig nem látott kérdés"}); lap = k.indit(csomag()); k.nyilatkozatok(); v = k.var("Nézd meg", 90000); E.ok(v["lista"] == ["Ismeretlen mező: Új, eddig nem látott kérdés"], "ismeretlen üres mezőnél megáll", str(v)); k.zar()
    k = Kornyezet(p, {"hibas": "Rendszám"}); lap = k.indit(csomag()); k.nyilatkozatok(); v = k.var("hibát jelez", 90000); E.ok(v["lista"] == ["Rendszám: Kötelező mező"], "a számoló hibaüzenetét megmutatja", str(v)); k.zar()
    k = Kornyezet(p); lap = k.indit(csomag(adat={"kar": "friss"})); k.nyilatkozatok(); k.var("Add meg a kár", 90000); lap.wait_for_timeout(800); E.ok(lap.evaluate("__A['Okozott-e kárt?']") == "2022 vagy utána okoztam" and lap.evaluate("location.hash") == "#/Alapadatok", "kárnál megáll, nem lép tovább"); k.zar()

    print("\n== Kattintásvédelem (vedelem.js közvetlenül)"); b = p.chromium.launch(channel="chromium"); lap = b.new_page(); lap.route("**/*", lambda r: r.fulfill(body="<!doctype html><meta charset=utf-8><body></body>", content_type="text/html"))
    def proba(hash_, html, sel, cel, ctx="{}", alap="https://biztositasbazis.net/ovb-kgfb-casco/start"):
        lap.goto("about:blank"); lap.goto(alap + hash_); lap.set_content("<meta charset=utf-8>" + html); lap.add_script_tag(path=os.path.join(BOVITMENY, "mezok.js")); lap.add_script_tag(path=os.path.join(BOVITMENY, "vedelem.js"))
        return lap.evaluate("""([s, c, x]) => { window.n = 0; const e = document.querySelector(s); e.addEventListener('click', () => n++); try { KGFB_VED.kattint(e, c, (0, eval)('(' + x + ')')); return n === 1 ? 'kattintott' : 'n=' + n; } catch (h) { return n ? 'HIBÁS' : 'tiltva'; } }""", [sel, cel, ctx])
    T, KI = "tiltva", "kattintott"; CELOK = ["tovabb", "csempe", "igennem", "mezo", "opcio", "pipa", "assz_jelol", "assz_gomb"]
    E.ok(proba("#/Alapadatok", "<button>TOVÁBB</button>", "button", "tovabb") == KI and proba("#/AjanlatAdatok/1/0", "<button> Tovább </button>", "button", "tovabb") == KI, "TOVÁBB az Alapadatokon és az AjanlatAdatokon megy")
    for h in ["#/Nyilatkozatok/1/0", "#/Ajanlat/1", "#/Dijak/1/0", "#/Mas", ""]: E.ok(proba(h, "<button>TOVÁBB</button>", "button", "tovabb") == T, f"TOVÁBB tiltva itt: {h or '(üres)'}")
    for s in ["Ajánlatot teszek", "AJÁNLATOT  TESZEK", "Ajanlatot teszek", "Megerősítem", "Megerositem", "Összes nyilatkozat", "Kötelező nyilatkozatok", "Elfogadom", "Mindent elfogad"]: E.ok(all(proba(h, f"<button>{s}</button>", "button", c) == T for h in ["#/Alapadatok", "#/AjanlatAdatok/1/0", "#/Dijak/1/0"] for c in CELOK), f"semmilyen céllal nem nyomható: {s}")
    E.ok(all(proba(h, "<button>TOVÁBB</button><div class='v-input v-select'><label>Rendszám</label><div class=v-input__slot>x</div></div>", s, c) == T for h in ["#/Nyilatkozatok/1/0", "#/Ajanlat/1"] for c in CELOK for s in ["button", ".v-input__slot"]), "a Nyilatkozatok és Ajanlat útvonalon egyetlen cél sem engedett")
    E.ok(proba("#/Alapadatok", "<button aria-label='Ajánlatot teszek'>TOVÁBB</button>", "button", "tovabb") == T, "rejtett felirat (aria-label) alapján is tilt"); E.ok(proba("#/Alapadatok", "<button>Tovább<span> – elfogadom</span></button>", "button", "tovabb") == T, "bővített feliratú gomb tiltva")
    PIPA = "<div class=v-input><input type=checkbox><label>%s</label></div>"
    E.ok(proba("#/Alapadatok", PIPA % "Elolvastam" + "<button>TOVÁBB</button>", "button", "tovabb") == T, "ismeretlen jelölőnégyzet mellett nincs TOVÁBB"); E.ok(proba("#/Alapadatok", PIPA % "Hozzájárulok az adatkezeléshez", "input", "pipa") == T, "nyilatkozat jelölőnégyzete tiltva"); E.ok(proba("#/Alapadatok", PIPA % "Van 24 évnél fiatalabb gyermeke", "input", "pipa") == KI, "a ténykérdés jelölőnégyzete mehet")
    E.ok(proba("#/Alapadatok", "<iframe title=ellenorzes srcdoc='x'></iframe>", "iframe", "pipa") == T, "beágyazott keret (biztonsági ellenőrzés) tiltva"); E.ok(proba("#/Alapadatok", "<div>CASCO</div>", "div", "csempe") == T, "a CASCO csempe tiltva")
    E.ok(proba("#/Dijak/1/0", "<button>MEGKÖTÖM</button>", "button", "assz_gomb") == T, "MEGKÖTÖM az ablakon kívül tiltva"); E.ok(proba("#/Dijak/1/0", "<div class=v-dialog--active>Másik ablak <button>MEGKÖTÖM</button></div>", "button", "assz_gomb") == T, "MEGKÖTÖM idegen ablakban tiltva")
    ABL = "<div class=v-dialog--active>Gépjármű asszisztencia <button>MEGKÖTÖM</button><i>Kiválasztom</i></div>"; E.ok(proba("#/Dijak/1/0", ABL, "button", "assz_gomb") == KI, "MEGKÖTÖM az asszisztencia ablakában mehet"); E.ok(proba("#/AjanlatAdatok/1/0", ABL, "button", "assz_gomb") == T, "ugyanaz másik útvonalon tiltva")
    LI = "<div class=menuable__content__active><div class=v-list-item>%s</div></div>"; TE = "{terv: KGFB.terv({bonusz:'B10'}).find(x => x.id === 'bonusz')}"; E.ok(proba("#/Alapadatok", LI % "B10", ".v-list-item", "opcio", TE) == KI and proba("#/Alapadatok", LI % "B1", ".v-list-item", "opcio", TE) == T, "listából csak a keresett elem")
    OV, PO = "https://ovb.biztositasbazis.net/ovb-kgfb-casco/start", "https://ovb.biztositasbazis.net/app-external/portal"; TB = "<button>TOVÁBB</button>"
    E.ok(proba("#/Alapadatok/1/2", TB, "button", "tovabb", alap=OV) == T and proba("#/Alapadatok/1/2", TB, "button", "tovabb", "{atnezve: true}", OV) == KI, "link mód: átnézés nélkül nincs TOVÁBB, utána van"); E.ok(proba("#/Alapadatok/1/2", PIPA % "Van 24 évnél fiatalabb gyermeke", "input", "pipa", alap=OV) == T and proba("#/Alapadatok/1/2", "<div>KGFB</div>", "div", "csempe", alap=OV) == T, "link mód: jelölőnégyzet, csempe tiltva"); E.ok(all(proba(h, TB, "button", c, "{atnezve: true}", OV) == T for h in ["#/Nyilatkozatok/1/0", "#/Ajanlat/1"] for c in CELOK + ["azonosito"]), "link mód: a Nyilatkozatokon semmi")
    AZ = "<div class=v-input><label>Azonosító kód</label><input type=password></div><button type=submit>Tovább</button>"; h_ = EVLINK.split("portal")[1]; CX = "{cim: " + json.dumps(EVLINK) + "}"; E.ok(proba(h_, AZ, "button", "azonosito", CX, PO) == KI, "azonosító lap: a megadott linken mehet")
    E.ok(proba(h_[:-1] + ("1" if h_[-1] != "1" else "2"), AZ, "button", "azonosito", CX, PO) == T and proba(h_, AZ, "button", "azonosito", "{}", PO) == T, "azonosító lap: más címen, cím nélkül tiltva"); E.ok(proba(h_, AZ + "<input type=password>", "button", "azonosito", CX, PO) == T and proba(h_, AZ + TB, "button", "azonosito", CX, PO) == T, "azonosító lap: két mezőnél, két gombnál tiltva"); E.ok(all(proba(h_, AZ, "button", c, CX, PO) == T for c in CELOK), "azonosító lap: más célra semmi"); E.ok(proba("#/Alapadatok", AZ, "button", "azonosito", CX) == T, "az azonosítás a számolóban tiltva"); b.close()
E.vege()
