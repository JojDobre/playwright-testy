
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

  use: {
    browserName: 'chromium',
    headless: false,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },

  // Dve samostatné skupiny testov:
  //   cvicne    – cvičné testy na app-a / app-b (priečinok tests/)
  //   poistenie – testy poistenie.sk a Európskej (priečinok poistenie-sk/)
  projects: [
    {
      name: 'cvicne',
      testDir: './tests',
    },
    {
      name: 'poistenie',
      testDir: './poistenie-sk',
      use: { baseURL: 'https://devnove.poistenie.sk' },
    },
  ],
});
