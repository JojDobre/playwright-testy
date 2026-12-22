// Získanie cien – Európska → ceny-poistovni/<ID>.json
// europska.sk – jednorazové aj ročné; captchu treba vyriešiť ručne v okne prehliadača
// Celá logika: helpers/ziskanie.js. Jeden scenár:
//   npx playwright test --project=poistenie ziskanie-cien-europska -g "EXT-026 "
const { testyZiskanieCien } = require('../helpers/ziskanie');
testyZiskanieCien('europska');
