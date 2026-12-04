// =============================================================
// Porovnanie cien: poistenie.sk vs. kalkulačka AXA ASSISTANCE
// =============================================================
//
// Pre každý scenár:
//   1. vypočíta ceny na poistenie.sk (rovnako ako kalkulacka-scenare.spec.js)
//   2. v novej karte prehliadača vyplní kalkulačku AXA
//   3. porovná cenu každého variantu (Excelent, Komfort, Reference):
//        poistenie.sk  vs.  AXA „Bežná cena“ (pred zľavou)
//      Ak variant ponúka len jedna strana, je to tiež chyba.

const { test, expect } = require('@playwright/test');
const scenare = require('./data/scenare');
const k = require('./helpers/kalkulacka');
const axa = require('./helpers/axa');

// Zatiaľ overujeme jeden scenár; po kontrole sa pridajú ďalšie
const SPUSTIT = ['TOP-001'];

test.describe('Porovnanie cien – poistenie.sk vs AXA', () => {
  test.describe.configure({ timeout: 240_000 });

  for (const scenar of scenare.filter(s => SPUSTIT.includes(s.id))) {
    test(`${scenar.id} – ${scenar.popis}`, async ({ page, context }, testInfo) => {

      // ---------- 1. poistenie.sk ----------
      const api = k.sledujApi(page);
      const cielAxa = { ...scenar, poistovna: 'AXA ASSISTANCE', produkt: null };

      await test.step('poistenie.sk – krok 1', () => k.vyplnKrok1(page, scenar));
      await test.step('poistenie.sk – načítanie cien', async () => {
        await k.nacitajCeny(page, api, cielAxa);
        if (scenar.sport) await k.zapniSporty(page, api, cielAxa);
      });

      const karty = await test.step('poistenie.sk – čítanie ponúk AXA', () => k.precitajKarty(page));
      const cenyPoistenie = {};
      for (const karta of karty) {
        const a = api.ceny.get(`${karta.produktId}|${scenar.typCesty}`);
        if (!karta.opakovaneCesty && a && k.normalizuj(a.poistovna) === 'AXA ASSISTANCE') {
          expect.soft(karta.cena, `poistenie.sk: cena na karte ${a.produkt} = API`).toBe(a.cena);
          cenyPoistenie[k.normalizuj(a.produkt)] = karta.cena;
        }
      }

      // ---------- 2. AXA ----------
      const axaPage = await context.newPage();
      await test.step('AXA – vyplnenie kalkulačky', () => axa.vyplnAxa(axaPage, scenar));
      const cenyAxa = await test.step('AXA – čítanie bežných cien', () => axa.precitajCenyAxa(axaPage));

      // ---------- 3. Porovnanie ----------
      const varianty = [...new Set([...Object.keys(cenyAxa), ...Object.keys(cenyPoistenie)])];
      const tabulka = varianty.map(v => ({
        variant: v,
        poistenie: k.formatCeny(cenyPoistenie[v]),
        axa: k.formatCeny(cenyAxa[v]),
        zhoda: (cenyPoistenie[v] ?? null) === (cenyAxa[v] ?? null) ? 'áno' : 'NIE',
      }));

      console.log(`\n===== ${scenar.id} – poistenie.sk vs AXA (bežná cena) =====`);
      console.table(tabulka);
      await testInfo.attach('porovnanie-axa.json', {
        contentType: 'application/json',
        body: JSON.stringify({ scenar, cenyPoistenie, cenyAxa, tabulka }, null, 2),
      });
      if (api.chyby.size) testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });

      await test.step('Kontrola: ceny a ponuka variantov sú rovnaké', () => {
        for (const v of varianty) {
          expect.soft(cenyPoistenie[v] ?? null,
            `${v}: poistenie.sk ${k.formatCeny(cenyPoistenie[v])} vs AXA ${k.formatCeny(cenyAxa[v])}`)
            .toBe(cenyAxa[v] ?? null);
        }
      });
    });
  }
});
