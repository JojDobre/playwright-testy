// =============================================================
// Porovnanie cien: poistenie.sk vs. online kalkulačky poisťovní
// =============================================================
//
// Pre každý scenár, ktorého cieľová poisťovňa má kalkulačku (AXA,
// Allianz, Európska):
//   (AXA zatiaľ DOČASNE cez netfinancie.sk – viď AXA_CEZ_NETFINANCIE)
//   1. vypočíta ceny na poistenie.sk (rovnako ako kalkulacka-scenare.spec.js)
//   2. v novej karte prehliadača vyplní kalkulačku poisťovne
//   3. porovná každý produkt: poistenie.sk  vs.  bežná cena (pred zľavou)
//      Produkt, ktorý ponúka len jedna strana, je tiež chyba.
//
// Scenáre, ktoré kalkulačka nevie (napr. celoročné), sa preskočia s dôvodom.
// Union a Groupama zatiaľ kalkulačku nemajú.

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('./data/scenare'),
  ...require('./data/scenare-rozsirene'),
];
const k = require('./helpers/kalkulacka');
const axa = require('./helpers/axa');
const allianz = require('./helpers/allianz');
const europska = require('./helpers/europska');
const nf = require('./helpers/netfinancie');

// Kliknutie / vyplnenie na webe poisťovne nesmie čakať donekonečna (bez limitu by
// čakalo až do konca testu = 15 min a vyzeralo by to ako zaseknuté). Po 30 s akcia
// zlyhá, kalkulačka danej poisťovne sa zapíše ako chyba a test pokračuje ďalej.
test.use({ actionTimeout: 30_000, navigationTimeout: 60_000 });

// DOČASNE: AXA sa porovnáva s netfinancie.sk namiesto webu AXA
// (web AXA má iné zľavy a prepočet nesedel). Návrat na web AXA:
// nastav AXA_CEZ_NETFINANCIE = false.
const AXA_CEZ_NETFINANCIE = true;

const KALKULACKY = [
  AXA_CEZ_NETFINANCIE
    ? { nazov: 'AXA (netfinancie)', poistovna: 'AXA ASSISTANCE', vypocitaj: nf.kalkulackaCez('AXA'), nepodporovane: () => null }
    : { nazov: 'AXA', poistovna: 'AXA ASSISTANCE', vypocitaj: axa.vypocitajAxa, nepodporovane: axa.nepodporovane },
  { nazov: 'Allianz', poistovna: 'ALLIANZ', vypocitaj: allianz.vypocitajAllianz, nepodporovane: allianz.nepodporovane },
  { nazov: 'Európska', poistovna: 'EUROPSKA CESTOVNA POISTOVNA', vypocitaj: europska.vypocitajEuropska, nepodporovane: europska.nepodporovane, volitelny: europska.volitelny },
];

const kalkulackaPre = scenar =>
  KALKULACKY.find(kal => k.normalizuj(scenar.poistovna).includes(kal.poistovna));

