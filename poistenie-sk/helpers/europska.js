// =============================================================
// Kalkulačka Európskej cestovnej poisťovne – https://www.europska.sk/online-poistenie
// =============================================================
//
// Podľa pôvodného testu europska.spec.js sa kalkulačka vyplní DVAKRÁT:
//   základ    – len Liečebné náklady
//               → Cestovné poistenie Plus, Liečebné náklady Plus
//   komplex   – Liečebné náklady + Storno + Batožina + Zodpovednosť,
//               cena zájazdu 500 €
//               → Komplexné cestovné poistenie Plus / Štandard
//
// Ako sa scenár z poistenie.sk prevedie na Európsku:
//   krajina   → rovnaká krajina (Európska ju píše VEĽKÝMI písmenami)
//   zóna      → možnosť zóny v tom istom zozname (hľadá sa podľa textu)
//   osoby     → počty dospelí / deti / seniori (vekové hranice nižšie – OVERIŤ)
//   šport     → krytie „extrémne športy“ (#obj_form_extrem_k)
//
// POZOR: tento súbor je napísaný bez možnosti stránku vyskúšať (web
// Európskej blokuje prístup z prostredia, kde vznikal). Selektory sú
// z europska.spec.js. Ak sa niečo nenájde, chyba vypíše, čo na stránke je.

const { test, expect } = require('@playwright/test');
const { cenaVCentoch, normalizuj } = require('./kalkulacka');

const URL = 'https://www.europska.sk/online-poistenie';
const CENA_ZAJAZDU = '500';

// Vekové hranice – OVERIŤ na stránke Európskej
const DIETA_DO = 17;   // dieťa: 0–17 rokov
const SENIOR_OD = 70;  // senior: 70+ rokov

// Názov produktu na webe Európskej → názov na poistenie.sk (normalizovaný)
const PRODUKTY = {
  zaklad: {
    'Cestovné poistenie Plus': 'CESTOVNE POISTENIE PLUS',
    'Liečebné náklady Plus': 'POISTENIE LIECEBNYCH NAKLADOV PLUS',
  },
  komplex: {
    'Komplexné cestovné poistenie Plus': 'KOMPLEXNE CESTOVNE POISTENIE PLUS',
    'Komplexné cestovné poistenie Štandard': 'KOMPLEXNE CESTOVNE POISTENIE',
  },
};

const KRYTIA = {
  zaklad: ['#obj_form_pokryt_ln'],
  komplex: ['#obj_form_pokryt_ln', '#obj_form_pokryt_storno', '#obj_form_pokryt_batozina', '#obj_form_pokryt_zodpovednost'],
};
const VSETKY_KRYTIA = KRYTIA.komplex;
const SPORT = '#obj_form_extrem_k';

// Zóny poistenie.sk → ako hľadať možnosť v zozname destinácií
const ZONY = {
  252: { popis: 'Európa', text: /EUR[OÓ]PA/i },
  253: { popis: 'Celý svet', text: t => /SVET/i.test(t) && !/(OKREM|BEZ)/i.test(t) },
  254: { popis: 'Svet bez USA a Kanady', text: t => /SVET/i.test(t) && /(OKREM|BEZ)/i.test(t) },
};

// Čo zatiaľ neporovnávame → test sa preskočí s týmto dôvodom
function nepodporovane(scenar) {
  if (scenar.typCesty === 2) return 'Európska: celoročné poistenie zatiaľ neporovnávame';
  return null;
}

function terminIso(dni) {
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const od = new Date();
  od.setHours(12, 0, 0, 0);
  od.setDate(od.getDate() + 1);
  const doo = new Date(od);
  doo.setDate(od.getDate() + dni - 1);
  return { od: iso(od), do: iso(doo) };
}

// Ktorú možnosť zo zoznamu destinácií vybrať
async function najdiDestinaciu(page, scenar) {
  const moznosti = (await page.locator('#ecp_obj_destination_selector option').allInnerTexts())
    .map(t => t.trim()).filter(Boolean);

  let vyber;
  if (scenar.destinacia.zona) {
    const { text } = ZONY[scenar.destinacia.zona];
    vyber = moznosti.find(t => (typeof text === 'function' ? text(t) : text.test(t)));
  } else {
    const hladam = normalizuj(scenar.destinacia.nazov);
    vyber = moznosti.find(t => normalizuj(t) === hladam)
      ?? moznosti.find(t => normalizuj(t).startsWith(hladam));
  }

  if (!vyber) {
    const ciel = scenar.destinacia.nazov ?? ZONY[scenar.destinacia.zona].popis;
    throw new Error(`Európska: v zozname destinácií som nenašiel „${ciel}“.\n` +
      `Možnosti na stránke (${moznosti.length}): ${moznosti.join(', ')}`);
  }
  return vyber;
}

