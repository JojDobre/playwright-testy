// Tablet – Android: Galaxy Tab S9, Chrome, Wi-Fi + procesor 2× pomalší, TOP 20
// Celá logika: helpers/sady.js. Spustenie: npx playwright test mobil-tablet-android
const { testyMobil } = require('../helpers/sady');
testyMobil('tablet – Android', { browserName: 'chromium', zariadenie: 'Galaxy Tab S9', typ: 'tablet' });
