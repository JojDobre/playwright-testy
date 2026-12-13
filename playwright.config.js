
const { defineConfig, devices } = require('@playwright/test');

// Telefón „je“ na Slovensku: jazyk, časové pásmo a poloha (Bratislava)
// PC testy v rôznych prehliadačoch (prehliadace.spec.js) – bežné okno 1920×1080
const PC = {
  viewport: { width: 1920, height: 1080 },
  locale: 'sk-SK',
  timezoneId: 'Europe/Bratislava',
  baseURL: 'https://devnove.poistenie.sk',
};

const MOBIL_LOKALITA = {
  locale: 'sk-SK',
  timezoneId: 'Europe/Bratislava',
  geolocation: { latitude: 48.1486, longitude: 17.1077 },
};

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
      testIgnore: /mobil\.spec|komplex-test-mobile|prehliadace\.spec/,
      use: { baseURL: 'https://devnove.poistenie.sk' },
    },

    // Mobilné testy poistenie.sk (mobil.spec.js) – napodobnený telefón:
    // skutočný engine prehliadača, rozmer, dotyk, user-agent, jazyk, čas, poloha.
    // Mobilnú sieť a pomalší procesor zapína helpers/mobil.js.
    // iOS potrebuje raz:  npx playwright install webkit
    {
      name: 'mobil-android',
      testDir: './poistenie-sk',
      testMatch: /mobil\.spec/,
      use: { ...devices['Pixel 7'], browserName: 'chromium', ...MOBIL_LOKALITA, baseURL: 'https://devnove.poistenie.sk' },
    },
    {
      name: 'mobil-ios',
      testDir: './poistenie-sk',
      testMatch: /mobil\.spec/,
      use: { ...devices['iPhone 14'], browserName: 'webkit', ...MOBIL_LOKALITA, baseURL: 'https://devnove.poistenie.sk' },
    },

    // Tablety – rovnaký test (mobil.spec.js), predvolene Wi-Fi a menej spomalený procesor
    {
      name: 'tablet-android',
      testDir: './poistenie-sk',
      testMatch: /mobil\.spec/,
      use: { ...devices['Galaxy Tab S9'], browserName: 'chromium', ...MOBIL_LOKALITA, baseURL: 'https://devnove.poistenie.sk' },
    },
    {
      name: 'tablet-ios',
      testDir: './poistenie-sk',
      testMatch: /mobil\.spec/,
      use: { ...devices['iPad (gen 7)'], browserName: 'webkit', ...MOBIL_LOKALITA, baseURL: 'https://devnove.poistenie.sk' },
    },

    // KomplexTestMobile (komplex-test-mobile.spec.js): malý telefón, otočenie,
    // systémové nastavenia, skutočná klávesnica – zariadenie si vyberá test sám
    {
      name: 'komplex-android',
      testDir: './poistenie-sk',
      testMatch: /komplex-test-mobile/,
      use: { browserName: 'chromium', baseURL: 'https://devnove.poistenie.sk' },
    },
    {
      name: 'komplex-ios',
      testDir: './poistenie-sk',
      testMatch: /komplex-test-mobile/,
      use: { browserName: 'webkit', baseURL: 'https://devnove.poistenie.sk' },
    },

    // PC v rôznych prehliadačoch (prehliadace.spec.js) – TOP 20, bez porovnania cien
    // Firefox a Safari (WebKit) treba raz:  npx playwright install firefox webkit
    // Edge sa nesťahuje – použije sa Edge nainštalovaný vo Windows
    {
      name: 'pc-chrome',
      testDir: './poistenie-sk',
      testMatch: /prehliadace\.spec/,
      use: { ...devices['Desktop Chrome'], browserName: 'chromium', ...PC },
    },
    {
      name: 'pc-firefox',
      testDir: './poistenie-sk',
      testMatch: /prehliadace\.spec/,
      use: { ...devices['Desktop Firefox'], browserName: 'firefox', ...PC },
    },
    {
      name: 'pc-safari',
      testDir: './poistenie-sk',
      testMatch: /prehliadace\.spec/,
      use: { ...devices['Desktop Safari'], browserName: 'webkit', ...PC },
    },
    {
      name: 'pc-edge',
      testDir: './poistenie-sk',
      testMatch: /prehliadace\.spec/,
      use: { ...devices['Desktop Edge'], browserName: 'chromium', channel: 'msedge', ...PC },
    },
  ],
});
