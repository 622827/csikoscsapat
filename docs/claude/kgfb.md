# KGFB asszisztens (rejtett oldal, nincs a menüben)

Okmány → kiolvasás → ellenőrzés és kérdések (`kgfb.html`) → a bővítmény kitölti az OVB-számolót a választott fokozatig. **A nyilatkozat, az „Elfogadom”, a biztonsági ellenőrzés és a biztosító kiválasztása mindig emberé.** Az „Ajánlatot teszek” gombot a bővítmény kizárólag a 3. fokozatban, a KGFB oldalon adott egyszeri emberi jóváhagyás után, egyszer nyomhatja meg (tulajdonos, 2026-12-31). 1. kör: magánszemély, M1, évfordulós átkötés, tulajdonos = üzembentartó, hitel nélkül; más esetben másolható adatlap.

## Részek
- `kgfb-mezok.js`: az egyetlen mezőkatalógus (felirat, forrás, választék, a számoló pontos felirata, figyelmeztetések). A `bovitmeny/kgfb/mezok.js` bájtra azonos másolat. Módosítás után: `KATALOGUS` szám + a `manifest.json` `version` nő, `tools/kgfb/csomagol.sh`, `?v=`. Más `KATALOGUS` = az oldal frissítést kér, a bővítmény elutasítja a csomagot. A `kgfb-hatter.gs` `KG_MEZOK` listája is ehhez igazodik (teszt őrzi).
- `kgfb.js`: ügyféladat csak a memóriában. `KGFB_HATTER_URL` üres = az okmányok beolvasása nincs bekapcsolva, kézi kitöltés; a link ettől független.
- **Kalkulátor-link: az oldal csak olvassa, megadni a Profilomban lehet** (tulajdonos, 2026-12-31). Saját névjegykártya (`CSKP.en().kartya`) → ha nincs vagy nem olvasható ki belőle (`slugBelole`), a felettesek közzétett linkneve sorban (`users/<saját>.osok`, ha a `felettes`-sel kezdődik, különben csak a `felettes`), az első jó. A gomb új lapon a `profilom.html#kartya` címet nyitja; visszatéréskor csendes `CSKP.frissit()` (5 mp-enként legfeljebb), a beírt adat marad, a linksor magassága minden állapotban ugyanaz.
- **`perf/<PID>/kgfb_link/<e-mail>` = `{ slug, nev, at }`, semmi más:** a felettes profiljából csak ez jön át (tulajdonos döntése, 2026-12-31), a profilját az oldal soha nem kéri le. A `profil.js` írja (kártya mentése, saját szinkron, az admin Munkatársak oldala pótol), és törli (nincs kártya, nem olvasható, inaktív, törölt profil). Egyenként kérhető, listázni csak az admin tudja. **Élesítés után az admin nyissa meg egyszer a Munkatársakat**, különben a link csak akkor jelenik meg, ha a vezető maga is megnyit egy oldalt. A `profil.js` `linknev` = a `slugBelole` mása (teszt veti össze).
- Amíg a `firestore-szabalyok-profil.txt` nincs élesítve, technikailag bármely csapattag átírhatja más kártyáját vagy linknevét, ezért az oldalon **mindig látszania kell a használt linknévnek**, a fejrészben és az indítás előtt is.
- `bovitmeny/kgfb` (1.2.6, `KATALOGUS` 6): MV3, engedély csak `storage` + `alarms`. Az adat `chrome.storage.session`-ben, legfeljebb 30 percig, egyetlen laphoz kötve.
- `apps-script/kgfb-hatter.gs` + `kgfb-projekt/appsscript.json`: önálló projekt („KGFB hatter (Claude)”, `1CI6afo…`, web-alkalmazás `AKfycbzqKG2…`), **telepítve: 10. verzió, 2026-12-31** (mintalapokkal élesben kipróbálva); kód módosítása után új verziót kell bevezetni. A `km_tavaly` a 3. verzióval él; addig az oldal kézi tavalyi állást kér.

