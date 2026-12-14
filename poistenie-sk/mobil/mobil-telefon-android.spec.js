// Mobil – Android: Pixel 7, Chrome, 4G + procesor 4× pomalší, TOP 20
// Celá logika: helpers/sady.js. Spustenie: npx playwright test mobil-telefon-android
const { testyMobil } = require('../helpers/sady');
testyMobil('mobil – Android', { browserName: 'chromium', zariadenie: 'Pixel 7', typ: 'telefon' });
