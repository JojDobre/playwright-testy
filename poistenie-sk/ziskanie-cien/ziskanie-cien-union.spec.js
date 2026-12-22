// Získanie cien – Union → ceny-poistovni/<ID>.json
// union.sk – jednorazové; celoročné potrebuje kontakt v súbore .env (helpers/union-rocne.js)
// Celá logika: helpers/ziskanie.js. Jeden scenár:
//   npx playwright test --project=poistenie ziskanie-cien-union -g "EXT-026 "
const { testyZiskanieCien } = require('../helpers/ziskanie');
testyZiskanieCien('union');
