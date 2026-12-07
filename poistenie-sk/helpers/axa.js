// =============================================================
// Kalkulačka AXA ASSISTANCE – https://www.axa-assistance.sk/cestovne-poistenie/
// =============================================================
//
// Ako sa scenár z poistenie.sk prevedie na AXA:
//   1 osoba            → „Pre seba“, vek 18-69 rokov / 70 rokov a viac
//   viac osôb, rodina  → „Pre rodinu“, počty dospelí / deti / seniori
//   viac osôb          → „Pre skupinu a páry“, počty dospelí / deti / seniori
//   veková skupina     → dieťa do 17 r., dospelý 18–69 r., senior od 70 r.
//   zóna               → Európa / Celý Svet / Svet bez krajín USA a Kanady
//   krajina            → „Vybrať konkrétnu krajinu“ a jej názov
//   šport              → pripoistenie „Rizikové športy“
//   účel 4 (manuálna)  → pripoistenie „Manuálna práca“
//
// Porovnáva sa BEŽNÁ CENA (pred zľavou) každého variantu.
// Pripoistenie nie je v riadku „Bežná cena“ – AXA ho pripočíta zvlášť
// a jeho cena závisí od variantu. Preto: bežná cena + cena pripoistení.
// Variant, ku ktorému sa pripoistenie nedá dokúpiť (napr. REFERENCE
// nemá rizikové športy), sa berie ako neponúkaný (null).

const { test, expect } = require('@playwright/test');
const { cenaVCentoch } = require('./kalkulacka');

const URL = 'https://www.axa-assistance.sk/cestovne-poistenie/';

// Čo AXA nevie vypočítať → test sa preskočí s týmto dôvodom
function nepodporovane(scenar) {
  if (scenar.typCesty === 2) return 'AXA: celoročné poistenie je na inom webe (assistportal.sk) – zatiaľ odložené';
  if (/Rusk/.test(scenar.destinacia.nazov ?? '')) return 'AXA: Rusko nie je v zozname krajín';
  if (scenar.veky.length === 1 && scenar.veky[0] < 18) return 'AXA: „Pre seba“ nepozná dieťa';
  return null;
}

// Pripoistenia podľa scenára (ID na stránke AXA)
function pripoisteniaAxa(scenar) {
  const zoznam = [];
  if (scenar.sport) zoznam.push({ id: 'Sports', nazov: 'Rizikové športy' });
  if (scenar.ucel === 4) zoznam.push({ id: 'ManualWork', nazov: 'Manuálna práca' });
  return zoznam;
}

// Krajiny, ktoré AXA píše inak ako poistenie.sk
const NAZVY_AXA = {
  'Srílanka': 'Srí Lanka',
};

const ZONY = {
  252: /^Európa/,
  253: /^Celý Svet/,
  254: /^Svet bez krajín USA a Kanady/,
};

// Dátum ako „2026-12-05“ (podľa miestneho času), začiatok = zajtra
function terminIso(dni) {
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const od = new Date();
  od.setHours(12, 0, 0, 0);
  od.setDate(od.getDate() + 1);
  const doo = new Date(od);
  doo.setDate(od.getDate() + dni - 1);
  return { od: iso(od), do: iso(doo) };
}

function vekoveSkupiny(veky) {
  return {
    Adult: veky.filter(v => v >= 18 && v <= 69).length,
    Child: veky.filter(v => v < 18).length,
    Senior: veky.filter(v => v >= 70).length,
  };
}

// AXA prepočítava cenu cez POST na tú istú stránku – čakáme, kým dobehnú
function sledujAxa(page) {
  const stav = { odoslane: 0, cakajuce: 0 };
  const jeVypocet = r => r.method() === 'POST' && r.url().startsWith(URL);
  page.on('request', r => { if (jeVypocet(r)) { stav.odoslane++; stav.cakajuce++; } });
  page.on('requestfinished', r => { if (jeVypocet(r)) stav.cakajuce--; });
  page.on('requestfailed', r => { if (jeVypocet(r)) stav.cakajuce--; });
  return stav;
}

