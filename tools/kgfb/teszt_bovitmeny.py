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
        s.lap = uj.value; s.lap.on("console", lambda m: s.konzol.append(m.text)); s.lap.on("pageerror", lambda x: s.konzol.append("HIBA " + str(x))); s.lap.wait_for_url("https://biztositasbazis.net/**"); return s.lap
    def tar(s): return s.sw.evaluate("chrome.storage.session.get(null)")
    def var(s, minta, ms=60000):
        t = time.time() + ms / 1000
        while time.time() < t:
            p = s.lap.evaluate(PANEL)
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
    vart = {"Mikor esedékes az évforduló?": EVF.strftime("%Y.%m.%d."), "Telefonszám": "201234567", "E-mail megerősítés": "proba@example.test", "Rendszám": "AAAA001", "Gyártmány": "Opel (D)", "Típus": "Astra", "Hengerűrtartalom": "1598", "Tulajdonszerzés dátuma": "2018.04.02.", "Rendszeresen közlekedik munkahelyére a fenti gépjárművel?": "Igen, a munkahely legfeljebb 60 km-re van az életvitel szerinti tartózkodási helyétől", "Neve": "Próba Péter", "Település": "Mintaváros", "Első jogosítvány megszerzésének a dátuma": "1999.07.08.", "Van 24 évnél fiatalabb gyermeke": True, "Melyik évben érte el a B10 besorolását?": "2012", "Aktuális KGFB szerződésének kezdete": "2021", "Aktuális KGFB szerződés kezdete": "2021.03.05.", "Fentin kívül üzemeltetett gépjárművek száma": "1 db", "Folyamatos, max 180 nap megszakítású KGFB szerződés kezdete": "2005.01.02. és 2006.01.01. közötti a szerződés kezdete", "Okozott-e kárt?": "Nem okoztam", "Az elmúlt 1 évben rendelkezett legalább 9 hónapig KGFB biztosítással?": "Rendelkeztem", "Alvázszám": "W0LTESZT000000001", "Születési ország": "Magyarország", "Közterület neve": "Minta utca", "Házszám -tól": "12", "Emelet": "2", "A levelezési cím megegyezik a fenti címmel": True, "Ajánlattétel helye": "Mintaváros"}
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
    k = Kornyezet(p, {"ismeretlenUt": "#/ValamiUj/1"}); lap = k.indit(csomag(asszisztencia="nem")); k.nyilatkozatok(); k.biztosito(); k.var("Ismeretlen oldal", 60000); lap.wait_for_timeout(300); E.ok(lap.evaluate("__assz") == {"gomb": "nem", "csomag": []}, "„Nem kér” → a NEM KÖTÖM MEG gomb"); E.ok(k.tar() == {}, "ismeretlen útvonalon leáll és töröl"); k.zar()
    k = Kornyezet(p, {"ismeretlen": "Új, eddig nem látott kérdés"}); lap = k.indit(csomag()); k.nyilatkozatok(); v = k.var("Nézd meg", 90000); E.ok(v["lista"] == ["Ismeretlen mező: Új, eddig nem látott kérdés"], "ismeretlen üres mezőnél megáll", str(v)); k.zar()
    k = Kornyezet(p, {"hibas": "Rendszám"}); lap = k.indit(csomag()); k.nyilatkozatok(); v = k.var("hibát jelez", 90000); E.ok(v["lista"] == ["Rendszám: Kötelező mező"], "a számoló hibaüzenetét megmutatja", str(v)); k.zar()
    k = Kornyezet(p); lap = k.indit(csomag(adat={"kar": "friss"})); k.nyilatkozatok(); k.var("Add meg a kár", 90000); lap.wait_for_timeout(800); E.ok(lap.evaluate("__A['Okozott-e kárt?']") == "2022 vagy utána okoztam" and lap.evaluate("location.hash") == "#/Alapadatok", "kárnál megáll, nem lép tovább"); k.zar()

    print("\n== Kattintásvédelem (vedelem.js közvetlenül)"); b = p.chromium.launch(channel="chromium"); lap = b.new_page(); lap.route("**/*", lambda r: r.fulfill(body="<!doctype html><meta charset=utf-8><body></body>", content_type="text/html"))
    def proba(hash_, html, sel, cel, ctx="{}"):
        lap.goto("https://biztositasbazis.net/ovb-kgfb-casco/start" + hash_ + ""); lap.set_content("<meta charset=utf-8>" + html); lap.add_script_tag(path=os.path.join(BOVITMENY, "mezok.js")); lap.add_script_tag(path=os.path.join(BOVITMENY, "vedelem.js"))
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
    LI = "<div class=menuable__content__active><div class=v-list-item>%s</div></div>"; TE = "{terv: KGFB.terv({bonusz:'B10'}).find(x => x.id === 'bonusz')}"; E.ok(proba("#/Alapadatok", LI % "B10", ".v-list-item", "opcio", TE) == KI and proba("#/Alapadatok", LI % "B1", ".v-list-item", "opcio", TE) == T, "listából csak a keresett elem"); b.close()
E.vege()
