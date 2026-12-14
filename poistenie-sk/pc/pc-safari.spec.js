// PC – Safari (WebKit, na Windows najbližšie k Safari), TOP 20 (raz: npx playwright install webkit)
// Celá logika: helpers/sady.js. Spustenie: npx playwright test pc-safari
const { testyPC } = require('../helpers/sady');
testyPC('Safari', { browserName: 'webkit', zariadenie: 'Desktop Safari' });