test.describe('Porovnanie cien – poistenie.sk vs kalkulačky poisťovní', () => {
  test.describe.configure({ mode: 'parallel', timeout: 300_000 });

  for (const scenar of scenare) {
    const kal = kalkulackaPre(scenar);
    if (!kal) continue;

    test(`${scenar.id} – ${scenar.popis} – vs ${kal.nazov}`, async ({ page, context }, testInfo) => {
      // Vstupné dáta pre tabuľku výsledkov (reporters/tabulka-reporter.js)
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });

      const dovod = kal.nepodporovane(scenar);
      test.skip(!!dovod, dovod);

      // ---------- 1. poistenie.sk ----------
      const api = k.sledujApi(page);
      const ciel = { ...scenar, produkt: null };

      await test.step('poistenie.sk – krok 1', () => k.vyplnKrok1(page, scenar));
      await test.step('poistenie.sk – načítanie cien', async () => {
        await k.nacitajCeny(page, api, ciel);
        if (scenar.sport) await k.zapniSporty(page, api, ciel);
      });

      const cenyPoistenie = await test.step(`poistenie.sk – ponuky ${kal.nazov}`, async () => {
        const ceny = {};
        for (const karta of await k.precitajKarty(page)) {
          const a = api.ceny.get(`${karta.produktId}|${scenar.typCesty}`);
          if (karta.opakovaneCesty || !a || !k.normalizuj(a.poistovna).includes(kal.poistovna)) continue;
          expect.soft(karta.cena, `poistenie.sk: cena na karte ${a.produkt} = API`).toBe(a.cena);
          ceny[k.normalizuj(a.produkt)] = karta.cena;
        }
        return ceny;
      });

      if (api.chyby.size || api.konzola.length) {
        testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });
      }
      if (!Object.keys(cenyPoistenie).length) {
        // Chyba sa zapíše, ale kalkulačku aj tak spustíme – uvidíme, čo poisťovňa ponúka
        expect.soft(Object.keys(cenyPoistenie).length,
          `poistenie.sk neukázalo žiadnu ponuku ${kal.nazov}.\n${k.popisChyb(api)}`).toBeGreaterThan(0);
      }

      // ---------- 2. kalkulačka poisťovne ----------
      const stranka = await context.newPage();
      const cenyKalkulacka = await test.step(`${kal.nazov} – online kalkulačka`, () => kal.vypocitaj(stranka, scenar));

      // ---------- 3. porovnanie ----------
      const produkty = [...new Set([...Object.keys(cenyPoistenie), ...Object.keys(cenyKalkulacka)])];
      // Variant, ktorý ponúka len kalkulačka (napr. Európska ročné „(90 DNI)“) → len varovanie
      const lenVariant = p => cenyPoistenie[p] == null && !!kal.volitelny?.(p);
      const tabulka = produkty.map(p => ({
        produkt: p,
        'poistenie.sk': k.formatCeny(cenyPoistenie[p]),
        [kal.nazov]: k.formatCeny(cenyKalkulacka[p]),
        rozdiel: cenyPoistenie[p] != null && cenyKalkulacka[p] != null
          ? k.formatCeny(cenyPoistenie[p] - cenyKalkulacka[p]) : '—',
        zhoda: lenVariant(p) ? 'len ' + kal.nazov
          : (cenyPoistenie[p] ?? null) === (cenyKalkulacka[p] ?? null) ? 'áno' : 'NIE',
      }));

      console.log(`\n===== ${scenar.id} – poistenie.sk vs ${kal.nazov} (bežná cena) =====`);
      console.table(tabulka);
      await testInfo.attach(`porovnanie-${kal.nazov}.json`, {
        contentType: 'application/json',
        body: JSON.stringify({ scenar, termin: k.terminCesty(scenar.dni), cenyPoistenie, cenyKalkulacka, tabulka }, null, 2),
      });

      await test.step('Kontrola: rovnaké produkty a ceny', () => {
        expect(produkty.length, `Ani poistenie.sk, ani ${kal.nazov} neponúkli žiadny produkt`).toBeGreaterThan(0);
        for (const p of produkty) {
          if (lenVariant(p)) {
            const rovnaka = Object.keys(cenyPoistenie).find(q => cenyPoistenie[q] === cenyKalkulacka[p]);
            testInfo.annotations.push({ type: 'varovanie', description:
              `${kal.nazov} ponúka aj ${p} za ${k.formatCeny(cenyKalkulacka[p])} – poistenie.sk tento variant neponúka` +
              (rovnaka ? ` (pozor: poistenie.sk má rovnakú cenu pri ${rovnaka})` : '') });
            continue;
          }
          expect.soft(cenyPoistenie[p] ?? null,
            `${p}: poistenie.sk ${k.formatCeny(cenyPoistenie[p])} vs ${kal.nazov} ${k.formatCeny(cenyKalkulacka[p])}`)
            .toBe(cenyKalkulacka[p] ?? null);
        }
      });
    });
  }
});