// Text výsledkov → { názov na poistenie.sk: cena v centoch }
function rozoberVysledky(text, produkty) {
  const najdene = Object.keys(produkty)
    .map(nazov => ({ nazov, pozicia: text.indexOf(nazov) }))
    .filter(p => p.pozicia >= 0)
    .sort((a, b) => a.pozicia - b.pozicia);
  const ceny = [...text.matchAll(/\d+[,.]\d{2}\s*€/g)].map(m => cenaVCentoch(m[0]));

  // Rovnako ako v pôvodnom teste: produkty a ceny idú v rovnakom poradí
  if (najdene.length !== ceny.length) {
    throw new Error(`Európska: našiel som ${najdene.length} produktov (${najdene.map(p => p.nazov).join(', ')}) ` +
      `a ${ceny.length} cien – neviem ich spárovať.\nText výsledkov:\n${text}`);
  }

  const vysledok = {};
  najdene.forEach((p, i) => { vysledok[produkty[p.nazov]] = ceny[i]; });
  return vysledok;
}

// -------------------------------------------------------------
// Jeden výpočet (základ alebo komplex)
// -------------------------------------------------------------

async function vypocet(page, scenar, druh) {
  const termin = terminIso(scenar.dni);
  const veky = scenar.veky;
  const osoby = {
    dospelych: veky.filter(v => v > DIETA_DO && v < SENIOR_OD).length,
    deti: veky.filter(v => v <= DIETA_DO).length,
    seniorov: veky.filter(v => v >= SENIOR_OD).length,
  };

  await test.step('Otvorenie kalkulačky Európskej', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await expect(page.locator('#ecp_obj_destination_selector'),
      'Európska: kalkulačka sa nenačítala (stránka je zablokovaná alebo sa zmenila)')
      .toBeAttached({ timeout: 30_000 });
  });

  const destinacia = await najdiDestinaciu(page, scenar);
  await test.step(`Destinácia: ${destinacia}`, async () => {
    await page.locator('#select2-ecp_obj_destination_selector-container').click();
    await page.locator('#select2-ecp_obj_destination_selector-results')
      .getByRole('option', { name: destinacia, exact: true }).first().click();
    await expect(page.locator('#select2-ecp_obj_destination_selector-container')).toContainText(destinacia);
  });

  await test.step(`Cesta za oddychom, jednorazová, ${termin.od} – ${termin.do}`, async () => {
    await page.locator('#obj_form_produkt_oddych').check();
    await page.locator('#obj_form_produkt_trvanie_jednorazova').check();
    await page.locator('#obj_form_trvanie_jednorazova_od').fill(termin.od);
    await page.locator('#obj_form_trvanie_jednorazova_do').fill(termin.do);
  });

  await test.step(`Krytie: ${druh === 'zaklad' ? 'len liečebné náklady' : 'LN + storno + batožina + zodpovednosť'}` +
    (scenar.sport ? ' + extrémne športy' : ''), async () => {
    const zapnute = [...KRYTIA[druh], ...(scenar.sport ? [SPORT] : [])];
    for (const selektor of [...VSETKY_KRYTIA, SPORT]) {
      const box = page.locator(selektor);
      if (!(await box.count())) {
        if (zapnute.includes(selektor)) throw new Error(`Európska: chýba políčko ${selektor}`);
        continue;
      }
      await box.setChecked(zapnute.includes(selektor));
    }
  });

  await test.step(`Osoby: dospelí ${osoby.dospelych}, deti ${osoby.deti}, seniori ${osoby.seniorov}`, async () => {
    await page.locator('#obj_form_bt_step_2').click();
    await expect(page.locator('#obj_form_step_2')).toBeVisible();
    await page.locator('#obj_form_pocet_dospelych').selectOption(String(osoby.dospelych));
    await page.locator('#obj_form_pocet_deti').selectOption(String(osoby.deti));
    await page.locator('#obj_form_pocet_seniorov').selectOption(String(osoby.seniorov));

    if (druh === 'komplex') {
      const cena = page.locator('#obj_form_cena_zajazdu');
      await expect(cena).toBeVisible();
      await cena.fill(CENA_ZAJAZDU);
      await cena.dispatchEvent('change');
    }
  });

  return test.step('Vyhľadanie produktov a čítanie cien', async () => {
    await page.locator('#obj_form_bt_step_3').click();
    const vysledky = page.locator('#obj_form_ponukane_produkty');
    await expect(vysledky).toBeVisible();
    await expect(vysledky).not.toHaveText(/^\s*$/, { timeout: 60_000 });
    await expect(vysledky).not.toContainText('Vyhľadávajú sa vhodné produkty', { timeout: 60_000 });
    return rozoberVysledky(await vysledky.innerText(), PRODUKTY[druh]);
  });
}

// -------------------------------------------------------------
// Celá kalkulácia: základ + komplex
// -------------------------------------------------------------

async function vypocitajEuropska(page, scenar) {
  const zaklad = await test.step('Európska – základ (liečebné náklady)', () => vypocet(page, scenar, 'zaklad'));
  const komplex = await test.step(`Európska – komplex (cena zájazdu ${CENA_ZAJAZDU} €)`, () => vypocet(page, scenar, 'komplex'));
  return { ...zaklad, ...komplex };
}

module.exports = { vypocitajEuropska, nepodporovane };
