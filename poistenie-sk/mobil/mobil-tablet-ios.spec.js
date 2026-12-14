// Tablet – iOS: iPad (7. gen.), Safari (WebKit), Wi-Fi, TOP 20
// Celá logika: helpers/sady.js. Spustenie: npx playwright test mobil-tablet-ios
const { testyMobil } = require('../helpers/sady');
testyMobil('tablet – iOS', { browserName: 'webkit', zariadenie: 'iPad (gen 7)', typ: 'tablet' });
