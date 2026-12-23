# Játékosítás – leírás és élesítési lépések

**Állapot: NINCS ÉLESÍTVE.** Minden a `jatekositas` ágon van. A `main` (élő oldal) érintetlen, Apps Script, Firestore-szabály, időzítő, értesítés nem készült, nem települt.
Élesítés később = **(1) az ág összefésülése a `main`-be + (2) a háttér telepítése + (3) egy kapcsoló** (`config/jatek.aktiv = true`).

## Mi micsoda

| Funkció | Mit csinál | Hol látszik |
|---|---|---|
| **Heti összefoglaló** | Hétfőn 7:15 után minden e-mailes tag kap egy személyes, Instagram-story szerű összefoglalót az előző hétről (H–V): heti ES (+6 hét oszlop), negyedéves rangsor (csak szomszédok), csapatcél, leadek, a hét sztárja, sorozat + jelvény, heti kihívás eredménye, jövő heti események, megosztható kártya (1080×1920 PNG). Push: „Megjött a heti összefoglalód 🎉”. | `heti.html?w=ÉÉÉÉ-Www` |
| **Heti sorozat** | Hány egymást követő héten volt legalább 1 kész (100% Leadva / Elszámolt) egységed. Negyedévente 1 szabadjegy: ha egy hét kimarad, magától felhasználjuk. | fejléc-chip 🔥N, `jatek.html` (Én), összefoglaló |
| **Jelvények (11)** | Csak valódi, kész üzletből (lásd lent). 6 óra után és csak akkor ér, ha a sor még mindig kész. Ünneplő ablak egyszer, push. | `jatek.html#jelvenyek`, összefoglaló, Wrapped |
| **Heti kihívás** | Csikós vs Farkas, **fejenként** (aktív tagokra osztva). Hetente váltakozik: fejenkénti ES / Mindenki lead! (arány) / Leadás-roham (db) / Számlanyitás-hét / Ajánlás-hét. Élő sáv, eredmény hétfőn az összefoglalóban; a nyertes csapatból aki leadott, Farkasfalka jelvényt kap. Csütörtök délben egy biztatás a hátrányban lévő csapatnak. | `jatek.html#kihivas`, összefoglaló |
| **Gratuláció** | „🔥 Gratulálok” egy leadásra (feed) vagy a hét sztárjára (összefoglaló). Egy ember egy leadásra egyszer; napi 20 innen / 30 a szerveren; magának nem számít. A címzett naponta legfeljebb 1 összesítő pusht kap. | `jatek.html#gratulaciok`, összefoglaló |
| **Egyéni rekord** | Legnagyobb üzlet (azonnal, push), legjobb hét (hétzáráskor, ha legalább 4 hét adat van – az összefoglalóban), legjobb hónap (ha az élő hónap túlszárnyal minden korábbit – push, havonta 1). | `jatek.html#rekordok`, ünneplő ablak |
| **Negyedéves Wrapped** | A negyedévváltás után 36 órával (amikor a Havi zárás már befagyasztotta a hónapot): negyedéves ES + hónapok, legjobb hét, rangsor (szomszédok), új jelvények, gratulációk, legnagyobb üzlet, csapatcél, megosztható kártya. | `heti.html?q=ÉÉÉÉ-Qn` |
| **Értesítési témák** | Új „Játék” csoport a csengő beállításaiban (heti, jelveny, rekord, kihivas, kudos, wrapped) – alapból be, és csak akkor látszik, ha a játékosítás látható. | csengő → Beállítások |

### Jelvények és szabályaik
| Azonosító | Név | Feltétel |
|---|---|---|
| `elso_ver` | Első vér | Az első 100% Leadva / Elszámolt egység |
| `szazas` | Százas | 100 ES egy héten (kész egységekből) |
| `hattrick2` | Hattrick² | 6 hetes sorozat |
| `lovag` | Kerekasztal lovagja | 13 hetes sorozat |
| `hitelkiraly` | Hitelkirály | Egy legalább 50 ES-es hitel (TERMÉK: hitel/kölcsön/lízing) |
| `szamlagyar` | Számlagyár | 3 általad (lead-adóként) ajánlott bankszámla, amit egy héten nyitottak, és mindhárom **teljesült** (Utókövetés) |
| `ajanlogep` | Ajánlógép | 5 általad adott lead elérte a 100% Leadvát |
| `utokoveto` | Utókövető | 10 jóváírás-ellenőrzés a határidőn belül rögzítve (specialista, Leadek → Utókövetés) |
| `reneszansz` | Reneszánsz | 3 különböző termékkör (hitel, megtakarítás, biztosítás, bankszámla) egy termelési hónapban |
| `ezres` | Ezres klub | 1 000 ES egy negyedévben |
| `farkasfalka` | Farkasfalka | A csapatod nyerte a heti kihívást, és te is leadtál azon a héten |

