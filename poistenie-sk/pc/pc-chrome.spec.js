// PC – Chrome (Chromium), TOP 20
// Celá logika: helpers/sady.js. Spustenie: npx playwright test pc-chrome
const { testyPC } = require('../helpers/sady');
testyPC('Chrome', { browserName: 'chromium', zariadenie: 'Desktop Chrome' });
