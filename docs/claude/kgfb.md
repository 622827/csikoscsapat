# KGFB asszisztens (rejtett oldal, nincs a menüben)

Okmány → kiolvasás → ellenőrzés és kérdések (`kgfb.html`) → a bővítmény kitölti az OVB-számolót a választott fokozatig. Minden emberi döntés a KGFB oldalon történik, a számolóban nem kell kattintani (tulajdonos, 2027-01-01). **Kivétel a „Biztonsági ellenőrzés” ablak: az mindig emberé.** Az „Ajánlatot teszek” gombot a bővítmény kizárólag a 3. fokozatban, az oldalon adott egyszeri emberi jóváhagyás után, egyszer nyomhatja meg. 1. kör: magánszemély, M1, évfordulós átkötés, tulajdonos = üzembentartó, hitel nélkül; más esetben másolható adatlap.

## Tulajdonosi döntések (2027-01-01), a korábbi ellentétes szabályok helyett
- **Az ügyfél nincs jelen.** Előre hozzájárul a kötéshez, ez az OVB rendszerében van; a tanácsadó vagy az asszisztens viszi végig. Ügyenként egy kötelező pipa, alapérték nélkül: „Az ügyfél hozzájárulása a kötéshez megvan az OVB rendszerében.” Ne írj olyan szöveget, amely az ügyfél jelenlétére utal.
- **Nyilatkozatok:** ember hagyja jóvá az oldalon, ügyenként; a bővítmény betűre pontosan azokat jelöli be. Más vagy új szöveg = kérdés.
- **A végén soha nincs e-mailes kód.** Ha mégis kérne, a bővítmény megáll és szól.
- A kérdések az oldalon jönnek, egy lapról mind egyszerre; a lap bezárható, értesítés jön. A válaszok 30 napig megmaradnak.

