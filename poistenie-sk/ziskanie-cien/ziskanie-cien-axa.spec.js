// Získanie cien – AXA (cez netfinancie.sk) → ceny-poistovni/<ID>.json
// Uloží aj ponuky ostatných poisťovní z netfinancie – jednorazové aj celoročné
// Celá logika: helpers/ziskanie.js. Jeden scenár:
//   npx playwright test --project=poistenie ziskanie-cien-axa -g "EXT-026 "
const { testyZiskanieCien } = require('../helpers/ziskanie');
testyZiskanieCien('axa');
