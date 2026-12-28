// Získanie cien – VŠETKY poisťovne naraz → ceny-poistovni/<ID>.json
// Jeden test = jeden scenár: Union → Allianz → netfinancie.sk (AXA + ostatné pre informáciu) → Európska.
// Pri každej poisťovni je v reporte cena alebo dôvod, prečo sa nenašla.
// Celá logika: helpers/ziskanie.js. Jeden scenár:
//   npx playwright test --project=poistenie ziskanie-cien-vsetky -g "EXT-026 "
const { testyZiskanieCien } = require('../helpers/ziskanie');
testyZiskanieCien('vsetky');
