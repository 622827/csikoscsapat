# csikoscsapat.hu – rövid útmutató (csak amit a kódból nem lehet kiolvasni)

Statikus oldal (GitHub Pages, `main` → éles, kb. 1–2 perc), build nincs. Minden oldal egy HTML fájl beágyazott JS-sel. A felület magyar. Közvetlenül a `main`-re megy a módosítás (a tulajdonos kérte, PR nem kell).

## Gyorsítótár – minden módosítás után emelni
- Az **admin** (`admin.html`, `EMB` térkép) iframe-ben tölti be a szerkesztő oldalakat verziószámmal: pl. `teljesitmeny-szerk.html?v=as&c=N`, `csapatkassza.html?c=N`, `kampany-szerk.html?v=N`. Ha az ilyen oldalt módosítod, a számot emeld (különben a böngésző a régit tölti, a Pages 10 percig gyorsítótáraz).
- Az `anim.js?v=N` minden HTML-ben szerepel: `anim.js` módosítása után `sed`-del az összes HTML-ben emeld.

## Adatforrások
- **Apps Script** (egyetlen webalkalmazás, `AKfycbxQ-…/exec`) szolgál ki mindent (negyedéves, verseny, naptár, kassza). A **forrása nincs ebben a repóban** (itt csak `apps-script/*.gs` másolatok). A tulajdonos kézzel szerkeszti a böngészőben (`Kód.gs`), és minden módosítás után **új verziót kell telepíteni**. Az eredményt 5 percig gyorsítótárazza. Jelszó/token védi, kintről nem kérdezhető le.
- **Google Táblázat** (Csikós BL csapat Pipeline): minden munkatársnak saját lapja. Az oszlopok lapról lapra mások (ES/folyamat/hónap: Csikós Máté `I/J/K`, Toth–Szilágyi–Gulyás `F/G/H`, a Farkas-csapat lapjai `D/E/F`). Státusz: `100% Leadva💰`, `Elszámolt🍻`. A HÓNAP oszlop a termelési hónap (ÉÉÉÉHH); a hónap az első kedd utáni pénteken vált.
- **Firestore**: felhasználók (`users`: role, asszisztens, admin), flotta (`perf/<jelszóhash>/fl_rows`), asszisztensi feladatok (`…/atasks`), nyilvános flotta-lekérdezés (`perf/pub-flotta-v1/fl_pub/<hash>`, a Flotta oldal írja).
- Bejelentkezés: `auth.js` (Google), a `window.CSK` a felhasználót adja (`user`, `isAdmin`, `asszisztens`, `ready`).

## Negyedéves számok
- A lapokon a teljesítmény **csak az aktuális termelési hónap** (100% Leadva + Elszámolt). A **negyedév összegét az oldalak számolják** (`negyedev.html`, `index.html` `quarterTeams`, `verseny.html`): a lezárt hónapok **befagyasztott** értéke + az élő hónapok (`people[].proc`).
- A lezárt hónapok a táblázat **"Havi zárás"** lapjáról jönnek (`closed` mező a szkript válaszában: hónap, név, leadva, elszámolt, összesen, rögzítve, kampány ES). Az `apps-script/havi-zaras.gs` napi triggere írja be az új hónapot.
- **A neveknél a lap neve számít** (pl. `Vas Marcsi`), nem az A1 cella (`Vas Marietta`), különben duplán jelenik meg a személy.
- Az Erdélyi incentive (`verseny.html`): a rangsor a kampányegységek összege szerint; a kampánytermékek hónaponként a `Kód.gs` `CAMPAIGN` listájában vannak; kézi befagyasztás: `FROZEN`.

## Flotta (`csapatkassza.html`)
- A sor típusa: mobilszám vagy `tipus: "keszulek"` (+ `gazda` = akinek a száma alá tartozik). A régi, telefonszám nélküli sorokat név alapján találgatja. A nyilvános ügyfél-lekérdezés (`flotta-fizetes.html`) az admin oldal betöltésekor frissül (`fpubSync`), tehát a változás látszik, ha az admin Flotta oldalt megnyitják.

