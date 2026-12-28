"""Élő hibafigyelő: naponta egyszer megnyitja a csikoscsapat.hu összes oldalát (valódi szerver, valódi Firebase, belépés nélkül),
és megnézi, hogy
  - betölt-e (HTTP 200),
  - dob-e JavaScript-hibát,
  - van-e hiányzó saját fájl (404 a csikoscsapat.hu-n: kép, szkript, stíluslap),
  - válaszolnak-e az Apps Script hátterek.
Ha bármi hibás, a futás piros lesz, és a GitHub e-mailt küld a tulajdonosnak; a részletek és a képernyőképek a futás oldalán vannak.

Helyben: pip install playwright && playwright install chromium && python tools/elo-figyelo/figyelo.py
"""
import asyncio, json, os, re, sys, urllib.request
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "figyelo-kepek")
BASE = os.environ.get("FIGYELO_BASE", "https://csikoscsapat.hu/")
# Szándékosan kihagyott oldalak (TV-kijelző, belső vezérlő, lezárt út)
SKIP = {"mikulas.html", "mikulas-admin.html", "sharm.html"}
# Ismert, ártalmatlan konzolüzenetek (külső szolgáltatások, böngésző-figyelmeztetések)
NOISE = [r"favicon", r"Permissions-Policy", r"third-party cookie", r"Failed to load resource: net::ERR_",
         r"googletagmanager", r"The resource .* was preloaded", r"Missing or insufficient permissions",
         r"Cross-Origin-Opener-Policy", r"Could not reach Cloud Firestore", r"^JS-hiba: nem admin$", r"^nincs belépve$", r"nem admin", r"apple-mobile-web-app-capable", r"Download the React DevTools"]
BACKENDS = {
    "Fő csapatszkript": "https://script.google.com/macros/s/AKfycbxQ-h6UZiyIp6StErApri4EaGcIYmYhCKjX5ufz_MnD3MuDqYe1tGlT330PKHjaq5WaoQ/exec?login=__figyelo__",
    "Iroda kassza háttér": "https://script.google.com/macros/s/AKfycbyeBUhK2P5wGl9YbQKG_MSewVomcXoqL9mxP5NioW91kUEsMH8VSV165YuIUqV0C3nU/exec",
}


def pages():
    return sorted(f for f in os.listdir(ROOT) if f.endswith(".html") and f not in SKIP)


def noise(t):
    return any(re.search(p, t, re.I) for p in NOISE)


async def check(browser, page):
    ctx = await browser.new_context(viewport={"width": 390, "height": 844},
                                    user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1 csikoscsapat-figyelo")
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: noise(str(e)) or errs.append("JS-hiba: " + str(e)[:300]))
    def cons(m):
        if m.type != "error" or noise(m.text):
            return
        t = "Konzol: " + m.text[:300]
        u = (m.location or {}).get("url") or ""
        # Firestore élő kapcsolat: a lejárt csatornára a Google 404-et ad, az oldal magától újracsatlakozik (csak ezt az egy esetet engedjük el)
        if "status of 404" in m.text and re.match(r"https://firestore\.googleapis\.com/google\.firestore\.v1\.Firestore/(Listen|Write)/channel\?", u):
            return
        if u and "Failed to load resource" in m.text:
            t += " – " + u[:160]
        errs.append(t)
    pg.on("console", cons)

    def resp(r):
        u = r.url
        if u.startswith(BASE) and r.status >= 400:
            errs.append("Hiányzó fájl (%d): %s" % (r.status, u[len(BASE):][:120]))
    pg.on("response", resp)
    status = None
    try:
        r = await pg.goto(BASE + page, wait_until="load", timeout=45000)
        status = r.status if r else None
        await pg.wait_for_timeout(4000)
    except Exception as e:
        errs.append("Nem töltött be: " + str(e)[:200])
    if status and status != 200:
        errs.insert(0, "HTTP %s" % status)
    if errs:
        os.makedirs(OUT, exist_ok=True)
        try:
            await pg.screenshot(path=os.path.join(OUT, page.replace("/", "_") + ".png"))
        except Exception:
            pass
    await ctx.close()
    return errs


def backend(name, url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "csikoscsapat-figyelo"})
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read().decode("utf-8", "replace")
        json.loads(body)
        return []
    except Exception as e:
        return ["%s nem válaszol rendesen: %s" % (name, str(e)[:200])]


async def main():
    hibak = {}
    for n, u in BACKENDS.items():
        e = backend(n, u)
        if e:
            hibak["(háttér) " + n] = e
    async with async_playwright() as p:
        b = await p.chromium.launch()
        sem = asyncio.Semaphore(4)

        async def one(pg):
            async with sem:
                e = await check(b, pg)
                # újrapróba azonnal, majd egy perc múlva: átmeneti hálózati hiba ne riasszon
                for var in (0, 60):
                    if not e:
                        break
                    await asyncio.sleep(var)
                    e = await check(b, pg)
                if e:
                    hibak[pg] = sorted(set(e))
        await asyncio.gather(*(one(x) for x in pages()))
        await b.close()
    n = len(pages())
    if not hibak:
        print("Minden rendben: %d oldal és %d háttér ellenőrizve." % (n, len(BACKENDS)))
        return 0
    print("HIBA: %d helyen találtam problémát (%d oldalból):\n" % (len(hibak), n))
    for k in sorted(hibak):
        print("■ " + k)
        for e in hibak[k][:8]:
            print("   - " + e)
    summ = os.environ.get("GITHUB_STEP_SUMMARY")
    if summ:
        with open(summ, "a", encoding="utf-8") as f:
            f.write("## Élő hibafigyelő – hibák\n\n")
            for k in sorted(hibak):
                f.write("**%s**\n\n" % k + "".join("- %s\n" % e for e in hibak[k][:8]) + "\n")
    return 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