## Kérdések az oldalon (1.3.0)
- `kitolto.js` `gondok()` összeszedi a lap összes kérdését → `kerdez()` → háttér (`m.kerdes = { azon, cim, lista }`) → `hid.js` → `kgfb.js` `kerdesRajz()` / `kgfb-kerdes.js`. Vissza: `valaszok` (friss kattintás kell) → `valaszJo()` → számoló lapja → `alk()`, és magától folytatja. Ugyanazt kézzel, a számolóban is el lehet intézni (panel Folytatás), kivéve az átnézést és a nyilatkozatokat.
- Típusok és válaszuk: `eltero` `{marad}`/`{mienk}` · `ertek` `{v}` (`id` = katalógusmező, `opciok` = a számoló listája) · `maradek` `{v: kihagy|ajto|epulet|lepcsohaz}` · `bank` `{v}` · `nyil` `{igen:[], nem:[]}` · `atnez` `{kesz, valt:{id:érték}}` · `assz` `{v:"nem"}`/`{nev, ar}` · `bizt` `{biztosito, dij}` · `kezzel` `{kesz}`; az `ertek` és a `bank` elfogad `{kesz}`-t is (kézzel beírtam / üresen hagyom).
- **Évfordulós úton nem üres mezőt csak erre a mezőre adott kifejezett válasz után írunk át** (`felulir`). A mentett válasz (`valaszok`: `{k, lattuk, v}`) csak akkor él, ha a számolóban ugyanaz áll, mint amikor döntöttél. Az átnézést is csak ugyanazokra a tavalyi értékekre nem kérjük újra (`atnezJel`).
- **Bankadat** (Alfa): az oldalon kérdezzük, csak memórián megy át, beírás után eldobjuk. Tárba, háttérbe, mentett válaszba, mesterséges intelligenciához soha (`BANKOS` is őrzi).
- **Nyilatkozat három állapota** (`nyilLista().kell`): `true` jelölten kötelező, `false` választható, `null` a számoló nem jelöli. Közös jóváhagyással csak a `true` megy, és az sem, ha reklám, profilozás, adattovábbítás (`reklam`); a többinél egyenként igen / nem, alapérték nélkül (`nyilDont`). Ha „nem” után a számoló nem enged tovább, visszakérdezünk (`nemetUjra`; az utolsó lapon új jóváhagyás kell). A „mindet elfogadom” kapcsolót soha nem használjuk.
- A látott induló nyilatkozatok szövegét a bővítmény megjegyzi (`chrome.storage.local` „nyil”), hogy indítás előtt megmutassuk. Amelyikben ügyféladat, e-mail-cím vagy 6+ számjegy van, azt nem (`szemelyes`), azt minden alkalommal megkérdezzük. Az induló jóváhagyás egy indításra szól.
- **Biztosító** (`bizt`): legolcsóbb / megnevezett (tartalékkal) / „mutasd a díjakat, én választok” (alap). `dijak.js` `dont()`: holtverseny, olvashatatlan csempe, hiányzó ajánlat = kérdés. Kiválasztom és Megkötöm csak a név ÉS az éves díj pontos egyezésénél, a doboz visszaolvasása után; közben változó díj = új kérdés.
- **Értesítések** (`chrome.notifications`, `ERT`): kérdés, jóváhagyás, biztonsági ellenőrzés, előre kell hozni a lapot, kész, hiba, lejárat. Név, rendszám, összeg soha nincs bennük; nem szól, ha épp azt a lapot nézed.
- **Bezárás, lejárat:** a munka a bővítményben él, az oldal az `allapot` kéréssel mindent visszakap. 30 perc tétlenség után az adat törlődik, a „Folytatás” a mentett válaszokkal elölről indít. Minden válasz új 30 percet ad.
- **Lezárt ügy:** az utolsó gomb előtt az ügy lenyomata bekerül a `chrome.storage.local` „lezart” listájába, és az ügy a háttérben is lezárul (`ugy_lezar`). Többé nem indítható, bizonytalan eredménynél sem. Csak akkor oldódik fel, ha a bővítmény biztosan nem nyomta meg a gombot (`nem_nyomtam`).
- **Mentés** (`ugy_mentes`, a háttér 11. verziójától): a hozzájárulás pipája után, magától; okmány nélkül is lesz ügy. Csak a feltöltője látja, admin sem. `rev` ütközésnél nem írunk felül. Régebbi háttérnél az oldal kiírja, hogy nem ment, a kitöltés így is megy.
- **Háttérben lévő lap:** a számolót háttérlapon nyitjuk. Ott a böngésző nem ad képkockát (`requestAnimationFrame`), a Vuetify listái és ablakai ki sem nyílnak, a lap időzítői 1 mp-re, 5 perc után percre lassulnak, és a `focus()` / `blur()` nem küld eseményt. Megoldás:
  - `kepkocka.js` (az egyetlen fájl a lap saját környezetében, `world: MAIN`, `document_start`, csak fő keret): jegyzi a várakozó képkockákat, és rejtett lapon a `panel.js` `utem()` ütemére lefuttatja. Csak futó munka alatt, nyitott „Biztonsági ellenőrzés” mellett soha. A `document.hidden` értékéhez ne nyúlj, és mást ide ne tegyél.
  - `V.fokusz()`: a hiányzó fókuszeseményt pótolja; `focus()`, `blur()` közvetlenül ne legyen. `V.alszik()`: a háttérfolyamat mér; új várakozásnál is ezt használd.
  - Tartalék: ha valami mégsem megy rejtve, `elore()` kéri, hogy hozd előre.
  - Valóban rejtett lapon, valódi Vuetify 2-vel bizonyítva (27–29. tesztrész, 5 percnél tovább is). Az éles számolón nem próbált.