## Fokozatok (tulajdonos, 2026-12-31)
| Fokozat | Meddig | Emberé |
|---|---|---|
| 1 Díjszámítás (ez az alap) | díjak + „Később folytatom” | nyilatkozat / átnézés az elején |
| 2 Adatkitöltés | ajánlati adatok + „Később folytatom”, Tovább nincs | biztosító, a mentés „Nyilatkozat” ablaka |
| 3 Végig | Nyilatkozatok, jóváhagyás, „Ajánlatot teszek” egyszer | biztosító, minden nyilatkozat, jóváhagyás, e-mailes kód |

- A választás új ügynél, útváltáskor és indítás után visszaáll az 1-re. Az 1-hez elég a díjszámítás mezői; a 2–3-hoz az ajánlati adatok és az asszisztencia is kötelező (`csomagEllenoriz`).
- **Mentés:** futásonként egyszer (a háttér `egyszer` jelzője a kattintás előtt íródik, újratöltés után sincs második). „Rendben” csak a pontosan „Mentés sikeres” című ablakban. Siker csak a lap jelére mondható ki. Élőben (2026-12-31) mindkét lapon egy kattintás ment, ablak nélkül; egyetlen jele a `.vue-notification-wrapper` üzenet („Mentés sikeres!…” / „Adatok mentése sikertelen!”). Az ablakos ágat más útra megtartottuk. E-mail küldésére nem utalt semmi, ezért az oldal csak „lehet, hogy”-ot ír.
- **Az összesítőt útközben gyűjtjük**, mert a Nyilatkozatok lap a számoló kódja szerint csak a tanácsadót, a „Tarifa azonosító: <azonosító> / <tarifa>” sort és a nyilatkozatokat mutatja. `kitolto.js` `gyujto()`: a Tovább / Megkötöm megnyomásának pillanatában (akár ember, akár a bővítmény nyomja) olvas; biztosító és éves díj a Dijakról (`veglegesites.js` `valasztas()`: a „Választott biztosítások” doboz és a „Kiválasztva” csempe; név a szövegből, kép alt / title, logó fájlnévből; csak évesnek jelölt díj), név, rendszám, cím az ajánlati lapról. A háttér `osszeallit()` rakja össze, a tarifa azonosítójához kötve; Dijakra visszalépve a választás törlődik.
- **Jóváhagyás** csak akkor, ha a cím ÉS a kiírt azonosító is a kiválasztott tarifáé, és a lap semmi mást nem állít. Bármi kétes → kézi befejezés, okkal. Az engedély egyszeri (lap + útvonal + összesítő lenyomata, 5 perc), a `hid.js` rajzolja és fogadja: valódi pipa + valódi kattintás kell, Enter és szkript nem jó. A kattintás **előtt** elhasználódik; hiba, újratöltés, háttér-újraindulás után nincs második nyomás. Fel nem ismert válasznál „nem tudom biztosan”.
- A `KATALOGUS` 6 (1.2.5) miatt minden használónak frissítenie kell a bővítményt.

