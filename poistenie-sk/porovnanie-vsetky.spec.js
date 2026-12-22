// =============================================================
// Porovnanie cien: poistenie.sk vs. VŠETKY zobrazené poisťovne + netfinancie.sk
// =============================================================
//
// Pre každý scenár:
//   1. vyplní poistenie.sk a načíta ceny všetkých poisťovní
//   2. pre KAŽDÚ zobrazenú poisťovňu (Allianz, Európska, Union) porovná jej
//      ceny s cenníkom ceny-poistovni/<ID>.json – aj produkty, ktoré má len
//      jedna strana
//   3. všetky ceny porovná aj s netfinancie.sk (tiež z cenníka)
//
// Weby poisťovní sa tu NEVOLAJÚ – ceny do cenníka získavajú testy
// ziskanie-cien/ (helpers/ziskanie.js). Keď cena v cenníku chýba, test
// spadne a v hláške je príkaz, ktorým sa získa.
//
// AXA: porovnáva sa LEN s netfinancie.sk (web AXA má iné zľavy).
//
// Union krátkodobé: poistenie.sk predáva len liečebné náklady (výber krytia na
//      karte), web Union balíky – porovnáva sa cena liečebných nákladov pri
//      rovnakom krytí (250 000 € / 1 000 000 € / skutočné náklady).
// Union celoročné: porovnávajú sa balíky Štandard / Komfort / Premium.
//
// Netfinancie: ponuka sa páruje podľa poisťovne a názvu produktu. Produkt,
// ktorý netfinancie nemá, sa len zapíše. Rozdiel ceny je zatiaľ VAROVANIE
// (NETFINANCIE_ROZDIEL_JE_CHYBA), lebo netfinancie môže mať vlastné zľavy.
//
// Spustenie:  npm run test:vsetky        (UI: npm run test:vsetky:ui)

const { test, expect } = require('@playwright/test');
const scenare = [
  ...require('./data/scenare'),
  ...require('./data/scenare-rozsirene'),
];
const k = require('./helpers/kalkulacka');
const nf = require('./helpers/netfinancie');
const cennik = require('./helpers/cennik');
const { POISTOVNE, zCennika, popisCeny } = require('./helpers/ziskanie');

const NETFINANCIE_ROZDIEL_JE_CHYBA = false;
const rovnake = (a, b, tolerancia = 0) => a != null && b != null && Math.abs(a - b) <= tolerancia;

