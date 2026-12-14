// Mobil – iOS: iPhone 14, Safari (WebKit), 4G, TOP 20
// Celá logika: helpers/sady.js. Spustenie: npx playwright test mobil-telefon-ios
const { testyMobil } = require('../helpers/sady');
testyMobil('mobil – iOS', { browserName: 'webkit', zariadenie: 'iPhone 14', typ: 'telefon' });
