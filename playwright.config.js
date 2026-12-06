
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  timeout: 30000,

  reporter: 'html',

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
