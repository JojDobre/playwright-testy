// Získanie cien – Allianz → ceny-poistovni/<ID>.json
// online.allianz.sk – jednorazové aj celoročné
// Celá logika: helpers/ziskanie.js. Jeden scenár:
//   npx playwright test --project=poistenie ziskanie-cien-allianz -g "EXT-026 "
const { testyZiskanieCien } = require('../helpers/ziskanie');
testyZiskanieCien('allianz');
