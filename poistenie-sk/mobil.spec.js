// =============================================================
// Poistenie.sk na MOBILE – Android (Chrome) a iOS (Safari)
// =============================================================
//
// Beží v projektoch (viď playwright.config.js):
//   mobil-android   Pixel 7, Chrome        tablet-android  Galaxy Tab S9, Chrome
//   mobil-ios       iPhone 14, Safari      tablet-ios      iPad (7. gen.), Safari
// Simulované prostredie (sieť, procesor, dotyk, jazyk, čas) – helpers/mobil.js.
//
// Pre každý TOP 20 scenár:
//   1. ťukaním vyplní krok 1 a počká, kým sa načítajú všetky ponuky
//      (zmeria, ako dlho to na mobilnej sieti trvá)
//   2. stránka sa nesmie posúvať do strany (nič nevytŕča z obrazovky)
//   3. každá karta poisťovne je celá na šírku obrazovky, má viditeľnú cenu
//      a tlačidlo „Poistiť online“
//   4. do reportu pribudne snímka celej stránky
// Ceny sa zatiaľ NEporovnávajú (to robia ostatné testy).
//
// Spustenie:  npm run test:mobil        (UI: npm run test:mobil:ui)
//   len Android:  npx playwright test --project=mobil-android
//   len iOS:      npx playwright test --project=mobil-ios
//   tablety:      npm run test:tablet
//   iná sieť:     $env:MOBIL_SIET="3g"; npx playwright test --project=mobil-android

const { test } = require('@playwright/test');
const scenare = require('./data/scenare'); // TOP 20
const k = require('./helpers/kalkulacka');
const m = require('./helpers/mobil');

test.describe('Poistenie.sk – mobil', () => {
  test.describe.configure({ mode: 'parallel', timeout: 300_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – mobil`, async ({ page }, testInfo) => {
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
      const zariadenie = testInfo.project.name;
      await m.nastavProstredie(page, testInfo);
      const api = k.sledujApi(page);

      await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
      await m.skontrolujPretekanie(page, `Krok 1 (${zariadenie})`);

      await m.nacitajPonuky(page, api, scenar, testInfo, zariadenie);
      await m.skontrolujPretekanie(page, `Krok 2 (${zariadenie})`);

      const karty = await m.skontrolujKarty(page, api, scenar, zariadenie);
      console.log(`${scenar.id} – ${zariadenie}: ${karty.length} ponúk`);
      await m.prilozSnimku(page, testInfo, 'mobil.png');
    });
  }
});
