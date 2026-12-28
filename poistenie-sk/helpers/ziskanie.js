// =============================================================
// Získanie cien z webov poisťovní → cenník ceny-poistovni/<ID>.json
// (testy v priečinku ziskanie-cien/)
// =============================================================
//
// JEDINÉ miesto, kde sa volajú weby poisťovní (poistenie.sk sa tu neotvára).
//
//   ziskanie-cien-vsetky   jeden test na scenár prejde Union, Allianz,
//                          netfinancie.sk (AXA) a Európsku – hlavný test
//   ziskanie-cien-union …  to isté len pre jednu poisťovňu
//
//   npx playwright test --project=poistenie ziskanie-cien-vsetky -g "EXT-026 "
//
// Pri každej poisťovni sa do cenníka aj do reportu zapíše STAV a DÔVOD:
//   ok           cena sa našla
//   neponuka     poisťovňa toto zadanie neponúka (napr. celoročné pre seniorov);
//                prípadná stará cena sa z cenníka zmaže
//   nenastavene  chýba nastavenie (kontakt pre celoročné Union v .env)
//   chyba        web zlyhal → test spadne, v cenníku ostane stará cena
// Zlyhanie jednej poisťovne nezastaví ostatné.
//
// Všetky ostatné testy (kalkulacka-scenare, porovnanie-*, pc/, mobil/)
// porovnávajú poistenie.sk už len s týmto cenníkom.
//
// AXA: jej web má iné zľavy ako poistenie.sk, preto sa ceny berú z porovnávača
// netfinancie.sk. Ten jedným výpočtom vráti ponuky všetkých poisťovní –
// uložia sa všetky (časť „netfinancie“ v cenníku), ostatné len pre informáciu.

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
    cezNetfinancie: true, nepodporovane: nf.nepodporovane,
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

const POPIS_STAVU = { ok: 'cena nájdená', neponuka: 'neponúka', nenastavene: 'chýba nastavenie', chyba: 'CHYBA' };

// Ceny jednej poisťovne pre jeden scenár: zavolá jej web a výsledok uloží do cenníka.
// Nikdy nespadne – vráti { stav, dovod, riadky: [{ produkt, cena }] }.
async function ziskajPoistovnu(p, stranka, scenar) {
  const vysledok = await zavolajWeb(p, stranka, scenar);
  const { zmena = {}, stav } = vysledok;
  let { dovod } = vysledok;
  const riadky = vysledok.riadky ?? [];

  if (stav === 'chyba' || stav === 'nenastavene') {
    const stare = zCennika(cennik.nacitaj(scenar).data, p);
    if (stare) dovod += ` (v JSON ostáva staršia cena ${cennik.popisVeku(stare.zapis)})`;
  }
  cennik.uloz(scenar, {
    termin: k.terminCesty(scenar.dni), ...zmena,
    zmaz: stav === 'neponuka' ? [p.znacka] : [],
    stav: { [p.znacka]: { stav, dovod: dovod ?? null } },
  });
  return { stav, dovod, riadky, ine: vysledok.ine ?? [] };
}

