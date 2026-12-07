// =============================================================
// Porovnanie cien: poistenie.sk vs. VŠETKY zobrazené poisťovne + netfinancie.sk
// =============================================================
//
// Pre každý scenár:
//   1. vyplní poistenie.sk a načíta ceny všetkých poisťovní
//   2. pre KAŽDÚ poisťovňu, ktorá sa zobrazila a má online kalkulačku
//      (AXA, Allianz, Európska), vypočíta cenu na jej webe a porovná ju
//   3. všetky ceny porovná aj s porovnávačom netfinancie.sk
//
// AXA: na poistenie.sk je cena so zľavou 50 %, na webe AXA so zľavou 30 %.
//      Porovnáva sa preto:  poistenie.sk  =  bežná cena AXA × 0,5
//      (do tabuľky sa pre kontrolu zapíše aj cena na webe AXA = bežná × 0,7).
//
// Netfinancie: ponuka sa páruje podľa poisťovne a názvu produktu. Produkt,
// ktorý netfinancie nemá, sa len zapíše. Rozdiel ceny je zatiaľ VAROVANIE
// (NETFINANCIE_ROZDIEL_JE_CHYBA), lebo netfinancie môže mať vlastné zľavy.
//
// Kalkulačka, ktorá zlyhá (napr. captcha Európskej), neukončí test – jej chyba
// sa zapíše a ostatné poisťovne sa porovnajú ďalej.
//
// Spustenie:  npm run test:vsetky        (UI: npm run test:vsetky:ui)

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

const NETFINANCIE_ROZDIEL_JE_CHYBA = false;
const TOLERANCIA = 1; // centy – pri prepočte AXA (× 0,5) vzniká zaokrúhlenie

europska.nastavenia.captchaJeChyba = true;

const zlava = (cena, kolko) => cena == null ? null : Math.round(cena * (1 - kolko));

const KALKULACKY = [
  {
    nazov: 'AXA', znacka: 'AXA',
    vypocitaj: axa.vypocitajAxa, nepodporovane: axa.nepodporovane,
    // AXA vracia bežnú cenu → poistenie.sk má mať -50 %, web AXA ukazuje -30 %
    ocakavana: bezna => zlava(bezna, 0.5),
    naWebe: bezna => zlava(bezna, 0.3),
    popis: 'bežná cena AXA − 50 %',
  },
  {
    nazov: 'Allianz', znacka: 'ALLIANZ',
    vypocitaj: allianz.vypocitajAllianz, nepodporovane: allianz.nepodporovane,
    ocakavana: c => c, naWebe: c => c, popis: 'celková cena Allianz',
  },
  {
    nazov: 'Európska', znacka: 'EUROPSKA',
    vypocitaj: europska.vypocitajEuropska, nepodporovane: europska.nepodporovane, volitelny: europska.volitelny,
    ocakavana: c => c, naWebe: c => c, popis: 'cena Európskej',
  },
];

const rovnake = (a, b, tolerancia = 0) => a != null && b != null && Math.abs(a - b) <= tolerancia;