Az első futáskor (alapállás) a múltból már teljesülő jelvények „korábban megszerzett” jelölést kapnak (nincs ünneplés, nincs push).

### Adatvédelem, zaj
- Nincs teljes rangsor és nincs „utolsó hely”: az összefoglaló csak a felettes és az alattad lévő szomszédot mutatja; **az alsó harmad csak a saját fejlődését látja** (nincs helyezés, nincs lista), és az alsó harmadból senki nem jelenik meg szomszédként.
- A feedben csak keresztnév + ES + termékkör (ugyanaz, amit a meglévő „leadott” push is kiküld), csak pozitív leadás; a visszaesett (elállt) leadás kikerül.
- A saját profil, összefoglaló és Wrapped csak a saját fiókkal (és adminnal) olvasható (Firestore-szabály).
- Push: személyenként **naponta legfeljebb 2, hetente legfeljebb 3** játékos értesítés (+ a hétfői összefoglaló és a Wrapped), csak 8–21 óra között (az összefoglaló hétfő 7:15 után). Sznyt Alex és Urbán Gergő nem kap pusht (`JT_NO_PUSH`), a számokban benne vannak.

## Felépítés és adatmodell

```
Pipeline (CSAK OLVASÁS)
  └─ fő szkript (Kód.gs projekt) + apps-script/jatekositas-fo.gs  ── 15 percenként jtSorExport()
        └─ Firestore pushallapot/jatek_sorok   { j: JSON: lapok{lapnév:{n:A1 név, r:[[kulcs, ES, állapot L/E/"", hónap, termékkör, sorszám]]}}, closed (Havi zárás), qm, tm }
Iroda kassza háttér (Kód.gs) + apps-script/jatekositas.gs  ── 15 percenként jatekFigyelo()
  olvas: pushallapot/jatek_sorok, Leadek táblázat (pushLeadSorok_), perf/<id>/lead_uk, users, jatek_kudos, config/jatek
  belső állapot: jatekallapot/fo  { j: JSON }   (kliens nem éri el)
  ír: jatek/<email>                      profil (sorozat, jelveny, halad, rekord, kudos, eheti, negyed, heti, wrapped, elonezet)
      jatek/<email>/heti/<ÉÉÉÉ-Www>      heti összefoglaló (es, rang, csapat, lead, sztar, uzlet, sorozat, jelveny, kihivas, kudos, esem, cs)
      jatek/<email>/negyedev/<ÉÉÉÉ-Qn>   Wrapped
      jatek_kozos/kihivas                aktuális kihívás + élő állás + az előző hét eredménye
      jatek_kozos/feed                   utolsó 40 leadás (10 nap): id, t (gratuláció célja), kn, es, kat, cs, at, k
  push: pushKuld_ (ertesitesek.gs) – témák: heti, jelveny, rekord, kihivas, kudos, wrapped
Kliens: jatek.js (minden oldalon, az anim.js tölti), heti.html, jatek.html, ertesites.js (Játék témák)
  egyetlen kliens-írás: jatek_kudos/<cél>__<saját e-mail> { t, ki, r, at }
```

**Hogyan lesz heti szám a Pipeline-ból?** A Pipeline-ban nincs dátum a státuszváltáshoz, ezért a motor soronként figyeli az állapotot: ha egy sor 15 percen belül „100% Leadva”/„Elszámolt” lett → esemény (+ES, akkor és azon a héten); ha visszaesett → esemény (−ES). A sor azonosítója a celláinak lenyomata a FOLYAMAT oszlop nélkül (MD5, ügyféladat nem megy ki); a szerkesztett sort (más kulcs) a legközelebbi eltűnt sorral párosítja (±3 sor), így nem számol duplán. **A törölt sor nem esemény.** Az első futás csak alapállás. Következmény: a heti számok az élesítés hetétől gyűlnek (az első teljes hét a következő hét).

