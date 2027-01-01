"""Közös segédek a KGFB-tesztekhez. Minden kérést helyben szolgálunk ki; ami nincs felsorolva, azt eldobjuk (élő oldalhoz, háttérhez nem jut el semmi)."""
import json, os, re, subprocess, tempfile, datetime
from urllib.parse import urlparse, unquote
ITT = os.path.dirname(os.path.abspath(__file__)); GYOKER = os.path.abspath(os.path.join(ITT, "..", ".."))
BOVITMENY = os.environ.get("KGFB_BOVITMENY") or os.path.join(GYOKER, "bovitmeny", "kgfb"); UTANZAT = os.path.join(ITT, "utanzat")
KEPEK = os.environ.get("KGFB_KEPEK") or os.path.join(tempfile.gettempdir(), "kgfb-kepek"); os.makedirs(KEPEK, exist_ok=True)
FB = open(os.path.join(GYOKER, "tools", "mobil-ellenorzes", "fbmock.js"), encoding="utf-8").read()
MA = datetime.date.today(); EVF = MA + datetime.timedelta(days=50)
TIPUS = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml"}
# Kitalált ügyfél, minden mezőhöz
ADAT = {"evfordulo": EVF.isoformat(), "biztosito": "Groupama Biztosító Zrt.", "kotvenyszam": "TESZT-000123", "szerzodes_kezdete": "2021-03-05", "bonusz": "B10", "rendszam": "AAAA001", "gyartmany": "Opel", "tipus": "Astra", "hengerurtartalom": "1598", "teljesitmeny": "85", "sajat_tomeg": "1300", "ossztomeg": "1850", "szemelyek": "5", "gyartasi_ev": "2015", "uzemanyag": "Benzin", "mo_elso": "Igen", "mo_datum": "2015-06-10", "tulajdonszerzes": "2018-04-02", "alvazszam": "W0LTESZT000000001", "forgalmi_szam": "AB12345",
        "nev": "Próba Péter", "uzembentarto": "Férfi", "szul_datum": "1980-05-06", "szul_nev": "Próba Péter", "szul_hely": "Mintaváros", "szul_orszag": "Magyarország", "anyja": "Minta Mária", "allampolg": "magyar", "irsz": "9999", "telepules": "Mintaváros", "kozterulet": "Minta utca", "hazszam_tol": "12", "emelet": "2", "ajto": "5", "okmany_tipus": "Személyazonosító igazolvány", "okmany_szam": "123456TE", "jogositvany": "Igen", "elso_jogsi": "1999-07-08", "b_jogsi": "1999-07-08", "jogsi_szam": "TE123456", "telefon": "201234567", "email": "proba@example.test",
        "evfordulos": "Igen", "jarmu_fajta": "Személygépkocsi (M1)", "tulaj_uzemben": "Igen", "finanszirozott": "Nem", "belfoldi_km": "10.001-12.500 km", "kulfoldi_km": "0-2.500 km", "hasznalat_helye": "30 napnál kevesebbet használja külföldön", "kulfold_270": "0-30 nap", "munkaba": "60ig", "hasznalat_modja": "Általános / Saját használat", "futar": "Nem", "vezetok": "2 fő", "legfiatalabb": "1980", "gumi": "Igen", "jobbkormanyos": "Nem", "muszaki_180": "Nem", "km_megadja": "Igen",
        "foglalkozas": "Egyéb", "nyugdijas": "Nem", "hazastars": "Nem", "gyerek24": "Igen", "gyerek_szul": "2010-03-04", "polgaror": "Nem", "kedvezmeny_egyesulet": "Nem", "lakasbizt": "nincs", "casco": "nincs", "tovabbi_autok": "1", "fuvarozas": "Nem", "kar": "nem", "b10_ev": "2012", "uzembentarto_ota": "2018", "folyamatos": "2005-03-01", "kilenc_honap": "Igen", "dijnemfizetes": "Nem", "megszunes_oka": "Szerződő általi felmondás", "megszunes": EVF.isoformat(), "km_ora": "123456", "fogyaszto": "Igen", "lev_cim": "Igen", "ajanlat_helye": "Mintaváros"}
SLUG = "proba.tanacsado"
def csomag(**m):
    a = dict(ADAT); a.update(m.pop("adat", {})); return dict({"katalogus": 7, "hozzajarulas": True, "bizt": {"szabaly": "kerdez"}, "fokozat": 3, "mod": "uj", "slug": SLUG, "asszisztencia": "premium", "adat": a}, **m)
HEX = "0123456789abcdef0123456789abcdef01234567"
EVLINK = f"https://ovb.biztositasbazis.net/app-external/portal#/Azonositas/10000001/{HEX}/OVB_TARIFA_INDITAS/2/000001/80000000001/{EVF.isoformat()}"
KOD = "19800506"
def linkcsomag(**m):
    a = {"belfoldi_km": "7.501-10.000 km", "kulfoldi_km": "0-2.500 km", "megszunes_oka": "Szerződő általi felmondás", "muszaki_180": "Nem", "kar": "nem", "bonusz": "B10", "b10_ev": "2012", "km_ora": "123456", "megszunes": EVF.isoformat(), "fogyaszto": "Igen"}; a.update(m.pop("adat", {})); return dict({"katalogus": 7, "hozzajarulas": True, "bizt": {"szabaly": "kerdez"}, "fokozat": 3, "mod": "link", "link": EVLINK, "kod": KOD, "asszisztencia": "premium", "adat": a}, **m)
class Eredmeny:
    def __init__(s): s.jo = 0; s.rossz = []
    def ok(s, felt, nev, reszlet=""):
        if felt: s.jo += 1; print("  ok   ", nev, flush=True)
        else: s.rossz.append(nev); print("  HIBA ", nev, reszlet, flush=True)
        return bool(felt)
    def vege(s):
        print(f"\n{s.jo} rendben, {len(s.rossz)} hiba" + ("" if not s.rossz else ": " + "; ".join(s.rossz))); raise SystemExit(1 if s.rossz else 0)
def fajl(route, ut):
    ut = os.path.realpath(ut)
    if os.path.isfile(ut): route.fulfill(status=200, body=open(ut, "rb").read(), content_type=TIPUS.get(os.path.splitext(ut)[1], "application/octet-stream"))
    else: route.fulfill(status=404, body="")
def utvonal(ctx, hatter=None, naplo=None, fb=FB):
    """hatter(dict) → dict: a kgfb háttér utánzata"""
    def r(route):
        u = urlparse(route.request.url)
        if naplo is not None: naplo.append((route.request.method, route.request.url))
        if u.hostname == "csikoscsapat.hu": return fajl(route, os.path.join(GYOKER, unquote(u.path).lstrip("/") or "index.html"))
        if u.hostname == "ovb.biztositasbazis.net" and u.path.startswith("/app-external/"): return fajl(route, os.path.join(UTANZAT, "portal.js" if u.path.endswith(".js") else "portal.html"))
        if u.hostname in ("biztositasbazis.net", "ovb.biztositasbazis.net"): return fajl(route, os.path.join(UTANZAT, "szamolo.js" if u.path.endswith("szamolo.js") else "szamolo.html"))
        if u.hostname == "www.gstatic.com" and "firebasejs" in u.path: return route.fulfill(body=fb, content_type="text/javascript")
        if u.hostname == "script.google.com":
            if "/s/KGFB-TESZT/" in u.path and hatter:
                v = hatter(json.loads(route.request.post_data)); return route.abort() if v is None else route.fulfill(body=json.dumps(v), content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
            return route.fulfill(body="{}", content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
        return route.abort()
    ctx.route("**/*", r)