## Részek
- `kgfb-mezok.js`: az egyetlen mezőkatalógus (felirat, forrás, választék, a számoló pontos felirata, figyelmeztetések). A `bovitmeny/kgfb/mezok.js` bájtra azonos másolat. Módosítás után: `KATALOGUS` szám + a `manifest.json` `version` nő, `tools/kgfb/csomagol.sh`, `?v=`. Más `KATALOGUS` = az oldal frissítést kér, a bővítmény elutasítja a csomagot. A `kgfb-hatter.gs` `KG_MEZOK` listája is ehhez igazodik (teszt őrzi).
- `kgfb.js` + `kgfb-kerdes.js` (a kérdések kirajzolása): ügyféladat a memóriában és az ügyhöz mentve a háttérben, böngészőtárban soha. `KGFB_HATTER_URL` üres = az okmányok beolvasása nincs bekapcsolva, kézi kitöltés; a link ettől független.
- **Kalkulátor-link: az oldal csak olvassa, megadni a Profilomban lehet** (tulajdonos, 2026-12-31). Saját névjegykártya (`CSKP.en().kartya`) → ha nincs vagy nem olvasható ki belőle (`slugBelole`), a felettesek közzétett linkneve sorban (`users/<saját>.osok`, ha a `felettes`-sel kezdődik, különben csak a `felettes`), az első jó. A gomb új lapon a `profilom.html#kartya` címet nyitja; visszatéréskor csendes `CSKP.frissit()` (5 mp-enként legfeljebb), a beírt adat marad, a linksor magassága minden állapotban ugyanaz.
- **`perf/<PID>/kgfb_link/<e-mail>` = `{ slug, nev, at }`, semmi más:** a felettes profiljából csak ez jön át (tulajdonos döntése, 2026-12-31), a profilját az oldal soha nem kéri le. A `profil.js` írja (kártya mentése, saját szinkron, az admin Munkatársak oldala pótol), és törli (nincs kártya, nem olvasható, inaktív, törölt profil). Egyenként kérhető, listázni csak az admin tudja. **Élesítés után az admin nyissa meg egyszer a Munkatársakat**, különben a link csak akkor jelenik meg, ha a vezető maga is megnyit egy oldalt. A `profil.js` `linknev` = a `slugBelole` mása (teszt veti össze).
- Amíg a `firestore-szabalyok-profil.txt` nincs élesítve, technikailag bármely csapattag átírhatja más kártyáját vagy linknevét, ezért az oldalon **mindig látszania kell a használt linknévnek**, a fejrészben és az indítás előtt is.
- `bovitmeny/kgfb` (1.3.1, `KATALOGUS` 7): MV3, engedély csak `storage` + `alarms` + `notifications`. Az adat `chrome.storage.session`-ben, legfeljebb 30 percig; `storage.local`-ban csak a lezárt ügyek lenyomata és a nyilatkozatok szövege (teszt őrzi).
- `apps-script/kgfb-hatter.gs` + `kgfb-projekt/appsscript.json`: önálló projekt („KGFB hatter (Claude)”, `1CI6afo…`, web-alkalmazás `AKfycbzqKG2…`), **telepítve: 12. verzió, 2027-01-02** (a mentés és a visszatöltés élesben kipróbálva); **a repóban lévő másolat a 12. (új `papir` mező, pontosabb `bonusz_tol`), bevezetésre vár**; kód módosítása után új verziót kell bevezetni. A `km_tavaly` a 3. verzióval él; addig az oldal kézi tavalyi állást kér.

## Fokozatok (tulajdonos, 2026-12-31)
| Fokozat | Meddig | Emberé (az oldalon) |
|---|---|---|
| 1 Díjszámítás (ez az alap) | díjak + „Később folytatom” | induló nyilatkozat / átnézés |
| 2 Adatkitöltés | ajánlati adatok + „Később folytatom”, Tovább nincs | + biztosító szabálya; a mentés „Nyilatkozat” ablaka a számolóban |
| 3 Végig | Nyilatkozatok, jóváhagyás, „Ajánlatot teszek” egyszer | + végső jóváhagyás a nyilatkozatok szövegével |

