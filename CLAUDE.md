# csikoscsapat.hu – rövid útmutató (csak amit a kódból nem lehet kiolvasni)

Statikus oldal (GitHub Pages, `main` → éles, kb. 1–2 perc), build nincs. Minden oldal egy HTML fájl beágyazott JS-sel. A felület magyar. Közvetlenül a `main`-re megy a módosítás (a tulajdonos kérte, PR nem kell).

**Mielőtt egy területhez nyúlsz, a lenti táblázat szerinti fájlt olvasd el a Read eszközzel.** A részletek (buktatók, tulajdonosi döntések) csak ott vannak.

## Általános szabályok
- A tulajdonos rövid, lényegre törő válaszokat kér, fájlt csak kérésre készíts, és szóljon, ha egy feladat sok tokent visz (akkor Gemini is szóba jön).
- Nincs tesztkészlet: az inline szkriptet `node -e "new Function(...)"`-nel szintaxisra ellenőrizd, a működést Playwrighttal (route-mock a Firestore-ra és az Apps Scriptre).
- `teljesitmeny-szerk.html` és a `feladatok-*.html` változatok ugyanazt a kódot használják: módosításnál nézd meg, melyikben kell még.
- Ennek a fájlnak a frissítése: `/remd csikoscsapat` (skill: `.claude/skills/remd/SKILL.md`). Új munkamenetben érhető el.
- Tesztben az `auth.js`-t (és a `fb-auth.js`-t) Playwrightban memóriás Firestore-utánzatra kell cserélni (a gstatic nem érhető el a konténerből).
- Bejelentkezés: `auth.js` (Google), a `window.CSK` a felhasználót adja. `CSKS.effective` (`struktura.js`) az `auth.js` jogosultság-számításának tükre: együtt módosítsd.
- Az Apps Scriptek forrása nincs a repóban (csak `apps-script/*.gs` másolatok); módosítás után **új verziót kell telepíteni**.
- **Minden új oldal és új elem az új arculatban készül** (tulajdonos, 2026-12-31): `stilus.css`, `<html data-stilus="uj">`; recept: `docs/claude/felulet.md` („Új kinézet”). Régi kinézetű elem új helyre nem kerülhet.

## Tilalmak
- **A Felber csapat oldalait soha ne szerkeszd a tulajdonos külön engedélye nélkül** (2026-12-30): `felbercsapat.html` itt (átirányít a felbercsapat.hu-ra) és a `622827/felbercsapat.hu` repó is. Az új kinézetből is kimarad.
- **A `sikerfuzet/` mappához soha ne nyúlj** (tulajdonos, 2026-12-30): nem frissítjük, az új kinézetből és minden más munkából kimarad; tömeges cserénél (`sed`, verziószám-emelés) is hagyd ki.
- **A Pipeline táblázatból soha semmit ne törölj** (lapot, sort, adatot). **Akinek van egysége (ES), az a negyedévesben marad**, amíg a tulajdonos mást nem mond. A Pipeline pilot sem töröl sort, csak archivál.
- Az oldalak statikus fájljai **nyilvánosak**, a jelszókérő csak a felületet takarja: **soha ne tegyél a repóba jelszót, tokent, bankszámlaszámot, munkatársak teljesítményadatait**.
- **A repóba soha** vizsgakérdés vagy megoldókulcs, kulcs, jutaléklista, ügyfélnév sem kerülhet.
- **Munkatársak e-mail-címe nem kerülhet vissza az oldalakba**: a névsor a `perf/<PERF_ID>/meta/nevsor` doksiban van, `nevsor.js` tölti be.
- A `config/*` Firestore-terület nyilvános: nevet oda ne tegyél.
- A próbavizsga fájljába (`vizsga-proba.js`) soha ne kerüljön éles kérdés.
- A képoldal `?k=` kulcsait (`europa`, `azsia`, … `magyarorszag`) **ne nevezd át**: falra kitett, nyomtatott QR-kódok mutatnak rájuk.
- **Élő lead-címet (Leadek Apps Script) soha ne hívj** tesztből.
- **Kattintásra semmi ne ugorjon** (tulajdonos): felirat vagy tartalom nem mozdulhat el és nem zsugorodhat; hosszú táblázat sorára nincs `:hover` kiemelés (görgetés ne akadjon).
- A `bj-sw.js` leállító maradjon meg; a `bj_tables` szabályt az Ország-város használja, ne töröld.
- KGFB asszisztens: NEM éles, rejtett oldal, nincs a menüben.
- Kifogáskezelő: még NEM éles. Pipeline pilot: NEM éles, nincs a menüben.