## Második út: már nálunk lévő szerződés (évfordulós link; tulajdonos, 2026-12-31)
- Az évforduló előtt e-mailben jövő link (`ovb.biztositasbazis.net/app-external/portal#/Azonositas/…`) azonosító kódot kér (magánszemély, egyéni vállalkozó: születési dátum ÉÉÉÉHHNN; cég: adószám első 8 jegye), utána ugyanaz a számoló jön az `ovb.` aldomainen, szinte teljesen előre kitöltve. A szerződés a linkben lévő tanácsadónál marad, a saját kalkulátor-link itt nem számít.
- `evLink` (kgfb-mezok.js) az egyetlen elfogadott alak; a címet a darabokból rakja össze, a beillesztett szöveget soha nem nyitjuk meg. Más alak elutasítva: ha az OVB változtat a linken, itt kell bővíteni, teszttel. Valódi linket, kódot tesztbe, leírásba ne írj.
- A link és a kód csak az oldal és a bővítmény memóriájában él: háttér, tár, konzol, saját címsor, nézettségmérő nem kapja meg. A megnyitott link a böngésző előzményeibe bekerül, mint bármely megnyitott cím.
- `LINK_KELL` = mit kérünk ebben a módban (indításhoz: belföldi és külföldi futás, megszűnés oka, műszaki, mert ezek élőben üresek voltak; ajánlathoz: km-óra; a többi csak ha a számolóban üres). `kgfb.js` `helyez()` ugyanazokat a mezőket teszi át a másik elrendezésbe, így váltáskor semmi nem vész el.
- Bővítmény: `portal.js` a kódot egyszer kéri el (a háttér kiadáskor törli), egyszer írja be, egyszer nyomja meg a Továbbot, csak betűre egyező címnél és pontosan egy mezőnél, gombnál. Hibánál nem próbálja újra; kézi továbblépés után a számolóban folytatja.
- **A lapok nevénél a kis- és nagybetű nem számít.** Az évfordulós úton a cím `#/AlapAdatok/…`, az új ügyfélén `#/Alapadatok`; a számoló útválasztója nem tesz különbséget. Az első élő próba (2026-12-31) ezen állt meg, nem átmeneti címen. Minden útvonal-vizsgálat a `V.utvonal()`-on megy át (a mi írásmódunkat adja), a `location.hash`-t közvetlenül ne hasonlítsd; kivétel a jóváhagyás címe, annak betűre egyeznie kell.
- Ismeretlen vagy üres útvonal csak várakozás, nem vég: `utraVar` 30 mp-ig vár, utána szünet Folytatással, az adat megmarad, ismert lapnál magától folytatja. Az ismeretlen lap nevéből csak egy rövid, csupa betűs szó látszik (`utNev`), token soha. A portál lapján is: eltérő cím vagy több mező esetén vár, aztán kézi folytatás, a kódot eldobja.
- **Link módban a nem üres mezőhöz és jelölőnégyzethez soha nem nyúl**, az eltérést csak felsorolja. Az Alapadatok Tovább gombja előtt kötelező megállás (`ATNEZES`, csak nevek); ezt a `vedelem.js` is kikényszeríti (`atnezve`).
- Élőben megfigyelt (2026-12-31, Opera): a bővítmény működik, a kód beírása és a továbblépés jó, a számoló az Alapadatokon nyílik; az elérhetőség és az évforduló mezői szürkék (letiltott, kitöltött mezőt csak olvasunk, soha nem hiba).
- Nem megfigyelt: mi jön a díjak után ezen az úton; van-e valahol nyilatkozat (ha van, az emberé); pontosan mely szövegmezők üresek; a hibás kód üzenetének alakja.

## Kilométeróra (tulajdonos, 2026-12-31)
- A tavalyi állás a díjértesítőn / kötvényen szokott lenni, de nem mindegyiken (egy 4 oldalas ajánlati példányon nem volt, 2026-12-31); ilyenkor az oldal kiírja, hogy nem találta. A háttér `km_tavaly` néven olvassa ki. **Nem űrlapmező**: nincs a katalógus `MEZOK` listájában, a bővítmény csomagjába és az adatlapra nem kerülhet (teszt őrzi). Ha nincs kiolvasva vagy bizonytalan, kézzel írható.
- „Beteszem a tavalyit” csak kiindulás: a biztosítónak a **mostani, valós** állás megy. Amíg a kettő azonos vagy a mostani kisebb, a mező „Nézd át”, és nem indítható, csak külön pipával (`KMOK`, egy adott számpárra szól). Automatikus növelést, becsült állást ne tegyél bele. Különbség és sáv: `kmAllapot` (kgfb-mezok.js).
- A linkes úton a „Díjértesítő feltöltése” az első lap okmányrészét nyitja; kiolvasás után a kilométerórához tér vissza.
- Betöltéscsík (`#feltcsik`): a feltöltés valós arány (35%-ig), a kiolvasás időbecslés 95% alatt. A kódmező (`kodTiszta`) pontot, szóközt, kötőjelet elfogad.

