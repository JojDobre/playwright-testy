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
//   5. porovná ceny s CENNÍKOM poisťovní (ceny-poistovni/<ID>.json), ktorý
//      uložil porovnanie-vsetky.spec.js – bez volania na weby poisťovní:
//        • web poisťovne (Allianz, Európska, Union) – rozdiel = chyba
//        • netfinancie.sk – rozdiel = varovanie (môžu mať vlastné zľavy)
//      Cenník chýba / je starší ako 7 dní → len varovanie, test nepadá.
//      Vypnutie: premenná CENNIK=vypnuty
//
// Chyby iných poisťovní test neruší – zapíšu sa ako varovanie do reportu.

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('./data/scenare'),          // TOP 20
  ...require('./data/scenare-rozsirene'), // rozšírené (EXT-013 až EXT-100)
];
const k = require('./helpers/kalkulacka');
const nf = require('./helpers/netfinancie');
const cennik = require('./helpers/cennik');
const union = require('./helpers/union');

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
          const nazov = `${p.api?.poistovna ?? 'produkt ' + p.produktId} ${p.api?.produkt ?? ''}`;
          expect.soft(p.api, `Karta ${nazov} nemá odpoveď z API`).toBeTruthy();
          expect.soft(p.cena, `Cena ${nazov}`).toBe(p.api?.cena);
          if (p.api && !p.opakovaneCesty) {
            expect.soft(p.text, `Karta ${p.produktId} má zobrazovať ${nazov}`)
              .toContain(k.normalizuj(p.api.produkt));
          }
        }
      });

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

      if (POROVNAVAJ_S_CENNIKOM) {
        await test.step('Kontrola: ceny z cenníka poisťovní', () => porovnajSCennikom(page, api, scenar, ponuky, testInfo));
      }
    });
  }
});

