// =============================================================
// Poistenie.sk na PC v rôznych prehliadačoch
// =============================================================
//
// Beží v projektoch (viď playwright.config.js), okno 1920×1080:
//   pc-chrome    Chromium (engine Chrome)
//   pc-firefox   Firefox (engine Gecko)
//   pc-safari    WebKit (engine Safari – na Windows je to najbližšie k Safari)
//   pc-edge      Microsoft Edge – použije Edge nainštalovaný v počítači
//
// Pre každý TOP 20 scenár:
//   1. vyplní krok 1 a počká, kým sa načítajú všetky ponuky (zmeria čas)
//   2. stránka sa nesmie posúvať do strany (nič nevytŕča z okna)
//   3. každá karta poisťovne je viditeľná, celá v okne, má cenu
//      a tlačidlo „Poistiť online“
//   4. do reportu pribudne snímka celej stránky
// Ceny sa NEporovnávajú – ide o to, či web funguje rovnako v každom prehliadači.
//
// Spustenie:  npm run test:prehliadace        (UI: npm run test:prehliadace:ui)
//   jeden prehliadač:  npx playwright test --project=pc-firefox
//   prehliadače treba raz nainštalovať:  npx playwright install firefox webkit

const { test } = require('@playwright/test');
const scenare = require('./data/scenare'); // TOP 20
const k = require('./helpers/kalkulacka');
const m = require('./helpers/mobil');

test.describe('Poistenie.sk – prehliadače na PC', () => {
  test.describe.configure({ mode: 'parallel', timeout: 240_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – PC`, async ({ page, browserName }, testInfo) => {
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
      const prehliadac = testInfo.project.name.replace('pc-', '');
      testInfo.annotations.push({ type: 'poznámka',
        description: `Prehliadač: ${prehliadac} (${browserName} ${page.context().browser()?.version() ?? ''})` });
      const api = k.sledujApi(page);

      await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
      await m.skontrolujPretekanie(page, `Krok 1 (${prehliadac})`);

      await m.nacitajPonuky(page, api, scenar, testInfo, prehliadac);
      await m.skontrolujPretekanie(page, `Krok 2 (${prehliadac})`);

      const karty = await m.skontrolujKarty(page, api, scenar, prehliadac);
      console.log(`${scenar.id} – ${prehliadac}: ${karty.length} ponúk`);
      await m.prilozSnimku(page, testInfo, 'pc.png');
    });
  }
});
