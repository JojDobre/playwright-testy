// =============================================================
// Cenník poisťovní – uložené ceny z webov poisťovní a netfinancie.sk
// =============================================================
//
// Prečo: volať kalkulačky poisťovní pri každom teste je pomalé a zaťažuje
// ich weby. Testy ziskanie-cien/ ich zavolajú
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
//     netfinancie: { zistene, ponuky: [{ poistovna, produkt, cena }] },
//     stav: {   // ako dopadlo posledné získanie ceny (aj dôvod, prečo cena nie je)
//       ALLIANZ: { stav: 'ok' | 'neponuka' | 'nenastavene' | 'chyba', dovod, zistene }, …
//     }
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
//   stav: { ZNACKA: { stav, dovod } }
//   zmaz: ['ALLIANZ'] – poisťovňa scenár neponúka → stará cena preč
function uloz(scenar, ceny) {
  return soZamkom(scenar, () => zapis(scenar, ceny));
}

function zapis(scenar, { termin, poistovne = {}, netfinancie = null, stav = {}, zmaz = [] }) {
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
    stav: rovnakyScenar ? { ...stary.stav } : {},
  };
  for (const znacka of zmaz) delete data.poistovne[znacka];
  if (zmaz.includes('AXA')) data.netfinancie = null; // nové ponuky (ak sú) sa doplnia nižšie
  for (const [znacka, p] of Object.entries(poistovne)) {
    data.poistovne[znacka] = { ...p, zistene: teraz };
  }
  if (netfinancie) data.netfinancie = { zistene: teraz, ponuky: netfinancie };
  for (const [znacka, x] of Object.entries(stav)) data.stav[znacka] = { ...x, zistene: teraz };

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
    return { data: null, problem: `Cenník pre ${scenar.id} chýba – spusti: ${prikaz('ziskanie-cien-vsetky', scenar)}` };
  }
  if (JSON.stringify(data.odtlacok) !== JSON.stringify(odtlacok(scenar))) {
    return { data: null, problem: `Cenník pre ${scenar.id} je pre iné zadanie scenára – spusti: ${prikaz('ziskanie-cien-vsetky', scenar)}` };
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
// 1. POISŤOVNE – každá poisťovňa, ktorej cenu cenník má, sa musí zobraziť → inak CHYBA
//    (v hláške je, čo na ňu odpovedalo API poistenie.sk).
// 2. CENY – každý produkt z cenníka musí mať kartu s rovnakou cenou → inak CHYBA.
//    Union: krytie 250 000 € / 1 000 000 € / skutočné náklady sa prepne priamo na karte.
// 3. NAVYŠE – ponuka na poistenie.sk, ktorá v cenníku nie je → varovanie aj s dôvodom,
//    prečo cenník cenu nemá (napr. „celoročné poistenie sa nedá uzavrieť pre seniora“).
// 4. Cenník chýba alebo je pre iné zadanie → CHYBA. Starší ako
//    CENNIK_PLATNOST_DNI → porovná sa aj tak, s varovaním.
//
// Ceny Allianz, Európskej a Unionu sú z ich webov, AXA z netfinancie.sk.
// Ostatné ceny z netfinancie sú v reporte v samostatnej tabuľke len pre informáciu.

async function porovnajKarty(page, api, scenar, karty, testInfo) {
  const { test, expect } = require('@playwright/test');
  const k = require('./kalkulacka');
  const nf = require('./netfinancie');
  const union = require('./union');
  const { POISTOVNE, POPIS_STAVU, zCennika } = require('./ziskanie');

  const vysledok = { subor: `ceny-poistovni/${scenar.id}.json`, problem: null, tabulka: [], chybajuce: [], navyse: [] };
  const prilož = () => testInfo.attach('cennik-porovnanie.json', {
    contentType: 'application/json', body: JSON.stringify(vysledok, null, 2) });
  const varuj = description => testInfo.annotations.push({ type: 'varovanie', description });

  const { data, problem } = nacitaj(scenar);
  if (!data) {
    vysledok.problem = problem;
    expect.soft(null, problem).not.toBeNull();
    await prilož();
    return vysledok;
  }

  // Karty zadaného typu cesty + odpoveď API. Ročná ponuka „Celoročné poistenie“
  // pri jednorazovej ceste sa neporovnáva – to robia celoročné scenáre.
  const ponuky = karty
    .filter(karta => !karta.opakovaneCesty)
    .map(karta => ({ ...karta, api: api.ceny.get(`${karta.produktId}|${scenar.typCesty}`) }))
    .filter(p => p.api)
    .map(p => ({ produktId: p.produktId, znacka: nf.znacka(p.api.poistovna), poistovna: p.api.poistovna,
      produkt: p.api.produkt, kluc: k.normalizuj(p.api.produkt), cena: p.cena }));

  const zCien = new Map(); // značka → { p, ceny, zapis, tolerancia }
  for (const p of Object.values(POISTOVNE)) {
    // Zadanie, ktoré poisťovňa na webe nemá, sa neporovnáva ani so starou cenou v JSON
    if (p.nepodporovane(scenar)) continue;
    const zaznam = zCennika(data, p);
    if (zaznam && Object.keys(zaznam.ceny).length) zCien.set(p.znacka, { p, ...zaznam });
  }

  // Čo na produkty poisťovne (alebo jeden produkt) povedalo API poistenie.sk
  const odpovedApi = (znacka, kluc = null) => {
    const dovody = new Set();
    for (const x of api.produkty.values()) {
      if (!x.poistovna || nf.znacka(x.poistovna) !== znacka || (kluc && k.normalizuj(x.produkt) !== kluc)) continue;
      const id = `${x.id}|${scenar.typCesty}`;
      if (api.nedostupne.has(id)) dovody.add(`${x.produkt}: ${api.nedostupne.get(id)}`);
      else if (api.chyby.has(id)) dovody.add(`${x.produkt}: ${api.chyby.get(id)}`);
      else if (api.ceny.has(id)) dovody.add(`${x.produkt}: API vrátilo cenu, ale karta sa nezobrazila`);
    }
    return [...dovody];
  };

  // ---------- 1. poisťovne ----------
  const zobrazene = new Set(ponuky.map(p => p.znacka));
  await test.step('Cenník: zobrazené poisťovne', async () => {
    await test.step(`Očakávané: ${[...zCien.keys()].join(', ') || '—'} · zobrazené: ${[...zobrazene].join(', ') || '—'}`, async () => {});
    for (const [znacka, { p }] of zCien) {
      if (zobrazene.has(znacka)) continue;
      const dovody = odpovedApi(znacka);
      const text = `Poisťovňa ${p.nazov} má cenu v JSON, ale na poistenie.sk sa nezobrazila` +
        (dovody.length ? `:\n  • ${dovody.join('\n  • ')}` : ' (API na ňu nevrátilo nič)');
      vysledok.chybajuce.push({ znacka, nazov: p.nazov, chyba: true, text });
      expect.soft(null, text).not.toBeNull();
    }
  });

  // Union: prepne sa krytie na karte (žiadne volanie na Union), aby bolo rovnaké ako v cenníku
  if (scenar.typCesty === 1 && zCien.has('UNION') && zobrazene.has('UNION')) {
    try {
      for (const v of await union.doplnPoistenie(page, api, scenar)) {
        ponuky.push({ znacka: 'UNION', poistovna: 'Union poisťovňa', produkt: v.produkt, kluc: k.normalizuj(v.produkt), cena: v.cena });
      }
    } catch (chyba) {
      expect.soft(null, `Union: krytie na karte poistenie.sk sa nepodarilo prepnúť – ${String(chyba.message ?? chyba).split('\n')[0]}`).not.toBeNull();
    }
  }

  // ---------- 2. ceny + 3. navyše ----------
  const stare = new Set();
  const riadok = (poistovna, produkt, cena) =>
    ({ poisťovňa: poistovna, produkt, 'poistenie.sk': k.formatCeny(cena), 'cena v JSON': '—', rozdiel: '—', zhoda: '—' });
  vysledok.ine = (nf.nepodporovane(scenar) ? [] : data.netfinancie?.ponuky ?? []).filter(n => nf.znacka(n.poistovna) !== 'AXA')
    .map(n => ({ poisťovňa: n.poistovna, produkt: n.produkt, cena: k.formatCeny(n.cena ?? undefined) }));
  await test.step('Cenník: ceny', async () => {
    for (const p of ponuky) {
      const r = riadok(p.poistovna, p.produkt, p.cena);
      vysledok.tabulka.push(r);
      const zaznam = zCien.get(p.znacka);
      const cena = zaznam?.ceny[p.kluc];

      if (cena != null) {
        const { zapis, tolerancia } = zaznam;
        const zdroj = `${zaznam.p.cezNetfinancie ? 'netfinancie' : zaznam.p.nazov} ${popisVeku(zapis)}`;
        if (!platny(zapis)) stare.add(zdroj);
        // tolerancia (Union pri rodine: cent na osobu – viď helpers/union.js)
        const sedi = p.cena != null && Math.abs(p.cena - cena) <= tolerancia;
        r['cena v JSON'] = `${k.formatCeny(cena)} (${zdroj})`;
        r.rozdiel = p.cena != null ? k.formatCeny(p.cena - cena) : '—';
        r.zhoda = sedi ? 'áno' : 'NIE';
        const text = `${p.poistovna} – ${p.produkt}: poistenie.sk ${k.formatCeny(p.cena)} vs JSON ${k.formatCeny(cena)} (${zdroj})`;
        await test.step(`${sedi ? '✔' : '✘'} ${text}`, async () => {});
        expect.soft(sedi, text + (tolerancia ? `, povolený rozdiel ${tolerancia} ct` : '')).toBe(true);
        continue;
      }

      // V cenníku nie je – prečo?
      const pravidlo = Object.values(POISTOVNE).find(x => x.znacka === p.znacka);
      const nema = pravidlo?.nemaNaWebe?.(p.kluc);
      if (nema && zaznam) { r.zhoda = 'web nemá'; continue; }
      const stav = data.stav?.[p.znacka];
      const dovod = !pravidlo ? 'táto poisťovňa sa do JSON nezbiera'
        : zaznam ? (scenar.sport && api.bezRizika.has(p.produktId)
          ? 'produkt nekryje rizikový šport – na poistenie.sk je cena bez neho'
          : `JSON má od poisťovne len: ${Object.keys(zaznam.ceny).join(', ')}`)
        : stav && stav.stav !== 'ok' ? `${POPIS_STAVU[stav.stav]} – ${stav.dovod}`
        : pravidlo.nepodporovane(scenar) ?? `cena sa ešte nezískala – spusti: ${prikaz(pravidlo.subor, scenar)}`;
      r.zhoda = 'navyše';
      vysledok.navyse.push({ poistovna: p.poistovna, produkt: p.produkt, dovod });
      await test.step(`⚠ navyše: ${p.poistovna} – ${p.produkt} ${k.formatCeny(p.cena)} (${dovod})`, async () => {});
      varuj(`Na poistenie.sk je navyše ${p.poistovna} – ${p.produkt} (${k.formatCeny(p.cena)}), v JSON nie je: ${dovod}`);
    }

    // Produkt, ktorý cenník má, ale na poistenie.sk nemá kartu (poisťovňa sa inak zobrazila)
    for (const [znacka, { p, ceny, zapis }] of zCien) {
      if (!zobrazene.has(znacka)) continue;
      for (const [kluc, cena] of Object.entries(ceny)) {
        if (ponuky.some(x => x.znacka === znacka && x.kluc === kluc)) continue;
        const produkt = p.nazvy.find(n => k.normalizuj(n) === kluc) ?? kluc;
        const r = riadok(p.poistovna, produkt, undefined);
        r['cena v JSON'] = `${k.formatCeny(cena)} (${p.cezNetfinancie ? 'netfinancie' : p.nazov} ${popisVeku(zapis)})`;
        vysledok.tabulka.push(r);
        if (p.volitelny?.(kluc)) { r.zhoda = `len ${p.nazov}`; continue; } // variant, ktorý poistenie.sk nepredáva
        r.zhoda = 'NIE';
        const dovody = odpovedApi(znacka, kluc);
        const text = `${p.poistovna} – ${produkt} má cenu v JSON (${k.formatCeny(cena)}), ale na poistenie.sk sa nezobrazil` +
          (dovody.length ? `: ${dovody.join('; ')}` : '');
        await test.step(`✘ ${text}`, async () => {});
        expect.soft(null, text).not.toBeNull();
      }
    }
  });

  console.log(`\n----- ${scenar.id} – porovnanie s cenníkom (${vysledok.subor}) -----`);
  console.table(vysledok.tabulka);
  await prilož();

  testInfo.annotations.push({ type: 'poznámka', description:
    `Cenník: porovnaných ${vysledok.tabulka.filter(r => ['áno', 'NIE'].includes(r.zhoda)).length} cien` });
  if (stare.size) {
    varuj(`Cenník je starší ako ${PLATNOST_DNI} dní (${[...stare].join(', ')}) – ceny sa porovnali, ale mohli sa medzitým zmeniť. ` +
      `Obnov ho: ${prikaz('ziskanie-cien-vsetky', scenar)}`);
  }
  return vysledok;
}

module.exports.porovnajKarty = porovnajKarty;