// -------------------------------------------------------------
// Porovnanie s cenníkom (helpers/cennik.js)
// -------------------------------------------------------------
async function porovnajSCennikom(page, api, scenar, ponuky, testInfo) {
  const { data, problem } = cennik.nacitaj(scenar);
  if (!data) {
    testInfo.annotations.push({ type: 'varovanie', description: problem });
    await testInfo.attach('cennik-porovnanie.json', { contentType: 'application/json',
      body: JSON.stringify({ subor: `ceny-poistovni/${scenar.id}.json`, problem, tabulka: [] }, null, 2) });
    return;
  }

  const tabulka = [];
  const stare = new Set();

  // Union: poistenie.sk predvolene ukazuje krytie 100 000 €, ktoré web Union nemá.
  // Krytie 250 000 € / 1 000 000 € / skutočné náklady sa prepne priamo na karte
  // poistenie.sk (žiadne volanie na Union) a porovná s cenníkom.
  const ponukyNaPorovnanie = [...ponuky];
  if (cennik.platny(data.poistovne?.UNION) && ponuky.some(p => !p.opakovaneCesty && p.api && nf.znacka(p.api.poistovna) === 'UNION')) {
    try {
      for (const v of await union.doplnPoistenie(page, api, scenar)) {
        ponukyNaPorovnanie.push({ cena: v.cena, api: { poistovna: 'Union poisťovňa', produkt: v.produkt } });
      }
    } catch (chyba) {
      testInfo.annotations.push({ type: 'varovanie', description:
        `Union: krytie na karte poistenie.sk sa nepodarilo prepnúť – ${String(chyba.message ?? chyba).split('\n')[0]}` });
    }
  }

  for (const p of ponukyNaPorovnanie) {
    if (p.opakovaneCesty || !p.api) continue;
    const znacka = nf.znacka(p.api.poistovna);
    const kluc = k.normalizuj(p.api.produkt);
    const riadok = {
      poisťovňa: p.api.poistovna,
      produkt: p.api.produkt,
      'poistenie.sk': k.formatCeny(p.cena),
      'web poisťovne': '—', zhoda: '—',
      netfinancie: '—', 'zhoda netfinancie': '—',
    };

    // Web poisťovne
    const zapis = data.poistovne?.[znacka];
    const web = zapis?.ceny?.[kluc];
    if (zapis && web?.cena != null) {
      if (cennik.platny(zapis)) {
        riadok['web poisťovne'] = `${k.formatCeny(web.cena)} (${zapis.kalkulacka}, ${cennik.popisVeku(zapis)})`;
        // tolerancia z cenníka (Union pri rodine: cent na osobu – viď helpers/union.js)
        const tolerancia = zapis.tolerancia ?? 0;
        const sedi = p.cena != null && Math.abs(p.cena - web.cena) <= tolerancia;
        riadok.zhoda = sedi ? 'áno' : 'NIE';
        // samostatný krok → v UI aj v Playwright reporte je vidieť každú porovnanú cenu
        await test.step(`${sedi ? '✔' : '✘'} ${p.api.poistovna} – ${p.api.produkt}: poistenie.sk ${k.formatCeny(p.cena)}` +
          ` vs cenník ${k.formatCeny(web.cena)}`, async () => {});
        expect.soft(sedi, `${p.api.poistovna} – ${p.api.produkt}: poistenie.sk ${k.formatCeny(p.cena)} vs ` +
          `cenník ${zapis.kalkulacka} ${k.formatCeny(web.cena)} (${cennik.popisVeku(zapis)})` +
          (tolerancia ? `, povolený rozdiel ${tolerancia} ct` : '')).toBe(true);
      } else {
        stare.add(`${zapis.kalkulacka} ${cennik.popisVeku(zapis)}`);
      }
    }

    // netfinancie.sk
    const nfZapis = data.netfinancie;
    const nfPonuka = nfZapis?.ponuky ? nf.najdiPonuku(nfZapis.ponuky, p.api.poistovna, p.api.produkt) : null;
    if (nfPonuka?.cena != null) {
      if (cennik.platny(nfZapis)) {
        riadok.netfinancie = `${k.formatCeny(nfPonuka.cena)} (${cennik.popisVeku(nfZapis)})`;
        riadok['zhoda netfinancie'] = nfPonuka.cena === p.cena ? 'áno' : 'NIE';
        await test.step(`${nfPonuka.cena === p.cena ? '✔' : '⚠'} netfinancie: ${p.api.poistovna} – ${p.api.produkt}: ` +
          `poistenie.sk ${k.formatCeny(p.cena)} vs ${k.formatCeny(nfPonuka.cena)}`, async () => {});
      } else {
        stare.add(`netfinancie ${cennik.popisVeku(nfZapis)}`);
      }
    }
    tabulka.push(riadok);
  }

  console.log(`\n----- ${scenar.id} – porovnanie s cenníkom (ceny-poistovni/${scenar.id}.json) -----`);
  console.table(tabulka);
  await testInfo.attach('cennik-porovnanie.json', { contentType: 'application/json',
    body: JSON.stringify({ subor: `ceny-poistovni/${scenar.id}.json`, problem: null, tabulka }, null, 2) });

  const porovnane = tabulka.filter(r => r.zhoda !== '—').length;
  const nfPorovnane = tabulka.filter(r => r['zhoda netfinancie'] !== '—').length;
  testInfo.annotations.push({ type: 'poznámka', description:
    `Cenník: porovnaných ${porovnane} cien s webmi poisťovní a ${nfPorovnane} s netfinancie.sk` });
  if (stare.size) {
    testInfo.annotations.push({ type: 'varovanie', description:
      `Cenník je starší ako ${cennik.PLATNOST_DNI} dní (${[...stare].join(', ')}) – tieto ceny sa neporovnali. ` +
      'Obnov ho: npm run test:vsetky' });
  }
  const nfRozdiely = tabulka.filter(r => r['zhoda netfinancie'] === 'NIE')
    .map(r => `${r.poisťovňa} – ${r.produkt}: poistenie.sk ${r['poistenie.sk']} vs netfinancie ${r.netfinancie}`);
  if (nfRozdiely.length) {
    testInfo.annotations.push({ type: 'varovanie', description: `Netfinancie (cenník) má inú cenu:\n${nfRozdiely.join('\n')}` });
  }
}