**A kapcsoló:** Firestore `config/jatek`:
- `aktiv: false` (alap) → előnézet: a motor számol és ír, push CSAK a tulajdonosnak (`HIBA_TO`); az oldalak csak az adminnak látszanak, és csak ha bekapcsolja: `?jatek=1` (ezen az eszközön marad; `?jatek=0` kikapcsolja). `?jatek=demo` = kitalált adatokkal (`jatek-demo.js`), Firestore nélkül.
- `aktiv: true` → éles: mindenkinek.
- `fut: false` → vészfék, a motor semmit nem csinál. Továbbiak: `vallalas` (11000), `cel` (12500), `kihivas` (kézi típus), `max_nap` (2), `max_het` (3).
- Az oldalon is van vészkapcsoló: `jatek.js` → `AKTIV = false`.

## Tesztek (kitalált adatokkal, valódi csapatadat a repóban nincs)
- `node tools/jatek-teszt/motor.test.js` – a motor 3 hónapnyi szimulált csapattal (12 kitalált ember, leadek, utókövetés, gratulációk, negyedévváltás): 19 teszt (alapállás, előnézet-push csak a tulajdonosnak, napi/heti korlát, csendes órák, hétfő 7:15, rangsor-adatvédelem, szabadjegy, jelvény-késleltetés, Farkasfalka, rekord, gratuláció, kihívás, feed, Wrapped, csak saját gyűjteménybe ír, állapotméret).
- `python3 tools/jatek-teszt/kliens.py [--kepek MAPPA]` – Playwright, a `tools/mobil-ellenorzes/fbmock.js` memóriás Firestore-jával: 126 ellenőrzés 390 és 320 px-en (minden dia kilógás/elférés, megosztó kép, koppintás, gratuláció-dokumentum azonosítója, alsó harmad, kapcsoló ki/előnézet/demó, jelvényfal, kihívás, feed, ünneplő ablak, fejléc-chip, értesítési témák be/ki).
- `node tools/jatek-teszt/demo-general.js` – a `jatek-demo.js` újragenerálása a szimulációból.
- Képernyőképek: `/home/claude/design-out/jatek/` (62 + 2 kép), áttekintés: `/home/claude/design-out/jatek-attekintes.png`.

## ÉLESÍTÉSI LÉPÉSEK (sorrendben – a tulajdonos végzi, vagy kérésre Claude, de csak az ő jóváhagyásával)

**0. Előfeltétel.** A Firestore-ban hozd létre: `config/jatek` = `{ aktiv: false, vallalas: 11000, cel: 12500 }` (Firebase konzol → Firestore → config → Dokumentum hozzáadása). Ettől még semmi nem látszik.

**1. Fő szkript (a Pipeline-t kiszolgáló Kód.gs projekt, ahol a negyedeves-elo.gs is van):**
1. Új fájl `jatekositas-fo.gs`, tartalma: `apps-script/jatekositas-fo.gs`.
2. Futtasd egyszer: `jtSorExport` → a naplóban „Játékosítás export: N lap, M sor, X kB”. (Új engedély nem kell: spreadsheets + datastore már megvan.)
3. Futtasd egyszer: `installJtExportTrigger` (15 perces időzítő).
4. Webalkalmazás-verziót NEM kell telepíteni (nem a doGet változik).

**2. Iroda kassza háttér (AKfycbyeBU…, „Névtelen projekt” 1Pewoc…):**
1. Új fájl `jatekositas.gs`, tartalma: `apps-script/jatekositas.gs` (az `ertesitesek.gs` mellé; annak függvényeit használja).
2. Futtasd: `jatekProba` → napló: „ALAPÁLLÁS, 0 esemény | leadek N (alap) | …”. Ez az alapállás (nincs push).
3. (Ajánlott) `jatekMinta` → minden játékos push-típus egy mintája csak neked.
4. Futtasd: `jatekBeallitas` (15 perces `jatekFigyelo` időzítő). Webalkalmazás-verzió itt sem kell (doPost nem változik).