## Leadek (`leadek.html`, háttér: Leadek Apps Script `AKfycbwWtz…`, másolat: `apps-script/leadek.gs`)
- Két fül: Leadek és **Utókövetés** (`#utokovetes`): a 100% Leadva bankszámla-leadek. Bankonként (`BANKF`, a lead termékneve szerint; forrás: OVB Portal „Bankszámla összefoglaló” 2026-12) a nyitást követő hónapokra jelölni, megjött-e a jóváírás (`h`: ÉÉÉÉ-HH → ok/250/450/no), hány hónapban kell (`ho`/`kell`), határidők (Erste: minden időszak 15-étől 14-éig, `nap`; Raiffeisen: első hónap 19-éig, `elso`), UniCredit: kártya + Mobil App pipa; Erste: kártya-digitalizáció (kötelező), kerekítő és devizaszámla (`opc`, „ha van”, nem kell a teljesítéshez). Esedékes (lejárt, jelöletlen hónap vagy hívás) → piros kártya, fül-jelvény, sáv. Számlanyitás napja (`nyit`) alapból az állapotváltás napja. Adat: Firestore `perf/<PERF_ID>/lead_uk/<lead id>`. A feltételek változásakor a `BANKF`-et kell frissíteni.
- Egység (ES): `SAV` (CIB Eco, Erste: a vállalt jóváírási sáv → ES, `sav` mező; 100% Leadva-ra állításkor a Leadek fülön rákérdez, javaslat a lead jövedelméből), `ESFIX` (Raiffeisen, UniCredit fix ES). `esOf(r)`: várható / most járó / teljesült / elveszett ES (CIB: 25 + 25 ha 3× 450 e; UniCredit: kártya/app nélkül −20 ES figyelmeztetés). Összesítő sáv az Utókövetés fül tetején (a szűrés szerint). Kabala a kártyán (`mascot.js`, a specialista figurája): teljesítette → „100% Leadva”, nem teljesült → „Ügyfél elállt”, esedékes → „Hívásra vár”, hiányzó sáv → „Segítséget igényel”, jövedelem ok + pipa hiányzik → „Szerződés kész”, egyébként „VH”.

## Különbözetszámoló (`kulonbozet.html` + `kulonbozet-motor.js`, admin csempe)
- Az OVB vezetői jutaléklista xlsx-ét az admin tölti fel (a jelszavas fájlt a böngésző fejti vissza), a motor a táblázat **saját képleteivel** számol (HyperFormula). A feldolgozott lista **titkosítva** (AES-GCM, „lista jelszava”) a Firestore `config/jutlista` + `config/jutlista_N` dokumentumokban van; a kulcsot a böngésző a `localStorage`-ban tartja. Top 5: `config/jutstat`.
- Új havi lista: admin → Különbözetszámoló → „Új lista feltöltése”. A jutaléklistát **soha ne tedd a repóba**.

## Képek (`kepek.html`, feltöltés: `kepek-szerk.html` admin csempe)
- Közvetlen link (falra kitett QR-kódokhoz): `kepek.html?k=europa|azsia|afrika|eszak-amerika|del-amerika|oceania|antarktisz|oroszorszag|gronland|magyarorszag` – azonnal az adott kontinensen nyílik. **Ne nevezd át ezeket a kulcsokat**, mert ki vannak nyomtatva.
- 3D térkép (Three.js); kontinensre kattintva ráközelít, csak a képpel rendelkező országok választhatók. Országhatárok: `kepek-orszagok.json` (ISO3 → magyar név, kontinens, vetített körvonal; Natural Earth 50m, a `kepek.html` vetítésével).
- Magyarország mindig választható Európában, és megyékre + város-tűkre bomlik (`kepek-magyar.json`: megyék körvonala, 1113 település koordinátája). A magyar képek **városhoz** kerülnek: kulcs `HU_<ékezet nélküli város>` (pl. `HU_siofok`), ugyanúgy a `config/kepek` `c` térképében és `config/kepek_HU_…` dokumentumban.
- Firestore: `config/kepek` (`c`: ISO3 → képszám), `config/kepek_<ISO3>` (`items` + dátum szerinti `albums`: from/to; a kép `al` mezője), `config/kept_<id>` (bélyegkép), `config/kep_<id>` (kép, ≤1920 px JPEG data URL). Duplikátumszűrés: `config/kephash` (`s`: fájl SHA-256 → kulcs/id, `p`: dHash → kulcs/id; a régi képeké a bélyegképből pótlódik). HEIC-et a feltöltő a gépen JPEG-re alakítja (heic-to, csak ha a böngésző nem tudja). A `config` nyilvánosan olvasható.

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

## Egyéb
- `teljesitmeny-szerk.html` és a `feladatok-*.html` változatok ugyanazt a kódot használják: módosításnál nézd meg, melyikben kell még.
- Az oldalak statikus fájljai **nyilvánosak**, a jelszókérő csak a felületet takarja: **soha ne tegyél a repóba jelszót, tokent, bankszámlaszámot, munkatársak teljesítményadatait**.
- Nincs tesztkészlet: az inline szkriptet `node -e "new Function(...)"`-nel szintaxisra ellenőrizd, a működést Playwrighttal (route-mock a Firestore-ra és az Apps Scriptre).
- Ennek a fájlnak a frissítése: `/remd csikoscsapat` (skill: `.claude/skills/remd/SKILL.md`). Új munkamenetben érhető el.
- A tulajdonos rövid, lényegre törő válaszokat kér, fájlt csak kérésre készíts, és szóljon, ha egy feladat sok tokent visz (akkor Gemini is szóba jön).

