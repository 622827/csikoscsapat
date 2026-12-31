# KGFB asszisztens (rejtett oldal, nincs a menüben)

Okmány → kiolvasás → ellenőrzés és kérdések (`kgfb.html`) → a bővítmény kitölti az OVB-számolót a Nyilatkozatok lapig. **A nyilatkozat, a biztosító kiválasztása és az „Ajánlatot teszek” mindig emberé.** 1. kör: magánszemély, M1, évfordulós átkötés, tulajdonos = üzembentartó, hitel nélkül; más esetben másolható adatlap.

## Részek
- `kgfb-mezok.js`: az egyetlen mezőkatalógus (felirat, forrás, választék, a számoló pontos felirata, figyelmeztetések). A `bovitmeny/kgfb/mezok.js` bájtra azonos másolat. Módosítás után: `KATALOGUS` szám + a `manifest.json` `version` nő, `tools/kgfb/csomagol.sh`, `?v=`. Más `KATALOGUS` = az oldal frissítést kér, a bővítmény elutasítja a csomagot. A `kgfb-hatter.gs` `KG_MEZOK` listája is ehhez igazodik (teszt őrzi).
- `kgfb.js`: ügyféladat csak a memóriában. `KGFB_HATTER_URL` üres = az okmányok beolvasása nincs bekapcsolva, kézi kitöltés; a link ettől független.
- **Kalkulátor-link: egyetlen forrása a Profilom digitális névjegykártyája** (`CSKP`, `perf/<PID>/profil/<e-mail>.kartya`). Sorrend: saját kártya → a felettesek (`users/<saját>.osok`, ha a `felettes`-sel kezdődik, különben csak a `felettes`), az inaktívat kihagyva az első, amelyikből kiolvasható (`slugBelole`). Az ablakból mentve ugyanaz a kártya íródik (`CSKP.ment`). Csak ha a profil nem olvasható, akkor adható meg alkalmi link. Más kártyájának változása legfeljebb fél óra késéssel látszik (a `profil.js` tára).
- **A felettes linkje 2026-12-31 óta nem jön át** (a profilt csak a gazdája, a felettesei és az adminok látják): akinek nincs saját kártyája, annál „Nincs beállítva link” áll, és be kell állítania. Az átvevő kód megmaradt, amíg a tulajdonos dönt (saját link kötelező, vagy külön, közös helyről jövő link).
- Amíg a `firestore-szabalyok-profil.txt` nincs élesítve, technikailag bármely csapattag átírhatja másét, ezért az oldalon **mindig látszania kell a használt linknévnek**, a fejrészben és az indítás előtt is.
- `bovitmeny/kgfb`: MV3, engedély csak `storage` + `alarms`. Az adat `chrome.storage.session`-ben, legfeljebb 30 percig, egyetlen laphoz kötve.
- `apps-script/kgfb-hatter.gs` + `kgfb-projekt/appsscript.json`: önálló projekt, **még nincs telepítve**.

## Szabályok
- Kattintani csak a `vedelem.js` `kattint()` tud (útvonal + cél + pontos felirat). A `TILTOTT` mintát és az útvonallistát ne lazítsd; új kattintáshoz új cél és új teszt kell.
- Nyilatkozathoz, biztonsági ellenőrzéshez, ismeretlen jelölőnégyzethez nem nyúl. Asszisztenciánál a név ÉS az ár egyezzen; árváltozáskor az `ASSZISZTENCIA` listát kell átírni.
- Az ügyfélről szóló kérdésnek nem lehet alapértéke (a teszt a hét megengedettet sorolja fel). A válaszgombokon `data-nz="-"` (a nézettségmérő ne lássa), a hibabejelentő itt kikapcsolva (képernyőképet küldene).
- A számoló címe rögzített, csak a `[a-z0-9.-]` linknév változik.
- Élő számolót, élő hátteret tesztből soha ne hívj.

## Nem megfigyelt részek (első élő próbánál nézd)
Az Igen/Nem vezérlő fajtája az évfordulós kérdésnél, a lakás- és cascobiztosítók pontos listája, a kár részletei, mi jön egy asszisztencia-csomag megkötése után. Ezeknél a bővítmény megáll és szól.

## Telepítés
1. Új Apps Script-projekt; `kgfb-hatter.gs` és az `appsscript.json` bemásolása. 2. Szkripttulajdonság: `CLAUDE_KULCS` (nem kötelező: `CLAUDE_MODELL`, `NAPI_KERET`). 3. `beallitas()` futtatása egyszer, engedélyek jóváhagyása (mappa + napi törlés). 4. Telepítés webalkalmazásként (futtató: én; hozzáférés: bárki). 5. Az `/exec` cím a `kgfb.js` `KGFB_HATTER_URL` állandójába, `?v=` emelése.

## Tesztek
`node tools/kgfb/teszt_hatter.js` · `python3 tools/kgfb/teszt_bovitmeny.py` (valódi Chromium + bővítmény, a számoló utánzatán) · `python3 tools/kgfb/teszt_oldal.py`. Képek: `/tmp/kgfb-kepek` (`KGFB_KEPEK`).
