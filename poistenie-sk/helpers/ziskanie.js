// =============================================================
// Získanie cien z webov poisťovní → cenník ceny-poistovni/<ID>.json
// (testy v priečinku ziskanie-cien/)
// =============================================================
//
// JEDINÉ miesto, kde sa volajú weby poisťovní. Každá poisťovňa má vlastný
// súbor testov (ziskanie-cien-union.spec.js …) a v ňom jeden test na scenár:
//   npx playwright test --project=poistenie ziskanie-cien-union -g "EXT-026 "
// Test otvorí LEN web danej poisťovne (nie poistenie.sk), prečíta ceny a uloží
// ich do cenníka. Ceny ostatných poisťovní v súbore ostanú nezmenené; keď
// kalkulačka zlyhá, ostane aj jej stará cena.
//
// Všetky ostatné testy (kalkulacka-scenare, porovnanie-*, pc/, mobil/)
// porovnávajú poistenie.sk už len s týmto cenníkom.
//
// AXA: jej web má iné zľavy ako poistenie.sk, preto sa ceny berú z porovnávača
// netfinancie.sk. Ten jedným výpočtom vráti ponuky všetkých poisťovní –
// uložia sa všetky (časť „netfinancie“ v cenníku) ako druhá kontrola.

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('../data/scenare'),           // TOP 20
  ...require('../data/scenare-rozsirene'), // EXT-013 až EXT-100
];
const k = require('./kalkulacka');
const allianz = require('./allianz');
const europska = require('./europska');
const union = require('./union');
const unionRocne = require('./union-rocne');
const nf = require('./netfinancie');
const cennik = require('./cennik');

europska.nastavenia.captchaJeChyba = true;

// Kontakt pre celoročné Union (UNION_EMAIL, UNION_TELEFON) – súbor .env nie je v gite
try {
  process.loadEnvFile(require('path').resolve(__dirname, '..', '..', '.env'));
} catch { /* .env nemusí existovať */ }

// nazvy = produkty tak, ako sa volajú na poistenie.sk (do cenníka a reportu)
const POISTOVNE = {
  allianz: {
    nazov: 'Allianz', znacka: 'ALLIANZ', subor: 'ziskanie-cien-allianz',
    poistovna: 'Allianz - Slovenská poisťovňa',
    popis: 'celková cena Allianz',
    nazvy: ['Max', 'Extra'],
    vypocitaj: allianz.vypocitajAllianz, nepodporovane: allianz.nepodporovane,
  },
  europska: {
    nazov: 'Európska', znacka: 'EUROPSKA', subor: 'ziskanie-cien-europska',
    poistovna: 'Európska cestovná poisťovňa',
    popis: 'cena Európskej',
    nazvy: [
      'Poistenie liečebných nákladov PLUS', 'Cestovné poistenie PLUS', 'Komplexné cestovné poistenie',
      'Komplexné cestovné poistenie PLUS', 'Poistenie liečebných nákladov - ročné',
      'Cestovné poistenie - ročné', 'Komplexné cestovné poistenie - ročné PLUS',
    ],
    vypocitaj: europska.vypocitajEuropska, nepodporovane: europska.nepodporovane, volitelny: europska.volitelny,
  },
  union: {
    // krátkodobé: cena liečebných nákladov pri rovnakom krytí (helpers/union.js)
    // celoročné:  cena balíka Štandard / Komfort / Premium (helpers/union-rocne.js)
    nazov: 'Union', znacka: 'UNION', subor: 'ziskanie-cien-union',
    poistovna: 'Union poisťovňa',
    popis: scenar => scenar.typCesty === 2 ? 'ročná cena balíka Union' : 'cena liečebných nákladov v balíku Union',
    nazvy: [...union.NAZVY, ...Object.values(unionRocne.BALIKY)],
    vypocitaj: union.vypocitajUnion, nepodporovane: union.nepodporovane, tolerancia: union.tolerancia,
    doplnPoistenie: union.doplnPoistenie, nemaNaWebe: union.nemaNaWebe,
    // Chýba nastavenie (nie vlastnosť scenára) → test sa preskočí s návodom
    chybaNastavenie: scenar => scenar.typCesty === 2 ? unionRocne.chybaKontakt() : null,
  },
  axa: {
    nazov: 'AXA', znacka: 'AXA', subor: 'ziskanie-cien-axa',
    poistovna: 'AXA ASSISTANCE',
    popis: 'cena AXA na netfinancie.sk',
    nazvy: ['REFERENCE', 'KOMFORT', 'EXCELENT'],
    cezNetfinancie: true, nepodporovane: () => null,
  },
};