async function pockajNaPrepocet(page, stav) {
  await page.waitForTimeout(500); // zmena sa odošle s malým oneskorením
  await expect.poll(() => stav.cakajuce, { message: 'AXA neprepočítala cenu', timeout: 30_000 }).toBe(0);
}

// Kalendár: dni majú ID „validFrom-left-calendar-2026-12-05“ (aj „-right-“)
async function klikniDen(page, iso) {
  const den = page.locator(`[id^="validFrom-"][id$="-calendar-${iso}"]`).first();
  for (let i = 0; i < 24 && !(await den.isVisible()); i++) {
    await page.locator('#validFrom-right-calendar-nextMonth').click();
  }
  await den.click();
}

// „Pre koho“: input je skrytý → klikáme na jeho popisok
async function zvolPreKoho(page, typ) {
  const volba = page.locator(`#insuredGroupType-${typ}`);
  if (await volba.isChecked()) return;
  await page.locator('label', { has: volba }).click();
  await expect(volba).toBeChecked();
}

async function nastavPocet(page, skupina, cielovy) {
  const pole = page.locator(`#ageGroups-${skupina}`);
  for (let i = 0; i < 20; i++) {
    const aktualny = Number(await pole.inputValue());
    if (aktualny === cielovy) return;
    await page.locator(`#ageGroups-${skupina}-${aktualny < cielovy ? 'plus' : 'minus'}`).click();
  }
  await expect(pole).toHaveValue(String(cielovy));
}

// -------------------------------------------------------------
// Vyplnenie kalkulačky
// -------------------------------------------------------------

async function vyplnAxa(page, scenar) {
  const stav = sledujAxa(page);
  page.axaStav = stav; // použije precitajCenyAxa

  // Pri zmene (napr. pripoistenie k rodine) môže AXA ukázať okno
  // „Dodatočná zľava už nie je aktívna“ → zavrieť a pokračovať
  await page.addLocatorHandler(page.getByText('Dodatočná zľava už nie je aktívna'),
    () => page.locator('button', { hasText: /^\s*zavrieť\s*$/i }).first().click());
  const termin = terminIso(scenar.dni);
  const skupiny = vekoveSkupiny(scenar.veky);

  await test.step('Otvorenie kalkulačky AXA', async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    const cookies = page.locator('#onetrust-accept-btn-handler');
    await cookies.click({ timeout: 10_000 }).catch(() => {}); // lišta sa nemusí ukázať
    await expect(page.locator('#destination-ui')).toBeVisible();
  });

  // Pozor: zmena „Pre koho“ vráti dátumy na predvolené → osoby sú pred dátumom
  if (scenar.veky.length === 1) {
    const moznost = skupiny.Senior ? '70 rokov a viac' : '18-69 rokov';
    await test.step(`Pre seba, vek: ${moznost}`, async () => {
      if (skupiny.Child) throw new Error('AXA „Pre seba“ nepozná dieťa – scenár treba upraviť');
      await zvolPreKoho(page, 'Self');
      await page.locator('#ageGroups-ui').click();
      await page.locator('#listbox-ageGroups').getByRole('option', { name: moznost }).click();
      await pockajNaPrepocet(page, stav);
    });
  } else {
    const typ = scenar.rodina ? 'Family' : 'Group';
    const nazov = scenar.rodina ? 'Pre rodinu' : 'Pre skupinu a páry';
    await test.step(`${nazov}: dospelí ${skupiny.Adult}, deti ${skupiny.Child}, seniori ${skupiny.Senior}`, async () => {
      await zvolPreKoho(page, typ);
      for (const [skupina, pocet] of Object.entries(skupiny)) {
        await nastavPocet(page, skupina, pocet);
      }
      await pockajNaPrepocet(page, stav);
    });
  }

  const krajina = NAZVY_AXA[scenar.destinacia.nazov] ?? scenar.destinacia.nazov;
  const ciel = krajina ?? String(ZONY[scenar.destinacia.zona]);
  await test.step(`Cieľová destinácia: ${ciel}`, async () => {
    await page.locator('#destination-ui').click();
    const zoznam = page.locator('#listbox-destination');
    if (scenar.destinacia.zona) {
      await zoznam.getByRole('option', { name: ZONY[scenar.destinacia.zona] }).click();
    } else {
      await zoznam.locator('li', { hasText: 'Vybrať konkrétnu krajinu' }).click();
      await zoznam.locator('input').fill(krajina);
      await zoznam.locator('li', { hasText: new RegExp(`^${krajina}$`) }).click();
      await expect(page.locator('#destination-ui')).toHaveText(krajina);
    }
    await pockajNaPrepocet(page, stav);
  });

  await test.step(`Termín: ${termin.od} – ${termin.do}`, async () => {
    await page.locator('#validFrom-ui').click();
    await klikniDen(page, termin.od);
    await klikniDen(page, termin.do);
    await page.locator('#validFrom-done').click();
    await pockajNaPrepocet(page, stav);
  });

  await test.step('Kontrola košíka (dni, osoby)', async () => {
    await expect(page.locator('#cart-duration-value')).toHaveText(new RegExp(`^${scenar.dni} d`));
    await expect(page.locator('#cart-personCount-value')).toHaveText(String(scenar.veky.length));
  });
}

