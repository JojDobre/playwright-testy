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

const { test, expect } = require('@playwright/test');
const scenare = require('./data/scenare'); // TOP 20
const k = require('./helpers/kalkulacka');
const { nastavProstredie } = require('./helpers/mobil');

// Načítanie ponúk dlhšie ako toto (sekundy) je varovanie v reporte
const POMALE_NACITANIE_S = 30;

// Koľko pixelov smie stránka „pretekať“ do strany (zaokrúhľovanie)
const TOLERANCIA_PX = 1;

// Čo vytŕča z obrazovky doprava (pre správu chyby)
async function pretekanie(page) {
  return page.evaluate(tol => {
    const sirka = document.documentElement.clientWidth;
    const posun = document.documentElement.scrollWidth - sirka;
    if (posun <= tol) return null;
    const prvky = [...document.querySelectorAll('body *')]
      .filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.right > sirka + tol && getComputedStyle(e).position !== 'fixed';
      })
      .slice(0, 5)
      .map(e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.dataset.testId ? `[data-test-id="${e.dataset.testId}"]` : ''} (pravý okraj ${Math.round(e.getBoundingClientRect().right)} px)`);
    return `stránka je o ${posun} px širšia ako obrazovka (${sirka} px). Vytŕča: ${prvky.join(', ') || '?'}`;
  }, TOLERANCIA_PX);
}

test.describe('Poistenie.sk – mobil', () => {
  test.describe.configure({ mode: 'parallel', timeout: 300_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – mobil`, async ({ page }, testInfo) => {
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
      const { width } = page.viewportSize();
      await nastavProstredie(page, testInfo);
      const api = k.sledujApi(page);

      await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
      await test.step('Krok 1 – nič nevytŕča z obrazovky', async () => {
        expect.soft(await pretekanie(page), `Krok 1 (${testInfo.project.name})`).toBeNull();
      });

      await test.step('Krok 2 – načítanie ponúk', async () => {
        const start = Date.now();
        await k.nacitajCeny(page, api, scenar);
        const sekundy = (Date.now() - start) / 1000;
        testInfo.annotations.push({ type: sekundy > POMALE_NACITANIE_S ? 'varovanie' : 'poznámka',
          description: `Načítanie všetkých ponúk (${testInfo.project.name}): ${sekundy.toFixed(1)} s` });
        if (scenar.sport) await k.zapniSporty(page, api, scenar);
      });
      if (api.chyby.size || api.konzola.length) {
        testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });
      }

      await test.step('Krok 2 – nič nevytŕča z obrazovky', async () => {
        expect.soft(await pretekanie(page), `Krok 2 (${testInfo.project.name})`).toBeNull();
      });

      const karty = await test.step('Krok 2 – karty poisťovní', async () => {
        const zoznam = await k.precitajKarty(page);
        expect.soft(zoznam.length, `Na zariadení (${testInfo.project.name}) sa nezobrazila žiadna ponuka.\n${k.popisChyb(api)}`).toBeGreaterThan(0);

        for (const karta of zoznam) {
          const a = api.ceny.get(`${karta.produktId}|${karta.opakovaneCesty ? 2 : scenar.typCesty}`);
          const nazov = a ? `${a.poistovna} – ${a.produkt}${karta.opakovaneCesty ? ' (opakované cesty)' : ''}` : `produkt ${karta.produktId}`;
          const el = page.locator(`article[data-test-id="Step2.CalculationResult.${karta.produktId}${karta.opakovaneCesty ? '.repeatedTrips' : ''}"]`);

          // Každý krok má vlastný časový limit – neviditeľná karta je chyba, nie zaseknutý test
          const viditelna = await el.scrollIntoViewIfNeeded({ timeout: 10_000 }).then(() => true, () => false);
          expect.soft(viditelna, `${nazov}: karta je viditeľná`).toBe(true);
          if (!viditelna) continue;

          const box = await el.boundingBox();
          expect.soft(box && box.x >= -TOLERANCIA_PX && box.x + box.width <= width + TOLERANCIA_PX,
            `${nazov}: karta sa zmestí na šírku obrazovky (x ${Math.round(box?.x)}, šírka ${Math.round(box?.width)} px, obrazovka ${width} px)`)
            .toBe(true);

          await expect.soft(el.locator(`[data-test-id="Step2.CalculationResult.Price.${karta.produktId}"]`),
            `${nazov}: cena je viditeľná`).toBeVisible({ timeout: 5_000 });

          const kupit = el.getByRole('button', { name: /Poistiť online/i }).first();
          await kupit.scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => {});
          await expect.soft(kupit, `${nazov}: tlačidlo „Poistiť online“ je viditeľné`).toBeVisible({ timeout: 5_000 });
          const b = await kupit.boundingBox({ timeout: 5_000 }).catch(() => null);
          expect.soft(b && b.x + b.width <= width + TOLERANCIA_PX,
            `${nazov}: tlačidlo „Poistiť online“ je celé na obrazovke`).toBe(true);

          expect.soft(karta.cena, `${nazov}: na karte je cena`).not.toBeNull();
        }
        return zoznam;
      });

      console.log(`${scenar.id} – ${testInfo.project.name}: ${karty.length} ponúk`);
      // Celá stránka; ak je príliš dlhá na jeden obrázok (> 32 767 px), len viditeľná časť zhora
      await page.evaluate(() => window.scrollTo(0, 0));
      const snimka = await page.screenshot({ fullPage: true }).catch(() => page.screenshot());
      await testInfo.attach('mobil.png', { contentType: 'image/png', body: snimka });
    });
  }
});