const popisCeny = (p, scenar) => typeof p.popis === 'function' ? p.popis(scenar) : p.popis;

// Ceny jednej poisťovne z cenníka { kluc: centy } + zápis (vek, tolerancia). null = cenník ju nemá
function zCennika(data, p) {
  if (p.cezNetfinancie) {
    const ceny = data?.netfinancie ? nf.cenyPoistovne(data.netfinancie.ponuky, p.znacka) : {};
    return Object.keys(ceny).length ? { ceny, zapis: data.netfinancie, tolerancia: 0 } : null;
  }
  const zapis = data?.poistovne?.[p.znacka];
  if (!zapis) return null;
  return {
    ceny: Object.fromEntries(Object.entries(zapis.ceny).map(([kluc, c]) => [kluc, c.cena])),
    zapis, tolerancia: zapis.tolerancia ?? 0,
  };
}

// testyZiskanieCien('union') – jeden test na scenár
function testyZiskanieCien(id) {
  const p = POISTOVNE[id];

  // Kliknutie na webe poisťovne nesmie čakať donekonečna (vyzeralo by to ako zaseknuté)
  test.use({ actionTimeout: 30_000, navigationTimeout: 60_000 });

  test.describe(`Získanie cien – ${p.nazov}`, { tag: '@ziskanie-cien' }, () => {
    // Európska: ručné vyriešenie captchy môže trvať 5 minút
    test.describe.configure({ mode: 'parallel', timeout: (id === 'europska' ? 12 : 5) * 60_000 });

    for (const scenar of scenare) {
      test(`${scenar.id} – ${p.nazov} – ${scenar.popis}`, async ({ page }, testInfo) => {
        await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
        const dovod = p.nepodporovane(scenar) ?? p.chybaNastavenie?.(scenar);
        test.skip(!!dovod, dovod ?? '');

        const termin = k.terminCesty(scenar.dni);
        const doCennika = { termin };
        let ceny;
        if (p.cezNetfinancie) {
          const ponuky = await test.step('netfinancie.sk – porovnávač', () => nf.vypocitajNetfinancie(page, scenar));
          ceny = nf.cenyPoistovne(ponuky, p.znacka);
          doCennika.netfinancie = ponuky.map(n => ({ poistovna: n.poistovna, produkt: n.produkt, cena: n.cena ?? null }));
        } else {
          ceny = await test.step(`${p.nazov} – online kalkulačka`, () => p.vypocitaj(page, scenar));
          ceny = Object.fromEntries(Object.entries(ceny).filter(([, c]) => c != null));
          doCennika.poistovne = {
            [p.znacka]: {
              poistovna: p.poistovna, kalkulacka: p.nazov, popis: popisCeny(p, scenar),
              tolerancia: p.tolerancia?.(scenar) ?? 0,
              ceny: Object.fromEntries(Object.entries(ceny).map(([kluc, cena]) => [kluc, { produkt: nazovProduktu(p, kluc), cena }])),
            },
          };
        }

        const riadky = Object.entries(ceny).map(([kluc, cena]) => ({ produkt: nazovProduktu(p, kluc), cena: k.formatCeny(cena) }));
        console.log(`\n===== ${scenar.id} – ${p.nazov} =====`);
        console.table(riadky);

        // netfinancie bez AXA sa uloží tiež (ponuky ostatných poisťovní platia)
        if (riadky.length || doCennika.netfinancie?.length) {
          await test.step(`Uloženie do ceny-poistovni/${scenar.id}.json`, () => { cennik.uloz(scenar, doCennika); });
        }
        for (const r of riadky) testInfo.annotations.push({ type: 'cena', description: `${r.produkt}: ${r.cena}` });
        expect(riadky.length, `${p.nazov} pre tento scenár nevrátila žiadnu cenu`).toBeGreaterThan(0);
        testInfo.annotations.push({ type: 'poznámka', description: `Uložené: ceny-poistovni/${scenar.id}.json (${popisCeny(p, scenar)})` });
      });
    }
  });
}

const nazovProduktu = (p, kluc) => p.nazvy.find(n => k.normalizuj(n) === kluc) ?? kluc;

module.exports = { POISTOVNE, testyZiskanieCien, zCennika, popisCeny };