// -------------------------------------------------------------
// Čítanie bežnej ceny (pred zľavou) všetkých variantov
// -------------------------------------------------------------

async function precitajCenyAxa(page, scenar) {
  const stav = page.axaStav;
  const pripoistenia = pripoisteniaAxa(scenar);
  const riadok = page.locator('[role="row"]').filter({ hasText: 'Bežná cena' }).first();
  const ceny = {};

  for (let i = 0; i < 3; i++) {
    const variant = (await page.locator(`#variant${i}-label`).innerText()).trim().toUpperCase();
    let cena = cenaVCentoch(await riadok.locator(`[aria-labelledby="variant${i}-label"]`).innerText());
    // „—“ → null (variant sa neponúka)

    if (pripoistenia.length && cena != null) {
      cena = await test.step(`${variant}: ${pripoistenia.map(p => p.nazov).join(' + ')}`, async () => {
        // Výber variantu zruší vybrané pripoistenia → vyberáme ich pri každom variante znova
        // S pripoistením sa variant nemusí dať vybrať (tlačidlo je neaktívne)
        const vyber = page.locator(`#variant${i}-select`);
        if (!(await vyber.isEnabled())) return null;
        await vyber.click({ timeout: 10_000 });
        await pockajNaPrepocet(page, stav);
        await expect(page.locator('#cart-variant-value')).toHaveText(new RegExp(variant, 'i'));

        let spolu = cena;
        for (const p of pripoistenia) {
          const dlazdica = page.locator(`#supplementarySelector-${p.id}-tile`);
          if (!(await dlazdica.isVisible())) return null; // k tomuto variantu sa nedá dokúpiť
          // Pripoistenie môže ostať vybrané z predošlého variantu – druhé kliknutie by ho zrušilo
          const vKosiku = page.locator(`#cart-supplementary-${p.id}-value`);
          if (!(await vKosiku.isVisible())) {
            await page.locator(`#supplementarySelector-${p.id}-select`).click();
            await pockajNaPrepocet(page, stav);
          }
          // Cena pripoistenia z košíka (je bez zľavy)
          await expect(vKosiku, `${p.nazov} sa nepridalo do košíka`).toBeVisible();
          spolu += cenaVCentoch(await vKosiku.innerText());
        }
        return spolu;
      });
    }

    ceny[variant] = cena;
  }

  return ceny; // napr. { EXCELENT: 1748, KOMFORT: 1364, REFERENCE: 808 }
}

// Celá kalkulácia → { EXCELENT, KOMFORT, REFERENCE } (bežná cena + pripoistenia, v centoch)
async function vypocitajAxa(page, scenar) {
  await test.step('AXA – vyplnenie kalkulačky', () => vyplnAxa(page, scenar));
  return test.step('AXA – čítanie bežných cien', () => precitajCenyAxa(page, scenar));
}

module.exports = { vypocitajAxa, vyplnAxa, precitajCenyAxa, nepodporovane, pripoisteniaAxa };
