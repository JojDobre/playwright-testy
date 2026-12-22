// =============================================================
// Cenník poisťovní – uložené ceny z webov poisťovní a netfinancie.sk
// =============================================================
//
// Prečo: volať kalkulačky poisťovní pri každom teste je pomalé a zaťažuje
// ich weby. Testy ziskanie-cien/ (jeden na poisťovňu a scenár) ich zavolajú
// raz a ceny uložia sem; VŠETKY ostatné testy potom porovnávajú ceny
// na poistenie.sk už len s cenníkom – bez jediného volania na poisťovňu.
//
// Kde: ceny-poistovni/<ID scenára>.json  (napr. ceny-poistovni/TOP-001.json)
//   – jeden súbor na scenár, aby si paralelné testy neprepisovali dáta
//   – súbory môžeš commitnúť → cenník majú aj kolegovia a GitHub Actions
//
// Obsah súboru:
//   {
//     scenar: 'TOP-001', odtlacok: {...vstupy scenára...}, termin: {...},
//     poistovne: {
//       ALLIANZ: { poistovna, kalkulacka, popis, zistene: '2026-12-14T…',
//                  ceny: { 'KLUC PRODUKTU': { produkt, cena } } },   // cena v centoch
//       …
//     },
//     netfinancie: { zistene, ponuky: [{ poistovna, produkt, cena }] }
//   }
//
// Platnosť: ceny staršie ako CENNIK_PLATNOST_DNI (predvolene 7 dní) sa porovnajú
// tiež, ale v reporte je varovanie, že treba spustiť ziskanie-cien.
// Ak sa zmení zadanie scenára (vek, krajina, dni…), cenník scenára neplatí.

const fs = require('fs');
const path = require('path');

const PRIECINOK = path.resolve(__dirname, '..', '..', 'ceny-poistovni');
const PLATNOST_DNI = Number(process.env.CENNIK_PLATNOST_DNI || 7);

// Vstupy, od ktorých závisí cena – ak sa zmenia, starý cenník neplatí
function odtlacok(scenar) {
  const { destinacia, ucel, typCesty, dni, veky, rodina = false, sport = false } = scenar;
  return { destinacia, ucel, typCesty, dni, veky, rodina, sport };
}

const subor = scenar => path.join(PRIECINOK, `${scenar.id}.json`);

// null = súbor neexistuje. Poškodený súbor (napr. značky konfliktu z gitu)
// je chyba – inak by ho uloženie ticho prepísalo a zmazalo ceny ostatných.
function precitaj(scenar) {
  let text;
  try {
    text = fs.readFileSync(subor(scenar), 'utf8');
  } catch (chyba) {
    if (chyba.code === 'ENOENT') return null;
    throw chyba;
  }
  try {
    return JSON.parse(text);
  } catch (chyba) {
    throw new Error(`Cenník ceny-poistovni/${scenar.id}.json je poškodený: ${chyba.message}`);
  }
}