## Összesítő kártya (tulajdonos, 2026-12-31)
- Kiolvasás vagy régi ügy megnyitása után az Adatok lap tetején kocsisziluett (`KAROK`, saját rajzok, nem márkák) és a fő adatok, élőben követi a szerkesztést. A sorok magassága rögzített, hogy a mezők ne mozduljanak; hiányzó adatnak nincs sora.
- `karosszeria` (háttér): az egyetlen mező, amelyet a modell a típusból megítélhet; ha a típus többféle formában készül, a leggyakoribbat adja (tulajdonos, 2026-12-31: mindig a program döntsön, kézi választó nem kell). **Nem űrlapmező**: a `MEZOK`-ba, a bővítmény csomagjába és az adatlapra nem kerülhet. Ha hiányzik (régebbi ügy, kézi kitöltés), a kgfb.js `TIPP` táblája dönt, ismeretlen típusnál Ferdehátú. A lista a `KAROK` kulcsaival egyezzen.

## A bővítmény önfrissítése (tulajdonos, 2026-12-31: „magától frissüljön”)
- `kgfb-frissito.js`: a felhasználó egyszer kiválasztja a `kgfb-kitolto` mappát (File System Access, a mappa IndexedDB-ben, csak abban a böngészőben). Oldalnyitáskor, ha a `bovitmeny/kgfb-verzio.json` újabb a futó bővítménynél, letölti a fájlokat, SHA-256-tal ellenőrzi, és csak ha mind jó, írja be; utána `ujratolt` üzenet (`hid.js` → `hatter.js` → `chrome.runtime.reload()`), majd oldalfrissítés.
- Nem frissít futó kitöltés, beírt adat vagy másik lapon lévő adat mellett; egy verziót munkamenetenként magától egyszer próbál; régebbire nem cserél.
- **Kiadás:** a manifest verziószámát emelni KELL, különben senkinél nem frissül; utána `csomagol.sh` (ez írja a `kgfb-verzio.json`-t is).
- **Következmény:** ami a `main`-re kerül, az automatikusan minden kolléga gépén futó kód lesz a számolóban. Bővítményt csak lefuttatott tesztekkel tegyél ki.
- A fejlesztői módnak bekapcsolva kell maradnia, különben a böngésző az újraindítás után kikapcsolja a bővítményt. Az 1.2.3 és régebbi még nem tudja magát újraindítani, ott utoljára kézzel kell. Teszt: `tools/kgfb/teszt_frissito.py`.

## Korábbi ügyeid
A listában az ügyfél neve és a rendszám áll (`kgCimke_`, a kiolvasásból; a kézi javítást nem követi). Az ügy `ugy_*` bejegyzésében tároljuk (`n`, `r`), az üggyel együtt törlődik, és csak az ügy feltöltője kapja meg.

## Mit hol keres (tulajdonos szabályai; új szabálynál ide is írd be)
Minden fájlt együtt küldünk, minden mezőt mindegyikben keres; ha az okmányon és a kötvényen is ott van, az okmány az irányadó. Leírások: `KG_MEZOK`, helyettesítés: `SZABALY` (kgfb.js). Az okmányon talált és a kézzel írt érték mindig erősebb a szabálynál, és az oldal kiírja, ha szabályból jött.