test.describe('Porovnanie cien – poistenie.sk vs všetky poisťovne a netfinancie.sk', () => {
  test.describe.configure({ mode: 'parallel', timeout: 240_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – všetky poisťovne`, async ({ page }, testInfo) => {
      await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });

      // ---------- 1. poistenie.sk ----------
      const api = k.sledujApi(page);
      const ciel = { ...scenar, produkt: null };
      await test.step('poistenie.sk – krok 1', () => k.vyplnKrok1(page, scenar));
      await test.step('poistenie.sk – načítanie cien', async () => {
        await k.nacitajCeny(page, api, ciel);
        if (scenar.sport) await k.zapniSporty(page, api, ciel);
      });

      const ponuky = await test.step('poistenie.sk – všetky ponuky', async () => {
        const zoznam = [];
        for (const karta of await k.precitajKarty(page)) {
          const a = api.ceny.get(`${karta.produktId}|${scenar.typCesty}`);
          if (karta.opakovaneCesty || !a) continue;
          expect.soft(karta.cena, `poistenie.sk: cena na karte ${a.poistovna} ${a.produkt} = API`).toBe(a.cena);
          zoznam.push({ poistovna: a.poistovna, znacka: nf.znacka(a.poistovna), produkt: a.produkt, kluc: k.normalizuj(a.produkt), cena: karta.cena });
        }
        return zoznam;
      });
      if (api.chyby.size || api.konzola.length) {
        testInfo.annotations.push({ type: 'varovanie', description: k.popisChyb(api) });
      }
      expect.soft(ponuky.length, `poistenie.sk neukázalo žiadnu ponuku.\n${k.popisChyb(api)}`).toBeGreaterThan(0);

      // ---------- 2. ceny poisťovní z cenníka ----------
      const { data, problem } = cennik.nacitaj(scenar);
      expect.soft(problem, problem ?? '').toBeNull();
      const stare = new Set();
      const riadky = [];      // jeden riadok = jeden produkt
      const kalkulacky = [];  // stav cien každej poisťovne
      const znackyNaPoistenie = [...new Set(ponuky.map(p => p.znacka))];

      for (const znacka of znackyNaPoistenie) {
        const mojeh = ponuky.filter(p => p.znacka === znacka);
        const kal = Object.values(POISTOVNE).find(x => x.znacka === znacka && !x.cezNetfinancie);
        const poistovna = mojeh[0].poistovna;

        if (!kal) {
          kalkulacky.push(znacka === 'AXA'
            ? { poistovna, stav: 'len netfinancie', sprava: 'AXA sa zatiaľ porovnáva len s netfinancie.sk' }
            : { poistovna, stav: 'bez kalkulačky', sprava: 'online kalkulačka tejto poisťovne nie je v testoch' });
          for (const p of mojeh) riadky.push({ poistovna, produkt: p.produkt, kluc: p.kluc, poistenie: p.cena, web: undefined });
          continue;
        }

        const dovod = kal.nepodporovane(scenar);
        if (dovod) {
          kalkulacky.push({ poistovna, stav: 'preskočené', sprava: dovod });
          for (const p of mojeh) riadky.push({ poistovna, produkt: p.produkt, kluc: p.kluc, poistenie: p.cena, web: undefined });
          continue;
        }

        // Ďalšie varianty na poistenie.sk (napr. Union s iným krytím liečebných nákladov)
        if (kal.doplnPoistenie) {
          try {
            for (const d of await kal.doplnPoistenie(page, api, scenar)) {
              mojeh.push({ poistovna, znacka, produkt: d.produkt, kluc: k.normalizuj(d.produkt), cena: d.cena });
            }
          } catch (chyba) {
            const sprava = String(chyba.message ?? chyba).split('\n')[0];
            expect.soft(null, `${kal.nazov}: varianty na poistenie.sk sa nepodarilo načítať – ${sprava}`).not.toBeNull();
          }
        }

        const zaznam = zCennika(data, kal);
        const ceny = zaznam?.ceny ?? null;
        const popis = popisCeny(kal, scenar);
        if (zaznam) {
          kalkulacky.push({ poistovna, stav: 'ok', sprava: `${popis} (cenník ${cennik.popisVeku(zaznam.zapis)})` });
          if (!cennik.platny(zaznam.zapis)) stare.add(`${kal.nazov} ${cennik.popisVeku(zaznam.zapis)}`);
        } else {
          const sprava = `cenník nemá cenu – získaj ju: ${cennik.prikaz(kal.subor, scenar)}`;
          kalkulacky.push({ poistovna, stav: 'chyba', sprava });
          if (data) expect.soft(null, `${kal.nazov}: ${sprava}`).not.toBeNull();
        }

        // Produkty z oboch strán (bez tých, ktoré nemajú cenu ani na jednej strane)
        const kluce = [...new Set([...mojeh.map(p => p.kluc), ...Object.keys(ceny ?? {})])]
          .filter(kl => mojeh.some(p => p.kluc === kl && p.cena != null) || ceny?.[kl] != null);
        for (const kluc of kluce) {
          const p = mojeh.find(x => x.kluc === kluc);
          const bezna = ceny?.[kluc];
          riadky.push({
            poistovna, kalkulacka: kal, popis, tolerancia: zaznam?.tolerancia ?? 0, kluc,
            produkt: p?.produkt ?? zaznam?.zapis.ceny[kluc]?.produkt ?? kluc,
            poistenie: p?.cena ?? null,
            web: ceny ? (bezna ?? null) : undefined,
            volitelny: !p && !!kal.volitelny?.(kluc),
            nemaNaWebe: p && bezna == null ? kal.nemaNaWebe?.(kluc) ?? null : null,
          });
        }
      }

      // ---------- 3. netfinancie.sk (z cenníka) ----------
      const nfPonuky = data?.netfinancie?.ponuky ?? null;
      const nfChyba = data && !nfPonuky
        ? `cenník nemá ceny z netfinancie.sk – získaj ich: ${cennik.prikaz(POISTOVNE.axa.subor, scenar)}` : null;
      if (nfChyba) expect.soft(null, nfChyba).not.toBeNull();
      if (nfPonuky && !cennik.platny(data.netfinancie)) stare.add(`netfinancie ${cennik.popisVeku(data.netfinancie)}`);
      if (stare.size) {
        testInfo.annotations.push({ type: 'varovanie', description:
          `Cenník je starší ako ${cennik.PLATNOST_DNI} dní (${[...stare].join(', ')}) – ceny sa mohli medzitým zmeniť. ` +
          `Obnov ho: ${cennik.prikaz('ziskanie-cien', scenar)}` });
      }

      // ---------- 4. tabuľka a kontrola ----------
      const tabulka = riadky.map(r => {
        const nfPonuka = nfPonuky ? nf.najdiPonuku(nfPonuky, r.poistovna, r.produkt) : undefined;
        const webZhoda = r.web === undefined ? '—'
          : r.volitelny ? 'len ' + r.kalkulacka.nazov
          : r.nemaNaWebe ? 'web nemá'
          : (r.poistenie == null && r.web == null) ? '—'
          : rovnake(r.poistenie, r.web, r.tolerancia) ? 'áno' : 'NIE';
        const nfZhoda = nfPonuky == null ? '—'
          : !nfPonuka || r.poistenie == null ? 'nemá'
          : nfPonuka.cena === r.poistenie ? 'áno' : 'NIE';
        return {
          poisťovňa: r.poistovna,
          produkt: r.produkt,
          'poistenie.sk': k.formatCeny(r.poistenie ?? undefined),
          'web poisťovne': r.web === undefined ? '—' : k.formatCeny(r.web ?? undefined),
          rozdiel: r.poistenie != null && r.web != null ? k.formatCeny(r.poistenie - r.web) : '—',
          zhoda: webZhoda,
          netfinancie: nfPonuka ? `${k.formatCeny(nfPonuka.cena ?? undefined)}${k.normalizuj(nfPonuka.produkt) === r.kluc ? '' : ` (${nfPonuka.produkt})`}` : '—',
          'rozdiel netfinancie': nfPonuka?.cena != null && r.poistenie != null ? k.formatCeny(r.poistenie - nfPonuka.cena) : '—',
          'zhoda netfinancie': nfZhoda,
        };
      });

      console.log(`\n===== ${scenar.id} – poistenie.sk vs weby poisťovní a netfinancie.sk =====`);
      console.table(tabulka);
      console.table(kalkulacky);
      await testInfo.attach('porovnanie-vsetky.json', {
        contentType: 'application/json',
        body: JSON.stringify({ scenar, termin: k.terminCesty(scenar.dni), tabulka, kalkulacky, netfinancie: nfPonuky, netfinancieChyba: nfChyba }, null, 2),
      });

      await test.step('Kontrola: ceny na webe poisťovní', () => {
        for (const [i, r] of riadky.entries()) {
          const t = tabulka[i];
          if (t.zhoda === '—') continue;
          if (r.nemaNaWebe) {
            testInfo.annotations.push({ type: 'poznámka', description: `${r.poistovna} – ${r.produkt}: ${r.nemaNaWebe}` });
            continue;
          }
          if (r.volitelny) {
            testInfo.annotations.push({ type: 'varovanie', description:
              `${r.kalkulacka.nazov} ponúka aj ${r.produkt} za ${k.formatCeny(r.web)} – poistenie.sk tento variant neponúka` });
            continue;
          }
          expect.soft(t.zhoda, `${r.poistovna} – ${r.produkt}: poistenie.sk ${t['poistenie.sk']} vs ` +
            `${r.kalkulacka.nazov} ${t['web poisťovne']} (${r.popis})`).toBe('áno');
        }
      });

      await test.step('Kontrola: netfinancie.sk', () => {
        const rozdiely = tabulka.filter(t => t['zhoda netfinancie'] === 'NIE')
          .map(t => `${t.poisťovňa} – ${t.produkt}: poistenie.sk ${t['poistenie.sk']} vs netfinancie ${t.netfinancie}`);
        if (!rozdiely.length) return;
        if (NETFINANCIE_ROZDIEL_JE_CHYBA) {
          for (const r of rozdiely) expect.soft(r, 'netfinancie.sk má inú cenu').toBe('');
        } else {
          testInfo.annotations.push({ type: 'varovanie', description: `Netfinancie má inú cenu:\n${rozdiely.join('\n')}` });
        }
      });
    });
  }
});
