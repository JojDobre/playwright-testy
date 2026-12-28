// =============================================================
// Porovnávač netfinancie.sk – https://www.netfinancie.sk/cestovne-poistenie-porovnanie-kalkulacka-online/
// =============================================================
//
// Ako sa scenár z poistenie.sk prevedie na netfinancie:
//   typ cesty  → „Na jednu cestu“ / „Na celý rok“
//   zóna       → Európa: „Európa (okrem SR)“; Celý svet / Svet bez USA a Kanady
//                pri jednej ceste netfinancie nemá → cena sa nezisťuje
//   krajina    → rovnaká krajina (rozdielne názvy sú v ALIASY)
//   celoročné  → netfinancie ponúka len zóny (Európa / Slovensko / Svet bez USA
//                a Kanady / Celý svet) → krajina sa prevedie na zónu
//   termín     → klik na dni v kalendári (pole sa nedá písať)
//   účel       → Turistika / Pracovná administratívna / Pracovná manuálna
//   šport      → „Rizikové športy“
//   osoby      → počet osôb a vek každej osoby (rodinu netfinancie nepozná)
//
// Výsledok: zoznam ponúk { poistovna, produkt, cena } – cena z karty (v centoch).

const { test, expect } = require('@playwright/test');
const { cenaVCentoch, normalizuj, formatCeny } = require('./kalkulacka');
const { EUROPA } = require('./allianz');

const URL = 'https://www.netfinancie.sk/cestovne-poistenie-porovnanie-kalkulacka-online/';

const ZONY = { 252: 'Európa (okrem SR)' };

// Čo netfinancie nevie → cena sa nezisťuje, s týmto dôvodom
function nepodporovane(scenar) {
  const { zona } = scenar.destinacia;
  return scenar.typCesty === 1 && zona && !ZONY[zona]
    ? 'netfinancie.sk: pri jednej ceste sa dá vybrať krajina alebo „Európa“, zóna „Svet“ v ponuke nie je' : null;
}

// Názov na poistenie.sk → názov na netfinancie
const ALIASY = {
  'Česká republika': 'Česko',
  'USA': 'USA - Spojené štáty americké',
  'Južná Kórea': 'Kórejská republika',
  'Srílanka': 'Srí Lanka',
  'Juhoafrická republika': 'Južná Afrika',
  'Ruská federácia (Rusko) - Európska časť': 'Rusko - európska časť',
  'Ruská federácia (Rusko) - Neeurópska časť': 'Rusko - ázijská časť',
};

// Celoročné: len zóny
// Ceny sa odtiaľto berú pre AXA a tá má v zóne „Európa“ aj tieto krajiny
const EUROPA_AXA = ['Egypt', 'Tunisko', 'Maroko', 'Izrael', 'Gruzínsko'];
const ZONY_ROCNE = { 252: 'Európa', 253: 'Celý svet', 254: 'Svet bez USA a Kanady' };
function zonaRocne(scenar) {
  const { zona, nazov } = scenar.destinacia;
  if (zona) return ZONY_ROCNE[zona];
  if (nazov === 'Slovensko') return 'Slovensko';
  if (EUROPA.includes(nazov) || EUROPA_AXA.includes(nazov) || /Rusk.*Európska časť/.test(nazov)) return 'Európa';
  if (['USA', 'Kanada'].includes(nazov)) return 'Celý svet';
  return 'Svet bez USA a Kanady';
}

const UCEL = { 1: 1, 2: 2, 4: 3 }; // poistenie.sk → travelPurposeCode na netfinancie

const ciel = scenar => scenar.typCesty === 2 ? zonaRocne(scenar) : scenar.destinacia.zona
  ? ZONY[scenar.destinacia.zona]
  : (ALIASY[scenar.destinacia.nazov] ?? scenar.destinacia.nazov);

const id = t => `[data-test-id="${t}"]`;

