// =============================================================
// Poistenie.sk – kalkulácia cestovného poistenia pre TOP 20 + rozšírené scenáre
// =============================================================
//
// Pre každý scenár z data/scenare.js a data/scenare-rozsirene.js:
//   1. vyplní krok 1 a počká na všetky ceny (ak sa nenačíta cieľová
//      poisťovňa, raz klikne „Skúsiť znova“)
//   2. pri športe zapne pripoistenie športov
//   3. porovná každú cenu na stránke s cenou, ktorú vrátilo API
//   4. overí, že cieľová poisťovňa / produkt má cenu a dá sa kúpiť
//   5. porovná karty s CENNÍKOM poisťovní (ceny-poistovni/<ID>.json), ktorý
//      uložili testy ziskanie-cien/ – bez volania na weby poisťovní
//      (pravidlá: helpers/cennik.js → porovnajKarty). Vypnutie: CENNIK=vypnuty
//
// Chyby iných poisťovní test neruší – zapíšu sa ako varovanie do reportu.

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('./data/scenare'),          // TOP 20
  ...require('./data/scenare-rozsirene'), // rozšírené (EXT-013 až EXT-100)
];
const k = require('./helpers/kalkulacka');
const cennik = require('./helpers/cennik');

const POROVNAVAJ_S_CENNIKOM = (process.env.CENNIK || '').toLowerCase() !== 'vypnuty';

test.describe('Poistenie.sk – kalkulačka', () => {
  // Scenáre sú nezávislé → bežia paralelne (počet naraz = workers v configu)
  test.describe.configure({ mode: 'parallel', timeout: 180_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis}`, async ({ page }, testInfo) => {
      // Vstupné dáta pre tabuľku výsledkov (reporters/tabulka-reporter.js)
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
      if (scenar.poznamka) {
        testInfo.annotations.push({ type: 'poznámka', description: scenar.poznamka });
      }

      const api = k.sledujApi(page);

      // ---------- Krok 1 ----------
      await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));

      // ---------- Krok 2 ----------
      await test.step('Krok 2 – načítanie cien', async () => {
        await k.nacitajCeny(page, api, scenar);
        if (scenar.sport) await k.zapniSporty(page, api, scenar);
      });

      const karty = await test.step('Krok 2 – čítanie ponúk', () => k.precitajKarty(page));

      // Ku každej karte priradíme odpoveď z API
      // (karta „opakované cesty“ patrí k výpočtu s typom cesty 2)
      const ponuky = karty.map(karta => ({
        ...karta,
        api: api.ceny.get(`${karta.produktId}|${karta.opakovaneCesty ? 2 : scenar.typCesty}`),
      }));

      // ---------- Výpis a príloha do reportu ----------
      console.log(`\n===== ${scenar.id} – ${scenar.popis} =====`);
      console.table(ponuky.map(p => ({
        poistovna: p.api?.poistovna ?? '?',
        produkt: (p.api?.produkt ?? '?') + (p.opakovaneCesty ? ' (opakované cesty)' : ''),
        stranka: k.formatCeny(p.cena),
        api: k.formatCeny(p.api?.cena),
        zhoda: p.cena === p.api?.cena ? 'áno' : 'NIE',
      })));

      await testInfo.attach('ponuky.json', {
        contentType: 'application/json',
        body: JSON.stringify({
          scenar,
          termin: k.terminCesty(scenar.dni),
          // Zozbierané dáta – podklad na porovnanie s kalkulačkami poisťovní
          ponuky: ponuky.map(p => ({
            produktId: p.produktId,
            poistovna: p.api?.poistovna ?? null,
            produkt: p.api?.produkt ?? null,
            opakovaneCesty: p.opakovaneCesty,
            cenaStranka: p.cena,   // v centoch
            cenaApi: p.api?.cena ?? null,
          })),
          chybyApi: [...api.chyby.values()],
          nedostupne: [...api.nedostupne.values()],
          konzola: api.konzola,
        }, null, 2),
      });

      // Chyby iných poisťovní → varovanie, test kvôli nim nepadá
      if (api.chyby.size || api.konzola.length) {
        const text = k.popisChyb(api);
        console.warn(text);
        testInfo.annotations.push({ type: 'varovanie', description: text });
      }

      // ---------- Kontroly ----------
      await test.step('Kontrola: ceny na stránke = ceny z API', () => {
        for (const p of ponuky) {
          const nazov = `${p.api?.poistovna ?? 'produkt ' + p.produktId} ${p.api?.nazov ?? ''}`;
          expect.soft(p.api, `Karta ${nazov} nemá odpoveď z API`).toBeTruthy();
          expect.soft(p.cena, `Cena ${nazov}`).toBe(p.api?.cena);
          if (p.api && !p.opakovaneCesty) {
            expect.soft(p.text, `Karta ${p.produktId} má zobrazovať ${nazov}`)
              .toContain(k.normalizuj(p.api.nazov));
          }
        }
      });

      // Najprv porovnanie s cenníkom – kontrola cieľovej poisťovne nižšie test pri chybe ukončí
      if (POROVNAVAJ_S_CENNIKOM) {
        await test.step('Kontrola: poisťovne a ceny z cenníka', () => cennik.porovnajKarty(page, api, scenar, karty, testInfo));
      }

      await test.step(`Kontrola: ${scenar.poistovna} ${scenar.produkt ?? ''}`, async () => {
        const ponukyPoistovne = ponuky.filter(p =>
          !p.opakovaneCesty && p.api &&
          k.normalizuj(p.api.poistovna).includes(k.normalizuj(scenar.poistovna)));

        expect(ponukyPoistovne.length,
          `Na stránke nie je žiadna ponuka ${scenar.poistovna}.\n${k.popisChyb(api)}`).toBeGreaterThan(0);

        const ciel = scenar.produkt
          ? ponukyPoistovne.find(p => k.normalizuj(p.api.produkt) === k.normalizuj(scenar.produkt))
          : ponukyPoistovne[0];

        expect(ciel,
          `Produkt ${scenar.produkt} sa nenašiel. ${scenar.poistovna} ponúka: ` +
          ponukyPoistovne.map(p => p.api.produkt).join(', ')).toBeTruthy();

        expect(ciel.cena, `Cena ${ciel.api.produkt}`).toBeGreaterThan(0);
        await expect(page.locator(`[data-test-id="Step2.CalculationResult.SubmitProduct.${ciel.produktId}"]`))
          .toBeEnabled();

        testInfo.annotations.push({
          type: 'cena',
          description: `${ciel.api.poistovna} – ${ciel.api.produkt}: ${k.formatCeny(ciel.cena)}`,
        });
      });
    });
  }
});
