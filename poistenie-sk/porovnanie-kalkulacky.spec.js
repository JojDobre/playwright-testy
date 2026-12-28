// =============================================================
// Porovnanie cien: poistenie.sk vs. cieľová poisťovňa scenára
// =============================================================
//
// Pre každý scenár, ktorého cieľová poisťovňa má cenu v cenníku (AXA cez
// netfinancie.sk, Allianz, Európska):
//   1. vypočíta ceny na poistenie.sk (rovnako ako kalkulacka-scenare.spec.js)
//   2. ceny poisťovne načíta z cenníka ceny-poistovni/<ID>.json
//      (web poisťovne sa tu NEVOLÁ – to robia testy ziskanie-cien/)
//   3. porovná každý produkt: poistenie.sk  vs.  bežná cena (pred zľavou)
//      Produkt z JSON, ktorý na poistenie.sk chýba → chyba;
//      produkt navyše (v JSON nie je) → varovanie.
//
// Scenáre, ktoré poisťovňa online nevie, sa preskočia s dôvodom.
// Union (výber krytia na karte) porovnáva porovnanie-vsetky.spec.js.

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('./data/scenare'),
  ...require('./data/scenare-rozsirene'),
];
const k = require('./helpers/kalkulacka');
const cennik = require('./helpers/cennik');
const { POISTOVNE, zCennika } = require('./helpers/ziskanie');

const KALKULACKY = [
  { ...POISTOVNE.axa, nazov: 'AXA (netfinancie)', poistovna: 'AXA ASSISTANCE' },
  { ...POISTOVNE.allianz, poistovna: 'ALLIANZ' },
  { ...POISTOVNE.europska, poistovna: 'EUROPSKA CESTOVNA POISTOVNA' },
];

const kalkulackaPre = scenar =>
  KALKULACKY.find(kal => k.normalizuj(scenar.poistovna).includes(kal.poistovna));

test.describe('Porovnanie cien – poistenie.sk vs cieľová poisťovňa', () => {
  test.describe.configure({ mode: 'parallel', timeout: 180_000 });

  for (const scenar of scenare) {
    const kal = kalkulackaPre(scenar);
    if (!kal) continue;

    test(`${scenar.id} – ${scenar.popis} – vs ${kal.nazov}`, async ({ page }, testInfo) => {
      // Vstupné dáta pre tabuľku výsledkov (reporters/tabulka-reporter.js)
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });

      const dovod = kal.nepodporovane(scenar);
      test.skip(!!dovod, dovod);

      // Bez ceny v cenníku nie je s čím porovnávať → hneď chyba s príkazom, čo spustiť
      const { data, problem } = cennik.nacitaj(scenar);
      expect(problem, problem ?? '').toBeNull();
      const zaznam = zCennika(data, kal);
      expect(zaznam, `Cenník nemá cenu ${kal.nazov} – získaj ju: ${cennik.prikaz(kal.subor, scenar)}`).not.toBeNull();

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
        // Chyba sa zapíše, ale porovnanie pokračuje – uvidíme, čo poisťovňa ponúka
        expect.soft(Object.keys(cenyPoistenie).length,
          `poistenie.sk neukázalo žiadnu ponuku ${kal.nazov}.\n${k.popisChyb(api)}`).toBeGreaterThan(0);
      }

      // ---------- 2. ceny poisťovne z cenníka ----------
      const cenyKalkulacka = zaznam.ceny;
      testInfo.annotations.push({ type: cennik.platny(zaznam.zapis) ? 'poznámka' : 'varovanie', description:
        `Ceny ${kal.nazov} sú z cenníka ceny-poistovni/${scenar.id}.json ${cennik.popisVeku(zaznam.zapis)}` +
        (cennik.platny(zaznam.zapis) ? '' : ` – staršie ako ${cennik.PLATNOST_DNI} dní, obnov ich: ${cennik.prikaz(kal.subor, scenar)}`) });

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
          : cenyKalkulacka[p] == null ? 'navyše'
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
          if (cenyKalkulacka[p] == null) {
            testInfo.annotations.push({ type: 'varovanie', description:
              `Na poistenie.sk je navyše ${p} (${k.formatCeny(cenyPoistenie[p])}), v JSON nie je` });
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
