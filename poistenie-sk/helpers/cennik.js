// =============================================================
// Cenník poisťovní – uložené ceny z webov poisťovní a netfinancie.sk
// =============================================================
//
// Prečo: volať kalkulačky poisťovní pri každom teste je pomalé a zaťažuje
// ich weby. porovnanie-vsetky.spec.js ich zavolá raz a ceny uloží sem;
// ostatné testy (kalkulacka-scenare.spec.js) potom porovnávajú ceny
// na poistenie.sk s cenníkom – bez jediného volania na poisťovňu.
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
// Platnosť: ceny staršie ako CENNIK_PLATNOST_DNI (predvolene 7 dní) sa
// neporovnávajú – v reporte je varovanie, že treba spustiť porovnanie-vsetky.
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

function precitaj(scenar) {
  try {
    return JSON.parse(fs.readFileSync(subor(scenar), 'utf8'));
  } catch {
    return null;
  }
}

// Uloží ceny zo scenára. Poisťovňa, ktorej kalkulačka tentoraz zlyhala,
// si v súbore nechá staršie ceny (s ich dátumom zistenia).
//   poistovne: { ZNACKA: { poistovna, kalkulacka, popis, ceny: { kluc: { produkt, cena } } } }
//   netfinancie: [{ poistovna, produkt, cena }] alebo null
function uloz(scenar, { termin, poistovne = {}, netfinancie = null }) {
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

  fs.mkdirSync(PRIECINOK, { recursive: true });
  fs.writeFileSync(subor(scenar), JSON.stringify(data, null, 2) + '\n');
  return data;
}

const vekDni = iso => (Date.now() - new Date(iso).getTime()) / 86_400_000;
const datum = iso => new Date(iso).toLocaleDateString('sk-SK');

// Načíta cenník scenára. Vráti { data, problem } – problem je text, prečo
// cenník chýba alebo neplatí (vtedy data = null).
function nacitaj(scenar) {
  const data = precitaj(scenar);
  if (!data) {
    return { data: null, problem: `Cenník pre ${scenar.id} chýba – spusti porovnanie-vsetky (npm run test:vsetky)` };
  }
  if (JSON.stringify(data.odtlacok) !== JSON.stringify(odtlacok(scenar))) {
    return { data: null, problem: `Cenník pre ${scenar.id} je pre iné zadanie scenára – spusti porovnanie-vsetky` };
  }
  return { data, problem: null };
}

// Je zápis (poisťovňa alebo netfinancie) ešte platný?
function platny(zapis) {
  return zapis?.zistene && vekDni(zapis.zistene) <= PLATNOST_DNI;
}

function popisVeku(zapis) {
  return zapis?.zistene ? `z ${datum(zapis.zistene)}` : 'bez dátumu';
}

module.exports = { PRIECINOK, PLATNOST_DNI, uloz, nacitaj, platny, popisVeku, odtlacok };