- A választás új ügynél, útváltáskor és indítás után visszaáll az 1-re. Az 1-hez elég a díjszámítás mezői; a 2–3-hoz az ajánlati adatok és az asszisztencia is kötelező (`csomagEllenoriz`).
- **Mentés:** futásonként egyszer (a háttér `egyszer` jelzője a kattintás előtt íródik, újratöltés után sincs második). „Rendben” csak a pontosan „Mentés sikeres” című ablakban. Siker csak a lap jelére mondható ki. Élőben (2026-12-31) mindkét lapon egy kattintás ment, ablak nélkül; egyetlen jele a `.vue-notification-wrapper` üzenet („Mentés sikeres!…” / „Adatok mentése sikertelen!”). Az ablakos ágat más útra megtartottuk. E-mail küldésére nem utalt semmi, ezért az oldal csak „lehet, hogy”-ot ír.
- **Az összesítőt útközben gyűjtjük**, mert a Nyilatkozatok lap a számoló kódja szerint csak a tanácsadót, a „Tarifa azonosító: <azonosító> / <tarifa>” sort és a nyilatkozatokat mutatja. `kitolto.js` `gyujto()`: a Tovább / Megkötöm megnyomásának pillanatában (akár ember, akár a bővítmény nyomja) olvas; biztosító és éves díj a Dijakról a Dijakról (`dijak.js` `valasztas()`: a „Választott biztosítások” doboz és a „Kiválasztva” csempe; név a szövegből, kép alt / title, logó fájlnévből; csak évesnek jelölt díj), név, rendszám, cím az ajánlati lapról. A háttér `osszeallit()` rakja össze, a tarifa azonosítójához kötve; Dijakra visszalépve a választás törlődik.
- **Jóváhagyás** csak akkor, ha a cím ÉS a kiírt azonosító is a kiválasztott tarifáé, és a lap semmi mást nem állít. Bármi kétes → kézi befejezés, okkal. Az engedély egyszeri (lap + útvonal + összesítő + a nyilatkozatok szövegének lenyomata, 5 perc; lejáratkor magától új kérés megy), a `hid.js` rajzolja és fogadja: valódi pipa + valódi kattintás kell, Enter és szkript nem jó (a `click()` „valódi” change eseményt ad, ezért az érintést nézzük: `ember()`). Jóváhagyás után a bővítmény bejelöli a nyilatkozatokat, és egyszer nyom. A kattintás **előtt** elhasználódik; hiba, újratöltés, háttér-újraindulás után nincs második nyomás. Fel nem ismert válasznál „nem tudom biztosan”.
- A `KATALOGUS` 7 (1.3.0) miatt minden használónak frissítenie kell a bővítményt; új engedély is van (értesítés), a böngésző rákérdezhet.

