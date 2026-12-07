// =============================================================
// Pomocné funkcie pre kalkulačku cestovného poistenia na poistenie.sk
// =============================================================

const { test, expect } = require('@playwright/test');

// -------------------------------------------------------------
// Texty a ceny
// -------------------------------------------------------------

// „Európska cestovná poisťovňa“ → „EUROPSKA CESTOVNA POISTOVNA“
function normalizuj(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// „1 234,56 EUR“ → 123456 (centy), aby sa ceny porovnávali bez zaokrúhľovania
function cenaVCentoch(text) {
  const match = String(text ?? '').replace(/\s/g, '').match(/(\d+)[,.](\d{2})/);
  return match ? Number(match[1]) * 100 + Number(match[2]) : null;
}

function formatCeny(centy) {
  return centy == null ? '—' : (centy / 100).toFixed(2).replace('.', ',') + ' €';
}

// -------------------------------------------------------------
// Dátumy: začiatok = zajtra, koniec = začiatok + (dni - 1)
// -------------------------------------------------------------

function terminCesty(dni) {
  const odchod = new Date();
  odchod.setHours(12, 0, 0, 0);
  odchod.setDate(odchod.getDate() + 1);

  const prichod = new Date(odchod);
  prichod.setDate(odchod.getDate() + dni - 1);

  const format = d => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
  return { odchod: format(odchod), prichod: format(prichod) };
}

// -------------------------------------------------------------
// Sledovanie API: stránka si pýta cenu každého produktu cez
// POST devtravel.poistenie.sk/api/products/<ID>/quotes
// Odpovede si odkladáme, aby sme ich porovnali s tým, čo je na stránke.
// -------------------------------------------------------------

function sledujApi(page) {
  const stav = {
    odoslane: 0,          // koľko požiadaviek na cenu odišlo
    cakajuce: 0,          // koľko ešte nemá odpoveď
    ceny: new Map(),      // "produktId|typCesty" → { poistovna, produkt, cena }
    chyby: new Map(),     // "produktId|typCesty" → text chyby
    nedostupne: new Map(),// produkty, ktoré pre zadanie neplatia (HTTP 422)
    konzola: [],          // chyby z konzoly prehliadača
    zaseknute: [],        // karty, ktoré sa stále načítavajú, hoci ich API zlyhalo

    // Vymaže výsledky pred novým výpočtom (napr. po zapnutí športov)
    vymaz() {
      this.ceny.clear();
      this.chyby.clear();
      this.nedostupne.clear();
      this.zaseknute = [];
    },
  };

  const jeCena = url => /\/api\/products\/\d+\/quotes/.test(url);
  const kluc = request => {
    const produktId = request.url().match(/products\/(\d+)\/quotes/)[1];
    let typCesty = '?';
    try { typCesty = JSON.parse(request.postData()).insurance.travelTypeId; } catch {}
    const popis = `produkt ${produktId} (typ cesty ${typCesty})`;
    return { produktId, popis, kluc: `${produktId}|${typCesty}` };
  };

  page.on('request', request => {
    if (!jeCena(request.url())) return;
    stav.odoslane++;
    stav.cakajuce++;
  });

  page.on('requestfinished', async request => {
    if (!jeCena(request.url())) return;
    const { produktId, popis, kluc: k } = kluc(request);
    try {
      const odpoved = await request.response();
      const telo = await odpoved.json().catch(() => null);

      if (odpoved.ok() && telo) {
        stav.ceny.set(k, {
          produktId,
          poistovna: telo.providerName,
          produkt: telo.productName,
          typCesty: telo.travelTypeId,
          cena: Math.round(telo.finalPrice * 100),
        });
        stav.chyby.delete(k);
      } else if (telo?.code === 'PARAMETER_UNAVAILABLE') {
        stav.nedostupne.set(k, telo.detail);
      } else {
        stav.chyby.set(k, `${popis}: HTTP ${odpoved.status()} ${telo?.detail ?? ''}`.trim());
      }
    } finally {
      stav.cakajuce--;
    }
  });

  page.on('requestfailed', request => {
    if (!jeCena(request.url())) return;
    const { popis, kluc: k } = kluc(request);
    stav.chyby.set(k, `${popis}: ${request.failure()?.errorText ?? 'požiadavka zlyhala'}`);
    stav.cakajuce--;
  });

  page.on('console', sprava => {
    if (sprava.type() === 'error') stav.konzola.push(sprava.text().slice(0, 300));
  });
  page.on('pageerror', chyba => stav.konzola.push(chyba.message.slice(0, 300)));

  return stav;
}

// Čitateľný zoznam chýb do správy testu
function popisChyb(api) {
  const riadky = [...api.chyby.values()].map(t => `  • API ${t}`);
  for (const id of api.zaseknute) riadky.push(`  • karta produktu ${id} sa stále načítava (jej API zlyhalo)`);
  for (const t of new Set(api.konzola)) riadky.push(`  • konzola: ${t}`);
  return riadky.length ? `Chyby počas načítania:\n${riadky.join('\n')}` : 'Žiadne chyby API ani konzoly.';
}

// -------------------------------------------------------------
// KROK 1 – vyplnenie formulára
// -------------------------------------------------------------

async function vyplnKrok1(page, scenar) {
  const pole = id => page.locator(`[data-test-id="${id}"]`);
  const termin = terminCesty(scenar.dni);

  await test.step('Otvorenie kalkulačky', async () => {
    await page.goto('/cestovne/', { waitUntil: 'domcontentloaded' });
    // Klik niekedy príde skôr, než je stránka pripravená → skúsiť znova
    await expect(async () => {
      await page.locator('[data-element="travel-element"]').click();
      await expect(page).toHaveURL(/\/cestovne\/krok1/, { timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.locator('app-wizard-step1')).toBeVisible();
  });

  await test.step('Kam cestujem', async () => {
    if (scenar.destinacia.zona) {
      await pole(`Step1.zone.${scenar.destinacia.zona}`).click();
    } else {
      await pole('Step1.country').click();
      await pole(`Step1.country.${scenar.destinacia.krajina}`).click();
    }
  });

  await test.step(`Účel cesty (${scenar.ucel}) a typ poistenia (${scenar.typCesty})`, async () => {
    await pole(`Step1.purpose.${scenar.ucel}`).click();
    await pole(`Step1.travelType.${scenar.typCesty}`).click();
  });

  await test.step(`Termín: ${termin.odchod}` + (scenar.typCesty === 1 ? ` – ${termin.prichod}` : ''), async () => {
    await pole('Step1.start').fill(termin.odchod);
    if (scenar.typCesty === 1) {
      await pole('Step1.end').fill(termin.prichod);
      await pole('Step1.end').press('Tab');
      await expect(pole('Step1.end')).toHaveValue(termin.prichod);
    } else {
      await pole('Step1.start').press('Tab');
    }
    await expect(pole('Step1.start')).toHaveValue(termin.odchod);
  });

  await test.step(`Osoby: ${scenar.veky.length}, veky ${scenar.veky.join(', ')}`, async () => {
    await pole('Step1.peopleCount').selectOption(String(scenar.veky.length));
    for (const [i, vek] of scenar.veky.entries()) {
      await pole(`Step1.age.${i}`).fill(String(vek));
    }
  });

  if (scenar.rodina) {
    await test.step('Cestujete ako rodina? → áno', async () => {
      // Prepínač sa ukáže až po zadaní dospelého a dieťaťa; nemá data-test-id
      const rodina = page.locator('app-wizard-step1').getByLabel('Cestujete ako rodina?');
      await rodina.check();
      await expect(rodina).toBeChecked();
    });
  }

  await test.step('Vypočítať ceny', async () => {
    await pole('Step1.submit').click();
    const krok2 = page.locator('app-wizard-step2');
    try {
      await expect(krok2).toBeVisible({ timeout: 60_000 });
    } catch (chyba) {
      // Formulár sa neodoslal – vypíšeme validačné hlášky zo stránky
      const hlasky = await page.locator('app-wizard-step1')
        .locator('.invalid-feedback, .text-danger, [class*="error"]')
        .allInnerTexts();
      const text = hlasky.map(t => t.trim()).filter(Boolean).join(' | ');
      throw new Error(`Formulár v kroku 1 sa neodoslal. ${text || chyba.message}`);
    }
  });
}

// -------------------------------------------------------------
// KROK 2 – čakanie na výsledky
// -------------------------------------------------------------

// Čaká, kým API odpovie na všetky požiadavky a zmiznú všetky spinnery
async function pockajNaCeny(page, api, odoslanePred = 0) {
  await expect.poll(() => api.odoslane, {
    message: 'Stránka neposlala žiadnu požiadavku na výpočet ceny', timeout: 30_000,
  }).toBeGreaterThan(odoslanePred);

  await expect.poll(() => api.cakajuce, {
    message: 'API neodpovedalo na všetky požiadavky', timeout: 90_000,
  }).toBe(0);

  // Čo sa ešte „točí“: karta produktu („Step2.CalculationResult.Pending.14“) alebo iná časť stránky
  const spinnery = () => page.locator('app-wizard-step2 .spinner-border').evaluateAll(prvky => prvky.map(p => {
    const obal = p.closest('[data-test-id]');
    return obal ? obal.getAttribute('data-test-id') : (p.parentElement?.innerText || 'neznáme miesto').trim().slice(0, 80);
  }));
  // Karta produktu, ktorého API zlyhalo, sa už nedotočí – to je len varovanie (iná poisťovňa)
  const zlyhaneId = () => new Set([...api.chyby.keys()].map(k => k.split('|')[0]));
  const jeZlyhana = miesto => zlyhaneId().has(miesto.match(/Pending\.(\d+)$/)?.[1]);

  let zostava = [];
  try {
    await expect.poll(async () => {
      zostava = (await spinnery()).filter(m => !jeZlyhana(m));
      return zostava.length;
    }, { timeout: 30_000 }).toBe(0);
  } catch {
    throw new Error(`API odpovedalo na všetky požiadavky (${api.odoslane}), ale stránka sa stále načítava: ` +
      `${zostava.join(', ')}.\n${popisChyb(api)}`);
  }
  api.zaseknute = (await spinnery()).filter(jeZlyhana).map(m => m.match(/(\d+)$/)[1]);
}

// Má API cenu pre cieľovú poisťovňu (a produkt) zo scenára?
function jeCielNacitany(api, scenar) {
  return [...api.ceny.values()].some(c =>
    c.typCesty === scenar.typCesty &&
    normalizuj(c.poistovna).includes(normalizuj(scenar.poistovna)) &&
    (!scenar.produkt || normalizuj(c.produkt) === normalizuj(scenar.produkt)));
}

// Načíta ceny. Pri chybovom banneri klikne „Skúsiť znova“ iba vtedy,
// keď sa nenačítala cieľová poisťovňa – chyby iných poisťovní sa len zapíšu.
async function nacitajCeny(page, api, scenar, odoslanePred = 0) {
  await test.step('Čakanie na všetky ceny', () => pockajNaCeny(page, api, odoslanePred));

  const banner = page.locator('[data-test-id="Step2.errorBanner"]');
  if (!(await banner.isVisible())) return;

  if (jeCielNacitany(api, scenar)) {
    await test.step(`Niektoré ponuky sa nenačítali, ${scenar.poistovna} je načítaná → neopakujem`, async () => {});
  } else {
    await test.step(`${scenar.poistovna} sa nenačítala → „Skúsiť znova“`, async () => {
      const pred = api.odoslane;
      await page.locator('[data-test-id="Step2.errorBanner.retry"]').click();
      await pockajNaCeny(page, api, pred);
    });
  }
}

// Zapne pripoistenie športov (režim „Vlastné pripoistenia“)
async function zapniSporty(page, api, scenar) {
  await test.step('Pripoistenie športov', async () => {
    await page.locator('[data-test-id="Step2.Mode.custom"]').click();
    api.vymaz();
    const pred = api.odoslane;
    await page.locator('[data-test-id="Step2.Bonus.sporty"]').check();
    await nacitajCeny(page, api, scenar, pred);
  });
}

// -------------------------------------------------------------
// KROK 2 – čítanie kariet s ponukami
// -------------------------------------------------------------

async function precitajKarty(page) {
  const karty = page.locator('article[data-test-id^="Step2.CalculationResult."]');
  const vysledok = [];

  for (const karta of await karty.all()) {
    // napr. „Step2.CalculationResult.65“ alebo „Step2.CalculationResult.84.repeatedTrips“
    const testId = await karta.getAttribute('data-test-id');
    const zhoda = testId.match(/CalculationResult\.(\d+)(?:\.(\w+))?$/);
    if (!zhoda) continue; // napr. „…Pending.14“ – karta, ktorá sa nedotočila (je vo varovaniach)
    const [, produktId, doplnok] = zhoda;

    const cenaText = await karta
      .locator(`[data-test-id="Step2.CalculationResult.Price.${produktId}"]`)
      .innerText({ timeout: 5_000 })
      .catch(() => null);

    vysledok.push({
      produktId,
      opakovaneCesty: doplnok === 'repeatedTrips',  // ponuka „Výhodná ponuka: Opakované cesty“
      text: normalizuj(await karta.innerText()),
      cena: cenaVCentoch(cenaText),
    });
  }

  return vysledok;
}

module.exports = {
  normalizuj,
  cenaVCentoch,
  formatCeny,
  terminCesty,
  sledujApi,
  popisChyb,
  vyplnKrok1,
  nacitajCeny,
  zapniSporty,
  precitajKarty,
};