## Gyorsítótár – minden módosítás után emelni
- Az **admin** (`admin.html`, `EMB` térkép) iframe-ben tölti be a szerkesztő oldalakat verziószámmal: pl. `teljesitmeny-szerk.html?v=as&c=N`, `csapatkassza.html?c=N`, `kampany-szerk.html?v=N`. Ha az ilyen oldalt módosítod, a számot emeld (különben a böngésző a régit tölti, a Pages 10 percig gyorsítótáraz).
- Az `anim.js?v=N` minden HTML-ben szerepel: `anim.js` módosítása után `sed`-del az összes HTML-ben emeld.
- További verziószámok:
  - `struktura.js`: `?v=` (felhasznalok-szerk, pipeline-pilot).
  - `leadek.html`: a `pipeline-pilot.html`-ben a `&c=`; `leadek-pipeline.css`: `?v=`.
  - `lead-kozos.js`: `?v=` a `leadek.html`-ben, a `pipeline-pilot.html`-ben ÉS a `vault.html`-ben; `pipeline-lead.js`: `?v=` a `pipeline-pilot.html` két helyén (modulepreload, import).
  - `pipeline-app.js` / `.css`: `?v=` a `pipeline-pilot.html` mindhárom helyén (link, modulepreload, import).
  - `nezet.js`: `?v=` az `anim.js`-ben ÉS az `sw.js` CORE-ban; `ertesites-sw.js`: `?v=` a `sw.js`-ben + `VERSION`.
  - `sw.js`: a `VERSION` nő, ha a CORE lista változik; az `anim.js?v=`/`toltes.js?v=` számát a CORE-ban is.
  - `nevsor.js`: `?v=` a betöltő oldalakon.
  - `profil.js`: `?v=` az `anim.js`-ben, a `profilom.html`-ben, a `kgfb.html`-ben, a `felhasznalok-szerk.html`-ben ÉS az `sw.js` CORE-ban.
  - `feltoltes.js` (feltöltés-animáció minden fájlválasztónál, részletek: `docs/claude/felulet.md`): `?v=` a 9 betöltő oldalon + az `EMB` számok.
  - `stilus.css`: `?v=` a `stilus.js` `VER` értékében ÉS a `stilus-minta.html`-ben; `stilus.js`: `?v=` minden oldalon, amely betölti (index, negyedev, kampanynaptar, konyvtar, ppt, webshop, verseny, leadek).
  - `kgfb.html`: `kgfb.js`, `kgfb-kerdes.js`, `kgfb.css`, `kgfb-mezok.js` `?v=`; a katalógus vagy a bővítmény módosítása után a manifest verziója nő + `tools/kgfb/csomagol.sh` (a bővítmény magától frissül mindenkinél); `kgfb-frissito.js` `?v=`.
  - `toltes.js`: ha a váz készítése változik, a `csk_sk2:` kulcs száma nő; új felugró elem az `UGRO` listába.

## Ha ehhez nyúlsz → előbb olvasd el ezt
| Terület / fájlok | Olvasd el |
|---|---|
| Apps Script, Pipeline táblázat, Firestore-tárak, névsor (`nevsor.js`, `auth.js`) | `docs/claude/adatforrasok.md` |
| `struktura.js`, `felhasznalok-szerk.html`, pozíciók, címkék, ki mit lát | `docs/claude/struktura.md` |
| `negyedev.html`, `index.html` negyedéves szám, `verseny.html`, havi zárás | `docs/claude/negyedev.md` |
| `csapatkassza.html` flotta, `flotta-fizetes.html` | `docs/claude/flotta.md` |
| `leadek.html`, `lead-kozos.js`, `leadek-pipeline.css`, `apps-script/leadek.gs`, Utókövetés, ES-táblák | `docs/claude/leadek.md` |
| `kulonbozet*.{html,js}` | `docs/claude/kulonbozet.md` |
| `kepek*.html`, térkép-JSON-ok | `docs/claude/kepek.md` |
| `vizsga*`, `szakmai-szombat-vizsga.html` | `docs/claude/vizsga.md` |
| **Új kinézet** (`stilus.css`, `stilus.js`, `stilus-minta.html`, `data-stilus`): oldal átállítása | `docs/claude/felulet.md` („Új kinézet”) |
| Közös felület: `anim.js`, `lenyilo.js`, `toltes.js`, `mappafulek.css`, `sw.js`, `mascot.js`, feladatok-oldalak, Blackjack | `docs/claude/felulet.md` |
| Háttérprojektek és verzióik, jelszavak, Firestore-szabályok, hibafigyelő, változásnapló, kivonat-feldolgozás, kifogáskezelő | `docs/claude/hatterek.md` |
| `ertesites*.js`, `apps-script/ertesitesek.gs`, push, gratulálás | `docs/claude/ertesitesek.md` (+ `struktura.md`: felettes-értesítés) |
| `profilom.html`, `profil.js`, profilkép, születésnap, világos / sötét mód (`csk_tema`) | `docs/claude/profil.md` |
| `kgfb.*`, `kgfb-mezok.js`, `bovitmeny/kgfb`, `apps-script/kgfb-hatter.gs`, `tools/kgfb` | `docs/claude/kgfb.md` |
| `nezet.js`, `nezettseg.html` | `docs/claude/nezettseg.md` |
| `pipeline-pilot.html`, `pipeline-app.*`, `pipeline-lead.js`, `pipeline-pilot.gs` | `docs/claude/pipeline-pilot.md` (+ `leadek.md`: Specialista fül) |