## Új elemek (2026-12)
- **Mappafülek** (`mappafulek.css`): a fülsor `mf`, a fül alatti lap `mf-lap` osztályt kap; színek: `--mf-lap` (a fülsoron ÉS a lapon is meg kell adni), `--mf-hatter`. Használja: leadek, vizsga, vizsga-kezelő (fejléc-fülek), gyakorló/kifogás admin, admin Vagyon, csapatkassza Iroda alfülei. A `.vtabs`/`.vtabs2`/`#ktabs` fülsorokat az anim.js elrejti (a menü almenüje helyettesíti), ezekre nem kell.
- **Telepíthető app**: `manifest.webmanifest`, `sw.js` (hálózat-előbb oldalak, tárolt statikus fájlok; a `VERSION`-t emeld, ha a CORE lista változik; az `anim.js?v=`/`toltes.js?v=` számát a CORE-ban is). Képek: `media/` (a régi beágyazott base64 képek), Cégbemutató képkockái: `media/cegbemutato/`.
- **Élő hibafigyelő**: `.github/workflows/elo-figyelo.yml` + `tools/elo-figyelo/figyelo.py` (naponta 5:41 UTC, élő oldal; hiba → piros futás, e-mail). Ártalmatlan üzenetek: `NOISE` lista.
- **Jelszavak**: az oldalakon nincs jelszó-kivonat. Portál: fő szkript `PORTAL_JELSZO` szkripttulajdonság. Teljesítmény/Webshop/PPT: `TELJESITMENY_JELSZO` (Iroda kassza, PPT generátor, ADMIN háttér), ellenőrzés: Iroda `pwcheck`. A perf tár azonosítója rögzített: `ca70b166…` (nem a jelszóból számolódik).
- **Firestore lezárás**: `firestore-szabalyok-perf.txt` (perf csak csapattagnak, pub/fl_pub csak `get`; naplo, push). A perf oldalak a `fb-auth.js` (cskFire) belépő ablakával védettek; Ónodi: `window.CSK_FIRE_OPEN`.
- **Iroda kassza háttér** (Apps Script, AKfycbyeBU…): Firestore OAuth-tal (`fsAuth_`), `perfTagOk_` (csapattag idToken), `regigeny`, `pwcheck`, `konyvtar` (oktatási könyvtár, Drive), `push` (FCM értesítések), `napiMentes` (Drive „csikoscsapat mentések”), `feladatErtesites` (7:00). Szintaxis-ellenőrzés a szerkesztőben: Monaco TS-worker `getSyntacticDiagnostics` (az eval CSP miatt tilos).
- **Változásnapló**: `CSK.naplo(tipus, mit, adat)` (auth.js) → Firestore `naplo`, Admin → Változásnapló (`naplo.html`).
- **Értesítések**: `ertesites.js` (csengő; `AKTIV` kapcsoló), `ertesites-sw.js`, Firestore `push/<email>`; események: `window.cskPush(tipus, adat)`.
- **Kivonat → Pénzmozgások**: a „Bankszámlakivonat – TFC” feltöltésnél az admin oldal (pdf.js, `kvErste`) kiolvassa az Erste kivonatot, és a háttér `kivonat` akciója (ADMIN háttér, `kivonat_`) írja be; számla+kivonatszám szerint csak egyszer, és csak ha az egyenlegek tételről tételre egyeznek. A feltöltött számlákat (Számlák lap) nem a szkript, hanem a napi ütemezett feladat viszi fel.
- **Főoldal negyedéves szám gyors útja**: `index.html` a Firestore `perf/pub-nq-v1/pub/<SHA-256("csk-nq|"+portál token)>` dokumentumot olvassa REST-en (az `apps-script/negyedeves-elo.gs` `nqRefresh()`-e írja 5 percenként a fő szkriptből; a szkriptnek az appsscript.json-ban `datastore` hatókör kell, a hatókörlista: drive, script.external_request, documents, spreadsheets, script.scriptapp, calendar, datastore). A doc `qm` mezője a negyedév hónapjai, eltérésnél az oldal figyelmen kívül hagyja. Szabályt nem kell módosítani (a `pub` gyűjtemény `get`). Telepítve 2026-12-20 (fő szkript 21. verzió, 5 perces `nqRefresh` trigger). Új OAuth-hatókör után a szerkesztő futtatása nem kér újra engedélyt: ilyenkor egy `ScriptApp.invalidateAuth()` futtatás után a „Névtelen projekt" jóváhagyó oldalát kell végigvinni (közben a webalkalmazás „Authorization needed"-et ad, ezért gyorsan!).
