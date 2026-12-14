// PC – Firefox, TOP 20 (raz: npx playwright install firefox)
// Celá logika: helpers/sady.js. Spustenie: npx playwright test pc-firefox
const { testyPC } = require('../helpers/sady');
testyPC('Firefox', { browserName: 'firefox', zariadenie: 'Desktop Firefox' });