**3. Firestore-szabály:** a `firestore-szabalyok-jatekositas.txt` blokkját illeszd a teljes szabálykészletbe (`firestore-szabalyok-teljes.txt`, a `match /push/{e}` elé), és tedd közzé (Firebase konzol → Firestore → Szabályok → Közzététel). Előtte mentsd le az élő szabályt (`firestore-szabalyok-elo-mentes-ÉÉÉÉ-HH-NN.txt`). Az új blokk csak új gyűjteményeket nyit (jatek, jatek_kozos, jatek_kudos); a `jatekallapot` és a `pushallapot` zárva marad.

**4. Az oldal:** fésüld össze a `jatekositas` ágat a `main`-be (a gyorsítótár-verziók már emelve: `anim.js?v=85` minden oldalon, `ertesites.js?v=7`, `jatek.js?v=1`, `sw.js` VERSION `csk-v19`). Ütközés esetén (ha közben a `main`-en is emelték az `anim.js` számát) a nagyobbat +1-re kell venni mindenhol.

**5. Előnézet (1–2 hét, ajánlott):** `aktiv: false` marad. Nyisd meg: `csikoscsapat.hu/jatek.html?jatek=1` és `heti.html?jatek=1` (az első heti összefoglaló az alapállás utáni második hétfőn jön). Ellenőrizd a számokat a Negyedéves oldallal. A pushokat csak te kapod.

**6. Élesítés = egy kapcsoló:** `config/jatek.aktiv = true`. (A push a meglévő `config/push.mindenki` kapcsolót is követi: ha az még nincs bekapcsolva, a játékos push is csak a tulajdonosnak megy.) Érdemes egy hétfő reggel előtt kapcsolni.

**7. Menü:** a „Sorozat és jelvények” (`jatek.html`) menüpontot az Admin → Oldaltérkép szerkesztőben kell felvenni (a menü a Firestore `config/sitemap`-ból jön, ezt a repó nem változtatja). A fejléc-chip (🔥N) menüpont nélkül is odavisz.

### Visszaállítás
- Azonnal: `config/jatek.aktiv = false` (minden eltűnik a tagok elől, push leáll) – vagy `fut: false` (a motor is megáll).
- Motor le: Iroda → `jatekLeallitas()`; fő szkript → `removeJtExportTrigger()`.
- Kód vissza: a merge commit visszavonása a `main`-en (`git revert -m 1 <merge>`), vagy `jatek.js` `AKTIV = false`.
- Adat: a `jatek*` gyűjtemények és a `jatekallapot/fo`, `pushallapot/jatek_sorok` törölhetők; a Pipeline-hoz és a meglévő adatokhoz a játékosítás nem nyúl.

## Nyitott kérdések (a tulajdonos döntése)
1. **Jutalék forintban** a heti összefoglaló „Leadjeid” diáján (a minta 42 500 Ft-ot mutatott): nincs forrásadat a lead-adói jutalék összegéről; most darabszám látszik (teljesült számlák). Ha van díjtábla (bank/termék → Ft), beépíthető.
2. **Számlagyár**: a lead-adót jutalmazza (az ő ajánlásai nyíltak egy héten és teljesültek) – vagy a specialistát (aki nyitott)?
3. **A kihívás „tétje”** (pl. a vesztes állja a pénteki kávét): most nincs a szövegben; ha kell, egy mondat.
4. **Aktív fő a kihívásban**: akinek a negyedévben vagy az utóbbi 4 hétben volt kész egysége. Jó így?
5. **Vállalás/cél** (11 000 / 12 500): negyedévenként a `config/jatek`-ben kell átírni – vagy legyen a Kampány-szerkesztőben?
6. **Sznyt Alex, Urbán Gergő**: számokban (kihívás, rangsor) benne vannak, push nem megy nekik. Kapjanak-e heti összefoglalót az oldalon? (Most igen, ha van e-mail-címük a Felhasználók között.)
7. **Kifogáskezelő / Szakmai szombat / vizsga jelvények**: kimaradtak (nem üzleti adat; a Kifogáskezelő még nem éles; a részvételnek nincs adata). Később felvehetők.
8. **Közös cél-sáv a főoldalon, XP-szintek, havi sorsolás**: nem része ennek a csomagnak.
9. **Események a heti összefoglalóban**: a meglévő `pushEsemenyLista_` (index.html EVENTS + alapnaptár + zárások). A Kifogáskezelő-kihívás és hasonlók csak akkor jelennek meg, ha az EVENTS-be kerülnek.
