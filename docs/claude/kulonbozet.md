# Különbözetszámoló

## Különbözetszámoló (`kulonbozet.html` + `kulonbozet-motor.js`, admin csempe)
- Az OVB vezetői jutaléklista xlsx-ét az admin tölti fel (a jelszavas fájlt a böngésző fejti vissza), a motor a táblázat **saját képleteivel** számol (HyperFormula). A feldolgozott lista **titkosítva** (AES-GCM, „lista jelszava”) a Firestore `config/jutlista` + `config/jutlista_N` dokumentumokban van; a kulcsot a böngésző a `localStorage`-ban tartja. Top 5: `config/jutstat`.
- Új havi lista: admin → Különbözetszámoló → „Új lista feltöltése”. A jutaléklistát **soha ne tedd a repóba**.
