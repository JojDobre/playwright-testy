// PC – Microsoft Edge, TOP 20 (použije Edge nainštalovaný vo Windows)
// Celá logika: helpers/sady.js. Spustenie: npx playwright test pc-edge
const { testyPC } = require('../helpers/sady');
testyPC('Edge', { browserName: 'chromium', zariadenie: 'Desktop Edge', channel: 'msedge' });
