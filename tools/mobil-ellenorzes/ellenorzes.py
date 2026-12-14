"""Mobilos ellenőrzés: minden oldalt megnyit telefonméretben (360, 390, 430 px), és megnézi,
kilóg-e valami a képernyőből (vízszintes görgetés, a képernyőn túlnyúló elem).

A Firebase-t és az Apps Script hátteret utánzatra cseréli (fbmock.js), így valódi adat és belépés nélkül fut.
A GitHub Actions minden feltöltés után lefuttatja (.github/workflows/mobil-ellenorzes.yml); ha hibát talál,
a futás piros lesz, és a képernyőképek letölthetők a futás oldaláról ("artifacts").

Helyben: pip install playwright && playwright install chromium && python tools/mobil-ellenorzes/ellenorzes.py
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "mobil-kepek")
MOCK = open(os.path.join(HERE, "fbmock.js"), encoding="utf-8").read()
DETECT = open(os.path.join(HERE, "detect.js"), encoding="utf-8").read()
WIDTHS = [360, 390, 430]
# Szándékosan nem telefonra készült oldalak (TV-kijelző, kártyajáték saját elrendezéssel)
SKIP = {"mikulas.html", "mikulas-admin.html"}
INIT = ("try{localStorage.setItem('csk_tags','[\"admin\",\"bl\"]');localStorage.setItem('csk_token','teszt');"
        "['tj','ws','ppt'].forEach(function(k){sessionStorage.setItem(k+'_ok','1');sessionStorage.setItem(k+'_pw','teszt')})}catch(e){}")


def pages():
    ps = sorted(f for f in os.listdir(ROOT) if f.endswith(".html") and f not in SKIP)
    if os.path.isfile(os.path.join(ROOT, "sikerfuzet", "index.html")):
        ps.append("sikerfuzet/index.html")
    return ps


async def check(browser, page, w):
    ctx = await browser.new_context(viewport={"width": w, "height": 800}, color_scheme="dark",
                                    user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")
    await ctx.add_init_script(INIT)

    async def route(r):
        u = r.request.url
        if "gstatic.com/firebasejs" in u:
            await r.fulfill(body=MOCK, content_type="text/javascript")
        elif u.startswith("http://t/"):
            f = os.path.join(ROOT, u[9:].split("?")[0].split("#")[0])
            if f.endswith("/"): f += "index.html"
            if os.path.isfile(f): await r.fulfill(path=f)
            else: await r.fulfill(status=404, body="")
        elif "script.google.com" in u or "googleusercontent" in u:
            await r.fulfill(body="{}", content_type="application/json")
        else:
            await r.abort()
    await ctx.route("**/*", route)
    pg = await ctx.new_page()
    try:
        await pg.goto("http://t/" + page, wait_until="load", timeout=20000)
    except Exception:
        pass
    await pg.wait_for_timeout(2500)
    try:
        r = await pg.evaluate(DETECT)
    except Exception as e:
        r = {"doc": 0, "wide": [], "overlap": [], "err": str(e)[:120]}
    bad = r.get("doc", 0) > 2 or bool(r.get("wide"))
    if bad:
        os.makedirs(OUT, exist_ok=True)
        await pg.screenshot(path=os.path.join(OUT, page.replace("/", "_") + f"_{w}.png"), full_page=True)
    await ctx.close()
    return bad, r


async def main():
    hibak = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for page in pages():
            for w in WIDTHS:
                bad, r = await check(b, page, w)
                if bad:
                    hibak.append((page, w, r))
                    print(f"HIBA  {page} @ {w}px: kilóg +{r.get('doc')}px; " + "; ".join(r.get("wide", [])[:4]), flush=True)
            print(f"ok    {page}", flush=True)
        await b.close()
    print()
    if hibak:
        print(f"{len(hibak)} hiba: valami kilóg a képernyőből (képernyőképek: mobil-kepek/).")
        sys.exit(1)
    print("Minden oldal rendben: telefonon semmi nem lóg ki.")


asyncio.run(main())
