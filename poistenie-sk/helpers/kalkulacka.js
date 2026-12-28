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

// Union má na poistenie.sk pre rodinu samostatné produkty („UniTravel krátkodobé – rodina“,
// „UniTravel celoročné – Štandard – rodina“). Je to ten istý produkt s rodinnou tarifou,
// preto sa v cenníku a porovnaniach volá rovnako ako základný produkt.
function zakladnyProdukt(nazov) {
  const text = String(nazov ?? '');
  const bezRodiny = text.replace(/\s*[–-]\s*rodina\s*$/i, '');
  if (bezRodiny === text) return text;
  if (/^UniTravel krátkodobé$/i.test(bezRodiny)) return 'UniTravel krátkodobé cestovné poistenie';
  return bezRodiny.replace(/\s*–\s*/g, ' - ');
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
    ceny: new Map(),      // "produktId|typCesty" → { poistovna, produkt, nazov, cena }
    chyby: new Map(),     // "produktId|typCesty" → text chyby
    nedostupne: new Map(),// produkty, ktoré pre zadanie neplatia (HTTP 422)
    konzola: [],          // chyby z konzoly prehliadača
    bezRizika: new Set(), // produkty, pri ktorých sa rizikový šport nedá zvoliť (zapniSporty)
    zaseknute: [],        // karty, ktoré sa stále načítavajú, hoci ich API zlyhalo
    // Katalóg poistenie.sk (GET /api/products a /api/providers pri načítaní stránky):
    // produktId → { id, produkt, poistovna, typyCesty, rodina }
    produkty: new Map(),
    poskytovatelia: new Map(), // providerId → názov poisťovne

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
          produkt: zakladnyProdukt(telo.productName), // názov v cenníku
          nazov: telo.productName,                    // názov na karte
          typCesty: telo.travelTypeId,
          cena: Math.round(telo.finalPrice * 100),
        });
        stav.chyby.delete(k);
      } else if (telo?.code === 'PARAMETER_UNAVAILABLE') {
        stav.nedostupne.set(k, telo.detail);
      } else {
        stav.chyby.set(k, `${popis}: HTTP ${odpoved.status()} ${telo?.detail ?? ''}`.trim());
      }
    } catch (chyba) {
      // Stránka sa medzitým zavrela (koniec testu) – odpoveď sa už nedá prečítať.
      // Bez catch by to bola „neodchytená chyba“ a test by spadol, hoci prešiel.
      stav.chyby.set(k, `${popis}: odpoveď sa nedala prečítať (${String(chyba.message ?? chyba).split('\n')[0]})`);
    } finally {
      stav.cakajuce--;
    }
  });

  // Katalóg produktov a poisťovní – z neho test vie, ktoré poisťovne poistenie.sk predáva
  const katalog = { produkty: null };
  const doplnKatalog = () => {
    if (!katalog.produkty) return;
    for (const p of katalog.produkty) {
      stav.produkty.set(String(p.id), {
        id: String(p.id), produkt: zakladnyProdukt(p.name), poistovna: stav.poskytovatelia.get(String(p.providerId)) ?? null,
        typyCesty: p.travelTypeIds ?? [], rodina: p.familySupported ?? null,
      });
    }
  };
  page.on('response', async odpoved => {
    const url = odpoved.url();
    if (!/\/api\/(products|providers)(\?|$)/.test(url) || odpoved.request().method() !== 'GET') return;
    const telo = await odpoved.json().catch(() => null);
    if (!Array.isArray(telo)) return;
    if (/\/api\/providers/.test(url)) for (const p of telo) stav.poskytovatelia.set(String(p.id), p.name);
    else katalog.produkty = telo;
    doplnKatalog();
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
// Dotyk: na mobile (priečinky mobil/ a komplex/) sa namiesto kliknutia myšou ťuká prstom
// (touch udalosti ako na skutočnom telefóne). Na počítači sa nič nemení.
// -------------------------------------------------------------

const dotykoveStranky = new WeakSet();
function zapniDotyk(page) { dotykoveStranky.add(page); }
const jeDotyk = locator => dotykoveStranky.has(locator.page());

async function stlac(locator) {
  return jeDotyk(locator) ? locator.tap() : locator.click();
}

// Skutočná klávesnica (KomplexTestMobile): po ťuknutí do poľa sa vysunie
// klávesnica – viditeľná časť stránky sa zmenší o jej výšku, pole musí ostať
// nad klávesnicou a text sa píše po znakoch ako človek.
const klavesnice = new WeakMap(); // page → { vyska (podiel obrazovky), oneskorenie (ms medzi znakmi) }
function zapniKlavesnicu(page, { vyska = 0.4, oneskorenie = 80 } = {}) {
  klavesnice.set(page, { vyska, oneskorenie });
}

async function pisNaKlavesnici(locator, text, kl, { potvrd = false } = {}) {
  const page = locator.page();
  const plna = page.viewportSize();
  const nadKlavesnicou = Math.round(plna.height * (1 - kl.vyska));
  await locator.tap();
  await page.setViewportSize({ width: plna.width, height: nadKlavesnicou }); // klávesnica sa vysunula
  try {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    expect.soft(box && box.y >= 0 && box.y + box.height <= nadKlavesnicou,
      `Pole ${await locator.getAttribute('data-test-id') ?? ''} je pri písaní skryté pod klávesnicou`).toBe(true);
    await locator.fill('');
    await locator.pressSequentially(text, { delay: kl.oneskorenie });
    // Dátum: kláves „Hotovo“ (Enter) zavrie kalendár, ktorý sa po ťuknutí otvoril
    if (potvrd) await locator.press('Enter');
  } finally {
    await page.setViewportSize(plna); // klávesnica sa zasunula
  }
}

// Na mobile sa do poľa najprv ťukne (otvorí sa klávesnica), potom sa píše
async function vpis(locator, text) {
  const kl = klavesnice.get(locator.page());
  if (kl) return pisNaKlavesnici(locator, text, kl);
  if (jeDotyk(locator)) await locator.tap();
  await locator.fill(text);
}

// Dátum: s klávesnicou po znakoch, inak priamo (ťuknutie by otvorilo kalendár)
async function vpisDatum(locator, text) {
  const kl = klavesnice.get(locator.page());
  return kl ? pisNaKlavesnici(locator, text, kl, { potvrd: true }) : locator.fill(text);
}

// -------------------------------------------------------------
// KROK 1 – vyplnenie formulára
// -------------------------------------------------------------

// ID účelu cesty (scenar.ucel) → [skupina na stránke, treba vybrať druh práce?]
const UCEL = {
  1: ['tourism', false],
  2: ['work', true],   // nemanuálna práca
  4: ['work', true],   // manuálna práca
  5: ['work', true],   // profesionálny šport
};

// Otvorí kalkulačku na poistenie.sk a počká na krok 1
async function otvorKalkulacku(page) {
  await test.step('Otvorenie kalkulačky', async () => {
    await page.goto('/cestovne/', { waitUntil: 'domcontentloaded' });
    // Klik niekedy príde skôr, než je stránka pripravená → skúsiť znova
    await expect(async () => {
      // Cookie lišta – na malej obrazovke (napr. telefón na šírku) prekryje celú stránku
      const cookies = page.locator('#cookies-eu-accept');
      if (await cookies.isVisible()) await stlac(cookies);
      await stlac(page.locator('[data-element="travel-element"]'));
      await expect(page).toHaveURL(/\/cestovne\/krok1/, { timeout: 5_000 });
    }).toPass({ timeout: 60_000 }); // na simulovanom mobile (pomalá sieť a procesor) to trvá dlhšie
    await expect(page.locator('app-wizard-step1')).toBeVisible();
  });
}

async function vyplnKrok1(page, scenar) {
  const pole = id => page.locator(`[data-test-id="${id}"]`);
  const termin = terminCesty(scenar.dni);

  await otvorKalkulacku(page);

  await test.step('Kam cestujem', async () => {
    if (scenar.destinacia.zona) {
      await stlac(pole(`Step1.zone.${scenar.destinacia.zona}`));
    } else {
      await stlac(pole('Step1.country'));
      await stlac(pole(`Step1.country.${scenar.destinacia.krajina}`));
    }
  });

  await test.step(`Účel cesty (${scenar.ucel}) a typ poistenia (${scenar.typCesty})`, async () => {
    // Účel je v dvoch úrovniach: skupina, pri práci ešte „Druh práce“
    const [skupina, druhPrace] = UCEL[scenar.ucel];
    await stlac(pole(`Step1.purposeGroup.${skupina}`));
    if (druhPrace) await stlac(pole(`Step1.purpose.${scenar.ucel}`));
    await stlac(pole(`Step1.travelType.${scenar.typCesty}`));
  });

  await test.step(`Termín: ${termin.odchod}` + (scenar.typCesty === 1 ? ` – ${termin.prichod}` : ''), async () => {
    await vpisDatum(pole('Step1.start'), termin.odchod);
    if (scenar.typCesty === 1) {
      await vpisDatum(pole('Step1.end'), termin.prichod);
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
      await vpis(pole(`Step1.age.${i}`), String(vek));
    }
  });

  // Rodina sa v kroku 1 už nezadáva – rodinnú tarifu ponúkne krok 2 (nastavRodinnuTarifu)

  await test.step('Vypočítať ceny', async () => {
    await stlac(pole('Step1.submit'));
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

// Načíta ceny. Keď sa niektorá poisťovňa nenačíta (chybový banner), raz klikne
// „Skúsiť znova“ – v cenníku sa kontrolujú všetky poisťovne, nielen cieľová.
async function nacitajCeny(page, api, scenar, odoslanePred = 0) {
  await test.step('Čakanie na všetky ceny', () => pockajNaCeny(page, api, odoslanePred));

  if (await page.locator('[data-test-id="Step2.errorBanner"]').isVisible()) {
    await test.step('Niektoré ponuky sa nenačítali → „Skúsiť znova“', async () => {
      const pred = api.odoslane;
      await stlac(page.locator('[data-test-id="Step2.errorBanner.retry"]'));
      await pockajNaCeny(page, api, pred);
    });
  }
  await nastavRodinnuTarifu(page, scenar);
}

// Union: od 2 osôb web sám ponúkne lacnejšiu rodinnú tarifu namiesto bežnej.
// Scenár, ktorý nie je rodina (alebo ho za rodinu nepovažuje web Union), ju nesmie mať,
// inak by sa porovnávala s inou cenou → „Nespĺňame podmienky“ prepne na bežnú tarifu.
async function nastavRodinnuTarifu(page, scenar) {
  const { rodinaUnion } = require('./union');
  if (scenar.rodina && (scenar.typCesty === 2 || rodinaUnion(scenar))) return;
  const prepinac = page.locator('app-wizard-step2 article .is-family button[data-test-id$=".Family.toggle"]')
    .filter({ hasText: 'Nespĺňame podmienky' });
  for (let i = await prepinac.count(); i > 0; i--) {
    await test.step('Union: scenár nie je rodina → bežná tarifa', () => stlac(prepinac.first()));
    await expect(prepinac).toHaveCount(i - 1, { timeout: 10_000 });
  }
}

// Zapne RIZIKOVÝ šport (to znamená scenar.sport – rovnako sa počíta aj na weboch poisťovní):
//   1. dlaždica „Šport“ → režim „Rekreačný šport“ (platí pre všetky ponuky, cenu nemení)
//   2. na každej karte, ktorá má viac kategórií, sa vyberie „Rizikový“ (Union celoročné: „Šport“)
// Produkty bez tejto voľby (Európska, AXA REFERENCE) ostanú, zapíšu sa do api.bezRizika.
async function zapniSporty(page, api, scenar) {
  const pole = id => page.locator(`[data-test-id="${id}"]`);
  await test.step('Šport – režim „Rekreačný šport“', async () => {
    await stlac(pole('Step2.Tile.sport'));
    await pole('Step2.Dialog.sportMode.mode').selectOption('recreational');
    api.vymaz();
    const pred = api.odoslane;
    await stlac(pole('Step2.Dialog.sportMode.confirm'));
    await expect(pole('Step2.Dialog.sportMode')).toHaveCount(0);
    await nacitajCeny(page, api, scenar, pred);
  });

  await test.step('Šport – kategória „Rizikový“ na kartách', async () => {
    for (const karta of await zoznamKariet(page)) {
      if (karta.opakovaneCesty) continue;
      const tlacidlo = pole(`${karta.testId}.Sport`);
      if (!(await tlacidlo.count()) || !/^Zmeniť/.test(await tlacidlo.getAttribute('aria-label') ?? '')) {
        api.bezRizika.add(karta.produktId);
        continue;
      }
      await stlac(tlacidlo);
      const kategoria = pole('Step2.Dialog.sportCover.category');
      await expect(kategoria).toBeVisible();
      const moznosti = await kategoria.locator('option').evaluateAll(o => o.map(x => ({ id: x.value, text: x.text.trim() })));
      const rizikovy = moznosti.find(m => /^rizikov/i.test(m.text)) ?? moznosti.find(m => /^šport$/i.test(m.text));
      if (!rizikovy) {
        api.bezRizika.add(karta.produktId);
        await stlac(pole('Step2.Dialog.sportCover.cancel'));
        continue;
      }
      const kluc = `${karta.produktId}|${scenar.typCesty}`;
      const pred = api.odoslane;
      await kategoria.selectOption(rizikovy.id);
      await stlac(pole('Step2.Dialog.sportCover.confirm'));
      await expect(pole('Step2.Dialog.sportCover')).toHaveCount(0);
      await pockajNaCeny(page, api, pred);
      await expect(tlacidlo, `Karta produktu ${karta.produktId}: kategória športu sa nezmenila`).toContainText(rizikovy.text);
      await expect.poll(async () => cenaVCentoch(await pole(karta.cenaId).innerText()), {
        message: `Karta produktu ${karta.produktId}: cena po zapnutí rizikového športu = API`, timeout: 15_000,
      }).toBe(api.ceny.get(kluc)?.cena);
    }
  });
}

// -------------------------------------------------------------
// KROK 2 – čítanie kariet s ponukami
// -------------------------------------------------------------

// Ponuky v zozname: „Step2.CalculationResult.65“ alebo „…84.repeatedTrips“
// (ročná ponuka „Celoročné poistenie“ pri jednorazovej ceste). Karta, ktorá sa
// nedotočila („…Pending.14“), sa vynechá – je vo varovaniach.
async function zoznamKariet(page) {
  const testIds = await page.locator('article[data-test-id^="Step2.CalculationResult."]')
    .evaluateAll(karty => karty.map(karta => karta.getAttribute('data-test-id')));
  return testIds.flatMap(testId => {
    const zhoda = testId.match(/CalculationResult\.(\d+)(?:\.(\w+))?$/);
    if (!zhoda) return [];
    const opakovaneCesty = zhoda[2] === 'repeatedTrips';
    return [{
      produktId: zhoda[1], opakovaneCesty, testId,
      cenaId: `Step2.CalculationResult.Price.${zhoda[1]}${opakovaneCesty ? '.alternative' : ''}`,
    }];
  });
}

async function precitajKarty(page) {
  const vysledok = [];
  for (const karta of await zoznamKariet(page)) {
    const prvok = page.locator(`article[data-test-id="${karta.testId}"]`);
    const cenaText = await prvok.locator(`[data-test-id="${karta.cenaId}"]`)
      .innerText({ timeout: 5_000 })
      .catch(() => null);
    vysledok.push({ ...karta, text: normalizuj(await prvok.innerText()), cena: cenaVCentoch(cenaText) });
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
  otvorKalkulacku,
  vyplnKrok1,
  nacitajCeny,
  zapniSporty,
  precitajKarty,
  zapniDotyk,
  zapniKlavesnicu,
  stlac,
};
