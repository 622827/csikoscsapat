/* Szakmai szombat – PRÓBAVIZSGA kérdéssor (minta, nem az éles vizsga kérdései).
   Minden kérdésfajtából egy példa, hogy a vizsgázók kipróbálhassák a felületet (vizsga-kitoltes.html?proba=1).
   Ez a fájl nyilvános: ide soha ne kerüljön az éles kérdéssor vagy megoldókulcs. */
(function () {
  window.VZP = {
    code: "PROBA1",
    durationMin: 10,
    Q: {
      title: "Próbavizsga – Szakmai szombat",
      sections: [
        { id: "1", num: "1", title: "Villámkérdések", intro: "Válaszd ki a helyes választ. Ahol **több jó válasz** is lehet, azt a kérdés jelzi.", items: [
          { id: "p1", type: "mc", points: 1, text: "Melyik rendszer tartja nyilván Magyarországon a hitelszerződések és a hiteladósok adatait?",
            options: ["Központi Hitelinformációs Rendszer (KHR)", "Nemzeti Adó- és Vámhivatal (NAV)", "Földhivatali ingatlan-nyilvántartás", "Egyik sem"] },
          { id: "p2", type: "multi", points: 2, text: "Kik lehetnek egy hitelszerződés szereplői? **(Több jó válasz is lehet.)**",
            options: ["Adós", "Adóstárs", "Kezes", "Kedvezményezett"] }
        ] },
        { id: "2", num: "2", title: "Rövid kifejtős kérdések", intro: "Néhány mondatban válaszolj.", items: [
          { id: "p3", type: "text", points: 2, text: "Mit jelent a **JTM** rövidítés, és mire vonatkozik?" }
        ] },
        { id: "3", num: "3", title: "Számolós feladatok", intro: "Írd le a számítás menetét is, ne csak a végeredményt.", items: [
          { id: "p4", type: "calc", points: 4, text: "Egy ügyfél önkéntes nyugdíjpénztárba fizet. A befizetés után **20% adójóváírás** jár, legfeljebb **évi 150 000 Ft**.\n**a)** Mennyi adójóváírást kap egy évre, ha havonta 50 000 Ft-ot fizet be?\n**b)** És ha havonta 70 000 Ft-ot fizet be?" }
        ] },
        { id: "4", num: "4", title: "Esettanulmány", intro: "Olvasd el az esetet, és válaszolj a hozzá tartozó kérdésekre.", items: [
          { id: "p5", type: "group", text: "**Péter** 35 éves, havi nettó jövedelme 600 000 Ft. Két gyermeke van (3 és 6 évesek), bérlakásban élnek. Két éven belül saját lakást szeretne venni, és szeretne a gyerekek jövőjére is félretenni.",
            parts: [
              { id: "p5a", label: "a)", type: "text", points: 3, text: "Milyen pénzügyi célokat azonosítasz Péternél?" },
              { id: "p5b", label: "b)", type: "long", points: 4, text: "Mit vizsgálnál meg először a lakásvásárlási célnál, és miért?" }
            ] }
        ] },
        { id: "5", num: "5", title: "Bónuszfogalmak", optional: true, intro: "Nem kötelező, plusz pontot ér.", items: [
          { id: "p6", type: "text", points: 2, text: "Mit vállal a **kezes** egy hitelnél?" }
        ] }
      ]
    },
    /* Megoldások: a feleletválasztósnál a helyes lehetőségek eredeti sorszáma, a többinél mintaválasz (élesben ezeket a javító pontozza). */
    key: {
      p1: { correct: [0] },
      p2: { correct: [0, 1, 2], model: "A kedvezményezett a biztosításoknál szerepel, nem a hitelnél." },
      p3: { model: "Jövedelemarányos törlesztőrészlet-mutató: a havi hiteltörlesztések összege a havi nettó jövedelem hány százaléka lehet legfeljebb. A felső határt az MNB szabályozza, hogy az ügyfél ne vállaljon túl magas terhet." },
      p4: { model: "a) 50 000 × 12 = 600 000 Ft; 600 000 × 20% = 120 000 Ft adójóváírás.\nb) 70 000 × 12 = 840 000 Ft; 840 000 × 20% = 168 000 Ft lenne, de legfeljebb 150 000 Ft jár, így 150 000 Ft." },
      p5a: { model: "Lakásvásárlás két éven belül (önerő gyűjtése, hitelfelvétel), a gyermekek jövőjére szóló hosszú távú megtakarítás, és a család biztonsága (jövedelem, kockázatok)." },
      p5b: { model: "A hitelképességet: mennyi önereje van, mekkora hitelt kaphat a jövedelme alapján (JTM), van-e már hitele vagy KHR-bejegyzése. Ebből derül ki, milyen árú lakás reális, és mennyit kell még félretennie." },
      p6: { model: "Azt, hogy ha az adós nem fizet, ő teljesít helyette: a tartozásért a kezes is felel." }
    }
  };
})();
