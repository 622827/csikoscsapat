# Képek és térkép

## Képek (`kepek.html`, feltöltés: `kepek-szerk.html` admin csempe)
- Közvetlen link (falra kitett QR-kódokhoz): `kepek.html?k=europa|azsia|afrika|eszak-amerika|del-amerika|oceania|antarktisz|oroszorszag|gronland|magyarorszag` – azonnal az adott kontinensen nyílik. **Ne nevezd át ezeket a kulcsokat**, mert ki vannak nyomtatva.
- 3D térkép (Three.js); kontinensre kattintva ráközelít, csak a képpel rendelkező országok választhatók. Országhatárok: `kepek-orszagok.json` (ISO3 → magyar név, kontinens, vetített körvonal; Natural Earth 50m, a `kepek.html` vetítésével).
- Magyarország mindig választható Európában, és megyékre + város-tűkre bomlik (`kepek-magyar.json`: megyék körvonala, 1113 település koordinátája). A magyar képek **városhoz** kerülnek: kulcs `HU_<ékezet nélküli város>` (pl. `HU_siofok`), ugyanúgy a `config/kepek` `c` térképében és `config/kepek_HU_…` dokumentumban.
- Firestore: `config/kepek` (`c`: ISO3 → képszám), `config/kepek_<ISO3>` (`items` + dátum szerinti `albums`: from/to; a kép `al` mezője), `config/kept_<id>` (bélyegkép), `config/kep_<id>` (kép, ≤1920 px JPEG data URL). Duplikátumszűrés: `config/kephash` (`s`: fájl SHA-256 → kulcs/id, `p`: dHash → kulcs/id; a régi képeké a bélyegképből pótlódik). HEIC-et a feltöltő a gépen JPEG-re alakítja (heic-to, csak ha a böngésző nem tudja). A `config` nyilvánosan olvasható.