| Adat | Hol keresi | Ha nincs meg |
|---|---|---|
| Állampolgárság | okmányok | mindig „magyar” (2026-12-31) |
| Tulajdonszerzés dátuma | kötvény, utána a többi okmány | a forgalmi kiállításának dátuma (`forgalmi_kiallitas`, nem űrlapmező; 2026-12-31) |
| Okmány, jogosítvány, forgalmi száma | az okmány, utána a kötvény (átnézendő) | üres |
| Név, születési adatok, lakcím, telefon, e-mail | okmányok, OVB ügyféladatlap képernyőképe (`portal` hely, ⌘V-vel is; a tanácsadó és mások adata kihagyva), kötvény | üres |
| Éves futás | nem keressük | mindig 7.501–10.000 km itthon és 0–2.500 km külföldön (tulajdonos, 2026-12-31: „5–10 ezer”; ilyen sáv a számolóban nincs, a felsőt vesszük); átírható, a számolóban kitöltöttet nem írja felül |
| Bónusz | kötvény, ajánlat, díjértesítő (`bonusz` + `bonusz_tol`, az utóbbi nem űrlapmező) | a számoló a **most futó** időszakét kéri, nem a következőt (tulajdonos, 2027-01-01). `aktBonusz`: kármentes évenként egy osztály fel (21/2011. NGM r. 4. § (3)), B10 a teteje. Kárnál nem számolunk, kézzel kell |
| Károkozás | soha nem keressük | mindkét úton kötelező kérdés indítás előtt, alapérték nincs |
| Tavalyi kilométeróra-állás | díjértesítő / kötvény | kézzel |

## Szabályok
- Kattintani csak a `vedelem.js` tud: `kattint()` (útvonal + cél + pontos felirat) és három külön, szűk, egyszer használható ajtó: `mentes`, `mentesRendben`, `veglegesit`. A `TILTOTT` mintát és az útvonallistát ne lazítsd, a `kattint()` az „Ajánlatot teszek” gombot soha nem nyomhatja; új kattintáshoz új cél és új teszt kell.
- Nyilatkozathoz, biztonsági ellenőrzéshez, ismeretlen jelölőnégyzethez nem nyúl. Asszisztenciánál a név ÉS az ár egyezzen; árváltozáskor az `ASSZISZTENCIA` listát kell átírni.
- Az ügyfélről szóló kérdésnek nem lehet alapértéke (kivétel a tulajdonos kérésére: állampolgárság, `SZABALY`; éves futás, `alap`) (a teszt a kilenc megengedettet sorolja fel). A válaszgombokon `data-nz="-"` (a nézettségmérő ne lássa), a hibabejelentő itt kikapcsolva (képernyőképet küldene).
- Az új ügyfél útján a számoló címe rögzített, csak a `[a-z0-9.-]` linknév változik.
- Élő számolót, élő hátteret tesztből soha ne hívj.

## Nem megfigyelt részek (első élő próbánál nézd)
A lakás- és cascobiztosítók pontos listája, a kár részletei, mi jön egy asszisztencia-csomag megkötése után. Ezeknél a bővítmény megáll és szól. Nem próbált: az utolsó gomb; a Nyilatkozatok lapon is ugyanaz-e a kiírt tarifa azonosító; a nyilatkozatok sorrendje és a „mindet elfogadom” kapcsoló helye; mi az eredmény szövege (`jel`).

