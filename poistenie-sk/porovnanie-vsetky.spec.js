// =============================================================
// Porovnanie cien: poistenie.sk vs. VŠETKY zobrazené poisťovne + netfinancie.sk
// =============================================================
//
// Pre každý scenár:
//   1. vyplní poistenie.sk a načíta ceny všetkých poisťovní
//   2. pre KAŽDÚ poisťovňu, ktorá sa zobrazila a má online kalkulačku
//      (Allianz, Európska, Union), vypočíta cenu na jej webe a porovná ju
//   3. všetky ceny porovná aj s porovnávačom netfinancie.sk
//   4. ceny z webov poisťovní a netfinancie uloží do cenníka
//      ceny-poistovni/<ID>.json (helpers/cennik.js) – kalkulacka-scenare.spec.js
//      s ním potom porovnáva ceny bez volania na poisťovne
//
// AXA: zatiaľ sa porovnáva LEN s netfinancie.sk (web AXA má iné zľavy –
//      na poistenie.sk −50 %, na webe AXA −30 % – a prepočet nesedel).
//      Kalkulačku AXA je možné vrátiť do zoznamu KALKULACKY nižšie.
//
// Union: poistenie.sk predáva len liečebné náklady (výber krytia na karte),
//      web Union balíky – porovnáva sa cena liečebných nákladov pri rovnakom
//      krytí (250 000 € / 1 000 000 € / skutočné náklady). Celoročné Union
//      sa zatiaľ preskakuje (web pýta e-mail a telefón).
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
const allianz = require('./helpers/allianz');
const europska = require('./helpers/europska');
const union = require('./helpers/union');
const nf = require('./helpers/netfinancie');
const cennik = require('./helpers/cennik');

// Kliknutie / vyplnenie na webe poisťovne nesmie čakať donekonečna (bez limitu by
// čakalo až do konca testu = 15 min a vyzeralo by to ako zaseknuté). Po 30 s akcia
// zlyhá, kalkulačka danej poisťovne sa zapíše ako chyba a test pokračuje ďalej.
test.use({ actionTimeout: 30_000, navigationTimeout: 60_000 });

const NETFINANCIE_ROZDIEL_JE_CHYBA = false;
const TOLERANCIA = 0; // centy – povolený rozdiel ceny s webom poisťovne

europska.nastavenia.captchaJeChyba = true;


const KALKULACKY = [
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
  {
    // poistenie.sk predáva Union po zložkách – porovnáva sa cena liečebných
    // nákladov pri rovnakom krytí (viď helpers/union.js)
    nazov: 'Union', znacka: 'UNION',
    vypocitaj: union.vypocitajUnion, nepodporovane: union.nepodporovane,
    doplnPoistenie: union.doplnPoistenie, nemaNaWebe: union.nemaNaWebe,
    ocakavana: c => c, naWebe: c => c, popis: 'cena liečebných nákladov v balíku Union',
    tolerancia: union.tolerancia,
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
      const doCenniku = {};   // ceny z webov poisťovní → ceny-poistovni/<ID>.json
      const znackyNaPoistenie = [...new Set(ponuky.map(p => p.znacka))];

      for (const znacka of znackyNaPoistenie) {
        const mojeh = ponuky.filter(p => p.znacka === znacka);
        const kal = KALKULACKY.find(x => x.znacka === znacka);
        const poistovna = mojeh[0].poistovna;

        if (!kal) {
          kalkulacky.push(znacka === 'AXA'
            ? { poistovna, stav: 'len netfinancie', sprava: 'AXA sa zatiaľ porovnáva len s netfinancie.sk' }
            : { poistovna, stav: 'bez kalkulačky', sprava: 'online kalkulačka tejto poisťovne zatiaľ nie je v testoch' });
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

        // Do cenníka – cena, ktorú má mať poistenie.sk (podľa webu poisťovne)
        if (ceny) {
          doCenniku[znacka] = {
            poistovna, kalkulacka: kal.nazov, popis: kal.popis,
            tolerancia: kal.tolerancia?.(scenar) ?? TOLERANCIA,
            ceny: Object.fromEntries(Object.entries(ceny)
              .filter(([, c]) => c != null)
              .map(([kl, c]) => [kl, { produkt: mojeh.find(p => p.kluc === kl)?.produkt ?? kl, cena: kal.ocakavana(c) }])),
          };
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
            nemaNaWebe: p && bezna == null ? kal.nemaNaWebe?.(kluc) ?? null : null,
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

      // ---------- 4. uloženie do cenníka ----------
      await test.step('Uloženie cien do cenníka', () => {
        cennik.uloz(scenar, {
          termin: k.terminCesty(scenar.dni),
          poistovne: doCenniku,
          netfinancie: nfPonuky?.map(n => ({ poistovna: n.poistovna, produkt: n.produkt, cena: n.cena ?? null })) ?? null,
        });
        testInfo.annotations.push({ type: 'poznámka', description:
          `Cenník uložený: ceny-poistovni/${scenar.id}.json (${Object.keys(doCenniku).join(', ') || 'žiadna kalkulačka'}` +
          `${nfPonuky ? ', netfinancie' : ''})` });
      });

      // ---------- 5. tabuľka a kontrola ----------
      const tabulka = riadky.map(r => {
        const nfPonuka = nfPonuky ? nf.najdiPonuku(nfPonuky, r.poistovna, r.produkt) : undefined;
        const webZhoda = r.web === undefined ? '—'
          : r.volitelny ? 'len ' + r.kalkulacka.nazov
          : r.nemaNaWebe ? 'web nemá'
          : (r.poistenie == null && r.ocakavana == null) ? '—'
          : rovnake(r.poistenie, r.ocakavana, r.kalkulacka.tolerancia?.(scenar) ?? TOLERANCIA) ? 'áno' : 'NIE';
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