## Második út: már nálunk lévő szerződés (évfordulós link; tulajdonos, 2026-12-31)
- Az évforduló előtt e-mailben jövő link (`ovb.biztositasbazis.net/app-external/portal#/Azonositas/…`) azonosító kódot kér (magánszemély, egyéni vállalkozó: születési dátum ÉÉÉÉHHNN; cég: adószám első 8 jegye), utána ugyanaz a számoló jön az `ovb.` aldomainen, szinte teljesen előre kitöltve. A szerződés a linkben lévő tanácsadónál marad, a saját kalkulátor-link itt nem számít.
- `evLink` (kgfb-mezok.js) az egyetlen elfogadott alak; a címet a darabokból rakja össze, a beillesztett szöveget soha nem nyitjuk meg. Más alak elutasítva: ha az OVB változtat a linken, itt kell bővíteni, teszttel. Valódi linket, kódot tesztbe, leírásba ne írj.
- A link és a kód az ügyhöz mentve a háttérbe kerül (2027-01-01), különben csak memóriában él: böngészőtár, konzol, saját címsor, nézettségmérő, a kiolvasó modell nem kapja meg. A megnyitott link a böngésző előzményeibe bekerül, mint bármely megnyitott cím.
- `LINK_KELL` = mit kérünk ebben a módban (indításhoz: belföldi és külföldi futás, megszűnés oka, műszaki, mert ezek élőben üresek voltak; ajánlathoz: km-óra; a többi csak ha a számolóban üres). `kgfb.js` `helyez()` ugyanazokat a mezőket teszi át a másik elrendezésbe, így váltáskor semmi nem vész el.
- Bővítmény: `portal.js` a kódot egyszer kéri el (a háttér kiadáskor törli), egyszer írja be, egyszer nyomja meg a Továbbot, csak betűre egyező címnél és pontosan egy mezőnél, gombnál. Hibánál nem próbálja újra; kézi továbblépés után a számolóban folytatja.
- **A lapok nevénél a kis- és nagybetű nem számít.** Az évfordulós úton a cím `#/AlapAdatok/…`, az új ügyfélén `#/Alapadatok`; a számoló útválasztója nem tesz különbséget. Az első élő próba (2026-12-31) ezen állt meg, nem átmeneti címen. Minden útvonal-vizsgálat a `V.utvonal()`-on megy át (a mi írásmódunkat adja), a `location.hash`-t közvetlenül ne hasonlítsd; kivétel a jóváhagyás címe, annak betűre egyeznie kell.
- Ismeretlen vagy üres útvonal csak várakozás, nem vég: `utraVar` 30 mp-ig vár, utána szünet Folytatással, az adat megmarad, ismert lapnál magától folytatja. Az ismeretlen lap nevéből csak egy rövid, csupa betűs szó látszik (`utNev`), token soha. A portál lapján is: eltérő cím vagy több mező esetén vár, aztán kézi folytatás, a kódot eldobja.
- **Link módban a nem üres mezőhöz és jelölőnégyzethez csak kifejezett válasz után nyúl**, az eltérést az oldalon kérdezi. Az Alapadatok Tovább gombja előtt kötelező átnézés az oldalon (`ATNEZES`, `ATNEZ_ID`); ezt a `vedelem.js` is kikényszeríti (`atnezve`).
- Élőben megfigyelt (2026-12-31, Opera): a bővítmény működik, a kód beírása és a továbblépés jó, a számoló az Alapadatokon nyílik; az elérhetőség és az évforduló mezői szürkék (letiltott, kitöltött mezőt csak olvasunk, soha nem hiba).
- Nem megfigyelt: mi jön a díjak után ezen az úton; van-e valahol nyilatkozat; pontosan mely szövegmezők üresek; a hibás kód üzenetének alakja.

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
| Bónusz | kötvény, ajánlat, díjértesítő (`bonusz` + `bonusz_tol`, az utóbbi nem űrlapmező) | a számoló a **most futó** időszakét kéri, nem a következőt (tulajdonos, 2027-01-01). `aktBonusz`: kármentes évenként egy osztály fel (21/2011. NGM r. 4. § (3)), B10 a teteje. Kárnál nem számolunk, kézzel kell. Lásd „Bónusz: melyik időszak” |
| Károkozás | soha nem keressük | mindkét úton kötelező kérdés indítás előtt, alapérték nincs |
| Tavalyi kilométeróra-állás | díjértesítő / kötvény | kézzel |

## Bónusz: melyik időszak (1.3.1, az első élő próba hibája, 2027-01-02)
- A papír fokozata csak az időszakával együtt ér valamit. Ha nincs kiírva (`bonusz_tol`), `bonuszIdoszak` **csak kötvényből és ajánlatból** következtet (`papir`, a háttér 12. verziójától): a szerződés kezdete és a papír évfordulója előtti év; ha mindkettő megvan, egyezniük kell. Az oldal kiírja, miből vette. Díjértesítőnél és ismeretlen iratnál nem következtetünk, mert az a következő időszakét is írhatja.
- Ha nem derül ki, az oldal kérdez („Melyik időszakra szól a papíron lévő B2?”), és válasz nélkül nem indul; az „Átnéztem, jó” ilyenkor nincs. Régi mentett ügynél is. A döntések a mentett válaszokban: `bon|idoszak`, `bon|kezi`, `bon|jo`.
- A papíron álló, már elmúlt évfordulót a következőre gördítjük (`gordit`), láthatóan, átnézendőként. A linkes úton a link évfordulója számít.
- **Ellenőrzés a Dijakon** mentés és biztosítóválasztás előtt (`bonuszNez`): a „Bónusz besorolás évforduló után: X” kármentesen a most futó + 1 (B10-nél B10). Eltérésnél kérdés az oldalon, addig nem lép. Kárnál nem számolunk; ha nincs a lapon, nem akadály. A végső összesítőben is látszik.