## Élőben megfigyelt (új ügyfél útja, 2026-12-31)
- Az Alapadatok a KGFB-lépés alatt nyílik meg; a Rendszám, Gyártmány csak a „Jármű fajta” kiválasztása után jelenik meg (`lepes()`).
- „Okozott-e kárt?”: a kérdés külön oszlopban, 7–8 szülővel feljebb áll (`fejlec`, `fejlecSzoveg` 10 szint).
- Az évforduló előtt legfeljebb **55 nappal** enged átkötni (`ELORE`, `korai`): az új ügyfél útján az oldal nem indít, a linkesen csak figyelmeztet; a bővítmény a tiltó szövegnél megáll. 30 napon belül csak figyelmeztetés.
- **„Házszám -tól” csak számjegyet fogad, a többit szó nélkül kihagyja (14/3 → 143).** Csak a vezető szám megy be, és mindig megállunk a maradékkal. Általános szabály: ha a visszaolvasott nem az, amit beírtunk, a mezőt kiürítjük (`uresits`).
- „Közterület neve”: a település valódi utcáinak listája, a gépelés nem szűri. „u.”, „krt.”, „út.” csak egyetlen találatnál (`utcanev`).
- **AjanlatAdatok: a mezők megjelennek, 1–2 mp múlva az egész lap eltűnik, és üresen újraépül**, ami addig bekerült, elveszett. Ezért a `hibatlanig` megvárja a nyugvó lapot, a kitöltés végén újra megnézi, megvan-e (`lapMegvan`), és ha kiürült, elölről kezdi. Eltűnt lapon a „nincs hiányzó mező” nem azt jelenti, hogy kész.
- AjanlatAdatok zárolt, kitöltött mezői: „Név”, „Irányítószám”, „Város”, „Rendszám” (az Alapadatokon „Neve”, „Település”); az „Aktuálisan üzemeltett gépjármű rendszáma” szerkeszthető, kitöltött.
- Dijak: „KGFB szerződés kezdete” (zárolt, az évforduló utáni nap), innen jön az összesítő `kezdet` adata. A logó `alt` és `title` üres, a név a fájlnévből (`biztosito/aegon.png` = Alfa, `khb.png` = K&H) és a dobozból („KGFB: Alfa 26 880 Ft/év”) derül ki; a díj évesnek van jelölve. A „Tarifa azonosító: <azonosító> / <tarifa>” második száma a címben lévő, és a Dijaktól az AjanlatAdatokig nem változik.
- A kötelező mezőt semmi nem jelöli, a hiba („A mező kitöltése kötelező!”) csak a Tovább után jelenik meg. Hiba utáni Folytatásnál a bővítmény előbb újra végignézi a lapot (`tovabb()` hamisat ad vissza).
- **„Biztonsági ellenőrzés” ablak** (robotszűrő; élőben az Alapadatok Tovább gombja után jött, 2027-01-01; „Mégse” / „Tovább”, a belső szöveg változik). **Ott mindig az ember kattint, a bővítmény soha**; amíg nyitva van, a `vedelem.js` minden kattintást tilt (`biztonsagi()`). A panel kiírja a teendőt, a várakozások órája áll (`V.ido()`, új várakozásnál is ezt használd, ne a `Date.now()`-t), bezáráskor magától folytatja; Mégse után a szokásos idővel megáll. A jóváhagyás előtt nyitott ablaknál nem nyomunk, utána az ablak se hiba, se eredmény. A munka 30 perce és a jóváhagyás 5 perce valós idő, az nem áll meg.
- Biztosítófüggő mezők: Alfánál Bankszámlaszám, Számlavezető bank neve (kötelező, az ember írja; bankadatot soha nem kérünk, tárolunk, írunk be), kilométeróra nincs. Katalóguson kívüli mezőt csak akkor említünk, ha kötelezőnek jelölt vagy hibás.
- Jobb lent a „Választott biztosítások” doboz és a csevegő van, ezért a panel bal lent áll, és félreáll, ha a számoló gombját takarná.

## Telepítés
1. Új Apps Script-projekt; `kgfb-hatter.gs` és az `appsscript.json` bemásolása. 2. Szkripttulajdonság: `CLAUDE_KULCS` (nem kötelező: `CLAUDE_MODELL`, `NAPI_KERET`). 3. `beallitas()` futtatása egyszer, engedélyek jóváhagyása (mappa + napi törlés). 4. Telepítés webalkalmazásként (futtató: én; hozzáférés: bárki). 5. Az `/exec` cím a `kgfb.js` `KGFB_HATTER_URL` állandójába, `?v=` emelése.

## Tesztek
`node tools/kgfb/teszt_hatter.js` · `python3 tools/kgfb/teszt_bovitmeny.py` (részekre bontva, párhuzamosan; `KGFB_SZAL`, egy rész: `--resz N`; más bővítményváltozat: `KGFB_BOVITMENY`; valódi Chromium + bővítmény, a számoló utánzatán) · `python3 tools/kgfb/teszt_oldal.py` (a `profil.js` linkírását és a `profilom.html#kartya` fókuszát is nézi) · szabály: `tools/profil-szabaly/teszt.mjs`. Képek: `/tmp/kgfb-kepek` (`KGFB_KEPEK`).