function datum(posunDni) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + posunDni);
  return d;
}
const dpId = d => `dp-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Klik na deň v otvorenom kalendári (podľa potreby posunie mesiac dopredu)
async function klikniDen(page, d) {
  // Deň z vedľajšieho mesiaca (napr. 1. 1. v decembrovom kalendári) je vidno, ale nedá sa
  // vybrať – nemá dp__pointer → treba prejsť na ďalší mesiac
  const den = page.locator(`${id(dpId(d))}:has(.dp__pointer)`).first();
  for (let i = 0; i < 14 && !(await den.isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: 'Nasledujúci mesiac' }).first().click();
  }
  await den.click();
}

// -------------------------------------------------------------
// Vyplnenie kalkulačky
// -------------------------------------------------------------

async function vyplnNetfinancie(page, scenar) {
  const rocne = scenar.typCesty === 2;

  await test.step('Otvorenie netfinancie.sk', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.getByRole('button', { name: 'Povoliť všetko' }).click({ timeout: 10_000 }).catch(() => {});
    await expect(page.locator(id('BaseButton|Calculation|submit'))).toBeVisible({ timeout: 30_000 });
  });

  await test.step(rocne ? 'Na celý rok' : 'Na jednu cestu', async () => {
    // Klik hneď po otvorení sa môže stratiť (stránka ešte neožila) → opakovať,
    // kým dlaždica nie je naozaj vybraná (vybraná má výplň bg-interactive-pastel)
    const dlazdica = page.locator(id(`FieldRadioButtons|productTypeCode|${rocne ? 5 : 4}`));
    await expect(async () => {
      await dlazdica.click({ timeout: 3_000 });
      await expect(dlazdica).toHaveClass(/bg-interactive-pastel/, { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
  });

  await test.step(`Destinácia: ${ciel(scenar)}`, async () => {
    const pole = page.locator(id('FieldDropdown|destinationCode'));
    await pole.locator('input').click();
    await pole.locator('input').fill(ciel(scenar));
    const moznost = page.getByRole('option', { name: ciel(scenar), exact: true }).last();
    await expect(moznost, `netfinancie: v zozname destinácií nie je „${ciel(scenar)}“`).toBeVisible({ timeout: 10_000 });
    await moznost.click();
    await expect(pole).toContainText(ciel(scenar));
  });

  const od = datum(1);
  const doo = datum(scenar.dni);
  await test.step(rocne ? `Začiatok ${od.toLocaleDateString('sk')}` : `Termín ${od.toLocaleDateString('sk')} – ${doo.toLocaleDateString('sk')}`, async () => {
    if (rocne) {
      await page.locator(id('dp-input')).first().click();
      await klikniDen(page, od);
    } else {
      await page.locator(id('DatepickerRange|start')).click();
      await klikniDen(page, od);
      await klikniDen(page, doo);
      await expect(page.locator(id('DatepickerRange|start')).locator('xpath=ancestor-or-self::*[.//input][1]').locator('input').first(),
        'netfinancie: termín sa nevybral').not.toHaveValue('');
    }
    await page.keyboard.press('Escape');
  });

  await test.step(`Účel ${scenar.ucel}${scenar.sport ? ', rizikové športy' : ''}`, async () => {
    await page.locator(id(`FieldRadioButtons|travelPurposeCode|${UCEL[scenar.ucel] ?? 1}`)).click();
    // Pri pracovnej manuálnej ceste netfinancie voľbu športov skryje
    const sport = page.locator(id(`FieldRadioButtons|sportTypeCode|${scenar.sport ? 2 : 1}`));
    if (await sport.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await sport.click();
    } else if (scenar.sport) {
      test.info().annotations.push({ type: 'poznámka', description: 'netfinancie: rizikové športy sa pri tomto účele cesty nedajú zvoliť' });
    }
  });

  await test.step(`Osoby: ${scenar.veky.join(', ')}`, async () => {
    const veky = page.locator('[data-test-id^="Calculation|travelerAge|"]');
    while ((await veky.count()) < scenar.veky.length) {
      await page.locator(id('BaseButton|Calculation|travelers|add')).click();
    }
    for (const [i, vek] of scenar.veky.entries()) {
      await page.locator(id(`Calculation|travelerAge|${i}`)).locator('input').fill(String(vek));
    }
  });

  await test.step('Vypočítať ceny', async () => {
    await page.locator(id('BaseButton|Calculation|submit')).click();
    await expect(page, 'netfinancie: stránka s ponukami sa neotvorila').toHaveURL(/ponuky/, { timeout: 60_000 });
  });
}

// -------------------------------------------------------------
// Čítanie ponúk
// -------------------------------------------------------------

async function precitajPonuky(page) {
  const karty = page.locator('[data-test-id^="TravelCard|"]');
  const pocetKariet = () => karty.evaluateAll(k => k.filter(e => /^TravelCard\|\d+$/.test(e.getAttribute('data-test-id'))).length);

  // Ponuky chodia postupne – čakáme, kým ich je toľko, koľko hlási „Nájdených N ponúk“,
  // alebo kým sa ich počet 5 s nemení
  let predtym = -1;
  let rovnako = 0;
  await expect.poll(async () => {
    const text = await page.locator('body').innerText();
    const hlasi = Number(text.match(/Nájden\S* (\d+) pon/)?.[1] ?? NaN);
    const teraz = await pocetKariet();
    rovnako = teraz === predtym ? rovnako + 1 : 0;
    predtym = teraz;
    return teraz > 0 && (teraz === hlasi || rovnako >= 5);
  }, { message: 'netfinancie: ponuky sa nenačítali', timeout: 90_000, intervals: [1_000] }).toBe(true);

  const surove = await karty.evaluateAll(k => k
    .filter(e => /^TravelCard\|\d+$/.test(e.getAttribute('data-test-id')))
    .map(e => {
      const predok = e.querySelector('article[aria-hidden="false"]') ?? e.querySelector('article');
      return {
        poistovna: e.querySelector('img')?.alt ?? '',
        produkt: (predok?.querySelector('h2,h3,h4')?.innerText ?? '').trim(),
        text: (predok?.innerText ?? '').replace(/\s+/g, ' '),
      };
    }));

  return surove.map(k => {
    // Cena = posledná suma s centami pred „Detail“ (limity krytia sú bez centov)
    const predDetailom = k.text.split(' Detail')[0];
    const ceny = predDetailom.match(/\d[\d ]*,\d{2} €/g) ?? [];
    return { poistovna: k.poistovna, produkt: k.produkt, cena: cenaVCentoch(ceny.at(-1)) };
  });
}

async function vypocitajNetfinancie(page, scenar) {
  await test.step('netfinancie – vyplnenie kalkulačky', () => vyplnNetfinancie(page, scenar));
  return test.step('netfinancie – čítanie ponúk', () => precitajPonuky(page));
}

// Rovnaká poisťovňa na poistenie.sk a netfinancie? (AXA = INTER PARTNER ASSISTANCE)
const ZNACKY = [
  ['AXA', /AXA|INTER PARTNER/],
  ['ALLIANZ', /ALLIANZ/],
  ['UNION', /UNION/],
  ['UNIQA', /UNIQA/],
  ['WUSTENROT', /WUSTENROT/],
  ['EUROPSKA', /EUROPSKA|ERV/],
  ['GROUPAMA', /GROUPAMA/],
  ['KOOPERATIVA', /KOOPERATIVA/],
  ['GENERALI', /GENERALI/],
];
function znacka(poistovna) {
  const n = normalizuj(poistovna);
  return ZNACKY.find(([, r]) => r.test(n))?.[0] ?? n;
}

// Produkty, ktoré netfinancie volá inak (normalizované názvy)
// AXA: overené zhodou cien – REFERENCE 5,38 € = Basic, KOMFORT 6,34 € = Standard, EXCELENT 7,86 € = Premium
const PRODUKTY = {
  AXA: { REFERENCE: 'BASIC', KOMFORT: 'STANDARD', EXCELENT: 'PREMIUM' },
};

// Ponuka na netfinancie k produktu z poistenie.sk (alebo undefined)
function najdiPonuku(ponuky, poistovna, produkt) {
  const z = znacka(poistovna);
  const kluc = normalizuj(produkt);
  const hladam = PRODUKTY[z]?.[kluc] ?? kluc;
  return ponuky.find(n => znacka(n.poistovna) === z && normalizuj(n.produkt) === hladam);
}

// Ceny jednej poisťovne z netfinancie pod názvami produktov z poistenie.sk
// napr. AXA → { REFERENCE: 538, KOMFORT: 634, EXCELENT: 786 } (v centoch)
function cenyPoistovne(ponuky, z) {
  const spat = Object.fromEntries(Object.entries(PRODUKTY[z] ?? {}).map(([nasa, ich]) => [ich, nasa]));
  const ceny = {};
  for (const n of ponuky) {
    if (znacka(n.poistovna) !== z || n.cena == null) continue;
    const kluc = normalizuj(n.produkt);
    // Ak poznáme mapovanie produktov, berieme len produkty predávané aj na poistenie.sk
    // (napr. AXA „Dovolenka autom / lietadlom“ na poistenie.sk nie je)
    if (PRODUKTY[z] && !spat[kluc]) continue;
    ceny[spat[kluc] ?? kluc] = n.cena;
  }
  return ceny;
}

// Netfinancie ako náhrada kalkulačky jednej poisťovne (porovnanie-kalkulacky.spec.js)
const kalkulackaCez = z => async (page, scenar) => {
  const ponuky = await vypocitajNetfinancie(page, scenar);
  test.info().annotations.push({ type: 'poznámka', description:
    `${z}: ceny z netfinancie.sk (${ponuky.filter(n => znacka(n.poistovna) === z).map(n => `${n.produkt} ${formatCeny(n.cena)}`).join(', ') || 'žiadna ponuka'})` });
  return cenyPoistovne(ponuky, z);
};

module.exports = { nepodporovane, vypocitajNetfinancie, znacka, najdiPonuku, cenyPoistovne, kalkulackaCez };