## Nyitott ablak a számolóban (1.3.1)
Ablak miatt soha nem adjuk fel: `ablakVar()` megvárja, amíg 1,5 mp-ig nincs nyitva semmi. Asszisztenciát a szokásos lépéssel intéz, betöltésnél vár, ismeretlennél kiírja a címét, értesít, és bezárás után folytatja. A mentés egyszeri engedélyét közvetlenül a kattintás előtt kérjük, és ha a `vedelem.js` mégsem enged nyomni, visszaadjuk (`egyszer_vissza`). A végső lapon a nyitott ablak visszavonja a jóváhagyást, bezárás után új kérés megy.

## Szabályok
- Kattintani csak a `vedelem.js` tud: `kattint()` (útvonal + cél + pontos felirat) és külön, szűk ajtók: `mentes`, `mentesRendben`, `veglegesit` (egyszer), `kivalaszt`, `megkot` (döntésenként egyszer), `pipal`, `vegsoPipal` (csak jóváhagyott szöveg). A `TILTOTT` mintát és az útvonallistát ne lazítsd, a `kattint()` az „Ajánlatot teszek” gombot soha nem nyomhatja; új kattintáshoz új cél és új teszt kell.
- Biztonsági ellenőrzéshez soha, nyilatkozathoz csak jóváhagyott, betűre azonos szövegnél nyúl. Asszisztenciánál a név ÉS az ár egyezzen; árváltozáskor az `ASSZISZTENCIA` listát kell átírni.
- Az ügyfélről szóló kérdésnek nem lehet alapértéke (kivétel a tulajdonos kérésére: állampolgárság, `SZABALY`; éves futás, `alap`) (a teszt a kilenc megengedettet sorolja fel). A válaszgombokon `data-nz="-"` (a nézettségmérő ne lássa), a hibabejelentő itt kikapcsolva (képernyőképet küldene).
- Az új ügyfél útján a számoló címe rögzített, csak a `[a-z0-9.-]` linknév változik.
- Élő számolót, élő hátteret tesztből soha ne hívj.

## Nem megfigyelt részek (első élő próbánál nézd)
A lakás- és cascobiztosítók pontos listája, a kár részletei, mi jön egy asszisztencia-csomag megkötése után. Ezeknél a bővítmény az oldalon kérdez. **Az 1.3.0-ból élőben semmi nincs kipróbálva:** a háttérlap az éles számolón (a házszám mezője elfogadja-e a pótolt fókuszt; a robotszűrőt zavarja-e a képkocka-pótlás), a nyilatkozatok valódi szövege és jelölése, a Kiválasztom / Megkötöm gépi kattintásra, a kár részletmezői, az értesítések macOS-en. Nem próbált: az utolsó gomb; a Nyilatkozatok lapon is ugyanaz-e a kiírt tarifa azonosító; a nyilatkozatok sorrendje és a „mindet elfogadom” kapcsoló helye; mi az eredmény szövege (`jel`).