// Ceny jedného scenára zapisuje viac testov naraz (každá poisťovňa vlastný) →
// čítanie + zápis súboru robí vždy len jeden, ostatné chvíľu počkajú.
// Zámok starší ako 10 s ostal po prerušenom teste → zruší sa.
function soZamkom(scenar, praca) {
  const zamok = `${subor(scenar)}.zamok`;
  fs.mkdirSync(PRIECINOK, { recursive: true });
  const koniec = Date.now() + 20_000;
  for (;;) {
    try {
      fs.mkdirSync(zamok);
      break;
    } catch (chyba) {
      // EPERM/EACCES: Windows, keď iný proces zámok práve maže
      if (!['EEXIST', 'EPERM', 'EACCES'].includes(chyba.code) || Date.now() > koniec) throw chyba;
      const vek = Date.now() - (fs.statSync(zamok, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (vek > 10_000) fs.rmSync(zamok, { recursive: true, force: true });
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try {
    return praca();
  } finally {
    fs.rmSync(zamok, { recursive: true, force: true });
  }
}

// Uloží ceny zo scenára. Poisťovňa, ktorej kalkulačka tentoraz zlyhala,
// si v súbore nechá staršie ceny (s ich dátumom zistenia).
//   poistovne: { ZNACKA: { poistovna, kalkulacka, popis, ceny: { kluc: { produkt, cena } } } }
//   netfinancie: [{ poistovna, produkt, cena }] alebo null
function uloz(scenar, ceny) {
  return soZamkom(scenar, () => zapis(scenar, ceny));
}

function zapis(scenar, { termin, poistovne = {}, netfinancie = null }) {
  const teraz = new Date().toISOString();
  const stary = precitaj(scenar);
  const rovnakyScenar = stary && JSON.stringify(stary.odtlacok) === JSON.stringify(odtlacok(scenar));

  const data = {
    scenar: scenar.id,
    popis: scenar.popis,
    odtlacok: odtlacok(scenar),
    termin,
    poistovne: rovnakyScenar ? { ...stary.poistovne } : {},
    netfinancie: rovnakyScenar ? stary.netfinancie ?? null : null,
  };
  for (const [znacka, p] of Object.entries(poistovne)) {
    data.poistovne[znacka] = { ...p, zistene: teraz };
  }
  if (netfinancie) data.netfinancie = { zistene: teraz, ponuky: netfinancie };

  // Najprv vedľajší súbor, potom premenovanie – kto číta, nikdy nevidí polovicu
  const docasny = `${subor(scenar)}.tmp`;
  fs.writeFileSync(docasny, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(docasny, subor(scenar));
  return data;
}

const vekDni = iso => (Date.now() - new Date(iso).getTime()) / 86_400_000;
const datum = iso => new Date(iso).toLocaleDateString('sk-SK');

// Načíta cenník scenára. Vráti { data, problem } – problem je text, prečo
// cenník chýba alebo neplatí (vtedy data = null).
function nacitaj(scenar) {
  let data;
  try {
    data = precitaj(scenar);
  } catch (chyba) {
    return { data: null, problem: chyba.message };
  }
  if (!data) {
    return { data: null, problem: `Cenník pre ${scenar.id} chýba – spusti: ${prikaz('ziskanie-cien', scenar)}` };
  }
  if (JSON.stringify(data.odtlacok) !== JSON.stringify(odtlacok(scenar))) {
    return { data: null, problem: `Cenník pre ${scenar.id} je pre iné zadanie scenára – spusti: ${prikaz('ziskanie-cien', scenar)}` };
  }
  return { data, problem: null };
}

// Príkaz, ktorým sa cena získa (do hlášok v reporte)
const prikaz = (test, scenar) => `npx playwright test --project=poistenie ${test} -g "${scenar.id} "`;

// Je zápis (poisťovňa alebo netfinancie) ešte platný?
function platny(zapis) {
  return zapis?.zistene && vekDni(zapis.zistene) <= PLATNOST_DNI;
}

function popisVeku(zapis) {
  return zapis?.zistene ? `z ${datum(zapis.zistene)}` : 'bez dátumu';
}

module.exports = { PRIECINOK, PLATNOST_DNI, uloz, nacitaj, platny, popisVeku, odtlacok, prikaz };

// =============================================================
// Kontrola kariet na poistenie.sk voči cenníku
// (kalkulacka-scenare.spec.js, pc/, mobil/ – cez helpers/sady.js)
// =============================================================
//
// 1. POISŤOVNE – každá poisťovňa z cenníka, ktorú poistenie.sk predáva
//    (je v katalógu /api/products), sa musí zobraziť:
//      • chýba                                    → CHYBA
//      • chýba, lebo poistenie.sk API pre toto zadanie
//        vrátilo „produkt toto neponúka“ (HTTP 422,
//        napr. „does not offer family insurance“) → varovanie (pravidlo webu)
//      • zobrazila sa navyše (nie je v cenníku)   → varovanie
// 2. CENY – každá karta, ktorá má v cenníku cenu:
//      • web poisťovne (Allianz, Európska, Union) iná → CHYBA
//      • netfinancie.sk iná                          → CHYBA
//        (CENNIK_NETFINANCIE=varovanie → len varovanie)
//    Union: aj krytie 250 000 € / 1 000 000 € / skutočné náklady (prepne sa na karte).
// 3. Cenník chýba alebo je pre iné zadanie → CHYBA. Starší ako
//    CENNIK_PLATNOST_DNI → porovná sa aj tak, s varovaním.

const NETFINANCIE_JE_CHYBA = (process.env.CENNIK_NETFINANCIE || '').toLowerCase() !== 'varovanie';

async function porovnajKarty(page, api, scenar, karty, testInfo) {
  const { test, expect } = require('@playwright/test');
  const k = require('./kalkulacka');
  const nf = require('./netfinancie');
  const union = require('./union');

  const { POISTOVNE } = require('./ziskanie');

  const vysledok = { subor: `ceny-poistovni/${scenar.id}.json`, problem: null, tabulka: [], chybajuce: [], navyse: [] };
  const prilož = () => testInfo.attach('cennik-porovnanie.json', {
    contentType: 'application/json', body: JSON.stringify(vysledok, null, 2) });

  const { data, problem } = nacitaj(scenar);
  if (!data) {
    vysledok.problem = problem;
    expect.soft(null, problem).not.toBeNull();
    await prilož();
    return vysledok;
  }

  // Karty + odpoveď API (karta „opakované cesty“ patrí k výpočtu s typom cesty 2)
  const ponuky = karty
    .map(karta => ({ ...karta, api: api.ceny.get(`${karta.produktId}|${karta.opakovaneCesty ? 2 : scenar.typCesty}`) }))
    .filter(p => p.api);

  // ---------- 1. poisťovne ----------
  await test.step('Cenník: zobrazené poisťovne', async () => {
    const naPoisteniSk = new Set([...api.produkty.values()].map(p => p.poistovna).filter(Boolean).map(nf.znacka));
    const zCenniku = new Set([
      ...Object.keys(data.poistovne ?? {}),
      ...(data.netfinancie?.ponuky ?? []).map(n => nf.znacka(n.poistovna)),
    ]);
    // bez katalógu (nenačítal sa) nevieme, čo poistenie.sk predáva → berieme celý cenník
    const ocakavane = [...zCenniku].filter(z => !naPoisteniSk.size || naPoisteniSk.has(z)).sort();
    const zobrazene = new Set(ponuky.map(p => nf.znacka(p.api.poistovna)));

    for (const z of ocakavane) {
      if (zobrazene.has(z)) continue;
      // Produkty poisťovne v katalógu a čo na ne povedalo API
      const produkty = [...api.produkty.values()].filter(p => p.poistovna && nf.znacka(p.poistovna) === z);
      const dovody = [];
      let lenNeponuka = produkty.length > 0;
      for (const p of produkty) {
        const typy = p.typyCesty.length ? p.typyCesty : [scenar.typCesty];
        for (const typ of typy) {
          const kluc = `${p.id}|${typ}`;
          if (api.nedostupne.has(kluc)) dovody.push(`${p.produkt}: ${api.nedostupne.get(kluc)}`);
          else if (api.chyby.has(kluc)) { lenNeponuka = false; dovody.push(`${p.produkt}: ${api.chyby.get(kluc)}`); }
          else if (api.ceny.has(kluc)) { lenNeponuka = false; dovody.push(`${p.produkt}: API vrátilo cenu, ale karta sa nezobrazila`); }
        }
      }
      if (!dovody.length) lenNeponuka = false;
      const text = `Poisťovňa ${z} je v cenníku, ale na poistenie.sk sa nezobrazila` +
        (dovody.length ? `:\n  • ${[...new Set(dovody)].join('\n  • ')}` : ' (API na ňu nevrátilo nič)');
      vysledok.chybajuce.push({ znacka: z, chyba: !lenNeponuka, text });
      if (lenNeponuka) {
        testInfo.annotations.push({ type: 'varovanie', description: `${text}\n→ poistenie.sk ju pre toto zadanie neponúka (pravidlo webu, nie chyba zobrazenia)` });
      } else {
        expect.soft(null, text).not.toBeNull();
      }
    }

    vysledok.navyse = [...zobrazene].filter(z => !zCenniku.has(z)).sort();
    if (vysledok.navyse.length) {
      testInfo.annotations.push({ type: 'varovanie', description:
        `Na poistenie.sk je navyše poisťovňa, ktorá v cenníku nie je: ${vysledok.navyse.join(', ')}` });
    }
    await test.step(`Očakávané: ${ocakavane.join(', ') || '—'} · zobrazené: ${[...zobrazene].sort().join(', ') || '—'}`, async () => {});
  });

  // ---------- 2. ceny ----------
  // Union: krytie 250 000 € / 1 000 000 € / skutočné náklady sa prepne priamo na karte
  // poistenie.sk (žiadne volanie na Union) a porovná s cenníkom
  const naPorovnanie = ponuky.filter(p => !p.opakovaneCesty);
  if (data.poistovne?.UNION && naPorovnanie.some(p => nf.znacka(p.api.poistovna) === 'UNION')) {
    try {
      for (const v of await union.doplnPoistenie(page, api, scenar)) {
        naPorovnanie.push({ cena: v.cena, api: { poistovna: 'Union poisťovňa', produkt: v.produkt } });
      }
    } catch (chyba) {
      testInfo.annotations.push({ type: 'varovanie', description:
        `Union: krytie na karte poistenie.sk sa nepodarilo prepnúť – ${String(chyba.message ?? chyba).split('\n')[0]}` });
    }
  }

  // Zobrazená poisťovňa, ktorej cenu z webu ešte nikto nezískal → varovanie, čo spustiť
  for (const z of new Set(naPorovnanie.map(p => nf.znacka(p.api.poistovna)))) {
    const p = Object.values(POISTOVNE).find(x => x.znacka === z);
    if (!p || p.cezNetfinancie || data.poistovne?.[z] || p.nepodporovane(scenar)) continue;
    testInfo.annotations.push({ type: 'varovanie', description:
      `Cenník nemá cenu z webu ${p.nazov} – získaš ju: ${prikaz(p.subor, scenar)}` });
  }

  const stare = new Set();
  await test.step('Cenník: ceny', async () => {
    for (const p of naPorovnanie) {
      const znacka = nf.znacka(p.api.poistovna);
      const riadok = {
        poisťovňa: p.api.poistovna, produkt: p.api.produkt, 'poistenie.sk': k.formatCeny(p.cena),
        'web poisťovne': '—', zhoda: '—', netfinancie: '—', 'zhoda netfinancie': '—',
      };

      // Web poisťovne
      const zapis = data.poistovne?.[znacka];
      const web = zapis?.ceny?.[k.normalizuj(p.api.produkt)];
      if (web?.cena != null) {
        if (!platny(zapis)) stare.add(`${zapis.kalkulacka} ${popisVeku(zapis)}`);
        // tolerancia (Union pri rodine: cent na osobu – viď helpers/union.js)
        const tolerancia = zapis.tolerancia ?? 0;
        const sedi = p.cena != null && Math.abs(p.cena - web.cena) <= tolerancia;
        riadok['web poisťovne'] = `${k.formatCeny(web.cena)} (${zapis.kalkulacka}, ${popisVeku(zapis)})`;
        riadok.zhoda = sedi ? 'áno' : 'NIE';
        await test.step(`${sedi ? '✔' : '✘'} ${p.api.poistovna} – ${p.api.produkt}: poistenie.sk ${k.formatCeny(p.cena)} vs cenník ${k.formatCeny(web.cena)}`, async () => {});
        expect.soft(sedi, `${p.api.poistovna} – ${p.api.produkt}: poistenie.sk ${k.formatCeny(p.cena)} vs ` +
          `cenník ${zapis.kalkulacka} ${k.formatCeny(web.cena)} (${popisVeku(zapis)})` +
          (tolerancia ? `, povolený rozdiel ${tolerancia} ct` : '')).toBe(true);
      }

      // netfinancie.sk
      const nfZapis = data.netfinancie;
      const nfPonuka = nfZapis?.ponuky ? nf.najdiPonuku(nfZapis.ponuky, p.api.poistovna, p.api.produkt) : null;
      if (nfPonuka?.cena != null) {
        if (!platny(nfZapis)) stare.add(`netfinancie ${popisVeku(nfZapis)}`);
        const sedi = nfPonuka.cena === p.cena;
        riadok.netfinancie = `${k.formatCeny(nfPonuka.cena)} (${popisVeku(nfZapis)})`;
        riadok['zhoda netfinancie'] = sedi ? 'áno' : 'NIE';
        await test.step(`${sedi ? '✔' : NETFINANCIE_JE_CHYBA ? '✘' : '⚠'} netfinancie: ${p.api.poistovna} – ${p.api.produkt}: poistenie.sk ${k.formatCeny(p.cena)} vs ${k.formatCeny(nfPonuka.cena)}`, async () => {});
        const sprava = `${p.api.poistovna} – ${p.api.produkt}: poistenie.sk ${k.formatCeny(p.cena)} vs netfinancie ${k.formatCeny(nfPonuka.cena)} (${popisVeku(nfZapis)})`;
        if (NETFINANCIE_JE_CHYBA) expect.soft(sedi, sprava).toBe(true);
        else if (!sedi) testInfo.annotations.push({ type: 'varovanie', description: sprava });
      }
      vysledok.tabulka.push(riadok);
    }
  });

  console.log(`\n----- ${scenar.id} – porovnanie s cenníkom (${vysledok.subor}) -----`);
  console.table(vysledok.tabulka);
  await prilož();

  const porovnane = vysledok.tabulka.filter(r => r.zhoda !== '—').length;
  const nfPorovnane = vysledok.tabulka.filter(r => r['zhoda netfinancie'] !== '—').length;
  testInfo.annotations.push({ type: 'poznámka', description:
    `Cenník: porovnaných ${porovnane} cien s webmi poisťovní a ${nfPorovnane} s netfinancie.sk` });
  if (stare.size) {
    testInfo.annotations.push({ type: 'varovanie', description:
      `Cenník je starší ako ${PLATNOST_DNI} dní (${[...stare].join(', ')}) – ceny sa porovnali, ale mohli sa medzitým zmeniť. ` +
      `Obnov ho: ${prikaz('ziskanie-cien', scenar)}` });
  }
  return vysledok;
}

module.exports.porovnajKarty = porovnajKarty;
