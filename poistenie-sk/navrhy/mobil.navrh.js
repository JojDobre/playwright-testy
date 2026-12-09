// NÁVRH – zatiaľ sa nespúšťa (nie je .spec.js). Diskutujeme o rozsahu mobilných testov.
// =============================================================
// Poistenie.sk na MOBILE – Android (Chrome) a iOS (Safari)
// =============================================================
//
// Beží v projektoch „mobil-android“ a „mobil-ios“ (playwright.config.js):
// prehliadač má rozmer, dotyk a user-agent mobilu (Pixel 7 / iPhone 14).
//
// Pre každý TOP scenár:
//   1. vyplní krok 1 a počká na ceny (rovnako ako na počítači)
//   2. stránka sa nesmie posúvať do strany (nič nevytŕča z obrazovky)
//   3. každá karta poisťovne je celá na šírku obrazovky, má cenu
//      a tlačidlo „Poistiť online“
//   4. cena na karte = cena z API
//   5. do reportu pribudne snímka celej stránky
//
// Spustenie:  npm run test:mobil        (UI: npm run test:mobil:ui)

const { test, expect } = require('@playwright/test');
const scenare = require('../data/scenare'); // TOP 20
const k = require('../helpers/kalkulacka');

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
  test.describe.configure({ mode: 'parallel', timeout: 180_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – mobil`, async ({ page }, testInfo) => {
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
      const { width, height } = page.viewportSize();
      testInfo.annotations.push({ type: 'poznámka', description: `${testInfo.project.name}: obrazovka ${width} × ${height} px` });

      const api = k.sledujApi(page);

      await test.step('Krok 1 – vstupné údaje', () => k.vyplnKrok1(page, scenar));
      await test.step('Krok 1 – nič nevytŕča z obrazovky', async () => {
        expect.soft(await pretekanie(page), 'Krok 1 na mobile').toBeNull();
      });

      await test.step('Krok 2 – načítanie cien', async () => {
        await k.nacitajCeny(page, api, scenar);
        if (scenar.sport) await k.zapniSporty(page, api, scenar);
      });
      if (api.chyby.size || api.konzola.length) {
        testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });
      }

      await test.step('Krok 2 – nič nevytŕča z obrazovky', async () => {
        expect.soft(await pretekanie(page), 'Krok 2 na mobile').toBeNull();
      });

      const karty = await test.step('Krok 2 – karty poisťovní', async () => {
        const zoznam = await k.precitajKarty(page);
        expect.soft(zoznam.length, `Na mobile sa nezobrazila žiadna ponuka.\n${k.popisChyb(api)}`).toBeGreaterThan(0);

        for (const karta of zoznam) {
          const a = api.ceny.get(`${karta.produktId}|${karta.opakovaneCesty ? 2 : scenar.typCesty}`);
          const nazov = a ? `${a.poistovna} – ${a.produkt}${karta.opakovaneCesty ? ' (opakované cesty)' : ''}` : `produkt ${karta.produktId}`;
          const el = page.locator(`article[data-test-id^="Step2.CalculationResult.${karta.produktId}"]`)
            .nth(karta.opakovaneCesty ? 1 : 0);

          await el.scrollIntoViewIfNeeded();
          await expect.soft(el, `${nazov}: karta je viditeľná`).toBeVisible();

          const box = await el.boundingBox();
          expect.soft(box && box.x >= -TOLERANCIA_PX && box.x + box.width <= width + TOLERANCIA_PX,
            `${nazov}: karta sa zmestí na šírku obrazovky (x ${Math.round(box?.x)}, šírka ${Math.round(box?.width)} px, obrazovka ${width} px)`)
            .toBe(true);

          await expect.soft(el.locator(`[data-test-id="Step2.CalculationResult.Price.${karta.produktId}"]`),
            `${nazov}: cena je viditeľná`).toBeVisible();

          const kupit = el.getByRole('button', { name: /Poistiť online/i }).first();
          await kupit.scrollIntoViewIfNeeded().catch(() => {});
          await expect.soft(kupit, `${nazov}: tlačidlo „Poistiť online“ je viditeľné`).toBeVisible();
          const b = await kupit.boundingBox();
          expect.soft(b && b.x + b.width <= width + TOLERANCIA_PX,
            `${nazov}: tlačidlo „Poistiť online“ je celé na obrazovke`).toBe(true);

          if (a) expect.soft(karta.cena, `${nazov}: cena na karte = API`).toBe(a.cena);
        }
        return zoznam;
      });

      console.log(`\n===== ${scenar.id} – ${testInfo.project.name} – ${karty.length} ponúk =====`);
      await testInfo.attach('mobil.png', {
        contentType: 'image/png',
        body: await page.screenshot({ fullPage: true }),
      });
    });
  }
});
