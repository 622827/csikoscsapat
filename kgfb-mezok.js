/* KGFB asszisztens – közös mezőkatalógus. EGY helyen: mit kérdezünk, honnan jön, mi az érvényes érték, és mi a pontos felirata a számoló oldalon.
   Használja a kgfb.html ÉS a böngészőbővítmény (bovitmeny/kgfb/mezok.js = ennek a fájlnak a bájtra azonos másolata; a tools/kgfb/csomagol.sh másolja, teszt őrzi).
   Módosításkor: KATALOGUS szám nő, csomagol.sh lefut, a kgfb.html-ben a ?v= is nő. Személyes adat, valódi linknév ide soha nem kerülhet. */
(function (gyoker, keszit) {
  var K = keszit();
  if (typeof module === "object" && module.exports) module.exports = K; else gyoker.KGFB = K;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var KATALOGUS = 7;
  var CEL_HOST = "https://biztositasbazis.net", CEL_UT = "/ovb-kgfb-casco/";
  /* Évfordulós link (már nálunk lévő szerződés): a portál azonosító lapja, utána ugyanaz a számoló az ovb. aldomainen */
  var LINK_HOST = "https://ovb.biztositasbazis.net", PORTAL_UT = "/app-external/portal";
  var SLUG = /^[a-z0-9][a-z0-9.-]{1,60}$/;

  /* ---------- választéklisták: ertek = amit tárolunk, cimke = amit a tanácsadó lát, cel = pontos felirat (vagy egyértelmű minta) a számolóban ---------- */
  function o(ertek, cimke, cel) { return { ertek: ertek, cimke: cimke || ertek, cel: cel || ertek }; }
  function lista() { return [].slice.call(arguments).map(function (x) { return o(x); }); }
  var IGEN_NEM = lista("Igen", "Nem");
  var KM = lista("0-2.500 km", "2.501-5.000 km", "5.001-7.500 km", "7.501-10.000 km", "10.001-12.500 km", "12.501-15.000 km", "15.001-20.000 km", "20.001-25.000 km", "25.001-30.000 km", "30.001-35.000 km", "35.001-40.000 km", "40.001-45.000 km", "45.001-50.000 km", "50.001 km-től");
  var UZEMANYAG = lista("Benzin", "Benzines Hibrid", "Benzin/Etanol", "Dízelmotoros Hibrid", "Dízelolaj", "Elektromos", "Tisztán gázüzemű (CNG)", "Vegyes (Benzin+Gáz)");
  var BIZTOSITOK = lista("Alfa Vienna Insurance Group Biztosító Zrt.", "Allianz Hungária Biztosító Zrt.", "CIG Pannónia Életbiztosító Nyrt", "Generali Biztosító Zrt.", "Genertel Biztosító Zrt.", "Gránit Biztosító Zrt.", "Groupama Biztosító Zrt.", "K&H Biztosító Zrt.", "Közép-európai Kölcsönös Biztosító Egyesület", "Magyar Posta Biztosító Zrt.", "Signal Iduna Biztosító Zrt.", "UNION Vienna Insurance Group Biztosító Zrt.", "UNIQA Biztosító Zrt.");
  var BONUSZ = lista("B10", "B9", "B8", "B7", "B6", "B5", "B4", "B3", "B2", "B1", "A0", "M1", "M2", "M3", "M4");
  var OKMANY = lista("Személyazonosító igazolvány", "Kártya form. vezetői engedély", "Útlevél");

  var CSOPORTOK = [
    { id: "elozmeny", cim: "Mostani szerződés" }, { id: "jarmu", cim: "Autó" }, { id: "ugyfel", cim: "Ügyfél" }, { id: "cim", cim: "Lakcím" }, { id: "okmany", cim: "Okmányok" }, { id: "kapcsolat", cim: "Elérhetőség" },
    { id: "k_ugylet", cim: "Miről van szó?" }, { id: "k_hasznalat", cim: "Autóhasználat" }, { id: "k_ugyfel", cim: "Az ügyfél helyzete" }, { id: "k_elozmeny", cim: "Biztosítási előzmény" }, { id: "k_ajanlat", cim: "Az ajánlathoz" }
  ];

  /* Mező: id, cs (csoport), cimke, forras (dok = okmányból, kerdes = a tanácsadó válaszol), tipus (szoveg|szam|ev|datum|valaszto|pipa|tel|email),
     kell: "kalk" (már a díjszámításhoz) | "ajanlat" (csak az ajánlathoz) | "" (nem kötelező); alap = látható alapérték; ha(adat) = csak ekkor kell;
     cel: [{ l: lépés B|C|E, c: pontos felirat, mint?: "ev", fejlec?: true (a felirat a mező fölötti vagy melletti cím), alt?: [másik pontos felirat] }]; auto = a számoló is kitöltheti magától. */
  function c(l, felirat, x) { var r = { l: l, c: felirat }; for (var k in (x || {})) r[k] = x[k]; return r; }
  function vanBonusz(b) { return function (a) { return a.bonusz === b; }; }
  function vanJogsi(a) { return a.jogositvany !== "Nem"; }
  function vanGyerek(a) { return a.gyerek24 === "Igen"; }
  var MEZOK = [
    /* ===== okmányokból ===== */
    { id: "evfordulo", cs: "elozmeny", cimke: "Évforduló", forras: "dok", tipus: "datum", kell: "kalk", sugo: "A mostani kötvényen vagy díjértesítőn. Az új szerződés másnap indul.", cel: [c("B", "Mikor esedékes az évforduló?", { fejlec: true })] },
    { id: "biztosito", cs: "elozmeny", cimke: "Mostani biztosító", forras: "dok", tipus: "valaszto", opciok: BIZTOSITOK, kell: "kalk", cel: [c("C", "Aktuális KGFB szerződésének biztosítója")] },
    { id: "kotvenyszam", cs: "elozmeny", cimke: "Kötvényszám", forras: "dok", tipus: "szoveg", minta: /^[0-9A-Za-zÁÉÍÓÖŐÚÜŰ\/ -]{4,30}$/, kell: "kalk", cel: [c("C", "Aktuális KGFB szerződésének kötvényszáma"), c("E", "Aktuális KGFB szerződés kötvényszáma")] },
    { id: "szerzodes_kezdete", cs: "elozmeny", cimke: "Szerződés kezdete", forras: "dok", tipus: "datum", kell: "kalk", cel: [c("C", "Aktuális KGFB szerződésének kezdete", { mint: "ev" }), c("E", "Aktuális KGFB szerződés kezdete")] },
    { id: "bonusz", cs: "elozmeny", cimke: "Bónuszfokozat", forras: "dok", tipus: "valaszto", opciok: BONUSZ, kell: "kalk", sugo: "A most futó időszaké, nem a következőé.", cel: [c("C", "Aktuális KGFB bónusz fokozata")] },

    { id: "rendszam", cs: "jarmu", cimke: "Rendszám", forras: "dok", tipus: "szoveg", minta: /^[A-Z]{3,4}-?\d{3}$|^[A-Z]{2}-?[A-Z]{2}-?\d{3}$|^[A-Z0-9-]{4,10}$/, kell: "kalk", cel: [c("C", "Rendszám")] },
    { id: "gyartmany", cs: "jarmu", cimke: "Gyártmány", forras: "dok", tipus: "szoveg", listas: true, kell: "kalk", sugo: "Forgalmi, D.1", cel: [c("C", "Gyártmány")] },
    { id: "tipus", cs: "jarmu", cimke: "Típus", forras: "dok", tipus: "szoveg", listas: true, kell: "kalk", sugo: "Forgalmi, D.3 (pl. Astra)", cel: [c("C", "Típus")] },
    { id: "hengerurtartalom", cs: "jarmu", cimke: "Hengerűrtartalom (cm³)", forras: "dok", tipus: "szam", min: 0, max: 9999, kell: "kalk", sugo: "Forgalmi, P.1", cel: [c("C", "Hengerűrtartalom")] },
    { id: "teljesitmeny", cs: "jarmu", cimke: "Teljesítmény (kW)", forras: "dok", tipus: "szam", min: 1, max: 1500, kell: "kalk", sugo: "Forgalmi, P.2", cel: [c("C", "Teljesítmény")] },
    { id: "sajat_tomeg", cs: "jarmu", cimke: "Saját tömeg (kg)", forras: "dok", tipus: "szam", min: 300, max: 5000, kell: "kalk", sugo: "Forgalmi, G", cel: [c("C", "Saját tömeg")] },
    { id: "ossztomeg", cs: "jarmu", cimke: "Megengedett össztömeg (kg)", forras: "dok", tipus: "szam", min: 400, max: 7500, kell: "kalk", sugo: "Forgalmi, F.1", cel: [c("C", "Megengedett össztömeg")] },
    { id: "szemelyek", cs: "jarmu", cimke: "Szállítható személyek", forras: "dok", tipus: "szam", min: 1, max: 9, kell: "kalk", sugo: "Forgalmi, S.1", cel: [c("C", "Szállítható személyek száma")] },
    { id: "gyartasi_ev", cs: "jarmu", cimke: "Gyártási év", forras: "dok", tipus: "ev", kell: "kalk", cel: [c("C", "Gyártási év")] },
    { id: "uzemanyag", cs: "jarmu", cimke: "Üzemanyag", forras: "dok", tipus: "valaszto", opciok: UZEMANYAG, kell: "kalk", sugo: "Forgalmi, P.3", cel: [c("C", "Üzemanyag")] },
    { id: "mo_elso", cs: "jarmu", cimke: "Magyarországon helyezték először forgalomba?", forras: "dok", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Mo-n lett először forgalomba helyezve?")] },
    { id: "mo_datum", cs: "jarmu", cimke: "Magyarországi forgalomba helyezés", forras: "dok", tipus: "datum", kell: "kalk", sugo: "Forgalmi, I vagy B", cel: [c("C", "Mo-i forgalombahelyezés dátuma")] },
    { id: "tulajdonszerzes", cs: "jarmu", cimke: "Tulajdonszerzés dátuma", forras: "dok", tipus: "datum", kell: "kalk", cel: [c("C", "Tulajdonszerzés dátuma")] },
    { id: "alvazszam", cs: "jarmu", cimke: "Alvázszám", forras: "dok", tipus: "szoveg", minta: /^[A-Z0-9]{5,20}$/, kell: "ajanlat", sugo: "Forgalmi, E (17 karakter)", cel: [c("E", "Alvázszám")] },
    { id: "forgalmi_szam", cs: "jarmu", cimke: "Forgalmi engedély száma", forras: "dok", tipus: "szoveg", minta: /^[A-Z0-9 ]{5,14}$/, kell: "ajanlat", cel: [c("E", "Forgalmi engedély száma")] },

    { id: "titulus", cs: "ugyfel", cimke: "Titulus (ha van)", forras: "dok", tipus: "szoveg", listas: true, kell: "", cel: [c("C", "Titulus")] },
    { id: "nev", cs: "ugyfel", cimke: "Név", forras: "dok", tipus: "szoveg", minta: /^[^\d<>]{3,80}$/, kell: "kalk", cel: [c("C", "Neve")] },
    { id: "uzembentarto", cs: "ugyfel", cimke: "Az üzembentartó", forras: "dok", tipus: "valaszto", opciok: lista("Férfi", "Nő", "Nem természetes személy"), kell: "kalk", cel: [c("C", "A biztosítás üzembentartója")] },
    { id: "szul_datum", cs: "ugyfel", cimke: "Születési idő", forras: "dok", tipus: "datum", kell: "kalk", cel: [c("C", "Születési ideje")] },
    { id: "szul_nev", cs: "ugyfel", cimke: "Születési név", forras: "dok", tipus: "szoveg", minta: /^[^\d<>]{3,80}$/, kell: "ajanlat", cel: [c("E", "Születési név")] },
    { id: "szul_hely", cs: "ugyfel", cimke: "Születési hely", forras: "dok", tipus: "szoveg", listas: true, kell: "ajanlat", cel: [c("E", "Születés helye")] },
    { id: "szul_orszag", cs: "ugyfel", cimke: "Születési ország", forras: "dok", tipus: "szoveg", listas: true, gyors: ["Magyarország"], kell: "ajanlat", cel: [c("E", "Születési ország")] },
    { id: "anyja", cs: "ugyfel", cimke: "Anyja neve", forras: "dok", tipus: "szoveg", minta: /^[^\d<>]{3,80}$/, kell: "ajanlat", cel: [c("E", "Anyja neve")] },
    { id: "allampolg", cs: "ugyfel", cimke: "Állampolgárság", forras: "dok", tipus: "szoveg", listas: true, gyors: ["magyar"], kell: "ajanlat", cel: [c("E", "Állampolgársága")] },
    { id: "allampolg2", cs: "ugyfel", cimke: "Második állampolgárság (ha van)", forras: "dok", tipus: "szoveg", listas: true, kell: "", cel: [c("E", "Második állampolgársága")] },

    { id: "irsz", cs: "cim", cimke: "Irányítószám", forras: "dok", tipus: "szoveg", minta: /^[1-9]\d{3}$/, szamos: true, kell: "kalk", cel: [c("C", "Irányítószám")] },
    { id: "telepules", cs: "cim", cimke: "Település", forras: "dok", tipus: "szoveg", listas: true, auto: true, kell: "kalk", cel: [c("C", "Település")] },
    { id: "kozterulet", cs: "cim", cimke: "Közterület neve és jellege", forras: "dok", tipus: "szoveg", listas: true, utca: true, kell: "ajanlat", sugo: "Pl. Minta utca", cel: [c("E", "Közterület neve")] },
    { id: "hazszam_tol", cs: "cim", cimke: "Házszám", forras: "dok", tipus: "szoveg", minta: /^[0-9A-Za-z\/.-]{1,10}$/, gepelt: true, csakszam: "Házszám", kell: "ajanlat", cel: [c("E", "Házszám -tól")] },
    { id: "hazszam_ig", cs: "cim", cimke: "Házszám vége (pl. 10–12-nél 12)", forras: "dok", tipus: "szoveg", minta: /^[0-9A-Za-z\/.-]{1,10}$/, gepelt: true, csakszam: "Házszám vége", kell: "", cel: [c("E", "Házszám -ig")] },
    { id: "epulet", cs: "cim", cimke: "Épület", forras: "dok", tipus: "szoveg", kell: "", cel: [c("E", "Épület")] },
    { id: "lepcsohaz", cs: "cim", cimke: "Lépcsőház", forras: "dok", tipus: "szoveg", kell: "", cel: [c("E", "Lépcsőház")] },
    { id: "emelet", cs: "cim", cimke: "Emelet", forras: "dok", tipus: "szoveg", listas: true, kell: "", cel: [c("E", "Emelet")] },
    { id: "ajto", cs: "cim", cimke: "Ajtó", forras: "dok", tipus: "szoveg", kell: "", cel: [c("E", "Ajtó")] },

    { id: "okmany_tipus", cs: "okmany", cimke: "Azonosító okmány", forras: "dok", tipus: "valaszto", opciok: OKMANY, kell: "ajanlat", cel: [c("E", "Azonosító okmány típusa")] },
    { id: "okmany_szam", cs: "okmany", cimke: "Az okmány száma", forras: "dok", tipus: "szoveg", minta: /^[A-Z0-9 ]{5,14}$/, kell: "ajanlat", cel: [c("E", "Azonosító okmány száma")] },
    { id: "jogositvany", cs: "okmany", cimke: "Van jogosítványa?", forras: "dok", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Rendelkezik jogosítvánnyal")] },
    { id: "elso_jogsi", cs: "okmany", cimke: "Első jogosítvány dátuma", forras: "dok", tipus: "datum", kell: "kalk", ha: vanJogsi, sugo: "A kártya hátoldalán a legkorábbi dátum (10. oszlop)", cel: [c("C", "Első jogosítvány megszerzésének a dátuma")] },
    { id: "b_jogsi", cs: "okmany", cimke: "B kategória dátuma", forras: "dok", tipus: "datum", kell: "kalk", ha: vanJogsi, cel: [c("C", "B kategóriás jogosítvány megszerzésének a dátuma")] },
    { id: "jogsi_szam", cs: "okmany", cimke: "Jogosítvány száma", forras: "dok", tipus: "szoveg", minta: /^[A-Z0-9 ]{5,14}$/, kell: "ajanlat", ha: vanJogsi, sugo: "Az előlapon az 5. pont", cel: [c("E", "Jogosítvány száma")] },

    { id: "telefon", cs: "kapcsolat", cimke: "Telefonszám", forras: "dok", tipus: "tel", kell: "kalk", sugo: "9 számjegy a +36 után, pl. 20 123 4567", cel: [c("B", "Telefonszám")] },
    { id: "email", cs: "kapcsolat", cimke: "E-mail-cím", forras: "dok", tipus: "email", kell: "kalk", cel: [c("B", "E-mail"), c("B", "E-mail megerősítés")] },

    /* ===== kérdések ===== alap csak ott van, ahol nem az ügyfélről állítunk valamit */
    { id: "evfordulos", cs: "k_ugylet", cimke: "Évfordulós átkötés?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, alap: "Igen", kell: "kalk", cel: [c("B", "Évfordulós átkötés céljából szeretne KGFB kalkulációt készíteni?", { fejlec: true })] },
    { id: "jarmu_fajta", cs: "k_ugylet", cimke: "Jármű fajtája", forras: "kerdes", tipus: "valaszto", opciok: [o("Személygépkocsi (M1)"), o("Más", "Más jármű")], alap: "Személygépkocsi (M1)", kell: "kalk", cel: [c("C", "Jármű fajta")] },
    { id: "tulaj_uzemben", cs: "k_ugylet", cimke: "Ugyanaz az üzembentartó és a tulajdonos?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Megegyezik az üzembentartó és a tulajdonos?")] },
    { id: "finanszirozott", cs: "k_ugylet", cimke: "Van hitel vagy lízing az autón?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Finanszírozott a jármű?")] },

    { id: "belfoldi_km", cs: "k_hasznalat", cimke: "Évente itthon", forras: "kerdes", tipus: "valaszto", opciok: KM, alap: "7.501-10.000 km", kell: "kalk", cel: [c("C", "Éves belföldi futásteljesítmény")] },
    { id: "kulfoldi_km", cs: "k_hasznalat", cimke: "Évente külföldön", forras: "kerdes", tipus: "valaszto", opciok: KM, alap: "0-2.500 km", kell: "kalk", cel: [c("C", "Éves külföldi futásteljesítmény")] },
    { id: "hasznalat_helye", cs: "k_hasznalat", cimke: "Hol használja?", forras: "kerdes", tipus: "valaszto", opciok: lista("Csak Magyarországon", "30 napnál kevesebbet használja külföldön", "31-60 napot használja külföldön", "61 napot vagy annál többet használja külföldön"), kell: "kalk", cel: [c("C", "Használat helye")] },
    { id: "kulfold_270", cs: "k_hasznalat", cimke: "Külföldön az előző időszak első 270 napjában", forras: "kerdes", tipus: "valaszto", opciok: lista("0-30 nap", "31-60 nap", "több mint 60 nap"), kell: "kalk", cel: [c("C", "Külföldi használat az előző bizt.időszak első 270 napjában")] },
    { id: "munkaba", cs: "k_hasznalat", cimke: "Munkába jár vele?", forras: "kerdes", tipus: "valaszto", kell: "kalk", opciok: [o("Nem"), o("60ig", "Igen, legfeljebb 60 km-re", "Igen, a munkahely legfeljebb 60 km-re van az életvitel szerinti tartózkodási helyétől"), o("60felett", "Igen, 60 km-nél messzebb", /^Igen\b.*60 km-nél messzebb van/), o("60-80", "Igen, 60 és 80 km között", /^Igen\b.*60 km-nél messzebb, de 80 km-nél közelebb/), o("80felett", "Igen, 80 km-nél messzebb", /^Igen\b.*(?:^|[^,] )80 km-nél messzebb/)], cel: [c("C", "Rendszeresen közlekedik munkahelyére a fenti gépjárművel?")] },
    { id: "hasznalat_modja", cs: "k_hasznalat", cimke: "Használat módja", forras: "kerdes", tipus: "valaszto", opciok: [o("Általános / Saját használat"), o("Más", "Más (taxi, bérbeadás…)")], alap: "Általános / Saját használat", kell: "kalk", cel: [c("C", "Használat módja")] },
    { id: "futar", cs: "k_hasznalat", cimke: "Futárkodik vele?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Végez futártevékenységet?")] },
    { id: "vezetok", cs: "k_hasznalat", cimke: "Hányan vezetik?", forras: "kerdes", tipus: "valaszto", opciok: lista("1 fő", "2 fő", "3 fő", "4 fő vagy annál több"), kell: "kalk", cel: [c("C", "Járművet vezető személyek száma")] },
    { id: "legfiatalabb", cs: "k_hasznalat", cimke: "A legfiatalabb vezető születési éve", forras: "kerdes", tipus: "ev", kell: "kalk", cel: [c("C", "Legfiatalabb vezető születési éve")] },
    { id: "gumi", cs: "k_hasznalat", cimke: "Évszaknak megfelelő gumi", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Évszaknak megfelelő gumiabroncs használata")] },
    { id: "jobbkormanyos", cs: "k_hasznalat", cimke: "Jobbkormányos?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, alap: "Nem", kell: "kalk", cel: [c("C", "Jobbkormányos")] },
    { id: "muszaki_180", cs: "k_hasznalat", cimke: "180 napon belül volt műszaki vizsgán?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Utolsó műszaki vizsga időpontja 180 napon belüli?")] },
    { id: "km_megadja", cs: "k_hasznalat", cimke: "Megadja a kilométeróra állását?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Megadja-e kmóra állását a biztosítónak?")] },

    { id: "foglalkozas", cs: "k_ugyfel", cimke: "Foglalkozás", forras: "kerdes", tipus: "valaszto", opciok: lista("Egyéb", "Egyéni vállalkozó", "Kormánytisztviselő", "Közalkalmazott", "Köztisztviselő", "MKB csoport alkalmazott", "Pedagógus", "Repiva tag takarékszövetkezeti alkalmazott", "Ügyvédi kamara tagja", "Vállalkozó max. 10 alkalmazottal", "Őstermelő"), kell: "kalk", cel: [c("C", "Az Ön foglalkozása, tevékenysége")] },
    { id: "nyugdijas", cs: "k_ugyfel", cimke: "Nyugdíjas?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Ön nyugdíjas?")] },
    { id: "hazastars", cs: "k_ugyfel", cimke: "A házastársa közszolgálati dolgozó?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Az Ön házastársa közszolgálati dolgozó?")] },
    { id: "gyerek24", cs: "k_ugyfel", cimke: "Van 24 évnél fiatalabb gyermeke?", forras: "kerdes", tipus: "pipa", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Van 24 évnél fiatalabb gyermeke")] },
    { id: "gyerek_szul", cs: "k_ugyfel", cimke: "Legfiatalabb gyermek születése", forras: "kerdes", tipus: "datum", kell: "kalk", ha: vanGyerek, nincs: "Csak akkor kell, ha van 24 év alatti gyermeke.", cel: [c("C", "Legfiatalabb gyermek születési ideje")] },
    { id: "polgaror", cs: "k_ugyfel", cimke: "Polgárőr ő vagy közeli hozzátartozója?", forras: "kerdes", tipus: "valaszto", opciok: [o("Nem"), o("szerzodo", "Igen, ő maga", "Igen a szerződő polgárőr"), o("hozzatartozo", "Igen, hozzátartozója", "Igen a szerződő közeli hozzátartozója polgárőr")], kell: "kalk", cel: [c("C", "Ön vagy közeli hozzátartozója polgárőr-e?")] },
    { id: "kedvezmeny_egyesulet", cs: "k_ugyfel", cimke: "Jár-e mozgáskorlátozotti kedvezmény?", forras: "kerdes", tipus: "valaszto", opciok: [o("Nem"), o("meosz", "Igen, MEOSZ-tag", "Igen és MEOSZ tag"), o("egyesulet", "Igen, más egyesület tagja", "Igen és tagja valamelyik mozgáskorlátozott egyesületnek")], kell: "kalk", sugo: "Egyes biztosítók egyesületi tagság után díjkedvezményt adnak. Csak a választ rögzítsd.", cel: [c("C", "Ön mozgáskorlátozott?")] },
    { id: "lakasbizt", cs: "k_ugyfel", cimke: "Lakásbiztosítása", forras: "kerdes", tipus: "valaszto", opciok: [o("nincs", "Nincs, vagy nem adja meg", "(Nincs lakásbiztosításom, vagy nem szeretném megadni)")].concat(BIZTOSITOK, [o("egyeb", "Egyéb, nincs a listában", "-Egyéb, a listában nem szereplő-")]), kell: "kalk", cel: [c("C", "Rendelkezik Ön lakásbiztosítási szerződéssel?")] },
    { id: "casco", cs: "k_ugyfel", cimke: "Casco ezen az autón", forras: "kerdes", tipus: "valaszto", opciok: [o("nincs", "Nincs casco", "(Nincs CASCO biztosításom)")].concat(BIZTOSITOK), kell: "kalk", cel: [c("C", "Melyik biztosítónál van casco biztosítása gépjárművére?")] },
    { id: "tovabbi_autok", cs: "k_ugyfel", cimke: "Hány másik gépjárművet tart üzemben?", forras: "kerdes", tipus: "szam", min: 0, max: 99, gyors: ["0", "1", "2"], kell: "kalk", minta_cel: function (v) { return new RegExp("^" + (+v) + " db"); }, cel: [c("C", "Fentin kívül üzemeltetett gépjárművek száma")] },
    { id: "fuvarozas", cs: "k_ugyfel", cimke: "Van nemzetközi fuvarozási engedélye?", forras: "kerdes", tipus: "valaszto", opciok: [o("Igen", "Igen", /^Igen\b/), o("Nem")], kell: "kalk", cel: [c("C", "A szerződőnek van nemzetközi fuvarozási engedélye?")] },

    { id: "kar", cs: "k_elozmeny", cimke: "Okozott kárt?", forras: "kerdes", tipus: "valaszto", opciok: [o("nem", "Nem okozott", "Nem okoztam"), o("regen", "Igen, régebben", /^\d{4} előtt okoztam$/), o("friss", "Igen, az utóbbi években", /^\d{4} vagy utána okoztam$/)], kell: "kalk", utolso: true, sugo: "Ha okozott, a kár részleteit a számolóban kézzel kell megadni.", cel: [c("C", "Okozott-e kárt?", { fejlec: true })] },
    { id: "b10_ev", cs: "k_elozmeny", cimke: "Melyik évben érte el a B10-et?", forras: "kerdes", tipus: "ev", kell: "kalk", ha: vanBonusz("B10"), nincs: "Csak B10-nél kell.", cel: [c("C", "Melyik évben érte el a B10 besorolását?")] },
    { id: "uzembentarto_ota", cs: "k_elozmeny", cimke: "Mióta üzembentartója az autónak? (év)", forras: "kerdes", tipus: "ev", kell: "kalk", cel: [c("C", "Mióta üzembentartója a gépjárműnek")] },
    { id: "folyamatos", cs: "k_elozmeny", cimke: "Mióta van folyamatosan KGFB-je?", forras: "kerdes", tipus: "datum", kell: "kalk", sugo: "Legfeljebb 180 nap megszakítással. Ha nincs ilyen, a mai dátumot add meg.", idosav: true, cel: [c("C", "Folyamatos, max 180 nap megszakítású KGFB szerződés kezdete")] },
    { id: "kilenc_honap", cs: "k_elozmeny", cimke: "Az elmúlt 1 évben legalább 9 hónapig volt KGFB-je?", forras: "kerdes", tipus: "valaszto", opciok: [o("Igen", "Igen", "Rendelkeztem"), o("Nem", "Nem", "Nem rendelkeztem")], kell: "kalk", cel: [c("C", "Az elmúlt 1 évben rendelkezett legalább 9 hónapig KGFB biztosítással?")] },
    { id: "dijnemfizetes", cs: "k_elozmeny", cimke: "Szűnt meg díjnemfizetéssel az elmúlt 1 évben?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, kell: "kalk", cel: [c("C", "Adott gpj-re elmúlt 1 évben szűnt meg KGFB szerződése díjnemfizetéssel?")] },
    { id: "megszunes_oka", cs: "k_elozmeny", cimke: "Hogyan szűnik meg a mostani?", forras: "kerdes", tipus: "valaszto", opciok: lista("Szerződő általi felmondás", "Biztosítói felmondással szűnt meg", "Díjnemfizetéssel szűnt meg", "Érdekmúlás", "Forgalomból kivonás", "Forgalomból kivonás hatóság által", "Közös megegyezéssel szűnt meg"), alap: "Szerződő általi felmondás", kell: "kalk", cel: [c("C", "KGFB előzményszerződés megszűnésének oka")] },

    { id: "megszunes", cs: "k_ajanlat", cimke: "A mostani szerződés vége", forras: "kerdes", tipus: "datum", kell: "ajanlat", szamolt: function (a) { return a.evfordulo || ""; }, sugo: "Évfordulós átkötésnél maga az évforduló.", cel: [c("E", "Aktuális KGFB szerződés megszűnése")] },
    { id: "km_ora", cs: "k_ajanlat", cimke: "Kilométeróra állása", forras: "kerdes", tipus: "szam", min: 0, max: 1999999, kell: "ajanlat", cel: [c("E", "Km óra állása")] },
    { id: "fogyaszto", cs: "k_ajanlat", cimke: "Fogyasztóként köti?", forras: "kerdes", tipus: "valaszto", opciok: IGEN_NEM, alap: "Igen", kell: "ajanlat", sugo: "Magánszemély, nem a szakmája vagy vállalkozása körében.", cel: [c("E", "Fogyasztó?")] },
    { id: "lev_cim", cs: "k_ajanlat", cimke: "A levelezési cím ugyanaz?", forras: "kerdes", tipus: "pipa", opciok: IGEN_NEM, alap: "Igen", kell: "ajanlat", cel: [c("E", "A levelezési cím megegyezik a fenti címmel")] },
    { id: "ajanlat_helye", cs: "k_ajanlat", cimke: "Hol készül az ajánlat? (település)", forras: "kerdes", tipus: "szoveg", listas: true, kell: "ajanlat", cel: [c("E", "Ajánlattétel helye", { alt: ["Ajánlattétel helye (település)"] })] }
  ];
  var TERKEP = {}; MEZOK.forEach(function (m) { TERKEP[m.id] = m; });

  /* Évfordulós link módja: a számoló előre ki van töltve, ezért csak ez kell (kalk = indításhoz, ajanlat = ajánlati laphoz, "" = csak ha ott üres). A többi mezőt ebben a módban nem kérjük és nem adjuk át. */
  var LINK_KELL = { belfoldi_km: "kalk", kulfoldi_km: "kalk", megszunes_oka: "kalk", muszaki_180: "kalk", kar: "kalk", bonusz: "kalk", b10_ev: "kalk", km_ora: "ajanlat" };
  ["gyerek24", "gyerek_szul", "tulajdonszerzes", "fogyaszto", "ajanlat_helye"].concat(MEZOK.filter(function (m) { return m.forras === "dok" && m.cel.some(function (x) { return x.l === "E"; }); }).map(function (m) { return m.id; })).forEach(function (id) { LINK_KELL[id] = ""; });
  /* Az ügyfélről szóló, évente változó tények: link módban a Tovább előtt kötelező átnézni (csak a nevük látszik, az értékük nem) */
  var ATNEZES = ["24 év alatti gyermek", "Okozott kár", "Hányan vezetik", "Legfiatalabb vezető", "Munkába járás", "Éves futás itthon és külföldön", "Lakcím", "Foglalkozás", "Nyugdíjas-e", "Mozgáskorlátozottság", "Polgárőr-e", "Lakásbiztosítás", "Casco", "További gépjárművek"];

  /* Gépjármű-asszisztencia (MAPFRE) a számoló felugró ablakában: név és ár betűre egyezzen, különben a bővítmény megáll. */
  /* Az átnézés sorai: melyik mezőket mutatjuk együtt (a sorrend az ATNEZES-é) */
  var ATNEZ_ID = [["gyerek24", "gyerek_szul"], ["kar"], ["vezetok"], ["legfiatalabb"], ["munkaba"], ["belfoldi_km", "kulfoldi_km"], ["irsz", "telepules"], ["foglalkozas"], ["nyugdijas"], ["kedvezmeny_egyesulet"], ["polgaror"], ["lakasbizt"], ["casco"], ["tovabbi_autok"]];
  var ASSZISZTENCIA = [
    { id: "nem", nev: "Nem kér asszisztenciát", ar: 0, leiras: "Az ablakban a „Nem kötöm meg” gomb." },
    { id: "regionalis", nev: "Regionális", cel: "Regionális csomag", ar: 12990, leiras: "Csak belföldre." },
    { id: "premium", nev: "Prémium", cel: "Prémium csomag", ar: 16990, leiras: "A részleteket a MAPFRE tájékoztatójában nézd meg." },
    { id: "premium_plusz", nev: "Prémium Plusz", cel: "Prémium Plusz csomag", ar: 19990, leiras: "Hosszabb belföldi utakra, alkalmankénti külföldre, magasabb térítéssel." }
  ];

  /* ---------- érték-segédek ---------- */
  function szoveg(v) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f\u00a0\u200b-\u200f\u202a-\u202e]+/g, " ").replace(/ {2,}/g, " ").trim(); }
  function ketto(n) { return ("0" + n).slice(-2); }
  function isoDatum(v) {   // ÉÉÉÉ-HH-NN; elfogad pontosat, kötőjelest, egybeírtat; hibásnál üres
    var m = /^(\d{4})[-.\/ ]*(\d{1,2})[-.\/ ]+(\d{1,2})\.?$/.exec(szoveg(v)) || /^(\d{4})(\d{2})(\d{2})$/.exec(szoveg(v)); if (!m) return "";
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && +m[1] >= 1900 && +m[1] <= 2100 ? m[1] + "-" + ketto(+m[2]) + "-" + ketto(+m[3]) : "";
  }
  function pontos(iso) { return iso ? iso.replace(/-/g, ".") + "." : ""; }
  function napok(tol, ig) { return Math.round((Date.parse(ig + "T00:00:00Z") - Date.parse(tol + "T00:00:00Z")) / 864e5); }
  function napPlusz(iso, n) { return new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
  function mai() { var d = new Date(); return d.getFullYear() + "-" + ketto(d.getMonth() + 1) + "-" + ketto(d.getDate()); }
  function tel(v) { var s = String(v == null ? "" : v).replace(/\D/g, ""); if (s.length > 9 && /^0?036/.test(s)) s = s.replace(/^0?036/, ""); else if (s.length === 11 && /^(36|06)/.test(s)) s = s.slice(2); return s; }
  var NAGYBETUS = { rendszam: 1, alvazszam: 1, forgalmi_szam: 1, okmany_szam: 1, jogsi_szam: 1 };

  /* Kanonikus alak (ugyanazt adja az oldalon, a hídban és a kitöltőben) */
  function normal(id, v) {
    var m = TERKEP[id], s = szoveg(v); if (!m || !s) return "";
    if (m.tipus === "datum") return isoDatum(s) || s;
    if (m.tipus === "tel") return tel(s) || s;
    if (m.tipus === "email") return s.toLowerCase();
    if (m.tipus === "szam") { var n = s.replace(/[\s.](?=\d{3}(\D|$))/g, "").replace(/\s*(cm3|cm³|ccm|kw|kg|km|db|fő)$/i, ""); return /^\d+$/.test(n) ? String(+n) : s; }
    if (NAGYBETUS[id]) { s = s.toUpperCase(); if (id !== "rendszam") s = s.replace(/[\s-]/g, ""); }
    return s;
  }
  /* "" = jó, különben magyar hibaüzenet */
  function hiba(id, v) {
    var m = TERKEP[id], s = v == null ? "" : String(v); if (!m) return "Ismeretlen mező."; if (!s) return "";
    if (s.length > 120) return "Túl hosszú.";
    if (/[<>\u0000-\u001f]/.test(s)) return "Nem megengedett karakter.";
    if (m.tipus === "valaszto" || m.tipus === "pipa") return m.opciok.some(function (x) { return x.ertek === s; }) ? "" : "Válassz a listából.";
    if (m.tipus === "datum") return /^\d{4}-\d\d-\d\d$/.test(s) && isoDatum(s) === s ? "" : "Dátumot adj meg, pl. 2027.02.20.";
    if (m.tipus === "ev") return /^(19|20)\d\d$/.test(s) ? "" : "Évszámot adj meg, pl. 2015.";
    if (m.tipus === "szam") return !/^\d+$/.test(s) ? "Csak számot írj." : (m.min != null && +s < m.min) || (m.max != null && +s > m.max) ? "Szokatlan érték (" + m.min + "–" + m.max + " lehet)." : "";
    if (m.tipus === "tel") return /^[1-9]\d{8}$/.test(s) ? "" : "9 számjegy kell a +36 után.";
    if (m.tipus === "email") return /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(s) ? "" : "Ez nem tűnik e-mail-címnek.";
    if (m.minta && !m.minta.test(s)) return "Ellenőrizd: szokatlan alak.";
    return "";
  }
  function kell(m, adat) { return !m.ha || m.ha(adat || {}); }
  function szint_(m, mod) { return mod === "link" ? LINK_KELL[m.id] || "" : m.kell; }
  function hianyzo(adat, szint, mod) { return MEZOK.filter(function (m) { var s = szint_(m, mod); return s && (!szint || s === szint) && kell(m, adat) && (!adat[m.id] || hiba(m.id, adat[m.id])); }).map(function (m) { return m.id; }); }

  /* Az első kör csak ezt tudja: magánszemély, személyautó, évfordulós átkötés, tulajdonos = üzembentartó, hitel nélkül. Vissza: az okok listája. */
  function nemTamogatott(a) {
    var r = [];
    if (a.evfordulos === "Nem") r.push("nem évfordulós átkötés");
    if (a.jarmu_fajta && a.jarmu_fajta !== "Személygépkocsi (M1)") r.push("nem személyautó");
    if (a.uzembentarto === "Nem természetes személy") r.push("nem magánszemély az üzembentartó");
    if (a.tulaj_uzemben === "Nem") r.push("a tulajdonos és az üzembentartó nem ugyanaz");
    if (a.finanszirozott === "Igen") r.push("hitel vagy lízing van az autón");
    if (a.hasznalat_modja && a.hasznalat_modja !== "Általános / Saját használat") r.push("nem saját használat");
    return r;
  }

  /* Kilométeróra: a mostani állás a tavalyihoz (díjértesítő, kötvény) képest. A tavalyi csak viszonyítás: nem űrlapmező, a bővítménynek nem adjuk át, értéket nem találunk ki belőle.
     jel: "" (nincs mit összevetni) | "azonos" | "kisebb" | "jo"; kul = különbség km-ben; savon = igaz, ha a különbség nyilvánvalóan nem illik a megadott éves futáshoz */
  var KM_MAX = 1500000;
  function kmJo(v) { return /^\d{1,7}$/.test(v || "") && +v <= KM_MAX; }
  function kmSav(v) { var m = /^([\d.]+)(?:-([\d.]+))? km/.exec(v || ""); return m ? [+m[1].replace(/\./g, ""), m[2] ? +m[2].replace(/\./g, "") : Infinity] : null; }
  function kmAllapot(most, tavalyi, belfold, kulfold) {
    if (!/^\d+$/.test(most || "") || !kmJo(tavalyi)) return { jel: "", kul: 0, savon: false };
    var kul = +most - +tavalyi, b = kmSav(belfold), k = kmSav(kulfold) || [0, 0], r = { jel: kul === 0 ? "azonos" : kul < 0 ? "kisebb" : "jo", kul: kul, savon: false };
    if (kul > 0 && b) r.savon = kul > (b[1] + k[1]) * 1.5 + 2000 || kul < (b[0] + k[0]) * 0.5;   // a két leolvasás nem pontosan egy évre van egymástól, ezért tág a tűrés
    return r;
  }

  function azonos(a, b) { function n(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dr|ifj|id|ozv|prof)\b\.?/g, "").replace(/[^a-z0-9]/g, ""); } return n(a) === n(b); }
  /* Figyelmeztetések. k = az okmányokról külön kiolvasott, csak összevetésre használt értékek. szint: "tilt" (nem indítható) | "stop" (külön jóvá kell hagyni) | "figyelem" */
  var ELORE = 55;   // a számoló ennyi nappal az évforduló előtt enged először átkötni (élőben megfigyelt, 2026-12-31)
  /* A most futó időszak fokozata a papíron álló fokozatból. fok: a papíré, tol: annak az időszaknak a kezdete, evf: a következő évforduló.
     21/2011. NGM rendelet 4. § (3): kármentes, legalább 270 napig fedezett időszak után egy osztály emelkedés, B10 a teteje. Kárnál nem számolunk (azt az oldal kérdezi). Vissza: { evek, fok, kezdet } vagy null, ha nem dönthető el. */
  function aktBonusz(fok, tol, evf, ma) {
    var sor = BONUSZ.map(function (o) { return o.ertek; }).reverse(), i = sor.indexOf(fok); if (i < 0 || !isoDatum(tol) || !isoDatum(evf)) return null; var hatra = napok(ma || mai(), evf); if (hatra < -1 || hatra > 366) return null;
    var kov = napPlusz(evf, 1), k = isoDatum((+kov.slice(0, 4) - 1) + kov.slice(4)) || napPlusz(kov, -365), ev = napok(tol, k) / 365.25, n = Math.round(ev); if (n < 0 || n > 30 || Math.abs(ev - n) > 0.06) return null;
    return { evek: n, fok: sor[Math.min(sor.length - 1, i + n)], kezdet: k };
  }
  /* Dátum n évvel arrébb (február 29. → 28.) */
  function evvel(iso, n) { var y = +iso.slice(0, 4) + n; return isoDatum(y + iso.slice(4)) || isoDatum(y + "-02-28"); }
  /* A papíron álló, már elmúlt évfordulóból a következő jövőbeli. Jövőbelit nem módosít. */
  function gordit(evf, ma) { ma = ma || mai(); var i = 0; if (!isoDatum(evf)) return ""; while (i < 60 && evvel(evf, i) < ma) i++; return evvel(evf, i); }
  /* Melyik időszakra szól a papíron lévő fokozat, ha a papír nem írja ki. p: { tol, papir, kezdet, evf } (a kiolvasott, nyers adatok).
     Kötvénynél, ajánlatnál a kockázatviselés kezdete, illetve a papír évfordulója előtti év első napja; ha mindkettő megvan, egyezniük kell. Díjértesítő a következő időszakét is írhatja: ott és ismeretlen iratnál nem következtetünk. Vissza: { tol, hon } vagy null */
  function bonuszIdoszak(p) {
    var t = isoDatum(p.tol), a = isoDatum(p.kezdet), b = isoDatum(p.evf); if (t) return { tol: t, hon: "" }; if (p.papir !== "Kötvény" && p.papir !== "Ajánlat") return null; b = b && napPlusz(evvel(b, -1), 1);
    if (a && b) return Math.abs(napok(a, b)) <= 1 ? { tol: a, hon: "a szerződés kezdetéből és az évfordulóból" } : null; return a ? { tol: a, hon: "a szerződés kezdetéből" } : b ? { tol: b, hon: "a papíron lévő évfordulóból" } : null;
  }
  /* eggyel feljebb: amit kármentes időszak után az évforduló után kell látni */
  function kovBonusz(fok) { var sor = BONUSZ.map(function (o) { return o.ertek; }).reverse(), i = sor.indexOf(fok); return i < 0 ? "" : sor[Math.min(sor.length - 1, i + 1)]; }
  function korai(evf, ma) { return evf && napok(ma || mai(), evf) > ELORE ? napPlusz(evf, -ELORE) : ""; }   // az első lehetséges nap, vagy "" ha már lehet
  function ellenoriz(a, k, ma) {
    var r = []; k = k || {}; ma = ma || mai();
    function add(szint, szov, ids) { r.push({ szint: szint, szoveg: szov, mezok: ids || [] }); }
    function jo(id) { return a[id] && !hiba(id, a[id]); }
    if (jo("evfordulo")) {
      var n = napok(ma, a.evfordulo);
      if (n < 0) add("stop", "Az évforduló már elmúlt. Nézd meg, jó-e az év.", ["evfordulo"]);
      else if (n < 30) add("figyelem", "Az évfordulóig csak " + n + " nap van. A számoló szerint a felmondásnak legalább 30 nappal előtte be kell érnie a biztosítóhoz.", ["evfordulo"]);
      else if (n > ELORE) add("tilt", "Az évfordulóig " + n + " nap van. A számoló csak az utolsó " + ELORE + " napban enged átkötni, legkorábban: " + pontos(korai(a.evfordulo, ma)) + (n > 366 ? " Nézd meg, jó-e az év." : ""), ["evfordulo"]);
      else if (n < 45) add("figyelem", "Az évfordulóig " + n + " nap van. A felmondásnak " + pontos(napPlusz(a.evfordulo, -30)) + " napjáig be kell érnie a mostani biztosítóhoz.", ["evfordulo"]);
    }
    if (k.rendszam_forgalmi && k.rendszam_kotveny && !azonos(k.rendszam_forgalmi, k.rendszam_kotveny)) add("figyelem", "A rendszám más a forgalmin és a kötvényen.", ["rendszam"]);
    [["nev_szemelyi", "a személyin"], ["nev_forgalmi", "a forgalmin"], ["nev_jogositvany", "a jogosítványon"]].forEach(function (x) { if (k[x[0]] && a.nev && !azonos(k[x[0]], a.nev)) add("figyelem", "A név más " + x[1] + ", mint itt.", ["nev"]); });
    if (k.nev_szerzodo && (k.nev_forgalmi || a.nev) && !azonos(k.nev_szerzodo, k.nev_forgalmi || a.nev)) add("figyelem", "A kötvény szerződője és az üzembentartó neve nem egyezik.", ["nev"]);
    if (a.alvazszam && (a.alvazszam.length !== 17 || /[IOQ]/.test(a.alvazszam))) add("figyelem", a.alvazszam.length !== 17 ? "Az alvázszám " + a.alvazszam.length + " karakter, általában 17." : "Az alvázszámban nem szokott I, O vagy Q betű lenni.", ["alvazszam"]);
    if (jo("gyerek_szul") && a.gyerek24 === "Igen" && a.gyerek_szul <= (+ma.slice(0, 4) - 24) + ma.slice(4)) add("figyelem", "A legfiatalabb gyermek a megadott dátum szerint már elmúlt 24 éves.", ["gyerek_szul"]);
    ["szul_datum", "gyerek_szul", "elso_jogsi", "b_jogsi", "mo_datum", "tulajdonszerzes", "szerzodes_kezdete", "folyamatos"].forEach(function (id) { if (jo(id) && a[id] > ma) add("figyelem", TERKEP[id].cimke + ": jövőbeli dátum.", [id]); });
    ["gyartasi_ev", "b10_ev", "uzembentarto_ota", "legfiatalabb"].forEach(function (id) { if (jo(id) && +a[id] > +ma.slice(0, 4)) add("figyelem", TERKEP[id].cimke + ": jövőbeli év.", [id]); });
    if (jo("szul_datum") && jo("elso_jogsi") && napok(a.szul_datum, a.elso_jogsi) < 16 * 365) add("figyelem", "Az első jogosítvány dátuma nem illik a születési időhöz.", ["elso_jogsi", "szul_datum"]);
    if (jo("elso_jogsi") && jo("b_jogsi") && a.b_jogsi < a.elso_jogsi) add("figyelem", "A B kategória dátuma korábbi, mint az első jogosítványé.", ["b_jogsi", "elso_jogsi"]);
    if (jo("gyartasi_ev") && jo("mo_datum") && +a.gyartasi_ev > +a.mo_datum.slice(0, 4)) add("figyelem", "A gyártási év későbbi, mint a forgalomba helyezés.", ["gyartasi_ev", "mo_datum"]);
    if (jo("tulajdonszerzes") && jo("gyartasi_ev") && +a.tulajdonszerzes.slice(0, 4) < +a.gyartasi_ev - 1) add("figyelem", "A tulajdonszerzés korábbi, mint a gyártási év.", ["tulajdonszerzes"]);
    if (jo("sajat_tomeg") && jo("ossztomeg") && +a.sajat_tomeg >= +a.ossztomeg) add("figyelem", "A saját tömeg nem lehet nagyobb az össztömegnél.", ["sajat_tomeg", "ossztomeg"]);
    if (jo("szerzodes_kezdete") && jo("evfordulo") && a.szerzodes_kezdete >= a.evfordulo) add("figyelem", "A szerződés kezdete nem előzi meg az évfordulót.", ["szerzodes_kezdete"]);
    if (a.kulfoldi_km && a.kulfoldi_km !== KM[0].ertek && a.hasznalat_helye === "Csak Magyarországon") add("figyelem", "Külföldi kilométert adtál meg, de csak magyarországi használatot.", ["kulfoldi_km", "hasznalat_helye"]);
    if (a.kar && a.kar !== "nem") add("figyelem", "Okozott kárnál a számoló részleteket is kérhet. Kitöltés közben itt kérdezem meg.", ["kar"]);
    return r;
  }

  /* Kitöltési terv: a lapon keresett feliratok és a beírandó értékek. illik(szöveg) dönti el, hogy egy listaelem a keresett-e. */
  function utcanev(s) { return kisbetu(s).replace(/(\s)u\.?$/, "$1utca").replace(/(\s)krt\.?$/, "$1körút").replace(/(\s)út\.$/, "$1út"); }   // Minta u. = Minta utca
  function kisbetu(s) { return szoveg(s).toLowerCase(); }
  function terv(adat) {
    var t = [];
    MEZOK.forEach(function (m) {
      var v = adat[m.id]; if (!kell(m, adat)) return;
      m.cel.forEach(function (x) {
        var e = { id: m.id, lepes: x.l, cel: x.c, fejlec: !!x.fejlec, tipus: m.tipus, kotelezo: !!m.kell, ures: !v, alt: x.alt || [], utca: !!m.utca, nev: m.csakszam || "", maradek: "", auto: !!m.auto, gepelt: !!m.gepelt, utolso: !!m.utolso, ertek: "", mutat: "" };
        if (v) {
          if (m.tipus === "valaszto") { var op = m.opciok.filter(function (q) { return q.ertek === v; })[0]; if (!op) return; e.opcio = op.cel; e.ertek = typeof op.cel === "string" ? op.cel : ""; e.mutat = e.ertek || op.cimke; }
          else if (m.tipus === "pipa") { e.pipa = v === "Igen"; e.mutat = v; }
          else if (m.idosav) { e.sav = v.slice(5) === "01-01" ? +v.slice(0, 4) - 1 : +v.slice(0, 4); e.ertek = pontos(v); e.mutat = pontos(v) + " (a(z) " + e.sav + ".01.02. kezdetű sáv)"; }
          else if (x.mint === "ev") { e.ertek = v.slice(0, 4); e.mutat = e.ertek; }
          else if (m.tipus === "datum") { e.ertek = pontos(v); e.mutat = e.ertek; }
          else if (m.csakszam) { var hz = /^(\d*)(.*)$/.exec(v); e.ertek = hz[1]; e.maradek = hz[2]; e.mutat = v; if (!hz[1]) e.ures = true; }   // a számoló csak számjegyet fogad, a többit szó nélkül kihagyja: 14/3-ból 143 lenne
          else { e.ertek = v; e.mutat = v; if (m.minta_cel) e.opcio = m.minta_cel(v); }
        }
        t.push(e);
      });
    });
    return t;
  }
  /* A listaelemek közül a keresett indexe; -1 = nincs, -2 = nem egyértelmű */
  function valaszt(e, szovegek) {
    var s = szovegek.map(szoveg), jo;
    function idx(f) { jo = []; s.forEach(function (x, i) { if (f(x)) jo.push(i); }); return jo.length === 1 ? jo[0] : jo.length ? -2 : -1; }
    if (e.sav) {
      var i = idx(function (x) { return x.indexOf(e.sav + ".01.02") === 0; }); if (i !== -1) return i;
      return idx(function (x) { var m = /^(\d{4})\.01\.02\.? utáni/.exec(x); return !!m && +m[1] <= e.sav; });
    }
    if (e.opcio instanceof RegExp) return idx(function (x) { return e.opcio.test(x); });
    var c1 = e.opcio || e.ertek, r = idx(function (x) { return x === c1; });
    if (r !== -1 || e.opcio) return r;
    r = idx(function (x) { return kisbetu(x) === kisbetu(c1); }); if (r !== -1) return r;
    r = idx(function (x) { return kisbetu(x.replace(/\s*\([^()]*\)$/, "")) === kisbetu(c1); });   // "Opel" → "Opel (D)"
    return r === -1 && e.utca ? idx(function (x) { return utcanev(x) === utcanev(c1); }) : r;
  }

  /* A névjegy vagy a számoló címéből (vagy magából a névből) a linknév; hibásnál üres */
  function slugBelole(v) {
    var s = szoveg(v).toLowerCase(), m;
    if (s.length > 300) return "";
    if ((m = /^(?:https?:\/\/)?me\.ovb\.hu\/([^\/?#]+)\/?(?:[?#].*)?$/.exec(s))) s = m[1];
    else if ((m = /^(?:https?:\/\/)?biztositasbazis\.net\/ovb-kgfb-casco\/start\/?\?(?:[^#]*&)?name=([^&#]+)(?:[&#].*)?$/.exec(s))) s = m[1];
    return SLUG.test(s) ? s : "";
  }
  function celCim(slug) { return SLUG.test(slug || "") ? CEL_HOST + CEL_UT + "start?name=" + encodeURIComponent(slug) : ""; }

  /* Évfordulós link: csak ez az egy alak jó. A címet a darabokból ÚJRA összerakjuk, a beillesztett szöveget soha nem nyitjuk meg.
     Vissza: { cim, evfordulo, tanacsado } vagy null */
  function evLink(v) {
    var s = typeof v === "string" ? v.trim() : ""; if (!s || s.length > 300) return null;
    var m = /^https:\/\/ovb\.biztositasbazis\.net\/app-external\/portal#\/Azonositas\/(\d{1,12})\/([0-9a-f]{32,128})\/OVB_TARIFA_INDITAS\/(\d)\/(\d{6})\/(\d{1,16})\/(\d{4}-\d{2}-\d{2})$/.exec(s);
    if (!m || isoDatum(m[6]) !== m[6]) return null;
    return { cim: LINK_HOST + PORTAL_UT + "#/Azonositas/" + m[1] + "/" + m[2] + "/OVB_TARIFA_INDITAS/" + m[3] + "/" + m[4] + "/" + m[5] + "/" + m[6], evfordulo: m[6], tanacsado: m[4] };
  }
  /* Azonosító kód: magánszemélynél a születési dátum (ÉÉÉÉHHNN), cégnél az adószám első 8 jegye. "" = jó */
  function kodHiba(kod, fajta, ma) {
    if (!/^\d{8}$/.test(kod || "")) return "8 számjegy kell.";
    if (fajta === "ceg") return ""; var d = isoDatum(kod);
    return !d || d > (ma || mai()) ? "Ez nem érvényes születési dátum (ÉÉÉÉHHNN)." : "";
  }

  /* Meddig vigye a bővítmény (tulajdonos, 2026-12-31). 1 = díjak + mentés, 2 = adatkitöltés + mentés, 3 = végig: az „Ajánlatot teszek” is, de csak a csikoscsapat.hu-n adott egyszeri jóváhagyás után */
  var FOKOZATOK = [1, 2, 3];
  function fokozatKell(m, fokozat) { return fokozat > 1 || m.cel.some(function (x) { return x.l !== "E"; }); }   // az 1. fokozat az ajánlati lapig el sem jut

  /* Melyik biztosító (tulajdonos, 2027-01-01): legolcsóbb | megnevezett, tartalékkal | mutasd a díjakat, én választok */
  var BIZT_SZABALY = ["legolcsobb", "nev", "kerdez"];
  function biztTiszta(b) {
    if (!b || typeof b !== "object" || BIZT_SZABALY.indexOf(b.szabaly) < 0) return null; if (b.szabaly !== "nev") return { szabaly: b.szabaly };
    return TERKEP.biztosito.opciok.some(function (o) { return o.ertek === b.nev; }) && (b.potlek === "legolcsobb" || b.potlek === "kerdez") ? { szabaly: "nev", nev: b.nev, potlek: b.potlek } : null;
  }
  function szovegJo(s, n) { return typeof s === "string" && s.length > 0 && s.length <= n && !/[\u0000-\u001f]/.test(s); }
  /* Az oldalon adott válaszok: k = "lépés|felirat", lattuk = mi állt akkor a számolóban, v = a mi értékünk ("" = marad, ami ott van). Más látott értékre a régi válasz nem érvényes. Bankadat soha nem lehet benne. */
  var BANKOS = /banksz[áa]mla|sz[áa]mlavezet|sz[áa]mlatulajdonos|(^|\D)\d{8}[- ]?\d{8}/i;
  function valaszokTiszta(l) {
    if (l == null) return []; if (!Array.isArray(l) || l.length > 120) return null; var jo = true;
    l = l.map(function (x) { if (!x || !szovegJo(x.k, 200) || typeof x.lattuk !== "string" || typeof x.v !== "string" || x.lattuk.length > 200 || x.v.length > 200 || /[<>\u0000-\u001f]/.test(x.k + x.v) || BANKOS.test(x.k + "|" + x.lattuk + "|" + x.v)) { jo = false; return null; } return { k: x.k, lattuk: x.lattuk, v: x.v }; });
    return jo ? l : null;
  }
  function szovegekTiszta(l) { if (l == null) return []; return Array.isArray(l) && l.length <= 60 && l.every(function (s) { return szovegJo(s, 3000); }) ? l.slice() : null; }

  /* Nyilatkozatok. kell: true = a számoló kötelezőnek jelöli | false = mellette mást jelöl annak, tehát választható | null = a lap semmit nem jelöl, nem tudjuk.
     Magától (egyenkénti döntés nélkül, a közös jóváhagyással) csak a jelölten kötelező mehet, és az sem, ha reklám, profilozás vagy adattovábbítás. */
  var REKLAM = /h[íi]rlev[ée]l|marketing|rekl[áa]m|k[öo]zvetlen [üu]zletszerz|profiloz|profilalkot|piackutat|promóci|nyerem[ée]nyj[áa]t[ée]k|(aj[áa]nlat|t[áa]j[ée]koztat[óo])\S*.{0,40}(megkeres|k[üu]ldj)|adat\S*.{0,80}(tov[áa]bb[íi]t|[áa]tad|megoszt)|harmadik (f[ée]l|szem[ée]ly)/i;
  function reklam(s) { return REKLAM.test(szoveg(s)); }
  function nyilMagatol(x) { return x.kell === true && !reklam(x.szoveg); }
  function nyilDont(x) { return x.kell !== false && !nyilMagatol(x); }   // itt az embernek igent vagy nemet kell mondania, alapérték nélkül
  /* A nyilatkozat szövege ügyféladatot is tartalmazhat: ilyet soha nem jegyzünk meg. ertekek: az ügy ismert adatai */
  function szemelyes(s, ertekek) {
    function lapos(x) { return szoveg(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } function tomor(x) { return lapos(x).replace(/[^a-z0-9]/g, ""); }
    if (/\S@\S/.test(s) || /\d{6,}/.test(s)) return true; var l = lapos(s), t = tomor(s), szavak = " " + l.replace(/[^a-z0-9]+/g, " ") + " ";
    return ertekek.some(function (v) { v = szoveg(v); var k = tomor(v); if (k.length < 3) return false; return (k.length > 4 ? t.indexOf(k) >= 0 : szavak.indexOf(" " + k + " ") >= 0) || (!/\d/.test(v) && lapos(v).split(/[^a-z]+/).some(function (w) { return w.length > 2 && szavak.indexOf(" " + w + " ") >= 0; })); });
  }
  /* az ügy adatai közül, ami az ügyfélre vagy az autóra jellemző (az igen-nem és a listás válaszok nem azok; a mostani biztosító igen) */
  function jellemzo(adat) { var r = []; Object.keys(adat || {}).forEach(function (id) { var x = TERKEP[id], v = adat[id]; if (!x || !v || ((x.tipus === "valaszto" || x.tipus === "pipa") && id !== "biztosito")) return; r.push(v); if (x.tipus === "datum") r.push(pontos(v)); }); return r; }

  /* A bővítménynek átadott csomag szigorú ellenőrzése: csak ismert mező, csak érvényes érték. Vissza: tiszta másolat vagy null */
  function csomagEllenoriz(cs, belso) {   // belso: a háttér már levette róla a linket és a kódot (a számoló lapja ezeket nem kapja meg)
    if (!cs || typeof cs !== "object" || cs.katalogus !== KATALOGUS || (cs.mod !== "uj" && cs.mod !== "link")) return null;
    var link = cs.mod === "link", l = null;
    if (!link && !SLUG.test(typeof cs.slug === "string" ? cs.slug : "")) return null;
    if (link && !belso) { l = evLink(cs.link); if (!l || l.cim !== cs.link || typeof cs.kod !== "string" || !/^\d{8}$/.test(cs.kod)) return null; }
    if (!cs.adat || typeof cs.adat !== "object" || Array.isArray(cs.adat)) return null;
    if (FOKOZATOK.indexOf(cs.fokozat) < 0) return null;
    if (!(cs.fokozat === 1 && cs.asszisztencia === "") && !ASSZISZTENCIA.some(function (x) { return x.id === cs.asszisztencia; })) return null;   // a díjakig nem kell asszisztencia
    if (cs.hozzajarulas !== true) return null;   // az ügyfél kötési hozzájárulása az OVB rendszerében van: ügyenként pipa az oldalon
    var bizt = cs.fokozat > 1 ? biztTiszta(cs.bizt) : null, nyil = szovegekTiszta(cs.nyil), nyilnem = szovegekTiszta(cs.nyilnem), valaszok = valaszokTiszta(cs.valaszok), elf = cs.elfogadva == null ? [] : cs.elfogadva, ugy = cs.ugy == null ? "" : cs.ugy;
    if ((cs.fokozat > 1 && !bizt) || !nyil || !nyilnem || !valaszok || !Array.isArray(elf) || !elf.every(function (x) { return x === "hazszam_tol" || x === "hazszam_ig"; }) || !/^$|^[0-9a-f-]{36}$/.test(ugy)) return null;
    var ki = {}, jo = Object.keys(cs.adat).every(function (id) {
      var v = cs.adat[id]; if (!Object.prototype.hasOwnProperty.call(TERKEP, id) || typeof v !== "string") return false;
      if (link && id !== "megszunes" && !Object.prototype.hasOwnProperty.call(LINK_KELL, id)) return false;
      if (v === "") return true; if (hiba(id, v)) return false; ki[id] = v; return true;
    });
    if (!jo || hianyzo(ki, "kalk", cs.mod).length || (cs.fokozat > 1 && hianyzo(ki, "ajanlat", cs.mod).length) || nemTamogatott(ki).length) return null;
    var r = { katalogus: KATALOGUS, mod: cs.mod, fokozat: cs.fokozat, asszisztencia: cs.asszisztencia, adat: ki, hozzajarulas: true, bizt: bizt, nyil: nyil, nyilnem: nyilnem, valaszok: valaszok, elfogadva: elf.slice(), ugy: ugy };
    if (!link) r.slug = cs.slug; else if (!belso) { r.link = l.cim; r.kod = cs.kod; }
    return r;
  }

  return { KATALOGUS: KATALOGUS, ATNEZ_ID: ATNEZ_ID, BIZT_SZABALY: BIZT_SZABALY, biztTiszta: biztTiszta, valaszokTiszta: valaszokTiszta, szovegekTiszta: szovegekTiszta, reklam: reklam, nyilMagatol: nyilMagatol, nyilDont: nyilDont, szemelyes: szemelyes, jellemzo: jellemzo, BANKOS: BANKOS, aktBonusz: aktBonusz, gordit: gordit, bonuszIdoszak: bonuszIdoszak, kovBonusz: kovBonusz, CEL_HOST: CEL_HOST, CEL_UT: CEL_UT, LINK_HOST: LINK_HOST, PORTAL_UT: PORTAL_UT, LINK_KELL: LINK_KELL, ATNEZES: ATNEZES, szint: szint_, evLink: evLink, FOKOZATOK: FOKOZATOK, fokozatKell: fokozatKell, ELORE: ELORE, korai: korai, kmJo: kmJo, kmAllapot: kmAllapot, kodHiba: kodHiba, SLUG: SLUG, CSOPORTOK: CSOPORTOK, MEZOK: MEZOK, TERKEP: TERKEP, ASSZISZTENCIA: ASSZISZTENCIA,
    szoveg: szoveg, isoDatum: isoDatum, pontos: pontos, napok: napok, napPlusz: napPlusz, mai: mai, normal: normal, hiba: hiba, kell: kell, hianyzo: hianyzo, nemTamogatott: nemTamogatott, ellenoriz: ellenoriz, azonos: azonos,
    terv: terv, valaszt: valaszt, slugBelole: slugBelole, celCim: celCim, csomagEllenoriz: csomagEllenoriz };
});
