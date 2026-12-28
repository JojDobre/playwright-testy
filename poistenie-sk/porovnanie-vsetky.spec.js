// =============================================================
// Porovnanie cien: poistenie.sk vs. JSON – VŠETKY poisťovne
// =============================================================
//
// Pre každý scenár (jednorazový aj celoročný) vyplní poistenie.sk, načíta
// všetky karty a porovná ich s cenníkom ceny-poistovni/<ID>.json:
//   • poisťovňa alebo produkt z JSON sa na poistenie.sk nezobrazil → CHYBA
//   • iná cena → CHYBA
//   • ponuka na poistenie.sk, ktorá v JSON nie je → varovanie s dôvodom
// Presné pravidlá: helpers/cennik.js → porovnajKarty (rovnaké ako
// v kalkulacka-scenare, pc/ a mobil/).
//
// Weby poisťovní sa tu NEVOLAJÚ – ceny do JSON získava ziskanie-cien-vsetky.
//
// Spustenie:  npm run test:vsetky        (UI: npm run test:vsetky:ui)

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('./data/scenare'),
  ...require('./data/scenare-rozsirene'),
];
const k = require('./helpers/kalkulacka');
const { porovnajKarty } = require('./helpers/cennik');

test.describe('Porovnanie cien – poistenie.sk vs všetky poisťovne v JSON', () => {
  test.describe.configure({ mode: 'parallel', timeout: 240_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – všetky poisťovne`, async ({ page }, testInfo) => {
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });

      const api = k.sledujApi(page);
      await test.step('poistenie.sk – krok 1', () => k.vyplnKrok1(page, scenar));
      await test.step('poistenie.sk – načítanie cien', async () => {
        await k.nacitajCeny(page, api, scenar);
        if (scenar.sport) await k.zapniSporty(page, api, scenar);
      });

      const karty = await test.step('poistenie.sk – cena na karte = API', async () => {
        const zoznam = await k.precitajKarty(page);
        for (const karta of zoznam) {
          const a = api.ceny.get(`${karta.produktId}|${scenar.typCesty}`);
          if (karta.opakovaneCesty || !a) continue;
          expect.soft(karta.cena, `poistenie.sk: cena na karte ${a.poistovna} ${a.nazov} = API`).toBe(a.cena);
        }
        return zoznam;
      });
      if (api.chyby.size || api.konzola.length) {
        testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });
      }
      expect.soft(karty.length, `poistenie.sk neukázalo žiadnu ponuku.\n${k.popisChyb(api)}`).toBeGreaterThan(0);

      await test.step('Kontrola: poisťovne a ceny z JSON', () => porovnajKarty(page, api, scenar, karty, testInfo));
    });
  }
});