test.describe('Porovnanie cien – poistenie.sk vs všetky poisťovne a netfinancie.sk', () => {
  test.describe.configure({ mode: 'parallel', timeout: 15 * 60_000 });

  for (const scenar of scenare) {
    test(`${scenar.id} – ${scenar.popis} – všetky poisťovne`, async ({ page, context }, testInfo) => {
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

      // ---------- 2. weby poisťovní ----------
      const riadky = [];      // jeden riadok = jeden produkt
      const kalkulacky = [];  // stav každej kalkulačky
      const znackyNaPoistenie = [...new Set(ponuky.map(p => p.znacka))];

      for (const znacka of znackyNaPoistenie) {
        const mojeh = ponuky.filter(p => p.znacka === znacka);
        const kal = KALKULACKY.find(x => x.znacka === znacka);
        const poistovna = mojeh[0].poistovna;

        if (!kal) {
          kalkulacky.push({ poistovna, stav: 'bez kalkulačky', sprava: 'online kalkulačka tejto poisťovne zatiaľ nie je v testoch' });
          for (const p of mojeh) riadky.push({ poistovna, produkt: p.produkt, kluc: p.kluc, poistenie: p.cena, web: undefined });
          continue;
        }

        const dovod = kal.nepodporovane(scenar);
        if (dovod) {
          kalkulacky.push({ poistovna, stav: 'preskočené', sprava: dovod });
          for (const p of mojeh) riadky.push({ poistovna, produkt: p.produkt, kluc: p.kluc, poistenie: p.cena, web: undefined });
          continue;
        }

        const stranka = await context.newPage();
        let ceny = null;
        try {
          ceny = await test.step(`${kal.nazov} – online kalkulačka`, () => kal.vypocitaj(stranka, scenar));
          kalkulacky.push({ poistovna, stav: 'ok', sprava: kal.popis });
        } catch (chyba) {
          const sprava = String(chyba.message ?? chyba).split('\n')[0];
          kalkulacky.push({ poistovna, stav: 'chyba', sprava });
          expect.soft(null, `${kal.nazov}: kalkulačka zlyhala – ${sprava}`).not.toBeNull();
        } finally {
          await stranka.close().catch(() => {});
        }

        // Produkty z oboch strán (bez tých, ktoré nemajú cenu ani na jednej strane)
        const kluce = [...new Set([...mojeh.map(p => p.kluc), ...Object.keys(ceny ?? {})])]
          .filter(kl => mojeh.some(p => p.kluc === kl && p.cena != null) || ceny?.[kl] != null);
        for (const kluc of kluce) {
          const p = mojeh.find(x => x.kluc === kluc);
          const bezna = ceny?.[kluc];
          riadky.push({
            poistovna, kalkulacka: kal, produkt: p?.produkt ?? kluc, kluc,
            poistenie: p?.cena ?? null,
            web: ceny ? (bezna ?? null) : undefined,
            ocakavana: ceny ? kal.ocakavana(bezna ?? null) : undefined,
            naWebe: ceny ? kal.naWebe(bezna ?? null) : undefined,
            volitelny: !p && !!kal.volitelny?.(kluc),
          });
        }
      }

      // ---------- 3. netfinancie.sk ----------
      let nfPonuky = null;
      let nfChyba = null;
      const nfStranka = await context.newPage();
      try {
        nfPonuky = await test.step('netfinancie.sk – porovnávač', () => nf.vypocitajNetfinancie(nfStranka, scenar));
      } catch (chyba) {
        nfChyba = String(chyba.message ?? chyba).split('\n')[0];
        expect.soft(null, `netfinancie.sk zlyhala – ${nfChyba}`).not.toBeNull();
      } finally {
        await nfStranka.close().catch(() => {});
      }

      // ---------- 4. tabuľka a kontrola ----------
      const tabulka = riadky.map(r => {
        const nfPonuka = nfPonuky ? nf.najdiPonuku(nfPonuky, r.poistovna, r.produkt) : undefined;
        const webZhoda = r.web === undefined ? '—'
          : r.volitelny ? 'len ' + r.kalkulacka.nazov
          : (r.poistenie == null && r.ocakavana == null) ? '—'
          : rovnake(r.poistenie, r.ocakavana, TOLERANCIA) ? 'áno' : 'NIE';
        const nfZhoda = nfPonuky == null ? '—'
          : !nfPonuka || r.poistenie == null ? 'nemá'
          : nfPonuka.cena === r.poistenie ? 'áno' : 'NIE';
        return {
          poisťovňa: r.poistovna,
          produkt: r.produkt,
          'poistenie.sk': k.formatCeny(r.poistenie ?? undefined),
          'web poisťovne': r.web === undefined ? '—' : k.formatCeny(r.web ?? undefined),
          'očakávaná cena': r.ocakavana === undefined ? '—' : k.formatCeny(r.ocakavana ?? undefined),
          'cena na webe poisťovne': r.naWebe === undefined || r.naWebe === r.web ? '—' : k.formatCeny(r.naWebe ?? undefined),
          rozdiel: r.poistenie != null && r.ocakavana != null ? k.formatCeny(r.poistenie - r.ocakavana) : '—',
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
          if (r.volitelny) {
            testInfo.annotations.push({ type: 'varovanie', description:
              `${r.kalkulacka.nazov} ponúka aj ${r.produkt} za ${k.formatCeny(r.web)} – poistenie.sk tento variant neponúka` });
            continue;
          }
          expect.soft(t.zhoda, `${r.poistovna} – ${r.produkt}: poistenie.sk ${t['poistenie.sk']} vs ` +
            `${r.kalkulacka.nazov} ${t['očakávaná cena']} (${r.kalkulacka.popis})`).toBe('áno');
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
