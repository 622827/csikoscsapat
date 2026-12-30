# Online vizsga

## Online vizsga (`szakmai-szombat-vizsga.html` → `vizsga-kitoltes.html`, kezelő: `vizsga-kezelo.html`, közös: `vizsga-modul.js`)
- Firestore `vizsgak/<id>` (alap: `szszv-2026-12`, `?v=` paraméterrel más vizsga): állapot `draft/open/closed`, `durationMin`, `passPct`, `javitok`, `published`, `sikeresek`, `ujra` (pótvizsga). Alkollekciók: `titkos/kerdesek` és `titkos/kulcs` (JSON szövegként), `beadasok/<email>`, `eredmenyek/<email>`, `archiv`. Szabályok: `firestore-szabalyok-vizsga.txt`.
- A **kérdéssor és a kulcs soha nem kerül a repóba** (nyilvános); a kezelőben JSON-ként töltjük fel. A kérdés csak nyitott vizsga alatt olvasható, az idő a szerveridőhöz igazodik, a beadást a szabály is lezárja (időkeret + 2 perc).
- A feleletválasztós lehetőségek személyenként kevertek (`VZ.order(leaf, email)`, determinisztikus); a tárolt válasz az eredeti sorszám, a javító a vizsgázó sorrendjét és betűit látja. A „Mindhárom/Egyik sem/Nincs…” és a csak számokból álló lista nem keveredik.
- Eltérő napon vizsgázó: kézi nyitás → beadás → „Vissza előkészítésbe” (nyitott vizsga alatt bárki indíthat, akinek már kódja van; az állapotváltás a kitöltőt automatikusan beadja).
- Javítás: a kifejtős/számolós válaszokhoz pontjavaslat (`VZ.suggest`, a kulcs `answer` szövegéből vagy `kulcsszavak` tömbjéből; a kérdésben szereplő adatok nem számítanak). Csak javaslat, a javító fogadja el.
- AI-kulcsjavaslat (admin): a kulcs nélküli kérdésekhez a kezelő a Gemini API-t hívja közvetlenül a böngészőből (kulcs: `localStorage` `vz_gemini_kulcs`, soha nem a repóban), a modellt a Google listájából választja (pro → flash), Google-kereséssel. Jóváhagyás után a `titkos/kulcs`-ba írja (`ai` mező).
- Kódok e-mailben (Vizsgázók → „Kódok kiküldése e-mailben”): a böngésző a „Flotta levelek” levélküldőn át küld (`k` = `kassza_fid`, a flotta jelszavának hash-e; nincs külön Apps Script). Kiküldve: `kodok/<email>.sentAt`.
- Tanulás a javításból: kérdésenként a leghasonlóbb, már pontozott válasz pontja („Mint X: N p”; kulcs nélkül a legjobb válasz a minta), és „AI-pontozás (Gemini)” a kulcs + a javított minták alapján (`aiP`, localStorage `vz_aip_<vizsga>`; túlterhelésnél 5/15/30 mp szünettel újrapróbál, flash-lite tartalék).
- Próbavizsga: `vizsga-kitoltes.html?proba=1` (gomb a vizsgaoldalon), minta kérdéssor + mintaválaszok a nyilvános `vizsga-proba.js`-ben (kód: `PROBA1`, 10 perc, csak belépve és a vizsgázók listáján), semmi nem mentődik. Ide soha ne kerüljön éles kérdés.
- Tesztelés: az `auth.js`-t Playwrightban egy memóriás Firestore-utánzatra kell cserélni (a gstatic nem érhető el a konténerből).
- **Új kinézet** (9. csomag, kapcsoló mögött, élesítésre vár): mind a négy oldal (`szakmai-szombat-vizsga.html`, `vizsga-kitoltes.html`, `vizsga.html`, `vizsga-kezelo.html`). A közös `vizsga*.js` változatlan. Buktatók:
  - Kitöltés: az óra és a mentés állapota mindig látszik; a kérdéslista telefonon a fejléc ALATT nyílik, a megerősítő ablak alatt is fent marad a fejléc (`--barh` = a fejléc magassága, változáskor ezt is írd át). A kijelölt válasz jele nem csak szín: vastag keret, bal sáv, telt betűjel, pipa.
  - Csak az új kinézetben (`UJ`): a szakaszcímek és az ablak billentyűzettel is kezelhetők (Esc = „Mégse”), nyitott ablak alatt a vizsga `inert`. Mentés, óra, beadás, lapelhagyás kódja érintetlen.
  - Üres üzenetsornak előre van helye (`.msg`, `#r-fb`, `.cc`), hogy kattintásra semmi ne csússzon el; ha átírod, ezt tartsd meg.
  - A kezelőben a JS-ből írt `--bad` és `--soft` színnevet az oldal köti az új színekhez. A kódlap (nyomtatás) az új betűkkel készül.
  - Tesztek: `/home/claude/ujkinezet-teszt/p9` (`adat9.py` kitalált kérdéssor, `h9.py` a Firestore-szabályok mása, `mukod9.py` régi–új összevetés, `ell9.py w|k`, `pix9.py`, `elo9.py`, `ugras9.py`, `kep9.py`).