async function zavolajWeb(p, stranka, scenar) {
  const neponuka = p.nepodporovane(scenar);
  if (neponuka) return { stav: 'neponuka', dovod: neponuka };
  const nastavenie = p.chybaNastavenie?.(scenar);
  if (nastavenie) return { stav: 'nenastavene', dovod: nastavenie };

  const naRiadky = ceny => Object.entries(ceny).map(([kluc, cena]) => ({ produkt: nazovProduktu(p, kluc), cena }));
  try {
    const page = await stranka();
    if (p.cezNetfinancie) {
      const ponuky = (await nf.vypocitajNetfinancie(page, scenar))
        .map(n => ({ poistovna: n.poistovna, produkt: n.produkt, cena: n.cena ?? null }));
      const riadky = naRiadky(nf.cenyPoistovne(ponuky, p.znacka));
      const ine = ponuky.filter(n => nf.znacka(n.poistovna) !== p.znacka);
      return riadky.length
        ? { stav: 'ok', riadky, ine, zmena: { netfinancie: ponuky } }
        : { stav: 'neponuka', ine, zmena: { netfinancie: ponuky }, dovod:
            `netfinancie.sk pre toto zadanie neukázalo ponuku ${p.nazov} (ponúkli len: ` +
            `${[...new Set(ine.map(n => n.poistovna))].join(', ') || 'nikto'})` };
    }
    const ceny = Object.fromEntries(Object.entries(await p.vypocitaj(page, scenar)).filter(([, c]) => c != null));
    if (!Object.keys(ceny).length) return { stav: 'neponuka', dovod: `web ${p.nazov} pre toto zadanie neukázal žiadnu cenu` };
    return {
      stav: 'ok', riadky: naRiadky(ceny),
      zmena: { poistovne: { [p.znacka]: {
        poistovna: p.poistovna, kalkulacka: p.nazov, popis: popisCeny(p, scenar),
        tolerancia: p.tolerancia?.(scenar) ?? 0,
        ceny: Object.fromEntries(Object.entries(ceny).map(([kluc, cena]) => [kluc, { produkt: nazovProduktu(p, kluc), cena }])),
      } } },
    };
  } catch (chyba) {
    const text = String(chyba.message ?? chyba).replace(/\x1b\[[0-9;]*m/g, '').split('\n')[0].replace(/^Error: /, '');
    // Prerušený beh (zavreté okno, Stop v UI) nič nehovorí o poisťovni → neukladať
    if (/browser has been closed/i.test(text)) throw chyba;
    // Web sám povedal, že pre zadanie nič nemá (napr. Európska „nenašli sa produkty“)
    return { stav: chyba.neponuka ? 'neponuka' : 'chyba', dovod: text };
  }
}

// Výsledky do reportu: tabuľka (ziskanie.json), ceny a dôvody
async function zapisVysledky(testInfo, scenar, vysledky) {
  const tabulka = vysledky.flatMap(({ p, v }) => {
    const zaklad = { poisťovňa: p.nazov + (p.cezNetfinancie ? ' (netfinancie.sk)' : ''), stav: POPIS_STAVU[v.stav] };
    return v.riadky.length
      ? v.riadky.map(x => ({ ...zaklad, produkt: x.produkt, cena: k.formatCeny(x.cena), dôvod: '' }))
      : [{ ...zaklad, produkt: '—', cena: '—', dôvod: v.dovod }];
  });
  const ine = vysledky.flatMap(({ v }) => v.ine).map(n => ({ poisťovňa: n.poistovna, produkt: n.produkt, cena: k.formatCeny(n.cena) }));

  console.log(`\n===== ${scenar.id} – ${scenar.popis} – ceny z webov poisťovní =====`);
  console.table(tabulka);
  await testInfo.attach('ziskanie.json', { contentType: 'application/json', body: JSON.stringify({
    subor: `ceny-poistovni/${scenar.id}.json`, tabulka, ine,
    suhrn: vysledky.map(({ p, v }) => v.stav === 'ok' ? `${p.nazov} ✔ ${v.riadky.map(x => k.formatCeny(x.cena)).join(' / ')}`
      : `${p.nazov} ${v.stav === 'chyba' ? '✘' : '–'} ${v.dovod}`),
  }, null, 2) });
  for (const { p, v } of vysledky) {
    if (v.stav !== 'ok') testInfo.annotations.push({ type: 'varovanie', description: `${p.nazov} – ${POPIS_STAVU[v.stav]}: ${v.dovod}` });
  }
}

const krok = (p, v) => `${v.stav === 'ok' ? '✔' : v.stav === 'chyba' ? '✘' : '–'} ${p.nazov}: ` +
  (v.stav === 'ok' ? v.riadky.map(x => `${x.produkt} ${k.formatCeny(x.cena)}`).join(', ') : `${POPIS_STAVU[v.stav]} – ${v.dovod}`);

// testyZiskanieCien('union')  – len jedna poisťovňa
// testyZiskanieCien('vsetky') – každý scenár prejde všetky poisťovne za sebou
function testyZiskanieCien(id) {
  // Európska posledná: pri captche čaká na ručné vyriešenie, ostatné sú už uložené
  const poistovne = id === 'vsetky' ? ['union', 'allianz', 'axa', 'europska'].map(x => POISTOVNE[x]) : [POISTOVNE[id]];
  const nazov = id === 'vsetky' ? 'všetky poisťovne' : POISTOVNE[id].nazov;

  // Kliknutie na webe poisťovne nesmie čakať donekonečna (vyzeralo by to ako zaseknuté)
  test.use({ actionTimeout: 30_000, navigationTimeout: 60_000 });

  test.describe(`Získanie cien – ${nazov}`, { tag: '@ziskanie-cien' }, () => {
    // Európska: ručné vyriešenie captchy môže trvať 5 minút
    const minut = id === 'vsetky' ? 25 : id === 'europska' ? 12 : 5;
    test.describe.configure({ mode: 'parallel', timeout: minut * 60_000 });

    for (const scenar of scenare) {
      test(`${scenar.id} – ${nazov} – ${scenar.popis}`, async ({ context }, testInfo) => {
        await testInfo.attach('scenar.json', { contentType: 'application/json', body: JSON.stringify(scenar) });
        const vysledky = [];
        for (const p of poistovne) {
          await test.step(`${p.nazov}${p.cezNetfinancie ? ' (cez netfinancie.sk)' : ''}`, async () => {
            let page = null;
            const v = await ziskajPoistovnu(p, async () => (page = await context.newPage()), scenar);
            vysledky.push({ p, v });
            await test.step(krok(p, v), async () => {});
            if (page && v.stav === 'chyba') {
              const snimka = await page.screenshot({ type: 'jpeg', quality: 70, timeout: 10_000 }).catch(() => null);
              if (snimka) await testInfo.attach(`${p.nazov}.jpg`, { contentType: 'image/jpeg', body: snimka });
            }
            await page?.close();
          });
        }
        await zapisVysledky(testInfo, scenar, vysledky);

        // Len jedna poisťovňa a tá scenár neponúka → preskočený s dôvodom
        if (vysledky.length === 1 && ['neponuka', 'nenastavene'].includes(vysledky[0].v.stav)) {
          test.skip(true, vysledky[0].v.dovod);
        }
        for (const { p, v } of vysledky) {
          expect.soft(v.stav, `${p.nazov}: cena sa nezískala – ${v.dovod}`).not.toBe('chyba');
        }
      });
    }
  });
}

const nazovProduktu = (p, kluc) => p.nazvy.find(n => k.normalizuj(n) === kluc) ?? kluc;

module.exports = { POPIS_STAVU, POISTOVNE, testyZiskanieCien, zCennika, popisCeny };
