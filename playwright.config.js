
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  timeout: 30000,

  reporter: [
    ['list'],
    // Podrobný report Playwrightu (kroky, snímky) – otvorí sa cez odkaz v tabuľke
    ['html', { open: 'never' }],
    // Tabuľka výsledkov v štýle Excelu – po behu sa sama otvorí (tabulka-report/index.html)
    ['./reporters/tabulka-reporter.js', { open: 'always' }],
  ],

  // Koľko testov beží naraz (každý vo vlastnom prehliadači)
  workers: 4,

  // Na GitHube (CI) sa padnutý test raz zopakuje – výpadok siete nemá zafarbiť celý beh
  retries: process.env.CI ? 1 : 0,

  use: {
    browserName: 'chromium',
    // Lokálne vidno okno prehliadača; na GitHube (CI) okno nie je → headless
    headless: !!process.env.CI,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },

  // Skupiny testov:
  //   poistenie – VŠETKY testy poistenie.sk (priečinok poistenie-sk/):
  //               kalkulačka, porovnania cien, validácia, pc/ (prehliadače),
  //               mobil/ (telefóny, tablety), komplex/ (KomplexTestMobile).
  //               Zariadenie a prehliadač si každý súbor nastaví sám
  //               (helpers/sady.js) – preto stačí jeden projekt a v UI
  //               (npm run ui) je všetko spolu.
  //   stare     – pôvodné testy (poistenie-sk/stare/): Európska,
  //               travel-poistenie, price-comparison
  //   cvicne    – cvičné testy na app-a / app-b (priečinok tests/)
  // Firefox a Safari (WebKit) treba raz:  npx playwright install firefox webkit
  projects: [
    {
      name: 'poistenie',
      testDir: './poistenie-sk',
      testIgnore: /[\\/]stare[\\/]/,
      use: { baseURL: 'https://devnove.poistenie.sk' },
    },
    {
      name: 'stare',
      testDir: './poistenie-sk/stare',
      use: { baseURL: 'https://devnove.poistenie.sk' },
    },
    {
      name: 'cvicne',
      testDir: './tests',
    },
  ],
});