## Élőben megfigyelt (új ügyfél útja, 2026-12-31)
- Az Alapadatok a KGFB-lépés alatt nyílik meg; a Rendszám, Gyártmány csak a „Jármű fajta” kiválasztása után jelenik meg (`lepes()`).
- „Okozott-e kárt?”: a kérdés külön oszlopban, 7–8 szülővel feljebb áll (`fejlec`, `fejlecSzoveg` 10 szint).
- Az évforduló előtt legfeljebb **55 nappal** enged átkötni (`ELORE`, `korai`): az új ügyfél útján az oldal nem indít, a linkesen csak figyelmeztet; a bővítmény a tiltó szövegnél megáll. 30 napon belül csak figyelmeztetés.
- **„Házszám -tól” csak számjegyet fogad, a többit szó nélkül kihagyja (14/3 → 143).** Csak a vezető szám megy be, a maradékról az oldal kérdez (indítás előtt). Általános szabály: ha a visszaolvasott nem az, amit beírtunk, a mezőt kiürítjük (`uresits`).
- „Közterület neve”: a település valódi utcáinak listája, a gépelés nem szűri. „u.”, „krt.”, „út.” csak egyetlen találatnál (`utcanev`).
- **AjanlatAdatok: a mezők megjelennek, 1–2 mp múlva az egész lap eltűnik, és üresen újraépül**, ami addig bekerült, elveszett. Ezért a `hibatlanig` megvárja a nyugvó lapot, a kitöltés végén újra megnézi, megvan-e (`lapMegvan`), és ha kiürült, elölről kezdi. Eltűnt lapon a „nincs hiányzó mező” nem azt jelenti, hogy kész.
- AjanlatAdatok zárolt, kitöltött mezői: „Név”, „Irányítószám”, „Város”, „Rendszám” (az Alapadatokon „Neve”, „Település”); az „Aktuálisan üzemeltett gépjármű rendszáma” szerkeszthető, kitöltött.
- Dijak: „KGFB szerződés kezdete” (zárolt, az évforduló utáni nap), innen jön az összesítő `kezdet` adata. A logó `alt` és `title` üres, a név a fájlnévből (`biztosito/aegon.png` = Alfa, `khb.png` = K&H) és a dobozból („KGFB: Alfa 26 880 Ft/év”) derül ki; a díj évesnek van jelölve. A „Tarifa azonosító: <azonosító> / <tarifa>” második száma a címben lévő, és a Dijaktól az AjanlatAdatokig nem változik.
- A kötelező mezőt semmi nem jelöli, a hiba („A mező kitöltése kötelező!”) csak a Tovább után jelenik meg. Hiba utáni Folytatásnál a bővítmény előbb újra végignézi a lapot (`tovabb()` hamisat ad vissza).
- **„Biztonsági ellenőrzés” ablak** (robotszűrő, Cloudflare Turnstile; élőben az Alapadatok Tovább gombja után jött, 2027-01-01; „Mégse” / „Tovább”, a belső szöveg változik). **Ott mindig az ember kattint, a bővítmény soha**; amíg nyitva van, a `vedelem.js` minden kattintást tilt (`biztonsagi()`). A panel kiírja a teendőt, a várakozások órája áll (`V.ido()`, új várakozásnál is ezt használd, ne a `Date.now()`-t), bezáráskor magától folytatja; Mégse után a szokásos idővel megáll. A jóváhagyás előtt nyitott ablaknál nem nyomunk, utána az ablak se hiba, se eredmény. A munka 30 perce és a jóváhagyás 5 perce valós idő, az nem áll meg.
- Biztosítófüggő mezők: Alfánál Bankszámlaszám, Számlavezető bank neve (kötelező; lásd „Bankadat”), kilométeróra nincs. Katalóguson kívüli mezőt csak akkor említünk, ha kötelezőnek jelölt vagy hibás.
- Jobb lent a „Választott biztosítások” doboz és a csevegő van, ezért a panel bal lent áll, és félreáll, ha a számoló gombját takarná.

## Telepítés
1. Új Apps Script-projekt; `kgfb-hatter.gs` és az `appsscript.json` bemásolása. 2. Szkripttulajdonság: `CLAUDE_KULCS` (nem kötelező: `CLAUDE_MODELL`, `NAPI_KERET`). 3. `beallitas()` futtatása egyszer, engedélyek jóváhagyása (mappa + napi törlés). 4. Telepítés webalkalmazásként (futtató: én; hozzáférés: bárki). 5. Az `/exec` cím a `kgfb.js` `KGFB_HATTER_URL` állandójába, `?v=` emelése.

## Tesztek
`node tools/kgfb/teszt_hatter.js` · `python3 tools/kgfb/teszt_bovitmeny.py` (részekre bontva, párhuzamosan; `KGFB_SZAL`, egy rész: `--resz N`; más bővítményváltozat: `KGFB_BOVITMENY`; valódi Chromium + bővítmény, a számoló utánzatán; a Playwright minden lapot láthatónak mutat, ezért a rejtett lapot a `rejtett.mjs` nyers Chromiumban próbálja, az npm-ről ideiglenes mappába letöltött Vue 2 + Vuetify 2-vel, `KGFB_VUET`) · `python3 tools/kgfb/teszt_oldal.py` (a `profil.js` linkírását és a `profilom.html#kartya` fókuszát is nézi) · szabály: `tools/profil-szabaly/teszt.mjs`. Képek: `/tmp/kgfb-kepek` (`KGFB_KEPEK`).
